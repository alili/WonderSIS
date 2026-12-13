import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';
import {
  type AppEnv,
  CYCLE_DAYS_MS,
  DAY_MS,
  bindReferralInternal,
  buildMediaUrl,
  buildUserSnapshot,
  creditPaymentOrderAtomic,
  deductPointsAtomic,
  generateUniqueInviteCode,
  generateUniqueShareCode,
  getFreePoiCredits,
  getReferralPoints,
  getTrialDays,
  grantPointsAtomic,
  isValidAgentCode,
  normalizeAgentCode,
  refreshActiveSubscriptionCycle,
} from './lib/accountService.ts';
import { generateId, generateReadableCode, randomHex, sha256Hex, timingSafeEqualStr } from './lib/crypto.ts';
import {
  createNativePayOrder,
  decryptWechatPayResource,
  isWechatPayConfigured,
  queryWechatPayOrder,
} from './lib/wechatPay.ts';

type Variables = {
  userId: string;
};

const MAX_MEDIA_BYTES = 512 * 1024;
const SESSION_TTL_MS = 90 * DAY_MS;

function getOrigin(req: Request): string {
  try {
    return new URL(req.url).origin;
  } catch {
    return '';
  }
}

function decodeBase64DataUrl(dataUrl: string): { bytes: Uint8Array; contentType: string } | null {
  const m = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl.trim());
  if (!m) return null;
  const contentType = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase();
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return { bytes, contentType };
}

function extFromContentType(ct: string): string {
  if (ct === 'image/png') return 'png';
  if (ct === 'image/webp') return 'webp';
  if (ct === 'image/gif') return 'gif';
  return 'jpg';
}

export function createApp() {
  const app = new Hono<{ Bindings: AppEnv; Variables: Variables }>();

  app.use(
    '*',
    cors({
      origin: (origin) => origin || '*',
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-Admin-Key'],
      maxAge: 86400,
    })
  );

  // 结构化 JSON 日志
  app.use('/api/*', async (c, next) => {
    const start = Date.now();
    await next();
    console.log(
      JSON.stringify({
        message: 'api_request',
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: Date.now() - start,
      })
    );
  });

  app.onError((err, c) => {
    console.error(
      JSON.stringify({
        message: 'unhandled_error',
        path: c.req.path,
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return c.json({ ok: false, error: err instanceof Error ? err.message : '服务器内部错误' }, 500);
  });

  async function requireAuth(c: Context<{ Bindings: AppEnv; Variables: Variables }>): Promise<string | null> {
    const auth = c.req.header('Authorization') || '';
    const m = /^Bearer\s+(.+)$/i.exec(auth.trim());
    if (!m) return null;
    const tokenHash = await sha256Hex(m[1].trim());
    const now = Date.now();
    const sess = await c.env.DB.prepare(
      'SELECT user_id, expires_at FROM sessions WHERE token_hash = ?'
    )
      .bind(tokenHash)
      .first<{ user_id: string; expires_at: number }>();
    if (!sess || Number(sess.expires_at) <= now) {
      return null;
    }
    await c.env.DB.prepare('UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?')
      .bind(now, tokenHash)
      .run();
    return String(sess.user_id);
  }

  function requireAdmin(c: Context<{ Bindings: AppEnv; Variables: Variables }>): boolean {
    const configured = String(c.env.ADMIN_API_KEY || '').trim();
    const provided = String(c.req.header('X-Admin-Key') || '').trim();
    if (!configured || !provided) return false;
    return timingSafeEqualStr(configured, provided);
  }

  // 健康检查
  app.get('/api/v1/health', (c) => {
    return c.json({
      ok: true,
      service: 'wondersis-api',
      wechatPayConfigured: isWechatPayConfigured(c.env),
      timestamp: Date.now(),
    });
  });

  // 1. 认证与工号无感建档
  app.post('/api/v1/auth/session', async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as {
      agentCode?: string;
      companyCode?: string;
      deviceId?: string;
      clientType?: string;
      inviteCode?: string;
    };

    const agentCode = normalizeAgentCode(body.agentCode || '');
    if (!isValidAgentCode(agentCode)) {
      return c.json({ ok: false, error: '无效的登录工号（需 3-32 位字母/数字/下划线/短横线）' }, 400);
    }

    const companyCode = String(body.companyCode || '').trim().slice(0, 32);
    const deviceId = String(body.deviceId || '').trim().slice(0, 80);
    const clientType = String(body.clientType || 'chrome-ext').trim().slice(0, 32);
    const now = Date.now();
    const db = c.env.DB;

    let existing = await db
      .prepare('SELECT id, company_code FROM users WHERE id = ?')
      .bind(agentCode)
      .first<{ id: string; company_code: string }>();

    let isNewUser = false;
    if (!existing) {
      isNewUser = true;
      const trialDays = getTrialDays(c.env);
      const freePoi = getFreePoiCredits(c.env);
      const inviteCode = await generateUniqueInviteCode(db);
      await db
        .prepare(
          `INSERT INTO users (
             id, company_code, display_name, title, contact, bio, avatar_key, qrcode_key,
             points_balance, free_poi_remaining, trial_started_at, trial_expires_at,
             invite_code, created_at, updated_at
           ) VALUES (?, ?, '', '', '', '', '', '', 0, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          agentCode,
          companyCode,
          freePoi,
          now,
          now + trialDays * DAY_MS,
          inviteCode,
          now,
          now
        )
        .run();
    } else if (companyCode && companyCode !== existing.company_code) {
      await db
        .prepare('UPDATE users SET company_code = ?, updated_at = ? WHERE id = ?')
        .bind(companyCode, now, agentCode)
        .run();
    }

    let referralBound: { ok: boolean; error?: string; inviterPoints?: number; inviteePoints?: number } | null = null;
    if (body.inviteCode && String(body.inviteCode).trim()) {
      referralBound = await bindReferralInternal(db, c.env, {
        inviteeUserId: agentCode,
        inviteCode: String(body.inviteCode),
        now,
      });
    }

    const rawToken = randomHex(32);
    const tokenHash = await sha256Hex(rawToken);
    await db
      .prepare(
        `INSERT INTO sessions (token_hash, user_id, device_id, client_type, last_seen_at, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(tokenHash, agentCode, deviceId, clientType, now, now + SESSION_TTL_MS, now)
      .run();

    const snapshot = await buildUserSnapshot(db, agentCode, getOrigin(c.req.raw), c.env, now);
    return c.json({
      ok: true,
      isNewUser,
      token: rawToken,
      expiresAt: now + SESSION_TTL_MS,
      referralBound,
      snapshot,
    });
  });

  // 2. 当前账户完整快照
  app.get('/api/v1/me', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);
    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env);
    if (!snapshot) return c.json({ ok: false, error: '用户不存在' }, 404);
    return c.json({ ok: true, snapshot });
  });

  // 3. 定价目录
  app.get('/api/v1/catalog', async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT code, category, name, description, amount_fen, points_price, points_grant, bonus_points, duration_days, poi_credits, tier, badge
       FROM pricing_catalog
       WHERE active = 1
       ORDER BY sort_order ASC`
    ).all<Record<string, unknown>>();

    const referral = getReferralPoints(c.env);
    return c.json({
      ok: true,
      pointsPerCny: Number(c.env.POINTS_PER_CNY || 100),
      trialDays: getTrialDays(c.env),
      freePoiCredits: getFreePoiCredits(c.env),
      referral,
      wechatPayConfigured: isWechatPayConfigured(c.env),
      items: (results || []).map((r) => ({
        code: String(r.code),
        category: String(r.category),
        name: String(r.name),
        description: String(r.description || ''),
        amountFen: Number(r.amount_fen || 0),
        pointsPrice: Number(r.points_price || 0),
        pointsGrant: Number(r.points_grant || 0),
        bonusPoints: Number(r.bonus_points || 0),
        durationDays: Number(r.duration_days || 0),
        poiCredits: Number(r.poi_credits || 0),
        tier: String(r.tier || ''),
        badge: String(r.badge || ''),
      })),
    });
  });

  // 4. 顾问名片更新与头像/二维码 R2 管理
  app.put('/api/v1/profile', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      displayName?: string;
      title?: string;
      contact?: string;
      bio?: string;
    };

    const current = await c.env.DB.prepare(
      'SELECT display_name, title, contact, bio FROM users WHERE id = ?'
    )
      .bind(userId)
      .first<{ display_name: string; title: string; contact: string; bio: string }>();
    if (!current) return c.json({ ok: false, error: '用户不存在' }, 404);

    const displayName = body.displayName !== undefined ? String(body.displayName).trim().slice(0, 40) : current.display_name;
    const title = body.title !== undefined ? String(body.title).trim().slice(0, 40) : current.title;
    const contact = body.contact !== undefined ? String(body.contact).trim().slice(0, 60) : current.contact;
    const bio = body.bio !== undefined ? String(body.bio).trim().slice(0, 240) : current.bio;
    const now = Date.now();

    await c.env.DB.prepare(
      'UPDATE users SET display_name = ?, title = ?, contact = ?, bio = ?, updated_at = ? WHERE id = ?'
    )
      .bind(displayName, title, contact, bio, now, userId)
      .run();

    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now);
    return c.json({ ok: true, snapshot });
  });

  async function handleMediaUpload(c: Context<{ Bindings: AppEnv; Variables: Variables }>, kind: 'avatar' | 'qrcode') {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    if (!c.env.ASSETS_BUCKET) {
      return c.json({ ok: false, error: 'R2 存储未配置' }, 500);
    }

    let bytes: Uint8Array | null = null;
    let contentType = 'image/jpeg';

    const reqCt = String(c.req.header('Content-Type') || '').toLowerCase();
    if (reqCt.includes('multipart/form-data')) {
      const form = await c.req.formData();
      const file = form.get('file') as unknown as { size?: number; type?: string; arrayBuffer?: () => Promise<ArrayBuffer> } | string | null;
      if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
        return c.json({ ok: false, error: '缺少上传文件' }, 400);
      }
      if ((file.size || 0) > MAX_MEDIA_BYTES) {
        return c.json({ ok: false, error: '图片大小不能超过 512KB' }, 400);
      }
      contentType = file.type || 'image/jpeg';
      if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(contentType)) {
        return c.json({ ok: false, error: '仅支持 PNG/JPG/WebP/GIF 图片格式' }, 400);
      }
      bytes = new Uint8Array(await file.arrayBuffer());
    } else {
      const body = (await c.req.json().catch(() => ({}))) as { dataUrl?: string };
      if (!body.dataUrl) {
        return c.json({ ok: false, error: '缺少图片数据 dataUrl' }, 400);
      }
      const decoded = decodeBase64DataUrl(body.dataUrl);
      if (!decoded) {
        return c.json({ ok: false, error: '无效的图片格式（仅支持 PNG/JPG/WebP/GIF base64）' }, 400);
      }
      if (decoded.bytes.byteLength > MAX_MEDIA_BYTES) {
        return c.json({ ok: false, error: '图片大小不能超过 512KB' }, 400);
      }
      bytes = decoded.bytes;
      contentType = decoded.contentType;
    }

    const colName = kind === 'avatar' ? 'avatar_key' : 'qrcode_key';
    const prevRow = await c.env.DB.prepare(`SELECT ${colName} AS old_key FROM users WHERE id = ?`)
      .bind(userId)
      .first<{ old_key: string }>();

    const ext = extFromContentType(contentType);
    const newKey = `advisors/${userId}/${kind}_${Date.now()}_${randomHex(4)}.${ext}`;

    await c.env.ASSETS_BUCKET.put(newKey, bytes, {
      httpMetadata: {
        contentType,
        cacheControl: 'public, max-age=31536000, immutable',
      },
    });

    const now = Date.now();
    await c.env.DB.prepare(`UPDATE users SET ${colName} = ?, updated_at = ? WHERE id = ?`)
      .bind(newKey, now, userId)
      .run();

    if (prevRow?.old_key && prevRow.old_key !== newKey) {
      await c.env.ASSETS_BUCKET.delete(prevRow.old_key).catch(() => {});
    }

    const url = buildMediaUrl(getOrigin(c.req.raw), newKey);
    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now);
    return c.json({ ok: true, key: newKey, url, snapshot });
  }

  app.post('/api/v1/profile/avatar', (c) => handleMediaUpload(c, 'avatar'));
  app.post('/api/v1/profile/qrcode', (c) => handleMediaUpload(c, 'qrcode'));

  app.delete('/api/v1/profile/media/:kind', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const kind = c.req.param('kind');
    if (kind !== 'avatar' && kind !== 'qrcode') {
      return c.json({ ok: false, error: '不支持的媒体类型' }, 400);
    }

    const colName = kind === 'avatar' ? 'avatar_key' : 'qrcode_key';
    const prevRow = await c.env.DB.prepare(`SELECT ${colName} AS old_key FROM users WHERE id = ?`)
      .bind(userId)
      .first<{ old_key: string }>();

    const now = Date.now();
    await c.env.DB.prepare(`UPDATE users SET ${colName} = '', updated_at = ? WHERE id = ?`)
      .bind(now, userId)
      .run();

    if (prevRow?.old_key && c.env.ASSETS_BUCKET) {
      await c.env.ASSETS_BUCKET.delete(prevRow.old_key).catch(() => {});
    }

    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now);
    return c.json({ ok: true, snapshot });
  });

  app.get('/api/v1/media/*', async (c) => {
    if (!c.env.ASSETS_BUCKET) {
      return c.json({ ok: false, error: 'R2 未配置' }, 404);
    }
    const rawPath = c.req.path.replace(/^\/api\/v1\/media\//, '');
    const key = decodeURIComponent(rawPath);
    if (!key || key.includes('..')) {
      return c.json({ ok: false, error: '无效路径' }, 400);
    }
    const obj = await c.env.ASSETS_BUCKET.get(key);
    if (!obj) {
      return c.json({ ok: false, error: '媒体资源不存在' }, 404);
    }
    const headers = new Headers();
    headers.set('Content-Type', obj.httpMetadata?.contentType || 'application/octet-stream');
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    headers.set('Access-Control-Allow-Origin', '*');
    return new Response(obj.body, { status: 200, headers });
  });

  // 5. 微信支付 API v3 充值积分（参考 podcraft-studio 实现）
  app.post('/api/v1/pay/wechat/create', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as { packageId?: string };
    const packageId = String(body.packageId || '').trim();
    if (!packageId) return c.json({ ok: false, error: '请选择积分充值档位' }, 400);

    const pkg = await c.env.DB.prepare(
      `SELECT code, name, amount_fen, points_grant, bonus_points
       FROM pricing_catalog
       WHERE code = ? AND category = 'recharge' AND active = 1`
    )
      .bind(packageId)
      .first<{ code: string; name: string; amount_fen: number; points_grant: number; bonus_points: number }>();

    if (!pkg || Number(pkg.amount_fen) <= 0 || Number(pkg.points_grant) <= 0) {
      return c.json({ ok: false, error: '无效的积分充值档位' }, 400);
    }

    const now = Date.now();
    const outTradeNo = `ws_${now}_${randomHex(4)}`;
    const origin = getOrigin(c.req.raw);

    let mode: 'wechat_v3' | 'sandbox' = 'sandbox';
    let codeUrl = `weixin://wxpay/bizpayurl?pr=WONDERSIS_SANDBOX_${outTradeNo}`;

    if (isWechatPayConfigured(c.env)) {
      const notifyUrl = (c.env.WECHAT_PAY_NOTIFY_URL || `${origin}/api/v1/pay/wechat/notify`).trim();
      const nativeRes = await createNativePayOrder(c.env, {
        outTradeNo,
        description: `WonderSIS - ${pkg.name}`,
        amountFen: Number(pkg.amount_fen),
        notifyUrl,
      });
      codeUrl = nativeRes.codeUrl;
      mode = 'wechat_v3';
    }

    await c.env.DB.prepare(
      `INSERT INTO payment_orders (
         out_trade_no, user_id, package_id, provider, amount_fen, points_to_grant, bonus_points,
         status, code_url, transaction_id, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, '', ?, ?)`
    )
      .bind(
        outTradeNo,
        userId,
        pkg.code,
        mode,
        Number(pkg.amount_fen),
        Number(pkg.points_grant),
        Number(pkg.bonus_points || 0),
        codeUrl,
        now,
        now
      )
      .run();

    return c.json(
      {
        ok: true,
        mode,
        outTradeNo,
        packageId: pkg.code,
        packageName: pkg.name,
        amountFen: Number(pkg.amount_fen),
        points: Number(pkg.points_grant),
        bonusPoints: Number(pkg.bonus_points || 0),
        codeUrl,
        status: 'pending',
      },
      201
    );
  });

  app.get('/api/v1/pay/wechat/order', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const outTradeNo = String(c.req.query('outTradeNo') || '').trim();
    if (!outTradeNo) return c.json({ ok: false, error: '缺少 outTradeNo' }, 400);

    let order = await c.env.DB.prepare(
      'SELECT * FROM payment_orders WHERE out_trade_no = ? AND user_id = ?'
    )
      .bind(outTradeNo, userId)
      .first<Record<string, unknown>>();
    if (!order) return c.json({ ok: false, error: '订单不存在' }, 404);

    if (String(order.status) === 'pending' && isWechatPayConfigured(c.env)) {
      try {
        const remote = await queryWechatPayOrder(c.env, outTradeNo);
        if (remote.tradeState === 'SUCCESS') {
          const res = await creditPaymentOrderAtomic(c.env.DB, {
            outTradeNo,
            transactionId: remote.transactionId,
            paidAtMs: remote.successTime ? Date.parse(remote.successTime) || Date.now() : Date.now(),
          });
          if (res.order) order = res.order;
        } else if (remote.tradeState === 'CLOSED' || remote.tradeState === 'REVOKED') {
          await c.env.DB.prepare(
            `UPDATE payment_orders SET status = 'closed', updated_at = ? WHERE out_trade_no = ? AND status = 'pending'`
          )
            .bind(Date.now(), outTradeNo)
            .run();
          order = { ...order, status: 'closed' };
        }
      } catch {
        // 忽略临时查单抖动，返回当前订单状态
      }
    }

    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env);
    return c.json({
      ok: true,
      order: {
        outTradeNo: String(order.out_trade_no),
        packageId: String(order.package_id),
        amountFen: Number(order.amount_fen || 0),
        points: Number(order.points_to_grant || 0),
        status: String(order.status),
        codeUrl: String(order.code_url || ''),
        paidAt: order.paid_at ? Number(order.paid_at) : null,
      },
      snapshot,
    });
  });

  app.post('/api/v1/pay/wechat/sandbox-confirm', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    if (isWechatPayConfigured(c.env)) {
      return c.json({ ok: false, error: '已启用正式微信支付，不支持沙箱模拟入账' }, 403);
    }

    const body = (await c.req.json().catch(() => ({}))) as { outTradeNo?: string };
    const outTradeNo = String(body.outTradeNo || '').trim();
    if (!outTradeNo) return c.json({ ok: false, error: '缺少 outTradeNo' }, 400);

    const existing = await c.env.DB.prepare(
      'SELECT out_trade_no FROM payment_orders WHERE out_trade_no = ? AND user_id = ?'
    )
      .bind(outTradeNo, userId)
      .first();
    if (!existing) return c.json({ ok: false, error: '订单不存在' }, 404);

    const credited = await creditPaymentOrderAtomic(c.env.DB, {
      outTradeNo,
      transactionId: `SANDBOX_${outTradeNo}`,
      paidAtMs: Date.now(),
    });
    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env);

    return c.json({
      ok: true,
      creditedNow: credited.creditedNow,
      orderStatus: credited.order ? String(credited.order.status) : 'paid',
      snapshot,
    });
  });

  app.post('/api/v1/pay/wechat/notify', async (c) => {
    if (!isWechatPayConfigured(c.env)) {
      return c.json({ code: 'FAIL', message: 'WeChat Pay not configured' }, 400);
    }

    const body = (await c.req.json().catch(() => ({}))) as {
      resource?: { ciphertext: string; nonce: string; associated_data?: string };
    };
    if (!body.resource?.ciphertext || !body.resource?.nonce) {
      return c.json({ code: 'FAIL', message: 'Invalid notify payload' }, 400);
    }

    const decrypted = await decryptWechatPayResource(c.env.WECHAT_PAY_APIV3_KEY!, body.resource);
    if (decrypted.trade_state === 'SUCCESS' && decrypted.out_trade_no) {
      const orderRow = await c.env.DB.prepare(
        'SELECT amount_fen FROM payment_orders WHERE out_trade_no = ?'
      )
        .bind(decrypted.out_trade_no)
        .first<{ amount_fen: number }>();

      if (!orderRow) {
        return c.json({ code: 'FAIL', message: 'Order not found' }, 404);
      }
      if (typeof decrypted.amount?.total === 'number' && decrypted.amount.total < Number(orderRow.amount_fen || 0)) {
        return c.json({ code: 'FAIL', message: 'Amount mismatch' }, 400);
      }

      await creditPaymentOrderAtomic(c.env.DB, {
        outTradeNo: decrypted.out_trade_no,
        transactionId: decrypted.transaction_id || '',
        paidAtMs: decrypted.success_time ? Date.parse(decrypted.success_time) || Date.now() : Date.now(),
      });
    }

    return c.json({ code: 'SUCCESS', message: '成功' });
  });

  // 6. 卡密兑换与积分流水
  app.post('/api/v1/points/redeem-card', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as { code?: string };
    const code = String(body.code || '').trim().toUpperCase();
    if (!code) return c.json({ ok: false, error: '请输入充值卡密' }, 400);

    const now = Date.now();
    const card = await c.env.DB.prepare('SELECT * FROM recharge_cards WHERE code = ?')
      .bind(code)
      .first<Record<string, unknown>>();
    if (!card) return c.json({ ok: false, error: '充值卡密不存在' }, 404);
    if (card.expires_at && Number(card.expires_at) <= now) {
      return c.json({ ok: false, error: '该卡密已过期' }, 400);
    }

    const updateRes = await c.env.DB.prepare(
      `UPDATE recharge_cards
       SET status = 'redeemed', redeemed_by = ?, redeemed_at = ?
       WHERE code = ? AND status = 'unused'`
    )
      .bind(userId, now, code)
      .run();

    if (!updateRes.meta || updateRes.meta.changes !== 1) {
      return c.json({ ok: false, error: '该卡密已被使用或已停用' }, 409);
    }

    const points = Number(card.points || 0);
    await grantPointsAtomic(c.env.DB, {
      userId,
      delta: points,
      bizType: 'card_redeem',
      refId: code,
      remark: `充值卡密兑换 (${code})`,
      now,
    });

    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now);
    return c.json({ ok: true, pointsAdded: points, snapshot });
  });

  app.get('/api/v1/points/ledger', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const limit = Math.min(100, Math.max(1, Number(c.req.query('limit') || 30)));
    const { results } = await c.env.DB.prepare(
      `SELECT id, delta, balance_after, biz_type, ref_id, amount_fen, remark, created_at
       FROM points_ledger
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ?`
    )
      .bind(userId, limit)
      .all<Record<string, unknown>>();

    return c.json({
      ok: true,
      items: (results || []).map((r) => ({
        id: String(r.id),
        delta: Number(r.delta || 0),
        balanceAfter: Number(r.balance_after || 0),
        bizType: String(r.biz_type || ''),
        refId: String(r.ref_id || ''),
        amountFen: Number(r.amount_fen || 0),
        remark: String(r.remark || ''),
        createdAt: Number(r.created_at || 0),
      })),
    });
  });

  // 7. 订阅购买与续费
  app.post('/api/v1/subscriptions/purchase', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as { planCode?: string };
    const planCode = String(body.planCode || '').trim();
    if (!planCode) return c.json({ ok: false, error: '请选择订阅方案' }, 400);

    const plan = await c.env.DB.prepare(
      `SELECT code, name, points_price, duration_days, poi_credits, tier
       FROM pricing_catalog
       WHERE code = ? AND category = 'subscription' AND active = 1`
    )
      .bind(planCode)
      .first<{
        code: string;
        name: string;
        points_price: number;
        duration_days: number;
        poi_credits: number;
        tier: string;
      }>();

    if (!plan) return c.json({ ok: false, error: '无效的订阅方案' }, 400);

    const now = Date.now();
    await refreshActiveSubscriptionCycle(c.env.DB, userId, now);

    const cost = Number(plan.points_price || 0);
    const subId = generateId('sub');
    const deduct = await deductPointsAtomic(c.env.DB, {
      userId,
      cost,
      bizType: 'sub_purchase',
      refId: subId,
      remark: `开通 ${plan.name}`,
      now,
    });

    if (!deduct.ok) {
      return c.json(
        {
          ok: false,
          code: 'INSUFFICIENT_POINTS',
          error: `积分不足：需要 ${cost} 积分，当前可用 ${deduct.balanceAfter} 积分`,
        },
        402
      );
    }

    // 查找同 tier 有效订阅，若有则在原到期时间后顺延
    const activeSameTier = await c.env.DB.prepare(
      `SELECT expires_at FROM subscriptions
       WHERE user_id = ? AND tier = ? AND status = 'active' AND expires_at > ?
       ORDER BY expires_at DESC LIMIT 1`
    )
      .bind(userId, plan.tier, now)
      .first<{ expires_at: number }>();

    const startedAt = activeSameTier ? Math.max(now, Number(activeSameTier.expires_at)) : now;
    const expiresAt = startedAt + Number(plan.duration_days) * DAY_MS;
    const cyclePoi = Number(plan.poi_credits || 0);
    const cycleResetAt = cyclePoi > 0 && Number(plan.duration_days) > 30 ? startedAt + CYCLE_DAYS_MS : null;

    await c.env.DB.prepare(
      `INSERT INTO subscriptions (
         id, user_id, plan_code, tier, status, started_at, expires_at,
         cycle_poi_quota, cycle_poi_remaining, cycle_reset_at, points_cost, created_at
       ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        subId,
        userId,
        plan.code,
        plan.tier,
        startedAt,
        expiresAt,
        cyclePoi,
        cyclePoi,
        cycleResetAt,
        cost,
        now
      )
      .run();

    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now);
    return c.json({ ok: true, subscriptionId: subId, snapshot }, 201);
  });

  // 8. 检视补充包与团队多人共享
  app.post('/api/v1/packs/purchase', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      packCode?: string;
      label?: string;
      perMemberLimit?: number | null;
    };
    const packCode = String(body.packCode || '').trim();
    const packDef = await c.env.DB.prepare(
      `SELECT code, name, points_price, poi_credits
       FROM pricing_catalog
       WHERE code = ? AND category = 'pack' AND active = 1`
    )
      .bind(packCode)
      .first<{ code: string; name: string; points_price: number; poi_credits: number }>();

    if (!packDef) return c.json({ ok: false, error: '无效的补充包规格' }, 400);

    const now = Date.now();
    const packId = generateId('pack');
    const cost = Number(packDef.points_price || 0);
    const deduct = await deductPointsAtomic(c.env.DB, {
      userId,
      cost,
      bizType: 'pack_purchase',
      refId: packId,
      remark: `购买 ${packDef.name}`,
      now,
    });

    if (!deduct.ok) {
      return c.json(
        {
          ok: false,
          code: 'INSUFFICIENT_POINTS',
          error: `积分不足：需要 ${cost} 积分，当前可用 ${deduct.balanceAfter} 积分`,
        },
        402
      );
    }

    const shareCode = await generateUniqueShareCode(c.env.DB);
    const label = String(body.label || packDef.name).trim().slice(0, 60);
    const perMemberLimit =
      body.perMemberLimit !== null && body.perMemberLimit !== undefined && Number(body.perMemberLimit) > 0
        ? Math.floor(Number(body.perMemberLimit))
        : null;
    const credits = Number(packDef.poi_credits || 0);

    await c.env.DB.prepare(
      `INSERT INTO review_packs (
         id, owner_user_id, pack_code, label, share_code, share_enabled, per_member_limit,
         total_credits, remaining_credits, points_cost, status, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, 'active', ?, ?)`
    )
      .bind(packId, userId, packDef.code, label, shareCode, perMemberLimit, credits, credits, cost, now, now)
      .run();

    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now);
    return c.json(
      {
        ok: true,
        pack: {
          id: packId,
          packCode: packDef.code,
          label,
          shareCode,
          totalCredits: credits,
          remainingCredits: credits,
          shareEnabled: true,
          perMemberLimit,
        },
        snapshot,
      },
      201
    );
  });

  app.get('/api/v1/packs/mine', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const { results: ownedRows } = await c.env.DB.prepare(
      `SELECT p.*,
              (SELECT COUNT(*) FROM review_pack_members m WHERE m.pack_id = p.id) AS member_count
       FROM review_packs p
       WHERE p.owner_user_id = ?
       ORDER BY p.created_at DESC`
    )
      .bind(userId)
      .all<Record<string, unknown>>();

    const { results: joinedRows } = await c.env.DB.prepare(
      `SELECT p.id, p.owner_user_id, p.pack_code, p.label, p.share_code, p.share_enabled, p.per_member_limit,
              p.total_credits, p.remaining_credits, p.status AS pack_status,
              m.status AS member_status, m.used_credits AS my_used_credits, m.member_limit AS my_member_limit, m.joined_at,
              u.display_name AS owner_name, u.title AS owner_title
       FROM review_pack_members m
       JOIN review_packs p ON p.id = m.pack_id
       JOIN users u ON u.id = p.owner_user_id
       WHERE m.user_id = ? AND p.owner_user_id != ?
       ORDER BY m.joined_at DESC`
    )
      .bind(userId, userId)
      .all<Record<string, unknown>>();

    return c.json({
      ok: true,
      owned: (ownedRows || []).map((p) => ({
        id: String(p.id),
        packCode: String(p.pack_code),
        label: String(p.label || ''),
        shareCode: String(p.share_code),
        shareEnabled: Number(p.share_enabled) === 1,
        perMemberLimit: p.per_member_limit !== null && p.per_member_limit !== undefined ? Number(p.per_member_limit) : null,
        totalCredits: Number(p.total_credits || 0),
        remainingCredits: Number(p.remaining_credits || 0),
        usedCredits: Number(p.total_credits || 0) - Number(p.remaining_credits || 0),
        memberCount: Number(p.member_count || 0),
        status: String(p.status),
        createdAt: Number(p.created_at || 0),
      })),
      joined: (joinedRows || []).map((p) => ({
        id: String(p.id),
        ownerUserId: String(p.owner_user_id),
        ownerName: String(p.owner_name || ''),
        ownerTitle: String(p.owner_title || ''),
        label: String(p.label || ''),
        shareCode: String(p.share_code),
        shareEnabled: Number(p.share_enabled) === 1,
        totalCredits: Number(p.total_credits || 0),
        remainingCredits: Number(p.remaining_credits || 0),
        packStatus: String(p.pack_status),
        memberStatus: String(p.member_status),
        myUsedCredits: Number(p.my_used_credits || 0),
        myMemberLimit:
          p.my_member_limit !== null && p.my_member_limit !== undefined
            ? Number(p.my_member_limit)
            : p.per_member_limit !== null && p.per_member_limit !== undefined
              ? Number(p.per_member_limit)
              : null,
        joinedAt: Number(p.joined_at || 0),
      })),
    });
  });

  app.post('/api/v1/packs/redeem', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as { shareCode?: string };
    const shareCode = String(body.shareCode || '').trim().toUpperCase();
    if (!shareCode) return c.json({ ok: false, error: '请输入团队共享券码' }, 400);

    const pack = await c.env.DB.prepare('SELECT * FROM review_packs WHERE share_code = ?')
      .bind(shareCode)
      .first<Record<string, unknown>>();
    if (!pack) return c.json({ ok: false, error: '共享券码不存在，请核对后重试' }, 404);
    if (String(pack.owner_user_id) === userId) {
      return c.json({ ok: false, error: '您是该补充包购买者，无需重复登记自己的券码' }, 400);
    }
    if (Number(pack.share_enabled) !== 1 || String(pack.status) !== 'active') {
      return c.json({ ok: false, error: '该补充包已暂停共享或已失效' }, 403);
    }
    if (Number(pack.remaining_credits || 0) <= 0) {
      return c.json({ ok: false, error: '该补充包剩余次数已用完' }, 400);
    }

    const packId = String(pack.id);
    const existingMember = await c.env.DB.prepare(
      'SELECT status FROM review_pack_members WHERE pack_id = ? AND user_id = ?'
    )
      .bind(packId, userId)
      .first<{ status: string }>();

    if (existingMember) {
      if (existingMember.status === 'revoked') {
        return c.json({ ok: false, error: '您在该补充包中的使用权限已被管理员暂停' }, 403);
      }
      const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env);
      return c.json({ ok: true, alreadyJoined: true, packId, snapshot });
    }

    const now = Date.now();
    await c.env.DB.prepare(
      `INSERT INTO review_pack_members (pack_id, user_id, status, used_credits, joined_at)
       VALUES (?, ?, 'active', 0, ?)`
    )
      .bind(packId, userId, now)
      .run();

    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now);
    return c.json({
      ok: true,
      alreadyJoined: false,
      packId,
      label: String(pack.label || ''),
      snapshot,
    });
  });

  app.patch('/api/v1/packs/:packId', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const packId = c.req.param('packId');
    const pack = await c.env.DB.prepare(
      'SELECT * FROM review_packs WHERE id = ? AND owner_user_id = ?'
    )
      .bind(packId, userId)
      .first<Record<string, unknown>>();
    if (!pack) return c.json({ ok: false, error: '补充包不存在或无管理权限' }, 404);

    const body = (await c.req.json().catch(() => ({}))) as {
      label?: string;
      shareEnabled?: boolean;
      perMemberLimit?: number | null;
    };

    const label = body.label !== undefined ? String(body.label).trim().slice(0, 60) : String(pack.label || '');
    const shareEnabled = body.shareEnabled !== undefined ? (body.shareEnabled ? 1 : 0) : Number(pack.share_enabled);
    const perMemberLimit =
      body.perMemberLimit !== undefined
        ? body.perMemberLimit !== null && Number(body.perMemberLimit) > 0
          ? Math.floor(Number(body.perMemberLimit))
          : null
        : pack.per_member_limit !== null && pack.per_member_limit !== undefined
          ? Number(pack.per_member_limit)
          : null;

    await c.env.DB.prepare(
      'UPDATE review_packs SET label = ?, share_enabled = ?, per_member_limit = ?, updated_at = ? WHERE id = ?'
    )
      .bind(label, shareEnabled, perMemberLimit, Date.now(), packId)
      .run();

    return c.json({
      ok: true,
      pack: { id: packId, label, shareEnabled: shareEnabled === 1, perMemberLimit },
    });
  });

  // 主管用量看板：按成员聚合 + 脱敏流水
  app.get('/api/v1/packs/:packId/usage', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const packId = c.req.param('packId');
    const pack = await c.env.DB.prepare(
      'SELECT * FROM review_packs WHERE id = ? AND owner_user_id = ?'
    )
      .bind(packId, userId)
      .first<Record<string, unknown>>();
    if (!pack) return c.json({ ok: false, error: '补充包不存在或无权查看' }, 404);

    const { results: memberRows } = await c.env.DB.prepare(
      `SELECT m.user_id, m.status, m.used_credits, m.member_limit, m.joined_at, m.last_used_at,
              u.display_name, u.title, u.contact
       FROM review_pack_members m
       JOIN users u ON u.id = m.user_id
       WHERE m.pack_id = ?
       ORDER BY m.used_credits DESC, m.joined_at ASC`
    )
      .bind(packId)
      .all<Record<string, unknown>>();

    const { results: logRows } = await c.env.DB.prepare(
      `SELECT l.id, l.user_id, l.source_type, l.file_count, l.credits_used, l.created_at,
              u.display_name, u.title
       FROM poi_usage_logs l
       JOIN users u ON u.id = l.user_id
       WHERE l.source_id = ? AND l.source_type IN ('own_pack', 'shared_pack')
       ORDER BY l.created_at DESC
       LIMIT 100`
    )
      .bind(packId)
      .all<Record<string, unknown>>();

    const ownerUsedRow = await c.env.DB.prepare(
      `SELECT COALESCE(SUM(credits_used), 0) AS used
       FROM poi_usage_logs
       WHERE source_id = ? AND user_id = ? AND source_type = 'own_pack'`
    )
      .bind(packId, userId)
      .first<{ used: number }>();

    return c.json({
      ok: true,
      pack: {
        id: String(pack.id),
        label: String(pack.label || ''),
        shareCode: String(pack.share_code),
        shareEnabled: Number(pack.share_enabled) === 1,
        perMemberLimit:
          pack.per_member_limit !== null && pack.per_member_limit !== undefined
            ? Number(pack.per_member_limit)
            : null,
        totalCredits: Number(pack.total_credits || 0),
        remainingCredits: Number(pack.remaining_credits || 0),
        usedCredits: Number(pack.total_credits || 0) - Number(pack.remaining_credits || 0),
        ownerUsedCredits: Number(ownerUsedRow?.used || 0),
      },
      members: (memberRows || []).map((m) => ({
        userId: String(m.user_id),
        displayName: String(m.display_name || ''),
        title: String(m.title || ''),
        contact: String(m.contact || ''),
        status: String(m.status),
        usedCredits: Number(m.used_credits || 0),
        memberLimit:
          m.member_limit !== null && m.member_limit !== undefined ? Number(m.member_limit) : null,
        joinedAt: Number(m.joined_at || 0),
        lastUsedAt: m.last_used_at ? Number(m.last_used_at) : null,
      })),
      logs: (logRows || []).map((l) => ({
        id: String(l.id),
        userId: String(l.user_id),
        displayName: String(l.display_name || ''),
        title: String(l.title || ''),
        sourceType: String(l.source_type),
        fileCount: Number(l.file_count || 1),
        creditsUsed: Number(l.credits_used || 1),
        createdAt: Number(l.created_at || 0),
      })),
    });
  });

  app.patch('/api/v1/packs/:packId/members/:memberId', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const packId = c.req.param('packId');
    const memberId = normalizeAgentCode(c.req.param('memberId'));

    const pack = await c.env.DB.prepare(
      'SELECT id FROM review_packs WHERE id = ? AND owner_user_id = ?'
    )
      .bind(packId, userId)
      .first();
    if (!pack) return c.json({ ok: false, error: '补充包不存在或无管理权限' }, 404);

    const member = await c.env.DB.prepare(
      'SELECT status, member_limit FROM review_pack_members WHERE pack_id = ? AND user_id = ?'
    )
      .bind(packId, memberId)
      .first<{ status: string; member_limit: number | null }>();
    if (!member) return c.json({ ok: false, error: '该成员未登记到此补充包' }, 404);

    const body = (await c.req.json().catch(() => ({}))) as {
      status?: 'active' | 'revoked';
      memberLimit?: number | null;
    };

    const nextStatus =
      body.status === 'active' || body.status === 'revoked' ? body.status : member.status;
    const nextLimit =
      body.memberLimit !== undefined
        ? body.memberLimit !== null && Number(body.memberLimit) > 0
          ? Math.floor(Number(body.memberLimit))
          : null
        : member.member_limit;

    await c.env.DB.prepare(
      'UPDATE review_pack_members SET status = ?, member_limit = ? WHERE pack_id = ? AND user_id = ?'
    )
      .bind(nextStatus, nextLimit, packId, memberId)
      .run();

    return c.json({ ok: true, memberId, status: nextStatus, memberLimit: nextLimit });
  });

  // 9. 保单检视扣次（24h 指纹去重 + 优先级原子扣减）
  app.post('/api/v1/poi/consume', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      reportHash?: string;
      fileCount?: number;
      preferredPackId?: string;
    };

    const reportHash = String(body.reportHash || '').trim();
    if (!reportHash) return c.json({ ok: false, error: '缺少 reportHash 指纹' }, 400);
    const fileCount = Math.max(1, Math.floor(Number(body.fileCount || 1)));
    const preferredPackId = String(body.preferredPackId || '').trim();
    const now = Date.now();
    const db = c.env.DB;

    await refreshActiveSubscriptionCycle(db, userId, now);

    // 24 小时同指纹防重扣
    const dedup = await db
      .prepare(
        `SELECT id, source_type, source_id FROM poi_usage_logs
         WHERE user_id = ? AND report_hash = ? AND created_at >= ?
         ORDER BY created_at DESC LIMIT 1`
      )
      .bind(userId, reportHash, now - DAY_MS)
      .first<{ id: string; source_type: string; source_id: string }>();

    if (dedup) {
      const snapshot = await buildUserSnapshot(db, userId, getOrigin(c.req.raw), c.env, now);
      return c.json({
        ok: true,
        charged: false,
        deduplicated: true,
        sourceType: dedup.source_type,
        sourceId: dedup.source_id,
        snapshot,
      });
    }

    let chargedSourceType: 'subscription' | 'free_trial' | 'own_pack' | 'shared_pack' | null = null;
    let chargedSourceId = '';

    async function tryChargePack(packId: string): Promise<boolean> {
      const pack = await db
        .prepare('SELECT * FROM review_packs WHERE id = ? AND status = \'active\' AND remaining_credits > 0')
        .bind(packId)
        .first<Record<string, unknown>>();
      if (!pack) return false;

      if (String(pack.owner_user_id) === userId) {
        const res = await db
          .prepare(
            `UPDATE review_packs
             SET remaining_credits = remaining_credits - 1,
                 status = CASE WHEN remaining_credits - 1 <= 0 THEN 'exhausted' ELSE 'active' END,
                 updated_at = ?
             WHERE id = ? AND remaining_credits >= 1`
          )
          .bind(now, packId)
          .run();
        if (res.meta && res.meta.changes === 1) {
          chargedSourceType = 'own_pack';
          chargedSourceId = packId;
          return true;
        }
        return false;
      }

      // 团队共享包校验
      if (Number(pack.share_enabled) !== 1) return false;
      const member = await db
        .prepare(
          `SELECT status, used_credits, member_limit
           FROM review_pack_members
           WHERE pack_id = ? AND user_id = ? AND status = 'active'`
        )
        .bind(packId, userId)
        .first<{ status: string; used_credits: number; member_limit: number | null }>();
      if (!member) return false;

      const effLimit =
        member.member_limit !== null && member.member_limit !== undefined
          ? Number(member.member_limit)
          : pack.per_member_limit !== null && pack.per_member_limit !== undefined
            ? Number(pack.per_member_limit)
            : null;
      if (effLimit !== null && Number(member.used_credits || 0) >= effLimit) {
        return false;
      }

      const res = await db
        .prepare(
          `UPDATE review_packs
           SET remaining_credits = remaining_credits - 1,
               status = CASE WHEN remaining_credits - 1 <= 0 THEN 'exhausted' ELSE 'active' END,
               updated_at = ?
           WHERE id = ? AND share_enabled = 1 AND remaining_credits >= 1`
        )
        .bind(now, packId)
        .run();
      if (res.meta && res.meta.changes === 1) {
        await db
          .prepare(
            `UPDATE review_pack_members
             SET used_credits = used_credits + 1, last_used_at = ?
             WHERE pack_id = ? AND user_id = ?`
          )
          .bind(now, packId, userId)
          .run();
        chargedSourceType = 'shared_pack';
        chargedSourceId = packId;
        return true;
      }
      return false;
    }

    // 1. 若用户指定优先使用的补充包
    if (preferredPackId) {
      await tryChargePack(preferredPackId);
    }

    // 2. 进阶订阅周期额度
    if (!chargedSourceType) {
      const sub = await db
        .prepare(
          `SELECT id FROM subscriptions
           WHERE user_id = ? AND tier = 'pro' AND status = 'active' AND expires_at > ? AND cycle_poi_remaining >= 1
           ORDER BY expires_at ASC LIMIT 1`
        )
        .bind(userId, now)
        .first<{ id: string }>();

      if (sub) {
        const res = await db
          .prepare(
            `UPDATE subscriptions
             SET cycle_poi_remaining = cycle_poi_remaining - 1
             WHERE id = ? AND cycle_poi_remaining >= 1`
          )
          .bind(sub.id)
          .run();
        if (res.meta && res.meta.changes === 1) {
          chargedSourceType = 'subscription';
          chargedSourceId = String(sub.id);
        }
      }
    }

    // 3. 新人 3 次免费额度
    if (!chargedSourceType) {
      const freeRes = await db
        .prepare(
          `UPDATE users
           SET free_poi_remaining = free_poi_remaining - 1, updated_at = ?
           WHERE id = ? AND free_poi_remaining >= 1`
        )
        .bind(now, userId)
        .run();
      if (freeRes.meta && freeRes.meta.changes === 1) {
        chargedSourceType = 'free_trial';
        chargedSourceId = userId;
      }
    }

    // 4. 个人补充包
    if (!chargedSourceType) {
      const { results: ownPacks } = await db
        .prepare(
          `SELECT id FROM review_packs
           WHERE owner_user_id = ? AND status = 'active' AND remaining_credits >= 1
           ORDER BY created_at ASC`
        )
        .bind(userId)
        .all<{ id: string }>();
      for (const p of ownPacks || []) {
        if (await tryChargePack(String(p.id))) break;
      }
    }

    // 5. 已登记团队共享补充包
    if (!chargedSourceType) {
      const { results: sharedPacks } = await db
        .prepare(
          `SELECT p.id
           FROM review_pack_members m
           JOIN review_packs p ON p.id = m.pack_id
           WHERE m.user_id = ? AND m.status = 'active' AND p.status = 'active' AND p.share_enabled = 1 AND p.remaining_credits >= 1
           ORDER BY m.joined_at ASC`
        )
        .bind(userId)
        .all<{ id: string }>();
      for (const p of sharedPacks || []) {
        if (await tryChargePack(String(p.id))) break;
      }
    }

    if (!chargedSourceType) {
      const snapshot = await buildUserSnapshot(db, userId, getOrigin(c.req.raw), c.env, now);
      return c.json(
        {
          ok: false,
          code: 'INSUFFICIENT_CREDITS',
          error: '保单检视可用次数不足，请购买补充包、升级进阶订阅或登记团队共享券码',
          snapshot,
        },
        402
      );
    }

    await db
      .prepare(
        `INSERT INTO poi_usage_logs (id, user_id, source_type, source_id, report_hash, file_count, credits_used, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
      )
      .bind(generateId('poi'), userId, chargedSourceType, chargedSourceId, reportHash, fileCount, now)
      .run();

    const snapshot = await buildUserSnapshot(db, userId, getOrigin(c.req.raw), c.env, now);
    return c.json({
      ok: true,
      charged: true,
      deduplicated: false,
      sourceType: chargedSourceType,
      sourceId: chargedSourceId,
      snapshot,
    });
  });

  // 10. 邀请奖励
  app.post('/api/v1/referrals/bind', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as { inviteCode?: string };
    const result = await bindReferralInternal(c.env.DB, c.env, {
      inviteeUserId: userId,
      inviteCode: String(body.inviteCode || ''),
      now: Date.now(),
    });

    if (!result.ok) {
      return c.json({ ok: false, error: result.error }, 400);
    }

    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env);
    return c.json({
      ok: true,
      inviterPoints: result.inviterPoints,
      inviteePoints: result.inviteePoints,
      snapshot,
    });
  });

  app.get('/api/v1/referrals/summary', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const user = await c.env.DB.prepare('SELECT invite_code, invited_by FROM users WHERE id = ?')
      .bind(userId)
      .first<{ invite_code: string; invited_by: string | null }>();
    if (!user) return c.json({ ok: false, error: '用户不存在' }, 404);

    const { results } = await c.env.DB.prepare(
      `SELECT r.invitee_user_id, r.inviter_points, r.created_at, u.display_name
       FROM referral_rewards r
       JOIN users u ON u.id = r.invitee_user_id
       WHERE r.inviter_user_id = ?
       ORDER BY r.created_at DESC
       LIMIT 50`
    )
      .bind(userId)
      .all<Record<string, unknown>>();

    const rewardCfg = getReferralPoints(c.env);
    return c.json({
      ok: true,
      inviteCode: user.invite_code,
      invitedBy: user.invited_by,
      rewardConfig: rewardCfg,
      records: (results || []).map((r) => ({
        inviteeUserId: String(r.invitee_user_id),
        displayName: String(r.display_name || ''),
        pointsEarned: Number(r.inviter_points || 0),
        createdAt: Number(r.created_at || 0),
      })),
    });
  });

  // 11. 管理员接口（发卡密 / 手动发分）
  app.post('/api/v1/admin/cards/generate', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      points?: number;
      count?: number;
      batchNo?: string;
      expiresInDays?: number;
    };
    const points = Math.floor(Number(body.points || 0));
    const count = Math.min(200, Math.max(1, Math.floor(Number(body.count || 1))));
    if (points <= 0) return c.json({ ok: false, error: 'points 必须大于 0' }, 400);

    const now = Date.now();
    const batchNo = String(body.batchNo || `B${new Date(now).toISOString().slice(0, 10).replace(/-/g, '')}`);
    const expiresAt = body.expiresInDays && Number(body.expiresInDays) > 0 ? now + Number(body.expiresInDays) * DAY_MS : null;

    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
      const code = generateReadableCode('WS', [4, 4, 4]);
      await c.env.DB.prepare(
        `INSERT INTO recharge_cards (code, points, batch_no, status, expires_at, created_at)
         VALUES (?, ?, ?, 'unused', ?, ?)`
      )
        .bind(code, points, batchNo, expiresAt, now)
        .run();
      codes.push(code);
    }

    return c.json({ ok: true, batchNo, points, count: codes.length, codes }, 201);
  });

  app.post('/api/v1/admin/points/grant', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      agentCode?: string;
      delta?: number;
      remark?: string;
    };
    const agentCode = normalizeAgentCode(body.agentCode || '');
    const delta = Math.floor(Number(body.delta || 0));
    if (!agentCode || delta === 0) {
      return c.json({ ok: false, error: '需要有效 agentCode 与非零 delta' }, 400);
    }

    const exists = await c.env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(agentCode).first();
    if (!exists) return c.json({ ok: false, error: '目标工号尚未注册' }, 404);

    if (delta > 0) {
      const balanceAfter = await grantPointsAtomic(c.env.DB, {
        userId: agentCode,
        delta,
        bizType: 'admin_grant',
        remark: String(body.remark || '管理员后台发分'),
      });
      return c.json({ ok: true, agentCode, delta, balanceAfter });
    }

    const res = await deductPointsAtomic(c.env.DB, {
      userId: agentCode,
      cost: Math.abs(delta),
      bizType: 'admin_adjust',
      remark: String(body.remark || '管理员后台扣分'),
    });
    if (!res.ok) {
      return c.json({ ok: false, error: `余额不足，当前余额 ${res.balanceAfter}` }, 400);
    }
    return c.json({ ok: true, agentCode, delta, balanceAfter: res.balanceAfter });
  });

  return app;
}
