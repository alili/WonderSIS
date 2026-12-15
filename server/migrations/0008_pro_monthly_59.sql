-- Adjust pro_monthly (销冠会员月付) direct pay price to ¥59 (5900 fen)
UPDATE pricing_catalog
SET amount_fen = 5900,
    description = '30 天精英会员全部功能 + 12 次保单检视额度（直付折合检视 2.5 元/次）',
    badge = '热门 · 省¥21',
    updated_at = strftime('%s', 'now') * 1000
WHERE code = 'pro_monthly';
