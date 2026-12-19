const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Settings = require('../src/core/settings.js');
const CreationEnhancer = require('../src/features/creation-enhancer.js');

const ROOT = path.resolve(__dirname, '..');

function createClassList(initial = []) {
  const set = new Set(initial);
  return {
    add: (...cls) => cls.forEach((c) => c && set.add(c)),
    remove: (...cls) => cls.forEach((c) => set.delete(c)),
    contains: (c) => set.has(c),
    toggle: (c, force) => {
      if (force === undefined) {
        if (set.has(c)) {
          set.delete(c);
          return false;
        }
        set.add(c);
        return true;
      }
      if (force) set.add(c);
      else set.delete(c);
      return Boolean(force);
    }
  };
}

function matchesSimple(el, sel) {
  if (!el || el.nodeType !== 1 || !sel) return false;
  let rest = sel.trim();
  let tag = null;
  const tagMatch = /^([a-zA-Z0-9_-]+)/.exec(rest);
  if (tagMatch) {
    tag = tagMatch[1].toUpperCase();
    rest = rest.slice(tagMatch[0].length);
  }
  if (tag && el.tagName !== tag) return false;

  const ids = rest.match(/#[a-zA-Z0-9_-]+/g) || [];
  for (const idTok of ids) {
    if (el.id !== idTok.slice(1)) return false;
  }
  const classes = rest.match(/\.[a-zA-Z0-9_-]+/g) || [];
  for (const clsTok of classes) {
    if (!el.classList.contains(clsTok.slice(1))) return false;
  }
  return Boolean(tag || ids.length || classes.length);
}

function matchesSelector(el, selector) {
  return selector.split(',').some((part) => {
    const tokens = part.trim().replace(/\s*>\s*/g, ' > ').split(/\s+/);
    let cur = el;
    let i = tokens.length - 1;
    if (!matchesSimple(cur, tokens[i])) return false;
    i--;
    while (i >= 0) {
      if (tokens[i] === '>') {
        i--;
        cur = cur.parentNode;
        if (!cur || !matchesSimple(cur, tokens[i])) return false;
        i--;
      } else {
        let anc = cur.parentNode;
        let ok = false;
        while (anc) {
          if (matchesSimple(anc, tokens[i])) {
            ok = true;
            cur = anc;
            break;
          }
          anc = anc.parentNode;
        }
        if (!ok) return false;
        i--;
      }
    }
    return true;
  });
}

function createFakeElement(tagName, ownerDocument) {
  const attrs = Object.create(null);
  const listeners = Object.create(null);
  const el = {
    nodeType: 1,
    tagName: String(tagName || 'div').toUpperCase(),
    ownerDocument,
    parentNode: null,
    children: [],
    classList: createClassList(),
    style: {},
    dataset: {},
    hidden: false,
    disabled: false,
    value: '',
    _textContent: '',
    get id() {
      return attrs.id || '';
    },
    set id(v) {
      attrs.id = String(v);
    },
    get className() {
      return attrs.class || '';
    },
    set className(v) {
      attrs.class = String(v);
      el.classList = createClassList(String(v).split(/\s+/).filter(Boolean));
    },
    get textContent() {
      if (el.children.length === 0) return el._textContent;
      return el._textContent + el.children.map((c) => c.textContent).join('');
    },
    set textContent(v) {
      el._textContent = v == null ? '' : String(v);
      el.children = [];
    },
    setAttribute(k, v) {
      if (k === 'class') el.className = v;
      else attrs[k] = String(v);
    },
    getAttribute(k) {
      if (k === 'class') return el.className;
      return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null;
    },
    hasAttribute(k) {
      return Object.prototype.hasOwnProperty.call(attrs, k);
    },
    appendChild(child) {
      if (!child) return child;
      if (child.parentNode && child.parentNode.children) {
        const idx = child.parentNode.children.indexOf(child);
        if (idx !== -1) child.parentNode.children.splice(idx, 1);
      }
      child.parentNode = el;
      el.children.push(child);
      return child;
    },
    insertBefore(newNode, refNode) {
      if (!refNode) return el.appendChild(newNode);
      if (newNode.parentNode && newNode.parentNode.children) {
        const oldIdx = newNode.parentNode.children.indexOf(newNode);
        if (oldIdx !== -1) newNode.parentNode.children.splice(oldIdx, 1);
      }
      const idx = el.children.indexOf(refNode);
      newNode.parentNode = el;
      if (idx === -1) el.children.push(newNode);
      else el.children.splice(idx, 0, newNode);
      return newNode;
    },
    removeChild(child) {
      const idx = el.children.indexOf(child);
      if (idx !== -1) {
        el.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    },
    addEventListener(type, fn) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(fn);
    },
    dispatchEvent(evt) {
      (listeners[evt.type] || []).forEach((fn) => fn(evt));
    },
    focus() {},
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        for (const child of node.children) {
          if (matchesSelector(child, sel)) out.push(child);
          walk(child);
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

function setupProductExpressDom() {
  const doc = {
    body: null,
    createElement: (tag) => {
      const el = createFakeElement(tag, doc);
      el.removeAttribute = (k) => { delete el[k]; el.attributes?.delete?.(k); };
      el.remove = () => { if (el.parentNode) el.parentNode.removeChild(el); };
      el.insertAdjacentElement = (pos, newEl) => {
        if (el.parentNode) el.parentNode.insertBefore(newEl, el);
      };
      return el;
    },
    createTextNode: (txt) => ({ nodeType: 3, textContent: String(txt), parentNode: null, children: [] }),
    getElementById: (id) => doc.body.querySelector('#' + id),
    querySelector: (sel) => doc.body.querySelector(sel),
    querySelectorAll: (sel) => doc.body.querySelectorAll(sel)
  };
  doc.body = createFakeElement('body', doc);

  const contain = doc.createElement('div');
  contain.className = 'contain allContain';
  doc.body.appendChild(contain);

  const contentChild = doc.createElement('div');
  contentChild.className = 'contentChild';
  contain.appendChild(contentChild);

  const rsjd = doc.createElement('div');
  rsjd.id = 'rsjdId';
  contentChild.appendChild(rsjd);

  const proc1 = doc.createElement('div');
  proc1.className = 'contentProcess';
  const tab1 = doc.createElement('div');
  tab1.className = 'processact';
  tab1.textContent = '税优';
  const tabEmpty = doc.createElement('div');
  proc1.appendChild(tab1);
  proc1.appendChild(tabEmpty);
  rsjd.appendChild(proc1);

  const procEmpty = doc.createElement('div');
  procEmpty.className = 'contentProcess';
  rsjd.appendChild(procEmpty);

  const listWrap = doc.createElement('div');
  rsjd.appendChild(listWrap);

  const listsEl = doc.createElement('ul');
  listsEl.className = 'product_lists';
  listWrap.appendChild(listsEl);

  const li1 = doc.createElement('li');
  li1.setAttribute('data-code', 'G_PPB');
  const txt1 = doc.createElement('div');
  txt1.className = 'product_txt';
  txt1.textContent = '个人养老金产品组';
  const img1 = doc.createElement('img');
  li1.appendChild(txt1);
  li1.appendChild(img1);
  listsEl.appendChild(li1);

  const li2 = doc.createElement('li');
  li2.setAttribute('data-code', 'G_MED');
  const txt2 = doc.createElement('div');
  txt2.className = 'product_txt';
  txt2.textContent = '友邦传世无忧（2026）高端医疗保险';
  const img2 = doc.createElement('img');
  li2.appendChild(txt2);
  li2.appendChild(img2);
  listsEl.appendChild(li2);

  const liEmpty = doc.createElement('li');
  listsEl.appendChild(liEmpty);

  global.document = doc;
  global.window = { location: { pathname: '/NewSIS/SIS/web/productModem/productModemIndex.html' } };
  return { doc, proc1, procEmpty, tabEmpty, listsEl, li1, li2, liEmpty, img1 };
}

test('Settings.detectPage maps productModemIndex.html to product-express and main.js wires it', () => {
  assert.equal(Settings.detectPage('/NewSIS/SIS/web/productModem/productModemIndex.html'), 'product-express');
  const mainJs = fs.readFileSync(path.join(ROOT, 'src/content/main.js'), 'utf8');
  assert.match(mainJs, /page\s*===\s*'product-express'/);
});

test('CreationEnhancer._enhanceProductExpress injects header, toolbar, card footers, cleans empty nodes, and is idempotent', () => {
  const { doc, proc1, procEmpty, tabEmpty, li1, liEmpty, img1 } = setupProductExpressDom();
  const prevLS = global.localStorage;
  const prevRAF = global.requestAnimationFrame;
  global.requestAnimationFrame = (fn) => { if (typeof fn === 'function') fn(); return 0; };
  const lsMap = new Map([['directData', '{"optionalCode":"G_PPB"}']]);
  global.localStorage = {
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => lsMap.set(k, String(v)),
    removeItem: (k) => lsMap.delete(k)
  };

  try {
    CreationEnhancer._enhanceProductExpress();
    CreationEnhancer._enhanceProductExpress();

    assert.equal(doc.querySelectorAll('#wsProductExpressHeader').length, 1);
    assert.equal(doc.querySelectorAll('#wsProductExpressToolbar').length, 1);
    assert.equal(doc.querySelectorAll('#wsProductExpressEmpty').length, 1);

    assert.equal(proc1.classList.contains('ws-empty-process'), false);
    assert.equal(procEmpty.classList.contains('ws-empty-process'), true);
    assert.equal(tabEmpty.classList.contains('ws-empty-tab'), true);
    assert.equal(liEmpty.classList.contains('ws-empty-item'), true);

    assert.equal(li1.classList.contains('ws-express-card'), true);
    const footer = li1.querySelector('.ws-express-card-footer');
    assert.ok(footer);
    assert.equal(footer.querySelector('.ws-express-card-code').textContent, 'G_PPB');
    assert.equal(footer.querySelector('.ws-express-card-action').textContent, '选择产品');
    assert.equal(img1.parentNode, footer.querySelector('.ws-express-card-action'));

    assert.equal(doc.getElementById('wsProductExpressCountBadge').textContent, '本类 2 项');

    const newBtn = doc.querySelector('#wsProductExpressHeader .ws-proposals-new-btn');
    assert.ok(newBtn);
    newBtn.dispatchEvent({ type: 'click' });
    assert.equal(lsMap.has('directData'), false, 'clicking + 新建建议书 must clear stale directData');
  } finally {
    global.localStorage = prevLS;
  }
});

test('CreationEnhancer._enhanceProductExpress filters cards by name or code and toggles empty state', () => {
  const { doc, li1, li2 } = setupProductExpressDom();

  CreationEnhancer._enhanceProductExpress();

  const searchInp = doc.querySelector('#wsProductExpressToolbar .ws-product-search-input');
  const resetBtn = doc.querySelector('#wsProductExpressToolbar .ws-filter-reset-btn');
  const emptyBox = doc.getElementById('wsProductExpressEmpty');

  searchInp.value = 'G_PPB';
  searchInp.dispatchEvent({ type: 'input' });

  assert.equal(li1.classList.contains('ws-card-hidden'), false);
  assert.equal(li2.classList.contains('ws-card-hidden'), true);
  assert.equal(doc.getElementById('wsProductExpressCountBadge').textContent, '筛选 1 / 2 项');
  assert.equal(resetBtn.disabled, false);
  assert.equal(emptyBox.hidden, true);

  searchInp.value = '不存在的产品';
  searchInp.dispatchEvent({ type: 'input' });
  assert.equal(li1.classList.contains('ws-card-hidden'), true);
  assert.equal(li2.classList.contains('ws-card-hidden'), true);
  assert.equal(emptyBox.hidden, false);

  resetBtn.dispatchEvent({ type: 'click' });
  assert.equal(searchInp.value, '');
  assert.equal(li1.classList.contains('ws-card-hidden'), false);
  assert.equal(li2.classList.contains('ws-card-hidden'), false);
  assert.equal(emptyBox.hidden, true);
  assert.equal(resetBtn.disabled, true);
});

test('wondersis-theme.css defines product-express layout, segmented tabs, grid cards, and bg_low_blue rail state', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  assert.match(css, /ul\.left-header\s*>\s*li\.bg_low_blue/);
  assert.match(css, /\[data-ws-page="product-express"\]\s+\.contain\.allContain/);
  assert.match(css, /\[data-ws-page="product-express"\]\s+\.contentProcess/);
  assert.match(css, /\[data-ws-page="product-express"\]\s+ul\.product_lists/);
  assert.match(css, /grid-template-columns:\s*repeat\(auto-fill,\s*minmax\(260px,\s*1fr\)\)/);
});

test('CreationEnhancer._enhanceProductExpress renders quick banner, auto-switches tab, and applies matching search hint', async () => {
  const { doc, proc1, listsEl, li1, li2 } = setupProductExpressDom();
  const prevLS = global.localStorage;

  const tabWealth = doc.createElement('div');
  tabWealth.textContent = '财富';
  let wealthTabClicked = 0;
  tabWealth.click = () => {
    wealthTabClicked += 1;
    proc1.querySelectorAll('div').forEach(d => d.classList.remove('processact'));
    tabWealth.classList.add('processact');
    li1.classList.remove('ws-card-hidden');
    li2.classList.remove('ws-card-hidden');
    CreationEnhancer._syncProductExpressState();
  };
  proc1.appendChild(tabWealth);

  const lsMap = new Map([[
    'ws_poi_quick_proposal',
    JSON.stringify({
      type: 'ws_poi_quick_proposal',
      timestamp: Date.now(),
      planKey: '养老年金',
      planLabel: '养老年金',
      expressTab: '财富',
      searchHint: '养老',
      client: { name: '王先生', age: 36, birthday: '1990-01-01', gender: 'M' }
    })
  ]]);

  global.localStorage = {
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => lsMap.set(k, String(v)),
    removeItem: (k) => lsMap.delete(k)
  };

  try {
    CreationEnhancer._enhanceProductExpress();
    await new Promise((r) => setTimeout(r, 20));

    const banner = doc.getElementById('wsExpressQuickBanner');
    assert.ok(banner, 'quick proposal banner must be rendered');
    assert.ok(banner.textContent.includes('王先生') && banner.textContent.includes('36岁'));
    assert.equal(wealthTabClicked, 1, 'must auto-click matching 财富 tab');

    const searchInp = doc.querySelector('#wsProductExpressToolbar .ws-product-search-input');
    assert.equal(searchInp.value, '养老');
    assert.equal(li1.classList.contains('ws-card-hidden'), false);
    assert.equal(li2.classList.contains('ws-card-hidden'), true);

    const cancelBtn = banner.querySelector('button');
    cancelBtn.dispatchEvent({ type: 'click' });
    assert.equal(lsMap.has('ws_poi_quick_proposal'), false);
    assert.equal(doc.getElementById('wsExpressQuickBanner'), null);
  } finally {
    global.localStorage = prevLS;
  }
});

test('CreationEnhancer._enhanceProductExpress auto-clicks exact productCode card once when selected from POI popover', async () => {
  const { li1, li2 } = setupProductExpressDom();
  let li1Clicks = 0;
  let li2Clicks = 0;
  li1.click = () => { li1Clicks += 1; };
  li2.click = () => { li2Clicks += 1; };

  const prevLS = global.localStorage;
  const prevRAF = global.requestAnimationFrame;
  global.requestAnimationFrame = (fn) => { if (typeof fn === 'function') fn(); return 0; };
  const lsMap = new Map([[
    'ws_poi_quick_proposal',
    JSON.stringify({
      type: 'ws_poi_quick_proposal',
      timestamp: Date.now(),
      planKey: '节税',
      planLabel: '个人养老金产品组',
      productCode: 'G_PPB',
      productName: '个人养老金产品组',
      expressTab: '税优',
      searchHint: 'G_PPB',
      client: { name: '林女士', age: 35, birthday: '1991-06-18', gender: 'F' }
    })
  ]]);
  global.localStorage = {
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => lsMap.set(k, String(v)),
    removeItem: (k) => lsMap.delete(k)
  };

  try {
    CreationEnhancer._enhanceProductExpress();
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(li1Clicks, 1, 'must auto-click matching productCode card once');
    assert.equal(li2Clicks, 0, 'must not click non-matching cards');
  } finally {
    global.localStorage = prevLS;
    global.requestAnimationFrame = prevRAF;
  }
});

test('CreationEnhancer._enhanceProductExpress does not re-trigger MutationObserver or rewrite localStorage in a loop', async () => {
  const { doc, listsEl } = setupProductExpressDom();

  const observers = [];
  let observerTriggerCount = 0;

  class MockMutationObserver {
    constructor(cb) {
      this._cb = cb;
      this._target = null;
      this._queue = [];
      this._scheduled = false;
      observers.push(this);
    }
    observe(target) {
      this._target = target;
    }
    disconnect() {
      this._target = null;
      this._queue = [];
    }
    takeRecords() {
      const rec = this._queue.slice();
      this._queue = [];
      return rec;
    }
    _notify(rec) {
      if (!this._target) return;
      this._queue.push(rec);
      if (!this._scheduled) {
        this._scheduled = true;
        queueMicrotask(() => {
          this._scheduled = false;
          if (!this._target || this._queue.length === 0) return;
          const batch = this._queue.splice(0);
          observerTriggerCount += 1;
          this._cb(batch, this);
        });
      }
    }
  }

  const emitChildList = (target) => {
    for (const obs of observers) {
      if (!obs._target) continue;
      let cur = target;
      while (cur) {
        if (cur === obs._target) {
          obs._notify({ type: 'childList', target });
          break;
        }
        cur = cur.parentNode;
      }
    }
  };

  // Instrument all nodes in doc so textContent / appendChild / insertBefore emit real childList mutations
  const wrapNode = (el) => {
    if (!el || el._wsWrapped) return;
    el._wsWrapped = true;
    const origAppend = el.appendChild.bind(el);
    el.appendChild = (child) => {
      const res = origAppend(child);
      wrapNode(child);
      emitChildList(el);
      return res;
    };
    const origInsertBefore = el.insertBefore.bind(el);
    el.insertBefore = (child, ref) => {
      const res = origInsertBefore(child, ref);
      wrapNode(child);
      emitChildList(el);
      return res;
    };
    const desc = Object.getOwnPropertyDescriptor(el, 'textContent');
    if (desc && desc.set && desc.get) {
      Object.defineProperty(el, 'textContent', {
        get: desc.get,
        set(v) {
          desc.set.call(el, v);
          emitChildList(el);
        },
        configurable: true
      });
    }
    (el.children || []).forEach(wrapNode);
  };
  wrapNode(doc.body);
  const origCreateEl = doc.createElement.bind(doc);
  doc.createElement = (tag) => {
    const node = origCreateEl(tag);
    wrapNode(node);
    return node;
  };

  let cacheWrites = 0;
  const lsMap = new Map();
  const prevLS = global.localStorage;
  const prevMO = global.MutationObserver;
  global.localStorage = {
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => {
      if (k === 'ws_express_products_cache_v1') cacheWrites += 1;
      lsMap.set(k, String(v));
    },
    removeItem: (k) => lsMap.delete(k)
  };
  global.MutationObserver = MockMutationObserver;

  try {
    CreationEnhancer._enhanceProductExpress();
    await new Promise((r) => setTimeout(r, 160));

    assert.equal(cacheWrites, 1, 'initial product express sync must write cache only once');
    assert.equal(observerTriggerCount, 0, 'observer must not self-trigger after initial sync');
    assert.equal(doc.getElementById('wsProductExpressCountBadge').textContent, '本类 2 项');

    // Simulate external AIA DOM update adding a 3rd product
    const li3 = doc.createElement('li');
    li3.setAttribute('data-code', 'G_NEW');
    const txt3 = doc.createElement('div');
    txt3.className = 'product_txt';
    txt3.textContent = '友邦新产品计划';
    li3.appendChild(txt3);
    listsEl.appendChild(li3);

    await new Promise((r) => setTimeout(r, 100));

    assert.equal(doc.getElementById('wsProductExpressCountBadge').textContent, '本类 3 项');
    assert.equal(cacheWrites, 2, 'cache should update once when product list actually changes');
    assert.equal(observerTriggerCount, 1, 'observer should fire exactly once for the external DOM change');
  } finally {
    observers.forEach((o) => o.disconnect());
    global.MutationObserver = prevMO;
    global.localStorage = prevLS;
  }
});

test('CreationEnhancer._enhanceProductExpress expands multi-tab sections, toggles favorites, and filters by favorites', () => {
  const { doc, proc1, li1 } = setupProductExpressDom();
  const prevLS = global.localStorage;
  const lsMap = new Map();
  global.localStorage = {
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => lsMap.set(k, String(v)),
    removeItem: (k) => lsMap.delete(k)
  };

  try {
    const tab2 = doc.createElement('div');
    tab2.textContent = '财富';
    proc1.appendChild(tab2);

    CreationEnhancer._enhanceProductExpress();

    const sectionsRoot = doc.getElementById('wsProductExpressSections');
    assert.ok(sectionsRoot);
    assert.equal(sectionsRoot.hidden, false);
    const sections = sectionsRoot.querySelectorAll('.ws-express-section');
    assert.equal(sections.length, 2, 'must render expanded section for every visible tab');

    const favBtn = sections[0].querySelector('.ws-fav-btn');
    assert.ok(favBtn, 'expanded express card must include favorite button');
    assert.equal(favBtn.textContent, '☆');

    favBtn.dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} });
    assert.equal(favBtn.textContent, '★');
    const savedFavs = JSON.parse(lsMap.get('ws_favorite_products') || '[]');
    assert.ok(savedFavs.includes('G_PPB'), 'favorite product code must be saved to ws_favorite_products');

    const favFilterBtn = doc.getElementById('wsProductExpressFavBtn');
    assert.ok(favFilterBtn);
    favFilterBtn.dispatchEvent({ type: 'click' });
    assert.equal(favFilterBtn.classList.contains('ws-chip-active'), true);
    assert.equal(doc.getElementById('wsProductExpressCountBadge').textContent, '筛选 1 / 2 项');
    assert.equal(li1.classList.contains('ws-card-hidden'), false);
  } finally {
    global.localStorage = prevLS;
  }
});

test('CreationEnhancer._enhancePremiumStep auto-fills 12000 premium for personal pension products when empty or zero', async () => {
  const doc = {
    body: null,
    createElement: (tag) => {
      const el = createFakeElement(tag, doc);
      el.removeAttribute = (k) => { delete el[k]; el.attributes?.delete?.(k); };
      el.remove = () => { if (el.parentNode) el.parentNode.removeChild(el); };
      el.insertAdjacentElement = (pos, newEl) => {
        if (el.parentNode) el.parentNode.insertBefore(newEl, el);
      };
      return el;
    },
    createTextNode: (txt) => ({ nodeType: 3, textContent: String(txt), parentNode: null, children: [] }),
    getElementById: (id) => doc.body.querySelector('#' + id),
    querySelector: (sel) => doc.body.querySelector(sel),
    querySelectorAll: (sel) => doc.body.querySelectorAll(sel)
  };
  doc.body = createFakeElement('body', doc);

  const contain = doc.createElement('div');
  contain.className = 'contain2';
  doc.body.appendChild(contain);

  const multi = doc.createElement('div');
  multi.id = 'multipleJsbf';
  contain.appendChild(multi);

  function buildCard(id, planName, mainName, premVal) {
    const card = doc.createElement('div');
    card.className = 'panel product_table';
    card.id = id;
    const titleBox = doc.createElement('div');
    titleBox.className = 'jsbfTitle';
    const pn = doc.createElement('span');
    pn.className = 'planName';
    pn.textContent = planName;
    titleBox.appendChild(pn);
    card.appendChild(titleBox);

    const tdName = doc.createElement('td');
    tdName.setAttribute('rel', 'mainRisksName');
    tdName.textContent = mainName;
    card.appendChild(tdName);

    const tdPrem = doc.createElement('td');
    tdPrem.setAttribute('rel', 'mainRiskspreniumEnable');
    const inp = doc.createElement('input');
    inp.type = 'text';
    inp.id = 'baofeiId_' + id;
    inp.value = premVal;
    let inputEvents = 0;
    inp.addEventListener('input', () => { inputEvents += 1; });
    inp._getInputEvents = () => inputEvents;
    tdPrem.appendChild(inp);
    card.appendChild(tdPrem);

    let calcClicks = 0;
    const calcBtn = doc.createElement('a');
    calcBtn.setAttribute('onclick', 'stepOneEventMoney(0)');
    calcBtn.textContent = '计算保费';
    calcBtn.insertAdjacentElement = (pos, el) => card.insertBefore(el, calcBtn);
    calcBtn.addEventListener('click', () => { calcClicks += 1; });
    calcBtn.click = () => calcBtn.dispatchEvent({ type: 'click' });
    card.appendChild(calcBtn);
    multi.appendChild(card);
    return { card, inp, calcBtn, getCalcClicks: () => calcClicks };
  }

  const pensionEmpty = buildCard('c0', '>利享年年2026年金保险（分红型）', '主险:>利享年年2026年金保险（分红型）', '');
  const pensionExisting = buildCard('c1', '>优享未来（2025）A款', '主险:>优享未来（2025）A款', '20000');
  const normalCard = buildCard('c2', '>传世盈佳终身寿险', '主险:>传世盈佳终身寿险', '');

  const prevDoc = global.document;
  const prevWin = global.window;
  const prevLS = global.localStorage;
  const prevMO = global.MutationObserver;
  const lsMap = new Map();
  global.document = doc;
  global.window = { location: { pathname: '/NewSIS/SIS/web/calculaedPremium/calculaedPremium_1_multiple_all.html' } };
  global.MutationObserver = function () { return { observe() {}, disconnect() {} }; };
  global.localStorage = {
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => lsMap.set(k, String(v)),
    removeItem: (k) => lsMap.delete(k)
  };

  try {
    CreationEnhancer._enhancePremiumStep();
    assert.equal(pensionEmpty.inp.value, '12000', 'empty personal pension premium must be auto-filled to 12000');
    assert.equal(pensionEmpty.inp._getInputEvents(), 1, 'auto-fill must dispatch input event');
    assert.equal(pensionExisting.inp.value, '20000', 'existing non-zero premium must not be overwritten');
    assert.equal(normalCard.inp.value, '', 'non-pension product must remain empty');

    // Partial fill (e.g. a rider premium input is empty) must NOT auto-calculate
    const partialCard = buildCard('c4', '>传世盈佳终身寿险', '主险:>传世盈佳终身寿险', '10000');
    const riderInp = doc.createElement('input');
    riderInp.type = 'text';
    riderInp.id = 'baofeiId_rider_c4';
    riderInp.value = '';
    partialCard.card.appendChild(riderInp);
    CreationEnhancer._enhancePremiumStep();

    await new Promise((r) => setTimeout(r, 90));
    assert.equal(pensionEmpty.getCalcClicks(), 1, 'pension card auto-filled to 12000 must auto-calculate once');
    assert.equal(pensionExisting.getCalcClicks(), 1, 'already-filled card must auto-calculate once');
    assert.equal(normalCard.getCalcClicks(), 0, 'empty non-pension card must not auto-calculate');
    assert.equal(partialCard.getCalcClicks(), 0, 'partially-filled card must not auto-calculate');

    // Re-running bind/enhance must not re-trigger auto-calculate
    CreationEnhancer._enhancePremiumStep();
    await new Promise((r) => setTimeout(r, 90));
    assert.equal(pensionEmpty.getCalcClicks(), 1, 'auto-calculate must not fire repeatedly');

    // Also test directData optionalCode === G_PPB matching
    lsMap.set('directData', JSON.stringify({ optionalCode: 'G_PPB' }));
    const expressGppb = buildCard('c3', '>其他养老产品', '主险:>其他养老产品', '0');
    CreationEnhancer._enhancePremiumStep();
    assert.equal(expressGppb.inp.value, '12000', 'G_PPB directData product must auto-fill 12000 when zero');
  } finally {
    global.document = prevDoc;
    global.window = prevWin;
    global.localStorage = prevLS;
    global.MutationObserver = prevMO;
  }
});

test('CreationEnhancer._enhanceOverviewStep auto-skips overview after step-premium but does not skip when returning from proposal-view', async () => {
  function setupOverviewDom(referrer) {
    const doc = {
      body: null,
      referrer: referrer || '',
      createElement: (tag) => {
        const el = createFakeElement(tag, doc);
        el.removeAttribute = (k) => { delete el[k]; el.attributes?.delete?.(k); };
        el.insertAdjacentElement = (pos, newEl) => {
          if (el.parentNode) el.parentNode.insertBefore(newEl, el);
        };
        return el;
      },
      createTextNode: (txt) => ({ nodeType: 3, textContent: String(txt), parentNode: null, children: [] }),
      getElementById: (id) => doc.body.querySelector('#' + id),
      querySelector: (sel) => doc.body.querySelector(sel),
      querySelectorAll: (sel) => doc.body.querySelectorAll(sel)
    };
    doc.body = createFakeElement('body', doc);
    const contain = doc.createElement('div');
    contain.className = 'contain2';
    doc.body.appendChild(contain);

    const btnBox = doc.createElement('div');
    btnBox.className = 'prev_next_btn';
    const prevBtn = doc.createElement('a');
    prevBtn.className = 'lastStep';
    prevBtn.textContent = '上一步';
    let nextClicks = 0;
    const nextBtn = doc.createElement('a');
    nextBtn.textContent = '生成建议书';
    nextBtn.addEventListener('click', () => { nextClicks += 1; });
    nextBtn.click = () => nextBtn.dispatchEvent({ type: 'click' });
    btnBox.appendChild(prevBtn);
    btnBox.appendChild(nextBtn);
    contain.appendChild(btnBox);

    return { doc, getNextClicks: () => nextClicks };
  }

  const prevDoc = global.document;
  const prevWin = global.window;
  const prevLS = global.localStorage;
  const prevMO = global.MutationObserver;
  const lsMap = new Map();
  global.MutationObserver = function () { return { observe() {}, disconnect() {} }; };
  global.localStorage = {
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => lsMap.set(k, String(v)),
    removeItem: (k) => lsMap.delete(k)
  };

  try {
    // 1. Forward from step-premium via ws_skip_overview_ts
    lsMap.set('ws_skip_overview_ts', String(Date.now()));
    const ov1 = setupOverviewDom('');
    global.document = ov1.doc;
    global.window = { location: { pathname: '/NewSIS/SIS/web/createRecommendation/profitShowIndex.html' } };
    CreationEnhancer._enhanceOverviewStep();
    await new Promise((r) => setTimeout(r, 90));
    assert.equal(ov1.getNextClicks(), 1, 'must auto-click 生成建议书 once when coming from step-premium');
    assert.equal(lsMap.has('ws_skip_overview_ts'), false, 'must clear ws_skip_overview_ts after skipping');

    // 2. Forward via calculaedPremium referrer even without localStorage flag
    const ov2 = setupOverviewDom('https://m.aia.com.cn/NewSIS/SIS/web/calculaedPremium/calculaedPremium_1_multiple_all.html');
    global.document = ov2.doc;
    CreationEnhancer._enhanceOverviewStep();
    await new Promise((r) => setTimeout(r, 90));
    assert.equal(ov2.getNextClicks(), 1, 'must auto-skip when referrer is calculaedPremium');

    // 3. Returning from proposal-view must NOT auto-skip
    lsMap.set('ws_skip_overview_ts', String(Date.now()));
    const ov3 = setupOverviewDom('https://m.aia.com.cn/NewSIS/SIS/web/recommendation/recommendation-new.html');
    global.document = ov3.doc;
    CreationEnhancer._enhanceOverviewStep();
    await new Promise((r) => setTimeout(r, 90));
    assert.equal(ov3.getNextClicks(), 0, 'must not auto-skip when returning from proposal-view');
    assert.equal(lsMap.has('ws_skip_overview_ts'), false, 'must clear stale flag when returning from proposal-view');
  } finally {
    global.document = prevDoc;
    global.window = prevWin;
    global.localStorage = prevLS;
    global.MutationObserver = prevMO;
  }
});

test('CreationEnhancer._enhancePremiumStep auto-fills minimum coverage when low-coverage popup or alert appears', async () => {
  const doc = {
    body: null,
    createElement: (tag) => {
      const el = createFakeElement(tag, doc);
      el.removeAttribute = (k) => { delete el[k]; el.attributes?.delete?.(k); };
      el.remove = () => { if (el.parentNode) el.parentNode.removeChild(el); };
      el.insertAdjacentElement = (pos, newEl) => {
        if (el.parentNode) el.parentNode.insertBefore(newEl, el);
      };
      return el;
    },
    createTextNode: (txt) => ({ nodeType: 3, textContent: String(txt), parentNode: null, children: [] }),
    getElementById: (id) => doc.body.querySelector('#' + id),
    querySelector: (sel) => doc.body.querySelector(sel),
    querySelectorAll: (sel) => doc.body.querySelectorAll(sel)
  };
  doc.body = createFakeElement('body', doc);

  const contain = doc.createElement('div');
  contain.className = 'contain2';
  doc.body.appendChild(contain);

  const multi = doc.createElement('div');
  multi.id = 'multipleJsbf';
  contain.appendChild(multi);

  const card = doc.createElement('div');
  card.className = 'panel product_table';
  card.id = 'card_cov';
  const tdCov = doc.createElement('td');
  tdCov.setAttribute('rel', 'mainRiskscoverageEnable');
  const covInp = doc.createElement('input');
  covInp.type = 'text';
  covInp.id = 'baoe_0';
  covInp.value = '10000';
  let covChanges = 0;
  covInp.addEventListener('change', () => { covChanges += 1; });
  const unitFont = doc.createElement('font');
  unitFont.textContent = '元';
  tdCov.appendChild(covInp);
  tdCov.appendChild(unitFont);
  card.appendChild(tdCov);

  const tdPrem = doc.createElement('td');
  tdPrem.setAttribute('rel', 'mainRiskspreniumEnable');
  const premInp = doc.createElement('input');
  premInp.type = 'text';
  premInp.id = 'baofei_0';
  premInp.value = '';
  tdPrem.appendChild(premInp);
  card.appendChild(tdPrem);

  let calcClicks = 0;
  const calcBtn = doc.createElement('a');
  calcBtn.setAttribute('onclick', 'stepOneEventMoney(0)');
  calcBtn.textContent = '计算保费';
  calcBtn.insertAdjacentElement = (pos, el) => card.insertBefore(el, calcBtn);
  calcBtn.click = () => { calcClicks += 1; };
  card.appendChild(calcBtn);
  multi.appendChild(card);

  const prevDoc = global.document;
  const prevWin = global.window;
  const prevLS = global.localStorage;
  const prevMO = global.MutationObserver;

  let popupObserverCb = null;
  let origAlertCalls = 0;
  global.document = doc;
  global.window = {
    location: { pathname: '/NewSIS/SIS/web/calculaedPremium/calculaedPremium_1_multiple_all.html' },
    alert: () => { origAlertCalls += 1; }
  };
  global.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  global.MutationObserver = function (cb) {
    const obs = {
      observe: (target) => {
        if (target === doc.body) popupObserverCb = cb;
      },
      disconnect() {}
    };
    return obs;
  };

  try {
    CreationEnhancer._enhancePremiumStep();
    assert.ok(popupObserverCb, 'body MutationObserver must be registered');

    // 1. Layer popup: "基本保额不能低于50,000元"
    const layer = doc.createElement('div');
    layer.className = 'layui-layer layui-layer-dialog';
    const content = doc.createElement('div');
    content.className = 'layui-layer-content';
    content.textContent = '基本保额不能低于50,000元';
    let dismissed = false;
    const okBtn = doc.createElement('a');
    okBtn.className = 'layui-layer-btn0';
    okBtn.click = () => { dismissed = true; };
    layer.appendChild(content);
    layer.appendChild(okBtn);
    doc.body.appendChild(layer);
    popupObserverCb([{ addedNodes: [layer] }]);

    assert.equal(covInp.value, '50000');
    assert.equal(covChanges, 1);
    assert.equal(dismissed, true, 'low-coverage popup must be auto-dismissed');
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(calcClicks, 1, 'should auto-recalculate after filling min coverage');

    // 2. Layer popup with 万元 unit ("最低基本保额为10万元") converts to 100000 for 元 input
    const layerWan = doc.createElement('div');
    layerWan.className = 'layui-layer layui-layer-dialog';
    layerWan.textContent = '最低基本保额为10万元';
    doc.body.appendChild(layerWan);
    popupObserverCb([{ addedNodes: [layerWan] }]);
    assert.equal(covInp.value, '100000');

    // 3. Upper-bound popup ("保额不能高于500000元") must NOT overwrite input
    const layerHigh = doc.createElement('div');
    layerHigh.className = 'layui-layer layui-layer-dialog';
    layerHigh.textContent = '保额不能高于500000元';
    doc.body.appendChild(layerHigh);
    popupObserverCb([{ addedNodes: [layerHigh] }]);
    assert.equal(covInp.value, '100000');

    // 4. Native window.alert low-coverage message ("保额过低，最低保额为120000元")
    global.window.alert('保额过低，最低保额为120000元');
    assert.equal(covInp.value, '120000');
    assert.equal(origAlertCalls, 0, 'intercepted low-coverage alert must not block user');
  } finally {
    global.document = prevDoc;
    global.window = prevWin;
    global.localStorage = prevLS;
    global.MutationObserver = prevMO;
  }
});

test('CreationEnhancer._enhancePremiumStep auto-calculates when all editable premium/coverage inputs are filled', async () => {
  const prevDoc = global.document;
  const prevWin = global.window;
  const prevLS = global.localStorage;
  const prevMO = global.MutationObserver;

  const doc = {
    body: null,
    createElement: (tag) => {
      const el = createFakeElement(tag, doc);
      el.removeAttribute = (k) => { delete el[k]; el.attributes?.delete?.(k); };
      el.remove = () => { if (el.parentNode) el.parentNode.removeChild(el); };
      el.insertAdjacentElement = (pos, newEl) => {
        if (el.parentNode) el.parentNode.insertBefore(newEl, el);
      };
      return el;
    },
    createTextNode: (txt) => ({ nodeType: 3, textContent: String(txt), parentNode: null, children: [] }),
    getElementById: (id) => doc.body.querySelector('#' + id),
    querySelector: (sel) => doc.body.querySelector(sel),
    querySelectorAll: (sel) => doc.body.querySelectorAll(sel)
  };
  doc.body = createFakeElement('body', doc);
  const contain = doc.createElement('div');
  contain.className = 'contain2';
  doc.body.appendChild(contain);

  const card = doc.createElement('div');
  card.className = 'panel product_table';
  card.id = 'planCardAutoCalc';

  const premCell = doc.createElement('td');
  premCell.setAttribute('rel', 'mainRiskspreniumEnable');
  const premInp = doc.createElement('input');
  premInp.id = 'baofei_1';
  premInp.value = '';
  premCell.appendChild(premInp);

  const covCell = doc.createElement('td');
  covCell.setAttribute('rel', 'mainRiskscoverageEnable');
  const covInp = doc.createElement('input');
  covInp.id = 'baoe_1';
  covInp.value = '';
  covCell.appendChild(covInp);

  let calcClicks = 0;
  const calcBtn = doc.createElement('a');
  calcBtn.setAttribute('onclick', 'stepOneEventMoney(0)');
  calcBtn.textContent = '计算保费';
  calcBtn.click = () => { calcClicks += 1; };

  card.appendChild(premCell);
  card.appendChild(covCell);
  card.appendChild(calcBtn);
  contain.appendChild(card);

  global.document = doc;
  global.window = {
    document: doc,
    location: { pathname: '/NewSIS/SIS/web/calculaedPremium/calculaedPremium_1_multiple_all.html' },
    innerWidth: 1280,
    innerHeight: 800
  };
  global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  global.MutationObserver = function () { return { observe() {}, disconnect() {} }; };

  try {
    CreationEnhancer._enhancePremiumStep();
    assert.equal(calcClicks, 0, 'must not calculate when inputs are empty');

    // Fill only one of two editable inputs -> must NOT auto-calculate yet
    premInp.value = '50000';
    premInp.dispatchEvent({ type: 'input', target: premInp, bubbles: true });
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(calcClicks, 0, 'must wait until all editable premium/coverage inputs are filled');

    // Fill second editable input and trigger change -> auto-calculates once
    covInp.value = '100000';
    covInp.dispatchEvent({ type: 'change', target: covInp, bubbles: true });
    await new Promise((r) => setTimeout(r, 160));
    assert.equal(calcClicks, 1, 'must auto-calculate once all editable inputs are filled');

    // Re-firing change with identical values must NOT duplicate calculation
    covInp.dispatchEvent({ type: 'change', target: covInp, bubbles: true });
    await new Promise((r) => setTimeout(r, 160));
    assert.equal(calcClicks, 1, 'must not re-calculate when values signature is unchanged');
  } finally {
    global.document = prevDoc;
    global.window = prevWin;
    global.localStorage = prevLS;
    global.MutationObserver = prevMO;
  }
});

test('CreationEnhancer._enhanceProductExpress hides favorites and 仅看收藏 for non-member expired users', () => {
  const { doc } = setupProductExpressDom();
  const prevWS = global.WonderSIS;

  let currentSnap = {
    entitlements: {
      proposalProActive: false,
      subscriptionTier: null,
      trialActive: false,
      trialDaysLeft: 0
    }
  };

  try {
    const AccountClient = require('../src/core/account-client');
    global.WonderSIS = {
      AccountClient: Object.assign({}, AccountClient, {
        getCachedSnapshot: () => currentSnap
      })
    };

    CreationEnhancer._enhanceProductExpress();
    assert.equal(doc.getElementById('wsProductExpressFavBtn'), null, 'non-member must not see 仅看收藏 button');
    assert.equal(doc.querySelector('.ws-fav-btn'), null, 'non-member must not see favorite star button');

    currentSnap = {
      entitlements: {
        proposalProActive: true,
        subscriptionTier: 'basic',
        subscriptionExpiresAt: Date.now() + 86400000 * 30
      }
    };
    const oldToolbar = doc.getElementById('wsProductExpressToolbar');
    if (oldToolbar && oldToolbar.parentNode) oldToolbar.parentNode.removeChild(oldToolbar);
    CreationEnhancer._enhanceProductExpress();
    assert.ok(doc.getElementById('wsProductExpressFavBtn'), 'member must see 仅看收藏 button');
    assert.ok(doc.querySelector('.ws-fav-btn'), 'member must see favorite star button');
  } finally {
    global.WonderSIS = prevWS;
  }
});

test('CreationEnhancer._enhanceOverviewStep waits for calculateBenefitA before clicking 生成建议书 and hides overview via early-init', async () => {
  const prevDoc = global.document;
  const prevWin = global.window;
  const prevLS = global.localStorage;

  const { doc, setBodyChildren } = (() => {
    const d = setupProductExpressDom().doc;
    return { doc: d, setBodyChildren: () => {} };
  })();
  void setBodyChildren;

  doc.referrer = 'https://m.aia.com.cn/NewSIS/SIS/web/calculaedPremium/calculaedPremium_1_multiple_all.html';
  doc.readyState = 'complete';
  const contain = doc.createElement('div');
  contain.className = 'contain2';
  const btnWrap = doc.createElement('div');
  btnWrap.className = 'prev_next_btn';
  const buildBtn = doc.createElement('a');
  buildBtn.className = 'buildProposal';
  buildBtn.textContent = '生成建议书';
  let buildClicks = 0;
  buildBtn.click = () => { buildClicks += 1; };
  btnWrap.appendChild(buildBtn);
  contain.appendChild(btnWrap);
  doc.body.appendChild(contain);

  const lsMap = new Map([
    ['ws_skip_overview_ts', String(Date.now())],
    ['saveRecommendationDataList', JSON.stringify([{ proposalId: 'P1' }])]
  ]);
  global.document = doc;
  global.window = {
    location: { pathname: '/NewSIS/SIS/web/profitDemo/profitShowIndex-multiple.html' },
    zhaohui: true,
    saveRecommendationDataList: [{ proposalId: 'P1' }]
  };
  global.localStorage = {
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => lsMap.set(k, String(v)),
    removeItem: (k) => lsMap.delete(k)
  };

  try {
    // 1. early-init 在 step-overview + calculaedPremium referrer 时应立即可见隐藏标记 ws-overview-skipping
    const earlyCode = fs.readFileSync(path.join(ROOT, 'src/content/early-init.js'), 'utf8');
    const cssTheme = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
    assert.ok(earlyCode.includes('ws-overview-skipping'), 'early-init must mark ws-overview-skipping');
    assert.ok(cssTheme.includes('html.ws-enabled.ws-overview-skipping[data-ws-page="step-overview"] body'), 'CSS must hide overview body while skipping');

    // 2. calculateBenefitA 未就绪前，不应提前点击生成建议书
    CreationEnhancer._enhanceOverviewStep();
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(buildClicks, 0, 'must wait until calculateBenefitA is populated');

    // 3. calculateBenefitA 就绪后，自动点击生成建议书
    global.window.saveRecommendationDataList[0].calculateBenefitA = { proposalId: 'P1', benefitList: [] };
    lsMap.set('saveRecommendationDataList', JSON.stringify(global.window.saveRecommendationDataList));
    await new Promise((r) => setTimeout(r, 180));
    assert.equal(buildClicks, 1, 'must auto-click 生成建议书 once calculateBenefitA is ready');
  } finally {
    global.document = prevDoc;
    global.window = prevWin;
    global.localStorage = prevLS;
  }
});

test('CreationEnhancer._safeClickElement dispatches MouseEvent instead of navigating javascript: URLs under MV3 CSP', () => {
  const prevMouseEvent = global.MouseEvent;
  function FakeMouseEvent(type, init) {
    this.type = type;
    this.bubbles = Boolean(init && init.bubbles);
    this.cancelable = Boolean(init && init.cancelable);
  }
  global.MouseEvent = FakeMouseEvent;

  try {
    let nativeNavClicks = 0;
    let dispatchedEvents = [];
    const jsAnchor = {
      tagName: 'A',
      getAttribute: (k) => (k === 'href' ? 'javascript:;' : null),
      click: () => { nativeNavClicks += 1; },
      dispatchEvent: (ev) => { dispatchedEvents.push(ev); return true; }
    };
    CreationEnhancer._safeClickElement(jsAnchor);
    assert.equal(nativeNavClicks, 0, 'must NOT call native .click() on javascript:; anchor');
    assert.equal(dispatchedEvents.length, 1, 'must dispatch MouseEvent click');
    assert.equal(dispatchedEvents[0].type, 'click');

    let jsFnNavClicks = 0;
    let jsFnDispatched = [];
    const jsFnListeners = [];
    let jsFnDefaultPrevented = false;
    const jsFnAnchor = {
      tagName: 'A',
      getAttribute: (k) => (k === 'href' ? 'javascript:toggleGoodStart()' : null),
      click: () => { jsFnNavClicks += 1; },
      addEventListener: (type, fn, capture) => {
        if (type === 'click' && !capture) jsFnListeners.push(fn);
      },
      removeEventListener: (type, fn, capture) => {
        if (type === 'click' && !capture) {
          const idx = jsFnListeners.indexOf(fn);
          if (idx !== -1) jsFnListeners.splice(idx, 1);
        }
      },
      dispatchEvent: (ev) => {
        ev.defaultPrevented = false;
        ev.preventDefault = () => { ev.defaultPrevented = true; };
        jsFnDispatched.push(ev);
        jsFnListeners.slice().forEach((fn) => fn(ev));
        jsFnDefaultPrevented = ev.defaultPrevented;
        return !ev.defaultPrevented;
      }
    };
    CreationEnhancer._safeClickElement(jsFnAnchor);
    assert.equal(jsFnNavClicks, 0, 'must NOT call native .click() on javascript:fn() anchor');
    assert.equal(jsFnDispatched.length, 1, 'must dispatch MouseEvent click on javascript:fn() anchor');
    assert.equal(jsFnDefaultPrevented, true, 'must preventDefault() on javascript: anchor click to avoid MV3 CSP block');
    assert.equal(jsFnListeners.length, 0, 'must clean up temporary preventDefault listener');

    let normalClicks = 0;
    const normalBtn = {
      tagName: 'BUTTON',
      getAttribute: () => null,
      click: () => { normalClicks += 1; },
      dispatchEvent: () => true
    };
    CreationEnhancer._safeClickElement(normalBtn);
    assert.equal(normalClicks, 1, 'non-javascript button still uses normal .click()');
  } finally {
    global.MouseEvent = prevMouseEvent;
  }
});

test('CreationEnhancer._enhanceProductExpress defaults 仅看收藏 to active when member has favorites', () => {
  const { doc, li1, li2 } = setupProductExpressDom();
  const prevWS = global.WonderSIS;
  const prevLS = global.localStorage;
  const lsStore = new Map([['ws_favorite_products', JSON.stringify(['G_PPB'])]]);

  global.localStorage = {
    getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
    setItem: (k, v) => lsStore.set(k, String(v)),
    removeItem: (k) => lsStore.delete(k)
  };

  try {
    const AccountClient = require('../src/core/account-client');
    global.WonderSIS = {
      AccountClient: Object.assign({}, AccountClient, {
        getCachedSnapshot: () => ({
          entitlements: {
            proposalProActive: true,
            subscriptionTier: 'basic',
            subscriptionExpiresAt: Date.now() + 86400000 * 30
          }
        })
      })
    };

    CreationEnhancer._enhanceProductExpress();
    const favBtn = doc.getElementById('wsProductExpressFavBtn');
    assert.ok(favBtn, 'member must see 仅看收藏 button');
    assert.equal(favBtn.classList.contains('ws-chip-active'), true, '仅看收藏 must default to active when member has favorites');

    assert.equal(li1.classList.contains('ws-card-hidden'), false, 'favorited card must remain visible');
    assert.equal(li2.classList.contains('ws-card-hidden'), true, 'non-favorited card must be hidden by default');
    assert.equal(doc.getElementById('wsProductExpressCountBadge').textContent, '筛选 1 / 2 项');
  } finally {
    global.WonderSIS = prevWS;
    global.localStorage = prevLS;
  }
});

test('CreationEnhancer formats pay-until-age hint and resolves insured age from saveRecommendationData', () => {
  assert.equal(CreationEnhancer._getPayUntilAgeHint('交至54周岁', 43), '（缴费11年）');
  assert.equal(CreationEnhancer._getPayUntilAgeHint('交至57周岁', 35), '（缴费22年）');
  assert.equal(CreationEnhancer._getPayUntilAgeHint('交至64岁', 40), '（缴费24年）');
  assert.equal(CreationEnhancer._getPayUntilAgeHint('20年交', 35), '');
  assert.equal(CreationEnhancer._getPayUntilAgeHint('至79周岁', 35), '');
  assert.equal(CreationEnhancer._getPayUntilAgeHint('交至30周岁', 35), '');
  assert.equal(CreationEnhancer._getPayUntilAgeHint('交至54周岁', null), '');

  const prevLS = global.localStorage;
  const prevWin = global.window;
  try {
    global.window = {};
    const store = new Map([
      ['saveRecommendationData', JSON.stringify({
        customerList: [
          { customerType: '1', age: '38' },
          { customerType: '2', age: '43' }
        ]
      })]
    ]);
    global.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null) };
    assert.equal(CreationEnhancer._getInsuredAgeForRadioHint(), 43);

    store.set('saveRecommendationData', JSON.stringify({
      customerList: [{ customerType: '1', age: '30' }]
    }));
    assert.equal(CreationEnhancer._getInsuredAgeForRadioHint(), 30);

    store.clear();
    assert.equal(CreationEnhancer._getInsuredAgeForRadioHint(), null);
  } finally {
    global.localStorage = prevLS;
    global.window = prevWin;
  }
});
