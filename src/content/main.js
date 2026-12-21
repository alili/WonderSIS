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
  var AiAdvisor = WS.AiAdvisor;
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
      if (AiAdvisor && typeof AiAdvisor.destroy === 'function') AiAdvisor.destroy();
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

    var AI_ADVISOR_HIDDEN = true;
    var aiPages = [
      'home',
      'step-customer',
      'step-product',
      'product-express',
      'step-riders',
      'step-premium',
      'step-overview',
      'proposal-view'
    ];
    if (AiAdvisor) {
      if (!AI_ADVISOR_HIDDEN && settings.aiAdvisor === true && aiPages.indexOf(page) !== -1) {
        AiAdvisor.init(page, settings);
      } else if (typeof AiAdvisor.destroy === 'function') {
        AiAdvisor.destroy();
      }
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

    if (page === 'proposal-view') {
      if (CreationEnhancer && typeof CreationEnhancer._captureFinalCreatedProposal === 'function') {
        CreationEnhancer._captureFinalCreatedProposal('proposal-view');
      }
      if (BenefitTableEnhancer) {
        BenefitTableEnhancer.init(settings);
      }
    }
  }

  function isNavigationTrigger(target) {
    if (!target || typeof target.closest !== 'function') return false;
    if (target.closest('.ws-analytics-suite, .ws-table-toolbar, .ws-modal-overlay, .ws-cust-modal-overlay, .ws-ac-overlay, .ws-account-rail-tab, .ws-policy-review-tab, .ws-home-poi-card, .ws-poi-workspace, .ws-ai-home-card, .ws-ai-modal-overlay, .ws-ai-dock, .ws-ai-drawer, .ws-ai-launcher, .ws-ai-bubble-tip, .ws-ai-records-overlay')) return false;
    var el = target.closest('a, button, .left_bar li, [onclick]');
    if (!el) return false;
    if (el.hasAttribute('download')) return false;
    if (el.getAttribute('target') === '_blank') return false;

    if (el.matches('.prev_next_btn a, a.lastStep, a.nextStep, .next_tap, .next_tap_bg, .left_bar a, .left_bar li:not(.goodStart):not(.preOpen), .creatNewSis, .myNewSis')) {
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

  function isElementVisible(el) {
    if (!el) return false;
    if (el.hidden || (el.classList && el.classList.contains('ws-hidden'))) return false;
    if (el.style && (el.style.display === 'none' || el.style.visibility === 'hidden')) return false;
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      try {
        var cs = window.getComputedStyle(el);
        if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0')) return false;
      } catch (e) {}
    }
    return true;
  }

  function hasVisibleErrorPopup() {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return false;
    var selectors = [
      '.layui-layer:not(.layui-layer-loading):not(.ws-popup-no-mask)',
      '.layui-layer-dialog',
      '.layui-layer-msg',
      '.cpic_ui_dialog',
      '.cpic_ui_alert',
      '[role="alertdialog"]',
      '.weui-dialog',
      '.ws-toast-error'
    ].join(', ');
    var nodes = document.querySelectorAll(selectors);
    for (var i = 0; i < nodes.length; i++) {
      if (isElementVisible(nodes[i])) return true;
    }
    var promptEl = typeof document.getElementById === 'function' ? document.getElementById('e_ui_prompt') : null;
    if (promptEl && isElementVisible(promptEl) && String(promptEl.textContent || '').trim()) {
      return true;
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

    var pendingTimer = null;
    var errorWatchTimer = null;
    var errorObserver = null;
    var lastAlertAt = 0;

    if (typeof window.alert === 'function' && !window.__wsAlertHooked) {
      window.__wsAlertHooked = true;
      var origAlert = window.alert;
      window.alert = function () {
        lastAlertAt = Date.now();
        return origAlert.apply(this, arguments);
      };
    }

    function stopErrorWatch() {
      if (errorWatchTimer) {
        clearTimeout(errorWatchTimer);
        errorWatchTimer = null;
      }
      if (errorObserver) {
        try { errorObserver.disconnect(); } catch (e) {}
        errorObserver = null;
      }
    }

    function cancelPendingAndDone() {
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        pendingTimer = null;
      }
      stopErrorWatch();
      var loader = getLoader();
      if (loader && typeof loader.done === 'function') {
        loader.done();
      }
    }

    function startErrorWatch(maxWaitMs) {
      stopErrorWatch();
      if (typeof MutationObserver === 'function' && document.body) {
        errorObserver = new MutationObserver(function () {
          if (hasVisibleErrorPopup()) {
            cancelPendingAndDone();
          }
        });
        try {
          errorObserver.observe(document.body, { childList: true, subtree: true, attributes: true });
        } catch (e) {}
      }
      errorWatchTimer = setTimeout(stopErrorWatch, typeof maxWaitMs === 'number' ? maxWaitMs : 5500);
    }

    document.addEventListener('click', function (e) {
      var html = document.documentElement;
      if (html && !html.classList.contains('ws-enabled')) return;
      if (!isNavigationTrigger(e.target)) return;
      if (hasVisibleErrorPopup()) return;

      var clickAt = Date.now();
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        pendingTimer = null;
      }
      pendingTimer = setTimeout(function () {
        pendingTimer = null;
        if (lastAlertAt >= clickAt || hasVisibleErrorPopup()) return;
        var loader = getLoader();
        if (loader && typeof loader.start === 'function') {
          loader.start(28, 5500);
          startErrorWatch(5500);
        }
      }, 80);
    }, true);

    window.addEventListener('beforeunload', function () {
      var html = document.documentElement;
      if (html && !html.classList.contains('ws-enabled')) return;
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        pendingTimer = null;
      }
      stopErrorWatch();
      var loader = getLoader();
      if (loader && typeof loader.start === 'function') {
        loader.start(45, 10000);
      }
    });

    window.addEventListener('pageshow', function (e) {
      if (e && e.persisted) {
        cancelPendingAndDone();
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
