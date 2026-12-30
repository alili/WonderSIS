(function (root) {
  'use strict';

  var PRIVACY_NOTICE_TEXT = '本系统不上传任何客户隐私信息到服务器，所有计算均依赖官方接口和互联网公开信息';
  var DEFAULT_API_BASE = 'https://wonder-sis.defu.wang';
  var SESSION_STORAGE_KEY = 'ws_account_session_v1';
  var PROFILE_CACHE_KEY = 'ws_advisor_profile_v1';
  var PREFERRED_PACK_KEY = 'ws_preferred_poi_pack_v1';
  var DEVICE_ID_KEY = 'ws_device_id_v1';
  var API_BASE_KEY = 'ws_api_base_url';

  var sessionListeners = [];
  var inFlightSessionPromise = null;
  var appleIapPendingMap = {};
  var appleIapSeq = 0;

  function callNativeAppleIAP(payload) {
    if (typeof window === 'undefined' || !window.webkit || !window.webkit.messageHandlers || !window.webkit.messageHandlers.wsAppleIAP) {
      return Promise.reject(new Error('Apple IAP 桥接不可用'));
    }
    if (!window.__wsOnAppleIAPResult) {
      window.__wsOnAppleIAPResult = function (res) {
        if (!res || !res.requestId) return;
        var entry = appleIapPendingMap[res.requestId];
        if (!entry) return;
        delete appleIapPendingMap[res.requestId];
        if (entry.timer) clearTimeout(entry.timer);
        if (res.ok) {
          entry.resolve(res);
        } else {
          var err = new Error(res.error || 'Apple 内购未完成');
          if (res.cancelled) err.cancelled = true;
          entry.reject(err);
        }
      };
    }
    var reqId = 'iap_req_' + (++appleIapSeq) + '_' + Date.now();
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () {
        if (appleIapPendingMap[reqId]) {
          delete appleIapPendingMap[reqId];
          reject(new Error('Apple 内购请求超时'));
        }
      }, 120000);
      appleIapPendingMap[reqId] = { resolve: resolve, reject: reject, timer: timer };
      try {
        window.webkit.messageHandlers.wsAppleIAP.postMessage(Object.assign({ requestId: reqId }, payload));
      } catch (e) {
        delete appleIapPendingMap[reqId];
        clearTimeout(timer);
        reject(e);
      }
    });
  }

  function safeJsonParse(raw) {
    if (!raw || typeof raw !== 'string') return null;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function normalizeAgentCode(raw) {
    return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
  }

  function isValidAgentCode(code) {
    return /^[A-Z0-9_-]{3,32}$/.test(normalizeAgentCode(code));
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

  function kvGet(key, fallback) {
    var storage = getChromeStorageLocal();
    if (storage) {
      return new Promise(function (resolve) {
        try {
          storage.get(key, function (res) {
            try {
              if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
            } catch (e) {
              // ignore
            }
            if (res && res[key] !== undefined) {
              resolve(res[key]);
              return;
            }
            try {
              if (typeof localStorage !== 'undefined') {
                var raw = localStorage.getItem(key);
                if (raw !== null) {
                  resolve(safeJsonParse(raw) !== null ? safeJsonParse(raw) : raw);
                  return;
                }
              }
            } catch (e2) {
              // ignore
            }
            resolve(fallback);
          });
        } catch (err) {
          resolve(fallback);
        }
      });
    }

    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(key);
        if (raw !== null) {
          var parsed = safeJsonParse(raw);
          return Promise.resolve(parsed !== null ? parsed : raw);
        }
      }
    } catch (e) {
      // ignore
    }
    return Promise.resolve(fallback);
  }

  function kvSet(key, val) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, typeof val === 'string' ? val : JSON.stringify(val));
      }
    } catch (e) {
      // ignore
    }

    var storage = getChromeStorageLocal();
    if (storage) {
      return new Promise(function (resolve) {
        try {
          var payload = {};
          payload[key] = val;
          storage.set(payload, function () {
            try {
              if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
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
    return Promise.resolve();
  }

  function kvGetSync(key, fallback) {
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(key);
        if (raw !== null) {
          var parsed = safeJsonParse(raw);
          return parsed !== null ? parsed : raw;
        }
      }
    } catch (e) {
      // ignore
    }
    return fallback;
  }

  function normalizeApiBase(url) {
    var clean = String(url || '').trim().replace(/\/+$/, '');
    if (!clean || /^https?:\/\/wondersis-api(?:\.[^.\/]+)?\.workers\.dev$/i.test(clean)) {
      return DEFAULT_API_BASE;
    }
    if (/^http:\/\/wonder-sis\.defu\.wang$/i.test(clean)) return DEFAULT_API_BASE;
    return clean;
  }

  function getApiBase() {
    var stored = kvGetSync(API_BASE_KEY, '');
    if (stored && typeof stored === 'string') {
      var normalized = normalizeApiBase(stored);
      if (normalized !== stored) {
        try {
          if (typeof localStorage !== 'undefined') localStorage.setItem(API_BASE_KEY, normalized);
        } catch (e) {}
      }
      return normalized;
    }
    if (root && root.__wsApiBaseUrl) {
      return normalizeApiBase(root.__wsApiBaseUrl);
    }
    return DEFAULT_API_BASE;
  }

  function setApiBase(url) {
    var clean = normalizeApiBase(url);
    return kvSet(API_BASE_KEY, clean).then(function () {
      return clean;
    });
  }

  function getOrCreateDeviceId() {
    var existing = kvGetSync(DEVICE_ID_KEY, '');
    if (existing && typeof existing === 'string') return Promise.resolve(existing);
    return kvGet(DEVICE_ID_KEY, '').then(function (val) {
      if (val && typeof val === 'string') {
        try {
          if (typeof localStorage !== 'undefined') localStorage.setItem(DEVICE_ID_KEY, val);
        } catch (e) {}
        return val;
      }
      var id = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
      return kvSet(DEVICE_ID_KEY, id).then(function () { return id; });
    });
  }

  function detectClientType() {
    if (typeof window !== 'undefined' && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.wsAccountSync) {
      return 'ipados-app';
    }
    if (typeof navigator !== 'undefined' && /Safari/i.test(navigator.userAgent || '') && !/Chrome|Edg/i.test(navigator.userAgent || '')) {
      return 'safari-ext';
    }
    return 'chrome-ext';
  }

  function detectAiaAgentIdentity() {
    var agentCode = '';
    var companyCode = '';

    try {
      if (typeof localStorage !== 'undefined') {
        var loginParam = safeJsonParse(localStorage.getItem('loginParamData'));
        if (loginParam && typeof loginParam === 'object') {
          if (loginParam.accountCode) agentCode = normalizeAgentCode(loginParam.accountCode);
          if (loginParam.companyCode) companyCode = String(loginParam.companyCode).trim();
        }
        if (!agentCode) {
          var loginData = safeJsonParse(localStorage.getItem('loginData'));
          if (loginData && typeof loginData === 'object' && loginData.accountCode) {
            agentCode = normalizeAgentCode(loginData.accountCode);
          }
        }
        if (!agentCode) {
          var prefs = safeJsonParse(localStorage.getItem('ws_login_prefs'));
          if (prefs && prefs.username) agentCode = normalizeAgentCode(prefs.username);
          if (prefs && prefs.company && !companyCode) companyCode = String(prefs.company).trim();
        }
      }
    } catch (e) {
      // ignore
    }

    if (!agentCode && root && root.__wsNativeAccountSession && root.__wsNativeAccountSession.agentCode) {
      agentCode = normalizeAgentCode(root.__wsNativeAccountSession.agentCode);
      companyCode = companyCode || String(root.__wsNativeAccountSession.companyCode || '');
    }

    if (!agentCode) {
      var cached = getCachedSessionSync();
      if (cached && cached.agentCode) {
        agentCode = normalizeAgentCode(cached.agentCode);
        companyCode = companyCode || String(cached.companyCode || '');
      }
    }

    return {
      agentCode: isValidAgentCode(agentCode) ? agentCode : '',
      companyCode: companyCode
    };
  }

  function getCachedSessionSync() {
    var local = kvGetSync(SESSION_STORAGE_KEY, null);
    if (local && typeof local === 'object' && local.agentCode) return local;
    if (root && root.__wsNativeAccountSession && typeof root.__wsNativeAccountSession === 'object') {
      return root.__wsNativeAccountSession;
    }
    return null;
  }

  function getCachedSnapshot() {
    var sess = getCachedSessionSync();
    return (sess && sess.snapshot) || null;
  }

  function loadSession() {
    return kvGet(SESSION_STORAGE_KEY, null).then(function (sess) {
      if (sess && typeof sess === 'object' && sess.agentCode) {
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sess));
          }
        } catch (e) {}
        return sess;
      }
      if (root && root.__wsNativeAccountSession && typeof root.__wsNativeAccountSession === 'object') {
        return root.__wsNativeAccountSession;
      }
      return null;
    });
  }

  function notifySessionListeners(session) {
    for (var i = 0; i < sessionListeners.length; i++) {
      try {
        sessionListeners[i](session);
      } catch (e) {
        // ignore listener errors
      }
    }
  }

  function clearLocalAgentProfileCache() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.removeItem(PROFILE_CACHE_KEY);
      localStorage.removeItem('poi_agent_name');
      localStorage.removeItem('poi_agent_title');
      localStorage.removeItem('poi_agent_contact');
      localStorage.removeItem('poi_agent_desc');
      localStorage.removeItem('poi_agent_avatar');
      localStorage.removeItem('poi_agent_qrcode');
    } catch (e) {
      // ignore
    }
  }

  function saveSession(session) {
    if (!session || typeof session !== 'object') return Promise.resolve(null);
    var prevCached = getCachedSessionSync();
    var nextAgent = normalizeAgentCode(session.agentCode || (session.snapshot && session.snapshot.user && session.snapshot.user.agentCode) || '');
    var prevAgent = prevCached ? normalizeAgentCode(prevCached.agentCode || '') : '';
    if (prevAgent && nextAgent && prevAgent !== nextAgent) {
      clearLocalAgentProfileCache();
    }
    var next = Object.assign({}, session, {
      agentCode: nextAgent || session.agentCode,
      syncedAt: Date.now()
    });

    // 同步原生 iPadOS App UserDefaults
    try {
      if (typeof window !== 'undefined' && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.wsAccountSync) {
        window.webkit.messageHandlers.wsAccountSync.postMessage({
          action: 'save',
          session: next
        });
      }
    } catch (e) {
      // ignore
    }

    // 同步名片到本地便捷缓存
    if (next.snapshot && next.snapshot.profile) {
      syncProfileToLocalStorage(next.snapshot.profile);
    }

    return kvSet(SESSION_STORAGE_KEY, next).then(function () {
      notifySessionListeners(next);
      return next;
    });
  }

  function clearSession() {
    clearLocalAgentProfileCache();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch (e) {
      // ignore
    }

    try {
      if (typeof window !== 'undefined' && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.wsAccountSync) {
        window.webkit.messageHandlers.wsAccountSync.postMessage({
          action: 'clear'
        });
      }
    } catch (e) {
      // ignore
    }

    var storage = getChromeStorageLocal();
    if (storage && typeof storage.remove === 'function') {
      return new Promise(function (resolve) {
        try {
          storage.remove(SESSION_STORAGE_KEY, function () {
            try {
              if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
            } catch (e) {}
            notifySessionListeners(null);
            resolve();
          });
        } catch (err) {
          notifySessionListeners(null);
          resolve();
        }
      });
    }

    return Promise.resolve().then(function () {
      notifySessionListeners(null);
    });
  }

  function syncProfileToLocalStorage(profile) {
    if (!profile || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(profile));
      if (profile.displayName) localStorage.setItem('poi_agent_name', profile.displayName);
      if (profile.title !== undefined) localStorage.setItem('poi_agent_title', profile.title || '');
      if (profile.contact) localStorage.setItem('poi_agent_contact', profile.contact);
      if (profile.bio) localStorage.setItem('poi_agent_desc', profile.bio);
      if (profile.avatarUrl) localStorage.setItem('poi_agent_avatar', profile.avatarUrl);
      else if (profile.avatarUrl === '') localStorage.removeItem('poi_agent_avatar');
      if (profile.qrcodeUrl) localStorage.setItem('poi_agent_qrcode', profile.qrcodeUrl);
      else if (profile.qrcodeUrl === '') localStorage.removeItem('poi_agent_qrcode');
    } catch (e) {
      // ignore
    }
  }

  function onSessionChange(cb) {
    if (typeof cb === 'function') sessionListeners.push(cb);
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area === 'local' && changes && changes[SESSION_STORAGE_KEY]) {
          notifySessionListeners(changes[SESSION_STORAGE_KEY].newValue || null);
        }
      });
    }
  }

  function shouldProxyViaBackground() {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
        if (typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.protocol)) {
          return true;
        }
      }
    } catch (e) {
      // ignore
    }
    return false;
  }

  function apiRequest(method, path, body, opts) {
    var options = opts || {};
    var base = (options.apiBase || getApiBase()).replace(/\/+$/, '');
    var url = base + path;

    return loadSession().then(function (sess) {
      var headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
      var token = options.token || (sess && sess.token) || '';
      if (token && !options.skipAuth) {
        headers['Authorization'] = 'Bearer ' + token;
      }

      var payload = body !== undefined && body !== null ? JSON.stringify(body) : undefined;

      if (shouldProxyViaBackground()) {
        return new Promise(function (resolve, reject) {
          var settled = false;
          var timeoutMs = typeof options.timeoutMs === 'number' ? options.timeoutMs : 15000;
          var timer = setTimeout(function () {
            if (settled) return;
            settled = true;
            directFetch(url, method, headers, payload, options.timeoutMs).then(resolve, reject);
          }, timeoutMs);
          try {
            chrome.runtime.sendMessage(
              {
                type: 'WS_API_REQUEST',
                method: method,
                url: url,
                headers: headers,
                body: payload,
                timeoutMs: timeoutMs
              },
              function (resp) {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                if (chrome.runtime && chrome.runtime.lastError) {
                  // 降级直连 fetch
                  directFetch(url, method, headers, payload, options.timeoutMs).then(resolve, reject);
                  return;
                }
                if (!resp) {
                  directFetch(url, method, headers, payload, options.timeoutMs).then(resolve, reject);
                  return;
                }
                if (resp.networkError) {
                  reject(new Error(resp.error || '网络连接失败'));
                  return;
                }
                resolve({ ok: resp.ok, status: resp.status, data: resp.data });
              }
            );
          } catch (err) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            directFetch(url, method, headers, payload, options.timeoutMs).then(resolve, reject);
          }
        });
      }

      return directFetch(url, method, headers, payload, options.timeoutMs);
    });
  }

  function directFetch(url, method, headers, body, timeoutMs) {
    if (typeof fetch !== 'function') {
      return Promise.reject(new Error('当前环境不支持 fetch'));
    }
    var ms = typeof timeoutMs === 'number' ? timeoutMs : 12000;
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () {
      try { controller.abort(); } catch (e) {}
    }, ms) : null;
    var fetchOpts = {
      method: method,
      headers: headers,
      body: body
    };
    if (controller) fetchOpts.signal = controller.signal;
    return fetch(url, fetchOpts).then(function (res) {
      if (timer) clearTimeout(timer);
      return res.text().then(function (txt) {
        var data = safeJsonParse(txt);
        return {
          ok: res.ok,
          status: res.status,
          data: data !== null ? data : { raw: txt }
        };
      });
    }, function (err) {
      if (timer) clearTimeout(timer);
      if (err && err.name === 'AbortError') {
        throw new Error('请求超时，请检查网络或云端服务地址');
      }
      var msg = (err && err.message) ? String(err.message) : '';
      if (/failed to fetch|load failed|networkerror/i.test(msg)) {
        var host = String(url || '').replace(/^https?:\/\//i, '').split('/')[0] || '云端服务';
        throw new Error('无法连接云端服务（' + host + '）：当前网络可能无法直连，请检查网络/代理或确认已在扩展管理页重新加载 WonderSIS');
      }
      throw err;
    });
  }

  function ensureSession(opts) {
    var options = opts || {};
    var detected = detectAiaAgentIdentity();
    var agentCode = normalizeAgentCode(options.agentCode || detected.agentCode || '');
    var companyCode = String(options.companyCode || detected.companyCode || '').trim();

    if (!isValidAgentCode(agentCode)) {
      return Promise.resolve(null);
    }

    if (inFlightSessionPromise && !options.force) {
      return inFlightSessionPromise;
    }

    inFlightSessionPromise = loadSession()
      .then(function (cached) {
        var now = Date.now();
        var sameUser = cached && normalizeAgentCode(cached.agentCode) === agentCode;
        var fresh = sameUser && cached.token && cached.syncedAt && (now - cached.syncedAt < 60 * 1000);

        if (fresh && !options.force && !options.inviteCode) {
          return cached;
        }

        if (sameUser && cached.token && !options.force && !options.inviteCode) {
          return apiRequest('GET', '/api/v1/me', null, { token: cached.token })
            .then(function (res) {
              if (res.ok && res.data && res.data.snapshot) {
                return saveSession(Object.assign({}, cached, {
                  agentCode: agentCode,
                  companyCode: companyCode || cached.companyCode || '',
                  snapshot: res.data.snapshot
                }));
              }
              return createNewSession();
            })
            .catch(function () {
              return cached;
            });
        }

        return createNewSession();

        function createNewSession() {
          return getOrCreateDeviceId().then(function (deviceId) {
            return apiRequest(
              'POST',
              '/api/v1/auth/session',
              {
                agentCode: agentCode,
                companyCode: companyCode,
                deviceId: deviceId,
                clientType: detectClientType(),
                inviteCode: options.inviteCode || undefined
              },
              { skipAuth: true }
            ).then(function (res) {
              if (!res.ok || !res.data || !res.data.ok) {
                throw new Error((res.data && res.data.error) || '登录同步失败');
              }
              return saveSession({
                agentCode: agentCode,
                companyCode: companyCode,
                token: res.data.token,
                expiresAt: res.data.expiresAt,
                isNewUser: Boolean(res.data.isNewUser),
                referralBound: res.data.referralBound || null,
                snapshot: res.data.snapshot
              });
            });
          });
        }
      })
      .finally(function () {
        inFlightSessionPromise = null;
      });

    return inFlightSessionPromise;
  }

  function refreshMe() {
    return loadSession().then(function (cached) {
      if (!cached || !cached.token) return null;
      return apiRequest('GET', '/api/v1/me', null, { token: cached.token }).then(function (res) {
        if (!res.ok || !res.data || !res.data.snapshot) {
          if (res.status === 401) {
            return ensureSession({ agentCode: cached.agentCode, companyCode: cached.companyCode, force: true });
          }
          throw new Error((res.data && res.data.error) || '刷新账户状态失败');
        }
        return saveSession(Object.assign({}, cached, { snapshot: res.data.snapshot }));
      });
    });
  }

  function isProposalProAllowed(snapshot, nowMs) {
    if (!snapshot || !snapshot.entitlements) return true; // 离线/未同步时兼容放行
    var ent = snapshot.entitlements;
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    if (ent.subscriptionTier === 'basic' || ent.subscriptionTier === 'pro') {
      if (!ent.subscriptionExpiresAt || ent.subscriptionExpiresAt > now) return true;
    }
    if (ent.trialExpiresAt && ent.trialExpiresAt > now) return true;
    return Boolean(ent.proposalProActive);
  }

  function getPoiQuotaSummary(snapshot) {
    if (!snapshot || !snapshot.poiQuota) {
      return {
        total: null,
        freeRemaining: 0,
        subscriptionRemaining: 0,
        ownPacksRemaining: 0,
        sharedPacksRemaining: 0,
        availablePacks: []
      };
    }
    return snapshot.poiQuota;
  }

  function updateSnapshotInSession(snapshot) {
    if (!snapshot) return Promise.resolve(null);
    return loadSession().then(function (cached) {
      if (!cached) return null;
      return saveSession(Object.assign({}, cached, { snapshot: snapshot }));
    });
  }

  function postAndSync(method, path, body) {
    return apiRequest('POST', path, body).then(function (res) {
      if (!res.ok || !res.data || res.data.ok === false) {
        var err = new Error((res.data && res.data.error) || ('请求失败 (' + res.status + ')'));
        err.status = res.status;
        err.code = res.data && res.data.code;
        err.data = res.data;
        throw err;
      }
      if (res.data.snapshot) {
        return updateSnapshotInSession(res.data.snapshot).then(function () {
          return res.data;
        });
      }
      return res.data;
    });
  }

  function getCatalog() {
    return apiRequest('GET', '/api/v1/catalog', null, { skipAuth: true }).then(function (res) {
      if (!res.ok || !res.data) throw new Error('获取定价目录失败');
      return res.data;
    });
  }

  function updateProfile(patch) {
    return apiRequest('PUT', '/api/v1/profile', patch).then(function (res) {
      if (!res.ok || !res.data || !res.data.ok) {
        throw new Error((res.data && res.data.error) || '保存名片失败');
      }
      if (res.data.snapshot) {
        return updateSnapshotInSession(res.data.snapshot).then(function () { return res.data; });
      }
      return res.data;
    });
  }

  function compressImageToDataUrl(fileOrDataUrl, maxSize) {
    var limit = maxSize || 360;
    if (typeof document === 'undefined' || typeof Image === 'undefined') {
      return Promise.resolve(typeof fileOrDataUrl === 'string' ? fileOrDataUrl : '');
    }

    function fromDataUrl(src) {
      return new Promise(function (resolve, reject) {
        var img = new Image();
        img.onload = function () {
          var w = img.naturalWidth || img.width || limit;
          var h = img.naturalHeight || img.height || limit;
          var scale = Math.min(1, limit / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * scale));
          var ch = Math.max(1, Math.round(h * scale));
          var canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, cw, ch);
          var out = canvas.toDataURL('image/webp', 0.84);
          if (out.indexOf('data:image/webp') !== 0) {
            out = canvas.toDataURL('image/jpeg', 0.86);
          }
          resolve(out);
        };
        img.onerror = function () { reject(new Error('图片读取失败')); };
        img.src = src;
      });
    }

    if (typeof fileOrDataUrl === 'string') {
      return fromDataUrl(fileOrDataUrl);
    }
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function (e) {
        fromDataUrl(String(e.target.result || '')).then(resolve, reject);
      };
      reader.onerror = function () { reject(new Error('读取文件失败')); };
      reader.readAsDataURL(fileOrDataUrl);
    });
  }

  function uploadMedia(kind, fileOrDataUrl) {
    var targetSize = kind === 'avatar' ? 320 : 480;
    return compressImageToDataUrl(fileOrDataUrl, targetSize).then(function (dataUrl) {
      return postAndSync('POST', '/api/v1/profile/' + kind, { dataUrl: dataUrl });
    });
  }

  function deleteMedia(kind) {
    return apiRequest('DELETE', '/api/v1/profile/media/' + kind).then(function (res) {
      if (!res.ok || !res.data) throw new Error('清除媒体失败');
      if (res.data.snapshot) {
        return updateSnapshotInSession(res.data.snapshot).then(function () { return res.data; });
      }
      return res.data;
    });
  }

  function computeFilesFingerprint(files) {
    var list = Array.prototype.slice.call(files || []).filter(Boolean);
    if (!list.length) return Promise.resolve('');
    var partsPromise = list
      .slice()
      .sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || '')); })
      .map(function (file) {
        var size = Number(file.size || 0);
        var meta = [file.name || 'file', size, file.lastModified || 0].join('|');
        if (typeof file.slice === 'function' && typeof file.arrayBuffer === 'function') {
          var headSlice = file.slice(0, Math.min(65536, size));
          return headSlice.arrayBuffer().then(function (buf) {
            var bytes = new Uint8Array(buf);
            var sample = 0;
            for (var i = 0; i < bytes.length; i++) {
              sample = ((sample * 31) + bytes[i]) >>> 0;
            }
            return meta + '|' + sample;
          }).catch(function () { return meta; });
        }
        return Promise.resolve(meta);
      });

    return Promise.all(partsPromise).then(function (parts) {
      var joined = parts.join('||');
      if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
        var enc = new TextEncoder().encode(joined);
        return crypto.subtle.digest('SHA-256', enc).then(function (buf) {
          return Array.from(new Uint8Array(buf), function (b) {
            return ('0' + b.toString(16)).slice(-2);
          }).join('');
        });
      }
      var h = 2166136261;
      for (var i = 0; i < joined.length; i++) {
        h ^= joined.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      return 'fnv_' + h.toString(16);
    });
  }

  // ---------- 轻量零依赖 QR Code SVG 生成器 (Byte Mode, Version 1..10, ECC L) ----------
  var QR_CAPACITIES_L = [0, 17, 32, 53, 78, 106, 134, 154, 192, 230, 271];
  var QR_TOTAL_CODEWORDS = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
  var QR_ECC_CODEWORDS_L = [0, 7, 10, 15, 20, 26, 36, 40, 48, 60, 72];
  var QR_ALIGNMENT_POS = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

  var GF_EXP = new Uint8Array(512);
  var GF_LOG = new Uint8Array(256);
  (function initGalois() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) GF_EXP[j] = GF_EXP[j - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(deg) {
    var poly = [1];
    for (var i = 0; i < deg; i++) {
      var next = new Array(poly.length + 1).fill(0);
      var factor = GF_EXP[i];
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    var gen = rsGeneratorPoly(ecCount);
    var res = data.slice().concat(new Array(ecCount).fill(0));
    for (var i = 0; i < data.length; i++) {
      var coef = res[i];
      if (coef !== 0) {
        for (var j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  function encodeQrMatrix(text) {
    var utf8 = typeof TextEncoder !== 'undefined'
      ? Array.from(new TextEncoder().encode(String(text || '')))
      : String(text || '').split('').map(function (c) { return c.charCodeAt(0) & 0xff; });

    var ver = 1;
    while (ver <= 10 && utf8.length > QR_CAPACITIES_L[ver]) ver++;
    if (ver > 10) ver = 10;

    var totalBytes = QR_TOTAL_CODEWORDS[ver];
    var ecCount = QR_ECC_CODEWORDS_L[ver];
    var dataCap = totalBytes - ecCount;

    var bits = [];
    function pushBits(val, len) {
      for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    }

    pushBits(0x4, 4); // Byte mode
    pushBits(utf8.length, ver >= 10 ? 16 : 8);
    for (var b = 0; b < utf8.length && (bits.length + 8) <= dataCap * 8; b++) {
      pushBits(utf8[b], 8);
    }
    var remBits = dataCap * 8 - bits.length;
    pushBits(0, Math.min(4, Math.max(0, remBits)));
    while (bits.length % 8 !== 0) bits.push(0);

    var dataBytes = [];
    for (var i = 0; i < bits.length; i += 8) {
      var byte = 0;
      for (var k = 0; k < 8; k++) byte = (byte << 1) | bits[i + k];
      dataBytes.push(byte);
    }
    var padToggle = true;
    while (dataBytes.length < dataCap) {
      dataBytes.push(padToggle ? 0xec : 0x11);
      padToggle = !padToggle;
    }

    var blocks = ver <= 5 ? 1 : (ver <= 9 ? 2 : 4);
    var blockSize = Math.floor(dataCap / blocks);
    var extra = dataCap % blocks;
    var ecPerBlock = Math.floor(ecCount / blocks);
    var dataBlocks = [];
    var ecBlocks = [];
    var offset = 0;
    for (var bl = 0; bl < blocks; bl++) {
      var len = blockSize + (bl >= blocks - extra ? 1 : 0);
      var slice = dataBytes.slice(offset, offset + len);
      offset += len;
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, ecPerBlock));
    }

    var allCodewords = [];
    var maxDataLen = blockSize + (extra > 0 ? 1 : 0);
    for (var idx = 0; idx < maxDataLen; idx++) {
      for (var b1 = 0; b1 < blocks; b1++) {
        if (idx < dataBlocks[b1].length) allCodewords.push(dataBlocks[b1][idx]);
      }
    }
    for (var idx2 = 0; idx2 < ecPerBlock; idx2++) {
      for (var b2 = 0; b2 < blocks; b2++) {
        allCodewords.push(ecBlocks[b2][idx2]);
      }
    }

    var size = ver * 4 + 17;
    var mat = Array.from({ length: size }, function () { return new Int8Array(size).fill(-1); });
    var isFunc = Array.from({ length: size }, function () { return new Uint8Array(size); });

    function setFunc(r, c, dark) {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        mat[r][c] = dark ? 1 : 0;
        isFunc[r][c] = 1;
      }
    }

    function drawFinder(r0, c0) {
      for (var r = -1; r <= 7; r++) {
        for (var c = -1; c <= 7; c++) {
          var inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          var dark = inBox && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setFunc(r0 + r, c0 + c, dark);
        }
      }
    }
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    for (var i3 = 8; i3 < size - 8; i3++) {
      setFunc(6, i3, i3 % 2 === 0);
      setFunc(i3, 6, i3 % 2 === 0);
    }

    var alignPos = QR_ALIGNMENT_POS[ver];
    for (var ai = 0; ai < alignPos.length; ai++) {
      for (var aj = 0; aj < alignPos.length; aj++) {
        var cr = alignPos[ai];
        var cc = alignPos[aj];
        if (isFunc[cr][cc]) continue;
        for (var dr = -2; dr <= 2; dr++) {
          for (var dc = -2; dc <= 2; dc++) {
            setFunc(cr + dr, cc + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
          }
        }
      }
    }

    // Reserve format info + dark module
    for (var fi = 0; fi < 9; fi++) {
      if (fi !== 6) {
        if (!isFunc[8][fi]) setFunc(8, fi, false);
        if (!isFunc[fi][8]) setFunc(fi, 8, false);
      }
    }
    for (var fi2 = 0; fi2 < 8; fi2++) {
      setFunc(8, size - 1 - fi2, false);
      if (fi2 < 7) setFunc(size - 1 - fi2, 8, false);
    }
    setFunc(size - 8, 8, true);

    // Version information (Version 7..10, 18-bit Golay/BCH)
    if (ver >= 7) {
      var VERSION_INFO = { 7: 0x07c94, 8: 0x085bc, 9: 0x09a99, 10: 0x0a4d3 };
      var vInfo = VERSION_INFO[ver] || 0;
      for (var vi = 0; vi < 18; vi++) {
        var vBit = ((vInfo >> vi) & 1) === 1;
        var vr = Math.floor(vi / 3);
        var vc = size - 11 + (vi % 3);
        setFunc(vr, vc, vBit);
        setFunc(vc, vr, vBit);
      }
    }

    // Place data bits (mask 0: (r+c)%2 === 0)
    var bitIdx = 0;
    var totalBits = allCodewords.length * 8;
    var upward = true;
    for (var col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      for (var step = 0; step < size; step++) {
        var row = upward ? (size - 1 - step) : step;
        for (var dc2 = 0; dc2 < 2; dc2++) {
          var cc2 = col - dc2;
          if (isFunc[row][cc2]) continue;
          var bit = 0;
          if (bitIdx < totalBits) {
            bit = (allCodewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          mat[row][cc2] = bit ^ (((row + cc2) % 2 === 0) ? 1 : 0);
        }
      }
      upward = !upward;
    }

    // Format bits for ECC L (01) + Mask 0 (000) -> 0x77C4 (MSB=bit14 .. LSB=bit0)
    var fmt = 0x77c4;
    for (var fb = 0; fb < 15; fb++) {
      var darkBit = ((fmt >> fb) & 1) === 1;
      // Copy 1 (around top-left finder):
      // bit 0..5 -> (0..5, 8); bit 6 -> (7, 8); bit 7 -> (8, 8);
      // bit 8 -> (8, 7); bit 9..14 -> (8, 5..0)
      if (fb < 6) mat[fb][8] = darkBit ? 1 : 0;
      else if (fb < 8) mat[fb + 1][8] = darkBit ? 1 : 0;
      else if (fb === 8) mat[8][7] = darkBit ? 1 : 0;
      else mat[8][14 - fb] = darkBit ? 1 : 0;

      // Copy 2 (top-right horizontal & bottom-left vertical):
      // bit 0..7 -> (8, size-1..size-8); bit 8..14 -> (size-7..size-1, 8)
      if (fb < 8) mat[8][size - 1 - fb] = darkBit ? 1 : 0;
      else mat[size - 15 + fb][8] = darkBit ? 1 : 0;
    }

    return mat;
  }

  function renderQrSvg(text, pxSize) {
    var mat = encodeQrMatrix(text);
    var n = mat.length;
    var dim = pxSize || 200;
    var paths = [];
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (mat[r][c] === 1) {
          paths.push('M' + c + ',' + r + 'h1v1h-1z');
        }
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + dim + '" height="' + dim + '" viewBox="-4 -4 ' + (n + 8) + ' ' + (n + 8) + '" shape-rendering="crispEdges">' +
      '<rect x="-4" y="-4" width="' + (n + 8) + '" height="' + (n + 8) + '" fill="#FFFFFF"/>' +
      '<path d="' + paths.join('') + '" fill="#000000"/>' +
      '</svg>';
  }

  var api = {
    PRIVACY_NOTICE_TEXT: PRIVACY_NOTICE_TEXT,
    DEFAULT_API_BASE: DEFAULT_API_BASE,
    SESSION_STORAGE_KEY: SESSION_STORAGE_KEY,
    PROFILE_CACHE_KEY: PROFILE_CACHE_KEY,
    PREFERRED_PACK_KEY: PREFERRED_PACK_KEY,
    normalizeAgentCode: normalizeAgentCode,
    isValidAgentCode: isValidAgentCode,
    getApiBase: getApiBase,
    setApiBase: setApiBase,
    detectAiaAgentIdentity: detectAiaAgentIdentity,
    getCachedSessionSync: getCachedSessionSync,
    getCachedSnapshot: getCachedSnapshot,
    loadSession: loadSession,
    saveSession: saveSession,
    onSessionChange: onSessionChange,
    ensureSession: ensureSession,
    refreshMe: refreshMe,
    isProposalProAllowed: isProposalProAllowed,
    getPoiQuotaSummary: getPoiQuotaSummary,
    getCatalog: getCatalog,
    updateProfile: updateProfile,
    uploadMedia: uploadMedia,
    deleteMedia: deleteMedia,
    createWechatOrder: function (packageId, opts) {
      var payload = { packageId: packageId };
      if (opts && typeof opts === 'object') {
        if (opts.label !== undefined) payload.label = opts.label;
        if (opts.perMemberLimit !== undefined) payload.perMemberLimit = opts.perMemberLimit;
      }
      return postAndSync('POST', '/api/v1/pay/wechat/create', payload);
    },
    queryWechatOrder: function (outTradeNo) {
      return apiRequest('GET', '/api/v1/pay/wechat/order?outTradeNo=' + encodeURIComponent(outTradeNo)).then(function (res) {
        if (!res.ok || !res.data) throw new Error('查询订单失败');
        if (res.data.snapshot) {
          return updateSnapshotInSession(res.data.snapshot).then(function () { return res.data; });
        }
        return res.data;
      });
    },
    confirmSandboxOrder: function (outTradeNo) { return postAndSync('POST', '/api/v1/pay/wechat/sandbox-confirm', { outTradeNo: outTradeNo }); },
    isAppleIAPAvailable: function () {
      return typeof window !== 'undefined' &&
        Boolean(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.wsAppleIAP);
    },
    getAppleProductId: function (packageId) {
      var clean = String(packageId || '').trim();
      if (!clean) return '';
      if (clean.indexOf('com.alili.WonderSISApp.') === 0) return clean;
      if (clean === 'basic_monthly') return 'com.alili.WonderSISApp.sub.basic_monthly';
      return 'com.alili.WonderSISApp.' + clean;
    },
    verifyAppleIAP: function (payload) {
      return postAndSync('POST', '/api/v1/pay/apple/verify', payload || {});
    },
    restoreAppleIAP: function () {
      var self = this;
      if (!self.isAppleIAPAvailable()) {
        return Promise.reject(new Error('当前环境不支持 Apple 内购恢复'));
      }
      return callNativeAppleIAP({ action: 'restore' }).then(function (nativeRes) {
        var txs = Array.isArray(nativeRes && nativeRes.transactions) ? nativeRes.transactions : [];
        if (!txs.length) {
          return { ok: true, restoredCount: 0, snapshot: getCachedSnapshot() };
        }
        return postAndSync('POST', '/api/v1/pay/apple/restore', { transactions: txs });
      });
    },
    purchaseAppleIAP: function (packageId) {
      var self = this;
      if (!self.isAppleIAPAvailable()) {
        return Promise.reject(new Error('当前环境不支持 Apple 内购'));
      }
      var productId = self.getAppleProductId(packageId);
      return callNativeAppleIAP({
        action: 'purchase',
        packageId: packageId,
        productId: productId
      }).then(function (nativeRes) {
        return self.verifyAppleIAP({
          packageId: packageId,
          productId: (nativeRes && nativeRes.productId) || productId,
          transactionId: nativeRes && nativeRes.transactionId,
          originalTransactionId: nativeRes && nativeRes.originalTransactionId,
          jwsRepresentation: nativeRes && nativeRes.jwsRepresentation,
          environment: nativeRes && nativeRes.environment
        }).then(function (verifyRes) {
          try {
            if (nativeRes && nativeRes.transactionId && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.wsAppleIAP) {
              window.webkit.messageHandlers.wsAppleIAP.postMessage({
                action: 'finish',
                transactionId: String(nativeRes.transactionId)
              });
            }
          } catch (e) {}
          return verifyRes;
        });
      });
    },
    dailyCheckin: function (opts) {
      return postAndSync('POST', '/api/v1/points/checkin', Object.assign({ source: 'proposal_generated' }, opts || {}));
    },
    redeemCard: function (code) { return postAndSync('POST', '/api/v1/points/redeem-card', { code: code }); },
    getPointsLedger: function (limit) {
      return apiRequest('GET', '/api/v1/points/ledger?limit=' + (limit || 30)).then(function (res) {
        if (!res.ok || !res.data) throw new Error('获取积分流水失败');
        return res.data;
      });
    },
    getActivities: function () {
      return apiRequest('GET', '/api/v1/activities').then(function (res) {
        if (!res.ok || !res.data || !res.data.ok) throw new Error((res.data && res.data.error) || '获取积分活动失败');
        return res.data;
      });
    },
    claimActivity: function (taskCode) { return postAndSync('POST', '/api/v1/activities/claim', { taskCode: taskCode }); },
    getUpgradeQuote: function (planCode) {
      return apiRequest('GET', '/api/v1/subscriptions/upgrade-quote?planCode=' + encodeURIComponent(String(planCode || ''))).then(function (res) {
        if (!res.ok || !res.data || !res.data.ok) return null;
        return res.data.quote || null;
      });
    },
    purchaseSubscription: function (planCode) { return postAndSync('POST', '/api/v1/subscriptions/purchase', { planCode: planCode }); },
    purchasePack: function (packCode, label, perMemberLimit) {
      return postAndSync('POST', '/api/v1/packs/purchase', {
        packCode: packCode,
        label: label,
        perMemberLimit: perMemberLimit
      });
    },
    getMyPacks: function () {
      return apiRequest('GET', '/api/v1/packs/mine').then(function (res) {
        if (!res.ok || !res.data) throw new Error('获取补充包列表失败');
        return res.data;
      });
    },
    redeemShareCode: function (shareCode) { return postAndSync('POST', '/api/v1/packs/redeem', { shareCode: shareCode }); },
    updatePack: function (packId, patch) {
      return apiRequest('PATCH', '/api/v1/packs/' + encodeURIComponent(packId), patch).then(function (res) {
        if (!res.ok || !res.data || !res.data.ok) throw new Error((res.data && res.data.error) || '更新补充包失败');
        return res.data;
      });
    },
    getPackUsage: function (packId) {
      return apiRequest('GET', '/api/v1/packs/' + encodeURIComponent(packId) + '/usage').then(function (res) {
        if (!res.ok || !res.data || !res.data.ok) throw new Error((res.data && res.data.error) || '获取成员用量失败');
        return res.data;
      });
    },
    updatePackMember: function (packId, memberId, patch) {
      return apiRequest('PATCH', '/api/v1/packs/' + encodeURIComponent(packId) + '/members/' + encodeURIComponent(memberId), patch).then(function (res) {
        if (!res.ok || !res.data || !res.data.ok) throw new Error((res.data && res.data.error) || '更新成员状态失败');
        return res.data;
      });
    },
    consumePoiCredit: function (params) { return postAndSync('POST', '/api/v1/poi/consume', params); },
    bindReferral: function (inviteCode) { return postAndSync('POST', '/api/v1/referrals/bind', { inviteCode: inviteCode }); },
    getReferralSummary: function () {
      return apiRequest('GET', '/api/v1/referrals/summary').then(function (res) {
        if (!res.ok || !res.data || !res.data.ok) throw new Error((res.data && res.data.error) || '获取邀请明细失败');
        return res.data;
      });
    },
    deleteAccount: function () {
      return apiRequest('DELETE', '/api/v1/account').then(function (res) {
        if (!res.ok || !res.data || !res.data.ok) {
          throw new Error((res.data && res.data.error) || '删除账号失败');
        }
        return clearSession().then(function () {
          return res.data;
        });
      });
    },
    computeFilesFingerprint: computeFilesFingerprint,
    encodeQrMatrix: encodeQrMatrix,
    renderQrSvg: renderQrSvg,
    apiRequest: apiRequest
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.AccountClient = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
