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

function matchesSimpleSelector(el, selector) {
  if (!el || !selector || el.nodeType === 3 || !el.classList) return false;
  let rest = selector.trim();
  let expectedTag = null;
  const tagMatch = /^([a-zA-Z0-9_-]+)/.exec(rest);
  if (tagMatch) {
    expectedTag = tagMatch[1].toUpperCase();
    rest = rest.slice(tagMatch[0].length);
  }
  if (expectedTag && el.tagName !== expectedTag) return false;

  const idMatches = rest.match(/#[a-zA-Z0-9_-]+/g) || [];
  for (const idTok of idMatches) {
    if (el.id !== idTok.slice(1)) return false;
  }

  const clsMatches = rest.match(/\.[a-zA-Z0-9_-]+/g) || [];
  for (const clsTok of clsMatches) {
    if (!el.classList.contains(clsTok.slice(1))) return false;
  }

  return Boolean(expectedTag || idMatches.length || clsMatches.length);
}

function createMockElement(tagName, opts = {}) {
  const el = {
    tagName: String(tagName || 'DIV').toUpperCase(),
    id: opts.id || '',
    type: opts.type || '',
    value: opts.value || '',
    checked: Boolean(opts.checked),
    disabled: Boolean(opts.disabled),
    textContent: opts.textContent || '',
    style: Object.assign({}, opts.style || {}),
    dataset: Object.assign({}, opts.dataset || {}),
    attributes: Object.assign({}, opts.attributes || {}),
    children: [],
    parentNode: null,
    parentElement: null,
    listeners: { capture: new Map(), bubble: new Map() },
    classList: createClassList(opts.classes || [])
  };

  Object.defineProperty(el, 'className', {
    get: () => '',
    set: (val) => {
      String(val || '')
        .split(/\s+/)
        .filter(Boolean)
        .forEach((c) => el.classList.add(c));
    }
  });

  Object.defineProperty(el, 'firstChild', {
    get: () => el.children[0] || null
  });

  Object.defineProperty(el, 'nextElementSibling', {
    get: () => {
      if (!el.parentNode) return null;
      const idx = el.parentNode.children.indexOf(el);
      return idx >= 0 ? (el.parentNode.children[idx + 1] || null) : null;
    }
  });

  Object.defineProperty(el, 'previousElementSibling', {
    get: () => {
      if (!el.parentNode) return null;
      const idx = el.parentNode.children.indexOf(el);
      return idx > 0 ? (el.parentNode.children[idx - 1] || null) : null;
    }
  });

  el.setAttribute = (k, v) => {
    if (k === 'id') el.id = String(v);
    else el.attributes[k] = String(v);
  };
  el.getAttribute = (k) => (k === 'id' ? el.id : (el.attributes[k] ?? null));
  el.hasAttribute = (k) => (k === 'id' ? Boolean(el.id) : Object.prototype.hasOwnProperty.call(el.attributes, k));
  el.removeAttribute = (k) => {
    if (k === 'id') el.id = '';
    else delete el.attributes[k];
  };

  el.detachFromParent = () => {
    if (el.parentNode) {
      const idx = el.parentNode.children.indexOf(el);
      if (idx !== -1) el.parentNode.children.splice(idx, 1);
      el.parentNode = null;
      el.parentElement = null;
    }
  };

  el.appendChild = (child) => {
    if (!child || typeof child === 'string') return child;
    if (child.detachFromParent) child.detachFromParent();
    child.parentNode = el;
    child.parentElement = el;
    el.children.push(child);
    return child;
  };

  el.removeChild = (child) => {
    const idx = el.children.indexOf(child);
    if (idx !== -1) {
      el.children.splice(idx, 1);
      child.parentNode = null;
      child.parentElement = null;
    }
    return child;
  };

  el.insertBefore = (newNode, refNode) => {
    if (newNode.detachFromParent) newNode.detachFromParent();
    newNode.parentNode = el;
    newNode.parentElement = el;
    const idx = refNode ? el.children.indexOf(refNode) : -1;
    if (idx === -1) el.children.push(newNode);
    else el.children.splice(idx, 0, newNode);
    return newNode;
  };

  el.insertAdjacentElement = (pos, newNode) => {
    if (pos === 'afterend' && el.parentNode) {
      if (newNode.detachFromParent) newNode.detachFromParent();
      const idx = el.parentNode.children.indexOf(el);
      newNode.parentNode = el.parentNode;
      newNode.parentElement = el.parentNode;
      el.parentNode.children.splice(idx + 1, 0, newNode);
    }
    return newNode;
  };

  el.contains = (target) => {
    let cur = target;
    while (cur) {
      if (cur === el) return true;
      cur = cur.parentNode;
    }
    return false;
  };

  el.closest = (selectorList) => {
    const selectors = String(selectorList)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    let cur = el;
    while (cur) {
      if (selectors.some((sel) => matchesSimpleSelector(cur, sel))) return cur;
      cur = cur.parentNode;
    }
    return null;
  };

  el.addEventListener = (type, fn, useCapture = false) => {
    const bucket = useCapture ? el.listeners.capture : el.listeners.bubble;
    if (!bucket.has(type)) bucket.set(type, []);
    bucket.get(type).push(fn);
  };

  el.dispatchEvent = (evt) => {
    const eventObj = Object.assign({
      target: el,
      defaultPrevented: false,
      propagationStopped: false,
      immediatePropagationStopped: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      stopPropagation() {
        this.propagationStopped = true;
      },
      stopImmediatePropagation() {
        this.immediatePropagationStopped = true;
        this.propagationStopped = true;
      }
    }, evt);

    const chain = [];
    let cur = el;
    while (cur) {
      chain.unshift(cur);
      cur = cur.parentNode;
    }

    for (const node of chain) {
      const capHandlers = node.listeners.capture.get(eventObj.type) || [];
      for (const fn of capHandlers) {
        fn.call(node, eventObj);
        if (eventObj.immediatePropagationStopped) break;
      }
      if (eventObj.propagationStopped) return !eventObj.defaultPrevented;
    }

    for (let i = chain.length - 1; i >= 0; i--) {
      const node = chain[i];
      const bubHandlers = node.listeners.bubble.get(eventObj.type) || [];
      for (const fn of bubHandlers) {
        fn.call(node, eventObj);
        if (eventObj.immediatePropagationStopped) break;
      }
      if (eventObj.propagationStopped) break;
    }
    return !eventObj.defaultPrevented;
  };

  el.click = () => {
    if (el.type === 'radio') el.checked = true;
    el.dispatchEvent({ type: 'click', target: el });
  };

  el.querySelectorAll = (selectorList) => {
    const selectors = String(selectorList)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const out = [];
    const walk = (node) => {
      for (const child of node.children || []) {
        if (selectors.some((sel) => matchesSimpleSelector(child, sel))) {
          out.push(child);
        }
        walk(child);
      }
    };
    walk(el);
    return out;
  };

  el.querySelector = (selectorList) => el.querySelectorAll(selectorList)[0] || null;
  return el;
}

function buildMockDocument(opts = {}) {
  const htmlEl = createMockElement('html');
  const body = createMockElement('body', { classes: opts.wrappedInLayer ? ['bodyHidden'] : [] });
  htmlEl.appendChild(body);

  const leftBar = createMockElement('div', { classes: ['left_bar'] });
  leftBar.appendChild(createMockElement('div', { classes: ['left_bar_rig'] }));
  body.appendChild(leftBar);

  const contain2 = createMockElement('div', { classes: ['contain2', 'allContain'] });
  const selectContain = createMockElement('div', { classes: ['select_contain'] });
  contain2.appendChild(selectContain);
  body.appendChild(contain2);

  // Card 1: 已选产品
  const mainCard = createMockElement('div', { classes: ['selected_product', 'marbot20'] });
  mainCard.appendChild(createMockElement('p', { textContent: '已选产品' }));
  const mainBox = createMockElement('div', { classes: ['product_box'] });
  const mainRisks = createMockElement('div', { id: 'mainRisks', classes: ['cle'] });
  const mainCount = opts.mainCount ?? 1;
  for (let i = 0; i < mainCount; i++) {
    const isSel = opts.multiNoneSelected ? false : i === 0;
    const card = createMockElement('div', {
      classes: ['product_name'],
      style: isSel ? { border: '1px solid #de3c65', background: '#fff' } : { border: '1px solid #ffffff' }
    });
    const img = createMockElement('img', { style: { display: isSel ? 'block' : 'none' } });
    const span = createMockElement('span', { textContent: i === 0 ? 'GKH' : 'ALT_MAIN' });
    card.appendChild(img);
    card.appendChild(span);
    mainRisks.appendChild(card);
  }
  mainBox.appendChild(mainRisks);
  mainCard.appendChild(mainBox);
  selectContain.appendChild(mainCard);

  // Card 2: 选择附加险
  const ridersCard = createMockElement('div', { classes: ['selected_product'] });
  ridersCard.appendChild(createMockElement('p', { textContent: '选择附加险' }));
  const fujiaxuan = createMockElement('div', { id: 'fujiaxuan', classes: ['product_box', 'cle'] });
  const triggerBox = createMockElement('div', { classes: ['product_box', 'cle'] });
  const triggerBtn = createMockElement('button', { classes: ['text_alert', 'fr'], textContent: '选择附加险' });
  triggerBox.appendChild(triggerBtn);
  ridersCard.appendChild(fujiaxuan);
  ridersCard.appendChild(triggerBox);
  selectContain.appendChild(ridersCard);

  // Bottom nav
  const navDiv = createMockElement('div', { classes: ['prev_next_btn'] });
  navDiv.appendChild(createMockElement('a', { classes: ['lastStep'], textContent: '上一步' }));
  navDiv.appendChild(createMockElement('a', { textContent: '下一步' }));
  selectContain.appendChild(navDiv);

  // .select_add (initially hidden outside .contain2, or wrapped in .layui-layer)
  const selectAdd = createMockElement('div', { classes: ['select_add'], style: { display: 'none' } });
  selectAdd.appendChild(createMockElement('p', { classes: ['title'], textContent: '选择附加险' }));

  const selectLeft = createMockElement('div', { classes: ['select_left'] });
  selectLeft.appendChild(createMockElement('p', { classes: ['select_left_title'], textContent: '已选险种' }));
  const selectedRed = createMockElement('ul', { id: 'selectedRed', classes: ['red'] });
  selectLeft.appendChild(selectedRed);

  const selectRight = createMockElement('div', { classes: ['select_right'] });
  const selectTags = createMockElement('div', { classes: ['select_tags'] });
  const tagsUl = createMockElement('ul', { classes: ['tags'] });
  const activeTag = createMockElement('li', { classes: ['active'] });
  activeTag.appendChild(createMockElement('a', { textContent: '全部' }));
  tagsUl.appendChild(activeTag);
  selectTags.appendChild(tagsUl);
  selectRight.appendChild(selectTags);

  const addxLists = createMockElement('div', { classes: ['addx_lists'] });
  const selectedAddx = createMockElement('div', { classes: ['selected_addx'] });
  const selectRed = createMockElement('ul', { id: 'selectRed', classes: ['red'] });
  selectedAddx.appendChild(selectRed);
  addxLists.appendChild(selectedAddx);
  selectRight.appendChild(addxLists);

  selectAdd.appendChild(selectLeft);
  selectAdd.appendChild(selectRight);

  if (opts.wrappedInLayer) {
    const shade = createMockElement('div', { id: 'layui-layer-shade1', classes: ['layui-layer-shade'] });
    const layer = createMockElement('div', {
      id: 'layui-layer1',
      classes: ['layui-layer'],
      attributes: { times: '1' }
    });
    const content = createMockElement('div', { classes: ['layui-layer-content'] });
    content.appendChild(selectAdd);
    layer.appendChild(content);
    body.appendChild(shade);
    body.appendChild(layer);
  } else {
    body.appendChild(selectAdd);
  }

  function addSelectedItem(code, name, removable) {
    const li = createMockElement('li');
    li.appendChild(createMockElement('div', { classes: ['red-active'] }));
    li.appendChild(createMockElement('span', { textContent: code }));
    li.appendChild(createMockElement('p', { textContent: name }));
    if (removable) {
      const inp = createMockElement('input', { type: 'checkbox', checked: true, style: { display: 'none' } });
      const lbl = createMockElement('label');
      li.appendChild(inp);
      li.appendChild(lbl);
    }
    selectedRed.appendChild(li);
    return li;
  }

  function addSelectableItem(code, name) {
    const li = createMockElement('li');
    const codeEl = createMockElement('i', { textContent: code });
    const nameEl = createMockElement('span', { textContent: name });
    const inp = createMockElement('input', { type: 'checkbox', style: { display: 'none' } });
    const lbl = createMockElement('label');
    li.appendChild(codeEl);
    li.appendChild(nameEl);
    li.appendChild(inp);
    li.appendChild(lbl);
    li.textContent = code + name;
    selectRed.appendChild(li);
    return { li, inp, lbl };
  }

  const doc = {
    documentElement: htmlEl,
    head: null,
    body,
    createElement: (tag) => createMockElement(tag),
    getElementById: (id) => htmlEl.querySelectorAll('#' + id)[0] || null,
    querySelector: (sel) => htmlEl.querySelector(sel),
    querySelectorAll: (sel) => htmlEl.querySelectorAll(sel)
  };

  return {
    doc,
    contain2,
    mainCard,
    ridersCard,
    mainRisks,
    fujiaxuan,
    triggerBox,
    triggerBtn,
    selectAdd,
    selectedRed,
    selectRed,
    addSelectedItem,
    addSelectableItem
  };
}

function withMockBrowser(doc, fn) {
  const origDoc = global.document;
  const origWin = global.window;
  const origObs = global.MutationObserver;
  const origSetTimeout = global.setTimeout;
  const origClearTimeout = global.clearTimeout;
  const scheduledTimers = new Set();
  try {
    global.document = doc;
    global.window = {
      location: { pathname: '/NewSIS/SIS/web/additionalRisks/addRisks.html', protocol: 'https:', href: 'https://m.aia.com.cn/NewSIS/SIS/web/additionalRisks/addRisks.html' },
      addEventListener: () => {}
    };
    global.MutationObserver = class MockObserver {
      observe() {}
      disconnect() {}
    };
    global.setTimeout = (cb, ms, ...args) => {
      const id = origSetTimeout(cb, ms, ...args);
      scheduledTimers.add(id);
      return id;
    };
    global.clearTimeout = (id) => {
      scheduledTimers.delete(id);
      return origClearTimeout(id);
    };
    return fn();
  } finally {
    for (const id of scheduledTimers) {
      origClearTimeout(id);
    }
    global.setTimeout = origSetTimeout;
    global.clearTimeout = origClearTimeout;
    global.document = origDoc;
    global.window = origWin;
    global.MutationObserver = origObs;
  }
}

test('Settings.detectPage maps addRisks.html to step-riders', () => {
  assert.equal(Settings.detectPage('/NewSIS/SIS/web/additionalRisks/addRisks.html'), 'step-riders');
  assert.equal(Settings.detectPage('/NewSIS/SIS/web/additionalRisks/additionalRisks.html'), 'step-riders');
  assert.equal(Settings.detectPage('/NewSIS/SIS/web/additionalRisks/additionalRisks_gz.html'), 'step-riders');
});

test('CreationEnhancer mounts .select_add inline inside 选择附加险 card, blocks popup trigger, and injects global header', () => {
  const m = buildMockDocument();
  m.addSelectedItem('GKH', '康惠一家医疗保险组合', false);
  m.addSelectedItem('20MIBN05R', '友邦附加智选康惠医疗保险（无社保）', true);
  m.addSelectableItem('Y23LHR', '友邦附加添益(2023)医疗保险');
  m.addSelectableItem('PRWP', '友邦附加豁免保费定期寿险');

  let legacyTriggerFired = false;
  m.triggerBtn.addEventListener('click', () => {
    legacyTriggerFired = true;
  });

  withMockBrowser(m.doc, () => {
    CreationEnhancer.init('step-riders');

    // 1. .select_add moved inside ridersCard directly after #fujiaxuan and shown inline
    assert.equal(m.selectAdd.parentNode, m.ridersCard);
    assert.equal(m.fujiaxuan.nextElementSibling, m.selectAdd);
    assert.equal(m.selectAdd.classList.contains('ws-select-add-inline'), true);
    assert.equal(m.selectAdd.style.display, '');

    // 2. Cards and trigger box tagged, popup trigger blocked
    assert.equal(m.mainCard.classList.contains('ws-card-main-risks'), true);
    assert.equal(m.ridersCard.classList.contains('ws-card-add-risks'), true);
    assert.equal(m.triggerBox.classList.contains('ws-add-risks-trigger-box'), true);
    m.triggerBtn.click();
    assert.equal(legacyTriggerFired, false);

    // 3. Global step header & counters updated
    const header = m.doc.getElementById('wsRidersStepHeader');
    assert.ok(header);
    assert.equal(header.querySelector('h2').textContent, '选择附加险');
    assert.equal(m.doc.getElementById('wsSelectedRidersCount').textContent, '2 项');
    assert.equal(m.doc.getElementById('wsSelectableRidersCount').textContent, '共 2 项');
    assert.equal(m.doc.getElementById('wsAddRisksCardMeta').textContent, '已选 2 项 · 可选 2 项');

    const summary = m.doc.getElementById('wsAddRisksSummary');
    assert.equal(summary.textContent, '已加选 1 项附加险 · 可选 2 项');
    assert.equal(summary.classList.contains('ws-status-synced'), true);

    // 4. Sibling empty states placed AFTER #selectedRed and #selectRed, never inside
    const selEmpty = m.doc.getElementById('wsSelectedRedEmpty');
    const availEmpty = m.doc.getElementById('wsSelectRedEmpty');
    assert.ok(selEmpty);
    assert.ok(availEmpty);
    assert.equal(m.selectedRed.nextElementSibling, selEmpty);
    assert.equal(m.selectRed.nextElementSibling, availEmpty);
    assert.equal(selEmpty.classList.contains('ws-hidden'), true);
    assert.equal(availEmpty.classList.contains('ws-hidden'), true);

    // 5. Idempotency: re-running init('step-riders') duplicates nothing
    CreationEnhancer.init('step-riders');
    assert.equal(m.doc.querySelectorAll('#wsRidersStepHeader').length, 1);
    assert.equal(m.doc.querySelectorAll('#wsRiderSearchInput').length, 1);
    assert.equal(m.doc.querySelectorAll('#wsAddRisksCardMeta').length, 1);
    assert.equal(m.doc.querySelectorAll('#wsSelectedRedEmpty').length, 1);
    assert.equal(m.doc.querySelectorAll('#wsSelectRedEmpty').length, 1);
  });
});

test('CreationEnhancer unwraps .select_add if already opened in .layui-layer and clears bodyHidden', () => {
  const m = buildMockDocument({ wrappedInLayer: true });
  m.addSelectedItem('GKH', '康惠一家医疗保险组合', false);

  withMockBrowser(m.doc, () => {
    CreationEnhancer.init('step-riders');

    assert.equal(m.selectAdd.parentNode, m.ridersCard);
    assert.equal(m.doc.getElementById('layui-layer1'), null);
    assert.equal(m.doc.getElementById('layui-layer-shade1'), null);
    assert.equal(m.doc.body.classList.contains('bodyHidden'), false);
    assert.equal(m.selectAdd.classList.contains('ws-select-add-inline'), true);
  });
});

test('CreationEnhancer tags locked vs removable riders, detects main risk selection, and handles whole-row click without double-firing', () => {
  const m = buildMockDocument({ mainCount: 2, multiNoneSelected: true });
  const lockedLi = m.addSelectedItem('GKH', '主险组合', false);
  const removableLi = m.addSelectedItem('PRWP', '豁免保费', true);
  const row1 = m.addSelectableItem('Y23LHR', '添益医疗');

  let labelClickCount = 0;
  row1.lbl.addEventListener('click', () => {
    labelClickCount++;
  });

  withMockBrowser(m.doc, () => {
    CreationEnhancer.init('step-riders');

    // Multi-main with none selected -> warning status
    const mainCards = m.mainRisks.querySelectorAll('.product_name');
    assert.equal(mainCards[0].classList.contains('ws-main-selected'), false);
    assert.equal(mainCards[1].classList.contains('ws-main-selected'), false);
    const summary = m.doc.getElementById('wsAddRisksSummary');
    assert.equal(summary.textContent, '请先选择主险产品');
    assert.equal(summary.classList.contains('ws-status-warn'), true);

    // Select first main card -> ws-main-selected applied after sync
    mainCards[0].querySelector('img').style.display = 'block';
    CreationEnhancer._syncAddRisksState();
    assert.equal(mainCards[0].classList.contains('ws-main-selected'), true);
    assert.equal(mainCards[1].classList.contains('ws-main-selected'), false);

    // Locked vs removable classes & preserved <input> immediately before <label>
    assert.equal(lockedLi.classList.contains('ws-risk-locked'), true);
    assert.equal(lockedLi.classList.contains('ws-risk-removable'), false);
    assert.equal(removableLi.classList.contains('ws-risk-removable'), true);
    assert.equal(removableLi.classList.contains('ws-risk-locked'), false);
    assert.equal(row1.lbl.previousElementSibling, row1.inp);
    assert.equal(removableLi.querySelector('label').previousElementSibling, removableLi.querySelector('input'));

    // Clicking row text delegates to label once; clicking label directly fires once
    row1.li.querySelector('span').click();
    assert.equal(labelClickCount, 1);
    row1.lbl.click();
    assert.equal(labelClickCount, 2);
  });
});

test('CreationEnhancer search filters #selectRed items, shows empty state when unmatched, and persists across re-sync', () => {
  const m = buildMockDocument();
  m.addSelectedItem('GKH', '康惠一家', false);
  const itemA = m.addSelectableItem('Y23LHR', '友邦附加添益医疗保险');
  const itemB = m.addSelectableItem('PRWP', '友邦附加豁免保费定期寿险');

  withMockBrowser(m.doc, () => {
    CreationEnhancer.init('step-riders');

    const searchInput = m.doc.getElementById('wsRiderSearchInput');
    const searchClear = m.doc.getElementById('wsRiderSearchClear');
    const availEmpty = m.doc.getElementById('wsSelectRedEmpty');
    const availCount = m.doc.getElementById('wsSelectableRidersCount');

    // Match by code
    searchInput.value = 'prwp';
    searchInput.dispatchEvent({ type: 'input' });
    assert.equal(itemA.li.classList.contains('ws-hidden'), true);
    assert.equal(itemB.li.classList.contains('ws-hidden'), false);
    assert.equal(searchClear.classList.contains('ws-hidden'), false);
    assert.equal(availCount.textContent, '匹配 1 / 2 项');
    assert.equal(availEmpty.classList.contains('ws-hidden'), true);

    // Zero matches -> show empty message
    searchInput.value = '不存在的险种';
    searchInput.dispatchEvent({ type: 'input' });
    assert.equal(availCount.textContent, '匹配 0 / 2 项');
    assert.equal(availEmpty.classList.contains('ws-hidden'), false);
    assert.equal(availEmpty.textContent, '未找到匹配「不存在的险种」的附加险');

    // Simulate AIA re-rendering #selectRed while query is active -> filter stays applied
    m.selectRed.children = [];
    const itemC = m.addSelectableItem('CI20R', '友邦附加重疾');
    CreationEnhancer._syncAddRisksState();
    assert.equal(itemC.li.classList.contains('ws-hidden'), true);
    assert.equal(availEmpty.classList.contains('ws-hidden'), false);

    // Clear button restores visibility
    searchClear.click();
    assert.equal(searchInput.value, '');
    assert.equal(searchClear.classList.contains('ws-hidden'), true);
    assert.equal(itemC.li.classList.contains('ws-hidden'), false);
    assert.equal(availEmpty.classList.contains('ws-hidden'), true);
  });
});

test('wondersis-theme.css overrides AIA addRisks magenta descendant bars, layer buttons, and hidden .lastStep', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');

  // Resets .selected_product p descendant bleed on .select_left_title and #selectedRed > li > p
  assert.ok(css.includes('.select_add.ws-select-add-inline .select_left > p.select_left_title'));
  assert.ok(css.includes('.select_add.ws-select-add-inline #selectedRed > li > p'));

  // Fixes addRisks.css .layui-layer-btn a { width: 48%; }
  const layerBtnRule = css.match(/\.layui-layer \.layui-layer-btn a\s*\{([\s\S]*?)\}/);
  assert.ok(layerBtnRule, 'must define .layui-layer .layui-layer-btn a rule');
  assert.ok(layerBtnRule[1].includes('width: auto !important;'));

  // Respects AIA inline display:none on .lastStep and overrides staticMain blue hover color
  assert.ok(css.includes('[data-ws-page="step-riders"] .prev_next_btn a:not([style*="display: none"]):not([style*="display:none"])'));
  const lastStepHover = css.match(/\[data-ws-page="step-riders"\] \.prev_next_btn a\.lastStep:hover\s*\{([\s\S]*?)\}/);
  assert.ok(lastStepHover && lastStepHover[1].includes('color: var(--ws-text) !important;'));

  // Hides legacy #fujiaxuan, popup trigger box, and duplicate .select_add > p.title
  assert.ok(css.includes('.select_add.ws-select-add-inline > p.title'));
  assert.ok(css.includes('.ws-add-risks-trigger-box'));
  assert.ok(css.includes('display: none !important;'));
});

function buildGzMockDocument() {
  const doc = createMockElement('document');
  const html = createMockElement('html');
  const body = createMockElement('body');
  const contain2 = createMockElement('div', { classes: ['contain2', 'allContain'] });
  const selectContain = createMockElement('div', { classes: ['select_contain'] });
  const optProductBox = createMockElement('div', { classes: ['optProductBox', 'select_contain'] });
  const fujiaTips = createMockElement('div', { classes: ['fujiaTips'], textContent: '可添加附加险（可多选）' });
  const fujiaContain = createMockElement('div', { classes: ['fujiaContain'] });
  const fujiaBox = createMockElement('div', { classes: ['fujiaBox', 'select_contain'] });

  doc.documentElement = html;
  doc.body = body;
  doc.appendChild(html);
  html.appendChild(body);
  body.appendChild(contain2);
  contain2.appendChild(selectContain);
  selectContain.appendChild(optProductBox);
  selectContain.appendChild(fujiaTips);
  selectContain.appendChild(fujiaContain);
  fujiaContain.appendChild(fujiaBox);

  doc.createElement = (tag) => createMockElement(tag);
  doc.createTextNode = (txt) => ({ nodeType: 3, nodeValue: String(txt || '') });
  doc.getElementById = (id) => doc.querySelector('#' + id);

  function addGzRider({ id, cls = 'fujiaItem_0', title, boundMain = false, checked = false, disabled = false, payTerm = '', insTerm = '', withAmountInput = false }) {
    const item = createMockElement('div', { id, classes: [cls] });
    let cb = null;
    if (!boundMain) {
      const checkBoxBox = createMockElement('div', { classes: ['checkBoxBox'] });
      cb = createMockElement('input', { type: 'checkbox', checked, disabled });
      cb.addEventListener('click', () => {
        if (!cb.disabled) cb.checked = !cb.checked;
      });
      checkBoxBox.appendChild(cb);
      item.appendChild(checkBoxBox);
    }

    const bgBox = createMockElement('div', { classes: ['bgBox'] });
    const tipsTitle = createMockElement('div', { classes: ['tipsTitle'] });
    const titleText = createMockElement('div', { classes: ['titleText'], textContent: title });
    tipsTitle.appendChild(titleText);
    bgBox.appendChild(tipsTitle);

    const ul = createMockElement('ul', { classes: ['select_lists'] });
    if (payTerm) {
      const liPay = createMockElement('li', { classes: ['select_condition_newLi_0'] });
      const pPay = createMockElement('p', { classes: ['select_condition'], textContent: '交费期间' });
      const selDivPay = createMockElement('div', { classes: ['select_div'] });
      const inpPay = createMockElement('input', { classes: ['test1Tip'], value: payTerm });
      selDivPay.appendChild(inpPay);
      liPay.appendChild(pPay);
      liPay.appendChild(selDivPay);
      ul.appendChild(liPay);
    }
    if (insTerm) {
      const liIns = createMockElement('li', { classes: ['select_condition_newLi_1'] });
      const pIns = createMockElement('p', { classes: ['select_condition'], textContent: '保险期间' });
      const selDivIns = createMockElement('div', { classes: ['select_div'] });
      const inpIns = createMockElement('input', { classes: ['test1Tip'], value: insTerm });
      selDivIns.appendChild(inpIns);
      liIns.appendChild(pIns);
      liIns.appendChild(selDivIns);
      ul.appendChild(liIns);
    }
    bgBox.appendChild(ul);
    if (withAmountInput) {
      const inputBox = createMockElement('div', { classes: ['input_box'] });
      const amountInp = createMockElement('input', {
        classes: ['test1Tip', 'test2', 'testBF'],
        attrs: { type: 'text', placeholder: '请输入保额' }
      });
      const unitSpan = createMockElement('span', { textContent: '元' });
      inputBox.appendChild(amountInp);
      inputBox.appendChild(unitSpan);
      bgBox.appendChild(inputBox);
    }
    item.appendChild(bgBox);
    fujiaBox.appendChild(item);

    return { item, cb };
  }

  return { doc, optProductBox, fujiaTips, fujiaContain, fujiaBox, addGzRider };
}

test('CreationEnhancer builds two-column layout for additionalRisks_gz.html with left list and right term config', () => {
  const m = buildGzMockDocument();
  const ulap = m.addGzRider({
    id: 'ULAP',
    cls: 'fujiaItem_0',
    title: '友邦增利宝（2025）终身寿险（万能型）',
    boundMain: true,
    payTerm: '3年交',
    insTerm: '终身'
  });
  const y23 = m.addGzRider({
    id: 'Y23LHR',
    cls: 'fujiaItem_1',
    title: '友邦附加添益(2023)医疗保险',
    checked: true,
    payTerm: '1年交',
    insTerm: '1年',
    withAmountInput: true
  });
  const prwp = m.addGzRider({
    id: 'PRWP',
    cls: 'fujiaItem_2',
    title: '友邦附加豁免保费定期寿险',
    checked: false,
    payTerm: '10年交',
    insTerm: '20年'
  });

  withMockBrowser(m.doc, () => {
    CreationEnhancer.init('step-riders');

    // 1. Always expanded (no collapse toggle), empty optProductBox hidden, and two-column shell constructed
    assert.equal(m.optProductBox.classList.contains('ws-hidden'), true);
    assert.equal(m.fujiaTips.classList.contains('ws-fujia-toggle'), false);
    assert.equal(m.fujiaTips.querySelector('.ws-fujia-meta'), null);
    assert.equal(m.fujiaContain.classList.contains('ws-collapsed'), false);
    assert.equal(m.fujiaContain.classList.contains('ws-gz-riders-shell'), true);
    const leftPane = m.fujiaContain.querySelector('.ws-gz-riders-left');
    const rightPane = m.fujiaContain.querySelector('.ws-gz-riders-right');
    assert.ok(leftPane);
    assert.ok(rightPane);
    assert.equal(m.fujiaBox.parentNode, rightPane);
    assert.equal(ulap.item.parentNode, m.fujiaBox);
    assert.equal(y23.item.parentNode, m.fujiaBox);
    assert.equal(prwp.item.parentNode, m.fujiaBox);

    // 2. Left list renders all 3 riders with summaries & counts
    const rows = leftPane.querySelectorAll('.ws-gz-rider-row');
    assert.equal(rows.length, 3);
    assert.equal(m.doc.getElementById('wsGzCountAll').textContent, '3');
    assert.equal(m.doc.getElementById('wsGzCountChecked').textContent, '2');
    assert.equal(rows[0].querySelector('.ws-gz-row-sub').textContent, '3年交 · 终身');
    assert.equal(rows[1].querySelector('.ws-gz-row-sub').textContent, '1年交 · 1年');
    assert.equal(rows[0].querySelector('.ws-gz-row-name').getAttribute('title'), '友邦增利宝（2025）终身寿险（万能型）');
    assert.equal(y23.item.querySelector('.ws-coverage-chips'), null);

    // 3. First checked checkbox rider (Y23LHR) is active by default, others hidden
    assert.equal(y23.item.classList.contains('ws-gz-item-active'), true);
    assert.equal(y23.item.classList.contains('ws-gz-item-hidden'), false);
    assert.equal(ulap.item.classList.contains('ws-gz-item-hidden'), true);
    assert.equal(prwp.item.classList.contains('ws-gz-item-hidden'), true);

    // 4. Clicking left row card directly selects unselected PRWP and activates configuration without needing checkbox click
    rows[2].click();
    assert.equal(prwp.cb.checked, true);
    assert.equal(prwp.item.classList.contains('ws-gz-item-active'), true);
    assert.equal(y23.item.classList.contains('ws-gz-item-hidden'), true);
    assert.equal(m.doc.getElementById('wsGzCountChecked').textContent, '3');
    assert.equal(prwp.item.classList.contains('ws-gz-item-checked'), true);
    const prwpHint = prwp.item.querySelector('.ws-gz-unselected-hint');
    assert.ok(prwpHint);
    assert.equal(prwpHint.classList.contains('ws-hidden'), true);

    // 5. Clicking an already-checked card (Y23LHR) activates it without unchecking; clicking check button unchecks PRWP
    leftPane.querySelectorAll('.ws-gz-rider-row')[1].click();
    assert.equal(y23.cb.checked, true);
    assert.equal(y23.item.classList.contains('ws-gz-item-active'), true);

    const prwpCheckBtn = leftPane.querySelectorAll('.ws-gz-rider-row')[2].querySelector('.ws-gz-check-btn');
    prwpCheckBtn.click();
    assert.equal(prwp.cb.checked, false);
    CreationEnhancer._syncGzRidersSplitLayout(m.fujiaContain, m.fujiaBox);
    assert.equal(m.doc.getElementById('wsGzCountChecked').textContent, '2');
    assert.equal(prwp.item.classList.contains('ws-gz-item-checked'), false);
    assert.equal(prwp.item.querySelector('.ws-gz-unselected-hint').classList.contains('ws-hidden'), false);

    // 6. Search filters left list
    const searchInp = m.doc.getElementById('wsGzRiderSearch');
    searchInp.value = 'PRWP';
    searchInp.dispatchEvent({ type: 'input' });
    assert.equal(leftPane.querySelectorAll('.ws-gz-rider-row').length, 1);
    assert.equal(leftPane.querySelector('.ws-gz-rider-row').getAttribute('data-ws-rider-key'), 'PRWP');

    // 7. Idempotency
    CreationEnhancer.init('step-riders');
    assert.equal(m.fujiaContain.querySelectorAll('.ws-gz-riders-left').length, 1);
    assert.equal(m.fujiaContain.querySelectorAll('.ws-gz-riders-right').length, 1);
  });
});

test('wondersis-theme.css defines two-column split layout styles for additionalRisks_gz.html', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  assert.ok(css.includes('.optProductBox.select_contain:empty'));
  assert.ok(css.includes('.fujiaContain.ws-gz-riders-shell'));
  assert.ok(!css.includes('.fujiaTips.ws-fujia-toggle'));
  assert.ok(css.includes('.ws-gz-riders-left'));
  assert.ok(css.includes('.ws-gz-riders-right'));
  assert.ok(css.includes('.ws-gz-item-hidden'));
  assert.ok(css.includes('.ws-gz-item-active'));
  assert.ok(/\.ws-gz-row-name\s*\{[\s\S]*?white-space:\s*nowrap\s*!important;[\s\S]*?text-overflow:\s*ellipsis\s*!important;/.test(css));
  assert.ok(/\.input_box\s*>\s*\*\s*\{[\s\S]*?position:\s*static\s*!important;[\s\S]*?float:\s*none\s*!important;/.test(css));
  assert.ok(/\.input_box\s+input\.testBF\s*\{[\s\S]*?position:\s*static\s*!important;[\s\S]*?float:\s*none\s*!important;/.test(css));
  assert.ok(!css.includes('.ws-coverage-chips'));

  const prevNextRule = css.match(/\[data-ws-page="step-riders"\] \.prev_next_btn\s*\{([\s\S]*?)\}/);
  assert.ok(prevNextRule, 'must define [data-ws-page="step-riders"] .prev_next_btn rule');
  assert.ok(prevNextRule[1].includes('position: static !important;'));
  assert.ok(prevNextRule[1].includes('left: auto !important;'));
});
