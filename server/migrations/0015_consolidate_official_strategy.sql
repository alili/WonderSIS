-- 将线上拆分的 3 份官方策略整合为 1 份覆盖全年龄、全预算的官方综合配置策略（WS-DEFAULT）

INSERT OR REPLACE INTO ai_shared_strategies (
  id, share_code, name, description, narrative, author_user_id, author_name,
  tags_json, rules_json, is_official, is_public,
  parent_id, parent_share_code, star_count, fork_count, version,
  use_count, created_at, updated_at
) VALUES (
  'strat_official_default',
  'WS-DEFAULT',
  'WonderSIS 全年龄全预算综合配置策略',
  '一份策略覆盖不同年龄段与年交预算梯度：少儿、年轻工薪、中高预算家庭与个人养老金税优规划，按场景自动匹配医疗、重疾、个人养老金（利享年年20年65-85）与教育/养老储蓄方案。',
  '• 0-17岁少儿/学龄前：优先百万医疗兜底大额住院，搭配少儿重疾保障；年预算充足可升级高端医疗并叠加教育金储蓄。\n• 18-45岁年轻工薪/刚需家庭（年预算2万元以内）：优先高性价比百万医疗（智选康惠/惠享）兜底住院费用，搭配「友如意重疾保障计划」50万保额、20年交平衡缴费压力。\n• 30-60岁中高预算家庭（年预算3万元以上）：医疗层升级为「传世无忧高端医疗」，覆盖公立特需/国际部直付资源；同时兼顾核心重疾保障与长期养老/资产安排。\n• 18-60岁个人养老金税优（任意预算≥12,000元）：优先用足每年12,000元个人养老金抵扣额度，主配「友邦利享年年2026（G_PPB）」，20年交、65周岁起领至85周岁，兼顾长期确定现金流与税优规划。',
  '',
  'WonderSIS 官方',
  '["官方综合","全年龄","全预算","医疗","重疾","个人养老金","利享年年"]',
  '[{"demand":"medical","minAge":0,"maxAge":60,"minBudget":0,"maxBudget":20000,"productId":"prod_med_value","productName":"智选康惠/惠享百万医疗","productCode":"","amountMode":"plan","amountValue":4000000,"paymentPeriod":"1年","coveragePeriod":"1年","payoutAge":null,"riders":[],"reason":"年预算2万元以内优先高性价比百万医疗兜底大额住院风险"},{"demand":"medical","minAge":0,"maxAge":65,"minBudget":30000,"maxBudget":0,"productId":"prod_med_highend","productName":"传世无忧高端医疗","productCode":"","amountMode":"plan","amountValue":8000000,"paymentPeriod":"1年","coveragePeriod":"1年","payoutAge":null,"riders":[],"reason":"中高预算（3万及以上）升级公立特需/国际部直付医疗"},{"demand":"critical_illness","minAge":0,"maxAge":17,"minBudget":0,"maxBudget":0,"productId":"prod_ci_core","productName":"友如意重疾保障计划（少儿）","productCode":"","amountMode":"coverage","amountValue":500000,"paymentPeriod":"20年","coveragePeriod":"终身","payoutAge":null,"riders":["恶性肿瘤多次赔"],"reason":"少儿阶段配置基础重疾保障50万保额，20年交平衡预算压力"},{"demand":"critical_illness","minAge":18,"maxAge":45,"minBudget":0,"maxBudget":20000,"productId":"prod_ci_core","productName":"友如意重疾保障计划","productCode":"","amountMode":"coverage","amountValue":500000,"paymentPeriod":"20年","coveragePeriod":"终身","payoutAge":null,"riders":["恶性肿瘤多次赔"],"reason":"核心收入补偿50万保额，20年交平衡保费压力"},{"demand":"pension","minAge":18,"maxAge":60,"minBudget":0,"maxBudget":0,"productId":"prod_pension_tax","productName":"友邦利享年年2026（个人养老金）","productCode":"G_PPB","planTier":"个人养老金税优计划","amountMode":"premium","amountValue":12000,"paymentPeriod":"20年","coveragePeriod":"至85周岁","payoutAge":65,"riders":[],"reason":"个人养老金优先配置利享年年，20年交、65周岁起领至85周岁，兼顾每年12,000元税优上限"}]',
  1,
  1,
  '',
  '',
  89,
  28,
  1,
  298,
  1766100000000,
  1766369000000
);

DELETE FROM ai_shared_strategies
WHERE id IN ('strat_official_pension20', 'strat_official_family_core', 'strat_official_highend_retire');
