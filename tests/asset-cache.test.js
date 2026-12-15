const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const AssetCache = require('../src/core/asset-cache.js');
const ServiceWorker = require('../src/background/service-worker.js');
const Settings = require('../src/core/settings.js');

const ROOT = path.resolve(__dirname, '..');

function urlFilterToRegExp(urlFilter, caseSensitive) {
  let pattern = urlFilter;
  let prefix = '';
  let suffix = '';

  if (pattern.startsWith('||')) {
    pattern = pattern.slice(2);
    prefix = '^https?:\\/\\/(?:[^/?#]*\\.)?';
  } else if (pattern.startsWith('|')) {
    pattern = pattern.slice(1);
    prefix = '^';
  }

  if (pattern.endsWith('|')) {
    pattern = pattern.slice(0, -1);
    suffix = '$';
  }

  let body = '';
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '*') {
      body += '.*';
    } else if (ch === '^') {
      body += '(?:[^a-zA-Z0-9_.%-]|$)';
    } else {
      body += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }

  return new RegExp(prefix + body + suffix, caseSensitive ? '' : 'i');
}

function evaluateDnrRules(rules, url, resourceType = 'script') {
  const matching = rules.filter((rule) => {
    const cond = rule.condition || {};
    if (Array.isArray(cond.resourceTypes) && !cond.resourceTypes.includes(resourceType)) {
      return false;
    }
    const re = urlFilterToRegExp(cond.urlFilter, Boolean(cond.isUrlFilterCaseSensitive));
    return re.test(url);
  });

  let maxAllowPriority = 0;
  for (const r of matching) {
    if (r.action && (r.action.type === 'allow' || r.action.type === 'allowAllRequests')) {
      maxAllowPriority = Math.max(maxAllowPriority, r.priority || 1);
    }
  }

  const headerRules = matching
    .filter((r) => r.action && r.action.type === 'modifyHeaders' && (r.priority || 1) > maxAllowPriority)
    .sort((a, b) => (b.priority || 1) - (a.priority || 1));

  if (!headerRules.length) {
    return { modified: false, headers: {} };
  }

  const headers = {
    'cache-control': 'no-cache',
    pragma: 'no-cache',
    expires: '0'
  };
  const lockedHeaders = new Set();

  for (const r of headerRules) {
    const mods = (r.action && r.action.responseHeaders) || [];
    for (const mod of mods) {
      const key = mod.header.toLowerCase();
      if (lockedHeaders.has(key)) continue;
      if (mod.operation === 'set') {
        headers[key] = mod.value;
        lockedHeaders.add(key);
      } else if (mod.operation === 'remove') {
        delete headers[key];
        lockedHeaders.add(key);
      }
    }
  }

  return { modified: true, headers };
}

test('manifest.json declares v1.2.63, DNR ruleset, origin-wide host_permissions, and background worker', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));

  assert.equal(manifest.version, '1.2.63');
  assert.ok(manifest.permissions.includes('declarativeNetRequest'));
  assert.ok(manifest.permissions.includes('webRequest'));
  assert.ok(manifest.permissions.includes('browsingData'));
  assert.deepEqual(manifest.host_permissions, [
    'https://m.aia.com.cn/*',
    'http://m.aia.com.cn/*',
    'https://wonder-sis.defu.wang/*',
    'http://wonder-sis.defu.wang/*',
    'https://*.workers.dev/*',
    'http://127.0.0.1:8787/*',
    'http://localhost:8787/*'
  ]);
  assert.equal(manifest.background && manifest.background.service_worker, 'src/background/service-worker.js');
  assert.deepEqual(manifest.declarative_net_request && manifest.declarative_net_request.rule_resources, [
    {
      id: 'ws_asset_cache',
      enabled: true,
      path: 'src/rules/asset-cache-rules.json'
    }
  ]);

  const idleScripts = manifest.content_scripts.find((cs) => cs.run_at === 'document_idle').js;
  assert.ok(idleScripts.includes('src/core/asset-cache.js'));
  assert.equal(Settings.DEFAULT_SETTINGS.assetCache, true);
  assert.equal(Settings.DEFAULT_SETTINGS.autoRelogin, true);
});

test('src/rules/asset-cache-rules.json uses valid pure urlFilter rules with proper tiering and exclusions', () => {
  const rules = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/rules/asset-cache-rules.json'), 'utf8'));
  assert.ok(Array.isArray(rules) && rules.length >= 35);

  const ids = new Set();
  for (const rule of rules) {
    assert.ok(Number.isInteger(rule.id) && rule.id >= 1);
    assert.ok(!ids.has(rule.id), `duplicate rule id: ${rule.id}`);
    ids.add(rule.id);

    const cond = rule.condition || {};
    assert.equal(cond.regexFilter, undefined, `rule ${rule.id} should not use regexFilter`);
    assert.equal(typeof cond.urlFilter, 'string');
    assert.equal(cond.isUrlFilterCaseSensitive, false);
    assert.ok(Array.isArray(cond.resourceTypes) && cond.resourceTypes.length > 0);
  }

  // Vendor & large libs -> 7d
  for (const url of [
    'https://m.aia.com.cn/NewSIS/SIS/js/echarts.min.js',
    'https://m.aia.com.cn/NewSIS/SIS/lib/echarts.min.js',
    'https://m.aia.com.cn/NewSIS/SIS/lib/common/common.js',
    'https://m.aia.com.cn/NewSIS/SIS/lib/jquery/jquery.min.js',
    'https://m.aia.com.cn/NewSIS/SIS/lib/mobiscroll.custom-3.0.0-beta6.min.js',
    'https://m.aia.com.cn/NewSIS/SIS/web/calculaedPremium/calculaedPremium_1_multiple_all.js',
    'https://m.aia.com.cn/NewSIS/SIS/lib/jquery-1.12.4.js?v=1.0',
    'https://m.aia.com.cn/NewSIS/SIS/plugins/layer/layer.js?v=3.1.0',
    'https://m.aia.com.cn/NewSIS/SIS/web/static/js/app.js',
    'https://m.aia.com.cn/NewSIS/SIS/js/html2canvas.js'
  ]) {
    const res = evaluateDnrRules(rules, url, 'script');
    assert.equal(res.modified, true, `expected modified headers for ${url}`);
    assert.equal(res.headers['cache-control'], 'private, max-age=604800, immutable');
    assert.equal(res.headers['x-wondersis-cache'], 'js-lib-7d');
    assert.equal(res.headers.pragma, undefined);
    assert.equal(res.headers.expires, undefined);
    assert.equal(res.headers.etag, undefined);
    assert.equal(res.headers['last-modified'], undefined);
  }

  const cryptoRes = evaluateDnrRules(rules, 'https://m.aia.com.cn/NewSIS/SIS/lib/crypto-js.js', 'script');
  assert.equal(cryptoRes.modified, true);
  assert.equal(cryptoRes.headers['cache-control'], 'private, max-age=604800, immutable');
  assert.equal(cryptoRes.headers['x-wondersis-cache'], 'js-lib-7d');

  // Standard business JS -> 24h
  for (const url of [
    'https://m.aia.com.cn/NewSIS/SIS/web/createRecommendation/createRecommendation.js',
    'https://m.aia.com.cn/NewSIS/SIS/web/additionalRisks/js/additionalRisks.js?v=2'
  ]) {
    const res = evaluateDnrRules(rules, url, 'script');
    assert.equal(res.modified, true);
    assert.equal(res.headers['cache-control'], 'private, max-age=86400');
    assert.equal(res.headers['x-wondersis-cache'], 'js-24h');
  }

  // Static CSS & fonts -> 7d
  const cssRes = evaluateDnrRules(rules, 'https://m.aia.com.cn/NewSIS/SIS/css/staticMain.css?v=1', 'stylesheet');
  assert.equal(cssRes.headers['cache-control'], 'private, max-age=604800');
  assert.equal(cssRes.headers['x-wondersis-cache'], 'asset-7d');

  const fontRes = evaluateDnrRules(rules, 'https://m.aia.com.cn/NewSIS/SIS/fonts/iconfont.woff2', 'font');
  assert.equal(fontRes.headers['x-wondersis-cache'], 'asset-7d');

  // Static PNG images -> 7d, dynamic captcha/verify PNGs -> bypassed
  const pngRes = evaluateDnrRules(rules, 'https://m.aia.com.cn/NewSIS/SIS/img/logo.png?v=1', 'image');
  assert.equal(pngRes.modified, true);
  assert.equal(pngRes.headers['cache-control'], 'private, max-age=604800');
  assert.equal(pngRes.headers['x-wondersis-cache'], 'asset-7d');

  for (const url of [
    'https://m.aia.com.cn/NewSIS/SIS/img/captcha.png',
    'https://m.aia.com.cn/NewSIS/SIS/api/verifyCode.png?t=123'
  ]) {
    const res = evaluateDnrRules(rules, url, 'image');
    assert.equal(res.modified, false, `expected allow bypass for ${url}`);
  }

  // Dynamic / auth / config scripts & API endpoints -> bypassed by priority 10 allow rule
  for (const url of [
    'https://m.aia.com.cn/NewSIS/SIS/js/config.js',
    'https://m.aia.com.cn/NewSIS/SIS/js/sysConfig.min.js?v=1',
    'https://m.aia.com.cn/NewSIS/SIS/js/env.js',
    'https://m.aia.com.cn/NewSIS/SIS/js/app-env.js',
    'https://m.aia.com.cn/NewSIS/SIS/js/version.js',
    'https://m.aia.com.cn/NewSIS/SIS/js/token.js',
    'https://m.aia.com.cn/NewSIS/SIS/js/auth.js',
    'https://m.aia.com.cn/NewSIS/SIS/js/session.js',
    'https://m.aia.com.cn/NewSIS/SIS/js/captcha.js',
    'https://m.aia.com.cn/NewSIS/SIS/js/verifyCode.js',
    'https://m.aia.com.cn/NewSIS/SIS/api/data.jsonp?callback=cb',
    'https://m.aia.com.cn/NewSIS/SIS/api/calc.jsp?file=a.js',
    'https://m.aia.com.cn/NewSIS/SIS/save.do',
    'https://m.aia.com.cn/NewSIS/SIS/submit.action',
    'https://m.aia.com.cn/NewSIS/SIS/data/rates.json'
  ]) {
    const res = evaluateDnrRules(rules, url, 'script');
    assert.equal(res.modified, false, `expected allow bypass for ${url}`);
  }

  const restRes = evaluateDnrRules(rules, 'https://m.aia.com.cn/NewSIS/rest/time/getTime', 'xmlhttprequest');
  assert.equal(restRes.modified, false);

  const ossRes = evaluateDnrRules(rules, 'https://m.aia.com.cn/NewSIS/SIS/api/getOssImages', 'xmlhttprequest');
  assert.equal(ossRes.modified, true);
  assert.equal(ossRes.headers['cache-control'], 'private, max-age=604800, immutable');
  assert.equal(ossRes.headers['x-wondersis-cache'], 'api-7d');

  const cssTheme = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  assert.equal(cssTheme.includes('li.jkyx-title'), false);
  assert.equal(cssTheme.includes('li#briefIntroduction'), false);
  assert.equal(cssTheme.includes('img.ws-blocked-img'), false);
  assert.ok(cssTheme.includes('[data-ws-page="step-overview"] #wsOverviewStepHeader'));
  assert.ok(cssTheme.includes('[data-ws-page="step-overview"] .contain2 table .ws-overview-num-cell'));
  assert.ok(cssTheme.includes('[data-ws-page="step-overview"] .contain2 > .prev_next_btn'));

  // External origins remain untouched
  const extRes = evaluateDnrRules(rules, 'https://cdn.example.com/NewSIS/jquery.min.js', 'script');
  assert.equal(extRes.modified, false);
});

test('AssetCache builds verified downstream /NewSIS/SIS/web/<subdir>/ URLs starting from login', () => {
  const loginHref = 'https://m.aia.com.cn/NewSIS/SIS/web/login/login.html';
  const urlsFromLogin = AssetCache.buildDownstreamHtmlUrls(loginHref, 'login', '');

  assert.equal(urlsFromLogin[0], 'https://m.aia.com.cn/NewSIS/SIS/web/home/home.html');
  assert.ok(urlsFromLogin.includes('https://m.aia.com.cn/NewSIS/SIS/web/myRecommendation/myRecommendationIndex.html'));
  assert.ok(urlsFromLogin.includes('https://m.aia.com.cn/NewSIS/SIS/web/createRecommendation/createRecommendationIndex.html'));
  assert.ok(urlsFromLogin.includes('https://m.aia.com.cn/NewSIS/SIS/web/productSelect/1_New_proposal_2_p2.html'));
  assert.ok(urlsFromLogin.includes('https://m.aia.com.cn/NewSIS/SIS/web/additionalRisks/additionalRisks.html'));
  assert.ok(urlsFromLogin.includes('https://m.aia.com.cn/NewSIS/SIS/web/calculaedPremium/calculaedPremium_1_multiple_all.html'));
  assert.ok(urlsFromLogin.includes('https://m.aia.com.cn/NewSIS/SIS/web/profitShow/profitShowIndex.html'));
  assert.ok(urlsFromLogin.includes('https://m.aia.com.cn/NewSIS/SIS/web/profitDemo/recommendation-new-multiple.html'));
  assert.ok(!urlsFromLogin.includes(loginHref));

  const customerHref = 'https://m.aia.com.cn/NewSIS/SIS/web/createRecommendation/createRecommendationIndex.html';
  const urlsFromCustomer = AssetCache.buildDownstreamHtmlUrls(
    customerHref,
    'step-customer',
    '<script>var next = "../productSelect/1_New_proposal_2_p2.html?from=s1";</script>'
  );
  assert.equal(urlsFromCustomer[0], 'https://m.aia.com.cn/NewSIS/SIS/web/productSelect/1_New_proposal_2_p2.html?from=s1');
  assert.ok(!urlsFromCustomer.includes('https://m.aia.com.cn/NewSIS/SIS/web/home/home.html'));

  assert.equal(AssetCache.buildDownstreamHtmlUrls(
    'https://m.aia.com.cn/NewSIS/SIS/web/profitDemo/recommendation-new-multiple.html',
    'proposal-view',
    ''
  ).length, 0);

  const pinned = AssetCache.buildPinnedWarmAssets(loginHref);
  assert.deepEqual(
    pinned.map((x) => x.url),
    [
      'https://m.aia.com.cn/NewSIS/SIS/lib/echarts.min.js',
      'https://m.aia.com.cn/NewSIS/SIS/lib/common/common.js',
      'https://m.aia.com.cn/NewSIS/SIS/lib/jquery/jquery.min.js',
      'https://m.aia.com.cn/NewSIS/SIS/lib/crypto-js.js',
      'https://m.aia.com.cn/NewSIS/SIS/lib/mobiscroll.custom-3.0.0-beta6.min.js',
      'https://m.aia.com.cn/NewSIS/SIS/web/calculaedPremium/calculaedPremium_1_multiple_all.js'
    ]
  );
  assert.ok(pinned.every((x) => x.as === 'script' && x.priority === 120));
});

test('AssetCache.extractPageAssets prioritizes large JS libs, parses document.write scripts, and filters excluded scripts', () => {
  const htmlUrl = 'https://m.aia.com.cn/NewSIS/SIS/web/productSelect/1_New_proposal_2_p2.html';
  const html = `
    <!doctype html>
    <html>
      <head>
        <link rel="stylesheet" href="../../css/staticMain.css?v=1">
        <script src="../js/config.js"></script>
        <script src="../js/pageLogic.js"></script>
        <script src="./1_New_proposal_2_p2.js"></script>
        <script src="../../libs/jquery-1.12.4.min.js"></script>
        <script src="../../js/echarts.min.js"></script>
        <script>
          document.write('<script src="../../plugins/layer/layer.js?v=3.1.0"><\\/script>');
          document.write('<script src="../../js/dynamic.js?t=' + Date.now() + '"><\\/script>');
        </script>
      </head>
      <body>
        <img src="../../img/banner.png">
        <img src="../../img/captcha.png">
      </body>
    </html>
  `;

  const loaded = new Set(['https://m.aia.com.cn/NewSIS/SIS/libs/jquery-1.12.4.min.js']);
  const assets = AssetCache.extractPageAssets(html, htmlUrl, loaded);

  assert.deepEqual(assets.map((a) => a.url), [
    'https://m.aia.com.cn/NewSIS/SIS/js/echarts.min.js',
    'https://m.aia.com.cn/NewSIS/SIS/plugins/layer/layer.js?v=3.1.0',
    'https://m.aia.com.cn/NewSIS/SIS/web/productSelect/1_New_proposal_2_p2.js',
    'https://m.aia.com.cn/NewSIS/SIS/web/js/pageLogic.js',
    'https://m.aia.com.cn/NewSIS/SIS/img/banner.png',
    'https://m.aia.com.cn/NewSIS/SIS/css/staticMain.css?v=1'
  ]);
  assert.ok(assets[0].priority > assets[1].priority);
  assert.ok(assets[1].priority > assets[2].priority);
  assert.ok(assets[2].priority > assets[3].priority);
  assert.ok(assets[3].priority > assets[4].priority);
  assert.ok(assets[4].priority > assets[5].priority);
});

test('AssetCache validates URLs, cache-busters, byte formatting, and local preload tracking', () => {
  assert.equal(AssetCache.isCacheableJsUrl('https://m.aia.com.cn/NewSIS/SIS/js/echarts.min.js'), true);
  assert.equal(AssetCache.isCacheableJsUrl('https://m.aia.com.cn/NewSIS/SIS/js/token.js'), false);
  assert.equal(AssetCache.isCacheableJsUrl('https://m.aia.com.cn/other/app.js'), false);
  assert.equal(AssetCache.isCacheablePngUrl('https://m.aia.com.cn/NewSIS/SIS/img/banner.png'), true);
  assert.equal(AssetCache.isCacheablePngUrl('https://m.aia.com.cn/NewSIS/SIS/img/captcha.png'), false);
  assert.equal(AssetCache.hasVolatileCacheBuster('https://m.aia.com.cn/NewSIS/a.js?_=1700000000000'), true);
  assert.equal(AssetCache.hasVolatileCacheBuster('https://m.aia.com.cn/NewSIS/a.js?v=3.1.0'), false);

  assert.equal(AssetCache.formatBytes(0), '0 KB');
  assert.equal(AssetCache.formatBytes(512), '512 B');
  assert.equal(AssetCache.formatBytes(65 * 1024), '65 KB');
  assert.equal(AssetCache.formatBytes(1.5 * 1024 * 1024), '1.5 MB');

  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, v)
  };
  const savedUrls = AssetCache.recordPageLargeJs(
    '/NewSIS/SIS/web/productSelect/1_New_proposal_2_p2.html',
    [
      { url: 'https://m.aia.com.cn/NewSIS/SIS/js/echarts.min.js', size: 680000, initiatorType: 'script' },
      { url: 'https://m.aia.com.cn/NewSIS/SIS/js/small.js', size: 12000, initiatorType: 'script' },
      { url: 'https://m.aia.com.cn/NewSIS/SIS/js/volatile.js?t=1711111111000', size: 90000, initiatorType: 'script' }
    ],
    1000,
    mockStorage
  );
  assert.deepEqual(savedUrls, ['https://m.aia.com.cn/NewSIS/SIS/js/echarts.min.js']);
  assert.deepEqual(
    AssetCache.getPageLargeJs('/NewSIS/SIS/web/productSelect/1_New_proposal_2_p2.html', 5000, mockStorage),
    ['https://m.aia.com.cn/NewSIS/SIS/js/echarts.min.js']
  );
  assert.deepEqual(
    AssetCache.getPageLargeJs('/NewSIS/SIS/web/productSelect/1_New_proposal_2_p2.html', 1000 + AssetCache.PAGE_PRELOAD_TTL_MS + 1, mockStorage),
    []
  );
});

test('ServiceWorker cache telemetry tracks webRequest hits, avoids 10s duplicate MemoryCache count, and prunes LRU entries', () => {
  const stats = ServiceWorker.createEmptyStats(1000);
  const echartsUrl = 'https://m.aia.com.cn/NewSIS/SIS/js/echarts.min.js';
  const jqueryUrl = 'https://m.aia.com.cn/NewSIS/SIS/lib/jquery.min.js';

  // Initial cold fetch with Content-Length
  const recordedCold = ServiceWorker.recordWebRequestCompleted(stats, {
    url: echartsUrl,
    statusCode: 200,
    fromCache: false,
    responseHeaders: [{ name: 'Content-Length', value: '524288' }]
  }, 2000);
  assert.equal(recordedCold, true);

  // Ignores dynamic config & non-200 responses
  assert.equal(ServiceWorker.recordWebRequestCompleted(stats, {
    url: 'https://m.aia.com.cn/NewSIS/SIS/js/config.js',
    statusCode: 200,
    fromCache: true
  }, 2100), false);
  assert.equal(ServiceWorker.recordWebRequestCompleted(stats, {
    url: jqueryUrl,
    statusCode: 404,
    fromCache: false
  }, 2200), false);

  // Subsequent disk cache hit via webRequest
  assert.equal(ServiceWorker.recordWebRequestCompleted(stats, {
    url: echartsUrl,
    statusCode: 200,
    fromCache: true
  }, 5000), true);

  // Page PerformanceResourceTiming within 10s dedup window must NOT double-count disk cache hit, but can refine size
  ServiceWorker.recordPageScriptMetrics(stats, [
    { url: echartsUrl, size: 600000, cached: true },
    { url: jqueryUrl, size: 95000, cached: true } // MemoryCache / unrecorded hit counts cleanly
  ], 8000);

  // Subsequent MemoryCache hit AFTER 10s window DOES count
  ServiceWorker.recordPageScriptMetrics(stats, [
    { url: echartsUrl, size: 600000, cached: true }
  ], 20000);

  const snap = ServiceWorker.buildStatsSnapshot(stats);
  assert.equal(snap.largeJsCount, 2);
  assert.equal(snap.cacheHits, 3);
  assert.equal(snap.bytesSaved, 524288 + 95000 + 600000);
  assert.equal(snap.topLargeJs[0].name, 'echarts.min.js');
  assert.equal(snap.topLargeJs[0].size, 600000);
  assert.equal(snap.topLargeJs[0].hits, 2);

  // Track static PNG image hits and exclude dynamic captcha/verify PNGs
  assert.equal(ServiceWorker.classifyAssetType('https://m.aia.com.cn/NewSIS/SIS/img/banner.png'), 'image');
  assert.equal(ServiceWorker.isTrackableStaticUrl('https://m.aia.com.cn/NewSIS/SIS/img/banner.png'), true);
  assert.equal(ServiceWorker.isTrackableStaticUrl('https://m.aia.com.cn/NewSIS/SIS/img/captcha.png'), false);
  assert.equal(ServiceWorker.recordWebRequestCompleted(stats, {
    url: 'https://m.aia.com.cn/NewSIS/SIS/img/banner.png',
    statusCode: 200,
    fromCache: true,
    responseHeaders: [{ name: 'Content-Length', value: '120000' }]
  }, 21000), true);
  const snapAfterPng = ServiceWorker.buildStatsSnapshot(stats);
  assert.equal(snapAfterPng.cacheHits, 4);
  assert.equal(snapAfterPng.bytesSaved, 524288 + 95000 + 600000 + 120000);
  assert.equal(snapAfterPng.imageCount, 1);

  assert.equal(ServiceWorker.isTrackableStaticUrl('https://m.aia.com.cn/NewSIS/SIS/api/getOssImages'), true);
  assert.equal(ServiceWorker.classifyAssetType('https://m.aia.com.cn/NewSIS/SIS/api/getOssImages'), 'image');
  const earlyInitSrc = fs.readFileSync(path.join(ROOT, 'src/content/early-init.js'), 'utf8');
  assert.equal(earlyInitSrc.includes('fetch('), false);
  assert.ok(earlyInitSrc.includes('wsTopLoader'));
  assert.ok(earlyInitSrc.includes('__wsPageLoader'));
  const mainSrc = fs.readFileSync(path.join(ROOT, 'src/content/main.js'), 'utf8');
  assert.ok(mainSrc.includes('bindNavigationLoader'));
  const compCss = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-components.css'), 'utf8');
  assert.ok(compCss.includes('#wsTopLoader'));
  assert.ok(compCss.includes('.ws-loader-card'));
  assert.ok(compCss.includes('backdrop-filter'));
  assert.ok(Array.isArray(snapAfterPng.cachedFiles));
  assert.equal(snapAfterPng.cachedFiles.length, 3);
  assert.equal(snapAfterPng.cachedFiles[0].name, 'echarts.min.js');
  assert.equal(snapAfterPng.cachedFiles[1].name, 'banner.png');
  assert.equal(snapAfterPng.cachedFiles[1].type, 'image');
  assert.equal(snapAfterPng.cachedFiles[2].name, 'jquery.min.js');

  const popupHtml = fs.readFileSync(path.join(ROOT, 'popup/popup.html'), 'utf8');
  const popupJs = fs.readFileSync(path.join(ROOT, 'popup/popup.js'), 'utf8');
  assert.ok(popupHtml.includes('id="toggleCacheListBtn"'));
  assert.ok(popupHtml.includes('id="cacheAllPanel"'));
  assert.ok(popupHtml.includes('id="cacheAllList"'));
  assert.ok(popupJs.includes('cachedFiles'));

  // Verify LRU pruning cap
  for (let i = 0; i < ServiceWorker.MAX_ENTRIES + 15; i++) {
    ServiceWorker.recordWebRequestCompleted(stats, {
      url: `https://m.aia.com.cn/NewSIS/SIS/js/chunk_${i}.js`,
      statusCode: 200,
      fromCache: false
    }, 30000 + i);
  }
  assert.equal(Object.keys(stats.entries).length, ServiceWorker.MAX_ENTRIES);
});

test('main.js bindNavigationLoader checks for error popups before starting loader and cancels if popup appears', () => {
  const vm = require('node:vm');
  const mainSrc = fs.readFileSync(path.join(ROOT, 'src/content/main.js'), 'utf8');

  let startCalls = 0;
  let doneCalls = 0;
  let visibleErrorNodes = [];
  let promptEl = null;
  const docListeners = {};
  const timers = [];
  let nextTimerId = 1;
  let observerCb = null;

  const nextBtn = {
    tagName: 'A',
    textContent: '下一步',
    closest: (sel) => (sel === 'a, button, .left_bar li, [onclick]' ? nextBtn : null),
    hasAttribute: () => false,
    getAttribute: () => null,
    matches: (sel) => sel.includes('.next_tap')
  };

  let now = 1000;
  const sandbox = {
    Date: { now: () => now },
    setTimeout: (fn) => {
      const id = nextTimerId++;
      timers.push({ id, fn });
      return id;
    },
    clearTimeout: (id) => {
      const idx = timers.findIndex((t) => t.id === id);
      if (idx !== -1) timers.splice(idx, 1);
    },
    MutationObserver: function (cb) {
      observerCb = cb;
      return { observe() {}, disconnect() { observerCb = null; } };
    },
    WonderSIS: {
      Settings: {
        detectPage: () => 'step-riders',
        applyHtmlFlags() {},
        loadSettings: () => Promise.resolve({ enabled: true }),
        onSettingsChange() {}
      },
      AssetCache: { init() {}, bootstrapCache() {} },
      CreationEnhancer: { init() {} }
    },
    document: {
      documentElement: { classList: { contains: (c) => c === 'ws-enabled' } },
      body: {},
      addEventListener: (ev, fn) => { docListeners[ev] = fn; },
      querySelectorAll: () => visibleErrorNodes,
      getElementById: (id) => (id === 'e_ui_prompt' ? promptEl : null)
    }
  };
  sandbox.window = {
    alert: () => {},
    addEventListener() {},
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
    __wsPageLoader: {
      start: () => { startCalls += 1; },
      done: () => { doneCalls += 1; }
    }
  };
  sandbox.window.WonderSIS = sandbox.WonderSIS;
  sandbox.window.MutationObserver = sandbox.MutationObserver;
  vm.createContext(sandbox);
  vm.runInContext(mainSrc, sandbox);

  // 1. Clicking 下一步 when an error popup already exists must not schedule or start loader
  visibleErrorNodes = [{ hidden: false, classList: { contains: () => false }, style: {} }];
  docListeners.click({ target: nextBtn });
  assert.equal(timers.length, 0);
  assert.equal(startCalls, 0);

  // 2. Clicking 下一步 when a synchronous validation error popup appears right after click must not start loader
  visibleErrorNodes = [];
  docListeners.click({ target: nextBtn });
  assert.equal(timers.length, 1);
  visibleErrorNodes = [{ hidden: false, classList: { contains: () => false }, style: {} }];
  timers.shift().fn();
  assert.equal(startCalls, 0);

  // 3. Clicking 下一步 when window.alert fires synchronously must not start loader
  visibleErrorNodes = [];
  now += 100;
  docListeners.click({ target: nextBtn });
  now += 10;
  sandbox.window.alert('请先选择产品');
  timers.shift().fn();
  assert.equal(startCalls, 0);

  // 4. Clicking 下一步 with no error popup starts loader; if async error popup appears later, loader.done() cancels it
  now += 100;
  docListeners.click({ target: nextBtn });
  timers.shift().fn();
  assert.equal(startCalls, 1);
  assert.ok(observerCb, 'MutationObserver should watch for async error popups while loading');

  visibleErrorNodes = [{ hidden: false, classList: { contains: () => false }, style: {} }];
  observerCb();
  assert.equal(doneCalls, 1);
});
