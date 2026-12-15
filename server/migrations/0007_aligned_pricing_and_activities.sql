-- WonderSIS 零零头 500 积分网格定价、游戏阶梯充值与积分活动中心

-- 1. 新增用户积分活动领取记录表（联合主键保证幂等不重领）
CREATE TABLE IF NOT EXISTS user_activity_claims (
  user_id TEXT NOT NULL REFERENCES users(id),
  task_code TEXT NOT NULL,
  points_earned INTEGER NOT NULL CHECK (points_earned > 0),
  claimed_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, task_code)
);

-- 2. 停用旧的 recharge_30 档位（保留历史订单兼容）
UPDATE pricing_catalog SET active = 0 WHERE code = 'recharge_30';

-- 3. 更新游戏阶梯充值、会员订阅与保单检视补充包目录（全部 500/1000 整倍数且严格防套利）
INSERT INTO pricing_catalog (
  code, category, name, description, amount_fen, points_price, points_grant, bonus_points, duration_days, poi_credits, tier, badge, active, sort_order
) VALUES
  ('recharge_10', 'recharge', '1,000 积分补差包', '¥10 微信直充 1,000 积分（可换 2 次检视或 7 天精英体验）', 1000, 0, 1000, 0, 0, 0, '', '补差小包', 1, 10),
  ('recharge_50', 'recharge', '5,500 积分进阶包', '¥50 含赠 500 积分（+10%，刚好换 10 次包 + 1 次检视）', 5000, 0, 5500, 500, 0, 0, '', '多赠 500', 1, 20),
  ('recharge_100', 'recharge', '11,500 积分超值包', '¥100 含赠 1,500 积分（+15%，刚好换销冠月 + 精英月）', 10000, 0, 11500, 1500, 0, 0, '', '多赠 1,500', 1, 30),
  ('recharge_300', 'recharge', '35,000 积分团队包', '¥300 含赠 5,000 积分（+16.7%，刚好换精英年 + 10 次包）', 30000, 0, 35000, 5000, 0, 0, '', '多赠 5,000', 1, 40),

  ('basic_trial_7d', 'subscription', '精英会员（7天体验）', '7 天建议书进阶功能全解锁，仅限活动/邀请积分兑换尝鲜', 0, 1000, 0, 0, 7, 0, 'basic', '积分专享', 1, 105),
  ('basic_monthly', 'subscription', '精英会员（月付）', '30 天建议书进阶功能：IRR/单利测算、表内 IRR 列、非保证实现率模拟、图表与导出', 2900, 3500, 0, 0, 30, 0, 'basic', '直付省¥6', 1, 110),
  ('basic_yearly', 'subscription', '精英会员（年付）', '365 天建议书进阶功能全解锁，微信直付仅 ¥249（较积分省 ¥51，较月付省 ¥99）', 24900, 30000, 0, 0, 365, 0, 'basic', '直付省¥51', 1, 120),
  ('pro_monthly', 'subscription', '销冠会员（月付）', '30 天精英会员全部功能 + 12 次保单检视额度（直付折合检视 3.0 元/次）', 6500, 8000, 0, 0, 30, 12, 'pro', '热门 · 省¥15', 1, 130),
  ('pro_yearly', 'subscription', '销冠会员（年付）', '365 天精英会员全部功能 + 每 30 天刷新 20 次检视（年 240 次，直付折合检视 1.41 元/次）', 58800, 72000, 0, 0, 365, 20, 'pro', '20次/月 · 省¥132', 1, 140),

  ('pack_1', 'pack', '单次检视券 · 1 次', '永久有效，仅限积分兑换（连续打卡 1 周或邀请 1 人绑定即可立换 1 次）', 0, 500, 0, 0, 0, 1, '', '积分专享', 1, 205),
  ('pack_10', 'pack', '检视补充包 · 10 次', '永久有效，直付仅 ¥40（4.00 元/次）或 5,000 积分兑换，支持团队共享', 4000, 5000, 0, 0, 0, 10, '', '直付省¥10', 1, 210),
  ('pack_30', 'pack', '检视补充包 · 30 次', '永久有效，直付 ¥100（3.33 元/次）或 12,000 积分兑换，支持团队共享', 10000, 12000, 0, 0, 0, 30, '', '直付省¥20', 1, 220),
  ('pack_100', 'pack', '检视补充包 · 100 次团队包', '永久有效，直付 ¥300（3.00 元/次）或 36,000 积分兑换，主管统一采购与用量看板', 30000, 36000, 0, 0, 0, 100, '', '直付省¥60', 1, 230)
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
