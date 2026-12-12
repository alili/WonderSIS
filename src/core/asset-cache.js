(function (root) {
  'use strict';

  var LARGE_JS_THRESHOLD_BYTES = 50 * 1024;
  var WARM_TTL_MS = 12 * 60 * 60 * 1000;
  var PAGE_PRELOAD_TTL_MS = 24 * 60 * 60 * 1000;
  var WARM_STORAGE_KEY = 'ws_asset_warm_v1';
  var PAGE_LARGE_JS_KEY = 'ws_page_large_js_v1';
  var LEGACY_PREFETCH_KEY = 'ws_prefetched_steps_v1';
  var MAX_ASSETS_PER_WARM = 36;
  var MAX_PRELOAD_SCRIPTS_PER_PAGE = 6;

  var STEP_FLOW = [
    { page: 'home', files: ['home/home.html'] },
    { page: 'my-proposals', files: ['myRecommendation/myRecommendationIndex.html'] },
    { page: 'step-customer', files: ['createRecommendation/createRecommendationIndex.html'] },
    { page: 'step-product', files: ['productSelect/1_New_proposal_2_p2.html'] },
    { page: 'step-riders', files: ['additionalRisks/additionalRisks.html', 'additionalRisks/additionalRisks_gz.html'] },
    { page: 'step-premium', files: ['calculaedPremium/calculaedPremium_1_multiple_all.html'] },
    { page: 'step-overview', files: ['profitShow/profitShowIndex.html'] },
    { page: 'proposal-view', files: ['profitDemo/recommendation-new-multiple.html'] }
  ];

  var PINNED_WARM_JS_PATHS = [
    '/NewSIS/SIS/lib/echarts.min.js',
    '/NewSIS/SIS/lib/common/common.js',
    '/NewSIS/SIS/lib/jquery/jquery.min.js',
    '/NewSIS/SIS/lib/crypto-js.js',
    '/NewSIS/SIS/lib/mobiscroll.custom-3.0.0-beta6.min.js',
    '/NewSIS/SIS/web/calculaedPremium/calculaedPremium_1_multiple_all.js'
  ];

  function buildPinnedWarmAssets(currentHref) {
    var base = parseUrl(currentHref);
    if (!base) return [];
    if (base.protocol !== 'http:' && base.protocol !== 'https:') return [];
    return PINNED_WARM_JS_PATHS.map(function (relPath) {
      var u = parseUrl(relPath, base.origin);
      if (!u || !isCacheableJsUrl(u.href)) return null;
      return {
        url: u.origin + u.pathname,
        as: 'script',
        priority: 120
      };
    }).filter(Boolean);
  }

  function getDownstreamStartIndex(page) {
    if (page === 'login') return 0;
    if (page === 'home') return 1;
    if (page === 'my-proposals') return 2;
    if (page === 'step-customer') return 3;
    if (page === 'step-product') return 4;
    if (page === 'step-riders') return 5;
    if (page === 'step-premium') return 6;
    if (page === 'step-overview') return 7;
    return -1;
  }

  function parseUrl(rawUrl, base) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    try {
      return base ? new URL(rawUrl, base) : new URL(rawUrl);
    } catch (e) {
      return null;
    }
  }

  function isDynamicExcludedJs(url) {
    var u = parseUrl(url);
    if (!u) return true;
    var lowerHref = u.href.toLowerCase();
    var lowerPath = u.pathname.toLowerCase();

    if (lowerPath.indexOf('/newsis/') !== -1) {
      var afterPrefix = lowerHref.slice(lowerHref.indexOf('/newsis/') + '/newsis/'.length);
      var pathAndQuery = afterPrefix.split('#')[0];
      if (pathAndQuery.indexOf('jsonp') !== -1) return true;
    } else if (lowerPath.indexOf('jsonp') !== -1 || u.search.toLowerCase().indexOf('jsonp') !== -1) {
      return true;
    }

    var jsSegment = lowerPath;
    var newSisIdx = lowerPath.indexOf('/newsis/');
    if (newSisIdx !== -1) {
      jsSegment = lowerPath.slice(newSisIdx + '/newsis/'.length);
    }
    if (/(?:config|version|token|auth|session|captcha|verify)/i.test(jsSegment)) {
      return true;
    }
    if (/(?:^|\/|-|_)env/i.test(jsSegment)) {
      return true;
    }
    return false;
  }

  function isCacheableJsUrl(url) {
    var u = parseUrl(url);
    if (!u) return false;
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    if (u.hostname.toLowerCase() !== 'm.aia.com.cn') return false;
    var lowerPath = u.pathname.toLowerCase();
    if (lowerPath.indexOf('/newsis/') !== 0) return false;
    if (!lowerPath.endsWith('.js')) return false;
    return !isDynamicExcludedJs(u.href);
  }

  function isCacheablePngUrl(url) {
    var u = parseUrl(url);
    if (!u) return false;
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    if (u.hostname.toLowerCase() !== 'm.aia.com.cn') return false;
    var lowerPath = u.pathname.toLowerCase();
    if (lowerPath.indexOf('/newsis/') !== 0) return false;
    if (!lowerPath.endsWith('.png')) return false;
    if (/(?:captcha|verify)/i.test(lowerPath)) return false;
    return true;
  }

  function hasVolatileCacheBuster(url) {
    var u = parseUrl(url);
    if (!u || !u.search) return false;
    return /(?:^|[?&])(?:_|t|ts|timestamp|rand|random|r)=\d{8,}|0\.\d+/i.test(u.search);
  }

  function getJsPriorityScore(url) {
    var u = parseUrl(url);
    if (!u) return 0;
    var lowerPath = u.pathname.toLowerCase();
    if (lowerPath.endsWith('.png')) return 25;
    if (lowerPath.endsWith('.css')) return 15;
    if (!lowerPath.endsWith('.js')) return 0;

    if (/(?:echarts|xlsx|pdf|html2canvas|canvas|vue|angular|moment|lodash|chunk|bundle|vendor)/i.test(lowerPath)) {
      return 100;
    }
    if (/(?:jquery|layer|laydate|mobiscroll|swiper|axios|bootstrap|crypto|mui|vant|zepto|polyfill|babel)/i.test(lowerPath)) {
      return 80;
    }
    if (/(?:calculaedpremium|calculatedpremium|additionalrisks|profitshow|recommendation-new|productselect|new_proposal|myrecommendation)/i.test(lowerPath)) {
      return 75;
    }
    if (/\.min\.js$/i.test(lowerPath) || /\/(?:lib|libs|plugin|plugins|static)\//i.test(lowerPath)) {
      return 65;
    }
    return 45;
  }

  function resolveWebRoot(currentHref) {
    var u = parseUrl(currentHref);
    if (!u) return '';
    var match = u.pathname.match(/^(.*?\/NewSIS\/SIS\/web\/)/i);
    if (match) {
      return u.origin + match[1];
    }
    return u.origin + u.pathname.replace(/[^/]*$/, '');
  }

  function buildDownstreamHtmlUrls(currentHref, page, inlineText) {
    var startIdx = getDownstreamStartIndex(page);
    if (startIdx < 0 || !currentHref) return [];

    var baseUrl = parseUrl(currentHref);
    if (!baseUrl) return [];

    var webRoot = resolveWebRoot(currentHref);
    var results = [];
    var seen = new Set();

    function addUrl(raw, resolveBase) {
      if (!raw) return;
      var resolved = parseUrl(raw, resolveBase || baseUrl.href);
      if (!resolved) return;
      if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return;
      if (resolved.origin !== baseUrl.origin) return;
      if (resolved.pathname === baseUrl.pathname) return;
      var clean = resolved.origin + resolved.pathname + resolved.search;
      if (!seen.has(clean)) {
        seen.add(clean);
        results.push(clean);
      }
    }

    if (inlineText) {
      var htmlRefRe = /['"]([^'"\s<>]*?(?:home|myRecommendationIndex|createRecommendationIndex|productSelect|1_new_proposal[^'"\s<>]*|additionalRisks(?:_gz)?|calculaedPremium[^'"\s<>]*|calculatedPremium[^'"\s<>]*|profitShowIndex|recommendation-new[^'"\s<>]*|profitdemo[^'"\s<>]*)\.html(?:\?[^'"\s<>]*)?)['"]/gi;
      var m;
      while ((m = htmlRefRe.exec(inlineText)) !== null) {
        addUrl(m[1], baseUrl.href);
      }
    }

    for (var i = startIdx; i < STEP_FLOW.length; i++) {
      var files = STEP_FLOW[i].files;
      for (var j = 0; j < files.length; j++) {
        addUrl(files[j], webRoot);
      }
    }

    return results;
  }

  function extractPageAssets(htmlText, htmlUrl, alreadyLoadedSet) {
    if (!htmlText || !htmlUrl) return [];
    var base = parseUrl(htmlUrl);
    if (!base) return [];

    var loaded = alreadyLoadedSet || new Set();
    var seen = new Set();
    var assets = [];

    function addAsset(raw, asType) {
      if (!raw) return;
      var trimmed = String(raw).trim();
      if (!trimmed || trimmed.indexOf('javascript:') === 0 || trimmed.indexOf('data:') === 0) return;
      if (trimmed.indexOf('${') !== -1 || trimmed.indexOf('<') !== -1 || /[?&=]$/.test(trimmed)) return;

      var resolved = parseUrl(trimmed, htmlUrl);
      if (!resolved) return;
      if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return;
      if (resolved.origin !== base.origin) return;

      var href = resolved.origin + resolved.pathname + resolved.search;
      var lowerPath = resolved.pathname.toLowerCase();

      if (asType === 'script') {
        if (!lowerPath.endsWith('.js')) return;
        if (resolved.hostname.toLowerCase() === 'm.aia.com.cn') {
          if (!isCacheableJsUrl(href)) return;
        } else if (isDynamicExcludedJs(href)) {
          return;
        }
      } else if (asType === 'style') {
        if (!lowerPath.endsWith('.css')) return;
      } else if (asType === 'image') {
        if (!lowerPath.endsWith('.png')) return;
        if (resolved.hostname.toLowerCase() === 'm.aia.com.cn') {
          if (!isCacheablePngUrl(href)) return;
        } else if (/(?:captcha|verify)/i.test(lowerPath)) {
          return;
        }
      }

      if (loaded.has(href) || seen.has(href)) return;
      seen.add(href);

      assets.push({
        url: href,
        as: asType,
        priority: getJsPriorityScore(href)
      });
    }

    if (typeof DOMParser !== 'undefined') {
      try {
        var doc = new DOMParser().parseFromString(htmlText, 'text/html');
        doc.querySelectorAll('script[src]').forEach(function (el) {
          addAsset(el.getAttribute('src'), 'script');
        });
        doc.querySelectorAll('link[rel="stylesheet"][href]').forEach(function (el) {
          addAsset(el.getAttribute('href'), 'style');
        });
        doc.querySelectorAll('img[src]').forEach(function (el) {
          addAsset(el.getAttribute('src'), 'image');
        });
      } catch (e) {
        // Continue with regex extraction fallback
      }
    }

    if (assets.length === 0) {
      var scriptRe = /<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
      var sm;
      while ((sm = scriptRe.exec(htmlText)) !== null) {
        addAsset(sm[1], 'script');
      }

      var linkRe = /<link\b[^>]*\brel\s*=\s*["']stylesheet["'][^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>|<link\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*\brel\s*=\s*["']stylesheet["'][^>]*>/gi;
      var lm;
      while ((lm = linkRe.exec(htmlText)) !== null) {
        addAsset(lm[1] || lm[2], 'style');
      }

      var imgRe = /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
      var im;
      while ((im = imgRe.exec(htmlText)) !== null) {
        addAsset(im[1], 'image');
      }
    }

    var docWriteRe = /document\.write\s*\([^)]*<script[^>]*\bsrc\s*=\s*\\?["']([^"'\\]+)\\?["']/gi;
    var dwm;
    while ((dwm = docWriteRe.exec(htmlText)) !== null) {
      addAsset(dwm[1], 'script');
    }

    assets.sort(function (a, b) {
      return b.priority - a.priority;
    });

    return assets;
  }

  function formatBytes(bytes) {
    var val = Number(bytes);
    if (!Number.isFinite(val) || val <= 0) return '0 KB';
    if (val < 1024) return Math.round(val) + ' B';
    var kb = val / 1024;
    if (kb < 100) return kb.toFixed(1).replace(/\.0$/, '') + ' KB';
    if (kb < 1024) return Math.round(kb) + ' KB';
    var mb = kb / 1024;
    return mb.toFixed(2).replace(/0$/, '').replace(/\.0$/, '') + ' MB';
  }

  function readStorageJson(storage, key, fallback) {
    try {
      if (!storage) return fallback;
      var raw = storage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeStorageJson(storage, key, val) {
    try {
      if (!storage) return;
      storage.setItem(key, JSON.stringify(val));
    } catch (e) {
      // Ignore quota / private browsing errors
    }
  }

  function recordPageLargeJs(pathname, entries, now, storage) {
    var targetStorage = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!targetStorage || !pathname || !Array.isArray(entries)) return [];

    var ts = typeof now === 'number' ? now : Date.now();
    var filtered = entries
      .filter(function (item) {
        return item &&
          item.url &&
          item.initiatorType === 'script' &&
          (Number(item.size) || 0) >= LARGE_JS_THRESHOLD_BYTES &&
          !hasVolatileCacheBuster(item.url) &&
          isCacheableJsUrl(item.url);
      })
      .sort(function (a, b) {
        return (Number(b.size) || 0) - (Number(a.size) || 0);
      })
      .slice(0, MAX_PRELOAD_SCRIPTS_PER_PAGE)
      .map(function (item) {
        return normalizeUrlClean(item.url);
      })
      .filter(Boolean);

    if (!filtered.length) return [];

    var store = readStorageJson(targetStorage, PAGE_LARGE_JS_KEY, {});
    store[pathname] = {
      updatedAt: ts,
      urls: filtered
    };
    writeStorageJson(targetStorage, PAGE_LARGE_JS_KEY, store);
    return filtered;
  }

  function getPageLargeJs(pathname, now, storage) {
    var targetStorage = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!targetStorage || !pathname) return [];
    var ts = typeof now === 'number' ? now : Date.now();
    var store = readStorageJson(targetStorage, PAGE_LARGE_JS_KEY, {});
    var rec = store[pathname];
    if (!rec || !Array.isArray(rec.urls)) return [];
    if (ts - (Number(rec.updatedAt) || 0) > PAGE_PRELOAD_TTL_MS) {
      delete store[pathname];
      writeStorageJson(targetStorage, PAGE_LARGE_JS_KEY, store);
      return [];
    }
    return rec.urls;
  }

  function normalizeUrlClean(rawUrl) {
    var u = parseUrl(rawUrl);
    if (!u) return '';
    return u.origin + u.pathname + u.search;
  }

  function clearLocalWarmState() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(WARM_STORAGE_KEY);
        localStorage.removeItem(PAGE_LARGE_JS_KEY);
      }
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(LEGACY_PREFETCH_KEY);
      }
    } catch (e) {
      // Ignore storage errors
    }
  }

  function sendMetricsToBackground(items) {
    if (!items || !items.length) return;
    if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return;
    try {
      chrome.runtime.sendMessage(
        { type: 'WS_REPORT_SCRIPT_METRICS', items: items },
        function () {
          void chrome.runtime.lastError;
        }
      );
    } catch (e) {
      // Ignore messaging failures during unload
    }
  }

  function reportCurrentPageScriptMetrics() {
    if (typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') return;
    if (typeof window === 'undefined' || !window.location) return;

    var entries = performance.getEntriesByType('resource') || [];
    var items = [];
    var pageScripts = [];

    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      if (!entry || !entry.name) continue;
      if (!isCacheableJsUrl(entry.name)) continue;

      var size = Number(entry.decodedBodySize) || Number(entry.encodedBodySize) || 0;
      var cached = entry.transferSize === 0 && size > 0;
      items.push({
        url: normalizeUrlClean(entry.name),
        size: size,
        cached: cached
      });

      if (entry.initiatorType === 'script' && size >= LARGE_JS_THRESHOLD_BYTES) {
        pageScripts.push({
          url: entry.name,
          size: size,
          initiatorType: 'script'
        });
      }
    }

    if (pageScripts.length) {
      recordPageLargeJs(window.location.pathname, pageScripts, Date.now());
    }
    if (items.length) {
      sendMetricsToBackground(items);
    }
  }

  function readWarmState(now) {
    var empty = { html: {}, assets: {}, miss: {} };
    if (typeof localStorage === 'undefined') return empty;
    var parsed = readStorageJson(localStorage, WARM_STORAGE_KEY, empty);
    var ts = typeof now === 'number' ? now : Date.now();
    var next = { html: {}, assets: {}, miss: {} };

    ['html', 'assets', 'miss'].forEach(function (bucket) {
      var src = parsed[bucket];
      if (!src || typeof src !== 'object') return;
      Object.keys(src).forEach(function (k) {
        var stamp = Number(src[k]) || 0;
        if (ts - stamp <= WARM_TTL_MS) {
          next[bucket][k] = stamp;
        }
      });
    });

    return next;
  }

  function writeWarmState(state) {
    if (typeof localStorage === 'undefined') return;
    writeStorageJson(localStorage, WARM_STORAGE_KEY, state);
  }

  function injectPrefetchLink(url, asType) {
    if (typeof document === 'undefined' || !document.head || !url) return;
    var escaped = url.replace(/"/g, '\\"');
    if (document.head.querySelector('link[rel="prefetch"][href="' + escaped + '"]')) return;
    var link = document.createElement('link');
    link.rel = 'prefetch';
    if (asType) link.as = asType;
    link.href = url;
    document.head.appendChild(link);
  }

  function collectAlreadyLoadedAssets() {
    var loaded = new Set();
    if (typeof document === 'undefined') return loaded;
    document.querySelectorAll('script[src]').forEach(function (s) {
      if (s.src) loaded.add(normalizeUrlClean(s.src) || s.src);
    });
    document.querySelectorAll('link[rel="stylesheet"][href]').forEach(function (l) {
      if (l.href) loaded.add(normalizeUrlClean(l.href) || l.href);
    });
    document.querySelectorAll('img[src]').forEach(function (img) {
      if (img.src) loaded.add(normalizeUrlClean(img.src) || img.src);
    });
    return loaded;
  }

  function scheduleIdleWarm(page) {
    if (typeof window === 'undefined' || !window.location || typeof document === 'undefined') return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    if (typeof fetch !== 'function') return;
    if (getDownstreamStartIndex(page) < 0) return;

    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && (conn.saveData || conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g')) {
      return;
    }

    if (document.documentElement.dataset.wsAssetWarmScheduled === '1') return;
    document.documentElement.dataset.wsAssetWarmScheduled = '1';

    function runWarm() {
      var inlineParts = [];
      try {
        document.querySelectorAll('script:not([src])').forEach(function (s) {
          if (s.textContent) inlineParts.push(s.textContent);
        });
        document.querySelectorAll('a[href]').forEach(function (a) {
          var h = a.getAttribute('href');
          if (h) inlineParts.push('"' + h + '"');
        });
      } catch (e) {
        // Ignore DOM scan errors
      }

      var now = Date.now();
      var state = readWarmState(now);
      var loadedSet = collectAlreadyLoadedAssets();
      var htmlCandidates = buildDownstreamHtmlUrls(window.location.href, page, inlineParts.join('\n'));
      var htmlQueue = htmlCandidates.filter(function (u) {
        return !state.html[u] && !state.miss[u];
      });

      var discoveredAssets = [];
      var assetSeen = new Set();
      var pinnedAssets = buildPinnedWarmAssets(window.location.href);
      for (var p = 0; p < pinnedAssets.length; p++) {
        var pa = pinnedAssets[p];
        if (!assetSeen.has(pa.url) && !state.assets[pa.url] && !loadedSet.has(pa.url)) {
          assetSeen.add(pa.url);
          discoveredAssets.push(pa);
        }
      }

      if (!htmlQueue.length) {
        if (discoveredAssets.length) {
          warmAssetsBatch();
        }
        return;
      }

      var htmlCursor = 0;
      var htmlConcurrency = Math.min(2, htmlQueue.length);
      var activeHtmlWorkers = 0;

      function warmAssetsBatch() {
        discoveredAssets.sort(function (a, b) {
          return b.priority - a.priority;
        });

        var assetQueue = discoveredAssets.filter(function (asset) {
          return !state.assets[asset.url] && !loadedSet.has(asset.url);
        }).slice(0, MAX_ASSETS_PER_WARM);

        if (!assetQueue.length) {
          writeWarmState(state);
          return;
        }

        var assetCursor = 0;
        var assetConcurrency = Math.min(2, assetQueue.length);
        var activeAssetWorkers = 0;
        var discoveredMetrics = [];

        function finishAssets() {
          writeWarmState(state);
          if (discoveredMetrics.length) {
            sendMetricsToBackground(discoveredMetrics);
          }
        }

        function assetWorker() {
          if (assetCursor >= assetQueue.length) {
            activeAssetWorkers--;
            if (activeAssetWorkers === 0) finishAssets();
            return;
          }
          var asset = assetQueue[assetCursor++];
          if (asset.as !== 'script') {
            injectPrefetchLink(asset.url, asset.as);
            state.assets[asset.url] = Date.now();
            assetWorker();
            return;
          }

          fetch(asset.url, { mode: 'no-cors', credentials: 'same-origin', cache: 'force-cache' })
            .then(function (res) {
              if (!res || !res.ok) return null;
              return res.arrayBuffer();
            })
            .then(function (buf) {
              if (buf) {
                state.assets[asset.url] = Date.now();
                injectPrefetchLink(asset.url, 'script');
                if (buf.byteLength > 0) {
                  discoveredMetrics.push({
                    url: asset.url,
                    size: buf.byteLength,
                    cached: false
                  });
                }
              }
            })
            .catch(function () {
              // Ignore transient network errors
            })
            .then(assetWorker);
        }

        for (var k = 0; k < assetConcurrency; k++) {
          activeAssetWorkers++;
          assetWorker();
        }
      }

      function htmlWorker() {
        if (htmlCursor >= htmlQueue.length) {
          activeHtmlWorkers--;
          if (activeHtmlWorkers === 0) warmAssetsBatch();
          return;
        }
        var htmlUrl = htmlQueue[htmlCursor++];
        fetch(htmlUrl, { credentials: 'same-origin', cache: 'default' })
          .then(function (res) {
            if (!res || !res.ok) {
              state.miss[htmlUrl] = Date.now();
              return;
            }
            var ct = (res.headers && res.headers.get('content-type')) || '';
            if (ct && ct.toLowerCase().indexOf('text/html') === -1) {
              state.miss[htmlUrl] = Date.now();
              return;
            }
            return res.text().then(function (html) {
              state.html[htmlUrl] = Date.now();
              injectPrefetchLink(htmlUrl, 'document');
              var pageAssets = extractPageAssets(html, htmlUrl, loadedSet);
              for (var i = 0; i < pageAssets.length; i++) {
                var a = pageAssets[i];
                if (!assetSeen.has(a.url) && !state.assets[a.url]) {
                  assetSeen.add(a.url);
                  discoveredAssets.push(a);
                }
              }
            });
          })
          .catch(function () {
            // Ignore transient fetch errors
          })
          .then(htmlWorker);
      }

      for (var w = 0; w < htmlConcurrency; w++) {
        activeHtmlWorkers++;
        htmlWorker();
      }
    }

    function scheduleIdle() {
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(runWarm, { timeout: 2500 });
      } else {
        setTimeout(runWarm, 400);
      }
    }

    if (document.readyState === 'complete') {
      scheduleIdle();
    } else {
      window.addEventListener('load', scheduleIdle, { once: true });
    }
  }

  var messageListenerBound = false;
  var metricsScheduled = false;

  function init(page, settings) {
    if (!messageListenerBound &&
        typeof chrome !== 'undefined' &&
        chrome.runtime &&
        chrome.runtime.onMessage) {
      messageListenerBound = true;
      chrome.runtime.onMessage.addListener(function (message) {
        if (message && message.type === 'WS_CACHE_CLEARED') {
          clearLocalWarmState();
        }
      });
    }

    if (!settings || !settings.enabled || settings.assetCache === false) {
      return;
    }

    if (!metricsScheduled && typeof window !== 'undefined' && typeof document !== 'undefined') {
      metricsScheduled = true;
      var scheduleMetrics = function () {
        setTimeout(reportCurrentPageScriptMetrics, 600);
      };
      if (document.readyState === 'complete') {
        scheduleMetrics();
      } else {
        window.addEventListener('load', scheduleMetrics, { once: true });
      }
    }

    scheduleIdleWarm(page);
  }

  var api = {
    LARGE_JS_THRESHOLD_BYTES: LARGE_JS_THRESHOLD_BYTES,
    WARM_TTL_MS: WARM_TTL_MS,
    PAGE_PRELOAD_TTL_MS: PAGE_PRELOAD_TTL_MS,
    WARM_STORAGE_KEY: WARM_STORAGE_KEY,
    PAGE_LARGE_JS_KEY: PAGE_LARGE_JS_KEY,
    STEP_FLOW: STEP_FLOW,
    PINNED_WARM_JS_PATHS: PINNED_WARM_JS_PATHS,
    buildPinnedWarmAssets: buildPinnedWarmAssets,
    getDownstreamStartIndex: getDownstreamStartIndex,
    isDynamicExcludedJs: isDynamicExcludedJs,
    isCacheableJsUrl: isCacheableJsUrl,
    isCacheablePngUrl: isCacheablePngUrl,
    hasVolatileCacheBuster: hasVolatileCacheBuster,
    getJsPriorityScore: getJsPriorityScore,
    resolveWebRoot: resolveWebRoot,
    buildDownstreamHtmlUrls: buildDownstreamHtmlUrls,
    extractPageAssets: extractPageAssets,
    formatBytes: formatBytes,
    recordPageLargeJs: recordPageLargeJs,
    getPageLargeJs: getPageLargeJs,
    clearLocalWarmState: clearLocalWarmState,
    reportCurrentPageScriptMetrics: reportCurrentPageScriptMetrics,
    init: init
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.AssetCache = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
