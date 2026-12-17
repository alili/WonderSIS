(function () {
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
    aiAdvisor: true
  };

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

  function isPolicyReviewRoute(loc) {
    var targetLoc = loc || (typeof window !== 'undefined' ? window.location : null);
    if (!targetLoc) return false;
    var hash = String(targetLoc.hash || '');
    if (hash === '#ws-policy-review' || hash.indexOf('#ws-policy-review/') === 0) {
      return true;
    }
    var search = String(targetLoc.search || '');
    return /(?:^|[?&])ws_(?:route|page)=policy-review(?:&|$)/i.test(search);
  }

  function shouldSkipOverview(settings, page) {
    if (!settings || !settings.enabled || settings.creationEnhance === false || page !== 'step-overview') return false;
    try {
      var ref = String((typeof document !== 'undefined' && document.referrer) || '').toLowerCase();
      if (ref.indexOf('recommendation') !== -1 || ref.indexOf('profitdemo.html') !== -1) {
        return false;
      }
      if (ref.indexOf('calculaedpremium') !== -1 || ref.indexOf('calculatedpremium') !== -1) {
        return true;
      }
      if (typeof localStorage !== 'undefined' && localStorage) {
        var ts = Number(localStorage.getItem('ws_skip_overview_ts') || 0);
        if (ts > 0 && Date.now() - ts < 60 * 1000) return true;
      }
    } catch (e) {}
    return false;
  }

  function applyEarlyFlags(settings) {
    var html = document.documentElement;
    if (!html) return;
    var page = detectPage(window.location.pathname);
    html.dataset.wsPage = page;
    html.classList.toggle('ws-enabled', Boolean(settings.enabled));
    html.classList.toggle('ws-theme-on', Boolean(settings.enabled && settings.modernTheme));
    html.classList.toggle('ws-overview-skipping', shouldSkipOverview(settings, page));
    var isPoiRoute = Boolean(settings.enabled && settings.policyReview !== false && page !== 'login' && isPolicyReviewRoute());
    html.classList.toggle('ws-poi-open', isPoiRoute);
    if (html.dataset) {
      if (isPoiRoute) html.dataset.wsRoute = 'policy-review';
      else delete html.dataset.wsRoute;
    }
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

  function createTopLoader() {
    var pct = 0;
    var trickleTimer = null;
    var doneTimer = null;
    var safetyTimer = null;

    function ensureEl() {
      var root = document.documentElement;
      if (!root) return null;
      var wrap = document.getElementById('wsTopLoader');
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'wsTopLoader';
        var card = document.createElement('div');
        card.className = 'ws-loader-card';
        var header = document.createElement('div');
        header.className = 'ws-loader-header';
        var title = document.createElement('span');
        title.className = 'ws-loader-title';
        title.textContent = document.documentElement && document.documentElement.classList && document.documentElement.classList.contains('ws-overview-skipping')
          ? '正在计算保费并生成建议书…'
          : '页面加载中…';
        var pctEl = document.createElement('span');
        pctEl.className = 'ws-loader-pct';
        pctEl.textContent = '0%';
        header.appendChild(title);
        header.appendChild(pctEl);
        var track = document.createElement('div');
        track.className = 'ws-loader-track';
        var bar = document.createElement('div');
        bar.className = 'ws-top-loader-bar';
        track.appendChild(bar);
        card.appendChild(header);
        card.appendChild(track);
        wrap.appendChild(card);
        root.appendChild(wrap);
      }
      return wrap;
    }

    function applyWidth(nextPct) {
      var wrap = ensureEl();
      if (!wrap) return;
      var bar = wrap.querySelector('.ws-top-loader-bar');
      var pctEl = wrap.querySelector('.ws-loader-pct');
      var rounded = Math.round(nextPct);
      if (bar) bar.style.width = nextPct + '%';
      if (pctEl) pctEl.textContent = rounded + '%';
    }

    function clearTimers() {
      if (trickleTimer) { clearInterval(trickleTimer); trickleTimer = null; }
      if (doneTimer) { clearTimeout(doneTimer); doneTimer = null; }
      if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = null; }
    }

    function set(nextPct) {
      if (nextPct > pct) {
        pct = Math.min(99, nextPct);
        applyWidth(pct);
      }
    }

    function start(initialPct, maxWaitMs) {
      clearTimers();
      var wrap = ensureEl();
      if (!wrap) return;
      pct = Math.max(pct, typeof initialPct === 'number' ? initialPct : 22);
      wrap.classList.add('ws-loading');
      applyWidth(pct);
      trickleTimer = setInterval(function () {
        if (pct < 55) pct += 7;
        else if (pct < 82) pct += 3;
        else if (pct < 91) pct += 0.8;
        applyWidth(Math.min(92, pct));
      }, 220);
      safetyTimer = setTimeout(done, typeof maxWaitMs === 'number' ? maxWaitMs : 10000);
    }

    function done() {
      clearTimers();
      var wrap = document.getElementById('wsTopLoader');
      if (!wrap) {
        pct = 0;
        return;
      }
      pct = 100;
      applyWidth(100);
      doneTimer = setTimeout(function () {
        wrap.classList.remove('ws-loading');
        setTimeout(function () {
          if (!wrap.classList.contains('ws-loading')) {
            pct = 0;
            applyWidth(0);
          }
        }, 240);
      }, 160);
    }

    return { start: start, set: set, done: done };
  }

  if (initial.enabled && typeof document !== 'undefined') {
    var loader = createTopLoader();
    window.__wsPageLoader = loader;
    var isSkippingOverview = document.documentElement && document.documentElement.classList && document.documentElement.classList.contains('ws-overview-skipping');
    if (document.readyState === 'loading') {
      loader.start(25, isSkippingOverview ? 12000 : 10000);
      document.addEventListener('DOMContentLoaded', function () {
        loader.set(78);
      }, { once: true });
      window.addEventListener('load', function () {
        if (!document.documentElement.classList.contains('ws-overview-skipping')) {
          loader.done();
        }
      }, { once: true });
    } else if (document.readyState === 'interactive') {
      loader.start(65, isSkippingOverview ? 10000 : 8000);
      window.addEventListener('load', function () {
        if (!document.documentElement.classList.contains('ws-overview-skipping')) {
          loader.done();
        }
      }, { once: true });
    }
  }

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
