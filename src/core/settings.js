(function (root) {
  'use strict';

  var DEFAULT_SETTINGS = {
    enabled: true,
    modernTheme: true,
    loginEnhance: true,
    autoRelogin: true,
    creationEnhance: true,
    policyReview: true,
    tableAnalytics: true,
    injectTableIrrCols: true,
    assetCache: true,
    aiAdvisor: false
  };

  var STORAGE_KEY = 'ws_settings';
  var CACHE_KEY = 'ws_settings_cache';

  function detectPage(pathname) {
    var p = String(pathname || (typeof window !== 'undefined' && window.location && window.location.pathname) || '').toLowerCase();
    if (p.indexOf('/login/') !== -1 || p.endsWith('login.html')) return 'login';
    if (p.indexOf('/home/') !== -1 || p.endsWith('home.html')) return 'home';
    if (p.indexOf('myrecommendation') !== -1) return 'my-proposals';
    if (p.indexOf('createrecommendation') !== -1) return 'step-customer';
    if (p.indexOf('productselect') !== -1 || p.indexOf('1_new_proposal') !== -1) return 'step-product';
    if (p.indexOf('additionalrisks') !== -1) return 'step-riders';
    if (p.indexOf('calculaedpremium') !== -1 || p.indexOf('calculatedpremium') !== -1) return 'step-premium';
    if (p.indexOf('profitshowindex') !== -1) return 'step-overview';
    if (p.indexOf('recommendation-new') !== -1 || p.indexOf('profitdemo') !== -1) return 'proposal-view';
    if (p.indexOf('mycustomer') !== -1) return 'my-customers';
    if (p.indexOf('productmodem') !== -1) return 'product-express';
    return 'other';
  }

  function applyHtmlFlags(settings, page) {
    if (typeof document === 'undefined' || !document.documentElement) return;
    var html = document.documentElement;
    html.dataset.wsPage = page || detectPage();
    html.classList.toggle('ws-enabled', Boolean(settings.enabled));
    html.classList.toggle('ws-theme-on', Boolean(settings.enabled && settings.modernTheme));
    html.classList.toggle('ws-table-on', Boolean(settings.enabled && settings.tableAnalytics));
  }

  function cacheLocally(settings) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(CACHE_KEY, JSON.stringify(settings));
      }
    } catch (e) {
      // ignore
    }
  }

  function loadSettings() {
    return new Promise(function (resolve) {
      var fallback = Object.assign({}, DEFAULT_SETTINGS);
      try {
        if (typeof localStorage !== 'undefined') {
          var cached = localStorage.getItem(CACHE_KEY);
          if (cached) {
            fallback = Object.assign({}, DEFAULT_SETTINGS, JSON.parse(cached));
          }
        }
      } catch (e) {
        // ignore
      }

      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        try {
          chrome.storage.local.get(STORAGE_KEY, function (res) {
            var merged = Object.assign({}, DEFAULT_SETTINGS, (res && res[STORAGE_KEY]) || {});
            cacheLocally(merged);
            resolve(merged);
          });
          return;
        } catch (err) {
          // fallback
        }
      }
      resolve(fallback);
    });
  }

  function saveSettings(patch) {
    return loadSettings().then(function (current) {
      var next = Object.assign({}, current, patch || {});
      cacheLocally(next);
      return new Promise(function (resolve) {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          try {
            var payload = {};
            payload[STORAGE_KEY] = next;
            chrome.storage.local.set(payload, function () {
              resolve(next);
            });
            return;
          } catch (e) {
            // fallback
          }
        }
        resolve(next);
      });
    });
  }

  function onSettingsChange(cb) {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(function (changes, areaName) {
        if (areaName === 'local' && changes[STORAGE_KEY]) {
          var next = Object.assign({}, DEFAULT_SETTINGS, changes[STORAGE_KEY].newValue || {});
          cacheLocally(next);
          cb(next);
        }
      });
    }
  }

  function storageGet(key, fallback) {
    return new Promise(function (resolve) {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        try {
          chrome.storage.local.get(key, function (res) {
            resolve(res && res[key] !== undefined ? res[key] : fallback);
          });
          return;
        } catch (e) {
          // fallback
        }
      }
      try {
        if (typeof localStorage !== 'undefined') {
          var raw = localStorage.getItem(key);
          if (raw !== null) {
            resolve(JSON.parse(raw));
            return;
          }
        }
      } catch (e2) {
        // ignore
      }
      resolve(fallback);
    });
  }

  function storageSet(key, val) {
    return new Promise(function (resolve) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(key, JSON.stringify(val));
        }
      } catch (e) {
        // ignore
      }
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        try {
          var obj = {};
          obj[key] = val;
          chrome.storage.local.set(obj, function () {
            resolve();
          });
          return;
        } catch (e2) {
          // ignore
        }
      }
      resolve();
    });
  }

  function parseNumericText(str) {
    if (typeof str === 'number') return Number.isFinite(str) ? str : 0;
    if (str === null || str === undefined) return 0;
    var cleaned = String(str).replace(/[\s,，￥$¥元%]/g, '').trim();
    if (!cleaned || cleaned === '-' || cleaned === '--' || cleaned === '—' || cleaned === '/') {
      return 0;
    }
    var n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }

  function formatCurrency(n, decimals) {
    if (n === null || n === undefined || !Number.isFinite(n)) return '—';
    var dec = typeof decimals === 'number' ? decimals : 0;
    return n.toLocaleString('zh-CN', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec
    });
  }

  function formatCompactCurrency(n) {
    if (n === null || n === undefined || !Number.isFinite(n)) return '—';
    var abs = Math.abs(n);
    if (abs >= 1e8) return (n / 1e8).toFixed(2) + '亿';
    if (abs >= 1e4) return (n / 1e4).toFixed(2) + '万';
    return formatCurrency(n, 0);
  }

  function formatPercent(rate, decimals) {
    if (rate === null || rate === undefined || !Number.isFinite(rate)) return '—';
    var dec = typeof decimals === 'number' ? decimals : 2;
    return (rate * 100).toFixed(dec) + '%';
  }

  function formatMultiple(m) {
    if (m === null || m === undefined || !Number.isFinite(m)) return '—';
    return m.toFixed(2) + '×';
  }

  function debounce(fn, ms) {
    var timer = null;
    return function () {
      var args = arguments;
      var ctx = this;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        fn.apply(ctx, args);
      }, ms || 120);
    };
  }

  function createEl(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var val = attrs[k];
        if (val === null || val === undefined) return;
        if (k === 'className') {
          el.className = val;
        } else if (k === 'textContent') {
          el.textContent = val;
        } else if (k === 'dataset' && typeof val === 'object') {
          Object.keys(val).forEach(function (dk) {
            el.dataset[dk] = val[dk];
          });
        } else if (k === 'style' && typeof val === 'object') {
          Object.assign(el.style, val);
        } else {
          el.setAttribute(k, val);
        }
      });
    }
    if (children !== undefined && children !== null) {
      var list = Array.isArray(children) ? children : [children];
      list.forEach(function (child) {
        if (child === null || child === undefined) return;
        if (typeof child === 'string' || typeof child === 'number') {
          el.appendChild(document.createTextNode(String(child)));
        } else {
          el.appendChild(child);
        }
      });
    }
    return el;
  }

  var toastTimer = null;
  function showToast(message, type) {
    if (typeof document === 'undefined' || !document.body) return;
    var existing = document.getElementById('ws-global-toast');
    if (existing) {
      if (typeof existing.remove === 'function') existing.remove();
      else if (existing.parentNode && typeof existing.parentNode.removeChild === 'function') {
        existing.parentNode.removeChild(existing);
      }
    }
    if (toastTimer) clearTimeout(toastTimer);

    var toast = createEl('div', {
      id: 'ws-global-toast',
      className: 'ws-toast ws-toast-' + (type || 'info'),
      textContent: message
    });
    document.body.appendChild(toast);
    requestAnimationFrame(function () {
      toast.classList.add('ws-toast-show');
    });
    toastTimer = setTimeout(function () {
      toast.classList.remove('ws-toast-show');
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 240);
    }, 2800);
  }

  var api = {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    detectPage: detectPage,
    applyHtmlFlags: applyHtmlFlags,
    loadSettings: loadSettings,
    saveSettings: saveSettings,
    onSettingsChange: onSettingsChange,
    storageGet: storageGet,
    storageSet: storageSet,
    parseNumericText: parseNumericText,
    formatCurrency: formatCurrency,
    formatCompactCurrency: formatCompactCurrency,
    formatPercent: formatPercent,
    formatMultiple: formatMultiple,
    debounce: debounce,
    createEl: createEl,
    showToast: showToast
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.Settings = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
