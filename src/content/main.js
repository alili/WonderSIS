(function (root) {
  'use strict';

  var WS = root.WonderSIS || {};
  var Settings = WS.Settings;
  var AssetCache = WS.AssetCache;
  var LoginEnhancer = WS.LoginEnhancer;
  var CreationEnhancer = WS.CreationEnhancer;
  var BenefitTableEnhancer = WS.BenefitTableEnhancer;

  if (!Settings) return;

  var page = Settings.detectPage();

  function applyAll(settings) {
    Settings.applyHtmlFlags(settings, page);

    if (!settings.enabled) {
      if (AssetCache) AssetCache.init(page, settings);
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

    if (settings.creationEnhance && CreationEnhancer) {
      if (page === 'my-proposals' ||
          page === 'my-customers' ||
          page === 'step-customer' ||
          page === 'step-product' ||
          page === 'step-riders' ||
          page === 'step-premium' ||
          page === 'step-overview') {
        CreationEnhancer.init(page, settings);
      }
    }

    if (page === 'proposal-view' && BenefitTableEnhancer) {
      BenefitTableEnhancer.init(settings);
    }
  }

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
