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
  if (!el || el.nodeType !== 1 || !selector) return false;
  let rest = selector.trim();

  // Handle attribute equality like [type="checkbox"]
  const attrMatches = [];
  rest = rest.replace(/\[([a-zA-Z0-9_-]+)=["']?([^"'\]]+)["']?\]/g, (_, attr, val) => {
    attrMatches.push([attr, val]);
    return '';
  });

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

  for (const [attr, val] of attrMatches) {
    const actual = attr === 'type' ? el.type : (el.getAttribute(attr) ?? el[attr]);
    if (String(actual) !== String(val)) return false;
  }

  return Boolean(expectedTag || idMatches.length || clsMatches.length || attrMatches.length);
}

function matchesComplexSelector(el, selector) {
  // Supports chains of `>` and descendant space combinators
  const tokens = selector.trim().replace(/\s*>\s*/g, ' > ').split(/\s+/);
  let cur = el;
  let i = tokens.length - 1;
  if (!matchesSimpleSelector(cur, tokens[i])) return false;
  i--;
  while (i >= 0) {
    if (tokens[i] === '>') {
      i--;
      cur = cur.parentNode;
      if (!cur || !matchesSimpleSelector(cur, tokens[i])) return false;
      i--;
    } else {
      let ancestor = cur.parentNode;
      while (ancestor && !matchesSimpleSelector(ancestor, tokens[i])) {
        ancestor = ancestor.parentNode;
      }
      if (!ancestor) return false;
      cur = ancestor;
      i--;
    }
  }
  return true;
}

function createTextNode(text) {
  const txt = {
    nodeType: 3,
    nodeValue: String(text || ''),
    parentNode: null,
    remove() {
      if (txt.parentNode) txt.parentNode.removeChild(txt);
    }
  };
  return txt;
}

function createMockElement(tagName, opts = {}) {
  const el = {
    nodeType: 1,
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
    childNodes: [],
    parentNode: null,
    parentElement: null,
    listeners: { capture: new Map(), bubble: new Map() },
    classList: createClassList(opts.classes || [])
  };

  Object.defineProperty(el, 'children', {
    get: () => el.childNodes.filter((n) => n && n.nodeType === 1)
  });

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
    get: () => el.childNodes[0] || null
  });

  el.setAttribute = (k, v) => {
    if (k === 'id') el.id = String(v);
    else el.attributes[k] = String(v);
  };
  el.getAttribute = (k) => (k === 'id' ? el.id : (el.attributes[k] ?? null));

  el.detachFromParent = () => {
    if (el.parentNode) {
      const idx = el.parentNode.childNodes.indexOf(el);
      if (idx !== -1) el.parentNode.childNodes.splice(idx, 1);
      el.parentNode = null;
      el.parentElement = null;
    }
  };

  el.appendChild = (child) => {
    if (!child) return child;
    if (typeof child === 'string') child = createTextNode(child);
    if (child.detachFromParent) child.detachFromParent();
    else if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = el;
    if (child.nodeType === 1) child.parentElement = el;
    el.childNodes.push(child);
    return child;
  };

  el.removeChild = (child) => {
    const idx = el.childNodes.indexOf(child);
    if (idx !== -1) {
      el.childNodes.splice(idx, 1);
      child.parentNode = null;
      if (child.nodeType === 1) child.parentElement = null;
    }
    return child;
  };

  el.insertBefore = (newNode, refNode) => {
    if (newNode.detachFromParent) newNode.detachFromParent();
    else if (newNode.parentNode) newNode.parentNode.removeChild(newNode);
    newNode.parentNode = el;
    if (newNode.nodeType === 1) newNode.parentElement = el;
    const idx = refNode ? el.childNodes.indexOf(refNode) : -1;
    if (idx === -1) el.childNodes.push(newNode);
    else el.childNodes.splice(idx, 0, newNode);
    return newNode;
  };

  el.insertAdjacentElement = (pos, newNode) => {
    if (pos === 'afterend' && el.parentNode) {
      if (newNode.detachFromParent) newNode.detachFromParent();
      const idx = el.parentNode.childNodes.indexOf(el);
      newNode.parentNode = el.parentNode;
      newNode.parentElement = el.parentNode;
      el.parentNode.childNodes.splice(idx + 1, 0, newNode);
    }
    return newNode;
  };

  el.closest = (selectorList) => {
    const selectors = String(selectorList)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    let cur = el;
    while (cur) {
      if (selectors.some((sel) => matchesComplexSelector(cur, sel))) return cur;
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
    if (el.type === 'checkbox') {
      el.checked = !el.checked;
      el.dispatchEvent({ type: 'change', target: el });
    }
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
        if (selectors.some((sel) => matchesComplexSelector(child, sel))) {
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

function buildMyProposalsMockDocument(opts = {}) {
  const htmlEl = createMockElement('html');
  const body = createMockElement('body');
  htmlEl.appendChild(body);

  const leftBar = createMockElement('div', { classes: ['left_bar'] });
  leftBar.appendChild(createMockElement('div', { classes: ['left_bar_lef', 'headUl'] }));
  body.appendChild(leftBar);

  const contain = createMockElement('div', { classes: ['contain', 'allContain', 'shortContain'] });
  body.appendChild(contain);

  // Search form ul.my_idea
  const searchUl = createMockElement('ul', { classes: ['my_idea', 'cle', 'marbot20'] });
  contain.appendChild(searchUl);

  function addSimpleField(label, inputClass) {
    const li = createMockElement('li', { classes: ['fl'] });
    li.appendChild(createMockElement('h6', { textContent: label }));
    const inp = createMockElement('input', { type: 'text', classes: [inputClass] });
    const del = createMockElement('span', { classes: ['my_idea_del'], textContent: 'x' });
    li.appendChild(inp);
    li.appendChild(del);
    searchUl.appendChild(li);
    return { li, inp, del };
  }

  const tinsured = addSimpleField('投保人', 'myRecommendationSearch_tinsured');
  const binsured = addSimpleField('被保人', 'myRecommendationSearch_binsured');

  // Date range li
  const dateLi = createMockElement('li', { classes: ['fl'] });
  dateLi.appendChild(createMockElement('h6', { textContent: '时间' }));
  const test3 = createMockElement('input', {
    id: 'test3',
    type: 'text',
    classes: ['layui-input', 'wid36_per', 'marlef38', 'myRecommendationSearch_test3', 'my_idea_del_1']
  });
  const del1 = createMockElement('span', { classes: ['my_idea_del_1'], textContent: 'x' });
  const sepText = createTextNode(' - ');
  const test4 = createMockElement('input', {
    id: 'test4',
    type: 'text',
    classes: ['layui-input', 'wid36_per', 'marlef38', 'myRecommendationSearch_test4', 'my_idea_del_2']
  });
  const del2 = createMockElement('span', { classes: ['my_idea_del_2'], textContent: 'x' });
  dateLi.appendChild(test3);
  dateLi.appendChild(del1);
  dateLi.appendChild(sepText);
  dateLi.appendChild(test4);
  dateLi.appendChild(del2);
  searchUl.appendChild(dateLi);

  const explain = addSimpleField('说明', 'myRecommendationSearch_explain');
  const planName = addSimpleField('产品名称', 'myRecommendationSearch_planName');

  const searchLi = createMockElement('li', { classes: ['fl', 'myRecommendationSearch'] });
  const searchH4 = createMockElement('h4', { classes: ['bg_orange', 'my_idea_serect'], textContent: '搜索' });
  searchLi.appendChild(searchH4);
  searchUl.appendChild(searchLi);

  // Status tabs ul.my_idea_repla
  const tabsUl = createMockElement('ul', { classes: ['cle', 'my_idea_repla'] });
  const tabDefs = [
    { cls: 'tbodyIng_box', label: '进行中', active: true },
    { cls: 'tbodyEd_box', label: '已完成', active: false },
    { cls: 'tbodyHot_box', label: '人气模板', active: false },
    { cls: 'tbodyMine_box', label: '我的模板', active: false }
  ];
  const tabs = tabDefs.map((def) => {
    const li = createMockElement('li', {
      classes: ['fl', def.cls, 'heiAu'],
      style: def.active ? { background: 'rgb(255, 255, 255)' } : {}
    });
    const sp = createMockElement('span', {
      textContent: def.label,
      style: def.active ? { borderBottom: '2px solid rgb(194, 4, 49)' } : { borderBottom: 'none' }
    });
    li.appendChild(sp);
    tabsUl.appendChild(li);
    return li;
  });
  contain.appendChild(tabsUl);

  // Tables wrapper .my_idea_table
  const tableWrap = createMockElement('div', { classes: ['my_idea_table'] });
  const strayNullNode = createTextNode('null');
  tableWrap.appendChild(strayNullNode);
  contain.appendChild(tableWrap);

  const tbodies = [];
  const tables = ['tbodyIng', 'tbodyEd', 'tbodyHot', 'tbodyMine'].map((tbodyCls, idx) => {
    const tbl = createMockElement('table', {
      classes: ['bor_bot', 'td_pad20_0', 'bg_white', 'my_idea_td10'],
      style: idx === 0 ? {} : { display: 'none' }
    });
    if (tbodyCls !== 'tbodyEd') {
      const thead = createMockElement('thead');
      const headTr = createMockElement('tr');
      headTr.appendChild(createMockElement('th', { textContent: '序号' }));
      headTr.appendChild(createMockElement('th', { textContent: '建议书名称' }));
      thead.appendChild(headTr);
      tbl.appendChild(thead);
    }
    const tbody = createMockElement('tbody', { classes: [tbodyCls] });
    tbl.appendChild(tbody);
    tableWrap.appendChild(tbl);
    tbodies.push(tbody);
    return tbl;
  });

  if (!opts.startEmpty) {
    const ingRow = createMockElement('tr');
    ingRow.appendChild(createMockElement('td', { textContent: '880142' }));
    const ingOps = createMockElement('td');
    ingOps.appendChild(createMockElement('button', {
      classes: ['bg_black2'],
      textContent: '删除',
      attributes: { onclick: "deletemyprop('880142','2','1',null)" }
    }));
    ingRow.appendChild(ingOps);
    tbodyPush(tbodies[0], ingRow);

    if (opts.extraIngRow) {
      const ingRow2 = createMockElement('tr');
      ingRow2.appendChild(createMockElement('td', { textContent: '880139' }));
      const ingOps2 = createMockElement('td');
      ingOps2.appendChild(createMockElement('button', {
        classes: ['bg_black2'],
        textContent: '删除',
        attributes: { onclick: "deletemyprop('880139','3','1',null)" }
      }));
      ingRow2.appendChild(ingOps2);
      tbodyPush(tbodies[0], ingRow2);
    }
  }

  // Empty placeholder row in tbodyMine (AIA has <tr class="trrr"></tr> with no <td>)
  tbodies[3].appendChild(createMockElement('tr', { classes: ['trrr'] }));
  if (opts.withMineRow) {
    const mineRow = createMockElement('tr');
    mineRow.appendChild(createMockElement('td', { textContent: '50910' }));
    const mineOps = createMockElement('td');
    mineOps.appendChild(createMockElement('button', {
      classes: ['bg_black2'],
      textContent: '删除',
      attributes: { onclick: "deletemyprop('50910','4','1',null)" }
    }));
    mineRow.appendChild(mineOps);
    tbodies[3].appendChild(mineRow);
  }

  // Completed proposal cards
  function addCompletedCard(id, { groupId = false, withPolicyBox = false, planName = '家庭重疾与养老双保障计划', goodStart = false } = {}) {
    const tr = createMockElement('tr', { classes: ['completed_tr'] });
    const td = createMockElement('td');
    const flx = createMockElement('div', { classes: ['flx', 'bor_b'] });
    const cb = createMockElement('input', {
      type: 'checkbox',
      attributes: { 'data-id': String(id) },
      style: groupId ? { display: 'none' } : {}
    });
    const grp = createMockElement('span', {
      classes: ['groupIcon'],
      style: groupId ? { display: 'inline-block' } : {}
    });
    const timeSpan = createMockElement('span', { textContent: '生成时间：2026-12-09 14:22' });
    const delIcon = createMockElement('span', {
      classes: ['icon_del'],
      attributes: { onclick: `deletemyprop('${id}','4','1',${groupId ? 777 : 'null'})` }
    });
    const viewsSpan = createMockElement('span', { textContent: '点击量：18' });
    flx.appendChild(cb);
    flx.appendChild(grp);
    if (withPolicyBox) flx.appendChild(timeSpan);
    flx.appendChild(delIcon);
    if (withPolicyBox) flx.appendChild(viewsSpan);
    td.appendChild(flx);

    let policyBox = null;
    let avatarImg = null;
    let serialSpan = null;
    let planNameEl = null;
    let goodStartEl = null;
    let applicantSpan = null;
    let insuredSpan = null;
    let premiumSpan = null;

    if (withPolicyBox) {
      policyBox = createMockElement('div', { classes: ['policy_box'] });
      avatarImg = createMockElement('img', { attributes: { src: 'avatar.png', alt: '' } });
      const policyInfo = createMockElement('div', { classes: ['policy_info'] });

      const p1 = createMockElement('p');
      serialSpan = createMockElement('span', { textContent: `序号：${id}` });
      planNameEl = createMockElement('span', { classes: ['plan_name'], textContent: planName });
      p1.appendChild(serialSpan);
      p1.appendChild(planNameEl);
      if (goodStart) {
        goodStartEl = createMockElement('span', { classes: ['icon_goodStart'], textContent: '开门红' });
        p1.appendChild(goodStartEl);
      }

      const p2 = createMockElement('p');
      applicantSpan = createMockElement('span', { textContent: '投保人：张先生' });
      insuredSpan = createMockElement('span', { textContent: '被保人：张先生' });
      premiumSpan = createMockElement('span', { textContent: '首年总保费：86,420.00元' });
      p2.appendChild(applicantSpan);
      p2.appendChild(insuredSpan);
      p2.appendChild(premiumSpan);

      policyInfo.appendChild(p1);
      policyInfo.appendChild(p2);
      policyBox.appendChild(avatarImg);
      policyBox.appendChild(policyInfo);
      td.appendChild(policyBox);
    }

    tr.appendChild(td);
    tbodies[1].appendChild(tr);
    return {
      tr,
      flx,
      cb,
      delIcon,
      timeSpan,
      viewsSpan,
      policyBox,
      avatarImg,
      serialSpan,
      planNameEl,
      goodStartEl,
      applicantSpan,
      insuredSpan,
      premiumSpan
    };
  }

  function tbodyPush(tbody, tr) {
    tbody.appendChild(tr);
  }

  const card1 = opts.startEmpty ? null : addCompletedCard('991201');
  const card2 = opts.startEmpty ? null : addCompletedCard('991188', { groupId: true });

  // Pagination & bottom action bars
  const pagerWrap = createMockElement('div', { classes: ['font_rig', 'padtop20'] });
  const pager = createMockElement('div', { id: 'biuuu_city' });
  pagerWrap.appendChild(pager);
  contain.appendChild(pagerWrap);

  const pinDesk = createMockElement('div', {
    classes: ['padtop15', 'cle', 'pin_desk'],
    attributes: { hidden: '' }
  });
  const mergeBtn = createMockElement('button', { classes: ['fr', 'mergerProposal'], textContent: '合并建议书' });
  pinDesk.appendChild(mergeBtn);
  contain.appendChild(pinDesk);

  const pinDesk1 = createMockElement('div', { classes: ['padtop15', 'cle', 'pin_desk1'] });
  const newLink = createMockElement('a', { classes: ['bg_black', 'fr'], textContent: '新建建议书' });
  pinDesk1.appendChild(newLink);
  contain.appendChild(pinDesk1);

  const doc = {
    documentElement: htmlEl,
    body,
    querySelector: (sel) => htmlEl.querySelector(sel),
    querySelectorAll: (sel) => htmlEl.querySelectorAll(sel),
    getElementById: (id) => {
      const walk = (node) => {
        if (node.id === id) return node;
        for (const c of node.children || []) {
          const hit = walk(c);
          if (hit) return hit;
        }
        return null;
      };
      return walk(htmlEl);
    },
    createElement: (tag) => createMockElement(tag),
    createTextNode: (t) => createTextNode(t),
    addEventListener: (type, fn) => {
      doc._docListeners = doc._docListeners || new Map();
      if (!doc._docListeners.has(type)) doc._docListeners.set(type, []);
      doc._docListeners.get(type).push(fn);
    },
    removeEventListener: (type, fn) => {
      if (!doc._docListeners || !doc._docListeners.has(type)) return;
      doc._docListeners.set(type, doc._docListeners.get(type).filter((f) => f !== fn));
    },
    dispatchEvent: (ev) => {
      if (!doc._docListeners || !doc._docListeners.has(ev.type)) return true;
      doc._docListeners.get(ev.type).slice().forEach((fn) => fn(ev));
      return true;
    }
  };

  return {
    doc,
    contain,
    searchUl,
    searchLi,
    searchH4,
    dateLi,
    test3,
    del1,
    test4,
    del2,
    tinsured,
    binsured,
    explain,
    planName,
    tabsUl,
    tabs,
    tableWrap,
    tables,
    tbodies,
    card1,
    card2,
    pagerWrap,
    pager,
    pinDesk
  };
}

async function withMockBrowser(doc, fn) {
  const prevDoc = global.document;
  const prevWin = global.window;
  const prevMO = global.MutationObserver;
  const prevLocal = global.localStorage;
  const prevSession = global.sessionStorage;
  const prevRAF = global.requestAnimationFrame;

  global.document = doc;
  global.window = {
    location: { protocol: 'http:', pathname: '/NewSIS/SIS/web/myRecommendation/myRecommendationIndex.html', href: 'https://m.aia.com.cn/NewSIS/SIS/web/myRecommendation/myRecommendationIndex.html' }
  };
  global.MutationObserver = undefined;
  global.localStorage = { getItem: () => null, setItem: () => {} };
  global.sessionStorage = { getItem: () => null, setItem: () => {} };
  global.requestAnimationFrame = (cb) => cb();

  try {
    return await fn();
  } finally {
    global.document = prevDoc;
    global.window = prevWin;
    global.MutationObserver = prevMO;
    global.localStorage = prevLocal;
    global.sessionStorage = prevSession;
    global.requestAnimationFrame = prevRAF;
  }
}

test('Settings.detectPage maps myRecommendationIndex.html to my-proposals', () => {
  assert.equal(Settings.detectPage('/NewSIS/SIS/web/myRecommendation/myRecommendationIndex.html'), 'my-proposals');
});

test('CreationEnhancer my-proposals injects header, wraps date range, adds reset, binds non-native Enter, and cleans stray null nodes idempotently', async () => {
  const m = buildMyProposalsMockDocument();
  let searchClickCount = 0;
  m.searchLi.addEventListener('click', () => {
    searchClickCount++;
  });

  await withMockBrowser(m.doc, async () => {
    CreationEnhancer.init('my-proposals');
    CreationEnhancer.init('my-proposals');

    // Header banner & new-proposal link without .bg_black
    const headers = m.doc.querySelectorAll('#wsMyProposalsHeader');
    assert.equal(headers.length, 1);
    assert.equal(headers[0].querySelector('h2').textContent, '我的建议书');
    const newBtn = headers[0].querySelector('.ws-proposals-new-btn');
    assert.ok(newBtn);
    assert.equal(newBtn.classList.contains('bg_black'), false);

    // Date range row wraps #test3, .my_idea_del_1, .ws-date-sep, #test4, .my_idea_del_2 as direct siblings
    assert.equal(m.dateLi.classList.contains('ws-date-range-field'), true);
    const dateRows = m.dateLi.querySelectorAll('.ws-date-range-row');
    assert.equal(dateRows.length, 1);
    const rowChildren = dateRows[0].children;
    assert.deepEqual(
      rowChildren.map((c) => c.id || (c.classList.contains('my_idea_del_1') ? 'del1' : c.classList.contains('my_idea_del_2') ? 'del2' : 'sep')),
      ['test3', 'del1', 'sep', 'test4', 'del2']
    );
    // Raw text node " - " inside dateLi was removed
    assert.equal(m.dateLi.childNodes.some((n) => n.nodeType === 3), false);

    // Stray "null" text node in .my_idea_table was removed
    assert.equal(m.tableWrap.childNodes.some((n) => n.nodeType === 3 && n.nodeValue.trim() === 'null'), false);

    // Pagination parent got .ws-pagination-wrap
    assert.equal(m.pagerWrap.classList.contains('ws-pagination-wrap'), true);

    // Reset button exists once, clears all inputs, and fires search exactly once
    const resetBtns = m.searchLi.querySelectorAll('.ws-filter-reset-btn');
    assert.equal(resetBtns.length, 1);
    m.tinsured.inp.value = '张三';
    m.planName.inp.value = '传世盈佳';
    m.test3.value = '2026-01-01';
    m.test4.value = '2026-12-01';
    resetBtns[0].click();
    assert.equal(m.tinsured.inp.value, '');
    assert.equal(m.planName.inp.value, '');
    assert.equal(m.test3.value, '');
    assert.equal(m.test4.value, '');
    assert.equal(searchClickCount, 1);

    // Enter binds on planName / test3 / test4, NOT on tinsured / binsured / explain (native AIA Enter listeners)
    assert.equal(m.planName.inp.dataset.wsEnterBound, '1');
    assert.equal(m.test3.dataset.wsEnterBound, '1');
    assert.equal(m.test4.dataset.wsEnterBound, '1');
    assert.equal(m.tinsured.inp.dataset.wsEnterBound, undefined);
    assert.equal(m.binsured.inp.dataset.wsEnterBound, undefined);
    assert.equal(m.explain.inp.dataset.wsEnterBound, undefined);

    m.planName.inp.dispatchEvent({ type: 'keydown', key: 'Enter' });
    assert.equal(searchClickCount, 2);
    m.tinsured.inp.dispatchEvent({ type: 'keydown', key: 'Enter' });
    assert.equal(searchClickCount, 2);
    await new Promise((r) => setTimeout(r, 10));
  });
});

test('CreationEnhancer my-proposals syncs active tabs, completed selection counts, merge hint, and empty state safely', async () => {
  const m = buildMyProposalsMockDocument();

  await withMockBrowser(m.doc, async () => {
    CreationEnhancer.init('my-proposals');

    const badge = m.doc.getElementById('wsProposalsStatusBadge');
    const mergeHint = m.doc.getElementById('wsProposalsMergeHint');
    const emptyEl = m.doc.getElementById('wsProposalsEmpty');

    // Initial tab 0 (进行中) has 1 row
    assert.equal(m.tabs[0].classList.contains('ws-tab-active'), true);
    assert.equal(m.tableWrap.dataset.wsActiveTab, 'ing');
    assert.equal(badge.textContent, '进行中 · 本页 1 条');
    assert.equal(emptyEl.classList.contains('ws-hidden'), true);
    assert.ok(mergeHint);

    // Switch to tab 1 (已完成)
    m.tables[0].style.display = 'none';
    m.tables[1].style.display = 'table';
    m.tabs[1].click();
    await new Promise((r) => setTimeout(r, 10));

    assert.equal(m.tabs[0].classList.contains('ws-tab-active'), false);
    assert.equal(m.tabs[1].classList.contains('ws-tab-active'), true);
    assert.equal(m.tableWrap.dataset.wsActiveTab, 'ed');
    assert.equal(m.tables[1].classList.contains('ws-completed-table'), true);
    assert.equal(badge.textContent, '已完成 · 本页 2 条');

    // Check card1 checkbox -> highlights card & updates status badge + merge hint
    m.card1.cb.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(m.card1.tr.classList.contains('ws-card-selected'), true);
    assert.equal(badge.textContent, '已勾选 1 份待合并');
    assert.equal(badge.classList.contains('ws-status-warn'), true);
    assert.equal(mergeHint.textContent, '已勾选 1 份建议书，可直接合并导出');

    // Uncheck card1 checkbox -> reverts
    m.card1.cb.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(m.card1.tr.classList.contains('ws-card-selected'), false);
    assert.equal(badge.textContent, '已完成 · 本页 2 条');
    assert.equal(mergeHint.textContent, '勾选已完成卡片左上角复选框即可合并建议书');

    // Switch to tab 3 (我的模板) with only empty <tr class="trrr"></tr> -> shows empty state OUTSIDE tables
    m.tables[1].style.display = 'none';
    m.tables[3].style.display = 'table';
    m.tabs[3].click();
    await new Promise((r) => setTimeout(r, 10));

    assert.equal(m.tableWrap.dataset.wsActiveTab, 'mine');
    assert.equal(badge.textContent, '我的模板 · 本页 0 条');
    assert.equal(emptyEl.classList.contains('ws-hidden'), false);
    // Ensure no synthetic <tr> was ever inserted into tbody.tbodyEd
    assert.equal(m.tbodies[1].children.length, 2);
  });
});

test('CreationEnhancer my-proposals keeps empty state hidden on initial pre-AJAX load with 0 rows', async () => {
  const m = buildMyProposalsMockDocument({ startEmpty: true });

  await withMockBrowser(m.doc, () => {
    CreationEnhancer.init('my-proposals');
    const emptyEl = m.doc.getElementById('wsProposalsEmpty');
    assert.equal(emptyEl.classList.contains('ws-hidden'), true);
  });
});

test('wondersis-theme.css enforces global design overrides for my-proposals without forcing inline-hidden controls visible', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');

  // Container overrides AIA gray #d6d6d6 & position:absolute
  assert.ok(css.includes('[data-ws-page="my-proposals"] .contain.allContain'));
  assert.ok(css.includes('position: relative !important;'));

  // Search filter grid, active tab & inline fallback, transparent ed table wrapper
  assert.ok(css.includes('[data-ws-page="my-proposals"] ul.my_idea'));
  assert.ok(css.includes('[data-ws-page="my-proposals"] ul.my_idea_repla > li.ws-tab-active'));
  assert.ok(css.includes('li[style*="255, 255, 255"]'));
  assert.ok(css.includes('.my_idea_table[data-ws-active-tab="ed"]'));

  // Completed cards, inner table header, action buttons, and pagination
  assert.ok(css.includes('.my_idea_table .my_idea_td10 tr.completed_tr > td'));
  assert.ok(css.includes('.completed_tr .flx.bor_b.ws-card-header-merged'));
  assert.ok(css.includes('.completed_tr .policy_box.ws-policy-box-merged'));
  assert.ok(css.includes('.completed_tr .flx .ws-card-premium'));
  assert.ok(css.includes('.completed_tr .flx .btn_box.ws-btn-box-inline'));
  assert.ok(css.includes('.completed_tr .ws-card-avatar-hidden'));
  assert.ok(css.includes('.completed_tr .ws-card-serial-hidden'));
  assert.ok(css.includes('.completed_tr .inner_table .t_header'));
  assert.ok(css.includes('.completed_tr .btn_box'));
  assert.ok(css.includes('#biuuu_city .laypage_main'));

  // Layer modal symmetrical button layout & mapping: btn0 = secondary cancel, btn1 / btn0:only-child = crimson primary; #remarkText ID specificity
  assert.ok(css.includes('[data-ws-page="my-proposals"] .layui-layer .layui-layer-btn'));
  assert.ok(css.includes('justify-content: center !important;'));
  assert.ok(css.includes('flex: 1 1 0 !important;'));
  assert.ok(css.includes('[data-ws-page="my-proposals"] .layui-layer .layui-layer-btn a.layui-layer-btn0'));
  assert.ok(css.includes('[data-ws-page="my-proposals"] .layui-layer .layui-layer-btn a.layui-layer-btn1'));
  assert.ok(css.includes('a.layui-layer-btn0:only-child'));
  assert.ok(css.includes('[data-ws-page="my-proposals"] .layui-layer #remarkText'));

  const componentsCss = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-components.css'), 'utf8');
  assert.ok(componentsCss.includes('grid-template-columns: repeat(2, minmax(0, 1fr));'));

  // Mobiscroll overrides
  assert.ok(css.includes('[data-ws-page="my-proposals"] .mbsc-mobiscroll .mbsc-fr-w'));

  // Inline-hidden controls must NOT unconditionally force display !important
  const checkboxRule = css.match(/\[data-ws-page="my-proposals"\] \.completed_tr \.flx input\[type="checkbox"\]\s*\{([\s\S]*?)\}/);
  assert.ok(checkboxRule && !/display\s*:/.test(checkboxRule[1]), 'checkbox rule must not force display');

  const groupRule = css.match(/\[data-ws-page="my-proposals"\] \.groupIcon\s*\{([\s\S]*?)\}/);
  assert.ok(groupRule && !/display\s*:/.test(groupRule[1]), '.groupIcon rule must not force display');

  const foldRule = css.match(/\[data-ws-page="my-proposals"\] \.completed_tr \.fold_box\s*\{([\s\S]*?)\}/);
  assert.ok(foldRule && !/display\s*:/.test(foldRule[1]), '.fold_box rule must not force display');

  assert.ok(css.includes('.pin_desk:not([hidden]):not([style*="display: none"]):not([style*="display:none"])'));
});

test('CreationEnhancer._parseDeletePropArgs parses single, template, and group proposals cleanly', () => {
  assert.deepEqual(
    CreationEnhancer._parseDeletePropArgs("deletemyprop('880142','2','1',null)"),
    { propId: '880142', stepNum: '2', page: '1', groupId: null }
  );
  assert.deepEqual(
    CreationEnhancer._parseDeletePropArgs('deletemyprop("991188","4","2",777)'),
    { propId: '991188', stepNum: '4', page: '2', groupId: 777 }
  );
  assert.equal(CreationEnhancer._parseDeletePropArgs('saveAs(1,2,3)'), null);
});

test('CreationEnhancer my-proposals supports batch selection across tabs, skips empty .trrr / hot tab, and executes DOM fallback batch delete', async () => {
  const m = buildMyProposalsMockDocument({ extraIngRow: true, withMineRow: true });

  await withMockBrowser(m.doc, async () => {
    CreationEnhancer.init('my-proposals');

    const batchBar = m.doc.getElementById('wsProposalsBatchBar');
    const selectAll = m.doc.getElementById('wsProposalsSelectAll');
    const countEl = m.doc.getElementById('wsProposalsBatchCount');
    const delBtn = m.doc.getElementById('wsProposalsBatchDeleteBtn');

    // Tab 0 (进行中) has 2 deletable rows -> batch bar visible, thead & rows got checkboxes
    assert.ok(batchBar);
    assert.equal(batchBar.classList.contains('ws-hidden'), false);
    assert.ok(m.tables[0].querySelector('th.ws-batch-th'));
    assert.equal(m.tables[0].querySelectorAll('td.ws-batch-td').length, 2);
    assert.equal(countEl.textContent, '已选 0 项');
    assert.equal(delBtn.disabled, true);

    // Select all on Tab 0 -> selects 2 rows, enables delete button
    selectAll.checked = true;
    selectAll.dispatchEvent({ type: 'change', target: selectAll });
    assert.equal(countEl.textContent, '已选 2 / 2 项');
    assert.equal(delBtn.disabled, false);
    assert.equal(delBtn.textContent, '批量删除 (2)');

    // Click batch delete -> opens confirmation modal -> cancel keeps rows
    delBtn.click();
    let modal = m.doc.getElementById('wsBatchDeleteConfirmModal');
    assert.ok(modal);
    m.doc.getElementById('wsBatchDeleteCancelBtn').click();
    assert.equal(m.doc.getElementById('wsBatchDeleteConfirmModal'), null);
    assert.equal(m.tbodies[0].children.length, 2);

    // Click batch delete -> confirm removes both selected rows
    delBtn.click();
    m.doc.getElementById('wsBatchDeleteConfirmBtn').click();
    assert.equal(m.tbodies[0].children.length, 0);
    assert.equal(batchBar.classList.contains('ws-hidden'), true);

    // Switch to Tab 1 (已完成): card1 uses native checkbox, card2 (groupId) gets .ws-batch-cb
    m.tables[0].style.display = 'none';
    m.tables[1].style.display = 'table';
    m.tabs[1].click();
    await new Promise((r) => setTimeout(r, 10));

    assert.equal(batchBar.classList.contains('ws-hidden'), false);
    const customCb = m.card2.tr.querySelector('.ws-batch-cb');
    assert.ok(customCb, 'hidden native checkbox card should get .ws-batch-cb');
    assert.equal(m.card1.tr.querySelector('.ws-batch-cb'), null, 'visible native checkbox card should reuse native checkbox');

    // Click custom checkbox on group card -> does NOT increment native merge count, DOES update batch bar
    customCb.click();
    assert.equal(customCb.getAttribute('aria-checked'), 'true');
    assert.equal(m.card2.tr.classList.contains('ws-card-selected'), true);
    assert.equal(countEl.textContent, '已选 1 / 2 项');
    assert.equal(m.doc.getElementById('wsProposalsMergeHint').textContent, '勾选已完成卡片左上角复选框即可合并建议书');

    // Switch to Tab 2 (人气模板) -> batch bar hidden
    m.tables[1].style.display = 'none';
    m.tables[2].style.display = 'table';
    m.tabs[2].click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(batchBar.classList.contains('ws-hidden'), true);

    // Switch to Tab 3 (我的模板) -> .trrr empty row is skipped, real row gets checkbox
    m.tables[2].style.display = 'none';
    m.tables[3].style.display = 'table';
    m.tabs[3].click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(batchBar.classList.contains('ws-hidden'), false);
    assert.equal(m.tables[3].querySelectorAll('td.ws-batch-td').length, 1);
  });
});

test('CreationEnhancer my-proposals executes MAIN-world bridge batch delete protocol when supported', async () => {
  const m = buildMyProposalsMockDocument({ extraIngRow: true });
  const prevCustomEvent = global.CustomEvent;
  global.CustomEvent = function (type, init) {
    this.type = type;
    this.detail = init ? init.detail : undefined;
  };

  try {
    await withMockBrowser(m.doc, async () => {
      CreationEnhancer.init('my-proposals');

      let receivedReq = null;
      m.doc.addEventListener('ws-batch-delete-req', (ev) => {
        receivedReq = JSON.parse(ev.detail);
        m.doc.dispatchEvent(new global.CustomEvent('ws-batch-delete-ack', {
          detail: JSON.stringify({ requestId: receivedReq.requestId, supported: true })
        }));
        m.doc.dispatchEvent(new global.CustomEvent('ws-batch-delete-progress', {
          detail: JSON.stringify({ requestId: receivedReq.requestId, done: 1, total: 2, propId: '880142', ok: true })
        }));
        m.doc.dispatchEvent(new global.CustomEvent('ws-batch-delete-done', {
          detail: JSON.stringify({ requestId: receivedReq.requestId, successIds: ['880142', '880139'], failed: [] })
        }));
      });

      const selectAll = m.doc.getElementById('wsProposalsSelectAll');
      selectAll.checked = true;
      selectAll.dispatchEvent({ type: 'change', target: selectAll });

      m.doc.getElementById('wsProposalsBatchDeleteBtn').click();
      m.doc.getElementById('wsBatchDeleteConfirmBtn').click();

      assert.ok(receivedReq);
      assert.equal(receivedReq.items.length, 2);
      assert.deepEqual(
        receivedReq.items.map((x) => x.propId),
        ['880142', '880139']
      );
      assert.equal(m.tableWrap.dataset.wsBatchDeleting, undefined);
    });
  } finally {
    global.CustomEvent = prevCustomEvent;
  }
});

test('CreationEnhancer.enhanceLeftRail injects consistent SVG icons, hides native icons, and is idempotent', async () => {
  const m = buildMyProposalsMockDocument();
  const doc = m.doc;
  const leftBarLef = doc.querySelector('.left_bar_lef');
  const ul = createMockElement('ul', { classes: ['left-header'] });

  const logoLi = createMockElement('li', { classes: ['logoArea'] });
  const logoImg = createMockElement('img', { attrs: { src: 'logo.png' } });
  logoLi.appendChild(logoImg);

  const newLi = createMockElement('li', { classes: ['creatNewSis', 'left-header', 'bg_orange'] });
  const nativeImg = createMockElement('img', { attrs: { src: 'native.png' } });
  newLi.appendChild(nativeImg);
  newLi.appendChild(createMockElement('p', { textContent: '新建建议书' }));

  const propLi = createMockElement('li', { classes: ['myNewSis', 'left-header'] });
  propLi.appendChild(createMockElement('h6', { textContent: '我的建议书' }));

  const goodStartLi = createMockElement('li', { classes: ['goodStart', 'left-header'] });
  goodStartLi.appendChild(createMockElement('h6', { textContent: '开门红:开' }));

  const preOpenLi = createMockElement('li', { classes: ['preOpen', 'left-header'] });
  preOpenLi.appendChild(createMockElement('h6', { textContent: '提前开放:关' }));

  const cancelBtn = createMockElement('a', { id: 'cancelAction', textContent: '注销' });

  ul.appendChild(logoLi);
  ul.appendChild(newLi);
  ul.appendChild(propLi);
  ul.appendChild(goodStartLi);
  ul.appendChild(preOpenLi);
  leftBarLef.appendChild(ul);
  leftBarLef.appendChild(cancelBtn);

  await withMockBrowser(doc, async () => {
    CreationEnhancer.enhanceLeftRail();
    CreationEnhancer.enhanceLeftRail();

    assert.equal(logoLi.querySelectorAll('.ws-rail-icon').length, 0);
    assert.equal(logoImg.classList.contains('ws-rail-native-icon-hidden'), false);
    assert.equal(goodStartLi.querySelectorAll('.ws-rail-icon').length, 0);
    assert.equal(preOpenLi.querySelectorAll('.ws-rail-icon').length, 0);

    assert.equal(newLi.classList.contains('ws-rail-item'), true);
    assert.equal(nativeImg.classList.contains('ws-rail-native-icon-hidden'), true);
    assert.equal(newLi.querySelectorAll('.ws-rail-icon').length, 1);
    const svgEl = newLi.querySelector('svg');
    assert.ok(svgEl);
    assert.equal(svgEl.getAttribute('class'), 'ws-rail-svg');

    assert.equal(propLi.querySelectorAll('.ws-rail-icon').length, 1);
    assert.equal(cancelBtn.querySelectorAll('.ws-rail-logout-icon').length, 1);

    assert.equal(logoLi.getAttribute('role'), 'button');
    assert.equal(logoLi.getAttribute('title'), '返回首页');
    global.window.location = { pathname: '/NewSIS/SIS/web/myRecommendation/myRecommendationIndex.html', href: '' };
    logoLi.click();
    assert.equal(global.window.location.href, '/NewSIS/SIS/web/home/home.html');
  });
});

test('wondersis-theme.css unifies left rail icon sizing and global palette colors', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  assert.ok(css.includes('ul.left-header > li .ws-rail-icon'));
  assert.ok(css.includes('width: 20px !important;'));
  assert.ok(css.includes('height: 20px !important;'));
  assert.ok(css.includes('color: #94A3B8 !important;'));
  assert.ok(css.includes('.ws-rail-native-icon-hidden'));
  assert.ok(css.includes('img[hidden]'));
  assert.ok(css.includes('background: var(--ws-crimson);'));
});

test('CreationEnhancer my-proposals hides avatar and serial, merges client and premium info into card header idempotently', async () => {
  const m = buildMyProposalsMockDocument({ startEmpty: true });

  // Build completed cards with full .policy_box DOM:
  // 1) Normal card with plan title + 开门红 badge
  const cardTitled = (() => {
    const tr = createMockElement('tr', { classes: ['completed_tr'] });
    const td = createMockElement('td');
    const flx = createMockElement('div', { classes: ['flx', 'bor_b'] });
    const cb = createMockElement('input', { type: 'checkbox', attributes: { 'data-id': '991201' } });
    const grp = createMockElement('span', { classes: ['groupIcon'] });
    const timeSpan = createMockElement('span', { textContent: '生成时间：2026-12-09 14:22' });
    const delIcon = createMockElement('span', {
      classes: ['icon_del'],
      attributes: { onclick: "deletemyprop('991201','4','1',null)" }
    });
    const viewsSpan = createMockElement('span', { textContent: '点击量：18' });
    flx.appendChild(cb);
    flx.appendChild(grp);
    flx.appendChild(timeSpan);
    flx.appendChild(delIcon);
    flx.appendChild(viewsSpan);
    td.appendChild(flx);

    const policyBox = createMockElement('div', { classes: ['policy_box'] });
    const avatarImg = createMockElement('img', { attributes: { src: 'avatar.png', alt: '' } });
    const policyInfo = createMockElement('div', { classes: ['policy_info'] });
    const p1 = createMockElement('p');
    const serialSpan = createMockElement('span', { textContent: '序号：991201' });
    const planNameEl = createMockElement('span', { classes: ['plan_name'], textContent: '家庭重疾与养老双保障计划' });
    const goodStartEl = createMockElement('span', { classes: ['icon_goodStart'], textContent: '开门红' });
    p1.appendChild(serialSpan);
    p1.appendChild(planNameEl);
    p1.appendChild(goodStartEl);

    const p2 = createMockElement('p');
    const applicantSpan = createMockElement('span', { textContent: '投保人：张先生' });
    const insuredSpan = createMockElement('span', { textContent: '被保人：张先生' });
    const premiumSpan = createMockElement('span', { textContent: '首年总保费：86,420.00元' });
    p2.appendChild(applicantSpan);
    p2.appendChild(insuredSpan);
    p2.appendChild(premiumSpan);

    policyInfo.appendChild(p1);
    policyInfo.appendChild(p2);
    policyBox.appendChild(avatarImg);
    policyBox.appendChild(policyInfo);
    td.appendChild(policyBox);

    const btnBox = createMockElement('div', { classes: ['btn_box'] });
    const viewBtn = createMockElement('button', { classes: ['bg_black', 'bg_black1'], textContent: '查看' });
    const saveAsBtn = createMockElement('button', { classes: ['bg_black1'], textContent: '另存为' });
    btnBox.appendChild(viewBtn);
    btnBox.appendChild(saveAsBtn);
    td.appendChild(btnBox);

    tr.appendChild(td);
    m.tbodies[1].appendChild(tr);

    return {
      tr, flx, cb, delIcon, timeSpan, viewsSpan, policyBox, avatarImg,
      serialSpan, planNameEl, goodStartEl, applicantSpan, insuredSpan, premiumSpan,
      btnBox, viewBtn, saveAsBtn
    };
  })();

  // 2) Multi-main group card with hidden native checkbox and empty plan_name
  const cardNoTitleGroup = (() => {
    const tr = createMockElement('tr', { classes: ['completed_tr'] });
    const td = createMockElement('td');
    const flx = createMockElement('div', { classes: ['flx', 'bor_b'] });
    const cb = createMockElement('input', {
      type: 'checkbox',
      attributes: { 'data-id': '991188' },
      style: { display: 'none' }
    });
    const grp = createMockElement('span', { classes: ['groupIcon'], style: { display: 'inline-block' } });
    const timeSpan = createMockElement('span', { textContent: '生成时间：2026-12-08 10:05' });
    const delIcon = createMockElement('span', {
      classes: ['icon_del'],
      attributes: { onclick: "deletemyprop('991188','4','1',777)" }
    });
    const viewsSpan = createMockElement('span', { textContent: '点击量：5' });
    flx.appendChild(cb);
    flx.appendChild(grp);
    flx.appendChild(timeSpan);
    flx.appendChild(delIcon);
    flx.appendChild(viewsSpan);
    td.appendChild(flx);

    const policyBox = createMockElement('div', { classes: ['policy_box'] });
    const avatarImg = createMockElement('img', { attributes: { src: 'avatar2.png', alt: '' } });
    const policyInfo = createMockElement('div', { classes: ['policy_info'] });
    const p1 = createMockElement('p');
    const serialSpan = createMockElement('span', { textContent: '序号：991188' });
    const planNameEl = createMockElement('span', { classes: ['plan_name'], textContent: '   ' });
    p1.appendChild(serialSpan);
    p1.appendChild(planNameEl);

    const p2 = createMockElement('p');
    const applicantSpan = createMockElement('span', { textContent: '投保人：陈女士' });
    const insuredSpan = createMockElement('span', { textContent: '被保人：陈宝宝' });
    const premiumSpan = createMockElement('span', { textContent: '首年总保费：34,500.00元' });
    p2.appendChild(applicantSpan);
    p2.appendChild(insuredSpan);
    p2.appendChild(premiumSpan);

    policyInfo.appendChild(p1);
    policyInfo.appendChild(p2);
    policyBox.appendChild(avatarImg);
    policyBox.appendChild(policyInfo);
    td.appendChild(policyBox);

    const btnBox = createMockElement('div', { classes: ['btn_box'] });
    const viewBtn = createMockElement('button', { classes: ['bg_black', 'bg_black1'], textContent: '查看' });
    const saveAsBtn = createMockElement('button', { classes: ['bg_black1'], textContent: '另存为' });
    btnBox.appendChild(viewBtn);
    btnBox.appendChild(saveAsBtn);
    td.appendChild(btnBox);

    tr.appendChild(td);
    m.tbodies[1].appendChild(tr);

    return {
      tr, flx, cb, delIcon, policyBox, avatarImg, serialSpan, planNameEl,
      applicantSpan, insuredSpan, premiumSpan, btnBox, viewBtn, saveAsBtn
    };
  })();

  let planNameClicks = 0;
  let viewBtnClicks = 0;
  let saveAsBtnClicks = 0;
  cardTitled.planNameEl.addEventListener('click', () => { planNameClicks++; });
  cardTitled.viewBtn.addEventListener('click', () => { viewBtnClicks++; });
  cardTitled.saveAsBtn.addEventListener('click', () => { saveAsBtnClicks++; });

  // Switch active tab to 已完成
  m.tables[0].style.display = 'none';
  m.tables[1].style.display = 'table';

  await withMockBrowser(m.doc, async () => {
    CreationEnhancer.init('my-proposals');

    // Card 1 assertions: avatar & serial hidden and NOT inside .flx
    assert.equal(cardTitled.avatarImg.classList.contains('ws-card-avatar-hidden'), true);
    assert.equal(cardTitled.serialSpan.classList.contains('ws-card-serial-hidden'), true);
    assert.equal(cardTitled.flx.querySelector('img'), null);
    assert.equal(cardTitled.serialSpan.parentNode !== cardTitled.flx, true);

    // Card 1 assertions: .plan_name, .icon_goodStart, client & premium info inline in headerLeft; .btn_box inline in headerRight alongside delIcon
    assert.equal(cardTitled.flx.classList.contains('ws-card-header-merged'), true);
    assert.equal(cardTitled.policyBox.classList.contains('ws-policy-box-merged'), true);
    const headerLeft1 = cardTitled.flx.querySelector('.ws-card-header-left');
    const headerRight1 = cardTitled.flx.querySelector('.ws-card-header-right');
    const summary1 = headerLeft1.querySelector('.ws-card-header-summary-inline');
    assert.ok(headerLeft1);
    assert.ok(headerRight1);
    assert.ok(summary1);
    assert.equal(cardTitled.planNameEl.parentNode, headerLeft1);
    assert.equal(cardTitled.planNameEl.getAttribute('title'), '家庭重疾与养老双保障计划');
    assert.equal(cardTitled.goodStartEl.parentNode, headerLeft1);
    assert.equal(cardTitled.timeSpan.parentNode, headerRight1);
    assert.equal(cardTitled.timeSpan.classList.contains('ws-card-time'), true);
    assert.equal(cardTitled.viewsSpan.parentNode, headerRight1);
    assert.equal(cardTitled.viewsSpan.classList.contains('ws-card-views'), true);
    assert.equal(cardTitled.btnBox.parentNode, headerRight1);
    assert.equal(cardTitled.btnBox.classList.contains('ws-btn-box-inline'), true);
    assert.equal(cardTitled.delIcon.parentNode, headerRight1);
    assert.equal(cardTitled.applicantSpan.parentNode, summary1);
    assert.equal(cardTitled.applicantSpan.classList.contains('ws-card-party'), true);
    assert.equal(cardTitled.insuredSpan.parentNode, summary1);
    assert.equal(cardTitled.insuredSpan.classList.contains('ws-card-party'), true);
    assert.equal(cardTitled.premiumSpan.parentNode, summary1);
    assert.equal(cardTitled.premiumSpan.classList.contains('ws-card-premium'), true);

    // Original DOM node click handlers survive relocation
    cardTitled.planNameEl.click();
    cardTitled.viewBtn.click();
    cardTitled.saveAsBtn.click();
    assert.equal(planNameClicks, 1);
    assert.equal(viewBtnClicks, 1);
    assert.equal(saveAsBtnClicks, 1);

    // Card 2 assertions: no-title card places summary inline in headerLeft, .btn_box inline in headerRight, and .ws-batch-cb sits inside headerLeft next to hidden cb
    assert.equal(cardNoTitleGroup.flx.classList.contains('ws-card-header-no-title'), true);
    const headerLeft2 = cardNoTitleGroup.flx.querySelector('.ws-card-header-left');
    const headerRight2 = cardNoTitleGroup.flx.querySelector('.ws-card-header-right');
    const inlineSummary2 = headerLeft2.querySelector('.ws-card-header-summary-inline');
    assert.ok(inlineSummary2);
    assert.equal(cardNoTitleGroup.planNameEl.classList.contains('ws-card-plan-name-empty'), true);
    assert.equal(cardNoTitleGroup.applicantSpan.parentNode, inlineSummary2);
    assert.equal(cardNoTitleGroup.premiumSpan.parentNode, inlineSummary2);
    assert.equal(cardNoTitleGroup.btnBox.parentNode, headerRight2);
    assert.equal(cardNoTitleGroup.btnBox.classList.contains('ws-btn-box-inline'), true);
    const customCb2 = headerLeft2.querySelector('.ws-batch-cb');
    assert.ok(customCb2, '.ws-batch-cb should be inserted inside .ws-card-header-left');
    assert.equal(customCb2.parentNode, cardNoTitleGroup.cb.parentNode);

    // Batch selection & idempotency on repeated sync
    customCb2.click();
    assert.equal(cardNoTitleGroup.tr.classList.contains('ws-card-selected'), true);
    assert.equal(m.doc.getElementById('wsProposalsBatchCount').textContent, '已选 1 / 2 项');

    m.tabs[1].click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(cardTitled.flx.querySelectorAll('.ws-card-header-top').length, 1);
    assert.equal(cardTitled.flx.querySelectorAll('.ws-card-header-summary').length, 1);
    assert.equal(cardTitled.flx.querySelectorAll('.ws-btn-box-inline').length, 1);
    assert.equal(headerLeft2.querySelectorAll('.ws-batch-cb').length, 1);
  });
});

test('wondersis-theme.css preserves native hidden state on step-premium tool buttons like 赢未来保额试算', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  assert.ok(
    css.includes('.ws-prem-tool-btn:not([style*="display: none"]):not([style*="display:none"])'),
    '.ws-prem-tool-btn display rule must not force-show native hidden buttons'
  );
  assert.equal(
    /\.ws-prem-tool-btn\s*\{\s*display:\s*inline-flex/m.test(css),
    false,
    '.ws-prem-tool-btn must not have unconditional display: inline-flex'
  );
});
