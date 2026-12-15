(function () {
  'use strict';

  function resolveTabFromLocation() {
    try {
      var params = new URLSearchParams(window.location.search || '');
      var tab = params.get('tab') || '';
      if (!tab && window.location.hash) {
        tab = String(window.location.hash || '').replace(/^#/, '');
      }
      return tab || 'profile';
    } catch (e) {
      return 'profile';
    }
  }

  function mount() {
    var rootEl = document.getElementById('wsAccountPageRoot');
    var ac = window.WonderSIS && window.WonderSIS.AccountCenter;
    if (!rootEl || !ac || typeof ac.mountPage !== 'function') return;
    ac.mountPage(rootEl, resolveTabFromLocation());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }

  window.addEventListener('popstate', function () {
    var ac = window.WonderSIS && window.WonderSIS.AccountCenter;
    if (ac && typeof ac.open === 'function') {
      ac.open(resolveTabFromLocation());
    }
  });
})();
