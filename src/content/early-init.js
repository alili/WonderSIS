(function () {
  'use strict';

  var DEFAULT_SETTINGS = {
    enabled: true,
    modernTheme: true,
    loginEnhance: true,
    autoRelogin: true,
    creationEnhance: true,
    tableAnalytics: true,
    injectTableIrrCols: true,
    assetCache: true
  };

  var PAGE_LARGE_JS_KEY = 'ws_page_large_js_v1';
  var PAGE_PRELOAD_TTL_MS = 24 * 60 * 60 * 1000;

  function detectPage(pathname) {
    var p = String(pathname || window.location.pathname || '').toLowerCase();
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

  function applyEarlyFlags(settings) {
    var html = document.documentElement;
    if (!html) return;
    html.dataset.wsPage = detectPage(window.location.pathname);
    html.classList.toggle('ws-enabled', Boolean(settings.enabled));
    html.classList.toggle('ws-theme-on', Boolean(settings.enabled && settings.modernTheme));
  }

  function injectEarlyLargeJsPreloads(settings) {
    if (!settings || !settings.enabled || settings.assetCache === false) return;
    if (!window.location || (window.location.protocol !== 'http:' && window.location.protocol !== 'https:')) return;

    var urls = [];
    try {
      var raw = localStorage.getItem(PAGE_LARGE_JS_KEY);
      if (!raw) return;
      var store = JSON.parse(raw);
      var rec = store && store[window.location.pathname];
      if (!rec || !Array.isArray(rec.urls) || !rec.urls.length) return;
      if (Date.now() - (Number(rec.updatedAt) || 0) > PAGE_PRELOAD_TTL_MS) return;
      urls = rec.urls.slice(0, 6);
    } catch (e) {
      return;
    }

    if (!urls.length) return;

    function appendHints(headEl) {
      if (!headEl) return;
      urls.forEach(function (url) {
        if (!url || typeof url !== 'string') return;
        var escaped = url.replace(/"/g, '\\"');
        if (headEl.querySelector('link[rel="preload"][href="' + escaped + '"]')) return;
        var link = document.createElement('link');
        link.rel = 'preload';
        link.as = 'script';
        link.href = url;
        headEl.appendChild(link);
      });
    }

    if (document.head) {
      appendHints(document.head);
      return;
    }

    var root = document.documentElement;
    if (!root || typeof MutationObserver !== 'function') return;
    var observer = new MutationObserver(function () {
      if (document.head) {
        observer.disconnect();
        appendHints(document.head);
      }
    });
    observer.observe(root, { childList: true });
  }

  var initial = Object.assign({}, DEFAULT_SETTINGS);
  try {
    var cached = localStorage.getItem('ws_settings_cache');
    if (cached) {
      var parsed = JSON.parse(cached);
      if (parsed && typeof parsed === 'object') {
        initial = Object.assign({}, DEFAULT_SETTINGS, parsed);
      }
    }
  } catch (e) {
    // Ignore storage read failures
  }

  applyEarlyFlags(initial);
  injectEarlyLargeJsPreloads(initial);

  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get('ws_settings', function (res) {
        var stored = (res && res.ws_settings) || {};
        var merged = Object.assign({}, DEFAULT_SETTINGS, stored);
        applyEarlyFlags(merged);
        try {
          localStorage.setItem('ws_settings_cache', JSON.stringify(merged));
        } catch (err) {
          // Ignore quota issues
        }
      });
    }
  } catch (e) {
    // Ignore chrome storage failures
  }
})();
