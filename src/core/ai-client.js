(function (root) {
  'use strict';

  var AUTOFILL_PLAN_KEY = 'ws_ai_autofill_plan_v1';
  var PLAN_HISTORY_KEY = 'ws_ai_plan_history_v1';
  var ITERATION_RECORDS_KEY = 'ws_ai_iteration_records_v1';
  var CLOUD_STRATEGY_KEY = 'ws_ai_cloud_strategy_v1';
  var ACTIVE_STRATEGY_KEY = 'ws_ai_active_strategy_v1';
  var MY_STRATEGIES_KEY = 'ws_ai_my_strategies_v1';
  var MAX_ITERATION_RECORDS = 200;
  var AUTOFILL_TTL_MS = 60 * 60 * 1000;
  var CONFIG_CACHE_TTL_MS = 60 * 1000;

  var STRATEGY_DEMANDS = [
    { id: 'pension', label: '个人养老金（税优）' },
    { id: 'medical', label: '医疗险（百万/高端）' },
    { id: 'critical_illness', label: '重疾险' },
    { id: 'annuity', label: '养老年金' },
    { id: 'whole_life', label: '增额终身寿 / 教育储蓄' },
    { id: 'accident', label: '意外险' },
    { id: 'term_life', label: '定期寿险' }
  ];

  var cachedConfig = null;
  var cachedConfigAt = 0;

  function getAccountClient() {
    return root && root.WonderSIS && root.WonderSIS.AccountClient ? root.WonderSIS.AccountClient : null;
  }

  function safeJsonParse(raw) {
    if (!raw || typeof raw !== 'string') return null;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function isLikelyNonPersonPhrase(candidate) {
    if (!candidate) return true;
    return /^(?:自己|本人|孩子|小孩|宝宝|儿子|女儿|男宝|女宝|老公|丈夫|妻子|老婆|太太|配偶|父母|爸爸|妈妈|父亲|母亲|老人|客户|投保人|被保人|朋友|家人|同事|预算|医疗|重疾|年金|养老|增额|寿险|教育|传承|节税|保险|方案)$/.test(candidate);
  }

  /**
   * 本地隐私脱敏：在发送文本到云端分析前剥离客户姓名、手机号和身份证号，仅保留在本地。
   */
  function sanitizeInputForCloud(rawText) {
    var text = String(rawText || '').trim();
    var localPii = {
      applicantName: '',
      insuredName: '',
      phones: [],
      idNumbers: []
    };
    var maskedCount = 0;

    if (!text) {
      return { sanitizedText: '', localPii: localPii, maskedCount: 0 };
    }

    var sanitized = text;

    // 1. 18位身份证号脱敏
    sanitized = sanitized.replace(/\b\d{17}[\dXx]\b/g, function (m) {
      localPii.idNumbers.push(m);
      maskedCount += 1;
      return '[证件号已脱敏]';
    });

    // 2. 11位手机号脱敏
    sanitized = sanitized.replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, function (m) {
      localPii.phones.push(m);
      maskedCount += 1;
      return '[联系电话已脱敏]';
    });

    // 3. 明确姓名表达（如：客户叫张伟 / 投保人李娜 / 姓名为王小明）
    sanitized = sanitized.replace(/(客户叫|投保人叫|被保人叫|名叫|姓名为|姓名[:：]?|客户|投保人|被保人|叫)\s*([\u4e00-\u9fa5]{2,4})(?=[，,。.\s岁男女有没想买配]|$)/g, function (full, prefix, name) {
      if (isLikelyNonPersonPhrase(name)) return full;
      if (/投保人/.test(prefix)) {
        if (!localPii.applicantName) localPii.applicantName = name;
      } else {
        if (!localPii.insuredName) localPii.insuredName = name;
      }
      maskedCount += 1;
      return prefix + '某客户';
    });

    // 4. 尊称表达（如：张先生、李女士、陈总）
    sanitized = sanitized.replace(/([\u4e00-\u9fa5]{1,2})(先生|女士|小姐|太太|总)(?=[，,。.\s\d岁有没想配]|$)/g, function (full, surname, honorific) {
      if (/^(?:老|大|小|某)$/.test(surname)) return full;
      var combined = surname + honorific;
      if (!localPii.applicantName) localPii.applicantName = combined;
      if (!localPii.insuredName) localPii.insuredName = combined;
      maskedCount += 1;
      return '客户';
    });

    if (!localPii.applicantName && localPii.insuredName) {
      localPii.applicantName = localPii.insuredName;
    }

    return {
      sanitizedText: sanitized,
      localPii: localPii,
      maskedCount: maskedCount
    };
  }

  /**
   * 将本地提取的姓名重新合并回服务端返回的脱敏方案结构中
   */
  function hydratePlanWithLocalPii(serverResult, localPii) {
    var result = serverResult && typeof serverResult === 'object' ? JSON.parse(JSON.stringify(serverResult)) : {};
    var cust = result.customer && typeof result.customer === 'object' ? result.customer : {};
    var app = cust.applicant && typeof cust.applicant === 'object' ? cust.applicant : {};
    var ins = cust.insured && typeof cust.insured === 'object' ? cust.insured : {};
    var pii = localPii || {};

    var relation = cust.relation || 'self';
    var defaultAppName = pii.applicantName || (app.gender === 'F' ? '王女士' : '张先生');
    var defaultInsName = relation === 'self'
      ? defaultAppName
      : (pii.insuredName || (relation === 'child' ? (ins.gender === 'F' ? '小公主' : '小宝贝') : (ins.gender === 'F' ? '被保人(女)' : '被保人(男)')));

    app.name = app.name || defaultAppName;
    ins.name = ins.name || defaultInsName;
    cust.applicant = app;
    cust.insured = ins;
    result.customer = cust;
    return result;
  }

  function fetchAiConfig(force) {
    var now = Date.now();
    if (!force && cachedConfig && (now - cachedConfigAt) < CONFIG_CACHE_TTL_MS) {
      return Promise.resolve(cachedConfig);
    }
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') {
      return Promise.reject(new Error('账号客户端未就绪'));
    }
    var ensure = typeof ac.ensureSession === 'function' ? ac.ensureSession().catch(function () { return null; }) : Promise.resolve(null);
    return ensure.then(function () {
      return ac.apiRequest('GET', '/api/v1/ai/config', null, { timeoutMs: 12000 });
    }).then(function (res) {
      if (!res || !res.ok || !res.data || res.data.ok === false) {
        throw new Error((res && res.data && res.data.error) || '获取 AI 配置失败');
      }
      cachedConfig = res.data;
      cachedConfigAt = Date.now();
      if (Array.isArray(cachedConfig.strategyRules)) {
        saveCloudStrategyFromConfig(cachedConfig);
      }
      return cachedConfig;
    });
  }

  function parseCnMoneyAmount(numStr, unitStr) {
    var val = parseFloat(numStr);
    if (!Number.isFinite(val) || val <= 0) return 0;
    if (/万|w/i.test(unitStr || '')) return Math.round(val * 10000);
    if (/千|k/i.test(unitStr || '')) return Math.round(val * 1000);
    return Math.round(val);
  }

  function extractAgeFromPhrase(segment, fallbackAge) {
    if (!segment) return fallbackAge;
    var mAge = segment.match(/(\d{1,3})\s*(?:周?岁)/);
    if (mAge) {
      var a = parseInt(mAge[1], 10);
      if (a >= 0 && a <= 105) return a;
    }
    var mYear = segment.match(/(19\d{2}|20[0-2]\d)\s*年(?:生|出生)?/);
    if (mYear) {
      var yr = parseInt(mYear[1], 10);
      var curYr = new Date().getFullYear();
      var calc = curYr - yr;
      if (calc >= 0 && calc <= 105) return calc;
    }
    var mShortYear = segment.match(/(?:^|[，,。\s])([5-9]\d|0\d|1\d|2\d)\s*年(?:生|出生)?/);
    if (mShortYear) {
      var sy = parseInt(mShortYear[1], 10);
      var fullYr = sy >= 30 ? (1900 + sy) : (2000 + sy);
      var calcShort = new Date().getFullYear() - fullYr;
      if (calcShort >= 0 && calcShort <= 105) return calcShort;
    }
    return fallbackAge;
  }

  var OCCUPATION_CATALOG = [
    {
      type: 'adult_office',
      code: 'AA1',
      name: '企业内勤人员(不从事危险工作)',
      shortLabel: '企业内勤',
      keywords: ['内勤', '白领', '文员', '行政', '财务', '会计', 'IT', '程序员', '软件', '运营', 'HR', '人事', '公务员', '机关', '设计', '文职']
    },
    {
      type: 'adult_office',
      code: 'AA2',
      name: '企业外勤人员(不从事危险工作)',
      shortLabel: '企业外勤',
      keywords: ['外勤', '销售', '业务员', '顾问', '商务', '市场', '推广', '中介', '代理人']
    },
    {
      type: 'adult_office',
      code: 'AA3',
      name: '企业负责人/行政管理人员',
      shortLabel: '企业管理',
      keywords: ['老板', '企业主', '总经理', '法人', '高管', '总监', '董事长', '管理']
    },
    {
      type: 'child',
      code: 'RE3',
      name: '儿童',
      shortLabel: '学龄前儿童',
      keywords: ['儿童', '幼儿', '宝宝', '婴儿', '学龄前', '少儿']
    },
    {
      type: 'student',
      code: 'NA1',
      name: '学生',
      shortLabel: '在校学生',
      keywords: ['学生', '小学生', '中学生', '初中', '高中', '大学生', '研究生', '在校']
    },
    {
      type: 'retired',
      code: 'RE4',
      name: '退休人员',
      shortLabel: '退休人员',
      keywords: ['退休', '离休', '退养']
    },
    {
      type: 'adult_office',
      code: 'HW1',
      name: '家庭主妇',
      shortLabel: '家庭主妇',
      keywords: ['主妇', '全职妈妈', '全职太太', '家庭主妇', '宝妈']
    },
    {
      type: 'adult_office',
      code: 'ED1',
      name: '教师',
      shortLabel: '教师',
      keywords: ['教师', '老师', '教授', '讲师', '幼师', '教育']
    },
    {
      type: 'adult_office',
      code: 'MD1',
      name: '医生/医护人员',
      shortLabel: '医生/医护',
      keywords: ['医生', '医师', '大夫', '护士', '医护', '药师', '医院']
    },
    {
      type: 'adult_office',
      code: 'LW1',
      name: '律师/法律工作者',
      shortLabel: '律师/法务',
      keywords: ['律师', '法务', '法官', '检察官', '法律']
    },
    {
      type: 'adult_office',
      code: 'FN1',
      name: '金融/银行从业人员',
      shortLabel: '金融/银行',
      keywords: ['金融', '银行', '证券', '基金', '审计', '会计师', '投行']
    },
    {
      type: 'adult_office',
      code: 'FR1',
      name: '自由职业者',
      shortLabel: '自由职业',
      keywords: ['自由职业', '自媒体', '博主', '个体', '网店', '电商']
    }
  ];

  function matchOccupations(query) {
    var q = String(query || '').trim().toLowerCase();
    if (!q) {
      return OCCUPATION_CATALOG.map(function (item) { return Object.assign({}, item); });
    }
    var scored = [];
    OCCUPATION_CATALOG.forEach(function (item) {
      var codeLow = item.code.toLowerCase();
      var nameLow = item.name.toLowerCase();
      var shortLow = item.shortLabel.toLowerCase();
      var score = 0;
      if (codeLow === q) score = 100;
      else if (codeLow.indexOf(q) === 0) score = 80;
      else if (nameLow.indexOf(q) !== -1 || shortLow.indexOf(q) !== -1) score = 65;
      else if (item.keywords.some(function (kw) {
        var kl = kw.toLowerCase();
        return kl.indexOf(q) !== -1 || q.indexOf(kl) !== -1;
      })) {
        score = 60;
      }
      if (score > 0) {
        scored.push({ item: Object.assign({}, item), score: score });
      }
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.map(function (x) { return x.item; });
  }

  function inferOccupationMeta(age, hintText) {
    var txt = String(hintText || '');
    var codeMatch = txt.match(/\b(AA1|AA2|AA3|RE3|RE4|NA1|HW1|ED1|MD1|LW1|FN1|FR1)\b/i);
    if (codeMatch) {
      var targetCode = codeMatch[1].toUpperCase();
      for (var ci = 0; ci < OCCUPATION_CATALOG.length; ci++) {
        if (OCCUPATION_CATALOG[ci].code === targetCode) {
          return {
            type: OCCUPATION_CATALOG[ci].type,
            code: OCCUPATION_CATALOG[ci].code,
            name: OCCUPATION_CATALOG[ci].name
          };
        }
      }
    }
    if (txt.trim()) {
      for (var i = 0; i < OCCUPATION_CATALOG.length; i++) {
        var entry = OCCUPATION_CATALOG[i];
        var matched = entry.keywords.some(function (kw) {
          return txt.toLowerCase().indexOf(kw.toLowerCase()) !== -1;
        });
        if (matched) {
          return { type: entry.type, code: entry.code, name: entry.name };
        }
      }
    }
    if (typeof age === 'number' && Number.isFinite(age)) {
      if (age <= 6) return { type: 'child', code: 'RE3', name: '儿童' };
      if (age >= 7 && age <= 17) return { type: 'student', code: 'NA1', name: '学生' };
      if (age >= 60) return { type: 'retired', code: 'RE4', name: '退休人员' };
    }
    return { type: 'adult_office', code: 'AA1', name: '企业内勤人员(不从事危险工作)' };
  }

  /**
   * 本地轻量规则解析兜底：当云端接口离线、超时或未登录时，仍可解析客户画像、金额、交费期与基础险种。
   */
  function parseCustomerTextLocally(rawText) {
    var text = String(rawText || '').trim();
    var prep = sanitizeInputForCloud(text);
    var sanitized = prep.sanitizedText || text;

    var relation = 'self';
    var relationCode = '20';
    if (/(?:给|为|替|帮)?(?:儿子|女儿|孩子|宝宝|男宝|女宝|小孩|少儿|娃)/.test(sanitized)) {
      relation = 'child';
      relationCode = '25';
    } else if (/(?:给|为|替|帮)?(?:配偶|老公|丈夫|妻子|老婆|太太|爱人)/.test(sanitized)) {
      relation = 'spouse';
      relationCode = '21';
    } else if (/(?:给|为|替|帮)?(?:父母|父亲|母亲|爸爸|妈妈|老爸|老妈|老人)/.test(sanitized)) {
      relation = 'parent';
      relationCode = '23';
    }

    var appGender = 'M';
    if (/女|女士|小姐|太太|妈妈|母亲|宝妈/.test(sanitized)) appGender = 'F';
    if (/男|先生|爸爸|父亲|宝爸/.test(sanitized) && !/妈妈|母亲|宝妈/.test(sanitized)) appGender = 'M';

    var insGender = appGender;
    if (relation === 'child') {
      insGender = /女儿|女宝|闺女|女孩|小公主/.test(sanitized) ? 'F' : 'M';
    } else if (relation === 'spouse') {
      insGender = /老婆|妻子|太太/.test(sanitized) ? 'F' : (/老公|丈夫/.test(sanitized) ? 'M' : appGender);
    } else if (relation === 'parent') {
      insGender = /妈妈|母亲|老妈/.test(sanitized) ? 'F' : (/爸爸|父亲|老爸/.test(sanitized) ? 'M' : appGender);
    }

    var appAge = 35;
    var insAge = 35;
    if (relation === 'self') {
      appAge = extractAgeFromPhrase(sanitized, 35);
      insAge = appAge;
    } else {
      var splitMatch = sanitized.match(/^(.*?)(?:给|为|替|帮)\s*(.+)$/);
      if (splitMatch) {
        appAge = extractAgeFromPhrase(splitMatch[1], 35);
        insAge = extractAgeFromPhrase(splitMatch[2], relation === 'child' ? 3 : (relation === 'parent' ? 60 : 35));
      } else {
        var allAges = [];
        var ageRe = /(\d{1,3})\s*(?:周?岁)/g;
        var am;
        while ((am = ageRe.exec(sanitized)) !== null) {
          var av = parseInt(am[1], 10);
          if (av >= 0 && av <= 105) allAges.push(av);
        }
        if (allAges.length >= 2) {
          appAge = allAges[0];
          insAge = allAges[1];
        } else if (allAges.length === 1) {
          insAge = allAges[0];
          appAge = relation === 'child' && insAge < 18 ? 35 : insAge;
        } else {
          insAge = relation === 'child' ? 3 : (relation === 'parent' ? 60 : 35);
        }
      }
      if (appAge < 18) appAge = 35;
    }

    var hasSocialSecurity = !/(?:无社保|没有社保|没社保|无医保|没医保)/.test(sanitized);

    var annualBudget = 0;
    var mBudget = sanitized.match(/(?:年?预算|年交|每年|预算|保费|年存|存)\s*[:：]?\s*(\d+(?:\.\d+)?)\s*(万|w|千|k|元|块)?/i);
    if (mBudget) {
      annualBudget = parseCnMoneyAmount(mBudget[1], mBudget[2] || (Number(mBudget[1]) <= 200 ? '万' : '元'));
    }

    var explicitCoverage = 0;
    var mCov = sanitized.match(/(?:保额|额度|重疾保额|买)\s*[:：]?\s*(\d+(?:\.\d+)?)\s*(万|w|千|k|元|块)?/i);
    if (mCov) {
      explicitCoverage = parseCnMoneyAmount(mCov[1], mCov[2] || (Number(mCov[1]) <= 500 ? '万' : '元'));
    }

    var payPeriod = '';
    var mPayUntil = sanitized.match(/交至\s*(\d{1,3})\s*周?岁/);
    var mPayYears = sanitized.match(/(\d{1,2})\s*年交?/);
    if (mPayUntil) {
      payPeriod = '交至' + mPayUntil[1] + '周岁';
    } else if (/趸交|一次交/.test(sanitized)) {
      payPeriod = '趸交';
    } else if (mPayYears) {
      payPeriod = mPayYears[1] + '年';
    }

    var payoutAge = null;
    var mPayout = sanitized.match(/(\d{2})\s*周?岁\s*(?:开始)?领取/);
    if (mPayout) payoutAge = parseInt(mPayout[1], 10);

    var riders = [];
    if (/恶性肿瘤|癌症|肿瘤多次/.test(sanitized)) riders.push('恶性肿瘤多次赔');
    if (/重疾多次|多次赔/.test(sanitized) && riders.indexOf('恶性肿瘤多次赔') === -1) riders.push('重疾多次赔');
    if (/豁免/.test(sanitized)) riders.push('保费豁免');
    if (/住院医疗|小额医疗/.test(sanitized)) riders.push('住院医疗');
    if (/意外/.test(sanitized)) riders.push('意外伤害');

    var goals = [];
    var recs = [];

    if (/高端|特需|国际部|传世无忧|尊享医疗|臻享医疗/.test(sanitized)) {
      goals.push('medical');
      recs.push({
        productId: 'prod_med_highend',
        productCode: '',
        productName: '传世无忧高端医疗',
        category: 'medical',
        matchKeywords: ['传世无忧', '高端医疗', '特需', '尊享医疗'],
        planTier: /特需/.test(sanitized) ? '特需计划' : '标准计划',
        amountMode: 'plan',
        amountValue: 8000000,
        estimatedAnnualPremium: annualBudget > 0 ? Math.min(annualBudget, 25000) : 18000,
        paymentPeriod: '1年',
        coveragePeriod: '1年',
        payoutAge: null,
        riders: [],
        reason: '客户提及高端/特需医疗需求，优先匹配传世无忧高端医疗',
        matchedRuleName: '本地规则匹配'
      });
    } else if (/百万医疗|智选康惠|惠享|医疗险|住院/.test(sanitized)) {
      goals.push('medical');
      recs.push({
        productId: 'prod_med_value',
        productCode: '',
        productName: '智选康惠/惠享百万医疗',
        category: 'medical',
        matchKeywords: ['智选康惠', '惠享', '百万医疗', '智选康逸'],
        planTier: '普通部标准版',
        amountMode: 'plan',
        amountValue: 4000000,
        estimatedAnnualPremium: 1200,
        paymentPeriod: '1年',
        coveragePeriod: '1年',
        payoutAge: null,
        riders: [],
        reason: '覆盖大额住院医疗兜底需求',
        matchedRuleName: '本地规则匹配'
      });
    }

    if (/重疾|友如意|大病|星享|顺心/.test(sanitized)) {
      goals.push('critical_illness');
      var ciAmt = explicitCoverage > 0 ? explicitCoverage : (annualBudget >= 20000 ? 500000 : 300000);
      recs.push({
        productId: 'prod_ci_core',
        productCode: '',
        productName: '友如意重疾保障计划',
        category: 'critical_illness',
        matchKeywords: ['友如意', '重疾', '星享', '顺心'],
        planTier: '星享版',
        amountMode: 'coverage',
        amountValue: ciAmt,
        estimatedAnnualPremium: annualBudget > 0 ? Math.round(annualBudget * 0.6) : 8500,
        paymentPeriod: payPeriod || '20年',
        coveragePeriod: '终身',
        payoutAge: null,
        riders: riders.length > 0 ? riders.slice() : ['恶性肿瘤多次赔'],
        reason: '核心重疾收入损失补偿，按需求设置基本保额与交费期',
        matchedRuleName: '本地规则匹配'
      });
    }

    if (/利享年年|个人养老金|税优|抵税|优享未来|优享年年|G_PPB/i.test(sanitized)) {
      goals.push('pension');
      recs.push({
        productId: 'prod_pension_tax',
        productCode: 'G_PPB',
        productName: '友邦利享年年2026（个人养老金）',
        category: 'pension',
        matchKeywords: ['利享年年', '友邦利享年年', '优享未来', '个人养老金', 'G_PPB'],
        planTier: '个人养老金税优计划',
        amountMode: 'premium',
        amountValue: 12000,
        estimatedAnnualPremium: 12000,
        paymentPeriod: payPeriod || '20年',
        coveragePeriod: '至85周岁',
        payoutAge: payoutAge || 65,
        riders: [],
        reason: '个人养老金优先配置利享年年（20年交、65周岁起领至85周岁），兼顾每年 12,000 元个税抵扣上限',
        matchedRuleName: '本地规则匹配'
      });
    } else if (/养老年金|养老金|养老|年金|友自在|自在未来/.test(sanitized)) {
      goals.push('annuity');
      var annPrem = annualBudget > 0 ? annualBudget : 30000;
      recs.push({
        productId: 'prod_annuity_retire',
        productCode: '',
        productName: '友自在/自在未来养老年金',
        category: 'annuity',
        matchKeywords: ['友自在', '自在未来', '养老年金', '年金'],
        planTier: '终身领取版',
        amountMode: 'premium',
        amountValue: annPrem,
        estimatedAnnualPremium: annPrem,
        paymentPeriod: payPeriod || '10年',
        coveragePeriod: '终身',
        payoutAge: payoutAge || 60,
        riders: [],
        reason: '锁定长期稳定养老现金流',
        matchedRuleName: '本地规则匹配'
      });
    }

    if (/增额|终身寿|教育金|储蓄|传承|传世盈佳|传世鑫选/.test(sanitized)) {
      goals.push('whole_life');
      var wlPrem = annualBudget > 0 ? annualBudget : 50000;
      recs.push({
        productId: 'prod_wl_legacy',
        productCode: '',
        productName: '传世盈佳/传世鑫选增额终身寿',
        category: 'whole_life',
        matchKeywords: ['传世盈佳', '传世鑫选', '增额终身寿', '盈佳', '鑫选'],
        planTier: '标准版',
        amountMode: 'premium',
        amountValue: wlPrem,
        estimatedAnnualPremium: wlPrem,
        paymentPeriod: payPeriod || '5年',
        coveragePeriod: '终身',
        payoutAge: null,
        riders: [],
        reason: '兼顾教育储备、稳健增值与灵活规划',
        matchedRuleName: '本地规则匹配'
      });
    }

    if (recs.length === 0) {
      goals.push('critical_illness');
      recs.push({
        productId: 'prod_ci_core',
        productCode: '',
        productName: '友如意重疾保障计划',
        category: 'critical_illness',
        matchKeywords: ['友如意', '重疾', '星享'],
        planTier: '星享版',
        amountMode: annualBudget > 0 && explicitCoverage === 0 ? 'premium' : 'coverage',
        amountValue: explicitCoverage > 0 ? explicitCoverage : (annualBudget > 0 ? annualBudget : 500000),
        estimatedAnnualPremium: annualBudget > 0 ? annualBudget : 8500,
        paymentPeriod: payPeriod || '20年',
        coveragePeriod: '终身',
        payoutAge: null,
        riders: riders,
        reason: '根据客户年龄与预算生成的本地基础重疾方案',
        matchedRuleName: '本地规则默认兜底'
      });
    }

    var appOcc = inferOccupationMeta(appAge, sanitized);
    var insOcc = relation === 'self' ? appOcc : inferOccupationMeta(insAge, sanitized);

    var activeStrat = getActiveStrategy();
    var matchedStratNames = [];
    if (activeStrat && Array.isArray(activeStrat.rules) && activeStrat.rules.length > 0) {
      var stratApplied = applyStrategyRulesToRecommendations(recs, {
        age: insAge,
        annualBudget: annualBudget,
        goals: goals,
        payPeriod: payPeriod,
        payoutAge: payoutAge,
        riders: riders
      }, activeStrat);
      recs = stratApplied.recommendations;
      matchedStratNames = stratApplied.matchedNames;
    }

    if (goals.indexOf('pension') !== -1 && !payPeriod) {
      payPeriod = '20年';
    }

    var serverLike = {
      engineMode: 'local_fallback',
      model: 'local-rules',
      latencyMs: 0,
      summary: '已从描述中识别：' + (relation === 'self' ? '本人投保' : (relation === 'child' ? '为子女投保' : (relation === 'spouse' ? '为配偶投保' : '为父母投保'))) +
        '（被保人 ' + insAge + ' 岁' + (insGender === 'F' ? '女' : '男') + '），匹配 ' + recs.length + ' 款产品。',
      warnings: ['云端 AI 暂不可用，已自动切换本地规则解析'],
      matchedRules: matchedStratNames.length > 0
        ? matchedStratNames.map(function (n, idx) { return { id: 'strat_' + idx, name: n, category: 'combo', guidanceNote: '' }; })
        : [{ id: 'local_fallback', name: '本地规则解析', category: 'combo', guidanceNote: '离线兜底解析' }],
      customer: {
        relation: relation,
        relationCode: relationCode,
        applicant: {
          gender: appGender,
          age: appAge,
          occupationKeyword: appOcc.name,
          occupationCode: appOcc.code,
          occupationName: appOcc.name,
          occupationType: appOcc.type
        },
        insured: {
          gender: insGender,
          age: insAge,
          occupationKeyword: insOcc.name,
          occupationCode: insOcc.code,
          occupationName: insOcc.name,
          occupationType: insOcc.type,
          hasSocialSecurity: hasSocialSecurity
        },
        annualBudget: annualBudget || null,
        preferredPaymentPeriod: payPeriod || '',
        goals: goals
      },
      recommendations: recs
    };

    return {
      result: hydratePlanWithLocalPii(serverLike, prep.localPii),
      quota: null,
      maskedCount: prep.maskedCount,
      rawText: text,
      sanitizedText: prep.sanitizedText
    };
  }

  function analyzeCustomerText(rawText, options) {
    var opts = options || {};
    var cleanRaw = String(rawText || '').trim();
    var prep = sanitizeInputForCloud(cleanRaw);
    if (!prep.sanitizedText) {
      return Promise.reject(new Error('请输入客户情况描述'));
    }

    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') {
      if (opts.allowLocalFallback !== false) {
        return Promise.resolve(parseCustomerTextLocally(cleanRaw));
      }
      return Promise.reject(new Error('账号客户端未就绪'));
    }

    var activeStrat = getActiveStrategy();
    var payloadBody = { text: prep.sanitizedText };
    if (activeStrat && activeStrat.source !== 'builtin' && Array.isArray(activeStrat.rules) && activeStrat.rules.length > 0) {
      payloadBody.customStrategy = {
        name: activeStrat.name || '端侧策略',
        rules: activeStrat.rules
      };
    }

    var ensure = typeof ac.ensureSession === 'function' ? ac.ensureSession().catch(function () { return null; }) : Promise.resolve(null);
    return ensure.then(function () {
      return ac.apiRequest('POST', '/api/v1/ai/analyze', payloadBody, { timeoutMs: 45000 });
    }).then(function (res) {
      if (!res || !res.ok || !res.data || res.data.ok === false) {
        var err = new Error((res && res.data && res.data.error) || 'AI 分析失败');
        err.status = res && res.status;
        err.access = res && res.data && res.data.access;
        throw err;
      }
      cachedConfigAt = 0; // 下次刷新余次
      var hydrated = hydratePlanWithLocalPii(res.data.result, prep.localPii);
      return {
        result: hydrated,
        quota: res.data.quota || null,
        maskedCount: prep.maskedCount,
        rawText: cleanRaw,
        sanitizedText: prep.sanitizedText
      };
    }).catch(function (err) {
      var status = err && err.status;
      if (status === 403 || status === 429 || opts.allowLocalFallback === false) {
        throw err;
      }
      return parseCustomerTextLocally(cleanRaw);
    });
  }

  var GOAL_LABELS_MAP = {
    medical: '医疗保障',
    critical_illness: '重疾保障',
    annuity: '养老金/年金规划',
    pension: '个人养老金税优规划',
    whole_life: '稳健储蓄/教育金/传承',
    accident: '意外保障',
    term_life: '定期寿险保障'
  };

  function buildOptimizedTextFromExtracted(extracted) {
    if (!extracted || typeof extracted !== 'object') return '';
    var app = extracted.applicant || {};
    var ins = extracted.insured || {};
    var rel = extracted.relation || 'self';
    var relLabel = rel === 'child' ? '为子女投保' : (rel === 'spouse' ? '为配偶投保' : (rel === 'parent' ? '为父母投保' : '本人投保'));
    var appGender = app.gender === 'F' ? '女' : '男';
    var insGender = ins.gender === 'F' ? '女' : '男';
    var parts = [];
    if (rel === 'self') {
      parts.push((ins.age || 35) + '岁' + insGender + '性，' + relLabel);
    } else {
      parts.push((app.age || 35) + '岁' + appGender + '性投保人' + relLabel + '（被保人' + (ins.age || 0) + '岁' + insGender + '性）');
    }
    parts.push(ins.hasSocialSecurity === false ? '无社保' : '有社保');
    var budget = Number(extracted.annualBudget || 0);
    if (budget > 0) {
      var bStr = (budget >= 10000 && budget % 10000 === 0) ? (budget / 10000) + '万元' : budget + '元';
      parts.push('年预算约' + bStr);
    }
    if (extracted.preferredPaymentPeriod) {
      parts.push('期望交费期' + extracted.preferredPaymentPeriod);
    }
    if (Array.isArray(extracted.goals) && extracted.goals.length > 0) {
      var gLabels = extracted.goals.map(function (g) { return GOAL_LABELS_MAP[g] || g; }).filter(Boolean);
      if (gLabels.length > 0) {
        parts.push('核心需求：' + gLabels.join('、'));
      }
    }
    return parts.join('，') + '。';
  }

  function buildOptimizeTipsLocal(extracted) {
    var tips = [];
    if (!extracted || !Number(extracted.annualBudget || 0)) {
      tips.push('建议补充年交保费预算范围');
    }
    if (!extracted || !extracted.preferredPaymentPeriod) {
      tips.push('可指定期望交费年限（如10年/20年）');
    }
    if (!extracted || !Array.isArray(extracted.goals) || extracted.goals.length === 0) {
      tips.push('可补充重点保障方向（医疗/重疾/养老/教育金等）');
    }
    return tips;
  }

  function optimizeRequirementTextLocally(rawText) {
    var text = String(rawText || '').trim();
    var prep = sanitizeInputForCloud(text);
    var parsed = parseCustomerTextLocally(text);
    var cust = (parsed && parsed.result && parsed.result.customer) || {};
    if (Array.isArray(cust.goals) && cust.goals.indexOf('pension') !== -1 && !cust.preferredPaymentPeriod) {
      cust.preferredPaymentPeriod = '20年';
    }
    var optimizedText = buildOptimizedTextFromExtracted(cust) || text;
    return {
      result: {
        optimizedText: optimizedText,
        extracted: cust,
        tips: buildOptimizeTipsLocal(cust),
        engineMode: 'rules_fallback',
        model: 'local-rule-v1'
      },
      quota: null,
      maskedCount: prep.maskedCount,
      rawText: text,
      sanitizedText: prep.sanitizedText
    };
  }

  function optimizeRequirementText(rawText, options) {
    var opts = options || {};
    var cleanRaw = String(rawText || '').trim();
    var prep = sanitizeInputForCloud(cleanRaw);
    if (!prep.sanitizedText) {
      return Promise.reject(new Error('请输入客户需求描述'));
    }

    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') {
      if (opts.allowLocalFallback !== false) {
        return Promise.resolve(optimizeRequirementTextLocally(cleanRaw));
      }
      return Promise.reject(new Error('账号客户端未就绪'));
    }

    var ensure = typeof ac.ensureSession === 'function' ? ac.ensureSession().catch(function () { return null; }) : Promise.resolve(null);
    return ensure.then(function () {
      return ac.apiRequest('POST', '/api/v1/ai/optimize', { text: prep.sanitizedText }, { timeoutMs: 35000 });
    }).then(function (res) {
      if (!res || !res.ok || !res.data || res.data.ok === false) {
        var err = new Error((res && res.data && res.data.error) || '需求优化失败');
        err.status = res && res.status;
        err.access = res && res.data && res.data.access;
        throw err;
      }
      cachedConfigAt = 0;
      var serverRes = res.data.result || {};
      var hydratedCust = hydratePlanWithLocalPii({ customer: serverRes.extracted || {} }, prep.localPii).customer;
      var optText = String(serverRes.optimizedText || '').trim() || buildOptimizedTextFromExtracted(hydratedCust) || cleanRaw;
      if (prep.localPii && prep.localPii.applicantName) {
        optText = optText.replace(/投保人甲|客户甲/g, prep.localPii.applicantName);
      }
      if (prep.localPii && prep.localPii.insuredName) {
        optText = optText.replace(/被保人乙|被保人甲/g, prep.localPii.insuredName);
      }
      return {
        result: {
          optimizedText: optText,
          extracted: hydratedCust,
          tips: Array.isArray(serverRes.tips) ? serverRes.tips : buildOptimizeTipsLocal(hydratedCust),
          engineMode: serverRes.engineMode || 'llm',
          model: serverRes.model || ''
        },
        quota: res.data.quota || null,
        maskedCount: prep.maskedCount,
        rawText: cleanRaw,
        sanitizedText: prep.sanitizedText
      };
    }).catch(function (err) {
      var status = err && err.status;
      if (status === 403 || status === 429 || opts.allowLocalFallback === false) {
        throw err;
      }
      return optimizeRequirementTextLocally(cleanRaw);
    });
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      if (typeof FileReader === 'undefined') {
        reject(new Error('当前环境不支持音频编码'));
        return;
      }
      var reader = new FileReader();
      reader.onloadend = function () {
        var res = String(reader.result || '');
        var idx = res.indexOf(',');
        resolve(idx !== -1 ? res.slice(idx + 1) : res);
      };
      reader.onerror = function () {
        reject(new Error('读取录音数据失败'));
      };
      reader.readAsDataURL(blob);
    });
  }

  function transcribeAudioBlob(blob, filename) {
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') {
      return Promise.reject(new Error('账号客户端未就绪'));
    }
    return blobToBase64(blob).then(function (b64) {
      return ac.apiRequest('POST', '/api/v1/ai/transcribe', {
        audioBase64: b64,
        filename: filename || 'voice.webm',
        mimeType: (blob && blob.type) || 'audio/webm'
      }, { timeoutMs: 30000 });
    }).then(function (res) {
      if (!res || !res.ok || !res.data || res.data.ok === false) {
        throw new Error((res && res.data && res.data.error) || '语音转文字失败');
      }
      return String(res.data.text || '').trim();
    });
  }

  function isValidAutofillPlan(plan) {
    if (!plan || typeof plan !== 'object' || plan.type !== AUTOFILL_PLAN_KEY) return false;
    var ts = Number(plan.createdAt || 0);
    if (ts > 0 && (Date.now() - ts) > AUTOFILL_TTL_MS) return false;
    if (!Array.isArray(plan.items) || plan.items.length === 0) return false;
    return true;
  }

  function saveAutofillPlan(plan) {
    var payload = Object.assign({}, plan || {}, {
      type: AUTOFILL_PLAN_KEY,
      createdAt: (plan && plan.createdAt) || Date.now()
    });
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(AUTOFILL_PLAN_KEY, JSON.stringify(payload));
      }
    } catch (e) {}
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        var obj = {};
        obj[AUTOFILL_PLAN_KEY] = payload;
        chrome.storage.local.set(obj);
      }
    } catch (e2) {}
    return payload;
  }

  function readAutofillPlanSync() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        var raw = localStorage.getItem(AUTOFILL_PLAN_KEY);
        if (raw) {
          var parsed = safeJsonParse(raw);
          if (isValidAutofillPlan(parsed)) return parsed;
          localStorage.removeItem(AUTOFILL_PLAN_KEY);
        }
      }
    } catch (e) {}
    return null;
  }

  function readAutofillPlanAsync(cb) {
    var localPlan = readAutofillPlanSync();
    if (localPlan) {
      if (typeof cb === 'function') cb(localPlan);
      return Promise.resolve(localPlan);
    }
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && chrome.storage.local.get) {
        return new Promise(function (resolve) {
          chrome.storage.local.get(AUTOFILL_PLAN_KEY, function (res) {
            var p = res && res[AUTOFILL_PLAN_KEY];
            if (isValidAutofillPlan(p)) {
              try {
                if (typeof localStorage !== 'undefined' && localStorage) {
                  localStorage.setItem(AUTOFILL_PLAN_KEY, JSON.stringify(p));
                }
              } catch (err) {}
              if (typeof cb === 'function') cb(p);
              resolve(p);
            } else {
              if (p) clearAutofillPlan();
              if (typeof cb === 'function') cb(null);
              resolve(null);
            }
          });
        });
      }
    } catch (e) {}
    if (typeof cb === 'function') cb(null);
    return Promise.resolve(null);
  }

  function clearAutofillPlan() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.removeItem(AUTOFILL_PLAN_KEY);
      }
    } catch (e) {}
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && chrome.storage.local.remove) {
        chrome.storage.local.remove(AUTOFILL_PLAN_KEY);
      }
    } catch (e2) {}
  }

  function readPlanHistory() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        var arr = safeJsonParse(localStorage.getItem(PLAN_HISTORY_KEY));
        return Array.isArray(arr) ? arr : [];
      }
    } catch (e) {}
    return [];
  }

  function pushPlanHistory(plan) {
    if (!plan || typeof plan !== 'object') return [];
    var list = readPlanHistory().filter(function (x) {
      return x && x.id !== plan.id;
    });
    var entry = Object.assign({}, plan, {
      id: plan.id || ('hist_' + Date.now()),
      savedAt: Date.now()
    });
    var next = [entry].concat(list).slice(0, 5);
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(PLAN_HISTORY_KEY, JSON.stringify(next));
      }
    } catch (e) {}
    return next;
  }

  function normDiffToken(val) {
    return String(val || '').toLowerCase().replace(/[\s\-_()（）【】\[\]\/·交期]/g, '');
  }

  function computePlanDiff(aiSuggestion, actualOutcome) {
    var ai = aiSuggestion || {};
    var act = actualOutcome || {};
    var aiCust = ai.customer || {};
    var aiApp = aiCust.applicant || {};
    var aiIns = aiCust.insured || {};
    var actCust = act.customer || null;

    var customerChangedFields = [];
    if (actCust) {
      if (actCust.relation && aiCust.relation && actCust.relation !== aiCust.relation) {
        customerChangedFields.push('relation');
      }
      var actApp = actCust.applicant || {};
      var actIns = actCust.insured || {};
      if (actApp.age !== undefined && Number(actApp.age) !== Number(aiApp.age)) {
        customerChangedFields.push('applicantAge');
      }
      if (actApp.gender && aiApp.gender && actApp.gender !== aiApp.gender) {
        customerChangedFields.push('applicantGender');
      }
      if (actIns.age !== undefined && Number(actIns.age) !== Number(aiIns.age)) {
        customerChangedFields.push('insuredAge');
      }
      if (actIns.gender && aiIns.gender && actIns.gender !== aiIns.gender) {
        customerChangedFields.push('insuredGender');
      }
      if (actIns.hasSocialSecurity !== undefined && aiIns.hasSocialSecurity !== undefined &&
          Boolean(actIns.hasSocialSecurity) !== Boolean(aiIns.hasSocialSecurity)) {
        customerChangedFields.push('hasSocialSecurity');
      }
    }

    var aiItems = Array.isArray(ai.items) ? ai.items.filter(function (x) { return x && x.enabled !== false; }) : [];
    var primaryAi = aiItems[0] || null;
    var finalProp = act.finalProposal || null;
    var finalPlans = (finalProp && Array.isArray(finalProp.planList)) ? finalProp.planList : [];
    var actualMain = null;
    for (var fi = 0; fi < finalPlans.length; fi++) {
      if (finalPlans[fi] && (finalPlans[fi].isMain || fi === 0)) {
        actualMain = finalPlans[fi];
        break;
      }
    }
    var actualProd = act.selectedProduct || (actualMain ? {
      productCode: actualMain.productCode || actualMain.planCode || '',
      productName: actualMain.productName || actualMain.planName || '',
      subPlanName: actualMain.subPlanName || ''
    } : null);

    var productAdopted = null;
    var productMatchType = 'pending';
    if (actualProd && (actualProd.productCode || actualProd.productName)) {
      var actCodeNorm = normDiffToken(actualProd.productCode);
      var actNameNorm = normDiffToken(actualProd.productName);
      for (var aiIdx = 0; aiIdx < aiItems.length; aiIdx++) {
        var it = aiItems[aiIdx];
        var itCode = normDiffToken(it.productCode);
        var itName = normDiffToken(it.productName);
        if (itCode && actCodeNorm && itCode === actCodeNorm) {
          productAdopted = true;
          productMatchType = 'exact_code';
          break;
        }
        if (itName && actNameNorm && (actNameNorm.indexOf(itName) !== -1 || itName.indexOf(actNameNorm) !== -1)) {
          productAdopted = true;
          productMatchType = 'name_match';
          break;
        }
        var kws = Array.isArray(it.matchKeywords) ? it.matchKeywords : [];
        var kwMatched = kws.some(function (kw) {
          var nkw = normDiffToken(kw);
          return nkw && actNameNorm.indexOf(nkw) !== -1;
        });
        if (kwMatched) {
          productAdopted = true;
          productMatchType = 'name_match';
          break;
        }
      }
      if (productAdopted === null) {
        productAdopted = false;
        productMatchType = 'changed';
      }
    }

    var paramsChanged = [];
    var actParams = act.selectedParams || {};
    var actPayPeriod = (actualMain && actualMain.paymentPeriod) || actParams['交费期间'] || actParams['交费期'] || '';
    if (primaryAi && primaryAi.paymentPeriod && actPayPeriod) {
      if (normDiffToken(primaryAi.paymentPeriod) !== normDiffToken(actPayPeriod)) {
        paramsChanged.push('paymentPeriod');
      }
    }
    var actCovPeriod = (actualMain && actualMain.coveragePeriod) || actParams['保险期间'] || actParams['保障期间'] || '';
    if (primaryAi && primaryAi.coveragePeriod && actCovPeriod) {
      if (normDiffToken(primaryAi.coveragePeriod) !== normDiffToken(actCovPeriod)) {
        paramsChanged.push('coveragePeriod');
      }
    }

    var recRiders = [];
    aiItems.forEach(function (it) {
      if (Array.isArray(it.riders)) {
        it.riders.forEach(function (r) {
          var lbl = typeof r === 'object' && r ? (r.name || r.code || '') : String(r || '');
          if (lbl && recRiders.indexOf(lbl) === -1) recRiders.push(lbl);
        });
      }
    });
    var actRiders = Array.isArray(act.selectedRiders) && act.selectedRiders.length > 0
      ? act.selectedRiders.slice()
      : finalPlans.filter(function (p, idx) { return p && !p.isMain && idx > 0; }).map(function (p) { return p.productName || p.planName || p.productCode || ''; }).filter(Boolean);

    var adoptedRiders = 0;
    recRiders.forEach(function (rr) {
      var rNorm = normDiffToken(rr.replace(/\([^)]*\)/g, ''));
      var matched = actRiders.some(function (ar) {
        var arStr = typeof ar === 'object' && ar ? (ar.name || ar.code || '') : String(ar || '');
        var arNorm = normDiffToken(arStr.replace(/\([^)]*\)/g, ''));
        return rNorm && arNorm && (arNorm.indexOf(rNorm) !== -1 || rNorm.indexOf(arNorm) !== -1);
      });
      if (matched) adoptedRiders += 1;
    });

    var riderRate = recRiders.length > 0 ? Math.round((adoptedRiders / recRiders.length) * 100) / 100 : null;
    var riderAdoption = {
      recommendedCount: recRiders.length,
      adoptedCount: adoptedRiders,
      extraCount: Math.max(0, actRiders.length - adoptedRiders),
      rate: riderRate
    };

    var suggestedAmount = primaryAi ? Number(primaryAi.amountValue || 0) : 0;
    var premRes = act.premiumResult || {};
    var actualAmount = 0;
    if (primaryAi && primaryAi.amountMode === 'premium') {
      actualAmount = Number((actualMain && actualMain.annualPremium) || premRes.annualPremium || premRes.totalPremium || 0);
    } else {
      actualAmount = Number((actualMain && actualMain.coverage) || premRes.coverage || premRes.annualPremium || 0);
    }
    var diffAmount = (suggestedAmount > 0 && actualAmount > 0) ? (actualAmount - suggestedAmount) : null;
    var diffPercent = (suggestedAmount > 0 && actualAmount > 0)
      ? Math.round(((actualAmount - suggestedAmount) / suggestedAmount) * 100)
      : null;

    var parts = [];
    if (productAdopted === true) parts.push('产品已采纳');
    else if (productAdopted === false) parts.push('已更换产品');
    if (recRiders.length > 0 && actRiders.length > 0) {
      parts.push('附加险 ' + adoptedRiders + '/' + recRiders.length);
    }
    if (diffPercent !== null) {
      parts.push(diffPercent === 0 ? '额度一致' : ('额度偏差 ' + (diffPercent > 0 ? '+' : '') + diffPercent + '%'));
    }
    if (customerChangedFields.length > 0) {
      parts.push('客户改 ' + customerChangedFields.length + ' 项');
    }

    return {
      customerChangedFields: customerChangedFields,
      productAdopted: productAdopted,
      productMatchType: productMatchType,
      paramsChanged: paramsChanged,
      riderAdoption: riderAdoption,
      amountDiff: {
        suggestedAmount: suggestedAmount,
        actualAmount: actualAmount,
        diffAmount: diffAmount,
        diffPercent: diffPercent
      },
      summaryText: parts.join(' · ') || '进行中'
    };
  }

  function readIterationRecords() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        var arr = safeJsonParse(localStorage.getItem(ITERATION_RECORDS_KEY));
        return Array.isArray(arr) ? arr : [];
      }
    } catch (e) {}
    return [];
  }

  function writeIterationRecords(records) {
    var sorted = (Array.isArray(records) ? records : [])
      .filter(function (x) { return x && typeof x === 'object' && x.id; })
      .sort(function (a, b) { return Number(b.updatedAt || b.createdAt || 0) - Number(a.updatedAt || a.createdAt || 0); })
      .slice(0, MAX_ITERATION_RECORDS);
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(ITERATION_RECORDS_KEY, JSON.stringify(sorted));
      }
    } catch (e) {}
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && chrome.storage.local.set) {
        var obj = {};
        obj[ITERATION_RECORDS_KEY] = sorted;
        chrome.storage.local.set(obj);
      }
    } catch (e2) {}
    return sorted;
  }

  function readIterationRecordsAsync(cb) {
    var localList = readIterationRecords();
    if (localList.length > 0) {
      if (typeof cb === 'function') cb(localList);
      return Promise.resolve(localList);
    }
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && chrome.storage.local.get) {
        return new Promise(function (resolve) {
          chrome.storage.local.get(ITERATION_RECORDS_KEY, function (res) {
            var arr = res && Array.isArray(res[ITERATION_RECORDS_KEY]) ? res[ITERATION_RECORDS_KEY] : [];
            if (arr.length > 0) {
              try {
                if (typeof localStorage !== 'undefined' && localStorage) {
                  localStorage.setItem(ITERATION_RECORDS_KEY, JSON.stringify(arr));
                }
              } catch (err) {}
            }
            if (typeof cb === 'function') cb(arr);
            resolve(arr);
          });
        });
      }
    } catch (e) {}
    if (typeof cb === 'function') cb(localList);
    return Promise.resolve(localList);
  }

  function createIterationRecord(plan, inputMeta) {
    var p = plan || {};
    var meta = inputMeta || {};
    var rawText = String(meta.rawText || p.rawInput || '').trim();
    var prep = sanitizeInputForCloud(rawText);
    var now = Date.now();
    var rec = {
      id: 'airec_' + now + '_' + Math.random().toString(36).slice(2, 7),
      planId: p.id || ('plan_' + now),
      status: 'started',
      createdAt: now,
      updatedAt: now,
      input: {
        rawText: rawText,
        sanitizedText: String(meta.sanitizedText || prep.sanitizedText || ''),
        maskedCount: typeof meta.maskedCount === 'number' ? meta.maskedCount : prep.maskedCount
      },
      aiSuggestion: {
        engineMode: p.engineMode || 'rules_fallback',
        model: p.model || '',
        summary: p.summary || '',
        matchedRules: Array.isArray(p.matchedRules) ? p.matchedRules.slice() : [],
        customer: p.customer ? JSON.parse(JSON.stringify(p.customer)) : {},
        items: Array.isArray(p.items) ? JSON.parse(JSON.stringify(p.items)) : []
      },
      actualOutcome: {
        customer: null,
        selectedProduct: null,
        selectedParams: {},
        selectedRiders: [],
        premiumResult: null,
        finalProposal: null
      },
      stepTrace: [{ step: 'home', ts: now, action: 'smart_create', detail: '发起 AI 智能创建' }],
      diffSummary: null
    };
    rec.diffSummary = computePlanDiff(rec.aiSuggestion, rec.actualOutcome);
    var list = readIterationRecords().filter(function (x) { return x && x.id !== rec.id; });
    writeIterationRecords([rec].concat(list));
    return rec;
  }

  function updateIterationRecord(recordId, patchOrFn) {
    if (!recordId) return null;
    var list = readIterationRecords();
    var idx = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === recordId) {
        idx = i;
        break;
      }
    }
    if (idx === -1) return null;
    var rec = list[idx];
    if (typeof patchOrFn === 'function') {
      patchOrFn(rec);
    } else if (patchOrFn && typeof patchOrFn === 'object') {
      Object.assign(rec, patchOrFn);
    }
    rec.updatedAt = Date.now();
    rec.diffSummary = computePlanDiff(rec.aiSuggestion, rec.actualOutcome);
    list[idx] = rec;
    writeIterationRecords(list);
    return rec;
  }

  function recordStepProgress(recordId, step, action, detail, outcomePatch) {
    if (!recordId) return null;
    return updateIterationRecord(recordId, function (rec) {
      rec.actualOutcome = rec.actualOutcome || {
        customer: null,
        selectedProduct: null,
        selectedParams: {},
        selectedRiders: [],
        premiumResult: null,
        finalProposal: null
      };
      if (outcomePatch && typeof outcomePatch === 'object') {
        if (outcomePatch.customer) rec.actualOutcome.customer = outcomePatch.customer;
        if (outcomePatch.selectedProduct) rec.actualOutcome.selectedProduct = outcomePatch.selectedProduct;
        if (outcomePatch.selectedParams) {
          rec.actualOutcome.selectedParams = Object.assign({}, rec.actualOutcome.selectedParams || {}, outcomePatch.selectedParams);
        }
        if (Array.isArray(outcomePatch.selectedRiders)) {
          rec.actualOutcome.selectedRiders = outcomePatch.selectedRiders.slice();
        }
        if (outcomePatch.premiumResult) {
          rec.actualOutcome.premiumResult = Object.assign({}, rec.actualOutcome.premiumResult || {}, outcomePatch.premiumResult);
        }
        if (outcomePatch.finalProposal) {
          rec.actualOutcome.finalProposal = outcomePatch.finalProposal;
          rec.status = 'completed';
        }
      }
      if (rec.status === 'started') rec.status = 'in_progress';
      var trace = Array.isArray(rec.stepTrace) ? rec.stepTrace : [];
      var last = trace[trace.length - 1];
      if (!last || last.step !== step || last.action !== action || last.detail !== detail) {
        trace.push({ step: step || '', ts: Date.now(), action: action || '', detail: detail || '' });
        if (trace.length > 40) trace = trace.slice(trace.length - 40);
      }
      rec.stepTrace = trace;
    });
  }

  function deleteIterationRecord(recordId) {
    if (!recordId) return [];
    var next = readIterationRecords().filter(function (x) { return x && x.id !== recordId; });
    return writeIterationRecords(next);
  }

  function clearIterationRecords() {
    return writeIterationRecords([]);
  }

  function maskCustomerObj(cust) {
    if (!cust || typeof cust !== 'object') return cust;
    var copy = JSON.parse(JSON.stringify(cust));
    if (copy.applicant && typeof copy.applicant === 'object') copy.applicant.name = '[已脱敏]';
    if (copy.insured && typeof copy.insured === 'object') copy.insured.name = '[已脱敏]';
    return copy;
  }

  function buildExportPayload(records, options) {
    var opts = options || {};
    var maskedOnly = opts.maskedOnly !== false;
    var list = Array.isArray(records) ? records : readIterationRecords();
    return list.map(function (rec) {
      var copy = JSON.parse(JSON.stringify(rec || {}));
      if (maskedOnly) {
        if (copy.input) {
          copy.input.rawText = copy.input.sanitizedText || '[已脱敏]';
        }
        if (copy.aiSuggestion && copy.aiSuggestion.customer) {
          copy.aiSuggestion.customer = maskCustomerObj(copy.aiSuggestion.customer);
        }
        if (copy.actualOutcome) {
          if (copy.actualOutcome.customer) {
            copy.actualOutcome.customer = maskCustomerObj(copy.actualOutcome.customer);
          }
          if (copy.actualOutcome.finalProposal && Array.isArray(copy.actualOutcome.finalProposal.customerList)) {
            copy.actualOutcome.finalProposal.customerList = copy.actualOutcome.finalProposal.customerList.map(function (c) {
              return Object.assign({}, c, { name: '[已脱敏]' });
            });
          }
        }
      }
      return copy;
    });
  }

  function exportIterationRecordsJson(options) {
    var payload = buildExportPayload(null, options);
    return JSON.stringify(payload, null, 2);
  }

  function csvCell(val) {
    var s = String(val === null || val === undefined ? '' : val);
    if (/[",\n\r]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function exportIterationRecordsCsv(options) {
    var payload = buildExportPayload(null, options);
    var headers = [
      '记录ID', '创建时间', '状态', '输入文本', '引擎模式',
      'AI推荐产品', 'AI推荐附加险', 'AI建议金额',
      '实际产品', '实际交费期', '实际附加险', '实际保额', '实际年交保费',
      '产品是否采纳', '附加险采纳率', '客户修改项', '建议书ID'
    ];
    var rows = [headers.map(csvCell).join(',')];
    payload.forEach(function (rec) {
      var ai = rec.aiSuggestion || {};
      var act = rec.actualOutcome || {};
      var diff = rec.diffSummary || computePlanDiff(ai, act);
      var aiItems = Array.isArray(ai.items) ? ai.items : [];
      var aiMain = aiItems[0] || {};
      var aiProdsStr = aiItems.map(function (x) { return x.productName || x.productCode || ''; }).filter(Boolean).join('; ');
      var aiRidersStr = aiItems.reduce(function (acc, it) {
        return acc.concat(Array.isArray(it.riders) ? it.riders : []);
      }, []).map(function (r) { return typeof r === 'object' && r ? (r.name || r.code) : String(r); }).filter(Boolean).join('; ');

      var fp = act.finalProposal || {};
      var fpPlans = Array.isArray(fp.planList) ? fp.planList : [];
      var fpMain = fpPlans[0] || {};
      var actProdName = (act.selectedProduct && (act.selectedProduct.productName || act.selectedProduct.productCode)) ||
        fpMain.productName || fpMain.planName || fpMain.productCode || '';
      var actPay = fpMain.paymentPeriod || (act.selectedParams && (act.selectedParams['交费期间'] || act.selectedParams['交费期'])) || '';
      var actRiders = Array.isArray(act.selectedRiders) && act.selectedRiders.length > 0
        ? act.selectedRiders
        : fpPlans.filter(function (p, i) { return i > 0 && p; }).map(function (p) { return p.productName || p.planName || p.productCode || ''; });
      var actCov = fpMain.coverage || (act.premiumResult && act.premiumResult.coverage) || '';
      var actPrem = fpMain.annualPremium || (act.premiumResult && act.premiumResult.annualPremium) || '';

      var row = [
        rec.id || '',
        rec.createdAt ? new Date(rec.createdAt).toISOString() : '',
        rec.status || '',
        (rec.input && (rec.input.rawText || rec.input.sanitizedText)) || '',
        ai.engineMode || '',
        aiProdsStr,
        aiRidersStr,
        aiMain.amountValue || '',
        actProdName,
        actPay,
        actRiders.map(function (r) { return typeof r === 'object' && r ? (r.name || r.code) : String(r); }).filter(Boolean).join('; '),
        actCov,
        actPrem,
        diff.productAdopted === null ? '' : (diff.productAdopted ? '是' : '否'),
        diff.riderAdoption && diff.riderAdoption.rate !== null ? String(Math.round(diff.riderAdoption.rate * 100)) + '%' : '',
        Array.isArray(diff.customerChangedFields) ? diff.customerChangedFields.join('; ') : '',
        fp.proposalId || ''
      ];
      rows.push(row.map(csvCell).join(','));
    });
    return '\uFEFF' + rows.join('\n');
  }

  // =========================================================================
  // 端侧推荐策略、Cloudflare 下发缓存、策略代码编解码与策略大厅 API
  // =========================================================================

  function storageWriteDual(key, val) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        if (val === null || val === undefined) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(val));
      }
    } catch (e) {}
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        if (val === null || val === undefined && chrome.storage.local.remove) {
          chrome.storage.local.remove(key);
        } else if (chrome.storage.local.set) {
          var obj = {};
          obj[key] = val;
          chrome.storage.local.set(obj);
        }
      }
    } catch (e2) {}
  }

  function storageReadLocal(key) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        return safeJsonParse(localStorage.getItem(key));
      }
    } catch (e) {}
    return null;
  }

  function normalizeStrategyRule(r) {
    var obj = r && typeof r === 'object' ? r : {};
    return {
      demand: String(obj.demand || 'pension').trim(),
      minAge: Number.isFinite(Number(obj.minAge)) ? Number(obj.minAge) : 0,
      maxAge: Number.isFinite(Number(obj.maxAge)) ? Number(obj.maxAge) : 105,
      minBudget: Math.max(0, Number(obj.minBudget || 0)),
      maxBudget: Math.max(0, Number(obj.maxBudget || 0)),
      productId: String(obj.productId || '').trim(),
      productName: String(obj.productName || '').trim(),
      productCode: String(obj.productCode || '').trim(),
      planTier: String(obj.planTier || '').trim(),
      amountMode: (obj.amountMode === 'premium' || obj.amountMode === 'plan' || obj.amountMode === 'unit') ? obj.amountMode : 'coverage',
      amountValue: Math.max(0, Number(obj.amountValue || 0)),
      paymentPeriod: String(obj.paymentPeriod || '').trim(),
      coveragePeriod: String(obj.coveragePeriod || '').trim(),
      payoutAge: (obj.payoutAge !== null && obj.payoutAge !== undefined && obj.payoutAge !== '') ? Number(obj.payoutAge) : null,
      riders: Array.isArray(obj.riders)
        ? obj.riders.map(function (x) { return String(x || '').trim(); }).filter(Boolean)
        : String(obj.riders || '').split(/[,，、]+/).map(function (x) { return x.trim(); }).filter(Boolean),
      reason: String(obj.reason || '').trim()
    };
  }

  function normalizeStrategyPackage(raw, defaultSource) {
    var s = raw && typeof raw === 'object' ? raw : {};
    return {
      id: String(s.id || ('strat_' + Date.now())),
      shareCode: String(s.shareCode || '').trim(),
      name: String(s.name || '我的推荐策略').trim(),
      description: String(s.description || '').trim(),
      authorName: String(s.authorName || '本地策略').trim(),
      source: String(s.source || defaultSource || 'custom'),
      isOfficial: Boolean(s.isOfficial),
      rules: Array.isArray(s.rules) ? s.rules.map(normalizeStrategyRule) : [],
      updatedAt: Number(s.updatedAt || Date.now())
    };
  }

  function getBuiltinDefaultStrategy() {
    return {
      id: 'builtin_default_strategy',
      shareCode: 'WS-PENSION20',
      name: '默认策略 · 个人养老金利享年年20年65-85',
      description: '个人养老金优先推荐友邦利享年年2026（20年交、65周岁起领至85周岁、12,000元/年）。',
      authorName: 'WonderSIS 官方',
      source: 'builtin',
      isOfficial: true,
      rules: [
        normalizeStrategyRule({
          demand: 'pension',
          minAge: 18,
          maxAge: 60,
          minBudget: 0,
          maxBudget: 0,
          productId: 'prod_pension_tax',
          productName: '友邦利享年年2026（个人养老金）',
          productCode: 'G_PPB',
          planTier: '个人养老金税优计划',
          amountMode: 'premium',
          amountValue: 12000,
          paymentPeriod: '20年',
          coveragePeriod: '至85周岁',
          payoutAge: 65,
          riders: [],
          reason: '个人养老金优先配置利享年年，20年交、65周岁起领至85周岁，兼顾每年12,000元个税抵扣上限'
        })
      ],
      updatedAt: 0
    };
  }

  function saveCloudStrategyFromConfig(cfg) {
    if (!cfg || !Array.isArray(cfg.strategyRules)) return null;
    var prodMap = {};
    (Array.isArray(cfg.products) ? cfg.products : []).forEach(function (p) {
      if (p && p.id) prodMap[p.id] = p;
    });
    var rules = [];
    cfg.strategyRules.forEach(function (r) {
      var cond = r.conditions || {};
      var goals = Array.isArray(cond.goals) ? cond.goals : [];
      var demand = goals[0] || r.category || 'pension';
      if (demand === 'tax_saving') demand = 'pension';
      if (demand === 'education' || demand === 'savings' || demand === 'legacy') demand = 'whole_life';
      (Array.isArray(r.recommendations) ? r.recommendations : []).forEach(function (rec) {
        var prod = prodMap[rec.productId] || {};
        rules.push(normalizeStrategyRule({
          demand: demand,
          minAge: cond.minAge ?? 0,
          maxAge: cond.maxAge ?? 105,
          minBudget: cond.minBudget ?? 0,
          maxBudget: cond.maxBudget ?? 0,
          productId: rec.productId || prod.id || '',
          productName: prod.name || rec.productId || '',
          productCode: prod.productCode || '',
          planTier: rec.planTier || (prod.planTiers && prod.planTiers[0]) || '',
          amountMode: rec.amountMode || prod.amountMode || 'premium',
          amountValue: rec.amountValue || prod.defaultAmount || 12000,
          paymentPeriod: rec.paymentPeriod || prod.defaultPaymentPeriod || '20年',
          coveragePeriod: rec.coveragePeriod || prod.defaultCoveragePeriod || '至85周岁',
          payoutAge: rec.payoutAge !== undefined ? rec.payoutAge : prod.defaultPayoutAge,
          riders: rec.riders || prod.defaultRiders || [],
          reason: rec.reasonTemplate || r.guidanceNote || ''
        }));
      });
    });
    var pkg = normalizeStrategyPackage({
      id: 'cloud_default_strategy',
      shareCode: 'CF-OFFICIAL',
      name: 'Cloudflare 云端推荐偏好',
      description: '由 Cloudflare 管理后台统一下发的需求推荐策略偏好',
      authorName: 'Cloudflare Admin',
      source: 'cloud',
      isOfficial: true,
      rules: rules,
      updatedAt: Date.now()
    }, 'cloud');
    storageWriteDual(CLOUD_STRATEGY_KEY, pkg);
    return pkg;
  }

  function getCloudDefaultStrategy() {
    var cached = storageReadLocal(CLOUD_STRATEGY_KEY);
    if (cached && Array.isArray(cached.rules) && cached.rules.length > 0) {
      return normalizeStrategyPackage(cached, 'cloud');
    }
    return getBuiltinDefaultStrategy();
  }

  function getActiveStrategy() {
    var saved = storageReadLocal(ACTIVE_STRATEGY_KEY);
    if (saved && Array.isArray(saved.rules) && saved.rules.length > 0) {
      return normalizeStrategyPackage(saved, saved.source || 'custom');
    }
    return getCloudDefaultStrategy();
  }

  function saveActiveStrategy(strategy) {
    var pkg = normalizeStrategyPackage(strategy, (strategy && strategy.source) || 'custom');
    pkg.updatedAt = Date.now();
    storageWriteDual(ACTIVE_STRATEGY_KEY, pkg);
    return pkg;
  }

  function resetActiveStrategyToCloud() {
    storageWriteDual(ACTIVE_STRATEGY_KEY, null);
    return getCloudDefaultStrategy();
  }

  function readMyStrategies() {
    var arr = storageReadLocal(MY_STRATEGIES_KEY);
    return Array.isArray(arr) ? arr.map(function (s) { return normalizeStrategyPackage(s, 'custom'); }) : [];
  }

  function saveMyStrategy(strategy) {
    var pkg = normalizeStrategyPackage(strategy, 'custom');
    pkg.updatedAt = Date.now();
    var list = readMyStrategies().filter(function (x) { return x.id !== pkg.id; });
    var next = [pkg].concat(list).slice(0, 30);
    storageWriteDual(MY_STRATEGIES_KEY, next);
    return pkg;
  }

  function deleteMyStrategy(id) {
    var next = readMyStrategies().filter(function (x) { return x.id !== id; });
    storageWriteDual(MY_STRATEGIES_KEY, next);
    return next;
  }

  function encodeStrategyCode(strategy) {
    var pkg = normalizeStrategyPackage(strategy, 'shared');
    var compact = {
      v: 1,
      n: pkg.name,
      d: pkg.description,
      r: pkg.rules
    };
    var jsonStr = JSON.stringify(compact);
    var b64 = '';
    if (typeof TextEncoder !== 'undefined' && typeof btoa === 'function') {
      var bytes = new TextEncoder().encode(jsonStr);
      var bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      b64 = btoa(bin);
    } else if (typeof Buffer !== 'undefined') {
      b64 = Buffer.from(jsonStr, 'utf8').toString('base64');
    }
    return 'WSS1:' + b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeStrategyCode(codeText) {
    var raw = String(codeText || '').trim();
    if (!raw) throw new Error('请输入策略代码');
    if (/^WS-[A-Z0-9]{4,16}$/i.test(raw)) {
      return { kind: 'cloud_code', shareCode: raw.toUpperCase() };
    }
    var jsonStr = raw;
    if (raw.indexOf('WSS1:') === 0) {
      var b64 = raw.slice(5).replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      if (typeof TextDecoder !== 'undefined' && typeof atob === 'function') {
        var bin = atob(b64);
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        jsonStr = new TextDecoder().decode(bytes);
      } else if (typeof Buffer !== 'undefined') {
        jsonStr = Buffer.from(b64, 'base64').toString('utf8');
      }
    }
    var parsed = safeJsonParse(jsonStr);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('策略代码格式无效');
    }
    var rules = Array.isArray(parsed.r) ? parsed.r : (Array.isArray(parsed.rules) ? parsed.rules : []);
    if (rules.length === 0) {
      throw new Error('策略代码未包含有效推荐规则');
    }
    return {
      kind: 'package',
      strategy: normalizeStrategyPackage({
        name: parsed.n || parsed.name || '导入的策略',
        description: parsed.d || parsed.description || '',
        source: 'imported',
        rules: rules
      }, 'imported')
    };
  }

  function applyStrategyRulesToRecommendations(baseRecs, ctx, strategy) {
    var recs = Array.isArray(baseRecs) ? baseRecs.slice() : [];
    var matchedNames = [];
    var rules = (strategy && Array.isArray(strategy.rules)) ? strategy.rules : [];
    var age = Number(ctx && ctx.age);
    var budget = Number(ctx && ctx.annualBudget || 0);
    var goals = (ctx && Array.isArray(ctx.goals)) ? ctx.goals : [];

    rules.forEach(function (rule, idx) {
      if (!rule || !rule.productName) return;
      if (rule.demand && goals.length > 0 && goals.indexOf(rule.demand) === -1) return;
      if (Number.isFinite(age)) {
        if (age < Number(rule.minAge || 0) || age > Number(rule.maxAge || 105)) return;
      }
      if (budget > 0) {
        if (Number(rule.minBudget || 0) > 0 && budget < Number(rule.minBudget)) return;
        if (Number(rule.maxBudget || 0) > 0 && budget > Number(rule.maxBudget)) return;
      }

      matchedNames.push((strategy.name || '自定义策略') + ' #' + (idx + 1));
      var newRec = {
        productId: rule.productId || ('strat_prod_' + idx),
        productCode: rule.productCode || '',
        productName: rule.productName,
        category: rule.demand || 'pension',
        matchKeywords: [rule.productName, rule.productCode].filter(Boolean),
        planTier: rule.planTier || '',
        amountMode: rule.amountMode || 'premium',
        amountValue: Number(rule.amountValue || 12000),
        estimatedAnnualPremium: rule.amountMode === 'premium' ? Number(rule.amountValue || 12000) : 0,
        paymentPeriod: (ctx && ctx.payPeriod) || rule.paymentPeriod || '20年',
        coveragePeriod: rule.coveragePeriod || '至85周岁',
        payoutAge: (ctx && ctx.payoutAge) || rule.payoutAge || null,
        riders: Array.isArray(rule.riders) && rule.riders.length > 0 ? rule.riders.slice() : ((ctx && ctx.riders) || []),
        reason: rule.reason || ('按策略「' + (strategy.name || '自定义') + '」优先推荐'),
        matchedRuleName: strategy.name || '端侧策略'
      };

      var replaced = false;
      for (var i = 0; i < recs.length; i++) {
        if (recs[i] && recs[i].category === newRec.category) {
          recs[i] = newRec;
          replaced = true;
          break;
        }
      }
      if (!replaced) recs.unshift(newRec);
    });

    return { recommendations: recs, matchedNames: matchedNames };
  }

  function fetchStrategyHall(query, scope) {
    var ac = getAccountClient();
    var fallback = [getBuiltinDefaultStrategy()];
    if (!ac || typeof ac.apiRequest !== 'function') {
      return Promise.resolve(fallback);
    }
    var params = [];
    if (query) params.push('q=' + encodeURIComponent(String(query)));
    if (scope) params.push('scope=' + encodeURIComponent(String(scope)));
    var qs = params.length ? ('?' + params.join('&')) : '';
    var ensure = typeof ac.ensureSession === 'function' ? ac.ensureSession().catch(function () { return null; }) : Promise.resolve(null);
    return ensure.then(function () {
      return ac.apiRequest('GET', '/api/v1/ai/strategies' + qs, null, { timeoutMs: 10000 });
    }).then(function (res) {
      if (res && res.ok && res.data && Array.isArray(res.data.items)) {
        return res.data.items.map(function (it) {
          return Object.assign(normalizeStrategyPackage(it, it.isOfficial ? 'cloud' : 'hall'), {
            narrative: String(it.narrative || ''),
            parentId: String(it.parentId || ''),
            parentShareCode: String(it.parentShareCode || ''),
            starCount: Number(it.starCount || 0),
            forkCount: Number(it.forkCount || 0),
            version: Math.max(1, Number(it.version || 1)),
            starredByMe: Boolean(it.starredByMe),
            useCount: Number(it.useCount || 0),
            isMine: Boolean(it.isMine),
            tags: Array.isArray(it.tags) ? it.tags : []
          });
        });
      }
      return fallback;
    }).catch(function () {
      return fallback;
    });
  }

  function buildNarrativeFromRules(rules, fallbackDesc) {
    if (!Array.isArray(rules) || rules.length === 0) return String(fallbackDesc || '').trim();
    var demandNames = {
      medical: '医疗保障',
      critical_illness: '重疾保障',
      annuity: '养老年金',
      pension: '个人养老金（税优）',
      whole_life: '教育金/增额终身寿',
      accident: '意外保障',
      term_life: '定期寿险'
    };
    return rules.map(function (r) {
      var dLabel = demandNames[r.demand] || r.demand || '综合保障';
      var age = ((r.minAge || 0) > 0 || ((r.maxAge || 0) > 0 && (r.maxAge || 105) < 105))
        ? ((r.minAge || 0) + '-' + (r.maxAge || 105) + '岁')
        : '全年龄段';
      var budget = '';
      if ((r.minBudget || 0) > 0 && (r.maxBudget || 0) > 0) budget = '年预算' + Math.round(r.minBudget / 10000) + '-' + Math.round(r.maxBudget / 10000) + '万';
      else if ((r.minBudget || 0) > 0) budget = '年预算≥' + Math.round(r.minBudget / 10000) + '万';
      else if ((r.maxBudget || 0) > 0) budget = '年预算≤' + Math.round(r.maxBudget / 10000) + '万';
      var amt = Number(r.amountValue || 0) > 0
        ? (r.amountMode === 'premium' ? ('年交¥' + Number(r.amountValue).toLocaleString()) : (r.amountMode === 'unit' ? (r.amountValue + '份') : ('保额' + (r.amountValue >= 10000 ? (r.amountValue / 10000) + '万' : r.amountValue))))
        : '';
      var terms = [amt, r.paymentPeriod ? (r.paymentPeriod + '交') : '', r.coveragePeriod || '', r.payoutAge ? (r.payoutAge + '岁起领') : ''].filter(Boolean).join('、');
      var cond = [age, budget, dLabel].filter(Boolean).join(' / ');
      return '• ' + cond + '：推荐「' + (r.productName || r.productCode || '待定产品') + '」' + (terms ? ('，' + terms) : '') + (r.reason ? ('（' + r.reason + '）') : '') + '。';
    }).join('\n');
  }

  function updateSharedStrategy(id, patch) {
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') return Promise.reject(new Error('账号客户端未就绪'));
    return ac.apiRequest('PUT', '/api/v1/ai/strategies/' + encodeURIComponent(String(id)), patch || {}, { timeoutMs: 12000 })
      .then(function (res) {
        if (!res || !res.ok || !res.data || !res.data.item) {
          throw new Error((res && res.data && res.data.error) || '更新策略失败');
        }
        return res.data.item;
      });
  }

  function toggleStrategyStar(idOrCode) {
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') return Promise.reject(new Error('账号客户端未就绪'));
    return ac.apiRequest('POST', '/api/v1/ai/strategies/' + encodeURIComponent(String(idOrCode)) + '/star', {}, { timeoutMs: 8000 })
      .then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.data && res.data.error) || '收藏操作失败');
        return res.data;
      });
  }

  function forkSharedStrategy(idOrCode) {
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') return Promise.reject(new Error('账号客户端未就绪'));
    return ac.apiRequest('POST', '/api/v1/ai/strategies/' + encodeURIComponent(String(idOrCode)) + '/fork', {}, { timeoutMs: 12000 })
      .then(function (res) {
        if (!res || !res.ok || !res.data || !res.data.item) {
          throw new Error((res && res.data && res.data.error) || 'Fork 失败');
        }
        return res.data.item;
      });
  }

  function parseStrategyNarrative(narrative) {
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') return Promise.reject(new Error('账号客户端未就绪'));
    return ac.apiRequest('POST', '/api/v1/ai/strategies/parse-narrative', { narrative: String(narrative || '') }, { timeoutMs: 30000 })
      .then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.data && res.data.error) || '解析策略描述失败');
        return res.data;
      });
  }

  function submitStrategyPr(targetIdOrCode, payload) {
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') return Promise.reject(new Error('账号客户端未就绪'));
    return ac.apiRequest('POST', '/api/v1/ai/strategies/' + encodeURIComponent(String(targetIdOrCode)) + '/prs', payload || {}, { timeoutMs: 12000 })
      .then(function (res) {
        if (!res || !res.ok || !res.data || !res.data.pr) {
          throw new Error((res && res.data && res.data.error) || '提交合并请求失败');
        }
        return res.data.pr;
      });
  }

  function fetchMyStrategyPrs() {
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') return Promise.resolve({ incoming: [], outgoing: [] });
    return ac.apiRequest('GET', '/api/v1/ai/my-prs', null, { timeoutMs: 10000 })
      .then(function (res) {
        if (res && res.ok && res.data) {
          return {
            incoming: Array.isArray(res.data.incoming) ? res.data.incoming : [],
            outgoing: Array.isArray(res.data.outgoing) ? res.data.outgoing : []
          };
        }
        return { incoming: [], outgoing: [] };
      }).catch(function () { return { incoming: [], outgoing: [] }; });
  }

  function mergeStrategyPr(prId) {
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') return Promise.reject(new Error('账号客户端未就绪'));
    return ac.apiRequest('POST', '/api/v1/ai/prs/' + encodeURIComponent(String(prId)) + '/merge', {}, { timeoutMs: 10000 })
      .then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.data && res.data.error) || '合并失败');
        return res.data;
      });
  }

  function closeStrategyPr(prId) {
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') return Promise.reject(new Error('账号客户端未就绪'));
    return ac.apiRequest('POST', '/api/v1/ai/prs/' + encodeURIComponent(String(prId)) + '/close', {}, { timeoutMs: 10000 })
      .then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.data && res.data.error) || '关闭失败');
        return res.data;
      });
  }

  function fetchStrategyByCode(code) {
    var decoded = decodeStrategyCode(code);
    if (decoded.kind === 'package') {
      return Promise.resolve(decoded.strategy);
    }
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') {
      if (decoded.shareCode === 'WS-PENSION20') {
        return Promise.resolve(getBuiltinDefaultStrategy());
      }
      return Promise.reject(new Error('当前离线，仅支持导入 WSS1: 完整策略代码'));
    }
    return ac.apiRequest('GET', '/api/v1/ai/strategies/' + encodeURIComponent(decoded.shareCode), null, { timeoutMs: 10000 })
      .then(function (res) {
        if (!res || !res.ok || !res.data || !res.data.item) {
          throw new Error((res && res.data && res.data.error) || '未找到该策略代码');
        }
        return normalizeStrategyPackage(res.data.item, 'hall');
      });
  }

  function publishStrategyToHall(strategy) {
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') {
      return Promise.reject(new Error('账号客户端未就绪'));
    }
    var pkg = normalizeStrategyPackage(strategy, 'hall');
    var ensure = typeof ac.ensureSession === 'function' ? ac.ensureSession().catch(function () { return null; }) : Promise.resolve(null);
    return ensure.then(function () {
      return ac.apiRequest('POST', '/api/v1/ai/strategies', {
        name: pkg.name,
        description: pkg.description,
        tags: pkg.rules.map(function (r) { return r.demand; }),
        rules: pkg.rules,
        isPublic: true
      }, { timeoutMs: 12000 });
    }).then(function (res) {
      if (!res || !res.ok || !res.data || !res.data.item) {
        throw new Error((res && res.data && res.data.error) || '发布策略失败（请先登录）');
      }
      return normalizeStrategyPackage(res.data.item, 'hall');
    });
  }

  function markStrategyUsed(idOrCode) {
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function' || !idOrCode) return Promise.resolve();
    return ac.apiRequest('POST', '/api/v1/ai/strategies/' + encodeURIComponent(String(idOrCode)) + '/use', {}, { timeoutMs: 6000 })
      .catch(function () {});
  }

  function deleteSharedStrategyFromHall(id) {
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') {
      return Promise.reject(new Error('账号客户端未就绪'));
    }
    return ac.apiRequest('DELETE', '/api/v1/ai/strategies/' + encodeURIComponent(String(id)), null, { timeoutMs: 8000 })
      .then(function (res) {
        if (!res || !res.ok) {
          throw new Error((res && res.data && res.data.error) || '删除策略失败');
        }
        return true;
      });
  }

  var api = {
    AUTOFILL_PLAN_KEY: AUTOFILL_PLAN_KEY,
    PLAN_HISTORY_KEY: PLAN_HISTORY_KEY,
    ITERATION_RECORDS_KEY: ITERATION_RECORDS_KEY,
    CLOUD_STRATEGY_KEY: CLOUD_STRATEGY_KEY,
    ACTIVE_STRATEGY_KEY: ACTIVE_STRATEGY_KEY,
    MY_STRATEGIES_KEY: MY_STRATEGIES_KEY,
    STRATEGY_DEMANDS: STRATEGY_DEMANDS,
    OCCUPATION_CATALOG: OCCUPATION_CATALOG,
    matchOccupations: matchOccupations,
    inferOccupationMeta: inferOccupationMeta,
    sanitizeInputForCloud: sanitizeInputForCloud,
    hydratePlanWithLocalPii: hydratePlanWithLocalPii,
    parseCustomerTextLocally: parseCustomerTextLocally,
    fetchAiConfig: fetchAiConfig,
    analyzeCustomerText: analyzeCustomerText,
    optimizeRequirementText: optimizeRequirementText,
    optimizeRequirementTextLocally: optimizeRequirementTextLocally,
    buildOptimizedTextFromExtracted: buildOptimizedTextFromExtracted,
    transcribeAudioBlob: transcribeAudioBlob,
    isValidAutofillPlan: isValidAutofillPlan,
    saveAutofillPlan: saveAutofillPlan,
    readAutofillPlanSync: readAutofillPlanSync,
    readAutofillPlanAsync: readAutofillPlanAsync,
    clearAutofillPlan: clearAutofillPlan,
    readPlanHistory: readPlanHistory,
    pushPlanHistory: pushPlanHistory,
    computePlanDiff: computePlanDiff,
    readIterationRecords: readIterationRecords,
    readIterationRecordsAsync: readIterationRecordsAsync,
    writeIterationRecords: writeIterationRecords,
    createIterationRecord: createIterationRecord,
    updateIterationRecord: updateIterationRecord,
    recordStepProgress: recordStepProgress,
    deleteIterationRecord: deleteIterationRecord,
    clearIterationRecords: clearIterationRecords,
    buildExportPayload: buildExportPayload,
    exportIterationRecordsJson: exportIterationRecordsJson,
    exportIterationRecordsCsv: exportIterationRecordsCsv,
    getBuiltinDefaultStrategy: getBuiltinDefaultStrategy,
    getCloudDefaultStrategy: getCloudDefaultStrategy,
    saveCloudStrategyFromConfig: saveCloudStrategyFromConfig,
    getActiveStrategy: getActiveStrategy,
    saveActiveStrategy: saveActiveStrategy,
    resetActiveStrategyToCloud: resetActiveStrategyToCloud,
    readMyStrategies: readMyStrategies,
    saveMyStrategy: saveMyStrategy,
    deleteMyStrategy: deleteMyStrategy,
    encodeStrategyCode: encodeStrategyCode,
    decodeStrategyCode: decodeStrategyCode,
    applyStrategyRulesToRecommendations: applyStrategyRulesToRecommendations,
    fetchStrategyHall: fetchStrategyHall,
    fetchStrategyByCode: fetchStrategyByCode,
    publishStrategyToHall: publishStrategyToHall,
    updateSharedStrategy: updateSharedStrategy,
    toggleStrategyStar: toggleStrategyStar,
    forkSharedStrategy: forkSharedStrategy,
    parseStrategyNarrative: parseStrategyNarrative,
    buildNarrativeFromRules: buildNarrativeFromRules,
    submitStrategyPr: submitStrategyPr,
    fetchMyStrategyPrs: fetchMyStrategyPrs,
    mergeStrategyPr: mergeStrategyPr,
    closeStrategyPr: closeStrategyPr,
    markStrategyUsed: markStrategyUsed,
    deleteSharedStrategyFromHall: deleteSharedStrategyFromHall
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.AiClient = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
