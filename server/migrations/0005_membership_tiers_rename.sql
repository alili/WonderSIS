-- 会员体系升级为绿色「精英会员」与金色「销冠会员」
UPDATE pricing_catalog
SET name = '精英会员（月付）',
    description = '解锁建议书进阶功能：IRR/单利测算、表内 IRR 列、非保证实现率模拟、图表与 JPG/Excel 导出'
WHERE code = 'basic_monthly';

UPDATE pricing_catalog
SET name = '精英会员（年付）',
    description = '365 天建议书进阶功能全解锁，微信直付仅 ¥249（较月付省 28%）'
WHERE code = 'basic_yearly';

UPDATE pricing_catalog
SET name = '销冠会员（月付）',
    description = '包含精英会员全部功能 + 每周期 12 次保单检视额度（折合 3.0 元/次）'
WHERE code = 'pro_monthly';

UPDATE pricing_catalog
SET name = '销冠会员（年付）',
    description = '365 天精英会员全部功能 + 每 30 天自动刷新 20 次检视额度（全年 240 次）'
WHERE code = 'pro_yearly';
