(function (root) {
  'use strict';

  var PREFS_KEY = 'ws_login_prefs';
  var LAST_CITY_KEY = 'ws_login_last_city';
  var DEFAULT_CITY_KEYWORD = '北京';
  var CREDS_STORAGE_KEY = 'ws_login_credentials_v1';
  var VAULT_KEY_STORAGE_KEY = 'ws_login_vault_key_v1';
  var RUNTIME_STORAGE_KEY = 'ws_login_runtime_v1';
  var SESSION_LOGOUT_KEY = 'ws_manual_logout_ts';

  var AUTO_LOGIN_DELAY_MS = 800;
  var COOLDOWN_MS = 15000;
  var RATE_WINDOW_MS = 60000;
  var MAX_ATTEMPTS_PER_WINDOW = 2;
  var FAILURE_TIMEOUT_MS = 10000;
  var COMPANY_WAIT_TIMEOUT_MS = 10000;
  var LOGOUT_CONFIRM_WINDOW_MS = 60000;
  var PENDING_TOAST_WINDOW_MS = 30000;

  var memoryFallbackStore = Object.create(null);

  var activeState = {
    countdownTimer: null,
    optionObserver: null,
    optionSettleTimer: null,
    optionTimeoutTimer: null,
    failureObserver: null,
    failureTimeoutTimer: null,
    captchaObserver: null,
    inFlight: false,
    programmaticClick: false,
    programmaticFill: false,
    userEdited: false,
    autoFilledPass: '',
    lastSubmitCaptureAt: 0,
    storageListenerBound: false
  };

  function getSettingsApi() {
    return root && root.WonderSIS && root.WonderSIS.Settings
      ? root.WonderSIS.Settings
      : null;
  }

  function getChromeStorageLocal() {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        return chrome.storage.local;
      }
    } catch (e) {
      // ignore
    }
    return null;
  }

  function getSessionStorageSafe() {
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage) {
        return sessionStorage;
      }
    } catch (e) {
      // ignore
    }
    return null;
  }

  function getLocalStorageSafe() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        return localStorage;
      }
    } catch (e) {
      // ignore
    }
    return null;
  }

  function getCryptoSafe() {
    try {
      if (typeof crypto !== 'undefined' && crypto) {
        return crypto;
      }
    } catch (e) {
      // ignore
    }
    return null;
  }

  function kvGet(key) {
    var chromeLocal = getChromeStorageLocal();
    if (chromeLocal) {
      return new Promise(function (resolve) {
        try {
          chromeLocal.get(key, function (res) {
            try {
              if (typeof chrome !== 'undefined' && chrome.runtime) {
                void chrome.runtime.lastError;
              }
            } catch (e) {
              // ignore
            }
            resolve(res && res[key] !== undefined ? res[key] : null);
          });
        } catch (err) {
          resolve(null);
        }
      });
    }

    var sess = getSessionStorageSafe();
    if (sess) {
      try {
        var raw = sess.getItem(key);
        return Promise.resolve(raw !== null ? JSON.parse(raw) : null);
      } catch (e) {
        return Promise.resolve(null);
      }
    }

    return Promise.resolve(
      Object.prototype.hasOwnProperty.call(memoryFallbackStore, key)
        ? memoryFallbackStore[key]
        : null
    );
  }

  function kvSet(key, val) {
    var chromeLocal = getChromeStorageLocal();
    if (chromeLocal) {
      return new Promise(function (resolve) {
        try {
          var payload = {};
          payload[key] = val;
          chromeLocal.set(payload, function () {
            try {
              if (typeof chrome !== 'undefined' && chrome.runtime) {
                void chrome.runtime.lastError;
              }
            } catch (e) {
              // ignore
            }
            resolve();
          });
        } catch (err) {
          resolve();
        }
      });
    }

    var sess = getSessionStorageSafe();
    if (sess) {
      try {
        sess.setItem(key, JSON.stringify(val));
      } catch (e) {
        // ignore
      }
      return Promise.resolve();
    }

    memoryFallbackStore[key] = val;
    return Promise.resolve();
  }

  function kvRemove(keys) {
    var keyList = Array.isArray(keys) ? keys : [keys];
    var chromeLocal = getChromeStorageLocal();
    if (chromeLocal) {
      return new Promise(function (resolve) {
        try {
          chromeLocal.remove(keyList, function () {
            try {
              if (typeof chrome !== 'undefined' && chrome.runtime) {
                void chrome.runtime.lastError;
              }
            } catch (e) {
              // ignore
            }
            resolve();
          });
        } catch (err) {
          resolve();
        }
      });
    }

    var sess = getSessionStorageSafe();
    if (sess) {
      keyList.forEach(function (k) {
        try {
          sess.removeItem(k);
        } catch (e) {
          // ignore
        }
      });
      return Promise.resolve();
    }

    keyList.forEach(function (k) {
      delete memoryFallbackStore[k];
    });
    return Promise.resolve();
  }

  function utf8Encode(str) {
    var text = String(str || '');
    if (typeof TextEncoder === 'function') {
      return new TextEncoder().encode(text);
    }
    var utf8 = unescape(encodeURIComponent(text));
    var out = new Uint8Array(utf8.length);
    for (var i = 0; i < utf8.length; i++) {
      out[i] = utf8.charCodeAt(i);
    }
    return out;
  }

  function utf8Decode(bytes) {
    if (!bytes || !bytes.length) return '';
    if (typeof TextDecoder === 'function') {
      return new TextDecoder().decode(bytes);
    }
    var bin = '';
    for (var i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return decodeURIComponent(escape(bin));
  }

  function bytesToBase64(bytes) {
    var arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0);
    var chunks = [];
    var chunkSize = 0x8000;
    for (var i = 0; i < arr.length; i += chunkSize) {
      var slice = arr.subarray(i, Math.min(i + chunkSize, arr.length));
      chunks.push(String.fromCharCode.apply(null, slice));
    }
    return btoa(chunks.join(''));
  }

  function base64ToBytes(b64) {
    var bin = atob(String(b64 || ''));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  function bytesToHex(bytes) {
    var arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0);
    var hex = [];
    for (var i = 0; i < arr.length; i++) {
      var h = arr[i].toString(16);
      hex.push(h.length === 1 ? '0' + h : h);
    }
    return hex.join('');
  }

  function fnv1aHex(str) {
    var h1 = 0x811c9dc5;
    var h2 = 0x01000193;
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i);
      h1 ^= code;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= (code + i) & 0xffff;
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    }
    var p1 = ('00000000' + h1.toString(16)).slice(-8);
    var p2 = ('00000000' + h2.toString(16)).slice(-8);
    return p1 + p2;
  }

  function getOrCreateVaultKey(subtle) {
    return kvGet(VAULT_KEY_STORAGE_KEY).then(function (storedJwk) {
      if (storedJwk && typeof storedJwk === 'object' && storedJwk.kty) {
        return subtle.importKey(
          'jwk',
          storedJwk,
          { name: 'AES-GCM' },
          true,
          ['encrypt', 'decrypt']
        ).catch(function () {
          return null;
        });
      }
      return null;
    }).then(function (existingKey) {
      if (existingKey) return existingKey;
      return subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
      ).then(function (newKey) {
        return subtle.exportKey('jwk', newKey).then(function (jwk) {
          return kvSet(VAULT_KEY_STORAGE_KEY, jwk).then(function () {
            return newKey;
          });
        });
      });
    });
  }

  function encryptPassword(password) {
    var text = String(password || '');
    if (!text) return Promise.resolve(null);

    var c = getCryptoSafe();
    var subtle = c && c.subtle;
    if (subtle && typeof c.getRandomValues === 'function') {
      return getOrCreateVaultKey(subtle).then(function (key) {
        var iv = c.getRandomValues(new Uint8Array(12));
        var encoded = utf8Encode(text);
        return subtle.encrypt(
          { name: 'AES-GCM', iv: iv },
          key,
          encoded
        ).then(function (cipherBuf) {
          return {
            alg: 'AES-GCM',
            iv: bytesToBase64(iv),
            data: bytesToBase64(new Uint8Array(cipherBuf))
          };
        });
      }).catch(function () {
        return {
          alg: 'plain-b64',
          data: bytesToBase64(utf8Encode(text))
        };
      });
    }

    return Promise.resolve({
      alg: 'plain-b64',
      data: bytesToBase64(utf8Encode(text))
    });
  }

  function decryptPassword(cipherObj) {
    if (!cipherObj || typeof cipherObj !== 'object' || !cipherObj.data) {
      return Promise.resolve('');
    }
    if (cipherObj.alg === 'plain-b64') {
      try {
        return Promise.resolve(utf8Decode(base64ToBytes(cipherObj.data)));
      } catch (e) {
        return Promise.resolve('');
      }
    }
    if (cipherObj.alg === 'AES-GCM' && cipherObj.iv) {
      var c = getCryptoSafe();
      var subtle = c && c.subtle;
      if (!subtle) return Promise.resolve('');
      return kvGet(VAULT_KEY_STORAGE_KEY).then(function (storedJwk) {
        if (!storedJwk || typeof storedJwk !== 'object') return '';
        return subtle.importKey(
          'jwk',
          storedJwk,
          { name: 'AES-GCM' },
          false,
          ['decrypt']
        ).then(function (key) {
          var iv = base64ToBytes(cipherObj.iv);
          var data = base64ToBytes(cipherObj.data);
          return subtle.decrypt(
            { name: 'AES-GCM', iv: iv },
            key,
            data
          ).then(function (plainBuf) {
            return utf8Decode(new Uint8Array(plainBuf));
          });
        });
      }).catch(function () {
        return '';
      });
    }
    return Promise.resolve('');
  }

  function loadPrefs() {
    var ls = getLocalStorageSafe();
    if (ls) {
      try {
        var raw = ls.getItem(PREFS_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            return {
              remember: parsed.remember !== false,
              company: String(parsed.company || ''),
              username: String(parsed.username || '')
            };
          }
        }
      } catch (e) {
        // ignore
      }
    }
    return { remember: true, company: '', username: '' };
  }

  function savePrefs(prefs) {
    var ls = getLocalStorageSafe();
    if (!ls) return;
    try {
      var safePrefs = {
        remember: Boolean(prefs && prefs.remember !== false),
        company: String((prefs && prefs.company) || ''),
        username: String((prefs && prefs.username) || '')
      };
      ls.setItem(PREFS_KEY, JSON.stringify(safePrefs));
    } catch (e) {
      // ignore
    }
  }

  function saveCredentials(creds) {
    var company = String((creds && creds.company) || '').trim();
    var username = String((creds && creds.username) || '').trim();
    var password = String((creds && creds.password) || '');
    var updatedAt = Date.now();

    return encryptPassword(password).then(function (passwordCipher) {
      var record = {
        version: 1,
        company: company,
        username: username,
        passwordCipher: passwordCipher,
        updatedAt: updatedAt
      };
      return kvSet(CREDS_STORAGE_KEY, record).then(function () {
        return record;
      });
    });
  }

  function loadCredentials() {
    return kvGet(CREDS_STORAGE_KEY).then(function (record) {
      if (record && typeof record === 'object') {
        return decryptPassword(record.passwordCipher).then(function (password) {
          return {
            company: String(record.company || ''),
            username: String(record.username || ''),
            password: password || '',
            updatedAt: Number(record.updatedAt) || 0
          };
        });
      }

      var prefs = loadPrefs();
      if (prefs.remember && (prefs.company || prefs.username)) {
        return {
          company: prefs.company || '',
          username: prefs.username || '',
          password: '',
          updatedAt: 0
        };
      }
      return {
        company: '',
        username: '',
        password: '',
        updatedAt: 0
      };
    });
  }

  function clearCredentials() {
    var sess = getSessionStorageSafe();
    if (sess) {
      try {
        sess.removeItem(SESSION_LOGOUT_KEY);
      } catch (e) {
        // ignore
      }
    }
    return kvRemove([CREDS_STORAGE_KEY, VAULT_KEY_STORAGE_KEY, RUNTIME_STORAGE_KEY]);
  }

  function computeCredentialFingerprint(company, username, password) {
    var comp = String(company || '').trim();
    var user = String(username || '').trim().toUpperCase();
    var pass = String(password || '');
    if (!comp && !user && !pass) {
      return Promise.resolve('');
    }
    var normalized = comp + '\u0000' + user + '\u0000' + pass;
    var c = getCryptoSafe();
    var subtle = c && c.subtle;
    if (subtle && typeof subtle.digest === 'function') {
      return subtle.digest('SHA-256', utf8Encode(normalized)).then(function (hashBuf) {
        return bytesToHex(new Uint8Array(hashBuf));
      }).catch(function () {
        return fnv1aHex(normalized);
      });
    }
    return Promise.resolve(fnv1aHex(normalized));
  }

  function createEmptyRuntimeState() {
    return {
      failedFingerprint: '',
      lastError: '',
      failedAt: 0,
      lastAutoAttemptAt: 0,
      recentAutoAttempts: [],
      manualLogout: false,
      manualLogoutAt: 0,
      autoLoginPendingAt: 0
    };
  }

  function normalizeRuntimeState(raw) {
    var base = createEmptyRuntimeState();
    if (!raw || typeof raw !== 'object') return base;
    base.failedFingerprint = String(raw.failedFingerprint || '');
    base.lastError = String(raw.lastError || '');
    base.failedAt = Number(raw.failedAt) || 0;
    base.lastAutoAttemptAt = Number(raw.lastAutoAttemptAt) || 0;
    base.recentAutoAttempts = Array.isArray(raw.recentAutoAttempts)
      ? raw.recentAutoAttempts.map(Number).filter(function (n) { return Number.isFinite(n) && n > 0; })
      : [];
    base.manualLogout = Boolean(raw.manualLogout);
    base.manualLogoutAt = Number(raw.manualLogoutAt) || 0;
    base.autoLoginPendingAt = Number(raw.autoLoginPendingAt) || 0;
    return base;
  }

  function loadRuntimeState() {
    return kvGet(RUNTIME_STORAGE_KEY).then(function (raw) {
      var state = normalizeRuntimeState(raw);
      var sess = getSessionStorageSafe();
      if (sess) {
        try {
          var tsRaw = sess.getItem(SESSION_LOGOUT_KEY);
          if (tsRaw) {
            var ts = Number(tsRaw);
            if (Number.isFinite(ts) && ts > 0) {
              state.manualLogout = true;
              state.manualLogoutAt = Math.max(state.manualLogoutAt, ts);
            }
          }
        } catch (e) {
          // ignore
        }
      }
      return state;
    });
  }

  function saveRuntimeState(patchOrFn) {
    return loadRuntimeState().then(function (current) {
      var patch = typeof patchOrFn === 'function' ? patchOrFn(current) : (patchOrFn || {});
      var next = normalizeRuntimeState(Object.assign({}, current, patch));

      if (patch && patch.manualLogout === false) {
        var sess = getSessionStorageSafe();
        if (sess) {
          try {
            sess.removeItem(SESSION_LOGOUT_KEY);
          } catch (e) {
            // ignore
          }
        }
      }

      return kvSet(RUNTIME_STORAGE_KEY, next).then(function () {
        return next;
      });
    });
  }

  function clearRuntimeState() {
    var sess = getSessionStorageSafe();
    if (sess) {
      try {
        sess.removeItem(SESSION_LOGOUT_KEY);
      } catch (e) {
        // ignore
      }
    }
    return kvRemove(RUNTIME_STORAGE_KEY);
  }

  function evaluateAutoLoginGuard(ctx) {
    var c = ctx || {};
    var settings = c.settings;
    var remember = Boolean(c.remember);
    var creds = c.creds;
    var fingerprint = String(c.fingerprint || '');
    var runtime = normalizeRuntimeState(c.runtime);
    var hasCompanyOption = Boolean(c.hasCompanyOption);
    var captchaRequired = Boolean(c.captchaRequired);
    var isSessionTimeout = Boolean(c.isSessionTimeout);
    var now = typeof c.now === 'number' ? c.now : Date.now();

    if (!settings || settings.enabled === false || settings.loginEnhance === false || settings.autoRelogin === false || !remember) {
      return { allow: false, reason: 'disabled', message: '', level: 'none' };
    }

    if (!creds || !creds.company || !creds.username || !creds.password) {
      return { allow: false, reason: 'incomplete_credentials', message: '', level: 'none' };
    }

    if (captchaRequired) {
      return {
        allow: false,
        reason: 'captcha_required',
        message: '需要输入验证码，已停止自动登录，请获取验证码后手动登录',
        level: 'warn'
      };
    }

    if (runtime.manualLogout) {
      return {
        allow: false,
        reason: 'manual_logout',
        message: '已主动注销，暂不自动登录，手动登录后将恢复自动登录',
        level: 'warn'
      };
    }

    if (!hasCompanyOption) {
      return {
        allow: false,
        reason: 'missing_company_option',
        message: '未找到已保存的分公司选项，请手动选择后登录',
        level: 'warn'
      };
    }

    if (runtime.failedFingerprint && fingerprint && runtime.failedFingerprint === fingerprint) {
      return {
        allow: false,
        reason: 'failed_credentials',
        message: '上次自动登录失败' + (runtime.lastError ? '（' + runtime.lastError + '）' : '') + '，已暂停自动登录，请核对账号密码后手动登录',
        level: 'error'
      };
    }

    if (runtime.lastAutoAttemptAt > 0 && now >= runtime.lastAutoAttemptAt && (now - runtime.lastAutoAttemptAt) < COOLDOWN_MS) {
      return {
        allow: false,
        reason: 'cooldown',
        message: '短时间内重复返回登录页，已暂停自动登录以防循环，请手动登录',
        level: 'warn'
      };
    }

    var recent = runtime.recentAutoAttempts.filter(function (ts) {
      return ts <= now && (now - ts) < RATE_WINDOW_MS;
    });
    if (recent.length >= MAX_ATTEMPTS_PER_WINDOW) {
      return {
        allow: false,
        reason: 'rate_limited',
        message: '自动登录尝试次数过多，已暂停自动登录，请手动登录',
        level: 'warn'
      };
    }

    return {
      allow: true,
      reason: 'ok',
      message: isSessionTimeout ? '检测到登录已超时，正在尝试自动重新登录…' : '已自动填充保存的账号，即将自动登录…',
      level: 'pending'
    };
  }

  function isRedirectedFromNewSisApp(referrer, currentOrigin) {
    var ref = String(referrer !== undefined ? referrer : (typeof document !== 'undefined' ? document.referrer : '') || '');
    if (!ref) return false;
    try {
      var u = new URL(ref);
      var origin = String(currentOrigin !== undefined
        ? currentOrigin
        : (typeof window !== 'undefined' && window.location ? window.location.origin : '') || '');
      if (origin && u.origin !== origin) return false;
      var lowerPath = u.pathname.toLowerCase();
      if (lowerPath.indexOf('/newsis/sis/web/') === -1) return false;
      if (lowerPath.indexOf('/login/') !== -1 || lowerPath.endsWith('login.html')) return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadLastCity() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        return String(localStorage.getItem(LAST_CITY_KEY) || '').trim();
      }
    } catch (e) {
      // ignore
    }
    return '';
  }

  function saveLastCity(companyCode) {
    var code = String(companyCode || '').trim();
    if (!code) return;
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(LAST_CITY_KEY, code);
      }
    } catch (e) {
      // ignore
    }
  }

  function hasCompanyOption(compSelect, companyCode) {
    if (!compSelect || !companyCode) return false;
    var options = compSelect.options
      ? Array.prototype.slice.call(compSelect.options)
      : compSelect.querySelectorAll('option');
    for (var i = 0; i < options.length; i++) {
      if (String(options[i].value || '') === String(companyCode)) {
        return true;
      }
    }
    return false;
  }

  function findCompanyOptionByKeyword(compSelect, keyword) {
    if (!compSelect || !keyword) return '';
    var options = compSelect.options
      ? Array.prototype.slice.call(compSelect.options)
      : compSelect.querySelectorAll('option');
    for (var i = 0; i < options.length; i++) {
      var val = String(options[i].value || '').trim();
      var txt = String(options[i].textContent || options[i].label || '').trim();
      if (val && txt.indexOf(keyword) !== -1) {
        return val;
      }
    }
    return '';
  }

  function applyPreferredOrDefaultCity(compSelect, preferredCode) {
    if (!compSelect) return '';
    if (preferredCode && hasCompanyOption(compSelect, preferredCode)) {
      if (String(compSelect.value || '') !== String(preferredCode)) {
        setInputValueProgrammatically(compSelect, preferredCode, 'change');
      }
      return String(preferredCode);
    }
    var defaultCode = findCompanyOptionByKeyword(compSelect, DEFAULT_CITY_KEYWORD);
    if (defaultCode && !String(compSelect.value || '').trim()) {
      setInputValueProgrammatically(compSelect, defaultCode, 'change');
      return defaultCode;
    }
    return '';
  }

  function getOptionCount(compSelect) {
    if (!compSelect) return 0;
    if (compSelect.options && typeof compSelect.options.length === 'number') {
      return compSelect.options.length;
    }
    return compSelect.querySelectorAll('option').length;
  }

  function isCaptchaRequiredInDom() {
    if (typeof document === 'undefined') return false;
    var rightPanel = document.querySelector('.login_cont_right');
    if (rightPanel && rightPanel.classList && rightPanel.classList.contains('ws-captcha-required')) {
      return true;
    }
    var verInput = document.getElementById('verificationCode');
    var verBtn = document.getElementById('login_vercode');
    if (verBtn && verBtn.style && verBtn.style.display && verBtn.style.display !== 'none') {
      return true;
    }
    if (verInput && !verInput.classList.contains('ws-hidden') && verInput.style && verInput.style.display !== 'none') {
      return true;
    }
    return false;
  }

  function revealCaptchaIfRequired() {
    if (typeof document === 'undefined') return;
    var rightPanel = document.querySelector('.login_cont_right');
    var verInput = document.getElementById('verificationCode');
    var verBtn = document.getElementById('login_vercode');

    if (rightPanel && rightPanel.classList) {
      rightPanel.classList.add('ws-captcha-required');
    }

    var pCaptcha = (verInput && verInput.closest('p')) || (verBtn && verBtn.closest('p'));
    if (pCaptcha && pCaptcha.classList) {
      pCaptcha.classList.remove('ws-hidden');
      pCaptcha.classList.add('ws-captcha-row');
    }

    if (verInput) {
      if (verInput.classList) verInput.classList.remove('ws-hidden');
      if (verInput.style) verInput.style.display = '';
    }
    if (verBtn) {
      if (verBtn.classList) verBtn.classList.remove('ws-hidden');
      if (verBtn.style) verBtn.style.display = 'inline-block';
    }
  }

  function makeSvgIcon(kind) {
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('class', 'ws-login-svg');

    var els = [];
    if (kind === 'user') {
      els = [
        ['path', { d: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2' }],
        ['circle', { cx: '12', cy: '7', r: '4' }]
      ];
    } else if (kind === 'lock') {
      els = [
        ['rect', { x: '3', y: '11', width: '18', height: '11', rx: '2', ry: '2' }],
        ['path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }]
      ];
    } else if (kind === 'building') {
      els = [
        ['path', { d: 'M3 21h18' }],
        ['path', { d: 'M5 21V7l8-4v18' }],
        ['path', { d: 'M19 21V11l-6-4' }],
        ['path', { d: 'M9 9h.01' }],
        ['path', { d: 'M9 13h.01' }],
        ['path', { d: 'M9 17h.01' }]
      ];
    } else if (kind === 'eye') {
      els = [
        ['path', { d: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z' }],
        ['circle', { cx: '12', cy: '12', r: '3' }]
      ];
    } else if (kind === 'eye-off') {
      els = [
        ['path', { d: 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94' }],
        ['path', { d: 'M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19' }],
        ['line', { x1: '1', y1: '1', x2: '23', y2: '23' }]
      ];
    }

    els.forEach(function (item) {
      var node = document.createElementNS(svgNS, item[0]);
      Object.keys(item[1]).forEach(function (attr) {
        node.setAttribute(attr, item[1][attr]);
      });
      svg.appendChild(node);
    });
    return svg;
  }

  function enhanceStitchLayout(userInput, passInput, compSelect) {
    var cont = document.querySelector('.login_cont');
    var container = document.querySelector('.login_container');
    var leftPanel = document.querySelector('.login_cont_left');
    var rightPanel = document.querySelector('.login_cont_right');

    // 1. Left editorial brand column enhancements
    if (leftPanel && !leftPanel.querySelector('.ws-login-brand-pill')) {
      var badgeWrap = document.createElement('div');
      badgeWrap.className = 'ws-login-brand-top';
      var pill = document.createElement('span');
      pill.className = 'ws-login-brand-pill';
      pill.textContent = 'AIA CHINA';
      badgeWrap.appendChild(pill);
      leftPanel.insertBefore(badgeWrap, leftPanel.firstChild);

      var midWrap = document.createElement('div');
      midWrap.className = 'ws-login-brand-mid';
      var origPs = Array.prototype.slice.call(leftPanel.querySelectorAll('p'));
      origPs.forEach(function (p) {
        midWrap.appendChild(p);
      });
      var bar = document.createElement('div');
      bar.className = 'ws-login-brand-bar';
      midWrap.appendChild(bar);
      leftPanel.appendChild(midWrap);

      var note = document.createElement('div');
      note.className = 'ws-login-brand-note';
      note.textContent = '以精算严谨与私人银行级体验，为高净值客户提供清晰、权威的保障规划。';
      leftPanel.appendChild(note);
    }

    // 2. Right form header, field labels, icons & password toggle
    if (rightPanel && !rightPanel.querySelector('.ws-login-form-header')) {
      var hdr = document.createElement('div');
      hdr.className = 'ws-login-form-header';
      var h3 = document.createElement('h3');
      h3.textContent = '账号登录';
      var sub = document.createElement('p');
      sub.textContent = '请输入您的顾问工号与密码以进入工作台';
      hdr.appendChild(h3);
      hdr.appendChild(sub);
      rightPanel.insertBefore(hdr, rightPanel.firstChild);

      // Hide non-credential rows (including AIA's 45px spacer & captcha row) and verification controls
      Array.prototype.slice.call(rightPanel.children).forEach(function (child) {
        if (child.tagName === 'P') {
          var hasMainControl = (userInput && child.contains(userInput)) ||
            (passInput && child.contains(passInput)) ||
            (compSelect && child.contains(compSelect));
          if (!hasMainControl) {
            child.classList.add('ws-hidden');
          }
        }
      });
      rightPanel.querySelectorAll('#verificationCode, #login_vercode, .login_vercode').forEach(function (el) {
        el.classList.add('ws-hidden');
        if (el.style) el.style.display = 'none';
      });

      var fields = [
        { el: userInput, label: '用户代码', icon: 'user', rightPad: false },
        { el: passInput, label: '登录密码', icon: 'lock', rightPad: true },
        { el: compSelect, label: '所属分公司', icon: 'building', rightPad: true }
      ];

      fields.forEach(function (f) {
        if (!f.el) return;
        var pWrap = f.el.closest('p');
        if (!pWrap || pWrap.classList.contains('ws-login-input-row')) return;

        pWrap.classList.add('ws-login-input-row');
        if (f.rightPad) pWrap.classList.add('ws-login-has-right');

        var lbl = document.createElement('label');
        lbl.className = 'ws-login-field-label';
        if (f.el.id) lbl.setAttribute('for', f.el.id);
        lbl.textContent = f.label;
        pWrap.parentNode.insertBefore(lbl, pWrap);

        var iconWrap = document.createElement('span');
        iconWrap.className = 'ws-login-field-icon';
        iconWrap.appendChild(makeSvgIcon(f.icon));
        pWrap.insertBefore(iconWrap, pWrap.firstChild);
      });

      // Add password visibility toggle
      var passWrap = passInput && passInput.closest('p');
      if (passWrap && !passWrap.querySelector('.ws-pass-toggle')) {
        var toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'ws-pass-toggle';
        toggleBtn.setAttribute('aria-label', '切换密码可见性');
        toggleBtn.appendChild(makeSvgIcon('eye-off'));
        toggleBtn.addEventListener('click', function () {
          var show = passInput.type === 'password';
          passInput.type = show ? 'text' : 'password';
          toggleBtn.innerHTML = '';
          toggleBtn.appendChild(makeSvgIcon(show ? 'eye' : 'eye-off'));
        });
        passWrap.appendChild(toggleBtn);
      }
    }

    // 3. Relocate AIA's ICP footer div (margin: 55% auto) outside .login_cont
    if (cont && container) {
      var children = Array.prototype.slice.call(cont.children);
      children.forEach(function (ch) {
        if (ch.tagName === 'DIV' &&
            !ch.classList.contains('login_cont_left') &&
            !ch.classList.contains('login_cont_right') &&
            !ch.classList.contains('login_cont_box')) {
          ch.classList.add('ws-login-footer');
          cont.insertAdjacentElement('afterend', ch);
        }
      });
    }
  }

  function renderStatusBanner(level, text, actionLabel, onAction) {
    if (typeof document === 'undefined') return;
    var box = document.getElementById('wsAutoLoginStatus');
    if (!box) return;

    box.classList.remove('ws-hidden', 'ws-login-status-pending', 'ws-login-status-working', 'ws-login-status-warn', 'ws-login-status-error');
    if (!level || level === 'none' || level === 'hidden' || !text) {
      box.classList.add('ws-hidden');
      return;
    }

    box.classList.add('ws-login-status-' + level);
    var textEl = box.querySelector('.ws-login-status-text');
    var btnEl = box.querySelector('.ws-login-status-btn');
    if (textEl) textEl.textContent = text;
    if (btnEl) {
      if (actionLabel && typeof onAction === 'function') {
        btnEl.textContent = actionLabel;
        btnEl.classList.remove('ws-hidden');
        btnEl.onclick = onAction;
      } else {
        btnEl.textContent = '';
        btnEl.classList.add('ws-hidden');
        btnEl.onclick = null;
      }
    }
  }

  function clearCountdownOnly() {
    if (activeState.countdownTimer) {
      clearTimeout(activeState.countdownTimer);
      activeState.countdownTimer = null;
    }
  }

  function disconnectOptionWaiters() {
    if (activeState.optionObserver) {
      try { activeState.optionObserver.disconnect(); } catch (e) { /* ignore */ }
      activeState.optionObserver = null;
    }
    if (activeState.optionSettleTimer) {
      clearTimeout(activeState.optionSettleTimer);
      activeState.optionSettleTimer = null;
    }
    if (activeState.optionTimeoutTimer) {
      clearTimeout(activeState.optionTimeoutTimer);
      activeState.optionTimeoutTimer = null;
    }
  }

  function disconnectFailureObserver() {
    if (activeState.failureObserver) {
      try { activeState.failureObserver.disconnect(); } catch (e) { /* ignore */ }
      activeState.failureObserver = null;
    }
    if (activeState.failureTimeoutTimer) {
      clearTimeout(activeState.failureTimeoutTimer);
      activeState.failureTimeoutTimer = null;
    }
  }

  function disconnectAllObservers() {
    disconnectOptionWaiters();
    disconnectFailureObserver();
    if (activeState.captchaObserver) {
      try { activeState.captchaObserver.disconnect(); } catch (e) { /* ignore */ }
      activeState.captchaObserver = null;
    }
  }

  function cancelPendingAutoLogin(opts) {
    var options = opts || {};
    var hadTimer = Boolean(activeState.countdownTimer);
    clearCountdownOnly();
    disconnectOptionWaiters();
    if (hadTimer || options.forceHide) {
      if (options.message) {
        renderStatusBanner(options.level || 'warn', options.message);
      } else if (!options.silent && hadTimer) {
        renderStatusBanner('warn', '已取消本次自动登录');
      } else {
        renderStatusBanner('none', '');
      }
    }
  }

  function setInputValueProgrammatically(el, value, eventName) {
    if (!el) return;
    activeState.programmaticFill = true;
    try {
      el.value = value;
      if (typeof Event === 'function' && typeof el.dispatchEvent === 'function') {
        el.dispatchEvent(new Event(eventName || 'input', { bubbles: true }));
      }
    } finally {
      activeState.programmaticFill = false;
    }
  }

  function waitForCompanyOption(compSelect, targetCompany, timeoutMs) {
    if (!targetCompany || !compSelect) {
      return Promise.resolve({ ready: false, waited: false });
    }
    if (hasCompanyOption(compSelect, targetCompany)) {
      return Promise.resolve({ ready: true, waited: false });
    }
    if (getOptionCount(compSelect) > 1 || typeof MutationObserver !== 'function') {
      return Promise.resolve({ ready: false, waited: false });
    }

    return new Promise(function (resolve) {
      var settled = false;
      function finish(result) {
        if (settled) return;
        settled = true;
        disconnectOptionWaiters();
        resolve(result);
      }

      activeState.optionObserver = new MutationObserver(function () {
        if (activeState.optionSettleTimer) {
          clearTimeout(activeState.optionSettleTimer);
        }
        activeState.optionSettleTimer = setTimeout(function () {
          finish({ ready: hasCompanyOption(compSelect, targetCompany), waited: true });
        }, 60);
      });

      try {
        activeState.optionObserver.observe(compSelect, { childList: true });
      } catch (e) {
        finish({ ready: hasCompanyOption(compSelect, targetCompany), waited: false });
        return;
      }

      activeState.optionTimeoutTimer = setTimeout(function () {
        finish({ ready: hasCompanyOption(compSelect, targetCompany), waited: true });
      }, typeof timeoutMs === 'number' ? timeoutMs : COMPANY_WAIT_TIMEOUT_MS);
    });
  }

  function waitForAnyCompanyOptions(compSelect, timeoutMs) {
    if (!compSelect) {
      return Promise.resolve({ ready: false, waited: false });
    }
    if (getOptionCount(compSelect) > 1) {
      return Promise.resolve({ ready: true, waited: false });
    }
    if (typeof MutationObserver !== 'function') {
      return Promise.resolve({ ready: false, waited: false });
    }

    return new Promise(function (resolve) {
      var settled = false;
      function finish(result) {
        if (settled) return;
        settled = true;
        disconnectOptionWaiters();
        resolve(result);
      }

      activeState.optionObserver = new MutationObserver(function () {
        if (activeState.optionSettleTimer) {
          clearTimeout(activeState.optionSettleTimer);
        }
        activeState.optionSettleTimer = setTimeout(function () {
          finish({ ready: getOptionCount(compSelect) > 1, waited: true });
        }, 60);
      });

      try {
        activeState.optionObserver.observe(compSelect, { childList: true });
      } catch (e) {
        finish({ ready: getOptionCount(compSelect) > 1, waited: false });
        return;
      }

      activeState.optionTimeoutTimer = setTimeout(function () {
        finish({ ready: getOptionCount(compSelect) > 1, waited: true });
      }, typeof timeoutMs === 'number' ? timeoutMs : COMPANY_WAIT_TIMEOUT_MS);
    });
  }

  function observeLoginFailure(fingerprint, isAutoAttempt) {
    disconnectFailureObserver();
    if (typeof document === 'undefined' || !document.body) return;

    function handlePromptText(rawMsg) {
      var msg = String(rawMsg || '').trim();
      if (!msg) return;
      disconnectFailureObserver();
      activeState.inFlight = false;

      if (/验证码/.test(msg)) {
        revealCaptchaIfRequired();
        saveRuntimeState({ autoLoginPendingAt: 0 });
        renderStatusBanner('warn', '需要输入验证码，已停止自动登录，请获取验证码后手动登录');
        return;
      }

      saveRuntimeState({
        failedFingerprint: fingerprint || '',
        lastError: msg,
        failedAt: Date.now(),
        autoLoginPendingAt: 0
      });

      var bannerMsg = isAutoAttempt
        ? '自动登录失败（' + msg + '），已暂停自动登录，请核对账号密码后手动登录'
        : '登录失败（' + msg + '），已暂停自动登录，请核对账号密码后手动登录';
      renderStatusBanner('error', bannerMsg);
    }

    function checkExistingPrompt() {
      var el = document.getElementById('e_ui_prompt');
      if (el && el.textContent && el.textContent.trim()) {
        handlePromptText(el.textContent);
        return true;
      }
      return false;
    }

    if (checkExistingPrompt()) return;

    if (typeof MutationObserver === 'function') {
      activeState.failureObserver = new MutationObserver(function () {
        checkExistingPrompt();
      });
      try {
        activeState.failureObserver.observe(document.body, {
          childList: true,
          subtree: true,
          characterData: true
        });
      } catch (e) {
        // ignore
      }
    }

    var timeoutMs = isAutoAttempt ? FAILURE_TIMEOUT_MS : 8000;
    activeState.failureTimeoutTimer = setTimeout(function () {
      disconnectFailureObserver();
      if (activeState.inFlight) {
        activeState.inFlight = false;
        saveRuntimeState({ autoLoginPendingAt: 0 });
        if (isAutoAttempt) {
          renderStatusBanner('warn', '自动登录未响应，请手动点击登录');
        }
      }
    }, timeoutMs);
  }

  function observeCaptchaVisibility() {
    if (activeState.captchaObserver) {
      try { activeState.captchaObserver.disconnect(); } catch (e) { /* ignore */ }
      activeState.captchaObserver = null;
    }
    if (typeof document === 'undefined' || typeof MutationObserver !== 'function') return;

    var verInput = document.getElementById('verificationCode');
    var verBtn = document.getElementById('login_vercode');
    if (!verInput && !verBtn) return;

    activeState.captchaObserver = new MutationObserver(function () {
      var btnShown = verBtn && verBtn.style && verBtn.style.display && verBtn.style.display !== 'none';
      var inputShown = verInput && verInput.style && verInput.style.display !== 'none';
      if (btnShown || inputShown) {
        revealCaptchaIfRequired();
        if (activeState.countdownTimer) {
          cancelPendingAutoLogin({
            message: '需要输入验证码，已停止自动登录，请获取验证码后手动登录',
            level: 'warn'
          });
        }
      }
    });

    [verInput, verBtn].forEach(function (el) {
      if (!el) return;
      try {
        activeState.captchaObserver.observe(el, {
          attributes: true,
          attributeFilter: ['style']
        });
      } catch (e) {
        // ignore
      }
    });
  }

  function syncAutoLoginCheckboxState(settings) {
    var rememberCb = document.getElementById('wsRememberLoginCb');
    var autoCb = document.getElementById('wsAutoLoginCb');
    var autoBox = document.getElementById('wsAutoLoginBox');
    if (!autoCb || !rememberCb) return;

    var rememberOn = Boolean(rememberCb.checked);
    autoCb.disabled = !rememberOn;
    autoCb.checked = rememberOn && (!settings || settings.autoRelogin !== false);
    if (autoBox && autoBox.classList) {
      autoBox.classList.toggle('ws-disabled', !rememberOn);
    }
  }

  function ensureOptionsAndStatusDom(compSelect, prefs, settings) {
    var compParent = compSelect.closest('p') || compSelect.parentElement;
    if (!compParent) return;

    if (!document.getElementById('wsLoginOptionsRow')) {
      var row = document.createElement('div');
      row.id = 'wsLoginOptionsRow';
      row.className = 'ws-login-options-row';

      var remLabel = document.createElement('label');
      remLabel.id = 'wsRememberLoginBox';
      remLabel.className = 'ws-login-remember';

      var remCb = document.createElement('input');
      remCb.type = 'checkbox';
      remCb.id = 'wsRememberLoginCb';
      remCb.checked = prefs.remember !== false;

      var remSpan = document.createElement('span');
      remSpan.textContent = '记住账号与密码';

      remLabel.appendChild(remCb);
      remLabel.appendChild(remSpan);

      var autoLabel = document.createElement('label');
      autoLabel.id = 'wsAutoLoginBox';
      autoLabel.className = 'ws-login-remember ws-login-autologin';

      var autoCb = document.createElement('input');
      autoCb.type = 'checkbox';
      autoCb.id = 'wsAutoLoginCb';

      var autoSpan = document.createElement('span');
      autoSpan.textContent = '自动重新登录';

      autoLabel.appendChild(autoCb);
      autoLabel.appendChild(autoSpan);

      row.appendChild(remLabel);
      row.appendChild(autoLabel);
      compParent.insertAdjacentElement('afterend', row);

      var statusEl = document.createElement('div');
      statusEl.id = 'wsAutoLoginStatus';
      statusEl.className = 'ws-login-status ws-hidden';
      statusEl.setAttribute('role', 'status');
      statusEl.setAttribute('aria-live', 'polite');

      var dotEl = document.createElement('span');
      dotEl.className = 'ws-login-status-dot';
      var textEl = document.createElement('span');
      textEl.className = 'ws-login-status-text';
      var actBtn = document.createElement('button');
      actBtn.type = 'button';
      actBtn.className = 'ws-login-status-btn ws-hidden';

      statusEl.appendChild(dotEl);
      statusEl.appendChild(textEl);
      statusEl.appendChild(actBtn);
      row.insertAdjacentElement('afterend', statusEl);
    }

    syncAutoLoginCheckboxState(settings);
  }

  function init(settings) {
    if (typeof document === 'undefined') return;
    var userInput = document.getElementById('userNumberId');
    var passInput = document.getElementById('userPasswordId');
    var compSelect = document.getElementById('userCompanyId');
    var loginBtn = document.querySelector('.login_btn');
    var staffBtn = document.querySelector('.staffLogin');
    if (!userInput || !passInput || !compSelect) return;

    var effectiveSettings = settings || { enabled: true, loginEnhance: true, autoRelogin: true };
    activeState.latestSettings = effectiveSettings;

    // Idempotent re-invocation (e.g. from Settings.onSettingsChange)
    if (userInput.dataset && userInput.dataset.wsLoginBound === '1') {
      syncAutoLoginCheckboxState(effectiveSettings);
      if (effectiveSettings.enabled === false || effectiveSettings.loginEnhance === false || effectiveSettings.autoRelogin === false) {
        cancelPendingAutoLogin();
      }
      return;
    }

    // Fresh page / fresh DOM setup: reset prior active state
    cancelPendingAutoLogin({ silent: true });
    disconnectAllObservers();
    activeState.inFlight = false;
    activeState.programmaticClick = false;
    activeState.programmaticFill = false;
    activeState.userEdited = false;
    activeState.autoFilledPass = '';
    activeState.lastSubmitCaptureAt = 0;

    // Detect if AIA's getVer already revealed captcha before document_idle
    var verInputPre = document.getElementById('verificationCode');
    var verBtnPre = document.getElementById('login_vercode');
    var aiaAlreadyShowedCaptcha = Boolean(
      (verBtnPre && verBtnPre.style && verBtnPre.style.display && verBtnPre.style.display !== 'none') ||
      (verInputPre && verInputPre.style && verInputPre.style.display && verInputPre.style.display !== 'none') ||
      (verInputPre && verInputPre.style && verInputPre.style.display === '' && verInputPre.getAttribute && verInputPre.getAttribute('style') !== null && !/display\s*:\s*none/i.test(verInputPre.getAttribute('style')))
    );

    enhanceStitchLayout(userInput, passInput, compSelect);
    if (aiaAlreadyShowedCaptcha) {
      revealCaptchaIfRequired();
    }

    // Enable native browser password manager autofill
    userInput.setAttribute('autocomplete', 'username');
    userInput.setAttribute('name', 'username');
    passInput.setAttribute('autocomplete', 'current-password');
    passInput.setAttribute('name', 'password');

    var prefs = loadPrefs();
    ensureOptionsAndStatusDom(compSelect, prefs, effectiveSettings);

    var Settings = getSettingsApi();
    var rememberCb = document.getElementById('wsRememberLoginCb');
    var autoCb = document.getElementById('wsAutoLoginCb');

    var persistCurrentPrefs = function () {
      var shouldRemember = rememberCb ? rememberCb.checked : true;
      if (shouldRemember) {
        savePrefs({
          remember: true,
          company: compSelect.value || '',
          username: userInput.value ? userInput.value.trim() : ''
        });
      }
    };

    var triggerLoginAttempt = function (opts) {
      var runOpts = opts || {};
      var companyVal = String(compSelect.value || '').trim();
      var usernameVal = String(userInput.value || '').trim();
      var passwordVal = String(passInput.value || '');

      if (!companyVal || !usernameVal || !passwordVal || !loginBtn) {
        renderStatusBanner('warn', '账号、密码或分公司信息不完整，请手动补全后登录');
        return;
      }
      if (isCaptchaRequiredInDom()) {
        revealCaptchaIfRequired();
        renderStatusBanner('warn', '需要输入验证码，已停止自动登录，请获取验证码后手动登录');
        return;
      }

      var now = Date.now();
      activeState.inFlight = true;
      renderStatusBanner('working', '正在尝试自动登录…');

      computeCredentialFingerprint(companyVal, usernameVal, passwordVal).then(function (fp) {
        return saveRuntimeState(function (cur) {
          var recent = (cur.recentAutoAttempts || []).filter(function (ts) {
            return ts <= now && (now - ts) < RATE_WINDOW_MS;
          });
          recent.push(now);
          return {
            lastAutoAttemptAt: now,
            recentAutoAttempts: recent,
            autoLoginPendingAt: now,
            manualLogout: false
          };
        }).then(function () {
          observeLoginFailure(fp, true);
          activeState.programmaticClick = true;
          try {
            if (typeof loginBtn.click === 'function') {
              loginBtn.click();
            } else if (typeof loginBtn.dispatchEvent === 'function' && typeof Event === 'function') {
              loginBtn.dispatchEvent(new Event('click', { bubbles: true }));
            }
          } finally {
            activeState.programmaticClick = false;
          }
          void runOpts;
        });
      });
    };

    var handleManualSubmitCapture = function () {
      if (activeState.programmaticClick) return;
      var now = Date.now();
      if (now - activeState.lastSubmitCaptureAt < 250) return;
      activeState.lastSubmitCaptureAt = now;

      cancelPendingAutoLogin({ silent: true });

      var companyVal = String(compSelect.value || '').trim();
      var usernameVal = String(userInput.value || '').trim();
      var passwordVal = String(passInput.value || '');
      var shouldRemember = rememberCb ? rememberCb.checked : true;

      if (companyVal) {
        saveLastCity(companyVal);
      }

      if (shouldRemember) {
        savePrefs({
          remember: true,
          company: companyVal,
          username: usernameVal
        });
      }

      if (companyVal && usernameVal && passwordVal) {
        computeCredentialFingerprint(companyVal, usernameVal, passwordVal).then(function (fp) {
          var savePromise = shouldRemember
            ? saveCredentials({ company: companyVal, username: usernameVal, password: passwordVal })
            : Promise.resolve();

          savePromise.then(function () {
            return saveRuntimeState({
              manualLogout: false,
              manualLogoutAt: 0,
              failedFingerprint: '',
              lastError: '',
              failedAt: 0,
              autoLoginPendingAt: 0
            });
          }).then(function () {
            observeLoginFailure(fp, false);
          });
        });
      }
    };

    var handleUserInterruption = function () {
      if (activeState.programmaticFill) return;
      activeState.userEdited = true;
      cancelPendingAutoLogin();
    };

    if (userInput.dataset) userInput.dataset.wsLoginBound = '1';

    userInput.addEventListener('input', handleUserInterruption);
    userInput.addEventListener('focus', function () {
      if (activeState.countdownTimer) cancelPendingAutoLogin();
    });
    passInput.addEventListener('input', handleUserInterruption);
    passInput.addEventListener('focus', function () {
      if (activeState.countdownTimer) cancelPendingAutoLogin();
    });
    compSelect.addEventListener('change', function () {
      if (!activeState.programmaticFill && compSelect.value) {
        saveLastCity(compSelect.value);
      }
      persistCurrentPrefs();
      handleUserInterruption();
    });

    if (rememberCb) {
      rememberCb.addEventListener('change', function () {
        syncAutoLoginCheckboxState(effectiveSettings);
        if (!rememberCb.checked) {
          cancelPendingAutoLogin({ silent: true });
          if (activeState.autoFilledPass && passInput.value === activeState.autoFilledPass) {
            setInputValueProgrammatically(passInput, '', 'input');
          }
          activeState.autoFilledPass = '';
          savePrefs({ remember: false, company: '', username: '' });
          clearCredentials().then(function () {
            if (Settings && Settings.showToast) {
              Settings.showToast('已清除本地保存的账号密码', 'info');
            }
          });
        } else {
          persistCurrentPrefs();
          var cVal = String(compSelect.value || '').trim();
          var uVal = String(userInput.value || '').trim();
          var pVal = String(passInput.value || '');
          if (cVal && uVal && pVal) {
            saveCredentials({ company: cVal, username: uVal, password: pVal });
          }
        }
      });
    }

    if (autoCb) {
      autoCb.addEventListener('change', function () {
        if (Settings && typeof Settings.saveSettings === 'function') {
          Settings.saveSettings({ autoRelogin: autoCb.checked });
        }
        if (!autoCb.checked) {
          cancelPendingAutoLogin({ message: '已关闭自动登录', level: 'warn' });
        }
      });
    }

    if (loginBtn) {
      loginBtn.addEventListener('click', handleManualSubmitCapture, true);
    }

    if (staffBtn) {
      staffBtn.addEventListener('click', function () {
        cancelPendingAutoLogin({ silent: true });
      }, true);
    }

    var handleEnter = function (e) {
      if (e.key === 'Enter' && loginBtn) {
        e.preventDefault();
        handleManualSubmitCapture();
        activeState.programmaticClick = true;
        try {
          loginBtn.click();
        } finally {
          activeState.programmaticClick = false;
        }
      }
    };

    userInput.addEventListener('keydown', handleEnter);
    passInput.addEventListener('keydown', handleEnter);
    compSelect.addEventListener('keydown', handleEnter);

    observeCaptchaVisibility();

    // Listen for credential clearing from extension popup while login page is open
    try {
      if (!activeState.storageListenerBound && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
        activeState.storageListenerBound = true;
        chrome.storage.onChanged.addListener(function (changes, areaName) {
          if (areaName === 'local' && changes && changes[CREDS_STORAGE_KEY] && !changes[CREDS_STORAGE_KEY].newValue) {
            cancelPendingAutoLogin({ silent: true });
            var passEl = document.getElementById('userPasswordId');
            if (passEl && activeState.autoFilledPass && passEl.value === activeState.autoFilledPass) {
              setInputValueProgrammatically(passEl, '', 'input');
            }
            activeState.autoFilledPass = '';
            renderStatusBanner('warn', '已清除本地保存的登录凭据');
          }
        });
      }
    } catch (e) {
      // ignore
    }

    var lastCity = loadLastCity();
    var initialCity = (prefs.remember && prefs.company) ? prefs.company : lastCity;
    applyPreferredOrDefaultCity(compSelect, initialCity);

    // Immediate non-sensitive prefill if remember is on
    if (prefs.remember) {
      if (prefs.username && !userInput.value) {
        setInputValueProgrammatically(userInput, prefs.username, 'input');
      }
    }

    // Load encrypted credentials & runtime guard state, wait for async company options, then evaluate auto-login
    Promise.all([loadCredentials(), loadRuntimeState()]).then(function (results) {
      var creds = results[0];
      var runtime = results[1];

      if (prefs.remember && !activeState.userEdited) {
        if (creds.username && !userInput.value) {
          setInputValueProgrammatically(userInput, creds.username, 'input');
        }
        if (creds.password && !passInput.value) {
          activeState.autoFilledPass = creds.password;
          setInputValueProgrammatically(passInput, creds.password, 'input');
        }
      }

      var rememberedCompany = (prefs.remember && creds.company) ? creds.company : '';
      var preferredCompany = rememberedCompany || loadLastCity() || '';
      var waitPromise = preferredCompany
        ? waitForCompanyOption(compSelect, preferredCompany, COMPANY_WAIT_TIMEOUT_MS)
        : waitForAnyCompanyOptions(compSelect, COMPANY_WAIT_TIMEOUT_MS);

      return waitPromise.then(function (waitRes) {
        var currentRemember = rememberCb ? rememberCb.checked : prefs.remember;
        var currentSettings = activeState.latestSettings || effectiveSettings;

        if (!activeState.userEdited) {
          if (currentRemember && rememberedCompany && hasCompanyOption(compSelect, rememberedCompany)) {
            setInputValueProgrammatically(compSelect, rememberedCompany, 'change');
          } else {
            applyPreferredOrDefaultCity(compSelect, preferredCompany);
          }
        }

        if (currentRemember && !activeState.userEdited) {
          if (creds.username) {
            setInputValueProgrammatically(userInput, creds.username, 'input');
          }
          if (creds.password) {
            activeState.autoFilledPass = creds.password;
            setInputValueProgrammatically(passInput, creds.password, 'input');
          }
        }

        if (Settings && waitRes.ready && rememberedCompany && currentRemember && document.body && !document.body.dataset.wsBranchToast) {
          document.body.dataset.wsBranchToast = '1';
          var selectedOpt = compSelect.options && compSelect.options[compSelect.selectedIndex];
          if (selectedOpt && selectedOpt.value) {
            Settings.showToast('已自动选定分公司：' + selectedOpt.textContent.trim(), 'info');
          }
        }

        return computeCredentialFingerprint(creds.company, creds.username, creds.password).then(function (fp) {
          var captchaReq = isCaptchaRequiredInDom();
          if (captchaReq) revealCaptchaIfRequired();

          var currentAutoEnabled = autoCb ? autoCb.checked : (currentSettings.autoRelogin !== false);
          var guardSettings = Object.assign({}, currentSettings, { autoRelogin: currentAutoEnabled });

          var decision = evaluateAutoLoginGuard({
            settings: guardSettings,
            remember: currentRemember,
            creds: creds,
            fingerprint: fp,
            runtime: runtime,
            hasCompanyOption: waitRes.ready,
            captchaRequired: captchaReq,
            isSessionTimeout: isRedirectedFromNewSisApp(),
            now: Date.now()
          });

          if (!decision.allow) {
            if (decision.reason === 'captcha_required') {
              revealCaptchaIfRequired();
            }
            if (decision.message) {
              var retryReason = decision.reason === 'manual_logout' ||
                decision.reason === 'cooldown' ||
                decision.reason === 'rate_limited';
              if (retryReason && loginBtn) {
                renderStatusBanner(decision.level, decision.message, '立即登录', function () {
                  cancelPendingAutoLogin({ silent: true });
                  triggerLoginAttempt({ manualRetry: true });
                });
              } else {
                renderStatusBanner(decision.level, decision.message);
              }
            }
            return;
          }

          if (activeState.userEdited) {
            return;
          }

          renderStatusBanner('pending', decision.message, '取消', function () {
            cancelPendingAutoLogin();
          });

          activeState.countdownTimer = setTimeout(function () {
            activeState.countdownTimer = null;
            if (activeState.userEdited) return;
            triggerLoginAttempt();
          }, AUTO_LOGIN_DELAY_MS);
        });
      });
    });
  }

  function initSessionMonitor(page, settings) {
    if (typeof document === 'undefined' || !document.documentElement) return;
    if (settings && (settings.enabled === false || settings.loginEnhance === false)) return;
    if (document.documentElement.dataset && document.documentElement.dataset.wsSessionMonitorBound === '1') {
      return;
    }
    if (document.documentElement.dataset) {
      document.documentElement.dataset.wsSessionMonitorBound = '1';
    }

    var ls = getLocalStorageSafe();
    var token = '';
    if (ls) {
      try {
        token = String(ls.getItem('ACCESS_TOKEN') || '').trim();
      } catch (e) {
        token = '';
      }
    }

    // Valid authenticated session on non-login page
    if (token && token !== 'null' && token !== 'undefined') {
      loadRuntimeState().then(function (runtime) {
        var now = Date.now();
        var Settings = getSettingsApi();
        if (runtime.autoLoginPendingAt && (now - runtime.autoLoginPendingAt) < PENDING_TOAST_WINDOW_MS) {
          if (Settings && Settings.showToast) {
            Settings.showToast('WonderSIS 已为您自动重新登录', 'success');
          }
        }
        // Clear failure / manual logout / pending flags, but preserve lastAutoAttemptAt & recentAutoAttempts
        // so immediate home.html -> login.html token rejection bounces are still caught by the loop guard.
        return saveRuntimeState({
          failedFingerprint: '',
          lastError: '',
          failedAt: 0,
          manualLogout: false,
          manualLogoutAt: 0,
          autoLoginPendingAt: 0
        });
      });
    }

    var logoutPromptOpenedAt = 0;

    document.addEventListener('click', function (e) {
      var target = e && e.target;
      if (!target || typeof target.closest !== 'function') return;

      if (target.closest('#cancelAction')) {
        logoutPromptOpenedAt = Date.now();
        return;
      }

      if (target.closest('.layui-layer-btn0')) {
        logoutPromptOpenedAt = 0;
        return;
      }

      var confirmBtn = target.closest('.layui-layer-btn1');
      if (confirmBtn) {
        var now = Date.now();
        var layerEl = confirmBtn.closest('.layui-layer');
        var layerText = layerEl && layerEl.textContent ? layerEl.textContent : '';
        var isLogoutModal = (logoutPromptOpenedAt > 0 && (now - logoutPromptOpenedAt) <= LOGOUT_CONFIRM_WINDOW_MS) ||
          /注销/.test(layerText);

        if (isLogoutModal) {
          logoutPromptOpenedAt = 0;
          var sess = getSessionStorageSafe();
          if (sess) {
            try {
              sess.setItem(SESSION_LOGOUT_KEY, String(now));
            } catch (err) {
              // ignore
            }
          }
          saveRuntimeState({
            manualLogout: true,
            manualLogoutAt: now,
            autoLoginPendingAt: 0
          });
        }
      }
    }, true);

    void page;
  }

  var api = {
    init: init,
    initSessionMonitor: initSessionMonitor,
    cancelPendingAutoLogin: cancelPendingAutoLogin,
    saveCredentials: saveCredentials,
    loadCredentials: loadCredentials,
    clearCredentials: clearCredentials,
    loadRuntimeState: loadRuntimeState,
    saveRuntimeState: saveRuntimeState,
    clearRuntimeState: clearRuntimeState,
    computeCredentialFingerprint: computeCredentialFingerprint,
    evaluateAutoLoginGuard: evaluateAutoLoginGuard,
    _enhanceStitchLayout: enhanceStitchLayout,
    _isRedirectedFromNewSisApp: isRedirectedFromNewSisApp,
    _revealCaptchaIfRequired: revealCaptchaIfRequired,
    _constants: {
      PREFS_KEY: PREFS_KEY,
      CREDS_STORAGE_KEY: CREDS_STORAGE_KEY,
      VAULT_KEY_STORAGE_KEY: VAULT_KEY_STORAGE_KEY,
      RUNTIME_STORAGE_KEY: RUNTIME_STORAGE_KEY,
      SESSION_LOGOUT_KEY: SESSION_LOGOUT_KEY,
      AUTO_LOGIN_DELAY_MS: AUTO_LOGIN_DELAY_MS,
      COOLDOWN_MS: COOLDOWN_MS,
      RATE_WINDOW_MS: RATE_WINDOW_MS,
      MAX_ATTEMPTS_PER_WINDOW: MAX_ATTEMPTS_PER_WINDOW,
      FAILURE_TIMEOUT_MS: FAILURE_TIMEOUT_MS
    }
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.LoginEnhancer = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
