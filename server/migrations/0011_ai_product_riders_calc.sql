-- 扩展 ai_products 表：增加可选附加险结构、保障期间、领取年龄与保费计算规则说明
ALTER TABLE ai_products ADD COLUMN available_riders_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE ai_products ADD COLUMN coverage_periods_json TEXT NOT NULL DEFAULT '["终身"]';
ALTER TABLE ai_products ADD COLUMN default_coverage_period TEXT NOT NULL DEFAULT '终身';
ALTER TABLE ai_products ADD COLUMN payout_ages_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE ai_products ADD COLUMN default_payout_age INTEGER;
ALTER TABLE ai_products ADD COLUMN calc_rule_note TEXT NOT NULL DEFAULT '';
