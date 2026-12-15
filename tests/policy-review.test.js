const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const PolicyReviewEnhancer = require('../src/features/policy-review-enhancer.js');
const CreationEnhancer = require('../src/features/creation-enhancer.js');
const Settings = require('../src/core/settings.js');

const ROOT = path.resolve(__dirname, '..');

function createMockElement(tagName, opts = {}) {
  const listeners = new Map();
  const children = [];
  const attrs = new Map(Object.entries(opts.attrs || {}));
  const classSet = new Set(opts.classes || []);
  const dataset = Object.assign({}, opts.dataset || {});

  const el = {
    tagName: String(tagName || 'div').toUpperCase(),
    id: opts.id || '',
    children,
    childNodes: children,
    parentNode: null,
    style: Object.assign({}, opts.style || {}),
    dataset,
    _textContent: opts.textContent || '',
    get textContent() {
      if (children.length === 0) return el._textContent;
      return el._textContent + children.map((c) => c.textContent || '').join('');
    },
    set textContent(v) {
      el._textContent = String(v == null ? '' : v);
    },
    get className() {
      return Array.from(classSet).join(' ');
    },
    set className(v) {
      classSet.clear();
      String(v || '').split(/\s+/).filter(Boolean).forEach((c) => classSet.add(c));
    },
    classList: {
      add: (...cls) => cls.filter(Boolean).forEach((c) => classSet.add(c)),
      remove: (...cls) => cls.forEach((c) => classSet.delete(c)),
      contains: (c) => classSet.has(c),
      toggle: (c, force) => {
        const next = force === undefined ? !classSet.has(c) : Boolean(force);
        if (next) classSet.add(c);
        else classSet.delete(c);
        return next;
      }
    },
    setAttribute(k, v) {
      if (k === 'id') el.id = String(v);
      else if (k === 'class') el.className = String(v);
      else attrs.set(k, String(v));
    },
    getAttribute(k) {
      if (k === 'id') return el.id || null;
      if (k === 'class') return el.className || null;
      return attrs.has(k) ? attrs.get(k) : null;
    },
    removeAttribute(k) {
      attrs.delete(k);
    },
    hasAttribute(k) {
      return k === 'id' ? Boolean(el.id) : attrs.has(k);
    },
    appendChild(child) {
      if (!child) return child;
      child.parentNode = el;
      children.push(child);
      return child;
    },
    insertBefore(newNode, refNode) {
      if (!newNode) return newNode;
      newNode.parentNode = el;
      const idx = refNode ? children.indexOf(refNode) : -1;
      if (idx === -1) children.push(newNode);
      else children.splice(idx, 0, newNode);
      return newNode;
    },
    removeChild(child) {
      const idx = children.indexOf(child);
      if (idx !== -1) {
        children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(evt) {
      const eventObj = Object.assign({
        type: evt.type,
        target: evt.target || el,
        defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; },
        stopPropagation() {}
      }, evt);
      let cur = el;
      while (cur) {
        const list = cur._listeners && cur._listeners.get(eventObj.type);
        if (list) list.slice().forEach((fn) => fn.call(cur, eventObj));
        cur = cur.parentNode;
      }
      return !eventObj.defaultPrevented;
    },
    click() {
      el.dispatchEvent({ type: 'click', target: el });
    },
    contains(target) {
      if (target === el) return true;
      return children.some((c) => c.contains && c.contains(target));
    },
    _listeners: listeners
  };

  function matchesAtom(node, atom) {
    if (!node || !node.classList) return false;
    let s = atom.trim();
    if (!s) return false;
    const notMatch = s.match(/:not\(([^)]+)\)/);
    if (notMatch) {
      if (matchesAtom(node, notMatch[1])) return false;
      s = s.replace(/:not\([^)]+\)/g, '').trim();
    }
    if (!s) return true;
    const tagMatch = s.match(/^[a-zA-Z0-9_-]+/);
    if (tagMatch && node.tagName.toLowerCase() !== tagMatch[0].toLowerCase()) return false;
    const idMatch = s.match(/#([a-zA-Z0-9_-]+)/);
    if (idMatch && node.id !== idMatch[1]) return false;
    const clsMatches = [...s.matchAll(/\.([a-zA-Z0-9_-]+)/g)].map((m) => m[1]);
    return clsMatches.every((c) => node.classList.contains(c));
  }

  function matchesSelector(node, sel) {
    const parts = sel.trim().split(',');
    return parts.some((part) => {
      const tokens = part.trim().replace(/\s*>\s*/g, ' > ').split(/\s+/).filter(Boolean);
      if (!tokens.length) return false;
      if (!matchesAtom(node, tokens[tokens.length - 1])) return false;
      let cur = node;
      for (let i = tokens.length - 2; i >= 0; i--) {
        if (tokens[i] === '>') {
          const parentAtom = tokens[i - 1];
          cur = cur && cur.parentNode;
          if (!cur || !matchesAtom(cur, parentAtom)) return false;
          i--;
        } else {
          let p = cur && cur.parentNode;
          while (p && !matchesAtom(p, tokens[i])) p = p.parentNode;
          if (!p) return false;
          cur = p;
        }
      }
      return true;
    });
  }

  el.matches = (sel) => matchesSelector(el, sel);
  el.closest = (sel) => {
    let cur = el;
    while (cur && cur.matches) {
      if (cur.matches(sel)) return cur;
      cur = cur.parentNode;
    }
    return null;
  };
  el.querySelectorAll = (sel) => {
    const out = [];
    function walk(node) {
      for (const c of node.children || []) {
        if (matchesSelector(c, sel)) out.push(c);
        walk(c);
      }
    }
    walk(el);
    return out;
  };
  el.querySelector = (sel) => el.querySelectorAll(sel)[0] || null;
  return el;
}

function buildMockDoc() {
  const html = createMockElement('html');
  const head = createMockElement('head');
  const body = createMockElement('body');
  html.appendChild(head);
  html.appendChild(body);

  return {
    documentElement: html,
    head,
    body,
    createElement: (tag) => createMockElement(tag),
    createElementNS: (_ns, tag) => createMockElement(tag),
    createTextNode: (t) => createMockElement('#text', { textContent: t }),
    getElementById: (id) => html.querySelector('#' + id),
    querySelector: (sel) => html.querySelector(sel),
    querySelectorAll: (sel) => html.querySelectorAll(sel)
  };
}

async function withMockEnv(doc, fn) {
  const prevDoc = global.document;
  const prevWin = global.window;
  const prevChrome = global.chrome;
  const prevMut = global.MutationObserver;

  global.document = doc;
  global.window = {
    location: { hostname: 'm.aia.com.cn', pathname: '/NewSIS/SIS/web/myRecommendation/myRecommendationIndex.html' }
  };
  global.chrome = {
    runtime: {
      getURL: (p) => 'chrome-extension://test-ext-id/' + p
    }
  };
  global.MutationObserver = class {
    observe() {}
    disconnect() {}
  };

  try {
    return await fn();
  } finally {
    PolicyReviewEnhancer.destroy();
    global.document = prevDoc;
    global.window = prevWin;
    global.chrome = prevChrome;
    global.MutationObserver = prevMut;
  }
}

test('PolicyReviewEnhancer injects left-rail tab before .goodStart/.preOpen, toggles workspace, and cleans up on destroy', async () => {
  const doc = buildMockDoc();
  const leftBar = createMockElement('div', { classes: ['left_bar'] });
  const leftBarLef = createMockElement('div', { classes: ['left_bar_lef', 'headUl'] });
  const ul = createMockElement('ul', { classes: ['left-header'] });

  const logoLi = createMockElement('li', { classes: ['logoArea'] });
  const propLi = createMockElement('li', { classes: ['myNewSis', 'left-header', 'bg_orange'] });
  propLi.appendChild(createMockElement('p', { textContent: '我的建议书' }));
  const custLi = createMockElement('li', { classes: ['myCustomer1', 'left-header'] });
  custLi.appendChild(createMockElement('p', { textContent: '我的客户' }));
  const goodStartLi = createMockElement('li', { classes: ['goodStart', 'left-header'] });

  ul.appendChild(logoLi);
  ul.appendChild(propLi);
  ul.appendChild(custLi);
  ul.appendChild(goodStartLi);
  leftBarLef.appendChild(ul);
  leftBar.appendChild(leftBarLef);
  doc.body.appendChild(leftBar);

  await withMockEnv(doc, async () => {
    PolicyReviewEnhancer.init('my-proposals', { enabled: true, policyReview: true });
    PolicyReviewEnhancer.init('my-proposals', { enabled: true, policyReview: true });
    CreationEnhancer.enhanceLeftRail();

    const tabs = ul.querySelectorAll('.ws-policy-review-tab');
    assert.equal(tabs.length, 1);
    const tab = tabs[0];
    assert.equal(ul.children.indexOf(tab), 3, 'tab should be inserted right after 我的客户 and before .goodStart');
    assert.equal(tab.querySelectorAll('.ws-rail-icon').length, 1);

    // Click to open
    tab.click();
    assert.equal(PolicyReviewEnhancer.isOpen(), true);
    assert.equal(doc.documentElement.classList.contains('ws-poi-open'), true);
    assert.equal(tab.classList.contains('active'), true);
    assert.equal(propLi.classList.contains('ws-rail-suspended-active'), true);

    const workspace = doc.getElementById('wsPolicyReviewWorkspace');
    assert.ok(workspace);
    assert.equal(workspace.classList.contains('ws-poi-visible'), true);
    const frame = doc.getElementById('wsPolicyReviewFrame');
    assert.ok(frame);
    assert.equal(frame.getAttribute('src'), 'chrome-extension://test-ext-id/src/poi/index.html?embed=1');

    // Clicking another rail item closes Policy Review
    propLi.click();
    assert.equal(PolicyReviewEnhancer.isOpen(), false);
    assert.equal(doc.documentElement.classList.contains('ws-poi-open'), false);
    assert.equal(workspace.classList.contains('ws-poi-visible'), false);
    assert.equal(propLi.classList.contains('ws-rail-suspended-active'), false);

    // Destroy removes injected DOM cleanly
    PolicyReviewEnhancer.destroy();
    assert.equal(ul.querySelectorAll('.ws-policy-review-tab').length, 0);
    assert.equal(doc.getElementById('wsPolicyReviewWorkspace'), null);
  });
});

test('PolicyReviewEnhancer injects 5th home card on home page and opens full workspace with back button', async () => {
  const doc = buildMockDoc();
  const landing = createMockElement('div', { classes: ['landing_page'] });
  const cont = createMockElement('div', { classes: ['landing_page_cont'] });
  const ul = createMockElement('ul', { classes: ['cle'] });
  ul.appendChild(createMockElement('li', { classes: ['fl'] }));
  cont.appendChild(ul);
  landing.appendChild(cont);
  doc.body.appendChild(landing);

  await withMockEnv(doc, async () => {
    PolicyReviewEnhancer.init('home', { enabled: true, policyReview: true });
    const card = ul.querySelector('.ws-home-poi-card');
    assert.ok(card);
    assert.equal(card.querySelector('h6').textContent, '保单检视');

    card.click();
    assert.equal(PolicyReviewEnhancer.isOpen(), true);
    const workspace = doc.getElementById('wsPolicyReviewWorkspace');
    assert.ok(workspace);
    assert.equal(workspace.classList.contains('ws-poi-full'), true);
    const backBtn = workspace.querySelector('.ws-poi-back-btn');
    assert.ok(backBtn);
    backBtn.click();
    assert.equal(PolicyReviewEnhancer.isOpen(), false);
  });
});

test('src/content/main.js excludes Policy Review elements from navigation loader trigger', () => {
  const mainSrc = fs.readFileSync(path.join(ROOT, 'src/content/main.js'), 'utf8');
  assert.ok(mainSrc.includes('PolicyReviewEnhancer'));
  assert.ok(mainSrc.includes('.ws-policy-review-tab'));
  assert.ok(mainSrc.includes('.ws-home-poi-card'));
  assert.ok(mainSrc.includes('.ws-poi-workspace'));
});

test('Migrated src/poi assets satisfy MV3 CSP, pure local offline mode, and zero personal password hardcoding', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const insurersHtml = fs.readFileSync(path.join(ROOT, 'src/poi/insurers.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');
  const insurersMjs = fs.readFileSync(path.join(ROOT, 'src/poi/static/insurers.mjs'), 'utf8');
  const bootstrapMjs = fs.readFileSync(path.join(ROOT, 'src/poi/static/bootstrap.mjs'), 'utf8');
  const engineJs = fs.readFileSync(path.join(ROOT, 'src/poi/static/poi_engine.js'), 'utf8');

  for (const [name, content] of [
    ['src/poi/index.html', indexHtml],
    ['src/poi/insurers.html', insurersHtml]
  ]) {
    assert.equal(/<script(?![^>]*\bsrc=)[^>]*>/i.test(content), false, `${name} must not contain inline <script>`);
    assert.equal(/\bon[a-z]+\s*=/i.test(content), false, `${name} must not contain inline on*= handlers`);
    assert.equal(/javascript:/i.test(content), false, `${name} must not contain javascript: URLs`);
    assert.equal(/['"]\/static\//i.test(content), false, `${name} must use relative ./static/ paths`);
  }

  assert.equal(/\bon(?:click|change|input|keyup|keydown|blur|mouseover|mouseout)=["']/i.test(appJs), false);
  assert.equal(/\bon[a-z]+\s*=/i.test(insurersMjs), false);
  assert.equal(/\/api\//.test(appJs), false, 'app.js must not call /api/*');
  assert.equal(/['"`]\/static\//.test(appJs), false, 'app.js must not use root-relative /static/ paths');
  assert.equal(/zouqiong/i.test(engineJs), false, 'poi_engine.js must not hardcode personal password');
  assert.ok(engineJs.includes('isEvalSupported: false'));
  assert.ok(engineJs.includes("new URL('./cmaps/', import.meta.url).href"));
  assert.ok(bootstrapMjs.includes("new URL('./pdf.worker.min.mjs', import.meta.url).href"));
});

test('POI local analysis engine builds model and enriches AIA company metadata', async () => {
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  const aia = engine.lookupCompany('友邦人寿');
  assert.ok(aia);
  assert.equal(aia.short, '友邦人寿');

  const sampleRaw = {
    meta: { 客户姓名: '测试客户', 生成日期: '2026-12-01' },
    overview: {},
    insured_policies: [
      {
        团个: '个人',
        公司: '友邦人寿',
        险种类别: '重大疾病保险',
        保险条款名称: '友邦友如意顺心佳重大疾病保险',
        保单号: 'A100****01',
        生效日期: '2024-01-15',
        状态: '有效',
        基本保额: '500,000',
        年交保费: '12,000',
        已交保费: '36,000',
        现金价值: '18,000'
      }
    ],
    applicant_policies: [],
    coverage_summary: [],
    monthly: [],
    annual: [],
    policy_details: [],
    family_list: [],
    coverage_detail: [],
    future_detail: []
  };

  const model = engine.enrichModel(engine.build(sampleRaw));
  assert.ok(model);
  assert.ok(model.person);
  assert.equal(model.person.personal.length, 1);
  assert.equal(model.person.personal[0].company_info.short, '友邦人寿');
  assert.ok(model.health_score);
  assert.ok(Array.isArray(model.insights));

  const merged = engine.mergeFamilyRawReports([sampleRaw]);
  assert.ok(merged);
  assert.equal(merged.insured_policies.length, 1);
});

test('Extension version, manifest web_accessible_resources, popup, and iOS config are aligned', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const popupHtml = fs.readFileSync(path.join(ROOT, 'popup/popup.html'), 'utf8');
  const popupJs = fs.readFileSync(path.join(ROOT, 'popup/popup.js'), 'utf8');
  const projectYml = fs.readFileSync(path.join(ROOT, 'ios-app/project.yml'), 'utf8');
  const webViewSwift = fs.readFileSync(path.join(ROOT, 'ios-app/WonderSISApp/WebViewContainer.swift'), 'utf8');

  assert.equal(Settings.DEFAULT_SETTINGS.policyReview, true);
  assert.ok(popupHtml.includes('id="opt-policyReview"'));
  assert.ok(popupHtml.includes('id="openPolicyReviewBtn"'));
  assert.ok(popupJs.includes('policyReview: true'));
  assert.ok(projectYml.includes(`MARKETING_VERSION: "${manifest.version}"`));
  assert.ok(webViewSwift.includes('src/features/policy-review-enhancer.js'));
  assert.ok(webViewSwift.includes('wondersis-app://bundle/src/poi/index.html?embed=1'));

  const idleScripts = manifest.content_scripts.find((cs) => cs.run_at === 'document_idle').js;
  assert.ok(idleScripts.includes('src/features/policy-review-enhancer.js'));
  const war = manifest.web_accessible_resources || [];
  assert.ok(war.some((entry) => Array.isArray(entry.resources) && entry.resources.includes('src/poi/*')));
});

test('POI engine resolves CITIC-Prudential, rejects junk fragments, and avoids truncation shadowing', async () => {
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  for (const name of ['中信保诚人寿', '中信保诚人', '中信保诚', '信诚人寿']) {
    const info = engine.lookupCompany(name);
    assert.ok(info, `${name} should resolve to 中信保诚人寿`);
    assert.equal(info.short, '中信保诚人寿');
    assert.equal(info.capital_type, '中外合资');
    assert.equal(info.hq, '北京');
    assert.ok(info.rating.startsWith('AA'));
  }

  const cpic = engine.lookupCompany('太平洋人');
  assert.ok(cpic);
  assert.equal(cpic.short, '太平洋人寿');

  for (const junk of ['寿', '寿\x00', '险', '人寿', '有限公司', '']) {
    assert.equal(engine.lookupCompany(junk), null, `junk "${junk}" must return null`);
    assert.equal(engine.cleanCompanyName(junk), '', `cleanCompanyName("${junk}") must return empty`);
  }

  assert.equal(engine.cleanCompanyName('寿友邦人寿'), '友邦人寿');
  assert.equal(engine.cleanCompanyName('中信保诚人\x00'), '中信保诚人寿');
});

test('POI parse_policy_list stitches wrapped insurer names across main and rider rows', async () => {
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  const buildMockPage = (rowsSpec) => {
    const pageHeight = 800;
    const makeItem = (str, x, yTop) => ({
      str,
      width: str.length * 8,
      height: 10,
      transform: [1, 0, 0, 1, x, pageHeight - yTop - 10]
    });

    const items = [
      makeItem('保单信息', 60, 40),
      makeItem('保险条款名称', 200, 40),
      makeItem('团个', 340, 40),
      makeItem('险种类别', 400, 40),
      makeItem('投保人', 470, 40),
      makeItem('生效日期', 530, 40),
      makeItem('满期日期', 600, 40),
      makeItem('主附险', 670, 40)
    ];

    rowsSpec.forEach((r, idx) => {
      const y = 70 + idx * 24;
      if (r.info) items.push(makeItem(r.info, 60, y));
      if (r.name) items.push(makeItem(r.name, 200, y));
      if (r.group) items.push(makeItem(r.group, 340, y));
      if (r.cat) items.push(makeItem(r.cat, 400, y));
      if (r.applicant) items.push(makeItem(r.applicant, 470, y));
      if (r.eff) items.push(makeItem(r.eff, 530, y));
      if (r.mat) items.push(makeItem(r.mat, 600, y));
      if (r.type) items.push(makeItem(r.type, 670, y));
    });

    return {
      getViewport: () => ({ height: pageHeight }),
      getTextContent: async () => ({ items })
    };
  };

  const headers = ['保单信息', '保险条款名称', '团个', '险种类别', '投保人', '生效日期', '满期日期', '主附险'];
  const page1 = buildMockPage([
    {
      info: '中信保诚人 CP00****88',
      name: '惠康重大疾病保险',
      group: '个人',
      cat: '健康-疾病保险',
      applicant: '张三',
      eff: '2023-01-01',
      mat: '终身',
      type: '主险'
    },
    {
      info: '寿\x00',
      name: '附加住院医疗保险',
      group: '个人',
      cat: '健康-医疗保险',
      applicant: '张三',
      eff: '2023-01-01',
      mat: '2024-01-01',
      type: '附加险'
    },
    {
      info: '恒星未来人 HX00****99',
      name: '恒星未来终身寿险',
      group: '个人',
      cat: '人寿-定期寿险',
      applicant: '张三',
      eff: '2023-05-01',
      mat: '终身',
      type: '主险'
    },
    {
      info: '寿',
      name: '附加意外伤害保险',
      group: '个人',
      cat: '意外伤害保险',
      applicant: '张三',
      eff: '2023-05-01',
      mat: '2024-05-01',
      type: '附加险'
    }
  ]);

  const parsed = await engine.parse_policy_list(page1, headers, '投保人');
  assert.equal(parsed.length, 4);
  assert.equal(parsed[0].公司, '中信保诚人寿');
  assert.equal(parsed[1].公司, '中信保诚人寿');
  assert.equal(parsed[1].保单号, 'CP00****88');
  assert.equal(parsed[2].公司, '恒星未来人寿');
  assert.equal(parsed[3].公司, '恒星未来人寿');
  assert.equal(parsed[3].保单号, 'HX00****99');
});

test('POI build + enrichModel unifies wrapped applicant policies and keeps insurers_data.js in sync', async () => {
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  const raw = {
    meta: { 客户姓名: '测试客户', 生成日期: '2026-12-13' },
    overview: {},
    insured_policies: [
      {
        团个: '个人',
        公司: '中信保诚人寿',
        险种类别: '健康-疾病保险',
        保险条款名称: '惠康重大疾病保险',
        保单号: 'CP00****01',
        主附险: '主险'
      }
    ],
    applicant_policies: [
      {
        团个: '个人',
        公司: '中信保诚人',
        险种类别: '健康-疾病保险',
        保险条款名称: '惠康重大疾病保险',
        保单号: 'CP00****02',
        被保人: '家人甲',
        主附险: '主险'
      },
      {
        团个: '个人',
        公司: '寿\x00',
        险种类别: '健康-医疗保险',
        保险条款名称: '附加住院医疗保险',
        保单号: '',
        被保人: '家人甲',
        主附险: '附加险'
      }
    ],
    coverage_summary: [],
    monthly: [],
    annual: {},
    policy_details: [],
    family_list: {},
    coverage_detail: {},
    future_detail: {}
  };

  const model = engine.enrichModel(engine.build(raw));
  assert.equal(model.engine_version, engine.ENGINE_VERSION);
  assert.equal(model.person.personal[0].公司, '中信保诚人寿');
  assert.equal(model.person.personal[0].company_info.short, '中信保诚人寿');
  assert.equal(model.person.applicant.length, 2);
  assert.equal(model.person.applicant[0].公司, '中信保诚人寿');
  assert.equal(model.person.applicant[1].公司, '中信保诚人寿');
  assert.equal(model.person.applicant[1].保单号, 'CP00****02');
  assert.equal(model.person.applicant[0].company_info.capital_type, '中外合资');
  assert.equal(model.applicant_view.policies[0].company_info.short, '中信保诚人寿');
  assert.equal(model.applicant_view.policies[1].company_info.short, '中信保诚人寿');

  const engSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/poi_engine.js'), 'utf8');
  const dataSrc = fs.readFileSync(path.join(ROOT, 'src/poi/data/insurers_data.js'), 'utf8');
  const d1 = JSON.parse(engSrc.match(/const _INSURERS_DATA = (\{[\s\S]*?\n\});/)[1]);
  const d2 = JSON.parse(dataSrc.replace(/^export default\s*/, '').replace(/;\s*$/, ''));
  assert.deepEqual(d1, d2);
});

test('Policy Review coverage amount policy list displays completely without scroll clipping or ellipsis', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  const listBlock = indexHtml.match(/\.dim-products-list\s*\{[\s\S]*?\}/);
  assert.ok(listBlock, 'index.html must define .dim-products-list');
  assert.ok(listBlock[0].includes('max-height: none'));
  assert.ok(listBlock[0].includes('overflow: visible'));
  assert.equal(listBlock[0].includes('max-height: 85px'), false);
  assert.equal(listBlock[0].includes('overflow-y: auto'), false);

  const nameBlock = indexHtml.match(/(?:^|\n)\s*\.dim-prod-name\s*\{[\s\S]*?\}/);
  assert.ok(nameBlock, 'index.html must define .dim-prod-name');
  assert.ok(nameBlock[0].includes('white-space: normal'));
  assert.ok(nameBlock[0].includes('overflow: visible'));
  assert.equal(nameBlock[0].includes('text-overflow: ellipsis'), false);
  assert.equal(nameBlock[0].includes('white-space: nowrap'), false);

  const exportBlock = appJs.match(/window\.exportPage\s*=\s*function[\s\S]*?onclone:\s*\(clonedDoc\)\s*=>\s*\{[\s\S]*?overrideStyle\.innerHTML\s*=\s*`([\s\S]*?)`;/);
  assert.ok(exportBlock, 'app.js exportPage must define overrideStyle');
  assert.ok(exportBlock[1].includes('.dim-products-list') && exportBlock[1].includes('max-height: none !important'));
  assert.ok(exportBlock[1].includes('.dim-prod-name') && exportBlock[1].includes('white-space: normal !important'));
});

test('POI engine retains policies with missing 团个, respects explicit 主附险, and filters riders in mergeFamilyRawReports', async () => {
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  const raw = {
    meta: { 客户姓名: '张三', 生成日期: '2026-12-13' },
    overview: {},
    insured_policies: [
      {
        团个: '',
        公司: '友邦人寿',
        险种类别: '健康-疾病保险',
        保险条款名称: '友邦传世附加重疾（主险）',
        保单号: 'A001',
        主附险: '主险'
      },
      {
        团个: '团体',
        公司: '平安人寿',
        险种类别: '健康-医疗保险',
        保险条款名称: '团体补充医疗',
        保单号: 'G001',
        主附险: '主险'
      }
    ],
    applicant_policies: [],
    coverage_summary: [],
    monthly: [],
    annual: {},
    policy_details: [
      {
        保单号: 'G002',
        公司: '泰康人寿',
        个人团体: '团体',
        条款名称: '附加团体意外伤害保险',
        属性: {}
      }
    ],
    family_list: {},
    coverage_detail: {},
    future_detail: {}
  };

  const model = engine.build(raw);
  assert.equal(model.person.personal.length, 1, 'empty 团个 policy should fall back to personal instead of being dropped');
  assert.equal(model.person.personal[0].is_rider, false, 'explicit 主险 with 附加 in name must remain main policy');
  assert.equal(model.person.group.length, 2);
  const g002 = model.person.group.find(p => p.保单号 === 'G002');
  assert.ok(g002);
  assert.equal(g002.is_rider, true, 'detail-supplemented rider without explicit 主附险 should be classified as rider');

  const merged = engine.mergeFamilyRawReports([
    {
      meta: { 客户姓名: '张三' },
      overview: {},
      insured_policies: [
        { 团个: '个人', 保险条款名称: '重疾主险', 保单号: 'P1', 主附险: '主险' },
        { 团个: '个人', 保险条款名称: '附加住院医疗', 保单号: 'P1' }
      ],
      applicant_policies: [],
      policy_details: []
    },
    {
      meta: { 客户姓名: '李四' },
      overview: {},
      insured_policies: [
        { 团个: '团体', 保险条款名称: '团体医疗', 保单号: 'G1', 主附险: '主险' }
      ],
      applicant_policies: [],
      policy_details: []
    }
  ]);
  assert.equal(merged.family_members[0].policies_count, 1, 'mergeFamilyRawReports must exclude implicit rider');
  assert.equal(merged.family_members[1].policies_count, 1);
  assert.equal(merged.overview['有效保单件数'], '2');
});

test('Policy Review app.js unifies policy buckets, pyramid counts, scope pills, and detail modal filtering', () => {
  const vm = require('node:vm');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  const els = new Map();
  const makeFakeNode = (id = '') => ({
    id,
    innerHTML: '',
    textContent: '',
    style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    appendChild() {},
    setAttribute() {},
    getAttribute: () => null
  });
  for (const id of ['coverage-overview-container', 'policyModal', 'modalTitle', 'modalBody']) {
    els.set(id, makeFakeNode(id));
  }

  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeFakeNode('body'),
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: () => makeFakeNode()
  };

  const sandbox = {
    console,
    Math,
    Date,
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    JSON,
    RegExp,
    parseInt,
    parseFloat,
    isNaN,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout: () => 0,
    clearTimeout: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    addEventListener() {},
    removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state;', sandbox);

  // 1. 单被保人 + 含家人保单 + 重复保单 + 显式主险含"附加" + 附加险
  const singleModel = {
    meta: { 客户姓名: '王小明' },
    is_family: false,
    person: {
      name: '王小明',
      personal: [
        { 保单号: 'P001', 公司: '友邦人寿', 保险条款名称: '友邦传世附加重疾（主险）', 险种类别: '健康-疾病保险', 团个: '个人', 被保人: '本人', 主附险: '主险', is_rider: false },
        { 保单号: 'P001', 公司: '友邦人寿', 保险条款名称: '附加住院医疗保险', 险种类别: '健康-医疗保险', 团个: '个人', 被保人: '本人', 主附险: '附加险', is_rider: true },
        { 保单号: 'P002', 公司: '中信保诚人寿', 保险条款名称: '基石恒利终身寿险', 险种类别: '人寿-终身寿险', 团个: '个人', 被保人: '本人', 主附险: '主险', is_rider: false },
        // 与 P002 重复的条目
        { 保单号: 'P002', 公司: '中信保诚人寿', 保险条款名称: '基石恒利终身寿险', 险种类别: '人寿-终身寿险', 团个: '个人', 被保人: '王小明', 主附险: '主险', is_rider: false }
      ],
      group: [
        { 保单号: 'G001', 公司: '平安人寿', 保险条款名称: '团体综合意外保险', 险种类别: '意外伤害保险', 团个: '团体', 被保人: '本人', 主附险: '主险', is_rider: false }
      ],
      applicant: [
        // 被保人为客户本人姓名的保单应归入本人而不是家人
        { 保单号: 'P002', 公司: '中信保诚人寿', 保险条款名称: '基石恒利终身寿险', 险种类别: '人寿-终身寿险', 团个: '个人', 被保人: '王小明', 主附险: '主险', is_rider: false },
        // 家人保单
        { 保单号: 'F001', 公司: '友邦人寿', 保险条款名称: '友邦全佑惠享重疾', 险种类别: '健康-疾病保险', 团个: '个人', 被保人: '配偶', 主附险: '主险', is_rider: false },
        { 保单号: 'F001', 公司: '友邦人寿', 保险条款名称: '附加豁免保费', 险种类别: '健康-疾病保险', 团个: '个人', 被保人: '配偶', 主附险: '附加险', is_rider: true }
      ],
      dimensions: {}
    },
    coverage_summary: {},
    coverage_detail: {}
  };

  sandbox.state.model = singleModel;
  const buckets = sandbox.getModelPolicyBuckets(singleModel, '王小明');
  assert.equal(buckets.personalMain.length, 2);
  assert.equal(buckets.groupMain.length, 1);
  assert.equal(buckets.insuredMain.length, 3);
  assert.equal(buckets.familyMain.length, 1);
  assert.equal(buckets.allMain.length, 4);
  assert.equal(buckets.personalMain.length + buckets.groupMain.length, buckets.insuredMain.length);
  assert.equal(buckets.insuredMain.length + buckets.familyMain.length, buckets.allMain.length);

  const pyrHtml = sandbox.generatePyramidHtml(buckets.insuredMain, null, '王小明');
  const boxCounts = [...pyrHtml.matchAll(/class="pyr-box-bg-count"[^>]*>(\d+)</g)].map(m => Number(m[1]));
  const sumCounts = boxCounts.reduce((a, b) => a + b, 0);
  assert.equal(sumCounts, buckets.insuredMain.length, 'pyramid box counts sum must equal insuredMain.length');

  sandbox.renderCoverageOverview();
  const overviewHtml = els.get('coverage-overview-container').innerHTML;
  assert.ok(overviewHtml.includes('本人被保 3 件'), 'single mode with family policies must show 本人被保 3 件 scope pill');
  assert.equal(overviewHtml.includes('不含家人'), false, 'scope pill must not include 不含家人');
  assert.ok(overviewHtml.includes('为家人投保 1 份'), 'single mode with family policies must show family badge');
  assert.equal(overviewHtml.includes('不含为家人投保'), false);

  // 点击重疾/疾病格子：应仅含 P001，不含家人 F001
  sandbox.openPolicyDetailModal('重疾/疾病');
  assert.equal(els.get('modalTitle').textContent, '【重疾/疾病】包含保单详情（共 1 件）');

  // 2. 无家人保单时，scope pill 不显示"不含家人"
  singleModel.person.applicant = [];
  sandbox.renderCoverageOverview();
  const noFamHtml = els.get('coverage-overview-container').innerHTML;
  assert.ok(noFamHtml.includes('本人被保 3 件'));
  assert.equal(noFamHtml.includes('不含家人'), false);
  assert.equal(noFamHtml.includes('为家人投保'), false);

  // 3. 多被保人家庭模式：点击不同成员的同一维度，弹窗应按对应成员隔离过滤
  const famMember1 = {
    meta: { 客户姓名: '爸爸' },
    person: {
      name: '爸爸',
      personal: [
        { 保单号: 'M1-1', 公司: '友邦人寿', 保险条款名称: '友邦重疾A', 险种类别: '健康-疾病保险', 团个: '个人', 被保人: '本人', 主附险: '主险' }
      ],
      group: [],
      applicant: [],
      dimensions: {}
    },
    coverage_summary: {},
    coverage_detail: {}
  };
  const famMember2 = {
    meta: { 客户姓名: '妈妈' },
    person: {
      name: '妈妈',
      personal: [
        { 保单号: 'M2-1', 公司: '平安人寿', 保险条款名称: '平安重疾B', 险种类别: '健康-疾病保险', 团个: '个人', 被保人: '本人', 主附险: '主险' },
        { 保单号: 'M2-2', 公司: '泰康人寿', 保险条款名称: '泰康重疾C', 险种类别: '健康-疾病保险', 团个: '个人', 被保人: '本人', 主附险: '主险' }
      ],
      group: [],
      applicant: [],
      dimensions: {}
    },
    coverage_summary: {},
    coverage_detail: {}
  };
  sandbox.state.model = {
    meta: { 客户姓名: '家庭方案（爸爸 & 妈妈）' },
    is_family: true,
    family_members: [
      { name: '爸爸', policies_count: 1, personal_count: 1, group_count: 0 },
      { name: '妈妈', policies_count: 2, personal_count: 2, group_count: 0 }
    ],
    members_models: [famMember1, famMember2],
    person: {
      personal: [...famMember1.person.personal, ...famMember2.person.personal],
      group: [],
      applicant: []
    }
  };
  sandbox.renderCoverageOverview();
  const familyHtml = els.get('coverage-overview-container').innerHTML;
  assert.ok(familyHtml.includes('data-idx="0"'));
  assert.ok(familyHtml.includes('data-idx="1"'));
  sandbox.openPolicyDetailModal('重疾/疾病', 0);
  assert.equal(els.get('modalTitle').textContent, '【重疾/疾病】包含保单详情（共 1 件）');
  sandbox.openPolicyDetailModal('重疾/疾病', 1);
  assert.equal(els.get('modalTitle').textContent, '【重疾/疾病】包含保单详情（共 2 件）');
});

test('Policy Review removes Noninsurance branding and unifies AIA Red (#D31145) theme', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'src/poi/static/logo.png')), false);
  assert.equal(fs.existsSync(path.join(ROOT, 'src/poi/static/agent_qrcode.png')), false);

  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const insurersHtml = fs.readFileSync(path.join(ROOT, 'src/poi/insurers.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');
  const insurersMjs = fs.readFileSync(path.join(ROOT, 'src/poi/static/insurers.mjs'), 'utf8');

  for (const [name, content] of [
    ['src/poi/index.html', indexHtml],
    ['src/poi/insurers.html', insurersHtml],
    ['src/poi/static/app.js', appJs],
    ['src/poi/static/insurers.mjs', insurersMjs]
  ]) {
    assert.equal(/不太保险/.test(content), false, `${name} must not contain 不太保险`);
    assert.equal(/noninsurance/i.test(content), false, `${name} must not contain NONINSURANCE`);
    assert.equal(/logo\.png/i.test(content), false, `${name} must not reference logo.png`);
    assert.equal(/agent_qrcode\.png/i.test(content), false, `${name} must not reference agent_qrcode.png`);
    assert.equal(/#FFCB26/i.test(content), false, `${name} must not contain #FFCB26`);
    assert.equal(/255,\s*203,\s*38/.test(content), false, `${name} must not contain rgba(255, 203, 38, ...)`);
  }

  assert.ok(indexHtml.includes('<html lang="zh-CN" data-theme="red">'));
  assert.ok(insurersHtml.includes('<html lang="zh-CN" data-theme="red">'));
  assert.ok(indexHtml.includes('--deep: #141821;'));
  assert.ok(insurersHtml.includes('--deep: #141821;'));
  assert.ok(indexHtml.includes('--primary: #D31145;'));
  assert.ok(insurersHtml.includes('--primary: #D31145;'));
  assert.ok(appJs.includes("textMain: '#1F2328'"));
  assert.equal(appJs.includes("textMain: '#D31145'"), false);
  assert.equal(indexHtml.includes('[data-theme="yellow"]'), false);
  assert.equal(insurersHtml.includes('[data-theme="yellow"]'), false);
  assert.equal(indexHtml.includes('id="theme-selector-group"'), false);
  assert.equal(insurersHtml.includes('id="btnTheme"'), false);

  const widthBtnActive = indexHtml.match(/\.width-btn\.active\s*\{[\s\S]*?\}/);
  assert.ok(widthBtnActive && widthBtnActive[0].includes('color: var(--primary-text)'));
  const navBtnActive = indexHtml.match(/nav button\.active\s*\{[\s\S]*?\}/);
  assert.ok(navBtnActive && navBtnActive[0].includes('color: var(--primary-text)'));
  const gapTabActive = indexHtml.match(/\.gap-tab-btn\.active\s*\{[\s\S]*?\}/);
  assert.ok(gapTabActive && gapTabActive[0].includes('background: var(--primary)') && gapTabActive[0].includes('color: var(--primary-text)'));
  const listTabActive = indexHtml.match(/\.list-tab-btn\.active\s*\{[\s\S]*?\}/);
  assert.ok(listTabActive && listTabActive[0].includes('background: var(--primary)') && listTabActive[0].includes('color: var(--primary-text)'));
  assert.ok(appJs.includes('.footer-agent-qrcode-wrap.is-empty'));
});

test('POI engine removes 意外 dimension, splits 身故 into pure & accident death, and fixes 疾病 quota recognition', async () => {
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  assert.deepEqual(engine.DIM_ORDER, ['身故', '疾病', '医疗', '生存金', '节税']);
  assert.equal(engine.dim_of_third('重大疾病豁免保费'), null);
  assert.equal(engine.dim_of_third('恶性肿瘤院外特定药品费用医疗'), '医疗');
  assert.equal(engine.dim_of_third('意外身故保险金'), '身故');

  // 1. coverage_summary 含二级拆分 + 疾病区间（一级 10~50万，二级重大疾病 50万）
  const rawWithSummary = {
    meta: { 客户姓名: '测试甲', 生成日期: '2026-12-13' },
    overview: {},
    insured_policies: [
      {
        团个: '个人',
        公司: '友邦人寿',
        险种类别: '健康-疾病保险',
        保险条款名称: '友邦友如意重疾险',
        保单号: 'CI01',
        主附险: '主险',
        is_rider: false
      },
      {
        团个: '个人',
        公司: '平安人寿',
        险种类别: '意外伤害保险',
        保险条款名称: '平安百万综合意外险',
        保单号: 'ACC01',
        主附险: '主险',
        is_rider: false
      }
    ],
    applicant_policies: [],
    coverage_summary: {
      身故责任: {
        金额: '500,000.00-1,500,000.00',
        二级: {
          '身故-疾病身故': '500,000.00',
          '身故-意外身故': '1,500,000.00'
        }
      },
      疾病责任: {
        金额: '100,000.00-500,000.00',
        二级: {
          '轻症疾病': '100,000.00',
          '重大疾病': '500,000.00'
        }
      },
      医疗责任: { 金额: '2,000,000.00', 二级: {} },
      生存金责任: { 金额: '0.00', 二级: {} }
    },
    monthly: [],
    annual: {},
    policy_details: [
      {
        保单号: 'CI01',
        公司: '友邦人寿',
        条款名称: '友邦友如意重疾险',
        主附险: '主险',
        保障责任: [
          { 序号: '01', 责任: '轻症疾病保险金', 金额: '100,000.00' },
          { 序号: '02', 责任: '重大疾病豁免保费', 金额: '-' },
          { 序号: '03', 责任: '第二类重大疾病保险金', 金额: '500,000.00' }
        ]
      }
    ],
    family_list: {},
    coverage_detail: {},
    future_detail: {}
  };

  const m1 = engine.build(rawWithSummary);
  assert.equal('意外' in m1.person.dimensions, false);
  assert.equal(m1.person.dimensions['身故'].pure_amount, 500000);
  assert.equal(m1.person.dimensions['身故'].pure_text, '50万');
  assert.equal(m1.person.dimensions['身故'].accident_amount, 1500000);
  assert.equal(m1.person.dimensions['身故'].accident_text, '150万');
  assert.equal(m1.person.dimensions['疾病'].amount, 500000);
  assert.equal(m1.person.dimensions['疾病'].text, '50万');
  assert.equal(m1.person.dimensions['疾病'].status, '已覆盖');
  const ciSrc = m1.person.dimensions['疾病'].source.find(s => s.保单号 === 'CI01');
  assert.ok(ciSrc);
  assert.equal(ciSrc.金额, '500,000.00');

  // 2. 无二级时疾病一级区间取上限；身故一级区间拆分纯身故与意外身故
  const rawRangeOnly = {
    meta: { 客户姓名: '测试乙', 生成日期: '2026-12-13' },
    overview: {},
    insured_policies: [],
    applicant_policies: [],
    coverage_summary: {
      身故责任: { 金额: '500,000.00-1,500,000.00', 二级: {} },
      疾病责任: { 金额: '100,000.00-500,000.00', 二级: {} }
    },
    monthly: [],
    annual: {},
    policy_details: [],
    family_list: {},
    coverage_detail: {},
    future_detail: {}
  };
  const m2 = engine.build(rawRangeOnly);
  assert.equal(m2.person.dimensions['身故'].pure_amount, 500000);
  assert.equal(m2.person.dimensions['身故'].accident_amount, 1500000);
  assert.equal(m2.person.dimensions['疾病'].amount, 500000);
  assert.equal(m2.person.dimensions['疾病'].status, '已覆盖');

  // 3. 无 summary 时多保单聚合：定寿50万 + 意外100万 => 纯身故50万/意外身故150万；两份重疾30万+20万 => 50万；医疗险特药不污染疾病
  const rawPoliciesOnly = {
    meta: { 客户姓名: '测试丙', 生成日期: '2026-12-13' },
    overview: {},
    insured_policies: [
      { 团个: '个人', 公司: '友邦人寿', 险种类别: '人寿-定期寿险', 保险条款名称: '定寿A', 保单号: 'L1', 主附险: '主险' },
      { 团个: '个人', 公司: '平安人寿', 险种类别: '意外伤害保险', 保险条款名称: '综合意外B', 保单号: 'A1', 主附险: '主险' },
      { 团个: '个人', 公司: '平安人寿', 险种类别: '健康-医疗保险', 保险条款名称: '意外医疗险C', 保单号: 'AM1', 主附险: '主险' },
      { 团个: '个人', 公司: '友邦人寿', 险种类别: '健康-疾病保险', 保险条款名称: '重疾D', 保单号: 'D1', 主附险: '主险' },
      { 团个: '个人', 公司: '中信保诚人寿', 险种类别: '健康-疾病保险', 保险条款名称: '重疾E', 保单号: 'D2', 主附险: '主险' },
      { 团个: '个人', 公司: '平安人寿', 险种类别: '健康-医疗保险', 保险条款名称: '百万医疗F', 保单号: 'M1', 主附险: '主险' }
    ],
    applicant_policies: [],
    coverage_summary: {},
    monthly: [],
    annual: {},
    policy_details: [
      { 保单号: 'L1', 保障责任: [{ 序号: '01', 责任: '身故保险金', 金额: '500,000.00' }] },
      { 保单号: 'A1', 保障责任: [{ 序号: '01', 责任: '意外身故保险金', 金额: '1,000,000.00' }] },
      { 保单号: 'AM1', 保障责任: [{ 序号: '01', 责任: '意外伤害医疗费用补偿', 金额: '20,000.00' }] },
      { 保单号: 'D1', 保障责任: [{ 序号: '01', 责任: '轻症疾病保险金', 金额: '90,000.00' }, { 序号: '02', 责任: '重大疾病保险金', 金额: '300,000.00' }] },
      { 保单号: 'D2', 保障责任: [{ 序号: '01', 责任: '重大疾病保险金', 金额: '200,000.00' }] },
      { 保单号: 'M1', 保障责任: [{ 序号: '01', 责任: '恶性肿瘤院外特定药品费用医疗', 金额: '2,000,000.00' }] }
    ],
    family_list: {},
    coverage_detail: {},
    future_detail: {}
  };
  const m3 = engine.build(rawPoliciesOnly);
  assert.equal(m3.person.dimensions['身故'].pure_amount, 500000);
  assert.equal(m3.person.dimensions['身故'].accident_amount, 1500000);
  assert.equal(m3.person.dimensions['身故'].policies.includes('AM1'), false, 'pure accident medical must not enter 身故');
  assert.equal(m3.person.dimensions['疾病'].amount, 500000);
  assert.equal(m3.person.dimensions['疾病'].policies.includes('M1'), false, 'medical policy must not enter 疾病');

  // 4. 仅有意外险时纯身故为 0 且状态为 可补充
  const rawAccOnly = {
    meta: { 客户姓名: '测试丁', 生成日期: '2026-12-13' },
    overview: {},
    insured_policies: [
      { 团个: '个人', 公司: '平安人寿', 险种类别: '意外伤害保险', 保险条款名称: '综合意外险', 保单号: 'A2', 主附险: '主险' }
    ],
    applicant_policies: [],
    coverage_summary: {},
    monthly: [],
    annual: {},
    policy_details: [
      { 保单号: 'A2', 保障责任: [{ 序号: '01', 责任: '意外身故保险金', 金额: '1,000,000.00' }] }
    ],
    family_list: {},
    coverage_detail: {},
    future_detail: {}
  };
  const m4 = engine.build(rawAccOnly);
  assert.equal(m4.person.dimensions['身故'].pure_amount, 0);
  assert.equal(m4.person.dimensions['身故'].pure_text, '0元');
  assert.equal(m4.person.dimensions['身故'].accident_amount, 1000000);
  assert.equal(m4.person.dimensions['身故'].accident_text, '100万');
  assert.equal(m4.person.dimensions['身故'].status, '可补充');

  // 5. parse_coverage_summary 跨行 col1 拼接
  const pageHeight = 800;
  const makeItem = (str, x, yTop) => ({
    str,
    width: str.length * 8,
    height: 10,
    transform: [1, 0, 0, 1, x, pageHeight - yTop - 10]
  });
  const summaryPage = {
    getViewport: () => ({ height: pageHeight }),
    getTextContent: async () => ({
      items: [
        makeItem('保障责任汇总', 60, 20),
        makeItem('保障责任-一级', 60, 50),
        makeItem('保障金额-一级', 180, 50),
        makeItem('保障责任-二级', 320, 50),
        makeItem('保障金额-二级', 460, 50),
        makeItem('身故责任', 60, 90),
        makeItem('500,000.00', 180, 90),
        makeItem('身故-疾病身故', 320, 90),
        makeItem('500,000.00', 460, 90),
        makeItem('疾病责任', 60, 130),
        makeItem('100,000.00-', 180, 126),
        makeItem('500,000.00', 180, 138),
        makeItem('重大疾病', 320, 130),
        makeItem('500,000.00', 460, 130),
        makeItem('医疗责任', 60, 170),
        makeItem('2,000,000.00', 180, 170),
        makeItem('全残/高残责任', 60, 200),
        makeItem('0.00', 180, 200),
        makeItem('伤残责任', 60, 230),
        makeItem('0.00', 180, 230)
      ]
    })
  };
  const mockDoc = { numPages: 1, getPage: async () => summaryPage };
  const parsedSummary = await engine.parse_coverage_summary(mockDoc);
  assert.equal(parsedSummary['疾病责任'].金额, '100,000.00-500,000.00');
});

test('Policy Review app.js renders 4 coverage cards + 3 split medical cards with dual 身故 amounts and upper-bound 疾病 check', () => {
  const vm = require('node:vm');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');
  const els = new Map();
  const makeFakeNode = (id = '') => ({
    id,
    innerHTML: '',
    textContent: '',
    style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    appendChild() {},
    setAttribute() {},
    getAttribute: () => null
  });
  for (const id of ['coverage-overview-container', 'policyModal', 'modalTitle', 'modalBody']) {
    els.set(id, makeFakeNode(id));
  }
  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeFakeNode('body'),
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: () => makeFakeNode()
  };
  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state;', sandbox);

  sandbox.state.model = {
    meta: { 客户姓名: '张三' },
    is_family: false,
    person: {
      name: '张三',
      personal: [
        { 保单号: 'P1', 公司: '友邦人寿', 保险条款名称: '友邦定寿', 险种类别: '人寿-定期寿险', 团个: '个人', 被保人: '本人', 主附险: '主险', is_rider: false }
      ],
      group: [],
      applicant: [],
      dimensions: {
        身故: { pure_amount: 500000, pure_text: '50万', accident_amount: 1500000, accident_text: '150万', amount: 500000, text: '50万', status: '可补充', policies: ['P1'], group_policies: [], source: [{ 保单号: 'P1', 公司: '友邦人寿', 名称: '友邦定寿', 金额: '50万', 纯身故金额: 500000, 意外身故金额: 1500000, death_type: 'both' }] },
        疾病: { amount: 500000, text: '10~50万', status: '已覆盖', policies: ['P2'], group_policies: [], source: [] },
        医疗: { amount: 2000000, text: '200万', status: '已覆盖', policies: ['P3'], group_policies: [], source: [] },
        生存金: { amount: 0, text: '0元', status: '缺失', policies: [], group_policies: [], source: [] },
        节税: { amount: 0, text: '0元', status: '缺失', policies: [], group_policies: [], source: [] }
      }
    },
    coverage_detail: {},
    coverage_summary: {}
  };

  sandbox.renderCoverageOverview();
  const html = els.get('coverage-overview-container').innerHTML;
  const dimCards = html.match(/data-dim="[^"]+"/g) || [];
  assert.deepEqual(dimCards, ['data-dim="身故"', 'data-dim="疾病"', 'data-dim="生存金"', 'data-dim="节税"']);
  assert.equal(html.includes('data-dim="医疗"'), false);
  assert.equal(html.includes('data-dim="意外"'), false);
  assert.ok(html.includes('class="med-cat-card cat-general"'), 'split general medical card must always render');
  assert.ok(html.includes('class="med-cat-card cat-critical"'), 'split critical medical card must render');
  assert.ok(html.includes('class="med-cat-card cat-cancer"'), 'split cancer medical card must render');
  assert.ok(html.includes('纯身故'));
  assert.ok(html.includes('意外身故'));
  assert.ok(html.includes('50万'));
  assert.ok(html.includes('150万'));
  assert.ok(html.includes('<div class="dim ok" data-dim="疾病"'), '疾病 10~50万 must evaluate upper bound 50万 as ok');
});

test('POI parse_future_annuity_maturity captures early-year payouts, care/special金, split tokens, and avoids payment tables', async () => {
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  const pageHeight = 800;
  const makeItem = (str, x, yTop) => ({
    str,
    width: str.length * 8,
    height: 10,
    transform: [1, 0, 0, 1, x, pageHeight - yTop - 10]
  });

  // Page 1: 未来年度交费明细（应被忽略，不混入生存金）
  const payPage = {
    getViewport: () => ({ height: pageHeight }),
    getTextContent: async () => ({
      items: [
        makeItem('未来年度交费明细', 60, 40),
        makeItem('年度', 60, 80), makeItem('2026年', 140, 80), makeItem('2027年', 220, 80),
        makeItem('保障金额', 60, 100), makeItem('50,000.00', 140, 100), makeItem('50,000.00', 220, 100)
      ]
    })
  };

  // Page 2: 生存金责任精读首页：含 未来关爱金/特别保险金明细（早期 2027-2029）+ 未来普通年金明细（单 token 标题，2028-2030，含粘连与拆字）
  const survPage1 = {
    getViewport: () => ({ height: pageHeight }),
    getTextContent: async () => ({
      items: [
        makeItem('保障责任精读 - 生存金责任', 60, 30),
        makeItem('未来关爱金/特别保险金明细', 130, 120),
        makeItem('年度', 60, 145), makeItem('2027年', 140, 145), makeItem('2028', 220, 145), makeItem('年', 252, 145), makeItem('2029年', 300, 145),
        makeItem('保障金额', 60, 165), makeItem('10,000.00*', 140, 165), makeItem('-', 220, 165), makeItem('15,000.00', 300, 165),
        makeItem('未来普通年金明细', 60, 230),
        makeItem('年度2028年', 60, 260), makeItem('2029年', 160, 260), makeItem('2030年', 240, 260),
        makeItem('保障金额12,000.00', 60, 280), makeItem('12,000.00', 160, 280), makeItem('12,000.00', 240, 280)
      ]
    })
  };

  // Page 3: 续页：2031-2032 年 + 同页 未来养老年金明细（与 2031 重叠叠加）+ 未来满期保险金明细
  const survPage2 = {
    getViewport: () => ({ height: pageHeight }),
    getTextContent: async () => ({
      items: [
        makeItem('年度', 60, 60), makeItem('2031年', 140, 60), makeItem('2032年', 220, 60),
        makeItem('保障金额', 60, 80), makeItem('12,000.00', 140, 80), makeItem('12,000.00', 220, 80),
        makeItem('未来养老年金明细', 60, 140),
        makeItem('年度', 60, 170), makeItem('2031年', 140, 170), makeItem('2055年', 220, 170),
        makeItem('保障金额', 60, 190), makeItem('8,000.00', 140, 190), makeItem('20,000.00', 220, 190),
        makeItem('未来满期保险金明细', 60, 260),
        makeItem('年度', 60, 290), makeItem('2055年', 140, 290),
        makeItem('保障金额', 60, 310), makeItem('500,000.00', 140, 310)
      ]
    })
  };

  const pages = [payPage, survPage1, survPage2];
  const mockDoc = { numPages: pages.length, getPage: async (n) => pages[n - 1] };

  const future = await engine.parse_future_annuity_maturity(mockDoc);
  assert.ok(future['未来关爱金/特别保险金明细']);
  assert.deepEqual(future['未来关爱金/特别保险金明细'].年度, ['2027年', '2029年']);
  assert.deepEqual(future['未来关爱金/特别保险金明细'].金额, [10000, 15000]);

  assert.ok(future['未来年金明细']);
  assert.deepEqual(future['未来年金明细'].年度, ['2028年', '2029年', '2030年', '2031年', '2032年', '2055年']);
  assert.deepEqual(future['未来年金明细'].金额, [12000, 12000, 12000, 20000, 12000, 20000]);

  assert.ok(future['未来满期保险金明细']);
  assert.deepEqual(future['未来满期保险金明细'].年度, ['2055年']);
  assert.deepEqual(future['未来满期保险金明细'].金额, [500000]);
});

test('Policy Review app.js renders early care/special金 and annuity payouts in chronological order', () => {
  const vm = require('node:vm');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');
  const makeFakeNode = (id = '') => ({
    id, innerHTML: '', textContent: '', style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, appendChild() {}, setAttribute() {}, getAttribute: () => null
  });
  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeFakeNode('body'),
    getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, createElement: () => makeFakeNode()
  };
  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);

  const html = sandbox.generateSurvivalResponsibilityHtml({
    '未来关爱金/特别保险金明细': { 年度: ['2027年'], 金额: [10000] },
    未来年金明细: { 年度: ['2028年', '2029年'], 金额: [12000, 12000] },
    未来满期保险金明细: { 年度: ['2055年'], 金额: [500000] }
  }, {}, '');

  assert.ok(html.includes('has-care'));
  assert.ok(html.includes('关爱金/特别金'));
  assert.ok(html.includes('关爱金 / 特别生存金给付'));
  const idx2027 = html.indexOf('2027年');
  const idx2028 = html.indexOf('2028年');
  const idx2055 = html.indexOf('2055年');
  assert.ok(idx2027 > -1 && idx2028 > idx2027 && idx2055 > idx2028, 'earliest payout year 2027 must render first');
});

test('POI engine computes config completeness (capped 100%, group 50%) and lifecycle timeline (premiums, payouts, stepping death coverage)', async () => {
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  const dims = {
    身故: { pure_amount: 500000, accident_amount: 1500000, amount: 500000, policies: ['P1'], group_policies: [] },
    疾病: { amount: 0, policies: [], group_policies: [] },
    医疗: { amount: 4000000, policies: ['P2'], group_policies: [] }, // 400% 超额但应封顶 100%，不能掩盖重疾缺失
    生存金: { amount: 0, policies: [], group_policies: [] },
    节税: { amount: 0, policies: [], group_policies: [{ 保单号: 'G1' }], status: '仅团体' },
  };
  const comp = engine.computeConfigCompleteness(dims, [], { death_wan: 100, accident_wan: 100, disease_wan: 20, medical_wan: 100, tax_yuan: 14400 });
  // 纯身故 0.5*20=10, 意外身故 1*10=10, 重疾 0*25=0, 医疗 1*25=25, 生存 0*10=0, 税优仅团险 0.5*10=5 => 50%
  assert.equal(comp.score, 50);
  assert.equal(comp.okCount, 2);
  assert.equal(comp.warnCount, 2);
  assert.equal(comp.badCount, 2);
  const taxItem = comp.items.find(i => i.key === 'tax');
  assert.equal(taxItem.groupOnly, true);
  assert.equal(taxItem.ratio, 0.5);

  // 时间轴：2026 起，定寿 100万 2036满期，终身重疾 30万（带身故），2026-2028 缴费 2万/年，2030起领年金1.5万，2040满期10万
  const tl = engine.buildLifecycleTimeline({
    currentYear: 2026,
    personal: [
      { 保单号: 'T1', 保险条款名称: '定期寿险A', 险种类别: '人寿-定期寿险', 生效日期: '2020-01-01', 满期日期: '2036-01-01', 基本保额: '1000000', 主附险: '主险', is_rider: false },
      { 保单号: 'C1', 保险条款名称: '终身重疾B', 险种类别: '健康-疾病保险', 生效日期: '2021-01-01', 满期日期: '终身', 保障责任: [{ 责任: '身故保险金', 金额: '300000' }], 主附险: '主险', is_rider: false },
    ],
    dims: { 身故: { pure_amount: 1300000, accident_amount: 1300000 } },
    annual: { years: [2026, 2027, 2028], values: [20000, 20000, 20000] },
    survivalDetail: {
      '未来关爱金/特别保险金明细': { 年度: ['2028年'], 金额: [5000] },
      未来年金明细: { 年度: ['2030年', '2031年'], 金额: [15000, 15000] },
      未来满期保险金明细: { 年度: ['2040年'], 金额: [100000] },
    },
  });
  assert.equal(tl.startYear, 2026);
  assert.equal(tl.pure_death_series[0], 1300000);
  const idx2036 = tl.years.indexOf(2036);
  const idx2037 = tl.years.indexOf(2037);
  assert.equal(tl.pure_death_series[idx2036], 1300000);
  assert.equal(tl.pure_death_series[idx2037], 300000, 'term life expiry after 2036 must step down to 300k');
  assert.equal(tl.milestones.lastPayYear, 2028);
  assert.equal(tl.milestones.firstPayoutYear, 2028);
  assert.equal(tl.milestones.peakMaturityYear, 2040);
  assert.equal(tl.milestones.deathDropYears[0].year, 2037);
});

test('Policy Review app.js renders completeness gauge + 6 bullet bars + family matrix and dual-track ECharts lifecycle option', () => {
  const vm = require('node:vm');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');
  const els = new Map();
  const makeFakeNode = (id = '') => ({
    id, innerHTML: '', textContent: '', style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, appendChild() {}, setAttribute() {}, getAttribute: () => null
  });
  for (const id of ['coverage-overview-container', 'ch-lifecycle', 'lifecycle-milestones-bar', 'lifecycle-footnote', 'lifecycle-member-tabs']) {
    els.set(id, makeFakeNode(id));
  }
  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeFakeNode('body'),
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: () => makeFakeNode()
  };
  let lastLifecycleOption = null;
  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    addEventListener() {}, removeEventListener() {},
    echarts: {
      init: () => ({
        setOption(opt) { lastLifecycleOption = opt; },
        resize() {},
        dispose() {}
      }),
      graphic: { LinearGradient: function () {} }
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state;', sandbox);

  const memberModel = {
    meta: { 客户姓名: '本人' },
    person: {
      name: '本人',
      personal: [],
      group: [],
      applicant: [],
      dimensions: {
        身故: { pure_amount: 500000, pure_text: '50万', accident_amount: 1500000, accident_text: '150万', amount: 500000, text: '50万', status: '可补充', policies: ['P1'], group_policies: [], source: [] },
        疾病: { amount: 500000, text: '50万', status: '已覆盖', policies: ['P2'], group_policies: [], source: [] },
        医疗: { amount: 2000000, text: '200万', status: '已覆盖', policies: ['P3'], group_policies: [], source: [] },
        生存金: { amount: 0, text: '0元', status: '缺失', policies: [], group_policies: [], source: [] },
        节税: { amount: 0, text: '0元', status: '缺失', policies: [], group_policies: [], source: [] }
      }
    },
    coverage_detail: {},
    coverage_summary: {},
    lifecycle_timeline: {
      startYear: 2026,
      endYear: 2055,
      years: Array.from({ length: 30 }, (_, i) => 2026 + i),
      premiums: Array.from({ length: 30 }, (_, i) => (i < 5 ? 20000 : 0)),
      premiumEstimatedFlags: new Array(30).fill(false),
      care_payouts: Array.from({ length: 30 }, (_, i) => (i === 2 ? 5000 : 0)),
      annuity_payouts: Array.from({ length: 30 }, (_, i) => (i >= 5 ? 12000 : 0)),
      maturity_payouts: Array.from({ length: 30 }, (_, i) => (i === 29 ? 300000 : 0)),
      pure_death_series: Array.from({ length: 30 }, (_, i) => (i < 15 ? 1000000 : 300000)),
      accident_death_series: Array.from({ length: 30 }, (_, i) => (i < 15 ? 2000000 : 300000)),
      milestones: { lastPayYear: 2030, firstPayoutYear: 2028, peakMaturityYear: 2055, peakMaturityAmt: 300000, deathDropYears: [{ year: 2041 }] },
      summary: { currentPureDeath: 1000000, currentAccDeath: 2000000 }
    }
  };

  sandbox.state.model = {
    ...memberModel,
    is_family: true,
    family_members: [{ name: '张三' }, { name: '李四' }],
    members_models: [memberModel, memberModel]
  };

  sandbox.renderCoverageOverview();
  const covHtml = els.get('coverage-overview-container').innerHTML;
  assert.ok(covHtml.includes('completeness-panel'));
  assert.ok(covHtml.includes('completeness-ring-svg'));
  assert.equal((covHtml.match(/class="bullet-row"/g) || []).length, 12); // 2 members * 6 bullet bars
  assert.ok(covHtml.includes('family-completeness-matrix'));

  sandbox.renderLifecycleTimeline();
  assert.ok(lastLifecycleOption);
  assert.equal(lastLifecycleOption.grid.length, 2, 'lifecycle chart must have dual grids');
  assert.equal(lastLifecycleOption.xAxis[1].data.length, 30);

  sandbox.setLifecycleRange('10');
  assert.equal(lastLifecycleOption.xAxis[1].data.length, 10, '10-year toggle must slice xAxis to 10 years');
});

test('Policy Review lifecycle timeline uses adaptive units and independent dual y-axes for large scale gaps', () => {
  const vm = require('node:vm');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');
  const els = new Map();
  const makeFakeNode = (id = '') => ({
    id, innerHTML: '', textContent: '', style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, appendChild() {}, setAttribute() {}, getAttribute: () => null
  });
  for (const id of ['ch-lifecycle', 'lifecycle-milestones-bar', 'lifecycle-footnote', 'lifecycle-member-tabs']) {
    els.set(id, makeFakeNode(id));
  }
  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeFakeNode('body'),
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: () => makeFakeNode()
  };
  let lastLifecycleOption = null;
  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    addEventListener() {}, removeEventListener() {},
    echarts: {
      init: () => ({
        setOption(opt) { lastLifecycleOption = opt; },
        resize() {},
        dispose() {}
      }),
      graphic: { LinearGradient: function () {} }
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state;', sandbox);

  // 1. Scale helper checks including >= 1亿
  assert.equal(sandbox.chooseLifecycleScale(125000000).unit, '亿');
  assert.equal(sandbox.chooseLifecycleScale(125000000).divisor, 1e8);
  assert.equal(sandbox.chooseLifecycleScale(25000000).unit, '千万');
  assert.equal(sandbox.chooseLifecycleScale(25000000).divisor, 1e7);
  assert.equal(sandbox.chooseLifecycleScale(500000).unit, '万');
  assert.equal(sandbox.chooseLifecycleScale(500000).divisor, 1e4);
  assert.equal(sandbox.chooseLifecycleScale(5000).unit, '元');
  assert.equal(sandbox.chooseLifecycleScale(5000).divisor, 1);
  assert.equal(sandbox.fmtCompShortAmt(125000000), '1.25亿');

  // 2. Large cashflow gap (20k pay vs 300k maturity) + large death gap (500k pure vs 25M accident)
  sandbox.state.model = {
    meta: { 客户姓名: '张三' },
    person: { name: '张三', personal: [], group: [], applicant: [], dimensions: {} },
    lifecycle_timeline: {
      startYear: 2026,
      endYear: 2035,
      years: Array.from({ length: 10 }, (_, i) => 2026 + i),
      premiums: Array.from({ length: 10 }, (_, i) => (i < 5 ? 20000 : 0)),
      premiumEstimatedFlags: new Array(10).fill(false),
      care_payouts: Array.from({ length: 10 }, (_, i) => (i === 1 ? 5000 : 0)),
      annuity_payouts: Array.from({ length: 10 }, () => 0),
      maturity_payouts: Array.from({ length: 10 }, (_, i) => (i === 9 ? 300000 : 0)),
      pure_death_series: Array.from({ length: 10 }, () => 500000),
      cash_value_series: Array.from({ length: 10 }, (_, i) => (i < 9 ? 150000 : 0)),
      paid_base: 40000,
      accident_death_series: Array.from({ length: 10 }, () => 25000000),
      milestones: {},
      summary: { currentPureDeath: 500000, currentAccDeath: 25000000 }
    }
  };
  sandbox.renderLifecycleTimeline();

  assert.equal(lastLifecycleOption.series.some(s => /身故身价/.test(s.name)), false, 'lifecycle chart must not render death coverage series');
  assert.equal(lastLifecycleOption.legend.data.some(n => /身故身价/.test(n)), false, 'legend must not include death coverage');

  // 上轨统一纵轴：保险总利益 / 生存总利益 / 累计收益 / 累计缴费
  assert.equal(lastLifecycleOption.yAxis[0].name, '总利益/累计(万)');
  assert.equal(lastLifecycleOption.yAxis[1].name, '领取(万)');
  assert.equal(lastLifecycleOption.yAxis[1].min, -lastLifecycleOption.yAxis[1].max, 'left cash axis must align zero at midpoint');
  const cashRightAxis = lastLifecycleOption.yAxis.find(a => a.gridIndex === 1 && a.position === 'right');
  assert.ok(cashRightAxis && cashRightAxis.name === '缴费(万)', 'grid 1 must split premiums onto right axis');
  assert.equal(cashRightAxis.min, -cashRightAxis.max, 'right cash axis must align zero at midpoint');

  const insTotalSeries = lastLifecycleOption.series.find(s => s.name === '保险总利益');
  const survTotalSeries = lastLifecycleOption.series.find(s => s.name === '生存总利益');
  const cumPayoutSeries = lastLifecycleOption.series.find(s => s.name === '累计收益');
  const cumPaySeries = lastLifecycleOption.series.find(s => s.name === '累计缴费');
  assert.ok(insTotalSeries && insTotalSeries.type === 'line', '保险总利益 must be a line series');
  assert.ok(survTotalSeries && survTotalSeries.type === 'line' && survTotalSeries.areaStyle, '生存总利益 must be an area line series');
  assert.ok(cumPayoutSeries && cumPayoutSeries.type === 'line' && cumPayoutSeries.areaStyle, '累计收益 must be an area line series');
  assert.ok(cumPaySeries && cumPaySeries.type === 'line' && cumPaySeries.areaStyle, '累计缴费 must be an area line series');

  // paid_base = 4万, 5 years * 2万 = 14万
  assert.equal(cumPaySeries.data[4], 14, 'paid_base 4万 + 5 years * 2万 = 14万');
  assert.equal(cumPaySeries.data[9], 14, 'cumulative pay stays 14万 after pay period');
  assert.equal(cumPayoutSeries.data[1], 0.5, 'year 1 care 5k = 0.5万 cumulative payout');
  assert.equal(cumPayoutSeries.data[9], 30.5, 'total cumulative payout = 30.5万');
  // 生存总利益 = 累计领取 + 当年现金价值
  assert.equal(survTotalSeries.data[1], 15.5, '0.5万 + 15万 cash value = 15.5万');
  assert.equal(survTotalSeries.data[9], 30.5, '30.5万 + 0 cash value = 30.5万');
  // 保险总利益 = 累计领取 + 当年纯身故
  assert.equal(insTotalSeries.data[1], 50.5, '0.5万 + 50万 pure death = 50.5万');
  assert.equal(insTotalSeries.data[9], 80.5, '30.5万 + 50万 pure death = 80.5万');

  const paySeries = lastLifecycleOption.series.find(s => s.name === '年度缴费');
  const careSeries = lastLifecycleOption.series.find(s => s.name === '关爱/特别金');
  assert.equal(paySeries.yAxisIndex, lastLifecycleOption.yAxis.indexOf(cashRightAxis));
  assert.equal(paySeries.barMinHeight, 3);
  assert.equal(paySeries.data[6], null, 'zero bars must encode as null');
  assert.equal(careSeries.barMinHeight, 3);

  const tipHtml = lastLifecycleOption.tooltip.formatter([{ dataIndex: 1 }]);
  assert.ok(tipHtml.includes('保险总利益（领取+身故）') && tipHtml.includes('50.5 万元'));
  assert.ok(tipHtml.includes('生存总利益（领取+现价）') && tipHtml.includes('15.5 万元'));
  assert.ok(tipHtml.includes('累计收益') && tipHtml.includes('累计缴费') && tipHtml.includes('5,000 元'));
  const footnoteHtml = els.get('lifecycle-footnote').innerHTML;
  assert.ok(footnoteHtml.includes('年度收支区左右纵轴独立刻度'));
  assert.ok(footnoteHtml.includes('生存总利益（累计领取+现价）') && footnoteHtml.includes('保险总利益（累计领取+身故保额）'));

  // 3. Close cashflow ratio (20k pay vs 25k annuity) keeps single shared lower yAxis and single shared upper yAxis
  sandbox.state.model.lifecycle_timeline.care_payouts = new Array(10).fill(0);
  sandbox.state.model.lifecycle_timeline.maturity_payouts = new Array(10).fill(0);
  sandbox.state.model.lifecycle_timeline.annuity_payouts = Array.from({ length: 10 }, (_, i) => (i >= 5 ? 25000 : 0));
  sandbox.renderLifecycleTimeline();
  assert.equal(lastLifecycleOption.yAxis.length, 2, 'close ratios must keep single yAxis per grid');
  assert.equal(lastLifecycleOption.yAxis[0].name, '总利益/累计(万)');
  assert.equal(lastLifecycleOption.yAxis[1].name, '收支(万)');

  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  assert.ok(indexHtml.includes('<span class="lifecycle-sub-tag">年度收支 · 累计收益 · 生存总利益 · 保险总利益</span>'));
});

test('Policy Review Bento Grid, side-by-side survival/payment layout, and 产品名 ellipsis column', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  // 1. HTML & CSS structure: Bento Grid & side-by-side survival + payment
  assert.ok(indexHtml.includes('.bento-coverage-grid {'), 'index.html must style .bento-coverage-grid');
  assert.ok(indexHtml.includes('class="survival-payment-row"'), 'index.html must place survival and payment side-by-side');
  assert.ok(indexHtml.includes('id="survival-responsibility-container"'), 'index.html must have survival-responsibility-container');
  assert.ok(indexHtml.includes('id="block-payment-plans"'), 'index.html must have block-payment-plans');

  // Unified Bento card styles without thick accent borders
  assert.equal(appJs.includes('📊 保障额度 · 🏥 医疗责任'), false, 'section title must not include 🏥 医疗责任');
  const medCardMatch = indexHtml.match(/\.med-cat-card\s*\{[\s\S]*?\}/);
  assert.ok(medCardMatch, 'index.html must define .med-cat-card');
  assert.ok(medCardMatch[0].includes('border: 1px solid var(--line);'), '.med-cat-card must use 1px solid var(--line)');
  assert.ok(medCardMatch[0].includes('border-radius: 10px;'), '.med-cat-card must use border-radius: 10px');
  assert.ok(medCardMatch[0].includes('padding: 10px 12px;'), '.med-cat-card must use padding: 10px 12px');

  const medVariantMatches = indexHtml.match(/\.med-cat-card\.cat-(?:general|accident|other)\s*\{[\s\S]*?\}/g) || [];
  assert.equal(medVariantMatches.length, 3, 'all 3 .med-cat-card category variants must be defined');
  for (const rule of medVariantMatches) {
    assert.equal(rule.includes('border-left: 3.5px'), false, 'medical card must not use thick border-left');
  }

  const dimMatches = indexHtml.match(/\.dim(?:\.(?:ok|warn|bad))?\s*\{[\s\S]*?\}/g) || [];
  assert.ok(dimMatches.length >= 4, 'dim and dim status rules must be defined');
  for (const rule of dimMatches) {
    assert.equal(rule.includes('border-top: 3.5px'), false, 'dim card must not use thick border-top: 3.5px');
    assert.equal(rule.includes('border-top: 4px'), false, 'dim card must not use thick border-top: 4px');
  }
  const bentoDimTopMatch = indexHtml.match(/\.bento-coverage-grid\s+\.dim\[data-dim="身故"\][\s\S]*?\{[\s\S]*?\}/);
  assert.ok(bentoDimTopMatch && bentoDimTopMatch[0].includes('grid-column: span 3'), '4 non-medical dim cards must use grid-column: span 3');
  const bentoGridCssMatch = indexHtml.match(/\.bento-coverage-grid\s*\{[\s\S]*?\}/);
  assert.ok(bentoGridCssMatch && bentoGridCssMatch[0].includes('align-content: stretch;'), '.bento-coverage-grid must stretch rows to align bottom spacing');
  assert.equal(bentoGridCssMatch[0].includes('align-content: start;'), false, '.bento-coverage-grid must not use align-content: start');
  assert.ok(indexHtml.includes('.coverage-dim-subblock .pyramid-wrapper'), 'index.html must stretch .coverage-dim-subblock .pyramid-wrapper symmetrically');

  const nameTextCss = indexHtml.match(/\.policy-name-cell\s+\.policy-list-name-text\s*\{[\s\S]*?\}/);
  assert.ok(nameTextCss, 'index.html must define .policy-name-cell .policy-list-name-text');
  assert.ok(nameTextCss[0].includes('text-overflow: ellipsis'));
  assert.ok(nameTextCss[0].includes('white-space: nowrap'));
  assert.ok(nameTextCss[0].includes('overflow: hidden'));

  // 2. Runtime rendering checks
  const vm = require('node:vm');
  const els = new Map();
  const makeFakeNode = (id = '') => ({
    id,
    innerHTML: '',
    textContent: '',
    style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    appendChild() {},
    setAttribute() {},
    getAttribute: () => null
  });
  for (const id of ['coverage-overview-container', 'survival-responsibility-container', 'survival-summary-badges', 'tbl-list']) {
    els.set(id, makeFakeNode(id));
  }
  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeFakeNode('body'),
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: () => makeFakeNode()
  };
  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    addEventListener() {},
    window: { location: { href: 'http://localhost/' }, addEventListener() {} },
    echarts: { init: () => ({ setOption() {}, resize() {}, on() {} }) }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appJs, sandbox);
  vm.runInContext('globalThis.state = state;', sandbox);

  sandbox.state.model = {
    meta: { 客户姓名: '张三' },
    person: {
      name: '张三',
      personal: [
        { 保单号: 'P1', 公司: '友邦人寿', 保险条款名称: '友邦友如意顺心佳重大疾病保险超长产品名称测试截断效果', 险种类别: '健康-疾病保险', 团个: '个人', 被保人: '本人', 主附险: '主险', 已交保费: '10000', 待交保费: '190000' }
      ],
      group: [],
      applicant: [],
      dimensions: {
        身故: { status: '已覆盖', text: '100万', pure_text: '100万', accident_text: '100万', policies: ['P1'], source: [{ 名称: '友邦定寿', 公司: '友邦人寿', 金额: 1000000 }] },
        疾病: { status: '已覆盖', text: '50万', policies: ['P1'], source: [{ 名称: '友邦重疾', 公司: '友邦人寿', 金额: 500000 }] }
      }
    },
    coverage_summary: { 医疗责任: { 金额: '2000000.00' }, 生存金责任: {} },
    coverage_detail: {
      医疗责任: {
        '一般住院医疗': { 金额: '2000000.00', 三级: {} },
        '意外医疗': { 金额: '20000.00', 三级: {} }
      },
      生存金责任: {
        '年金': { 金额: '10000.00' },
        '未来年金明细': { 年度: ['2035'], 金额: [10000] }
      }
    }
  };

  sandbox.renderCoverageOverview();
  const overviewHtml = els.get('coverage-overview-container').innerHTML;
  assert.ok(overviewHtml.includes('<span class="sub-title">📊 保障额度</span>'), 'coverage overview title must be 📊 保障额度');
  assert.equal(overviewHtml.includes('保障额度 · 🏥 医疗责任'), false, 'coverage overview title must not contain 🏥 医疗责任');
  assert.ok(overviewHtml.includes('class="bento-coverage-grid"'), 'coverage overview must render Bento Grid');
  assert.equal(overviewHtml.includes('data-dim="医疗"'), false, 'standalone medical dim card must be removed');
  assert.ok(overviewHtml.includes('class="med-cat-card cat-general"') && overviewHtml.includes('一般医疗'), 'Bento Grid must include 一般医疗');
  assert.ok(overviewHtml.includes('class="med-cat-card cat-accident"') && overviewHtml.includes('意外医疗'), 'Bento Grid must include 意外医疗 when explicit accident medical exists');
  assert.ok(overviewHtml.includes('class="med-cat-card cat-critical"') && overviewHtml.includes('重疾医疗'), 'Bento Grid must include 重疾医疗');

  // 标准银保信医疗结构（无独立意外医疗项）应渲染一般医疗/重疾医疗/恶性肿瘤医疗，不误显暂无意外医疗
  sandbox.state.model.coverage_detail['医疗责任'] = {
    '一般医疗-费用补偿': { 金额: '8002000.00', 三级: { '一般医疗-住院': '8000000.00' } },
    '重大疾病医疗-费用补偿': { 金额: '0.00', 三级: {} },
    '恶性肿瘤医疗-费用补偿': { 金额: '0.00', 三级: {} }
  };
  sandbox.renderCoverageOverview();
  const stdHtml = els.get('coverage-overview-container').innerHTML;
  assert.ok(stdHtml.includes('class="med-cat-card cat-general"') && stdHtml.includes('含疾病及意外一般医疗'));
  assert.ok(stdHtml.includes('<span class="med-item-title" title="一般医疗-费用补偿">费用补偿</span>'), 'general medical card should strip 一般医疗- prefix');
  assert.equal(stdHtml.includes('>一般医疗-费用补偿<'), false, 'general medical card item title should not repeat 一般医疗-');
  assert.ok(stdHtml.includes('class="med-cat-card cat-critical"') && stdHtml.includes('重疾医疗'));
  assert.ok(stdHtml.includes('class="med-cat-card cat-cancer"') && stdHtml.includes('恶性肿瘤医疗'));
  assert.equal(stdHtml.includes('暂无在案意外医疗责任'), false);

  // 各医疗分类卡片均省略与所属分类重复的前缀，同时保留完整 title 提示及边界情况兜底
  sandbox.state.model.coverage_detail['医疗责任'] = {
    '一般医疗': { 金额: '1000000.00', 三级: {} },
    '重大疾病医疗-费用补偿': { 金额: '2000000.00', 三级: {} },
    '特定疾病医疗-费用补偿': { 金额: '500000.00', 三级: {} },
    '恶性肿瘤医疗-费用补偿': { 金额: '3000000.00', 三级: {} },
    '意外医疗-费用补偿': { 金额: '20000.00', 三级: {} }
  };
  sandbox.renderCoverageOverview();
  const prefixHtml = els.get('coverage-overview-container').innerHTML;
  assert.ok(prefixHtml.includes('<span class="med-item-title">一般医疗</span>'), 'standalone 一般医疗 must fall back to 一般医疗');
  assert.ok(prefixHtml.includes('<span class="med-item-title" title="重大疾病医疗-费用补偿">费用补偿</span>'), 'critical medical card should strip 重大疾病医疗- prefix');
  assert.ok(prefixHtml.includes('<span class="med-item-title">特定疾病医疗-费用补偿</span>'), 'specific disease item in critical card must preserve full title');
  assert.ok(prefixHtml.includes('<span class="med-item-title" title="恶性肿瘤医疗-费用补偿">费用补偿</span>'), 'cancer medical card should strip 恶性肿瘤医疗- prefix');
  assert.ok(prefixHtml.includes('<span class="med-item-title" title="意外医疗-费用补偿">费用补偿</span>'), 'accident medical card should strip 意外医疗- prefix');
  assert.equal(overviewHtml.includes('class="dim-products-list"'), false, 'coverage quota cards must not show product list details');
  assert.equal(overviewHtml.includes('class="dim-detail-adv"'), false, 'coverage quota cards must not show advice detail text');
  assert.equal(overviewHtml.includes('💰 生存责任'), false, 'survival responsibility must be moved out of coverage overview');

  sandbox.renderSurvivalResponsibility(sandbox.state.model.coverage_detail['生存金责任'], sandbox.state.model.coverage_summary['生存金责任']);
  assert.ok(els.get('survival-responsibility-container').innerHTML.includes('2035'), 'survival container must render timeline');
  assert.ok(els.get('survival-summary-badges').innerHTML.includes('年金'), 'survival summary badges must render');

  sandbox.renderPolicyListTable();
  const tblHtml = els.get('tbl-list').innerHTML;
  assert.ok(tblHtml.includes('<th>产品名</th>'), 'policy list header must use 产品名');
  assert.equal(tblHtml.includes('<th>保险条款</th>'), false, 'policy list header must not use 保险条款');
  assert.ok(tblHtml.includes('class="policy-list-name-text"'), 'policy list name cell must use ellipsis class');
  assert.ok(appJs.includes("{ id: 'name', name: '产品名'"), 'POLICY_COLUMNS must rename name column to 产品名');
});

test('Default accidental death benchmark is 200万 (2,000,000) across engine and completeness gauge', async () => {
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  const comp150 = engine.computeConfigCompleteness({
    身故: { pure_amount: 1000000, accident_amount: 1500000, amount: 1000000, policies: ['P1'], group_policies: [] },
    疾病: { amount: 300000, policies: ['P2'], group_policies: [] },
    医疗: { amount: 2000000, policies: ['P3'], group_policies: [] },
    生存金: { amount: 0, policies: [], group_policies: [] },
    节税: { amount: 0, policies: [], group_policies: [] }
  }, []);
  const acc150 = comp150.items.find(i => i.key === 'accident_death');
  assert.equal(acc150.target, 2000000);
  assert.equal(acc150.status, 'warn');
  assert.equal(acc150.gap, 500000);

  const comp200 = engine.computeConfigCompleteness({
    身故: { pure_amount: 1000000, accident_amount: 2000000, amount: 1000000, policies: ['P1'], group_policies: [] }
  }, []);
  const acc200 = comp200.items.find(i => i.key === 'accident_death');
  assert.equal(acc200.target, 2000000);
  assert.equal(acc200.status, 'ok');
  assert.equal(acc200.gap, 0);
});

test('Policy Review omits applicant waiver diagnosis and removes six-dim health radar module', async () => {
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  const raw = {
    meta: { 客户姓名: '测试投保人', 生成日期: '2026-12-13' },
    overview: {},
    insured_policies: [
      { 团个: '个人', 公司: '友邦人寿', 险种类别: '健康-疾病保险', 保险条款名称: '友邦重疾主险', 保单号: 'M01', 主附险: '主险' }
    ],
    applicant_policies: [
      { 团个: '个人', 公司: '友邦人寿', 险种类别: '健康-疾病保险', 保险条款名称: '少儿重疾主险', 保单号: 'F01', 被保人: '子女', 主附险: '主险' }
    ],
    coverage_summary: {},
    monthly: [],
    annual: {},
    policy_details: [],
    family_list: {},
    coverage_detail: {},
    future_detail: {}
  };

  const model = engine.build(raw);
  assert.equal((model.insights || []).some(it => it.id === 'fill-family-waiver' || /投保人豁免/.test(`${it.title}${it.desc}${it.guide?.action || ''}`)), false, 'must not diagnose 投保人豁免');
  assert.deepEqual(model.evaluation_summary.missing_waiver_policies, []);

  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');
  assert.equal(indexHtml.includes('id="card-health-radar"'), false);
  assert.equal(indexHtml.includes('id="ch-radar"'), false);
  assert.equal(indexHtml.includes('六维保障健康度评估'), false);
  assert.equal(appJs.includes('function renderHealthRadar'), false);
});

test('POI parse_future_annuity_maturity ignores earlier 保障责任汇总, parses multi-page annuity across chart pages, and normalizes CJK radicals & footnotes', async () => {
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  assert.equal(engine.normalizeCjkRadicals('特殊⻔诊 营运⻋辆 众⺠保 账戶'), '特殊门诊 营运车辆 众民保 账户');

  const pageHeight = 800;
  const makeItem = (str, x, yTop) => ({
    str,
    width: str.length * 8,
    height: 10,
    transform: [1, 0, 0, 1, x, pageHeight - yTop - 10]
  });

  // Page 1: 保障责任汇总（含 生存金责任 与 保障责任-二级，必须被跳过）
  const summaryPage = {
    getViewport: () => ({ height: pageHeight }),
    getTextContent: async () => ({
      items: [
        makeItem('保障责任汇总', 60, 30),
        makeItem('保障责任-一级', 60, 60),
        makeItem('保障责任-二级', 260, 60),
        makeItem('生存金责任', 60, 200),
        makeItem('年金', 260, 200),
        makeItem('100,000.00', 400, 200)
      ]
    })
  };

  // Page 2: 附录一 保单详情（过去会触发 break）
  const detailPage = {
    getViewport: () => ({ height: pageHeight }),
    getTextContent: async () => ({
      items: [
        makeItem('附录一 保单详情', 60, 30),
        makeItem('保单号：P000**1234', 60, 60)
      ]
    })
  };

  // Page 3: 附录三 生存金责任 + 未来年金明细（含 ⻔/⻋ 偏旁与表注污染测试）
  const survIntroPage = {
    getViewport: () => ({ height: pageHeight }),
    getTextContent: async () => ({
      items: [
        makeItem('生存金责任', 60, 30),
        makeItem('保障责任-二级', 60, 60),
        makeItem('保障金额-二级', 180, 60),
        makeItem('保障责任-三级', 300, 60),
        makeItem('保障金额-三级', 420, 60),
        makeItem('年金', 60, 100),
        makeItem('100,000.00', 180, 100),
        makeItem('普通年金', 300, 100),
        makeItem('100,000.00', 420, 100),
        makeItem('关爱金/特别保险金', 60, 130),
        makeItem('0.00', 180, 130),
        makeItem('<保障金额-二级>如显示“0.00”,指您可解读的保险条款未覆盖该项责任。', 60, 152),
        makeItem('未来年金明细', 60, 300),
        makeItem('年度', 60, 330),
        makeItem('2026年', 140, 330),
        makeItem('2027年', 220, 330),
        makeItem('保障金额', 60, 355),
        makeItem('13.06', 140, 355),
        makeItem('24,000.00', 220, 355)
      ]
    })
  };

  // Page 4: 跨页续表
  const survContPage = {
    getViewport: () => ({ height: pageHeight }),
    getTextContent: async () => ({
      items: [
        makeItem('年度', 60, 80),
        makeItem('2028年', 140, 80),
        makeItem('保障金额', 60, 105),
        makeItem('24,000.00', 140, 105)
      ]
    })
  };

  // Page 5: 纯图表过渡页（无表格行，不应提前 break）
  const chartOnlyPage = {
    getViewport: () => ({ height: pageHeight }),
    getTextContent: async () => ({
      items: [
        makeItem('未来保障趋势图', 60, 60)
      ]
    })
  };

  // Page 6: 未来满期保险金明细
  const maturityPage = {
    getViewport: () => ({ height: pageHeight }),
    getTextContent: async () => ({
      items: [
        makeItem('未来满期保险金明细', 60, 200),
        makeItem('年度', 60, 230),
        makeItem('2034年', 140, 230),
        makeItem('保障金额', 60, 255),
        makeItem('73,660.00', 140, 255)
      ]
    })
  };

  const pages = [summaryPage, detailPage, survIntroPage, survContPage, chartOnlyPage, maturityPage];
  const mockDoc = {
    numPages: pages.length,
    getPage: async (n) => pages[n - 1]
  };

  const future = await engine.parse_future_annuity_maturity(mockDoc);
  assert.deepEqual(future['未来年金明细']?.年度, ['2026年', '2027年', '2028年']);
  assert.deepEqual(future['未来年金明细']?.金额, [13.06, 24000, 24000]);
  assert.deepEqual(future['未来满期保险金明细']?.年度, ['2034年']);
  assert.deepEqual(future['未来满期保险金明细']?.金额, [73660]);

  const covDoc = {
    numPages: 1,
    getPage: async () => ({
      getViewport: () => ({ height: pageHeight }),
      getTextContent: async () => ({
        items: [
          makeItem('保障责任精读', 60, 20),
          makeItem('生存金责任', 60, 40),
          makeItem('保障责任-二级', 60, 60),
          makeItem('保障金额-二级', 180, 60),
          makeItem('保障责任-三级', 300, 60),
          makeItem('保障金额-三级', 420, 60),
          makeItem('关爱金/特别保险金', 60, 100),
          makeItem('0.00', 180, 100),
          makeItem('<保障金额-二级>如显示“0.00”,指您可解读的保险条款未覆盖该项责任。', 60, 122)
        ]
      })
    })
  };
  const covDetail = await engine.parse_coverage_detail(covDoc);
  assert.equal(covDetail['生存金责任']['关爱金/特别保险金']['金额'], '0.00');
});

test('Policy Review completeness bullet bars align benchmark line at left 1/3 with proportional widths and green compliant fills', () => {
  const vm = require('node:vm');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  assert.ok(indexHtml.includes('grid-template-columns: 76px minmax(120px, 1fr) auto;'), '.bullet-list must share a unified 3-column grid so tracks align vertically');
  assert.ok(indexHtml.includes('.bullet-row {\n      display: contents;'), '.bullet-row must use display: contents on desktop');
  assert.ok(indexHtml.includes('left: 33.3333%;'), '.bullet-target-mark must sit at left 1/3');
  assert.ok(indexHtml.includes('top: 1px;') && indexHtml.includes('bottom: 1px;') && indexHtml.includes('width: 1.5px;') && indexHtml.includes('rgba(71, 85, 105, 0.42)'), '.bullet-target-mark must be a subtle contained hairline inside the track');
  assert.ok(indexHtml.includes('.bullet-fill.ok { background: var(--gap-ok, #10B981); }'), 'compliant bullet fill must be green');

  const els = new Map();
  const makeFakeNode = (id = '') => ({
    id, innerHTML: '', textContent: '', style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, appendChild() {}, setAttribute() {}, getAttribute: () => null
  });
  els.set('coverage-overview-container', makeFakeNode('coverage-overview-container'));
  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeFakeNode('body'),
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, createElement: () => makeFakeNode()
  };
  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state;', sandbox);

  sandbox.state.model = {
    meta: { 客户姓名: '王道含' },
    is_family: false,
    person: {
      name: '王道含',
      personal: [{ 保单号: 'P1', 公司: '友邦人寿', 保险条款名称: '友邦重疾', 险种类别: '健康-疾病保险', 团个: '个人', 被保人: '本人', 主附险: '主险' }],
      group: [],
      applicant: [],
      dimensions: {
        身故: { pure_amount: 2620000, pure_text: '262万', accident_amount: 7700000, accident_text: '770万', amount: 2620000, text: '262万', policies: ['P1'], group_policies: [] },
        疾病: { amount: 450000, text: '45万', policies: ['P1'], group_policies: [] },
        医疗: { amount: 8000000, text: '800万', policies: ['P1'], group_policies: [] },
        生存金: { amount: 100000, text: '10万', policies: ['P1'], group_policies: [] },
        节税: { amount: 7200, text: '7200元', policies: ['P1'], group_policies: [] }
      }
    },
    coverage_detail: {},
    coverage_summary: {},
    financials: { 现金价值合计: 100000 }
  };

  sandbox.renderCoverageOverview();
  const html = els.get('coverage-overview-container').innerHTML;

  // All 6 rows must render the aligned benchmark mark
  assert.equal((html.match(/class="bullet-target-mark"/g) || []).length, 6);

  // pure_death: 262万 / 100万 = 2.62 => 87.33% width, ok (green)
  assert.ok(html.includes('data-comp-key="pure_death"'));
  assert.ok(html.includes('bullet-fill ok" style="width:87.33%;"'));

  // accident_death: 770万 / 200万 = 3.85 => capped at 100% width, ok (green)
  assert.ok(html.includes('bullet-fill ok" style="width:100%;"'));

  // disease: 45万 / 30万 = 1.5 => 50% width, ok (green)
  assert.ok(html.includes('bullet-fill ok" style="width:50%;"'));

  // survival: ratio 1 => 33.33% width (flush with left 1/3 line), ok (green)
  assert.ok(html.includes('bullet-fill ok" style="width:33.33%;"'));

  // tax: 7200 / 14400 = 0.5 => 16.67% width, warn (amber)
  assert.ok(html.includes('bullet-fill warn" style="width:16.67%;"'));
});

test('Policy Review detail modal omits holistic banner, separates policies into tabs, and structures core coverage', () => {
  const vm = require('node:vm');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  assert.equal(indexHtml.includes('.dimension-holistic-banner'), false, 'index.html must remove .dimension-holistic-banner');
  assert.ok(indexHtml.includes('.policy-detail-tabs'), 'index.html must define .policy-detail-tabs');
  assert.ok(indexHtml.includes('.core-duty-grid'), 'index.html must define .core-duty-grid');
  assert.equal(/\sonclick\s*=/.test(indexHtml), false, 'index.html must not contain inline onclick handlers');

  const makeClassList = (initial = []) => {
    const set = new Set(initial);
    return {
      add: (...cls) => cls.forEach(c => set.add(c)),
      remove: (...cls) => cls.forEach(c => set.delete(c)),
      contains: (c) => set.has(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (set.has(c)) { set.delete(c); return false; }
          set.add(c); return true;
        }
        if (force) set.add(c); else set.delete(c);
        return !!force;
      }
    };
  };

  const tabNodes = [];
  const panelNodes = [];
  const rowNodes = [];

  const makeFakeNode = (id = '') => {
    const node = {
      id,
      innerHTML: '',
      textContent: '',
      style: {},
      classList: makeClassList(),
      querySelector: () => null,
      querySelectorAll: (selector) => {
        if (id === 'modalBody') {
          if (selector === '.policy-detail-tab-btn') return tabNodes;
          if (selector === '.policy-detail-panel') return panelNodes;
          if (selector === '.policy-modal-row') return rowNodes;
        }
        return [];
      },
      addEventListener() {},
      appendChild() {},
      setAttribute() {},
      getAttribute: () => null
    };
    return node;
  };

  const els = new Map();
  for (const id of ['policyModal', 'modalTitle', 'modalBody']) {
    els.set(id, makeFakeNode(id));
  }

  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeFakeNode('body'),
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: () => makeFakeNode()
  };

  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state;', sandbox);

  assert.equal(typeof sandbox.generateDimensionHolisticAnalysis, 'undefined', 'generateDimensionHolisticAnalysis must be removed');
  assert.equal(typeof sandbox.toggleSinglePolicyDetailCard, 'undefined', 'toggleSinglePolicyDetailCard must be removed');
  assert.equal(typeof sandbox.toggleAllPolicyDetailCards, 'undefined', 'toggleAllPolicyDetailCards must be removed');
  assert.equal(typeof sandbox.switchPolicyDetailTab, 'function', 'switchPolicyDetailTab must be exposed');

  sandbox.state.model = {
    meta: { 客户姓名: '王道含' },
    is_family: false,
    person: {
      name: '王道含',
      personal: [
        {
          保单号: 'P-MULTI',
          公司: '友邦人寿',
          保险条款名称: '友邦传世重疾',
          险种类别: '健康-疾病保险',
          身故受益人: '法定',
          团个: '个人',
          生效日期: '2022-01-01',
          满期日期: '终身',
          主附险: '主险',
          保障责任: [
            { 序号: '01', 责任: '重大疾病保险金', 金额: '300,000.00' },
            { 序号: '02', 责任: '轻症疾病保险金', 金额: '90,000.00' },
            { 序号: '03', 责任: '特定医疗津贴', 金额: '5,000.00' },
            { 序号: '04', 责任: '阶段给付保险金', 金额: '100,000.00-300,000.00*' },
            { 序号: '05', 责任: '被保人轻症豁免保费', 金额: '-' }
          ],
          详情: {
            保障项: [
              {
                主附险: '主险',
                条款名称: '友邦传世重疾',
                保障责任: [
                  { 序号: '01', 责任: '重大疾病保险金', 金额: '300,000.00' },
                  { 序号: '02', 责任: '轻症疾病保险金', 金额: '90,000.00' }
                ]
              },
              {
                主附险: '附加险',
                条款名称: '附加重疾豁免',
                保障责任: [
                  { 序号: '01', 责任: '被保人轻症豁免保费', 金额: '-' }
                ]
              }
            ]
          }
        },
        {
          保单号: 'P-SINGLE',
          公司: '平安人寿',
          保险条款名称: '平安福重疾',
          险种类别: '健康-疾病保险',
          身故受益人: '配偶 100%',
          团个: '个人',
          生效日期: '2023-05-01',
          满期日期: '终身',
          主附险: '主险',
          保障责任: [
            { 序号: '01', 责任: '重大疾病保险金', 金额: '200,000.00' }
          ]
        },
        {
          保单号: 'P-EMPTY',
          公司: '泰康人寿',
          保险条款名称: '团体补充重疾',
          险种类别: '健康-疾病保险',
          身故受益人: '',
          团个: '团体',
          生效日期: '2024-01-01',
          满期日期: '2025-01-01',
          主附险: '主险',
          保障责任: []
        }
      ],
      group: [],
      applicant: []
    },
    coverage_detail: {},
    coverage_summary: {}
  };

  sandbox.openPolicyDetailModal('重疾/疾病');
  assert.equal(els.get('modalTitle').textContent, '【重疾/疾病】包含保单详情（共 3 件）');

  const html = els.get('modalBody').innerHTML;
  // 去掉保障全景与折叠按钮
  assert.equal(html.includes('保障全景'), false, 'modal must not render 保障全景');
  assert.equal(html.includes('dimension-holistic-banner'), false, 'modal must not render dimension-holistic-banner');
  assert.equal(html.includes('toggleAllPolicyDetailCards'), false, 'modal must not render toggleAllPolicyDetailCards');

  // 单品透视按保单分 Tab 页
  assert.equal((html.match(/role="tab"/g) || []).length, 3, 'should render 3 policy tabs');
  assert.equal((html.match(/role="tabpanel"/g) || []).length, 3, 'should render 3 policy tab panels');
  assert.ok(html.includes('id="policy-detail-tab-0"'));
  assert.ok(html.includes('id="policy-detail-tab-1"'));
  assert.ok(html.includes('id="policy-detail-tab-2"'));
  assert.ok(html.includes('class="policy-detail-tab-btn active"'));
  assert.ok(html.includes('id="policy-detail-panel-0"'));
  assert.ok(html.includes('id="policy-detail-panel-1"') && html.includes('style="display:none;"'));

  // 结构化核心责任与金额格式化
  assert.ok(html.includes('class="core-coverage-box"'));
  assert.ok(html.includes('class="core-duty-group-head"'), 'multi-item policy should render group headers');
  assert.ok(html.includes('30 万元'));
  assert.ok(html.includes('9 万元'));
  assert.ok(html.includes('按合同约定'));
  assert.ok(html.includes('class="core-duty-grid is-single"'), 'single-duty policy should use is-single grid');
  assert.ok(html.includes('保单报告未列出逐项责任明细'), 'empty-duty policy should show fallback description');

  // 测试直接格式化的辅助函数
  assert.equal(sandbox.formatCoreDutyAmount('5,000.00').text, '5,000 元');
  assert.equal(sandbox.formatCoreDutyAmount('100,000.00-300,000.00*').text, '10 万元 ~ 30 万元*');

  // 验证 switchPolicyDetailTab 状态切换
  for (let i = 0; i < 3; i++) {
    const attrs = { 'data-idx': String(i), 'aria-selected': i === 0 ? 'true' : 'false' };
    tabNodes.push({
      classList: makeClassList(i === 0 ? ['policy-detail-tab-btn', 'active'] : ['policy-detail-tab-btn']),
      setAttribute: (k, v) => { attrs[k] = v; },
      getAttribute: (k) => attrs[k] ?? null,
      attrs
    });
    panelNodes.push({
      classList: makeClassList(i === 0 ? ['policy-detail-panel', 'active'] : ['policy-detail-panel']),
      style: { display: i === 0 ? 'block' : 'none' },
      getAttribute: (k) => (k === 'data-idx' ? String(i) : null)
    });
    rowNodes.push({
      classList: makeClassList(i === 0 ? ['policy-modal-row', 'is-active'] : ['policy-modal-row']),
      getAttribute: (k) => (k === 'data-idx' ? String(i) : null)
    });
  }

  sandbox.switchPolicyDetailTab(1);
  assert.equal(tabNodes[0].classList.contains('active'), false);
  assert.equal(tabNodes[0].attrs['aria-selected'], 'false');
  assert.equal(tabNodes[1].classList.contains('active'), true);
  assert.equal(tabNodes[1].attrs['aria-selected'], 'true');
  assert.equal(panelNodes[0].style.display, 'none');
  assert.equal(panelNodes[1].style.display, 'block');
  assert.equal(rowNodes[0].classList.contains('is-active'), false);
  assert.equal(rowNodes[1].classList.contains('is-active'), true);
});

test('Policy Review engine populates 已交保费 fallback and detail modal displays cash value & value strip for whole-life policies', async () => {
  const vm = require('node:vm');
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  assert.ok(indexHtml.includes('.policy-value-strip {'), 'index.html must style .policy-value-strip');

  const raw = {
    meta: { 客户姓名: '王道含', 生成日期: '2026-07-29' },
    overview: {},
    insured_policies: [
      {
        保单号: 'P000**2108',
        公司: '招商信诺',
        保险条款名称: '招商信诺和瑞五号终身寿险(分红型)',
        团个: '个人',
        险种类别: '人寿-终身寿险',
        投保人: '本人',
        生效日期: '2023-08-26',
        满期日期: '终身',
        主附险: '主险',
        可解读: true
      },
      {
        保单号: 'H209**5566',
        公司: '友邦人寿',
        保险条款名称: '友邦传世无忧(2022)高端医疗保险',
        团个: '个人',
        险种类别: '健康-医疗保险',
        投保人: '本人',
        生效日期: '2025-09-04',
        满期日期: '2026-09-04',
        主附险: '主险',
        可解读: true
      }
    ],
    applicant_policies: [],
    coverage_summary: {},
    monthly: [],
    annual: {},
    policy_details: [
      {
        保单号: 'P000**2108',
        条款名称: '招商信诺和瑞五号终身寿险(分红型)',
        属性: {
          交费频率: '年交',
          交费期间: '交3年',
          已交保费: '600,000.00',
          现金价值: '518,390.89',
          账户价值: '0.00',
          累计红利: '4,960.71'
        },
        已交保费合计: null,
        保障责任: [
          { 序号: '01', 责任: '身故-疾病/非意外', 金额: '964,960.71' }
        ]
      },
      {
        保单号: 'H209**5566',
        条款名称: '友邦传世无忧(2022)高端医疗保险',
        属性: {
          已交保费: '16,318.00',
          现金价值: '0.00'
        },
        保障责任: [
          { 序号: '01', 责任: '一般医疗-住院', 金额: '8,000,000.00' }
        ]
      }
    ],
    family_list: {},
    coverage_detail: {},
    future_detail: {}
  };

  const built = engine.build(raw);
  const lifePolicy = built.person.personal.find(p => p.保单号 === 'P000**2108');
  assert.equal(lifePolicy.已交保费, '600,000.00', 'build() must fall back to det.属性.已交保费 when 已交保费合计 is null');
  assert.equal(lifePolicy.现金价值, '518,390.89');
  assert.equal(lifePolicy.累计红利, '4,960.71');

  const els = new Map();
  const makeNode = (id = '') => ({
    id, innerHTML: '', textContent: '', style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, appendChild() {}, setAttribute() {}, getAttribute: () => null
  });
  for (const id of ['policyModal', 'modalTitle', 'modalBody']) els.set(id, makeNode(id));
  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeNode('body'),
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, createElement: () => makeNode()
  };
  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state;', sandbox);
  sandbox.state.model = built;

  sandbox.openPolicyDetailModal('终身寿险');
  const lifeHtml = els.get('modalBody').innerHTML;
  assert.ok(lifeHtml.includes('<th style="white-space:nowrap;">现金价值</th>'), 'modal table must include 现金价值 column');
  assert.ok(lifeHtml.includes('51.84 万元'), 'modal must format 518,390.89 as 51.84 万元');
  assert.ok(lifeHtml.includes('class="policy-value-strip"'), 'whole-life policy must render .policy-value-strip');
  assert.ok(lifeHtml.includes('当前现金价值') && lifeHtml.includes('累计已交保费') && lifeHtml.includes('60 万元'));
  assert.ok(lifeHtml.includes('现价 / 已交比') && lifeHtml.includes('86.4%'));
  assert.ok(lifeHtml.includes('累计红利') && lifeHtml.includes('4,960.71 元'));
  assert.ok(lifeHtml.includes('年交 · 交3年'));

  sandbox.openPolicyDetailModal('医疗保险');
  const medHtml = els.get('modalBody').innerHTML;
  assert.equal(medHtml.includes('class="policy-value-strip"'), false, 'pure medical policy with 0 cash value must not render .policy-value-strip');
});

test('Policy Review renames 生存责任 to 领取计划 and aligns 缴费计划 visual layout with 领取计划', () => {
  const vm = require('node:vm');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  // 1. HTML 文案与结构校验
  assert.ok(indexHtml.includes('<h3>领取计划</h3>'), 'index.html must rename 生存责任 heading to 领取计划');
  assert.equal(/<h3>\s*生存责任\s*<\/h3>/.test(indexHtml), false, 'index.html must not keep <h3>生存责任</h3>');
  assert.equal(indexHtml.includes('生存责任'), false, 'index.html must not contain user-facing 生存责任 text');
  assert.ok(indexHtml.includes('id="payment-kpi-banner"'), 'index.html must include #payment-kpi-banner');
  assert.ok(indexHtml.includes('class="plan-timeline-head"'), 'index.html must use shared .plan-timeline-head');
  assert.ok(indexHtml.includes('.surv-kpi-box.kpi-pay-monthly'), 'index.html must style .kpi-pay-monthly');
  assert.ok(indexHtml.includes('.surv-kpi-box.kpi-pay-annual'), 'index.html must style .kpi-pay-annual');
  assert.ok(indexHtml.includes('.survival-plan-card .detail-scroll-body'), 'index.html must remove outer scroll box from .survival-plan-card');
  assert.match(indexHtml, /\.plan-timeline-head\s*\{[^}]*flex-direction:\s*column;[^}]*min-height:\s*45px;/s, '.plan-timeline-head must stack title and pill vertically with min-height 45px');
  assert.match(indexHtml, /\.payment-timeline-wrapper\s*\{[^}]*height:\s*400px;\s*max-height:\s*400px;/s, '.payment-timeline-wrapper must have fixed 400px height');
  assert.match(indexHtml, /\.survival-timeline-scroll\s*\{[^}]*height:\s*400px;\s*max-height:\s*400px;/s, '.survival-timeline-scroll must have fixed 400px height');
  assert.match(indexHtml, /#page\.page-compact \.survival-timeline-scroll\s*\{[^}]*height:\s*360px;\s*max-height:\s*360px;/s, 'compact mode must align all three timeline scrollboxes at 360px');

  // 2. 运行渲染函数校验 #payment-kpi-banner / #annual-summary-badges / 时间轴
  const makeClassList = () => {
    const set = new Set();
    return {
      add: (...cls) => cls.forEach(c => set.add(c)),
      remove: (...cls) => cls.forEach(c => set.delete(c)),
      contains: (c) => set.has(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (set.has(c)) { set.delete(c); return false; }
          set.add(c); return true;
        }
        if (force) set.add(c); else set.delete(c);
        return !!force;
      }
    };
  };

  const els = new Map();
  const makeFakeNode = (id = '') => ({
    id, innerHTML: '', textContent: '', style: {},
    classList: makeClassList(),
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, appendChild() {}, setAttribute() {}, getAttribute: () => null
  });
  for (const id of [
    'survival-responsibility-container',
    'survival-summary-badges',
    'payment-kpi-banner',
    'annual-summary-badges',
    'monthly-subhead-meta',
    'monthly-subhead-badge',
    'annual-subhead-meta',
    'annual-subhead-badge',
    'monthly-timeline-container',
    'annual-timeline-container'
  ]) {
    els.set(id, makeFakeNode(id));
  }

  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeFakeNode('body'),
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: () => makeFakeNode()
  };

  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state;', sandbox);

  // 场景 A：包含长期合计（3 列 KPI Banner）
  sandbox.state.model = {
    meta: { 客户姓名: '王道含' },
    is_family: false,
    person: {
      name: '王道含',
      personal: [
        { 保单号: 'P001', 公司: '友邦人寿', 保险条款名称: '友邦重疾', 险种类别: '健康-疾病保险', 团个: '个人', 主附险: '主险', 投保人: '王道含' }
      ],
      group: [],
      applicant: []
    },
    financials: {
      monthly: [
        { 月份: '1月', 保费合计: 5000, 明细: [{ 保单号: 'P001', 保险公司: '友邦人寿', 保险条款名称: '友邦重疾', 保费金额: 5000 }] },
        { 月份: '2月', 保费合计: 25000, 明细: [{ 保单号: 'P001', 保险公司: '友邦人寿', 保险条款名称: '友邦重疾', 保费金额: 25000 }] },
        { 月份: '3月', 保费合计: 0, 明细: [] }
      ],
      annual: {
        years: ['2026', '2027'],
        values: [30000, 30000],
        十年合计: 300000,
        长期合计: 600000,
        details: {
          '2026': [{ 保单号: 'P001', 保险公司: '友邦人寿', 保险条款名称: '友邦重疾', 保费金额: 30000, is_rider: false }],
          '2027': [{ 保单号: 'P001', 保险公司: '友邦人寿', 保险条款名称: '友邦重疾', 保费金额: 30000, is_rider: false }]
        }
      }
    },
    coverage_detail: {
      生存金责任: {
        满期保险金: { 金额: '100,000.00' },
        年金: { 金额: '200,000.00' },
        未来年金明细: { 年度: ['2035年', '2036年'], 金额: ['10000.00', '10000.00'] }
      }
    },
    coverage_summary: {}
  };

  sandbox.renderAnnualAndMonthlyCharts();
  sandbox.renderSurvivalResponsibility(
    sandbox.state.model.coverage_detail['生存金责任'],
    sandbox.state.model.coverage_summary['生存金责任'] || {}
  );

  const kpiEl = els.get('payment-kpi-banner');
  assert.equal(kpiEl.classList.contains('has-care'), true, 'payment-kpi-banner should add has-care when 长期合计 > 0');
  assert.ok(kpiEl.innerHTML.includes('未来12个月缴费') && kpiEl.innerHTML.includes('3 万元'));
  assert.ok(kpiEl.innerHTML.includes('未来十年待交') && kpiEl.innerHTML.includes('30 万元'));
  assert.ok(kpiEl.innerHTML.includes('长期总待交') && kpiEl.innerHTML.includes('60 万元'));

  const annualBadgesHtml = els.get('annual-summary-badges').innerHTML;
  assert.ok(annualBadgesHtml.includes('class="detail-badge-pill"') && annualBadgesHtml.includes('十年合计') && annualBadgesHtml.includes('长期总额'));
  assert.equal(els.get('monthly-subhead-meta').textContent, '(2个缴费月)');
  assert.ok(els.get('monthly-subhead-badge').textContent.includes('高峰 2月'));
  assert.equal(els.get('annual-subhead-meta').textContent, '(2个缴费年度)');
  assert.equal(els.get('annual-subhead-badge').textContent, '首年 3 万元');
  assert.ok(els.get('monthly-timeline-container').innerHTML.includes('友邦重疾'));
  assert.ok(els.get('annual-timeline-container').innerHTML.includes('2026年'));

  const survHtml = els.get('survival-responsibility-container').innerHTML;
  assert.ok(survHtml.includes('未来领取给付时间轴'), 'survival container must render 未来领取给付时间轴');
  assert.ok(survHtml.includes('class="plan-timeline-head"'), 'survival container must use shared .plan-timeline-head');

  // 场景 B：无长期合计时渲染 2 列 KPI Banner
  sandbox.state.model.financials.annual.长期合计 = 0;
  sandbox.renderAnnualAndMonthlyCharts();
  assert.equal(kpiEl.classList.contains('has-care'), false, 'payment-kpi-banner should remove has-care when 长期合计 is 0');
  assert.equal(kpiEl.innerHTML.includes('长期总待交'), false);

  // 场景 C：领取计划无逐年明细（空状态）时仍保持 .plan-timeline-head + .survival-timeline-scroll 对齐结构
  sandbox.renderSurvivalResponsibility({}, {});
  const emptySurvHtml = els.get('survival-responsibility-container').innerHTML;
  assert.ok(emptySurvHtml.includes('class="plan-timeline-head"'), 'empty survival plan must still render .plan-timeline-head');
  assert.ok(emptySurvHtml.includes('class="survival-timeline-scroll"'), 'empty survival plan must still render .survival-timeline-scroll');
});

test('Policy Review removes 更多设置, adds header birthday pill, skips collapsed modules on export, and renders/downloads health card', async () => {
  const vm = require('node:vm');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  assert.equal(indexHtml.includes('id="toolsDropdownWrap"'), false, '更多设置 dropdown must be removed');
  assert.equal(indexHtml.includes('⚙️ 更多设置'), false, '更多设置 button must be removed');
  assert.ok(indexHtml.includes('id="head-birthday-btn"'), 'header title must include birthday button');
  assert.ok(indexHtml.includes('id="btn-health-card"') && indexHtml.includes('生成体检卡'), 'header actions must include 生成体检卡');
  assert.ok(indexHtml.includes('id="healthCardModal"'), 'healthCardModal must exist');
  assert.equal(/\sonclick\s*=/.test(indexHtml), false, 'index.html must not contain inline onclick handlers');

  const els = new Map();
  const makeNode = (id = '', extra = {}) => {
    const classSet = new Set(extra.classes || []);
    return {
      id,
      innerHTML: '',
      textContent: extra.textContent || '',
      style: Object.assign({}, extra.style || {}),
      disabled: false,
      children: [],
      attrs: Object.assign({}, extra.attrs || {}),
      classList: {
        add: (...c) => c.forEach(x => classSet.add(x)),
        remove: (...c) => c.forEach(x => classSet.delete(x)),
        contains: (c) => classSet.has(c),
        toggle: (c, f) => (f === undefined ? (classSet.has(c) ? (classSet.delete(c), false) : (classSet.add(c), true)) : (f ? (classSet.add(c), true) : (classSet.delete(c), false)))
      },
      getAttribute: (k) => (extra.attrs && k in extra.attrs ? extra.attrs[k] : null),
      setAttribute: (k, v) => { if (extra.attrs) extra.attrs[k] = v; },
      querySelector: () => null,
      querySelectorAll: () => [],
      appendChild: () => {},
      addEventListener: () => {},
      click: () => {}
    };
  };

  for (const id of [
    'head-client-name', 'head-sub', 'head-birthday-btn', 'head-birthday-text',
    'healthCardModal', 'health-card-capture', 'btn-download-health-card',
    'footer-agent-name', 'footer-agent-contact', 'footer-agent-avatar-img',
    'footer-agent-qrcode-wrap', 'footer-agent-qrcode-img', 'btn-export-page', 'report-export-wrap', 'page'
  ]) {
    els.set(id, makeNode(id));
  }
  els.get('head-birthday-btn').classList.add('is-empty');
  els.get('footer-agent-name').textContent = '王顾问';
  els.get('footer-agent-contact').textContent = '139-1234-5678';
  els.get('footer-agent-avatar-img').attrs.src = './static/agent_avatar.png';
  els.get('footer-agent-qrcode-wrap').classList.add('is-empty');

  const downloads = [];
  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeNode('body'),
    title: '',
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    createElement: (tag) => {
      if (tag === 'a') {
        return { href: '', download: '', click() { downloads.push({ href: this.href, download: this.download }); } };
      }
      return makeNode(tag);
    }
  };

  let capturedTargets = [];
  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 0; },
    clearTimeout: () => {},
    alert: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } },
    html2canvas: (target, opts) => {
      capturedTargets.push({ target, opts });
      return Promise.resolve({ toDataURL: (mime) => `data:${mime};base64,TEST` });
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state;', sandbox);

  sandbox.state.model = {
    meta: { 客户姓名: '王道含', 生成日期: '2026-07-29' },
    overview: { 现金价值万元: '142.78', 累计已交保费万元: '170.79' },
    person: {
      name: '王道含',
      personal: [
        { 保单号: 'P000**2108', 公司: '招商信诺', 保险条款名称: '招商信诺和瑞五号终身寿险(分红型)', 险种类别: '人寿-终身寿险', 团个: '个人', 生效日期: '2023-08-26', 满期日期: '终身', 现金价值: '518,390.89', 主附险: '主险' },
        { 保单号: 'C302**3801', 公司: '友邦人寿', 保险条款名称: '友邦优享年年年金保险', 险种类别: '年金-年金保险', 团个: '个人', 生效日期: '2024-05-31', 满期日期: '2066-05-31', 现金价值: '18,158.97', 主附险: '主险' },
        { 保单号: 'H209**5566', 公司: '友邦人寿', 保险条款名称: '友邦传世无忧(2022)高端医疗保险', 险种类别: '健康-医疗保险', 团个: '个人', 生效日期: '2025-09-04', 满期日期: '2026-09-04', 现金价值: '0.00', 主附险: '主险' }
      ],
      group: [],
      applicant: [],
      dimensions: {
        身故: { pure_text: '262.02万', accident_text: '770.42万' },
        疾病: { text: '30万' },
        医疗: { text: '802.39万' }
      }
    },
    coverage_detail: {
      生存金责任: {
        未来年金明细: { 年度: ['2026年', '2027年'], 金额: [13.06, 24000] }
      }
    },
    financials: {
      现金价值合计: 1427800,
      monthly: [
        { 月份: '2027年5月', 保费合计: 12000, 明细: [{ 保单号: 'C302**3801', 保险公司: '友邦人寿', 保险条款名称: '友邦优享年年年金保险', 保费金额: 12000 }] }
      ],
      annual: { years: ['2027年'], values: [12000], details: {} }
    },
    company_catalog: {
      友邦人寿: { hotline: '400-820-5588' },
      招商信诺人寿: { hotline: '400-888-8288' }
    }
  };

  // 1. 标题后生日显示联动
  sandbox.updateHeaderClientName();
  assert.equal(els.get('head-birthday-text').textContent, '设置生日');
  assert.equal(els.get('head-birthday-btn').classList.contains('is-empty'), true);

  sandbox.state.clientBirthday = '1990-05-12';
  sandbox.updateHeaderClientName();
  assert.ok(els.get('head-birthday-text').textContent.includes('1990-05-12') && els.get('head-birthday-text').textContent.includes('岁'));
  assert.equal(els.get('head-birthday-btn').classList.contains('is-empty'), false);

  // 2. 导出图片跳过完全折叠的一级模块
  assert.ok(appSrc.includes('isCardFullyCollapsed'), 'exportPage must filter collapsed top-level cards');
  assert.ok(appSrc.includes("row.style.gridTemplateColumns = '1fr'"), 'exportPage must expand single visible card in survival-payment-row');

  // 3. 体检卡生成与下载
  sandbox.openHealthCardModal();
  assert.equal(els.get('healthCardModal').style.display, 'flex');
  const cardHtml = els.get('health-card-capture').innerHTML;
  assert.ok(cardHtml.includes('生成日期：') && cardHtml.includes('142.78 万元'), 'health card must render date and cash value');
  assert.ok(cardHtml.includes('当前保障主险单数') && cardHtml.includes('3 <small'), 'health card must render policy count');
  assert.ok(cardHtml.includes('保障维度分布与核心保额') && cardHtml.includes('终身寿险') && cardHtml.includes('医疗保险'));
  assert.ok(cardHtml.includes('2027 年保单月历提醒') && cardHtml.includes('1月') && cardHtml.includes('12月'));
  assert.ok(cardHtml.includes('领 2.4万') && cardHtml.includes('交 1.2万'), 'calendar must show 2027 payout and payment reminders');
  assert.ok(cardHtml.includes('400-820-5588') && cardHtml.includes('400-888-8288'), 'health card must show event-grouped insurer hotlines');
  assert.ok(cardHtml.includes('王顾问') && cardHtml.includes('139-1234-5678'), 'health card must show advisor contact');

  sandbox.downloadHealthCardImage();
  await new Promise(r => setTimeout(r, 0));
  assert.equal(capturedTargets.length, 1);
  assert.equal(capturedTargets[0].target.id, 'health-card-capture');
  assert.equal(downloads.length, 1);
  assert.ok(downloads[0].download.includes('家庭保单体检卡') && downloads[0].download.endsWith('.png'));
});

test('POI engine generates structured config first and builds identical model via buildFromConfig', async () => {
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);
  const raw1 = {
    meta: { 客户姓名: '张三', 生成日期: '2026-12-13', 邀请机构: '友邦人寿', 报告编号: 'R001', 任务编号: 'T001' },
    overview: { 有效保单件数: '1', 累计已交保费万元: '12.00', 现金价值万元: '8.50' },
    insured_policies: [
      { 保单号: 'P001**001', 公司: '友邦人寿', 保险条款名称: '友邦充裕人生年金保险', 险种类别: '年金-年金保险', 团个: '个人', 生效日期: '2023-01-01', 满期日期: '2053-01-01', 主附险: '主险' },
    ],
    applicant_policies: [],
    policy_details: [
      {
        保单号: 'P001**001',
        公司: '友邦人寿',
        条款名称: '友邦充裕人生年金保险',
        主附险: '主险',
        已交保费合计: 120000,
        属性: { 现金价值: '85,000', 已交保费: 120000, 生效日期: '2023-01-01', 满期日期: '2053-01-01' },
        保障责任: [{ 责任: '年金领取', 金额: '12000' }],
        年度保费: { '2026': 40000 },
      },
    ],
    coverage_summary: {},
    coverage_detail: { 生存金责任: { 未来年金明细: { 年度: ['2027年'], 金额: [12000] } } },
    future_detail: {},
    monthly: [{ 月份: '2027年1月', 保费合计: 40000, 明细: [{ 保单号: 'P001**001', 保费金额: 40000 }] }],
    annual: { years: [2026], values: [40000], details: {} },
    source_file: '张三的专属保单检视报告.pdf',
  };

  const cfg = engine.generateStructuredConfig(raw1, {
    birthday: '1991-03-15',
    preferences: { benchmarks: { disease_wan: 50, medical_wan: 200, tax_yuan: 14400, death_wan: 100, accident_wan: 200 }, advisor: { name: '李顾问', contact: '13800001111' } },
  });
  assert.equal(engine.isStructuredConfig(cfg), true);
  assert.equal(cfg.schema, 'wondersis.poi.config');
  assert.equal(cfg.client.name, '张三');
  assert.equal(cfg.client.birthday, '1991-03-15');
  assert.deepEqual(cfg.source_files, ['张三的专属保单检视报告.pdf']);
  assert.equal(cfg.policies.insured.length, 1);

  const modelFromConfig = engine.buildFromConfig(cfg);
  const modelFromRaw = engine.enrichModel(engine.build(raw1));
  assert.equal(modelFromConfig.meta['出生日期'], '1991-03-15');
  assert.equal(modelFromConfig.config_meta.schema, 'wondersis.poi.config');
  assert.deepEqual(modelFromConfig.overview, modelFromRaw.overview);
  assert.deepEqual(modelFromConfig.person.dimensions, modelFromRaw.person.dimensions);
  assert.deepEqual(modelFromConfig.lifecycle?.survival_benefit, modelFromRaw.lifecycle?.survival_benefit);

  // 多份家庭合并配置
  const raw2 = {
    ...JSON.parse(JSON.stringify(raw1)),
    meta: { 客户姓名: '李四', 生成日期: '2026-12-13' },
    source_file: '李四的专属保单检视报告.pdf',
  };
  const mergedRaw = engine.mergeFamilyRawReports([JSON.parse(JSON.stringify(raw1)), raw2]);
  const famCfg = engine.generateStructuredConfig(mergedRaw);
  assert.equal(famCfg.client.is_family, true);
  assert.equal(famCfg.members_configs.length, 2);
  const famModel = engine.buildFromConfig(famCfg);
  assert.equal(famModel.is_family, true);
  assert.equal(famModel.members_models.length, 2);
});

test('Policy Review app.js renders strictly via renderFromConfig and supports config.json modal & upload', async () => {
  const vm = require('node:vm');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  assert.ok(indexHtml.includes('accept=".pdf,.json"'), '#file must accept both .pdf and .json');
  assert.equal(indexHtml.includes('id="head-config-btn"'), false, '#head-config-btn must not be displayed');
  assert.ok(indexHtml.includes('id="btn-show-config"') && indexHtml.includes('id="config-file-input"'), 'json modal must support config.json view and import');
  assert.equal(indexHtml.includes('id="toolsDropdownWrap"'), false, '更多设置 dropdown must stay removed');
  assert.equal(/\sonclick\s*=|\sonchange\s*=/.test(indexHtml), false, 'index.html must satisfy MV3 CSP with no inline handlers');

  const els = new Map();
  const makeNode = (id = '') => {
    const classSet = new Set();
    return {
      id,
      value: '',
      innerHTML: '',
      textContent: '',
      title: '',
      style: {},
      classList: {
        add: (...c) => c.forEach(x => classSet.add(x)),
        remove: (...c) => c.forEach(x => classSet.delete(x)),
        contains: (c) => classSet.has(c),
        toggle: (c, f) => (f === undefined ? (classSet.has(c) ? (classSet.delete(c), false) : (classSet.add(c), true)) : (f ? (classSet.add(c), true) : (classSet.delete(c), false))),
      },
      querySelector: () => null,
      querySelectorAll: () => [],
      appendChild: () => {},
      addEventListener: () => {},
      click: () => {},
    };
  };

  for (const id of [
    'head-client-name', 'head-sub', 'head-birthday-btn', 'head-birthday-text',
    'head-config-btn', 'head-config-text', 'hero-upload-section', 't-overview',
    'jsonDataModal', 'json-editor', 'json-hint', 'btn-save-json',
    'btn-show-config', 'btn-show-raw', 'btn-show-analysis', 'json-info-left', 'json-info-right',
  ]) {
    els.set(id, makeNode(id));
  }

  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeNode('body'),
    title: '',
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    createElement: (tag) => makeNode(tag),
  };

  const store = new Map();
  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 0; },
    clearTimeout: () => {},
    alert: () => {},
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } },
    __loadPoiEngine: async () => engine,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state; globalThis.switchJsonView = switchJsonView; globalThis.loadJsonData = loadJsonData;', sandbox);

  const sampleCfg = engine.generateStructuredConfig({
    meta: { 客户姓名: '王测试', 生成日期: '2026-12-13' },
    overview: { 有效保单件数: '1', 累计已交保费万元: '5.00', 现金价值万元: '3.00' },
    insured_policies: [{ 保单号: 'A100**01', 公司: '友邦人寿', 保险条款名称: '友邦传世无忧医疗保险', 险种类别: '健康-医疗保险', 团个: '个人', 主附险: '主险' }],
    policy_details: [{ 保单号: 'A100**01', 公司: '友邦人寿', 条款名称: '友邦传世无忧医疗保险', 主附险: '主险', 保障责任: [] }],
  }, { birthday: '1988-08-08' });

  const result = await sandbox.renderFromConfig(sampleCfg, { skipRender: true });
  assert.equal(sandbox.state.config.schema, 'wondersis.poi.config');
  assert.equal(sandbox.state.model.meta['客户姓名'], '王测试');
  assert.equal(sandbox.state.clientBirthday, '1988-08-08');

  sandbox.updateHeaderClientName();
  assert.equal(els.get('head-config-btn').style.display, undefined);

  sandbox.switchJsonView('config');
  await new Promise(r => setTimeout(r, 0));
  assert.ok(els.get('json-editor').value.includes('"schema": "wondersis.poi.config"'));
  assert.equal(els.get('btn-save-json').textContent, '💾 保存配置并重新渲染');
});

test('POI engine attributes multi-policy survival payouts to products and app.js renders product names on timeline', async () => {
  const vm = require('node:vm');
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  assert.ok(indexHtml.includes('.survival-prod-name'), 'index.html must define .survival-prod-name');
  assert.ok(indexHtml.includes('.survival-type-tag'), 'index.html must define .survival-type-tag');

  // 1. 测试 engine.attributeSurvivalPayoutProducts 与 engine.build 多保单重叠归因
  const policies = [
    {
      保单号: '0070**6008',
      公司: '太平人寿',
      保险条款名称: '太平财富安赢年金保险',
      生效日期: '2019-01-26',
      满期日期: '2034-01-25',
      详情: {
        保障项: [
          {
            主附险: '主险',
            条款名称: '太平富贵钻账户2017年金保险(万能型)',
            属性: { 生效日期: '2019-01-26', 满期日期: '终身' },
            保障责任: [{ 序号: '10', 责任: '普通年金', 金额: '13.06' }]
          },
          {
            主附险: '主险',
            条款名称: '太平财富安赢年金保险',
            属性: { 生效日期: '2019-01-26', 满期日期: '2034-01-25' },
            保障责任: [
              { 序号: '10', 责任: '满期保险金', 金额: '73,660.00' },
              { 序号: '11', 责任: '普通年金', 金额: '168,000.00' }
            ]
          }
        ]
      }
    },
    {
      保单号: '2019**4388',
      公司: '瑞众人寿',
      保险条款名称: '华夏喜临门养老年金保险',
      生效日期: '2019-06-12',
      满期日期: '终身',
      保障责任: [{ 序号: '11', 责任: '养老年金', 金额: '1,852,650.00' }]
    },
    {
      保单号: 'C331**1258',
      公司: '友邦人寿',
      保险条款名称: '友邦安行无忧荣耀(2023)两全保险',
      生效日期: '2023-09-04',
      满期日期: '2063-09-04',
      保障责任: [{ 序号: '19', 责任: '满期保险金', 金额: '4,125.00' }]
    },
    {
      保单号: 'C302**3801',
      公司: '友邦人寿',
      保险条款名称: '友邦优享年年年金保险',
      生效日期: '2024-05-31',
      满期日期: '2066-05-31',
      保障责任: [
        { 序号: '09', 责任: '满期保险金', 金额: '2,323.32' },
        { 序号: '10', 责任: '普通年金', 金额: '464,664.00' }
      ]
    }
  ];

  // 构造 2026, 2027..2033 (7年), 2046..2049 (4年), 2050..2065 (16年), 2066..2094 (29年)
  const annYears = ['2026年'];
  const annAmts = [13.06];
  for (let y = 2027; y <= 2033; y++) { annYears.push(`${y}年`); annAmts.push(24000); }
  for (let y = 2046; y <= 2049; y++) { annYears.push(`${y}年`); annAmts.push(23233.2); }
  for (let y = 2050; y <= 2065; y++) { annYears.push(`${y}年`); annAmts.push(64403.2); }
  for (let y = 2066; y <= 2094; y++) { annYears.push(`${y}年`); annAmts.push(41170); }

  const attributed = engine.attributeSurvivalPayoutProducts({
    未来年金明细: { 年度: annYears, 金额: annAmts, 年数: annYears.length },
    未来满期保险金明细: { 年度: ['2034年', '2063年', '2066年'], 金额: [73660, 4125, 2323.32], 年数: 3 }
  }, policies);

  const srcByYear = new Map(attributed['未来年金明细'].年度.map((y, i) => [y, attributed['未来年金明细'].来源[i]]));
  assert.deepEqual(srcByYear.get('2026年'), [{ company: '太平人寿', name: '太平富贵钻账户2017年金保险(万能型)', amount: 13.06 }]);
  assert.deepEqual(srcByYear.get('2027年'), [{ company: '太平人寿', name: '太平财富安赢年金保险', amount: 24000 }]);
  assert.deepEqual(srcByYear.get('2046年'), [{ company: '友邦人寿', name: '友邦优享年年年金保险', amount: 23233.2 }]);
  const overlap2050 = srcByYear.get('2050年');
  assert.equal(overlap2050.length, 2);
  assert.ok(overlap2050.some(x => x.name === '友邦优享年年年金保险' && x.amount === 23233.2));
  assert.ok(overlap2050.some(x => x.name === '华夏喜临门养老年金保险' && x.amount === 41170));
  assert.deepEqual(srcByYear.get('2066年'), [{ company: '瑞众人寿', name: '华夏喜临门养老年金保险', amount: 41170 }]);

  const matSrc = attributed['未来满期保险金明细'].来源;
  assert.equal(matSrc[0][0].name, '太平财富安赢年金保险');
  assert.equal(matSrc[1][0].name, '友邦安行无忧荣耀(2023)两全保险');
  assert.equal(matSrc[2][0].name, '友邦优享年年年金保险');

  // 2. 验证 app.js 渲染产品名（含历史缓存无 来源 字段的运行期兜底）
  const els = new Map();
  const makeFakeNode = (id = '') => ({
    id, innerHTML: '', textContent: '', style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, appendChild() {}, setAttribute() {}, getAttribute: () => null
  });
  for (const id of ['survival-responsibility-container', 'survival-summary-badges']) {
    els.set(id, makeFakeNode(id));
  }
  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeFakeNode('body'),
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, createElement: () => makeFakeNode()
  };
  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state;', sandbox);

  // 故意传入未预计算 来源 的历史模型，校验运行期兜底归因 + 产品名渲染
  sandbox.state.model = {
    meta: { 客户姓名: '王道含' },
    is_family: false,
    person: { name: '王道含', insured_policies: policies, personal: policies, group: [], applicant: [] },
    coverage_detail: {
      生存金责任: {
        满期保险金: { 金额: '80,108.32' },
        年金: { 金额: '2,485,327.06' },
        未来年金明细: { 年度: annYears, 金额: annAmts },
        未来满期保险金明细: { 年度: ['2034年', '2063年', '2066年'], 金额: [73660, 4125, 2323.32] }
      }
    },
    coverage_summary: {}
  };

  sandbox.renderSurvivalResponsibility(sandbox.state.model.coverage_detail['生存金责任'], {});
  const survHtml = els.get('survival-responsibility-container').innerHTML;
  assert.ok(survHtml.includes('class="survival-prod-name"'), 'timeline must render .survival-prod-name');
  assert.ok(survHtml.includes('class="survival-type-tag is-annuity"'), 'timeline must render annuity type tag');
  assert.ok(survHtml.includes('class="survival-type-tag is-mature"'), 'timeline must render maturity type tag');
  assert.ok(survHtml.includes('太平富贵钻账户2017年金保险(万能型)'));
  assert.ok(survHtml.includes('太平财富安赢年金保险'));
  assert.ok(survHtml.includes('友邦优享年年年金保险'));
  assert.ok(survHtml.includes('华夏喜临门养老年金保险'));
  assert.ok(survHtml.includes('友邦安行无忧荣耀(2023)两全保险'));

  // 3. 无保单数据时优雅降级为通用文案
  sandbox.state.model.person = { name: '王道含', insured_policies: [], personal: [], group: [], applicant: [] };
  sandbox.renderSurvivalResponsibility({
    未来年金明细: { 年度: ['2035年'], 金额: [10000] }
  }, {});
  const fallbackHtml = els.get('survival-responsibility-container').innerHTML;
  assert.ok(fallbackHtml.includes('年金领取 (确定性现金流)'), 'without policies, should fall back cleanly');
});

test('Policy Review health card deduplicates insurer hotline per event category and aggregates policies', () => {
  const vm = require('node:vm');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  assert.ok(indexHtml.includes('.hc-event-group') && indexHtml.includes('.hc-event-group-cnt'), 'index.html must style aggregated health card groups');

  const els = new Map();
  const makeNode = (id = '') => ({
    id,
    innerHTML: '',
    textContent: '',
    style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    getAttribute: () => null,
    setAttribute() {},
    removeAttribute() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    appendChild() {},
    addEventListener() {},
  });
  for (const id of ['healthCardModal', 'health-card-capture', 'footer-agent-name', 'footer-agent-contact', 'footer-agent-avatar-img', 'footer-agent-qrcode-wrap', 'footer-agent-qrcode-img']) {
    els.set(id, makeNode(id));
  }

  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeNode('body'),
    title: '',
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: (tag) => makeNode(tag),
  };

  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 0; },
    clearTimeout: () => {},
    alert: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state; globalThis.buildEventInsurerContacts = buildEventInsurerContacts; globalThis.buildHealthCardHtml = buildHealthCardHtml;', sandbox);

  const model = {
    meta: { 客户姓名: '王道含', 生成日期: '2026-12-13' },
    overview: { 现金价值万元: '100.00' },
    person: {
      name: '王道含',
      personal: [
        { 保单号: 'H101**01', 公司: '友邦', 保险条款名称: '友邦传世无忧医疗保险', 险种类别: '健康-医疗保险', 团个: '个人', 主附险: '主险', company_info: { hotline: '400-820-5588' } },
        { 保单号: 'H101**02', 公司: '友邦人寿', 保险条款名称: '友邦住院津贴医疗保险', 险种类别: '健康-医疗保险', 团个: '个人', 主附险: '主险', company_info: { hotline: '4008205588' } },
        { 保单号: 'H202**01', 公司: '招商信诺', 保险条款名称: '招商信诺臻享住院医疗保险', 险种类别: '健康-医疗保险', 团个: '个人', 主附险: '主险', company_info: { hotline: '400-888-8288' } },
        { 保单号: 'A301**01', 公司: '友邦人寿', 保险条款名称: '友邦优享年年年金保险', 险种类别: '年金-年金保险', 团个: '个人', 主附险: '主险', company_info: { hotline: '400-820-5588' } },
      ],
      group: [],
      applicant: [],
      dimensions: {},
    },
    coverage_detail: {},
    financials: { 现金价值合计: 1000000, monthly: [], annual: { years: [], values: [], details: {} } },
    company_catalog: {},
  };

  const events = sandbox.buildEventInsurerContacts(model);
  const medEvent = events.find(e => e.key === 'medical');
  const survEvent = events.find(e => e.key === 'survival');
  assert.ok(medEvent && survEvent);
  assert.equal(medEvent.groups.length, 2, 'medical event must aggregate 3 policies into 2 phone groups');
  assert.equal(medEvent.groups[0].company, '友邦人寿');
  assert.equal(medEvent.groups[0].policies.length, 2);
  assert.equal(medEvent.groups[1].company, '招商信诺');
  assert.equal(medEvent.groups[1].policies.length, 1);

  const html = sandbox.buildHealthCardHtml(model);
  const medSection = html.split('🏥 住院 / 门急诊医疗理赔')[1].split('class="hc-event-row"')[0];
  assert.equal((medSection.match(/400-820-5588/g) || []).length, 1, 'same phone must appear only once in medical category');
  assert.equal((medSection.match(/4008205588/g) || []).length, 0, 'normalized duplicate phone must be merged');
  assert.ok(medSection.includes('2 件') && medSection.includes('友邦传世无忧医疗保险') && medSection.includes('友邦住院津贴医疗保险'));
  assert.equal((medSection.match(/400-888-8288/g) || []).length, 1);

  const survSection = html.split('💰 年金领取 / 满期金 / 保全')[1];
  assert.equal((survSection.match(/400-820-5588/g) || []).length, 1, 'survival category independently shows its own hotline once');
});

test('Policy Review header KPI row renders 5-column layout with pending annuity total card and trend sparkline', () => {
  const vm = require('node:vm');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  assert.ok(indexHtml.includes('grid-template-columns: repeat(5, minmax(0, 1fr));'), 'wide KPI row must use 5 columns');
  assert.match(indexHtml, /#page\.page-compact\s+\.kpi-row\s*\{[\s\S]*?grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/);
  assert.equal(/\son[a-z]+\s*=/i.test(indexHtml), false, 'index.html must not contain inline event handlers');

  const els = new Map();
  const makeNode = (id = '') => {
    const classSet = new Set();
    return {
      id,
      innerHTML: '',
      textContent: '',
      style: {},
      classList: {
        add: (...c) => c.forEach(x => classSet.add(x)),
        remove: (...c) => c.forEach(x => classSet.delete(x)),
        contains: (c) => classSet.has(c),
        toggle: (c, f) => (f === undefined ? (classSet.has(c) ? (classSet.delete(c), false) : (classSet.add(c), true)) : (f ? (classSet.add(c), true) : (classSet.delete(c), false))),
      },
      querySelector: () => null,
      querySelectorAll: () => [],
      appendChild: () => {},
      addEventListener: () => {},
    };
  };
  for (const id of [
    'kpi-row', 'kpi-spark-cv', 'kpi-spark-due', 'kpi-spark-annuity',
    'family-members-bar', 'family-members-chips', 'family-members-stats',
    'tbl-list', 'coverage-overview-container', 'lifecycle-timeline-card',
    'medical-responsibility-container', 'survival-responsibility-container',
    'company-grid', 'monthly-timeline-container', 'annual-timeline-container',
    'insights-grid',
  ]) {
    els.set(id, makeNode(id));
  }

  const sparkCalls = [];
  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeNode('body'),
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    createElement: (tag) => makeNode(tag),
  };

  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN,
    setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 0; },
    clearTimeout: () => {},
    alert: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener() {}, removeEventListener() {},
    echarts: {
      init: (el) => ({
        setOption: (opt) => { sparkCalls.push({ id: el.id, opt }); },
        resize() {},
        dispose() {},
      }),
      graphic: { LinearGradient: function () {} },
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext(
    'globalThis.state = state; globalThis.clearAllExistingContent = clearAllExistingContent; globalThis.renderOverview = renderOverview; globalThis.calcPendingAnnuitySummary = calcPendingAnnuitySummary;',
    sandbox
  );

  // 1. clearAllExistingContent() skeleton has 5 cards in expected order with semantic classes
  sandbox.clearAllExistingContent();
  const skeletonHtml = els.get('kpi-row').innerHTML;
  assert.equal((skeletonHtml.match(/class="kpi(?:\s|")/g) || []).length, 5);
  assert.ok(skeletonHtml.includes('待领取年金总额'));
  const expectedLabels = ['有效保单', '累计已缴保费', '未来待缴保费', '待领取年金总额', '保单现金价值'];
  const skeletonOrder = [...skeletonHtml.matchAll(/<div class="k">([^<]+)<\/div>/g)].map(m => m[1]);
  assert.deepEqual(skeletonOrder, expectedLabels);
  for (const cls of ['kpi-policies', 'kpi-paid', 'kpi-due', 'kpi-annuity', 'kpi-cv']) {
    assert.ok(skeletonHtml.includes(cls), `skeleton must include ${cls}`);
  }

  const baseModel = (overrides = {}) => ({
    meta: { 客户姓名: '王测试', 生成日期: '2026-12-13' },
    overview: { 有效保单件数: '2', 累计已交保费万元: '12.00', 现金价值万元: '15.00' },
    person: { name: '王测试', insured_policies: [], personal: [], group: [], applicant: [], dimensions: {} },
    coverage_summary: { 生存金责任: {} },
    coverage_detail: { 生存金责任: {} },
    financials: { 待交保费合计: 50000, monthly: [], annual: { years: [], values: [], details: {} } },
    company_catalog: {},
    ...overrides,
  });

  // 2. Single report with summary 2,485,327.06 and timeline
  sparkCalls.length = 0;
  sandbox.state.model = baseModel({
    coverage_detail: {
      生存金责任: {
        年金: { 金额: '2,485,327.06' },
        未来年金明细: { 年度: ['2035年', '2036年', '2037年'], 金额: [100000, 100000, 100000] },
      },
    },
  });
  sandbox.renderOverview();
  const html1 = els.get('kpi-row').innerHTML;
  assert.ok(html1.includes('data-kpi="pending-annuity"'));
  assert.ok(html1.includes('待领取年金总额'));
  assert.ok(html1.includes('248.53<span class="unit">万元</span>'));
  assert.ok(html1.includes('id="kpi-spark-annuity"'));
  const renderOrder = [...html1.matchAll(/<div class="k">([^<]+)<\/div>/g)].map(m => m[1]);
  assert.deepEqual(renderOrder, expectedLabels, 'cash value KPI card must be placed last');
  for (const [cls, color] of [
    ['kpi-policies', '#2563EB'],
    ['kpi-paid', '#D97706'],
    ['kpi-due', '#E11D48'],
    ['kpi-annuity', '#059669'],
    ['kpi-cv', '#7C3AED'],
  ]) {
    assert.ok(html1.includes(cls), `rendered KPI row must include ${cls}`);
    const cssMatch = indexHtml.match(new RegExp(`\\.kpi\\.${cls}\\s*\\{([^}]+)\\}`));
    assert.ok(cssMatch && cssMatch[1].includes(`border-left-color: ${color}`), `${cls} must define border-left-color ${color}`);
  }
  const annSpark1 = sparkCalls.find(c => c.id === 'kpi-spark-annuity');
  assert.ok(annSpark1, 'kpi-spark-annuity chart must be rendered');
  assert.deepEqual(annSpark1.opt.series[0].data, [10, 20, 30]);
  assert.equal(annSpark1.opt.series[0].lineStyle.color, '#10B981');
  assert.equal(sparkCalls.find(c => c.id === 'kpi-spark-due')?.opt.series[0].lineStyle.color, '#E11D48');
  assert.equal(sparkCalls.find(c => c.id === 'kpi-spark-cv')?.opt.series[0].lineStyle.color, '#7C3AED');

  // 3. Fallback to 未来年金明细 sum when summary is absent (small amount 8,500元)
  sparkCalls.length = 0;
  sandbox.state.model = baseModel({
    coverage_detail: {
      生存金责任: {
        未来年金明细: { 年度: ['2030年', '2031年'], 金额: [3500, 5000] },
      },
    },
  });
  sandbox.renderOverview();
  const html2 = els.get('kpi-row').innerHTML;
  assert.ok(html2.includes('8,500<span class="unit">元</span>'));
  assert.ok(html2.includes('id="kpi-spark-annuity"'));

  // 4. Zero annuity -> 0元 and no sparkline container
  sparkCalls.length = 0;
  sandbox.state.model = baseModel();
  sandbox.renderOverview();
  const html3 = els.get('kpi-row').innerHTML;
  assert.ok(html3.includes('0<span class="unit">元</span>'));
  assert.equal(html3.includes('id="kpi-spark-annuity"'), false);
  assert.equal(sparkCalls.some(c => c.id === 'kpi-spark-annuity'), false);

  // 5. Family merged model aggregates all members' annuities and cross-member years
  sparkCalls.length = 0;
  sandbox.state.model = baseModel({
    is_family: true,
    family_members: [
      { name: '王测试', policies_count: 1, personal_count: 1, group_count: 0 },
      { name: '李配偶', policies_count: 1, personal_count: 1, group_count: 0 },
    ],
    members_models: [
      baseModel({
        coverage_detail: {
          生存金责任: {
            年金: { 金额: '120,000.00' },
            未来年金明细: { 年度: ['2035年', '2036年'], 金额: [60000, 60000] },
          },
        },
      }),
      baseModel({
        coverage_detail: {
          生存金责任: {
            未来年金明细: { 年度: ['2036年', '2037年'], 金额: [40000, 40000] },
          },
        },
      }),
    ],
  });
  sandbox.renderOverview();
  const html4 = els.get('kpi-row').innerHTML;
  assert.ok(html4.includes('20.00<span class="unit">万元</span>'), 'family model must sum 12万 + 8万 = 20.00万元');
  const annSpark4 = sparkCalls.find(c => c.id === 'kpi-spark-annuity');
  assert.ok(annSpark4);
  assert.deepEqual(annSpark4.opt.series[0].data, [6, 16, 20]);
});

test('Policy Review risk coverage pyramid uses 2x2 grid and wraps full product names', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');

  const compactGrid4Match = indexHtml.match(/#page\.page-compact\s+\.pyramid-row-grid-4\s*\{([^}]+)\}/);
  assert.ok(compactGrid4Match, '#page.page-compact .pyramid-row-grid-4 rule must exist');
  assert.match(compactGrid4Match[1], /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.doesNotMatch(compactGrid4Match[1], /repeat\(4/);

  const wideGrid4Match = indexHtml.match(/\/\*\s*第三行：风险保障[\s\S]*?\.pyramid-row-grid-4\s*\{([^}]+)\}/);
  assert.ok(wideGrid4Match, '.pyramid-row-grid-4 rule must exist');
  assert.match(wideGrid4Match[1], /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.doesNotMatch(wideGrid4Match[1], /repeat\(4/);

  const lastRowMatch = indexHtml.match(/\.coverage-dim-subblock\s+\.pyramid-row:last-child\s*\{([^}]+)\}/);
  assert.ok(lastRowMatch, '.coverage-dim-subblock .pyramid-row:last-child rule must exist');
  assert.match(lastRowMatch[1], /flex:\s*2/);

  const policyRowMatch = indexHtml.match(/\.policy-row-item\s*\{([^}]+)\}/);
  assert.ok(policyRowMatch, '.policy-row-item rule must exist');
  assert.match(policyRowMatch[1], /align-items:\s*flex-start/);

  const policyNameMatch = indexHtml.match(/\.policy-name-text\s*\{([^}]+)\}/);
  assert.ok(policyNameMatch, '.policy-name-text rule must exist');
  const nameCss = policyNameMatch[1];
  assert.match(nameCss, /white-space:\s*normal/);
  assert.match(nameCss, /overflow:\s*visible/);
  assert.match(nameCss, /text-overflow:\s*clip/);
  assert.match(nameCss, /word-break:\s*break-word/);
  assert.match(nameCss, /min-width:\s*0/);
  assert.doesNotMatch(nameCss, /text-overflow:\s*ellipsis/);
  assert.doesNotMatch(nameCss, /white-space:\s*nowrap/);
});

test('Policy Review coverage amount cards use enlarged tabular numeric typography', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');

  const dimValMatch = indexHtml.match(/(?:^|\n)\s*\.dim-val-text\s*\{([^}]+)\}/);
  assert.ok(dimValMatch, '.dim-val-text rule must exist');
  assert.match(dimValMatch[1], /font-size:\s*clamp\(20px,\s*2vw,\s*24px\)/);
  assert.match(dimValMatch[1], /font-variant-numeric:\s*tabular-nums/);

  const dualValMatch = indexHtml.match(/\.dim-val-dual\s+\.dim-val-text\s*\{([^}]+)\}/);
  assert.ok(dualValMatch, '.dim-val-dual .dim-val-text rule must exist');
  assert.match(dualValMatch[1], /font-size:\s*clamp\(16px,\s*1\.5vw,\s*19px\)/);
  assert.match(dualValMatch[1], /font-variant-numeric:\s*tabular-nums/);

  const medTotalMatch = indexHtml.match(/(?:^|\n)\s*\.med-cat-total\s*\{([^}]+)\}/);
  assert.ok(medTotalMatch, '.med-cat-total rule must exist');
  assert.match(medTotalMatch[1], /font-size:\s*17px/);
  assert.match(medTotalMatch[1], /font-weight:\s*900/);
  assert.match(medTotalMatch[1], /font-variant-numeric:\s*tabular-nums/);

  const medItemAmtMatch = indexHtml.match(/\.med-item-amt\s*\{([^}]+)\}/);
  assert.ok(medItemAmtMatch, '.med-item-amt rule must exist');
  assert.match(medItemAmtMatch[1], /font-size:\s*13\.5px/);
});

test('Policy Review supports manual coverage dimension category override and tax-advantaged toggle', async () => {
  const vm = require('node:vm');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  assert.ok(indexHtml.includes('保障维度类别与节税标记管理'), 'productTagModal title must be updated');
  assert.ok(indexHtml.includes('所属保障类别') && indexHtml.includes('是否节税'), 'productTagModal headers must be updated');
  assert.equal(/\sonclick\s*=|\sonchange\s*=/.test(indexHtml), false, 'index.html must satisfy MV3 CSP');

  // 1. 引擎层：手动指定 pyramid_category 透传 + 默认税优产品手动关闭节税
  const rawBase = {
    meta: { 客户姓名: '王道含', 生成日期: '2026-12-14' },
    overview: { 有效保单件数: '2', 累计已交保费万元: '10.00', 现金价值万元: '5.00' },
    insured_policies: [
      { 保单号: 'P001**01', 公司: '友邦人寿', 保险条款名称: '友邦优享年年年金保险', 险种类别: '年金-年金保险', 团个: '个人', 主附险: '主险', pyramid_category: '养老年金', is_tax_override: true, is_tax_advantaged: false, custom_dims: ['生存金', '节税'] },
      { 保单号: 'P002**01', 公司: '招商信诺', 保险条款名称: '招商信诺和瑞五号终身寿险(分红型)', 险种类别: '人寿-终身寿险', 团个: '个人', 主附险: '主险', pyramid_category: '教育金/年金', is_tax_override: true, is_tax_advantaged: true, custom_dims: ['身故'] },
    ],
    applicant_policies: [],
    policy_details: [
      { 保单号: 'P001**01', 公司: '友邦人寿', 条款名称: '友邦优享年年年金保险', 主附险: '主险', 年度保费: { '2026': 12000 }, 保障责任: [] },
      { 保单号: 'P002**01', 公司: '招商信诺', 条款名称: '招商信诺和瑞五号终身寿险(分红型)', 主附险: '主险', 年度保费: { '2026': 50000 }, 保障责任: [] },
    ],
    coverage_summary: {},
    coverage_detail: {},
    future_detail: {},
    monthly: [],
    annual: { years: [2026], values: [62000], details: {} },
  };
  const cfg = engine.generateStructuredConfig(rawBase);
  const built = engine.buildFromConfig(cfg);
  const p1 = built.person.personal.find(x => x.保单号 === 'P001**01');
  const p2 = built.person.personal.find(x => x.保单号 === 'P002**01');
  assert.equal(p1.pyramid_category, '养老年金');
  assert.equal(p1.is_tax_advantaged, false, 'default tax product must turn off tax when is_tax_override=true & false');
  assert.equal(p1.covered_dims.includes('节税'), false);
  assert.equal(p2.pyramid_category, '教育金/年金');
  assert.equal(p2.is_tax_advantaged, true);
  assert.equal(p2.covered_dims.includes('节税'), true);
  assert.deepEqual(built.person.dimensions['节税'].policies, ['P002**01']);

  // 2. 前端：保障概览入口按钮、金字塔分类优先与节税徽标、详情弹窗行内修改 & 家庭报告同步
  const els = new Map();
  const makeNode = (id = '') => ({
    id,
    value: '',
    innerHTML: '',
    textContent: '',
    title: '',
    disabled: false,
    style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    getAttribute: () => null,
    setAttribute() {},
    removeAttribute() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    appendChild() {},
    addEventListener() {},
  });
  for (const id of [
    'coverage-overview-container', 'policyModal', 'modalTitle', 'modalBody',
    'productTagModal', 'ptag-table-body', 'ptag-member-filters', 'ptag-search-input',
    'btn-ptag-no-dims', 'ptag-no-dims-badge', 'ptag-stats-info', 'btn-save-ptags',
    'head-client-name', 'head-sub', 'head-birthday-btn', 'head-birthday-text', 'head-config-btn', 'head-config-text',
  ]) {
    els.set(id, makeNode(id));
  }

  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeNode('body'),
    title: '',
    getElementById: (id) => {
      if (!els.has(id)) els.set(id, makeNode(id));
      return els.get(id);
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: (tag) => makeNode(tag),
  };

  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 0; },
    clearTimeout: () => {},
    alert: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } },
    __loadPoiEngine: async () => engine,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state; globalThis.classifyPyramidCategory = classifyPyramidCategory; globalThis.renderCoverageOverview = renderCoverageOverview; globalThis.openPolicyDetailModal = openPolicyDetailModal;', sandbox);

  // 家庭多成员场景验证 raw_reports 同步
  const famRaw = engine.mergeFamilyRawReports([
    {
      meta: { 客户姓名: '王道含', 生成日期: '2026-12-14' },
      overview: { 有效保单件数: '1', 累计已交保费万元: '5.00', 现金价值万元: '3.00' },
      insured_policies: [{ 保单号: 'F100**01', 公司: '友邦人寿', 保险条款名称: '友邦优享年年年金保险', 险种类别: '年金-年金保险', 团个: '个人', 主附险: '主险' }],
      applicant_policies: [],
      policy_details: [{ 保单号: 'F100**01', 公司: '友邦人寿', 条款名称: '友邦优享年年年金保险', 主附险: '主险', 年度保费: { '2026': 12000 }, 保障责任: [] }],
      coverage_summary: {}, coverage_detail: {}, future_detail: {}, monthly: [], annual: { years: [2026], values: [12000], details: {} },
    },
    {
      meta: { 客户姓名: '张配偶', 生成日期: '2026-12-14' },
      overview: { 有效保单件数: '1', 累计已交保费万元: '4.00', 现金价值万元: '2.00' },
      insured_policies: [{ 保单号: 'F200**01', 公司: '招商信诺', 保险条款名称: '招商信诺和瑞五号终身寿险(分红型)', 险种类别: '人寿-终身寿险', 团个: '个人', 主附险: '主险' }],
      applicant_policies: [],
      policy_details: [{ 保单号: 'F200**01', 公司: '招商信诺', 条款名称: '招商信诺和瑞五号终身寿险(分红型)', 主附险: '主险', 年度保费: { '2026': 20000 }, 保障责任: [] }],
      coverage_summary: {}, coverage_detail: {}, future_detail: {}, monthly: [], annual: { years: [2026], values: [20000], details: {} },
    },
  ]);

  await sandbox.renderFromConfig(engine.generateStructuredConfig(famRaw), { skipRender: true });
  sandbox.renderCoverageOverview();
  const covHtml = els.get('coverage-overview-container').innerHTML;
  assert.ok(covHtml.includes('🏷️ 调整类别 / 节税') && covHtml.includes('no-export'), 'dimension header must show manual edit button');
  assert.ok(covHtml.includes('pyr-tax-badge'), 'pyramid must show tax badge for tax-advantaged policy');

  // 详情弹窗行内修改类别与节税
  sandbox.openPolicyDetailModal('终身寿险', 1);
  const modalHtml = els.get('modalBody').innerHTML;
  assert.ok(modalHtml.includes('quickUpdatePolicyCategory') && modalHtml.includes('quickTogglePolicyTax'), 'detail modal must render inline category select & tax toggle');

  await sandbox.quickUpdatePolicyCategory(0, '养老年金');
  assert.equal(sandbox.classifyPyramidCategory(sandbox.state.model.members_models[1].person.personal[0]), '养老年金');
  assert.equal(sandbox.state.config.members_configs[1].policies.insured[0].pyramid_category, '养老年金');

  await sandbox.quickTogglePolicyTax(0);
  assert.equal(sandbox.state.model.members_models[1].person.personal[0].is_tax_advantaged, true);
  assert.equal(sandbox.state.config.members_configs[1].policies.insured[0].is_tax_advantaged, true);
});

test('Policy Review footer advisor description is editable, persisted, synced with health card and config', async () => {
  const vm = require('node:vm');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  assert.ok(indexHtml.includes('id="footer-agent-desc" contenteditable="true"'), 'footer-agent-desc must be contenteditable');
  assert.ok(indexHtml.includes('.footer-agent-desc:hover'), 'footer-agent-desc must have hover/focus edit styling');

  const els = new Map();
  const listeners = new Map();
  const makeNode = (id = '') => ({
    id,
    innerHTML: '',
    textContent: '',
    style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    getAttribute: () => null,
    setAttribute() {},
    removeAttribute() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    appendChild() {},
    addEventListener(evt, fn) {
      if (!listeners.has(id)) listeners.set(id, {});
      listeners.get(id)[evt] = fn;
    },
  });
  for (const id of ['footer-agent-name', 'footer-agent-contact', 'footer-agent-desc', 'footer-agent-avatar-img', 'footer-agent-qrcode-wrap', 'footer-agent-qrcode-img', 'health-card-capture', 'healthCardModal']) {
    els.set(id, makeNode(id));
  }
  els.get('footer-agent-desc').textContent = '专注家庭重疾、医疗防线与年金财富传承规划，提供独立客观中立的保单检视咨询';

  const store = new Map([['poi_agent_desc', '独立第三方家庭保障与税务规划顾问']]);
  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeNode('body'),
    title: '',
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: (tag) => makeNode(tag),
  };

  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 0; },
    clearTimeout: () => {},
    alert: () => {},
    confirm: () => true,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.initAgentInfo = initAgentInfo; globalThis.buildHealthCardHtml = buildHealthCardHtml; globalThis.collectCurrentPreferences = collectCurrentPreferences;', sandbox);

  sandbox.initAgentInfo();
  assert.equal(els.get('footer-agent-desc').textContent, '独立第三方家庭保障与税务规划顾问');

  els.get('footer-agent-desc').textContent = '十年资深核保与理赔规划专家';
  listeners.get('footer-agent-desc').input();
  assert.equal(store.get('poi_agent_desc'), '十年资深核保与理赔规划专家');
  assert.equal(sandbox.collectCurrentPreferences().advisor.desc, '十年资深核保与理赔规划专家');

  const cardHtml = sandbox.buildHealthCardHtml({
    meta: { 客户姓名: '王道含', 生成日期: '2026-12-14' },
    overview: { 现金价值万元: '10.00' },
    person: { name: '王道含', personal: [], group: [], applicant: [], dimensions: {} },
    coverage_detail: {},
    financials: { 现金价值合计: 100000, monthly: [], annual: { years: [], values: [], details: {} } },
    company_catalog: {},
  });
  assert.ok(cardHtml.includes('十年资深核保与理赔规划专家'), 'health card must sync custom advisor description');

  const cfg = engine.generateStructuredConfig({ meta: { 客户姓名: '王道含' } }, { preferences: sandbox.collectCurrentPreferences() });
  assert.equal(cfg.preferences.advisor.desc, '十年资深核保与理赔规划专家');

  sandbox.resetAgentInfo();
  assert.equal(store.has('poi_agent_desc'), false);
  assert.equal(els.get('footer-agent-desc').textContent, '专注家庭重疾、医疗防线与年金财富传承规划，提供独立客观中立的保单检视咨询');
});

test('Policy Review todo list deduplicates insurer hotline within each todo item via rowspan', () => {
  const vm = require('node:vm');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  assert.ok(indexHtml.includes('.todo-insurer-merged-cell'), 'index.html must style merged insurer cell');

  const els = new Map();
  const makeNode = (id = '') => ({
    id,
    innerHTML: '',
    textContent: '',
    style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    getAttribute: () => null,
    setAttribute() {},
    removeAttribute() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    appendChild() {},
    addEventListener() {},
  });
  for (const id of ['insights', 'todo-stats-badge', 'todo-action-filters', 'todo-export-toggle-btn', 'todo-restore-btn']) {
    els.set(id, makeNode(id));
  }

  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeNode('body'),
    title: '',
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: (tag) => makeNode(tag),
  };

  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 0; },
    clearTimeout: () => {},
    alert: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state; globalThis.renderInsights = renderInsights;', sandbox);

  sandbox.state.model = {
    meta: { 客户姓名: '王道含', 生成日期: '2026-12-14' },
    insights: [
      {
        title: '待办一：指定身故受益人',
        level: 'danger',
        action_type: 'fix_beneficiary',
        desc: '存在法定受益人保单',
        affected_policies: [
          { 被保人: '王道含', 公司: '友邦', 客服热线: '400-820-5588', 条款名称: '友邦传世无忧医疗', 保单号: 'P001**01', 当前受益人: '法定', 处置建议: '指定受益人' },
          { 被保人: '王道含', 公司: '招商信诺', 客服热线: '400-888-8288', 条款名称: '和瑞五号终身寿', 保单号: 'P002**01', 当前受益人: '法定', 处置建议: '指定受益人' },
          { 被保人: '王道含', 公司: '友邦人寿', 客服热线: '4008205588', 条款名称: '友邦优享年年年金', 保单号: 'P003**01', 当前受益人: '法定', 处置建议: '指定受益人' },
        ],
      },
      {
        title: '待办二：核查续期保单',
        level: 'warn',
        action_type: 'trim_duplicate',
        desc: '核查重复保障',
        affected_policies: [
          { 被保人: '王道含', 公司: '友邦人寿', 客服热线: '400-820-5588', 条款名称: '友邦全佑惠享', 保单号: 'P004**01', 已交保费: 50000, 现金价值: 12000, 年缴保费: 10000, 处置建议: '保留' },
        ],
      },
    ],
  };

  sandbox.renderInsights();
  const html = els.get('insights').innerHTML;
  const todo1Html = html.split('待办一：指定身故受益人')[1].split('待办二：核查续期保单')[0];
  const todo2Html = html.split('待办二：核查续期保单')[1];

  assert.equal((todo1Html.match(/400-820-5588/g) || []).length, 1, 'same phone must appear only once in todo 1');
  assert.equal((todo1Html.match(/4008205588/g) || []).length, 0, 'normalized duplicate phone must be merged');
  assert.ok(todo1Html.includes('rowspan="2"') && todo1Html.includes('todo-insurer-merged-cell'), 'todo 1 must merge 2 AIA rows');
  assert.ok(todo1Html.includes('友邦传世无忧医疗') && todo1Html.includes('友邦优享年年年金'), 'all AIA policies must remain visible');
  assert.equal((todo1Html.match(/400-888-8288/g) || []).length, 1);

  assert.equal((todo2Html.match(/400-820-5588/g) || []).length, 1, 'todo 2 independently shows its own phone once');
});

test('Policy Review header age input syncs with birthday and coverage cards launch quick proposal payload', () => {
  const vm = require('node:vm');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  assert.ok(indexHtml.includes('id="head-age-input"'), '#head-age-input must exist in header');
  assert.ok(indexHtml.includes('data-poi-change="onHeaderAgeChange"'), '#head-age-input must bind change via data-poi-change');
  assert.equal(/\son[a-z]+\s*=/i.test(indexHtml), false, 'index.html must satisfy MV3 CSP with no inline handlers');

  const els = new Map();
  const makeNode = (id = '') => {
    const classSet = new Set();
    return {
      id,
      value: '',
      innerHTML: '',
      textContent: '',
      style: {},
      classList: {
        add: (...c) => c.forEach(x => classSet.add(x)),
        remove: (...c) => c.forEach(x => classSet.delete(x)),
        contains: (c) => classSet.has(c),
        toggle: (c, f) => (f === undefined ? (classSet.has(c) ? (classSet.delete(c), false) : (classSet.add(c), true)) : (f ? (classSet.add(c), true) : (classSet.delete(c), false))),
      },
      querySelector: () => null,
      querySelectorAll: () => [],
      appendChild() {},
      addEventListener() {},
    };
  };
  for (const id of [
    'head-client-name', 'head-sub', 'head-age-wrap', 'head-age-input',
    'head-birthday-btn', 'head-birthday-text',
    'head-gender-btn', 'head-gender-text',
    'head-occupation-btn', 'head-occupation-text',
    'modal-client-birthday-input', 'modal-client-age-input', 'modal-client-birthday-preview',
    'modal-client-gender-select', 'modal-client-occupation-input', 'modal-client-occupation-code',
    'clientBirthdayModal',
    'coverage-overview-container',
  ]) {
    els.set(id, makeNode(id));
  }

  const store = new Map();
  const postedMessages = [];
  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeNode('body'),
    title: '',
    getElementById: (id) => {
      if (!els.has(id)) els.set(id, makeNode(id));
      return els.get(id);
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: (tag) => makeNode(tag),
  };

  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 0; },
    clearTimeout: () => {},
    alert: () => {},
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } },
    parent: { postMessage: (msg, origin) => postedMessages.push({ msg, origin }) },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext(
    'globalThis.state = state; globalThis.setClientBirthday = setClientBirthday; globalThis.renderCoverageOverview = renderCoverageOverview;',
    sandbox
  );

  const curYear = new Date().getFullYear();
  sandbox.state.model = {
    meta: { 客户姓名: '王道含', 性别: '男', 生成日期: '2026-12-14' },
    overview: {},
    person: {
      name: '王道含',
      personal: [{ 保单号: 'P1', 公司: '友邦人寿', 保险条款名称: '友邦传世如意重疾', 险种类别: '健康-疾病保险', 团个: '个人', 主附险: '主险' }],
      group: [],
      applicant: [],
      dimensions: {
        身故: { amount: 500000, text: '50万', pure_amount: 500000, accident_amount: 500000, policies: ['P1'], group_policies: [], source: [] },
        疾病: { amount: 500000, text: '50万', policies: ['P1'], group_policies: [], source: [] },
        医疗: { amount: 0, text: '0元', policies: [], group_policies: [], source: [] },
        生存金: { amount: 0, text: '0元', policies: [], group_policies: [], source: [] },
        节税: { amount: 0, text: '0元', policies: [], group_policies: [], source: [] },
      },
    },
    coverage_summary: { 医疗责任: {} },
    coverage_detail: { 医疗责任: {} },
    financials: { monthly: [], annual: { years: [], values: [], details: {} } },
    company_catalog: {},
  };

  // 1. Inputting age 36 updates state.clientAge, poi_client_age, clientBirthday, and #head-birthday-text
  sandbox.setClientAge('36');
  assert.equal(sandbox.state.clientAge, 36);
  assert.equal(store.get('poi_client_age'), '36');
  assert.equal(sandbox.state.clientBirthday, String(curYear - 36));
  assert.equal(els.get('head-age-input').value, '36');
  assert.equal(els.get('head-age-wrap').classList.contains('is-empty'), false);
  assert.ok(els.get('head-birthday-text').textContent.includes('36岁'));

  // 2. Updating birthday backwards syncs age input
  sandbox.setClientBirthday(`${curYear - 28}-05-12`);
  assert.equal(sandbox.state.clientAge, 28);
  assert.equal(els.get('head-age-input').value, '28');

  // 3. Coverage cards render dynamic 配置/补充 buttons on pyramid (not on .dim), and open product picker
  sandbox.renderCoverageOverview();
  const covHtml = els.get('coverage-overview-container').innerHTML;
  assert.equal(covHtml.includes('data-plan-source="dim"'), false, '.dim cards must not have quick-plan-btn');
  assert.ok(covHtml.includes('data-plan-source="pyramid"'));
  assert.ok(covHtml.includes('is-config'));
  assert.ok(covHtml.includes('＋ 配置'));
  assert.ok(covHtml.includes('is-supplement'));
  assert.ok(covHtml.includes('⚡ 补充'));
  assert.ok(covHtml.includes('data-poi-click="openQuickProposalPicker"'));

  // 3b. No fabricated products: empty express cache yields [], and un-favorited express cache also yields []
  assert.equal(sandbox.getQuickProposalProducts('重疾/疾病').length, 0, 'must not fabricate products when express cache is empty');
  assert.equal(appSrc.includes('POI_PRODUCT_CATALOG'), false, 'fabricated POI_PRODUCT_CATALOG must be completely removed');

  // Inject real Product Express cache into POI localStorage without favorites -> must yield [] and prompt to favorite
  store.set('ws_express_products_cache_v1', JSON.stringify({
    '保障': [
      { code: 'G_YRYSX', name: '友邦友如意星享珍藏版重大疾病保险' },
      { code: 'G_YRYYX', name: '友邦如意悠享重疾保险' }
    ],
    '医疗意外': [
      { code: 'G_KHMZ', name: '友邦康惠医疗保险' }
    ]
  }));
  assert.equal(sandbox.getQuickProposalProducts('重疾/疾病').length, 0, 'must only show favorited products');

  // Favorite G_YRYSX and verify only G_YRYSX is shown
  store.set('ws_favorite_products', JSON.stringify(['G_YRYSX']));
  const pickerProducts = sandbox.getQuickProposalProducts('重疾/疾病');
  assert.equal(pickerProducts.length, 1);
  assert.equal(pickerProducts[0].name, '友邦友如意星享珍藏版重大疾病保险');
  assert.equal(pickerProducts[0].code, 'G_YRYSX');

  // Test custom client info modal (gender + occupation + age/birthday)
  els.get('modal-client-birthday-input').value = `${curYear - 28}-05-12`;
  els.get('modal-client-age-input').value = '28';
  els.get('modal-client-gender-select').value = 'F';
  els.get('modal-client-occupation-input').value = '医师、护士';
  els.get('modal-client-occupation-code').value = 'AA1';
  sandbox.saveClientBirthdayFromModal();
  assert.equal(els.get('head-gender-text').textContent, '女');
  assert.ok(els.get('head-occupation-text').textContent.includes('AA1'));

  const anchorBtn = { getBoundingClientRect: () => ({ left: 120, right: 190, top: 200, bottom: 226 }) };
  sandbox.openQuickProposalPicker('重疾/疾病', 'pyramid', null, 'config', anchorBtn);
  const popover = els.get('quickProductPopover');
  assert.equal(popover.style.display, 'flex');
  assert.ok(popover.style.left && popover.style.top, 'popover must be anchored near button');
  assert.ok(els.get('quickPickerList').innerHTML.includes('友邦友如意星享珍藏版重大疾病保险'));
  assert.equal(els.get('quickPickerList').innerHTML.includes('友邦如意悠享重疾保险'), false, 'unfavorited product must not appear');
  // Clicking same anchor button again toggles popover closed
  sandbox.openQuickProposalPicker('重疾/疾病', 'pyramid', null, 'config', anchorBtn);
  assert.equal(popover.style.display, 'none');

  const picked = pickerProducts[0];

  // 4. Launching quick proposal from picked product posts payload to parent window with custom client info
  const payload = sandbox.quickCreateProposalFromCard('重疾/疾病', 'pyramid', null, picked);
  assert.equal(payload.type, 'ws_poi_quick_proposal');
  assert.equal(payload.expressTab, picked.expressTab);
  assert.equal(payload.productName, picked.name);
  assert.equal(payload.searchHint, picked.searchHint);
  assert.equal(payload.client.name, '王道含');
  assert.equal(payload.client.age, 28);
  assert.equal(payload.client.gender, 'F');
  assert.equal(payload.client.occupation, '医师、护士');
  assert.equal(payload.client.occupationCode, 'AA1');
  assert.equal(postedMessages.length, 1);
  assert.equal(postedMessages[0].msg.expressTab, picked.expressTab);

  // 5. Host PolicyReviewEnhancer._handlePoiMessage stores payload, clears directData, closes, and navigates
  const prevWin = global.window;
  const prevDoc = global.document;
  const prevLS = global.localStorage;
  const hostLs = new Map([['directData', '{"optionalCode":"OLD"}']]);
  global.localStorage = {
    getItem: (k) => (hostLs.has(k) ? hostLs.get(k) : null),
    setItem: (k, v) => hostLs.set(k, String(v)),
    removeItem: (k) => hostLs.delete(k),
  };
  const mockFrame = { contentWindow: { id: 'poi-frame' } };
  global.document = {
    documentElement: { classList: { toggle() {} } },
    getElementById: (id) => (id === 'wsPolicyReviewFrame' ? mockFrame : null),
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  global.window = {
    location: { pathname: '/NewSIS/SIS/web/home/home.html', href: '', origin: 'https://m.aia.com.cn' },
  };
  try {
    const handled = PolicyReviewEnhancer._handlePoiMessage({
      data: payload,
      source: mockFrame.contentWindow,
      origin: 'chrome-extension://test-id',
    });
    assert.equal(handled, true);
    assert.equal(hostLs.has('directData'), false, 'must clear stale directData');
    assert.equal(JSON.parse(hostLs.get('ws_poi_quick_proposal')).planKey, '重疾/疾病');
    assert.equal(global.window.location.href, '../productModem/productModemIndex.html');
  } finally {
    global.window = prevWin;
    global.document = prevDoc;
    global.localStorage = prevLS;
  }
});

test('PolicyReviewEnhancer gives Policy Review an independent #ws-policy-review route with history, direct entry, and early-init anti-flash', () => {
  const vm = require('node:vm');
  const prevDoc = global.document;
  const prevWin = global.window;
  const prevChrome = global.chrome;
  const prevMut = global.MutationObserver;

  const doc = buildMockDoc();
  doc.title = '我的建议书 — 友邦人寿';

  const leftBar = createMockElement('div', { classes: ['left_bar'] });
  const ul = createMockElement('ul', { classes: ['left-header'] });
  const propLi = createMockElement('li', { classes: ['myNewSis', 'left-header', 'bg_orange'] });
  propLi.appendChild(createMockElement('p', { textContent: '我的建议书' }));
  const custLi = createMockElement('li', { classes: ['myCustomer1', 'left-header'] });
  custLi.appendChild(createMockElement('p', { textContent: '我的客户' }));
  const goodStartLi = createMockElement('li', { classes: ['goodStart', 'left-header'] });
  ul.appendChild(propLi);
  ul.appendChild(custLi);
  ul.appendChild(goodStartLi);
  leftBar.appendChild(ul);
  doc.body.appendChild(leftBar);

  const winListeners = new Map();
  const pushedUrls = [];
  let reloadCalls = 0;

  const win = {
    location: {
      pathname: '/NewSIS/SIS/web/myRecommendation/myRecommendationIndex.html',
      search: '?foo=1',
      hash: '',
      href: '',
      origin: 'https://m.aia.com.cn',
      reload: () => { reloadCalls += 1; }
    },
    history: {
      pushState: (_st, _title, url) => {
        pushedUrls.push(url);
        const hashIdx = url.indexOf('#');
        win.location.hash = hashIdx >= 0 ? url.slice(hashIdx) : '';
      }
    },
    addEventListener: (type, fn) => {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    removeEventListener: (type, fn) => {
      const list = winListeners.get(type) || [];
      const idx = list.indexOf(fn);
      if (idx !== -1) list.splice(idx, 1);
    },
    dispatchEvent: (type) => {
      (winListeners.get(type) || []).slice().forEach((fn) => fn({ type }));
    }
  };

  global.document = doc;
  global.window = win;
  global.chrome = { runtime: { getURL: (p) => 'chrome-extension://test-ext-id/' + p } };
  global.MutationObserver = class { observe() {} disconnect() {} };

  try {
    // 1. Open pushes #ws-policy-review route, sets data-ws-route & title; clicking suspended same-page item exits route
    PolicyReviewEnhancer.init('my-proposals', { enabled: true, policyReview: true });
    const tab = ul.querySelector('.ws-policy-review-tab');
    assert.ok(tab);

    tab.click();
    assert.equal(PolicyReviewEnhancer.isOpen(), true);
    assert.equal(win.location.hash, '#ws-policy-review');
    assert.equal(pushedUrls.at(-1), '/NewSIS/SIS/web/myRecommendation/myRecommendationIndex.html?foo=1#ws-policy-review');
    assert.equal(doc.documentElement.dataset.wsRoute, 'policy-review');
    assert.equal(doc.title, '保单检视 — 友邦 NewSIS');

    propLi.click();
    assert.equal(PolicyReviewEnhancer.isOpen(), false);
    assert.equal(win.location.hash, '');
    assert.equal(doc.documentElement.dataset.wsRoute, undefined);
    assert.equal(doc.title, '我的建议书 — 友邦人寿');

    // 2. popstate / hashchange syncs open & close without redundant pushState
    const countBeforePop = pushedUrls.length;
    win.location.hash = '#ws-policy-review';
    win.dispatchEvent('popstate');
    assert.equal(PolicyReviewEnhancer.isOpen(), true);
    assert.equal(pushedUrls.length, countBeforePop);

    win.location.hash = '';
    win.dispatchEvent('hashchange');
    assert.equal(PolicyReviewEnhancer.isOpen(), false);
    assert.equal(pushedUrls.length, countBeforePop);

    // 3. Direct init on #ws-policy-review or ?ws_route=policy-review auto-opens
    PolicyReviewEnhancer.destroy();
    win.location.hash = '#ws-policy-review';
    const countBeforeDirect = pushedUrls.length;
    PolicyReviewEnhancer.init('my-proposals', { enabled: true, policyReview: true });
    assert.equal(PolicyReviewEnhancer.isOpen(), true);
    assert.equal(pushedUrls.length, countBeforeDirect);

    // 4. Cross-page navigation (other rail item or quick proposal jump) preserves #ws-policy-review in history
    custLi.click();
    assert.equal(PolicyReviewEnhancer.isOpen(), false);
    assert.equal(win.location.hash, '#ws-policy-review', 'cross-page rail click must preserve #ws-policy-review for browser Back');

    // Re-open and test quick proposal jump from non-express page -> preserves route
    tab.click();
    assert.equal(PolicyReviewEnhancer.isOpen(), true);
    const frame = doc.getElementById('wsPolicyReviewFrame');
    frame.contentWindow = { id: 'poi' };
    PolicyReviewEnhancer._handlePoiMessage({
      data: { type: 'ws_poi_quick_proposal', expressTab: '保障' },
      source: frame.contentWindow,
      origin: 'chrome-extension://test-ext-id'
    });
    assert.equal(PolicyReviewEnhancer.isOpen(), false);
    assert.equal(win.location.hash, '#ws-policy-review');
    assert.equal(win.location.href, '../productModem/productModemIndex.html');

    // Quick proposal jump when already on productModemIndex.html -> clears hash & reloads
    win.location.pathname = '/NewSIS/SIS/web/productModem/productModemIndex.html';
    win.location.hash = '#ws-policy-review';
    tab.click();
    PolicyReviewEnhancer._handlePoiMessage({
      data: { type: 'ws_poi_quick_proposal', expressTab: '财富' },
      source: frame.contentWindow,
      origin: 'chrome-extension://test-ext-id'
    });
    assert.equal(win.location.hash, '');
    assert.equal(reloadCalls, 1);

    // 5. early-init.js detects #ws-policy-review at document_start & theme CSS hides underlying page
    const earlySrc = fs.readFileSync(path.join(ROOT, 'src/content/early-init.js'), 'utf8');
    const earlyHtml = createMockElement('html');
    const earlySandbox = {
      window: {
        location: { pathname: '/NewSIS/SIS/web/home/home.html', search: '', hash: '#ws-policy-review' },
        addEventListener() {}
      },
      document: {
        documentElement: earlyHtml,
        readyState: 'complete',
        addEventListener() {}
      },
      localStorage: { getItem: () => null, setItem() {} }
    };
    vm.runInNewContext(earlySrc, earlySandbox);
    assert.equal(earlyHtml.classList.contains('ws-poi-open'), true);
    assert.equal(earlyHtml.dataset.wsRoute, 'policy-review');

    const themeCss = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
    assert.ok(themeCss.includes('html.ws-enabled.ws-poi-open body'));
    assert.ok(themeCss.includes('html.ws-enabled.ws-poi-open .landing_page'));
  } finally {
    PolicyReviewEnhancer.destroy();
    global.document = prevDoc;
    global.window = prevWin;
    global.chrome = prevChrome;
    global.MutationObserver = prevMut;
  }
});

test('Policy Review updates 2026 solvency metrics and displays compact metrics in company card header', async () => {
  const vm = require('node:vm');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');
  const engineUrl = pathToFileURL(path.join(ROOT, 'src/poi/static/poi_engine.js')).href;
  const engine = await import(engineUrl);

  assert.ok(indexHtml.includes('.company-head-metrics') && indexHtml.includes('.comp-metric-chip'), 'index.html must style header solvency chips');

  const catalog = engine.getCompaniesCatalog();
  assert.ok(catalog['友邦人寿'].core_solvency.includes('225.02%') && catalog['友邦人寿'].comp_solvency.includes('317.40%'));
  assert.ok(catalog['招商信诺人寿'].core_solvency.includes('132.54%') && catalog['招商信诺人寿'].comp_solvency.includes('210.34%'));
  assert.ok(catalog['平安人寿'].core_solvency.includes('137.70%') && catalog['平安人寿'].comp_solvency.includes('187.60%'));
  assert.ok(catalog['中国人寿'].core_solvency.includes('156.29%') && catalog['中国人寿'].comp_solvency.includes('197.56%'));

  const els = new Map();
  const makeNode = (id = '') => ({
    id,
    innerHTML: '',
    textContent: '',
    style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    getAttribute: () => null,
    setAttribute() {},
    removeAttribute() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    appendChild() {},
    addEventListener() {},
  });
  els.set('company-structure-view', makeNode('company-structure-view'));

  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeNode('body'),
    title: '',
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: (tag) => makeNode(tag),
  };

  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 0; },
    clearTimeout: () => {},
    alert: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.renderCompanyStructureView = renderCompanyStructureView;', sandbox);

  const model = engine.enrichModel(engine.build({
    meta: { 客户姓名: '王道含', 生成日期: '2026-12-14' },
    overview: {},
    insured_policies: [
      { 保单号: 'A100**01', 公司: '友邦人寿', 保险条款名称: '友邦传世无忧医疗保险', 险种类别: '健康-医疗保险', 团个: '个人', 主附险: '主险' },
      { 保单号: 'C200**01', 公司: '招商信诺', 保险条款名称: '招商信诺和瑞五号终身寿险', 险种类别: '人寿-终身寿险', 团个: '个人', 主附险: '主险' },
    ],
    applicant_policies: [],
    policy_details: [],
  }));

  sandbox.renderCompanyStructureView(model.person.personal, model);
  const html = els.get('company-structure-view').innerHTML;

  assert.equal(html.includes('company-kpi-grid'), false, 'large 4-box company-kpi-grid must be removed from body');
  assert.ok(html.includes('company-head-metrics'), 'compact metrics must render in header');

  const headPart = html.split('class="company-struct-body"')[0];
  assert.ok(headPart.includes('2026Q3') && headPart.includes('225.02%') && headPart.includes('317.40%'), 'AIA header must show compact 2026Q3 solvency');
  assert.ok(headPart.includes('核心') && headPart.includes('综合'));
  assert.equal(html.includes('注册资本'), false, 'company analysis must not display 注册资本');
  const metricsHtml = headPart.split('class="company-head-metrics"')[1] || '';
  assert.equal(metricsHtml.includes('评级'), false, 'company-head-metrics must not duplicate 评级 already shown in watermark');
  assert.ok(headPart.includes('comp-watermark-rating'), 'watermark rating must remain displayed');
});

test('Safari compatibility: bootstrap, pdf.js, and worker polyfill ReadableStream asyncIterator and URL.parse; poi_engine falls back cleanly', async () => {
  const vm = require('node:vm');
  for (const rel of ['src/poi/static/bootstrap.mjs', 'src/poi/static/pdf.min.mjs', 'src/poi/static/pdf.worker.min.mjs']) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(content.includes('ReadableStream.prototype[Symbol.asyncIterator]'), `${rel} must polyfill ReadableStream[Symbol.asyncIterator]`);
    assert.ok(content.includes('URL.parse'), `${rel} must polyfill URL.parse`);
  }

  // Simulate Safari ReadableStream without Symbol.asyncIterator
  class FakeReadableStream {
    constructor(chunks) { this._chunks = chunks.slice(); }
    getReader() {
      let i = 0;
      const chunks = this._chunks;
      return {
        read: async () => (i < chunks.length ? { value: chunks[i++], done: false } : { value: undefined, done: true }),
        releaseLock() {}
      };
    }
  }
  const polyCtx = { ReadableStream: FakeReadableStream, URL: function FakeURL(u) { return { href: String(u) }; } };
  vm.createContext(polyCtx);
  const bootstrapSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/bootstrap.mjs'), 'utf8').split('let enginePromise')[0];
  vm.runInContext(bootstrapSrc, polyCtx);

  const collected = [];
  const stream = new polyCtx.ReadableStream(['chunk-1', 'chunk-2']);
  for await (const c of stream) collected.push(c);
  assert.deepEqual(collected, ['chunk-1', 'chunk-2']);
  assert.equal(polyCtx.URL.parse('https://aia.com.cn').href, 'https://aia.com.cn');

  // Verify poi_engine readPageTextContent falls back to streamTextContent when getTextContent throws Safari error
  const engine = await import('../src/poi/static/poi_engine.js');
  const fakePage = {
    getTextContent: async () => { throw new TypeError("undefined is not a function (near '...t of e...')"); },
    streamTextContent: () => new FakeReadableStream([
      { items: [{ str: '友邦', transform: [1, 0, 0, 1, 10, 100], width: 20, height: 10 }], styles: {}, lang: 'zh' },
      { items: [{ str: '传世', transform: [1, 0, 0, 1, 32, 100], width: 20, height: 10 }], styles: {} },
    ]),
  };
  const tc = await engine.readPageTextContent(fakePage);
  assert.equal(tc.items.map(x => x.str).join(''), '友邦传世');
  assert.equal(tc.lang, 'zh');

  // Verify app.js calls consumePoiCredit after parsePdfFilesToConfig and before renderFromConfig
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');
  const parseIdx = appSrc.indexOf('engine.parsePdfFilesToConfig(');
  const consumeIdx = appSrc.indexOf('acClient.consumePoiCredit(');
  const renderIdx = appSrc.indexOf('await renderFromConfig(config');
  assert.ok(parseIdx > 0 && consumeIdx > parseIdx && renderIdx > consumeIdx, 'consumePoiCredit must run after parsePdfFilesToConfig and before renderFromConfig');
});

test('Policy Review masks all client and family member names inside 保障优化 (renderInsights) in privacy mode', () => {
  const vm = require('node:vm');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  const els = new Map();
  const makeNode = (id = '') => ({
    id,
    innerHTML: '',
    textContent: '',
    style: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    querySelector: () => null,
    querySelectorAll: () => [],
    appendChild() {},
    addEventListener() {},
  });
  for (const id of ['insights', 'todo-stats-badge', 'todo-action-filters', 'todo-export-toggle-btn', 'todo-restore-btn']) {
    els.set(id, makeNode(id));
  }

  const fakeDoc = {
    documentElement: { style: { setProperty() {} } },
    body: makeNode('body'),
    title: '',
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: (tag) => makeNode(tag),
  };

  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 0; },
    clearTimeout: () => {},
    alert: () => {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: undefined,
    document: fakeDoc,
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state; globalThis.renderInsights = renderInsights;', sandbox);

  sandbox.state.model = {
    meta: { 客户姓名: '王道含', 生成日期: '2026-12-14' },
    family_members: [{ name: '王道含' }, { name: '张晓丽' }],
    evaluation_summary: {
      family_matrix: [
        { name: '王道含', role_label: '经济支柱', statuses: { 医疗: '已覆盖', 疾病: '缺失', 身故: '缺失', 意外: '已覆盖', 节税: '缺失' }, annualFee: 12000 },
        { name: '张晓丽', role_label: '配偶', is_discovered: true, statuses: { 医疗: '缺失', 疾病: '缺失', 身故: '—', 意外: '缺失', 节税: '—' }, annualFee: 0 },
      ],
    },
    insights: [
      {
        title: '家庭成员「王道含（经济支柱）」保障待填充',
        level: 'danger',
        action_type: 'fill_family_gap',
        member_name: '王道含',
        desc: '已识别为 张晓丽(1份) 投保，建议补齐王道含的保障。',
        guide: {
          product_type: '经济支柱专属保障组合',
          target_goal: '补齐 王道含 的基础保障拼图',
          action: '为王道含优先配置百万医疗险。',
          tag: '全家保障填充',
        },
      },
      {
        title: '2 份保单身故受益人为「法定」· 建议明确指定',
        level: 'warn',
        action_type: 'fix_beneficiary',
        desc: '核查受益人',
        affected_policies: [
          { 被保人: '王道含', 公司: '友邦', 客服热线: '400-820-5588', 条款名称: '友邦传世无忧', 保单号: 'P001', 当前受益人: '法定', 处置建议: '保全指定具体受益人' },
          { 被保人: '张晓丽', 公司: '友邦', 客服热线: '400-820-5588', 条款名称: '友邦全佑', 保单号: 'P002', 当前受益人: '李明', 处置建议: '已明确指定' },
        ],
      },
    ],
  };

  sandbox.state.maskClientName = true;
  sandbox.renderInsights();
  const maskedHtml = els.get('insights').innerHTML;

  assert.equal(maskedHtml.includes('王道含'), false, 'primary client name must be masked in 保障优化');
  assert.equal(maskedHtml.includes('张晓丽'), false, 'family member name must be masked in 保障优化');
  assert.equal(maskedHtml.includes('李明'), false, 'specific beneficiary name must be masked in 保障优化');
  assert.ok(maskedHtml.includes('***'), 'masked placeholder *** must appear');
  assert.ok(maskedHtml.includes('家庭成员「***（经济支柱）」保障待填充'), 'todo title must mask member name');
  assert.ok(maskedHtml.includes('已识别为 ***(1份) 投保，建议补齐***的保障。'), 'todo desc must mask member names');
  assert.ok(maskedHtml.includes('补齐 *** 的基础保障拼图'), 'todo target_goal must mask member name');
  assert.ok(maskedHtml.includes('👤 ***'), 'member badge must mask member name');
  assert.ok(maskedHtml.includes('>法定<'), 'statutory beneficiary label 法定 must remain visible');

  // Blurring an editable field without edits in privacy mode must not overwrite original unmasked model text
  sandbox.updateTodoField(0, 'title', { innerText: '家庭成员「***（经济支柱）」保障待填充' });
  assert.equal(sandbox.state.model.insights[0].title, '家庭成员「王道含（经济支柱）」保障待填充');

  // Disabling privacy mode restores all unmasked names
  sandbox.state.maskClientName = false;
  sandbox.renderInsights();
  const unmaskedHtml = els.get('insights').innerHTML;
  assert.ok(unmaskedHtml.includes('王道含') && unmaskedHtml.includes('张晓丽') && unmaskedHtml.includes('李明'));
});

test('Policy Review defaults to privacy mode (masking names) and exposes clearSavedReport button', async () => {
  const vm = require('node:vm');
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  assert.ok(htmlSrc.includes('id="btn-clear-report"') && htmlSrc.includes('data-poi-click="clearSavedReport"'), 'index.html must include clear report button');
  assert.ok(htmlSrc.includes('id="btn-privacy-mode"') && htmlSrc.includes('data-poi-click="toggleClientNameMask"'), 'index.html must include privacy mode toggle button');

  const lsMap = new Map();
  const makeNode = (id = '') => {
    const classSet = new Set();
    return {
      id,
      innerHTML: '',
      textContent: '',
      value: 'dummy.pdf',
      style: {},
      classList: {
        add: (...c) => c.forEach(x => classSet.add(x)),
        remove: (...c) => c.forEach(x => classSet.delete(x)),
        contains: x => classSet.has(x),
        toggle() {}
      },
      querySelector: () => null,
      querySelectorAll: () => [],
      appendChild() {},
      addEventListener() {},
    };
  };
  const els = new Map([
    ['btn-privacy-mode', makeNode('btn-privacy-mode')],
    ['btn-clear-report', makeNode('btn-clear-report')],
    ['hero-upload-section', makeNode('hero-upload-section')],
    ['t-overview', makeNode('t-overview')],
    ['head-sub', makeNode('head-sub')],
    ['head-client-name', makeNode('head-client-name')],
    ['file', makeNode('file')],
  ]);

  const sandbox = {
    console, Math, Date, Set, Map, Array, Object, String, Number, Boolean, JSON, RegExp,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 0; },
    clearTimeout: () => {},
    alert: () => {},
    localStorage: {
      getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
      setItem: (k, v) => lsMap.set(k, String(v)),
      removeItem: (k) => lsMap.delete(k)
    },
    indexedDB: undefined,
    document: {
      documentElement: { style: { setProperty() {} } },
      body: makeNode('body'),
      title: '',
      getElementById: (id) => els.get(id) || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
      createElement: (tag) => makeNode(tag),
    },
    navigator: { userAgent: 'node' },
    location: { search: '', href: 'http://localhost/' },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener() {}, removeEventListener() {},
    echarts: { init: () => ({ setOption() {}, resize() {}, dispose() {} }), graphic: { LinearGradient: function () {} } },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  vm.runInContext('globalThis.state = state; globalThis.renderOverview = () => {}; globalThis.renderAll = () => {}; globalThis.clearAllExistingContent = () => {};', sandbox);

  assert.equal(sandbox.state.maskClientName, true, 'privacy mode must default to true when unset');
  assert.ok(els.get('btn-privacy-mode').textContent.includes('已开启'), 'privacy button must show enabled by default');

  sandbox.showAnalysisOverview();
  assert.equal(els.get('btn-clear-report').style.display, '', 'clear button must show when report is open');

  sandbox.state.model = { meta: { 客户姓名: '王道含' } };
  await sandbox.clearSavedReport();
  assert.equal(sandbox.state.model, null, 'clearSavedReport must clear state.model');
  assert.equal(els.get('file').value, '', 'clearSavedReport must reset file input value');
  assert.equal(els.get('btn-clear-report').style.display, 'none', 'clear button must hide on empty hero');
});
