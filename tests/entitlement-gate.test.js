'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PRIVACY_TEXT = '本系统不上传任何客户隐私信息到服务器，所有计算均依赖官方接口和互联网公开信息';

test('Privacy notice banner is prominently present across POI, Popup, AccountCenter, BenefitTable, and iPadOS Settings', () => {
  const poiHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const popupHtml = fs.readFileSync(path.join(ROOT, 'popup/popup.html'), 'utf8');
  const acJs = fs.readFileSync(path.join(ROOT, 'src/features/account-center.js'), 'utf8');
  const bteJs = fs.readFileSync(path.join(ROOT, 'src/features/benefit-table-enhancer.js'), 'utf8');
  const swiftSettings = fs.readFileSync(path.join(ROOT, 'ios-app/WonderSISApp/SettingsSheet.swift'), 'utf8');

  assert.ok(poiHtml.includes(PRIVACY_TEXT), 'POI index.html must display privacy notice');
  assert.ok(popupHtml.includes(PRIVACY_TEXT), 'popup.html must display privacy notice');
  assert.ok(acJs.includes(PRIVACY_TEXT), 'account-center.js must display privacy notice');
  assert.ok(bteJs.includes(PRIVACY_TEXT), 'benefit-table-enhancer.js must display privacy notice');
  assert.ok(swiftSettings.includes(PRIVACY_TEXT), 'iPadOS SettingsSheet.swift must display privacy notice');
});

test('POI footer includes editable independent advisor Title field and crossorigin images', () => {
  const poiHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const poiApp = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  assert.ok(poiHtml.includes('id="footer-agent-title"'));
  assert.ok(poiHtml.includes('id="btn-poi-account"'));
  assert.ok(poiHtml.includes('crossorigin="anonymous"'));
  assert.ok(poiApp.includes('poi_agent_title'));
  assert.ok(poiApp.includes('consumePoiCredit'));
  assert.ok(poiHtml.includes('id="poiQuotaExhaustedModal"'), 'POI index.html must define custom quota exhausted modal');
  assert.ok(poiHtml.includes('购买补充包 / 订阅') && poiHtml.includes('登记团队共享券码'));
  assert.equal(poiApp.includes("confirm('保单检视可用次数不足"), false, 'must not use native confirm() for quota exhausted');
  assert.ok(poiApp.includes('openPoiQuotaExhaustedModal'), 'must open custom modal when POI quota is exhausted');
});

test('BenefitTableEnhancer locks advanced analytics when cloud snapshot trial is expired and no active subscription', () => {
  const bteSrc = fs.readFileSync(path.join(ROOT, 'src/features/benefit-table-enhancer.js'), 'utf8');
  assert.ok(bteSrc.includes('getProposalProGateState'));
  assert.ok(bteSrc.includes('createLockedSuiteForTable'));
  assert.ok(bteSrc.includes('ws-pro-lock-card'));
  assert.ok(bteSrc.includes('立即开通精英会员'));
});

test('Left rail places 用户权益 and 开门红 toggle switch at bottom, and 用户权益 modal shows profile config even offline', async () => {
  const CreationEnhancer = require('../src/features/creation-enhancer');
  const AccountCenter = require('../src/features/account-center');
  const themeCss = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');

  assert.ok(themeCss.includes('.ws-rail-bottom-first') && themeCss.includes('margin-top: auto !important'), 'CSS must push bottom rail group down');
  assert.ok(themeCss.includes('.ws-rail-switch-track') && themeCss.includes('.ws-switch-on .ws-rail-switch-thumb'), 'CSS must style goodStart toggle switch');
  assert.ok(themeCss.includes('order: 95 !important'), 'CSS must place 用户权益 at the very bottom');
  assert.ok(/ul\.left-header\s*>\s*li\.preOpen\s*\{[^}]*display:\s*none\s*!important/s.test(themeCss), 'CSS must hide preOpen item');
  assert.ok(themeCss.includes('ul.left-header.ws-has-fixed-logout') && themeCss.includes('padding-bottom: 52px !important'), 'CSS must reserve space for fixed logout button');
  assert.ok(themeCss.includes('.left_bar a#cancelAction') && themeCss.includes('position: static !important'), 'CSS must keep in-rail cancelAction in flex flow');
  assert.ok(themeCss.includes(':not(.ws-rail-switch-track):not(.ws-rail-switch-thumb)'), 'CSS must not override switch track/thumb background');

  const matchSel = (el, sel) => {
    if (!el || !sel) return false;
    return sel.split(',').some(s => {
      s = s.trim();
      if (s.startsWith('#')) return el.id === s.slice(1);
      if (s.startsWith('.')) return el.classList.contains(s.slice(1));
      if (s === 'ul.left-header') return el.tagName === 'UL' && el.classList.contains('left-header');
      const attrMatch = s.match(/^([a-z]+)\[type="([^"]+)"\]$/i);
      if (attrMatch) {
        return el.tagName === attrMatch[1].toUpperCase() &&
          String(el.getAttribute('type') || el.type || '').toLowerCase() === attrMatch[2].toLowerCase();
      }
      return el.tagName === s.toUpperCase();
    });
  };
  const makeEl = (tag, opts = {}) => {
    const cls = new Set(opts.classes || []);
    const attrs = Object.assign({}, opts.attrs || {});
    const listeners = {};
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id: opts.id || '',
      value: '',
      _html: '',
      textContent: opts.textContent || '',
      style: {},
      dataset: {},
      children: [],
      parentNode: null,
      get className() { return Array.from(cls).join(' '); },
      set className(v) { cls.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(x => cls.add(x)); },
      get innerHTML() { return this._html; },
      set innerHTML(v) {
        this._html = String(v || '');
        if (this.id === 'wsAccountPageRoot' && this._html.includes('wsAcSaveProfileBtn')) {
          this.children = [
            makeEl('input', { id: 'wsAcProfName' }),
            makeEl('input', { id: 'wsAcProfTitle' }),
            makeEl('input', { id: 'wsAcProfContact' }),
            makeEl('textarea', { id: 'wsAcProfBio' }),
            makeEl('button', { id: 'wsAcSaveProfileBtn' }),
          ];
        }
      },
      classList: {
        add: (...c) => c.forEach(x => cls.add(x)),
        remove: (...c) => c.forEach(x => cls.delete(x)),
        contains: (c) => cls.has(c),
        toggle: (c, f) => (f === undefined ? (cls.has(c) ? (cls.delete(c), false) : (cls.add(c), true)) : (f ? (cls.add(c), true) : (cls.delete(c), false))),
      },
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
      setAttribute: (k, v) => { attrs[k] = String(v); },
      appendChild: (c) => { c.parentNode = el; el.children.push(c); return c; },
      insertBefore: (c, ref) => { c.parentNode = el; const idx = el.children.indexOf(ref); if (idx >= 0) el.children.splice(idx, 0, c); else el.children.push(c); return c; },
      removeChild: (c) => { const idx = el.children.indexOf(c); if (idx >= 0) el.children.splice(idx, 1); },
      addEventListener: (ev, fn) => { listeners[ev] = fn; },
      click: () => { if (listeners.click) listeners.click({ preventDefault() {}, stopPropagation() {}, target: el }); },
      querySelectorAll: (sel) => {
        const res = [];
        const walk = (n) => { for (const c of n.children || []) { if (matchSel(c, sel)) res.push(c); walk(c); } };
        walk(el);
        return res;
      },
      querySelector: (sel) => el.querySelectorAll(sel)[0] || null,
    };
    return el;
  };

  const doc = {
    head: makeEl('head'),
    body: makeEl('body'),
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => doc.body.querySelector('#' + id) || doc.head.querySelector('#' + id),
    querySelectorAll: (sel) => doc.body.querySelectorAll(sel),
    querySelector: (sel) => doc.body.querySelector(sel),
  };

  const ul = makeEl('ul', { classes: ['left-header'] });
  const logoLi = makeEl('li', { classes: ['logoArea'] });
  const navLi = makeEl('li', { classes: ['creatNewSis', 'left-header'] });
  navLi.appendChild(makeEl('p', { textContent: '新建建议书' }));
  const goodStartLi = makeEl('li', { classes: ['goodStart', 'left-header'] });
  goodStartLi.appendChild(makeEl('h6', { textContent: '开门红:开' }));
  const preOpenLi = makeEl('li', { classes: ['preOpen', 'left-header'] });
  preOpenLi.appendChild(makeEl('h6', { textContent: '提前开放:关' }));
  ul.appendChild(logoLi);
  ul.appendChild(navLi);
  ul.appendChild(goodStartLi);
  ul.appendChild(preOpenLi);
  doc.body.appendChild(ul);

  const store = new Map();
  const prevDoc = global.document;
  const prevWin = global.window;
  const prevLS = global.localStorage;
  const prevOpen = global.open;
  global.document = doc;
  global.window = global;
  global.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };

  try {
    AccountCenter.init('my-proposals');
    CreationEnhancer.enhanceLeftRail();

    const acTab = ul.querySelector('.ws-account-rail-tab');
    assert.ok(acTab, 'left rail must include 用户中心 tab');
    const acLabel = acTab.querySelector('p');
    const acIcon = acTab.querySelector('.ws-rail-icon');
    assert.ok(acLabel && acLabel.textContent === '用户中心');
    assert.ok(acIcon && acIcon.innerHTML.includes('<svg'), 'left rail should render default svg icon when no avatar is set');

    // When user has avatarUrl, left rail must show avatar image and CreationEnhancer must not hide it
    // Simulate real browser HTMLCollection whose .length is getter-only
    const origChildren = acIcon.children;
    Object.defineProperty(acIcon, 'children', {
      configurable: true,
      get() {
        return {
          push: (...args) => origChildren.push(...args),
          [Symbol.iterator]() { return origChildren[Symbol.iterator](); },
          get length() { return origChildren.length; },
          set length(_) {
            throw new TypeError('Cannot set property length of #<HTMLCollection> which has only a getter');
          }
        };
      }
    });
    AccountCenter._refreshLeftRailAccountTab({
      user: { agentCode: 'CN12345' },
      profile: { avatarUrl: 'https://example.com/avatar.png' }
    });
    AccountCenter._refreshLeftRailAccountTab({
      user: { agentCode: 'CN12345' },
      profile: {}
    });
    AccountCenter._refreshLeftRailAccountTab({
      user: { agentCode: 'CN12345' },
      profile: { avatarUrl: 'https://example.com/avatar.png' }
    });
    delete acIcon.children;
    acIcon.children = origChildren;
    CreationEnhancer.enhanceLeftRail();
    const avatarImg = acTab.querySelector('.ws-rail-avatar');
    assert.ok(avatarImg && avatarImg.getAttribute('src') === 'https://example.com/avatar.png', 'left rail must render avatar img when avatarUrl exists');
    assert.ok(!avatarImg.classList.contains('ws-rail-native-icon-hidden'), 'CreationEnhancer must not hide .ws-rail-avatar');

    assert.equal(goodStartLi.querySelectorAll('.ws-rail-icon').length, 0, 'goodStart must not get standard rail icon');
    assert.ok(goodStartLi.querySelector('.ws-rail-switch-ui'), 'goodStart must render toggle switch UI');
    assert.equal(goodStartLi.getAttribute('data-ws-switch-on'), '1');
    assert.equal(goodStartLi.classList.contains('ws-switch-on'), true);

    assert.equal(preOpenLi.querySelectorAll('.ws-rail-icon').length, 0, 'preOpen must not get standard rail icon');
    assert.equal(preOpenLi.querySelector('.ws-rail-switch-ui'), null, 'preOpen must not render toggle switch UI');
    assert.equal(preOpenLi.classList.contains('ws-rail-bottom-first'), false, 'preOpen must not carry ws-rail-bottom-first');

    assert.equal(acTab.classList.contains('ws-rail-bottom-first'), true, 'account center tab must be first bottom item');
    assert.equal(goodStartLi.classList.contains('ws-rail-bottom-first'), false, 'goodStart must sit below account center tab');

    // 当 #cancelAction 挂在 body 下（非 ul.left-header 同级兄弟）时，自动标记 ws-has-fixed-logout 预留底部空间
    const fixedCancel = makeEl('a', { id: 'cancelAction', textContent: '注销' });
    const leftBarLef = makeEl('div', { classes: ['left_bar_lef'] });
    doc.body.removeChild(ul);
    leftBarLef.appendChild(ul);
    doc.body.appendChild(leftBarLef);
    doc.body.appendChild(fixedCancel);
    CreationEnhancer.enhanceLeftRail();
    assert.equal(ul.classList.contains('ws-has-fixed-logout'), true, 'fixed logout under body must set ws-has-fixed-logout');

    // 当 #cancelAction 与 ul.left-header 在同一父容器中作为 flex 兄弟时，不标记 ws-has-fixed-logout
    doc.body.removeChild(fixedCancel);
    leftBarLef.appendChild(fixedCancel);
    CreationEnhancer.enhanceLeftRail();
    assert.equal(ul.classList.contains('ws-has-fixed-logout'), false, 'in-rail sibling logout must not set ws-has-fixed-logout');

    // 在非独立页面环境下，点击左侧栏或调用 AccountCenter.open('profile') 应打开独立页面而非弹窗
    const openedUrls = [];
    global.open = (u) => { openedUrls.push(u); return {}; };
    AccountCenter.open('profile');
    assert.equal(doc.getElementById('wsAccountCenterModal'), null, 'must NOT open modal dialog');
    assert.equal(openedUrls.length, 1, 'open() on non-account page must open standalone account page');
    assert.ok(openedUrls[0].includes('src/account/index.html?tab=profile'), 'must navigate to standalone account page');

    // 在独立页面容器中挂载用户权益中心整页视图
    const pageRoot = makeEl('div', { id: 'wsAccountPageRoot' });
    doc.body.appendChild(pageRoot);
    AccountCenter.mountPage(pageRoot, 'profile');
    assert.equal(pageRoot.querySelector('#wsAcCloseBtn'), null, 'standalone page must not render modal close button');
    assert.ok(pageRoot.innerHTML.includes('用户信息配置'));
    assert.ok(pageRoot.innerHTML.includes('wsAcProfName') && pageRoot.innerHTML.includes('wsAcProfContact'));

    pageRoot.querySelector('#wsAcProfName').value = '张资深';
    pageRoot.querySelector('#wsAcProfTitle').value = 'MDRT 顾问';
    pageRoot.querySelector('#wsAcProfContact').value = '139-8888-6666';
    pageRoot.querySelector('#wsAcProfBio').value = '专注家庭风险管理与养老规划';
    pageRoot.querySelector('#wsAcSaveProfileBtn').click();

    assert.equal(store.get('poi_agent_name'), '张资深');
    assert.equal(store.get('poi_agent_title'), 'MDRT 顾问');
    assert.equal(store.get('poi_agent_contact'), '139-8888-6666');
    assert.equal(store.get('poi_agent_desc'), '专注家庭风险管理与养老规划');
    AccountCenter.close();
  } finally {
    global.document = prevDoc;
    global.window = prevWin;
    global.localStorage = prevLS;
    global.open = prevOpen;
  }
});

test('Left rail MutationObserver converges cleanly without infinite loop when ws-rail-bottom-first is active', async () => {
  const CreationEnhancer = require('../src/features/creation-enhancer');
  const AccountCenter = require('../src/features/account-center');

  const observers = [];
  let callbackInvocations = 0;
  let bottomFirstRemoveCount = 0;

  class MockMutationObserver {
    constructor(cb) {
      this._cb = cb;
      this._target = null;
      this._opts = null;
      this._queue = [];
      this._scheduled = false;
      observers.push(this);
    }
    observe(target, opts) {
      this._target = target;
      this._opts = opts || {};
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
      if (rec.type === 'attributes' && !this._opts.attributes) return;
      if (rec.type === 'attributes' && Array.isArray(this._opts.attributeFilter) && !this._opts.attributeFilter.includes(rec.attributeName)) return;
      if (rec.type === 'childList' && !this._opts.childList) return;
      this._queue.push(rec);
      if (!this._scheduled) {
        this._scheduled = true;
        queueMicrotask(() => {
          this._scheduled = false;
          if (!this._target || this._queue.length === 0) return;
          const batch = this._queue.splice(0);
          callbackInvocations += 1;
          this._cb(batch, this);
        });
      }
    }
  }

  const emitMutation = (target, rec) => {
    for (const obs of observers) {
      if (!obs._target) continue;
      let cur = target;
      while (cur) {
        if (cur === obs._target) {
          obs._notify(rec);
          break;
        }
        cur = cur.parentNode;
      }
    }
  };

  const matchSel = (el, sel) => {
    if (!el || !sel) return false;
    return sel.split(',').some(s => {
      s = s.trim();
      if (s.startsWith('#')) return el.id === s.slice(1);
      if (s.startsWith('.')) return el.classList.contains(s.slice(1));
      if (s === 'ul.left-header') return el.tagName === 'UL' && el.classList.contains('left-header');
      const attrMatch = s.match(/^([a-z]+)\[type="([^"]+)"\]$/i);
      if (attrMatch) {
        return el.tagName === attrMatch[1].toUpperCase() &&
          String(el.getAttribute('type') || el.type || '').toLowerCase() === attrMatch[2].toLowerCase();
      }
      return el.tagName === s.toUpperCase();
    });
  };
  const makeEl = (tag, opts = {}) => {
    const cls = new Set(opts.classes || []);
    const attrs = Object.assign({}, opts.attrs || {});
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id: opts.id || '',
      _html: '',
      textContent: opts.textContent || '',
      style: {},
      dataset: {},
      children: [],
      parentNode: null,
      get className() { return Array.from(cls).join(' '); },
      set className(v) {
        cls.clear();
        String(v || '').split(/\s+/).filter(Boolean).forEach(x => cls.add(x));
        emitMutation(el, { type: 'attributes', attributeName: 'class', target: el });
      },
      get innerHTML() { return this._html; },
      set innerHTML(v) {
        this._html = String(v || '');
        emitMutation(el, { type: 'childList', target: el });
      },
      classList: {
        add: (...c) => {
          let changed = false;
          c.forEach(x => { if (!cls.has(x)) { cls.add(x); changed = true; } });
          if (changed) emitMutation(el, { type: 'attributes', attributeName: 'class', target: el });
        },
        remove: (...c) => {
          let changed = false;
          c.forEach(x => {
            if (x === 'ws-rail-bottom-first' && cls.has(x)) bottomFirstRemoveCount += 1;
            if (cls.has(x)) { cls.delete(x); changed = true; }
          });
          if (changed) emitMutation(el, { type: 'attributes', attributeName: 'class', target: el });
        },
        contains: (c) => cls.has(c),
        toggle: (c, f) => {
          const want = f === undefined ? !cls.has(c) : Boolean(f);
          if (want) el.classList.add(c); else el.classList.remove(c);
          return want;
        },
      },
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
      setAttribute: (k, v) => { attrs[k] = String(v); },
      appendChild: (c) => { c.parentNode = el; el.children.push(c); emitMutation(el, { type: 'childList', target: el }); return c; },
      insertBefore: (c, ref) => { c.parentNode = el; const idx = el.children.indexOf(ref); if (idx >= 0) el.children.splice(idx, 0, c); else el.children.push(c); emitMutation(el, { type: 'childList', target: el }); return c; },
      addEventListener: () => {},
      querySelectorAll: (sel) => {
        const res = [];
        const walk = (n) => { for (const c of n.children || []) { if (matchSel(c, sel)) res.push(c); walk(c); } };
        walk(el);
        return res;
      },
      querySelector: (sel) => el.querySelectorAll(sel)[0] || null,
    };
    return el;
  };

  const doc = {
    head: makeEl('head'),
    body: makeEl('body'),
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => doc.body.querySelector('#' + id) || doc.head.querySelector('#' + id),
    querySelectorAll: (sel) => doc.body.querySelectorAll(sel),
    querySelector: (sel) => doc.body.querySelector(sel),
  };

  const leftBar = makeEl('div', { classes: ['left_bar'] });
  const ul = makeEl('ul', { classes: ['left-header'] });
  const navLi = makeEl('li', { classes: ['creatNewSis', 'left-header'] });
  navLi.appendChild(makeEl('p', { textContent: '新建建议书' }));
  const goodStartLi = makeEl('li', { classes: ['goodStart', 'left-header'] });
  goodStartLi.appendChild(makeEl('h6', { textContent: '开门红:开' }));
  ul.appendChild(navLi);
  ul.appendChild(goodStartLi);
  leftBar.appendChild(ul);
  doc.body.appendChild(leftBar);

  const prevDoc = global.document;
  const prevWin = global.window;
  const prevMO = global.MutationObserver;
  const prevAcObs = global.__wsAcRailObserver;
  global.document = doc;
  global.window = global;
  global.MutationObserver = MockMutationObserver;
  delete global.__wsAcRailObserver;

  try {
    AccountCenter.init('product-express');
    CreationEnhancer.enhanceLeftRail();
    await new Promise((r) => setTimeout(r, 80));

    const acTab = ul.querySelector('.ws-account-rail-tab');
    assert.ok(acTab, 'account center tab should be injected');
    assert.equal(acTab.classList.contains('ws-rail-bottom-first'), true);
    assert.equal(goodStartLi.classList.contains('ws-rail-bottom-first'), false);
    assert.equal(bottomFirstRemoveCount, 0, 'ws-rail-bottom-first must not be removed and re-added');
    assert.ok(callbackInvocations <= 3, `expected <= 3 observer callbacks, got ${callbackInvocations}`);
  } finally {
    observers.forEach((o) => o.disconnect());
    if (prevAcObs) global.__wsAcRailObserver = prevAcObs;
    else delete global.__wsAcRailObserver;
    global.MutationObserver = prevMO;
    global.document = prevDoc;
    global.window = prevWin;
  }
});

test('AccountCenter switches all tabs immediately even if getCatalog hangs, and executes login button cleanly', async () => {
  const AccountCenter = require('../src/features/account-center');

  const matchSel = (el, sel) => {
    if (!el || !sel) return false;
    return sel.split(',').some(s => {
      s = s.trim();
      if (s.startsWith('#')) return el.id === s.slice(1);
      if (s.startsWith('.')) return el.classList.contains(s.slice(1));
      return el.tagName === s.toUpperCase();
    });
  };
  const makeEl = (tag, opts = {}) => {
    const cls = new Set(opts.classes || []);
    const attrs = Object.assign({}, opts.attrs || {});
    const listeners = {};
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id: opts.id || '',
      value: opts.value || '',
      disabled: false,
      _html: '',
      textContent: opts.textContent || '',
      style: {},
      dataset: {},
      children: [],
      parentNode: null,
      get className() { return Array.from(cls).join(' '); },
      set className(v) { cls.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(x => cls.add(x)); },
      get innerHTML() { return this._html; },
      set innerHTML(v) {
        this._html = String(v || '');
        if (this.id === 'wsAccountPageRoot') {
          this.children = [];
          const tabRe = /data-tab="([^"]+)"/g;
          let m;
          while ((m = tabRe.exec(this._html)) !== null) {
            const tabId = m[1];
            const classes = ['ws-ac-tab'];
            if (this._html.includes(`ws-ac-tab active" data-tab="${tabId}"`)) classes.push('active');
            this.children.push(makeEl('button', { classes, attrs: { 'data-tab': tabId } }));
          }
          if (this._html.includes('id="wsAcDoLoginBtn"')) {
            this.children.push(makeEl('input', { id: 'wsAcLoginAgentCode' }));
            this.children.push(makeEl('input', { id: 'wsAcLoginCompanyCode' }));
            this.children.push(makeEl('input', { id: 'wsAcLoginInviteCode' }));
            this.children.push(makeEl('input', { id: 'wsAcApiBaseInput', value: 'https://wonder-sis.defu.wang' }));
            this.children.push(makeEl('button', { id: 'wsAcDoLoginBtn', textContent: '立即连接并同步工号' }));
            this.children.push(makeEl('span', { id: 'wsAcLoginStatus' }));
          }
          if (this._html.includes('id="wsAcRetrySyncBtn"')) {
            this.children.push(makeEl('button', { id: 'wsAcRetrySyncBtn', textContent: '重新同步云端权益' }));
            this.children.push(makeEl('span', { id: 'wsAcLoginStatus' }));
          }
        }
      },
      contains: (node) => {
        let cur = node;
        while (cur) {
          if (cur === el) return true;
          cur = cur.parentNode;
        }
        return false;
      },
      classList: {
        add: (...c) => c.forEach(x => cls.add(x)),
        remove: (...c) => c.forEach(x => cls.delete(x)),
        contains: (c) => cls.has(c),
        toggle: (c, f) => (f === undefined ? (cls.has(c) ? (cls.delete(c), false) : (cls.add(c), true)) : (f ? (cls.add(c), true) : (cls.delete(c), false))),
      },
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
      setAttribute: (k, v) => { attrs[k] = String(v); },
      appendChild: (c) => { c.parentNode = el; el.children.push(c); return c; },
      removeChild: (c) => { const idx = el.children.indexOf(c); if (idx >= 0) el.children.splice(idx, 1); },
      addEventListener: (ev, fn) => { listeners[ev] = listeners[ev] || []; listeners[ev].push(fn); },
      click: () => { (listeners.click || []).forEach(fn => fn({ preventDefault() {}, stopPropagation() {}, target: el })); },
      querySelectorAll: (sel) => {
        const res = [];
        const walk = (n) => { for (const c of n.children || []) { if (matchSel(c, sel)) res.push(c); walk(c); } };
        walk(el);
        return res;
      },
      querySelector: (sel) => el.querySelectorAll(sel)[0] || null,
    };
    return el;
  };

  const doc = {
    head: makeEl('head'),
    body: makeEl('body'),
    activeElement: null,
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => doc.body.querySelector('#' + id) || doc.head.querySelector('#' + id),
    querySelectorAll: (sel) => doc.body.querySelectorAll(sel),
    querySelector: (sel) => doc.body.querySelector(sel),
  };

  let cachedSess = null;
  let detectedAgent = { agentCode: 'CN888888', companyCode: '01' };
  let autoSyncShouldFail = true;
  const mockClient = {
    PRIVACY_NOTICE_TEXT: PRIVACY_TEXT,
    getCachedSnapshot: () => (cachedSess ? cachedSess.snapshot : null),
    getCachedSessionSync: () => cachedSess,
    loadSession: () => Promise.resolve(cachedSess),
    getCatalog: () => new Promise(() => {}), // deliberately hangs
    detectAiaAgentIdentity: () => detectedAgent,
    getApiBase: () => 'https://wonder-sis.defu.wang',
    setApiBase: (u) => Promise.resolve(u),
    ensureSession: (opts) => {
      if (autoSyncShouldFail) return Promise.reject(new Error('网络暂不可用'));
      const code = (opts && opts.agentCode) || detectedAgent.agentCode;
      if (!code || code.length < 3) return Promise.resolve(null);
      cachedSess = {
        agentCode: code,
        token: 'tok_123',
        snapshot: {
          user: { agentCode: code, pointsBalance: 1000 },
          entitlements: { trialActive: true, trialDaysLeft: 7 },
          poiQuota: { total: 3, freeRemaining: 3 },
          referral: { inviteCode: code, invitedCount: 0, totalEarnedPoints: 0 },
        },
      };
      return Promise.resolve(cachedSess);
    },
    refreshMe: () => Promise.resolve(cachedSess),
    getPointsLedger: () => Promise.resolve({ items: [] }),
    getMyPacks: () => Promise.resolve({ owned: [], joined: [] }),
    getReferralSummary: () => Promise.resolve({ records: [], rewardConfig: { inviter: 1000, invitee: 1000 } }),
  };

  const prevDoc = global.document;
  const prevWin = global.window;
  const prevWS = global.WonderSIS;
  global.document = doc;
  global.window = global;
  global.WonderSIS = { AccountClient: mockClient };

  try {
    const modal = makeEl('div', { id: 'wsAccountPageRoot' });
    doc.body.appendChild(modal);
    AccountCenter.mountPage(modal, 'profile');
    assert.ok(modal.innerHTML.includes('ws-ac-page'), 'standalone page container must render');

    // Profile tab renders readonly/disabled agentCode & companyCode populated from login identity
    assert.ok(modal.innerHTML.includes('id="wsAcLoginAgentCode"') && modal.innerHTML.includes('readonly disabled'), 'agentCode input must be readonly and disabled');
    assert.ok(modal.innerHTML.includes('value="CN888888"'), 'agentCode must default to detected login identity');

    // When cloud sync fails/is pending, the 2 subsequent tabs must switch immediately AND must NOT show the login form
    for (const tabId of ['activities', 'subscription']) {
      const tabBtn = modal.querySelectorAll('.ws-ac-tab').find(b => b.getAttribute('data-tab') === tabId);
      assert.ok(tabBtn, `tab ${tabId} must exist`);
      tabBtn.click();
      const activeBtn = modal.querySelectorAll('.ws-ac-tab').find(b => b.classList.contains('active'));
      assert.equal(activeBtn && activeBtn.getAttribute('data-tab'), tabId, `tab ${tabId} must become active immediately`);
      assert.equal(modal.querySelector('#wsAcLoginAgentCode'), null, `tab ${tabId} must not show agentCode login input`);
      assert.equal(modal.querySelector('#wsAcDoLoginBtn'), null, `tab ${tabId} must not show login button`);
      assert.ok(modal.querySelector('#wsAcRetrySyncBtn'), `tab ${tabId} must show retry sync button when detected agent exists`);
    }

    // Clicking retry sync when network recovers syncs automatically using detected agentCode and renders referral content
    autoSyncShouldFail = false;
    modal.querySelector('#wsAcRetrySyncBtn').click();
    await new Promise(r => setTimeout(r, 30));
    assert.equal(modal.querySelector('#wsAcRetrySyncBtn'), null, 'sync prompt must be replaced by authenticated team packs content');
    assert.ok(modal.innerHTML.includes('wsAcPacksBlock'), 'team packs catalog must render after sync');
    modal.querySelectorAll('.ws-ac-tab').find(b => b.getAttribute('data-tab') === 'profile').click();
    await new Promise(r => setTimeout(r, 20));
    assert.ok(modal.innerHTML.includes('CN888888'), 'referral invite code (agentCode) must render in profile tab after sync');

    AccountCenter.close();
  } finally {
    global.document = prevDoc;
    global.window = prevWin;
    global.WonderSIS = prevWS;
  }
});

test('Left rail goodStart toggle switch accurately reflects ON/OFF across text, hidden children, img src, classes, storage, and click fallback', async () => {
  const CreationEnhancer = require('../src/features/creation-enhancer');
  const themeCss = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');

  // CSS 回归断言：.goodStart 排除导航高亮与强制 img display:block，且 .ws-rail-switch-native-hidden 不再用 display:none
  assert.ok(themeCss.includes('li.bg_orange:not(.goodStart)'), 'CSS must exclude .goodStart from nav bg_orange active highlight');
  assert.ok(themeCss.includes('li.active:not(.goodStart)'), 'CSS must exclude .goodStart from nav active highlight');
  assert.ok(themeCss.includes('li:not(.logoArea):not(.goodStart) img:not(.ws-rail-native-icon-hidden):not([hidden])'), 'CSS must exclude .goodStart from generic rail img rules');
  const nativeHiddenMatch = themeCss.match(/\.ws-rail-switch-native-hidden\s*\{([^}]*)\}/);
  assert.ok(nativeHiddenMatch && !/display\s*:\s*none/i.test(nativeHiddenMatch[1]), '.ws-rail-switch-native-hidden must use sr-only hiding instead of display:none');

  const matchSel = (el, sel) => {
    if (!el || !sel) return false;
    return sel.split(',').some(s => {
      s = s.trim();
      if (s.startsWith('#')) return el.id === s.slice(1);
      if (s.startsWith('.')) return el.classList.contains(s.slice(1));
      if (s === 'ul.left-header') return el.tagName === 'UL' && el.classList.contains('left-header');
      const attrMatch = s.match(/^([a-z]+)\[type="([^"]+)"\]$/i);
      if (attrMatch) {
        return el.tagName === attrMatch[1].toUpperCase() &&
          String(el.getAttribute('type') || el.type || '').toLowerCase() === attrMatch[2].toLowerCase();
      }
      return el.tagName === s.toUpperCase();
    });
  };
  const makeEl = (tag, opts = {}) => {
    const cls = new Set(opts.classes || []);
    const attrs = Object.assign({}, opts.attrs || {});
    const listeners = {};
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id: opts.id || '',
      textContent: opts.textContent || '',
      style: Object.assign({}, opts.style || {}),
      dataset: {},
      children: [],
      parentNode: null,
      get src() { return attrs.src || ''; },
      set src(v) { attrs.src = String(v); },
      get className() { return Array.from(cls).join(' '); },
      set className(v) { cls.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(x => cls.add(x)); },
      classList: {
        add: (...c) => c.forEach(x => cls.add(x)),
        remove: (...c) => c.forEach(x => cls.delete(x)),
        contains: (c) => cls.has(c),
        toggle: (c, f) => (f === undefined ? (cls.has(c) ? (cls.delete(c), false) : (cls.add(c), true)) : (f ? (cls.add(c), true) : (cls.delete(c), false))),
      },
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
      setAttribute: (k, v) => { attrs[k] = String(v); },
      appendChild: (c) => { c.parentNode = el; el.children.push(c); return c; },
      insertBefore: (c, ref) => { c.parentNode = el; const idx = el.children.indexOf(ref); if (idx >= 0) el.children.splice(idx, 0, c); else el.children.push(c); return c; },
      removeChild: (c) => { const idx = el.children.indexOf(c); if (idx >= 0) el.children.splice(idx, 1); },
      addEventListener: (ev, fn) => { listeners[ev] = listeners[ev] || []; listeners[ev].push(fn); },
      click: () => { (listeners.click || []).forEach(fn => fn({ preventDefault() {}, stopPropagation() {}, target: el })); },
      querySelectorAll: (sel) => {
        const res = [];
        const walk = (n) => { for (const c of n.children || []) { if (matchSel(c, sel)) res.push(c); walk(c); } };
        walk(el);
        return res;
      },
      querySelector: (sel) => el.querySelectorAll(sel)[0] || null,
    };
    return el;
  };

  const doc = {
    head: makeEl('head'),
    body: makeEl('body'),
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => doc.body.querySelector('#' + id) || doc.head.querySelector('#' + id),
    querySelectorAll: (sel) => doc.body.querySelectorAll(sel),
    querySelector: (sel) => doc.body.querySelector(sel),
  };

  const ssMap = new Map();
  const prevDoc = global.document;
  const prevWin = global.window;
  const prevSS = global.sessionStorage;
  global.document = doc;
  global.window = global;
  global.sessionStorage = {
    getItem: (k) => (ssMap.has(k) ? ssMap.get(k) : null),
    setItem: (k, v) => ssMap.set(k, String(v)),
    removeItem: (k) => ssMap.delete(k),
  };

  try {
    const ul = makeEl('ul', { classes: ['left-header'] });
    doc.body.appendChild(ul);

    // 1. 纯文本 <h6>开门红</h6> 必须默认 OFF（绝不误匹配「开门红」中的「开」）
    const gs1 = makeEl('li', { classes: ['goodStart', 'left-header'] });
    const h6_1 = makeEl('h6', { textContent: '开门红' });
    gs1.appendChild(h6_1);
    ul.appendChild(gs1);
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs1.getAttribute('data-ws-switch-on'), '0', 'plain 开门红 must default to OFF');
    assert.equal(gs1.classList.contains('ws-switch-on'), false);

    // 2. 文本显式切换：开门红:开 -> ON，开门红:关 / 开门红：关闭 / 开门红未开启 -> OFF
    h6_1.textContent = '开门红:开';
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs1.getAttribute('data-ws-switch-on'), '1');
    assert.equal(gs1.classList.contains('ws-switch-on'), true);

    h6_1.textContent = '开门红:关';
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs1.getAttribute('data-ws-switch-on'), '0');
    assert.equal(gs1.classList.contains('ws-switch-on'), false);

    h6_1.textContent = '开门红未开启';
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs1.getAttribute('data-ws-switch-on'), '0');

    // 3. 双子节点 style.display 切换
    ul.removeChild(gs1);
    const gs2 = makeEl('li', { classes: ['goodStart', 'left-header'] });
    const spOn = makeEl('span', { textContent: '开门红:开', style: { display: 'none' } });
    const spOff = makeEl('span', { textContent: '开门红:关', style: { display: 'inline' } });
    gs2.appendChild(spOn);
    gs2.appendChild(spOff);
    ul.appendChild(gs2);
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs2.getAttribute('data-ws-switch-on'), '0');

    spOn.style.display = 'inline';
    spOff.style.display = 'none';
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs2.getAttribute('data-ws-switch-on'), '1');

    // 4. 图片 src 切换
    ul.removeChild(gs2);
    const gs3 = makeEl('li', { classes: ['goodStart', 'left-header'] });
    const img3 = makeEl('img', { attrs: { src: 'images/goodStart_off.png' } });
    gs3.appendChild(img3);
    gs3.appendChild(makeEl('h6', { textContent: '开门红' }));
    ul.appendChild(gs3);
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs3.getAttribute('data-ws-switch-on'), '0');

    img3.setAttribute('src', 'images/goodStart_on.png');
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs3.getAttribute('data-ws-switch-on'), '1');

    img3.setAttribute('src', 'images/goodStart_off.png');
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs3.getAttribute('data-ws-switch-on'), '0');

    // 5. CSS class 切换
    ul.removeChild(gs3);
    const gs4 = makeEl('li', { classes: ['goodStart', 'left-header'] });
    gs4.appendChild(makeEl('h6', { textContent: '开门红' }));
    ul.appendChild(gs4);
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs4.getAttribute('data-ws-switch-on'), '0');

    gs4.classList.add('active');
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs4.getAttribute('data-ws-switch-on'), '1');

    gs4.classList.remove('active');
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs4.getAttribute('data-ws-switch-on'), '0');

    // 6. 无语义图片切换 + click 签名兜底翻转
    ul.removeChild(gs4);
    const gs5 = makeEl('li', { classes: ['goodStart', 'left-header'] });
    const img5 = makeEl('img', { attrs: { src: 'a.png' } });
    gs5.appendChild(img5);
    gs5.appendChild(makeEl('h6', { textContent: '开门红' }));
    ul.appendChild(gs5);
    gs5.addEventListener('click', () => {
      img5.setAttribute('src', img5.getAttribute('src') === 'a.png' ? 'b.png' : 'a.png');
    });
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs5.getAttribute('data-ws-switch-on'), '0');

    gs5.click();
    await new Promise(r => setTimeout(r, 20));
    assert.equal(gs5.getAttribute('data-ws-switch-on'), '1', 'click changing a.png -> b.png must flip switch ON');

    gs5.click();
    await new Promise(r => setTimeout(r, 20));
    assert.equal(gs5.getAttribute('data-ws-switch-on'), '0', 'second click changing b.png -> a.png must flip switch OFF');

    // 7. sessionStorage 标志读取
    ul.removeChild(gs5);
    const gs6 = makeEl('li', { classes: ['goodStart', 'left-header'] });
    gs6.appendChild(makeEl('h6', { textContent: '开门红' }));
    ul.appendChild(gs6);
    ssMap.set('goodStart', '1');
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs6.getAttribute('data-ws-switch-on'), '1');

    ssMap.set('goodStart', '0');
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs6.getAttribute('data-ws-switch-on'), '0');

    // 8. 交互转发与防遮挡：原生 checkbox hitbox + 普通子元素 img 点击兜底转发，且 main.js 排除 goodStart 导航 loading
    const mainSrc = fs.readFileSync(path.join(ROOT, 'src/content/main.js'), 'utf8');
    assert.ok(mainSrc.includes('.left_bar li:not(.goodStart):not(.preOpen)'), 'main.js must exclude .goodStart from navigation loader');
    assert.ok(themeCss.includes('.ws-rail-switch-native-hitbox'), 'CSS must define .ws-rail-switch-native-hitbox for interactive native controls');

    ul.removeChild(gs6);
    const gs7 = makeEl('li', { classes: ['goodStart', 'left-header'] });
    const chk7 = makeEl('input', { attrs: { type: 'checkbox' } });
    chk7.type = 'checkbox';
    chk7.checked = false;
    chk7.click = () => {
      chk7.checked = !chk7.checked;
    };
    gs7.appendChild(chk7);
    gs7.appendChild(makeEl('h6', { textContent: '开门红' }));
    ul.appendChild(gs7);
    CreationEnhancer.enhanceLeftRail();
    assert.equal(chk7.classList.contains('ws-rail-switch-native-hitbox'), true, 'native checkbox must get hitbox class instead of pointer-events:none');
    assert.equal(chk7.classList.contains('ws-rail-switch-native-hidden'), false);

    // 点击 li 时自动转发给 checkbox
    gs7.click();
    await new Promise(r => setTimeout(r, 20));
    assert.equal(chk7.checked, true, 'clicking li must forward to native checkbox');
    assert.equal(gs7.getAttribute('data-ws-switch-on'), '1');

    // 原生事件绑定在普通子元素 img 上，点击 li 无直接变化时 30ms 后自动转发给 img
    ul.removeChild(gs7);
    const gs8 = makeEl('li', { classes: ['goodStart', 'left-header'] });
    const img8 = makeEl('img', { attrs: { src: 'images/goodStart_off.png' } });
    img8.addEventListener('click', () => {
      img8.setAttribute('src', img8.getAttribute('src').includes('off') ? 'images/goodStart_on.png' : 'images/goodStart_off.png');
    });
    gs8.appendChild(img8);
    gs8.appendChild(makeEl('h6', { textContent: '开门红' }));
    ul.appendChild(gs8);
    CreationEnhancer.enhanceLeftRail();
    assert.equal(gs8.getAttribute('data-ws-switch-on'), '0');

    gs8.click();
    await new Promise(r => setTimeout(r, 60));
    assert.equal(img8.getAttribute('src'), 'images/goodStart_on.png', 'clicking li must fallback-forward to img when li itself has no handler');
    assert.equal(gs8.getAttribute('data-ws-switch-on'), '1');
  } finally {
    global.sessionStorage = prevSS;
    global.document = prevDoc;
    global.window = prevWin;
  }
});

test('AccountCenter shows inline & toast feedback on profile save, merges subscribe/purchase with monthly/yearly toggle, and uses agentCode as invite code', async () => {
  const AccountCenter = require('../src/features/account-center');

  const matchSel = (el, sel) => {
    if (!el || !sel) return false;
    return sel.split(',').some(s => {
      s = s.trim();
      if (s.startsWith('#')) return el.id === s.slice(1);
      if (s.startsWith('.')) return el.classList.contains(s.slice(1));
      return el.tagName === s.toUpperCase();
    });
  };
  const makeEl = (tag, opts = {}) => {
    const cls = new Set(opts.classes || []);
    const attrs = Object.assign({}, opts.attrs || {});
    const listeners = {};
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id: opts.id || '',
      value: opts.value || '',
      disabled: false,
      _html: '',
      textContent: opts.textContent || '',
      style: {},
      dataset: {},
      children: [],
      parentNode: null,
      get className() { return Array.from(cls).join(' '); },
      set className(v) { cls.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(x => cls.add(x)); },
      get innerHTML() { return this._html; },
      set innerHTML(v) {
        this._html = String(v || '');
        if (this.id === 'wsAccountPageRoot') {
          this.children = [];
          const tabRe = /data-tab="([^"]+)"/g;
          let m;
          while ((m = tabRe.exec(this._html)) !== null) {
            const tabId = m[1];
            const classes = ['ws-ac-tab'];
            if (this._html.includes(`ws-ac-tab active" data-tab="${tabId}"`)) classes.push('active');
            this.children.push(makeEl('button', { classes, attrs: { 'data-tab': tabId } }));
          }
          if (this._html.includes('id="wsAcSaveProfileBtn"')) {
            this.children.push(makeEl('input', { id: 'wsAcProfName', value: '陈顾问' }));
            this.children.push(makeEl('input', { id: 'wsAcProfTitle', value: 'MDRT' }));
            this.children.push(makeEl('input', { id: 'wsAcProfContact', value: '13900001111' }));
            this.children.push(makeEl('textarea', { id: 'wsAcProfBio', value: '专业规划' }));
            this.children.push(makeEl('button', { id: 'wsAcSaveProfileBtn' }));
            this.children.push(makeEl('span', { id: 'wsAcProfileStatus' }));
          }
          const cycleRe = /class="ws-ac-cycle-btn[^"]*"\s+data-cycle="([^"]+)"/g;
          while ((m = cycleRe.exec(this._html)) !== null) {
            this.children.push(makeEl('button', { classes: ['ws-ac-cycle-btn'], attrs: { 'data-cycle': m[1] } }));
          }
          const payModeRe = /class="ws-ac-paymode-btn[^"]*"\s+data-pay-mode="([^"]+)"/g;
          while ((m = payModeRe.exec(this._html)) !== null) {
            this.children.push(makeEl('button', { classes: ['ws-ac-paymode-btn'], attrs: { 'data-pay-mode': m[1] } }));
          }
          const claimRe = /class="[^"]*ws-ac-claim-activity[^"]*"\s+data-task="([^"]+)"/g;
          while ((m = claimRe.exec(this._html)) !== null) {
            this.children.push(makeEl('button', { classes: ['ws-ac-claim-activity'], attrs: { 'data-task': m[1] } }));
          }
          const redeemTagRe = /<button[^>]*class="([^"]*(?:ws-ac-buy-sub|ws-ac-buy-pack)[^"]*)"[^>]*>/g;
          while ((m = redeemTagRe.exec(this._html)) !== null) {
            const tagHtml = m[0];
            const clsList = m[1].split(/\s+/).filter(Boolean);
            const attrObj = {};
            const attrRe = /(data-(?:plan|pack|name|points))="([^"]*)"/g;
            let am;
            while ((am = attrRe.exec(tagHtml)) !== null) attrObj[am[1]] = am[2];
            const btnNode = makeEl('button', { classes: clsList, attrs: attrObj });
            if (/\sdisabled(?:\s|>|=)/.test(tagHtml)) btnNode.disabled = true;
            this.children.push(btnNode);
          }
          if (this._html.includes('id="wsAcConfirmCancelBtn"')) {
            this.children.push(makeEl('button', { id: 'wsAcConfirmCancelBtn' }));
          }
          if (this._html.includes('id="wsAcConfirmOkBtn"')) {
            this.children.push(makeEl('button', { id: 'wsAcConfirmOkBtn' }));
          }
          if (this._html.includes('id="wsAcCheckinBtn"')) {
            this.children.push(makeEl('button', { id: 'wsAcCheckinBtn' }));
          }
        }
      },
      contains: (node) => {
        let cur = node;
        while (cur) {
          if (cur === el) return true;
          cur = cur.parentNode;
        }
        return false;
      },
      classList: {
        add: (...c) => c.forEach(x => cls.add(x)),
        remove: (...c) => c.forEach(x => cls.delete(x)),
        contains: (c) => cls.has(c),
        toggle: (c, f) => (f === undefined ? (cls.has(c) ? (cls.delete(c), false) : (cls.add(c), true)) : (f ? (cls.add(c), true) : (cls.delete(c), false))),
      },
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
      setAttribute: (k, v) => { attrs[k] = String(v); },
      appendChild: (c) => { c.parentNode = el; el.children.push(c); return c; },
      removeChild: (c) => { const idx = el.children.indexOf(c); if (idx >= 0) el.children.splice(idx, 1); },
      addEventListener: (ev, fn) => { listeners[ev] = listeners[ev] || []; listeners[ev].push(fn); },
      click: () => { (listeners.click || []).forEach(fn => fn({ preventDefault() {}, stopPropagation() {}, target: el })); },
      querySelectorAll: (sel) => {
        const res = [];
        const walk = (n) => { for (const c of n.children || []) { if (matchSel(c, sel)) res.push(c); walk(c); } };
        walk(el);
        return res;
      },
      querySelector: (sel) => el.querySelectorAll(sel)[0] || null,
    };
    return el;
  };

  const doc = {
    head: makeEl('head'),
    body: makeEl('body'),
    activeElement: null,
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => doc.body.querySelector('#' + id) || doc.head.querySelector('#' + id),
    querySelectorAll: (sel) => doc.body.querySelectorAll(sel),
    querySelector: (sel) => doc.body.querySelector(sel),
  };

  const catalog = {
    items: [
      { code: 'recharge_10', category: 'recharge', name: '1,000 积分补差包', description: '¥10 充值', amountFen: 1000, pointsGrant: 1000, badge: '补差小包' },
      { code: 'recharge_50', category: 'recharge', name: '5,500 积分进阶包', description: '¥50 充值', amountFen: 5000, pointsGrant: 5500, badge: '多赠 500' },
      { code: 'recharge_100', category: 'recharge', name: '11,500 积分超值包', description: '¥100 充值', amountFen: 10000, pointsGrant: 11500, badge: '多赠 1,500' },
      { code: 'recharge_300', category: 'recharge', name: '35,000 积分团队包', description: '¥300 充值', amountFen: 30000, pointsGrant: 35000, badge: '多赠 5,000' },
      { code: 'basic_trial_7d', category: 'subscription', name: '精英会员（7天体验）', description: '7 天体验', amountFen: 0, pointsPrice: 1000, durationDays: 7, tier: 'basic', badge: '积分专享' },
      { code: 'basic_monthly', category: 'subscription', name: '精英会员（月付）', description: '月付精英', amountFen: 2900, pointsPrice: 3500, durationDays: 30, tier: 'basic', badge: '直付省¥6' },
      { code: 'basic_yearly', category: 'subscription', name: '精英会员（年付）', description: '年付精英', amountFen: 24900, pointsPrice: 30000, durationDays: 365, tier: 'basic', badge: '直付省¥51' },
      { code: 'pro_monthly', category: 'subscription', name: '销冠会员（月付）', description: '月付销冠', amountFen: 5900, pointsPrice: 8000, durationDays: 30, poiCredits: 12, tier: 'pro', badge: '热门 · 省¥21' },
      { code: 'pro_yearly', category: 'subscription', name: '销冠会员（年付）', description: '年付销冠', amountFen: 49800, pointsPrice: 72000, durationDays: 365, poiCredits: 20, tier: 'pro', badge: '20次/月 · 省¥222' },
      { code: 'pack_1', category: 'pack', name: '单次检视券 · 1 次', description: '仅积分兑换', amountFen: 0, pointsPrice: 500, poiCredits: 1, badge: '积分专享' },
      { code: 'pack_10', category: 'pack', name: '检视补充包 · 10 次', description: '10 次共享包', amountFen: 4000, pointsPrice: 5000, poiCredits: 10, badge: '直付省¥10' },
      { code: 'pack_30', category: 'pack', name: '检视补充包 · 30 次', description: '30 次共享包', amountFen: 10000, pointsPrice: 12000, poiCredits: 30, badge: '直付省¥20' },
      { code: 'pack_100', category: 'pack', name: '检视补充包 · 100 次团队包', description: '100 次共享包', amountFen: 30000, pointsPrice: 36000, poiCredits: 100, badge: '直付省¥60' },
    ],
  };

  const snap = {
    user: { agentCode: 'CN99001', pointsBalance: 8000 },
    checkin: {
      checkedInToday: false,
      todayDate: '2026-12-14',
      rewardPoints: 50,
      basePoints: 50,
      streakBonusPoints: 150,
      streakCycleDays: 7,
      streakDays: 2,
      nextBonusInDays: 5,
    },
    profile: { displayName: '陈顾问', title: 'MDRT', contact: '13900001111', bio: '专业规划' },
    entitlements: { trialActive: true, trialDaysLeft: 7, proposalProActive: true },
    poiQuota: { total: 3, freeRemaining: 3, subscriptionRemaining: 0, ownPacksRemaining: 0, sharedPacksRemaining: 0 },
    referral: { inviteCode: 'CN99001', invitedCount: 0, totalEarnedPoints: 0 },
  };

  let checkinCalled = 0;
  let claimedTask = '';
  let purchaseSubCalls = [];
  let purchasePackCalls = [];
  const activitiesState = {
    tasks: [
      { code: 'profile_complete', group: 'onboarding', title: '完善顾问名片', description: '填写姓名、头衔与联系方式并保存名片', points: 200, progress: 1, target: 1, completed: true, claimed: false, claimable: true, claimedAt: 0 },
      { code: 'invite_3', group: 'referral', title: '助理经理 · 邀请 1 位同事', description: '累计 1 位受邀同事完成首用激活，加赠 1 个月精英会员', points: 0, rewardBadge: '赠 1个月精英会员', rewardLabel: '1个月精英会员', progress: 0, target: 1, completed: false, claimed: false, claimable: false, claimedAt: 0 },
      { code: 'invite_10', group: 'referral', title: '业务经理 · 邀请 4 位同事', description: '累计 4 位受邀同事完成首用激活，加赠 1 个月销冠会员', points: 0, rewardBadge: '赠 1个月销冠会员', rewardLabel: '1个月销冠会员', progress: 1, target: 4, completed: false, claimed: false, claimable: false, claimedAt: 0 },
      { code: 'invite_30', group: 'referral', title: '业务处经理 · 邀请 20 位同事', description: '累计 20 位受邀同事完成首用激活，加赠 100 次检视补充包', points: 0, rewardBadge: '赠 100次检视补充包', rewardLabel: '100次检视补充包', progress: 1, target: 20, completed: false, claimed: false, claimable: false, claimedAt: 0 },
    ],
    claimableCount: 1,
    totalClaimablePoints: 200,
  };
  const sess = { agentCode: 'CN99001', token: 'tok_ok', snapshot: snap };
  const mockClient = {
    PRIVACY_NOTICE_TEXT: PRIVACY_TEXT,
    getCachedSnapshot: () => snap,
    getCachedSessionSync: () => sess,
    loadSession: () => Promise.resolve(sess),
    getCatalog: () => Promise.resolve(catalog),
    refreshMe: () => Promise.resolve(sess),
    getPointsLedger: () => Promise.resolve({ items: [] }),
    getActivities: () => Promise.resolve(activitiesState),
    claimActivity: (taskCode) => {
      claimedTask = taskCode;
      activitiesState.tasks[0].claimed = true;
      activitiesState.tasks[0].claimable = false;
      activitiesState.claimableCount = 0;
      return Promise.resolve({
        ok: true,
        taskCode,
        pointsAdded: 200,
        activities: activitiesState,
        snapshot: Object.assign({}, snap, { user: { agentCode: 'CN99001', pointsBalance: 8200 } }),
      });
    },
    getMyPacks: () => Promise.resolve({ owned: [], joined: [] }),
    purchaseSubscription: (planCode) => {
      purchaseSubCalls.push(planCode);
      return Promise.resolve({ snapshot: Object.assign({}, snap, { user: { agentCode: 'CN99001', pointsBalance: 4500 } }) });
    },
    purchasePack: (packCode, label, perMemberLimit) => {
      purchasePackCalls.push({ packCode, label, perMemberLimit });
      return Promise.resolve({
        pack: { id: 'pk_1', shareCode: 'WSPK-TEST-001' },
        snapshot: Object.assign({}, snap, { user: { agentCode: 'CN99001', pointsBalance: 7500 } }),
      });
    },
    getReferralSummary: () => Promise.resolve({ records: [], rewardConfig: { inviter: 1000, invitee: 1000, bindInviter: 500, activateInviter: 500 } }),
    dailyCheckin: (opts) => {
      checkinCalled += 1;
      assert.equal(opts && opts.source, 'proposal_generated', 'checkin must pass proposal_generated source');
      return Promise.resolve({
        ok: true,
        pointsAdded: 20,
        streakDays: 3,
        isStreakBonus: false,
        checkinDate: '2026-12-14',
        snapshot: Object.assign({}, snap, {
          user: { agentCode: 'CN99001', pointsBalance: 8020 },
          checkin: { checkedInToday: true, todayDate: '2026-12-14', rewardPoints: 20, streakDays: 3, streakBonusPoints: 60, streakCycleDays: 7 },
        }),
      });
    },
    updateProfile: (patch) => Promise.resolve({ snapshot: Object.assign({}, snap, { profile: Object.assign({}, snap.profile, patch) }) }),
  };

  const prevDoc = global.document;
  const prevWin = global.window;
  const prevWS = global.WonderSIS;
  global.document = doc;
  global.window = global;
  global.WonderSIS = { AccountClient: mockClient };

  try {
    // 1. 保存用户信息配置显示内联成功提示与顶部 Toast
    const modal = makeEl('div', { id: 'wsAccountPageRoot' });
    doc.body.appendChild(modal);
    AccountCenter.mountPage(modal, 'profile');
    await new Promise(r => setTimeout(r, 20));
    modal.querySelector('#wsAcSaveProfileBtn').click();
    await new Promise(r => setTimeout(r, 20));
    assert.ok(modal.innerHTML.includes('用户信息配置已保存并同步云端'), 'must render persistent inline save success status');
    const headerHtml = modal.innerHTML.split('ws-ac-privacy-wrap')[0] || '';
    assert.equal(headerHtml.includes('工号 CN99001'), false, 'top header must not display agentCode');
    assert.ok(headerHtml.includes('ws-ac-header-stats') && headerHtml.includes('wsAcHeaderPointsBadge') && headerHtml.includes('8,000'), 'header must clearly display points balance');
    assert.ok(headerHtml.includes('wsAcHeaderPoiBadge') && headerHtml.includes('保单检视') && headerHtml.includes('3<span class="ws-ac-header-stat-unit">次</span>'), 'header must clearly display POI review credits');
    assert.ok(modal.innerHTML.includes('ws-ac-profile-fields') && modal.innerHTML.includes('ws-ac-profile-bottom'), 'profile form must use compact structured layout');
    assert.equal(modal.innerHTML.includes('ws-ac-kpi-row'), false, 'profile tab must NOT render top 4 KPI cards');
    assert.ok(modal.innerHTML.includes('wsAcInviteCodeBlock') && modal.innerHTML.includes('我的邀请码（即登录工号）') && modal.innerHTML.includes('CN99001'), 'profile tab must show invite code block');
    assert.ok(modal.innerHTML.includes('双方先各得 500 积分') && modal.innerHTML.includes('500 积分'), 'profile tab invite block must explain 500+500 2-stage reward');
    assert.ok(modal.innerHTML.includes('wsAcMyReferralsBlock') && modal.innerHTML.includes('我的邀请'), 'profile tab must show my referrals block');
    assert.ok(modal.innerHTML.includes('wsAcUsingPacksBlock') && modal.innerHTML.includes('我在用的补充包'), 'profile tab must show packs in use block');
    assert.ok(modal.innerHTML.includes('wsAcClaimShareBlock') && modal.innerHTML.includes('领取团队共享券'), 'profile tab must show claim share code block');
    const toastEl = doc.getElementById('wsAcToast');
    assert.ok(toastEl && toastEl.textContent.includes('用户信息配置已保存并同步云端'), 'must display visible floating toast');

    // 2. 订阅&付费方案独立页面：展示普通/精英/销冠三级权益对比表、月付/年付切换及合并后的团队补充包购买
    AccountCenter.open('subscription');
    await new Promise(r => setTimeout(r, 20));
    assert.equal(modal.querySelectorAll('.ws-ac-tab').length, 4, 'tabs must be 4 standalone sections including 策略大厅');
    assert.ok(modal.innerHTML.includes('订阅&付费方案'), 'subscription tab label must be 订阅&付费方案');
    assert.ok(modal.innerHTML.includes('wsAcTierComparisonBlock') && modal.innerHTML.includes('普通 / 精英 / 销冠 三级权益对比'), 'subscription tab must render 3-tier comparison table');
    assert.ok(modal.innerHTML.includes('仅看收藏') && modal.innerHTML.includes('wsAcSubscriptionBlock'), 'comparison must include favorites gate and subscription block');
    assert.ok(
      modal.innerHTML.indexOf('wsAcSubscriptionBlock') < modal.innerHTML.indexOf('wsAcTierComparisonBlock'),
      'subscription plans block must appear above tier comparison table'
    );
    assert.ok(modal.innerHTML.includes('is-current-col'), 'current tier column must be framed with is-current-col');
    assert.ok(modal.innerHTML.includes('is-upgrade-cell'), 'next tier upgrade benefits must be highlighted with is-upgrade-cell');
    assert.ok(modal.innerHTML.includes('ws-ac-compare-icon-badge is-yes') && modal.innerHTML.includes('ws-ac-compare-icon-badge is-no'), 'comparison table must render SVG badge icons');
    assert.equal(modal.innerHTML.includes('✅') || modal.innerHTML.includes('❌'), false, 'comparison table must not render raw check/cross emojis');
    assert.ok(modal.innerHTML.includes('wsAcPacksBlock') && modal.innerHTML.includes('wsAcTeamNotice'), 'packs and team notice must be merged into subscription tab');
    assert.equal(modal.innerHTML.includes('wsAcActivitiesBlock'), false, 'activities block must move to activities tab');
    assert.ok(modal.innerHTML.includes('精英会员') && modal.innerHTML.includes('销冠会员'), 'subscription tab must display 精英会员 and 销冠会员');
    assert.ok(modal.innerHTML.includes('is-elite') && modal.innerHTML.includes('is-champion'), 'subscription plans must apply green elite and gold champion themes');
    assert.equal(modal.innerHTML.includes('basic_trial_7d'), true, 'points-only 7d trial should appear in points-only strip');
    assert.ok(modal.innerHTML.includes('<span>订阅方案</span>'), 'subscription title must omit parenthetical note');
    assert.ok(modal.innerHTML.includes('微信直付 ¥29') && modal.innerHTML.includes('微信直付 ¥59'), 'monthly direct pay buttons must display CNY prices');
    assert.ok(modal.innerHTML.includes('直付省 ¥6') && modal.innerHTML.includes('直付省 ¥21'), 'monthly direct pay savings anchor must display');
    const styleEl = doc.getElementById('wsAccountCenterStyles');
    assert.ok(styleEl && styleEl.textContent.includes('.ws-ac-tab{display:inline-flex;align-items:center;justify-content:center;'), 'tab text must be vertically centered');
    assert.ok(styleEl && styleEl.textContent.includes('.ws-ac-sku-actions.is-grid-2'), 'pack action grid style must exist to prevent button overflow');
    assert.equal(modal.querySelector('#wsAcCheckinBtn'), null, 'manual checkin button must be removed');
    assert.equal(modal.innerHTML.includes('ws-ac-kpi-row'), false, 'subscription tab must not display top 4 quota KPI cards');
    assert.ok(styleEl && styleEl.textContent.includes('.ws-ac-quota-chip b{font-size:16px;'), 'quota source numbers must use enlarged font size');
    assert.equal(modal.innerHTML.includes('ws-ac-btn-gold ws-ac-btn-sm ws-ac-direct-pay'), true, 'subscription direct pay must use gold button');

    modal.querySelectorAll('.ws-ac-cycle-btn').find(b => b.getAttribute('data-cycle') === 'yearly').click();
    assert.ok(modal.innerHTML.includes('basic_yearly') && modal.innerHTML.includes('pro_yearly'), 'yearly plans must show after toggle');
    assert.ok(modal.innerHTML.includes('微信直付 ¥249') && modal.innerHTML.includes('微信直付 ¥498'), 'yearly direct pay buttons must display CNY prices');
    assert.equal(modal.innerHTML.includes('basic_monthly'), false, 'monthly plans hidden when yearly is selected');

    // 3. 积分与活动页（open("wallet") 兼容进入）：活动中心放在最上面，去掉积分购买模块，保留积分流水
    AccountCenter.open('wallet');
    await new Promise(r => setTimeout(r, 20));
    assert.ok(modal.innerHTML.includes('wsAcActivitiesBlock'), 'activities tab must render activities block');
    assert.equal(modal.innerHTML.includes('wsAcRechargeBlock'), false, 'activities tab must NOT render points recharge/purchase block');
    assert.equal(modal.innerHTML.includes('ws-ac-wechat-buy'), false, 'activities tab must NOT render points recharge buttons');
    assert.ok(modal.innerHTML.includes('🎯 积分活动中心<') && !modal.innerHTML.includes('零零头凑整奖励'), 'activities title must omit parenthetical note');
    assert.ok(modal.innerHTML.includes('助理经理 · 邀请 1 位同事') && modal.innerHTML.includes('赠 1个月精英会员'), 'invite_3 card must show assistant manager elite membership reward');
    assert.ok(modal.innerHTML.includes('业务经理 · 邀请 4 位同事') && modal.innerHTML.includes('赠 1个月销冠会员'), 'invite_10 card must show business manager champion membership reward');
    assert.ok(modal.innerHTML.includes('业务处经理 · 邀请 20 位同事') && modal.innerHTML.includes('赠 100次检视补充包'), 'invite_30 card must show agency manager 100 review pack reward');
    assert.ok(modal.innerHTML.includes('wsAcDailyProposalTask') && modal.innerHTML.includes('今日生成建议书任务') && modal.innerHTML.includes('已连签 2 天 · 满 7 天额外 +150 积分'), 'daily proposal task must render inside activities block');

    // 校验已领取活动排在未领取/今日任务后面
    snap.checkin.checkedInToday = true;
    AccountCenter.open('activities');
    await new Promise(r => setTimeout(r, 20));
    assert.ok(modal.innerHTML.includes('✓ 今日已完成'), 'completed daily proposal task must show ✓ 今日已完成 inside activities');
    const actIdxClaimable = modal.innerHTML.indexOf('完善顾问名片');
    const actIdxDoneDaily = modal.innerHTML.indexOf('今日生成建议书任务');
    assert.ok(actIdxClaimable !== -1 && actIdxDoneDaily !== -1 && actIdxClaimable < actIdxDoneDaily, 'completed tasks must be sorted after claimable tasks');
    snap.checkin.checkedInToday = false;
    AccountCenter.open('activities');
    await new Promise(r => setTimeout(r, 20));

    // 点击领取活动奖励
    const claimBtn = modal.querySelector('.ws-ac-claim-activity');
    assert.ok(claimBtn, 'claimable activity button must render');
    claimBtn.click();
    await new Promise(r => setTimeout(r, 20));
    assert.equal(claimedTask, 'profile_complete', 'clicking claim button must invoke claimActivity');

    // 4. 团队方案已合并入「订阅&付费方案」（open('team') 也兼容跳转至此）：展示团队协作说明 + 补充包购买/兑换
    AccountCenter.open('team');
    await new Promise(r => setTimeout(r, 20));
    assert.ok(modal.innerHTML.includes('wsAcTeamNotice') && modal.innerHTML.includes('积分支持团队赠与') && modal.innerHTML.includes('补充包支持团队共享'), 'team tab must clearly state points gifting and pack sharing');
    assert.ok(modal.innerHTML.includes('wsAcPacksBlock'), 'packs block must render inside team tab');
    assert.ok(modal.innerHTML.includes('ws-ac-sku-foot is-stacked') && modal.innerHTML.includes('ws-ac-sku-actions is-grid-2'), 'pack cards must stack price and 2-col actions');
    assert.ok(modal.innerHTML.includes('单次检视券') && modal.innerHTML.includes('500 积分'), 'points-only micro pack_1 must render in team tab');
    assert.ok(modal.innerHTML.includes('ws-ac-direct-pay') && modal.innerHTML.includes('微信直付 ¥40'), 'pack_10 direct pay must show ¥40');
    assert.ok(modal.innerHTML.includes('微信直付 ¥100') && modal.innerHTML.includes('微信直付 ¥300'), 'pack_30 and pack_100 direct pay must show ¥100 and ¥300');
    assert.equal(modal.innerHTML.includes('wsAcPackLabelInput'), false, 'pack label input must be removed');
    assert.equal(modal.innerHTML.includes('wsAcPackLimitInput'), false, 'pack limit input must be removed');
    assert.ok(modal.innerHTML.includes('12,000 积分') && modal.innerHTML.includes('36,000 积分'), 'pack block must show aligned points prices');
    assert.ok(styleEl && styleEl.textContent.includes('.ws-ac-btn-disabled'), 'disabled gray button style must exist');
    assert.equal(modal.innerHTML.includes('ws-ac-btn-gold ws-ac-btn-xs ws-ac-direct-pay'), true, 'pack direct pay must use gold button');

    const pack1Btn = modal.querySelectorAll('.ws-ac-buy-pack').find(b => b.getAttribute('data-pack') === 'pack_1');
    const pack10Btn = modal.querySelectorAll('.ws-ac-buy-pack').find(b => b.getAttribute('data-pack') === 'pack_10');
    const pack30Btn = modal.querySelectorAll('.ws-ac-buy-pack').find(b => b.getAttribute('data-pack') === 'pack_30');
    const pack100Btn = modal.querySelectorAll('.ws-ac-buy-pack').find(b => b.getAttribute('data-pack') === 'pack_100');
    assert.ok(pack1Btn && pack1Btn.classList.contains('ws-ac-btn-green') && !pack1Btn.disabled, 'affordable pack_1 must be green enabled');
    assert.ok(pack10Btn && pack10Btn.classList.contains('ws-ac-btn-green') && !pack10Btn.disabled, 'affordable pack_10 must be green enabled');
    assert.ok(pack30Btn && pack30Btn.classList.contains('ws-ac-btn-disabled') && pack30Btn.disabled, 'unaffordable pack_30 must be gray disabled');
    assert.ok(pack100Btn && pack100Btn.classList.contains('ws-ac-btn-disabled') && pack100Btn.disabled, 'unaffordable pack_100 must be gray disabled');

    // 二次确认：点击 pack_1 弹窗但不立刻下单；取消不下单；确认后才调用 purchasePack
    pack1Btn.click();
    assert.ok(modal.innerHTML.includes('wsAcConfirmDialog') && modal.innerHTML.includes('确认使用积分兑换'), 'clicking points redeem must open confirmation dialog');
    assert.equal(purchasePackCalls.length, 0, 'must not purchase before confirmation');
    modal.querySelector('#wsAcConfirmCancelBtn').click();
    assert.equal(modal.innerHTML.includes('wsAcConfirmDialog'), false, 'cancel must dismiss confirm dialog');
    assert.equal(purchasePackCalls.length, 0, 'cancel must not trigger purchase');
    modal.querySelectorAll('.ws-ac-buy-pack').find(b => b.getAttribute('data-pack') === 'pack_1').click();
    modal.querySelector('#wsAcConfirmOkBtn').click();
    await new Promise(r => setTimeout(r, 20));
    assert.equal(purchasePackCalls.length, 1, 'confirm must invoke purchasePack once');
    assert.equal(purchasePackCalls[0].packCode, 'pack_1');
    assert.equal(modal.innerHTML.includes('wsAcConfirmDialog'), false, 'confirm dialog must close after purchase');

    assert.equal(modal.innerHTML.includes('wsAcInviteCodeBlock'), false, 'team tab must not duplicate invite code block');
    assert.equal(modal.innerHTML.includes('wsAcMyReferralsBlock'), false, 'team tab must not duplicate my referrals block');
    assert.equal(modal.innerHTML.includes('wsAcUsingPacksBlock'), false, 'team tab must not duplicate using packs block');
    assert.equal(modal.innerHTML.includes('wsAcClaimShareBlock'), false, 'team tab must not duplicate claim share code block');

    // 5. 检视次数为 0 或会员即将到期时展示兑换或购买提示（不再展示去充值积分）
    snap.poiQuota.total = 0;
    snap.entitlements.trialActive = false;
    snap.entitlements.proposalProActive = false;
    AccountCenter.open('profile');
    await new Promise(r => setTimeout(r, 20));
    assert.ok(modal.innerHTML.includes('wsAcQuotaExpiryBanner') && modal.innerHTML.includes('可用次数为 0'), 'must show quota/expiry banner when quota is 0 or membership expired');
    assert.equal(modal.innerHTML.includes('去充值积分'), false, 'must not show go-to-recharge button');

    AccountCenter.close();

    // 4. 生成建议书时自动触发打卡，且同日防重复触发
    const BenefitTableEnhancer = require('../src/features/benefit-table-enhancer');
    BenefitTableEnhancer._resetDockControllerForTest();
    await BenefitTableEnhancer._maybeTriggerProposalCheckin();
    await BenefitTableEnhancer._maybeTriggerProposalCheckin();
    assert.equal(checkinCalled, 1, 'proposal generation checkin must trigger once per day');
  } finally {
    global.document = prevDoc;
    global.window = prevWin;
    global.WonderSIS = prevWS;
  }
});

test('AccountCenter renders home membership banner with plan, points, and subscription duration', async () => {
  const prevDoc = global.document;
  const prevWin = global.window;
  const prevWS = global.WonderSIS;

  const makeNode = (tag) => {
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      id: '',
      className: '',
      innerHTML: '',
      children: [],
      dataset: {},
      parentNode: null,
      appendChild(c) { c.parentNode = el; el.children.push(c); return c; },
      insertBefore(c, ref) {
        c.parentNode = el;
        const idx = ref ? el.children.indexOf(ref) : -1;
        if (idx >= 0) el.children.splice(idx, 0, c);
        else el.children.unshift(c);
        return c;
      },
      addEventListener() {},
      querySelector(sel) {
        if (sel === '.landing_page .landing_page_cont') return cont;
        if (sel === 'ul.cle') return ul;
        return null;
      }
    };
    return el;
  };

  const body = makeNode('body');
  const landing = makeNode('div');
  landing.className = 'landing_page';
  const cont = makeNode('div');
  cont.className = 'landing_page_cont';
  const ul = makeNode('ul');
  ul.className = 'cle';
  cont.appendChild(ul);
  landing.appendChild(cont);
  body.appendChild(landing);

  const findId = (n, id) => {
    if (n.id === id) return n;
    for (const c of n.children || []) {
      const f = findId(c, id);
      if (f) return f;
    }
    return null;
  };

  const doc = {
    body,
    createElement: (tag) => makeNode(tag),
    getElementById: (id) => findId(body, id),
    querySelector: (sel) => {
      if (sel === '.landing_page .landing_page_cont') return cont;
      return null;
    },
    querySelectorAll: () => []
  };

  const expiresAt = Date.now() + 12 * 86400000;
  let cachedSnap = {
    user: { agentCode: 'CN88001', pointsBalance: 3450 },
    entitlements: { subscriptionTier: 'pro', subscriptionExpiresAt: expiresAt, trialActive: false, trialDaysLeft: 0 },
    poiQuota: { total: 18 }
  };

  global.document = doc;
  global.WonderSIS = {
    AccountClient: {
      getCachedSnapshot: () => cachedSnap,
      loadSession: async () => ({ token: 'tok', snapshot: cachedSnap }),
      getCatalog: async () => ({ items: [] }),
      refreshMe: async () => ({ token: 'tok', snapshot: cachedSnap }),
      onSessionChange: () => () => {}
    }
  };
  global.window = { document: doc, location: { pathname: '/NewSIS/SIS/web/home/home.html' }, WonderSIS: global.WonderSIS };

  try {
    delete require.cache[require.resolve('../src/features/account-center')];
    const AccountCenter = require('../src/features/account-center');
    AccountCenter.init('home');
    await new Promise(r => setTimeout(r, 20));

    const banner = doc.getElementById('wsHomeAccountBanner');
    assert.ok(banner, 'home membership banner must be mounted before ul.cle');
    assert.equal(cont.children[0], banner);
    assert.equal(banner.innerHTML.includes('ws-home-agent-code'), false, 'home banner must not render agentCode element');
    assert.equal(banner.innerHTML.includes('工号 CN88001'), false, 'home banner must not display agentCode');
    assert.ok(banner.innerHTML.includes('销冠会员'), 'banner must display 销冠会员');
    assert.ok(banner.className.includes('is-pro'), 'banner must apply pro gold theme class');
    assert.ok(banner.innerHTML.includes('3,450'), 'banner must display points balance');
    assert.ok(banner.innerHTML.includes('剩余 12 天'), 'banner must display subscription remaining days');
    assert.ok(banner.innerHTML.includes('18 次'), 'banner must display POI quota');

    AccountCenter._renderHomeMembershipBanner({
      user: { agentCode: 'CN88001', pointsBalance: 1200 },
      entitlements: { subscriptionTier: 'basic', subscriptionExpiresAt: expiresAt, trialActive: false, trialDaysLeft: 0 },
      poiQuota: { total: 6 }
    });
    assert.ok(banner.innerHTML.includes('精英会员') && banner.className.includes('is-basic'), 'banner must display 精英会员 and green theme class');

    AccountCenter._renderHomeMembershipBanner({
      user: { agentCode: 'CN88001', pointsBalance: 500 },
      entitlements: { subscriptionTier: null, trialActive: true, trialDaysLeft: 5 },
      poiQuota: { total: 2 }
    });
    assert.ok(banner.innerHTML.includes('体验试用') && banner.innerHTML.includes('剩余 5 天') && banner.innerHTML.includes('500'));
  } finally {
    global.document = prevDoc;
    global.window = prevWin;
    global.WonderSIS = prevWS;
  }
});

test('AccountCenter header top-right displays current membership plan and remaining duration', async () => {
  const prevDoc = global.document;
  const prevWin = global.window;
  const prevWS = global.WonderSIS;

  const makeNode = (tag, id = '') => ({
    tagName: String(tag || 'div').toUpperCase(),
    id,
    className: '',
    innerHTML: '',
    textContent: '',
    style: {},
    children: [],
    parentNode: null,
    classList: { add() {}, remove() {}, contains: () => false },
    contains: () => true,
    setAttribute() {},
    getAttribute() { return ''; },
    addEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
    insertBefore(c) { c.parentNode = this; this.children.unshift(c); return c; },
    removeChild(c) { this.children = this.children.filter(x => x !== c); return c; }
  });

  const body = makeNode('body');
  const htmlEl = makeNode('html');
  const pageRoot = makeNode('div', 'wsAccountCenterPage');
  body.appendChild(pageRoot);
  const doc = {
    head: makeNode('head'),
    body,
    documentElement: htmlEl,
    createElement: (tag) => makeNode(tag),
    getElementById: (id) => (id === 'wsAccountCenterPage' ? pageRoot : null),
    querySelector: () => null,
    querySelectorAll: () => [],
  };

  const expiresAt = Date.now() + 18 * 86400000 - 1000;
  let currentSnap = {
    user: { agentCode: 'CN88001', pointsBalance: 1680 },
    entitlements: { subscriptionTier: 'pro', subscriptionExpiresAt: expiresAt, trialActive: false, trialDaysLeft: 0 },
    poiQuota: { total: 10 },
    checkin: { checkedInToday: true, rewardPoints: 50, streakDays: 2, streakBonusPoints: 150, streakCycleDays: 7 },
    catalog: { plans: [], poiPacks: [] }
  };

  global.document = doc;
  global.WonderSIS = {
    Settings: {
      loadSettings: async () => ({ enabled: true, modernTheme: true }),
      detectPage: () => 'home'
    },
    AccountClient: {
      PRIVACY_NOTICE_TEXT: PRIVACY_TEXT,
      detectAgentCode: () => 'CN88001',
      getCachedSnapshot: () => currentSnap,
      loadSession: async () => ({ token: 'tok', snapshot: currentSnap }),
      refreshMe: async () => ({ token: 'tok', snapshot: currentSnap }),
      getSnapshot: async () => currentSnap,
      syncFromLocalStorage: async () => currentSnap,
      getCatalog: async () => currentSnap.catalog,
      getOrders: async () => [],
      getMyPacks: async () => ({ owned: [], joined: [] }),
      getActivitySummary: async () => ({})
    }
  };
  global.window = {
    location: { search: '?wsAccountCenter=1', pathname: '/NewSIS/SIS/web/home/home.html', href: 'https://m.aia.com.cn/NewSIS/SIS/web/home/home.html?wsAccountCenter=1' },
    history: { replaceState() {} },
    addEventListener() {},
    WonderSIS: global.WonderSIS
  };

  try {
    delete require.cache[require.resolve('../src/features/account-center')];
    const AccountCenter = require('../src/features/account-center');
    AccountCenter.mountPage(pageRoot, 'profile');
    await new Promise(r => setTimeout(r, 40));

    assert.ok(pageRoot.innerHTML.includes('id="wsAcHeaderPlanBadge"'), 'header must render wsAcHeaderPlanBadge');
    assert.ok(pageRoot.innerHTML.includes('销冠会员'), 'header must display 销冠会员');
    assert.ok(pageRoot.innerHTML.includes('剩余 18 天'), 'header must display remaining days');

    currentSnap = {
      ...currentSnap,
      entitlements: { subscriptionTier: 'basic', subscriptionExpiresAt: expiresAt, trialActive: false, trialDaysLeft: 0 }
    };
    AccountCenter.mountPage(pageRoot, 'profile');
    await new Promise(r => setTimeout(r, 40));
    assert.ok(pageRoot.innerHTML.includes('精英会员') && pageRoot.innerHTML.includes('is-basic'), 'header must update to 精英会员');

    currentSnap = {
      ...currentSnap,
      entitlements: { subscriptionTier: null, subscriptionExpiresAt: null, trialActive: true, trialDaysLeft: 4 }
    };
    AccountCenter.mountPage(pageRoot, 'profile');
    await new Promise(r => setTimeout(r, 40));
    assert.ok(pageRoot.innerHTML.includes('体验试用') && pageRoot.innerHTML.includes('剩余 4 天'), 'header must display trial plan and remaining days');
  } finally {
    global.document = prevDoc;
    global.window = prevWin;
    global.WonderSIS = prevWS;
  }
});

test('AccountClient & AccountCenter use Apple IAP bridge on iPadOS when wsAppleIAP handler is present', async () => {
  const prevWin = global.window;
  const prevFetch = global.fetch;

  const postedMessages = [];
  const fetchCalls = [];
  global.window = {
    location: { protocol: 'wondersis-app:', pathname: '/src/account/index.html' },
    webkit: {
      messageHandlers: {
        wsAppleIAP: {
          postMessage: (msg) => {
            postedMessages.push(msg);
            if (msg.action === 'purchase') {
              setTimeout(() => {
                global.window.__wsOnAppleIAPResult({
                  requestId: msg.requestId,
                  ok: true,
                  productId: msg.productId,
                  transactionId: 'tx_iap_999',
                  originalTransactionId: 'tx_iap_999',
                  jwsRepresentation: 'hdr.pay.sig',
                  environment: 'Xcode'
                });
              }, 5);
            } else if (msg.action === 'restore') {
              setTimeout(() => {
                global.window.__wsOnAppleIAPResult({
                  requestId: msg.requestId,
                  ok: true,
                  transactions: [{ productId: 'com.alili.WonderSISApp.basic_monthly', transactionId: 'tx_iap_888', jwsRepresentation: 'h.p.s' }]
                });
              }, 5);
            }
          }
        }
      }
    }
  };
  global.fetch = async (url, init) => {
    fetchCalls.push({ url, body: JSON.parse(init.body || '{}') });
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        ok: true,
        creditedNow: true,
        restoredCount: 1,
        snapshot: { user: { agentCode: 'CN888', pointsBalance: 100 }, entitlements: { subscriptionTier: 'basic' }, poiQuota: { total: 3 } }
      })
    };
  };

  try {
    delete require.cache[require.resolve('../src/core/account-client')];
    const AccountClient = require('../src/core/account-client');
    assert.equal(AccountClient.isAppleIAPAvailable(), true);
    assert.equal(AccountClient.getAppleProductId('basic_monthly'), 'com.alili.WonderSISApp.sub.basic_monthly');
    assert.equal(AccountClient.getAppleProductId('pro_monthly'), 'com.alili.WonderSISApp.pro_monthly');

    await AccountClient.saveSession({ token: 'tok_iap', agentCode: 'CN888', snapshot: { user: { agentCode: 'CN888' } } });

    const res = await AccountClient.purchaseAppleIAP('basic_monthly');
    assert.equal(res.ok, true);
    assert.equal(postedMessages[0].action, 'purchase');
    assert.equal(postedMessages[0].productId, 'com.alili.WonderSISApp.sub.basic_monthly');
    assert.equal(postedMessages[1].action, 'finish');
    assert.equal(postedMessages[1].transactionId, 'tx_iap_999');
    assert.ok(fetchCalls[0].url.endsWith('/api/v1/pay/apple/verify'));
    assert.equal(fetchCalls[0].body.transactionId, 'tx_iap_999');

    const restoreRes = await AccountClient.restoreAppleIAP();
    assert.equal(restoreRes.ok, true);
    assert.equal(restoreRes.restoredCount, 1);
    assert.ok(fetchCalls[1].url.endsWith('/api/v1/pay/apple/restore'));
  } finally {
    global.window = prevWin;
    global.fetch = prevFetch;
  }
});

test('AccountClient.deleteAccount calls DELETE /api/v1/account and clears session & native cache', async () => {
  const prevWin = global.window;
  const prevFetch = global.fetch;
  const prevLocal = global.localStorage;
  const storageMap = new Map();
  global.localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k)
  };
  const syncCalls = [];
  global.window = {
    webkit: {
      messageHandlers: {
        wsAccountSync: { postMessage: (msg) => syncCalls.push(msg) }
      }
    }
  };
  const fetchCalls = [];
  global.fetch = async (url, init) => {
    fetchCalls.push({ url, method: init && init.method });
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ ok: true, deleted: true })
    };
  };

  try {
    delete require.cache[require.resolve('../src/core/account-client')];
    const AccountClient = require('../src/core/account-client');
    await AccountClient.saveSession({ token: 'tok_del', agentCode: 'CN999', snapshot: { user: { agentCode: 'CN999' } } });
    assert.ok(storageMap.has(AccountClient.SESSION_STORAGE_KEY));

    const res = await AccountClient.deleteAccount();
    assert.equal(res.ok, true);
    assert.equal(fetchCalls[0].method, 'DELETE');
    assert.ok(fetchCalls[0].url.endsWith('/api/v1/account'));
    assert.equal(storageMap.has(AccountClient.SESSION_STORAGE_KEY), false);
    assert.ok(syncCalls.some((m) => m.action === 'clear'));
  } finally {
    global.window = prevWin;
    global.fetch = prevFetch;
    global.localStorage = prevLocal;
  }
});

test('AccountCenter in Apple IAP mode includes legal links and account deletion entry without third-party recharge wording', () => {
  const fs = require('fs');
  const path = require('path');
  const code = fs.readFileSync(path.join(__dirname, '../src/features/account-center.js'), 'utf8');
  assert.ok(code.includes('https://wonder-sis.defu.wang/privacy'));
  assert.ok(code.includes('https://wonder-sis.defu.wang/terms'));
  assert.ok(code.includes('wsAcDeleteAccountBtn'));
  assert.ok(code.includes("pending.kind === 'delete_account'"));
});

test('AccountCenter._computeHeaderAnimationPlan covers points gain/spend, membership purchase, prorated elite-to-champion upgrade, renewal, and POI gain', () => {
  delete require.cache[require.resolve('../src/features/account-center')];
  const AccountCenter = require('../src/features/account-center');
  const DAY_MS = 86400000;
  const now = Date.now();

  const mExpired = AccountCenter._extractHeaderMetrics({
    user: { agentCode: 'CN1', pointsBalance: 8000 },
    entitlements: { subscriptionTier: null, trialActive: false, trialDaysLeft: 0 },
    poiQuota: { total: 3 },
  });
  const mPointsGain = AccountCenter._extractHeaderMetrics({
    user: { agentCode: 'CN1', pointsBalance: 8200 },
    entitlements: { subscriptionTier: null, trialActive: false, trialDaysLeft: 0 },
    poiQuota: { total: 3 },
  });
  const planPoints = AccountCenter._computeHeaderAnimationPlan(mExpired, mPointsGain);
  assert.equal(planPoints.points.direction, 'gain');
  assert.equal(planPoints.points.from, 8000);
  assert.equal(planPoints.points.to, 8200);
  assert.equal(planPoints.points.badgeText, '+200 积分');
  assert.equal(planPoints.membership, null);

  const mBasic30 = AccountCenter._extractHeaderMetrics({
    user: { agentCode: 'CN1', pointsBalance: 8000 },
    entitlements: { subscriptionTier: 'basic', subscriptionExpiresAt: now + 30 * DAY_MS - 1000, trialActive: false },
    poiQuota: { total: 3 },
  });
  const planBuyBasic = AccountCenter._computeHeaderAnimationPlan(mExpired, mBasic30);
  assert.equal(planBuyBasic.membership.upgraded, true);
  assert.equal(planBuyBasic.membership.fromDays, 0);
  assert.equal(planBuyBasic.membership.toDays, 30);
  assert.equal(planBuyBasic.membership.badgeText, '✦ 开通精英 +30 天');

  const mTrial7 = AccountCenter._extractHeaderMetrics({
    user: { agentCode: 'CN1', pointsBalance: 8000 },
    entitlements: { subscriptionTier: null, trialActive: true, trialDaysLeft: 7 },
    poiQuota: { total: 3 },
  });
  const mPro37 = AccountCenter._extractHeaderMetrics({
    user: { agentCode: 'CN1', pointsBalance: 8000 },
    entitlements: { subscriptionTier: 'pro', subscriptionExpiresAt: now + 37 * DAY_MS - 1000, trialActive: false },
    poiQuota: { total: 15 },
  });
  const planTrialToPro = AccountCenter._computeHeaderAnimationPlan(mTrial7, mPro37);
  assert.equal(planTrialToPro.membership.upgraded, true);
  assert.equal(planTrialToPro.membership.fromDays, 7);
  assert.equal(planTrialToPro.membership.toDays, 37);
  assert.equal(planTrialToPro.membership.badgeText, '👑 开通销冠 +30 天');
  assert.equal(planTrialToPro.poi.badgeText, '+12 次');

  const mBasic360 = AccountCenter._extractHeaderMetrics({
    user: { agentCode: 'CN1', pointsBalance: 10000 },
    entitlements: { subscriptionTier: 'basic', subscriptionExpiresAt: now + 360 * DAY_MS - 1000, trialActive: false },
    poiQuota: { total: 3 },
  });
  const mPro30 = AccountCenter._extractHeaderMetrics({
    user: { agentCode: 'CN1', pointsBalance: 10000 },
    entitlements: { subscriptionTier: 'pro', subscriptionExpiresAt: now + 30 * DAY_MS - 1000, trialActive: false },
    poiQuota: { total: 15 },
  });
  const planProratedUpgrade = AccountCenter._computeHeaderAnimationPlan(mBasic360, mPro30);
  assert.equal(planProratedUpgrade.membership.upgraded, true);
  assert.equal(planProratedUpgrade.membership.fromDays, 0);
  assert.equal(planProratedUpgrade.membership.toDays, 30);
  assert.equal(planProratedUpgrade.membership.badgeText, '👑 升级销冠 +30 天');

  const mPro18 = AccountCenter._extractHeaderMetrics({
    user: { agentCode: 'CN1', pointsBalance: 8000 },
    entitlements: { subscriptionTier: 'pro', subscriptionExpiresAt: now + 18 * DAY_MS - 1000, trialActive: false },
    poiQuota: { total: 15 },
  });
  const mPro48 = AccountCenter._extractHeaderMetrics({
    user: { agentCode: 'CN1', pointsBalance: 8000 },
    entitlements: { subscriptionTier: 'pro', subscriptionExpiresAt: now + 48 * DAY_MS - 1000, trialActive: false },
    poiQuota: { total: 27 },
  });
  const planRenewPro = AccountCenter._computeHeaderAnimationPlan(mPro18, mPro48);
  assert.equal(planRenewPro.membership.upgraded, false);
  assert.equal(planRenewPro.membership.fromDays, 18);
  assert.equal(planRenewPro.membership.toDays, 48);
  assert.equal(planRenewPro.membership.badgeText, '+30 天');

  assert.equal(AccountCenter._computeHeaderAnimationPlan(mPro18, mPro18), null);
});

function createAnimMockDom() {
  const makeEl = (tag, opts = {}) => {
    const cls = new Set();
    const attrs = {};
    const listeners = {};
    let _innerHTML = '';
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      id: opts.id || '',
      style: {},
      dataset: {},
      children: [],
      parentNode: null,
      value: '',
      disabled: false,
      textContent: '',
      get innerHTML() { return _innerHTML; },
      set innerHTML(v) {
        _innerHTML = String(v || '');
        el.children = [];
        const stack = [el];
        const tagRe = /<\/?([a-zA-Z0-9-]+)([^>]*)>|([^<]+)/g;
        let m;
        while ((m = tagRe.exec(_innerHTML))) {
          if (m[3]) {
            const parent = stack[stack.length - 1];
            if (parent && !parent._hasElementChild) parent.textContent = (parent.textContent || '') + m[3];
            continue;
          }
          const isClose = m[0].startsWith('</');
          const tName = m[1].toUpperCase();
          if (isClose) {
            if (stack.length > 1) stack.pop();
            continue;
          }
          const attrStr = m[2] || '';
          const selfClose = attrStr.endsWith('/') || tName === 'INPUT' || tName === 'IMG' || tName === 'BR';
          const child = makeEl(tName);
          const idM = attrStr.match(/\bid="([^"]*)"/);
          if (idM) child.id = idM[1];
          const clsM = attrStr.match(/\bclass="([^"]*)"/);
          if (clsM) clsM[1].split(/\s+/).filter(Boolean).forEach(c => child.classList.add(c));
          const valM = attrStr.match(/\bvalue="([^"]*)"/);
          if (valM) child.value = valM[1];
          if (/\bdisabled\b/.test(attrStr)) child.disabled = true;
          const attrRe = /\b(data-[a-z0-9-]+|type)="([^"]*)"/gi;
          let am;
          while ((am = attrRe.exec(attrStr))) child.setAttribute(am[1], am[2]);
          const parent = stack[stack.length - 1];
          parent._hasElementChild = true;
          parent.appendChild(child);
          if (!selfClose) stack.push(child);
        }
      },
      get className() { return Array.from(cls).join(' '); },
      set className(v) { cls.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(c => cls.add(c)); },
      contains(target) {
        if (target === el) return true;
        return el.children.some(c => c.contains(target));
      },
      classList: {
        add: (...c) => c.forEach(x => cls.add(x)),
        remove: (...c) => c.forEach(x => cls.delete(x)),
        contains: (c) => cls.has(c),
        toggle: (c, f) => (f === undefined ? (cls.has(c) ? (cls.delete(c), false) : (cls.add(c), true)) : (f ? (cls.add(c), true) : (cls.delete(c), false))),
      },
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
      setAttribute: (k, v) => { attrs[k] = String(v); },
      getBoundingClientRect: () => ({ left: 100, top: 200, width: 80, height: 30 }),
      appendChild: (c) => { c.parentNode = el; el.children.push(c); return c; },
      removeChild: (c) => { const idx = el.children.indexOf(c); if (idx >= 0) el.children.splice(idx, 1); },
      addEventListener: (ev, fn) => { listeners[ev] = listeners[ev] || []; listeners[ev].push(fn); },
      click: () => { (listeners.click || []).forEach(fn => fn({ preventDefault() {}, stopPropagation() {}, target: el })); },
      querySelectorAll: (sel) => {
        const res = [];
        const matchSel = (n, s) => {
          const parts = s.split(',').map(x => x.trim());
          return parts.some((p) => {
            const attrM = p.match(/^([a-z0-9.*#-]+)\[([a-z0-9-]+)="([^"]*)"\]$/i);
            if (attrM) return matchSel(n, attrM[1]) && n.getAttribute(attrM[2]) === attrM[3];
            if (p.startsWith('#')) return n.id === p.slice(1);
            if (p.startsWith('.')) {
              const segs = p.slice(1).split('.');
              return segs.every(c => n.classList.contains(c));
            }
            return n.tagName === p.toUpperCase();
          });
        };
        const walk = (n) => { for (const c of n.children || []) { if (matchSel(c, sel)) res.push(c); walk(c); } };
        walk(el);
        return res;
      },
      querySelector: (sel) => el.querySelectorAll(sel)[0] || null,
    };
    return el;
  };

  const doc = {
    head: makeEl('head'),
    body: makeEl('body'),
    activeElement: null,
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => doc.body.querySelector('#' + id) || doc.head.querySelector('#' + id),
    querySelectorAll: (sel) => doc.body.querySelectorAll(sel),
    querySelector: (sel) => doc.body.querySelector(sel),
  };
  return { doc, makeEl };
}

test('AccountCenter animates #wsAcHeaderPointsBadge with count-up and delta badge when claiming activity points', async () => {
  delete require.cache[require.resolve('../src/features/account-center')];
  const AccountCenter = require('../src/features/account-center');
  const { doc, makeEl } = createAnimMockDom();

  const rafQueue = [];
  let rafIdSeq = 1;
  const prevDoc = global.document;
  const prevWin = global.window;
  const prevWS = global.WonderSIS;
  const prevRaf = global.requestAnimationFrame;
  const prevCaf = global.cancelAnimationFrame;

  global.document = doc;
  global.window = doc;
  global.requestAnimationFrame = (cb) => {
    const id = rafIdSeq++;
    rafQueue.push({ id, cb });
    return id;
  };
  global.cancelAnimationFrame = (id) => {
    const idx = rafQueue.findIndex(x => x.id === id);
    if (idx >= 0) rafQueue.splice(idx, 1);
  };

  let curSnap = {
    user: { agentCode: 'CN99001', pointsBalance: 8000 },
    checkin: { checkedInToday: false, rewardPoints: 50, streakDays: 2, streakBonusPoints: 150, streakCycleDays: 7 },
    entitlements: { trialActive: true, trialDaysLeft: 7, proposalProActive: true },
    poiQuota: { total: 3 },
  };
  const activitiesState = {
    tasks: [
      { code: 'profile_complete', group: 'onboarding', title: '完善顾问名片', description: '填写并保存名片', points: 200, progress: 1, target: 1, completed: true, claimed: false, claimable: true },
    ],
    claimableCount: 1,
    totalClaimablePoints: 200,
  };
  global.WonderSIS = {
    AccountClient: {
      PRIVACY_NOTICE_TEXT: PRIVACY_TEXT,
      getCachedSnapshot: () => curSnap,
      getCachedSessionSync: () => ({ agentCode: 'CN99001', token: 'tok', snapshot: curSnap }),
      loadSession: () => Promise.resolve({ agentCode: 'CN99001', token: 'tok', snapshot: curSnap }),
      getCatalog: () => Promise.resolve({ items: [] }),
      refreshMe: () => Promise.resolve({ token: 'tok', snapshot: curSnap }),
      getPointsLedger: () => Promise.resolve({ items: [] }),
      getActivities: () => Promise.resolve(activitiesState),
      claimActivity: (taskCode) => {
        activitiesState.tasks[0].claimed = true;
        activitiesState.tasks[0].claimable = false;
        curSnap = Object.assign({}, curSnap, { user: { agentCode: 'CN99001', pointsBalance: 8200 } });
        return Promise.resolve({ ok: true, taskCode, pointsAdded: 200, activities: activitiesState, snapshot: curSnap });
      },
    },
  };

  try {
    const rootEl = makeEl('div', { id: 'wsAccountPageRoot' });
    doc.body.appendChild(rootEl);
    AccountCenter.mountPage(rootEl, 'activities');
    await new Promise(r => setTimeout(r, 20));

    const claimBtn = rootEl.querySelector('.ws-ac-claim-activity');
    assert.ok(claimBtn, 'claimable activity button must exist');
    claimBtn.click();
    await new Promise(r => setTimeout(r, 20));

    const ptsBadge = rootEl.querySelector('#wsAcHeaderPointsBadge');
    assert.ok(ptsBadge && ptsBadge.classList.contains('is-anim-gain'), 'points badge must get is-anim-gain class');
    const deltaEl = ptsBadge.querySelector('.ws-ac-stat-delta.is-points-gain');
    assert.ok(deltaEl && deltaEl.textContent === '+200 积分', 'points badge must show +200 积分 delta pill');

    const ptsValEl = ptsBadge.querySelector('.ws-ac-header-stat-v');
    // 驱动动画帧：start(0) -> midpoint(360ms) -> end(1000ms)
    const runBatch = (ts) => {
      const batch = rafQueue.splice(0, rafQueue.length);
      batch.forEach(item => item.cb(ts));
    };
    runBatch(0);
    assert.equal(ptsValEl.textContent, '8,000', 'animation must start from previous points balance');
    runBatch(360);
    const midVal = Number(String(ptsValEl.textContent).replace(/,/g, ''));
    assert.ok(midVal > 8000 && midVal < 8200, `midpoint points (${midVal}) must interpolate between 8000 and 8200`);
    runBatch(1000);
    assert.equal(ptsValEl.textContent, '8,200', 'animation must land on 8,200');

    const styleEl = doc.getElementById('wsAccountCenterStyles');
    assert.ok(styleEl && styleEl.textContent.includes('@keyframes wsAcStatGainPop'), 'CSS must define wsAcStatGainPop');
    assert.ok(styleEl.textContent.includes('@keyframes wsAcDeltaFloat'), 'CSS must define wsAcDeltaFloat');
    assert.ok(styleEl.textContent.includes('.ws-ac-fly-particle'), 'CSS must define flying particle class');
    assert.ok(styleEl.textContent.includes('prefers-reduced-motion'), 'CSS must respect prefers-reduced-motion');
  } finally {
    AccountCenter.close();
    global.document = prevDoc;
    global.window = prevWin;
    global.WonderSIS = prevWS;
    global.requestAnimationFrame = prevRaf;
    global.cancelAnimationFrame = prevCaf;
  }
});

test('AccountCenter animates #wsAcHeaderPlanBadge days count-up on membership upgrade and sandbox renewal', async () => {
  delete require.cache[require.resolve('../src/features/account-center')];
  const AccountCenter = require('../src/features/account-center');
  const { doc, makeEl } = createAnimMockDom();

  const rafQueue = [];
  let rafIdSeq = 1;
  const prevDoc = global.document;
  const prevWin = global.window;
  const prevWS = global.WonderSIS;
  const prevRaf = global.requestAnimationFrame;
  const prevCaf = global.cancelAnimationFrame;

  global.document = doc;
  global.window = doc;
  global.requestAnimationFrame = (cb) => {
    const id = rafIdSeq++;
    rafQueue.push({ id, cb });
    return id;
  };
  global.cancelAnimationFrame = (id) => {
    const idx = rafQueue.findIndex(x => x.id === id);
    if (idx >= 0) rafQueue.splice(idx, 1);
  };

  const DAY_MS = 86400000;
  const now = Date.now();
  let curSnap = {
    user: { agentCode: 'CN99001', pointsBalance: 10000 },
    checkin: { checkedInToday: true, rewardPoints: 50, streakDays: 1, streakBonusPoints: 150, streakCycleDays: 7 },
    entitlements: { subscriptionTier: 'basic', subscriptionExpiresAt: now + 15 * DAY_MS - 1000, trialActive: false },
    poiQuota: { total: 3 },
  };
  const catalog = {
    items: [
      { code: 'basic_monthly', category: 'subscription', name: '精英会员（月付）', description: '月付精英', amountFen: 2900, pointsPrice: 3500, durationDays: 30, tier: 'basic' },
      { code: 'pro_monthly', category: 'subscription', name: '销冠会员（月付）', description: '月付销冠', amountFen: 5900, pointsPrice: 8000, durationDays: 30, poiCredits: 12, tier: 'pro' },
    ],
  };

  global.WonderSIS = {
    AccountClient: {
      PRIVACY_NOTICE_TEXT: PRIVACY_TEXT,
      getCachedSnapshot: () => curSnap,
      getCachedSessionSync: () => ({ agentCode: 'CN99001', token: 'tok', snapshot: curSnap }),
      loadSession: () => Promise.resolve({ agentCode: 'CN99001', token: 'tok', snapshot: curSnap }),
      getCatalog: () => Promise.resolve(catalog),
      refreshMe: () => Promise.resolve({ token: 'tok', snapshot: curSnap }),
      renderQrSvg: () => '<svg></svg>',
      getUpgradeQuote: () => Promise.resolve({
        planCode: 'pro_monthly',
        isCashUpgrade: true,
        isPointsUpgrade: true,
        finalAmountFen: 4500,
        discountFen: 1400,
        finalPointsPrice: 5000,
        discountPoints: 3000,
        remainingDays: 15,
      }),
      getMyPacks: () => Promise.resolve({ owned: [], joined: [] }),
      purchaseSubscription: () => {
        curSnap = {
          user: { agentCode: 'CN99001', pointsBalance: 5000 },
          checkin: curSnap.checkin,
          entitlements: { subscriptionTier: 'pro', subscriptionExpiresAt: now + 30 * DAY_MS - 1000, trialActive: false },
          poiQuota: { total: 15 },
        };
        return Promise.resolve({ ok: true, snapshot: curSnap });
      },
      createWechatOrder: () => Promise.resolve({
        outTradeNo: 'WS_ORD_1',
        codeUrl: 'sandbox://pay',
        mode: 'sandbox',
        amountFen: 5900,
        packageId: 'pro_monthly',
        packageName: '销冠会员（月付）',
      }),
      confirmSandboxOrder: () => {
        curSnap = {
          user: { agentCode: 'CN99001', pointsBalance: 5000 },
          checkin: curSnap.checkin,
          entitlements: { subscriptionTier: 'pro', subscriptionExpiresAt: now + 60 * DAY_MS - 1000, trialActive: false },
          poiQuota: { total: 27 },
        };
        return Promise.resolve({ ok: true, snapshot: curSnap });
      },
    },
  };

  const runBatch = (ts) => {
    const batch = rafQueue.splice(0, rafQueue.length);
    batch.forEach(item => item.cb(ts));
  };

  try {
    const rootEl = makeEl('div', { id: 'wsAccountPageRoot' });
    doc.body.appendChild(rootEl);
    AccountCenter.mountPage(rootEl, 'subscription');
    await new Promise(r => setTimeout(r, 25));

    // 1. 积分补差价升级：精英 15 天 -> 销冠 30 天
    const buyProBtn = rootEl.querySelector('.ws-ac-buy-sub[data-plan="pro_monthly"]');
    assert.ok(buyProBtn, 'pro_monthly points button must exist');
    buyProBtn.click();
    const confirmBtn = rootEl.querySelector('#wsAcConfirmOkBtn');
    assert.ok(confirmBtn, 'confirm dialog button must open');
    confirmBtn.click();
    await new Promise(r => setTimeout(r, 25));

    const planBadge = rootEl.querySelector('#wsAcHeaderPlanBadge');
    assert.ok(planBadge && planBadge.classList.contains('is-anim-upgrade'), 'plan badge must get is-anim-upgrade on tier upgrade');
    const planDelta = planBadge.querySelector('.ws-ac-stat-delta.is-plan-pro');
    assert.ok(planDelta && planDelta.textContent === '👑 升级销冠 +30 天', 'plan delta pill must show 👑 升级销冠 +30 天');

    const ptsBadge = rootEl.querySelector('#wsAcHeaderPointsBadge');
    assert.ok(ptsBadge && ptsBadge.classList.contains('is-anim-spend'), 'points badge must show spend animation');
    assert.ok(ptsBadge.querySelector('.ws-ac-stat-delta.is-points-spend').textContent === '-5,000 积分');

    const poiBadge = rootEl.querySelector('#wsAcHeaderPoiBadge');
    assert.ok(poiBadge && poiBadge.classList.contains('is-anim-gain'), 'poi badge must animate when pro credits added');
    assert.ok(poiBadge.querySelector('.ws-ac-stat-delta.is-poi-gain').textContent === '+12 次');

    const planValEl = planBadge.querySelector('.ws-ac-header-stat-v');
    runBatch(0);
    assert.ok(planValEl.innerHTML.includes('剩余 0 天'), 'upgrade count-up must start from 0 days');
    runBatch(410);
    assert.ok(!planValEl.innerHTML.includes('剩余 0 天') && !planValEl.innerHTML.includes('剩余 30 天'), 'midpoint days must roll between 0 and 30');
    runBatch(1200);
    assert.ok(planValEl.innerHTML.includes('剩余 30 天'), 'upgrade count-up must land on 剩余 30 天');

    // 2. 沙箱直付续费销冠：30 天 -> 60 天
    const directBtn = rootEl.querySelector('.ws-ac-direct-pay[data-pkg="pro_monthly"]');
    directBtn.click();
    await new Promise(r => setTimeout(r, 25));
    const sandboxBtn = rootEl.querySelector('#wsAcSandboxPayBtn');
    assert.ok(sandboxBtn, 'sandbox pay button must render');
    sandboxBtn.click();
    await new Promise(r => setTimeout(r, 25));

    const planBadge2 = rootEl.querySelector('#wsAcHeaderPlanBadge');
    assert.ok(planBadge2 && planBadge2.classList.contains('is-anim-gain'), 'renewal must trigger is-anim-gain');
    assert.ok(planBadge2.querySelector('.ws-ac-stat-delta.is-plan-pro').textContent === '+30 天', 'renewal delta pill must show +30 天');

    const planValEl2 = planBadge2.querySelector('.ws-ac-header-stat-v');
    runBatch(0);
    assert.ok(planValEl2.innerHTML.includes('剩余 30 天'), 'renewal count-up must start from 30 days');
    runBatch(1200);
    assert.ok(planValEl2.innerHTML.includes('剩余 60 天'), 'renewal count-up must land on 剩余 60 天');
  } finally {
    AccountCenter.close();
    global.document = prevDoc;
    global.window = prevWin;
    global.WonderSIS = prevWS;
    global.requestAnimationFrame = prevRaf;
    global.cancelAnimationFrame = prevCaf;
  }
});

test('AccountCenter activities card renders group filter pills and progress bars', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/features/account-center.js'), 'utf8');
  assert.ok(src.includes('ws-ac-act-filters'), 'must render group filter pill bar');
  assert.ok(src.includes('ws-ac-act-pill'), 'must style activity group pills');
  assert.ok(src.includes("id: 'weekly', label: '每周任务'"), 'must include weekly task group');
  assert.ok(src.includes("id: 'ai', label: 'AI 与共创'"), 'must include ai group');
  assert.ok(src.includes('ws-ac-act-prog-fill'), 'must render progress bar inside multi-step tasks');
});
