'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PRIVACY_TEXT = '本系统不上传任何客户隐私信息到服务器，所有计算均在本地 iPad 完成';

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
});

test('BenefitTableEnhancer locks advanced analytics when cloud snapshot trial is expired and no active subscription', () => {
  const bteSrc = fs.readFileSync(path.join(ROOT, 'src/features/benefit-table-enhancer.js'), 'utf8');
  assert.ok(bteSrc.includes('getProposalProGateState'));
  assert.ok(bteSrc.includes('createLockedSuiteForTable'));
  assert.ok(bteSrc.includes('ws-pro-lock-card'));
  assert.ok(bteSrc.includes('立即开通基础订阅'));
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
        if (this.id === 'wsAccountCenterModal' && this._html.includes('wsAcSaveProfileBtn')) {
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
    assert.ok(acTab, 'left rail must include 用户权益 tab');
    assert.ok(acTab.innerHTML.includes('用户权益'));

    assert.equal(goodStartLi.querySelectorAll('.ws-rail-icon').length, 0, 'goodStart must not get standard rail icon');
    assert.ok(goodStartLi.querySelector('.ws-rail-switch-ui'), 'goodStart must render toggle switch UI');
    assert.equal(goodStartLi.getAttribute('data-ws-switch-on'), '1');
    assert.equal(goodStartLi.classList.contains('ws-switch-on'), true);

    assert.equal(preOpenLi.querySelectorAll('.ws-rail-icon').length, 0, 'preOpen must not get standard rail icon');
    assert.equal(preOpenLi.querySelector('.ws-rail-switch-ui'), null, 'preOpen must not render toggle switch UI');
    assert.equal(preOpenLi.classList.contains('ws-rail-bottom-first'), false, 'preOpen must not carry ws-rail-bottom-first');

    assert.equal(goodStartLi.classList.contains('ws-rail-bottom-first'), true, 'first bottom item must carry ws-rail-bottom-first');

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

    AccountCenter.open('profile');
    const modal = doc.getElementById('wsAccountCenterModal');
    assert.ok(modal, 'AccountCenter modal must open');
    assert.ok(modal.innerHTML.includes('用户信息配置'));
    assert.ok(modal.innerHTML.includes('wsAcProfName') && modal.innerHTML.includes('wsAcProfContact'));

    modal.querySelector('#wsAcProfName').value = '张资深';
    modal.querySelector('#wsAcProfTitle').value = 'MDRT 顾问';
    modal.querySelector('#wsAcProfContact').value = '139-8888-6666';
    modal.querySelector('#wsAcProfBio').value = '专注家庭风险管理与养老规划';
    modal.querySelector('#wsAcSaveProfileBtn').click();

    assert.equal(store.get('poi_agent_name'), '张资深');
    assert.equal(store.get('poi_agent_title'), 'MDRT 顾问');
    assert.equal(store.get('poi_agent_contact'), '139-8888-6666');
    assert.equal(store.get('poi_agent_desc'), '专注家庭风险管理与养老规划');
    AccountCenter.close();
  } finally {
    global.document = prevDoc;
    global.window = prevWin;
    global.localStorage = prevLS;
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

    assert.equal(goodStartLi.classList.contains('ws-rail-bottom-first'), true);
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
