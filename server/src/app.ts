import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';
import {
  type AppEnv,
  CYCLE_DAYS_MS,
  DAILY_CHECKIN_BASE_POINTS,
  DAY_MS,
  activateSubscriptionRecord,
  bindReferralInternal,
  buildMediaUrl,
  buildUserSnapshot,
  calculateProUpgradeQuote,
  claimUserActivity,
  createReviewPackRecord,
  creditPaymentOrderAtomic,
  deductPointsAtomic,
  getCheckinStatus,
  getFreePoiCredits,
  getReferralRewardSplit,
  getShanghaiDateStr,
  getTrialDays,
  getUserActivities,
  grantPointsAtomic,
  isValidAgentCode,
  normalizeAgentCode,
  refreshActiveSubscriptionCycle,
  tryUnlockReferralActivationBonus,
} from './lib/accountService.ts';
import { generateId, generateReadableCode, randomHex, sha256Hex, timingSafeEqualStr } from './lib/crypto.ts';
import {
  createNativePayOrder,
  decryptWechatPayResource,
  isWechatPayConfigured,
  queryWechatPayOrder,
} from './lib/wechatPay.ts';
import {
  mapAppleProductToCatalogCode,
  verifyAppleStoreKitJws,
} from './lib/appleIap.ts';
import { renderAdminPageHtml } from './adminHtml.ts';
import { renderHomePageHtml } from './homeHtml.ts';
import { renderPrivacyPageHtml } from './privacyHtml.ts';
import { renderTermsPageHtml } from './termsHtml.ts';
import { renderStrategiesPageHtml } from './strategiesHtml.ts';
import {
  analyzeCustomerProfile,
  checkAiAccess,
  closeStrategyPr,
  createSharedStrategy,
  deleteAiProduct,
  deleteAiStrategyRule,
  deleteSharedStrategy,
  forkSharedStrategy,
  getAiSettings,
  getSharedStrategyByCode,
  incrementSharedStrategyUse,
  listAiProducts,
  listAiStrategyRules,
  listMyStrategyPrs,
  listSharedStrategies,
  listUserStarredStrategyIds,
  mergeStrategyPr,
  optimizeRequirementDescription,
  parseStrategyNarrative,
  seedInitialAiProducts,
  submitStrategyPr,
  testLlmConnection,
  toggleStrategyStar,
  toPublicAdminSettings,
  transcribeAudioWithAsr,
  updateAiSettings,
  updateSharedStrategy,
  upsertAiProduct,
  upsertAiStrategyRule,
  type ClientStrategyRuleInput,
} from './lib/aiAdvisorService.ts';

type Variables = {
  userId: string;
};

const MAX_MEDIA_BYTES = 512 * 1024;
const SESSION_TTL_MS = 90 * DAY_MS;
const IPAD_OTA_GITHUB_RAW_BASE = 'https://raw.githubusercontent.com/alili/WonderSIS/main';

function sanitizeOtaAssetPath(rawPath: string): string | null {
  let decoded = '';
  try {
    decoded = decodeURIComponent(rawPath || '').replace(/^\/+/, '');
  } catch {
    return null;
  }
  if (!decoded || decoded.includes('..') || decoded.includes('\\') || decoded.includes('\0')) {
    return null;
  }
  if (!decoded.startsWith('src/') && !decoded.startsWith('icons/')) {
    return null;
  }
  return decoded;
}

function otaAssetContentType(assetPath: string): string {
  const lower = assetPath.toLowerCase();
  if (lower.endsWith('.html')) return 'text/html; charset=utf-8';
  if (lower.endsWith('.js') || lower.endsWith('.mjs')) return 'application/javascript; charset=utf-8';
  if (lower.endsWith('.css')) return 'text/css; charset=utf-8';
  if (lower.endsWith('.json')) return 'application/json; charset=utf-8';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'application/octet-stream';
}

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

  // 首页与隐私政策
  app.get('/', (c) => {
    return c.html(renderHomePageHtml(), 200, {
      'Cache-Control': 'public, max-age=300',
    });
  });

  app.get('/strategies', (c) => {
    return c.html(renderStrategiesPageHtml(), 200, {
      'Cache-Control': 'public, max-age=60',
    });
  });

  app.get('/privacy', (c) => {
    return c.html(renderPrivacyPageHtml(), 200, {
      'Cache-Control': 'public, max-age=300',
    });
  });

  app.get('/privacy.html', (c) => {
    return c.html(renderPrivacyPageHtml(), 200, {
      'Cache-Control': 'public, max-age=300',
    });
  });

  app.get('/terms', (c) => {
    return c.html(renderTermsPageHtml(), 200, {
      'Cache-Control': 'public, max-age=300',
    });
  });

  app.get('/terms.html', (c) => {
    return c.html(renderTermsPageHtml(), 200, {
      'Cache-Control': 'public, max-age=300',
    });
  });

  app.get('/api/v1/health', (c) => {
    return c.json({
      ok: true,
      service: 'wondersis-api',
      wechatPayConfigured: isWechatPayConfigured(c.env),
      timestamp: Date.now(),
    });
  });

  // iPad 独立版在线更新清单（优先 R2 覆盖，默认回源 GitHub main）
  app.get('/api/v1/app/ipad/manifest', async (c) => {
    const force = c.req.query('force') === '1';
    const r2Key = 'ota/ipad/manifest.json';
    let rawJsonText: string | null = null;
    let source = 'github';

    if (c.env.ASSETS_BUCKET) {
      const r2Obj = await c.env.ASSETS_BUCKET.get(r2Key);
      if (r2Obj?.body) {
        rawJsonText = await new Response(r2Obj.body as BodyInit).text();
        source = 'r2';
      }
    }

    if (!rawJsonText) {
      const upstreamUrl = `${IPAD_OTA_GITHUB_RAW_BASE}/ios-app/ota-manifest.json${force ? `?t=${Date.now()}` : ''}`;
      const fetchOpts: RequestInit & { cf?: Record<string, unknown> } = {
        headers: { 'User-Agent': 'WonderSIS-OTA-Worker/1.0' },
        cf: { cacheTtl: force ? 0 : 60, cacheEverything: !force },
      };
      const upstreamRes = await fetch(upstreamUrl, fetchOpts);
      if (!upstreamRes.ok) {
        return c.json({ ok: false, error: `获取更新清单失败 (${upstreamRes.status})` }, 502);
      }
      rawJsonText = await upstreamRes.text();
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawJsonText) as Record<string, unknown>;
    } catch {
      return c.json({ ok: false, error: '更新清单格式无效' }, 502);
    }

    const origin = getOrigin(c.req.raw);
    return c.json(
      {
        ok: true,
        source,
        ...parsed,
        assetBaseUrl: origin ? `${origin}/api/v1/app/ipad/asset` : '/api/v1/app/ipad/asset',
      },
      200,
      {
        'Cache-Control': force ? 'no-store' : 'public, max-age=60',
      }
    );
  });

  // iPad 独立版在线更新资源文件代理（带路径白名单与缓存）
  app.get('/api/v1/app/ipad/asset/*', async (c) => {
    const prefix = '/api/v1/app/ipad/asset/';
    const rawRel = c.req.path.startsWith(prefix) ? c.req.path.slice(prefix.length) : '';
    const relPath = sanitizeOtaAssetPath(rawRel);
    if (!relPath) {
      return c.json({ ok: false, error: '无效的资源路径' }, 400);
    }

    const versionTag = String(c.req.query('v') || '').trim();
    const contentType = otaAssetContentType(relPath);
    const cacheHeader = versionTag ? 'public, max-age=31536000, immutable' : 'public, max-age=300';

    if (c.env.ASSETS_BUCKET) {
      const r2Obj = await c.env.ASSETS_BUCKET.get(`ota/ipad/files/${relPath}`);
      if (r2Obj?.body) {
        return new Response(r2Obj.body as BodyInit, {
          status: 200,
          headers: {
            'Content-Type': r2Obj.httpMetadata?.contentType || contentType,
            'Cache-Control': cacheHeader,
          },
        });
      }
    }

    const upstreamUrl = `${IPAD_OTA_GITHUB_RAW_BASE}/${relPath}`;
    const upstreamRes = await fetch(upstreamUrl, {
      headers: { 'User-Agent': 'WonderSIS-OTA-Worker/1.0' },
      cf: { cacheTtl: versionTag ? 86400 : 300, cacheEverything: true },
    } as RequestInit);

    if (!upstreamRes.ok) {
      return c.json({ ok: false, error: `资源不存在 (${upstreamRes.status})` }, upstreamRes.status === 404 ? 404 : 502);
    }

    return new Response(upstreamRes.body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': cacheHeader,
      },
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
      const inviteCode = agentCode;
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
    // 清理该工号下已过期会话；同设备重新登录时替换该设备的旧会话，不同设备保留各自独立会话
    await db
      .prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?')
      .bind(agentCode, now)
      .run();
    if (deviceId) {
      await db
        .prepare('DELETE FROM sessions WHERE user_id = ? AND device_id = ?')
        .bind(agentCode, deviceId)
        .run();
    }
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

    const referral = getReferralRewardSplit(c.env);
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

  // 5. 微信支付 API v3（支持积分充值、订阅直付、补充包直付；不支持混合支付）
  app.post('/api/v1/pay/wechat/create', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      packageId?: string;
      label?: string;
      perMemberLimit?: number | null;
    };
    const packageId = String(body.packageId || '').trim();
    if (!packageId) return c.json({ ok: false, error: '请选择充值档位或商品' }, 400);

    const pkg = await c.env.DB.prepare(
      `SELECT code, category, name, tier, amount_fen, points_price, points_grant, bonus_points
       FROM pricing_catalog
       WHERE code = ? AND category IN ('recharge', 'subscription', 'pack') AND active = 1`
    )
      .bind(packageId)
      .first<{
        code: string;
        category: string;
        name: string;
        tier: string;
        amount_fen: number;
        points_price: number;
        points_grant: number;
        bonus_points: number;
      }>();

    if (!pkg) {
      return c.json({ ok: false, error: '无效的商品或充值档位' }, 400);
    }

    const now = Date.now();
    const isRecharge = pkg.category === 'recharge';
    let amountFen = Number(pkg.amount_fen || 0);
    let upgradeQuote: Awaited<ReturnType<typeof calculateProUpgradeQuote>> | null = null;
    if (pkg.category === 'subscription' && pkg.tier === 'pro' && amountFen > 0) {
      upgradeQuote = await calculateProUpgradeQuote(
        c.env.DB,
        userId,
        {
          code: pkg.code,
          tier: pkg.tier,
          amount_fen: amountFen,
          points_price: Number(pkg.points_price || 0),
        },
        now
      );
      if (upgradeQuote.isCashUpgrade) {
        amountFen = upgradeQuote.finalAmountFen;
      }
    }
    const pointsToGrant = isRecharge ? Number(pkg.points_grant || 0) : 0;
    const bonusPoints = isRecharge ? Number(pkg.bonus_points || 0) : 0;

    if (amountFen <= 0) {
      return c.json({ ok: false, code: 'POINTS_ONLY_ITEM', error: '该商品仅限积分兑换，不支持微信直付' }, 400);
    }
    if (isRecharge && pointsToGrant <= 0) {
      return c.json({ ok: false, error: '无效的商品金额配置' }, 400);
    }

    const metaJson =
      upgradeQuote && upgradeQuote.isCashUpgrade
        ? JSON.stringify({
            isUpgrade: true,
            upgradedFromSubIds: upgradeQuote.cashSubIds,
            discountFen: upgradeQuote.discountFen,
            originalAmountFen: upgradeQuote.originalAmountFen,
            remainingDays: upgradeQuote.remainingDays,
          })
        : pkg.category === 'pack' && (body.label || body.perMemberLimit !== undefined)
          ? JSON.stringify({
              label: String(body.label || '').trim().slice(0, 60),
              perMemberLimit:
                body.perMemberLimit !== null && body.perMemberLimit !== undefined && Number(body.perMemberLimit) > 0
                  ? Math.floor(Number(body.perMemberLimit))
                  : null,
            })
          : '';

    const outTradeNo = `ws_${now}_${randomHex(4)}`;
    const origin = getOrigin(c.req.raw);

    let mode: 'wechat_v3' | 'sandbox' = 'sandbox';
    let codeUrl = `weixin://wxpay/bizpayurl?pr=WONDERSIS_SANDBOX_${outTradeNo}`;

    if (isWechatPayConfigured(c.env)) {
      const notifyUrl = (c.env.WECHAT_PAY_NOTIFY_URL || `${origin}/api/v1/pay/wechat/notify`).trim();
      const nativeRes = await createNativePayOrder(c.env, {
        outTradeNo,
        description: `WonderSIS - ${pkg.name}`,
        amountFen,
        notifyUrl,
      });
      codeUrl = nativeRes.codeUrl;
      mode = 'wechat_v3';
    }

    await c.env.DB.prepare(
      `INSERT INTO payment_orders (
         out_trade_no, user_id, package_id, provider, amount_fen, points_to_grant, bonus_points,
         status, code_url, transaction_id, meta_json, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, '', ?, ?, ?)`
    )
      .bind(
        outTradeNo,
        userId,
        pkg.code,
        mode,
        amountFen,
        pointsToGrant,
        bonusPoints,
        codeUrl,
        metaJson,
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
        packageCategory: pkg.category,
        packageName: pkg.name,
        amountFen,
        points: pointsToGrant,
        bonusPoints,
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

  // 5b. Apple IAP StoreKit 2 验签与发奖（支持订阅、补充包、积分充值）
  async function settleAppleIapTransaction(
    c: { env: AppEnv; req: { raw: Request } },
    userId: string,
    input: {
      packageId?: string;
      productId?: string;
      transactionId?: string;
      originalTransactionId?: string;
      jwsRepresentation?: string;
      environment?: string;
    }
  ): Promise<{ ok: boolean; statusCode: number; error?: string; creditedNow?: boolean; outTradeNo?: string; packageId?: string }> {
    const jws = String(input.jwsRepresentation || '').trim();
    const allowXcodeEnv = (c.env as unknown as Record<string, string>).APPLE_IAP_ALLOW_XCODE !== '0';

    let verifiedTxId = String(input.transactionId || '').trim();
    let verifiedProductId = String(input.productId || '').trim();
    let verifiedEnv = String(input.environment || 'Production');
    let purchaseMs = Date.now();

    if (jws) {
      const verifyRes = await verifyAppleStoreKitJws(jws, { allowXcodeEnv });
      if (!verifyRes.valid || !verifyRes.payload) {
        return { ok: false, statusCode: 400, error: verifyRes.error || 'Apple 内购凭证校验失败' };
      }
      verifiedTxId = String(verifyRes.payload.transactionId);
      verifiedProductId = String(verifyRes.payload.productId);
      verifiedEnv = String(verifyRes.payload.environment || verifiedEnv);
      if (verifyRes.payload.purchaseDate) {
        purchaseMs = Number(verifyRes.payload.purchaseDate);
      }
    } else if ((c.env as unknown as Record<string, string>).APPLE_IAP_ALLOW_SANDBOX === '1' && verifiedTxId) {
      verifiedEnv = 'Sandbox';
    } else {
      return { ok: false, statusCode: 400, error: '缺少 Apple StoreKit 2 交易凭证 (jwsRepresentation)' };
    }

    const catalogCode = String(input.packageId || '').trim() || mapAppleProductToCatalogCode(verifiedProductId);
    if (!catalogCode) {
      return { ok: false, statusCode: 400, error: '无法识别的商品编码' };
    }

    const pkg = await c.env.DB.prepare(
      `SELECT code, category, name, amount_fen, points_grant, bonus_points
       FROM pricing_catalog
       WHERE code = ? AND category IN ('recharge', 'subscription', 'pack') AND active = 1`
    )
      .bind(catalogCode)
      .first<{
        code: string;
        category: string;
        name: string;
        amount_fen: number;
        points_grant: number;
        bonus_points: number;
      }>();

    if (!pkg) {
      return { ok: false, statusCode: 400, error: `未知的商品编码：${catalogCode}` };
    }

    // 按 transactionId 全局幂等防重（同一笔 Apple 交易只能兑换一次）
    const existingByTx = await c.env.DB.prepare(
      `SELECT out_trade_no, user_id, status FROM payment_orders
       WHERE provider = 'apple_iap' AND transaction_id = ? LIMIT 1`
    )
      .bind(verifiedTxId)
      .first<{ out_trade_no: string; user_id: string; status: string }>();

    if (existingByTx) {
      if (existingByTx.user_id !== userId) {
        return { ok: false, statusCode: 409, error: '该 Apple 交易已被其他工号绑定核销' };
      }
      if (existingByTx.status === 'paid') {
        return { ok: true, statusCode: 200, creditedNow: false, outTradeNo: existingByTx.out_trade_no, packageId: pkg.code };
      }
    }

    const now = Date.now();
    const outTradeNo = existingByTx ? existingByTx.out_trade_no : `iap_${verifiedTxId}`;
    const isRecharge = pkg.category === 'recharge';
    const amountFen = Number(pkg.amount_fen || 0);
    const pointsToGrant = isRecharge ? Number(pkg.points_grant || 0) : 0;
    const bonusPoints = isRecharge ? Number(pkg.bonus_points || 0) : 0;

    if (!existingByTx) {
      const metaJson = JSON.stringify({
        productId: verifiedProductId || `com.alili.WonderSISApp.${pkg.code}`,
        originalTransactionId: String(input.originalTransactionId || verifiedTxId),
        environment: verifiedEnv,
      });
      await c.env.DB.prepare(
        `INSERT INTO payment_orders (
           out_trade_no, user_id, package_id, provider, amount_fen, points_to_grant, bonus_points,
           status, code_url, transaction_id, meta_json, created_at, updated_at
         ) VALUES (?, ?, ?, 'apple_iap', ?, ?, ?, 'pending', '', ?, ?, ?, ?)`
      )
        .bind(
          outTradeNo,
          userId,
          pkg.code,
          amountFen,
          pointsToGrant,
          bonusPoints,
          verifiedTxId,
          metaJson,
          now,
          now
        )
        .run();
    }

    const credited = await creditPaymentOrderAtomic(c.env.DB, {
      outTradeNo,
      transactionId: verifiedTxId,
      paidAtMs: purchaseMs || now,
    });

    return {
      ok: true,
      statusCode: 200,
      creditedNow: credited.creditedNow,
      outTradeNo,
      packageId: pkg.code,
    };
  }

  app.post('/api/v1/pay/apple/verify', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      packageId?: string;
      productId?: string;
      transactionId?: string;
      originalTransactionId?: string;
      jwsRepresentation?: string;
      environment?: string;
    };

    const res = await settleAppleIapTransaction(c, userId, body);
    if (!res.ok) {
      return c.json({ ok: false, error: res.error || 'Apple 内购验证失败' }, res.statusCode as 400);
    }

    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env);
    return c.json({
      ok: true,
      creditedNow: Boolean(res.creditedNow),
      outTradeNo: res.outTradeNo,
      packageId: res.packageId,
      snapshot,
    });
  });

  app.post('/api/v1/pay/apple/restore', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      transactions?: Array<{
        packageId?: string;
        productId?: string;
        transactionId?: string;
        originalTransactionId?: string;
        jwsRepresentation?: string;
        environment?: string;
      }>;
    };

    const list = Array.isArray(body.transactions) ? body.transactions : [];
    let restoredCount = 0;
    for (const item of list.slice(0, 30)) {
      const r = await settleAppleIapTransaction(c, userId, item);
      if (r.ok && r.creditedNow) restoredCount += 1;
    }

    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env);
    return c.json({
      ok: true,
      restoredCount,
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

  // 6. 卡密兑换、每日签到与积分流水
  app.post('/api/v1/points/checkin', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as { source?: string };
    if (String(body.source || '').trim() !== 'proposal_generated') {
      return c.json({ ok: false, code: 'PROPOSAL_REQUIRED', error: '请通过生成建议书完成今日打卡' }, 400);
    }

    const now = Date.now();
    const status = await getCheckinStatus(c.env.DB, userId, now);
    if (status.checkedInToday) {
      return c.json({ ok: false, code: 'ALREADY_CHECKED_IN', error: '今日已完成生成建议书打卡，明天再来吧' }, 409);
    }

    const pointsAdded = status.rewardPoints;
    const newStreakDays = status.streakDays + 1;
    const isStreakBonus = pointsAdded > DAILY_CHECKIN_BASE_POINTS;
    const ins = await c.env.DB.prepare(
      `INSERT OR IGNORE INTO daily_checkins (user_id, checkin_date, points_earned, created_at)
       VALUES (?, ?, ?, ?)`
    )
      .bind(userId, status.todayDate, pointsAdded, now)
      .run();

    if (!ins.meta || ins.meta.changes !== 1) {
      return c.json({ ok: false, code: 'ALREADY_CHECKED_IN', error: '今日已完成生成建议书打卡，明天再来吧' }, 409);
    }

    await grantPointsAtomic(c.env.DB, {
      userId,
      delta: pointsAdded,
      bizType: 'daily_checkin',
      refId: status.todayDate,
      remark: isStreakBonus
        ? `连续 ${newStreakDays} 天生成建议书打卡奖励 (${status.todayDate})`
        : `生成建议书打卡 (${status.todayDate})`,
      now,
    });

    const referralActivation = await tryUnlockReferralActivationBonus(c.env.DB, userId, 'daily_checkin', now);
    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now);
    return c.json({
      ok: true,
      pointsAdded,
      streakDays: newStreakDays,
      isStreakBonus,
      checkinDate: status.todayDate,
      referralActivation,
      snapshot,
    });
  });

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

  // 删除当前账号及所有关联云端数据（符合 App Store 5.1.1(v) 要求）
  async function handleDeleteAccount(c: Context<{ Bindings: AppEnv; Variables: Variables }>) {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const userRow = await c.env.DB.prepare(
      'SELECT id, avatar_key, qrcode_key FROM users WHERE id = ?'
    )
      .bind(userId)
      .first<{ id: string; avatar_key: string; qrcode_key: string }>();

    if (!userRow) {
      return c.json({ ok: true, deleted: false });
    }

    if (c.env.ASSETS_BUCKET) {
      if (userRow.avatar_key) {
        try { await c.env.ASSETS_BUCKET.delete(userRow.avatar_key); } catch {}
      }
      if (userRow.qrcode_key) {
        try { await c.env.ASSETS_BUCKET.delete(userRow.qrcode_key); } catch {}
      }
    }

    await c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId).run();
    await c.env.DB.prepare('DELETE FROM user_activity_claims WHERE user_id = ?').bind(userId).run();
    await c.env.DB.prepare('DELETE FROM daily_checkins WHERE user_id = ?').bind(userId).run();
    await c.env.DB.prepare('DELETE FROM poi_usage_logs WHERE user_id = ?').bind(userId).run();
    await c.env.DB.prepare('DELETE FROM review_pack_members WHERE user_id = ?').bind(userId).run();
    await c.env.DB.prepare(
      'DELETE FROM review_pack_members WHERE pack_id IN (SELECT id FROM review_packs WHERE owner_user_id = ?)'
    ).bind(userId).run();
    await c.env.DB.prepare('DELETE FROM review_packs WHERE owner_user_id = ?').bind(userId).run();
    await c.env.DB.prepare('DELETE FROM subscriptions WHERE user_id = ?').bind(userId).run();
    await c.env.DB.prepare('DELETE FROM points_ledger WHERE user_id = ?').bind(userId).run();
    await c.env.DB.prepare('DELETE FROM payment_orders WHERE user_id = ?').bind(userId).run();
    await c.env.DB.prepare('DELETE FROM referral_rewards WHERE inviter_user_id = ? OR invitee_user_id = ?').bind(userId, userId).run();
    await c.env.DB.prepare('UPDATE recharge_cards SET redeemed_by = NULL WHERE redeemed_by = ?').bind(userId).run();
    await c.env.DB.prepare('UPDATE users SET invited_by = NULL WHERE invited_by = ?').bind(userId).run();
    await c.env.DB.prepare('DELETE FROM users WHERE id = ?').bind(userId).run();

    return c.json({ ok: true, deleted: true });
  }

  app.delete('/api/v1/account', handleDeleteAccount);
  app.post('/api/v1/account/delete', handleDeleteAccount);

  app.get('/api/v1/activities', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const summary = await getUserActivities(c.env.DB, userId, Date.now());
    return c.json({ ok: true, ...summary });
  });

  app.post('/api/v1/activities/claim', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as { taskCode?: string };
    const now = Date.now();
    const res = await claimUserActivity(c.env.DB, userId, String(body.taskCode || ''), now);
    if (!res.ok) {
      const status = res.code === 'ALREADY_CLAIMED' ? 409 : 400;
      return c.json({ ok: false, code: res.code, error: res.error }, status);
    }

    const activities = await getUserActivities(c.env.DB, userId, now);
    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now);
    return c.json({
      ok: true,
      taskCode: res.taskCode,
      pointsAdded: res.pointsAdded,
      rewardLabel: res.rewardLabel || '',
      activities,
      snapshot,
    });
  });

  // 6.9 精英会员升销冠会员折算差价报价
  app.get('/api/v1/subscriptions/upgrade-quote', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const planCode = String(c.req.query('planCode') || '').trim();
    if (!planCode) return c.json({ ok: false, error: '请指定目标订阅方案' }, 400);

    const plan = await c.env.DB.prepare(
      `SELECT code, tier, amount_fen, points_price
       FROM pricing_catalog
       WHERE code = ? AND category = 'subscription' AND active = 1`
    )
      .bind(planCode)
      .first<{
        code: string;
        tier: string;
        amount_fen: number;
        points_price: number;
      }>();

    if (!plan) return c.json({ ok: false, error: '无效的订阅方案' }, 400);

    const now = Date.now();
    await refreshActiveSubscriptionCycle(c.env.DB, userId, now);
    const quote = await calculateProUpgradeQuote(c.env.DB, userId, plan, now);
    return c.json({ ok: true, quote });
  });

  // 7. 订阅购买与续费
  app.post('/api/v1/subscriptions/purchase', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as { planCode?: string };
    const planCode = String(body.planCode || '').trim();
    if (!planCode) return c.json({ ok: false, error: '请选择订阅方案' }, 400);

    const plan = await c.env.DB.prepare(
      `SELECT code, name, amount_fen, points_price, duration_days, poi_credits, tier
       FROM pricing_catalog
       WHERE code = ? AND category = 'subscription' AND active = 1`
    )
      .bind(planCode)
      .first<{
        code: string;
        name: string;
        amount_fen: number;
        points_price: number;
        duration_days: number;
        poi_credits: number;
        tier: string;
      }>();

    if (!plan) return c.json({ ok: false, error: '无效的订阅方案' }, 400);

    const now = Date.now();
    await refreshActiveSubscriptionCycle(c.env.DB, userId, now);

    const quote =
      plan.tier === 'pro'
        ? await calculateProUpgradeQuote(c.env.DB, userId, plan, now)
        : null;
    const isPointsUpgrade = Boolean(quote && quote.isPointsUpgrade);
    const cost = isPointsUpgrade && quote ? quote.finalPointsPrice : Number(plan.points_price || 0);
    const remark =
      isPointsUpgrade && quote
        ? `差价升级 ${plan.name}（抵扣精英 ${quote.discountPoints} 积分）`
        : `开通 ${plan.name}`;
    const subId = generateId('sub');
    const deduct = await deductPointsAtomic(c.env.DB, {
      userId,
      cost,
      bizType: 'sub_purchase',
      refId: subId,
      remark,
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

    await activateSubscriptionRecord(c.env.DB, {
      userId,
      planCode: plan.code,
      tier: plan.tier,
      durationDays: Number(plan.duration_days),
      poiCredits: Number(plan.poi_credits || 0),
      pointsCost: cost,
      subId,
      upgradedFromSubIds: isPointsUpgrade && quote ? quote.pointsSubIds : undefined,
      now,
    });

    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now);
    return c.json({ ok: true, subscriptionId: subId, upgraded: isPointsUpgrade, pointsCharged: cost, snapshot }, 201);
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

    const pack = await createReviewPackRecord(c.env.DB, {
      userId,
      packCode: packDef.code,
      packName: packDef.name,
      label: body.label,
      perMemberLimit: body.perMemberLimit,
      credits: Number(packDef.poi_credits || 0),
      pointsCost: cost,
      packId,
      now,
    });

    const snapshot = await buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now);
    return c.json(
      {
        ok: true,
        pack,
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
           WHERE user_id = ? AND tier = 'pro' AND status = 'active' AND started_at <= ? AND expires_at > ? AND cycle_poi_remaining >= 1
           ORDER BY expires_at ASC LIMIT 1`
        )
        .bind(userId, now, now)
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
          error: '保单检视可用次数不足，请购买补充包、升级销冠会员或登记团队共享券码',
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

    const referralActivation = await tryUnlockReferralActivationBonus(db, userId, 'poi_consume', now);
    const snapshot = await buildUserSnapshot(db, userId, getOrigin(c.req.raw), c.env, now);
    return c.json({
      ok: true,
      charged: true,
      deduplicated: false,
      sourceType: chargedSourceType,
      sourceId: chargedSourceId,
      referralActivation,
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
      pendingActivationPoints: result.pendingActivationPoints || 0,
      activated: Boolean(result.activated),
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
      `SELECT r.invitee_user_id, r.inviter_points, r.activation_inviter_points, r.activated_at, r.activation_trigger, r.created_at, u.display_name
       FROM referral_rewards r
       JOIN users u ON u.id = r.invitee_user_id
       WHERE r.inviter_user_id = ?
       ORDER BY r.created_at DESC
       LIMIT 50`
    )
      .bind(userId)
      .all<Record<string, unknown>>();

    const rewardCfg = getReferralRewardSplit(c.env);
    return c.json({
      ok: true,
      inviteCode: userId,
      invitedBy: user.invited_by,
      rewardConfig: rewardCfg,
      records: (results || []).map((r) => {
        const pendingActivationPoints = r.activated_at ? 0 : Math.max(0, Number(r.activation_inviter_points || 0));
        return {
          inviteeUserId: String(r.invitee_user_id),
          displayName: String(r.display_name || ''),
          pointsEarned: Number(r.inviter_points || 0),
          activated: Boolean(r.activated_at) || pendingActivationPoints === 0,
          pendingActivationPoints,
          activationTrigger: String(r.activation_trigger || ''),
          createdAt: Number(r.created_at || 0),
        };
      }),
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

  // 12. 线上运营管理后台页面与查询运维接口
  app.get('/admin', (c) => {
    return c.html(renderAdminPageHtml(), 200, { 'Cache-Control': 'no-store' });
  });
  app.get('/admin/', (c) => {
    return c.html(renderAdminPageHtml(), 200, { 'Cache-Control': 'no-store' });
  });

  app.get('/api/v1/admin/overview', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);

    const db = c.env.DB;
    const now = Date.now();
    const sevenDaysAgo = now - 7 * DAY_MS;
    const fourteenDaysAgo = now - 13 * DAY_MS;

    const userStats = await db
      .prepare(
        `SELECT
           COUNT(*) AS total_users,
           SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS new_users_7d
         FROM users`
      )
      .bind(sevenDaysAgo)
      .first<{ total_users: number; new_users_7d: number }>();

    const activeStats = await db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM (
           SELECT user_id FROM sessions WHERE last_seen_at >= ?
           UNION
           SELECT user_id FROM poi_usage_logs WHERE created_at >= ?
         )`
      )
      .bind(sevenDaysAgo, sevenDaysAgo)
      .first<{ cnt: number }>();

    const orderStats = await db
      .prepare(
        `SELECT
           SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) AS paid_count,
           SUM(CASE WHEN status != 'paid' THEN 1 ELSE 0 END) AS pending_count,
           COALESCE(SUM(CASE WHEN status = 'paid' THEN amount_fen ELSE 0 END), 0) AS total_revenue_fen,
           COALESCE(SUM(CASE WHEN status = 'paid' AND COALESCE(paid_at, created_at) >= ? THEN amount_fen ELSE 0 END), 0) AS revenue_7d_fen
         FROM payment_orders`
      )
      .bind(sevenDaysAgo)
      .first<{ paid_count: number; pending_count: number; total_revenue_fen: number; revenue_7d_fen: number }>();

    const subStats = await db
      .prepare(
        `SELECT
           COUNT(DISTINCT user_id) AS active_subs,
           COUNT(DISTINCT CASE WHEN tier = 'basic' THEN user_id END) AS active_basic,
           COUNT(DISTINCT CASE WHEN tier = 'pro' THEN user_id END) AS active_pro
         FROM subscriptions
         WHERE status = 'active' AND expires_at > ?`
      )
      .bind(now)
      .first<{ active_subs: number; active_basic: number; active_pro: number }>();

    const usageStats = await db
      .prepare(
        `SELECT
           COUNT(*) AS total_usages,
           SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS usages_7d
         FROM poi_usage_logs`
      )
      .bind(sevenDaysAgo)
      .first<{ total_usages: number; usages_7d: number }>();

    const packStats = await db
      .prepare(`SELECT COUNT(*) AS cnt FROM review_packs WHERE status = 'active' AND remaining_credits > 0`)
      .first<{ cnt: number }>();

    const cardStats = await db
      .prepare(`SELECT COUNT(*) AS cnt FROM recharge_cards WHERE status = 'unused'`)
      .first<{ cnt: number }>();

    const dailyMap: Record<string, { date: string; newUsers: number; revenueFen: number; poiUsages: number }> = {};
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now - i * DAY_MS).toISOString().slice(0, 10);
      dailyMap[d] = { date: d, newUsers: 0, revenueFen: 0, poiUsages: 0 };
    }

    const recentUsersRows = await db
      .prepare('SELECT created_at FROM users WHERE created_at >= ?')
      .bind(fourteenDaysAgo)
      .all<{ created_at: number }>();
    for (const r of recentUsersRows.results || []) {
      const k = new Date(Number(r.created_at)).toISOString().slice(0, 10);
      if (dailyMap[k]) dailyMap[k].newUsers += 1;
    }

    const recentPaidRows = await db
      .prepare(`SELECT amount_fen, COALESCE(paid_at, created_at) AS ts FROM payment_orders WHERE status = 'paid' AND COALESCE(paid_at, created_at) >= ?`)
      .bind(fourteenDaysAgo)
      .all<{ amount_fen: number; ts: number }>();
    for (const r of recentPaidRows.results || []) {
      const k = new Date(Number(r.ts)).toISOString().slice(0, 10);
      if (dailyMap[k]) dailyMap[k].revenueFen += Number(r.amount_fen || 0);
    }

    const recentUsageRows = await db
      .prepare('SELECT created_at FROM poi_usage_logs WHERE created_at >= ?')
      .bind(fourteenDaysAgo)
      .all<{ created_at: number }>();
    for (const r of recentUsageRows.results || []) {
      const k = new Date(Number(r.created_at)).toISOString().slice(0, 10);
      if (dailyMap[k]) dailyMap[k].poiUsages += 1;
    }

    const recentOrders = await db
      .prepare(
        `SELECT o.out_trade_no, o.user_id, o.package_id, o.amount_fen, o.status, o.created_at, u.display_name
         FROM payment_orders o
         LEFT JOIN users u ON u.id = o.user_id
         ORDER BY o.created_at DESC
         LIMIT 8`
      )
      .all<Record<string, unknown>>();

    const recentUsages = await db
      .prepare(
        `SELECT l.user_id, l.source_type, l.file_count, l.created_at, u.display_name
         FROM poi_usage_logs l
         LEFT JOIN users u ON u.id = l.user_id
         ORDER BY l.created_at DESC
         LIMIT 8`
      )
      .all<Record<string, unknown>>();

    return c.json({
      ok: true,
      kpis: {
        totalUsers: Number(userStats?.total_users || 0),
        newUsers7d: Number(userStats?.new_users_7d || 0),
        activeUsers7d: Number(activeStats?.cnt || 0),
        paidOrdersCount: Number(orderStats?.paid_count || 0),
        pendingOrdersCount: Number(orderStats?.pending_count || 0),
        totalRevenueFen: Number(orderStats?.total_revenue_fen || 0),
        revenue7dFen: Number(orderStats?.revenue_7d_fen || 0),
        activeSubscriptionsCount: Number(subStats?.active_subs || 0),
        activeBasicCount: Number(subStats?.active_basic || 0),
        activeProCount: Number(subStats?.active_pro || 0),
        totalPoiUsages: Number(usageStats?.total_usages || 0),
        poiUsages7d: Number(usageStats?.usages_7d || 0),
        activePacksCount: Number(packStats?.cnt || 0),
        unusedCardsCount: Number(cardStats?.cnt || 0),
        wechatPayConfigured: isWechatPayConfigured(c.env),
      },
      dailyTrend: Object.values(dailyMap),
      recentOrders: (recentOrders.results || []).map((r) => ({
        outTradeNo: String(r.out_trade_no),
        userId: String(r.user_id),
        displayName: String(r.display_name || ''),
        packageId: String(r.package_id),
        amountFen: Number(r.amount_fen || 0),
        status: String(r.status),
        createdAt: Number(r.created_at || 0),
      })),
      recentUsages: (recentUsages.results || []).map((r) => ({
        userId: String(r.user_id),
        displayName: String(r.display_name || ''),
        sourceType: String(r.source_type),
        fileCount: Number(r.file_count || 1),
        createdAt: Number(r.created_at || 0),
      })),
    });
  });

  app.get('/api/v1/admin/users', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);

    const db = c.env.DB;
    const now = Date.now();
    const q = String(c.req.query('q') || '').trim().toUpperCase();
    const tierFilter = String(c.req.query('tier') || 'all').trim().toLowerCase();
    const limit = Math.min(200, Math.max(1, Number(c.req.query('limit') || 50)));
    const offset = Math.max(0, Number(c.req.query('offset') || 0));

    const { results } = await db
      .prepare(
        `SELECT
           u.*,
           (SELECT s.tier FROM subscriptions s WHERE s.user_id = u.id AND s.status = 'active' AND s.expires_at > ? ORDER BY CASE s.tier WHEN 'pro' THEN 2 ELSE 1 END DESC, s.expires_at DESC LIMIT 1) AS active_tier,
           (SELECT MAX(s.expires_at) FROM subscriptions s WHERE s.user_id = u.id AND s.status = 'active' AND s.expires_at > ?) AS sub_expires_at,
           (SELECT COALESCE(SUM(s.cycle_poi_remaining), 0) FROM subscriptions s WHERE s.user_id = u.id AND s.status = 'active' AND s.expires_at > ?) AS sub_poi_remaining,
           (SELECT COALESCE(SUM(rp.remaining_credits), 0) FROM review_packs rp WHERE rp.owner_user_id = u.id AND rp.status = 'active') AS own_pack_remaining,
           (SELECT COALESCE(SUM(o.amount_fen), 0) FROM payment_orders o WHERE o.user_id = u.id AND o.status = 'paid') AS total_paid_fen,
           (SELECT COUNT(*) FROM payment_orders o WHERE o.user_id = u.id AND o.status = 'paid') AS paid_order_count,
           (SELECT COUNT(*) FROM poi_usage_logs l WHERE l.user_id = u.id) AS poi_usage_count,
           (SELECT MAX(l.created_at) FROM poi_usage_logs l WHERE l.user_id = u.id) AS last_poi_used_at,
           (SELECT MAX(ss.last_seen_at) FROM sessions ss WHERE ss.user_id = u.id) AS last_seen_at
         FROM users u
         ORDER BY u.created_at DESC`
      )
      .bind(now, now, now)
      .all<Record<string, unknown>>();

    const filtered = (results || []).filter((r) => {
      const code = String(r.id || '').toUpperCase();
      const name = String(r.display_name || '').toUpperCase();
      const title = String(r.title || '').toUpperCase();
      const contact = String(r.contact || '').toUpperCase();
      if (q && code.indexOf(q) === -1 && name.indexOf(q) === -1 && title.indexOf(q) === -1 && contact.indexOf(q) === -1) {
        return false;
      }
      const activeTier = r.active_tier ? String(r.active_tier) : '';
      const trialActive = Number(r.trial_expires_at || 0) > now;
      if (tierFilter === 'pro') return activeTier === 'pro';
      if (tierFilter === 'basic') return activeTier === 'basic';
      if (tierFilter === 'trial') return !activeTier && trialActive;
      if (tierFilter === 'expired') return !activeTier && !trialActive;
      return true;
    });

    const sliced = filtered.slice(offset, offset + limit).map((r) => ({
      agentCode: String(r.id),
      companyCode: String(r.company_code || ''),
      displayName: String(r.display_name || ''),
      title: String(r.title || ''),
      contact: String(r.contact || ''),
      pointsBalance: Number(r.points_balance || 0),
      freePoiRemaining: Number(r.free_poi_remaining || 0),
      trialExpiresAt: Number(r.trial_expires_at || 0),
      subscriptionTier: r.active_tier ? String(r.active_tier) : null,
      subscriptionExpiresAt: Number(r.sub_expires_at || 0),
      subPoiRemaining: Number(r.sub_poi_remaining || 0),
      ownPackRemaining: Number(r.own_pack_remaining || 0),
      totalPaidFen: Number(r.total_paid_fen || 0),
      paidOrderCount: Number(r.paid_order_count || 0),
      poiUsageCount: Number(r.poi_usage_count || 0),
      lastPoiUsedAt: Number(r.last_poi_used_at || 0),
      lastSeenAt: Number(r.last_seen_at || 0),
      invitedBy: r.invited_by ? String(r.invited_by) : null,
      createdAt: Number(r.created_at || 0),
    }));

    return c.json({ ok: true, total: filtered.length, items: sliced });
  });

  app.get('/api/v1/admin/users/:agentCode', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);

    const agentCode = normalizeAgentCode(c.req.param('agentCode') || '');
    if (!agentCode) return c.json({ ok: false, error: '无效工号' }, 400);

    const db = c.env.DB;
    const snapshot = await buildUserSnapshot(db, agentCode, getOrigin(c.req.raw), c.env);
    if (!snapshot) return c.json({ ok: false, error: '用户不存在' }, 404);

    const [sessionsRes, subsRes, ordersRes, ledgerRes, usageRes, ownedRes, joinedRes] = await Promise.all([
      db.prepare('SELECT device_id, client_type, last_seen_at, created_at FROM sessions WHERE user_id = ? ORDER BY last_seen_at DESC LIMIT 20')
        .bind(agentCode).all<Record<string, unknown>>(),
      db.prepare('SELECT id, plan_code, tier, status, started_at, expires_at, cycle_poi_quota, cycle_poi_remaining, points_cost, created_at FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
        .bind(agentCode).all<Record<string, unknown>>(),
      db.prepare('SELECT out_trade_no, package_id, provider, amount_fen, points_to_grant, status, transaction_id, paid_at, created_at FROM payment_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
        .bind(agentCode).all<Record<string, unknown>>(),
      db.prepare('SELECT id, delta, balance_after, biz_type, ref_id, amount_fen, remark, created_at FROM points_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
        .bind(agentCode).all<Record<string, unknown>>(),
      db.prepare('SELECT id, source_type, source_id, report_hash, file_count, credits_used, created_at FROM poi_usage_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
        .bind(agentCode).all<Record<string, unknown>>(),
      db.prepare('SELECT id, pack_code, label, share_code, share_enabled, total_credits, remaining_credits, created_at FROM review_packs WHERE owner_user_id = ? ORDER BY created_at DESC')
        .bind(agentCode).all<Record<string, unknown>>(),
      db.prepare(
        `SELECT rp.id, rp.label, rp.owner_user_id, rpm.used_credits, rpm.member_limit, rpm.status
         FROM review_pack_members rpm
         JOIN review_packs rp ON rp.id = rpm.pack_id
         WHERE rpm.user_id = ?`
      ).bind(agentCode).all<Record<string, unknown>>(),
    ]);

    return c.json({
      ok: true,
      snapshot,
      sessions: (sessionsRes.results || []).map((r) => ({
        deviceId: String(r.device_id || ''),
        clientType: String(r.client_type || ''),
        lastSeenAt: Number(r.last_seen_at || 0),
        createdAt: Number(r.created_at || 0),
      })),
      subscriptions: (subsRes.results || []).map((r) => ({
        id: String(r.id),
        planCode: String(r.plan_code),
        tier: String(r.tier),
        status: String(r.status),
        startedAt: Number(r.started_at || 0),
        expiresAt: Number(r.expires_at || 0),
        cyclePoiQuota: Number(r.cycle_poi_quota || 0),
        cyclePoiRemaining: Number(r.cycle_poi_remaining || 0),
        pointsCost: Number(r.points_cost || 0),
        createdAt: Number(r.created_at || 0),
      })),
      orders: (ordersRes.results || []).map((r) => ({
        outTradeNo: String(r.out_trade_no),
        packageId: String(r.package_id),
        provider: String(r.provider),
        amountFen: Number(r.amount_fen || 0),
        pointsToGrant: Number(r.points_to_grant || 0),
        status: String(r.status),
        transactionId: String(r.transaction_id || ''),
        paidAt: Number(r.paid_at || 0),
        createdAt: Number(r.created_at || 0),
      })),
      ledger: (ledgerRes.results || []).map((r) => ({
        id: String(r.id),
        delta: Number(r.delta || 0),
        balanceAfter: Number(r.balance_after || 0),
        bizType: String(r.biz_type),
        refId: String(r.ref_id || ''),
        amountFen: Number(r.amount_fen || 0),
        remark: String(r.remark || ''),
        createdAt: Number(r.created_at || 0),
      })),
      poiUsages: (usageRes.results || []).map((r) => ({
        id: String(r.id),
        sourceType: String(r.source_type),
        sourceId: String(r.source_id || ''),
        reportHash: String(r.report_hash || ''),
        fileCount: Number(r.file_count || 1),
        creditsUsed: Number(r.credits_used || 1),
        createdAt: Number(r.created_at || 0),
      })),
      ownedPacks: ownedRes.results || [],
      joinedPacks: joinedRes.results || [],
    });
  });

  app.post('/api/v1/admin/users/:agentCode/subscription', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);

    const agentCode = normalizeAgentCode(c.req.param('agentCode') || '');
    const exists = await c.env.DB.prepare('SELECT id, points_balance FROM users WHERE id = ?')
      .bind(agentCode)
      .first<{ id: string; points_balance: number }>();
    if (!exists) return c.json({ ok: false, error: '目标工号尚未注册' }, 404);

    const body = (await c.req.json().catch(() => ({}))) as {
      planCode?: string;
      tier?: string;
      durationDays?: number;
      poiCredits?: number;
      remark?: string;
    };

    let planCode = String(body.planCode || '').trim();
    let tier = String(body.tier || '').trim().toLowerCase();
    let durationDays = Math.floor(Number(body.durationDays || 0));
    let poiCredits = Math.max(0, Math.floor(Number(body.poiCredits || 0)));

    if (planCode) {
      const cat = await c.env.DB.prepare(
        `SELECT code, tier, duration_days, poi_credits FROM pricing_catalog WHERE code = ? AND category = 'subscription'`
      )
        .bind(planCode)
        .first<{ code: string; tier: string; duration_days: number; poi_credits: number }>();
      if (!cat) return c.json({ ok: false, error: '未找到对应订阅方案' }, 400);
      tier = String(cat.tier);
      durationDays = Number(cat.duration_days || 30);
      poiCredits = Number(cat.poi_credits || 0);
    } else {
      if (tier !== 'basic' && tier !== 'pro') {
        return c.json({ ok: false, error: 'tier 必须为 basic 或 pro' }, 400);
      }
      if (durationDays <= 0) durationDays = 30;
      planCode = `admin_${tier}_${durationDays}d`;
    }

    const now = Date.now();
    await refreshActiveSubscriptionCycle(c.env.DB, agentCode, now);
    const curSub = await c.env.DB.prepare(
      `SELECT expires_at FROM subscriptions WHERE user_id = ? AND status = 'active' AND expires_at > ? ORDER BY expires_at DESC LIMIT 1`
    )
      .bind(agentCode, now)
      .first<{ expires_at: number }>();

    const startAt = curSub && Number(curSub.expires_at) > now ? Number(curSub.expires_at) : now;
    const expiresAt = startAt + durationDays * DAY_MS;
    const cycleResetAt = poiCredits > 0 && durationDays > 30 ? startAt + CYCLE_DAYS_MS : null;
    const subId = generateId('sub');

    await c.env.DB.prepare(
      `INSERT INTO subscriptions (
         id, user_id, plan_code, tier, status, started_at, expires_at,
         cycle_poi_quota, cycle_poi_remaining, cycle_reset_at, points_cost, created_at
       ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, 0, ?)`
    )
      .bind(subId, agentCode, planCode, tier, startAt, expiresAt, poiCredits, poiCredits, cycleResetAt, now)
      .run();

    await c.env.DB.prepare(
      `INSERT INTO points_ledger (id, user_id, delta, balance_after, biz_type, ref_id, amount_fen, remark, created_at)
       VALUES (?, ?, 0, ?, 'admin_subscription', ?, 0, ?, ?)`
    )
      .bind(generateId('led'), agentCode, Number(exists.points_balance || 0), subId, String(body.remark || `管理员赠送订阅 (${planCode})`), now)
      .run();

    const snapshot = await buildUserSnapshot(c.env.DB, agentCode, getOrigin(c.req.raw), c.env, now);
    return c.json({ ok: true, subscriptionId: subId, snapshot });
  });

  app.post('/api/v1/admin/users/:agentCode/poi-credits', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);

    const agentCode = normalizeAgentCode(c.req.param('agentCode') || '');
    const user = await c.env.DB.prepare('SELECT id, points_balance, free_poi_remaining, trial_expires_at FROM users WHERE id = ?')
      .bind(agentCode)
      .first<{ id: string; points_balance: number; free_poi_remaining: number; trial_expires_at: number }>();
    if (!user) return c.json({ ok: false, error: '目标工号尚未注册' }, 404);

    const body = (await c.req.json().catch(() => ({}))) as {
      freePoiDelta?: number;
      extendTrialDays?: number;
      remark?: string;
    };
    const freePoiDelta = Math.floor(Number(body.freePoiDelta || 0));
    const extendTrialDays = Math.max(0, Math.floor(Number(body.extendTrialDays || 0)));
    if (freePoiDelta === 0 && extendTrialDays === 0) {
      return c.json({ ok: false, error: 'freePoiDelta 与 extendTrialDays 不能同时为 0' }, 400);
    }

    const now = Date.now();
    const nextFree = Math.max(0, Number(user.free_poi_remaining || 0) + freePoiDelta);
    const baseTrial = Math.max(now, Number(user.trial_expires_at || 0));
    const nextTrial = extendTrialDays > 0 ? baseTrial + extendTrialDays * DAY_MS : Number(user.trial_expires_at || 0);

    await c.env.DB.prepare('UPDATE users SET free_poi_remaining = ?, trial_expires_at = ?, updated_at = ? WHERE id = ?')
      .bind(nextFree, nextTrial, now, agentCode)
      .run();

    await c.env.DB.prepare(
      `INSERT INTO points_ledger (id, user_id, delta, balance_after, biz_type, ref_id, amount_fen, remark, created_at)
       VALUES (?, ?, 0, ?, 'admin_quota', ?, 0, ?, ?)`
    )
      .bind(
        generateId('led'),
        agentCode,
        Number(user.points_balance || 0),
        '',
        String(body.remark || `管理员调整额度 (检视${freePoiDelta >= 0 ? '+' : ''}${freePoiDelta}, 试用+${extendTrialDays}天)`),
        now
      )
      .run();

    const snapshot = await buildUserSnapshot(c.env.DB, agentCode, getOrigin(c.req.raw), c.env, now);
    return c.json({ ok: true, snapshot });
  });

  app.get('/api/v1/admin/orders', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);

    const statusFilter = String(c.req.query('status') || 'all').trim().toLowerCase();
    const q = String(c.req.query('q') || '').trim().toUpperCase();
    const limit = Math.min(200, Math.max(1, Number(c.req.query('limit') || 50)));
    const offset = Math.max(0, Number(c.req.query('offset') || 0));

    const { results } = await c.env.DB.prepare(
      `SELECT o.*, u.display_name
       FROM payment_orders o
       LEFT JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
    ).all<Record<string, unknown>>();

    const filtered = (results || []).filter((r) => {
      const st = String(r.status || '');
      if (statusFilter === 'paid' && st !== 'paid') return false;
      if (statusFilter === 'pending' && st === 'paid') return false;
      if (q) {
        const no = String(r.out_trade_no || '').toUpperCase();
        const uid = String(r.user_id || '').toUpperCase();
        const uname = String(r.display_name || '').toUpperCase();
        if (no.indexOf(q) === -1 && uid.indexOf(q) === -1 && uname.indexOf(q) === -1) return false;
      }
      return true;
    });

    let paidCount = 0;
    let paidRevenueFen = 0;
    let pendingCount = 0;
    for (const r of filtered) {
      if (String(r.status) === 'paid') {
        paidCount += 1;
        paidRevenueFen += Number(r.amount_fen || 0);
      } else {
        pendingCount += 1;
      }
    }

    return c.json({
      ok: true,
      summary: { totalCount: filtered.length, paidCount, paidRevenueFen, pendingCount },
      items: filtered.slice(offset, offset + limit).map((r) => ({
        outTradeNo: String(r.out_trade_no),
        userId: String(r.user_id),
        displayName: String(r.display_name || ''),
        packageId: String(r.package_id),
        provider: String(r.provider || ''),
        amountFen: Number(r.amount_fen || 0),
        pointsToGrant: Number(r.points_to_grant || 0),
        status: String(r.status),
        transactionId: String(r.transaction_id || ''),
        paidAt: Number(r.paid_at || 0),
        createdAt: Number(r.created_at || 0),
      })),
    });
  });

  app.post('/api/v1/admin/orders/:outTradeNo/confirm', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);

    const outTradeNo = String(c.req.param('outTradeNo') || '').trim();
    if (!outTradeNo) return c.json({ ok: false, error: '无效订单号' }, 400);

    const body = (await c.req.json().catch(() => ({}))) as { transactionId?: string };
    const result = await creditPaymentOrderAtomic(c.env.DB, {
      outTradeNo,
      transactionId: String(body.transactionId || `ADMIN_MANUAL_${Date.now()}`),
      paidAtMs: Date.now(),
    });
    if (!result.order) {
      return c.json({ ok: false, error: '订单不存在' }, 404);
    }
    return c.json({ ok: true, creditedNow: result.creditedNow, order: result.order });
  });

  app.get('/api/v1/admin/usage', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);

    const db = c.env.DB;
    const q = String(c.req.query('q') || '').trim().toUpperCase();
    const sourceType = String(c.req.query('sourceType') || 'all').trim();
    const limit = Math.min(200, Math.max(1, Number(c.req.query('limit') || 50)));
    const offset = Math.max(0, Number(c.req.query('offset') || 0));

    const [logsRes, topRes, packsRes] = await Promise.all([
      db.prepare(
        `SELECT l.*, u.display_name
         FROM poi_usage_logs l
         LEFT JOIN users u ON u.id = l.user_id
         ORDER BY l.created_at DESC
         LIMIT 500`
      ).all<Record<string, unknown>>(),
      db.prepare(
        `SELECT l.user_id, u.display_name, COUNT(*) AS usage_count, COALESCE(SUM(l.file_count), 0) AS total_files, MAX(l.created_at) AS last_used_at
         FROM poi_usage_logs l
         LEFT JOIN users u ON u.id = l.user_id
         GROUP BY l.user_id
         ORDER BY usage_count DESC, last_used_at DESC
         LIMIT 20`
      ).all<Record<string, unknown>>(),
      db.prepare(
        `SELECT rp.*, u.display_name AS owner_name,
           (SELECT COUNT(*) FROM review_pack_members rpm WHERE rpm.pack_id = rp.id) AS member_count
         FROM review_packs rp
         LEFT JOIN users u ON u.id = rp.owner_user_id
         ORDER BY rp.created_at DESC
         LIMIT 100`
      ).all<Record<string, unknown>>(),
    ]);

    const filteredLogs = (logsRes.results || []).filter((r) => {
      if (sourceType !== 'all' && String(r.source_type) !== sourceType) return false;
      if (q) {
        const uid = String(r.user_id || '').toUpperCase();
        const uname = String(r.display_name || '').toUpperCase();
        if (uid.indexOf(q) === -1 && uname.indexOf(q) === -1) return false;
      }
      return true;
    });

    return c.json({
      ok: true,
      logs: filteredLogs.slice(offset, offset + limit).map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        displayName: String(r.display_name || ''),
        sourceType: String(r.source_type),
        sourceId: String(r.source_id || ''),
        reportHash: String(r.report_hash || ''),
        fileCount: Number(r.file_count || 1),
        creditsUsed: Number(r.credits_used || 1),
        createdAt: Number(r.created_at || 0),
      })),
      topUsers: (topRes.results || []).map((r) => ({
        userId: String(r.user_id),
        displayName: String(r.display_name || ''),
        usageCount: Number(r.usage_count || 0),
        totalFiles: Number(r.total_files || 0),
        lastUsedAt: Number(r.last_used_at || 0),
      })),
      packs: (packsRes.results || []).map((r) => ({
        id: String(r.id),
        ownerUserId: String(r.owner_user_id),
        ownerName: String(r.owner_name || ''),
        packCode: String(r.pack_code),
        label: String(r.label || ''),
        shareCode: String(r.share_code),
        shareEnabled: Number(r.share_enabled || 0) === 1,
        totalCredits: Number(r.total_credits || 0),
        remainingCredits: Number(r.remaining_credits || 0),
        memberCount: Number(r.member_count || 0),
        createdAt: Number(r.created_at || 0),
      })),
    });
  });

  app.get('/api/v1/admin/cards', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);

    const statusFilter = String(c.req.query('status') || 'all').trim().toLowerCase();
    const q = String(c.req.query('q') || '').trim().toUpperCase();
    const limit = Math.min(200, Math.max(1, Number(c.req.query('limit') || 50)));

    const { results } = await c.env.DB.prepare(
      'SELECT * FROM recharge_cards ORDER BY created_at DESC LIMIT 500'
    ).all<Record<string, unknown>>();

    const filtered = (results || []).filter((r) => {
      const st = String(r.status || '');
      if (statusFilter === 'unused' && st !== 'unused') return false;
      if (statusFilter === 'redeemed' && st === 'unused') return false;
      if (q) {
        const code = String(r.code || '').toUpperCase();
        const batch = String(r.batch_no || '').toUpperCase();
        const rb = String(r.redeemed_by || '').toUpperCase();
        if (code.indexOf(q) === -1 && batch.indexOf(q) === -1 && rb.indexOf(q) === -1) return false;
      }
      return true;
    });

    return c.json({
      ok: true,
      summary: { total: filtered.length },
      items: filtered.slice(0, limit).map((r) => ({
        code: String(r.code),
        points: Number(r.points || 0),
        batchNo: String(r.batch_no || ''),
        status: String(r.status || ''),
        redeemedBy: r.redeemed_by ? String(r.redeemed_by) : null,
        redeemedAt: Number(r.redeemed_at || 0),
        createdAt: Number(r.created_at || 0),
      })),
    });
  });

  // 14. AI 智能配单（客户端）
  app.get('/api/v1/ai/config', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const now = Date.now();
    const [snapshot, settings, products, strategyRules] = await Promise.all([
      buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now),
      getAiSettings(c.env.DB, c.env),
      listAiProducts(c.env.DB, true),
      listAiStrategyRules(c.env.DB, true),
    ]);
    if (!snapshot) return c.json({ ok: false, error: '用户不存在' }, 404);

    const access = await checkAiAccess(c.env.DB, userId, snapshot, settings, now);
    return c.json({
      ok: true,
      enabled: settings.enabled,
      allowed: access.allowed,
      denyReason: access.denyReason,
      accessPolicy: settings.accessPolicy,
      dailyLimit: access.dailyLimit,
      usedToday: access.usedToday,
      remainingToday: access.remainingToday,
      llmConfigured: Boolean(settings.llmBaseUrl),
      asrConfigured: Boolean(settings.asrBaseUrl && settings.asrApiKey),
      products: products.map((p) => ({
        id: p.id,
        name: p.name,
        productCode: p.productCode,
        category: p.category,
        matchKeywords: p.matchKeywords,
        tags: p.tags,
        amountMode: p.amountMode,
        defaultAmount: p.defaultAmount,
        planTiers: p.planTiers,
        paymentPeriods: p.paymentPeriods,
        defaultPaymentPeriod: p.defaultPaymentPeriod,
        coveragePeriods: p.coveragePeriods,
        defaultCoveragePeriod: p.defaultCoveragePeriod,
        payoutAges: p.payoutAges,
        defaultPayoutAge: p.defaultPayoutAge,
        defaultRiders: p.defaultRiders,
        featureSummary: p.featureSummary,
      })),
      strategyRules: strategyRules.map((r) => ({
        id: r.id,
        name: r.name,
        category: r.category,
        priority: r.priority,
        conditions: r.conditions,
        recommendations: r.recommendations,
        guidanceNote: r.guidanceNote,
      })),
    });
  });

  app.post('/api/v1/ai/analyze', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      text?: string;
      customStrategy?: { name?: string; rules?: ClientStrategyRuleInput[] };
    };
    const inputText = String(body.text || '').trim();
    if (!inputText) {
      return c.json({ ok: false, error: '请输入客户情况描述' }, 400);
    }
    if (inputText.length > 2000) {
      return c.json({ ok: false, error: '输入内容过长（最多 2000 字）' }, 400);
    }

    const now = Date.now();
    const [snapshot, settings] = await Promise.all([
      buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now),
      getAiSettings(c.env.DB, c.env),
    ]);
    if (!snapshot) return c.json({ ok: false, error: '用户不存在' }, 404);

    const access = await checkAiAccess(c.env.DB, userId, snapshot, settings, now);
    if (!access.allowed) {
      const code = access.usedToday >= access.dailyLimit ? 429 : 403;
      return c.json({ ok: false, error: access.denyReason, access }, code);
    }

    const result = await analyzeCustomerProfile(c.env.DB, c.env, inputText, {
      customStrategy: body.customStrategy,
    });
    const todayDate = getShanghaiDateStr(now);
    await c.env.DB.prepare(
      `INSERT INTO ai_usage_logs (id, user_id, usage_date, mode, model, matched_rule_count, product_count, latency_ms, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        generateId('aiu'),
        userId,
        todayDate,
        result.engineMode,
        result.model,
        result.matchedRules.length,
        result.recommendations.length,
        result.latencyMs,
        now
      )
      .run()
      .catch(() => {});

    return c.json({
      ok: true,
      result,
      quota: {
        dailyLimit: access.dailyLimit,
        usedToday: access.usedToday + 1,
        remainingToday: Math.max(0, access.remainingToday - 1),
      },
    });
  });

  app.post('/api/v1/ai/optimize', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as { text?: string };
    const inputText = String(body.text || '').trim();
    if (!inputText) {
      return c.json({ ok: false, error: '请输入客户需求描述' }, 400);
    }
    if (inputText.length > 2000) {
      return c.json({ ok: false, error: '输入内容过长（最多 2000 字）' }, 400);
    }

    const now = Date.now();
    const [snapshot, settings] = await Promise.all([
      buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now),
      getAiSettings(c.env.DB, c.env),
    ]);
    if (!snapshot) return c.json({ ok: false, error: '用户不存在' }, 404);

    const access = await checkAiAccess(c.env.DB, userId, snapshot, settings, now);
    if (!access.allowed) {
      const code = access.usedToday >= access.dailyLimit ? 429 : 403;
      return c.json({ ok: false, error: access.denyReason, access }, code);
    }

    const result = await optimizeRequirementDescription(c.env.DB, c.env, inputText);
    const todayDate = getShanghaiDateStr(now);
    await c.env.DB.prepare(
      `INSERT INTO ai_usage_logs (id, user_id, usage_date, mode, model, matched_rule_count, product_count, latency_ms, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        generateId('aiu'),
        userId,
        todayDate,
        `optimize_${result.engineMode}`,
        result.model,
        0,
        0,
        result.latencyMs,
        now
      )
      .run()
      .catch(() => {});

    return c.json({
      ok: true,
      result,
      quota: {
        dailyLimit: access.dailyLimit,
        usedToday: access.usedToday + 1,
        remainingToday: Math.max(0, access.remainingToday - 1),
      },
    });
  });

  app.post('/api/v1/ai/transcribe', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);

    const now = Date.now();
    const [snapshot, settings] = await Promise.all([
      buildUserSnapshot(c.env.DB, userId, getOrigin(c.req.raw), c.env, now),
      getAiSettings(c.env.DB, c.env),
    ]);
    if (!snapshot) return c.json({ ok: false, error: '用户不存在' }, 404);
    const access = await checkAiAccess(c.env.DB, userId, snapshot, settings, now);
    if (!access.allowed) {
      return c.json({ ok: false, error: access.denyReason }, 403);
    }

    const contentType = String(c.req.header('Content-Type') || '').toLowerCase();
    let audioBytes: Uint8Array | null = null;
    let filename = 'voice.webm';
    let mimeType = 'audio/webm';

    if (contentType.includes('multipart/form-data')) {
      const formData = await c.req.formData().catch(() => null);
      const rawFile = formData?.get('file') as unknown;
      if (rawFile && typeof rawFile === 'object' && typeof (rawFile as { arrayBuffer?: unknown }).arrayBuffer === 'function') {
        const f = rawFile as { arrayBuffer: () => Promise<ArrayBuffer>; name?: string; type?: string };
        const buf = await f.arrayBuffer();
        audioBytes = new Uint8Array(buf);
        filename = f.name || filename;
        mimeType = f.type || mimeType;
      }
    } else {
      const body = (await c.req.json().catch(() => ({}))) as {
        audioBase64?: string;
        filename?: string;
        mimeType?: string;
      };
      if (body.audioBase64) {
        const cleanB64 = String(body.audioBase64).replace(/^data:[^;]+;base64,/i, '');
        const bin = atob(cleanB64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        audioBytes = bytes;
        if (body.filename) filename = String(body.filename);
        if (body.mimeType) mimeType = String(body.mimeType);
      }
    }

    if (!audioBytes || audioBytes.byteLength === 0) {
      return c.json({ ok: false, error: '未收到有效语音数据' }, 400);
    }
    if (audioBytes.byteLength > 5 * 1024 * 1024) {
      return c.json({ ok: false, error: '语音文件不能超过 5MB' }, 400);
    }

    const text = await transcribeAudioWithAsr(settings, audioBytes, filename, mimeType);
    return c.json({ ok: true, text });
  });

  // 14.5 AI 推荐策略大厅（公共页面 API + 类 Git Star / Fork / PR Merge）
  app.get('/api/v1/ai/strategies', async (c) => {
    const userId = await requireAuth(c);
    const query = String(c.req.query('q') || '').trim();
    const scopeRaw = String(c.req.query('scope') || 'public').trim();
    const scope: 'public' | 'mine' | 'starred' =
      scopeRaw === 'mine' || scopeRaw === 'starred' ? scopeRaw : 'public';
    if ((scope === 'mine' || scope === 'starred') && !userId) {
      return c.json({ ok: false, error: '请先登录查看' }, 401);
    }
    const [items, starredIds] = await Promise.all([
      listSharedStrategies(c.env.DB, {
        query,
        onlyPublic: scope === 'public',
        authorUserId: userId || undefined,
        viewerUserId: userId || undefined,
        scope,
      }),
      userId ? listUserStarredStrategyIds(c.env.DB, userId) : Promise.resolve(new Set<string>()),
    ]);
    return c.json({
      ok: true,
      items: items.map((item) => ({
        ...item,
        isMine: Boolean(userId && item.authorUserId && item.authorUserId === userId),
        starredByMe: starredIds.has(item.id),
      })),
    });
  });

  app.post('/api/v1/ai/strategies/parse-narrative', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '请先登录后使用' }, 401);
    const body = (await c.req.json().catch(() => ({}))) as { narrative?: string };
    const narrative = String(body.narrative || '').trim();
    if (!narrative) return c.json({ ok: false, error: '请输入策略文字描述' }, 400);
    const result = await parseStrategyNarrative(c.env.DB, c.env, narrative);
    return c.json({ ok: true, ...result });
  });

  app.get('/api/v1/ai/strategies/:code', async (c) => {
    const userId = await requireAuth(c);
    const code = String(c.req.param('code') || '').trim();
    const item = await getSharedStrategyByCode(c.env.DB, code);
    if (!item) return c.json({ ok: false, error: '策略代码不存在或已删除' }, 404);
    const starredIds = userId ? await listUserStarredStrategyIds(c.env.DB, userId) : new Set<string>();
    return c.json({
      ok: true,
      item: {
        ...item,
        isMine: Boolean(userId && item.authorUserId && item.authorUserId === userId),
        starredByMe: starredIds.has(item.id),
      },
    });
  });

  app.post('/api/v1/ai/strategies', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '请先登录后发布策略' }, 401);

    const body = (await c.req.json().catch(() => ({}))) as {
      name?: string;
      description?: string;
      narrative?: string;
      tags?: string[];
      rules?: ClientStrategyRuleInput[];
      isPublic?: boolean;
      parentId?: string;
      parentShareCode?: string;
    };
    const userRow = await c.env.DB
      .prepare('SELECT display_name, agent_code FROM users WHERE id = ?')
      .bind(userId)
      .first<{ display_name?: string; agent_code?: string }>()
      .catch(() => null);
    const authorName = String(userRow?.display_name || userRow?.agent_code || '顾问分享').trim();
    try {
      const item = await createSharedStrategy(c.env.DB, userId, authorName, body);
      return c.json({ ok: true, item: { ...item, isMine: true, starredByMe: false } });
    } catch (err) {
      return c.json({ ok: false, error: err instanceof Error ? err.message : '发布策略失败' }, 400);
    }
  });

  app.put('/api/v1/ai/strategies/:id', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);
    const body = (await c.req.json().catch(() => ({}))) as {
      name?: string;
      description?: string;
      narrative?: string;
      tags?: string[];
      rules?: ClientStrategyRuleInput[];
      isPublic?: boolean;
    };
    const updated = await updateSharedStrategy(c.env.DB, c.req.param('id'), userId, body);
    if (!updated) return c.json({ ok: false, error: '策略不存在或无权修改' }, 404);
    return c.json({ ok: true, item: { ...updated, isMine: true } });
  });

  app.post('/api/v1/ai/strategies/:id/star', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '请先登录后收藏策略' }, 401);
    const res = await toggleStrategyStar(c.env.DB, c.req.param('id'), userId);
    if (!res) return c.json({ ok: false, error: '策略不存在' }, 404);
    return c.json({ ok: true, ...res });
  });

  app.post('/api/v1/ai/strategies/:id/fork', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '请先登录后 Fork 策略' }, 401);
    const userRow = await c.env.DB
      .prepare('SELECT display_name, agent_code FROM users WHERE id = ?')
      .bind(userId)
      .first<{ display_name?: string; agent_code?: string }>()
      .catch(() => null);
    const authorName = String(userRow?.display_name || userRow?.agent_code || '顾问分享').trim();
    const item = await forkSharedStrategy(c.env.DB, c.req.param('id'), userId, authorName);
    if (!item) return c.json({ ok: false, error: '源策略不存在' }, 404);
    return c.json({ ok: true, item: { ...item, isMine: true, starredByMe: false } });
  });

  app.post('/api/v1/ai/strategies/:id/prs', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '请先登录后提交合并请求' }, 401);
    const body = (await c.req.json().catch(() => ({}))) as {
      sourceStrategyId?: string;
      title?: string;
      message?: string;
      proposedNarrative?: string;
      proposedRules?: ClientStrategyRuleInput[];
    };
    const userRow = await c.env.DB
      .prepare('SELECT display_name, agent_code FROM users WHERE id = ?')
      .bind(userId)
      .first<{ display_name?: string; agent_code?: string }>()
      .catch(() => null);
    const authorName = String(userRow?.display_name || userRow?.agent_code || '顾问贡献').trim();
    try {
      const pr = await submitStrategyPr(c.env.DB, c.req.param('id'), userId, authorName, body);
      return c.json({ ok: true, pr });
    } catch (err) {
      return c.json({ ok: false, error: err instanceof Error ? err.message : '提交合并请求失败' }, 400);
    }
  });

  app.get('/api/v1/ai/my-prs', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);
    const data = await listMyStrategyPrs(c.env.DB, userId);
    return c.json({ ok: true, ...data });
  });

  app.post('/api/v1/ai/prs/:prId/merge', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);
    try {
      const res = await mergeStrategyPr(c.env.DB, c.req.param('prId'), userId);
      if (!res) return c.json({ ok: false, error: '合并请求不存在或无权操作' }, 404);
      return c.json({ ok: true, ...res });
    } catch (err) {
      return c.json({ ok: false, error: err instanceof Error ? err.message : '合并失败' }, 409);
    }
  });

  app.post('/api/v1/ai/prs/:prId/close', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);
    const pr = await closeStrategyPr(c.env.DB, c.req.param('prId'), userId);
    if (!pr) return c.json({ ok: false, error: '合并请求不存在或无权操作' }, 404);
    return c.json({ ok: true, pr });
  });

  app.post('/api/v1/ai/strategies/:id/use', async (c) => {
    const idOrCode = String(c.req.param('id') || '').trim();
    await incrementSharedStrategyUse(c.env.DB, idOrCode);
    return c.json({ ok: true });
  });

  app.delete('/api/v1/ai/strategies/:id', async (c) => {
    const userId = await requireAuth(c);
    if (!userId) return c.json({ ok: false, error: '未登录或会话已过期' }, 401);
    const deleted = await deleteSharedStrategy(c.env.DB, c.req.param('id'), userId);
    if (!deleted) return c.json({ ok: false, error: '策略不存在或无权删除' }, 404);
    return c.json({ ok: true });
  });

  // 15. AI 策略配置（Admin）
  app.get('/api/v1/admin/ai/settings', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);
    const settings = await getAiSettings(c.env.DB, c.env);
    return c.json({ ok: true, settings: toPublicAdminSettings(settings, c.env) });
  });

  app.put('/api/v1/admin/ai/settings', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const updated = await updateAiSettings(c.env.DB, c.env, body);
    return c.json({ ok: true, settings: toPublicAdminSettings(updated, c.env) });
  });

  app.post('/api/v1/admin/ai/test-connection', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const current = await getAiSettings(c.env.DB, c.env);
    const effective = {
      ...current,
      llmBaseUrl: body.llmBaseUrl ? String(body.llmBaseUrl) : current.llmBaseUrl,
      llmApiKey: body.llmApiKey ? String(body.llmApiKey) : current.llmApiKey,
      llmModel: body.llmModel ? String(body.llmModel) : current.llmModel,
    };
    const res = await testLlmConnection(effective);
    return c.json(res);
  });

  app.get('/api/v1/admin/ai/products', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);
    const items = await listAiProducts(c.env.DB, false);
    return c.json({ ok: true, items });
  });

  app.post('/api/v1/admin/ai/products/seed', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const overwrite = Boolean(body.overwrite);
    const result = await seedInitialAiProducts(c.env.DB, { overwrite });
    return c.json({ ok: true, ...result });
  });

  app.post('/api/v1/admin/ai/products', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const item = await upsertAiProduct(c.env.DB, body);
    return c.json({ ok: true, item });
  });

  app.put('/api/v1/admin/ai/products/:id', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const item = await upsertAiProduct(c.env.DB, body, c.req.param('id'));
    return c.json({ ok: true, item });
  });

  app.delete('/api/v1/admin/ai/products/:id', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);
    const deleted = await deleteAiProduct(c.env.DB, c.req.param('id'));
    if (!deleted) return c.json({ ok: false, error: '产品不存在' }, 404);
    return c.json({ ok: true });
  });

  app.get('/api/v1/admin/ai/rules', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);
    const items = await listAiStrategyRules(c.env.DB, false);
    return c.json({ ok: true, items });
  });

  app.post('/api/v1/admin/ai/rules', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const item = await upsertAiStrategyRule(c.env.DB, body);
    return c.json({ ok: true, item });
  });

  app.put('/api/v1/admin/ai/rules/:id', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const item = await upsertAiStrategyRule(c.env.DB, body, c.req.param('id'));
    return c.json({ ok: true, item });
  });

  app.delete('/api/v1/admin/ai/rules/:id', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);
    const deleted = await deleteAiStrategyRule(c.env.DB, c.req.param('id'));
    if (!deleted) return c.json({ ok: false, error: '策略不存在' }, 404);
    return c.json({ ok: true });
  });

  app.post('/api/v1/admin/ai/sandbox', async (c) => {
    if (!requireAdmin(c)) return c.json({ ok: false, error: '管理员密钥无效' }, 401);
    const body = (await c.req.json().catch(() => ({}))) as { text?: string; mode?: string };
    const inputText = String(body.text || '').trim();
    if (!inputText) return c.json({ ok: false, error: '请输入模拟客户话术' }, 400);
    const mode = body.mode === 'rules_only' ? 'rules_only' : 'auto';
    const result = await analyzeCustomerProfile(c.env.DB, c.env, inputText, { mode });
    return c.json({ ok: true, result });
  });

  return app;
}
