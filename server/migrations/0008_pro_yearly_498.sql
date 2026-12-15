-- 将销冠会员年付（pro_yearly）直付价格调整为 ¥498（49800 分）
UPDATE pricing_catalog
SET amount_fen = 49800,
    description = '365 天精英会员全部功能 + 每 30 天刷新 20 次检视（年 240 次，直付折合检视 1.04 元/次）',
    badge = '20次/月 · 省¥222'
WHERE code = 'pro_yearly';
