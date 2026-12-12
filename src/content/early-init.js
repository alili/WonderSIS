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
