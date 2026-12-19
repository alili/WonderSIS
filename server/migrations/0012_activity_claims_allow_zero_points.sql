-- 允许直接加赠会员/检视补充包的活动任务写入 points_earned = 0 的领取记录
CREATE TABLE IF NOT EXISTS user_activity_claims_new (
  user_id TEXT NOT NULL REFERENCES users(id),
  task_code TEXT NOT NULL,
  points_earned INTEGER NOT NULL CHECK (points_earned >= 0),
  claimed_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, task_code)
);

INSERT OR IGNORE INTO user_activity_claims_new (user_id, task_code, points_earned, claimed_at)
SELECT user_id, task_code, points_earned, claimed_at FROM user_activity_claims;

DROP TABLE user_activity_claims;
ALTER TABLE user_activity_claims_new RENAME TO user_activity_claims;
