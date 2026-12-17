-- WonderSIS 首页 AI 智能配单识别与策略配置表结构

-- 1. AI 全局配置表（单行 id = 'default'）
CREATE TABLE IF NOT EXISTS ai_settings (
  id TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 1,
  llm_base_url TEXT NOT NULL DEFAULT '',
  llm_api_key TEXT NOT NULL DEFAULT '',
  llm_model TEXT NOT NULL DEFAULT 'deepseek-chat',
  llm_temperature REAL NOT NULL DEFAULT 0.2,
  system_prompt_extra TEXT NOT NULL DEFAULT '',
  asr_base_url TEXT NOT NULL DEFAULT '',
  asr_api_key TEXT NOT NULL DEFAULT '',
  asr_model TEXT NOT NULL DEFAULT 'whisper-1',
  access_policy TEXT NOT NULL DEFAULT 'member_or_trial',
  daily_limit_per_user INTEGER NOT NULL DEFAULT 30,
  updated_at INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO ai_settings (
  id, enabled, llm_base_url, llm_api_key, llm_model, llm_temperature,
  system_prompt_extra, asr_base_url, asr_api_key, asr_model,
  access_policy, daily_limit_per_user, updated_at
) VALUES (
  'default', 1, '', '', 'deepseek-chat', 0.2,
  '', '', '', 'whisper-1',
  'member_or_trial', 30, 0
);

-- 2. AI 产品库与标签特征表
CREATE TABLE IF NOT EXISTS ai_products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  product_code TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  match_keywords_json TEXT NOT NULL DEFAULT '[]',
  tags_json TEXT NOT NULL DEFAULT '[]',
  min_age INTEGER NOT NULL DEFAULT 0,
  max_age INTEGER NOT NULL DEFAULT 80,
  min_budget INTEGER NOT NULL DEFAULT 0,
  max_budget INTEGER NOT NULL DEFAULT 0,
  amount_mode TEXT NOT NULL DEFAULT 'coverage',
  default_amount INTEGER NOT NULL DEFAULT 0,
  plan_tiers_json TEXT NOT NULL DEFAULT '[]',
  payment_periods_json TEXT NOT NULL DEFAULT '[]',
  default_payment_period TEXT NOT NULL DEFAULT '',
  default_riders_json TEXT NOT NULL DEFAULT '[]',
  feature_summary TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 100,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_ai_products_active ON ai_products(active, sort_order);

-- 3. AI 推荐与额度策略规则表
CREATE TABLE IF NOT EXISTS ai_strategy_rules (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'combo',
  priority INTEGER NOT NULL DEFAULT 100,
  conditions_json TEXT NOT NULL DEFAULT '{}',
  recommendations_json TEXT NOT NULL DEFAULT '[]',
  guidance_note TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_ai_rules_active ON ai_strategy_rules(active, priority);

-- 4. AI 调用审计与每日频控表（不存储任何客户敏感文本）
CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  usage_date TEXT NOT NULL,
  mode TEXT NOT NULL,
  model TEXT NOT NULL DEFAULT '',
  matched_rule_count INTEGER NOT NULL DEFAULT 0,
  product_count INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_usage_user_date ON ai_usage_logs(user_id, usage_date);

-- 预置典型友邦产品库（管理员可在 /admin 自由增删改）
INSERT OR IGNORE INTO ai_products (
  id, name, product_code, category, match_keywords_json, tags_json,
  min_age, max_age, min_budget, max_budget, amount_mode, default_amount,
  plan_tiers_json, payment_periods_json, default_payment_period, default_riders_json,
  feature_summary, sort_order, active, created_at, updated_at
) VALUES
  (
    'prod_med_value',
    '智选康惠/惠享百万医疗',
    '',
    'medical',
    '["智选康惠","惠享","百万医疗","智选康逸"]',
    '["百万医疗","性价比","中低预算","有社保优选","保证续保"]',
    0, 65, 0, 20000, 'plan', 4000000,
    '["普通部标准版","特需可选版"]',
    '["1年"]',
    '1年',
    '[]',
    '高性价比百万医疗险，适合预算有限或基础医疗兜底需求，支持有社保优选方案。',
    10, 1, 1700000000000, 1700000000000
  ),
  (
    'prod_med_highend',
    '传世无忧高端医疗',
    '',
    'medical',
    '["传世无忧","高端医疗","尊享医疗","臻享医疗"]',
    '["高端医疗","特需/国际部","中高预算","0免赔","直付服务"]',
    0, 70, 20000, 0, 'plan', 8000000,
    '["标准计划","特需计划","国际尊享计划"]',
    '["1年"]',
    '1年',
    '[]',
    '覆盖公立特需部、国际部及私立医院直付，适合中高预算家庭及高品质就医需求。',
    20, 1, 1700000000000, 1700000000000
  ),
  (
    'prod_ci_core',
    '友如意重疾保障计划',
    '',
    'critical_illness',
    '["友如意","重疾","星享","顺心"]',
    '["重疾兜底","轻中重症","多次赔付","少儿/成人可选"]',
    0, 55, 3000, 0, 'coverage', 500000,
    '["顺心版","星享版","悦享版"]',
    '["10年","20年","30年"]',
    '20年',
    '["恶性肿瘤多次赔"]',
    '覆盖轻症、中症、重疾的核心收入损失补偿方案，建议家庭经济支柱保额30万~50万以上。',
    30, 1, 1700000000000, 1700000000000
  ),
  (
    'prod_annuity_retire',
    '友自在/自在未来养老年金',
    '',
    'annuity',
    '["友自在","自在未来","养老年金","年金"]',
    '["养老现金流","终身领取","退休规划","稳定给付"]',
    0, 65, 10000, 0, 'premium', 30000,
    '["终身领取版","定期高领版"]',
    '["趸交","3年","5年","10年","15年","20年"]',
    '10年',
    '[]',
    '专为退休养老规划设计的终身现金流年金险，锁定未来稳定养老金领取。',
    40, 1, 1700000000000, 1700000000000
  ),
  (
    'prod_pension_tax',
    '友邦优享未来个人养老金',
    'G_PPB',
    'pension',
    '["优享未来","优享年年","个人养老金","G_PPB"]',
    '["个人养老金","税优抵扣","年上限1.2万","稳健养老"]',
    18, 60, 1000, 0, 'premium', 12000,
    '["个人养老金税优计划"]',
    '["5年","10年","20年"]',
    '10年',
    '[]',
    '国家个人养老金税优产品，每年最高抵税额度12,000元，适合有减税及补充养老需求的工薪阶层。',
    50, 1, 1700000000000, 1700000000000
  ),
  (
    'prod_wl_legacy',
    '传世盈佳/传世鑫选增额终身寿',
    '',
    'whole_life',
    '["传世盈佳","传世鑫选","盈佳","鑫选","增额终身寿"]',
    '["增额终身寿","长期储蓄","灵活减保","子女教育储备","财富传承"]',
    0, 70, 20000, 0, 'premium', 50000,
    '["标准版"]',
    '["趸交","3年","5年","10年"]',
    '5年',
    '[]',
    '兼顾长期稳健复利增长、灵活减保规划教育金与定向财富传承的增额终身寿险。',
    60, 1, 1700000000000, 1700000000000
  );

-- 预置典型策略规则（管理员可在 /admin 调整）
INSERT OR IGNORE INTO ai_strategy_rules (
  id, name, category, priority, conditions_json, recommendations_json, guidance_note, active, created_at, updated_at
) VALUES
  (
    'rule_med_budget_low',
    '中低预算/年轻基础医疗策略',
    'medical',
    10,
    '{"minAge":0,"maxAge":65,"minBudget":0,"maxBudget":20000,"goals":["medical"],"hasSocialSecurity":"any"}',
    '[{"productId":"prod_med_value","planTier":"普通部标准版","amountMode":"plan","amountValue":4000000,"paymentPeriod":"1年","coveragePeriod":"1年","riders":[],"reasonTemplate":"年预算控制在2万以内，优先配置高性价比百万医疗险兜底大额住院风险"}]',
    '预算2万元及以下时优先推荐性价比百万医疗，避免保费过重挤压重疾或基础保障预算。',
    1, 1700000000000, 1700000000000
  ),
  (
    'rule_med_budget_high',
    '中高预算高端/特需医疗策略',
    'medical',
    15,
    '{"minAge":0,"maxAge":70,"minBudget":20001,"maxBudget":0,"goals":["medical","high_end_medical"],"hasSocialSecurity":"any"}',
    '[{"productId":"prod_med_highend","planTier":"特需计划","amountMode":"plan","amountValue":8000000,"paymentPeriod":"1年","coveragePeriod":"1年","riders":[],"reasonTemplate":"年预算充裕，匹配中高端医疗特需计划，覆盖特需部/国际部优质就医资源"}]',
    '年预算超过2万或明确提到高端医疗、特需部、国际部、直付、0免赔时，推荐传世无忧高端医疗。',
    1, 1700000000000, 1700000000000
  ),
  (
    'rule_ci_core',
    '重疾收入损失核心兜底策略',
    'critical_illness',
    20,
    '{"minAge":0,"maxAge":50,"minBudget":0,"maxBudget":0,"goals":["critical_illness"],"hasSocialSecurity":"any"}',
    '[{"productId":"prod_ci_core","planTier":"星享版","amountMode":"coverage","amountValue":500000,"paymentPeriod":"20年","coveragePeriod":"终身","riders":[],"reasonTemplate":"配置50万核心重疾保额（20年交），覆盖3-5年收入损失及康复费用"}]',
    '少儿或预算低于1万时可适当将重疾保额调整为30万或延长至30年交以降低年交压力。',
    1, 1700000000000, 1700000000000
  ),
  (
    'rule_retire_annuity',
    '退休养老终身现金流年金策略',
    'annuity',
    30,
    '{"minAge":20,"maxAge":60,"minBudget":10000,"maxBudget":0,"goals":["retirement"],"hasSocialSecurity":"any"}',
    '[{"productId":"prod_annuity_retire","planTier":"终身领取版","amountMode":"premium","amountValue":30000,"budgetRatio":0.5,"paymentPeriod":"10年","coveragePeriod":"终身","payoutAge":60,"riders":[],"reasonTemplate":"针对退休养老现金流诉求，配置养老年金锁定终身稳定领取现金流"}]',
    '客户明确强调退休后每月/每年稳定领钱、养老现金流时，优先推荐养老年金而非增额寿。',
    1, 1700000000000, 1700000000000
  ),
  (
    'rule_savings_whole_life',
    '教育金/稳健储蓄/财富传承增额寿策略',
    'whole_life',
    35,
    '{"minAge":0,"maxAge":70,"minBudget":20000,"maxBudget":0,"goals":["education","savings","legacy"],"hasSocialSecurity":"any"}',
    '[{"productId":"prod_wl_legacy","planTier":"标准版","amountMode":"premium","amountValue":50000,"budgetRatio":0.6,"paymentPeriod":"5年","coveragePeriod":"终身","riders":[],"reasonTemplate":"针对教育储备/稳健增值/财富传承需求，配置增额终身寿兼顾复利增长与灵活减保"}]',
    '客户目的为子女教育金、资产稳健增值、灵活支取或财富传承时，优先推荐增额终身寿险。',
    1, 1700000000000, 1700000000000
  ),
  (
    'rule_tax_pension',
    '个税抵扣个人养老金策略',
    'pension',
    40,
    '{"minAge":18,"maxAge":58,"minBudget":0,"maxBudget":0,"goals":["tax_saving"],"hasSocialSecurity":"any"}',
    '[{"productId":"prod_pension_tax","planTier":"个人养老金税优计划","amountMode":"premium","amountValue":12000,"paymentPeriod":"10年","coveragePeriod":"终身","payoutAge":60,"riders":[],"reasonTemplate":"利用个人养老金每年12,000元税优上限进行节税与补充养老储备"}]',
    '提到节税、抵税、个税优化、个人养老金时推荐优享未来，默认年交12,000元。',
    1, 1700000000000, 1700000000000
  );
