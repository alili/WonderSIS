(function (root) {
  'use strict';

  var SETTINGS_KEY = 'ws_settings';
  var STATS_KEY = 'ws_cache_stats';
  var RULESET_ID = 'ws_asset_cache';
  var LARGE_JS_THRESHOLD_BYTES = 50 * 1024;
  var MAX_ENTRIES = 300;
  var DEDUP_WINDOW_MS = 10000;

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

  function createEmptyStats(now) {
    return {
      entries: {},
      cacheHits: 0,
      bytesSaved: 0,
      updatedAt: typeof now === 'number' ? now : Date.now()
    };
  }

  function parseUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    try {
      return new URL(rawUrl);
    } catch (e) {
      return null;
    }
  }

  function normalizeCacheUrl(rawUrl) {
    var u = parseUrl(rawUrl);
    if (!u) return '';
    return u.origin + u.pathname + u.search;
  }

  function isDynamicExcludedUrl(rawUrl) {
    var u = parseUrl(rawUrl);
    if (!u) return true;
    var lowerPath = u.pathname.toLowerCase();
    var lowerHref = u.href.toLowerCase();

    if (/\.(jsp|do|action|json)$/.test(lowerPath)) return true;
    if (lowerHref.indexOf('/newsis/') !== -1) {
      var afterPrefix = lowerHref.slice(lowerHref.indexOf('/newsis/') + '/newsis/'.length);
      var pathAndQuery = afterPrefix.split('#')[0];
      if (pathAndQuery.indexOf('jsonp') !== -1) return true;
    } else if (lowerPath.indexOf('jsonp') !== -1 || u.search.toLowerCase().indexOf('jsonp') !== -1) {
      return true;
    }

    if (lowerPath.endsWith('.js')) {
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
    }

    if (lowerPath.endsWith('.png') && /(?:captcha|verify)/i.test(lowerPath)) {
      return true;
    }

    return false;
  }

  function isTrackableStaticUrl(rawUrl) {
    var u = parseUrl(rawUrl);
    if (!u) return false;
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    if (u.hostname.toLowerCase() !== 'm.aia.com.cn') return false;
    var lowerPath = u.pathname.toLowerCase();
    if (lowerPath.indexOf('/newsis/') !== 0) return false;
    if (lowerPath.indexOf('getossimages') !== -1) return true;
    if (!/\.(js|css|woff2|woff|ttf|eot|png)$/.test(lowerPath)) return false;
    if (isDynamicExcludedUrl(rawUrl)) return false;
    return true;
  }

  function classifyAssetType(rawUrl) {
    var u = parseUrl(rawUrl);
    if (!u) return 'other';
    var lowerPath = u.pathname.toLowerCase();
    if (lowerPath.indexOf('getossimages') !== -1) return 'image';
    if (lowerPath.endsWith('.js')) return 'js';
    if (lowerPath.endsWith('.css')) return 'css';
    if (lowerPath.endsWith('.png')) return 'image';
    if (/\.(woff2|woff|ttf|eot)$/.test(lowerPath)) return 'font';
    return 'other';
  }

  function extractAssetName(rawUrl) {
    var u = parseUrl(rawUrl);
    if (!u) return '';
    var path = u.pathname || '';
    var slash = path.lastIndexOf('/');
    var name = slash >= 0 ? path.slice(slash + 1) : path;
    return name || path;
  }

  function parseContentLength(responseHeaders) {
    if (!Array.isArray(responseHeaders)) return 0;
    for (var i = 0; i < responseHeaders.length; i++) {
      var h = responseHeaders[i];
      if (!h || !h.name) continue;
      if (String(h.name).toLowerCase() === 'content-length') {
        var val = parseInt(String(h.value || '').trim(), 10);
        return Number.isFinite(val) && val > 0 ? val : 0;
      }
    }
    return 0;
  }

  function pruneEntries(stats, maxEntries) {
    if (!stats || !stats.entries) return;
    var limit = typeof maxEntries === 'number' && maxEntries > 0 ? maxEntries : MAX_ENTRIES;
    var keys = Object.keys(stats.entries);
    if (keys.length <= limit) return;

    keys.sort(function (a, b) {
      var ta = (stats.entries[a] && stats.entries[a].lastSeen) || 0;
      var tb = (stats.entries[b] && stats.entries[b].lastSeen) || 0;
      return ta - tb;
    });

    var removeCount = keys.length - limit;
    for (var i = 0; i < removeCount; i++) {
      delete stats.entries[keys[i]];
    }
  }

  function ensureEntry(stats, rawUrl, now) {
    var key = normalizeCacheUrl(rawUrl);
    if (!key) return null;
    if (!stats.entries) stats.entries = {};
    var existing = stats.entries[key];
    if (!existing) {
      existing = {
        url: key,
        name: extractAssetName(key),
        type: classifyAssetType(key),
        size: 0,
        hits: 0,
        lastSeen: now,
        lastWebRequestAt: 0
      };
      stats.entries[key] = existing;
    }
    return existing;
  }

  function recordWebRequestCompleted(stats, details, now) {
    if (!stats || !details || !details.url) return false;
    var statusCode = details.statusCode;
    if (typeof statusCode === 'number' && (statusCode < 200 || statusCode >= 300)) {
      return false;
    }
    if (!isTrackableStaticUrl(details.url)) return false;

    var ts = typeof now === 'number' ? now : Date.now();
    var entry = ensureEntry(stats, details.url, ts);
    if (!entry) return false;

    var contentLength = parseContentLength(details.responseHeaders);
    if (contentLength > entry.size) {
      entry.size = contentLength;
    }
    entry.lastSeen = ts;

    if (details.fromCache === true) {
      stats.cacheHits = (stats.cacheHits || 0) + 1;
      entry.hits = (entry.hits || 0) + 1;
      stats.bytesSaved = (stats.bytesSaved || 0) + (entry.size || 0);
      entry.lastWebRequestAt = ts;
    }

    stats.updatedAt = ts;
    pruneEntries(stats, MAX_ENTRIES);
    return true;
  }

  function recordPageScriptMetrics(stats, items, now) {
    if (!stats || !Array.isArray(items) || !items.length) return 0;
    var ts = typeof now === 'number' ? now : Date.now();
    var recorded = 0;

    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!item || !item.url) continue;
      if (!isTrackableStaticUrl(item.url) || classifyAssetType(item.url) !== 'js') continue;

      var entry = ensureEntry(stats, item.url, ts);
      if (!entry) continue;

      var size = Math.max(0, Math.round(Number(item.size) || 0));
      if (size > entry.size) {
        entry.size = size;
      }
      entry.lastSeen = ts;

      var sinceLastWebHit = entry.lastWebRequestAt ? (ts - entry.lastWebRequestAt) : Infinity;
      if (item.cached === true && sinceLastWebHit > DEDUP_WINDOW_MS) {
        stats.cacheHits = (stats.cacheHits || 0) + 1;
        entry.hits = (entry.hits || 0) + 1;
        stats.bytesSaved = (stats.bytesSaved || 0) + (entry.size || 0);
      }
      recorded++;
    }

    if (recorded > 0) {
      stats.updatedAt = ts;
      pruneEntries(stats, MAX_ENTRIES);
    }
    return recorded;
  }

  function buildStatsSnapshot(stats) {
    var safeStats = stats || createEmptyStats(0);
    var entriesObj = safeStats.entries || {};
    var keys = Object.keys(entriesObj);

    var totalTracked = keys.length;
    var jsCount = 0;
    var imageCount = 0;
    var largeJsCount = 0;
    var largeJsEntries = [];
    var sizedJsEntries = [];
    var allEntries = [];

    for (var i = 0; i < keys.length; i++) {
      var entry = entriesObj[keys[i]];
      if (!entry) continue;
      allEntries.push(entry);
      if (entry.type === 'js') {
        jsCount++;
        var size = Number(entry.size) || 0;
        if (size >= LARGE_JS_THRESHOLD_BYTES) {
          largeJsCount++;
          largeJsEntries.push(entry);
        }
        if (size > 0) {
          sizedJsEntries.push(entry);
        }
      } else if (entry.type === 'image') {
        imageCount++;
      }
    }

    function sortBySizeDesc(a, b) {
      var diff = (Number(b.size) || 0) - (Number(a.size) || 0);
      if (diff !== 0) return diff;
      var hitsDiff = (Number(b.hits) || 0) - (Number(a.hits) || 0);
      if (hitsDiff !== 0) return hitsDiff;
      return (Number(b.lastSeen) || 0) - (Number(a.lastSeen) || 0);
    }

    largeJsEntries.sort(sortBySizeDesc);
    sizedJsEntries.sort(sortBySizeDesc);
    allEntries.sort(sortBySizeDesc);

    var sourceList = largeJsEntries.length > 0 ? largeJsEntries : sizedJsEntries;
    var topLargeJs = sourceList.slice(0, 5).map(function (item) {
      return {
        name: item.name || extractAssetName(item.url),
        url: item.url,
        size: Number(item.size) || 0,
        hits: Number(item.hits) || 0
      };
    });

    var cachedFiles = allEntries.map(function (item) {
      return {
        name: item.name || extractAssetName(item.url),
        url: item.url,
        type: item.type || classifyAssetType(item.url),
        size: Number(item.size) || 0,
        hits: Number(item.hits) || 0,
        lastSeen: Number(item.lastSeen) || 0
      };
    });

    return {
      totalTracked: totalTracked,
      jsCount: jsCount,
      imageCount: imageCount,
      largeJsCount: largeJsCount,
      cacheHits: Number(safeStats.cacheHits) || 0,
      bytesSaved: Number(safeStats.bytesSaved) || 0,
      updatedAt: Number(safeStats.updatedAt) || 0,
      topLargeJs: topLargeJs,
      cachedFiles: cachedFiles
    };
  }

  var api = {
    SETTINGS_KEY: SETTINGS_KEY,
    STATS_KEY: STATS_KEY,
    RULESET_ID: RULESET_ID,
    LARGE_JS_THRESHOLD_BYTES: LARGE_JS_THRESHOLD_BYTES,
    MAX_ENTRIES: MAX_ENTRIES,
    DEDUP_WINDOW_MS: DEDUP_WINDOW_MS,
    createEmptyStats: createEmptyStats,
    normalizeCacheUrl: normalizeCacheUrl,
    isDynamicExcludedUrl: isDynamicExcludedUrl,
    isTrackableStaticUrl: isTrackableStaticUrl,
    classifyAssetType: classifyAssetType,
    extractAssetName: extractAssetName,
    parseContentLength: parseContentLength,
    pruneEntries: pruneEntries,
    recordWebRequestCompleted: recordWebRequestCompleted,
    recordPageScriptMetrics: recordPageScriptMetrics,
    buildStatsSnapshot: buildStatsSnapshot
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }

  // Only register Chrome MV3 runtime listeners when running inside the extension service worker.
  var isChromeWorker = typeof chrome !== 'undefined' &&
    chrome.runtime &&
    chrome.runtime.id &&
    typeof window === 'undefined';

  if (!isChromeWorker) return;

  var memoryStats = createEmptyStats();
  var statsLoadPromise = null;
  var persistTimer = null;
  var assetCacheEnabled = true;

  function normalizeStoredStats(raw) {
    if (!raw || typeof raw !== 'object') return createEmptyStats();
    return {
      entries: raw.entries && typeof raw.entries === 'object' ? raw.entries : {},
      cacheHits: Number(raw.cacheHits) || 0,
      bytesSaved: Number(raw.bytesSaved) || 0,
      updatedAt: Number(raw.updatedAt) || Date.now()
    };
  }

  function ensureStatsLoaded() {
    if (statsLoadPromise) return statsLoadPromise;
    statsLoadPromise = new Promise(function (resolve) {
      if (!chrome.storage || !chrome.storage.local) {
        resolve(memoryStats);
        return;
      }
      try {
        chrome.storage.local.get([STATS_KEY, SETTINGS_KEY], function (res) {
          void chrome.runtime.lastError;
          if (res && res[STATS_KEY]) {
            memoryStats = normalizeStoredStats(res[STATS_KEY]);
          }
          if (res && res[SETTINGS_KEY]) {
            var merged = Object.assign({}, DEFAULT_SETTINGS, res[SETTINGS_KEY]);
            assetCacheEnabled = Boolean(merged.enabled && merged.assetCache !== false);
          }
          resolve(memoryStats);
        });
      } catch (e) {
        resolve(memoryStats);
      }
    });
    return statsLoadPromise;
  }

  function persistStatsNow() {
    if (persistTimer) {
      clearTimeout(persistTimer);
      persistTimer = null;
    }
    if (!chrome.storage || !chrome.storage.local) return Promise.resolve();
    return new Promise(function (resolve) {
      try {
        var payload = {};
        payload[STATS_KEY] = memoryStats;
        chrome.storage.local.set(payload, function () {
          void chrome.runtime.lastError;
          resolve();
        });
      } catch (e) {
        resolve();
      }
    });
  }

  function schedulePersist() {
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(function () {
      persistStatsNow();
    }, 400);
  }

  function syncRulesetFromSettings(rawSettings) {
    var settings = Object.assign({}, DEFAULT_SETTINGS, rawSettings || {});
    var shouldEnable = Boolean(settings.enabled && settings.assetCache !== false);
    assetCacheEnabled = shouldEnable;

    if (!chrome.declarativeNetRequest || typeof chrome.declarativeNetRequest.updateEnabledRulesets !== 'function') {
      return Promise.resolve();
    }

    var options = shouldEnable
      ? { enableRulesetIds: [RULESET_ID] }
      : { disableRulesetIds: [RULESET_ID] };

    return new Promise(function (resolve) {
      try {
        chrome.declarativeNetRequest.updateEnabledRulesets(options, function () {
          void chrome.runtime.lastError;
          resolve();
        });
      } catch (e) {
        resolve();
      }
    });
  }

  function syncSettingsAndRuleset() {
    if (!chrome.storage || !chrome.storage.local) {
      return syncRulesetFromSettings(DEFAULT_SETTINGS);
    }
    return new Promise(function (resolve) {
      try {
        chrome.storage.local.get(SETTINGS_KEY, function (res) {
          void chrome.runtime.lastError;
          var stored = (res && res[SETTINGS_KEY]) || {};
          syncRulesetFromSettings(stored).then(resolve);
        });
      } catch (e) {
        resolve();
      }
    });
  }

  function clearOriginDiskCache() {
    if (!chrome.browsingData || typeof chrome.browsingData.remove !== 'function') {
      return Promise.resolve();
    }
    return new Promise(function (resolve) {
      try {
        chrome.browsingData.remove(
          { origins: ['https://m.aia.com.cn', 'http://m.aia.com.cn'] },
          { cache: true },
          function () {
            void chrome.runtime.lastError;
            resolve();
          }
        );
      } catch (e) {
        resolve();
      }
    });
  }

  function notifyTabsCacheCleared() {
    if (!chrome.tabs || typeof chrome.tabs.query !== 'function') return Promise.resolve();
    return new Promise(function (resolve) {
      try {
        chrome.tabs.query(
          { url: ['https://m.aia.com.cn/NewSIS/*', 'http://m.aia.com.cn/NewSIS/*'] },
          function (tabs) {
            void chrome.runtime.lastError;
            if (!Array.isArray(tabs) || !tabs.length) {
              resolve();
              return;
            }
            tabs.forEach(function (tab) {
              if (!tab || typeof tab.id !== 'number') return;
              try {
                chrome.tabs.sendMessage(tab.id, { type: 'WS_CACHE_CLEARED' }, function () {
                  void chrome.runtime.lastError;
                });
              } catch (err) {
                // Ignore tabs without active receiver
              }
            });
            resolve();
          }
        );
      } catch (e) {
        resolve();
      }
    });
  }

  if (chrome.runtime.onInstalled) {
    chrome.runtime.onInstalled.addListener(function () {
      syncSettingsAndRuleset();
      ensureStatsLoaded();
    });
  }

  if (chrome.runtime.onStartup) {
    chrome.runtime.onStartup.addListener(function () {
      syncSettingsAndRuleset();
      ensureStatsLoaded();
    });
  }

  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(function (changes, areaName) {
      if (areaName === 'local' && changes && changes[SETTINGS_KEY]) {
        syncRulesetFromSettings(changes[SETTINGS_KEY].newValue || {});
      }
    });
  }

  if (chrome.webRequest && chrome.webRequest.onCompleted) {
    chrome.webRequest.onCompleted.addListener(
      function (details) {
        ensureStatsLoaded().then(function (stats) {
          if (!assetCacheEnabled) return;
          if (recordWebRequestCompleted(stats, details, Date.now())) {
            schedulePersist();
          }
        });
      },
      {
        urls: ['https://m.aia.com.cn/NewSIS/*', 'http://m.aia.com.cn/NewSIS/*'],
        types: ['script', 'stylesheet', 'font', 'image', 'xmlhttprequest']
      },
      ['responseHeaders']
    );
  }

  if (chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
      if (!message || typeof message.type !== 'string') return false;

      if (message.type === 'WS_REPORT_SCRIPT_METRICS') {
        ensureStatsLoaded().then(function (stats) {
          var count = recordPageScriptMetrics(stats, message.items || [], Date.now());
          if (count > 0) schedulePersist();
          sendResponse({ ok: true, recorded: count });
        });
        return true;
      }

      if (message.type === 'WS_GET_CACHE_STATS') {
        ensureStatsLoaded().then(function (stats) {
          sendResponse({ ok: true, stats: buildStatsSnapshot(stats) });
        });
        return true;
      }

      if (message.type === 'WS_CLEAR_ASSET_CACHE') {
        ensureStatsLoaded()
          .then(function () {
            return clearOriginDiskCache();
          })
          .then(function () {
            memoryStats = createEmptyStats(Date.now());
            return persistStatsNow();
          })
          .then(function () {
            return notifyTabsCacheCleared();
          })
          .then(function () {
            sendResponse({ ok: true, stats: buildStatsSnapshot(memoryStats) });
          });
        return true;
      }

      if (message.type === 'WS_OPEN_ACCOUNT_PAGE') {
        var targetUrl = String(message.url || '');
        if (!targetUrl && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
          var tabParam = message.tab ? ('?tab=' + encodeURIComponent(String(message.tab))) : '';
          targetUrl = chrome.runtime.getURL('src/account/index.html' + tabParam);
        }
        if (!targetUrl || typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.create !== 'function') {
          sendResponse({ ok: false });
          return false;
        }
        var baseUrl = targetUrl.split('?')[0];
        if (typeof chrome.tabs.query === 'function') {
          chrome.tabs.query({ url: baseUrl + '*' }, function (tabs) {
            try {
              if (chrome.runtime) void chrome.runtime.lastError;
            } catch (e) {}
            if (Array.isArray(tabs) && tabs.length > 0 && tabs[0] && tabs[0].id) {
              var existingTab = tabs[0];
              chrome.tabs.update(existingTab.id, { active: true, url: targetUrl }, function () {
                if (chrome.windows && typeof chrome.windows.update === 'function' && existingTab.windowId) {
                  chrome.windows.update(existingTab.windowId, { focused: true }, function () {});
                }
                sendResponse({ ok: true, reused: true, tabId: existingTab.id });
              });
            } else {
              chrome.tabs.create({ url: targetUrl }, function (created) {
                sendResponse({ ok: true, tabId: created && created.id });
              });
            }
          });
        } else {
          chrome.tabs.create({ url: targetUrl }, function (created) {
            sendResponse({ ok: true, tabId: created && created.id });
          });
        }
        return true;
      }

      if (message.type === 'WS_API_REQUEST') {
        var reqUrl = String(message.url || '');
        var allowedUrl = /^https:\/\/[a-z0-9.-]+(?::\d+)?\//i.test(reqUrl) ||
          /^http:\/\/(?:127\.0\.0\.1|localhost|wonder-sis\.defu\.wang)(?::\d+)?\//i.test(reqUrl);
        if (!allowedUrl) {
          sendResponse({ ok: false, status: 400, networkError: true, error: '非法 API 地址' });
          return false;
        }
        var rawTimeout = Number(message.timeoutMs);
        var reqTimeoutMs = Number.isFinite(rawTimeout) && rawTimeout > 0
          ? Math.max(5000, Math.min(60000, Math.round(rawTimeout)))
          : 12000;
        var controller = typeof AbortController === 'function' ? new AbortController() : null;
        var timeoutId = controller ? setTimeout(function () {
          try { controller.abort(); } catch (e) {}
        }, reqTimeoutMs) : null;
        var fetchInit = {
          method: message.method || 'GET',
          headers: message.headers || {},
          body: message.body
        };
        if (controller) fetchInit.signal = controller.signal;
        fetch(reqUrl, fetchInit)
          .then(function (resp) {
            if (timeoutId) clearTimeout(timeoutId);
            return resp.text().then(function (txt) {
              var parsed = null;
              try {
                parsed = JSON.parse(txt);
              } catch (e) {
                parsed = { raw: txt };
              }
              sendResponse({ ok: resp.ok, status: resp.status, data: parsed });
            });
          })
          .catch(function (err) {
            if (timeoutId) clearTimeout(timeoutId);
            var isAbort = err && err.name === 'AbortError';
            var rawMsg = err && err.message ? String(err.message) : '';
            var friendlyMsg = '网络请求失败';
            if (isAbort) {
              friendlyMsg = '请求超时，请检查网络连接';
            } else if (/failed to fetch|load failed|networkerror/i.test(rawMsg)) {
              var host = reqUrl.replace(/^https?:\/\//i, '').split('/')[0] || '云端服务';
              friendlyMsg = '无法连接云端服务（' + host + '）：当前网络可能无法访问 *.workers.dev，请检查网络/代理或更换自定义服务地址';
            } else if (rawMsg) {
              friendlyMsg = rawMsg;
            }
            sendResponse({
              ok: false,
              status: 0,
              networkError: true,
              error: friendlyMsg
            });
          });
        return true;
      }

      return false;
    });
  }

  syncSettingsAndRuleset();
})(typeof globalThis !== 'undefined' ? globalThis : self);
