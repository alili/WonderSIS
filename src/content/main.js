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
      return;
    }

    if (AssetCache) {
      AssetCache.init(page, settings);
    }

    if (page === 'login' && settings.loginEnhance && LoginEnhancer) {
      LoginEnhancer.init(settings);
    }

    if (settings.creationEnhance && CreationEnhancer) {
      if (page === 'my-proposals' ||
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
