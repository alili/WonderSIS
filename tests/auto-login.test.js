const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const LoginEnhancer = require('../src/features/login-enhancer.js');
const Settings = require('../src/core/settings.js');
const ServiceWorker = require('../src/background/service-worker.js');

const ROOT = path.resolve(__dirname, '..');

function waitMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createMemoryWebStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(String(k), String(v)),
    removeItem: (k) => map.delete(String(k)),
    clear: () => map.clear(),
    _dump: () => Object.fromEntries(map.entries())
  };
}

function createMockChromeStorage() {
  const store = Object.create(null);
  const changeListeners = [];

  const local = {
    get: (keys, cb) => {
      const result = {};
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) {
        if (Object.prototype.hasOwnProperty.call(store, k)) {
          result[k] = JSON.parse(JSON.stringify(store[k]));
        }
      }
      queueMicrotask(() => cb(result));
    },
    set: (items, cb) => {
      const changes = {};
      for (const [k, v] of Object.entries(items)) {
        const oldVal = Object.prototype.hasOwnProperty.call(store, k) ? store[k] : undefined;
        store[k] = JSON.parse(JSON.stringify(v));
        changes[k] = { oldValue: oldVal, newValue: JSON.parse(JSON.stringify(v)) };
      }
      queueMicrotask(() => {
        if (cb) cb();
        for (const fn of changeListeners) fn(changes, 'local');
      });
    },
    remove: (keys, cb) => {
      const list = Array.isArray(keys) ? keys : [keys];
      const changes = {};
      for (const k of list) {
        if (Object.prototype.hasOwnProperty.call(store, k)) {
          changes[k] = { oldValue: store[k], newValue: undefined };
          delete store[k];
        }
      }
      queueMicrotask(() => {
        if (cb) cb();
        if (Object.keys(changes).length) {
          for (const fn of changeListeners) fn(changes, 'local');
        }
      });
    }
  };

  return {
    runtime: { lastError: null },
    storage: {
      local,
      onChanged: {
        addListener: (fn) => changeListeners.push(fn)
      }
    },
    _store: store
  };
}

function createClassList(initial = []) {
  const set = new Set(initial);
  return {
    add: (...cls) => cls.forEach((c) => set.add(c)),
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

function createInteractiveDom() {
  const observers = new Set();

  function notifyObservers(target, mutationType) {
    for (const obs of Array.from(observers)) {
      for (const reg of obs.registrations) {
        const matchesDirect = reg.target === target;
        let matchesSubtree = false;
        if (reg.options && reg.options.subtree) {
          let cur = target;
          while (cur) {
            if (cur === reg.target) {
              matchesSubtree = true;
              break;
            }
            cur = cur.parentNode;
          }
        }
        if (matchesDirect || matchesSubtree) {
          obs.callback([{ type: mutationType, target }], obs.instance);
        }
      }
    }
  }

  class MockMutationObserver {
    constructor(callback) {
      this.callback = callback;
      this.registrations = [];
      this.record = { callback, registrations: this.registrations, instance: this };
    }
    observe(target, options) {
      this.registrations.push({ target, options: options || {} });
      observers.add(this.record);
    }
    disconnect() {
      this.registrations.length = 0;
      observers.delete(this.record);
    }
  }

  function createEl(tagName, opts = {}) {
    const el = {
      tagName: String(tagName || 'DIV').toUpperCase(),
      id: opts.id || '',
      type: opts.type || '',
      value: opts.value || '',
      checked: Boolean(opts.checked),
      disabled: Boolean(opts.disabled),
      innerHTML: opts.innerHTML || '',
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

    if (el.tagName === 'SELECT') {
      Object.defineProperty(el, 'options', {
        get: () => el.children.filter((c) => c.tagName === 'OPTION')
      });
      Object.defineProperty(el, 'selectedIndex', {
        get: () => {
          const optsList = el.options;
          return optsList.findIndex((o) => String(o.value) === String(el.value));
        }
      });
    }

    el.setAttribute = (k, v) => {
      if (k === 'id') el.id = String(v);
      else el.attributes[k] = String(v);
    };
    el.getAttribute = (k) => (k === 'id' ? el.id : (el.attributes[k] ?? null));
    el.appendChild = (child) => {
      if (typeof child === 'string') return child;
      child.parentNode = el;
      child.parentElement = el;
      el.children.push(child);
      notifyObservers(el, 'childList');
      return child;
    };
    el.insertBefore = (newNode, refNode) => {
      newNode.parentNode = el;
      newNode.parentElement = el;
      const idx = refNode ? el.children.indexOf(refNode) : -1;
      if (idx === -1) el.children.push(newNode);
      else el.children.splice(idx, 0, newNode);
      notifyObservers(el, 'childList');
      return newNode;
    };
    el.insertAdjacentElement = (pos, newNode) => {
      if (pos === 'afterend' && el.parentNode) {
        const idx = el.parentNode.children.indexOf(el);
        newNode.parentNode = el.parentNode;
        newNode.parentElement = el.parentNode;
        el.parentNode.children.splice(idx + 1, 0, newNode);
        notifyObservers(el.parentNode, 'childList');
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
    el.matches = (tok) => {
      if (tok.startsWith('#')) return el.id === tok.slice(1);
      if (tok.startsWith('.')) return el.classList.contains(tok.slice(1));
      return el.tagName === tok.toUpperCase();
    };
    el.closest = (selector) => {
      const tokens = String(selector).split(',').map((s) => s.trim()).filter(Boolean);
      let cur = el;
      while (cur) {
        if (typeof cur.matches === 'function' && tokens.some((tok) => cur.matches(tok))) return cur;
        cur = cur.parentNode;
      }
      return null;
    };
    el.addEventListener = (type, fn, useCapture) => {
      const bucket = useCapture ? el.listeners.capture : el.listeners.bubble;
      if (!bucket.has(type)) bucket.set(type, []);
      bucket.get(type).push(fn);
    };
    el.dispatchEvent = (evt) => {
      if (!evt.target) evt.target = el;
      const chain = [];
      let cur = el;
      while (cur) {
        chain.push(cur);
        cur = cur.parentNode;
      }
      // Capture phase: root -> target
      for (let i = chain.length - 1; i >= 0; i--) {
        const node = chain[i];
        const handlers = node.listeners.capture.get(evt.type) || [];
        for (const fn of handlers) fn.call(node, evt);
      }
      // Bubble phase: target -> root
      const limit = evt.bubbles ? chain.length : 1;
      for (let i = 0; i < limit; i++) {
        const node = chain[i];
        const handlers = node.listeners.bubble.get(evt.type) || [];
        for (const fn of handlers) fn.call(node, evt);
        if (evt.type === 'click' && typeof node.onclick === 'function') {
          node.onclick.call(node, evt);
        }
      }
    };
    el.click = () => {
      if (el.type === 'checkbox') el.checked = !el.checked;
      if (el.type === 'radio') el.checked = true;
      el.dispatchEvent({ type: 'click', target: el, bubbles: true });
      if (el.type === 'checkbox' || el.type === 'radio') {
        el.dispatchEvent({ type: 'change', target: el, bubbles: true });
      }
    };
    el.querySelectorAll = (selector) => {
      const tokens = String(selector)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const out = [];
      const walk = (node) => {
        for (const child of node.children || []) {
          if (tokens.some((tok) => child.matches(tok))) out.push(child);
          walk(child);
        }
      };
      walk(el);
      return out;
    };
    el.querySelector = (selector) => el.querySelectorAll(selector)[0] || null;
    return el;
  }

  const documentElement = createEl('html', { dataset: { wsPage: 'login' } });
  const body = createEl('body');
  documentElement.appendChild(body);
  body.parentNode = documentElement;

  const doc = {
    documentElement,
    body,
    referrer: '',
    createElement: (tag) => createEl(tag),
    createElementNS: (_ns, tag) => createEl(tag),
    getElementById: (id) => {
      if (documentElement.id === id) return documentElement;
      return documentElement.querySelector('#' + id);
    },
    querySelector: (sel) => documentElement.querySelector(sel),
    querySelectorAll: (sel) => documentElement.querySelectorAll(sel),
    addEventListener: (type, fn, useCapture) => {
      documentElement.addEventListener(type, fn, useCapture);
    }
  };

  return { doc, body, documentElement, createEl, MockMutationObserver };
}

function buildLoginFixture(dom, opts = {}) {
  const { body, createEl } = dom;
  const loginCont = createEl('div', { classes: ['login_cont'] });
  const leftPanel = createEl('div', { classes: ['login_cont_left'] });
  leftPanel.appendChild(createEl('p', { textContent: '欢迎来到' }));

  const rightPanel = createEl('div', { classes: ['login_cont_right'] });
  const pUser = createEl('p');
  const userInput = createEl('input', { id: 'userNumberId', type: 'text' });
  pUser.appendChild(userInput);

  const pPass = createEl('p');
  const passInput = createEl('input', { id: 'userPasswordId', type: 'password' });
  pPass.appendChild(passInput);

  const pComp = createEl('p');
  const compSelect = createEl('select', { id: 'userCompanyId' });
  compSelect.appendChild(createEl('option', { value: '', textContent: '选择公司' }));
  if (!opts.deferCompanyOptions) {
    compSelect.appendChild(createEl('option', { value: '1186', textContent: '北京' }));
    compSelect.appendChild(createEl('option', { value: '0986', textContent: '上海' }));
  }
  pComp.appendChild(compSelect);

  const pCaptcha = createEl('p', { style: { height: '45px' } });
  const verBtn = createEl('button', {
    id: 'login_vercode',
    classes: ['login_vercode'],
    style: { display: opts.captchaShown ? 'inline-block' : 'none' }
  });
  const verInput = createEl('input', {
    id: 'verificationCode',
    type: 'text',
    style: { display: opts.captchaShown ? '' : 'none' },
    attributes: { style: opts.captchaShown ? 'width: 50%;' : 'display: none;' }
  });
  pCaptcha.appendChild(verBtn);
  pCaptcha.appendChild(verInput);

  rightPanel.appendChild(pUser);
  rightPanel.appendChild(pPass);
  rightPanel.appendChild(pComp);
  rightPanel.appendChild(pCaptcha);

  const contBox = createEl('div', { classes: ['login_cont_box'] });
  const loginBtn = createEl('div', { classes: ['login_btn'] });
  const staffBtn = createEl('div', { classes: ['staffLogin'] });
  contBox.appendChild(loginBtn);
  contBox.appendChild(staffBtn);

  loginCont.appendChild(leftPanel);
  loginCont.appendChild(rightPanel);
  loginCont.appendChild(contBox);
  body.appendChild(loginCont);

  return {
    userInput,
    passInput,
    compSelect,
    loginBtn,
    staffBtn,
    rightPanel,
    pCaptcha,
    verBtn,
    verInput
  };
}

function withSandbox(fn) {
  const orig = {
    document: global.document,
    window: global.window,
    chrome: global.chrome,
    localStorage: global.localStorage,
    sessionStorage: global.sessionStorage,
    MutationObserver: global.MutationObserver,
    Event: global.Event,
    WonderSIS: global.WonderSIS
  };

  const mockChrome = createMockChromeStorage();
  const mockLocal = createMemoryWebStorage();
  const mockSession = createMemoryWebStorage();
  const dom = createInteractiveDom();
  const toasts = [];

  const mockSettingsApi = {
    showToast: (msg, type) => toasts.push({ msg, type }),
    saveSettings: (patch) => Promise.resolve(Object.assign({ enabled: true, loginEnhance: true, autoRelogin: true }, patch))
  };

  global.document = dom.doc;
  global.window = {
    location: { origin: 'https://m.aia.com.cn', pathname: '/NewSIS/SIS/web/login/login.html' }
  };
  global.chrome = mockChrome;
  global.localStorage = mockLocal;
  global.sessionStorage = mockSession;
  global.MutationObserver = dom.MockMutationObserver;
  global.Event = function MockEvent(type, opts) {
    return { type, bubbles: Boolean(opts && opts.bubbles) };
  };
  global.WonderSIS = Object.assign({}, orig.WonderSIS || {}, {
    Settings: mockSettingsApi
  });

  return Promise.resolve()
    .then(() => fn({ dom, mockChrome, mockLocal, mockSession, toasts, mockSettingsApi }))
    .finally(() => {
      LoginEnhancer.cancelPendingAutoLogin({ silent: true });
      global.document = orig.document;
      global.window = orig.window;
      global.chrome = orig.chrome;
      global.localStorage = orig.localStorage;
      global.sessionStorage = orig.sessionStorage;
      global.MutationObserver = orig.MutationObserver;
      global.Event = orig.Event;
      global.WonderSIS = orig.WonderSIS;
    });
}

test('AES-GCM credential encryption round-trip keeps plaintext out of chrome.storage and localStorage', async () => {
  await withSandbox(async ({ mockChrome, mockLocal }) => {
    const secret = 'P@ssw0rd!中文#2026';
    const record = await LoginEnhancer.saveCredentials({
      company: '0986',
      username: '000123456',
      password: secret
    });

    assert.equal(record.passwordCipher.alg, 'AES-GCM');
    assert.ok(record.passwordCipher.iv);
    assert.ok(record.passwordCipher.data);

    const rawStored = JSON.stringify(mockChrome._store);
    assert.equal(rawStored.includes(secret), false, 'plaintext password must never appear in chrome.storage.local');
    assert.equal(JSON.stringify(mockLocal._dump()).includes(secret), false, 'plaintext password must never appear in localStorage');

    const loaded = await LoginEnhancer.loadCredentials();
    assert.equal(loaded.company, '0986');
    assert.equal(loaded.username, '000123456');
    assert.equal(loaded.password, secret);

    await LoginEnhancer.clearCredentials();
    assert.equal(mockChrome._store[LoginEnhancer._constants.CREDS_STORAGE_KEY], undefined);
    assert.equal(mockChrome._store[LoginEnhancer._constants.VAULT_KEY_STORAGE_KEY], undefined);
    assert.equal(mockChrome._store[LoginEnhancer._constants.RUNTIME_STORAGE_KEY], undefined);
  });
});

test('loadCredentials falls back seamlessly to legacy ws_login_prefs when no encrypted record exists', async () => {
  await withSandbox(async ({ mockLocal }) => {
    mockLocal.setItem(LoginEnhancer._constants.PREFS_KEY, JSON.stringify({
      remember: true,
      company: '1186',
      username: '000999888'
    }));

    const loaded = await LoginEnhancer.loadCredentials();
    assert.equal(loaded.company, '1186');
    assert.equal(loaded.username, '000999888');
    assert.equal(loaded.password, '');
  });
});

test('evaluateAutoLoginGuard enforces all safety guards in priority order', async () => {
  const fp = await LoginEnhancer.computeCredentialFingerprint('0986', '000123456', 'secret');
  const otherFp = await LoginEnhancer.computeCredentialFingerprint('0986', '000123456', 'new-secret');
  const baseCtx = {
    settings: { enabled: true, loginEnhance: true, autoRelogin: true },
    remember: true,
    creds: { company: '0986', username: '000123456', password: 'secret' },
    fingerprint: fp,
    runtime: {},
    hasCompanyOption: true,
    captchaRequired: false,
    isSessionTimeout: false,
    now: 100000
  };

  // Direct allow & session timeout allow
  const okDirect = LoginEnhancer.evaluateAutoLoginGuard(baseCtx);
  assert.equal(okDirect.allow, true);
  assert.equal(okDirect.reason, 'ok');
  assert.match(okDirect.message, /即将自动登录/);

  const okTimeout = LoginEnhancer.evaluateAutoLoginGuard({ ...baseCtx, isSessionTimeout: true });
  assert.equal(okTimeout.allow, true);
  assert.match(okTimeout.message, /登录已超时/);

  // Disabled cases
  assert.equal(LoginEnhancer.evaluateAutoLoginGuard({ ...baseCtx, settings: null }).reason, 'disabled');
  assert.equal(LoginEnhancer.evaluateAutoLoginGuard({ ...baseCtx, settings: { ...baseCtx.settings, enabled: false } }).reason, 'disabled');
  assert.equal(LoginEnhancer.evaluateAutoLoginGuard({ ...baseCtx, settings: { ...baseCtx.settings, loginEnhance: false } }).reason, 'disabled');
  assert.equal(LoginEnhancer.evaluateAutoLoginGuard({ ...baseCtx, settings: { ...baseCtx.settings, autoRelogin: false } }).reason, 'disabled');
  assert.equal(LoginEnhancer.evaluateAutoLoginGuard({ ...baseCtx, remember: false }).reason, 'disabled');

  // Incomplete credentials
  assert.equal(LoginEnhancer.evaluateAutoLoginGuard({ ...baseCtx, creds: { company: '0986', username: '000123456', password: '' } }).reason, 'incomplete_credentials');

  // Captcha required
  assert.equal(LoginEnhancer.evaluateAutoLoginGuard({ ...baseCtx, captchaRequired: true }).reason, 'captcha_required');

  // Manual logout
  assert.equal(LoginEnhancer.evaluateAutoLoginGuard({ ...baseCtx, runtime: { manualLogout: true } }).reason, 'manual_logout');

  // Missing company option
  assert.equal(LoginEnhancer.evaluateAutoLoginGuard({ ...baseCtx, hasCompanyOption: false }).reason, 'missing_company_option');

  // Failed credentials matching fingerprint vs changed password
  const failedRes = LoginEnhancer.evaluateAutoLoginGuard({
    ...baseCtx,
    runtime: { failedFingerprint: fp, lastError: '密码错误' }
  });
  assert.equal(failedRes.allow, false);
  assert.equal(failedRes.reason, 'failed_credentials');
  assert.match(failedRes.message, /密码错误/);

  const changedPassRes = LoginEnhancer.evaluateAutoLoginGuard({
    ...baseCtx,
    fingerprint: otherFp,
    runtime: { failedFingerprint: fp, lastError: '密码错误' }
  });
  assert.equal(changedPassRes.allow, true);

  // Cooldown (15s)
  assert.equal(LoginEnhancer.evaluateAutoLoginGuard({
    ...baseCtx,
    runtime: { lastAutoAttemptAt: 90000 }
  }).reason, 'cooldown');
  assert.equal(LoginEnhancer.evaluateAutoLoginGuard({
    ...baseCtx,
    runtime: { lastAutoAttemptAt: 85000 }
  }).allow, true);

  // Rolling rate limit (2 attempts in 60s)
  assert.equal(LoginEnhancer.evaluateAutoLoginGuard({
    ...baseCtx,
    runtime: { lastAutoAttemptAt: 70000, recentAutoAttempts: [50000, 70000] }
  }).reason, 'rate_limited');
  assert.equal(LoginEnhancer.evaluateAutoLoginGuard({
    ...baseCtx,
    runtime: { lastAutoAttemptAt: 70000, recentAutoAttempts: [10000, 70000] }
  }).allow, true);
});

test('LoginEnhancer.init waits for async company options, fills credentials, and triggers auto-login', async () => {
  await withSandbox(async ({ dom, mockLocal }) => {
    mockLocal.setItem(LoginEnhancer._constants.PREFS_KEY, JSON.stringify({
      remember: true,
      company: '0986',
      username: '000123456'
    }));
    await LoginEnhancer.saveCredentials({
      company: '0986',
      username: '000123456',
      password: 'mySecretPassword'
    });

    const ui = buildLoginFixture(dom, { deferCompanyOptions: true });
    let loginClicks = 0;
    ui.loginBtn.addEventListener('click', () => {
      loginClicks++;
    });

    LoginEnhancer.init({ enabled: true, loginEnhance: true, autoRelogin: true });

    // Simulate AIA async getCo populating options and briefly overwriting userNumberId
    await waitMs(40);
    ui.compSelect.appendChild(dom.createEl('option', { value: '1186', textContent: '北京' }));
    ui.compSelect.appendChild(dom.createEl('option', { value: '0986', textContent: '上海' }));
    ui.userInput.value = '';

    await waitMs(120);
    assert.equal(ui.compSelect.value, '0986');
    assert.equal(ui.userInput.value, '000123456');
    assert.equal(ui.passInput.value, 'mySecretPassword');
    assert.equal(loginClicks, 0, 'should wait for AUTO_LOGIN_DELAY_MS before clicking');

    const statusBox = dom.doc.getElementById('wsAutoLoginStatus');
    assert.equal(statusBox.classList.contains('ws-login-status-pending'), true);

    await waitMs(860);
    assert.equal(loginClicks, 1, 'should auto-click login button after countdown');
    assert.equal(statusBox.classList.contains('ws-login-status-working'), true);

    const runtime = await LoginEnhancer.loadRuntimeState();
    assert.ok(runtime.lastAutoAttemptAt > 0);
    assert.equal(runtime.recentAutoAttempts.length, 1);
    assert.ok(runtime.autoLoginPendingAt > 0);
  });
});

test('Auto-login failure prompt (#e_ui_prompt) locks failedFingerprint and reveals captcha if requested', async () => {
  await withSandbox(async ({ dom, mockLocal }) => {
    mockLocal.setItem(LoginEnhancer._constants.PREFS_KEY, JSON.stringify({
      remember: true,
      company: '0986',
      username: '000123456'
    }));
    await LoginEnhancer.saveCredentials({
      company: '0986',
      username: '000123456',
      password: 'wrongPassword'
    });

    const ui = buildLoginFixture(dom);
    ui.loginBtn.addEventListener('click', () => {
      const prompt = dom.createEl('div', { id: 'e_ui_prompt', textContent: '用户名或密码错误' });
      dom.body.appendChild(prompt);
    });

    LoginEnhancer.init({ enabled: true, loginEnhance: true, autoRelogin: true });
    await waitMs(950);

    const fp = await LoginEnhancer.computeCredentialFingerprint('0986', '000123456', 'wrongPassword');
    const runtime = await LoginEnhancer.loadRuntimeState();
    assert.equal(runtime.failedFingerprint, fp);
    assert.equal(runtime.lastError, '用户名或密码错误');

    const statusBox = dom.doc.getElementById('wsAutoLoginStatus');
    assert.equal(statusBox.classList.contains('ws-login-status-error'), true);
  });

  // Captcha message in #e_ui_prompt reveals captcha controls
  await withSandbox(async ({ dom, mockLocal }) => {
    mockLocal.setItem(LoginEnhancer._constants.PREFS_KEY, JSON.stringify({
      remember: true,
      company: '0986',
      username: '000123456'
    }));
    await LoginEnhancer.saveCredentials({
      company: '0986',
      username: '000123456',
      password: 'myPassword'
    });

    const ui = buildLoginFixture(dom);
    ui.loginBtn.addEventListener('click', () => {
      const prompt = dom.createEl('div', { id: 'e_ui_prompt', textContent: '请输入短信验证码' });
      dom.body.appendChild(prompt);
    });

    LoginEnhancer.init({ enabled: true, loginEnhance: true, autoRelogin: true });
    await waitMs(950);

    assert.equal(ui.rightPanel.classList.contains('ws-captcha-required'), true);
    assert.equal(ui.pCaptcha.classList.contains('ws-captcha-row'), true);
    assert.equal(ui.verInput.classList.contains('ws-hidden'), false);
    assert.equal(ui.verBtn.classList.contains('ws-hidden'), false);
    assert.equal(ui.verBtn.style.display, 'inline-block');
  });
});

test('User interaction, cancel button, unchecking remember, and idempotent re-init cancel auto-login cleanly', async () => {
  // 1. Clicking 取消 aborts pending auto-login
  await withSandbox(async ({ dom, mockLocal }) => {
    mockLocal.setItem(LoginEnhancer._constants.PREFS_KEY, JSON.stringify({
      remember: true,
      company: '0986',
      username: '000123456'
    }));
    await LoginEnhancer.saveCredentials({
      company: '0986',
      username: '000123456',
      password: 'mySecretPassword'
    });

    const ui = buildLoginFixture(dom);
    let clicks = 0;
    ui.loginBtn.addEventListener('click', () => clicks++);

    LoginEnhancer.init({ enabled: true, loginEnhance: true, autoRelogin: true });
    await waitMs(80);

    const cancelBtn = dom.doc.querySelector('.ws-login-status-btn');
    assert.equal(cancelBtn.textContent, '取消');
    cancelBtn.click();

    await waitMs(900);
    assert.equal(clicks, 0);
    assert.equal(dom.doc.getElementById('wsAutoLoginStatus').classList.contains('ws-login-status-warn'), true);
  });

  // 2. Unchecking #wsRememberLoginCb clears credentials and disables #wsAutoLoginCb
  await withSandbox(async ({ dom, mockLocal, mockChrome }) => {
    mockLocal.setItem(LoginEnhancer._constants.PREFS_KEY, JSON.stringify({
      remember: true,
      company: '0986',
      username: '000123456'
    }));
    await LoginEnhancer.saveCredentials({
      company: '0986',
      username: '000123456',
      password: 'mySecretPassword'
    });

    const ui = buildLoginFixture(dom);
    LoginEnhancer.init({ enabled: true, loginEnhance: true, autoRelogin: true });
    await waitMs(80);

    const rememberCb = dom.doc.getElementById('wsRememberLoginCb');
    const autoCb = dom.doc.getElementById('wsAutoLoginCb');
    assert.equal(rememberCb.checked, true);
    assert.equal(autoCb.checked, true);

    rememberCb.click();
    await waitMs(40);

    assert.equal(rememberCb.checked, false);
    assert.equal(autoCb.disabled, true);
    assert.equal(ui.passInput.value, '');
    assert.equal(mockChrome._store[LoginEnhancer._constants.CREDS_STORAGE_KEY], undefined);
  });

  // 3. Idempotent re-init disables countdown when autoRelogin toggled off
  await withSandbox(async ({ dom, mockLocal }) => {
    mockLocal.setItem(LoginEnhancer._constants.PREFS_KEY, JSON.stringify({
      remember: true,
      company: '0986',
      username: '000123456'
    }));
    await LoginEnhancer.saveCredentials({
      company: '0986',
      username: '000123456',
      password: 'mySecretPassword'
    });

    const ui = buildLoginFixture(dom);
    let clicks = 0;
    ui.loginBtn.addEventListener('click', () => clicks++);

    LoginEnhancer.init({ enabled: true, loginEnhance: true, autoRelogin: true });
    await waitMs(80);

    // Re-invoke with autoRelogin: false
    LoginEnhancer.init({ enabled: true, loginEnhance: true, autoRelogin: false });
    await waitMs(900);

    assert.equal(clicks, 0);
    assert.equal(dom.doc.getElementById('wsAutoLoginCb').checked, false);
  });
});

test('initSessionMonitor tracks manual logout and post-relogin success while preserving loop-protection timestamps', async () => {
  await withSandbox(async ({ dom, mockLocal, mockSession, toasts }) => {
    dom.documentElement.dataset.wsPage = 'home';
    mockLocal.setItem('ACCESS_TOKEN', 'tok_abc123');

    const now = Date.now();
    await LoginEnhancer.saveRuntimeState({
      failedFingerprint: 'old_bad_fp',
      lastError: 'old error',
      failedAt: now - 5000,
      lastAutoAttemptAt: now - 1000,
      recentAutoAttempts: [now - 1000],
      manualLogout: false,
      autoLoginPendingAt: now - 500
    });

    LoginEnhancer.initSessionMonitor('home', { enabled: true, loginEnhance: true });
    await waitMs(40);

    // Toast displayed & failure cleared, while lastAutoAttemptAt & recentAutoAttempts preserved
    assert.ok(toasts.some((t) => t.msg.includes('自动重新登录') && t.type === 'success'));
    const afterHome = await LoginEnhancer.loadRuntimeState();
    assert.equal(afterHome.failedFingerprint, '');
    assert.equal(afterHome.autoLoginPendingAt, 0);
    assert.ok(afterHome.lastAutoAttemptAt > 0, 'cooldown timestamp must be preserved across home load');
    assert.equal(afterHome.recentAutoAttempts.length, 1, 'rate-limit timestamps must be preserved across home load');

    // Simulate user clicking #cancelAction and confirming .layui-layer-btn1
    const cancelAction = dom.createEl('a', { id: 'cancelAction', textContent: '注销' });
    const layer = dom.createEl('div', { classes: ['layui-layer'], textContent: '是否确定注销？' });
    const confirmBtn = dom.createEl('a', { classes: ['layui-layer-btn1'], textContent: '确认' });
    layer.appendChild(confirmBtn);
    dom.body.appendChild(cancelAction);
    dom.body.appendChild(layer);

    cancelAction.click();
    confirmBtn.click();
    await waitMs(40);

    assert.ok(mockSession.getItem(LoginEnhancer._constants.SESSION_LOGOUT_KEY));
    const afterLogout = await LoginEnhancer.loadRuntimeState();
    assert.equal(afterLogout.manualLogout, true);
  });
});

test('Manual logout blocks next auto-login until user manually submits login form', async () => {
  await withSandbox(async ({ dom, mockLocal }) => {
    mockLocal.setItem(LoginEnhancer._constants.PREFS_KEY, JSON.stringify({
      remember: true,
      company: '0986',
      username: '000123456'
    }));
    await LoginEnhancer.saveCredentials({
      company: '0986',
      username: '000123456',
      password: 'oldPassword'
    });
    await LoginEnhancer.saveRuntimeState({
      manualLogout: true,
      manualLogoutAt: Date.now(),
      failedFingerprint: 'stale_fp',
      lastError: 'stale'
    });

    const ui = buildLoginFixture(dom);
    let clicks = 0;
    ui.loginBtn.addEventListener('click', () => clicks++);

    LoginEnhancer.init({ enabled: true, loginEnhance: true, autoRelogin: true });
    await waitMs(900);

    // Must not auto-click due to manualLogout, and should render warn status with 立即登录 button
    assert.equal(clicks, 0);
    const statusBox = dom.doc.getElementById('wsAutoLoginStatus');
    const retryBtn = dom.doc.querySelector('.ws-login-status-btn');
    assert.equal(statusBox.classList.contains('ws-login-status-warn'), true);
    assert.equal(retryBtn.textContent, '立即登录');

    // User enters updated password and clicks login manually
    ui.passInput.value = 'newManualPassword!';
    ui.loginBtn.click();
    await waitMs(60);

    assert.equal(clicks, 1);
    const saved = await LoginEnhancer.loadCredentials();
    assert.equal(saved.password, 'newManualPassword!');
    const runtime = await LoginEnhancer.loadRuntimeState();
    assert.equal(runtime.manualLogout, false);
    assert.equal(runtime.failedFingerprint, '');
  });
});

test('Extension version and autoRelogin defaults are consistent across manifest, popup, and scripts', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const popupHtml = fs.readFileSync(path.join(ROOT, 'popup/popup.html'), 'utf8');
  const popupJs = fs.readFileSync(path.join(ROOT, 'popup/popup.js'), 'utf8');
  const earlyInitJs = fs.readFileSync(path.join(ROOT, 'src/content/early-init.js'), 'utf8');

  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.ok(popupHtml.includes('>v' + manifest.version + '<'), 'popup.html versionPill must match manifest.json v' + manifest.version);
  assert.ok(popupHtml.includes('id="opt-autoRelogin"'));
  assert.ok(popupHtml.includes('id="clearSavedCredsBtn"'));
  assert.equal(Settings.DEFAULT_SETTINGS.autoRelogin, true);
  assert.ok(popupJs.includes('autoRelogin: true'));
  assert.ok(earlyInitJs.includes('autoRelogin: true'));

  // Verify ServiceWorker also includes autoRelogin in source
  const swSrc = fs.readFileSync(path.join(ROOT, 'src/background/service-worker.js'), 'utf8');
  assert.ok(swSrc.includes('autoRelogin: true'));
  assert.ok(ServiceWorker);
});

test('Login defaults to 北京 on first visit and remembers last selected city even without remember password', async () => {
  // 1. First visit with async options: selects 北京 by default even when 上海 appears first
  await withSandbox(async ({ dom, mockLocal }) => {
    const ui = buildLoginFixture(dom, { deferCompanyOptions: true });
    LoginEnhancer.init({ enabled: true, loginEnhance: true, autoRelogin: true });

    setTimeout(() => {
      ui.compSelect.appendChild(dom.createEl('option', { value: '0986', textContent: '上海' }));
      ui.compSelect.appendChild(dom.createEl('option', { value: '1186', textContent: '北京' }));
      ui.compSelect.appendChild(dom.createEl('option', { value: '0982', textContent: '广东' }));
    }, 30);

    await waitMs(180);
    assert.equal(ui.compSelect.value, '1186', 'first visit must default to 北京');

    // User manually selects 上海
    ui.compSelect.value = '0986';
    ui.compSelect.dispatchEvent({ type: 'change', target: ui.compSelect });
    assert.equal(mockLocal.getItem('ws_login_last_city'), '0986', 'manual city change must persist last city');
  });

  // 2. Next visit with remember=false still restores last selected city (0986)
  await withSandbox(async ({ dom, mockLocal }) => {
    mockLocal.setItem(LoginEnhancer._constants.PREFS_KEY, JSON.stringify({
      remember: false,
      company: '',
      username: ''
    }));
    mockLocal.setItem('ws_login_last_city', '0986');
    const ui = buildLoginFixture(dom, { deferCompanyOptions: true });
    LoginEnhancer.init({ enabled: true, loginEnhance: true, autoRelogin: true });

    setTimeout(() => {
      ui.compSelect.appendChild(dom.createEl('option', { value: '1186', textContent: '北京' }));
      ui.compSelect.appendChild(dom.createEl('option', { value: '0986', textContent: '上海' }));
    }, 30);

    await waitMs(180);
    assert.equal(ui.compSelect.value, '0986', 'subsequent visit must restore last selected city');
  });
});
