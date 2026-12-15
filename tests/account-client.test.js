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
  assert.ok(svg.includes('viewBox="-4 -4 '));
  assert.ok(svg.includes('<path d="M'));
});

test('AccountClient.encodeQrMatrix produces ISO/IEC 18004 decodable QR matrices across versions 1..10', () => {
  const TOTAL_CW = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
  const ECC_CW_L = [0, 7, 10, 15, 20, 26, 36, 40, 48, 60, 72];
  const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const VER_INFO = { 7: 0x07c94, 8: 0x085bc, 9: 0x09a99, 10: 0x0a4d3 };

  const gfExp = new Uint8Array(512);
  const gfLog = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) {
    gfExp[i] = x;
    gfLog[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) gfExp[i] = gfExp[i - 255];
  const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : gfExp[gfLog[a] + gfLog[b]]);

  function decodeAndVerifyQr(mat) {
    const n = mat.length;
    const ver = (n - 17) / 4;
    assert.equal(Number.isInteger(ver) && ver >= 1 && ver <= 10, true);

    // 1. Read both Format Information copies
    let fmt1 = 0;
    const f1Coords = [
      [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [7, 8], [8, 8],
      [8, 7], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0]
    ];
    for (let i = 0; i < 15; i++) fmt1 |= (mat[f1Coords[i][0]][f1Coords[i][1]] & 1) << i;

    let fmt2 = 0;
    for (let i = 0; i < 8; i++) fmt2 |= (mat[8][n - 1 - i] & 1) << i;
    for (let i = 8; i < 15; i++) fmt2 |= (mat[n - 15 + i][8] & 1) << i;

    assert.equal(fmt1, 0x77c4, `ver ${ver} format copy 1 mismatch`);
    assert.equal(fmt2, 0x77c4, `ver ${ver} format copy 2 mismatch`);
    assert.equal(mat[n - 8][8], 1, 'dark module must be 1');

    // 2. Read both Version Information copies when ver >= 7
    if (ver >= 7) {
      let v1 = 0;
      let v2 = 0;
      for (let i = 0; i < 18; i++) {
        const r = Math.floor(i / 3);
        const c = n - 11 + (i % 3);
        v1 |= (mat[r][c] & 1) << i;
        v2 |= (mat[c][r] & 1) << i;
      }
      assert.equal(v1, VER_INFO[ver], `ver ${ver} version info top-right mismatch`);
      assert.equal(v2, VER_INFO[ver], `ver ${ver} version info bottom-left mismatch`);
    }

    // 3. Mark function modules to extract data bits
    const isFunc = Array.from({ length: n }, () => new Uint8Array(n));
    const mark = (r, c) => { if (r >= 0 && r < n && c >= 0 && c < n) isFunc[r][c] = 1; };
    for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
      for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) mark(r0 + dr, c0 + dc);
    }
    for (let i = 8; i < n - 8; i++) { mark(6, i); mark(i, 6); }
    for (const cr of ALIGN[ver]) {
      for (const cc of ALIGN[ver]) {
        if (isFunc[cr][cc]) continue;
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) mark(cr + dr, cc + dc);
      }
    }
    for (let i = 0; i < 9; i++) { if (i !== 6) { mark(8, i); mark(i, 8); } }
    for (let i = 0; i < 8; i++) { mark(8, n - 1 - i); if (i < 7) mark(n - 1 - i, 8); }
    mark(n - 8, 8);
    if (ver >= 7) {
      for (let i = 0; i < 18; i++) {
        const r = Math.floor(i / 3);
        const c = n - 11 + (i % 3);
        mark(r, c);
        mark(c, r);
      }
    }

    const totalCw = TOTAL_CW[ver];
    const ecCount = ECC_CW_L[ver];
    const dataCap = totalCw - ecCount;
    const rawBits = [];
    let upward = true;
    for (let col = n - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < n; step++) {
        const row = upward ? n - 1 - step : step;
        for (let dc = 0; dc < 2; dc++) {
          const cc = col - dc;
          if (isFunc[row][cc]) continue;
          const unmasked = (mat[row][cc] & 1) ^ (((row + cc) % 2 === 0) ? 1 : 0);
          rawBits.push(unmasked);
        }
      }
      upward = !upward;
    }

    const allCw = [];
    for (let i = 0; i < totalCw; i++) {
      let byte = 0;
      for (let k = 0; k < 8; k++) byte = (byte << 1) | rawBits[i * 8 + k];
      allCw.push(byte);
    }

    // 4. De-interleave blocks and verify Reed-Solomon syndromes == 0
    const blocks = ver <= 5 ? 1 : (ver <= 9 ? 2 : 4);
    const blockSize = Math.floor(dataCap / blocks);
    const extra = dataCap % blocks;
    const ecPerBlock = Math.floor(ecCount / blocks);
    const dataBlocks = Array.from({ length: blocks }, () => []);
    const ecBlocks = Array.from({ length: blocks }, () => []);

    let ptr = 0;
    const maxDataLen = blockSize + (extra > 0 ? 1 : 0);
    for (let idx = 0; idx < maxDataLen; idx++) {
      for (let b = 0; b < blocks; b++) {
        const bLen = blockSize + (b >= blocks - extra ? 1 : 0);
        if (idx < bLen) dataBlocks[b].push(allCw[ptr++]);
      }
    }
    for (let idx = 0; idx < ecPerBlock; idx++) {
      for (let b = 0; b < blocks; b++) ecBlocks[b].push(allCw[ptr++]);
    }

    for (let b = 0; b < blocks; b++) {
      const cw = dataBlocks[b].concat(ecBlocks[b]);
      for (let root = 0; root < ecPerBlock; root++) {
        let syn = 0;
        const x = gfExp[root];
        for (const c of cw) syn = gfMul(syn, x) ^ c;
        assert.equal(syn, 0, `ver ${ver} block ${b} RS syndrome[${root}] must be 0`);
      }
    }

    // 5. Decode Byte Mode payload
    const dataStream = [].concat(...dataBlocks);
    const dataBits = [];
    for (const byte of dataStream) {
      for (let k = 7; k >= 0; k--) dataBits.push((byte >> k) & 1);
    }
    const readBits = (offset, len) => {
      let v = 0;
      for (let i = 0; i < len; i++) v = (v << 1) | dataBits[offset + i];
      return v;
    };
    assert.equal(readBits(0, 4), 0x4, 'mode must be Byte (0100)');
    const lenBits = ver >= 10 ? 16 : 8;
    const byteLen = readBits(4, lenBits);
    const bytes = new Uint8Array(byteLen);
    for (let i = 0; i < byteLen; i++) {
      bytes[i] = readBits(4 + lenBits + i * 8, 8);
    }
    return new TextDecoder().decode(bytes);
  }

  const samples = [
    'https://a.cn',
    'weixin://wxpay/bizpayurl?pr=WONDERSIS_TEST_123',
    'weixin://wxpay/bizpayurl?pr=aBcDeFgHiJkLmNoPqRsTuVwXyZ012345',
    'https://wonder-sis.defu.wang/pay?order=' + 'X'.repeat(80),   // Version 6 (2 blocks)
    'https://wonder-sis.defu.wang/pay?order=' + 'Y'.repeat(110),  // Version 7 (Version Info + 2 blocks)
    'https://wonder-sis.defu.wang/pay?order=' + 'Z'.repeat(210),  // Version 10 (Version Info + 4 blocks)
    '微信扫码支付测试-WonderSIS-2026'
  ];
  for (const s of samples) {
    const mat = AccountClient.encodeQrMatrix(s);
    assert.equal(decodeAndVerifyQr(mat), s, `failed to round-trip QR for length ${s.length}`);
  }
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

test('AccountClient.saveSession clears stale profile cache when switching agentCode and syncs cloud profile', async () => {
  const prevLS = global.localStorage;
  const store = new Map();
  global.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  try {
    await AccountClient.saveSession({
      agentCode: 'CN10001',
      token: 'tok1',
      snapshot: {
        user: { agentCode: 'CN10001' },
        profile: { displayName: '旧顾问', contact: '13800001111', avatarUrl: 'https://a.test/1.png', qrcodeUrl: 'https://a.test/q1.png' }
      }
    });
    assert.equal(store.get('poi_agent_name'), '旧顾问');
    assert.equal(store.get('poi_agent_qrcode'), 'https://a.test/q1.png');

    await AccountClient.saveSession({
      agentCode: 'CN20002',
      token: 'tok2',
      snapshot: {
        user: { agentCode: 'CN20002' },
        profile: { displayName: '新顾问', contact: '', avatarUrl: '', qrcodeUrl: '' }
      }
    });
    assert.equal(store.get('poi_agent_name'), '新顾问');
    assert.equal(store.has('poi_agent_avatar'), false, 'switching agentCode must clear previous agent avatar');
    assert.equal(store.has('poi_agent_qrcode'), false, 'switching agentCode must clear previous agent qrcode');
  } finally {
    global.localStorage = prevLS;
  }
});
