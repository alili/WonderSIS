'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const AiClient = require('../src/core/ai-client.js');
const AiAdvisor = require('../src/features/ai-advisor.js');
const CreationEnhancer = require('../src/features/creation-enhancer.js');

const ROOT = path.resolve(__dirname, '..');

function createStorageMock() {
  const map = new Map();
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    clear() { map.clear(); }
  };
}

function createClassList(initial = []) {
  const set = new Set(initial);
  return {
    add: (...cls) => cls.forEach((c) => c && set.add(c)),
    remove: (...cls) => cls.forEach((c) => set.delete(c)),
    contains: (c) => set.has(c),
    toggle: (c, force) => {
      if (force === undefined) {
        if (set.has(c)) { set.delete(c); return false; }
        set.add(c); return true;
      }
      if (force) set.add(c);
      else set.delete(c);
      return Boolean(force);
    }
  };
}

function makeSimpleEl(tag, opts = {}) {
  const attrs = Object.assign({}, opts.attrs || {});
  const listeners = {};
  const el = {
    nodeType: 1,
    tagName: String(tag || 'DIV').toUpperCase(),
    id: opts.id || '',
    type: opts.type || '',
    value: opts.value || '',
    checked: Boolean(opts.checked),
    disabled: Boolean(opts.disabled),
    readOnly: Boolean(opts.readOnly),
    style: Object.assign({}, opts.style || {}),
    dataset: Object.assign({}, opts.dataset || {}),
    children: [],
    parentNode: null,
    classList: createClassList(opts.classes || []),
    _text: opts.textContent || '',
    get className() { return ''; },
    set className(v) {
      el.classList = createClassList(String(v || '').split(/\s+/).filter(Boolean));
    },
    get textContent() {
      if (el.children.length === 0) return el._text;
      return el._text + el.children.map((c) => c.textContent || '').join('');
    },
    set textContent(v) {
      el._text = v == null ? '' : String(v);
      el.children = [];
    },
    set innerHTML(v) {
      el._html = String(v || '');
      el.children = [];
      el._text = '';
    },
    get innerHTML() { return el._html || ''; },
    get previousElementSibling() {
      if (!el.parentNode) return null;
      const idx = el.parentNode.children.indexOf(el);
      return idx > 0 ? el.parentNode.children[idx - 1] : null;
    },
    setAttribute(k, v) {
      if (k === 'id') el.id = String(v);
      else if (k === 'class') el.className = v;
      else attrs[k] = String(v);
    },
    getAttribute(k) {
      if (k === 'id') return el.id || null;
      return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null;
    },
    appendChild(child) {
      if (!child || typeof child === 'string') return child;
      child.parentNode = el;
      el.children.push(child);
      return child;
    },
    insertBefore(newChild, refChild) {
      newChild.parentNode = el;
      const idx = refChild ? el.children.indexOf(refChild) : -1;
      if (idx === -1) el.children.push(newChild);
      else el.children.splice(idx, 0, newChild);
      return newChild;
    },
    removeChild(child) {
      const idx = el.children.indexOf(child);
      if (idx !== -1) { el.children.splice(idx, 1); child.parentNode = null; }
      return child;
    },
    addEventListener(type, fn) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(fn);
    },
    dispatchEvent(evt) {
      (listeners[evt.type] || []).forEach((fn) => fn.call(el, evt));
    },
    click() {
      if (el.type === 'radio') el.checked = true;
      el.dispatchEvent({ type: 'click', target: el, preventDefault() {}, stopPropagation() {} });
    },
    closest(sel) {
      let cur = el;
      while (cur) {
        if (sel.split(',').some((s) => {
          const t = s.trim();
          if (t.startsWith('.')) return cur.classList && cur.classList.contains(t.slice(1));
          if (t.startsWith('#')) return cur.id === t.slice(1);
          return cur.tagName === t.toUpperCase();
        })) return cur;
        cur = cur.parentNode;
      }
      return null;
    },
    querySelectorAll(sel) {
      const out = [];
      const parts = sel.split(',').map((s) => s.trim()).filter(Boolean);
      const match = (n) => parts.some((p) => {
        if (p === 'li[data-code]') return n.tagName === 'LI' && n.getAttribute('data-code') != null;
        if (p.includes('.ws-radio-pill')) return n.classList && n.classList.contains('ws-radio-pill') && !n.classList.contains('is-unavailable');
        if (p.includes('.panel.product_table')) return n.classList && n.classList.contains('panel') && n.classList.contains('product_table');
        if (p.startsWith('#') && p.includes(' ')) {
          const sub = p.split(/\s+/).pop();
          return sub === 'input[type="radio"]' && n.tagName === 'INPUT' && n.type === 'radio';
        }
        if (p.startsWith('#')) return n.id === p.slice(1);
        if (p.startsWith('.')) return n.classList && n.classList.contains(p.slice(1));
        if (p === 'ul.cle') return n.tagName === 'UL' && n.classList && n.classList.contains('cle');
        if (p === 'input[type="radio"]') return n.tagName === 'INPUT' && n.type === 'radio';
        if (p === 'input[type="checkbox"]') return n.tagName === 'INPUT' && n.type === 'checkbox';
        if (p === 'input.test1Tip') return n.tagName === 'INPUT' && n.classList.contains('test1Tip');
        if (p.includes('td[rel="mainRiskscoverageEnable"]')) return n.tagName === 'INPUT' && n.parentNode && n.parentNode.getAttribute('rel') === 'mainRiskscoverageEnable';
        if (p.includes('td[rel="mainRiskspreniumEnable"]')) return n.tagName === 'INPUT' && n.parentNode && n.parentNode.getAttribute('rel') === 'mainRiskspreniumEnable';
        if (p.includes('.panel.product_table')) return n.classList && n.classList.contains('panel') && n.classList.contains('product_table');
        if (p.includes('a[onclick*="stepOneEventMoney"]')) return n.tagName === 'A' && String(n.getAttribute('onclick') || '').includes('stepOneEventMoney');
        return n.tagName === p.toUpperCase();
      });
      const walk = (n) => {
        for (const c of n.children || []) {
          if (match(c)) out.push(c);
          walk(c);
        }
      };
      walk(el);
      return out;
    },
    querySelector(sel) {
      return el.querySelectorAll(sel)[0] || null;
    }
  };
  return el;
}

test('AiClient.sanitizeInputForCloud strips names, phones, and IDs locally and restores them after analysis', () => {
  const raw = '客户叫张伟，手机号13800138000，身份证11010119900101123X，36岁男，预算4万，想配高端医疗和养老金';
  const prep = AiClient.sanitizeInputForCloud(raw);

  assert.equal(prep.sanitizedText.includes('张伟'), false);
  assert.equal(prep.sanitizedText.includes('13800138000'), false);
  assert.equal(prep.sanitizedText.includes('11010119900101123X'), false);
  assert.equal(prep.localPii.applicantName, '张伟');
  assert.equal(prep.maskedCount, 3);

  const hydrated = AiClient.hydratePlanWithLocalPii({
    customer: {
      relation: 'self',
      applicant: { gender: 'M', age: 36 },
      insured: { gender: 'M', age: 36, hasSocialSecurity: true }
    }
  }, prep.localPii);

  assert.equal(hydrated.customer.applicant.name, '张伟');
  assert.equal(hydrated.customer.insured.name, '张伟');
});

test('AiAdvisor builds editable plan structure and CreationEnhancer autofills Step 1..4 cleanly', async () => {
  const origDoc = globalThis.document;
  const origWin = globalThis.window;
  const origLocalStorage = globalThis.localStorage;
  const origEvent = globalThis.Event;

  globalThis.localStorage = createStorageMock();
  globalThis.Event = class MockEvent { constructor(type) { this.type = type; } };

  try {
    const plan = AiAdvisor._buildEditablePlanFromAnalysis({
      engineMode: 'llm',
      model: 'deepseek-chat',
      summary: '高预算高端医疗与重疾组合',
      customer: {
        relation: 'child',
        applicant: { name: '李女士', gender: 'F', age: 34 },
        insured: { name: '小宝', gender: 'M', age: 4, hasSocialSecurity: true },
        annualBudget: 30000,
        goals: ['medical', 'critical_illness']
      },
      recommendations: [
        {
          productId: 'prod_ci_core',
          productCode: 'YRY_CI',
          productName: '友如意重疾保障计划',
          category: 'critical_illness',
          matchKeywords: ['友如意'],
          planTier: '星享版',
          amountMode: 'coverage',
          amountValue: 500000,
          estimatedAnnualPremium: 6000,
          paymentPeriod: '20年',
          coveragePeriod: '终身',
          riders: ['恶性肿瘤多次赔'],
          reason: '重疾保额 50 万'
        }
      ]
    }, '李女士34岁给4岁儿子配重疾');

    assert.equal(plan.customer.relation, 'child');
    assert.equal(plan.items.length, 1);

    const autofillPayload = AiClient.saveAutofillPlan({
      id: plan.id,
      customer: plan.customer,
      items: plan.items,
      activeIndex: 0
    });

    // Step 1 DOM mock
    const body = makeSimpleEl('body');
    const mainContain = makeSimpleEl('div', { classes: ['main_contain'] });
    const relTd = makeSimpleEl('div', { id: 'customerRelationId' });
    const r0 = makeSimpleEl('input', { id: 'relatin_b_0', type: 'radio', attrs: { datacname: '本人' } });
    const r2 = makeSimpleEl('input', { id: 'relatin_b_2', type: 'radio', attrs: { datacname: '子女' } });
    relTd.appendChild(r0);
    relTd.appendChild(r2);
    mainContain.appendChild(relTd);
    mainContain.appendChild(makeSimpleEl('input', { id: 'userNameId' }));
    mainContain.appendChild(makeSimpleEl('input', { id: 'userAgeId' }));
    mainContain.appendChild(makeSimpleEl('input', { id: 'test1' }));
    mainContain.appendChild(makeSimpleEl('input', { id: 't_f', type: 'radio' }));
    mainContain.appendChild(makeSimpleEl('input', { id: 't_m', type: 'radio' }));
    mainContain.appendChild(makeSimpleEl('input', { id: 'jobId1' }));
    mainContain.appendChild(makeSimpleEl('input', { id: 'jobId' }));
    mainContain.appendChild(makeSimpleEl('input', { id: 'bbrNameId' }));
    mainContain.appendChild(makeSimpleEl('input', { id: 'bbrAgeId' }));
    mainContain.appendChild(makeSimpleEl('input', { id: 'test2' }));
    mainContain.appendChild(makeSimpleEl('input', { id: 'b_f', type: 'radio' }));
    mainContain.appendChild(makeSimpleEl('input', { id: 'b_m', type: 'radio' }));
    mainContain.appendChild(makeSimpleEl('input', { id: 'bbrjobId1' }));
    mainContain.appendChild(makeSimpleEl('input', { id: 'bbrjobId' }));
    mainContain.appendChild(makeSimpleEl('input', { id: 'bbrRemarkId' }));
    body.appendChild(mainContain);

    globalThis.document = {
      body,
      createElement: (tag) => makeSimpleEl(tag),
      createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
      getElementById: (id) => body.querySelector('#' + id),
      querySelector: (sel) => body.querySelector(sel),
      querySelectorAll: (sel) => body.querySelectorAll(sel)
    };
    globalThis.window = { location: { pathname: '/NewSIS/SIS/web/createRecommendation/createRecommendationIndex.html' } };

    const custOk = CreationEnhancer._applyAiPlanOnCustomer(autofillPayload);
    assert.equal(custOk, true);
    assert.equal(r2.checked, true);
    assert.equal(body.querySelector('#userNameId').value, '李女士');
    assert.equal(body.querySelector('#userAgeId').value, '34');
    assert.ok(body.querySelector('#wsAiSideDrawer') || body.querySelector('#wsAiAutofillDock'), 'Step 1 应渲染 AI 侧边浮窗或配单助手条');

    // Step 2 Product matching
    const prodList = makeSimpleEl('ul', { classes: ['product_lists'] });
    const prodLi = makeSimpleEl('li', { attrs: { 'data-code': 'YRY_CI' } });
    prodLi.appendChild(makeSimpleEl('div', { classes: ['product_txt'], textContent: '友如意重疾保障计划' }));
    let prodClicked = false;
    prodLi.addEventListener('click', () => { prodClicked = true; });
    prodList.appendChild(prodLi);
    const prodOk = CreationEnhancer._applyAiPlanOnProduct(autofillPayload, { loadingCode: null }, prodList, null);
    assert.equal(prodOk, true);
    assert.equal(prodClicked, true);
    assert.equal(prodLi.classList.contains('ws-ai-matched-card'), true);

    // Step 3 Riders / Matrix matching
    const matrix = makeSimpleEl('div', { id: 'select_condition_lists' });
    const lblPay = makeSimpleEl('span', { textContent: '交费期间' });
    const sdPay = makeSimpleEl('div', { classes: ['select_div'] });
    sdPay.appendChild(makeSimpleEl('input', { classes: ['test1Tip'], value: '' }));
    const pill20 = makeSimpleEl('button', { classes: ['ws-radio-pill'], attrs: { 'data-ws-value': '20年交' }, textContent: '20年交' });
    let pillClicked = false;
    pill20.addEventListener('click', () => { pillClicked = true; });
    sdPay.appendChild(pill20);
    matrix.appendChild(lblPay);
    matrix.appendChild(sdPay);
    body.appendChild(matrix);

    const ridersOk = CreationEnhancer._applyAiPlanOnRiders(autofillPayload, body);
    assert.equal(ridersOk, true);
    assert.equal(pillClicked, true);

    // Step 4 Premium / Coverage unit conversion (万元)
    const premWrap = makeSimpleEl('div', { id: 'multipleJsbf' });
    const card = makeSimpleEl('div', { classes: ['panel', 'product_table'] });
    const tdCov = makeSimpleEl('td', { attrs: { rel: 'mainRiskscoverageEnable' }, textContent: '万元' });
    const covInp = makeSimpleEl('input', { id: 'baoe_1' });
    tdCov.appendChild(covInp);
    const calcBtn = makeSimpleEl('a', { attrs: { onclick: 'stepOneEventMoney()' } });
    card.appendChild(tdCov);
    card.appendChild(calcBtn);
    premWrap.appendChild(card);
    body.appendChild(premWrap);

    const premOk = CreationEnhancer._applyAiPlanOnPremium(autofillPayload, body);
    assert.equal(premOk, true);
    assert.equal(covInp.value, '50'); // 500000 元 -> 50 万元
    const savedAfter = AiClient.readAutofillPlanSync();
    assert.equal(savedAfter.items[0].status, 'done');
    await new Promise((r) => setTimeout(r, 120));
  } finally {
    globalThis.document = origDoc;
    globalThis.window = origWin;
    globalThis.localStorage = origLocalStorage;
    globalThis.Event = origEvent;
  }
});

test('Compliance: no forbidden 回本 substring in new AI files and v1.3.5 aligned', () => {
  const AccountClient = require('../src/core/account-client.js');
  assert.equal(typeof AccountClient.apiRequest, 'function', 'AccountClient must export apiRequest for AiClient');
  const aiClientSrc = fs.readFileSync(path.join(ROOT, 'src/core/ai-client.js'), 'utf8');
  const aiAdvisorSrc = fs.readFileSync(path.join(ROOT, 'src/features/ai-advisor.js'), 'utf8');
  const directSrc = fs.readFileSync(path.join(ROOT, 'src/core/aia-direct-proposal.js'), 'utf8');
  assert.equal(aiClientSrc.includes('回本'), false);
  assert.equal(aiAdvisorSrc.includes('回本'), false);
  assert.equal(directSrc.includes('回本'), false);
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-components.css'), 'utf8');
  assert.match(css, /\.ws-ai-home-card\s*\{[^}]*width:\s*100%;[^}]*max-width:\s*1180px;/s, '.ws-ai-home-card width must match global 1180px container');
});

test('AiaDirectProposal resolves occupations (AA1/RE3/NA1/RE4), scans catalog read-only, and generates proposal directly', async () => {
  const AiaDirect = require('../src/core/aia-direct-proposal.js');

  assert.equal(AiaDirect.resolveRelationMeta('self').code, '20');
  assert.equal(AiaDirect.resolveRelationMeta('spouse').code, '21');
  assert.equal(AiaDirect.resolveRelationMeta('parent').code, '23');
  assert.equal(AiaDirect.resolveRelationMeta('child').code, '25');

  assert.equal(AiaDirect.resolveOccupation(35, '').code, 'AA1');
  assert.equal(AiaDirect.resolveOccupation(3, '').code, 'RE3');
  assert.equal(AiaDirect.resolveOccupation(12, '').code, 'NA1');
  assert.equal(AiaDirect.resolveOccupation(62, '').code, 'RE4');
  assert.equal(AiaDirect.resolveOccupation(20, '大学生').code, 'NA1');

  const lsMap = new Map([
    ['ACCESS_TOKEN', 'tok_test_123'],
    ['loginParamData', JSON.stringify({ accountCode: 'AG001', companyCode: '01', channel: 'A' })],
  ]);
  const origLs = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => lsMap.set(k, String(v)),
    removeItem: (k) => lsMap.delete(k),
  };

  try {
    const calledUrls = [];
    const mockFetch = async (url, init) => {
      calledUrls.push({ url: String(url), body: JSON.parse(init.body || '{}') });
      if (url.includes('directTrainCategory')) {
        return {
          ok: true,
          json: async () => ({ categoryList: [{ code: 'CATEG_0008', name: '保障', type: 'C' }] }),
        };
      }
      if (url.includes('getTSGroup')) {
        return {
          ok: true,
          json: async () => ({ packageList: [{ code: 'G_QAUWT', name: '友如意顺心版（2025）', type: 'P', hasAttribute: true }] }),
        };
      }
      if (url.includes('saveProposal')) {
        const step = JSON.parse(init.body).proposalList[0].stepNum;
        if (String(step) === '1') {
          return { ok: true, json: async () => ({ proposalList: [{ proposalId: 'PROP_999', groupId: 'GRP_1' }] }) };
        }
        return { ok: true, json: async () => ({ resultList: [{ proposalId: 'PROP_999', status: 'ok' }] }) };
      }
      if (url.includes('queryProductDetail')) {
        return {
          ok: true,
          json: async () => ({
            productCodeInfoList: [{
              productCode: 'G_QAUWT',
              planCode: 'QAUW20T3',
              optionalAttributeList: [{
                attributeCode: 'PAY_TERM',
                attributeName: '交费期间',
                order: 1,
                optionalAttributeValueList: [{ attributeValueCode: '20', attributeValueName: '20年', order: 1 }],
              }],
              optProductList: [{ productCode: 'QCCR10', productName: '恶性肿瘤多次赔', planCode: 'QCCR10' }],
            }],
          }),
        };
      }
      if (url.includes('queryProducts')) {
        return { ok: true, json: async () => ({ selectedProductCodeInfoList: [{ planCode: 'QAUW20T3', planName: '友如意顺心版' }] }) };
      }
      if (url.includes('querySelectedRider')) {
        return {
          ok: true,
          json: async () => ({
            planAmounts: [
              { sn: '01', planCode: 'QAUW20T3', packageCode: 'G_QAUWT', coverageEnable: 'Y', preniumEnable: 'N', unitEnable: 'N' },
              { sn: '02', planCode: 'QCCR10', packageCode: 'QCCR10', coverageEnable: 'Y', preniumEnable: 'N', unitEnable: 'N' },
            ],
          }),
        };
      }
      if (url.includes('premiumCalculate')) {
        return {
          ok: true,
          json: async () => ({
            allCost: '8600',
            planList: [{ isMainPlan: 'Y', planCode: 'QAUW20T3', coverageAmount: '500000', modePremium: '8600' }],
          }),
        };
      }
      if (url.includes('calculateBenefit')) {
        return { ok: true, json: async () => ({ proposalId: 'PROP_999', benefitList: [] }) };
      }
      throw new Error('Unexpected URL: ' + url);
    };

    // 1. Read-only scan must not invoke saveProposal
    const catalog = await AiaDirect.scanAndCacheCatalog({ force: true, fetchImpl: mockFetch });
    assert.equal(catalog.products.length, 1);
    assert.equal(catalog.products[0].code, 'G_QAUWT');
    assert.equal(calledUrls.some((c) => c.url.includes('saveProposal')), false);

    // 2. Direct proposal generation skips Step1..4 pages
    const progressSteps = [];
    const res = await AiaDirect.generateProposalDirectly({
      customer: {
        relation: 'child',
        applicant: { name: '林女士', gender: 'F', age: 32, occupationType: 'adult_office' },
        insured: { name: '林宝宝', gender: 'M', age: 3, occupationType: 'child', hasSocialSecurity: true },
      },
      items: [{
        enabled: true,
        productCode: 'G_QAUWT',
        productName: '友如意顺心版（2025）',
        amountMode: 'coverage',
        amountValue: 500000,
        paymentPeriod: '20年',
        coveragePeriod: '终身',
        riders: ['恶性肿瘤多次赔(QCCR10)'],
      }],
    }, {
      fetchImpl: mockFetch,
      onProgress: (s) => progressSteps.push(s),
    });

    assert.equal(res.ok, true);
    assert.equal(res.proposalId, 'PROP_999');
    assert.equal(res.redirectUrl, '/NewSIS/SIS/web/profitDemo/recommendation-new-multiple.html');
    assert.deepEqual(progressSteps, [1, 2, 3, 4]);
    const savedRec = JSON.parse(lsMap.get('saveRecommendationData'));
    assert.equal(savedRec.proposalId, 'PROP_999');
    assert.equal(savedRec.customerList[0].occupation, 'AA1');
    assert.equal(savedRec.customerList[1].occupation, 'RE3');
    assert.equal(savedRec.customerList[1].relation, '25');
  } finally {
    globalThis.localStorage = origLs;
  }
});

test('AiClient.parseCustomerTextLocally parses customer, budget, term, and products offline', () => {
  const parsed = AiClient.parseCustomerTextLocally('35岁妈妈王芳给4岁儿子投保，无社保，年预算3万，想配友如意重疾50万加恶性肿瘤多次赔，20年交');
  assert.equal(parsed.result.engineMode, 'local_fallback');
  assert.equal(parsed.result.customer.relation, 'child');
  assert.equal(parsed.result.customer.applicant.age, 35);
  assert.equal(parsed.result.customer.applicant.gender, 'F');
  assert.equal(parsed.result.customer.insured.age, 4);
  assert.equal(parsed.result.customer.insured.gender, 'M');
  assert.equal(parsed.result.customer.insured.hasSocialSecurity, false);
  assert.equal(parsed.result.customer.annualBudget, 30000);
  assert.equal(parsed.result.customer.preferredPaymentPeriod, '20年');
  assert.ok(parsed.result.recommendations.length >= 1);
  const ci = parsed.result.recommendations.find((r) => r.category === 'critical_illness');
  assert.ok(ci, 'must match critical_illness recommendation');
  assert.equal(ci.amountValue, 500000);
  assert.equal(ci.paymentPeriod, '20年');
  assert.ok(ci.riders.includes('恶性肿瘤多次赔'));
});

test('AiClient iteration records lifecycle: create, step progress, final capture diff, and masked JSON/CSV export', () => {
  const origLs = globalThis.localStorage;
  globalThis.localStorage = createStorageMock();
  try {
    const plan = {
      id: 'plan_iter_1',
      engineMode: 'llm',
      model: 'deepseek-chat',
      summary: '核心重疾配置',
      customer: {
        relation: 'self',
        applicant: { name: '张先生', gender: 'M', age: 35 },
        insured: { name: '张先生', gender: 'M', age: 35, hasSocialSecurity: true },
        annualBudget: 15000
      },
      items: [{
        productCode: 'G_QAUWT',
        productName: '友如意顺心版',
        amountMode: 'coverage',
        amountValue: 500000,
        paymentPeriod: '20年',
        coveragePeriod: '终身',
        riders: ['恶性肿瘤多次赔']
      }]
    };

    const rec = AiClient.createIterationRecord(plan, {
      rawText: '张先生35岁有社保，配友如意重疾50万，20年交加恶性肿瘤多次赔',
      sanitizedText: '客户35岁有社保，配友如意重疾50万，20年交加恶性肿瘤多次赔',
      maskedCount: 1
    });
    assert.ok(rec.id.startsWith('airec_'));
    assert.equal(rec.status, 'started');

    AiClient.recordStepProgress(rec.id, 'step-product', 'select_product', '选中产品', {
      selectedProduct: { productCode: 'G_QAUWT', productName: '友如意顺心版' }
    });
    AiClient.recordStepProgress(rec.id, 'step-riders', 'apply_params_riders', '参数与附加险', {
      selectedParams: { '交费期间': '20年交' },
      selectedRiders: ['恶性肿瘤多次赔']
    });
    const completed = AiClient.recordStepProgress(rec.id, 'proposal-view', 'proposal_created', '归档建议书', {
      finalProposal: {
        proposalId: 'PROP_888',
        customerList: [{ customerType: '1', name: '张先生', age: '35' }],
        planList: [
          { isMain: true, productCode: 'G_QAUWT', productName: '友如意顺心版', paymentPeriod: '20年交', coverage: 500000, annualPremium: 12800 },
          { isMain: false, productCode: 'QCCR10', productName: '恶性肿瘤多次赔', coverage: 500000, annualPremium: 1200 }
        ]
      }
    });

    assert.equal(completed.status, 'completed');
    assert.equal(completed.diffSummary.productAdopted, true);
    assert.equal(completed.diffSummary.productMatchType, 'exact_code');
    assert.equal(completed.diffSummary.riderAdoption.rate, 1);
    assert.equal(completed.diffSummary.amountDiff.diffPercent, 0);

    const maskedJson = JSON.parse(AiClient.exportIterationRecordsJson({ maskedOnly: true }));
    assert.equal(maskedJson.length, 1);
    assert.equal(maskedJson[0].input.rawText.includes('张先生'), false, 'masked JSON must hide raw customer name');
    assert.equal(maskedJson[0].aiSuggestion.customer.applicant.name, '[已脱敏]');

    const rawJson = JSON.parse(AiClient.exportIterationRecordsJson({ maskedOnly: false }));
    assert.equal(rawJson[0].input.rawText.includes('张先生'), true);

    const csv = AiClient.exportIterationRecordsCsv({ maskedOnly: true });
    assert.ok(csv.startsWith('\uFEFF记录ID,创建时间,状态'), 'CSV must include UTF-8 BOM and headers');
    assert.ok(csv.includes('PROP_888'));
    assert.ok(csv.includes('友如意顺心版'));
  } finally {
    globalThis.localStorage = origLs;
  }
});

test('AiAdvisor mounts homepage smart-create card and full-flow right side drawer', () => {
  const origDoc = globalThis.document;
  const origWin = globalThis.window;
  const origLs = globalThis.localStorage;
  const origSs = globalThis.sessionStorage;

  try {
    globalThis.localStorage = createStorageMock();
    globalThis.sessionStorage = createStorageMock();
    globalThis.window = { location: { pathname: '/NewSIS/SIS/web/home/home.html', href: '' } };

    const gridUl = makeSimpleEl('ul', { classes: ['cle'] });
    const landingCont = makeSimpleEl('div', { classes: ['landing_page_cont'] });
    landingCont.appendChild(gridUl);
    const landing = makeSimpleEl('div', { classes: ['landing_page'] });
    landing.appendChild(landingCont);
    const body = makeSimpleEl('body');
    body.appendChild(landing);

    const doc = {
      body,
      documentElement: body,
      createElement: (tag) => makeSimpleEl(tag),
      getElementById: (id) => body.querySelector('#' + id),
      querySelector: (sel) => {
        if (sel === '.landing_page .landing_page_cont') return landingCont;
        if (sel === '.landing_page') return landing;
        return body.querySelector(sel);
      },
      querySelectorAll: (sel) => body.querySelectorAll(sel)
    };
    globalThis.document = doc;
    globalThis.WonderSIS = { AiClient, Settings: { showToast() {} } };

    // Home card
    AiAdvisor.init('home', { aiAdvisor: true });
    assert.ok(landingCont.children.some((c) => c.id === 'wsHomeAiCard'), 'home card must mount above ul.cle');

    // Side drawer on creation flow
    AiClient.saveAutofillPlan({
      id: 'plan_drawer_1',
      recordId: 'airec_drawer_1',
      rawInput: '35岁男，预算2万，买重疾',
      customer: { relation: 'self', applicant: { name: '张先生', age: 35, gender: 'M' }, insured: { name: '张先生', age: 35, gender: 'M', hasSocialSecurity: true }, annualBudget: 20000 },
      items: [{ uid: 'u1', productCode: 'G_QAUWT', productName: '友如意顺心版', amountMode: 'coverage', amountValue: 500000, riders: ['恶性肿瘤多次赔'] }],
      activeIndex: 0
    });
    AiAdvisor.init('step-product', { aiAdvisor: true });
    const drawer = body.querySelector('#wsAiSideDrawer');
    const launcher = body.querySelector('#wsAiSideLauncher');
    assert.ok(drawer, 'side drawer must be mounted on step-product');
    assert.ok(launcher, 'side launcher must be mounted on step-product');
    assert.equal(drawer.classList.contains('is-collapsed'), true, 'drawer defaults collapsed as floating bubble so main content is unobstructed');

    AiAdvisor.updateDrawerState({ page: 'step-product', statusMsg: '已定位产品' });
    const tip = body.querySelector('#wsAiBubbleTip');
    assert.ok(tip, 'lightweight bubble tip must show when statusMsg arrives while collapsed');

    launcher.click();
    assert.equal(drawer.classList.contains('is-collapsed'), false, 'clicking bubble expands drawer');
    assert.equal(body.querySelector('#wsAiBubbleTip'), null, 'expanding drawer dismisses bubble tip');
  } finally {
    AiAdvisor.destroy();
    globalThis.document = origDoc;
    globalThis.window = origWin;
    globalThis.localStorage = origLs;
    globalThis.sessionStorage = origSs;
  }
});

test('CreationEnhancer highlights multi-products, matches pay-until-age + gz riders, and captures final proposal', () => {
  const origDoc = globalThis.document;
  const origWin = globalThis.window;
  const origLs = globalThis.localStorage;
  const origWS = globalThis.WonderSIS;

  try {
    globalThis.localStorage = createStorageMock();
    globalThis.window = {
      saveRecommendationData: {
        proposalId: 'PROP_FINAL_1',
        customerList: [{ customerType: '1', name: '李女士', age: '35' }],
        planList: [
          { isMain: true, productCode: 'G_QAUWT', productName: '友如意顺心版', payYear: '交至55周岁', amount: 500000, premium: 11000 }
        ]
      }
    };
    globalThis.WonderSIS = { AiClient };

    const plan = {
      id: 'plan_ce_1',
      customer: {
        relation: 'self',
        applicant: { name: '李女士', age: 35, gender: 'F' },
        insured: { name: '李女士', age: 35, gender: 'F', hasSocialSecurity: true }
      },
      items: [{
        uid: 'i1',
        enabled: true,
        productCode: 'G_QAUWT',
        productName: '友如意顺心版',
        amountMode: 'coverage',
        amountValue: 500000,
        paymentPeriod: '20年',
        riders: ['恶性肿瘤多次赔']
      }],
      activeIndex: 0
    };
    const rec = AiClient.createIterationRecord(plan, { rawText: '李女士35岁，友如意50万，20年交' });
    plan.recordId = rec.id;
    AiClient.saveAutofillPlan(plan);

    // Step 2.5 additionalRisks_gz: pay-until-age (55 - 35 = 20年) + gz rider highlight
    const body = makeSimpleEl('body');
    const matrixRoot = makeSimpleEl('div', { id: 'select_condition_lists' });
    const rowLabel = makeSimpleEl('div', { textContent: '交费期间' });
    const selectDiv = makeSimpleEl('div', { classes: ['select_div'] });
    const inp = makeSimpleEl('input', { classes: ['test1Tip'], value: '' });
    const pill55 = makeSimpleEl('button', { classes: ['ws-radio-pill'], attrs: { 'data-ws-value': '交至55周岁' }, textContent: '交至55周岁' });
    let pill55Clicks = 0;
    pill55.click = () => { pill55Clicks += 1; inp.value = '交至55周岁'; };
    selectDiv.appendChild(inp);
    selectDiv.appendChild(pill55);
    matrixRoot.appendChild(rowLabel);
    matrixRoot.appendChild(selectDiv);

    const fujiaBox = makeSimpleEl('div', { classes: ['fujiaBox'] });
    const gzItem = makeSimpleEl('div', { classes: ['fujiaItem'] });
    const tipsTitle = makeSimpleEl('div', { classes: ['tipsTitle'], textContent: '附加恶性肿瘤多次赔(QCCR10)' });
    const checkBoxBox = makeSimpleEl('div', { classes: ['checkBoxBox'] });
    const gzCb = makeSimpleEl('input', { type: 'checkbox' });
    gzCb.click = () => { gzCb.checked = !gzCb.checked; };
    checkBoxBox.appendChild(gzCb);
    gzItem.appendChild(tipsTitle);
    gzItem.appendChild(checkBoxBox);
    fujiaBox.appendChild(gzItem);

    body.appendChild(matrixRoot);
    body.appendChild(fujiaBox);

    globalThis.document = {
      body,
      documentElement: body,
      createElement: (tag) => makeSimpleEl(tag),
      getElementById: (id) => body.querySelector('#' + id),
      querySelector: (sel) => {
        if (sel === '.fujiaBox') return fujiaBox;
        return body.querySelector(sel);
      },
      querySelectorAll: (sel) => {
        if (sel === '#wsGzRiderList > li') return [];
        if (sel === '.select_div') return [selectDiv];
        return body.querySelectorAll(sel);
      }
    };

    CreationEnhancer._applyAiPlanOnRiders(plan, body);
    assert.equal(pill55Clicks, 1, 'pay-until-age 55 must match 20年 for age 35');
    assert.equal(pill55.classList.contains('ws-ai-recommended-pill'), true);
    assert.equal(gzItem.classList.contains('ws-ai-recommended-rider'), true);
    assert.equal(gzCb.checked, true, 'compatible gz rider must be auto-checked');

    // Final proposal capture on proposal-view
    const captured = CreationEnhancer._captureFinalCreatedProposal('proposal-view');
    assert.equal(captured, true);
    const updated = AiClient.readIterationRecords().find((r) => r.id === rec.id);
    assert.equal(updated.status, 'completed');
    assert.equal(updated.actualOutcome.finalProposal.proposalId, 'PROP_FINAL_1');
    assert.equal(updated.diffSummary.productAdopted, true);
  } finally {
    globalThis.document = origDoc;
    globalThis.window = origWin;
    globalThis.localStorage = origLs;
    globalThis.WonderSIS = origWS;
  }
});

test('main.js enables AiAdvisor across creation flow pages and ignores drawer clicks in navigation loader', () => {
  const mainSrc = fs.readFileSync(path.join(ROOT, 'src/content/main.js'), 'utf8');
  assert.ok(mainSrc.includes("'step-customer'") && mainSrc.includes("'proposal-view'"));
  assert.ok(mainSrc.includes('.ws-ai-drawer'));
  assert.ok(mainSrc.includes('.ws-ai-launcher'));
  assert.ok(mainSrc.includes('.ws-ai-bubble-tip'));
  assert.ok(mainSrc.includes('_captureFinalCreatedProposal'));
});

test('AiClient occupation catalog matches keywords/codes and CreationEnhancer._applyOccupationQuickFill populates job fields safely', () => {
  assert.equal(AiClient.inferOccupationMeta(30, '医院医生').code, 'MD1');
  assert.equal(AiClient.inferOccupationMeta(30, 'AA2外勤').code, 'AA2');
  assert.equal(AiClient.inferOccupationMeta(4, '').code, 'RE3');
  assert.equal(AiClient.inferOccupationMeta(15, '').code, 'NA1');
  assert.equal(AiClient.inferOccupationMeta(65, '').code, 'RE4');

  const byCode = AiClient.matchOccupations('AA2');
  assert.equal(byCode[0].code, 'AA2');
  const byKw = AiClient.matchOccupations('老师');
  assert.equal(byKw[0].code, 'ED1');

  const origDoc = globalThis.document;
  try {
    const body = makeSimpleEl('body');
    const jobId1 = makeSimpleEl('input', { id: 'jobId1' });
    const jobId = makeSimpleEl('input', { id: 'jobId' });
    const bbrjobId1 = makeSimpleEl('input', { id: 'bbrjobId1' });
    const bbrjobId = makeSimpleEl('input', { id: 'bbrjobId' });
    let inputEvents = 0;
    jobId1.addEventListener('input', () => { inputEvents += 1; });
    body.appendChild(jobId1);
    body.appendChild(jobId);
    body.appendChild(bbrjobId1);
    body.appendChild(bbrjobId);

    globalThis.document = {
      body,
      getElementById: (id) => body.querySelector('#' + id),
      querySelectorAll: () => []
    };

    const ok = CreationEnhancer._applyOccupationQuickFill('both', '教师', 'ED1');
    assert.equal(ok, true);
    assert.equal(jobId1.value, '教师');
    assert.equal(jobId.value, 'ED1');
    assert.equal(bbrjobId1.value, '教师');
    assert.equal(bbrjobId.value, 'ED1');
    assert.equal(inputEvents, 0, 'must NOT dispatch input on #jobId1 to avoid AIA clearing #jobId');
    assert.equal(jobId1.classList.contains('ws-ai-filled-input'), true);
    assert.equal(bbrjobId.classList.contains('ws-ai-filled-input'), true);

    const okAppOnly = CreationEnhancer._applyOccupationQuickFill('applicant', '医生/医护人员', 'MD1');
    assert.equal(okAppOnly, true);
    assert.equal(jobId.value, 'MD1');
    assert.equal(bbrjobId.value, 'ED1', 'insured occupation remains unchanged when role is applicant');
  } finally {
    globalThis.document = origDoc;
  }
});

test('CreationEnhancer extracts core product keywords, avoids 0-hit search filter, and uses non-overlapping gold primary badge', () => {
  const kws = CreationEnhancer._extractCoreProductKeywords({
    productName: '友邦优享未来个人养老金',
    productCode: '',
    matchKeywords: []
  });
  assert.ok(kws.includes('优享未来'), 'must extract 优享未来 from 友邦优享未来个人养老金');

  const origDoc = globalThis.document;
  try {
    const body = makeSimpleEl('body');
    const toolbar = makeSimpleEl('div', { id: 'wsProductToolbar' });
    const searchInp = makeSimpleEl('input', { classes: ['ws-product-search-input'], value: '' });
    const favBtn = makeSimpleEl('button', { classes: ['ws-fav-filter-btn', 'ws-chip-active'] });
    toolbar.appendChild(searchInp);
    toolbar.appendChild(favBtn);

    const ul = makeSimpleEl('ul', { classes: ['product_lists'] });
    const cardReal = makeSimpleEl('li', { attrs: { 'data-code': 'G_PPB_REAL' } });
    cardReal.appendChild(makeSimpleEl('div', { classes: ['product_txt'], textContent: '友邦优享未来年金保险' }));
    ul.appendChild(cardReal);

    body.appendChild(toolbar);
    body.appendChild(ul);

    globalThis.document = {
      body,
      createElement: (tag) => makeSimpleEl(tag),
      getElementById: (id) => body.querySelector('#' + id),
      querySelector: (sel) => {
        if (sel === '#wsProductToolbar .ws-fav-filter-btn') return favBtn;
        if (sel === '#wsProductToolbar .ws-product-search-input') return searchInp;
        return body.querySelector(sel);
      },
      querySelectorAll: (sel) => body.querySelectorAll(sel)
    };

    const state = { loadingCode: null, onlyFavorites: true, _wsOnlyFavUserToggled: false };
    const matched = CreationEnhancer._applyAiPlanOnProduct({
      customer: { relation: 'self', applicant: { age: 35 }, insured: { age: 35 } },
      items: [{ uid: 'p1', enabled: true, productName: '友邦优享未来个人养老金', productCode: '', matchKeywords: [] }],
      activeIndex: 0
    }, state, ul, null);

    assert.equal(matched, true, 'must match 友邦优享未来年金保险 via core brand keyword');
    assert.equal(state.onlyFavorites, false, 'must disable default onlyFavorites filter when AI task is active');
    assert.equal(favBtn.classList.contains('ws-chip-active'), false);
    assert.equal(cardReal.classList.contains('ws-ai-matched-primary'), true);
    assert.equal(cardReal.querySelector('.ws-ai-card-badge').textContent, '✦ AI 首选');

    // When no card matches at all, searchInp must NOT be polluted with 0-hit full name
    const unmatchedUl = makeSimpleEl('ul', { classes: ['product_lists'] });
    const otherCard = makeSimpleEl('li', { attrs: { 'data-code': 'OTHER' } });
    otherCard.appendChild(makeSimpleEl('div', { classes: ['product_txt'], textContent: '友邦传世盈佳终身寿险' }));
    unmatchedUl.appendChild(otherCard);
    searchInp.value = '';
    delete searchInp.dataset.wsAiFallbackFilled;

    const unmatchedRes = CreationEnhancer._applyAiPlanOnProduct({
      customer: { relation: 'self', applicant: { age: 35 }, insured: { age: 35 } },
      items: [{ uid: 'p2', enabled: true, productName: '不存在的产品名称全称', productCode: '', matchKeywords: [] }],
      activeIndex: 0
    }, { loadingCode: null }, unmatchedUl, null);

    assert.equal(unmatchedRes, false);
    assert.equal(searchInp.value, '', 'must NOT write 0-hit full name into search input');
  } finally {
    globalThis.document = origDoc;
  }

  const css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-components.css'), 'utf8');
  assert.match(css, /\.ws-ai-card-badge\s*\{[^}]*position:\s*static;/s, '.ws-ai-card-badge must flow statically below card title without overlapping');
  assert.match(css, /\.ws-ai-matched-primary\s*\{[^}]*#D4A12A/s, 'AI primary card must use tech-gold border');
  assert.match(css, /\.ws-ai-matched-primary\s*>\s*\.ws-ai-card-badge\s*\{[^}]*#FFE48F/s, 'AI primary badge must use tech-gold typography');
});

test('AiClient defaults personal pension to 利享年年 + 20年 + 65-85, supports strategy codes and custom strategy priority', () => {
  const origLs = globalThis.localStorage;
  globalThis.localStorage = createStorageMock();
  try {
    // 1. Default personal pension recommendation
    const defParsed = AiClient.parseCustomerTextLocally('35岁男，想配个人养老金抵扣个税');
    const pRec = defParsed.result.recommendations[0];
    assert.ok(pRec.productName.includes('利享年年'), 'personal pension must prefer 利享年年');
    assert.equal(pRec.productCode, 'G_PPB');
    assert.equal(pRec.paymentPeriod, '20年');
    assert.equal(pRec.coveragePeriod, '至85周岁');
    assert.equal(pRec.payoutAge, 65);
    assert.equal(pRec.amountValue, 12000);

    // 2. Cloudflare config strategyRules caching
    AiClient.saveCloudStrategyFromConfig({
      products: [{ id: 'prod_ci_core', name: '友如意重疾', productCode: 'G_QAUWT', amountMode: 'coverage', defaultAmount: 500000 }],
      strategyRules: [{
        id: 'r_cf_1',
        category: 'critical_illness',
        conditions: { minAge: 20, maxAge: 45, goals: ['critical_illness'] },
        recommendations: [{ productId: 'prod_ci_core', amountMode: 'coverage', amountValue: 500000, paymentPeriod: '20年', coveragePeriod: '终身' }]
      }]
    });
    const cloudStrat = AiClient.getCloudDefaultStrategy();
    assert.equal(cloudStrat.source, 'cloud');
    assert.equal(cloudStrat.rules[0].productCode, 'G_QAUWT');

    // 3. Custom strategy encode / decode round-trip & runtime priority
    const custom = AiClient.saveActiveStrategy({
      name: '高净值养老优先',
      description: '30-55岁预算5万以上重疾定制',
      rules: [{
        demand: 'critical_illness',
        minAge: 30,
        maxAge: 55,
        minBudget: 50000,
        maxBudget: 0,
        productName: '定制重疾尊享版',
        productCode: 'CUSTOM_CI_PRO',
        amountMode: 'coverage',
        amountValue: 1000000,
        paymentPeriod: '30年',
        coveragePeriod: '终身',
        riders: ['恶性肿瘤多次赔']
      }]
    });
    const code = AiClient.encodeStrategyCode(custom);
    assert.ok(code.startsWith('WSS1:'));
    const decoded = AiClient.decodeStrategyCode(code);
    assert.equal(decoded.kind, 'package');
    assert.equal(decoded.strategy.name, '高净值养老优先');
    assert.equal(decoded.strategy.rules[0].productCode, 'CUSTOM_CI_PRO');

    const cloudShort = AiClient.decodeStrategyCode('ws-pension20');
    assert.equal(cloudShort.kind, 'cloud_code');
    assert.equal(cloudShort.shareCode, 'WS-PENSION20');

    const localMatch = AiClient.parseCustomerTextLocally('38岁男，年预算8万，想买重疾险');
    assert.equal(localMatch.result.recommendations[0].productCode, 'CUSTOM_CI_PRO');
    assert.equal(localMatch.result.recommendations[0].amountValue, 1000000);
    assert.equal(localMatch.result.recommendations[0].paymentPeriod, '30年');
  } finally {
    globalThis.localStorage = origLs;
  }
});

test('AccountCenter renders Strategy Hall tab offline with custom rules, code import/copy, and hall cards', () => {
  const AccountCenter = require('../src/features/account-center.js');
  const origWS = globalThis.WonderSIS;
  const origLs = globalThis.localStorage;
  try {
    globalThis.localStorage = createStorageMock();
    globalThis.WonderSIS = { AiClient };
    const html = AccountCenter._renderStrategyHallTab(null);
    assert.ok(html.includes('当前生效策略'));
    assert.ok(html.includes('端侧自定义推荐策略配置'));
    assert.ok(html.includes('前往公共策略大厅（Star / Fork）↗'));
    assert.ok(html.includes('我的策略与 Fork 微调'));
    assert.ok(html.includes('wsAcStratNarrative'));
    assert.ok(html.includes('WS-PENSION20'));
    assert.equal(html.includes('回本'), false, 'AccountCenter strategy hall must not contain forbidden text');
  } finally {
    globalThis.WonderSIS = origWS;
    globalThis.localStorage = origLs;
  }
});

test('AiClient.optimizeRequirementText falls back locally and preserves extracted customer fields', async () => {
  const origLs = globalThis.localStorage;
  const origWS = globalThis.WonderSIS;
  try {
    globalThis.localStorage = createStorageMock();
    globalThis.WonderSIS = {};
    const resp = await AiClient.optimizeRequirementText('35岁女，有社保，预算3万，想配重疾和医疗，20年交');
    assert.ok(resp && resp.result);
    assert.ok(resp.result.optimizedText.includes('35岁女'));
    assert.ok(resp.result.optimizedText.includes('3万元'));
    assert.ok(resp.result.optimizedText.includes('20年'));
    assert.equal(resp.result.extracted.insured.hasSocialSecurity, true);
    assert.equal(resp.result.extracted.annualBudget, 30000);
    assert.equal(resp.result.extracted.preferredPaymentPeriod, '20年');
    assert.equal(resp.result.optimizedText.includes('回本'), false);
  } finally {
    globalThis.localStorage = origLs;
    globalThis.WonderSIS = origWS;
  }
});

test('AiAdvisor replaces 预览微调 with 需求优化 and uses bottom-right floating popover that closes on outside click', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/features/ai-advisor.js'), 'utf8');
  assert.equal(src.includes('预览微调'), false, 'ai-advisor.js must not contain legacy 预览微调 label');
  assert.ok(src.includes('>需求优化</button>'), 'homepage card must label the button 需求优化');
  assert.ok(src.includes('wsAiOptimizePopover'), 'ai-advisor.js must render floating optimize popover');
  assert.equal(
    src.includes("if (mode === 'preview') {\n        openPlanEditor(editablePlan);"),
    false,
    'must no longer open full-screen secondary edit modal for optimize/preview'
  );

  // Verify popover open, quick edit sync, and outside click dismissal with lightweight DOM stub
  const docListeners = {};
  const elementsById = {};
  let currentInput = { id: 'wsAiHomeInput', value: '35岁男，有社保，预算3万，想买重疾' };
  elementsById.wsAiHomeInput = currentInput;

  function makeChipList() { return []; }
  const popEl = {
    id: '',
    className: '',
    innerHTML: '',
    parentNode: null,
    _handlers: {},
    contains(node) { return node === this || Boolean(node && node._inPop); },
    querySelector(sel) {
      if (!this._handlers[sel]) this._handlers[sel] = { onclick: null };
      return this._handlers[sel];
    },
    querySelectorAll(sel) {
      if (sel === '[data-opt-budget]') {
        return [{ getAttribute: () => '50000', onclick: null }];
      }
      if (sel === '[data-opt-ss]') {
        return [{ getAttribute: () => '0', onclick: null }];
      }
      return makeChipList();
    }
  };
  const bodyEl = {
    children: [],
    appendChild(el) {
      el.parentNode = this;
      this.children.push(el);
      if (el.id) elementsById[el.id] = el;
    },
    removeChild(el) {
      this.children = this.children.filter((x) => x !== el);
      if (el.id && elementsById[el.id] === el) delete elementsById[el.id];
      el.parentNode = null;
    }
  };

  const origDoc = globalThis.document;
  const origWS = globalThis.WonderSIS;
  try {
    globalThis.WonderSIS = { AiClient };
    globalThis.document = {
      body: bodyEl,
      getElementById(id) { return elementsById[id] || null; },
      createElement() { return Object.assign({}, popEl, { _handlers: {} }); },
      addEventListener(type, fn) { docListeners[type] = fn; },
      removeEventListener(type, fn) { if (docListeners[type] === fn) delete docListeners[type]; }
    };

    AiAdvisor.openOptimizePopover({
      rawText: '35岁男，有社保，预算3万，想买重疾',
      optimizedText: '35岁男性，本人投保，有社保，年预算约3万元，核心需求：重疾保障。',
      extracted: {
        relation: 'self',
        applicant: { gender: 'M', age: 35 },
        insured: { gender: 'M', age: 35, hasSocialSecurity: true },
        annualBudget: 30000,
        preferredPaymentPeriod: '',
        goals: ['critical_illness']
      },
      tips: ['可指定期望交费年限（如10年/20年）'],
      engineMode: 'llm'
    });

    assert.ok(elementsById.wsAiOptimizePopover, 'optimize popover must be mounted');
    assert.equal(elementsById.wsAiPlanModalOverlay, undefined, 'secondary edit modal must not be opened');
    assert.ok(elementsById.wsAiOptimizePopover.innerHTML.includes('需求优化结果'));
    assert.ok(elementsById.wsAiOptimizePopover.innerHTML.includes('AI 大模型优化'));
    assert.ok(typeof docListeners.click === 'function', 'outside click listener must be registered');

    // Click inside popover keeps it open
    docListeners.click({ target: { _inPop: true } });
    assert.ok(elementsById.wsAiOptimizePopover, 'clicking inside popover must keep it open');

    // Click outside popover closes it immediately
    docListeners.click({ target: { _inPop: false } });
    assert.equal(elementsById.wsAiOptimizePopover, undefined, 'clicking outside popover must close it immediately');
    assert.equal(docListeners.click, undefined, 'outside click listener must be removed after closing');
  } finally {
    globalThis.document = origDoc;
    globalThis.WonderSIS = origWS;
  }
});

test('AiAdvisor removes avatar badge, iteration records UI, and compose tab, and raises drawer height', () => {
  const advisorSrc = fs.readFileSync(path.join(ROOT, 'src/features/ai-advisor.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-components.css'), 'utf8');

  assert.equal(advisorSrc.includes('ws-ai-spark'), false, 'AI avatar badge must be removed from AiAdvisor');
  assert.equal(advisorSrc.includes('id="wsAiRecordsBtn"'), false, 'iteration records button must be removed from home card');
  assert.equal(advisorSrc.includes('data-tab="records"'), false, 'iteration records tab must be removed from drawer');
  assert.equal(advisorSrc.includes('data-tab="compose"'), false, 'compose tab must be removed from drawer');
  assert.equal(advisorSrc.includes('ws-ai-drawer-tabs'), false, 'drawer tab bar must be removed');
  assert.ok(cssSrc.includes('max-height: min(760px, calc(100vh - 96px))'), 'drawer max-height must be increased');
});

test('personal pension defaults recommended payment period to 20年 when omitted', async () => {
  const parsed = AiClient.parseCustomerTextLocally('35岁男，有社保，想配个人养老金');
  assert.equal(parsed.result.customer.preferredPaymentPeriod, '20年');
  assert.equal(parsed.result.recommendations[0].paymentPeriod, '20年');

  const opt = await AiClient.optimizeRequirementText('35岁男，有社保，想配个人养老金', { allowLocalFallback: true });
  assert.equal(opt.result.extracted.preferredPaymentPeriod, '20年');
  assert.ok(opt.result.optimizedText.includes('期望交费期20年'));

  const serverSrc = fs.readFileSync(path.join(ROOT, 'server/src/lib/aiAdvisorService.ts'), 'utf8');
  assert.ok(serverSrc.includes("extractPaymentPeriod(text) || (goals.includes('tax_saving') ? '20年' : '')"));
});

test('voice input remains removed while AiAdvisor is restored and enabled by default', () => {
  const advisorSrc = fs.readFileSync(path.join(ROOT, 'src/features/ai-advisor.js'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(ROOT, 'src/content/main.js'), 'utf8');
  const settingsSrc = fs.readFileSync(path.join(ROOT, 'src/core/settings.js'), 'utf8');
  const popupJs = fs.readFileSync(path.join(ROOT, 'popup/popup.js'), 'utf8');
  const popupHtml = fs.readFileSync(path.join(ROOT, 'popup/popup.html'), 'utf8');
  const infoPlist = fs.readFileSync(path.join(ROOT, 'ios-app/WonderSISApp/Info.plist'), 'utf8');

  assert.equal(advisorSrc.includes('wsAiVoiceBtn'), false, 'voice button must remain removed');
  assert.equal(advisorSrc.includes('startVoiceInput'), false, 'voice handler must remain removed');
  assert.equal(infoPlist.includes('NSMicrophoneUsageDescription'), false, 'microphone usage description must remain removed');
  assert.ok(settingsSrc.includes('aiAdvisor: true'), 'aiAdvisor must default to true in settings.js');
  assert.ok(popupJs.includes('aiAdvisor: true'), 'aiAdvisor must default to true in popup.js');
  assert.equal(mainSrc.includes('AI_ADVISOR_HIDDEN = true'), false, 'AI advisor must not be hidden in main.js');
  assert.ok(mainSrc.includes('settings.aiAdvisor !== false'), 'main.js must respect aiAdvisor setting');
  assert.equal(popupHtml.includes('style="display:none;"'), false, 'AI advisor toggle must be visible in popup.html');
});

test('AiAdvisor home card renders 需求整理 button, active strategy bar, and inline editable organize panel', () => {
  const elementsById = {};
  const listenersByKey = {};

  function makeEl(id) {
    return {
      id: id || '',
      className: '',
      innerHTML: '',
      value: '',
      disabled: false,
      textContent: '',
      children: [],
      parentNode: null,
      _handlers: {},
      appendChild(child) {
        child.parentNode = this;
        this.children.push(child);
        if (child.id) elementsById[child.id] = child;
      },
      removeChild(child) {
        this.children = this.children.filter((x) => x !== child);
        if (child.id && elementsById[child.id] === child) delete elementsById[child.id];
        child.parentNode = null;
      },
      addEventListener(type, fn) {
        this._handlers[type] = fn;
      },
      querySelector(sel) {
        if (sel === '#wsAiOrgCreateBtn' || sel === '#wsAiOrganizeCreateBtn') {
          if (!elementsById.wsAiOrganizeCreateBtn) {
            elementsById.wsAiOrganizeCreateBtn = makeEl('wsAiOrganizeCreateBtn');
          }
          return elementsById.wsAiOrganizeCreateBtn;
        }
        if (sel === '#wsAiOrgCloseBtn') {
          if (!elementsById.wsAiOrgCloseBtn) elementsById.wsAiOrgCloseBtn = makeEl('wsAiOrgCloseBtn');
          return elementsById.wsAiOrgCloseBtn;
        }
        return null;
      },
      querySelectorAll(sel) {
        if (sel === '[data-org-cust]') {
          return [
            {
              tagName: 'SELECT',
              value: 'F',
              getAttribute: () => 'insGender',
              addEventListener: (ev, fn) => { listenersByKey.insGender = { ev, fn }; }
            },
            {
              tagName: 'INPUT',
              value: '40',
              getAttribute: () => 'insAge',
              addEventListener: (ev, fn) => { listenersByKey.insAge = { ev, fn }; }
            }
          ];
        }
        if (sel === '[data-org-item]') {
          return [
            {
              tagName: 'INPUT',
              value: '友如意星享版',
              getAttribute: (k) => (k === 'data-org-item' ? 'productName' : '0'),
              addEventListener: (ev, fn) => { listenersByKey.productName = { ev, fn }; }
            },
            {
              tagName: 'SELECT',
              value: 'premium',
              getAttribute: (k) => (k === 'data-org-item' ? 'amountMode' : '0'),
              addEventListener: (ev, fn) => { listenersByKey.amountMode = { ev, fn }; }
            },
            {
              tagName: 'INPUT',
              value: '18000',
              getAttribute: (k) => (k === 'data-org-item' ? 'amountValue' : '0'),
              addEventListener: (ev, fn) => { listenersByKey.amountValue = { ev, fn }; }
            }
          ];
        }
        return [];
      }
    };
  }

  const cardEl = makeEl('wsHomeAiCard');
  elementsById.wsHomeAiCard = cardEl;

  let savedPlan = null;
  const mockAiClient = {
    getActiveStrategy: () => ({
      id: 'strat_test',
      name: '家庭保障黄金策略',
      source: 'custom',
      description: '优先重疾与医疗',
      rules: [{ id: 'r1', name: '重疾优先' }]
    }),
    saveAutofillPlan: (p) => { savedPlan = p; return p; },
    createIterationRecord: () => null
  };

  const origDoc = globalThis.document;
  const origWin = globalThis.window;
  const origWS = globalThis.WonderSIS;
  try {
    globalThis.WonderSIS = { AiClient: mockAiClient };
    globalThis.window = { location: { pathname: '/NewSIS/SIS/web/home/home.html', href: '' } };
    globalThis.document = {
      body: makeEl('body'),
      getElementById: (id) => elementsById[id] || null,
      createElement: () => makeEl('')
    };

    const parsed = AiClient.parseCustomerTextLocally('35岁男，有社保，年预算3万，想配友如意重疾50万，20年交');
    const plan = AiAdvisor._buildEditablePlanFromAnalysis(parsed.result, '35岁男，有社保，年预算3万，想配友如意重疾50万，20年交');
    const panel = AiAdvisor.openOrganizePanel(plan, { rawText: plan.rawInput });

    assert.ok(panel, 'organize panel must be mounted inside home card');
    assert.ok(panel.innerHTML.includes('当前挂载策略：'), 'panel must display active strategy');
    assert.ok(panel.innerHTML.includes('家庭保障黄金策略'), 'panel must show active strategy name');
    assert.ok(panel.innerHTML.includes('需求整理结果（可直接修改）'), 'panel must show editable heading');
    assert.ok(panel.innerHTML.includes('data-org-cust="insGender"'), 'panel must contain gender field');
    assert.ok(panel.innerHTML.includes('data-org-cust="insAge"'), 'panel must contain age field');
    assert.ok(panel.innerHTML.includes('data-org-item="productName"'), 'panel must contain product name field');
    assert.ok(panel.innerHTML.includes('data-org-item="amountMode"'), 'panel must contain premium/coverage mode field');
    assert.ok(panel.innerHTML.includes('data-org-item="amountValue"'), 'panel must contain amount field');
    assert.ok(panel.innerHTML.includes('wsAiOrganizeCreateBtn'), 'panel must contain create button');

    // Simulate user editing fields and clicking Create
    listenersByKey.insGender.fn();
    listenersByKey.insAge.fn();
    listenersByKey.productName.fn();
    listenersByKey.amountMode.fn();
    listenersByKey.amountValue.fn();
    elementsById.wsAiOrganizeCreateBtn.onclick();

    assert.ok(savedPlan, 'clicking create must launch smart creation and save autofill plan');
    assert.equal(savedPlan.customer.insured.gender, 'F', 'edited gender must be persisted');
    assert.equal(savedPlan.customer.insured.age, 40, 'edited age must be persisted');
    assert.equal(savedPlan.items[0].productName, '友如意星享版', 'edited product name must be persisted');
    assert.equal(savedPlan.items[0].amountMode, 'premium', 'edited amountMode must be persisted');
    assert.equal(savedPlan.items[0].amountValue, 18000, 'edited amountValue must be persisted');
    assert.ok(globalThis.window.location.href.includes('createRecommendationIndex.html'), 'must navigate to step 1 proposal flow');

    const advisorSrc = fs.readFileSync(path.join(ROOT, 'src/features/ai-advisor.js'), 'utf8');
    assert.ok(advisorSrc.includes('id="wsAiOrganizeBtn"'), 'home card must render 需求整理 button');
    assert.ok(advisorSrc.includes('id="wsAiActiveStratBar"'), 'home card must display active strategy bar');
  } finally {
    globalThis.document = origDoc;
    globalThis.window = origWin;
    globalThis.WonderSIS = origWS;
  }
});
