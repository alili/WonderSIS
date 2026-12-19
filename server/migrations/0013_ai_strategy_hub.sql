-- 个人养老金默认升级（利享年年 + 20年 + 65-85）与策略大厅分享表

UPDATE ai_products
SET
  name = '友邦利享年年2026（个人养老金）',
  product_code = 'G_PPB',
  match_keywords_json = '["利享年年","友邦利享年年","优享未来","优享年年","个人养老金","G_PPB"]',
  payment_periods_json = '["6年","8年","10年","12年","15年","18年","20年"]',
  default_payment_period = '20年',
  coverage_periods_json = '["至85周岁","至70周岁","至80周岁","终身"]',
  default_coverage_period = '至85周岁',
  payout_ages_json = '[55,60,65]',
  default_payout_age = 65,
  updated_at = 1766100000000
WHERE id = 'prod_pension_tax';

UPDATE ai_strategy_rules
SET
  name = '个税抵扣个人养老金策略（利享年年20年65-85）',
  recommendations_json = '[{"productId":"prod_pension_tax","planTier":"个人养老金税优计划","amountMode":"premium","amountValue":12000,"paymentPeriod":"20年","coveragePeriod":"至85周岁","payoutAge":65,"riders":[],"reasonTemplate":"个人养老金优先配置利享年年，20年交、65周岁起领至85周岁，兼顾每年12,000元个税抵扣与稳健养老现金流"}]',
  guidance_note = '提到节税、抵税、个人养老金时优先推荐利享年年，默认20年交、65岁起领至85周岁、年交12,000元。',
  updated_at = 1766100000000
WHERE id = 'rule_tax_pension';

CREATE TABLE IF NOT EXISTS ai_shared_strategies (
  id TEXT PRIMARY KEY,
  share_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  author_user_id TEXT NOT NULL DEFAULT '',
  author_name TEXT NOT NULL DEFAULT 'WonderSIS 官方',
  tags_json TEXT NOT NULL DEFAULT '[]',
  rules_json TEXT NOT NULL DEFAULT '[]',
  is_official INTEGER NOT NULL DEFAULT 0,
  is_public INTEGER NOT NULL DEFAULT 1,
  use_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_ai_shared_strategies_public ON ai_shared_strategies(is_public, is_official DESC, use_count DESC, updated_at DESC);

INSERT OR IGNORE INTO ai_shared_strategies (
  id, share_code, name, description, author_user_id, author_name,
  tags_json, rules_json, is_official, is_public, use_count, created_at, updated_at
) VALUES
  (
    'strat_official_pension20',
    'WS-PENSION20',
    '个人养老金 · 利享年年20年65-85首选',
    '针对18-60岁个税抵扣与退休现金流需求，优先推荐友邦利享年年2026，20年交、65周岁起领至85周岁、年交12,000元。',
    '',
    'WonderSIS 官方',
    '["个人养老金","利享年年","20年交","65-85"]',
    '[{"demand":"pension","minAge":18,"maxAge":60,"minBudget":0,"maxBudget":0,"productName":"友邦利享年年2026（个人养老金）","productCode":"G_PPB","amountMode":"premium","amountValue":12000,"paymentPeriod":"20年","coveragePeriod":"至85周岁","payoutAge":65,"riders":[],"reason":"个人养老金优先配置利享年年，20年交、65周岁起领至85周岁，兼顾每年12,000元税优上限"}]',
    1, 1, 128, 1766100000000, 1766100000000
  ),
  (
    'strat_official_family_core',
    'WS-FAMILY01',
    '年轻家庭高性价比保障',
    '适合20-45岁、年预算2万元以内人群：百万医疗兜底大额住院 + 友如意重疾50万20年交。',
    '',
    'WonderSIS 官方',
    '["百万医疗","重疾","中低预算"]',
    '[{"demand":"medical","minAge":0,"maxAge":60,"minBudget":0,"maxBudget":20000,"productName":"智选康惠/惠享百万医疗","productCode":"","amountMode":"plan","amountValue":4000000,"paymentPeriod":"1年","coveragePeriod":"1年","payoutAge":null,"riders":[],"reason":"预算2万元以内优先高性价比百万医疗兜底住院风险"},{"demand":"critical_illness","minAge":18,"maxAge":45,"minBudget":0,"maxBudget":20000,"productName":"友如意重疾保障计划","productCode":"","amountMode":"coverage","amountValue":500000,"paymentPeriod":"20年","coveragePeriod":"终身","payoutAge":null,"riders":["恶性肿瘤多次赔"],"reason":"核心收入补偿50万保额，20年交平衡保费压力"}]',
    1, 1, 96, 1766100000000, 1766100000000
  ),
  (
    'strat_official_highend_retire',
    'WS-HIGHEND1',
    '中高预算特需医疗 + 养老双配置',
    '适合30-60岁、年预算3万元以上家庭：传世无忧特需医疗 + 个人养老金利享年年（20年交65-85）+ 养老年金。',
    '',
    'WonderSIS 官方',
    '["高端医疗","个人养老金","养老年金","中高预算"]',
    '[{"demand":"medical","minAge":0,"maxAge":65,"minBudget":30000,"maxBudget":0,"productName":"传世无忧高端医疗","productCode":"","amountMode":"plan","amountValue":8000000,"paymentPeriod":"1年","coveragePeriod":"1年","payoutAge":null,"riders":[],"reason":"中高预算配置公立特需/国际部直付医疗"},{"demand":"pension","minAge":18,"maxAge":60,"minBudget":12000,"maxBudget":0,"productName":"友邦利享年年2026（个人养老金）","productCode":"G_PPB","amountMode":"premium","amountValue":12000,"paymentPeriod":"20年","coveragePeriod":"至85周岁","payoutAge":65,"riders":[],"reason":"优先用足每年12,000元个人养老金税优额度（20年交65-85）"}]',
    1, 1, 74, 1766100000000, 1766100000000
  );
