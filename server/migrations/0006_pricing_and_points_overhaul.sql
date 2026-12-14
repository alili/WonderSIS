-- WonderSIS 付费方案与积分体系重构（基准：10元 = 1,000 积分，直付买会员更优惠，两段式邀请防刷）

-- 1. 扩展 referral_rewards 表支持两段式激活发放（兼容历史已全额发放记录）
ALTER TABLE referral_rewards ADD COLUMN activation_inviter_points INTEGER NOT NULL DEFAULT 0;
ALTER TABLE referral_rewards ADD COLUMN activation_invitee_points INTEGER NOT NULL DEFAULT 0;
ALTER TABLE referral_rewards ADD COLUMN activated_at INTEGER;
ALTER TABLE referral_rewards ADD COLUMN activation_trigger TEXT NOT NULL DEFAULT '';

-- 2. 方案 A：停用微信现金充积分档位，避免大额充积分套利击穿会员直付优惠（保留历史订单引用兼容）
UPDATE pricing_catalog SET active = 0 WHERE category = 'recharge';

-- 3. 更新会员订阅与保单检视补充包目录（含新增小额积分专享兑换项）
INSERT INTO pricing_catalog (
  code, category, name, description, amount_fen, points_price, points_grant, bonus_points, duration_days, poi_credits, tier, badge, active, sort_order
) VALUES
  ('basic_trial_7d', 'subscription', '精英会员（7天体验）', '7 天建议书进阶功能全解锁，仅限活跃/邀请积分兑换尝鲜', 0, 800, 0, 0, 7, 0, 'basic', '积分专享', 1, 105),
  ('basic_monthly', 'subscription', '精英会员（月付）', '30 天建议书进阶功能：IRR/单利测算、表内 IRR 列、非保证实现率模拟、图表与导出', 2900, 3500, 0, 0, 30, 0, 'basic', '直付省¥6', 1, 110),
  ('basic_yearly', 'subscription', '精英会员（年付）', '365 天建议书进阶功能全解锁，微信直付仅 ¥249（较积分省 ¥71，较月付省 ¥99）', 24900, 32000, 0, 0, 365, 0, 'basic', '直付省¥71', 1, 120),
  ('pro_monthly', 'subscription', '销冠会员（月付）', '30 天精英会员全部功能 + 12 次保单检视额度（直付折合检视 3.0 元/次）', 6500, 7900, 0, 0, 30, 12, 'pro', '热门 · 省¥14', 1, 130),
  ('pro_yearly', 'subscription', '销冠会员（年付）', '365 天精英会员全部功能 + 每 30 天刷新 20 次检视（年 240 次，直付折合检视 1.41 元/次）', 58800, 75000, 0, 0, 365, 20, 'pro', '20次/月 · 省¥162', 1, 140),

  ('pack_1', 'pack', '单次检视券 · 1 次', '永久有效，仅限积分兑换（邀请 1 位好友可换 2 次，日常打卡半月可换 1 次）', 0, 500, 0, 0, 0, 1, '', '积分专享', 1, 205),
  ('pack_10', 'pack', '检视补充包 · 10 次', '永久有效，直付仅 ¥45（4.50 元/次）或 4,900 积分兑换，支持共享', 4500, 4900, 0, 0, 0, 10, '', '直付省¥4', 1, 210),
  ('pack_30', 'pack', '检视补充包 · 30 次', '永久有效，直付 ¥100（3.33 元/次）或 11,000 积分兑换，支持共享', 10000, 11000, 0, 0, 0, 30, '', '超值', 1, 220),
  ('pack_100', 'pack', '检视补充包 · 100 次团队包', '永久有效，直付 ¥300（3.00 元/次）或 33,000 积分兑换，主管统一采购与用量看板', 30000, 33000, 0, 0, 0, 100, '', '团队首选', 1, 230)
ON CONFLICT(code) DO UPDATE SET
  category = excluded.category,
  name = excluded.name,
  description = excluded.description,
  amount_fen = excluded.amount_fen,
  points_price = excluded.points_price,
  points_grant = excluded.points_grant,
  bonus_points = excluded.bonus_points,
  duration_days = excluded.duration_days,
  poi_credits = excluded.poi_credits,
  tier = excluded.tier,
  badge = excluded.badge,
  active = excluded.active,
  sort_order = excluded.sort_order;
