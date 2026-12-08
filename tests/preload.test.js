const test = require('node:test');
const assert = require('node:assert/strict');
const CreationEnhancer = require('../src/features/creation-enhancer.js');

test('CreationEnhancer._buildStepCandidateUrls: prioritizes downstream steps from step-customer and includes discovered refs', () => {
  const currentHref = 'https://m.aia.com.cn/NewSIS/SIS/web/createRecommendation/createRecommendationIndex.html';
  const inlineHtml = `
    <script>
      function goNext() { window.location.href = "../product/productSelect.html?from=step1"; }
    </script>
  `;

  const urls = CreationEnhancer._buildStepCandidateUrls(currentHref, 'step-customer', inlineHtml);

  assert.equal(urls[0], 'https://m.aia.com.cn/NewSIS/SIS/web/product/productSelect.html?from=step1');
  assert.ok(urls.includes('https://m.aia.com.cn/NewSIS/SIS/web/createRecommendation/productSelect.html'));
  assert.ok(urls.includes('https://m.aia.com.cn/NewSIS/SIS/web/createRecommendation/additionalRisks.html'));
  assert.ok(urls.includes('https://m.aia.com.cn/NewSIS/SIS/web/createRecommendation/calculaedPremium_1_multiple_all.html'));
  assert.ok(urls.includes('https://m.aia.com.cn/NewSIS/SIS/web/createRecommendation/profitShowIndex.html'));
  assert.ok(urls.includes('https://m.aia.com.cn/NewSIS/SIS/web/createRecommendation/recommendation-new.html'));

  // Does not include current page or non-creation pages
  assert.ok(!urls.includes(currentHref));
  assert.equal(CreationEnhancer._buildStepCandidateUrls(currentHref, 'login', '').length, 0);
});

test('CreationEnhancer._extractStaticAssetsFromHtml: extracts resolved CSS/JS assets and skips already-loaded or invalid URLs', () => {
  const htmlUrl = 'https://m.aia.com.cn/NewSIS/SIS/web/createRecommendation/productSelect.html';
  const html = `
    <!doctype html>
    <html>
      <head>
        <link rel="stylesheet" href="../../css/staticMain.css?v=1">
        <link href="./css/productSelect.css" rel="stylesheet">
        <link rel="icon" href="/favicon.ico">
        <script src="../js/jquery.min.js"></script>
        <script src="js/productSelect.js?t=2026"></script>
        <script>console.log('inline');</script>
        <script src="javascript:void(0)"></script>
      </head>
    </html>
  `;

  const alreadyLoaded = new Set([
    'https://m.aia.com.cn/NewSIS/SIS/web/js/jquery.min.js'
  ]);

  const assets = CreationEnhancer._extractStaticAssetsFromHtml(html, htmlUrl, alreadyLoaded);

  assert.deepEqual(assets, [
    {
      url: 'https://m.aia.com.cn/NewSIS/SIS/css/staticMain.css?v=1',
      as: 'style'
    },
    {
      url: 'https://m.aia.com.cn/NewSIS/SIS/web/createRecommendation/css/productSelect.css',
      as: 'style'
    },
    {
      url: 'https://m.aia.com.cn/NewSIS/SIS/web/createRecommendation/js/productSelect.js?t=2026',
      as: 'script'
    }
  ]);
});
