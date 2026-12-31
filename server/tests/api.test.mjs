import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER_ROOT = path.resolve(__dirname, '..');

// 轻量 D1 内存适配器（基于 Node 24 内置 node:sqlite）
function createMockD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  const migrationSql = fs.readFileSync(path.join(SERVER_ROOT, 'migrations/0001_init.sql'), 'utf8');
  sqlite.exec(migrationSql);
  const aiMigrationSql = fs.readFileSync(path.join(SERVER_ROOT, 'migrations/0010_ai_advisor.sql'), 'utf8');
  sqlite.exec(aiMigrationSql);
  const aiRidersSql = fs.readFileSync(path.join(SERVER_ROOT, 'migrations/0011_ai_product_riders_calc.sql'), 'utf8');
  sqlite.exec(aiRidersSql);
  const claimsZeroSql = fs.readFileSync(path.join(SERVER_ROOT, 'migrations/0012_activity_claims_allow_zero_points.sql'), 'utf8');
  sqlite.exec(claimsZeroSql);
  const aiStrategyHubSql = fs.readFileSync(path.join(SERVER_ROOT, 'migrations/0013_ai_strategy_hub.sql'), 'utf8');
  sqlite.exec(aiStrategyHubSql);
  const aiStrategyGitSql = fs.readFileSync(path.join(SERVER_ROOT, 'migrations/0014_strategy_git_workflow.sql'), 'utf8');
  sqlite.exec(aiStrategyGitSql);
  const consolidateStrategySql = fs.readFileSync(path.join(SERVER_ROOT, 'migrations/0015_consolidate_official_strategy.sql'), 'utf8');
  sqlite.exec(consolidateStrategySql);

  function makeStatement(sql, bound = []) {
    return {
      bind(...args) {
        return makeStatement(sql, args);
      },
      async first(colName) {
        const stmt = sqlite.prepare(sql);
        const row = stmt.get(...bound);
        if (!row) return null;
        if (colName) return row[colName] ?? null;
        return row;
      },
      async all() {
        const stmt = sqlite.prepare(sql);
        const results = stmt.all(...bound);
        return { results, success: true };
      },
      async run() {
        const stmt = sqlite.prepare(sql);
        const info = stmt.run(...bound);
        return {
          success: true,
          meta: {
            changes: Number(info.changes || 0),
            last_row_id: Number(info.lastInsertRowid || 0),
          },
        };
      },
    };
  }

  return {
    prepare(sql) {
      return makeStatement(sql);
    },
    async batch(stmts) {
      const out = [];
      for (const s of stmts) out.push(await s.run());
      return out;
    },
    _raw: sqlite,
  };
}

function createMockR2() {
  const store = new Map();
  return {
    async put(key, value, opts = {}) {
      const bytes = value instanceof Uint8Array ? new Uint8Array(value) : new Uint8Array(value);
      store.set(key, { bytes, httpMetadata: opts.httpMetadata || {} });
    },
    async get(key) {
      const item = store.get(key);
      if (!item) return null;
      return {
        body: item.bytes,
        httpMetadata: item.httpMetadata,
      };
    },
    async delete(key) {
      store.delete(key);
    },
    _store: store,
  };
}

// 借助 ts/js 或直接导入由 tsc 编译？我们用 node --experimental-strip-types 或直接加载
import { createApp } from '../src/app.ts';

function createTestHarness(envOverrides = {}) {
  const DB = createMockD1();
  const ASSETS_BUCKET = createMockR2();
  const app = createApp();
  const env = {
    DB,
    ASSETS_BUCKET,
    ADMIN_API_KEY: 'test-admin-secret-123',
    TRIAL_DAYS: '7',
    FREE_POI_CREDITS: '3',
    POINTS_PER_CNY: '100',
    REFERRAL_INVITER_POINTS: '1000',
    REFERRAL_INVITEE_POINTS: '1000',
    ...envOverrides,
  };

  async function req(method, urlPath, { token, adminKey, body } = {}) {
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (adminKey) headers['X-Admin-Key'] = adminKey;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const request = new Request(`https://api.wondersis.test${urlPath}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const res = await app.fetch(request, env, { waitUntil() {}, passThroughOnException() {} });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: res.status, headers: res.headers, data: json };
  }

  return { DB, ASSETS_BUCKET, env, req };
}

test('1. 工号建档发放 7 天试用 + 3 次免费检视，并支持顾问名片与 R2 头像/二维码上传', async () => {
  const { req } = createTestHarness();

  const login = await req('POST', '/api/v1/auth/session', {
    body: { agentCode: 'cn88001', companyCode: '01', deviceId: 'dev-1', clientType: 'chrome-ext' },
  });
  assert.equal(login.status, 200);
  assert.equal(login.data.isNewUser, true);
  assert.equal(login.data.snapshot.user.agentCode, 'CN88001');
  assert.equal(login.data.snapshot.entitlements.trialActive, true);
  assert.equal(login.data.snapshot.entitlements.trialDaysLeft, 7);
  assert.equal(login.data.snapshot.entitlements.proposalProActive, true);
  assert.equal(login.data.snapshot.poiQuota.freeRemaining, 3);
  assert.equal(login.data.snapshot.poiQuota.total, 3);

  const token = login.data.token;

  // 更新名片（含 Title）
  const prof = await req('PUT', '/api/v1/profile', {
    token,
    body: {
      displayName: '王顾问',
      title: '资深家族办公室顾问 · MDRT',
      contact: '13800138000',
      bio: '专注高净值家庭风险隔离与养老现金流规划',
    },
  });
  assert.equal(prof.status, 200);
  assert.equal(prof.data.snapshot.profile.title, '资深家族办公室顾问 · MDRT');

  // 上传 1x1 PNG 头像与二维码
  const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const upAvatar = await req('POST', '/api/v1/profile/avatar', { token, body: { dataUrl: tinyPng } });
  assert.equal(upAvatar.status, 200);
  assert.ok(upAvatar.data.url.includes('/api/v1/media/advisors/CN88001/avatar_'));

  const upQr = await req('POST', '/api/v1/profile/qrcode', { token, body: { dataUrl: tinyPng } });
  assert.equal(upQr.status, 200);
  assert.ok(upQr.data.url.includes('/api/v1/media/advisors/CN88001/qrcode_'));

  // 读取媒体带 CORS 头
  const mediaPath = new URL(upAvatar.data.url).pathname;
  const mediaRes = await req('GET', mediaPath);
  assert.equal(mediaRes.status, 200);
  assert.equal(mediaRes.headers.get('Access-Control-Allow-Origin'), '*');
});

test('2. 停用旧 recharge_30、新阶梯 recharge_50 沙箱充值（幂等防重入）与卡密兑换积分', async () => {
  const { req } = createTestHarness();
  const login = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'CN10002' } });
  const token = login.data.token;

  // 已停用的旧 recharge_30 档位被拒
  const disabledRecharge = await req('POST', '/api/v1/pay/wechat/create', {
    token,
    body: { packageId: 'recharge_30' },
  });
  assert.equal(disabledRecharge.status, 400);

  // 沙箱下单 recharge_50 (¥50 -> 5,500 积分) + 模拟确认
  const createOrder = await req('POST', '/api/v1/pay/wechat/create', {
    token,
    body: { packageId: 'recharge_50' },
  });
  assert.equal(createOrder.status, 201);
  assert.equal(createOrder.data.mode, 'sandbox');
  assert.equal(createOrder.data.amountFen, 5000);
  assert.equal(createOrder.data.points, 5500);

  const confirm1 = await req('POST', '/api/v1/pay/wechat/sandbox-confirm', {
    token,
    body: { outTradeNo: createOrder.data.outTradeNo },
  });
  assert.equal(confirm1.status, 200);
  assert.equal(confirm1.data.creditedNow, true);
  assert.equal(confirm1.data.snapshot.user.pointsBalance, 5500);

  // 重复确认幂等不重复入账
  const confirm2 = await req('POST', '/api/v1/pay/wechat/sandbox-confirm', {
    token,
    body: { outTradeNo: createOrder.data.outTradeNo },
  });
  assert.equal(confirm2.data.creditedNow, false);
  assert.equal(confirm2.data.snapshot.user.pointsBalance, 5500);

  // 管理员生成卡密并兑换
  const gen = await req('POST', '/api/v1/admin/cards/generate', {
    adminKey: 'test-admin-secret-123',
    body: { points: 5000, count: 1 },
  });
  assert.equal(gen.status, 201);
  const cardCode = gen.data.codes[0];

  const redeem = await req('POST', '/api/v1/points/redeem-card', {
    token,
    body: { code: cardCode },
  });
  assert.equal(redeem.status, 200);
  assert.equal(redeem.data.snapshot.user.pointsBalance, 10500);

  // 二次兑换同一卡密被拒
  const redeemAgain = await req('POST', '/api/v1/points/redeem-card', {
    token,
    body: { code: cardCode },
  });
  assert.equal(redeemAgain.status, 409);
});

test('3. 微信支付 API v3 AES-GCM 回调验签金额校验与幂等入账', async () => {
  const apiV3Key = '12345678901234567890123456789012'; // 32 bytes
  const { DB, req } = createTestHarness({
    WECHAT_PAY_MCH_ID: '1900000001',
    WECHAT_PAY_APP_ID: 'wx1234567890abcdef',
    WECHAT_PAY_SERIAL_NO: 'SERIAL123',
    WECHAT_PAY_PRIVATE_KEY: 'DUMMY',
    WECHAT_PAY_APIV3_KEY: apiV3Key,
  });

  const login = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'CN10003' } });
  const now = Date.now();
  const outTradeNo = 'ws_live_order_001';
  await DB.prepare(
    `INSERT INTO payment_orders (out_trade_no, user_id, package_id, provider, amount_fen, points_to_grant, bonus_points, status, code_url, transaction_id, created_at, updated_at)
     VALUES (?, 'CN10003', 'recharge_100', 'wechat_v3', 10000, 11000, 1000, 'pending', 'weixin://wxpay/test', '', ?, ?)`
  ).bind(outTradeNo, now, now).run();

  // 使用 AES-GCM 加密构造真实回调密文
  const nonce = '123456789012';
  const aad = 'transaction';
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(apiV3Key), 'AES-GCM', false, ['encrypt']);
  const payload = JSON.stringify({
    out_trade_no: outTradeNo,
    transaction_id: 'WX_TX_999888',
    trade_state: 'SUCCESS',
    amount: { total: 10000 },
  });
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: new TextEncoder().encode(nonce), additionalData: new TextEncoder().encode(aad) },
    key,
    new TextEncoder().encode(payload)
  );
  const ciphertext = Buffer.from(cipherBuf).toString('base64');

  const notifyRes = await req('POST', '/api/v1/pay/wechat/notify', {
    body: { resource: { nonce, associated_data: aad, ciphertext } },
  });
  assert.equal(notifyRes.status, 200);
  assert.equal(notifyRes.data.code, 'SUCCESS');

  const me = await req('GET', '/api/v1/me', { token: login.data.token });
  assert.equal(me.data.snapshot.user.pointsBalance, 11000);
});

test('4. 基础与进阶订阅购买、续费顺延、试用到期门控与检视扣次优先级', async () => {
  const { DB, req } = createTestHarness();
  const login = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'CN20001' } });
  const token = login.data.token;

  // 模拟 7 天试用到期
  DB._raw.prepare('UPDATE users SET trial_expires_at = ? WHERE id = ?').run(Date.now() - 1000, 'CN20001');
  const expiredMe = await req('GET', '/api/v1/me', { token });
  assert.equal(expiredMe.data.snapshot.entitlements.trialActive, false);
  assert.equal(expiredMe.data.snapshot.entitlements.proposalProActive, false);

  // 发分并购买进阶订阅 (8000 积分 -> 含 12 次保单检视)
  await req('POST', '/api/v1/admin/points/grant', {
    adminKey: 'test-admin-secret-123',
    body: { agentCode: 'CN20001', delta: 10000 },
  });
  const buySub = await req('POST', '/api/v1/subscriptions/purchase', {
    token,
    body: { planCode: 'pro_monthly' },
  });
  assert.equal(buySub.status, 201);
  assert.equal(buySub.data.snapshot.user.pointsBalance, 2000);
  assert.equal(buySub.data.snapshot.entitlements.proposalProActive, true);
  assert.equal(buySub.data.snapshot.entitlements.subscriptionTier, 'pro');
  assert.equal(buySub.data.snapshot.poiQuota.subscriptionRemaining, 12);
  assert.equal(buySub.data.snapshot.poiQuota.freeRemaining, 3);
  assert.equal(buySub.data.snapshot.poiQuota.total, 15);

  // 保单检视扣次：优先扣减订阅周期次数，且同指纹 24h 去重不重复扣
  const c1 = await req('POST', '/api/v1/poi/consume', {
    token,
    body: { reportHash: 'hash_abc_1', fileCount: 2 },
  });
  assert.equal(c1.status, 200);
  assert.equal(c1.data.charged, true);
  assert.equal(c1.data.sourceType, 'subscription');
  assert.equal(c1.data.snapshot.poiQuota.subscriptionRemaining, 11);

  const c1Dup = await req('POST', '/api/v1/poi/consume', {
    token,
    body: { reportHash: 'hash_abc_1', fileCount: 2 },
  });
  assert.equal(c1Dup.status, 200);
  assert.equal(c1Dup.data.charged, false);
  assert.equal(c1Dup.data.deduplicated, true);
  assert.equal(c1Dup.data.snapshot.poiQuota.subscriptionRemaining, 11);
});

test('5. 检视补充包多人共享、主管成员用量看板与限额/停用控制', async () => {
  const { DB, req } = createTestHarness();

  // 主管 & 2 名组员登录
  const mgr = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'MGR001' } });
  const m1 = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'MEM001' } });
  const m2 = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'MEM002' } });

  await req('PUT', '/api/v1/profile', { token: m1.data.token, body: { displayName: '张三', title: '高级顾问' } });
  await req('PUT', '/api/v1/profile', { token: m2.data.token, body: { displayName: '李四', title: '资深顾问' } });

  // 清空组员免费额度，测试必须依赖团队共享包
  DB._raw.prepare('UPDATE users SET free_poi_remaining = 0 WHERE id IN (?, ?)').run('MEM001', 'MEM002');

  // 主管充值买 10 次补充包，设置默认单人限额 2 次
  await req('POST', '/api/v1/admin/points/grant', {
    adminKey: 'test-admin-secret-123',
    body: { agentCode: 'MGR001', delta: 5000 },
  });
  const buyPack = await req('POST', '/api/v1/packs/purchase', {
    token: mgr.data.token,
    body: { packCode: 'pack_10', label: '营业部3月共享包', perMemberLimit: 2 },
  });
  assert.equal(buyPack.status, 201);
  const packId = buyPack.data.pack.id;
  const shareCode = buyPack.data.pack.shareCode;

  // 两名组员登记券码
  const join1 = await req('POST', '/api/v1/packs/redeem', { token: m1.data.token, body: { shareCode } });
  const join2 = await req('POST', '/api/v1/packs/redeem', { token: m2.data.token, body: { shareCode } });
  assert.equal(join1.status, 200);
  assert.equal(join2.status, 200);
  assert.equal(join1.data.snapshot.poiQuota.sharedPacksRemaining, 2); // 受单人限额 2 约束

  // 张三使用 2 次成功，第 3 次触发限额拦截返回 402
  const u1 = await req('POST', '/api/v1/poi/consume', { token: m1.data.token, body: { reportHash: 'm1_r1', fileCount: 1 } });
  const u2 = await req('POST', '/api/v1/poi/consume', { token: m1.data.token, body: { reportHash: 'm1_r2', fileCount: 3 } });
  const u3 = await req('POST', '/api/v1/poi/consume', { token: m1.data.token, body: { reportHash: 'm1_r3', fileCount: 1 } });
  assert.equal(u1.status, 200);
  assert.equal(u2.status, 200);
  assert.equal(u3.status, 402);

  // 主管暂停李四权限，李四无法使用
  await req('PATCH', `/api/v1/packs/${packId}/members/MEM002`, {
    token: mgr.data.token,
    body: { status: 'revoked' },
  });
  const m2Fail = await req('POST', '/api/v1/poi/consume', { token: m2.data.token, body: { reportHash: 'm2_r1', fileCount: 1 } });
  assert.equal(m2Fail.status, 402);

  // 主管查看用量看板
  const usage = await req('GET', `/api/v1/packs/${packId}/usage`, { token: mgr.data.token });
  assert.equal(usage.status, 200);
  assert.equal(usage.data.pack.remainingCredits, 8);
  assert.equal(usage.data.pack.usedCredits, 2);
  assert.equal(usage.data.members.length, 2);
  const zhangsan = usage.data.members.find((x) => x.userId === 'MEM001');
  assert.equal(zhangsan.displayName, '张三');
  assert.equal(zhangsan.usedCredits, 2);
  assert.equal(usage.data.logs.length, 2);
});

test('6. 两段式邀请奖励（绑定先发500 + 首用解锁500，禁止自邀/重复绑定）', async () => {
  const { req } = createTestHarness();
  const inviter = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'INVITER1' } });
  const inviteCode = inviter.data.snapshot.referral.inviteCode;
  assert.equal(inviteCode, 'INVITER1');

  // 自邀被拒
  const selfBind = await req('POST', '/api/v1/referrals/bind', {
    token: inviter.data.token,
    body: { inviteCode },
  });
  assert.equal(selfBind.status, 400);

  // 1. 新工号携带邀请码首次登录 -> 双方先各得 500 积分（待解锁 500）
  const invitee = await req('POST', '/api/v1/auth/session', {
    body: { agentCode: 'INVITEE1', inviteCode },
  });
  assert.equal(invitee.status, 200);
  assert.equal(invitee.data.referralBound.ok, true);
  assert.equal(invitee.data.referralBound.inviterPoints, 500);
  assert.equal(invitee.data.referralBound.inviteePoints, 500);
  assert.equal(invitee.data.referralBound.pendingActivationPoints, 500);
  assert.equal(invitee.data.snapshot.user.pointsBalance, 500);

  // 邀请人先到账 +500 且战绩标记待首用
  const inviterSummaryPending = await req('GET', '/api/v1/referrals/summary', { token: inviter.data.token });
  assert.equal(inviterSummaryPending.status, 200);
  assert.equal(inviterSummaryPending.data.records.length, 1);
  assert.equal(inviterSummaryPending.data.records[0].pointsEarned, 500);
  assert.equal(inviterSummaryPending.data.records[0].activated, false);
  assert.equal(inviterSummaryPending.data.records[0].pendingActivationPoints, 500);

  // 2. 受邀人完成首份生成建议书打卡 (+50) -> 自动解锁尾款 +500（邀请人总计 1000，受邀人 500+50+500=1050）
  const firstChk = await req('POST', '/api/v1/points/checkin', {
    token: invitee.data.token,
    body: { source: 'proposal_generated' },
  });
  assert.equal(firstChk.status, 200);
  assert.equal(firstChk.data.referralActivation.unlocked, true);
  assert.equal(firstChk.data.referralActivation.inviteePoints, 500);
  assert.equal(firstChk.data.snapshot.user.pointsBalance, 1050);

  const inviterSummaryDone = await req('GET', '/api/v1/referrals/summary', { token: inviter.data.token });
  assert.equal(inviterSummaryDone.data.records[0].pointsEarned, 1000);
  assert.equal(inviterSummaryDone.data.records[0].activated, true);

  const inviterMe = await req('GET', '/api/v1/me', { token: inviter.data.token });
  assert.equal(inviterMe.data.snapshot.user.pointsBalance, 1000);

  // 3. 受邀人再做保单检视不会重复解锁尾款
  const poiRes = await req('POST', '/api/v1/poi/consume', {
    token: invitee.data.token,
    body: { reportHash: 'inv_poi_1', fileCount: 1 },
  });
  assert.equal(poiRes.status, 200);
  assert.equal(poiRes.data.referralActivation.unlocked, false);

  // 被邀请人重复绑定被拒
  const dupBind = await req('POST', '/api/v1/referrals/bind', {
    token: invitee.data.token,
    body: { inviteCode },
  });
  assert.equal(dupBind.status, 400);

  // 4. 先完成保单检视、后补填邀请码的用户 -> 绑定时直接一次性解锁全额 1000 积分
  const lateInvitee = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'INVITEE2' } });
  await req('POST', '/api/v1/poi/consume', {
    token: lateInvitee.data.token,
    body: { reportHash: 'late_poi_1', fileCount: 1 },
  });
  const lateBind = await req('POST', '/api/v1/referrals/bind', {
    token: lateInvitee.data.token,
    body: { inviteCode },
  });
  assert.equal(lateBind.status, 200);
  assert.equal(lateBind.data.inviterPoints, 1000);
  assert.equal(lateBind.data.inviteePoints, 1000);
  assert.equal(lateBind.data.pendingActivationPoints, 0);
  assert.equal(lateBind.data.activated, true);
  assert.equal(lateBind.data.snapshot.user.pointsBalance, 1000);
});

test('7. 管理员后台页面、用户付费与使用情况查询及运维操作', async () => {
  const { req } = createTestHarness();
  const ADMIN_KEY = 'test-admin-secret-123';

  // 1. /admin 返回 HTML 页面
  const adminPage = await req('GET', '/admin');
  assert.equal(adminPage.status, 200);
  assert.ok(String(adminPage.headers.get('Content-Type') || '').includes('text/html'));
  assert.ok(String(adminPage.data).includes('WonderSIS 运营管理后台'));

  // 2. 无管理员密钥访问接口返回 401
  for (const p of ['/api/v1/admin/overview', '/api/v1/admin/users', '/api/v1/admin/orders', '/api/v1/admin/usage', '/api/v1/admin/cards']) {
    const unauth = await req('GET', p);
    assert.equal(unauth.status, 401, `${p} must require X-Admin-Key`);
  }

  // 3. 构造用户、充值订单（已支付 + 待支付）、使用流水、卡密
  const u1 = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'ADM_U1' } });
  const u2 = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'ADM_U2' } });
  await req('PUT', '/api/v1/profile', { token: u1.data.token, body: { displayName: '张总监', title: 'MDRT' } });

  const ord1 = await req('POST', '/api/v1/pay/wechat/create', { token: u1.data.token, body: { packageId: 'pack_30' } });
  await req('POST', '/api/v1/pay/wechat/sandbox-confirm', { token: u1.data.token, body: { outTradeNo: ord1.data.outTradeNo } });
  const ord2Pending = await req('POST', '/api/v1/pay/wechat/create', { token: u2.data.token, body: { packageId: 'basic_monthly' } });

  await req('POST', '/api/v1/poi/consume', { token: u1.data.token, body: { reportHash: 'adm_r1', fileCount: 2 } });
  await req('POST', '/api/v1/admin/cards/generate', { adminKey: ADMIN_KEY, body: { points: 2000, count: 2, batchNo: 'B_ADMIN' } });

  // 4. 概览统计
  const ov = await req('GET', '/api/v1/admin/overview', { adminKey: ADMIN_KEY });
  assert.equal(ov.status, 200);
  assert.equal(ov.data.kpis.totalUsers, 2);
  assert.equal(ov.data.kpis.paidOrdersCount, 1);
  assert.equal(ov.data.kpis.pendingOrdersCount, 1);
  assert.equal(ov.data.kpis.totalRevenueFen, 10000);
  assert.equal(ov.data.kpis.totalPoiUsages, 1);
  assert.equal(ov.data.kpis.unusedCardsCount, 2);
  assert.equal(ov.data.dailyTrend.length, 14);

  // 5. 用户列表与详情
  const usersRes = await req('GET', '/api/v1/admin/users?q=张总监', { adminKey: ADMIN_KEY });
  assert.equal(usersRes.status, 200);
  assert.equal(usersRes.data.total, 1);
  assert.equal(usersRes.data.items[0].totalPaidFen, 10000);
  assert.equal(usersRes.data.items[0].poiUsageCount, 1);

  const detailRes = await req('GET', '/api/v1/admin/users/ADM_U1', { adminKey: ADMIN_KEY });
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.data.orders.length, 1);
  assert.equal(detailRes.data.poiUsages.length, 1);

  // 6. 管理员赠送订阅 & 补充检视次数/延长试用
  const grantSub = await req('POST', '/api/v1/admin/users/ADM_U2/subscription', {
    adminKey: ADMIN_KEY,
    body: { planCode: 'pro_monthly', remark: '测试赠订' },
  });
  assert.equal(grantSub.status, 200);
  assert.equal(grantSub.data.snapshot.entitlements.subscriptionTier, 'pro');
  assert.equal(grantSub.data.snapshot.poiQuota.subscriptionRemaining, 12);

  const grantPoi = await req('POST', '/api/v1/admin/users/ADM_U2/poi-credits', {
    adminKey: ADMIN_KEY,
    body: { freePoiDelta: 5, extendTrialDays: 10 },
  });
  assert.equal(grantPoi.status, 200);
  assert.equal(grantPoi.data.snapshot.poiQuota.freeRemaining, 8);

  // 7. 订单查询与手动确认入账（幂等）
  const ordersRes = await req('GET', '/api/v1/admin/orders?status=pending', { adminKey: ADMIN_KEY });
  assert.equal(ordersRes.status, 200);
  assert.equal(ordersRes.data.items.length, 1);
  assert.equal(ordersRes.data.items[0].outTradeNo, ord2Pending.data.outTradeNo);

  const manualConfirm = await req('POST', `/api/v1/admin/orders/${ord2Pending.data.outTradeNo}/confirm`, {
    adminKey: ADMIN_KEY,
    body: {},
  });
  assert.equal(manualConfirm.status, 200);
  assert.equal(manualConfirm.data.creditedNow, true);

  const manualConfirmAgain = await req('POST', `/api/v1/admin/orders/${ord2Pending.data.outTradeNo}/confirm`, {
    adminKey: ADMIN_KEY,
    body: {},
  });
  assert.equal(manualConfirmAgain.status, 200);
  assert.equal(manualConfirmAgain.data.creditedNow, false);

  // 8. 使用情况与卡密台账
  const usageRes = await req('GET', '/api/v1/admin/usage?sourceType=free_trial', { adminKey: ADMIN_KEY });
  assert.equal(usageRes.status, 200);
  assert.equal(usageRes.data.logs.length, 1);
  assert.equal(usageRes.data.topUsers[0].userId, 'ADM_U1');

  const cardsRes = await req('GET', '/api/v1/admin/cards?status=unused&q=B_ADMIN', { adminKey: ADMIN_KEY });
  assert.equal(cardsRes.status, 200);
  assert.equal(cardsRes.data.items.length, 2);
});

test('8. 生成建议书打卡 +50 积分、年付销冠每月 20 次检视、直付校验与纯积分项拦截', async () => {
  const { req } = createTestHarness();

  const u = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'CHK_U1' } });
  assert.equal(u.status, 200);
  assert.equal(u.data.snapshot.checkin.checkedInToday, false);
  assert.equal(u.data.snapshot.checkin.rewardPoints, 50);

  // 1. 未通过生成建议书触发的打卡应被拦截
  const chkBad = await req('POST', '/api/v1/points/checkin', { token: u.data.token, body: {} });
  assert.equal(chkBad.status, 400);
  assert.equal(chkBad.data.code, 'PROPOSAL_REQUIRED');

  // 2. 通过生成建议书打卡获得 50 积分，同日重复打卡拦截
  const chk1 = await req('POST', '/api/v1/points/checkin', {
    token: u.data.token,
    body: { source: 'proposal_generated' },
  });
  assert.equal(chk1.status, 200);
  assert.equal(chk1.data.pointsAdded, 50);
  assert.equal(chk1.data.streakDays, 1);
  assert.equal(chk1.data.isStreakBonus, false);
  assert.equal(chk1.data.snapshot.user.pointsBalance, 50);
  assert.equal(chk1.data.snapshot.checkin.checkedInToday, true);

  const chk2 = await req('POST', '/api/v1/points/checkin', {
    token: u.data.token,
    body: { source: 'proposal_generated' },
  });
  assert.equal(chk2.status, 409);
  assert.equal(chk2.data.code, 'ALREADY_CHECKED_IN');

  // 3. 纯积分专享商品不允许微信直付
  for (const ptsOnlyCode of ['pack_1', 'basic_trial_7d']) {
    const blocked = await req('POST', '/api/v1/pay/wechat/create', {
      token: u.data.token,
      body: { packageId: ptsOnlyCode },
    });
    assert.equal(blocked.status, 400);
    assert.equal(blocked.data.code, 'POINTS_ONLY_ITEM');
  }

  // 4. 年付销冠订阅微信直接支付（¥498，不扣积分、不加积分，激活每月 20 次检视额度）
  const subOrder = await req('POST', '/api/v1/pay/wechat/create', {
    token: u.data.token,
    body: { packageId: 'pro_yearly' },
  });
  assert.equal(subOrder.status, 201);
  assert.equal(subOrder.data.amountFen, 49800);
  assert.equal(subOrder.data.points, 0);
  assert.equal(subOrder.data.packageCategory, 'subscription');

  const subPaid = await req('POST', '/api/v1/pay/wechat/sandbox-confirm', {
    token: u.data.token,
    body: { outTradeNo: subOrder.data.outTradeNo },
  });
  assert.equal(subPaid.status, 200);
  assert.equal(subPaid.data.creditedNow, true);
  assert.equal(subPaid.data.snapshot.user.pointsBalance, 50);
  assert.equal(subPaid.data.snapshot.entitlements.subscriptionTier, 'pro');
  assert.equal(subPaid.data.snapshot.poiQuota.subscriptionRemaining, 20);

  // 5. 补充包微信直接支付（pack_10 = ¥40 = 4000分，直接生成团队共享补充包，不扣积分）
  const packOrder = await req('POST', '/api/v1/pay/wechat/create', {
    token: u.data.token,
    body: { packageId: 'pack_10', label: '直付团队包', perMemberLimit: 3 },
  });
  assert.equal(packOrder.status, 201);
  assert.equal(packOrder.data.amountFen, 4000);
  assert.equal(packOrder.data.points, 0);
  assert.equal(packOrder.data.packageCategory, 'pack');

  const packPaid = await req('POST', '/api/v1/pay/wechat/sandbox-confirm', {
    token: u.data.token,
    body: { outTradeNo: packOrder.data.outTradeNo },
  });
  assert.equal(packPaid.status, 200);
  assert.equal(packPaid.data.snapshot.user.pointsBalance, 50);
  assert.equal(packPaid.data.snapshot.poiQuota.ownPacksRemaining, 10);
  assert.equal(packPaid.data.snapshot.poiQuota.availablePacks[0].label, '直付团队包');
});

test('9. 500积分网格定价矩阵（游戏阶梯4档充值 + 零套利不等式校验 + 小额积分专享兑换）', async () => {
  const { DB, req, env } = createTestHarness();

  const cat = await req('GET', '/api/v1/catalog');
  assert.equal(cat.status, 200);
  const byCode = new Map(cat.data.items.map((i) => [i.code, i]));

  // 1. 4 档游戏阶梯充值均激活且到账积分为 500 整倍数，无 recharge_30
  assert.equal(byCode.has('recharge_30'), false);
  assert.equal(byCode.get('recharge_10').amountFen, 1000);
  assert.equal(byCode.get('recharge_10').pointsGrant, 1000);
  assert.equal(byCode.get('recharge_50').amountFen, 5000);
  assert.equal(byCode.get('recharge_50').pointsGrant, 5500);
  assert.equal(byCode.get('recharge_100').amountFen, 10000);
  assert.equal(byCode.get('recharge_100').pointsGrant, 11500);
  assert.equal(byCode.get('recharge_300').amountFen, 30000);
  assert.equal(byCode.get('recharge_300').pointsGrant, 35000);

  // 2. 全部 13 个 SKU 积分与直付价均对齐 500 整倍数，且按顶配充值的积分兑换成本严格贵于直付价
  const bestRechargeFenPerPoint = 30000 / 35000;
  for (const item of cat.data.items) {
    if (item.pointsPrice > 0) {
      assert.equal(item.pointsPrice % 500, 0, `${item.code} pointsPrice must be a multiple of 500`);
    }
    if (item.pointsGrant > 0) {
      assert.equal(item.pointsGrant % 500, 0, `${item.code} pointsGrant must be a multiple of 500`);
    }
    if (item.category !== 'recharge' && item.amountFen > 0) {
      assert.ok(
        item.amountFen < item.pointsPrice * bestRechargeFenPerPoint,
        `${item.code} direct pay (${item.amountFen}) must be cheaper than best-rate recharge points (${item.pointsPrice * bestRechargeFenPerPoint})`
      );
    }
  }

  assert.equal(byCode.get('basic_trial_7d').pointsPrice, 1000);
  assert.equal(byCode.get('basic_monthly').pointsPrice, 3500);
  assert.equal(byCode.get('basic_yearly').pointsPrice, 30000);
  assert.equal(byCode.get('pro_monthly').pointsPrice, 8000);
  assert.equal(byCode.get('pro_yearly').pointsPrice, 72000);
  assert.equal(byCode.get('pack_1').pointsPrice, 500);
  assert.equal(byCode.get('pack_10').amountFen, 4000);
  assert.equal(byCode.get('pack_10').pointsPrice, 5000);
  assert.equal(byCode.get('pack_30').amountFen, 10000);
  assert.equal(byCode.get('pack_30').pointsPrice, 12000);
  assert.equal(byCode.get('pack_100').amountFen, 30000);
  assert.equal(byCode.get('pack_100').pointsPrice, 36000);

  const u = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'PRC_U1' } });
  assert.equal(u.status, 200);
  DB._raw.prepare('UPDATE users SET trial_expires_at = ? WHERE id = ?').run(Date.now() - 1000, 'PRC_U1');

  await req('POST', '/api/v1/admin/points/grant', {
    adminKey: env.ADMIN_API_KEY,
    body: { agentCode: 'PRC_U1', delta: 1500, remark: '小额积分兑换测试' },
  });

  // 3. 500 积分兑换单次检视券
  const buyPack1 = await req('POST', '/api/v1/packs/purchase', {
    token: u.data.token,
    body: { packCode: 'pack_1' },
  });
  assert.equal(buyPack1.status, 201);
  assert.equal(buyPack1.data.snapshot.user.pointsBalance, 1000);
  assert.equal(buyPack1.data.snapshot.poiQuota.ownPacksRemaining, 1);

  // 4. 1,000 积分兑换 7 天精英体验卡
  const buyTrial7 = await req('POST', '/api/v1/subscriptions/purchase', {
    token: u.data.token,
    body: { planCode: 'basic_trial_7d' },
  });
  assert.equal(buyTrial7.status, 201);
  assert.equal(buyTrial7.data.snapshot.user.pointsBalance, 0);
  assert.equal(buyTrial7.data.snapshot.entitlements.subscriptionTier, 'basic');
  assert.equal(buyTrial7.data.snapshot.entitlements.proposalProActive, true);
});

test('10. 阶梯连签第7天+200积分（满周500分） & 订阅计费修复（不透支未来续费额度、保留试用期、基础升进阶顺延）', async () => {
  const { req, DB, env } = createTestHarness();
  const DAY_MS = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const shanghaiDate = (ms) => new Date(ms + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);

  // A. 阶梯连签：前 6 天连续生成建议书打卡后，第 7 天奖励 +200 积分 (50 + 150)
  const u1 = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'STRK_U1' } });
  assert.equal(u1.status, 200);
  for (let d = 1; d <= 6; d++) {
    DB._raw
      .prepare('INSERT INTO daily_checkins (user_id, checkin_date, points_earned, created_at) VALUES (?, ?, 50, ?)')
      .run('STRK_U1', shanghaiDate(now - d * DAY_MS), now - d * DAY_MS);
  }
  const me7 = await req('GET', '/api/v1/me', { token: u1.data.token });
  assert.equal(me7.data.snapshot.checkin.streakDays, 6);
  assert.equal(me7.data.snapshot.checkin.rewardPoints, 200);

  const chk7 = await req('POST', '/api/v1/points/checkin', {
    token: u1.data.token,
    body: { source: 'proposal_generated' },
  });
  assert.equal(chk7.status, 200);
  assert.equal(chk7.data.pointsAdded, 200);
  assert.equal(chk7.data.streakDays, 7);
  assert.equal(chk7.data.isStreakBonus, true);
  assert.equal(chk7.data.snapshot.user.pointsBalance, 200);

  // 断签后重新计算：昨日缺失，仅 3 天前有记录 -> 今日仅 +50
  await req('POST', '/api/v1/auth/session', { body: { agentCode: 'STRK_U2' } });
  const u2 = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'STRK_U2' } });
  DB._raw
    .prepare('INSERT INTO daily_checkins (user_id, checkin_date, points_earned, created_at) VALUES (?, ?, 50, ?)')
    .run('STRK_U2', shanghaiDate(now - 3 * DAY_MS), now - 3 * DAY_MS);
  const chkBroken = await req('POST', '/api/v1/points/checkin', {
    token: u2.data.token,
    body: { source: 'proposal_generated' },
  });
  assert.equal(chkBroken.status, 200);
  assert.equal(chkBroken.data.pointsAdded, 50);
  assert.equal(chkBroken.data.streakDays, 1);

  // B. 试用期保留 + 提前续费不透支未来检视额度
  const subU = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'SUB_U1' } });
  await req('POST', '/api/v1/admin/points/grant', {
    adminKey: env.ADMIN_API_KEY,
    body: { agentCode: 'SUB_U1', delta: 20000, remark: '测试订阅' },
  });

  // 第 1 次购买 pro_monthly（12次）：保留 7 天试用 -> 总有效期约 37 天
  const sub1 = await req('POST', '/api/v1/subscriptions/purchase', {
    token: subU.data.token,
    body: { planCode: 'pro_monthly' },
  });
  assert.equal(sub1.status, 201);
  assert.equal(sub1.data.snapshot.poiQuota.subscriptionRemaining, 12);
  assert.ok(sub1.data.snapshot.entitlements.subscriptionExpiresAt > now + 36 * DAY_MS, 'must preserve remaining trial days');

  // 提前续费第 2 次 pro_monthly：当前可用订阅检视次数仍为 12 次（不提前透支未来周期），总有效期顺延至 ~67 天
  const sub2 = await req('POST', '/api/v1/subscriptions/purchase', {
    token: subU.data.token,
    body: { planCode: 'pro_monthly' },
  });
  assert.equal(sub2.status, 201);
  assert.equal(sub2.data.snapshot.poiQuota.subscriptionRemaining, 12);
  assert.ok(sub2.data.snapshot.entitlements.subscriptionExpiresAt > now + 66 * DAY_MS, 'must extend expiration by another 30 days');

  // C. 基础订阅升级进阶订阅：按剩余天数折算差价（不再顺延），原基础订阅标记为 upgraded
  const upU = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'UPG_U1' } });
  await req('POST', '/api/v1/admin/points/grant', {
    adminKey: env.ADMIN_API_KEY,
    body: { agentCode: 'UPG_U1', delta: 20000, remark: '测试升级差价' },
  });
  await req('POST', '/api/v1/subscriptions/purchase', {
    token: upU.data.token,
    body: { planCode: 'basic_monthly' },
  });
  const quoteRes = await req('GET', '/api/v1/subscriptions/upgrade-quote?planCode=pro_monthly', {
    token: upU.data.token,
  });
  assert.equal(quoteRes.status, 200);
  assert.equal(quoteRes.data.quote.isCashUpgrade, true);
  assert.equal(quoteRes.data.quote.isPointsUpgrade, true);
  assert.ok(quoteRes.data.quote.discountFen > 0);
  assert.ok(quoteRes.data.quote.finalAmountFen < quoteRes.data.quote.originalAmountFen);
  assert.ok(quoteRes.data.quote.discountPoints > 0);
  assert.ok(quoteRes.data.quote.finalPointsPrice < quoteRes.data.quote.originalPointsPrice);

  const upgRes = await req('POST', '/api/v1/subscriptions/purchase', {
    token: upU.data.token,
    body: { planCode: 'pro_monthly' },
  });
  assert.equal(upgRes.status, 201);
  assert.equal(upgRes.data.upgraded, true);
  assert.ok(upgRes.data.pointsCharged < quoteRes.data.quote.originalPointsPrice);
  assert.equal(upgRes.data.snapshot.entitlements.subscriptionTier, 'pro');
  assert.equal(upgRes.data.snapshot.poiQuota.subscriptionRemaining, 12);
  const subRows = DB._raw
    .prepare('SELECT tier, status, started_at, expires_at FROM subscriptions WHERE user_id = ? ORDER BY created_at ASC')
    .all('UPG_U1');
  const basicRow = subRows.find((r) => r.tier === 'basic');
  assert.equal(basicRow.status, 'upgraded', 'upgraded basic subscription must be marked upgraded instead of deferred');

  // D. 微信直付差价升级（沙箱下单 + 确认回调）
  const wxU = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'UPG_WX1' } });
  await req('POST', '/api/v1/admin/points/grant', {
    adminKey: env.ADMIN_API_KEY,
    body: { agentCode: 'UPG_WX1', delta: 5000, remark: '开通精英测试微信升级' },
  });
  await req('POST', '/api/v1/subscriptions/purchase', {
    token: wxU.data.token,
    body: { planCode: 'basic_monthly' },
  });
  const wxQuote = await req('GET', '/api/v1/subscriptions/upgrade-quote?planCode=pro_monthly', {
    token: wxU.data.token,
  });
  const wxCreate = await req('POST', '/api/v1/pay/wechat/create', {
    token: wxU.data.token,
    body: { packageId: 'pro_monthly' },
  });
  assert.equal(wxCreate.status, 201);
  assert.ok(wxCreate.data.amountFen < wxQuote.data.quote.originalAmountFen, 'wechat order must charge prorated upgrade price');
  const wxConfirm = await req('POST', '/api/v1/pay/wechat/sandbox-confirm', {
    token: wxU.data.token,
    body: { outTradeNo: wxCreate.data.outTradeNo },
  });
  assert.equal(wxConfirm.status, 200);
  const wxSubs = DB._raw
    .prepare('SELECT tier, status FROM subscriptions WHERE user_id = ? ORDER BY created_at ASC')
    .all('UPG_WX1');
  assert.equal(wxSubs.find((r) => r.tier === 'basic').status, 'upgraded');
  assert.equal(wxSubs.find((r) => r.tier === 'pro').status, 'active');
});

test('11. 积分活动中心（新手任务 200+300+500=1000 分 & 邀请 1/4/20 人加赠会员/补充包，防重领校验）', async () => {
  const { req, DB } = createTestHarness();
  const DAY_MS = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const shanghaiDate = (ms) => new Date(ms + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const u = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'ACT_U1' } });
  const token = u.data.token;

  // 1. 初始未完善名片时领取被拒
  const beforeProf = await req('POST', '/api/v1/activities/claim', {
    token,
    body: { taskCode: 'profile_complete' },
  });
  assert.equal(beforeProf.status, 400);
  assert.equal(beforeProf.data.code, 'TASK_NOT_COMPLETED');

  // 2. 完善名片并领取 +200，重复领取被拒
  await req('PUT', '/api/v1/profile', {
    token,
    body: { displayName: '李顾问', title: '资深顾问', contact: '13800009999' },
  });
  const claimProf = await req('POST', '/api/v1/activities/claim', {
    token,
    body: { taskCode: 'profile_complete' },
  });
  assert.equal(claimProf.status, 200);
  assert.equal(claimProf.data.pointsAdded, 200);
  assert.equal(claimProf.data.snapshot.user.pointsBalance, 200);

  const dupProf = await req('POST', '/api/v1/activities/claim', {
    token,
    body: { taskCode: 'profile_complete' },
  });
  assert.equal(dupProf.status, 409);
  assert.equal(dupProf.data.code, 'ALREADY_CLAIMED');

  // 3. 完成首次保单检视并领取 +500
  await req('POST', '/api/v1/poi/consume', {
    token,
    body: { reportHash: 'act_poi_1', fileCount: 1 },
  });
  const claimPoi = await req('POST', '/api/v1/activities/claim', {
    token,
    body: { taskCode: 'first_poi' },
  });
  assert.equal(claimPoi.status, 200);
  assert.equal(claimPoi.data.pointsAdded, 500);
  assert.equal(claimPoi.data.snapshot.user.pointsBalance, 700);

  // 4. 累计 3 天建议书打卡并领取 +300（新手 3 步合计刚好 1,000 积分）
  for (let d = 0; d < 3; d++) {
    DB._raw
      .prepare('INSERT OR IGNORE INTO daily_checkins (user_id, checkin_date, points_earned, created_at) VALUES (?, ?, 50, ?)')
      .run('ACT_U1', shanghaiDate(now - d * DAY_MS), now - d * DAY_MS);
  }
  const claimChk3 = await req('POST', '/api/v1/activities/claim', {
    token,
    body: { taskCode: 'checkin_3d' },
  });
  assert.equal(claimChk3.status, 200);
  assert.equal(claimChk3.data.pointsAdded, 300);
  assert.equal(claimChk3.data.snapshot.user.pointsBalance, 1000);

  // 5. 邀请 1 位（助理经理 -> 加赠 1 个月精英会员）、4 位（业务经理 -> 加赠 1 个月销冠会员）、20 位（业务处经理 -> 加赠 100 次检视补充包）
  const inviteFriend = async (invId) => {
    const f = await req('POST', '/api/v1/auth/session', {
      body: { agentCode: invId, inviteCode: 'ACT_U1' },
    });
    await req('POST', '/api/v1/points/checkin', {
      token: f.data.token,
      body: { source: 'proposal_generated' },
    });
  };

  await inviteFriend('ACT_F1');
  let listRes = await req('GET', '/api/v1/activities', { token });
  assert.equal(listRes.status, 200);
  const inv1Task = listRes.data.tasks.find((t) => t.code === 'invite_3');
  assert.equal(inv1Task.title, '助理经理 · 邀请 1 位同事');
  assert.equal(inv1Task.target, 1);
  assert.equal(inv1Task.progress, 1);
  assert.equal(inv1Task.claimable, true);
  assert.equal(inv1Task.rewardBadge, '赠 1个月精英会员');

  const claimInv1 = await req('POST', '/api/v1/activities/claim', {
    token,
    body: { taskCode: 'invite_3' },
  });
  assert.equal(claimInv1.status, 200);
  assert.equal(claimInv1.data.pointsAdded, 0);
  assert.equal(claimInv1.data.rewardLabel, '1个月精英会员');
  assert.equal(claimInv1.data.snapshot.entitlements.subscriptionTier, 'basic');

  const dupInv1 = await req('POST', '/api/v1/activities/claim', {
    token,
    body: { taskCode: 'invite_3' },
  });
  assert.equal(dupInv1.status, 409);

  // 再邀 3 位凑满 4 位，领取业务经理加赠 1 个月销冠会员
  for (let i = 2; i <= 4; i++) {
    await inviteFriend(`ACT_F${i}`);
  }
  const claimInv4 = await req('POST', '/api/v1/activities/claim', {
    token,
    body: { taskCode: 'invite_10' },
  });
  assert.equal(claimInv4.status, 200);
  assert.equal(claimInv4.data.rewardLabel, '1个月销冠会员');
  assert.equal(claimInv4.data.snapshot.entitlements.subscriptionTier, 'pro');

  // 再邀 16 位凑满 20 位，领取业务处经理加赠 100 次检视补充包
  for (let i = 5; i <= 20; i++) {
    await inviteFriend(`ACT_F${i}`);
  }
  const claimInv20 = await req('POST', '/api/v1/activities/claim', {
    token,
    body: { taskCode: 'invite_30' },
  });
  assert.equal(claimInv20.status, 200);
  assert.equal(claimInv20.data.rewardLabel, '100次检视补充包');
  const packs = DB._raw.prepare('SELECT pack_code, total_credits, remaining_credits FROM review_packs WHERE owner_user_id = ?').all('ACT_U1');
  assert.ok(packs.some((p) => p.pack_code === 'pack_100' && p.total_credits === 100 && p.remaining_credits === 100));

  // 验证扩展后的活动清单、分组与周常/AI/名片素材/策略共创判定
  const listRes2 = await req('GET', '/api/v1/activities', { token });
  assert.equal(listRes2.status, 200);
  const codes = listRes2.data.tasks.map((t) => t.code);
  assert.ok(codes.includes('profile_assets'));
  assert.ok(codes.includes('checkin_7d'));
  assert.ok(codes.includes('checkin_14d'));
  assert.ok(codes.includes('checkin_30d'));
  assert.ok(codes.includes('poi_5'));
  assert.ok(codes.includes('poi_20'));
  assert.ok(codes.includes('pack_share_first'));
  assert.ok(codes.includes('ai_first_use'));
  assert.ok(codes.includes('ai_use_10'));
  assert.ok(codes.includes('strategy_publish'));
  assert.ok(codes.includes('strategy_star_3'));
  assert.ok(codes.includes('strategy_pr_merged'));
  assert.ok(codes.includes('weekly_checkin_3d'));
  assert.ok(codes.includes('weekly_poi_2'));
  assert.ok(listRes2.data.weekKey);

  // 模拟上传头像 + 1 次 AI 使用 + 1 个共享策略 + 1 次已合并 PR
  DB._raw.prepare("UPDATE users SET avatar_key = 'advisors/ACT_U1/avatar.png' WHERE id = 'ACT_U1'").run();
  DB._raw.prepare("INSERT INTO ai_usage_logs (id, user_id, usage_date, mode, created_at) VALUES ('ai1', 'ACT_U1', ?, 'analyze', ?)").run(shanghaiDate(now), now);
  DB._raw.prepare("INSERT INTO ai_shared_strategies (id, share_code, name, description, author_user_id, author_name, rules_json, created_at, updated_at) VALUES ('st_act', 'WS-ACT1', '测试策略', '', 'ACT_U1', '测试', '[]', ?, ?)").run(now, now);
  DB._raw.prepare("INSERT INTO ai_strategy_prs (id, target_strategy_id, source_strategy_id, author_user_id, author_name, title, message, proposed_narrative, proposed_rules_json, status, created_at, updated_at) VALUES ('pr_act', 'st_act', 'st_act', 'ACT_U1', '测试', 'PR', '', '', '[]', 'merged', ?, ?)").run(now, now);

  const claimAssets = await req('POST', '/api/v1/activities/claim', { token, body: { taskCode: 'profile_assets' } });
  assert.equal(claimAssets.status, 200);
  assert.equal(claimAssets.data.pointsAdded, 150);

  const claimAi = await req('POST', '/api/v1/activities/claim', { token, body: { taskCode: 'ai_first_use' } });
  assert.equal(claimAi.status, 200);
  assert.equal(claimAi.data.pointsAdded, 200);

  const claimStrat = await req('POST', '/api/v1/activities/claim', { token, body: { taskCode: 'strategy_publish' } });
  assert.equal(claimStrat.status, 200);
  assert.equal(claimStrat.data.pointsAdded, 500);

  const claimPr = await req('POST', '/api/v1/activities/claim', { token, body: { taskCode: 'strategy_pr_merged' } });
  assert.equal(claimPr.status, 200);
  assert.equal(claimPr.data.pointsAdded, 800);

  // 周常任务本周可领且防重领（ACT_U1 前面已打过 3 天卡）
  const wCheckin = await req('POST', '/api/v1/activities/claim', { token, body: { taskCode: 'weekly_checkin_3d' } });
  assert.equal(wCheckin.status, 200);
  assert.equal(wCheckin.data.pointsAdded, 200);
  const wCheckinDup = await req('POST', '/api/v1/activities/claim', { token, body: { taskCode: 'weekly_checkin_3d' } });
  assert.equal(wCheckinDup.status, 409);
});

test('12. 同工号不同设备识别为同一人：共享积分、名片资料与活跃设备统计', async () => {
  const { req } = createTestHarness();
  const dev1 = await req('POST', '/api/v1/auth/session', {
    body: { agentCode: 'multi001', companyCode: '01', deviceId: 'mac-chrome-1', clientType: 'chrome-ext' },
  });
  assert.equal(dev1.status, 200);
  assert.equal(dev1.data.isNewUser, true);
  assert.equal(dev1.data.snapshot.user.agentCode, 'MULTI001');
  assert.equal(dev1.data.snapshot.user.activeDeviceCount, 1);

  await req('PUT', '/api/v1/profile', {
    token: dev1.data.token,
    body: { displayName: '跨设备顾问', title: '资深总监', contact: '13900001111' },
  });
  await req('POST', '/api/v1/points/checkin', {
    token: dev1.data.token,
    body: { source: 'proposal_generated' },
  });

  // 另一台设备以小写+空格同工号登录
  const dev2 = await req('POST', '/api/v1/auth/session', {
    body: { agentCode: ' multi001 ', companyCode: '01', deviceId: 'ipad-app-2', clientType: 'ipad-app' },
  });
  assert.equal(dev2.status, 200);
  assert.equal(dev2.data.isNewUser, false);
  assert.equal(dev2.data.snapshot.user.agentCode, 'MULTI001');
  assert.equal(dev2.data.snapshot.user.activeDeviceCount, 2);
  assert.equal(dev2.data.snapshot.profile.displayName, '跨设备顾问');
  assert.equal(dev2.data.snapshot.user.pointsBalance, 50);

  // 同设备1再次登录应替换旧会话，活跃设备数仍为 2 且设备2会话依然有效
  const dev1Relogin = await req('POST', '/api/v1/auth/session', {
    body: { agentCode: 'MULTI001', companyCode: '01', deviceId: 'mac-chrome-1', clientType: 'chrome-ext' },
  });
  assert.equal(dev1Relogin.status, 200);
  assert.equal(dev1Relogin.data.snapshot.user.activeDeviceCount, 2);

  const dev2Me = await req('GET', '/api/v1/me', { token: dev2.data.token });
  assert.equal(dev2Me.status, 200);
  assert.equal(dev2Me.data.snapshot.user.agentCode, 'MULTI001');
});

test('iPad OTA update manifest and asset endpoints serve R2 overrides and enforce path whitelist', async () => {
  const { req, env } = createTestHarness();
  const sampleManifest = {
    version: '1.2.99',
    minNativeVersion: '1.2.76',
    latestNativeVersion: '1.2.99',
    releaseNotes: 'Test OTA release',
    files: [{ path: 'src/core/settings.js', sha256: 'abc123', size: 12 }],
  };
  await env.ASSETS_BUCKET.put(
    'ota/ipad/manifest.json',
    new TextEncoder().encode(JSON.stringify(sampleManifest))
  );
  await env.ASSETS_BUCKET.put(
    'ota/ipad/files/src/core/settings.js',
    new TextEncoder().encode('console.log(1);'),
    { httpMetadata: { contentType: 'application/javascript; charset=utf-8' } }
  );

  const manifestRes = await req('GET', '/api/v1/app/ipad/manifest');
  assert.equal(manifestRes.status, 200);
  assert.equal(manifestRes.data.ok, true);
  assert.equal(manifestRes.data.source, 'r2');
  assert.equal(manifestRes.data.version, '1.2.99');
  assert.equal(manifestRes.data.files.length, 1);

  const assetRes = await req('GET', '/api/v1/app/ipad/asset/src/core/settings.js?v=1.2.99');
  assert.equal(assetRes.status, 200);
  assert.equal(assetRes.data, 'console.log(1);');
  assert.match(assetRes.headers.get('content-type') || '', /javascript/);

  const badRes1 = await req('GET', '/api/v1/app/ipad/asset/src/..%2fetc/passwd');
  assert.equal(badRes1.status, 400);

  const badRes2 = await req('GET', '/api/v1/app/ipad/asset/server/src/app.ts');
  assert.equal(badRes2.status, 400);
});

test('GET / renders WonderSIS official homepage HTML with features, pricing, privacy, and install guide', async () => {
  const { req } = createTestHarness();
  const res = await req('GET', '/');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /text\/html/);
  assert.equal(res.data.includes('WonderSIS'), true);
  assert.equal(res.data.includes('私人银行级'), true);
  assert.equal(res.data.includes('本系统不上传任何客户隐私信息到服务器，所有计算均依赖官方接口和互联网公开信息'), true);
  assert.equal(res.data.includes('精英会员') && res.data.includes('销冠会员'), true);
  assert.equal(res.data.includes('https://github.com/alili/WonderSIS'), true);
});

test('Apple IAP StoreKit 2 verify & restore settle entitlements idempotently and prevent cross-agent replay', async () => {
  const { req } = createTestHarness();

  const b64u = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const makeXcodeJws = (payload) => `${b64u({ alg: 'ES256', typ: 'JWT' })}.${b64u(payload)}.sig_mock`;

  // 1. 两个工号登录
  const s1 = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'CNIAP01', deviceId: 'dev1' } });
  const tok1 = s1.data.token;
  const s2 = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'CNIAP02', deviceId: 'dev2' } });
  const tok2 = s2.data.token;

  // 2. 校验 Apple IAP 购买销冠月卡 (pro_monthly)
  const jwsPro = makeXcodeJws({
    transactionId: 'tx_apple_10001',
    originalTransactionId: 'tx_apple_10001',
    bundleId: 'com.alili.WonderSISApp',
    productId: 'com.alili.WonderSISApp.pro_monthly',
    environment: 'Xcode',
    purchaseDate: Date.now()
  });

  const v1 = await req('POST', '/api/v1/pay/apple/verify', { body: { jwsRepresentation: jwsPro }, token: tok1 });
  assert.equal(v1.status, 200);
  assert.equal(v1.data.ok, true);
  assert.equal(v1.data.creditedNow, true);
  assert.equal(v1.data.snapshot.entitlements.subscriptionTier, 'pro');
  assert.equal(v1.data.snapshot.poiQuota.total, 15); // 3 free + 12 pro

  // 3. 同一笔交易重复提交必须幂等不重复发奖
  const vRepeat = await req('POST', '/api/v1/pay/apple/verify', { body: { jwsRepresentation: jwsPro }, token: tok1 });
  assert.equal(vRepeat.status, 200);
  assert.equal(vRepeat.data.creditedNow, false);
  assert.equal(vRepeat.data.snapshot.poiQuota.total, 15);

  // 4. 其他工号重放同一笔 transactionId 返回 409
  const vCross = await req('POST', '/api/v1/pay/apple/verify', { body: { jwsRepresentation: jwsPro }, token: tok2 });
  assert.equal(vCross.status, 409);

  // 5. restore 接口恢复补充包 pack_10 与 sub.basic_monthly
  const jwsSubBasic = makeXcodeJws({
    transactionId: 'tx_apple_10003',
    originalTransactionId: 'tx_apple_10003',
    bundleId: 'com.alili.WonderSISApp',
    productId: 'com.alili.WonderSISApp.sub.basic_monthly',
    environment: 'Xcode',
    purchaseDate: Date.now()
  });
  const jwsPack = makeXcodeJws({
    transactionId: 'tx_apple_10002',
    originalTransactionId: 'tx_apple_10002',
    bundleId: 'com.alili.WonderSISApp',
    productId: 'com.alili.WonderSISApp.pack_10',
    environment: 'Xcode',
    purchaseDate: Date.now()
  });
  const restoreRes = await req('POST', '/api/v1/pay/apple/restore', {
    body: { transactions: [{ jwsRepresentation: jwsPro }, { jwsRepresentation: jwsPack }, { jwsRepresentation: jwsSubBasic }] },
    token: tok1
  });
  assert.equal(restoreRes.status, 200);
  assert.equal(restoreRes.data.restoredCount, 2);
  assert.equal(restoreRes.data.snapshot.poiQuota.total, 25);
});

test('GET /privacy renders WonderSIS privacy policy HTML', async () => {
  const { req } = createTestHarness();
  const res = await req('GET', '/privacy');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /text\/html/);
  assert.equal(res.data.includes('WonderSIS 隐私政策'), true);
  assert.equal(res.data.includes('本系统不上传任何客户隐私信息到服务器'), true);
});

test('GET /terms renders WonderSIS Terms of Use & subscription rules HTML', async () => {
  const { req } = createTestHarness();
  const res = await req('GET', '/terms');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /text\/html/);
  assert.equal(res.data.includes('WonderSIS 服务条款与自动续期订阅协议'), true);
  assert.equal(res.data.includes('¥498 / 年'), true);
  assert.equal(res.data.includes('/privacy'), true);
});

test('DELETE /api/v1/account deletes user account and all foreign-key linked data', async () => {
  const { req } = createTestHarness();
  const loginRes = await req('POST', '/api/v1/auth/session', {
    body: { agentCode: 'CNDEL001', companyCode: '020', deviceId: 'dev_del' }
  });
  assert.equal(loginRes.status, 200);
  const tok = loginRes.data.token;

  await req('POST', '/api/v1/points/checkin', { token: tok });
  await req('POST', '/api/v1/subscriptions/purchase', { body: { planCode: 'basic_monthly' }, token: tok });

  const delRes = await req('DELETE', '/api/v1/account', { token: tok });
  assert.equal(delRes.status, 200);
  assert.equal(delRes.data.ok, true);
  assert.equal(delRes.data.deleted, true);

  const meAfter = await req('GET', '/api/v1/me', { token: tok });
  assert.equal(meAfter.status, 401);
});

test('AI Advisor: admin product/rule CRUD, settings masking, quota, rule stratification, and LLM mock', async () => {
  const { req, DB, env } = createTestHarness();
  const adminKey = env.ADMIN_API_KEY;

  // 1. 管理员新增自定义产品与策略规则
  const prodRes = await req('POST', '/api/v1/admin/ai/products', {
    adminKey,
    body: {
      name: '定制尊享百万医疗',
      productCode: 'CUSTOM_MED',
      category: 'medical',
      tags: ['百万医疗', '高性价比'],
      matchKeywords: ['定制尊享', 'CUSTOM_MED'],
      minAge: 0,
      maxAge: 65,
      amountMode: 'plan',
      defaultAmount: 4000000,
      planTiers: ['标准版', '特需版'],
      paymentPeriods: ['1年'],
      defaultPaymentPeriod: '1年',
    },
  });
  assert.equal(prodRes.status, 200);
  assert.equal(prodRes.data.item.productCode, 'CUSTOM_MED');
  const createdProdId = prodRes.data.item.id;

  const ruleRes = await req('POST', '/api/v1/admin/ai/rules', {
    adminKey,
    body: {
      name: '18-25岁青年医疗专项',
      priority: 5,
      conditions: { minAge: 18, maxAge: 25, minBudget: 0, maxBudget: 12000, goals: ['medical'], hasSocialSecurity: 'any' },
      recommendations: [{ productId: createdProdId, planTier: '标准版', amountMode: 'plan', amountValue: 4000000, paymentPeriod: '1年', reasonTemplate: '青年性价比医疗' }],
      guidanceNote: '年轻客户优先性价比',
    },
  });
  assert.equal(ruleRes.status, 200);
  const createdRuleId = ruleRes.data.item.id;

  // 2. 管理员设置 LLM Key 脱敏与留空保留
  const setRes1 = await req('PUT', '/api/v1/admin/ai/settings', {
    adminKey,
    body: { llmBaseUrl: 'https://api.deepseek.com/v1', llmApiKey: 'sk-test-secret-123456', llmModel: 'deepseek-chat', dailyLimitPerUser: 2 },
  });
  assert.equal(setRes1.status, 200);
  assert.equal(setRes1.data.settings.hasLlmApiKey, true);
  assert.ok(setRes1.data.settings.llmApiKeyMasked.includes('****'));

  const setRes2 = await req('PUT', '/api/v1/admin/ai/settings', {
    adminKey,
    body: { llmApiKey: '', dailyLimitPerUser: 2 },
  });
  assert.equal(setRes2.status, 200);
  assert.equal(setRes2.data.settings.hasLlmApiKey, true);

  // 3. 沙盒仅规则引擎验证不同预算/目的分层
  const sbLowMed = await req('POST', '/api/v1/admin/ai/sandbox', {
    adminKey,
    body: { text: '23岁男，有社保，年预算6000，想要医疗险', mode: 'rules_only' },
  });
  assert.equal(sbLowMed.status, 200);
  assert.equal(sbLowMed.data.result.recommendations[0].productCode, 'CUSTOM_MED');

  const sbHighMed = await req('POST', '/api/v1/admin/ai/sandbox', {
    adminKey,
    body: { text: '38岁男，有社保，年预算6万，想配高端医疗和退休养老金', mode: 'rules_only' },
  });
  assert.equal(sbHighMed.status, 200);
  const highIds = sbHighMed.data.result.recommendations.map((r) => r.productId);
  assert.ok(highIds.includes('prod_med_highend'), '高预算应推荐高端医疗');
  assert.ok(highIds.includes('prod_annuity_retire'), '退休养老目的应推荐养老年金');

  const sbEdu = await req('POST', '/api/v1/admin/ai/sandbox', {
    adminKey,
    body: { text: '35岁妈妈给4岁儿子存教育金和稳健储蓄，年预算10万', mode: 'rules_only' },
  });
  assert.equal(sbEdu.status, 200);
  assert.equal(sbEdu.data.result.customer.relation, 'child');
  assert.ok(sbEdu.data.result.recommendations.some((r) => r.productId === 'prod_wl_legacy'), '教育与储蓄目的应推荐增额终身寿');

  const sbPension94 = await req('POST', '/api/v1/admin/ai/sandbox', {
    adminKey,
    body: { text: '九四年的女生买20年的个人养老金', mode: 'rules_only' },
  });
  assert.equal(sbPension94.status, 200);
  assert.equal(sbPension94.data.result.customer.applicant.gender, 'F');
  assert.equal(sbPension94.data.result.customer.insured.gender, 'F');
  assert.equal(sbPension94.data.result.customer.insured.age, new Date().getFullYear() - 1994);
  assert.equal(sbPension94.data.result.recommendations[0].productId, 'prod_pension_tax');
  assert.equal(sbPension94.data.result.recommendations[0].productCode, 'G_PPB');
  assert.equal(sbPension94.data.result.recommendations[0].paymentPeriod, '20年');

  // 4. 客户端权限、Mock LLM 与每日频控验证
  const loginRes = await req('POST', '/api/v1/auth/session', {
    body: { agentCode: 'CNAI001', companyCode: '020', deviceId: 'dev_ai' },
  });
  const tok = loginRes.data.token;

  const cfgRes = await req('GET', '/api/v1/ai/config', { token: tok });
  assert.equal(cfgRes.status, 200);
  assert.equal(cfgRes.data.allowed, true);
  assert.equal(cfgRes.data.remainingToday, 2);

  // Mock fetch 模拟 OpenAI 兼容 LLM 响应
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        model: 'deepseek-chat',
        choices: [
          {
            message: {
              content: JSON.stringify({
                summary: 'LLM 为 38 岁客户提供高端医疗与养老金组合',
                customer: {
                  relation: 'self',
                  applicant: { gender: 'M', age: 38, occupationKeyword: '企业内勤' },
                  insured: { gender: 'M', age: 38, occupationKeyword: '企业内勤', hasSocialSecurity: true },
                  annualBudget: 50000,
                  goals: ['high_end_medical', 'retirement'],
                },
                recommendations: [
                  {
                    productId: 'prod_med_highend',
                    productCode: '',
                    productName: '传世无忧高端医疗',
                    category: 'medical',
                    planTier: '特需计划',
                    amountMode: 'plan',
                    amountValue: 8000000,
                    estimatedAnnualPremium: 9000,
                    paymentPeriod: '1年',
                    coveragePeriod: '1年',
                    payoutAge: null,
                    riders: [],
                    reason: '匹配高预算特需医疗',
                    matchedRuleName: '中高预算高端/特需医疗策略',
                  },
                ],
                warnings: [],
              }),
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  try {
    const a1 = await req('POST', '/api/v1/ai/analyze', { token: tok, body: { text: '38岁男，有社保，预算5万，高端医疗和养老' } });
    assert.equal(a1.status, 200);
    assert.equal(a1.data.result.engineMode, 'llm');
    assert.equal(a1.data.result.recommendations[0].productId, 'prod_med_highend');
    assert.equal(a1.data.quota.remainingToday, 1);

    // 第 2 次应成功（触发 LLM 失败降级规则引擎也应返回 200）
    globalThis.fetch = async () => new Response('upstream error', { status: 502 });
    const a2 = await req('POST', '/api/v1/ai/analyze', { token: tok, body: { text: '30岁男，预算3万，重疾险' } });
    assert.equal(a2.status, 200);
    assert.equal(a2.data.result.engineMode, 'rules_fallback');
    assert.equal(a2.data.quota.remainingToday, 0);

    // 第 3 次超出每日上限应返回 429
    const a3 = await req('POST', '/api/v1/ai/analyze', { token: tok, body: { text: '30岁男，重疾险' } });
    assert.equal(a3.status, 429);
  } finally {
    globalThis.fetch = origFetch;
  }

  // 5. 试用已过期且未订阅用户应返回 403
  await DB.prepare('UPDATE users SET trial_expires_at = ? WHERE id = ?').bind(Date.now() - 10000, 'CNAI001').run();
  const cfgExpired = await req('GET', '/api/v1/ai/config', { token: tok });
  assert.equal(cfgExpired.data.allowed, false);

  // 清理删除测试产品与规则
  const delRule = await req('DELETE', `/api/v1/admin/ai/rules/${createdRuleId}`, { adminKey });
  assert.equal(delRule.status, 200);
  const delProd = await req('DELETE', `/api/v1/admin/ai/products/${createdProdId}`, { adminKey });
  assert.equal(delProd.status, 200);

  // 6. 自动生成初始产品库与 AI 识别特征标签（覆盖 7 大险种分类且幂等不覆盖已有修改）
  const seedUnauth = await req('POST', '/api/v1/admin/ai/products/seed', { body: {} });
  assert.equal(seedUnauth.status, 401);

  await DB.prepare('DELETE FROM ai_products').run();
  const seed1 = await req('POST', '/api/v1/admin/ai/products/seed', { adminKey, body: {} });
  assert.equal(seed1.status, 200);
  assert.equal(seed1.data.ok, true);
  assert.equal(seed1.data.inserted, 9);
  assert.equal(seed1.data.total, 9);
  const cats = new Set(seed1.data.items.map((x) => x.category));
  for (const c of ['medical', 'critical_illness', 'annuity', 'pension', 'whole_life', 'accident', 'term_life']) {
    assert.ok(cats.has(c), `missing category ${c}`);
  }
  assert.ok(seed1.data.items.every((x) => Array.isArray(x.tags) && x.tags.length > 0), 'all seeded products must have AI tags');

  // 修改其中一个产品后再次生成，不应覆盖已有产品
  const edited = await req('PUT', '/api/v1/admin/ai/products/prod_acc_care', {
    adminKey,
    body: { name: '自定义意外险名称', category: 'accident', tags: ['自定义标签'] },
  });
  assert.equal(edited.status, 200);

  const seed2 = await req('POST', '/api/v1/admin/ai/products/seed', { adminKey, body: { overwrite: false } });
  assert.equal(seed2.status, 200);
  assert.equal(seed2.data.inserted, 0);
  assert.equal(seed2.data.skipped, 9);
  const accItem = seed2.data.items.find((x) => x.id === 'prod_acc_care');
  assert.equal(accItem.name, '自定义意外险名称');
  assert.deepEqual(accItem.tags, ['自定义标签']);

  // 验证 overwrite=true 重置后包含真实附加险与保费计算规则
  const seedOverwrite = await req('POST', '/api/v1/admin/ai/products/seed', { adminKey, body: { overwrite: true } });
  assert.equal(seedOverwrite.status, 200);
  const ciCore = seedOverwrite.data.items.find((x) => x.id === 'prod_ci_core');
  assert.equal(ciCore.productCode, 'G_QAUWT');
  assert.equal(ciCore.amountMode, 'coverage');
  assert.ok(Array.isArray(ciCore.availableRiders) && ciCore.availableRiders.length >= 3);
  assert.ok(ciCore.calcRuleNote.includes('coverageEnable=Y'));
});

test('AI Strategy Hub: pension defaults (利享年年 20年 65-85), config strategyRules, customStrategy analyze, and share hall CRUD', async () => {
  const { req, env } = createTestHarness();
  const adminKey = env.ADMIN_API_KEY;
  const s = await req('POST', '/api/v1/auth/session', {
    body: { agentCode: 'CN88099', companyCode: '01' },
  });
  assert.equal(s.status, 200);
  const token = s.data.token;

  // 1. /api/v1/ai/config 下发 strategyRules
  const cfg = await req('GET', '/api/v1/ai/config', { token });
  assert.equal(cfg.status, 200);
  assert.ok(Array.isArray(cfg.data.strategyRules));
  const pensionProd = cfg.data.products.find((p) => p.id === 'prod_pension_tax');
  assert.ok(pensionProd, 'prod_pension_tax must exist in config');
  assert.ok(pensionProd.name.includes('利享年年'));
  assert.equal(pensionProd.defaultPaymentPeriod, '20年');
  assert.equal(pensionProd.defaultCoveragePeriod, '至85周岁');
  assert.equal(pensionProd.defaultPayoutAge, 65);

  // 2. 沙盒验证个人养老金默认推荐：利享年年 + 20年 + 65-85
  const sbPension = await req('POST', '/api/v1/admin/ai/sandbox', {
    adminKey,
    body: { text: '35岁男，想配个人养老金', mode: 'rules_only' },
  });
  assert.equal(sbPension.status, 200);
  const pRec = sbPension.data.result.recommendations.find((r) => r.productId === 'prod_pension_tax');
  assert.ok(pRec, 'pension recommendation must be present');
  assert.ok(pRec.productName.includes('利享年年'));
  assert.equal(pRec.paymentPeriod, '20年');
  assert.equal(pRec.coveragePeriod, '至85周岁');
  assert.equal(pRec.payoutAge, 65);

  // 3. 端侧 customStrategy 透传到 /api/v1/ai/analyze
  const customRes = await req('POST', '/api/v1/ai/analyze', {
    token,
    body: {
      text: '35岁男，想买重疾险',
      customStrategy: {
        name: '我的重疾定制策略',
        rules: [{
          demand: 'critical_illness',
          minAge: 18,
          maxAge: 50,
          minBudget: 0,
          maxBudget: 0,
          productName: '定制重疾优选版',
          productCode: 'CUSTOM_CI_99',
          amountMode: 'coverage',
          amountValue: 600000,
          paymentPeriod: '30年',
          coveragePeriod: '终身',
          riders: ['恶性肿瘤多次赔']
        }]
      }
    }
  });
  assert.equal(customRes.status, 200);
  assert.equal(customRes.data.result.recommendations[0].productCode, 'CUSTOM_CI_99');
  assert.equal(customRes.data.result.recommendations[0].amountValue, 600000);
  assert.equal(customRes.data.result.recommendations[0].paymentPeriod, '30年');

  // 4. 策略大厅：浏览官方预置（已整合为 1 份全年龄全预算综合策略） + 发布分享码 + 按码加载 + 计数 + 删除
  const hall1 = await req('GET', '/api/v1/ai/strategies', { token });
  assert.equal(hall1.status, 200);
  const officialItems = hall1.data.items.filter((x) => x.isOfficial);
  assert.equal(officialItems.length, 1);
  assert.equal(officialItems[0].shareCode, 'WS-DEFAULT');
  assert.ok(officialItems[0].rules.length >= 5);

  const pub = await req('POST', '/api/v1/ai/strategies', {
    token,
    body: {
      name: '顾问分享：少儿重疾+教育',
      description: '适合0-12岁儿童家庭',
      rules: [{
        demand: 'critical_illness',
        minAge: 0,
        maxAge: 12,
        productName: '友如意少儿版',
        productCode: 'G_CHILD_CI',
        amountMode: 'coverage',
        amountValue: 500000,
        paymentPeriod: '20年',
        coveragePeriod: '终身'
      }]
    }
  });
  assert.equal(pub.status, 200);
  assert.ok(/^WS-[A-Z0-9]{6}$/.test(pub.data.item.shareCode));
  const shareCode = pub.data.item.shareCode;
  const stratId = pub.data.item.id;

  const byCode = await req('GET', `/api/v1/ai/strategies/${shareCode}`, { token });
  assert.equal(byCode.status, 200);
  assert.equal(byCode.data.item.name, '顾问分享：少儿重疾+教育');

  const used = await req('POST', `/api/v1/ai/strategies/${stratId}/use`, { token, body: {} });
  assert.equal(used.status, 200);

  const del = await req('DELETE', `/api/v1/ai/strategies/${stratId}`, { token });
  assert.equal(del.status, 200);
});

test('Strategy Git Workflow: public /strategies page, star, fork, narrative parse, PR submit, and author merge', async () => {
  const { req } = createTestHarness();
  const hallPage = await req('GET', '/strategies');
  assert.equal(hallPage.status, 200);
  assert.match(hallPage.headers.get('content-type') || '', /text\/html/);

  const authorAuth = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'CN77001', deviceId: 'dev-a' } });
  const contribAuth = await req('POST', '/api/v1/auth/session', { body: { agentCode: 'CN77002', deviceId: 'dev-b' } });
  const authorToken = authorAuth.data.token;
  const contribToken = contribAuth.data.token;

  const created = await req('POST', '/api/v1/ai/strategies', {
    token: authorToken,
    body: {
      name: '全场景家庭配置方案',
      narrative: '• 25-40岁预算2万以内：优先百万医疗兜底住院风险 + 友如意重疾50万20年交。\n• 18-60岁税优需求：个人养老金配置利享年年20年交、65岁起领至85周岁。',
      tags: ['家庭', '养老']
    }
  });
  assert.equal(created.status, 200);
  const targetId = created.data.item.id;
  assert.equal(created.data.item.version, 1);
  assert.ok(created.data.item.rules.length >= 2);

  const star = await req('POST', `/api/v1/ai/strategies/${targetId}/star`, { token: contribToken });
  assert.equal(star.status, 200);
  assert.equal(star.data.starred, true);
  assert.equal(star.data.starCount, 1);

  const forked = await req('POST', `/api/v1/ai/strategies/${targetId}/fork`, { token: contribToken });
  assert.equal(forked.status, 200);
  assert.equal(forked.data.item.parentId, targetId);
  const forkId = forked.data.item.id;

  const updatedFork = await req('PUT', `/api/v1/ai/strategies/${forkId}`, {
    token: contribToken,
    body: {
      narrative: '• 25-40岁预算3万以内：高端医疗升级或百万医疗 + 友如意重疾50万20年交。\n• 18-60岁税优需求：个人养老金首选利享年年20年交65-85。'
    }
  });
  assert.equal(updatedFork.status, 200);
  assert.equal(updatedFork.data.item.version, 2);

  const prRes = await req('POST', `/api/v1/ai/strategies/${targetId}/prs`, {
    token: contribToken,
    body: { sourceStrategyId: forkId, title: '补充预算3万场景', message: '增加中高预算过渡建议' }
  });
  assert.equal(prRes.status, 200);
  const prId = prRes.data.pr.id;

  const myPrs = await req('GET', '/api/v1/ai/my-prs', { token: authorToken });
  assert.equal(myPrs.status, 200);
  assert.equal(myPrs.data.incoming.length, 1);
  assert.equal(myPrs.data.incoming[0].status, 'open');

  const merged = await req('POST', `/api/v1/ai/prs/${prId}/merge`, { token: authorToken });
  assert.equal(merged.status, 200);
  assert.equal(merged.data.pr.status, 'merged');
  assert.equal(merged.data.strategy.version, 2);
  assert.ok(merged.data.strategy.narrative.includes('预算3万以内'));
});
