import { generateId, generateReadableCode } from './crypto.ts';
import { isWechatPayConfigured, type WechatPayEnv } from './wechatPay.ts';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const CYCLE_DAYS_MS = 30 * DAY_MS;
export const DAILY_CHECKIN_BASE_POINTS = 50;
export const DAILY_CHECKIN_STREAK_CYCLE = 7;
export const DAILY_CHECKIN_STREAK_BONUS = 150;
export const DAILY_CHECKIN_POINTS = DAILY_CHECKIN_BASE_POINTS;

export function getShanghaiDateStr(now = Date.now()): string {
  return new Date(now + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function shiftDateStr(dateStr: string, deltaDays: number): string {
  const parts = dateStr.split('-').map(Number);
  const ms = Date.UTC(parts[0], (parts[1] || 1) - 1, parts[2] || 1) + deltaDays * DAY_MS;
  return new Date(ms).toISOString().slice(0, 10);
}

export interface CheckinStatus {
  checkedInToday: boolean;
  todayDate: string;
  rewardPoints: number;
  basePoints: number;
  streakBonusPoints: number;
  streakCycleDays: number;
  streakDays: number;
  nextBonusInDays: number;
  isStreakBonusToday: boolean;
}

export async function getCheckinStatus(
  db: D1Database,
  userId: string,
  now = Date.now()
): Promise<CheckinStatus> {
  const todayDate = getShanghaiDateStr(now);
  const { results } = await db
    .prepare(
      `SELECT checkin_date, points_earned
       FROM daily_checkins
       WHERE user_id = ?
       ORDER BY checkin_date DESC
       LIMIT 40`
    )
    .bind(userId)
    .all<{ checkin_date: string; points_earned: number }>();

  const map = new Map<string, number>();
  for (const r of results || []) {
    map.set(String(r.checkin_date), Number(r.points_earned || DAILY_CHECKIN_BASE_POINTS));
  }

  const checkedInToday = map.has(todayDate);
  let streakDays = 0;
  let cursor = checkedInToday ? todayDate : shiftDateStr(todayDate, -1);
  while (map.has(cursor)) {
    streakDays += 1;
    cursor = shiftDateStr(cursor, -1);
  }

  const nextBonusInDays = DAILY_CHECKIN_STREAK_CYCLE - (streakDays % DAILY_CHECKIN_STREAK_CYCLE);
  const isStreakBonusToday = checkedInToday
    ? Number(map.get(todayDate) || DAILY_CHECKIN_BASE_POINTS) > DAILY_CHECKIN_BASE_POINTS
    : (streakDays + 1) % DAILY_CHECKIN_STREAK_CYCLE === 0;
  const rewardPoints = checkedInToday
    ? Number(map.get(todayDate) || DAILY_CHECKIN_BASE_POINTS)
    : DAILY_CHECKIN_BASE_POINTS + (isStreakBonusToday ? DAILY_CHECKIN_STREAK_BONUS : 0);

  return {
    checkedInToday,
    todayDate,
    rewardPoints,
    basePoints: DAILY_CHECKIN_BASE_POINTS,
    streakBonusPoints: DAILY_CHECKIN_STREAK_BONUS,
    streakCycleDays: DAILY_CHECKIN_STREAK_CYCLE,
    streakDays,
    nextBonusInDays,
    isStreakBonusToday,
  };
}

export interface AppEnv extends WechatPayEnv {
  DB: D1Database;
  ASSETS_BUCKET?: R2Bucket;
  ADMIN_API_KEY?: string;
  TRIAL_DAYS?: string;
  FREE_POI_CREDITS?: string;
  POINTS_PER_CNY?: string;
  REFERRAL_INVITER_POINTS?: string;
  REFERRAL_INVITEE_POINTS?: string;
  AI_LLM_BASE_URL?: string;
  AI_LLM_API_KEY?: string;
  AI_LLM_MODEL?: string;
  AI_ASR_BASE_URL?: string;
  AI_ASR_API_KEY?: string;
  AI_ASR_MODEL?: string;
}

export function normalizeAgentCode(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

export function isValidAgentCode(code: string): boolean {
  return /^[A-Z0-9_-]{3,32}$/.test(code);
}

export function getTrialDays(env: Partial<AppEnv>): number {
  const n = Number(env.TRIAL_DAYS || 7);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 7;
}

export function getFreePoiCredits(env: Partial<AppEnv>): number {
  const n = Number(env.FREE_POI_CREDITS || 3);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 3;
}

export function getReferralPoints(env: Partial<AppEnv>): { inviter: number; invitee: number } {
  const inviter = Number(env.REFERRAL_INVITER_POINTS || 1000);
  const invitee = Number(env.REFERRAL_INVITEE_POINTS || 1000);
  return {
    inviter: Number.isFinite(inviter) && inviter > 0 ? Math.floor(inviter) : 1000,
    invitee: Number.isFinite(invitee) && invitee > 0 ? Math.floor(invitee) : 1000,
  };
}

export function getReferralRewardSplit(env: Partial<AppEnv>): {
  inviter: number;
  invitee: number;
  bindInviter: number;
  bindInvitee: number;
  activateInviter: number;
  activateInvitee: number;
} {
  const total = getReferralPoints(env);
  const bindInviter = Math.round(total.inviter * 0.5);
  const bindInvitee = Math.round(total.invitee * 0.5);
  return {
    inviter: total.inviter,
    invitee: total.invitee,
    bindInviter,
    bindInvitee,
    activateInviter: Math.max(0, total.inviter - bindInviter),
    activateInvitee: Math.max(0, total.invitee - bindInvitee),
  };
}

export function buildMediaUrl(origin: string, key: string): string {
  if (!key) return '';
  const cleanOrigin = origin.replace(/\/+$/, '');
  const encodedKey = key
    .split('/')
    .map((s) => encodeURIComponent(s))
    .join('/');
  return `${cleanOrigin}/api/v1/media/${encodedKey}`;
}

export async function generateUniqueInviteCode(db: D1Database): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = generateReadableCode('WS', [6]);
    const exists = await db
      .prepare('SELECT id FROM users WHERE invite_code = ?')
      .bind(code)
      .first();
    if (!exists) return code;
  }
  return generateReadableCode('WS', [4, 4]);
}

export async function generateUniqueShareCode(db: D1Database): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = generateReadableCode('WSPK', [4, 4]);
    const exists = await db
      .prepare('SELECT id FROM review_packs WHERE share_code = ?')
      .bind(code)
      .first();
    if (!exists) return code;
  }
  return generateReadableCode('WSPK', [4, 4, 4]);
}

export async function refreshActiveSubscriptionCycle(
  db: D1Database,
  userId: string,
  now = Date.now()
): Promise<void> {
  // 过期订阅自动标记为 expired
  await db
    .prepare(
      `UPDATE subscriptions
       SET status = 'expired'
       WHERE user_id = ? AND status = 'active' AND expires_at <= ?`
    )
    .bind(userId, now)
    .run();

  const { results } = await db
    .prepare(
      `SELECT id, cycle_poi_quota, cycle_reset_at, expires_at
       FROM subscriptions
       WHERE user_id = ? AND status = 'active' AND started_at <= ? AND expires_at > ? AND cycle_poi_quota > 0 AND cycle_reset_at IS NOT NULL AND cycle_reset_at <= ?`
    )
    .bind(userId, now, now, now)
    .all<{ id: string; cycle_poi_quota: number; cycle_reset_at: number; expires_at: number }>();

  for (const sub of results || []) {
    let nextReset = Number(sub.cycle_reset_at);
    while (nextReset <= now && nextReset < Number(sub.expires_at)) {
      nextReset += CYCLE_DAYS_MS;
    }
    const finalReset = nextReset < Number(sub.expires_at) ? nextReset : null;
    await db
      .prepare(
        `UPDATE subscriptions
         SET cycle_poi_remaining = ?, cycle_reset_at = ?
         WHERE id = ? AND status = 'active'`
      )
      .bind(Number(sub.cycle_poi_quota), finalReset, sub.id)
      .run();
  }
}

export async function grantPointsAtomic(
  db: D1Database,
  params: {
    userId: string;
    delta: number;
    bizType: string;
    refId?: string;
    amountFen?: number;
    remark?: string;
    now?: number;
  }
): Promise<number> {
  const now = params.now ?? Date.now();
  const delta = Math.floor(params.delta);
  if (delta <= 0) {
    const row = await db
      .prepare('SELECT points_balance FROM users WHERE id = ?')
      .bind(params.userId)
      .first<{ points_balance: number }>();
    return Number(row?.points_balance || 0);
  }

  await db
    .prepare(
      `UPDATE users
       SET points_balance = points_balance + ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(delta, now, params.userId)
    .run();

  const updated = await db
    .prepare('SELECT points_balance FROM users WHERE id = ?')
    .bind(params.userId)
    .first<{ points_balance: number }>();
  const balanceAfter = Number(updated?.points_balance || 0);

  await db
    .prepare(
      `INSERT INTO points_ledger (id, user_id, delta, balance_after, biz_type, ref_id, amount_fen, remark, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      generateId('ptx'),
      params.userId,
      delta,
      balanceAfter,
      params.bizType,
      params.refId || '',
      params.amountFen || 0,
      params.remark || '',
      now
    )
    .run();

  return balanceAfter;
}

export async function deductPointsAtomic(
  db: D1Database,
  params: {
    userId: string;
    cost: number;
    bizType: string;
    refId?: string;
    remark?: string;
    now?: number;
  }
): Promise<{ ok: boolean; balanceAfter: number }> {
  const now = params.now ?? Date.now();
  const cost = Math.floor(params.cost);
  if (cost <= 0) {
    const row = await db
      .prepare('SELECT points_balance FROM users WHERE id = ?')
      .bind(params.userId)
      .first<{ points_balance: number }>();
    return { ok: true, balanceAfter: Number(row?.points_balance || 0) };
  }

  const res = await db
    .prepare(
      `UPDATE users
       SET points_balance = points_balance - ?, updated_at = ?
       WHERE id = ? AND points_balance >= ?`
    )
    .bind(cost, now, params.userId, cost)
    .run();

  if (!res.meta || res.meta.changes !== 1) {
    const row = await db
      .prepare('SELECT points_balance FROM users WHERE id = ?')
      .bind(params.userId)
      .first<{ points_balance: number }>();
    return { ok: false, balanceAfter: Number(row?.points_balance || 0) };
  }

  const updated = await db
    .prepare('SELECT points_balance FROM users WHERE id = ?')
    .bind(params.userId)
    .first<{ points_balance: number }>();
  const balanceAfter = Number(updated?.points_balance || 0);

  await db
    .prepare(
      `INSERT INTO points_ledger (id, user_id, delta, balance_after, biz_type, ref_id, amount_fen, remark, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`
    )
    .bind(
      generateId('ptx'),
      params.userId,
      -cost,
      balanceAfter,
      params.bizType,
      params.refId || '',
      params.remark || '',
      now
    )
    .run();

  return { ok: true, balanceAfter };
}

export interface ProUpgradeQuote {
  planCode: string;
  tier: string;
  isCashUpgrade: boolean;
  isPointsUpgrade: boolean;
  originalAmountFen: number;
  finalAmountFen: number;
  discountFen: number;
  originalPointsPrice: number;
  finalPointsPrice: number;
  discountPoints: number;
  remainingDays: number;
  cashSubIds: string[];
  pointsSubIds: string[];
}

export async function calculateProUpgradeQuote(
  db: D1Database,
  userId: string,
  targetPlan: {
    code: string;
    tier: string;
    amount_fen: number;
    points_price: number;
  },
  now = Date.now()
): Promise<ProUpgradeQuote> {
  const originalAmountFen = Math.max(0, Number(targetPlan.amount_fen || 0));
  const originalPointsPrice = Math.max(0, Number(targetPlan.points_price || 0));
  const base: ProUpgradeQuote = {
    planCode: targetPlan.code,
    tier: targetPlan.tier,
    isCashUpgrade: false,
    isPointsUpgrade: false,
    originalAmountFen,
    finalAmountFen: originalAmountFen,
    discountFen: 0,
    originalPointsPrice,
    finalPointsPrice: originalPointsPrice,
    discountPoints: 0,
    remainingDays: 0,
    cashSubIds: [],
    pointsSubIds: [],
  };
  if (targetPlan.tier !== 'pro') return base;

  const { results: activeBasics } = await db
    .prepare(
      `SELECT id, plan_code, started_at, expires_at, points_cost
       FROM subscriptions
       WHERE user_id = ? AND tier = 'basic' AND status = 'active' AND expires_at > ?
       ORDER BY started_at ASC`
    )
    .bind(userId, now)
    .all<{
      id: string;
      plan_code: string;
      started_at: number;
      expires_at: number;
      points_cost: number;
    }>();

  if (!activeBasics || activeBasics.length === 0) return base;

  const { results: basicCatalogRows } = await db
    .prepare(
      `SELECT code, amount_fen, points_price, duration_days
       FROM pricing_catalog
       WHERE category = 'subscription' AND tier = 'basic'`
    )
    .all<{
      code: string;
      amount_fen: number;
      points_price: number;
      duration_days: number;
    }>();

  const catMap = new Map<string, { amountFen: number; pointsPrice: number; durationDays: number }>();
  for (const row of basicCatalogRows || []) {
    catMap.set(String(row.code), {
      amountFen: Math.max(0, Number(row.amount_fen || 0)),
      pointsPrice: Math.max(0, Number(row.points_price || 0)),
      durationDays: Math.max(1, Number(row.duration_days || 30)),
    });
  }

  let discountFen = 0;
  let discountPoints = 0;
  let totalRemMs = 0;
  const cashSubIds: string[] = [];
  const pointsSubIds: string[] = [];

  for (const sub of activeBasics) {
    const startMs = Math.max(now, Number(sub.started_at || now));
    const endMs = Number(sub.expires_at || 0);
    const remMs = endMs - startMs;
    if (remMs <= 0) continue;

    const cat = catMap.get(String(sub.plan_code));
    if (!cat) continue;
    const fullMs = cat.durationDays * DAY_MS;
    const ratio = Math.min(1, remMs / fullMs);

    // 现金抵扣：仅对有真实直付定价（amountFen > 0，排除免费/积分专享7天体验）的精英订阅按剩余天数折算
    if (cat.amountFen > 0) {
      const creditFen = Math.floor(cat.amountFen * ratio);
      if (creditFen > 0) {
        discountFen += creditFen;
        cashSubIds.push(String(sub.id));
        totalRemMs += remMs;
      }
    }

    // 积分抵扣：对有积分价值且实际扣过积分（或有直付定价）的精英订阅按剩余天数折算
    const hasPaidPoints = Number(sub.points_cost || 0) > 0;
    const pointsBasis = hasPaidPoints ? Number(sub.points_cost) : (cat.amountFen > 0 ? cat.pointsPrice : 0);
    if (pointsBasis > 0) {
      const creditPts = Math.floor(pointsBasis * ratio);
      if (creditPts > 0) {
        discountPoints += creditPts;
        pointsSubIds.push(String(sub.id));
      }
    }
  }

  if (totalRemMs > 0) {
    base.remainingDays = Math.max(1, Math.ceil(totalRemMs / DAY_MS));
  } else if (activeBasics.length > 0 && pointsSubIds.length > 0) {
    const sumMs = activeBasics.reduce((acc, s) => acc + Math.max(0, Number(s.expires_at) - Math.max(now, Number(s.started_at))), 0);
    base.remainingDays = sumMs > 0 ? Math.max(1, Math.ceil(sumMs / DAY_MS)) : 0;
  }

  if (discountFen > 0 && originalAmountFen > 0) {
    base.isCashUpgrade = true;
    base.discountFen = Math.min(discountFen, Math.max(0, originalAmountFen - 100));
    base.finalAmountFen = Math.max(100, originalAmountFen - base.discountFen);
    base.cashSubIds = cashSubIds;
  }

  if (discountPoints > 0 && originalPointsPrice > 0) {
    base.isPointsUpgrade = true;
    base.discountPoints = Math.min(discountPoints, Math.max(0, originalPointsPrice - 100));
    base.finalPointsPrice = Math.max(100, originalPointsPrice - base.discountPoints);
    base.pointsSubIds = pointsSubIds;
  }

  return base;
}

export async function activateSubscriptionRecord(
  db: D1Database,
  params: {
    userId: string;
    planCode: string;
    tier: string;
    durationDays: number;
    poiCredits: number;
    pointsCost: number;
    subId?: string;
    upgradedFromSubIds?: string[];
    now?: number;
  }
): Promise<string> {
  const now = params.now ?? Date.now();
  await refreshActiveSubscriptionCycle(db, params.userId, now);

  const activeSameTier = await db
    .prepare(
      `SELECT expires_at FROM subscriptions
       WHERE user_id = ? AND tier = ? AND status = 'active' AND expires_at > ?
       ORDER BY expires_at DESC LIMIT 1`
    )
    .bind(params.userId, params.tier, now)
    .first<{ expires_at: number }>();

  let startedAt = now;
  let expiresAt = now + Number(params.durationDays) * DAY_MS;
  if (activeSameTier) {
    startedAt = Math.max(now, Number(activeSameTier.expires_at));
    expiresAt = startedAt + Number(params.durationDays) * DAY_MS;
  } else {
    const userRow = await db
      .prepare('SELECT trial_expires_at FROM users WHERE id = ?')
      .bind(params.userId)
      .first<{ trial_expires_at: number }>();
    const trialExpiresAt = Number(userRow?.trial_expires_at || 0);
    if (trialExpiresAt > now) {
      startedAt = now;
      expiresAt = trialExpiresAt + Number(params.durationDays) * DAY_MS;
    }
  }
  const cyclePoi = Number(params.poiCredits || 0);
  const cycleResetAt = cyclePoi > 0 && Number(params.durationDays) > 30 ? startedAt + CYCLE_DAYS_MS : null;
  const subId = params.subId || generateId('sub');

  await db
    .prepare(
      `INSERT INTO subscriptions (
         id, user_id, plan_code, tier, status, started_at, expires_at,
         cycle_poi_quota, cycle_poi_remaining, cycle_reset_at, points_cost, created_at
       ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      subId,
      params.userId,
      params.planCode,
      params.tier,
      startedAt,
      expiresAt,
      cyclePoi,
      cyclePoi,
      cycleResetAt,
      params.pointsCost,
      now
    )
    .run();

  if (params.tier === 'pro') {
    const upgradedSet = new Set(Array.isArray(params.upgradedFromSubIds) ? params.upgradedFromSubIds.map(String) : []);
    if (upgradedSet.size > 0) {
      for (const oldId of upgradedSet) {
        await db
          .prepare(
            `UPDATE subscriptions
             SET status = 'upgraded', expires_at = CASE WHEN expires_at > ? THEN ? ELSE expires_at END
             WHERE id = ? AND user_id = ? AND tier = 'basic' AND status = 'active'`
          )
          .bind(now, now, oldId, params.userId)
          .run();
      }
    }

    const { results: activeBasics } = await db
      .prepare(
        `SELECT id, started_at, expires_at
         FROM subscriptions
         WHERE user_id = ? AND tier = 'basic' AND status = 'active' AND expires_at > ?
         ORDER BY started_at ASC`
      )
      .bind(params.userId, now)
      .all<{ id: string; started_at: number; expires_at: number }>();

    let cursor = expiresAt;
    for (const b of activeBasics || []) {
      if (upgradedSet.has(String(b.id))) continue;
      const remMs = Number(b.expires_at) - Math.max(now, Number(b.started_at));
      if (remMs > 0) {
        const nextStart = cursor;
        const nextEnd = cursor + remMs;
        await db
          .prepare('UPDATE subscriptions SET started_at = ?, expires_at = ? WHERE id = ?')
          .bind(nextStart, nextEnd, b.id)
          .run();
        cursor = nextEnd;
      }
    }
  }

  return subId;
}

export async function createReviewPackRecord(
  db: D1Database,
  params: {
    userId: string;
    packCode: string;
    packName: string;
    label?: string;
    perMemberLimit?: number | null;
    credits: number;
    pointsCost: number;
    packId?: string;
    now?: number;
  }
) {
  const now = params.now ?? Date.now();
  const packId = params.packId || generateId('pack');
  const shareCode = await generateUniqueShareCode(db);
  const label = String(params.label || params.packName).trim().slice(0, 60) || params.packName;
  const perMemberLimit =
    params.perMemberLimit !== null && params.perMemberLimit !== undefined && Number(params.perMemberLimit) > 0
      ? Math.floor(Number(params.perMemberLimit))
      : null;
  const credits = Number(params.credits || 0);

  await db
    .prepare(
      `INSERT INTO review_packs (
         id, owner_user_id, pack_code, label, share_code, share_enabled, per_member_limit,
         total_credits, remaining_credits, points_cost, status, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, 'active', ?, ?)`
    )
    .bind(packId, params.userId, params.packCode, label, shareCode, perMemberLimit, credits, credits, params.pointsCost, now, now)
    .run();

  return {
    id: packId,
    packCode: params.packCode,
    label,
    shareCode,
    totalCredits: credits,
    remainingCredits: credits,
    shareEnabled: true,
    perMemberLimit,
  };
}

export async function creditPaymentOrderAtomic(
  db: D1Database,
  params: {
    outTradeNo: string;
    transactionId?: string;
    paidAtMs?: number;
  }
): Promise<{ creditedNow: boolean; order: Record<string, unknown> | null }> {
  const now = params.paidAtMs ?? Date.now();
  const updateRes = await db
    .prepare(
      `UPDATE payment_orders
       SET status = 'paid',
           transaction_id = COALESCE(NULLIF(?, ''), transaction_id),
           paid_at = COALESCE(paid_at, ?),
           updated_at = ?
       WHERE out_trade_no = ? AND status = 'pending'`
    )
    .bind(params.transactionId || '', now, now, params.outTradeNo)
    .run();

  const order = await db
    .prepare('SELECT * FROM payment_orders WHERE out_trade_no = ?')
    .bind(params.outTradeNo)
    .first<Record<string, unknown>>();

  if (!order) {
    return { creditedNow: false, order: null };
  }

  if (updateRes.meta && updateRes.meta.changes === 1) {
    const userId = String(order.user_id);
    const packageId = String(order.package_id);
    const catalogItem = await db
      .prepare('SELECT code, category, name, duration_days, poi_credits, tier FROM pricing_catalog WHERE code = ?')
      .bind(packageId)
      .first<{
        code: string;
        category: string;
        name: string;
        duration_days: number;
        poi_credits: number;
        tier: string;
      }>();

    if (catalogItem && catalogItem.category === 'subscription') {
      let subMeta: { isUpgrade?: boolean; upgradedFromSubIds?: string[]; discountFen?: number } = {};
      try {
        if (order.meta_json) subMeta = JSON.parse(String(order.meta_json));
      } catch {
        subMeta = {};
      }
      const upgradedFromSubIds =
        subMeta.isUpgrade && Array.isArray(subMeta.upgradedFromSubIds)
          ? subMeta.upgradedFromSubIds.map(String)
          : undefined;
      await activateSubscriptionRecord(db, {
        userId,
        planCode: catalogItem.code,
        tier: catalogItem.tier,
        durationDays: Number(catalogItem.duration_days || 30),
        poiCredits: Number(catalogItem.poi_credits || 0),
        pointsCost: 0,
        upgradedFromSubIds,
        now,
      });
      const userRow = await db
        .prepare('SELECT points_balance FROM users WHERE id = ?')
        .bind(userId)
        .first<{ points_balance: number }>();
      const remark =
        subMeta.isUpgrade && Number(subMeta.discountFen || 0) > 0
          ? `微信直付差价升级 ${catalogItem.name}（抵扣精英 ¥${(Number(subMeta.discountFen) / 100).toFixed(2)}）`
          : `微信直付开通 ${catalogItem.name}`;
      await db
        .prepare(
          `INSERT INTO points_ledger (id, user_id, delta, balance_after, biz_type, ref_id, amount_fen, remark, created_at)
           VALUES (?, ?, 0, ?, 'sub_direct_pay', ?, ?, ?, ?)`
        )
        .bind(
          generateId('ptx'),
          userId,
          Number(userRow?.points_balance || 0),
          params.outTradeNo,
          Number(order.amount_fen || 0),
          remark,
          now
        )
        .run();
    } else if (catalogItem && catalogItem.category === 'pack') {
      let meta: { label?: string; perMemberLimit?: number | null } = {};
      try {
        if (order.meta_json) meta = JSON.parse(String(order.meta_json));
      } catch {
        meta = {};
      }
      await createReviewPackRecord(db, {
        userId,
        packCode: catalogItem.code,
        packName: catalogItem.name,
        label: meta.label,
        perMemberLimit: meta.perMemberLimit,
        credits: Number(catalogItem.poi_credits || 0),
        pointsCost: 0,
        now,
      });
      const userRow = await db
        .prepare('SELECT points_balance FROM users WHERE id = ?')
        .bind(userId)
        .first<{ points_balance: number }>();
      await db
        .prepare(
          `INSERT INTO points_ledger (id, user_id, delta, balance_after, biz_type, ref_id, amount_fen, remark, created_at)
           VALUES (?, ?, 0, ?, 'pack_direct_pay', ?, ?, ?, ?)`
        )
        .bind(
          generateId('ptx'),
          userId,
          Number(userRow?.points_balance || 0),
          params.outTradeNo,
          Number(order.amount_fen || 0),
          `微信直付购买 ${catalogItem.name}`,
          now
        )
        .run();
    } else {
      const totalPoints = Number(order.points_to_grant || 0);
      await grantPointsAtomic(db, {
        userId,
        delta: totalPoints,
        bizType: 'payment_order',
        refId: params.outTradeNo,
        amountFen: Number(order.amount_fen || 0),
        remark: `微信充值到账 (${packageId})`,
        now,
      });
    }
    return { creditedNow: true, order };
  }

  return { creditedNow: false, order };
}

export async function tryUnlockReferralActivationBonus(
  db: D1Database,
  inviteeUserId: string,
  trigger: 'daily_checkin' | 'poi_consume',
  now = Date.now()
): Promise<{ unlocked: boolean; inviterPoints: number; inviteePoints: number }> {
  const row = await db
    .prepare(
      `SELECT id, inviter_user_id, invitee_user_id, activation_inviter_points, activation_invitee_points
       FROM referral_rewards
       WHERE invitee_user_id = ? AND activated_at IS NULL
         AND (activation_inviter_points > 0 OR activation_invitee_points > 0)`
    )
    .bind(inviteeUserId)
    .first<{
      id: string;
      inviter_user_id: string;
      invitee_user_id: string;
      activation_inviter_points: number;
      activation_invitee_points: number;
    }>();

  if (!row) {
    return { unlocked: false, inviterPoints: 0, inviteePoints: 0 };
  }

  const inviterBonus = Math.max(0, Number(row.activation_inviter_points || 0));
  const inviteeBonus = Math.max(0, Number(row.activation_invitee_points || 0));
  const res = await db
    .prepare(
      `UPDATE referral_rewards
       SET activated_at = ?,
           activation_trigger = ?,
           inviter_points = inviter_points + activation_inviter_points,
           invitee_points = invitee_points + activation_invitee_points
       WHERE id = ? AND activated_at IS NULL`
    )
    .bind(now, trigger, row.id)
    .run();

  if (!res.meta || res.meta.changes !== 1) {
    return { unlocked: false, inviterPoints: 0, inviteePoints: 0 };
  }

  if (inviterBonus > 0) {
    await grantPointsAtomic(db, {
      userId: String(row.inviter_user_id),
      delta: inviterBonus,
      bizType: 'referral_activation_inviter',
      refId: inviteeUserId,
      remark: `受邀同事 ${inviteeUserId} 完成首用激活奖励`,
      now,
    });
  }

  if (inviteeBonus > 0) {
    await grantPointsAtomic(db, {
      userId: inviteeUserId,
      delta: inviteeBonus,
      bizType: 'referral_activation_invitee',
      refId: String(row.inviter_user_id),
      remark: `完成首用解锁邀请尾款（邀请人 ${row.inviter_user_id}）`,
      now,
    });
  }

  return {
    unlocked: true,
    inviterPoints: inviterBonus,
    inviteePoints: inviteeBonus,
  };
}

export async function bindReferralInternal(
  db: D1Database,
  env: Partial<AppEnv>,
  params: {
    inviteeUserId: string;
    inviteCode: string;
    now?: number;
  }
): Promise<{
  ok: boolean;
  error?: string;
  inviterPoints?: number;
  inviteePoints?: number;
  pendingActivationPoints?: number;
  activated?: boolean;
}> {
  const now = params.now ?? Date.now();
  const cleanCode = String(params.inviteCode || '').trim().toUpperCase();
  if (!cleanCode) {
    return { ok: false, error: '请输入有效的邀请码' };
  }

  const invitee = await db
    .prepare('SELECT id, invited_by, created_at FROM users WHERE id = ?')
    .bind(params.inviteeUserId)
    .first<{ id: string; invited_by: string | null; created_at: number }>();

  if (!invitee) {
    return { ok: false, error: '当前用户不存在' };
  }
  if (invitee.invited_by) {
    return { ok: false, error: '该工号已绑定过邀请码，不可重复领取' };
  }
  if (now - Number(invitee.created_at) > 7 * DAY_MS) {
    return { ok: false, error: '仅限新工号首次建档 7 天内绑定邀请码' };
  }

  const inviter = await db
    .prepare('SELECT id, invite_code FROM users WHERE id = ? OR invite_code = ?')
    .bind(cleanCode, cleanCode)
    .first<{ id: string; invite_code: string }>();

  if (!inviter) {
    return { ok: false, error: '邀请人工号不存在，请核对后重试' };
  }
  if (inviter.id === invitee.id) {
    return { ok: false, error: '不能填写自己的工号' };
  }

  const split = getReferralRewardSplit(env);
  const updateInvitee = await db
    .prepare(
      `UPDATE users
       SET invited_by = ?, invited_at = ?, updated_at = ?
       WHERE id = ? AND invited_by IS NULL`
    )
    .bind(inviter.id, now, now, invitee.id)
    .run();

  if (!updateInvitee.meta || updateInvitee.meta.changes !== 1) {
    return { ok: false, error: '该工号已绑定过邀请码' };
  }

  await db
    .prepare(
      `INSERT INTO referral_rewards (
         id, inviter_user_id, invitee_user_id, inviter_points, invitee_points,
         activation_inviter_points, activation_invitee_points, activated_at, activation_trigger, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, '', ?)`
    )
    .bind(
      generateId('ref'),
      inviter.id,
      invitee.id,
      split.bindInviter,
      split.bindInvitee,
      split.activateInviter,
      split.activateInvitee,
      now
    )
    .run();

  await grantPointsAtomic(db, {
    userId: inviter.id,
    delta: split.bindInviter,
    bizType: 'referral_inviter',
    refId: invitee.id,
    remark: `邀请同事 ${invitee.id} 注册奖励（首用后再得 +${split.activateInviter} 积分）`,
    now,
  });

  await grantPointsAtomic(db, {
    userId: invitee.id,
    delta: split.bindInvitee,
    bizType: 'referral_invitee',
    refId: inviter.id,
    remark: `受邀注册奖励（邀请人 ${inviter.id}，首用后再得 +${split.activateInvitee} 积分）`,
    now,
  });

  let inviterPoints = split.bindInviter;
  let inviteePoints = split.bindInvitee;
  let activated = false;

  // 若受邀人在绑定前已完成过建议书打卡或保单检视，立即解锁尾款
  const priorCheckin = await db
    .prepare('SELECT checkin_date FROM daily_checkins WHERE user_id = ? LIMIT 1')
    .bind(invitee.id)
    .first<{ checkin_date: string }>();
  const priorPoi = !priorCheckin
    ? await db
        .prepare('SELECT id FROM poi_usage_logs WHERE user_id = ? LIMIT 1')
        .bind(invitee.id)
        .first<{ id: string }>()
    : null;

  if (priorCheckin || priorPoi) {
    const unlock = await tryUnlockReferralActivationBonus(
      db,
      invitee.id,
      priorCheckin ? 'daily_checkin' : 'poi_consume',
      now
    );
    if (unlock.unlocked) {
      inviterPoints += unlock.inviterPoints;
      inviteePoints += unlock.inviteePoints;
      activated = true;
    }
  }

  return {
    ok: true,
    inviterPoints,
    inviteePoints,
    pendingActivationPoints: activated ? 0 : split.activateInvitee,
    activated,
  };
}

export type ActivityRewardGrant =
  | {
      type: 'subscription';
      planCode: string;
      tier: 'basic' | 'pro';
      durationDays: number;
      poiCredits: number;
      label: string;
    }
  | {
      type: 'pack';
      packCode: string;
      packName: string;
      credits: number;
      label: string;
    };

export interface ActivityTaskDef {
  code: string;
  group: 'onboarding' | 'growth' | 'ai' | 'weekly' | 'referral';
  title: string;
  description: string;
  points: number;
  target: number;
  weekly?: boolean;
  rewardBadge?: string;
  rewardGrant?: ActivityRewardGrant;
}

export function getShanghaiWeekStartInfo(now = Date.now()): { weekKey: string; startDateStr: string; startMs: number } {
  const tzOffsetMs = 8 * 60 * 60 * 1000;
  const localMs = now + tzOffsetMs;
  const d = new Date(localMs);
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const mondayLocal = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diffToMonday));
  const y = mondayLocal.getUTCFullYear();
  const m = String(mondayLocal.getUTCMonth() + 1).padStart(2, '0');
  const dt = String(mondayLocal.getUTCDate()).padStart(2, '0');
  const startDateStr = `${y}-${m}-${dt}`;
  const startMs = mondayLocal.getTime() - tzOffsetMs;

  // ISO week number for readable key (e.g., 2026W53)
  const thursday = new Date(mondayLocal.getTime() + 3 * DAY_MS);
  const isoYear = thursday.getUTCFullYear();
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4.getTime() - (jan4Day - 1) * DAY_MS);
  const weekNo = Math.max(1, Math.floor((mondayLocal.getTime() - week1Monday.getTime()) / (7 * DAY_MS)) + 1);
  const weekKey = `${isoYear}W${String(weekNo).padStart(2, '0')}`;

  return { weekKey, startDateStr, startMs };
}

export const ACTIVITY_TASKS: ActivityTaskDef[] = [
  // 新手成长 (onboarding)
  {
    code: 'profile_complete',
    group: 'onboarding',
    title: '完善顾问名片',
    description: '填写姓名、职级头衔与联系方式并保存名片',
    points: 200,
    target: 1,
  },
  {
    code: 'profile_assets',
    group: 'onboarding',
    title: '上传头像或微信二维码',
    description: '在名片配置中上传个人形象照或微信二维码',
    points: 150,
    target: 1,
  },
  {
    code: 'checkin_3d',
    group: 'onboarding',
    title: '累计 3 天生成建议书',
    description: '在 NewSIS 累计完成 3 天生成建议书打卡',
    points: 300,
    target: 3,
  },
  {
    code: 'first_poi',
    group: 'onboarding',
    title: '完成首次保单检视',
    description: '使用保单检视功能生成 1 份家庭保单体检报告',
    points: 500,
    target: 1,
  },
  // 日常进阶 (growth)
  {
    code: 'checkin_7d',
    group: 'growth',
    title: '累计 7 天生成建议书',
    description: '在 NewSIS 累计完成 7 天生成建议书打卡',
    points: 500,
    target: 7,
  },
  {
    code: 'checkin_14d',
    group: 'growth',
    title: '累计 14 天生成建议书',
    description: '在 NewSIS 累计完成 14 天生成建议书打卡',
    points: 800,
    target: 14,
  },
  {
    code: 'checkin_30d',
    group: 'growth',
    title: '累计 30 天生成建议书',
    description: '在 NewSIS 累计完成 30 天生成建议书打卡',
    points: 1500,
    target: 30,
  },
  {
    code: 'poi_5',
    group: 'growth',
    title: '累计 5 次保单检视',
    description: '累计生成 5 份家庭保单体检报告',
    points: 600,
    target: 5,
  },
  {
    code: 'poi_20',
    group: 'growth',
    title: '累计 20 次保单检视',
    description: '累计生成 20 份家庭保单体检报告',
    points: 1200,
    target: 20,
  },
  {
    code: 'pack_share_first',
    group: 'growth',
    title: '团队共享达人',
    description: '名下检视补充包被至少 1 位团队成员领取使用',
    points: 300,
    target: 1,
  },
  // AI 与共创 (ai)
  {
    code: 'ai_first_use',
    group: 'ai',
    title: '体验 AI 智能创建',
    description: '首次使用 AI 智能创建助手完成需求解析',
    points: 200,
    target: 1,
  },
  {
    code: 'ai_use_10',
    group: 'ai',
    title: 'AI 配单高频顾问',
    description: '累计使用 AI 智能创建助手完成 10 次分析',
    points: 400,
    target: 10,
  },
  {
    code: 'strategy_publish',
    group: 'ai',
    title: '发布 1 个共享策略',
    description: '在策略大厅公开发布 1 个原创配单策略',
    points: 500,
    target: 1,
  },
  {
    code: 'strategy_star_3',
    group: 'ai',
    title: '收藏 3 个精选策略',
    description: '在策略大厅为 3 个喜欢的高赞策略点星收藏',
    points: 150,
    target: 3,
  },
  {
    code: 'strategy_pr_merged',
    group: 'ai',
    title: '策略 PR 被采纳合并',
    description: '向他人策略提交改进 PR 并被作者合并采纳',
    points: 800,
    target: 1,
  },
  // 每周循环任务 (weekly)
  {
    code: 'weekly_checkin_3d',
    group: 'weekly',
    title: '本周完成 3 天建议书',
    description: '本周（周一至周日）累计 3 天生成建议书，每周可领',
    points: 200,
    target: 3,
    weekly: true,
    rewardBadge: '周常 +200 积分',
  },
  {
    code: 'weekly_poi_2',
    group: 'weekly',
    title: '本周完成 2 次保单检视',
    description: '本周（周一至周日）完成 2 次保单检视，每周可领',
    points: 250,
    target: 2,
    weekly: true,
    rewardBadge: '周常 +250 积分',
  },
  // 邀请里程碑 (referral) — 保留既有 task_code（invite_3 / invite_10 / invite_30）以兼容历史领取记录防重领
  {
    code: 'invite_3',
    group: 'referral',
    title: '助理经理 · 邀请 1 位同事',
    description: '累计 1 位受邀同事完成首用激活，加赠 1 个月精英会员',
    points: 0,
    target: 1,
    rewardBadge: '赠 1个月精英会员',
    rewardGrant: {
      type: 'subscription',
      planCode: 'basic_monthly',
      tier: 'basic',
      durationDays: 30,
      poiCredits: 0,
      label: '1个月精英会员',
    },
  },
  {
    code: 'invite_10',
    group: 'referral',
    title: '业务经理 · 邀请 4 位同事',
    description: '累计 4 位受邀同事完成首用激活，加赠 1 个月销冠会员',
    points: 0,
    target: 4,
    rewardBadge: '赠 1个月销冠会员',
    rewardGrant: {
      type: 'subscription',
      planCode: 'pro_monthly',
      tier: 'pro',
      durationDays: 30,
      poiCredits: 12,
      label: '1个月销冠会员',
    },
  },
  {
    code: 'invite_30',
    group: 'referral',
    title: '业务处经理 · 邀请 20 位同事',
    description: '累计 20 位受邀同事完成首用激活，加赠 100 次检视补充包',
    points: 0,
    target: 20,
    rewardBadge: '赠 100次检视补充包',
    rewardGrant: {
      type: 'pack',
      packCode: 'pack_100',
      packName: '检视补充包 · 100 次团队包',
      credits: 100,
      label: '100次检视补充包',
    },
  },
];

export async function getUserActivities(db: D1Database, userId: string, now = Date.now()) {
  const week = getShanghaiWeekStartInfo(now);

  const [
    user,
    checkinRow,
    weeklyCheckinRow,
    poiRow,
    weeklyPoiRow,
    refRow,
    aiUseRow,
    stratPubRow,
    stratStarRow,
    stratPrMergedRow,
    packShareRow,
    claimRes,
  ] = await Promise.all([
    db
      .prepare('SELECT display_name, title, contact, avatar_key, qrcode_key FROM users WHERE id = ?')
      .bind(userId)
      .first<{ display_name: string; title: string; contact: string; avatar_key: string; qrcode_key: string }>(),
    db
      .prepare('SELECT COUNT(*) AS cnt FROM daily_checkins WHERE user_id = ?')
      .bind(userId)
      .first<{ cnt: number }>(),
    db
      .prepare('SELECT COUNT(*) AS cnt FROM daily_checkins WHERE user_id = ? AND checkin_date >= ?')
      .bind(userId, week.startDateStr)
      .first<{ cnt: number }>(),
    db
      .prepare('SELECT COUNT(*) AS cnt FROM poi_usage_logs WHERE user_id = ?')
      .bind(userId)
      .first<{ cnt: number }>(),
    db
      .prepare('SELECT COUNT(*) AS cnt FROM poi_usage_logs WHERE user_id = ? AND created_at >= ?')
      .bind(userId, week.startMs)
      .first<{ cnt: number }>(),
    db
      .prepare(
        `SELECT COUNT(*) AS cnt
         FROM referral_rewards
         WHERE inviter_user_id = ?
           AND (activated_at IS NOT NULL OR activation_inviter_points = 0)`
      )
      .bind(userId)
      .first<{ cnt: number }>(),
    db
      .prepare('SELECT COUNT(*) AS cnt FROM ai_usage_logs WHERE user_id = ?')
      .bind(userId)
      .first<{ cnt: number }>(),
    db
      .prepare('SELECT COUNT(*) AS cnt FROM ai_shared_strategies WHERE author_user_id = ?')
      .bind(userId)
      .first<{ cnt: number }>(),
    db
      .prepare('SELECT COUNT(*) AS cnt FROM ai_strategy_stars WHERE user_id = ?')
      .bind(userId)
      .first<{ cnt: number }>(),
    db
      .prepare("SELECT COUNT(*) AS cnt FROM ai_strategy_prs WHERE author_user_id = ? AND status = 'merged'")
      .bind(userId)
      .first<{ cnt: number }>(),
    db
      .prepare(
        `SELECT COUNT(*) AS cnt
         FROM review_pack_members m
         INNER JOIN review_packs p ON p.id = m.pack_id
         WHERE p.owner_user_id = ? AND m.user_id != ?`
      )
      .bind(userId, userId)
      .first<{ cnt: number }>(),
    db
      .prepare('SELECT task_code, points_earned, claimed_at FROM user_activity_claims WHERE user_id = ?')
      .bind(userId)
      .all<{ task_code: string; points_earned: number; claimed_at: number }>(),
  ]);

  const profileComplete =
    Boolean(String(user?.display_name || '').trim()) &&
    Boolean(String(user?.title || '').trim()) &&
    Boolean(String(user?.contact || '').trim())
      ? 1
      : 0;
  const profileAssets =
    Boolean(String(user?.avatar_key || '').trim()) || Boolean(String(user?.qrcode_key || '').trim())
      ? 1
      : 0;
  const checkinDays = Math.max(0, Number(checkinRow?.cnt || 0));
  const weeklyCheckinDays = Math.max(0, Number(weeklyCheckinRow?.cnt || 0));
  const poiCount = Math.max(0, Number(poiRow?.cnt || 0));
  const weeklyPoiCount = Math.max(0, Number(weeklyPoiRow?.cnt || 0));
  const activatedInvites = Math.max(0, Number(refRow?.cnt || 0));
  const aiUseCount = Math.max(0, Number(aiUseRow?.cnt || 0));
  const stratPubCount = Math.max(0, Number(stratPubRow?.cnt || 0));
  const stratStarCount = Math.max(0, Number(stratStarRow?.cnt || 0));
  const stratPrMergedCount = Math.max(0, Number(stratPrMergedRow?.cnt || 0));
  const packShareCount = Math.max(0, Number(packShareRow?.cnt || 0));

  const claimMap = new Map<string, number>();
  for (const r of claimRes.results || []) {
    claimMap.set(String(r.task_code), Number(r.claimed_at || 0));
  }

  let claimableCount = 0;
  let totalClaimablePoints = 0;

  const tasks = ACTIVITY_TASKS.map((def) => {
    let rawProgress = 0;
    if (def.code === 'profile_complete') rawProgress = profileComplete;
    else if (def.code === 'profile_assets') rawProgress = profileAssets;
    else if (def.code === 'checkin_3d' || def.code === 'checkin_7d' || def.code === 'checkin_14d' || def.code === 'checkin_30d') rawProgress = checkinDays;
    else if (def.code === 'weekly_checkin_3d') rawProgress = weeklyCheckinDays;
    else if (def.code === 'first_poi' || def.code === 'poi_5' || def.code === 'poi_20') rawProgress = poiCount;
    else if (def.code === 'weekly_poi_2') rawProgress = weeklyPoiCount;
    else if (def.code === 'pack_share_first') rawProgress = packShareCount;
    else if (def.code === 'ai_first_use' || def.code === 'ai_use_10') rawProgress = aiUseCount;
    else if (def.code === 'strategy_publish') rawProgress = stratPubCount;
    else if (def.code === 'strategy_star_3') rawProgress = stratStarCount;
    else if (def.code === 'strategy_pr_merged') rawProgress = stratPrMergedCount;
    else rawProgress = activatedInvites;

    const claimKey = def.weekly ? `${def.code}__${week.weekKey}` : def.code;
    const progress = Math.min(def.target, rawProgress);
    const completed = rawProgress >= def.target;
    const claimedAt = claimMap.get(claimKey) || 0;
    const claimed = claimedAt > 0;
    const claimable = completed && !claimed;
    if (claimable) {
      claimableCount += 1;
      totalClaimablePoints += def.points;
    }

    return {
      code: def.code,
      group: def.group,
      title: def.title,
      description: def.description,
      points: def.points,
      weekly: Boolean(def.weekly),
      periodKey: def.weekly ? week.weekKey : '',
      rewardBadge: def.rewardBadge || '',
      rewardLabel: def.rewardGrant ? def.rewardGrant.label : '',
      progress,
      target: def.target,
      completed,
      claimed,
      claimable,
      claimedAt,
    };
  });

  return { tasks, claimableCount, totalClaimablePoints, weekKey: week.weekKey };
}

export async function claimUserActivity(
  db: D1Database,
  userId: string,
  taskCode: string,
  now = Date.now()
): Promise<{
  ok: boolean;
  code?: string;
  error?: string;
  taskCode?: string;
  pointsAdded?: number;
  rewardLabel?: string;
}> {
  const cleanCode = String(taskCode || '').trim();
  const def = ACTIVITY_TASKS.find((t) => t.code === cleanCode);
  if (!def) {
    return { ok: false, code: 'INVALID_TASK', error: '无效的活动任务' };
  }

  const summary = await getUserActivities(db, userId, now);
  const task = summary.tasks.find((t) => t.code === cleanCode);
  if (!task || !task.completed) {
    return { ok: false, code: 'TASK_NOT_COMPLETED', error: '尚未达到该活动的领取条件' };
  }
  if (task.claimed) {
    return { ok: false, code: 'ALREADY_CLAIMED', error: '该活动奖励已领取，不可重复领取' };
  }

  const claimKey = def.weekly && summary.weekKey ? `${def.code}__${summary.weekKey}` : def.code;
  const ins = await db
    .prepare(
      `INSERT OR IGNORE INTO user_activity_claims (user_id, task_code, points_earned, claimed_at)
       VALUES (?, ?, ?, ?)`
    )
    .bind(userId, claimKey, def.points, now)
    .run();

  if (!ins.meta || ins.meta.changes !== 1) {
    return { ok: false, code: 'ALREADY_CLAIMED', error: '该活动奖励已领取，不可重复领取' };
  }

  if (def.rewardGrant) {
    if (def.rewardGrant.type === 'subscription') {
      await activateSubscriptionRecord(db, {
        userId,
        planCode: def.rewardGrant.planCode,
        tier: def.rewardGrant.tier,
        durationDays: def.rewardGrant.durationDays,
        poiCredits: def.rewardGrant.poiCredits,
        pointsCost: 0,
        now,
      });
    } else if (def.rewardGrant.type === 'pack') {
      await createReviewPackRecord(db, {
        userId,
        packCode: def.rewardGrant.packCode,
        packName: def.rewardGrant.packName,
        credits: def.rewardGrant.credits,
        pointsCost: 0,
        now,
      });
    }

    const userRow = await db
      .prepare('SELECT points_balance FROM users WHERE id = ?')
      .bind(userId)
      .first<{ points_balance: number }>();
    await db
      .prepare(
        `INSERT INTO points_ledger (id, user_id, delta, balance_after, biz_type, ref_id, remark, created_at)
         VALUES (?, ?, 0, ?, 'activity_reward', ?, ?, ?)`
      )
      .bind(
        generateId('ptx'),
        userId,
        Number(userRow?.points_balance || 0),
        def.code,
        `活动加赠：${def.title}（${def.rewardGrant.label}）`,
        now
      )
      .run();
  }

  if (def.points > 0) {
    await grantPointsAtomic(db, {
      userId,
      delta: def.points,
      bizType: 'activity_reward',
      refId: def.code,
      remark: `活动奖励：${def.title}`,
      now,
    });
  }

  return {
    ok: true,
    taskCode: def.code,
    pointsAdded: def.points,
    rewardLabel: def.rewardGrant ? def.rewardGrant.label : '',
  };
}

export async function buildUserSnapshot(
  db: D1Database,
  userId: string,
  origin: string,
  env: Partial<AppEnv>,
  now = Date.now()
) {
  await refreshActiveSubscriptionCycle(db, userId, now);

  const user = await db
    .prepare('SELECT * FROM users WHERE id = ?')
    .bind(userId)
    .first<Record<string, unknown>>();
  if (!user) return null;

  const { results: activeSubs } = await db
    .prepare(
      `SELECT * FROM subscriptions
       WHERE user_id = ? AND status = 'active' AND expires_at > ?
       ORDER BY CASE WHEN tier = 'pro' THEN 2 ELSE 1 END DESC, expires_at DESC`
    )
    .bind(userId, now)
    .all<Record<string, unknown>>();

  const subs = activeSubs || [];
  let subscriptionTier: 'none' | 'basic' | 'pro' = 'none';
  let subscriptionExpiresAt = 0;
  let subscriptionPoiRemaining = 0;
  for (const s of subs) {
    const t = String(s.tier || '');
    const st = Number(s.started_at || 0);
    if (st > now) continue;
    if (t === 'pro') {
      subscriptionTier = 'pro';
      subscriptionPoiRemaining += Math.max(0, Number(s.cycle_poi_remaining || 0));
    } else if (t === 'basic' && subscriptionTier === 'none') {
      subscriptionTier = 'basic';
    }
  }
  if (subscriptionTier !== 'none') {
    for (const s of subs) {
      if (String(s.tier || '') === subscriptionTier) {
        subscriptionExpiresAt = Math.max(subscriptionExpiresAt, Number(s.expires_at || 0));
      }
    }
  }

  const trialExpiresAt = Number(user.trial_expires_at || 0);
  const trialActive = trialExpiresAt > now;
  const trialDaysLeft = trialActive ? Math.max(1, Math.ceil((trialExpiresAt - now) / DAY_MS)) : 0;
  const proposalProActive = trialActive || subscriptionTier === 'basic' || subscriptionTier === 'pro';

  const { results: ownPacks } = await db
    .prepare(
      `SELECT id, pack_code, label, share_code, share_enabled, per_member_limit, total_credits, remaining_credits, status, created_at
       FROM review_packs
       WHERE owner_user_id = ? AND status = 'active' AND remaining_credits > 0
       ORDER BY created_at ASC`
    )
    .bind(userId)
    .all<Record<string, unknown>>();

  const { results: sharedPacks } = await db
    .prepare(
      `SELECT p.id, p.owner_user_id, p.pack_code, p.label, p.share_code, p.share_enabled, p.per_member_limit,
              p.total_credits, p.remaining_credits, m.used_credits AS my_used_credits, m.member_limit AS my_member_limit,
              u.display_name AS owner_name, u.title AS owner_title
       FROM review_pack_members m
       JOIN review_packs p ON p.id = m.pack_id
       JOIN users u ON u.id = p.owner_user_id
       WHERE m.user_id = ? AND m.status = 'active' AND p.status = 'active' AND p.share_enabled = 1 AND p.remaining_credits > 0 AND p.owner_user_id != ?
       ORDER BY m.joined_at ASC`
    )
    .bind(userId, userId)
    .all<Record<string, unknown>>();

  const ownPacksRemaining = (ownPacks || []).reduce((acc, p) => acc + Math.max(0, Number(p.remaining_credits || 0)), 0);

  const availablePacks: Array<Record<string, unknown>> = [];
  for (const p of ownPacks || []) {
    availablePacks.push({
      id: String(p.id),
      scope: 'own',
      label: String(p.label || '我的补充包'),
      ownerUserId: userId,
      remainingCredits: Number(p.remaining_credits || 0),
      totalCredits: Number(p.total_credits || 0),
      shareCode: String(p.share_code || ''),
    });
  }

  let sharedPacksRemaining = 0;
  for (const p of sharedPacks || []) {
    const packRem = Math.max(0, Number(p.remaining_credits || 0));
    const effLimit =
      p.my_member_limit !== null && p.my_member_limit !== undefined
        ? Number(p.my_member_limit)
        : p.per_member_limit !== null && p.per_member_limit !== undefined
          ? Number(p.per_member_limit)
          : null;
    const myUsed = Math.max(0, Number(p.my_used_credits || 0));
    const usable = effLimit !== null ? Math.max(0, Math.min(packRem, effLimit - myUsed)) : packRem;
    if (usable > 0) {
      sharedPacksRemaining += usable;
      availablePacks.push({
        id: String(p.id),
        scope: 'shared',
        label: String(p.label || `${String(p.owner_name || p.owner_user_id)} 的团队包`),
        ownerUserId: String(p.owner_user_id),
        ownerName: String(p.owner_name || ''),
        ownerTitle: String(p.owner_title || ''),
        remainingCredits: packRem,
        usableCredits: usable,
        myUsedCredits: myUsed,
        myMemberLimit: effLimit,
      });
    }
  }

  const freeRemaining = Math.max(0, Number(user.free_poi_remaining || 0));
  const totalPoiRemaining = freeRemaining + subscriptionPoiRemaining + ownPacksRemaining + sharedPacksRemaining;

  const refCountRow = await db
    .prepare('SELECT COUNT(*) AS cnt, COALESCE(SUM(inviter_points), 0) AS total_pts FROM referral_rewards WHERE inviter_user_id = ?')
    .bind(userId)
    .first<{ cnt: number; total_pts: number }>();

  const checkin = await getCheckinStatus(db, userId, now);

  const devRow = await db
    .prepare(
      `SELECT COUNT(DISTINCT CASE WHEN device_id != '' THEN device_id ELSE token_hash END) AS cnt
       FROM sessions
       WHERE user_id = ? AND expires_at > ?`
    )
    .bind(userId, now)
    .first<{ cnt: number }>();

  const avatarKey = String(user.avatar_key || '');
  const qrcodeKey = String(user.qrcode_key || '');

  return {
    user: {
      agentCode: String(user.id),
      companyCode: String(user.company_code || ''),
      pointsBalance: Number(user.points_balance || 0),
      createdAt: Number(user.created_at || 0),
      activeDeviceCount: Math.max(1, Number(devRow?.cnt || 0)),
    },
    checkin,
    profile: {
      displayName: String(user.display_name || ''),
      title: String(user.title || ''),
      contact: String(user.contact || ''),
      bio: String(user.bio || ''),
      avatarKey,
      qrcodeKey,
      avatarUrl: buildMediaUrl(origin, avatarKey),
      qrcodeUrl: buildMediaUrl(origin, qrcodeKey),
    },
    entitlements: {
      proposalProActive,
      trialActive,
      trialDaysLeft,
      trialStartedAt: Number(user.trial_started_at || 0),
      trialExpiresAt,
      subscriptionTier,
      subscriptionExpiresAt,
    },
    poiQuota: {
      total: totalPoiRemaining,
      freeRemaining,
      subscriptionRemaining: subscriptionPoiRemaining,
      ownPacksRemaining,
      sharedPacksRemaining,
      availablePacks,
    },
    referral: {
      inviteCode: String(user.id),
      invitedBy: user.invited_by ? String(user.invited_by) : null,
      invitedCount: Number(refCountRow?.cnt || 0),
      totalEarnedPoints: Number(refCountRow?.total_pts || 0),
    },
    wechatPayConfigured: isWechatPayConfigured(env),
  };
}
