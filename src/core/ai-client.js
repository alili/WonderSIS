(function (root) {
  'use strict';

  var AUTOFILL_PLAN_KEY = 'ws_ai_autofill_plan_v1';
  var PLAN_HISTORY_KEY = 'ws_ai_plan_history_v1';
  var AUTOFILL_TTL_MS = 60 * 60 * 1000;
  var CONFIG_CACHE_TTL_MS = 60 * 1000;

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
      return cachedConfig;
    });
  }

  function analyzeCustomerText(rawText) {
    var ac = getAccountClient();
    if (!ac || typeof ac.apiRequest !== 'function') {
      return Promise.reject(new Error('账号客户端未就绪'));
    }
    var prep = sanitizeInputForCloud(rawText);
    if (!prep.sanitizedText) {
      return Promise.reject(new Error('请输入客户情况描述'));
    }

    var ensure = typeof ac.ensureSession === 'function' ? ac.ensureSession().catch(function () { return null; }) : Promise.resolve(null);
    return ensure.then(function () {
      return ac.apiRequest('POST', '/api/v1/ai/analyze', { text: prep.sanitizedText }, { timeoutMs: 45000 });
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
        maskedCount: prep.maskedCount
      };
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

  var api = {
    AUTOFILL_PLAN_KEY: AUTOFILL_PLAN_KEY,
    PLAN_HISTORY_KEY: PLAN_HISTORY_KEY,
    sanitizeInputForCloud: sanitizeInputForCloud,
    hydratePlanWithLocalPii: hydratePlanWithLocalPii,
    fetchAiConfig: fetchAiConfig,
    analyzeCustomerText: analyzeCustomerText,
    transcribeAudioBlob: transcribeAudioBlob,
    isValidAutofillPlan: isValidAutofillPlan,
    saveAutofillPlan: saveAutofillPlan,
    readAutofillPlanSync: readAutofillPlanSync,
    readAutofillPlanAsync: readAutofillPlanAsync,
    clearAutofillPlan: clearAutofillPlan,
    readPlanHistory: readPlanHistory,
    pushPlanHistory: pushPlanHistory
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.AiClient = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
