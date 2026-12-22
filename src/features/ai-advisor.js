(function (root) {
  'use strict';

  var HOME_CARD_ID = 'wsHomeAiCard';
  var MODAL_OVERLAY_ID = 'wsAiPlanModalOverlay';
  var OPTIMIZE_POPOVER_ID = 'wsAiOptimizePopover';
  var ORGANIZE_PANEL_ID = 'wsAiOrganizePanel';
  var RECORDS_MODAL_ID = 'wsAiRecordsModalOverlay';
  var SIDE_DRAWER_ID = 'wsAiSideDrawer';
  var SIDE_LAUNCHER_ID = 'wsAiSideLauncher';
  var BUBBLE_TIP_ID = 'wsAiBubbleTip';
  var DRAWER_COLLAPSED_KEY = 'ws_ai_drawer_collapsed_v1';
  var BUBBLE_POS_KEY = 'ws_ai_bubble_pos_v1';
  var DRAWER_PAGES = [
    'step-customer',
    'step-product',
    'product-express',
    'step-riders',
    'step-premium',
    'step-overview',
    'proposal-view'
  ];
  var STEP_META_MAP = {
    'step-customer': { num: 'Step 1', label: '客户信息' },
    'step-product': { num: 'Step 2', label: '选择产品' },
    'product-express': { num: 'Step 2', label: '产品快车' },
    'step-riders': { num: 'Step 2.5', label: '参数与附加险' },
    'step-premium': { num: 'Step 3', label: '保费与保额' },
    'step-overview': { num: 'Step 4', label: '方案总览' },
    'proposal-view': { num: '完成', label: '建议书详情' }
  };

  var SAMPLES = [
    {
      label: '低预算基础保障',
      text: '28岁女，有社保，年预算8000，想配百万医疗和重疾险'
    },
    {
      label: '高端医疗 + 养老',
      text: '38岁男，有社保，年预算5万，想配高端特需医疗和退休养老金'
    },
    {
      label: '子女教育 + 增额寿',
      text: '35岁妈妈给4岁儿子存教育金和稳健储蓄，年预算10万'
    }
  ];

  var CATEGORY_LABELS = {
    medical: '医疗险',
    critical_illness: '重疾险',
    annuity: '年金险',
    whole_life: '增额终身寿',
    pension: '个人养老金',
    accident: '意外险',
    term_life: '定期寿险'
  };

  var uiState = {
    page: '',
    settings: null,
    observer: null,
    config: null,
    inputText: '',
    analyzing: false,
    organizing: false,
    organizePlan: null,
    organizeMeta: null,
    optimizing: false,
    optimizeState: null,
    optimizeOutsideHandler: null,
    recording: false,
    recordMode: '', // 'speech' | 'media'
    recognition: null,
    mediaRecorder: null,
    mediaStream: null,
    mediaChunks: [],
    recordTimer: null,
    recordSeconds: 0,
    activePlan: null,
    drawerTab: 'assist', // 'assist' | 'compose' | 'records'
    drawerCollapsed: true,
    drawerStatusMsg: '',
    drawerStepMeta: null,
    bubbleTipTimer: null,
    bubbleTipDismissed: false,
    occTargetRole: 'both', // 'both' | 'applicant' | 'insured'
    occSearchQuery: '',
    exportMaskedOnly: true,
    expandedRecordId: ''
  };

  function getSettingsApi() {
    return root && root.WonderSIS && root.WonderSIS.Settings ? root.WonderSIS.Settings : null;
  }

  function getAiClient() {
    return root && root.WonderSIS && root.WonderSIS.AiClient ? root.WonderSIS.AiClient : null;
  }

  function getAccountCenter() {
    return root && root.WonderSIS && root.WonderSIS.AccountCenter ? root.WonderSIS.AccountCenter : null;
  }

  function getDirectProposalApi() {
    return root && root.WonderSIS && root.WonderSIS.AiaDirectProposal ? root.WonderSIS.AiaDirectProposal : null;
  }

  function resolveOccLocal(age, hint, explicitType) {
    var ac = getAiClient();
    if (!explicitType && ac && typeof ac.inferOccupationMeta === 'function') {
      return ac.inferOccupationMeta(Number(age), hint || '');
    }
    var dp = getDirectProposalApi();
    if (dp && typeof dp.resolveOccupation === 'function') {
      return dp.resolveOccupation(age, hint, explicitType);
    }
    var nAge = Number(age);
    var txt = String(hint || '');
    if (explicitType === 'child' || (Number.isFinite(nAge) && nAge <= 6) || /儿童|幼儿|宝宝|婴儿/.test(txt)) {
      return { type: 'child', code: 'RE3', name: '儿童' };
    }
    if (explicitType === 'student' || (Number.isFinite(nAge) && nAge >= 7 && nAge <= 17) || /学生|小学|中学|大学/.test(txt)) {
      return { type: 'student', code: 'NA1', name: '学生' };
    }
    if (explicitType === 'retired' || (Number.isFinite(nAge) && nAge >= 60) || /退休|离休/.test(txt)) {
      return { type: 'retired', code: 'RE4', name: '退休人员' };
    }
    return { type: 'adult_office', code: 'AA1', name: '企业内勤人员(不从事危险工作)' };
  }

  function toast(msg, type) {
    var s = getSettingsApi();
    if (s && typeof s.showToast === 'function') {
      s.showToast(msg, type);
    }
  }

  function esc(val) {
    return String(val === null || val === undefined ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function resolveCreateUrl() {
    var p = (typeof window !== 'undefined' && window.location && window.location.pathname) ? String(window.location.pathname) : '';
    if (p.indexOf('/NewSIS/SIS/web/') !== -1) {
      return '../createRecommendation/createRecommendationIndex.html';
    }
    return '/NewSIS/SIS/web/createRecommendation/createRecommendationIndex.html';
  }

  function buildEditablePlanFromAnalysis(analysis, rawText) {
    var cust = (analysis && analysis.customer) || {};
    var app = cust.applicant || {};
    var ins = cust.insured || {};
    var recs = Array.isArray(analysis && analysis.recommendations) ? analysis.recommendations : [];
    var rel = cust.relation || 'self';
    var appAge = Number.isFinite(Number(app.age)) ? Number(app.age) : 35;
    var insAge = rel === 'self' ? appAge : (Number.isFinite(Number(ins.age)) ? Number(ins.age) : 35);
    var appOcc = resolveOccLocal(appAge, app.occupationName || app.occupationKeyword || rawText, app.occupationType);
    var insOcc = rel === 'self'
      ? appOcc
      : resolveOccLocal(insAge, ins.occupationName || ins.occupationKeyword || rawText, ins.occupationType);

    return {
      id: 'plan_' + Date.now(),
      rawInput: String(rawText || ''),
      engineMode: (analysis && analysis.engineMode) || 'rules_fallback',
      model: (analysis && analysis.model) || '',
      summary: (analysis && analysis.summary) || '',
      warnings: Array.isArray(analysis && analysis.warnings) ? analysis.warnings.slice() : [],
      matchedRules: Array.isArray(analysis && analysis.matchedRules) ? analysis.matchedRules.slice() : [],
      customer: {
        relation: rel,
        relationCode: cust.relationCode || (rel === 'child' ? '25' : rel === 'spouse' ? '21' : rel === 'parent' ? '23' : '20'),
        applicant: {
          name: app.name || '张先生',
          gender: app.gender === 'F' ? 'F' : 'M',
          age: appAge,
          occupationKeyword: app.occupationKeyword || appOcc.name,
          occupationCode: app.occupationCode || appOcc.code,
          occupationName: app.occupationName || appOcc.name,
          occupationType: app.occupationType || appOcc.type
        },
        insured: {
          name: ins.name || (rel === 'self' ? (app.name || '张先生') : '被保人'),
          gender: ins.gender === 'F' ? 'F' : 'M',
          age: insAge,
          occupationKeyword: ins.occupationKeyword || insOcc.name,
          occupationCode: ins.occupationCode || insOcc.code,
          occupationName: ins.occupationName || insOcc.name,
          occupationType: ins.occupationType || insOcc.type,
          hasSocialSecurity: ins.hasSocialSecurity === false ? false : true
        },
        annualBudget: cust.annualBudget ? Number(cust.annualBudget) : 0,
        goals: Array.isArray(cust.goals) ? cust.goals.slice() : []
      },
      items: recs.map(function (r, idx) {
        return {
          uid: 'item_' + idx + '_' + Date.now(),
          enabled: true,
          status: 'pending',
          productId: r.productId || '',
          productCode: r.productCode || '',
          productName: r.productName || '',
          category: r.category || 'medical',
          matchKeywords: Array.isArray(r.matchKeywords) ? r.matchKeywords.slice() : [],
          planTier: r.planTier || '',
          amountMode: r.amountMode || 'coverage',
          amountValue: Number(r.amountValue || 0),
          estimatedAnnualPremium: Number(r.estimatedAnnualPremium || 0),
          paymentPeriod: r.paymentPeriod || '',
          coveragePeriod: r.coveragePeriod || '终身',
          payoutAge: r.payoutAge ? Number(r.payoutAge) : null,
          riders: Array.isArray(r.riders) ? r.riders.slice() : [],
          availableRiders: Array.isArray(r.availableRiders) ? r.availableRiders.slice() : [],
          calcRuleNote: r.calcRuleNote || '',
          reason: r.reason || '',
          matchedRuleName: r.matchedRuleName || ''
        };
      })
    };
  }

  function closePlanEditor() {
    if (typeof document === 'undefined') return;
    var ov = document.getElementById(MODAL_OVERLAY_ID);
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
  }

  function buildCatalogProductMap() {
    var list = (uiState.config && Array.isArray(uiState.config.products)) ? uiState.config.products : [];
    var map = {};
    list.forEach(function (p) { map[p.id] = p; });
    return { list: list, map: map };
  }

  function openPlanEditor(plan) {
    if (typeof document === 'undefined' || !document.body) return;
    closePlanEditor();
    uiState.activePlan = plan;

    var overlay = document.createElement('div');
    overlay.id = MODAL_OVERLAY_ID;
    overlay.className = 'ws-ai-modal-overlay';

    var modal = document.createElement('div');
    modal.className = 'ws-ai-modal';
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    var catalog = buildCatalogProductMap();

    function syncPlanSummaryHeader() {
      var sumEl = modal.querySelector('#wsAiEditorLiveSummary');
      if (!sumEl) return;
      var enabledItems = plan.items.filter(function (x) { return x.enabled; });
      var totalPrem = enabledItems.reduce(function (acc, item) {
        if (item.amountMode === 'premium') return acc + Number(item.amountValue || 0);
        return acc + Number(item.estimatedAnnualPremium || 0);
      }, 0);
      var budgetStr = plan.customer.annualBudget > 0 ? (' · 目标年预算 ¥' + Number(plan.customer.annualBudget).toLocaleString()) : '';
      sumEl.textContent = '已选 ' + enabledItems.length + ' 款产品 · 预估年交约 ¥' + Math.round(totalPrem).toLocaleString() + budgetStr;
    }

    function renderItemsList() {
      var listWrap = modal.querySelector('#wsAiEditorItems');
      if (!listWrap) return;

      if (plan.items.length === 0) {
        listWrap.innerHTML = '<div class="ws-ai-empty-recs">暂无推荐产品，请点击下方「+ 添加一款产品」手动配置。</div>';
        syncPlanSummaryHeader();
        return;
      }

      listWrap.innerHTML = plan.items.map(function (item, idx) {
        var prodOptions = '<option value="">-- 自定义 / 不关联后台目录 --</option>' + catalog.list.map(function (cp) {
          return '<option value="' + esc(cp.id) + '"' + (item.productId === cp.id ? ' selected' : '') + '>' + esc(cp.name) + (cp.productCode ? ' (' + esc(cp.productCode) + ')' : '') + '</option>';
        }).join('');

        var quickAmounts = item.amountMode === 'premium'
          ? [10000, 30000, 50000, 100000]
          : (item.amountMode === 'unit' ? [1, 5, 10, 20] : [300000, 500000, 1000000]);
        var quickBtns = quickAmounts.map(function (amt) {
          var lbl = item.amountMode === 'unit' ? (amt + '份') : (amt >= 10000 ? (amt / 10000) + '万' : String(amt));
          return '<button type="button" class="ws-ai-amt-chip" data-idx="' + idx + '" data-amt="' + amt + '">' + lbl + '</button>';
        }).join('');

        var modeAmountLabel = item.amountMode === 'premium'
          ? '推荐年交保费（元 · 按保费算保额）'
          : (item.amountMode === 'plan'
            ? '保障计划保额（元 · 选计划档次）'
            : (item.amountMode === 'unit' ? '推荐份数（份）' : '推荐基本保额（元 · 按保额算保费）'));

        var catalogProd = item.productId ? catalog.map[item.productId] : null;
        var availRiders = (Array.isArray(item.availableRiders) && item.availableRiders.length > 0)
          ? item.availableRiders
          : (catalogProd && Array.isArray(catalogProd.availableRiders) ? catalogProd.availableRiders : []);
        var curRiders = Array.isArray(item.riders) ? item.riders : [];
        var riderChipsHtml = '';
        if (availRiders.length > 0) {
          riderChipsHtml = '<div class="ws-ai-rider-chips">' + availRiders.map(function (rd, rIdx) {
            var rdLabel = rd.code ? (rd.name + '(' + rd.code + ')') : rd.name;
            var isChecked = curRiders.some(function (cr) {
              if (typeof cr === 'object' && cr) return (rd.code && cr.code === rd.code) || cr.name === rd.name;
              var s = String(cr || '');
              return (rd.code && s.indexOf(rd.code) !== -1) || s.indexOf(rd.name) !== -1;
            });
            var amtHint = Number(rd.defaultAmount || 0) > 0
              ? (' · ' + (rd.defaultAmount >= 10000 ? (rd.defaultAmount / 10000) + '万' : rd.defaultAmount))
              : '';
            return '<label class="ws-ai-rider-chip' + (isChecked ? ' is-checked' : '') + '">' +
              '<input type="checkbox" class="js-ai-rider-cb" data-item-idx="' + idx + '" data-rider-idx="' + rIdx + '"' + (isChecked ? ' checked' : '') + ' />' +
              '<span>' + esc(rdLabel + amtHint) + '</span>' +
            '</label>';
          }).join('') + '</div>';
        }

        return '<div class="ws-ai-rec-card' + (item.enabled ? '' : ' is-disabled') + '" data-item-idx="' + idx + '">' +
          '<div class="ws-ai-rec-head">' +
            '<label class="ws-ai-rec-check"><input type="checkbox" class="js-ai-item-enabled"' + (item.enabled ? ' checked' : '') + ' /> <span>纳入生成</span></label>' +
            '<span class="ws-ai-cat-tag">' + esc(CATEGORY_LABELS[item.category] || item.category) + '</span>' +
            (item.matchedRuleName ? '<span class="ws-ai-rule-tag">' + esc(item.matchedRuleName) + '</span>' : '') +
            '<button type="button" class="ws-ai-del-item" data-idx="' + idx + '" title="删除该产品">移除</button>' +
          '</div>' +
          '<div class="ws-ai-rec-grid">' +
            '<div class="ws-ai-field"><label>目录快速切换</label><select class="js-ai-item-catalog">' + prodOptions + '</select></div>' +
            '<div class="ws-ai-field"><label>产品名称（用于选产品定位）</label><input type="text" class="js-ai-item-name" value="' + esc(item.productName) + '" /></div>' +
            '<div class="ws-ai-field"><label>产品代码（如 G_QAUWT / G_DIMB）</label><input type="text" class="js-ai-item-code" value="' + esc(item.productCode) + '" /></div>' +
            '<div class="ws-ai-field"><label>计划/档次</label><input type="text" class="js-ai-item-tier" value="' + esc(item.planTier) + '" placeholder="如：特需计划 / 星享版" /></div>' +
            '<div class="ws-ai-field"><label>保费计算方式</label><select class="js-ai-item-mode">' +
              '<option value="coverage"' + (item.amountMode === 'coverage' ? ' selected' : '') + '>按基本保额算保费</option>' +
              '<option value="premium"' + (item.amountMode === 'premium' ? ' selected' : '') + '>按年交保费算保额</option>' +
              '<option value="plan"' + (item.amountMode === 'plan' ? ' selected' : '') + '>按计划档次（固定保额）</option>' +
              '<option value="unit"' + (item.amountMode === 'unit' ? ' selected' : '') + '>按份数</option>' +
            '</select></div>' +
            '<div class="ws-ai-field"><label>' + esc(modeAmountLabel) + '</label><input type="number" class="js-ai-item-amt" min="0" step="' + (item.amountMode === 'unit' ? '1' : '1000') + '" value="' + Number(item.amountValue || 0) + '" /><div class="ws-ai-amt-chips">' + quickBtns + '</div></div>' +
            '<div class="ws-ai-field"><label>交费期间</label><input type="text" class="js-ai-item-pay" value="' + esc(item.paymentPeriod) + '" placeholder="如：20年 / 5年 / 1年" /></div>' +
            '<div class="ws-ai-field"><label>保障期 / 领取年龄</label><div class="ws-ai-inline-pair"><input type="text" class="js-ai-item-cov" value="' + esc(item.coveragePeriod || '') + '" placeholder="终身 / 1年" /><input type="number" class="js-ai-item-payout" value="' + (item.payoutAge ? Number(item.payoutAge) : '') + '" placeholder="领取岁" /></div></div>' +
          '</div>' +
          '<div class="ws-ai-field"><label>配套附加险选择' + (availRiders.length > 0 ? '（勾选或自定义）' : '（逗号分隔）') + '</label>' + riderChipsHtml + '<input type="text" class="js-ai-item-riders" value="' + esc(curRiders.map(function (r) { return typeof r === 'object' && r ? (r.code ? (r.name + '(' + r.code + ')') : r.name) : String(r); }).join(', ')) + '" placeholder="例如：恶性肿瘤多次赔(QCCR10)" /></div>' +
          ((item.calcRuleNote || (catalogProd && catalogProd.calcRuleNote)) ? '<div class="ws-ai-rec-calc-note">📐 ' + esc(item.calcRuleNote || catalogProd.calcRuleNote) + '</div>' : '') +
          (item.reason ? '<div class="ws-ai-rec-reason">💡 ' + esc(item.reason) + '</div>' : '') +
        '</div>';
      }).join('');

      listWrap.querySelectorAll('.ws-ai-rec-card').forEach(function (card) {
        var i = Number(card.getAttribute('data-item-idx'));
        var item = plan.items[i];
        card.querySelector('.js-ai-item-enabled').onchange = function (e) {
          item.enabled = Boolean(e.target.checked);
          card.classList.toggle('is-disabled', !item.enabled);
          syncPlanSummaryHeader();
        };
        card.querySelector('.js-ai-item-catalog').onchange = function (e) {
          var cp = catalog.map[e.target.value];
          if (cp) {
            item.productId = cp.id;
            item.productCode = cp.productCode || '';
            item.productName = cp.name;
            item.category = cp.category;
            item.matchKeywords = Array.isArray(cp.matchKeywords) ? cp.matchKeywords.slice() : [];
            item.amountMode = cp.amountMode || item.amountMode;
            item.availableRiders = Array.isArray(cp.availableRiders) ? cp.availableRiders.slice() : [];
            item.calcRuleNote = cp.calcRuleNote || '';
            if (cp.defaultAmount) item.amountValue = Number(cp.defaultAmount);
            if (cp.planTiers && cp.planTiers[0]) item.planTier = cp.planTiers[0];
            if (cp.defaultPaymentPeriod) item.paymentPeriod = cp.defaultPaymentPeriod;
            if (cp.defaultCoveragePeriod) item.coveragePeriod = cp.defaultCoveragePeriod;
            if (Array.isArray(cp.defaultRiders)) item.riders = cp.defaultRiders.slice();
            renderItemsList();
          } else {
            item.productId = '';
          }
        };
        card.querySelector('.js-ai-item-name').oninput = function (e) { item.productName = e.target.value; };
        card.querySelector('.js-ai-item-code').oninput = function (e) { item.productCode = e.target.value.trim(); };
        card.querySelector('.js-ai-item-tier').oninput = function (e) { item.planTier = e.target.value.trim(); };
        card.querySelector('.js-ai-item-mode').onchange = function (e) {
          item.amountMode = e.target.value;
          renderItemsList();
        };
        card.querySelector('.js-ai-item-amt').oninput = function (e) {
          item.amountValue = Number(e.target.value || 0);
          if (item.amountMode === 'premium') item.estimatedAnnualPremium = item.amountValue;
          syncPlanSummaryHeader();
        };
        card.querySelector('.js-ai-item-pay').oninput = function (e) { item.paymentPeriod = e.target.value.trim(); };
        card.querySelector('.js-ai-item-cov').oninput = function (e) { item.coveragePeriod = e.target.value.trim(); };
        card.querySelector('.js-ai-item-payout').oninput = function (e) {
          item.payoutAge = e.target.value ? Number(e.target.value) : null;
        };
        card.querySelector('.js-ai-item-riders').oninput = function (e) {
          item.riders = String(e.target.value || '').split(/[,，]+/).map(function (x) { return x.trim(); }).filter(Boolean);
        };
      });

      listWrap.querySelectorAll('.js-ai-rider-cb').forEach(function (cb) {
        cb.onchange = function () {
          var iIdx = Number(cb.getAttribute('data-item-idx'));
          var rIdx = Number(cb.getAttribute('data-rider-idx'));
          var it = plan.items[iIdx];
          var cp = it && it.productId ? catalog.map[it.productId] : null;
          var avail = (it && Array.isArray(it.availableRiders) && it.availableRiders.length > 0)
            ? it.availableRiders
            : (cp && Array.isArray(cp.availableRiders) ? cp.availableRiders : []);
          var rd = avail[rIdx];
          if (!it || !rd) return;
          var label = rd.code ? (rd.name + '(' + rd.code + ')') : rd.name;
          var list = Array.isArray(it.riders) ? it.riders.slice() : [];
          list = list.filter(function (cr) {
            var s = typeof cr === 'object' && cr ? String(cr.code || cr.name || '') : String(cr || '');
            return !((rd.code && s.indexOf(rd.code) !== -1) || s.indexOf(rd.name) !== -1);
          });
          if (cb.checked) {
            list.push(label);
          }
          it.riders = list;
          renderItemsList();
        };
      });

      listWrap.querySelectorAll('.ws-ai-amt-chip').forEach(function (btn) {
        btn.onclick = function () {
          var i = Number(btn.getAttribute('data-idx'));
          var amt = Number(btn.getAttribute('data-amt'));
          plan.items[i].amountValue = amt;
          if (plan.items[i].amountMode === 'premium') plan.items[i].estimatedAnnualPremium = amt;
          renderItemsList();
        };
      });

      listWrap.querySelectorAll('.ws-ai-del-item').forEach(function (btn) {
        btn.onclick = function () {
          var i = Number(btn.getAttribute('data-idx'));
          plan.items.splice(i, 1);
          renderItemsList();
        };
      });

      syncPlanSummaryHeader();
    }

    function renderModalBody() {
      var c = plan.customer;
      var engineLabel = plan.engineMode === 'llm' ? 'AI 大模型精准分析' : '策略规则引擎匹配';
      var warnHtml = (plan.warnings && plan.warnings.length > 0)
        ? '<div class="ws-ai-warn-box">⚠️ ' + esc(plan.warnings.join('；')) + '</div>'
        : '';

      modal.innerHTML = [
        '<div class="ws-ai-modal-head">',
          '<div><h3>AI 智能配单方案 · 二次编辑确认</h3><p id="wsAiEditorLiveSummary" class="ws-ai-modal-sub"></p></div>',
          '<div class="ws-ai-modal-head-right"><span class="ws-ai-engine-badge">' + esc(engineLabel) + '</span><button type="button" id="wsAiModalCloseBtn" class="ws-ai-modal-close">×</button></div>',
        '</div>',
        '<div class="ws-ai-modal-body">',
          (plan.summary ? '<div class="ws-ai-summary-banner">✨ ' + esc(plan.summary) + '</div>' : ''),
          warnHtml,
          '<div class="ws-ai-section">',
            '<div class="ws-ai-section-title">1. 客户信息确认（仅在本地自动填表使用）</div>',
            '<div class="ws-ai-rec-grid">',
              '<div class="ws-ai-field"><label>投被保人关系</label><select id="wsAiCustRelation">' +
                '<option value="self"' + (c.relation === 'self' ? ' selected' : '') + '>本人（投保人=被保人）</option>' +
                '<option value="child"' + (c.relation === 'child' ? ' selected' : '') + '>为子女投保</option>' +
                '<option value="spouse"' + (c.relation === 'spouse' ? ' selected' : '') + '>为配偶投保</option>' +
                '<option value="parent"' + (c.relation === 'parent' ? ' selected' : '') + '>为父母投保</option>' +
              '</select></div>',
              '<div class="ws-ai-field"><label>投保人姓名</label><input id="wsAiAppName" type="text" value="' + esc(c.applicant.name) + '" /></div>',
              '<div class="ws-ai-field"><label>投保人性别</label><select id="wsAiAppGender"><option value="M"' + (c.applicant.gender === 'M' ? ' selected' : '') + '>男</option><option value="F"' + (c.applicant.gender === 'F' ? ' selected' : '') + '>女</option></select></div>',
              '<div class="ws-ai-field"><label>投保人年龄</label><input id="wsAiAppAge" type="number" min="18" max="100" value="' + Number(c.applicant.age || 35) + '" /></div>',
              '<div class="ws-ai-field"><label>投保人职业（成人默认 AA1）</label><select id="wsAiAppOcc">' +
                '<option value="adult_office"' + (c.applicant.occupationType === 'adult_office' || !c.applicant.occupationType ? ' selected' : '') + '>成年默认内勤 (AA1)</option>' +
                '<option value="retired"' + (c.applicant.occupationType === 'retired' ? ' selected' : '') + '>退休人员 (RE4)</option>' +
                '<option value="student"' + (c.applicant.occupationType === 'student' ? ' selected' : '') + '>在校学生 (NA1)</option>' +
              '</select></div>',
              '<div class="ws-ai-field"><label>年总预算（元）</label><input id="wsAiBudget" type="number" min="0" step="1000" value="' + Number(c.annualBudget || 0) + '" /></div>',
              '<div class="ws-ai-field"><label>被保人社保</label><select id="wsAiSocial"><option value="1"' + (c.insured.hasSocialSecurity !== false ? ' selected' : '') + '>有社保</option><option value="0"' + (c.insured.hasSocialSecurity === false ? ' selected' : '') + '>无社保</option></select></div>',
            '</div>',
            '<div id="wsAiInsuredRow" class="ws-ai-rec-grid" style="margin-top:8px;' + (c.relation === 'self' ? 'display:none;' : '') + '">',
              '<div class="ws-ai-field"><label>被保人姓名</label><input id="wsAiInsName" type="text" value="' + esc(c.insured.name) + '" /></div>',
              '<div class="ws-ai-field"><label>被保人性别</label><select id="wsAiInsGender"><option value="M"' + (c.insured.gender === 'M' ? ' selected' : '') + '>男</option><option value="F"' + (c.insured.gender === 'F' ? ' selected' : '') + '>女</option></select></div>',
              '<div class="ws-ai-field"><label>被保人年龄</label><input id="wsAiInsAge" type="number" min="0" max="105" value="' + Number(c.insured.age || 0) + '" /></div>',
              '<div class="ws-ai-field"><label>被保人职业（智能识别）</label><select id="wsAiInsOcc">' +
                '<option value="adult_office"' + (c.insured.occupationType === 'adult_office' ? ' selected' : '') + '>成年内勤 (AA1)</option>' +
                '<option value="child"' + (c.insured.occupationType === 'child' ? ' selected' : '') + '>学龄前儿童 (RE3)</option>' +
                '<option value="student"' + (c.insured.occupationType === 'student' ? ' selected' : '') + '>学生 (NA1)</option>' +
                '<option value="retired"' + (c.insured.occupationType === 'retired' ? ' selected' : '') + '>退休人员 (RE4)</option>' +
              '</select></div>',
            '</div>',
          '</div>',
          '<div class="ws-ai-section">',
            '<div class="ws-ai-section-head"><span class="ws-ai-section-title">2. 匹配产品与额度调整</span><button type="button" id="wsAiAddItemBtn" class="ws-ai-btn-ghost">+ 添加一款产品</button></div>',
            '<div id="wsAiEditorItems" class="ws-ai-items-list"></div>',
          '</div>',
        '</div>',
        '<div id="wsAiDirectStatusBar" class="ws-ai-direct-status" style="display:none;"></div>',
        '<div class="ws-ai-modal-foot">',
          '<button type="button" id="wsAiBackBtn" class="ws-ai-btn-ghost">返回修改描述</button>',
          '<div class="ws-ai-foot-right">',
            '<button type="button" id="wsAiSaveDraftBtn" class="ws-ai-btn-ghost">保存草稿</button>',
            '<button type="button" id="wsAiStepAutofillBtn" class="ws-ai-btn-ghost">分步填表</button>',
            '<button type="button" id="wsAiConfirmStartBtn" class="ws-ai-btn-primary">✨ 确认并直接生成建议书</button>',
          '</div>',
        '</div>'
      ].join('');

      modal.querySelector('#wsAiModalCloseBtn').onclick = closePlanEditor;
      modal.querySelector('#wsAiBackBtn').onclick = closePlanEditor;
      overlay.onclick = function (e) {
        if (e.target === overlay) closePlanEditor();
      };

      var relSel = modal.querySelector('#wsAiCustRelation');
      var insRow = modal.querySelector('#wsAiInsuredRow');
      var appOccSel = modal.querySelector('#wsAiAppOcc');
      var insOccSel = modal.querySelector('#wsAiInsOcc');
      relSel.onchange = function () {
        c.relation = relSel.value;
        c.relationCode = c.relation === 'child' ? '25' : c.relation === 'spouse' ? '21' : c.relation === 'parent' ? '23' : '20';
        insRow.style.display = c.relation === 'self' ? 'none' : '';
      };
      modal.querySelector('#wsAiAppName').oninput = function (e) { c.applicant.name = e.target.value; };
      modal.querySelector('#wsAiAppGender').onchange = function (e) { c.applicant.gender = e.target.value; };
      modal.querySelector('#wsAiAppAge').oninput = function (e) {
        c.applicant.age = Number(e.target.value || 30);
        var autoAppOcc = resolveOccLocal(c.applicant.age, '', '');
        c.applicant.occupationType = autoAppOcc.type;
        c.applicant.occupationCode = autoAppOcc.code;
        c.applicant.occupationName = autoAppOcc.name;
        if (appOccSel) appOccSel.value = autoAppOcc.type;
      };
      if (appOccSel) {
        appOccSel.onchange = function (e) {
          var occ = resolveOccLocal(c.applicant.age, '', e.target.value);
          c.applicant.occupationType = occ.type;
          c.applicant.occupationCode = occ.code;
          c.applicant.occupationName = occ.name;
        };
      }
      modal.querySelector('#wsAiBudget').oninput = function (e) { c.annualBudget = Number(e.target.value || 0); syncPlanSummaryHeader(); };
      modal.querySelector('#wsAiSocial').onchange = function (e) { c.insured.hasSocialSecurity = e.target.value === '1'; };
      modal.querySelector('#wsAiInsName').oninput = function (e) { c.insured.name = e.target.value; };
      modal.querySelector('#wsAiInsGender').onchange = function (e) { c.insured.gender = e.target.value; };
      modal.querySelector('#wsAiInsAge').oninput = function (e) {
        c.insured.age = Number(e.target.value || 0);
        var autoInsOcc = resolveOccLocal(c.insured.age, '', '');
        c.insured.occupationType = autoInsOcc.type;
        c.insured.occupationCode = autoInsOcc.code;
        c.insured.occupationName = autoInsOcc.name;
        if (insOccSel) insOccSel.value = autoInsOcc.type;
      };
      if (insOccSel) {
        insOccSel.onchange = function (e) {
          var occ = resolveOccLocal(c.insured.age, '', e.target.value);
          c.insured.occupationType = occ.type;
          c.insured.occupationCode = occ.code;
          c.insured.occupationName = occ.name;
        };
      }

      modal.querySelector('#wsAiAddItemBtn').onclick = function () {
        var firstProd = catalog.list[0];
        plan.items.push({
          uid: 'item_add_' + Date.now(),
          enabled: true,
          status: 'pending',
          productId: firstProd ? firstProd.id : '',
          productCode: firstProd ? (firstProd.productCode || '') : '',
          productName: firstProd ? firstProd.name : '',
          category: firstProd ? firstProd.category : 'medical',
          matchKeywords: firstProd && firstProd.matchKeywords ? firstProd.matchKeywords.slice() : [],
          planTier: firstProd && firstProd.planTiers && firstProd.planTiers[0] ? firstProd.planTiers[0] : '',
          amountMode: firstProd ? firstProd.amountMode : 'coverage',
          amountValue: firstProd ? Number(firstProd.defaultAmount || 500000) : 500000,
          estimatedAnnualPremium: firstProd && firstProd.amountMode === 'premium' ? Number(firstProd.defaultAmount || 0) : 3000,
          paymentPeriod: firstProd ? (firstProd.defaultPaymentPeriod || '20年') : '20年',
          coveragePeriod: '终身',
          payoutAge: null,
          riders: [],
          reason: '顾问手动追加配置',
          matchedRuleName: '手动添加'
        });
        renderItemsList();
      };

      modal.querySelector('#wsAiSaveDraftBtn').onclick = function () {
        var client = getAiClient();
        if (client && typeof client.pushPlanHistory === 'function') {
          client.pushPlanHistory(plan);
          toast('已保存到最近方案历史', 'success');
        }
      };

      function buildAutofillPayload() {
        if (c.relation === 'self') {
          c.insured.name = c.applicant.name;
          c.insured.gender = c.applicant.gender;
          c.insured.age = c.applicant.age;
          c.insured.occupationType = c.applicant.occupationType;
          c.insured.occupationCode = c.applicant.occupationCode;
          c.insured.occupationName = c.applicant.occupationName;
        }
        var selectedItems = plan.items.filter(function (x) { return x.enabled && String(x.productName || x.productCode || '').trim(); });
        if (selectedItems.length === 0) {
          toast('请至少勾选并填写 1 款有效产品', 'error');
          return null;
        }
        return {
          id: plan.id,
          rawInput: plan.rawInput,
          summary: plan.summary,
          customer: plan.customer,
          items: selectedItems.map(function (it, idx) {
            return Object.assign({}, it, { status: idx === 0 ? 'active' : 'pending' });
          }),
          activeIndex: 0
        };
      }

      function runFallbackStepAutofill(autofillPayload) {
        var client = getAiClient();
        if (client) {
          if (!plan.recordId && typeof client.createIterationRecord === 'function') {
            var rec = client.createIterationRecord(plan, { rawText: plan.rawInput || '' });
            if (rec && rec.id) {
              plan.recordId = rec.id;
              autofillPayload.recordId = rec.id;
            }
          }
          client.pushPlanHistory(plan);
          client.saveAutofillPlan(autofillPayload);
        } else {
          try {
            localStorage.setItem('ws_ai_autofill_plan_v1', JSON.stringify(Object.assign({ type: 'ws_ai_autofill_plan_v1', createdAt: Date.now() }, autofillPayload)));
          } catch (e) {}
        }
        try {
          if (typeof localStorage !== 'undefined' && localStorage) {
            localStorage.removeItem('directData');
            localStorage.removeItem('ws_poi_quick_proposal');
          }
        } catch (e2) {}
        closePlanEditor();
        toast('已生成 AI 自动配单任务，正在进入计划书流程...', 'success');
        if (typeof window !== 'undefined' && window.location) {
          window.location.href = resolveCreateUrl();
        }
      }

      var stepAutofillBtn = modal.querySelector('#wsAiStepAutofillBtn');
      if (stepAutofillBtn) {
        stepAutofillBtn.onclick = function () {
          var payload = buildAutofillPayload();
          if (payload) runFallbackStepAutofill(payload);
        };
      }

      modal.querySelector('#wsAiConfirmStartBtn').onclick = function () {
        var payload = buildAutofillPayload();
        if (!payload) return;

        var dp = getDirectProposalApi();
        if (!dp || typeof dp.generateProposalDirectly !== 'function') {
          runFallbackStepAutofill(payload);
          return;
        }

        var btn = modal.querySelector('#wsAiConfirmStartBtn');
        var statusBar = modal.querySelector('#wsAiDirectStatusBar');
        btn.disabled = true;
        btn.textContent = '正在生成建议书...';
        if (statusBar) {
          statusBar.style.display = 'block';
          statusBar.textContent = '⚡ 正在连接 AIA 接口直连生成建议书...';
        }

        var client = getAiClient();
        if (client) client.pushPlanHistory(plan);

        dp.generateProposalDirectly(payload, {
          onProgress: function (step, msg) {
            if (statusBar) {
              statusBar.textContent = '⚡ [' + step + '/4] ' + msg;
            }
          }
        }).then(function (res) {
          closePlanEditor();
          toast('建议书已直接生成，正在打开计划书页面...', 'success');
          if (typeof window !== 'undefined' && window.location && res && res.redirectUrl) {
            window.location.href = res.redirectUrl;
          }
        }).catch(function (err) {
          btn.disabled = false;
          btn.textContent = '✨ 确认并直接生成建议书';
          var errMsg = (err && err.message) || '直连生成未完成';
          if (statusBar) {
            statusBar.innerHTML = '⚠️ ' + esc(errMsg) + '，可点击左侧「分步填表」自动接力完成。';
          }
          toast(errMsg, 'info');
        });
      };

      renderItemsList();
    }

    renderModalBody();
  }

  function buildAutofillPayloadFromPlan(plan) {
    if (!plan || !plan.customer) return null;
    var c = plan.customer;
    if (c.relation === 'self') {
      c.insured.name = c.applicant.name;
      c.insured.gender = c.applicant.gender;
      c.insured.age = c.applicant.age;
      c.insured.occupationType = c.applicant.occupationType;
      c.insured.occupationCode = c.applicant.occupationCode;
      c.insured.occupationName = c.applicant.occupationName;
    }
    var selectedItems = (plan.items || []).filter(function (x) {
      return x.enabled !== false && String(x.productName || x.productCode || '').trim();
    });
    if (selectedItems.length === 0) return null;
    return {
      id: plan.id,
      recordId: plan.recordId || '',
      rawInput: plan.rawInput || '',
      sanitizedInput: plan.sanitizedInput || '',
      summary: plan.summary || '',
      engineMode: plan.engineMode || '',
      customer: plan.customer,
      items: selectedItems.map(function (it, idx) {
        return Object.assign({}, it, { status: idx === 0 ? 'active' : 'pending' });
      }),
      activeIndex: 0
    };
  }

  function launchSmartCreation(plan, inputMeta, options) {
    var opts = options || {};
    var client = getAiClient();
    if (plan && inputMeta) {
      plan.rawInput = inputMeta.rawText || plan.rawInput || '';
      plan.sanitizedInput = inputMeta.sanitizedText || plan.sanitizedInput || '';
    }
    if (client && typeof client.createIterationRecord === 'function') {
      var rec = client.createIterationRecord(plan, inputMeta || { rawText: plan.rawInput || '' });
      if (rec && rec.id) plan.recordId = rec.id;
    }
    var payload = buildAutofillPayloadFromPlan(plan);
    if (!payload) {
      toast('未识别到有效产品方案，请补充需求或点击「需求优化」', 'info');
      return null;
    }
    if (client) {
      if (typeof client.pushPlanHistory === 'function') client.pushPlanHistory(plan);
      if (typeof client.saveAutofillPlan === 'function') client.saveAutofillPlan(payload);
    } else {
      try {
        localStorage.setItem('ws_ai_autofill_plan_v1', JSON.stringify(Object.assign({ type: 'ws_ai_autofill_plan_v1', createdAt: Date.now() }, payload)));
      } catch (e) {}
    }
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.removeItem('directData');
        localStorage.removeItem('ws_poi_quick_proposal');
      }
    } catch (e2) {}

    closePlanEditor();
    if (opts.navigate !== false) {
      toast('已生成 AI 智能配单任务，正在进入计划书创建流程...', 'success');
      if (typeof window !== 'undefined' && window.location) {
        window.location.href = resolveCreateUrl();
      }
    }
    return payload;
  }

  function getStrategySummary() {
    var client = getAiClient();
    var strat = (client && typeof client.getActiveStrategy === 'function') ? client.getActiveStrategy() : null;
    if (!strat) {
      return {
        name: '个人养老金利享年年20年65-85',
        sourceLabel: '内置默认',
        description: '',
        ruleCount: 0
      };
    }
    var srcMap = {
      cloud: '云端默认',
      builtin: '内置默认',
      shared: '分享策略',
      custom: '自定义策略',
      hall: '策略大厅'
    };
    return {
      name: strat.name || '默认策略',
      sourceLabel: srcMap[strat.source] || '当前挂载',
      description: strat.description || '',
      ruleCount: Array.isArray(strat.rules) ? strat.rules.length : 0
    };
  }

  function formatMoneyHint(val) {
    var n = Number(val || 0);
    if (!Number.isFinite(n) || n <= 0) return '';
    if (n >= 10000) {
      var w = n / 10000;
      return (Math.round(w * 100) / 100) + '万';
    }
    return n + '元';
  }

  function openStrategyHall() {
    var url = 'https://wonder-sis.defu.wang/strategies';
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      var ac = getAccountCenter();
      if (ac && typeof ac.open === 'function') ac.open('strategy');
    }
  }

  function closeOrganizePanel() {
    uiState.organizePlan = null;
    uiState.organizeMeta = null;
    if (typeof document === 'undefined') return;
    var panel = document.getElementById(ORGANIZE_PANEL_ID);
    if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
  }

  function ensureOrganizeItem(plan) {
    if (!plan.items || !plan.items.length) {
      plan.items = [{
        uid: 'item_0_' + Date.now(),
        enabled: true,
        status: 'pending',
        productId: '',
        productCode: '',
        productName: '',
        category: 'critical_illness',
        matchKeywords: [],
        planTier: '',
        amountMode: 'coverage',
        amountValue: 500000,
        estimatedAnnualPremium: 0,
        paymentPeriod: '20年',
        coveragePeriod: '终身',
        payoutAge: null,
        riders: [],
        availableRiders: [],
        calcRuleNote: '',
        reason: '',
        matchedRuleName: ''
      }];
    }
    return plan.items;
  }

  function openOrganizePanel(plan, inputMeta) {
    if (typeof document === 'undefined') return null;
    var card = document.getElementById(HOME_CARD_ID);
    if (!card) return null;

    closeOptimizePopover();
    closePlanEditor();

    var workingPlan = JSON.parse(JSON.stringify(plan || buildEditablePlanFromAnalysis({}, uiState.inputText)));
    if (!workingPlan.customer) {
      workingPlan.customer = {
        relation: 'self',
        relationCode: '20',
        applicant: { name: '张先生', gender: 'M', age: 35 },
        insured: { name: '张先生', gender: 'M', age: 35, hasSocialSecurity: true },
        annualBudget: 0,
        goals: []
      };
    }
    if (!workingPlan.customer.applicant) workingPlan.customer.applicant = { name: '张先生', gender: 'M', age: 35 };
    if (!workingPlan.customer.insured) workingPlan.customer.insured = { name: '被保人', gender: 'M', age: 35, hasSocialSecurity: true };
    ensureOrganizeItem(workingPlan);

    uiState.organizePlan = workingPlan;
    uiState.organizeMeta = inputMeta || { rawText: workingPlan.rawInput || uiState.inputText || '' };

    var panel = document.getElementById(ORGANIZE_PANEL_ID);
    if (!panel) {
      panel = document.createElement('div');
      panel.id = ORGANIZE_PANEL_ID;
      panel.className = 'ws-ai-org-panel';
      if (typeof card.appendChild === 'function') {
        card.appendChild(panel);
      }
    }

    var PAY_OPTIONS = ['', '趸交', '3年', '5年', '10年', '15年', '20年', '30年'];

    function syncRelationFields() {
      var rel = workingPlan.customer.relation || 'self';
      workingPlan.customer.relationCode = rel === 'child' ? '25' : (rel === 'spouse' ? '21' : (rel === 'parent' ? '23' : '20'));
      if (rel === 'self') {
        workingPlan.customer.applicant.gender = workingPlan.customer.insured.gender === 'F' ? 'F' : 'M';
        workingPlan.customer.applicant.age = Number(workingPlan.customer.insured.age || 35);
      }
    }

    function renderPanel() {
      var cust = workingPlan.customer;
      var app = cust.applicant || {};
      var ins = cust.insured || {};
      var rel = cust.relation || 'self';
      var strat = getStrategySummary();
      var engineLabel = workingPlan.engineMode === 'llm' ? 'AI 大模型提取' : '本地规则提取';
      var matchedRules = Array.isArray(workingPlan.matchedRules) ? workingPlan.matchedRules : [];
      var rulesTagHtml = matchedRules.length > 0
        ? '<span class="ws-ai-org-rule-chip">命中 ' + matchedRules.length + ' 条策略规则</span>'
        : (strat.ruleCount > 0 ? '<span class="ws-ai-org-rule-chip">已挂载 ' + strat.ruleCount + ' 条规则</span>' : '');

      var relOptsHtml = [
        { id: 'self', label: '本人' },
        { id: 'child', label: '为子女' },
        { id: 'spouse', label: '为配偶' },
        { id: 'parent', label: '为父母' }
      ].map(function (o) {
        return '<option value="' + o.id + '"' + (rel === o.id ? ' selected' : '') + '>' + o.label + '</option>';
      }).join('');

      var appFieldsHtml = rel !== 'self'
        ? (
          '<label class="ws-ai-org-field">' +
            '<span>投保人性别</span>' +
            '<select data-org-cust="appGender">' +
              '<option value="M"' + (app.gender !== 'F' ? ' selected' : '') + '>男</option>' +
              '<option value="F"' + (app.gender === 'F' ? ' selected' : '') + '>女</option>' +
            '</select>' +
          '</label>' +
          '<label class="ws-ai-org-field">' +
            '<span>投保人年龄</span>' +
            '<input type="number" min="18" max="90" data-org-cust="appAge" value="' + esc(app.age !== undefined ? app.age : 35) + '">' +
          '</label>'
        )
        : '';

      var itemsHtml = workingPlan.items.map(function (item, idx) {
        var catOpts = Object.keys(CATEGORY_LABELS).map(function (k) {
          return '<option value="' + k + '"' + (item.category === k ? ' selected' : '') + '>' + esc(CATEGORY_LABELS[k]) + '</option>';
        }).join('');
        var payOpts = PAY_OPTIONS.map(function (p) {
          return '<option value="' + esc(p) + '"' + ((item.paymentPeriod || '') === p ? ' selected' : '') + '>' + (p ? esc(p) : '自动/默认') + '</option>';
        }).join('');
        var moneyHint = formatMoneyHint(item.amountValue);
        var modeLabel = item.amountMode === 'premium' ? '年交保费(元)' : '基本保额(元)';
        var ruleNote = item.matchedRuleName
          ? '<div class="ws-ai-org-item-rule">策略命中：' + esc(item.matchedRuleName) + (item.reason ? ' · ' + esc(item.reason) : '') + '</div>'
          : (item.reason ? '<div class="ws-ai-org-item-rule">' + esc(item.reason) + '</div>' : '');

        return [
          '<div class="ws-ai-org-item" data-org-idx="' + idx + '">',
            '<div class="ws-ai-org-item-grid">',
              '<label class="ws-ai-org-field ws-ai-org-field-product">',
                '<span>产品名称 / 关键词</span>',
                '<input type="text" data-org-item="productName" data-idx="' + idx + '" value="' + esc(item.productName || (item.matchKeywords && item.matchKeywords[0]) || '') + '" placeholder="如：友如意重疾、利享年年">',
              '</label>',
              '<label class="ws-ai-org-field">',
                '<span>险种</span>',
                '<select data-org-item="category" data-idx="' + idx + '">' + catOpts + '</select>',
              '</label>',
              '<label class="ws-ai-org-field">',
                '<span>保费/保额模式</span>',
                '<select data-org-item="amountMode" data-idx="' + idx + '">',
                  '<option value="coverage"' + (item.amountMode !== 'premium' ? ' selected' : '') + '>按保额</option>',
                  '<option value="premium"' + (item.amountMode === 'premium' ? ' selected' : '') + '>按年交保费</option>',
                '</select>',
              '</label>',
              '<label class="ws-ai-org-field">',
                '<span>' + esc(modeLabel) + (moneyHint ? ' <em class="ws-ai-org-hint" data-org-hint="' + idx + '">' + esc(moneyHint) + '</em>' : ' <em class="ws-ai-org-hint" data-org-hint="' + idx + '"></em>') + '</span>',
                '<input type="number" min="0" step="1000" data-org-item="amountValue" data-idx="' + idx + '" value="' + esc(item.amountValue || '') + '" placeholder="请输入金额">',
              '</label>',
              '<label class="ws-ai-org-field">',
                '<span>交费期</span>',
                '<select data-org-item="paymentPeriod" data-idx="' + idx + '">' + payOpts + '</select>',
              '</label>',
              '<div class="ws-ai-org-item-del-wrap">',
                '<button type="button" class="ws-ai-org-del-btn" data-org-remove="' + idx + '" title="删除此产品"' + (workingPlan.items.length <= 1 ? ' disabled' : '') + '>删除</button>',
              '</div>',
            '</div>',
            ruleNote,
          '</div>'
        ].join('');
      }).join('');

      panel.innerHTML = [
        '<div class="ws-ai-org-head">',
          '<div class="ws-ai-org-head-left">',
            '<strong>📋 需求整理结果（可直接修改）</strong>',
            '<span class="ws-ai-org-engine">' + esc(engineLabel) + '</span>',
          '</div>',
          '<button type="button" id="wsAiOrgCloseBtn" class="ws-ai-org-close" title="收起">收起 ▲</button>',
        '</div>',
        '<div class="ws-ai-org-strategy">',
          '<div class="ws-ai-org-strategy-info">',
            '<span class="ws-ai-org-strat-badge">' + esc(strat.sourceLabel) + '</span>',
            '<b>当前挂载策略：</b>',
            '<span class="ws-ai-org-strat-name">' + esc(strat.name) + '</span>',
            rulesTagHtml,
          '</div>',
          '<button type="button" id="wsAiOrgStratBtn" class="ws-ai-link-btn">切换策略 / 策略大厅 ›</button>',
        '</div>',
        '<div class="ws-ai-org-section">',
          '<div class="ws-ai-org-section-title">客户关键信息</div>',
          '<div class="ws-ai-org-cust-grid">',
            '<label class="ws-ai-org-field">',
              '<span>投保关系</span>',
              '<select data-org-cust="relation">' + relOptsHtml + '</select>',
            '</label>',
            '<label class="ws-ai-org-field">',
              '<span>' + (rel === 'self' ? '性别' : '被保人性别') + '</span>',
              '<select data-org-cust="insGender">',
                '<option value="M"' + (ins.gender !== 'F' ? ' selected' : '') + '>男</option>' +
                '<option value="F"' + (ins.gender === 'F' ? ' selected' : '') + '>女</option>' +
              '</select>',
            '</label>',
            '<label class="ws-ai-org-field">',
              '<span>' + (rel === 'self' ? '年龄' : '被保人年龄') + '</span>',
              '<input type="number" min="0" max="105" data-org-cust="insAge" value="' + esc(ins.age !== undefined ? ins.age : 35) + '">',
            '</label>',
            appFieldsHtml,
            '<label class="ws-ai-org-field">',
              '<span>社保</span>',
              '<select data-org-cust="hasSocialSecurity">',
                '<option value="1"' + (ins.hasSocialSecurity !== false ? ' selected' : '') + '>有社保</option>' +
                '<option value="0"' + (ins.hasSocialSecurity === false ? ' selected' : '') + '>无社保</option>' +
              '</select>',
            '</label>',
            '<label class="ws-ai-org-field">',
              '<span>年交预算(元)</span>',
              '<input type="number" min="0" step="1000" data-org-cust="annualBudget" value="' + esc(cust.annualBudget || '') + '" placeholder="选填">',
            '</label>',
          '</div>',
        '</div>',
        '<div class="ws-ai-org-section">',
          '<div class="ws-ai-org-section-head">',
            '<span class="ws-ai-org-section-title">产品与保费 / 保额</span>',
            '<button type="button" id="wsAiOrgAddItemBtn" class="ws-ai-org-add-btn">+ 添加产品</button>',
          '</div>',
          '<div class="ws-ai-org-items">' + itemsHtml + '</div>',
        '</div>',
        '<div class="ws-ai-org-foot">',
          '<div class="ws-ai-org-foot-left">',
            '<button type="button" id="wsAiOrgReparseBtn" class="ws-ai-history-btn">重新提取</button>',
            '<span class="ws-ai-org-tip">确认或修改后点击创建，将直接带入投保流程</span>',
          '</div>',
          '<button type="button" id="wsAiOrganizeCreateBtn" class="ws-ai-analyze-btn">✨ 创建并进入投保流程</button>',
        '</div>'
      ].join('');

      var closeBtn = panel.querySelector('#wsAiOrgCloseBtn');
      if (closeBtn) closeBtn.onclick = closeOrganizePanel;

      var stratBtn = panel.querySelector('#wsAiOrgStratBtn');
      if (stratBtn) stratBtn.onclick = openStrategyHall;

      var reparseBtn = panel.querySelector('#wsAiOrgReparseBtn');
      if (reparseBtn) reparseBtn.onclick = handleOrganizeClick;

      var addItemBtn = panel.querySelector('#wsAiOrgAddItemBtn');
      if (addItemBtn) {
        addItemBtn.onclick = function () {
          workingPlan.items.push({
            uid: 'item_' + workingPlan.items.length + '_' + Date.now(),
            enabled: true,
            status: 'pending',
            productId: '',
            productCode: '',
            productName: '',
            category: 'medical',
            matchKeywords: [],
            planTier: '',
            amountMode: 'coverage',
            amountValue: 0,
            estimatedAnnualPremium: 0,
            paymentPeriod: '20年',
            coveragePeriod: '终身',
            payoutAge: null,
            riders: [],
            availableRiders: [],
            calcRuleNote: '',
            reason: '',
            matchedRuleName: ''
          });
          renderPanel();
        };
      }

      var createBtn = panel.querySelector('#wsAiOrganizeCreateBtn');
      if (createBtn) {
        createBtn.onclick = function () {
          syncRelationFields();
          workingPlan.customer.applicant.age = Number(workingPlan.customer.applicant.age || 35);
          workingPlan.customer.insured.age = Number(workingPlan.customer.insured.age || 0);
          var appOcc = resolveOccLocal(workingPlan.customer.applicant.age, workingPlan.customer.applicant.occupationName || workingPlan.rawInput, workingPlan.customer.applicant.occupationType);
          workingPlan.customer.applicant.occupationCode = appOcc.code;
          workingPlan.customer.applicant.occupationName = appOcc.name;
          workingPlan.customer.applicant.occupationType = appOcc.type;
          var insOcc = workingPlan.customer.relation === 'self'
            ? appOcc
            : resolveOccLocal(workingPlan.customer.insured.age, workingPlan.customer.insured.occupationName || workingPlan.rawInput, workingPlan.customer.insured.occupationType);
          workingPlan.customer.insured.occupationCode = insOcc.code;
          workingPlan.customer.insured.occupationName = insOcc.name;
          workingPlan.customer.insured.occupationType = insOcc.type;

          workingPlan.items = workingPlan.items.map(function (it) {
            var nextName = String(it.productName || '').trim();
            var nextAmount = Number(it.amountValue || 0);
            var copy = JSON.parse(JSON.stringify(it));
            copy.enabled = true;
            copy.productName = nextName;
            if (nextName) {
              if (!Array.isArray(copy.matchKeywords)) copy.matchKeywords = [];
              if (copy.matchKeywords.indexOf(nextName) === -1) copy.matchKeywords.unshift(nextName);
            }
            copy.amountMode = copy.amountMode === 'premium' ? 'premium' : 'coverage';
            copy.amountValue = Number.isFinite(nextAmount) && nextAmount > 0 ? nextAmount : 0;
            if (copy.amountMode === 'premium') {
              copy.estimatedAnnualPremium = copy.amountValue;
            }
            return copy;
          }).filter(function (it) {
            return Boolean(it.productName || it.productCode || it.category);
          });

          launchSmartCreation(workingPlan, uiState.organizeMeta, { navigate: true });
        };
      }

      if (typeof panel.querySelectorAll === 'function') {
        panel.querySelectorAll('[data-org-cust]').forEach(function (el) {
          var key = el.getAttribute('data-org-cust');
          var ev = el.tagName === 'SELECT' ? 'change' : 'input';
          el.addEventListener(ev, function () {
            if (key === 'relation') {
              workingPlan.customer.relation = el.value || 'self';
              syncRelationFields();
              renderPanel();
              return;
            }
            if (key === 'insGender') {
              workingPlan.customer.insured.gender = el.value === 'F' ? 'F' : 'M';
              syncRelationFields();
            } else if (key === 'insAge') {
              workingPlan.customer.insured.age = Number(el.value || 0);
              syncRelationFields();
            } else if (key === 'appGender') {
              workingPlan.customer.applicant.gender = el.value === 'F' ? 'F' : 'M';
            } else if (key === 'appAge') {
              workingPlan.customer.applicant.age = Number(el.value || 0);
            } else if (key === 'hasSocialSecurity') {
              workingPlan.customer.insured.hasSocialSecurity = el.value === '1';
            } else if (key === 'annualBudget') {
              workingPlan.customer.annualBudget = Number(el.value || 0);
            }
          });
        });

        panel.querySelectorAll('[data-org-item]').forEach(function (el) {
          var field = el.getAttribute('data-org-item');
          var idx = Number(el.getAttribute('data-idx'));
          var ev = el.tagName === 'SELECT' ? 'change' : 'input';
          el.addEventListener(ev, function () {
            var item = workingPlan.items[idx];
            if (!item) return;
            if (field === 'productName') {
              item.productName = el.value;
            } else if (field === 'category') {
              item.category = el.value;
            } else if (field === 'amountMode') {
              item.amountMode = el.value === 'premium' ? 'premium' : 'coverage';
              renderPanel();
            } else if (field === 'amountValue') {
              item.amountValue = Number(el.value || 0);
              var hintEl = panel.querySelector ? panel.querySelector('[data-org-hint="' + idx + '"]') : null;
              if (hintEl) hintEl.textContent = formatMoneyHint(item.amountValue);
            } else if (field === 'paymentPeriod') {
              item.paymentPeriod = el.value;
            }
          });
        });

        panel.querySelectorAll('[data-org-remove]').forEach(function (btn) {
          btn.onclick = function () {
            if (workingPlan.items.length <= 1) return;
            var idx = Number(btn.getAttribute('data-org-remove'));
            workingPlan.items.splice(idx, 1);
            renderPanel();
          };
        });
      }
    }

    renderPanel();
    return panel;
  }

  function handleOrganizeClick() {
    if (uiState.organizing || uiState.analyzing || uiState.optimizing) return;

    var ta = typeof document !== 'undefined' ? document.getElementById('wsAiHomeInput') : null;
    var text = ta ? String(ta.value || '').trim() : String(uiState.inputText || '').trim();
    uiState.inputText = text;
    if (!text) {
      toast('请先输入客户需求描述，再点击「需求整理」', 'info');
      if (ta && typeof ta.focus === 'function') ta.focus();
      return;
    }

    if (uiState.config && uiState.config.allowed === false) {
      toast(uiState.config.denyReason || '当前账号暂无 AI 配单权限，请先开通会员', 'info');
      var ac = getAccountCenter();
      if (ac && typeof ac.open === 'function') ac.open('subscription');
      return;
    }

    var client = getAiClient();
    if (!client) {
      toast('AI 客户端尚未就绪，请刷新重试', 'error');
      return;
    }

    uiState.organizing = true;
    syncAnalyzeButtonUi();

    var analyzeFn = typeof client.analyzeCustomerText === 'function'
      ? client.analyzeCustomerText(text)
      : Promise.resolve().then(function () { return client.parseCustomerTextLocally(text); });

    return analyzeFn.then(function (resp) {
      uiState.organizing = false;
      syncAnalyzeButtonUi();
      if (resp && resp.quota && uiState.config) {
        uiState.config.remainingToday = resp.quota.remainingToday;
        uiState.config.usedToday = resp.quota.usedToday;
        updateHomeQuotaBadge();
      }
      var editablePlan = buildEditablePlanFromAnalysis(resp && resp.result, text);
      var inputMeta = {
        rawText: (resp && resp.rawText) || text,
        sanitizedText: (resp && resp.sanitizedText) || '',
        maskedCount: (resp && resp.maskedCount) || 0
      };
      openOrganizePanel(editablePlan, inputMeta);
    }).catch(function (err) {
      uiState.organizing = false;
      syncAnalyzeButtonUi();
      if (err && err.status === 403) {
        toast(err.message || '请开通会员后使用', 'info');
        var ac = getAccountCenter();
        if (ac && typeof ac.open === 'function') ac.open('subscription');
        return;
      }
      if (typeof client.parseCustomerTextLocally === 'function') {
        try {
          var fallback = client.parseCustomerTextLocally(text);
          var fallbackPlan = buildEditablePlanFromAnalysis(fallback && fallback.result, text);
          openOrganizePanel(fallbackPlan, { rawText: text, sanitizedText: '', maskedCount: 0 });
          toast('云端分析暂不可用，已使用本地规则提取关键字段', 'info');
          return;
        } catch (e2) {}
      }
      toast((err && err.message) || '需求整理失败，请稍后重试', 'error');
    });
  }

  function closeOptimizePopover() {
    if (uiState.optimizeOutsideHandler && typeof document !== 'undefined' && document.removeEventListener) {
      document.removeEventListener('click', uiState.optimizeOutsideHandler, false);
      uiState.optimizeOutsideHandler = null;
    }
    if (typeof document === 'undefined') return;
    var pop = document.getElementById(OPTIMIZE_POPOVER_ID);
    if (pop && pop.parentNode) pop.parentNode.removeChild(pop);
  }

  function applyHomeInputText(nextText) {
    var val = String(nextText || '').trim();
    uiState.inputText = val;
    if (typeof document !== 'undefined') {
      var ta = document.getElementById('wsAiHomeInput');
      if (ta) ta.value = val;
    }
  }

  function rebuildOptimizedTextFromState(state) {
    if (!state || !state.extracted) return '';
    var client = getAiClient();
    if (client && typeof client.buildOptimizedTextFromExtracted === 'function') {
      return client.buildOptimizedTextFromExtracted(state.extracted);
    }
    var ex = state.extracted;
    var ins = ex.insured || {};
    var relLabel = ex.relation === 'child' ? '为子女投保' : (ex.relation === 'spouse' ? '为配偶投保' : (ex.relation === 'parent' ? '为父母投保' : '本人投保'));
    var parts = [(ins.age || 35) + '岁' + (ins.gender === 'F' ? '女' : '男') + '性，' + relLabel, ins.hasSocialSecurity === false ? '无社保' : '有社保'];
    if (ex.annualBudget > 0) parts.push('年预算约' + (ex.annualBudget >= 10000 ? (ex.annualBudget / 10000) + '万元' : ex.annualBudget + '元'));
    if (ex.preferredPaymentPeriod) parts.push('期望交费期' + ex.preferredPaymentPeriod);
    return parts.join('，') + '。';
  }

  function openOptimizePopover(optData) {
    if (typeof document === 'undefined' || !document.body) return;
    closeOptimizePopover();
    closePlanEditor();

    var extracted = optData && optData.extracted ? JSON.parse(JSON.stringify(optData.extracted)) : {
      relation: 'self',
      relationCode: '20',
      applicant: { gender: 'M', age: 35 },
      insured: { gender: 'M', age: 35, hasSocialSecurity: true },
      annualBudget: 0,
      preferredPaymentPeriod: '',
      goals: []
    };
    if (!extracted.applicant) extracted.applicant = { gender: 'M', age: 35 };
    if (!extracted.insured) extracted.insured = { gender: 'M', age: 35, hasSocialSecurity: true };
    if (!Array.isArray(extracted.goals)) extracted.goals = [];

    var state = {
      rawText: (optData && optData.rawText) || '',
      optimizedText: (optData && optData.optimizedText) || rebuildOptimizedTextFromState({ extracted: extracted }),
      extracted: extracted,
      tips: Array.isArray(optData && optData.tips) ? optData.tips.slice(0, 3) : [],
      engineMode: (optData && optData.engineMode) || 'rules_fallback'
    };
    uiState.optimizeState = state;

    var pop = document.createElement('aside');
    pop.id = OPTIMIZE_POPOVER_ID;
    pop.className = 'ws-ai-opt-popover';
    document.body.appendChild(pop);

    var RELATION_OPTS = [
      { id: 'self', label: '本人' },
      { id: 'child', label: '为子女' },
      { id: 'spouse', label: '为配偶' },
      { id: 'parent', label: '为父母' }
    ];
    var BUDGET_OPTS = [10000, 30000, 50000, 100000];
    var PAY_OPTS = ['10年', '15年', '20年', '30年'];
    var GOAL_OPTS = [
      { id: 'medical', label: '医疗' },
      { id: 'critical_illness', label: '重疾' },
      { id: 'annuity', label: '养老' },
      { id: 'whole_life', label: '教育金/储蓄' },
      { id: 'pension', label: '个人养老金' },
      { id: 'accident', label: '意外' }
    ];

    function syncAfterQuickEdit() {
      state.optimizedText = rebuildOptimizedTextFromState(state);
      applyHomeInputText(state.optimizedText);
      render();
    }

    function render() {
      var ex = state.extracted;
      var app = ex.applicant || {};
      var ins = ex.insured || {};
      var relText = ex.relation === 'child' ? '为子女投保' : (ex.relation === 'spouse' ? '为配偶投保' : (ex.relation === 'parent' ? '为父母投保' : '本人投保'));
      var budgetNum = Number(ex.annualBudget || 0);
      var budgetStr = budgetNum > 0
        ? (budgetNum >= 10000 && budgetNum % 10000 === 0 ? (budgetNum / 10000) + '万' : budgetNum + '元')
        : '未指定';
      var engineLabel = state.engineMode === 'llm' ? 'AI 大模型优化' : '规则智能整理';
      var personLine = ex.relation === 'self'
        ? ((ins.age || 35) + '岁' + (ins.gender === 'F' ? '女' : '男'))
        : ('投保人' + (app.age || 35) + '岁' + (app.gender === 'F' ? '女' : '男') + ' / 被保人' + (ins.age || 0) + '岁' + (ins.gender === 'F' ? '女' : '男'));

      var relBtns = RELATION_OPTS.map(function (o) {
        return '<button type="button" class="ws-ai-opt-chip' + (ex.relation === o.id ? ' is-active' : '') + '" data-opt-rel="' + o.id + '">' + o.label + '</button>';
      }).join('');
      var budgetBtns = BUDGET_OPTS.map(function (b) {
        return '<button type="button" class="ws-ai-opt-chip' + (budgetNum === b ? ' is-active' : '') + '" data-opt-budget="' + b + '">' + (b / 10000) + '万</button>';
      }).join('');
      var payBtns = PAY_OPTS.map(function (p) {
        return '<button type="button" class="ws-ai-opt-chip' + (ex.preferredPaymentPeriod === p ? ' is-active' : '') + '" data-opt-pay="' + esc(p) + '">' + esc(p) + '</button>';
      }).join('');
      var goalBtns = GOAL_OPTS.map(function (g) {
        var active = Array.isArray(ex.goals) && ex.goals.indexOf(g.id) !== -1;
        return '<button type="button" class="ws-ai-opt-chip' + (active ? ' is-active' : '') + '" data-opt-goal="' + g.id + '">' + esc(g.label) + '</button>';
      }).join('');
      var tipsHtml = state.tips.length > 0
        ? '<div class="ws-ai-opt-tips">💡 ' + esc(state.tips.join('；')) + '</div>'
        : '';

      pop.innerHTML = [
        '<div class="ws-ai-drawer-head">',
          '<div class="ws-ai-drawer-title-wrap">',
            '<div><strong>需求优化结果</strong><span>' + esc(engineLabel) + ' · 点击页面空白处收起</span></div>',
          '</div>',
          '<button type="button" id="wsAiOptCloseBtn" class="ws-ai-modal-close" title="收起">×</button>',
        '</div>',
        '<div class="ws-ai-opt-body">',
          '<div class="ws-ai-opt-text" id="wsAiOptTextPreview">' + esc(state.optimizedText) + '</div>',
          '<div class="ws-ai-opt-meta">',
            '<span><b>关系：</b>' + esc(relText) + '</span>',
            '<span><b>画像：</b>' + esc(personLine) + '</span>',
            '<span><b>社保：</b>' + (ins.hasSocialSecurity === false ? '无社保' : '有社保') + '</span>',
            '<span><b>预算：</b>' + esc(budgetStr) + '</span>',
            (ex.preferredPaymentPeriod ? '<span><b>交费期：</b>' + esc(ex.preferredPaymentPeriod) + '</span>' : ''),
          '</div>',
          tipsHtml,
          '<div class="ws-ai-opt-quick">',
            '<div class="ws-ai-opt-row"><span class="ws-ai-opt-lbl">关系</span><div class="ws-ai-opt-chips">' + relBtns + '</div></div>',
            '<div class="ws-ai-opt-row"><span class="ws-ai-opt-lbl">社保</span><div class="ws-ai-opt-chips">' +
              '<button type="button" class="ws-ai-opt-chip' + (ins.hasSocialSecurity !== false ? ' is-active' : '') + '" data-opt-ss="1">有社保</button>' +
              '<button type="button" class="ws-ai-opt-chip' + (ins.hasSocialSecurity === false ? ' is-active' : '') + '" data-opt-ss="0">无社保</button>' +
            '</div></div>',
            '<div class="ws-ai-opt-row"><span class="ws-ai-opt-lbl">预算</span><div class="ws-ai-opt-chips">' + budgetBtns + '</div></div>',
            '<div class="ws-ai-opt-row"><span class="ws-ai-opt-lbl">交费</span><div class="ws-ai-opt-chips">' + payBtns + '</div></div>',
            '<div class="ws-ai-opt-row"><span class="ws-ai-opt-lbl">需求</span><div class="ws-ai-opt-chips">' + goalBtns + '</div></div>',
          '</div>',
        '</div>',
        '<div class="ws-ai-opt-foot">',
          '<button type="button" id="wsAiOptRestoreBtn" class="ws-ai-btn-ghost ws-ai-btn-sm">还原原文</button>',
          '<button type="button" id="wsAiOptCreateBtn" class="ws-ai-btn-primary ws-ai-btn-sm">✨ 立即智能创建</button>',
        '</div>'
      ].join('');

      var closeBtn = pop.querySelector('#wsAiOptCloseBtn');
      if (closeBtn) closeBtn.onclick = closeOptimizePopover;

      var restoreBtn = pop.querySelector('#wsAiOptRestoreBtn');
      if (restoreBtn) {
        restoreBtn.onclick = function () {
          if (state.rawText) {
            applyHomeInputText(state.rawText);
            toast('已还原为原始描述', 'info');
          }
          closeOptimizePopover();
        };
      }

      var createBtn = pop.querySelector('#wsAiOptCreateBtn');
      if (createBtn) {
        createBtn.onclick = function () {
          closeOptimizePopover();
          handleAnalyzeClick('create');
        };
      }

      pop.querySelectorAll('[data-opt-rel]').forEach(function (btn) {
        btn.onclick = function () {
          var rel = btn.getAttribute('data-opt-rel') || 'self';
          state.extracted.relation = rel;
          state.extracted.relationCode = rel === 'child' ? '25' : (rel === 'spouse' ? '21' : (rel === 'parent' ? '23' : '20'));
          syncAfterQuickEdit();
        };
      });
      pop.querySelectorAll('[data-opt-ss]').forEach(function (btn) {
        btn.onclick = function () {
          state.extracted.insured.hasSocialSecurity = btn.getAttribute('data-opt-ss') === '1';
          syncAfterQuickEdit();
        };
      });
      pop.querySelectorAll('[data-opt-budget]').forEach(function (btn) {
        btn.onclick = function () {
          state.extracted.annualBudget = Number(btn.getAttribute('data-opt-budget') || 0);
          syncAfterQuickEdit();
        };
      });
      pop.querySelectorAll('[data-opt-pay]').forEach(function (btn) {
        btn.onclick = function () {
          var pVal = btn.getAttribute('data-opt-pay') || '';
          state.extracted.preferredPaymentPeriod = state.extracted.preferredPaymentPeriod === pVal ? '' : pVal;
          syncAfterQuickEdit();
        };
      });
      pop.querySelectorAll('[data-opt-goal]').forEach(function (btn) {
        btn.onclick = function () {
          var gId = btn.getAttribute('data-opt-goal') || '';
          var list = Array.isArray(state.extracted.goals) ? state.extracted.goals.slice() : [];
          var idx = list.indexOf(gId);
          if (idx === -1) {
            list.push(gId);
            if (gId === 'pension' && !state.extracted.preferredPaymentPeriod) {
              state.extracted.preferredPaymentPeriod = '20年';
            }
          } else {
            list.splice(idx, 1);
          }
          state.extracted.goals = list;
          syncAfterQuickEdit();
        };
      });
    }

    render();

    var onOutsideClick = function (e) {
      var target = e && e.target;
      if (!target) {
        closeOptimizePopover();
        return;
      }
      if (pop === target || (typeof pop.contains === 'function' && pop.contains(target))) return;
      var triggerBtn = document.getElementById('wsAiPreviewBtn');
      if (triggerBtn && (triggerBtn === target || (typeof triggerBtn.contains === 'function' && triggerBtn.contains(target)))) return;
      closeOptimizePopover();
    };
    uiState.optimizeOutsideHandler = onOutsideClick;
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('click', onOutsideClick, false);
    }
  }

  function handleOptimizeClick() {
    if (uiState.optimizing || uiState.analyzing) return;

    var ta = typeof document !== 'undefined' ? document.getElementById('wsAiHomeInput') : null;
    var text = ta ? String(ta.value || '').trim() : String(uiState.inputText || '').trim();
    uiState.inputText = text;
    if (!text) {
      toast('请先输入客户需求描述，再点击「需求优化」', 'info');
      if (ta && typeof ta.focus === 'function') ta.focus();
      return;
    }

    if (uiState.config && uiState.config.allowed === false) {
      toast(uiState.config.denyReason || '当前账号暂无 AI 配单权限，请先开通会员', 'info');
      var ac = getAccountCenter();
      if (ac && typeof ac.open === 'function') ac.open('subscription');
      return;
    }

    var client = getAiClient();
    if (!client) {
      toast('AI 客户端尚未就绪，请刷新重试', 'error');
      return;
    }

    uiState.optimizing = true;
    syncAnalyzeButtonUi();

    var optFn = typeof client.optimizeRequirementText === 'function'
      ? client.optimizeRequirementText(text)
      : Promise.resolve().then(function () {
          return client.parseCustomerTextLocally(text);
        }).then(function (parsed) {
          var cust = (parsed && parsed.result && parsed.result.customer) || {};
          return {
            result: {
              optimizedText: text,
              extracted: cust,
              tips: [],
              engineMode: 'rules_fallback'
            },
            quota: null,
            rawText: text
          };
        });

    optFn.then(function (resp) {
      uiState.optimizing = false;
      syncAnalyzeButtonUi();
      if (resp && resp.quota && uiState.config) {
        uiState.config.remainingToday = resp.quota.remainingToday;
        uiState.config.usedToday = resp.quota.usedToday;
        updateHomeQuotaBadge();
      }
      var res = (resp && resp.result) || {};
      var optimizedText = String(res.optimizedText || '').trim() || text;
      applyHomeInputText(optimizedText);
      openOptimizePopover({
        rawText: (resp && resp.rawText) || text,
        optimizedText: optimizedText,
        extracted: res.extracted || {},
        tips: res.tips || [],
        engineMode: res.engineMode || 'rules_fallback'
      });
    }).catch(function (err) {
      uiState.optimizing = false;
      syncAnalyzeButtonUi();
      if (err && err.status === 403) {
        toast(err.message || '请开通会员后使用', 'info');
        var ac = getAccountCenter();
        if (ac && typeof ac.open === 'function') ac.open('subscription');
        return;
      }
      toast((err && err.message) || '需求优化失败，请稍后重试', 'error');
    });
  }

  function handleAnalyzeClick(mode) {
    if (mode === 'optimize' || mode === 'preview') {
      handleOptimizeClick();
      return;
    }
    if (uiState.analyzing || uiState.optimizing) return;
    closeOptimizePopover();

    var ta = typeof document !== 'undefined' ? document.getElementById('wsAiHomeInput') : null;
    var text = ta ? String(ta.value || '').trim() : String(uiState.inputText || '').trim();
    uiState.inputText = text;
    if (!text) {
      toast('请先输入客户情况（如年龄、预算、保额与产品需求）', 'info');
      if (ta && typeof ta.focus === 'function') ta.focus();
      return;
    }

    if (uiState.config && uiState.config.allowed === false) {
      toast(uiState.config.denyReason || '当前账号暂无 AI 配单权限，请先开通会员', 'info');
      var ac = getAccountCenter();
      if (ac && typeof ac.open === 'function') ac.open('subscription');
      return;
    }

    var client = getAiClient();
    if (!client) {
      toast('AI 客户端尚未就绪，请刷新重试', 'error');
      return;
    }

    uiState.analyzing = true;
    syncAnalyzeButtonUi();

    client.analyzeCustomerText(text).then(function (resp) {
      uiState.analyzing = false;
      syncAnalyzeButtonUi();
      if (resp.quota && uiState.config) {
        uiState.config.remainingToday = resp.quota.remainingToday;
        uiState.config.usedToday = resp.quota.usedToday;
        updateHomeQuotaBadge();
      }
      var editablePlan = buildEditablePlanFromAnalysis(resp.result, text);
      var inputMeta = {
        rawText: resp.rawText || text,
        sanitizedText: resp.sanitizedText || '',
        maskedCount: resp.maskedCount || 0
      };
      launchSmartCreation(editablePlan, inputMeta, { navigate: true });
    }).catch(function (err) {
      uiState.analyzing = false;
      syncAnalyzeButtonUi();
      if (err && err.status === 403) {
        toast(err.message || '请开通会员后使用', 'info');
        var ac = getAccountCenter();
        if (ac && typeof ac.open === 'function') ac.open('subscription');
        return;
      }
      toast((err && err.message) || 'AI 分析失败，请稍后重试', 'error');
    });
  }

  function syncAnalyzeButtonUi() {
    if (typeof document === 'undefined') return;
    var btn = document.getElementById('wsAiAnalyzeBtn');
    var orgBtn = document.getElementById('wsAiOrganizeBtn');
    var prevBtn = document.getElementById('wsAiPreviewBtn');
    var busy = Boolean(uiState.analyzing || uiState.optimizing || uiState.organizing);
    if (btn) {
      btn.disabled = busy;
      btn.textContent = uiState.analyzing ? 'AI 正在解析...' : '✨ 智能创建';
    }
    if (orgBtn) {
      orgBtn.disabled = busy;
      orgBtn.textContent = uiState.organizing ? 'AI 正在整理...' : '需求整理';
    }
    if (prevBtn) {
      prevBtn.disabled = busy;
      prevBtn.textContent = uiState.optimizing ? 'AI 正在优化...' : '需求优化';
    }
  }

  function updateHomeQuotaBadge() {
    if (typeof document === 'undefined') return;
    var badge = document.getElementById('wsAiQuotaBadge');
    if (!badge) return;
    var cfg = uiState.config;
    if (!cfg) {
      badge.textContent = '已开启隐私脱敏';
      return;
    }
    if (!cfg.allowed) {
      badge.textContent = '需会员权益解锁';
      return;
    }
    badge.textContent = '今日剩余 ' + Number(cfg.remainingToday || 0) + ' / ' + Number(cfg.dailyLimit || 30) + ' 次';
  }

  function triggerDownloadText(filename, content, mimeType) {
    if (typeof document === 'undefined') return;
    try {
      var blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 150);
    } catch (e) {
      toast('导出失败：当前浏览器环境不支持文件下载', 'error');
    }
  }

  function formatTimeShort(ts) {
    if (!ts) return '';
    try {
      var d = new Date(Number(ts));
      var mm = String(d.getMonth() + 1).padStart(2, '0');
      var dd = String(d.getDate()).padStart(2, '0');
      var hh = String(d.getHours()).padStart(2, '0');
      var mi = String(d.getMinutes()).padStart(2, '0');
      return mm + '-' + dd + ' ' + hh + ':' + mi;
    } catch (e) {
      return '';
    }
  }

  function buildRecordsListHtml(records) {
    if (!records || records.length === 0) {
      return '<div class="ws-ai-empty-recs">暂无策略迭代记录，使用 AI「智能创建」后将自动记录文本、AI 建议与实际创建方案。</div>';
    }
    return records.slice(0, 20).map(function (rec) {
      var ai = rec.aiSuggestion || {};
      var act = rec.actualOutcome || {};
      var diff = rec.diffSummary || {};
      var statusMap = {
        completed: { cls: 'is-done', label: '已完成' },
        in_progress: { cls: 'is-progress', label: '进行中' },
        abandoned: { cls: 'is-abandoned', label: '已退出' },
        started: { cls: 'is-progress', label: '已发起' }
      };
      var st = statusMap[rec.status] || statusMap.started;
      var aiProds = (ai.items || []).map(function (x) { return x.productName || x.productCode || ''; }).filter(Boolean).join(' + ') || '未指定';
      var fp = act.finalProposal || {};
      var fpMain = (fp.planList && fp.planList[0]) || {};
      var actProdName = (act.selectedProduct && (act.selectedProduct.productName || act.selectedProduct.productCode)) ||
        fpMain.productName || fpMain.planName || fpMain.productCode || '待选择';
      var actRiders = (Array.isArray(act.selectedRiders) && act.selectedRiders.length > 0)
        ? act.selectedRiders.join('、')
        : ((fp.planList && fp.planList.length > 1) ? fp.planList.slice(1).map(function (p) { return p.productName || p.planName || ''; }).filter(Boolean).join('、') : '无');
      var aiRiders = (ai.items || []).reduce(function (arr, it) {
        return arr.concat(Array.isArray(it.riders) ? it.riders : []);
      }, []).join('、') || '无';
      var isExp = uiState.expandedRecordId === rec.id;
      var inputShow = (rec.input && (rec.input.sanitizedText || rec.input.rawText)) || '';

      return '<div class="ws-ai-record-card' + (isExp ? ' is-expanded' : '') + '" data-rec-id="' + esc(rec.id) + '">' +
        '<div class="ws-ai-record-head">' +
          '<span class="ws-ai-record-status ' + st.cls + '">' + st.label + '</span>' +
          '<span class="ws-ai-record-time">' + esc(formatTimeShort(rec.createdAt)) + '</span>' +
          '<span class="ws-ai-record-diff">' + esc(diff.summaryText || '进行中') + '</span>' +
        '</div>' +
        '<div class="ws-ai-record-input" title="' + esc(inputShow) + '">' + esc(inputShow) + '</div>' +
        '<div class="ws-ai-record-compare">' +
          '<div><span class="ws-ai-cmp-lbl">AI 建议：</span>' + esc(aiProds) + '</div>' +
          '<div><span class="ws-ai-cmp-lbl">实际创建：</span>' + esc(actProdName) + '</div>' +
        '</div>' +
        (isExp ? (
          '<div class="ws-ai-record-detail">' +
            '<div><b>原文：</b>' + esc((rec.input && rec.input.rawText) || '') + '</div>' +
            '<div><b>AI 附加险：</b>' + esc(aiRiders) + '</div>' +
            '<div><b>实际附加险：</b>' + esc(actRiders) + '</div>' +
            (fp.proposalId ? '<div><b>建议书编号：</b>' + esc(fp.proposalId) + '</div>' : '') +
            (fpMain.annualPremium ? '<div><b>实际年交保费：</b>¥' + esc(String(fpMain.annualPremium)) + '</div>' : '') +
          '</div>'
        ) : '') +
      '</div>';
    }).join('');
  }

  function closeRecordsModal() {
    if (typeof document === 'undefined') return;
    var ov = document.getElementById(RECORDS_MODAL_ID);
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
  }

  function openRecordsModal() {
    if (typeof document === 'undefined' || !document.body) return;
    closeRecordsModal();
    var client = getAiClient();
    var records = client && typeof client.readIterationRecords === 'function' ? client.readIterationRecords() : [];

    var overlay = document.createElement('div');
    overlay.id = RECORDS_MODAL_ID;
    overlay.className = 'ws-ai-modal-overlay ws-ai-records-overlay';

    var modal = document.createElement('div');
    modal.className = 'ws-ai-modal';
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    function render() {
      var list = client && typeof client.readIterationRecords === 'function' ? client.readIterationRecords() : records;
      var completed = list.filter(function (x) { return x.status === 'completed'; }).length;
      modal.innerHTML = [
        '<div class="ws-ai-modal-head">',
          '<div><h3>AI 策略迭代记录与方案对比</h3><p class="ws-ai-modal-sub">共 ' + list.length + ' 条记录 · 已完成 ' + completed + ' 条（记录输入文本、AI 建议与实际创建结果）</p></div>',
          '<button type="button" id="wsAiRecCloseBtn" class="ws-ai-modal-close">×</button>',
        '</div>',
        '<div class="ws-ai-records-toolbar">',
          '<label class="ws-ai-mask-toggle"><input type="checkbox" id="wsAiExportMaskCb"' + (uiState.exportMaskedOnly ? ' checked' : '') + ' /> 导出时隐藏客户姓名（隐私脱敏）</label>',
          '<div class="ws-ai-records-btns">',
            '<button type="button" id="wsAiExportJsonBtn" class="ws-ai-btn-ghost">导出 JSON</button>',
            '<button type="button" id="wsAiExportCsvBtn" class="ws-ai-btn-ghost">导出 CSV</button>',
            '<button type="button" id="wsAiClearRecBtn" class="ws-ai-btn-ghost">清空记录</button>',
          '</div>',
        '</div>',
        '<div class="ws-ai-modal-body ws-ai-records-list">' + buildRecordsListHtml(list) + '</div>'
      ].join('');

      modal.querySelector('#wsAiRecCloseBtn').onclick = closeRecordsModal;
      overlay.onclick = function (e) { if (e.target === overlay) closeRecordsModal(); };
      modal.querySelector('#wsAiExportMaskCb').onchange = function (e) {
        uiState.exportMaskedOnly = Boolean(e.target.checked);
      };
      modal.querySelector('#wsAiExportJsonBtn').onclick = function () {
        if (!client || typeof client.exportIterationRecordsJson !== 'function') return;
        var jsonStr = client.exportIterationRecordsJson({ maskedOnly: uiState.exportMaskedOnly });
        triggerDownloadText('wondersis-ai-iteration-' + Date.now() + '.json', jsonStr, 'application/json;charset=utf-8');
      };
      modal.querySelector('#wsAiExportCsvBtn').onclick = function () {
        if (!client || typeof client.exportIterationRecordsCsv !== 'function') return;
        var csvStr = client.exportIterationRecordsCsv({ maskedOnly: uiState.exportMaskedOnly });
        triggerDownloadText('wondersis-ai-iteration-' + Date.now() + '.csv', csvStr, 'text/csv;charset=utf-8');
      };
      modal.querySelector('#wsAiClearRecBtn').onclick = function () {
        if (client && typeof client.clearIterationRecords === 'function') {
          client.clearIterationRecords();
          render();
          updateHomeRecordsCount();
          toast('已清空本地策略迭代记录', 'info');
        }
      };
      modal.querySelectorAll('.ws-ai-record-card').forEach(function (card) {
        card.onclick = function () {
          var id = card.getAttribute('data-rec-id') || '';
          uiState.expandedRecordId = uiState.expandedRecordId === id ? '' : id;
          render();
        };
      });
    }

    render();
  }

  function updateHomeRecordsCount() {
    if (typeof document === 'undefined') return;
    var btn = document.getElementById('wsAiRecordsBtn');
    if (!btn) return;
    var client = getAiClient();
    var count = client && typeof client.readIterationRecords === 'function' ? client.readIterationRecords().length : 0;
    btn.textContent = count > 0 ? ('迭代记录 (' + count + ')') : '迭代记录';
  }

  function openHistoryPopover() {
    var client = getAiClient();
    var list = client && typeof client.readPlanHistory === 'function' ? client.readPlanHistory() : [];
    if (!list.length) {
      toast('暂无历史 AI 方案草稿', 'info');
      return;
    }
    openPlanEditor(JSON.parse(JSON.stringify(list[0])));
  }

  function ensureHomeCard() {
    if (typeof document === 'undefined' || uiState.page !== 'home') return false;
    var cont = document.querySelector('.landing_page .landing_page_cont');
    var list = cont ? cont.querySelector('ul.cle') : null;
    if (!cont || !list) return false;
    if (document.getElementById(HOME_CARD_ID)) return true;

    var card = document.createElement('section');
    card.id = HOME_CARD_ID;
    card.className = 'ws-ai-home-card';

    var sampleChips = SAMPLES.map(function (s, idx) {
      return '<button type="button" class="ws-ai-sample-chip" data-sample-idx="' + idx + '">' + esc(s.label) + '</button>';
    }).join('');
    var stratInfo = getStrategySummary();

    card.innerHTML = [
      '<div class="ws-ai-card-head">',
        '<div class="ws-ai-card-title-wrap">',
          '<div>',
            '<h3>AI 智能创建助手</h3>',
            '<p>输入客户需求后，可点击「需求整理」提取关键字段核对修改，或直接点击「智能创建」进入投保流程</p>',
          '</div>',
        '</div>',
        '<div class="ws-ai-card-badges">',
          '<span class="ws-ai-privacy-pill" title="姓名与电话仅留本地填表，不上传云端">🔒 本地脱敏</span>',
          '<span id="wsAiQuotaBadge" class="ws-ai-quota-pill">已开启隐私脱敏</span>',
          '<button type="button" id="wsAiStrategyHallBtn" class="ws-ai-history-btn">策略大厅</button>',
          '<button type="button" id="wsAiHistoryBtn" class="ws-ai-history-btn">最近方案</button>',
        '</div>',
      '</div>',
      '<div class="ws-ai-active-strat-bar" id="wsAiActiveStratBar">',
        '<div class="ws-ai-active-strat-left">',
          '<span class="ws-ai-org-strat-badge">' + esc(stratInfo.sourceLabel) + '</span>',
          '<span class="ws-ai-active-strat-text">当前挂载策略：<strong>' + esc(stratInfo.name) + '</strong></span>',
          (stratInfo.ruleCount > 0 ? '<span class="ws-ai-org-rule-chip">' + stratInfo.ruleCount + ' 条规则</span>' : ''),
        '</div>',
        '<button type="button" id="wsAiSwitchStratBtn" class="ws-ai-link-btn">切换策略 ›</button>',
      '</div>',
      '<div class="ws-ai-input-wrap">',
        '<textarea id="wsAiHomeInput" rows="2" placeholder="例如：35岁妈妈给4岁儿子投保，有社保，年预算3万，想配友如意重疾50万加恶性肿瘤多次赔，20年交...">' + esc(uiState.inputText) + '</textarea>',
      '</div>',
      '<div class="ws-ai-card-foot">',
        '<div class="ws-ai-samples">' + sampleChips + '</div>',
        '<div class="ws-ai-actions">',
          '<button type="button" id="wsAiOrganizeBtn" class="ws-ai-organize-btn">需求整理</button>',
          '<button type="button" id="wsAiPreviewBtn" class="ws-ai-history-btn">需求优化</button>',
          '<button type="button" id="wsAiAnalyzeBtn" class="ws-ai-analyze-btn">✨ 智能创建</button>',
        '</div>',
      '</div>'
    ].join('');

    cont.insertBefore(card, list);

    var ta = card.querySelector('#wsAiHomeInput');
    if (ta) {
      ta.addEventListener('input', function () {
        uiState.inputText = ta.value;
      });
      ta.addEventListener('keydown', function (e) {
        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
          e.preventDefault();
          handleAnalyzeClick('create');
        }
      });
    }

    card.querySelectorAll('.ws-ai-sample-chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = Number(btn.getAttribute('data-sample-idx'));
        var sample = SAMPLES[idx];
        if (!sample) return;
        uiState.inputText = sample.text;
        if (ta) {
          ta.value = sample.text;
          ta.focus();
        }
      });
    });

    var analyzeBtn = card.querySelector('#wsAiAnalyzeBtn');
    if (analyzeBtn) analyzeBtn.addEventListener('click', function () { handleAnalyzeClick('create'); });
    var organizeBtn = card.querySelector('#wsAiOrganizeBtn');
    if (organizeBtn) organizeBtn.addEventListener('click', handleOrganizeClick);
    var previewBtn = card.querySelector('#wsAiPreviewBtn');
    if (previewBtn) previewBtn.addEventListener('click', handleOptimizeClick);
    var historyBtn = card.querySelector('#wsAiHistoryBtn');
    if (historyBtn) historyBtn.addEventListener('click', openHistoryPopover);
    var switchStratBtn = card.querySelector('#wsAiSwitchStratBtn');
    if (switchStratBtn) switchStratBtn.addEventListener('click', openStrategyHall);
    var stratHallBtn = card.querySelector('#wsAiStrategyHallBtn');
    if (stratHallBtn) stratHallBtn.addEventListener('click', openStrategyHall);

    updateHomeQuotaBadge();
    return true;
  }

  function isDrawerPage(page) {
    return DRAWER_PAGES.indexOf(page) !== -1;
  }

  function readDrawerCollapsed() {
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage) {
        return sessionStorage.getItem(DRAWER_COLLAPSED_KEY);
      }
    } catch (e) {}
    return null;
  }

  function writeDrawerCollapsed(val) {
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage) {
        sessionStorage.setItem(DRAWER_COLLAPSED_KEY, val ? '1' : '0');
      }
    } catch (e) {}
  }

  function readBubblePos() {
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage) {
        var raw = sessionStorage.getItem(BUBBLE_POS_KEY);
        if (raw) return JSON.parse(raw);
      }
    } catch (e) {}
    return null;
  }

  function writeBubblePos(pos) {
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage && pos) {
        sessionStorage.setItem(BUBBLE_POS_KEY, JSON.stringify(pos));
      }
    } catch (e) {}
  }

  function applyBubblePosition(launcher, tipEl, drawerEl) {
    var pos = readBubblePos();
    if (!pos || typeof pos.right !== 'number' || typeof pos.bottom !== 'number') return;
    var winW = typeof window !== 'undefined' ? (window.innerWidth || 1280) : 1280;
    var winH = typeof window !== 'undefined' ? (window.innerHeight || 800) : 800;
    var r = Math.max(12, Math.min(winW - 140, pos.right));
    var b = Math.max(16, Math.min(winH - 64, pos.bottom));
    if (launcher && launcher.style) {
      launcher.style.right = r + 'px';
      launcher.style.bottom = b + 'px';
    }
    if (tipEl && tipEl.style) {
      tipEl.style.right = (r + 124) + 'px';
      tipEl.style.bottom = (b + 2) + 'px';
    }
    if (drawerEl && drawerEl.style) {
      drawerEl.style.right = Math.max(12, Math.min(winW - 340, r)) + 'px';
      drawerEl.style.bottom = Math.min(winH - 120, b + 56) + 'px';
    }
  }

  function bindBubbleDrag(launcher) {
    if (!launcher || (launcher.dataset && launcher.dataset.wsDragBound === '1') || typeof launcher.addEventListener !== 'function') return;
    if (launcher.dataset) launcher.dataset.wsDragBound = '1';

    var startX = 0;
    var startY = 0;
    var startRight = 20;
    var startBottom = 24;
    var moved = false;

    launcher.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      startX = e.clientX || 0;
      startY = e.clientY || 0;
      moved = false;
      var pos = readBubblePos();
      startRight = (pos && typeof pos.right === 'number') ? pos.right : 20;
      startBottom = (pos && typeof pos.bottom === 'number') ? pos.bottom : 24;
      launcher.classList.add('is-dragging');

      var onMove = function (ev) {
        var dx = (ev.clientX || 0) - startX;
        var dy = (ev.clientY || 0) - startY;
        if (!moved && Math.abs(dx) + Math.abs(dy) > 5) {
          moved = true;
        }
        if (!moved) return;
        var nextPos = { right: startRight - dx, bottom: startBottom - dy };
        writeBubblePos(nextPos);
        applyBubblePosition(
          launcher,
          document.getElementById(BUBBLE_TIP_ID),
          document.getElementById(SIDE_DRAWER_ID)
        );
      };

      var onUp = function () {
        launcher.classList.remove('is-dragging');
        if (typeof document !== 'undefined' && document.removeEventListener) {
          document.removeEventListener('pointermove', onMove);
          document.removeEventListener('pointerup', onUp);
        }
        if (moved) {
          launcher._wsSuppressNextClick = true;
          setTimeout(function () { launcher._wsSuppressNextClick = false; }, 60);
        }
      };

      if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', onUp);
      }
    });
  }

  function dismissBubbleTip() {
    uiState.bubbleTipDismissed = true;
    if (uiState.bubbleTipTimer) {
      clearTimeout(uiState.bubbleTipTimer);
      uiState.bubbleTipTimer = null;
    }
    if (typeof document !== 'undefined') {
      var tip = document.getElementById(BUBBLE_TIP_ID);
      if (tip && tip.parentNode) tip.parentNode.removeChild(tip);
    }
  }

  function syncBubbleTip(host, showTip) {
    if (typeof document === 'undefined' || !host) return;
    var existing = document.getElementById(BUBBLE_TIP_ID);
    if (!showTip || !uiState.drawerStatusMsg || uiState.bubbleTipDismissed) {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      return;
    }
    var tip = existing;
    if (!tip) {
      tip = document.createElement('div');
      tip.id = BUBBLE_TIP_ID;
      tip.className = 'ws-ai-bubble-tip';
      host.appendChild(tip);
    }
    tip.innerHTML = '<span class="ws-ai-bubble-tip-text">' + esc(uiState.drawerStatusMsg) + '</span>' +
      '<button type="button" class="ws-ai-bubble-tip-close" title="关闭提示">×</button>';
    var closeBtn = tip.querySelector('.ws-ai-bubble-tip-close');
    if (closeBtn) {
      closeBtn.onclick = function (e) {
        e.stopPropagation();
        dismissBubbleTip();
      };
    }
    tip.onclick = function () {
      uiState.drawerCollapsed = false;
      writeDrawerCollapsed(false);
      dismissBubbleTip();
      renderSideDrawer();
    };
    if (uiState.bubbleTipTimer) clearTimeout(uiState.bubbleTipTimer);
    uiState.bubbleTipTimer = setTimeout(dismissBubbleTip, 6000);
    if (uiState.bubbleTipTimer && typeof uiState.bubbleTipTimer.unref === 'function') {
      uiState.bubbleTipTimer.unref();
    }
  }

  function buildOccupationAssistantHtml(client) {
    var list = (client && typeof client.matchOccupations === 'function')
      ? client.matchOccupations(uiState.occSearchQuery)
      : [];
    var roles = [
      { id: 'both', label: '同时填入' },
      { id: 'applicant', label: '投保人' },
      { id: 'insured', label: '被保人' }
    ];
    var roleBtns = roles.map(function (r) {
      return '<button type="button" class="ws-ai-occ-role-btn' + (uiState.occTargetRole === r.id ? ' is-active' : '') + '" data-occ-role="' + r.id + '">' + r.label + '</button>';
    }).join('');
    var chips = list.slice(0, 8).map(function (occ) {
      return '<button type="button" class="ws-ai-occ-chip" data-occ-name="' + esc(occ.name) + '" data-occ-code="' + esc(occ.code) + '" title="' + esc(occ.name + ' (' + occ.code + ')') + '">' +
        '<b>' + esc(occ.code) + '</b> ' + esc(occ.shortLabel || occ.name) +
      '</button>';
    }).join('');
    if (!chips) {
      chips = '<span class="ws-ai-muted">未匹配到预设职业，可在下方手动输入名称与代码填入</span>';
    }
    return '<div class="ws-ai-occ-box">' +
      '<div class="ws-ai-drawer-card-head"><span>职业与代码快填</span><div class="ws-ai-occ-roles">' + roleBtns + '</div></div>' +
      '<input type="text" id="wsAiOccSearch" class="ws-ai-occ-search" value="' + esc(uiState.occSearchQuery) + '" placeholder="搜职业或代码（如：医生、外勤、AA2、RE3）..." />' +
      '<div class="ws-ai-occ-chips">' + chips + '</div>' +
      '<div class="ws-ai-occ-custom-row">' +
        '<input type="text" id="wsAiOccCustomName" placeholder="职业名称" />' +
        '<input type="text" id="wsAiOccCustomCode" placeholder="代码" />' +
        '<button type="button" id="wsAiOccCustomApplyBtn" class="ws-ai-btn-ghost ws-ai-btn-xs">填入</button>' +
      '</div>' +
    '</div>';
  }

  function bindOccupationAssistantEvents(drawer, client) {
    if (!drawer) return;
    var ce = root && root.WonderSIS && root.WonderSIS.CreationEnhancer;
    drawer.querySelectorAll('.ws-ai-occ-role-btn').forEach(function (rb) {
      rb.onclick = function () {
        uiState.occTargetRole = rb.getAttribute('data-occ-role') || 'both';
        renderSideDrawer();
      };
    });
    var searchInp = drawer.querySelector('#wsAiOccSearch');
    if (searchInp) {
      searchInp.oninput = function () {
        uiState.occSearchQuery = searchInp.value || '';
        var chipsWrap = drawer.querySelector('.ws-ai-occ-chips');
        if (chipsWrap && client && typeof client.matchOccupations === 'function') {
          var nextList = client.matchOccupations(uiState.occSearchQuery).slice(0, 8);
          chipsWrap.innerHTML = nextList.length > 0
            ? nextList.map(function (occ) {
                return '<button type="button" class="ws-ai-occ-chip" data-occ-name="' + esc(occ.name) + '" data-occ-code="' + esc(occ.code) + '">' +
                  '<b>' + esc(occ.code) + '</b> ' + esc(occ.shortLabel || occ.name) +
                '</button>';
              }).join('')
            : '<span class="ws-ai-muted">未匹配到预设职业，可在下方手动输入</span>';
          chipsWrap.querySelectorAll('.ws-ai-occ-chip').forEach(bindChipClick);
        }
      };
    }
    function bindChipClick(chip) {
      chip.onclick = function () {
        var jName = chip.getAttribute('data-occ-name') || '';
        var jCode = chip.getAttribute('data-occ-code') || '';
        if (ce && typeof ce._applyOccupationQuickFill === 'function') {
          var ok = ce._applyOccupationQuickFill(uiState.occTargetRole, jName, jCode);
          if (ok) toast('已填入职业：' + jName + ' (' + jCode + ')', 'success');
        }
      };
    }
    drawer.querySelectorAll('.ws-ai-occ-chip').forEach(bindChipClick);
    var customBtn = drawer.querySelector('#wsAiOccCustomApplyBtn');
    if (customBtn) {
      customBtn.onclick = function () {
        var cName = drawer.querySelector('#wsAiOccCustomName');
        var cCode = drawer.querySelector('#wsAiOccCustomCode');
        var nameVal = cName ? String(cName.value || '').trim() : '';
        var codeVal = cCode ? String(cCode.value || '').trim() : '';
        if (!nameVal && !codeVal) {
          toast('请输入职业名称或代码', 'info');
          return;
        }
        if (ce && typeof ce._applyOccupationQuickFill === 'function') {
          var ok = ce._applyOccupationQuickFill(uiState.occTargetRole, nameVal || codeVal, codeVal);
          if (ok) toast('已填入自定义职业：' + (nameVal || codeVal) + (codeVal ? ' (' + codeVal + ')' : ''), 'success');
        }
      };
    }
  }

  function getActiveAutofillPlan() {
    var client = getAiClient();
    if (client && typeof client.readAutofillPlanSync === 'function') {
      return client.readAutofillPlanSync();
    }
    return null;
  }

  function renderSideDrawer() {
    if (typeof document === 'undefined' || !isDrawerPage(uiState.page)) return false;
    var host = document.body || document.documentElement;
    if (!host) return false;

    var plan = getActiveAutofillPlan();
    var storedCollapsed = readDrawerCollapsed();
    if (storedCollapsed === '0') uiState.drawerCollapsed = false;
    else uiState.drawerCollapsed = true;

    var launcher = document.getElementById(SIDE_LAUNCHER_ID);
    if (!launcher) {
      launcher = document.createElement('button');
      launcher.type = 'button';
      launcher.id = SIDE_LAUNCHER_ID;
      launcher.className = 'ws-ai-launcher';
      launcher.title = '点击展开 AI 助手（可拖拽移动位置）';
      launcher.addEventListener('click', function () {
        if (launcher._wsSuppressNextClick) return;
        uiState.drawerCollapsed = !uiState.drawerCollapsed;
        writeDrawerCollapsed(uiState.drawerCollapsed);
        if (!uiState.drawerCollapsed) {
          dismissBubbleTip();
        }
        renderSideDrawer();
      });
      bindBubbleDrag(launcher);
      host.appendChild(launcher);
    }

    var stepMeta = STEP_META_MAP[uiState.page] || { num: 'AI', label: '助手' };
    launcher.classList.toggle('is-open', !uiState.drawerCollapsed);
    launcher.innerHTML = '<span class="ws-ai-launcher-dot' + (plan ? ' is-active' : '') + '"></span>' +
      '<span>AI 助手' + (plan ? (' · ' + esc(stepMeta.num)) : (uiState.page === 'step-customer' ? ' · 职业' : '')) + '</span>';

    var drawer = document.getElementById(SIDE_DRAWER_ID);
    if (!drawer) {
      drawer = document.createElement('aside');
      drawer.id = SIDE_DRAWER_ID;
      drawer.className = 'ws-ai-drawer';
      host.appendChild(drawer);
    }

    syncBubbleTip(host, uiState.drawerCollapsed);
    applyBubblePosition(launcher, document.getElementById(BUBBLE_TIP_ID), drawer);

    drawer.classList.toggle('is-collapsed', Boolean(uiState.drawerCollapsed));
    if (uiState.drawerCollapsed) {
      return true;
    }

    var client = getAiClient();
    var activeIdx = plan && typeof plan.activeIndex === 'number' ? plan.activeIndex : 0;
    var activeItem = (plan && Array.isArray(plan.items) && plan.items[activeIdx]) ? plan.items[activeIdx] : null;
    var c = (plan && plan.customer) || {};
    var app = c.applicant || {};
    var ins = c.insured || {};
    var targetPerson = c.relation === 'self' ? app : ins;

    var occAssistHtml = uiState.page === 'step-customer' ? buildOccupationAssistantHtml(client) : '';
    var bodyHtml = '';
    if (plan) {
      var custLine = (targetPerson.name || '客户') + ' · ' + (targetPerson.age || '') + '岁' +
        (targetPerson.gender === 'F' ? '女' : '男') +
        (ins.hasSocialSecurity === false ? ' · 无社保' : ' · 有社保') +
        (c.annualBudget > 0 ? (' · 预算 ¥' + Number(c.annualBudget).toLocaleString()) : '');

      var queuePills = (plan.items || []).map(function (it, idx) {
        var isAct = idx === activeIdx;
        var amtLabel = it.amountMode === 'premium'
          ? ('年交¥' + Number(it.amountValue || 0).toLocaleString())
          : (it.amountValue > 0 ? ('保额' + (it.amountValue >= 10000 ? (it.amountValue / 10000) + '万' : it.amountValue)) : (it.planTier || '默认'));
        return '<button type="button" class="ws-ai-dock-pill' + (isAct ? ' is-active' : '') + (it.status === 'done' ? ' is-done' : '') + '" data-item-idx="' + idx + '">' +
          (it.status === 'done' ? '✓ ' : (idx + 1) + '. ') + esc(it.productName || it.productCode || '产品') + ' (' + esc(amtLabel) + ')' +
        '</button>';
      }).join('');

      var itemDetailHtml = '';
      if (activeItem) {
        var ridersList = Array.isArray(activeItem.riders) && activeItem.riders.length > 0
          ? activeItem.riders.map(function (r) {
              var lbl = typeof r === 'object' && r ? (r.name || r.code || '') : String(r || '');
              return '<span class="ws-ai-drawer-tag">' + esc(lbl) + '</span>';
            }).join('')
          : '<span class="ws-ai-muted">无指定附加险</span>';
        itemDetailHtml = '<div class="ws-ai-drawer-card">' +
          '<div class="ws-ai-drawer-card-title">当前推荐产品与配置</div>' +
          '<div class="ws-ai-drawer-kv"><span>主险：</span><strong>' + esc(activeItem.productName || activeItem.productCode || '') + (activeItem.planTier ? ' · ' + esc(activeItem.planTier) : '') + '</strong></div>' +
          '<div class="ws-ai-drawer-kv"><span>额度/保费：</span><strong>' + (activeItem.amountMode === 'premium' ? '年交 ¥' : '保额 ¥') + Number(activeItem.amountValue || 0).toLocaleString() + '</strong></div>' +
          (activeItem.paymentPeriod ? '<div class="ws-ai-drawer-kv"><span>交费期：</span><strong>' + esc(activeItem.paymentPeriod) + (activeItem.coveragePeriod ? ' / ' + esc(activeItem.coveragePeriod) : '') + '</strong></div>' : '') +
          '<div class="ws-ai-drawer-kv"><span>推荐附加险：</span><div class="ws-ai-drawer-tags">' + ridersList + '</div></div>' +
          (activeItem.reason ? '<div class="ws-ai-rec-reason">💡 ' + esc(activeItem.reason) + '</div>' : '') +
        '</div>';
      }

      var curRec = (plan.recordId && client && typeof client.readIterationRecords === 'function')
        ? client.readIterationRecords().filter(function (r) { return r && r.id === plan.recordId; })[0]
        : null;
      var diffHtml = (curRec && curRec.diffSummary && curRec.diffSummary.summaryText)
        ? '<div class="ws-ai-drawer-card"><div class="ws-ai-drawer-card-title">实时采纳对比</div><div class="ws-ai-diff-line">' + esc(curRec.diffSummary.summaryText) + '</div></div>'
        : '';

      bodyHtml = [
        occAssistHtml,
        '<div class="ws-ai-drawer-card">',
          '<div class="ws-ai-drawer-card-head"><span>推荐策略</span><button type="button" id="wsAiDrawerStratHallBtn" class="ws-ai-link-btn">打开策略大厅 ›</button></div>',
          '<div class="ws-ai-muted">' + esc((client && typeof client.getActiveStrategy === 'function' && client.getActiveStrategy().name) || '默认策略') + '</div>',
        '</div>',
        (plan.rawInput ? '<div class="ws-ai-drawer-quote">“' + esc(plan.rawInput) + '”</div>' : ''),
        '<div class="ws-ai-drawer-card">',
          '<div class="ws-ai-drawer-card-head"><span>客户画像</span><button type="button" id="wsAiDrawerEditPlanBtn" class="ws-ai-link-btn">微调方案</button></div>',
          '<div class="ws-ai-drawer-cust">' + esc(custLine) + '</div>',
        '</div>',
        '<div class="ws-ai-drawer-section">',
          '<div class="ws-ai-drawer-card-title">推荐产品队列</div>',
          '<div class="ws-ai-dock-queue">' + queuePills + '</div>',
        '</div>',
        itemDetailHtml,
        (uiState.drawerStatusMsg ? '<div class="ws-ai-dock-status">⚡ ' + esc(uiState.drawerStatusMsg) + '</div>' : ''),
        diffHtml,
        '<div class="ws-ai-drawer-actions">',
          '<button type="button" id="wsAiDrawerReapplyBtn" class="ws-ai-btn-primary ws-ai-btn-sm">重新填充本步</button>',
          '<button type="button" id="wsAiDrawerExitBtn" class="ws-ai-btn-ghost ws-ai-btn-sm">退出配单</button>',
        '</div>'
      ].join('');
    } else if (uiState.page === 'step-customer') {
      bodyHtml = occAssistHtml;
    } else {
      bodyHtml = [
        '<div class="ws-ai-drawer-card">',
          '<div class="ws-ai-drawer-card-head"><span>推荐策略</span><button type="button" id="wsAiDrawerStratHallBtn" class="ws-ai-link-btn">打开策略大厅 ›</button></div>',
          '<div class="ws-ai-muted">' + esc((client && typeof client.getActiveStrategy === 'function' && client.getActiveStrategy().name) || '默认策略') + '</div>',
        '</div>',
        '<div class="ws-ai-drawer-card">',
          '<div class="ws-ai-drawer-card-title">当前暂无 AI 配单方案</div>',
          '<div class="ws-ai-muted">如需使用 AI 自动填表，请回到首页「AI 智能创建助手」输入需求发起智能创建。</div>',
        '</div>'
      ].join('');
    }

    drawer.innerHTML = [
      '<div class="ws-ai-drawer-head">',
        '<div class="ws-ai-drawer-title-wrap">',
          '<div><strong>AI 创建助手</strong><span>' + esc(stepMeta.num + ' · ' + stepMeta.label) + '</span></div>',
        '</div>',
        '<button type="button" id="wsAiDrawerCollapseBtn" class="ws-ai-drawer-collapse" title="收起侧边浮窗">收起 ›</button>',
      '</div>',
      '<div class="ws-ai-drawer-body">' + bodyHtml + '</div>'
    ].join('');

    var collapseBtn = drawer.querySelector('#wsAiDrawerCollapseBtn');
    if (collapseBtn) {
      collapseBtn.onclick = function () {
        uiState.drawerCollapsed = true;
        writeDrawerCollapsed(true);
        renderSideDrawer();
      };
    }

    if (uiState.page === 'step-customer') {
      bindOccupationAssistantEvents(drawer, client);
    }
    var drawerStratBtn = drawer.querySelector('#wsAiDrawerStratHallBtn');
    if (drawerStratBtn) {
      drawerStratBtn.onclick = function () {
        var ac = getAccountCenter();
        if (ac && typeof ac.open === 'function') ac.open('strategy');
      };
    }
    if (plan) {
      var editBtn = drawer.querySelector('#wsAiDrawerEditPlanBtn');
      if (editBtn) editBtn.onclick = function () { openPlanEditor(plan); };
      drawer.querySelectorAll('.ws-ai-dock-pill').forEach(function (pill) {
        pill.onclick = function () {
          var idx = Number(pill.getAttribute('data-item-idx'));
          if (!Number.isFinite(idx) || !plan.items[idx]) return;
          plan.activeIndex = idx;
          plan.items[idx].status = 'active';
          if (client && typeof client.saveAutofillPlan === 'function') client.saveAutofillPlan(plan);
          uiState.drawerStatusMsg = '已切换推荐产品：' + (plan.items[idx].productName || plan.items[idx].productCode || '');
          renderSideDrawer();
          var ce = root && root.WonderSIS && root.WonderSIS.CreationEnhancer;
          if (ce && typeof ce._reapplyAiPlanOnPage === 'function') {
            ce._reapplyAiPlanOnPage(uiState.page);
          }
        };
      });
      var reapplyBtn = drawer.querySelector('#wsAiDrawerReapplyBtn');
      if (reapplyBtn) {
        reapplyBtn.onclick = function () {
          var ce = root && root.WonderSIS && root.WonderSIS.CreationEnhancer;
          if (ce && typeof ce._reapplyAiPlanOnPage === 'function') {
            ce._reapplyAiPlanOnPage(uiState.page);
            toast('已重新执行本步 AI 填充与高亮推荐', 'success');
          }
        };
      }
      var exitBtn = drawer.querySelector('#wsAiDrawerExitBtn');
      if (exitBtn) {
        exitBtn.onclick = function () {
          if (plan.recordId && client && typeof client.updateIterationRecord === 'function') {
            client.updateIterationRecord(plan.recordId, function (rec) {
              if (rec.status !== 'completed') rec.status = 'abandoned';
            });
          }
          if (client && typeof client.clearAutofillPlan === 'function') client.clearAutofillPlan();
          uiState.drawerStatusMsg = '';
          renderSideDrawer();
          toast('已退出 AI 自动配单模式', 'info');
        };
      }
    }

    return true;
  }

  function updateDrawerState(patch) {
    if (patch && typeof patch === 'object') {
      if (patch.page) uiState.page = patch.page;
      if (patch.statusMsg !== undefined) {
        if (patch.statusMsg !== uiState.drawerStatusMsg) {
          uiState.bubbleTipDismissed = false;
        }
        uiState.drawerStatusMsg = patch.statusMsg;
      }
      if (patch.stepMeta !== undefined) uiState.drawerStepMeta = patch.stepMeta;
      if (patch.tab) uiState.drawerTab = patch.tab;
    }
    if (isDrawerPage(uiState.page)) {
      renderSideDrawer();
    }
  }

  function observeDom() {
    if (typeof MutationObserver !== 'function' || typeof document === 'undefined') return;
    var target = document.querySelector('.landing_page') || document.body;
    if (!target) return;
    if (uiState.observer) {
      uiState.observer.disconnect();
      uiState.observer = null;
    }
    uiState.observer = new MutationObserver(function () {
      if (uiState.page === 'home') ensureHomeCard();
    });
    uiState.observer.observe(target, { childList: true, subtree: true });
  }

  function init(page, settings) {
    uiState.page = page || '';
    uiState.settings = settings || {};
    if (uiState.page === 'home') {
      var launcher = typeof document !== 'undefined' ? document.getElementById(SIDE_LAUNCHER_ID) : null;
      var drawer = typeof document !== 'undefined' ? document.getElementById(SIDE_DRAWER_ID) : null;
      if (launcher && launcher.parentNode) launcher.parentNode.removeChild(launcher);
      if (drawer && drawer.parentNode) drawer.parentNode.removeChild(drawer);

      ensureHomeCard();
      observeDom();

      var client = getAiClient();
      if (client && typeof client.fetchAiConfig === 'function') {
        client.fetchAiConfig(false).then(function (cfg) {
          uiState.config = cfg;
          updateHomeQuotaBadge();
        }).catch(function () {});
      }
      if (client && typeof client.readIterationRecordsAsync === 'function') {
        client.readIterationRecordsAsync(function () {
          updateHomeRecordsCount();
        });
      }
      var dp = getDirectProposalApi();
      if (dp && typeof dp.scanAndCacheCatalog === 'function') {
        dp.scanAndCacheCatalog({ force: false }).catch(function () {});
      }
      return;
    }

    if (isDrawerPage(uiState.page)) {
      if (uiState.observer) {
        uiState.observer.disconnect();
        uiState.observer = null;
      }
      var homeCard = typeof document !== 'undefined' ? document.getElementById(HOME_CARD_ID) : null;
      if (homeCard && homeCard.parentNode) homeCard.parentNode.removeChild(homeCard);

      renderSideDrawer();
      var ac = getAiClient();
      if (ac && typeof ac.readAutofillPlanAsync === 'function') {
        ac.readAutofillPlanAsync(function () {
          renderSideDrawer();
        });
      }
      return;
    }

    destroy();
  }

  function destroy() {
    closePlanEditor();
    closeOptimizePopover();
    closeOrganizePanel();
    closeRecordsModal();
    dismissBubbleTip();
    if (uiState.observer) {
      uiState.observer.disconnect();
      uiState.observer = null;
    }
    if (typeof document !== 'undefined') {
      var card = document.getElementById(HOME_CARD_ID);
      if (card && card.parentNode) card.parentNode.removeChild(card);
      var drawer = document.getElementById(SIDE_DRAWER_ID);
      if (drawer && drawer.parentNode) drawer.parentNode.removeChild(drawer);
      var launcher = document.getElementById(SIDE_LAUNCHER_ID);
      if (launcher && launcher.parentNode) launcher.parentNode.removeChild(launcher);
      var tip = document.getElementById(BUBBLE_TIP_ID);
      if (tip && tip.parentNode) tip.parentNode.removeChild(tip);
    }
  }

  var api = {
    init: init,
    destroy: destroy,
    openPlanEditor: openPlanEditor,
    closePlanEditor: closePlanEditor,
    openOptimizePopover: openOptimizePopover,
    closeOptimizePopover: closeOptimizePopover,
    openOrganizePanel: openOrganizePanel,
    closeOrganizePanel: closeOrganizePanel,
    handleOrganizeClick: handleOrganizeClick,
    handleOptimizeClick: handleOptimizeClick,
    openRecordsModal: openRecordsModal,
    closeRecordsModal: closeRecordsModal,
    updateDrawerState: updateDrawerState,
    _buildEditablePlanFromAnalysis: buildEditablePlanFromAnalysis,
    _ensureHomeCard: ensureHomeCard,
    _ensureSideDrawer: renderSideDrawer,
    _launchSmartCreation: launchSmartCreation
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.AiAdvisor = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
