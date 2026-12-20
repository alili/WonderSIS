-- 策略描述化（narrative + JSON）与类 Git 协作（Star / Fork / PR Merge）表结构

ALTER TABLE ai_shared_strategies ADD COLUMN narrative TEXT NOT NULL DEFAULT '';
ALTER TABLE ai_shared_strategies ADD COLUMN parent_id TEXT NOT NULL DEFAULT '';
ALTER TABLE ai_shared_strategies ADD COLUMN parent_share_code TEXT NOT NULL DEFAULT '';
ALTER TABLE ai_shared_strategies ADD COLUMN star_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE ai_shared_strategies ADD COLUMN fork_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE ai_shared_strategies ADD COLUMN version INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS ai_strategy_stars (
  strategy_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (strategy_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_ai_strategy_stars_user ON ai_strategy_stars(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ai_strategy_prs (
  id TEXT PRIMARY KEY,
  target_strategy_id TEXT NOT NULL,
  source_strategy_id TEXT NOT NULL DEFAULT '',
  author_user_id TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT '顾问贡献',
  title TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  proposed_narrative TEXT NOT NULL DEFAULT '',
  proposed_rules_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'open',
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0,
  resolved_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_ai_strategy_prs_target ON ai_strategy_prs(target_strategy_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_strategy_prs_author ON ai_strategy_prs(author_user_id, created_at DESC);

UPDATE ai_shared_strategies
SET
  narrative = '• 18-60岁有税优/节税需求人群：优先用足每年12,000元个人养老金抵扣额度，主配「友邦利享年年2026」，20年交、65周岁起领至85周岁，兼顾长期确定现金流与税优规划。\n• 预算仍充足时：可叠加百万医疗兜底大额住院风险，或补充重疾保障完善健康防线。',
  star_count = 36,
  fork_count = 12
WHERE id = 'strat_official_pension20' AND narrative = '';

UPDATE ai_shared_strategies
SET
  narrative = '• 20-45岁年轻工薪/刚需家庭（年预算2万元以内）：优先用高性价比百万医疗（智选康惠/惠享）兜底大额住院费用。\n• 收入责任较重人群：搭配「友如意重疾保障计划」50万保额、20年交平衡缴费压力。\n• 给学龄前儿童配置：可先做医疗+少儿重疾基础保障，预算有余再规划教育金储蓄。',
  star_count = 29,
  fork_count = 9
WHERE id = 'strat_official_family_core' AND narrative = '';

UPDATE ai_shared_strategies
SET
  narrative = '• 30-60岁中高预算家庭（年预算3万元以上）：医疗层升级为「传世无忧高端医疗」，覆盖公立特需/国际部直付资源。\n• 税优与退休规划：优先配置「友邦利享年年2026（个人养老金）」年交12,000元、20年交、65周岁起领至85周岁。\n• 结余预算：根据家庭结构补充养老年金或稳健增额终身寿，兼顾退休现金流与长期资产安排。',
  star_count = 24,
  fork_count = 7
WHERE id = 'strat_official_highend_retire' AND narrative = '';
