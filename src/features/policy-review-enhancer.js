(function (root) {
  'use strict';

  var Settings = root && root.WonderSIS && root.WonderSIS.Settings
    ? root.WonderSIS.Settings
    : null;

  var WORKSPACE_ID = 'wsPolicyReviewWorkspace';
  var FRAME_ID = 'wsPolicyReviewFrame';
  var RAIL_TAB_CLASS = 'ws-policy-review-tab';
  var HOME_CARD_CLASS = 'ws-home-poi-card';
  var SUSPENDED_ACTIVE_CLASS = 'ws-rail-suspended-active';
  var QUICK_PROPOSAL_KEY = 'ws_poi_quick_proposal';
  var ROUTE_HASH = '#ws-policy-review';
  var POI_PAGE_TITLE = '保单检视 — 友邦 NewSIS';

  var state = {
    page: 'other',
    settings: null,
    open: false,
    observer: null,
    messageListenerBound: false,
    routeListenersBound: false,
    prevTitle: '',
    boundRails: typeof WeakSet === 'function' ? new WeakSet() : null
  };

  function createEl(tag, attrs, children) {
    if (Settings && Settings.createEl) return Settings.createEl(tag, attrs, children);
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var val = attrs[k];
        if (val === null || val === undefined) return;
        if (k === 'className') el.className = val;
        else if (k === 'textContent') el.textContent = val;
        else el.setAttribute(k, val);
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

  function makeShieldSvg(clsName, color) {
    var svgNS = 'http://www.w3.org/2000/svg';
    var makeSvg = function (tag) {
      return typeof document.createElementNS === 'function'
        ? document.createElementNS(svgNS, tag)
        : document.createElement(tag);
    };
    var svg = makeSvg('svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', color || 'currentColor');
    svg.setAttribute('stroke-width', '1.75');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    if (clsName) svg.setAttribute('class', clsName);

    var shield = makeSvg('path');
    shield.setAttribute('d', 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z');
    svg.appendChild(shield);

    var check = makeSvg('polyline');
    check.setAttribute('points', '9 12 11 14 15 10');
    svg.appendChild(check);

    return svg;
  }

  function resolvePoiUrl() {
    if (typeof window !== 'undefined' && window.__wsPoiUrl) {
      return String(window.__wsPoiUrl);
    }
    var runtimeApi = (typeof browser !== 'undefined' && browser.runtime && browser.runtime.getURL)
      ? browser.runtime
      : ((typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) ? chrome.runtime : null);
    if (runtimeApi) {
      try {
        return runtimeApi.getURL('src/poi/index.html?embed=1');
      } catch (e) {
        // Fallback below
      }
    }
    if (typeof window !== 'undefined' && window.location && window.location.hostname && window.location.hostname.indexOf('aia.com.cn') === -1) {
      return '../../src/poi/index.html?embed=1';
    }
    return 'src/poi/index.html?embed=1';
  }

  function hasNativeIpadBridge() {
    return typeof window !== 'undefined' &&
      Boolean(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.wsPolicyReview);
  }

  function postNativeIpadAction(action, hasLeftRail) {
    if (!hasNativeIpadBridge()) return false;
    try {
      window.webkit.messageHandlers.wsPolicyReview.postMessage({
        action: action,
        hasLeftRail: Boolean(hasLeftRail)
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  function suspendOtherActiveRailItems(ul) {
    if (!ul) return;
    var items = ul.querySelectorAll('li');
    for (var i = 0; i < items.length; i++) {
      var li = items[i];
      if (!li || !li.classList || li.classList.contains(RAIL_TAB_CLASS)) continue;
      if (li.classList.contains('bg_orange') || li.classList.contains('bg_low_blue') || li.classList.contains('active')) {
        li.classList.add(SUSPENDED_ACTIVE_CLASS);
      }
    }
  }

  function restoreOtherActiveRailItems() {
    if (typeof document === 'undefined') return;
    var items = document.querySelectorAll('ul.left-header > li.' + SUSPENDED_ACTIVE_CLASS);
    for (var i = 0; i < items.length; i++) {
      items[i].classList.remove(SUSPENDED_ACTIVE_CLASS);
    }
  }

  function isPolicyReviewRoute(loc) {
    var targetLoc = loc || (typeof window !== 'undefined' ? window.location : null);
    if (!targetLoc) return false;
    var hash = String(targetLoc.hash || '');
    if (hash === ROUTE_HASH || hash.indexOf(ROUTE_HASH + '/') === 0) {
      return true;
    }
    var search = String(targetLoc.search || '');
    return /(?:^|[?&])ws_(?:route|page)=policy-review(?:&|$)/i.test(search);
  }

  function buildRouteUrl(includeRoute, loc) {
    var targetLoc = loc || (typeof window !== 'undefined' ? window.location : null);
    if (!targetLoc) return includeRoute ? ROUTE_HASH : '/';
    var pathname = String(targetLoc.pathname || '/');
    var rawSearch = String(targetLoc.search || '');
    var cleanedSearch = '';
    if (rawSearch) {
      var params = rawSearch.replace(/^\?/, '').split('&').filter(function (part) {
        return part && !/^ws_(?:route|page)=policy-review$/i.test(part);
      });
      if (params.length > 0) cleanedSearch = '?' + params.join('&');
    }
    return pathname + cleanedSearch + (includeRoute ? ROUTE_HASH : '');
  }

  function syncHistoryRoute(shouldBePoiRoute) {
    if (typeof window === 'undefined' || !window.location) return;
    var targetUrl = buildRouteUrl(Boolean(shouldBePoiRoute), window.location);
    if (window.history && typeof window.history.pushState === 'function') {
      try {
        window.history.pushState({ wsRoute: shouldBePoiRoute ? 'policy-review' : null }, '', targetUrl);
        return;
      } catch (e) {
        // Fallback to location.hash below
      }
    }
    try {
      window.location.hash = shouldBePoiRoute ? ROUTE_HASH : '';
    } catch (err) {
      // Ignore hash write errors
    }
  }

  function syncRailTabVisualState() {
    if (typeof document === 'undefined') return;
    var html = document.documentElement;
    if (html) {
      html.classList.toggle('ws-poi-open', Boolean(state.open));
      if (html.dataset) {
        if (state.open) {
          html.dataset.wsRoute = 'policy-review';
        } else {
          delete html.dataset.wsRoute;
        }
      }
    }
    var ul = document.querySelector('ul.left-header');
    var tab = document.querySelector('.' + RAIL_TAB_CLASS);
    if (state.open) {
      if (ul) suspendOtherActiveRailItems(ul);
      if (tab) {
        tab.classList.add('active');
        tab.setAttribute('aria-pressed', 'true');
      }
    } else {
      restoreOtherActiveRailItems();
      if (tab) {
        tab.classList.remove('active');
        tab.setAttribute('aria-pressed', 'false');
      }
    }
  }

  function ensureWorkspace(hasLeftRail) {
    if (typeof document === 'undefined' || !document.body) return null;
    var wrap = document.getElementById(WORKSPACE_ID);
    if (!wrap) {
      wrap = createEl('div', {
        id: WORKSPACE_ID,
        className: 'ws-poi-workspace' + (hasLeftRail ? '' : ' ws-poi-full'),
        role: 'region',
        'aria-label': '保单检视工作台'
      });

      if (!hasLeftRail) {
        var topbar = createEl('div', { className: 'ws-poi-topbar' }, [
          createEl('button', {
            type: 'button',
            className: 'ws-poi-back-btn',
            textContent: '← 返回工作台首页'
          }),
          createEl('span', {
            className: 'ws-poi-topbar-title',
            textContent: '保单检视分析工作台'
          })
        ]);
        var backBtn = topbar.querySelector('.ws-poi-back-btn');
        if (backBtn) {
          backBtn.addEventListener('click', function () {
            close();
          });
        }
        wrap.appendChild(topbar);
      }

      var iframe = createEl('iframe', {
        id: FRAME_ID,
        className: 'ws-poi-frame',
        src: resolvePoiUrl(),
        title: '保单检视工作台'
      });
      var syncSessionToFrame = function (session) {
        try {
          if (iframe.contentWindow && session) {
            iframe.contentWindow.postMessage({ type: 'WS_ACCOUNT_SYNC', session: session }, '*');
          }
        } catch (e) {
          // ignore
        }
      };
      var syncExpressProductsToFrame = function () {
        if (!iframe.contentWindow) return;
        var localCache = null;
        var localFavs = null;
        try {
          if (typeof localStorage !== 'undefined' && localStorage) {
            var raw = localStorage.getItem('ws_express_products_cache_v1');
            if (raw) {
              var parsed = JSON.parse(raw);
              if (parsed && typeof parsed === 'object') localCache = parsed;
            }
            var rawFav = localStorage.getItem('ws_favorite_products');
            if (rawFav) {
              var parsedFav = JSON.parse(rawFav);
              if (Array.isArray(parsedFav)) localFavs = parsedFav;
            }
          }
        } catch (e) {
          // ignore
        }
        if (localCache || localFavs) {
          try {
            iframe.contentWindow.postMessage({
              type: 'WS_EXPRESS_PRODUCTS_SYNC',
              productsCache: localCache,
              favorites: localFavs
            }, '*');
          } catch (errPost) {}
        }
        try {
          if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && typeof chrome.storage.local.get === 'function') {
            chrome.storage.local.get(['ws_express_products_cache_v1', 'ws_favorite_products'], function (res) {
              var cached = res && res.ws_express_products_cache_v1;
              var favs = res && res.ws_favorite_products;
              if (((cached && typeof cached === 'object') || Array.isArray(favs)) && iframe.contentWindow) {
                try {
                  iframe.contentWindow.postMessage({
                    type: 'WS_EXPRESS_PRODUCTS_SYNC',
                    productsCache: cached && typeof cached === 'object' ? cached : localCache,
                    favorites: Array.isArray(favs) ? favs : localFavs
                  }, '*');
                } catch (err) {}
              }
            });
          }
        } catch (e2) {
          // ignore
        }
      };
      iframe.addEventListener('load', function () {
        var ac = root && root.WonderSIS && root.WonderSIS.AccountClient;
        if (ac && typeof ac.loadSession === 'function') {
          ac.loadSession().then(syncSessionToFrame);
        }
        syncExpressProductsToFrame();
      });
      var acClient = root && root.WonderSIS && root.WonderSIS.AccountClient;
      if (acClient && typeof acClient.onSessionChange === 'function') {
        acClient.onSessionChange(syncSessionToFrame);
      }
      wrap.appendChild(iframe);
      document.body.appendChild(wrap);
    } else {
      wrap.classList.toggle('ws-poi-full', !hasLeftRail);
      var existingFrame = wrap.querySelector('#' + FRAME_ID);
      if (existingFrame && !existingFrame.getAttribute('src')) {
        existingFrame.setAttribute('src', resolvePoiUrl());
      }
    }
    return wrap;
  }

  function open(options) {
    if (typeof document === 'undefined') return;
    var hasLeftRail = Boolean(document.querySelector('.left_bar'));
    if (document.title && document.title !== POI_PAGE_TITLE && !state.prevTitle) {
      state.prevTitle = document.title;
    }
    document.title = POI_PAGE_TITLE;

    state.open = true;
    syncRailTabVisualState();

    if (!(options && options.syncHistory === false) && !isPolicyReviewRoute()) {
      syncHistoryRoute(true);
    }

    if (postNativeIpadAction('open', hasLeftRail)) {
      return;
    }

    var wrap = ensureWorkspace(hasLeftRail);
    if (wrap) {
      wrap.classList.add('ws-poi-visible');
      var frameEl = wrap.querySelector ? wrap.querySelector('#' + FRAME_ID) : null;
      if (frameEl && frameEl.contentWindow) {
        try {
          var rawCache = typeof localStorage !== 'undefined' && localStorage ? localStorage.getItem('ws_express_products_cache_v1') : null;
          var rawFavs = typeof localStorage !== 'undefined' && localStorage ? localStorage.getItem('ws_favorite_products') : null;
          var parsedCache = rawCache ? JSON.parse(rawCache) : null;
          var parsedFavs = rawFavs ? JSON.parse(rawFavs) : null;
          if ((parsedCache && typeof parsedCache === 'object') || Array.isArray(parsedFavs)) {
            frameEl.contentWindow.postMessage({
              type: 'WS_EXPRESS_PRODUCTS_SYNC',
              productsCache: parsedCache && typeof parsedCache === 'object' ? parsedCache : null,
              favorites: Array.isArray(parsedFavs) ? parsedFavs : null
            }, '*');
          }
        } catch (e) {
          // ignore
        }
      }
    }
  }

  function close(options) {
    state.open = false;
    syncRailTabVisualState();

    if (typeof document !== 'undefined' && state.prevTitle) {
      document.title = state.prevTitle;
      state.prevTitle = '';
    }

    if (!(options && (options.syncHistory === false || options.preserveRoute === true)) && isPolicyReviewRoute()) {
      syncHistoryRoute(false);
    }

    if (postNativeIpadAction('close', Boolean(typeof document !== 'undefined' && document.querySelector('.left_bar')))) {
      return;
    }

    if (typeof document !== 'undefined') {
      var wrap = document.getElementById(WORKSPACE_ID);
      if (wrap) {
        wrap.classList.remove('ws-poi-visible');
      }
    }
  }

  function handleRouteChange() {
    if (isPolicyReviewRoute()) {
      open({ syncHistory: false });
    } else if (state.open) {
      close({ syncHistory: false });
    }
  }

  function toggle() {
    if (state.open) close();
    else open();
  }

  function isOpen() {
    return Boolean(state.open);
  }

  function bindRailContainerEvents(ul) {
    if (!ul) return;
    if (state.boundRails && state.boundRails.has(ul)) return;
    if (state.boundRails) state.boundRails.add(ul);
    else if (ul.dataset && ul.dataset.wsPoiRailBound === '1') return;
    if (ul.dataset) ul.dataset.wsPoiRailBound = '1';

    ul.addEventListener('click', function (e) {
      var target = e.target;
      var li = target && target.closest ? target.closest('li') : null;
      if (!li || !ul.contains(li)) return;
      if (li.classList && li.classList.contains(RAIL_TAB_CLASS)) return;
      if (li.classList && (li.classList.contains('logoArea') || li.classList.contains('goodStart') || li.classList.contains('preOpen'))) {
        return;
      }
      if (state.open) {
        var isSameUnderlyingPage = Boolean(li.classList && li.classList.contains(SUSPENDED_ACTIVE_CLASS));
        close(isSameUnderlyingPage ? undefined : { preserveRoute: true });
      }
    });
  }

  function ensureLeftRailTab() {
    if (typeof document === 'undefined') return false;
    var ul = document.querySelector('ul.left-header');
    if (!ul) return false;

    bindRailContainerEvents(ul);

    var existing = ul.querySelector('.' + RAIL_TAB_CLASS);
    if (existing) {
      syncRailTabVisualState();
      return true;
    }

    // Wait until at least one primary nav item is present (e.g. after AIA async head.html load)
    var hasNavItem = false;
    var children = ul.children || [];
    for (var i = 0; i < children.length; i++) {
      var child = children[i];
      if (!child || child.tagName !== 'LI') continue;
      if (child.classList &&
          !child.classList.contains('logoArea') &&
          !child.classList.contains('goodStart') &&
          !child.classList.contains('preOpen')) {
        hasNavItem = true;
        break;
      }
    }
    if (!hasNavItem) return false;

    var tab = createEl('li', {
      className: RAIL_TAB_CLASS + ' left-header ws-rail-item',
      role: 'button',
      tabindex: '0',
      'aria-pressed': state.open ? 'true' : 'false',
      title: '保单检视分析工作台',
      dataset: { wsPolicyReview: '1' }
    }, [
      createEl('span', { className: 'ws-rail-icon', 'aria-hidden': 'true' }, [
        makeShieldSvg('ws-rail-svg')
      ]),
      createEl('p', { textContent: '保单检视' })
    ]);

    tab.addEventListener('click', function (e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
      toggle();
    });
    tab.addEventListener('keydown', function (e) {
      if (e && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        toggle();
      }
    });

    var anchor = ul.querySelector('li.commentSet, li.goodStart, li.preOpen, li.ws-account-rail-tab');
    if (anchor && ul.insertBefore) {
      ul.insertBefore(tab, anchor);
    } else {
      ul.appendChild(tab);
    }

    syncRailTabVisualState();
    return true;
  }

  function makeHomeBadgeDataUri() {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<defs>' +
        '<linearGradient id="wsPoiBadgeGrad" x1="0%" y1="0%" x2="100%" y2="100%">' +
          '<stop offset="0%" stop-color="#10B981"/>' +
          '<stop offset="100%" stop-color="#047857"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<circle cx="32" cy="32" r="30" fill="url(#wsPoiBadgeGrad)"/>' +
      '<path d="M32 15.5l13.5 5.2v10.2c0 9.6-5.8 15.8-13.5 18.7C24.3 46.7 18.5 40.5 18.5 30.9V20.7L32 15.5z" fill="#FFFFFF" fill-opacity="0.18" stroke="#FFFFFF" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<polyline points="25.5 32 30.3 36.8 39 27" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function ensureHomeCard() {
    if (typeof document === 'undefined' || state.page !== 'home') return false;
    var list = document.querySelector('.landing_page .landing_page_cont ul.cle');
    if (!list) return false;
    if (list.querySelector('.' + HOME_CARD_CLASS)) return true;

    var card = createEl('li', {
      className: 'fl font_cen ' + HOME_CARD_CLASS,
      role: 'button',
      tabindex: '0',
      dataset: { wsPolicyReview: '1' }
    }, [
      createEl('img', {
        src: makeHomeBadgeDataUri(),
        alt: '保单检视',
        width: '40%'
      }),
      createEl('h6', { className: 'font_cen', textContent: '保单检视' }),
      createEl('p', { className: 'pad20_40' }, [
        createEl('span', { textContent: 'PDF 全景分析 · 缺口诊断' })
      ])
    ]);

    card.addEventListener('click', function (e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
      open();
    });
    card.addEventListener('keydown', function (e) {
      if (e && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        open();
      }
    });

    list.appendChild(card);
    return true;
  }

  function observeDom() {
    if (typeof MutationObserver !== 'function' || typeof document === 'undefined') return;
    var target = document.querySelector('.left_bar_lef') ||
      document.querySelector('.headUl') ||
      document.querySelector('.left_bar') ||
      document.querySelector('.landing_page') ||
      document.body;
    if (!target) return;

    if (state.observer) {
      state.observer.disconnect();
      state.observer = null;
    }

    state.observer = new MutationObserver(function () {
      ensureLeftRailTab();
      if (state.page === 'home') ensureHomeCard();
    });
    state.observer.observe(target, { childList: true, subtree: true });
  }

  function resolveProductExpressUrl() {
    var p = typeof window !== 'undefined' && window.location && window.location.pathname
      ? String(window.location.pathname)
      : '';
    if (p.indexOf('/NewSIS/SIS/web/') !== -1) {
      return '../productModem/productModemIndex.html';
    }
    return '/NewSIS/SIS/web/productModem/productModemIndex.html';
  }

  function isTrustedPoiMessage(e) {
    if (!e || !e.data || e.data.type !== QUICK_PROPOSAL_KEY) return false;
    if (typeof document !== 'undefined') {
      var frame = document.getElementById(FRAME_ID);
      if (frame && frame.contentWindow && e.source === frame.contentWindow) return true;
    }
    var origin = String(e.origin || '');
    if (origin && (origin.indexOf('chrome-extension://') === 0 || origin.indexOf('safari-web-extension://') === 0 || origin.indexOf('wondersis-app://') === 0)) {
      return true;
    }
    if (typeof window !== 'undefined' && window.location && window.location.origin && origin === window.location.origin) {
      return true;
    }
    return false;
  }

  function handlePoiMessage(e) {
    if (!isTrustedPoiMessage(e)) return false;
    var payload = e.data;
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(QUICK_PROPOSAL_KEY, JSON.stringify(payload));
        localStorage.removeItem('directData');
      }
    } catch (err) {
      // Ignore storage errors
    }
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ ws_poi_quick_proposal: payload });
      }
    } catch (err2) {
      // Ignore extension storage errors
    }

    var currentPath = (typeof window !== 'undefined' && window.location && window.location.pathname)
      ? String(window.location.pathname).toLowerCase()
      : '';
    var isAlreadyExpressPage = currentPath.indexOf('productmodem') !== -1;

    if (isAlreadyExpressPage) {
      close();
      if (typeof window !== 'undefined' && window.location && typeof window.location.reload === 'function') {
        window.location.reload();
      }
      return true;
    }

    close({ preserveRoute: true });
    if (typeof window !== 'undefined' && window.location) {
      window.location.href = resolveProductExpressUrl();
    }
    return true;
  }

  function init(page, settings) {
    state.page = page || (Settings ? Settings.detectPage() : 'other');
    state.settings = settings || null;
    if (state.page === 'login') return;

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      if (!state.messageListenerBound) {
        window.addEventListener('message', handlePoiMessage);
        state.messageListenerBound = true;
      }
      if (!state.routeListenersBound) {
        window.addEventListener('popstate', handleRouteChange);
        window.addEventListener('hashchange', handleRouteChange);
        state.routeListenersBound = true;
      }
    }

    ensureLeftRailTab();
    if (state.page === 'home') {
      ensureHomeCard();
    }
    if (isPolicyReviewRoute()) {
      open({ syncHistory: false });
    }
    observeDom();
  }

  function destroy() {
    close({ preserveRoute: true });
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      if (state.messageListenerBound) {
        window.removeEventListener('message', handlePoiMessage);
        state.messageListenerBound = false;
      }
      if (state.routeListenersBound) {
        window.removeEventListener('popstate', handleRouteChange);
        window.removeEventListener('hashchange', handleRouteChange);
        state.routeListenersBound = false;
      }
    }
    if (state.observer) {
      state.observer.disconnect();
      state.observer = null;
    }
    if (typeof document !== 'undefined') {
      var tabs = document.querySelectorAll('.' + RAIL_TAB_CLASS);
      for (var i = 0; i < tabs.length; i++) {
        if (tabs[i].parentNode) tabs[i].parentNode.removeChild(tabs[i]);
      }
      var cards = document.querySelectorAll('.' + HOME_CARD_CLASS);
      for (var j = 0; j < cards.length; j++) {
        if (cards[j].parentNode) cards[j].parentNode.removeChild(cards[j]);
      }
      var wrap = document.getElementById(WORKSPACE_ID);
      if (wrap && wrap.parentNode) {
        wrap.parentNode.removeChild(wrap);
      }
    }
  }

  var api = {
    ROUTE_HASH: ROUTE_HASH,
    init: init,
    open: open,
    close: close,
    toggle: toggle,
    isOpen: isOpen,
    destroy: destroy,
    resolvePoiUrl: resolvePoiUrl,
    isPolicyReviewRoute: isPolicyReviewRoute,
    buildRouteUrl: buildRouteUrl,
    _handleRouteChange: handleRouteChange,
    _handlePoiMessage: handlePoiMessage,
    _resolveProductExpressUrl: resolveProductExpressUrl
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.PolicyReviewEnhancer = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
