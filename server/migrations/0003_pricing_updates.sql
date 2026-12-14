-- 300元 36,000积分；11,000积分换30次检视（保持¥100直付）
UPDATE pricing_catalog
SET name = '36,000 积分团队包',
    description = '¥300 微信扫码直充，含额外赠送 6,000 积分',
    points_grant = 36000,
    bonus_points = 6000
WHERE code = 'recharge_300';

UPDATE pricing_catalog
SET description = '永久有效，11,000 积分兑换或 ¥100 直购，折合 3.33 元/次',
    amount_fen = 10000,
    points_price = 11000
WHERE code = 'pack_30';

UPDATE pricing_catalog
SET description = '永久有效，33,000 积分兑换或 ¥300 直购，折合 3.00 元/次，主管统一采购与成员用量看板',
    amount_fen = 30000,
    points_price = 33000
WHERE code = 'pack_100';
