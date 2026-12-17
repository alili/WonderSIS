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

  const notMatches = [];
  rest = rest.replace(/:not\(\[([a-zA-Z0-9_-]+)\]\)/g, (_, attr) => {
    notMatches.push(attr);
    return '';
  });

  const hasAttrMatches = [];
  rest = rest.replace(/\[([a-zA-Z0-9_-]+)\]/g, (_, attr) => {
    hasAttrMatches.push(attr);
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

  for (const attr of hasAttrMatches) {
    if (!el.hasAttribute(attr)) return false;
  }
  for (const attr of notMatches) {
    if (el.hasAttribute(attr)) return false;
  }

  return Boolean(expectedTag || idMatches.length || clsMatches.length || hasAttrMatches.length || notMatches.length);
}

function matchesComplexSelector(el, selector) {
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

function createMockElement(tagName, opts = {}) {
  const el = {
    nodeType: 1,
    tagName: String(tagName || 'DIV').toUpperCase(),
    id: opts.id || '',
    type: opts.type || '',
    value: opts.value || '',
    checked: Boolean(opts.checked),
    indeterminate: false,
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
    else if (k === 'type') el.type = String(v);
    else el.attributes[k] = String(v);
  };
  el.getAttribute = (k) => (k === 'id' ? el.id : (el.attributes[k] ?? null));
  el.hasAttribute = (k) => (k === 'id' ? Boolean(el.id) : Object.prototype.hasOwnProperty.call(el.attributes, k));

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
    if (typeof child === 'string') child = { nodeType: 3, nodeValue: child, parentNode: el };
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

  el.remove = () => el.detachFromParent();

  el.insertBefore = (newNode, refNode) => {
    if (newNode.detachFromParent) newNode.detachFromParent();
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
    const selectors = String(selectorList).split(',').map((s) => s.trim()).filter(Boolean);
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
      preventDefault() {
        this.defaultPrevented = true;
      },
      stopPropagation() {}
    }, evt);
    const chain = [];
    let cur = el;
    while (cur) {
      chain.unshift(cur);
      cur = cur.parentNode;
    }
    for (let i = chain.length - 1; i >= 0; i--) {
      const handlers = chain[i].listeners.bubble.get(eventObj.type) || [];
      for (const fn of handlers) fn.call(chain[i], eventObj);
    }
    return !eventObj.defaultPrevented;
  };

  el.click = () => {
    if (el.tagName === 'INPUT' && el.type === 'checkbox') {
      el.checked = !el.checked;
    }
    el.dispatchEvent({ type: 'click' });
    if (el.tagName === 'INPUT' && el.type === 'checkbox') {
      el.dispatchEvent({ type: 'change' });
    }
  };

  el.querySelectorAll = (selectorList) => {
    const selectors = String(selectorList).split(',').map((s) => s.trim()).filter(Boolean);
    const out = [];
    const visit = (node) => {
      for (const child of node.children || []) {
        if (selectors.some((sel) => matchesComplexSelector(child, sel))) out.push(child);
        visit(child);
      }
    };
    visit(el);
    return out;
  };

  el.querySelector = (selectorList) => el.querySelectorAll(selectorList)[0] || null;

  return el;
}

function setupMyCustomersDom({ withRows = true } = {}) {
  const docEl = createMockElement('html');
  const body = createMockElement('body');
  docEl.appendChild(body);

  const contain = createMockElement('div', { classes: ['contain', 'allContain'] });
  body.appendChild(contain);

  const searchUl = createMockElement('ul', { classes: ['my_idea1', 'cle', 'marbot20'] });
  const nameInput = createMockElement('input', { type: 'text' });
  const sexInput = createMockElement('input', { type: 'text' });
  const birthInput = createMockElement('input', { id: 'test2', type: 'text' });
  const idInput = createMockElement('input', { type: 'text' });
  const searchBtn = createMockElement('h4', { classes: ['bg_purple', 'my_idea_serect'], textContent: '搜索' });

  let searchClicks = 0;
  searchBtn.addEventListener('click', () => {
    searchClicks++;
  });

  [nameInput, sexInput, birthInput, idInput].forEach((inp) => {
    const li = createMockElement('li', { classes: ['fl'] });
    li.appendChild(createMockElement('h6'));
    li.appendChild(inp);
    li.appendChild(createMockElement('span', { classes: ['my_client_del'], textContent: 'x' }));
    searchUl.appendChild(li);
  });
  const searchLi = createMockElement('li', { classes: ['fl'] });
  searchLi.appendChild(searchBtn);
  searchUl.appendChild(searchLi);
  contain.appendChild(searchUl);

  const tableWrap = createMockElement('div', { classes: ['my_client_table'] });
  const ul = createMockElement('ul');
  tableWrap.appendChild(ul);
  contain.appendChild(tableWrap);

  const pagerWrap = createMockElement('div', { classes: ['font_rig', 'padtop20'] });
  const pager = createMockElement('div', { id: 'biuuu_city' });
  pagerWrap.appendChild(pager);
  contain.appendChild(pagerWrap);

  const addCustomerRow = (idx, name) => {
    const li = createMockElement('li', { attributes: { 'dataList-num': String(idx), one_id: '' } });
    const tbl = createMockElement('table', { classes: ['td_pad20_0', 'bg_white', 'my_idea_td10'] });
    const tr = createMockElement('tr', { attributes: { rel: String(idx) } });
    tr.appendChild(createMockElement('td', { textContent: name }));
    tr.appendChild(createMockElement('td', { textContent: '男' }));
    tr.appendChild(createMockElement('td', { textContent: '30' }));
    tr.appendChild(createMockElement('td', { textContent: '1996-01-01' }));
    tr.appendChild(createMockElement('td', { textContent: '内勤' }));
    const tdRec = createMockElement('td', { classes: ['crmBtn'] });
    tdRec.appendChild(createMockElement('button', { classes: ['bg_black', 'idea_record'], textContent: '建议书记录' }));
    tr.appendChild(tdRec);
    const tdCreate = createMockElement('td', { classes: ['crmBtn'] });
    tdCreate.appendChild(createMockElement('button', { classes: ['bg_black', 'text_alert'], textContent: '创建建议书' }));
    tr.appendChild(tdCreate);
    const tdOps = createMockElement('td');
    tdOps.appendChild(createMockElement('button', { classes: ['bg_black', 'xiugai_alert'], textContent: '修改' }));
    tdOps.appendChild(createMockElement('button', { classes: ['bg_black', 'shanchu_alert'], textContent: '删除' }));
    tr.appendChild(tdOps);
    tbl.appendChild(tr);
    li.appendChild(tbl);

    const subDiv = createMockElement('div', { style: { display: 'none' } });
    const subTbl = createMockElement('table', { classes: ['clienHuan'] });
    subTbl.appendChild(createMockElement('tr'));
    subDiv.appendChild(subTbl);
    li.appendChild(subDiv);

    ul.appendChild(li);
    return li;
  };

  if (withRows) {
    const headerLi = createMockElement('li');
    const headerTbl = createMockElement('table', { classes: ['td_pad20_0', 'bg_white', 'my_idea_td10'] });
    const headerTr = createMockElement('tr');
    ['姓名', '性别', '年龄', '出生日期', '职业', '操作', '', ''].forEach((h) => {
      headerTr.appendChild(createMockElement('th', { textContent: h }));
    });
    headerTbl.appendChild(headerTr);
    headerLi.appendChild(headerTbl);
    ul.appendChild(headerLi);

    addCustomerRow(0, '张三');
    addCustomerRow(1, '李四');
  }

  const doc = {
    documentElement: docEl,
    body,
    createElement: (tag) => createMockElement(tag),
    createTextNode: (txt) => ({ nodeType: 3, nodeValue: String(txt || '') }),
    getElementById: (id) => docEl.querySelector('#' + id),
    querySelector: (sel) => docEl.querySelector(sel),
    querySelectorAll: (sel) => docEl.querySelectorAll(sel)
  };

  return {
    doc,
    inputs: { nameInput, sexInput, birthInput, idInput },
    searchBtn,
    getSearchClicks: () => searchClicks,
    tableWrap,
    ul
  };
}

function withEnv(doc, extraGlobals, fn) {
  const prevDoc = global.document;
  const prevWin = global.window;
  const prevStorage = global.localStorage;
  const prevSession = global.sessionStorage;
  const prevFetch = global.fetch;
  const prevRaf = global.requestAnimationFrame;

  const store = new Map(Object.entries(extraGlobals.localStorage || {}));
  const sess = new Map(Object.entries(extraGlobals.sessionStorage || {}));

  global.document = doc;
  global.window = {
    location: { pathname: '/NewSIS/SIS/web/myCustomer/myCustomerIndex.html' }
  };
  global.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  };
  global.sessionStorage = {
    getItem: (k) => (sess.has(k) ? sess.get(k) : null),
    setItem: (k, v) => sess.set(k, String(v))
  };
  global.requestAnimationFrame = (cb) => setTimeout(cb, 0);
  if (extraGlobals.fetch) global.fetch = extraGlobals.fetch;

  return Promise.resolve()
    .then(() => fn())
    .finally(() => {
      global.document = prevDoc;
      global.window = prevWin;
      global.localStorage = prevStorage;
      global.sessionStorage = prevSession;
      global.fetch = prevFetch;
      global.requestAnimationFrame = prevRaf;
    });
}

test('Settings.detectPage maps myCustomerIndex.html to my-customers and main.js wires it', () => {
  assert.equal(Settings.detectPage('/NewSIS/SIS/web/myCustomer/myCustomerIndex.html'), 'my-customers');
  const mainJs = fs.readFileSync(path.join(ROOT, 'src/content/main.js'), 'utf8');
  assert.match(mainJs, /page === 'my-customers'/);
});

test('CreationEnhancer my-customers injects header, batch bar, reset button, checkboxes, and is idempotent', async () => {
  CreationEnhancer._resetMyCustomersCacheForTest();
  const env = setupMyCustomersDom({ withRows: false });

  await withEnv(env.doc, {}, () => {
    CreationEnhancer._enhanceMyCustomers();
    CreationEnhancer._enhanceMyCustomers();

    assert.ok(env.doc.getElementById('wsMyCustomersHeader'));
    assert.ok(env.doc.getElementById('wsCustomersBatchBar'));
    assert.ok(env.doc.getElementById('wsCustomersSelectAll'));
    assert.ok(env.doc.getElementById('wsCustomersBatchDeleteBtn'));
    assert.equal(env.doc.querySelectorAll('.ws-filter-reset-btn').length, 1);

    // Pre-AJAX empty state should stay hidden
    const emptyEl = env.doc.getElementById('wsCustomersEmpty');
    assert.ok(emptyEl.classList.contains('ws-hidden'));

    // Input value sync + Enter triggers search
    env.inputs.nameInput.value = '张三';
    env.inputs.nameInput.dispatchEvent({ type: 'input' });
    assert.ok(env.inputs.nameInput.parentNode.classList.contains('ws-has-value'));

    env.inputs.nameInput.dispatchEvent({ type: 'keydown', key: 'Enter' });
    assert.equal(env.getSearchClicks(), 1);

    // Reset clears inputs and triggers search
    env.doc.querySelector('.ws-filter-reset-btn').click();
    assert.equal(env.inputs.nameInput.value, '');
    assert.equal(env.getSearchClicks(), 2);
  });
});

test('CreationEnhancer my-customers hydrates proposal counts and executes batch delete cleanly', async () => {
  CreationEnhancer._resetMyCustomersCacheForTest();
  const env = setupMyCustomersDom({ withRows: true });
  const apiCalls = [];

  const mockFetch = async (url, opts) => {
    const body = JSON.parse(opts.body);
    apiCalls.push({ url, body });

    if (url.endsWith('rest/customerManage/selectCustomerManage')) {
      return {
        ok: true,
        json: async () => ({
          success: 1,
          customerManageList: [
            { id: 'CUST-101', name: '张三' },
            { id: 'CUST-102', name: '李四' }
          ]
        })
      };
    }

    if (url.endsWith('rest/queryProposal/queryProposalform')) {
      if (body.customerCode === 'CUST-101') {
        return {
          ok: true,
          json: async () => ({
            success: 1,
            relist: [
              { id: 1, groupId: null },
              { id: 2, groupId: 'G-1' }, // hidden when isAllProposal is false
              { id: 3, groupId: null }
            ]
          })
        };
      }
      return {
        ok: true,
        json: async () => ({
          success: 1,
          relist: []
        })
      };
    }

    if (url.endsWith('rest/customerManage/deleteCustomerManage')) {
      return {
        ok: true,
        json: async () => ({ success: 1 })
      };
    }

    throw new Error('Unexpected URL: ' + url);
  };

  await withEnv(
    env.doc,
    {
      fetch: mockFetch,
      localStorage: {
        ACCESS_TOKEN: 'tok-abc',
        loginParamData: JSON.stringify({ accountCode: 'A1', companyCode: 'C1', channel: '01' }),
        loginData: JSON.stringify({ isAllProposal: false })
      }
    },
    async () => {
      CreationEnhancer._enhanceMyCustomers();
      await CreationEnhancer._hydrateCustomerProposalCounts();

      const rows = env.doc.querySelectorAll('.my_client_table > ul > li[dataList-num]');
      assert.equal(rows.length, 2);
      assert.equal(rows[0].dataset.wsCustomerId, 'CUST-101');
      assert.equal(rows[0].dataset.wsProposalCount, '2');
      assert.equal(rows[0].querySelector('.ws-cust-prop-badge').textContent, '2 份');
      assert.ok(rows[0].querySelector('.ws-cust-prop-badge').classList.contains('ws-count-positive'));

      assert.equal(rows[1].dataset.wsCustomerId, 'CUST-102');
      assert.equal(rows[1].dataset.wsProposalCount, '0');
      assert.equal(rows[1].querySelector('.ws-cust-prop-badge').textContent, '0 份');
      assert.ok(rows[1].querySelector('.ws-cust-prop-badge').classList.contains('ws-count-zero'));

      // Select all -> summary shows 2 customers and 2 proposals
      const selectAll = env.doc.getElementById('wsCustomersSelectAll');
      selectAll.click();
      assert.equal(
        env.doc.getElementById('wsCustomersSelectionSummary').textContent,
        '已选 2 位客户（共关联 2 份计划书）'
      );
      const batchBtn = env.doc.getElementById('wsCustomersBatchDeleteBtn');
      assert.equal(batchBtn.disabled, false);
      assert.equal(batchBtn.textContent, '批量删除 (2)');

      // Click batch delete -> opens modal -> confirm -> calls deleteCustomerManage twice + refreshes search
      batchBtn.click();
      const modal = env.doc.getElementById('wsCustomersBatchModal');
      assert.ok(modal);
      assert.match(modal.querySelector('.ws-cust-modal-body').textContent, /2 位客户.*2 份计划书/);

      modal.querySelector('.ws-cust-modal-confirm').click();
      await new Promise((r) => setTimeout(r, 20));

      const deleteCalls = apiCalls.filter((c) => c.url.endsWith('rest/customerManage/deleteCustomerManage'));
      assert.equal(deleteCalls.length, 2);
      assert.deepEqual(
        deleteCalls.map((c) => c.body.id).sort(),
        ['CUST-101', 'CUST-102']
      );
      assert.equal(env.getSearchClicks(), 1);
      assert.equal(env.doc.getElementById('wsCustomersBatchModal'), null);
    }
  );
});

test('wondersis-theme.css defines Stitch design overrides for my-customers', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  assert.match(css, /\[data-ws-page="my-customers"\] \.contain\.allContain/);
  assert.match(css, /\[data-ws-page="my-customers"\] ul\.my_idea1/);
  assert.match(css, /\[data-ws-page="my-customers"\] \.my_client_table/);
  assert.match(css, /\[data-ws-page="my-customers"\] table\.clienHuan/);
  assert.match(css, /\[data-ws-page="my-customers"\] #biuuu_city \.laypage_main/);

  const compCss = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-components.css'), 'utf8');
  assert.match(compCss, /input\.ws-batch-select-all/);
  assert.match(compCss, /label\.ws-batch-select-all[\s\S]*width:\s*auto/);
});

test('CreationEnhancer my-customers expanding proposal drawer does not trigger MutationObserver self-loop', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/features/creation-enhancer.js'), 'utf8');
  // updateCustomerBadgeEl must guard textContent writes to avoid re-triggering subtree childList MutationObserver
  assert.match(src, /if\s*\(badge\.textContent\s*!==\s*nextText\)\s*\{\s*badge\.textContent\s*=\s*nextText;/);
  // custObs must ignore mutations originating from injected badge/checkbox/empty nodes and debounce sync
  assert.match(src, /t\.closest\(['"]\.ws-cust-prop-badge,\s*\.ws-cust-check-td,\s*\.ws-cust-check-th,\s*#wsCustomersEmpty['"]\)/);
});
