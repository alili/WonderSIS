-- 对齐订阅直付价、提升进阶月付检视至12次、显式补全 amount_fen
UPDATE pricing_catalog
SET amount_fen = 2900
WHERE code = 'basic_monthly';

UPDATE pricing_catalog
SET amount_fen = 24900,
    badge = '直付省¥99',
    description = '365 天建议书进阶功能全解锁，微信直付仅 ¥249（较月付省 28%）'
WHERE code = 'basic_yearly';

UPDATE pricing_catalog
SET amount_fen = 6500,
    poi_credits = 12,
    description = '包含基础订阅全部功能 + 每周期 12 次保单检视额度（折合 3.0 元/次）'
WHERE code = 'pro_monthly';

UPDATE pricing_catalog
SET amount_fen = 58800,
    poi_credits = 20,
    badge = '20次/月 · 省¥192',
    description = '365 天基础订阅全部功能 + 每 30 天自动刷新 20 次检视额度（全年 240 次）'
WHERE code = 'pro_yearly';

UPDATE pricing_catalog
SET amount_fen = 4900
WHERE code = 'pack_10';
