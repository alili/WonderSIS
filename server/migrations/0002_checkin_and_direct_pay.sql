-- 每日签到记录表 + 支付订单扩展元数据 + 年付进阶订阅每月赠送 20 次保单检视
ALTER TABLE payment_orders ADD COLUMN meta_json TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS daily_checkins (
  user_id TEXT NOT NULL REFERENCES users(id),
  checkin_date TEXT NOT NULL,
  points_earned INTEGER NOT NULL DEFAULT 50,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, checkin_date)
);

UPDATE pricing_catalog
SET description = '365 天基础订阅全部功能 + 每 30 天自动刷新 20 次保单检视额度',
    poi_credits = 20
WHERE code = 'pro_yearly';
