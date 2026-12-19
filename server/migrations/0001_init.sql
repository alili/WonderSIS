-- WonderSIS 商业化账号、顾问名片、积分与订阅、共享补充包与邀请奖励初始化表结构

-- 1. 用户主表（以标准化登录工号作为唯一用户 ID）
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  company_code TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  contact TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  avatar_key TEXT NOT NULL DEFAULT '',
  qrcode_key TEXT NOT NULL DEFAULT '',
  points_balance INTEGER NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
  free_poi_remaining INTEGER NOT NULL DEFAULT 3 CHECK (free_poi_remaining >= 0),
  trial_started_at INTEGER NOT NULL,
  trial_expires_at INTEGER NOT NULL,
  invite_code TEXT NOT NULL UNIQUE,
  invited_by TEXT,
  invited_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- 2. 设备会话表
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  device_id TEXT NOT NULL DEFAULT '',
  client_type TEXT NOT NULL DEFAULT 'chrome-ext',
  last_seen_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- 3. 订阅记录表
CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  plan_code TEXT NOT NULL,
  tier TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  started_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  cycle_poi_quota INTEGER NOT NULL DEFAULT 0,
  cycle_poi_remaining INTEGER NOT NULL DEFAULT 0 CHECK (cycle_poi_remaining >= 0),
  cycle_reset_at INTEGER,
  points_cost INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_status ON subscriptions(user_id, status, expires_at);

-- 4. 积分账本表（不可变流水）
CREATE TABLE IF NOT EXISTS points_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  biz_type TEXT NOT NULL,
  ref_id TEXT NOT NULL DEFAULT '',
  amount_fen INTEGER NOT NULL DEFAULT 0,
  remark TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_points_ledger_user ON points_ledger(user_id, created_at DESC);

-- 5. 保单检视补充包表（支持多人共享）
CREATE TABLE IF NOT EXISTS review_packs (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id),
  pack_code TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  share_code TEXT NOT NULL UNIQUE,
  share_enabled INTEGER NOT NULL DEFAULT 1,
  per_member_limit INTEGER,
  total_credits INTEGER NOT NULL,
  remaining_credits INTEGER NOT NULL CHECK (remaining_credits >= 0),
  points_cost INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  expires_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_review_packs_owner ON review_packs(owner_user_id, created_at DESC);

-- 6. 补充包共享成员登记表
CREATE TABLE IF NOT EXISTS review_pack_members (
  pack_id TEXT NOT NULL REFERENCES review_packs(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'active',
  used_credits INTEGER NOT NULL DEFAULT 0,
  member_limit INTEGER,
  joined_at INTEGER NOT NULL,
  last_used_at INTEGER,
  PRIMARY KEY (pack_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_pack_members_user ON review_pack_members(user_id, status);

-- 7. 保单检视使用流水表（24h 防重扣 + 主管用量明细看板）
CREATE TABLE IF NOT EXISTS poi_usage_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  source_type TEXT NOT NULL,
  source_id TEXT NOT NULL DEFAULT '',
  report_hash TEXT NOT NULL,
  file_count INTEGER NOT NULL DEFAULT 1,
  credits_used INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_poi_usage_dedup ON poi_usage_logs(user_id, report_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_poi_usage_source ON poi_usage_logs(source_type, source_id, created_at DESC);

-- 8. 积分充值卡密表
CREATE TABLE IF NOT EXISTS recharge_cards (
  code TEXT PRIMARY KEY,
  points INTEGER NOT NULL CHECK (points > 0),
  batch_no TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'unused',
  redeemed_by TEXT REFERENCES users(id),
  redeemed_at INTEGER,
  expires_at INTEGER,
  created_at INTEGER NOT NULL
);

-- 9. 微信支付订单表
CREATE TABLE IF NOT EXISTS payment_orders (
  out_trade_no TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  package_id TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'wechat_v3',
  amount_fen INTEGER NOT NULL,
  points_to_grant INTEGER NOT NULL,
  bonus_points INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  code_url TEXT NOT NULL DEFAULT '',
  transaction_id TEXT NOT NULL DEFAULT '',
  meta_json TEXT NOT NULL DEFAULT '',
  paid_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_payment_orders_user ON payment_orders(user_id, created_at DESC);

-- 10. 邀请奖励记录表（双边幂等防重 + 两段式激活发放）
CREATE TABLE IF NOT EXISTS referral_rewards (
  id TEXT PRIMARY KEY,
  inviter_user_id TEXT NOT NULL REFERENCES users(id),
  invitee_user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
  inviter_points INTEGER NOT NULL,
  invitee_points INTEGER NOT NULL,
  activation_inviter_points INTEGER NOT NULL DEFAULT 0,
  activation_invitee_points INTEGER NOT NULL DEFAULT 0,
  activated_at INTEGER,
  activation_trigger TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

-- 12. 每日签到记录表（按北京时间自然日防重）
CREATE TABLE IF NOT EXISTS daily_checkins (
  user_id TEXT NOT NULL REFERENCES users(id),
  checkin_date TEXT NOT NULL,
  points_earned INTEGER NOT NULL DEFAULT 50,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, checkin_date)
);

-- 13. 积分活动任务领取记录表
CREATE TABLE IF NOT EXISTS user_activity_claims (
  user_id TEXT NOT NULL REFERENCES users(id),
  task_code TEXT NOT NULL,
  points_earned INTEGER NOT NULL CHECK (points_earned >= 0),
  claimed_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, task_code)
);

-- 11. 定价与权益目录表（1 元 = 100 积分）
CREATE TABLE IF NOT EXISTS pricing_catalog (
  code TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  amount_fen INTEGER NOT NULL DEFAULT 0,
  points_price INTEGER NOT NULL DEFAULT 0,
  points_grant INTEGER NOT NULL DEFAULT 0,
  bonus_points INTEGER NOT NULL DEFAULT 0,
  duration_days INTEGER NOT NULL DEFAULT 0,
  poi_credits INTEGER NOT NULL DEFAULT 0,
  tier TEXT NOT NULL DEFAULT '',
  badge TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO pricing_catalog (
  code, category, name, description, amount_fen, points_price, points_grant, bonus_points, duration_days, poi_credits, tier, badge, active, sort_order
) VALUES
  ('recharge_10', 'recharge', '1,000 积分补差包', '¥10 微信直充 1,000 积分（可换 2 次检视或 7 天精英体验）', 1000, 0, 1000, 0, 0, 0, '', '补差小包', 1, 10),
  ('recharge_30', 'recharge', '3,200 积分充值包', '¥30 微信扫码直充，含额外赠送 200 积分', 3000, 0, 3200, 200, 0, 0, '', '多赠 200', 0, 15),
  ('recharge_50', 'recharge', '5,500 积分进阶包', '¥50 含赠 500 积分（+10%，刚好换 10 次包 + 1 次检视）', 5000, 0, 5500, 500, 0, 0, '', '多赠 500', 1, 20),
  ('recharge_100', 'recharge', '11,500 积分超值包', '¥100 含赠 1,500 积分（+15%，刚好换销冠月 + 精英月）', 10000, 0, 11500, 1500, 0, 0, '', '多赠 1,500', 1, 30),
  ('recharge_300', 'recharge', '35,000 积分团队包', '¥300 含赠 5,000 积分（+16.7%，刚好换精英年 + 10 次包）', 30000, 0, 35000, 5000, 0, 0, '', '多赠 5,000', 1, 40),

  ('basic_trial_7d', 'subscription', '精英会员（7天体验）', '7 天建议书进阶功能全解锁，仅限活动/邀请积分兑换尝鲜', 0, 1000, 0, 0, 7, 0, 'basic', '积分专享', 1, 105),
  ('basic_monthly', 'subscription', '精英会员（月付）', '30 天建议书进阶功能：IRR/单利测算、表内 IRR 列、非保证实现率模拟、图表与导出', 2900, 3500, 0, 0, 30, 0, 'basic', '直付省¥6', 1, 110),
  ('basic_yearly', 'subscription', '精英会员（年付）', '365 天建议书进阶功能全解锁，微信直付仅 ¥249（较积分省 ¥51，较月付省 ¥99）', 24900, 30000, 0, 0, 365, 0, 'basic', '直付省¥51', 1, 120),
  ('pro_monthly', 'subscription', '销冠会员（月付）', '30 天精英会员全部功能 + 12 次保单检视额度（直付折合检视 2.5 元/次）', 5900, 8000, 0, 0, 30, 12, 'pro', '热门 · 省¥21', 1, 130),
  ('pro_yearly', 'subscription', '销冠会员（年付）', '365 天精英会员全部功能 + 每 30 天刷新 20 次检视（年 240 次，直付折合检视 1.04 元/次）', 49800, 72000, 0, 0, 365, 20, 'pro', '20次/月 · 省¥222', 1, 140),

  ('pack_1', 'pack', '单次检视券 · 1 次', '永久有效，仅限积分兑换（连续打卡 1 周或邀请 1 人绑定即可立换 1 次）', 0, 500, 0, 0, 0, 1, '', '积分专享', 1, 205),
  ('pack_10', 'pack', '检视补充包 · 10 次', '永久有效，直付仅 ¥40（4.00 元/次）或 5,000 积分兑换，支持团队共享', 4000, 5000, 0, 0, 0, 10, '', '直付省¥10', 1, 210),
  ('pack_30', 'pack', '检视补充包 · 30 次', '永久有效，直付 ¥100（3.33 元/次）或 12,000 积分兑换，支持团队共享', 10000, 12000, 0, 0, 0, 30, '', '直付省¥20', 1, 220),
  ('pack_100', 'pack', '检视补充包 · 100 次团队包', '永久有效，直付 ¥300（3.00 元/次）或 36,000 积分兑换，主管统一采购与用量看板', 30000, 36000, 0, 0, 0, 100, '', '直付省¥60', 1, 230);
