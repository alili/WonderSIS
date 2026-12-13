(function (root) {
  'use strict';

  var WS = root.WonderSIS || {};
  var Settings = WS.Settings;
  var AssetCache = WS.AssetCache;
  var LoginEnhancer = WS.LoginEnhancer;
  var CreationEnhancer = WS.CreationEnhancer;
  var PolicyReviewEnhancer = WS.PolicyReviewEnhancer;
  var AccountClient = WS.AccountClient;
  var AccountCenter = WS.AccountCenter;
  var BenefitTableEnhancer = WS.BenefitTableEnhancer;

  if (!Settings) return;

  var page = Settings.detectPage();

  function ensureMyProposalsBridge() {
    if (typeof document === 'undefined' || !document.documentElement) return;
    if (document.getElementById('wsMyProposalsBridgeScript')) return;
    var runtimeApi = (typeof browser !== 'undefined' && browser.runtime && browser.runtime.getURL)
      ? browser.runtime
      : ((typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) ? chrome.runtime : null);
    if (!runtimeApi) return;
    try {
      var s = document.createElement('script');
      s.id = 'wsMyProposalsBridgeScript';
      s.src = runtimeApi.getURL('src/content/my-proposals-bridge.js');
      (document.head || document.documentElement).appendChild(s);
    } catch (e) {
      // Ignore bridge fallback injection failure
    }
  }

  function applyAll(settings) {
    Settings.applyHtmlFlags(settings, page);

    if (!settings.enabled) {
      if (AssetCache) AssetCache.init(page, settings);
      if (PolicyReviewEnhancer) PolicyReviewEnhancer.destroy();
      if (BenefitTableEnhancer) BenefitTableEnhancer.updateSettings(settings);
      if (page === 'login' && LoginEnhancer && typeof LoginEnhancer.cancelPendingAutoLogin === 'function') {
        LoginEnhancer.cancelPendingAutoLogin();
      }
      return;
    }

    if (AssetCache) {
      AssetCache.init(page, settings);
    }

    if (LoginEnhancer) {
      if (page === 'login') {
        if (settings.loginEnhance) {
          LoginEnhancer.init(settings);
        } else if (typeof LoginEnhancer.cancelPendingAutoLogin === 'function') {
          LoginEnhancer.cancelPendingAutoLogin();
        }
      } else if (settings.loginEnhance && typeof LoginEnhancer.initSessionMonitor === 'function') {
        LoginEnhancer.initSessionMonitor(page, settings);
      }
    }

    if (settings.modernTheme && page !== 'login' && CreationEnhancer && typeof CreationEnhancer.enhanceLeftRail === 'function') {
      CreationEnhancer.enhanceLeftRail();
    }

    if (PolicyReviewEnhancer && page !== 'login') {
      if (settings.policyReview !== false) {
        PolicyReviewEnhancer.init(page, settings);
      } else {
        PolicyReviewEnhancer.destroy();
      }
    }

    if (page !== 'login' && AccountClient && typeof AccountClient.ensureSession === 'function') {
      AccountClient.ensureSession().catch(function () {});
    }
    if (page !== 'login' && AccountCenter && typeof AccountCenter.init === 'function') {
      AccountCenter.init(page, settings);
    }

    if (settings.creationEnhance && CreationEnhancer) {
      if (page === 'my-proposals' ||
          page === 'my-customers' ||
          page === 'product-express' ||
          page === 'step-customer' ||
          page === 'step-product' ||
          page === 'step-riders' ||
          page === 'step-premium' ||
          page === 'step-overview') {
        CreationEnhancer.init(page, settings);
      }
    }

    if (page === 'my-proposals') {
      ensureMyProposalsBridge();
    }

    if (page === 'proposal-view' && BenefitTableEnhancer) {
      BenefitTableEnhancer.init(settings);
    }
  }

  function isNavigationTrigger(target) {
    if (!target || typeof target.closest !== 'function') return false;
    if (target.closest('.ws-analytics-suite, .ws-table-toolbar, .ws-modal-overlay, .ws-cust-modal-overlay, .ws-ac-overlay, .ws-account-rail-tab, .ws-policy-review-tab, .ws-home-poi-card, .ws-poi-workspace')) return false;
    var el = target.closest('a, button, .left_bar li, [onclick]');
    if (!el) return false;
    if (el.hasAttribute('download')) return false;
    if (el.getAttribute('target') === '_blank') return false;

    if (el.matches('.prev_next_btn a, a.lastStep, a.nextStep, .next_tap, .next_tap_bg, .left_bar a, .left_bar li, .creatNewSis, .myNewSis')) {
      return true;
    }

    var text = String(el.textContent || '').replace(/\s+/g, '').trim();
    if (/^(?:下一步|上一步|返回|继续编辑|查看演示|利益演示|新建建议书)$/.test(text)) {
      return true;
    }

    if (el.tagName === 'A') {
      var href = String(el.getAttribute('href') || '').trim();
      if (href && href !== '#' && href.indexOf('javascript:') !== 0) {
        return true;
      }
    }

    return false;
  }

  function bindNavigationLoader() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (window.__wsNavLoaderBound) return;
    window.__wsNavLoaderBound = true;

    function getLoader() {
      return window.__wsPageLoader || null;
    }

    document.addEventListener('click', function (e) {
      var html = document.documentElement;
      if (html && !html.classList.contains('ws-enabled')) return;
      if (!isNavigationTrigger(e.target)) return;
      var loader = getLoader();
      if (loader && typeof loader.start === 'function') {
        loader.start(28, 5500);
      }
    }, true);

    window.addEventListener('beforeunload', function () {
      var html = document.documentElement;
      if (html && !html.classList.contains('ws-enabled')) return;
      var loader = getLoader();
      if (loader && typeof loader.start === 'function') {
        loader.start(45, 10000);
      }
    });

    window.addEventListener('pageshow', function (e) {
      if (e && e.persisted) {
        var loader = getLoader();
        if (loader && typeof loader.done === 'function') {
          loader.done();
        }
      }
    });
  }

  bindNavigationLoader();

  Settings.loadSettings().then(function (initialSettings) {
    applyAll(initialSettings);

    Settings.onSettingsChange(function (nextSettings) {
      Settings.applyHtmlFlags(nextSettings, page);
      if (page === 'proposal-view' && BenefitTableEnhancer) {
        BenefitTableEnhancer.updateSettings(nextSettings);
      } else {
        applyAll(nextSettings);
      }
    });
  });
})(typeof window !== 'undefined' ? window : globalThis);
