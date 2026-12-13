'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const AccountClient = require('../src/core/account-client.js');

test('AccountClient normalizes agentCode and detects identity from localStorage', () => {
  assert.equal(AccountClient.normalizeAgentCode(' cn88001 '), 'CN88001');
  assert.equal(AccountClient.isValidAgentCode('cn88001'), true);
  assert.equal(AccountClient.isValidAgentCode('a'), false);

  const mem = new Map();
  global.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k)
  };

  mem.set('loginParamData', JSON.stringify({ accountCode: 'sh99012', companyCode: '02' }));
  const id1 = AccountClient.detectAiaAgentIdentity();
  assert.equal(id1.agentCode, 'SH99012');
  assert.equal(id1.companyCode, '02');

  mem.clear();
  mem.set('ws_login_prefs', JSON.stringify({ username: 'bj00778', company: '03' }));
  const id2 = AccountClient.detectAiaAgentIdentity();
  assert.equal(id2.agentCode, 'BJ00778');
  assert.equal(id2.companyCode, '03');

  delete global.localStorage;
});

test('AccountClient.isProposalProAllowed enforces 7-day trial and subscription tiers while allowing offline fallback', () => {
  const now = 1_700_000_000_000;
  // 无云端快照（离线/单测）默认放行
  assert.equal(AccountClient.isProposalProAllowed(null, now), true);

  // 7 天试用期内放行
  assert.equal(
    AccountClient.isProposalProAllowed({
      entitlements: {
        proposalProActive: true,
        trialActive: true,
        trialExpiresAt: now + 3600_000,
        subscriptionTier: 'none',
        subscriptionExpiresAt: 0
      }
    }, now),
    true
  );

  // 试用到期且无订阅拦截
  assert.equal(
    AccountClient.isProposalProAllowed({
      entitlements: {
        proposalProActive: false,
        trialActive: false,
        trialExpiresAt: now - 1000,
        subscriptionTier: 'none',
        subscriptionExpiresAt: 0
      }
    }, now),
    false
  );

  // 基础或进阶订阅有效期内放行
  assert.equal(
    AccountClient.isProposalProAllowed({
      entitlements: {
        proposalProActive: true,
        trialActive: false,
        trialExpiresAt: now - 1000,
        subscriptionTier: 'basic',
        subscriptionExpiresAt: now + 86400_000
      }
    }, now),
    true
  );
});

test('AccountClient.computeFilesFingerprint produces stable SHA-256 hex digest for PDF files', async () => {
  const mkFile = (name, size, lastModified, content) => ({
    name,
    size,
    lastModified,
    slice: () => ({
      arrayBuffer: async () => new TextEncoder().encode(content).buffer
    })
  });

  const f1 = mkFile('a.pdf', 1200, 1111, 'pdf-bytes-1');
  const f2 = mkFile('b.pdf', 2400, 2222, 'pdf-bytes-2');
  const h1 = await AccountClient.computeFilesFingerprint([f1, f2]);
  const h2 = await AccountClient.computeFilesFingerprint([f2, f1]);
  assert.ok(h1.length >= 32);
  assert.equal(h1, h2);
});

test('AccountClient.encodeQrMatrix and renderQrSvg generate valid QR matrix with finder patterns', () => {
  const url = 'weixin://wxpay/bizpayurl?pr=WONDERSIS_TEST_123';
  const mat = AccountClient.encodeQrMatrix(url);
  const n = mat.length;
  assert.ok(n >= 21 && n % 4 === 1);
  // 左上角 Finder Pattern 核心 3x3 必须为暗模块 (1)
  assert.equal(mat[2][2], 1);
  assert.equal(mat[3][3], 1);
  assert.equal(mat[0][0], 1);
  assert.equal(mat[1][1], 0);

  const svg = AccountClient.renderQrSvg(url, 180);
  assert.ok(svg.startsWith('<svg '));
  assert.ok(svg.includes('width="180"'));
  assert.ok(svg.includes('<path d="M'));
});

test('AccountClient migrates legacy workers.dev and http wonder-sis.defu.wang URLs to https://wonder-sis.defu.wang', async () => {
  const prevLS = global.localStorage;
  const store = new Map();
  global.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  try {
    store.set('ws_api_base_url', 'https://wondersis-api.workers.dev');
    assert.equal(AccountClient.getApiBase(), 'https://wonder-sis.defu.wang');
    assert.equal(store.get('ws_api_base_url'), 'https://wonder-sis.defu.wang');

    store.set('ws_api_base_url', 'https://wondersis-api.nemo611.workers.dev/');
    assert.equal(AccountClient.getApiBase(), 'https://wonder-sis.defu.wang');

    assert.equal(await AccountClient.setApiBase('http://wonder-sis.defu.wang/'), 'https://wonder-sis.defu.wang');
  } finally {
    global.localStorage = prevLS;
  }
});
