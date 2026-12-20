import { generateId } from './crypto.ts';
import { getShanghaiDateStr, type AppEnv } from './accountService.ts';

export type AiProductCategory =
  | 'medical'
  | 'critical_illness'
  | 'annuity'
  | 'whole_life'
  | 'pension'
  | 'accident'
  | 'term_life';

export type AiAmountMode = 'coverage' | 'premium' | 'plan' | 'unit';
export type AiAccessPolicy = 'member_or_trial' | 'pro_only' | 'all';
export type AiOccupationType = 'adult_office' | 'child' | 'student' | 'retired' | 'custom';

export interface AiRiderOption {
  code: string;
  name: string;
  amountMode: AiAmountMode;
  defaultAmount: number;
  defaultSelected?: boolean;
}

export interface AiSettingsRecord {
  enabled: boolean;
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
  llmTemperature: number;
  systemPromptExtra: string;
  asrBaseUrl: string;
  asrApiKey: string;
  asrModel: string;
  accessPolicy: AiAccessPolicy;
  dailyLimitPerUser: number;
  updatedAt: number;
}

export interface AiProductRecord {
  id: string;
  name: string;
  productCode: string;
  category: AiProductCategory;
  matchKeywords: string[];
  tags: string[];
  minAge: number;
  maxAge: number;
  minBudget: number;
  maxBudget: number;
  amountMode: AiAmountMode;
  defaultAmount: number;
  planTiers: string[];
  paymentPeriods: string[];
  defaultPaymentPeriod: string;
  defaultRiders: string[];
  availableRiders: AiRiderOption[];
  coveragePeriods: string[];
  defaultCoveragePeriod: string;
  payoutAges: number[];
  defaultPayoutAge: number | null;
  calcRuleNote: string;
  featureSummary: string;
  sortOrder: number;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AiRuleConditions {
  minAge?: number;
  maxAge?: number;
  minBudget?: number;
  maxBudget?: number;
  goals?: string[];
  hasSocialSecurity?: 'any' | 'yes' | 'no';
  roles?: string[];
}

export interface AiRuleRecommendationSpec {
  productId: string;
  planTier?: string;
  amountMode?: AiAmountMode;
  amountValue?: number;
  budgetRatio?: number;
  paymentPeriod?: string;
  coveragePeriod?: string;
  payoutAge?: number | null;
  riders?: string[];
  reasonTemplate?: string;
}

export interface AiStrategyRuleRecord {
  id: string;
  name: string;
  category: string;
  priority: number;
  conditions: AiRuleConditions;
  recommendations: AiRuleRecommendationSpec[];
  guidanceNote: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ExtractedCustomerProfile {
  relation: 'self' | 'child' | 'spouse' | 'parent';
  relationCode?: '20' | '21' | '23' | '25';
  applicant: {
    gender: 'M' | 'F';
    age: number;
    occupationKeyword: string;
    occupationCode?: string;
    occupationName?: string;
    occupationType?: AiOccupationType;
  };
  insured: {
    gender: 'M' | 'F';
    age: number;
    occupationKeyword: string;
    occupationCode?: string;
    occupationName?: string;
    occupationType?: AiOccupationType;
    hasSocialSecurity: boolean | null;
  };
  annualBudget: number | null;
  preferredPaymentPeriod?: string;
  goals: string[];
}

export interface AiRecommendationItem {
  productId: string;
  productCode: string;
  productName: string;
  category: AiProductCategory;
  matchKeywords: string[];
  tags: string[];
  planTier: string;
  amountMode: AiAmountMode;
  amountValue: number;
  estimatedAnnualPremium: number;
  paymentPeriod: string;
  coveragePeriod: string;
  payoutAge: number | null;
  riders: string[];
  availableRiders?: AiRiderOption[];
  coveragePeriods?: string[];
  calcRuleNote?: string;
  reason: string;
  matchedRuleName: string;
}

export interface AiAnalysisResult {
  engineMode: 'llm' | 'rules_fallback' | 'rules_only';
  model: string;
  latencyMs: number;
  summary: string;
  customer: ExtractedCustomerProfile;
  recommendations: AiRecommendationItem[];
  matchedRules: Array<{ id: string; name: string; category: string; guidanceNote: string }>;
  warnings: string[];
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val.map((x) => String(x || '').trim()).filter(Boolean);
  }
  if (typeof val === 'string') {
    return val
      .split(/[,，、\n]+/)
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return [];
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function maskSecret(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '*'.repeat(s.length);
  return s.slice(0, 4) + '****' + s.slice(-4);
}

export function normalizeOpenAiBaseUrl(rawUrl: string): string {
  let clean = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!clean) return '';
  if (/\/chat\/completions$/i.test(clean)) {
    clean = clean.replace(/\/chat\/completions$/i, '');
  }
  if (/\/audio\/transcriptions$/i.test(clean)) {
    clean = clean.replace(/\/audio\/transcriptions$/i, '');
  }
  return clean;
}

export async function getAiSettings(db: D1Database, env: Partial<AppEnv>): Promise<AiSettingsRecord> {
  const row = await db
    .prepare('SELECT * FROM ai_settings WHERE id = ?')
    .bind('default')
    .first<Record<string, unknown>>()
    .catch(() => null);

  const policyRaw = String(row?.access_policy || 'member_or_trial').trim();
  const accessPolicy: AiAccessPolicy =
    policyRaw === 'all' || policyRaw === 'pro_only' ? policyRaw : 'member_or_trial';

  const llmBaseUrl = String(row?.llm_base_url || env.AI_LLM_BASE_URL || '').trim();
  const llmApiKey = String(row?.llm_api_key || env.AI_LLM_API_KEY || '').trim();
  const llmModel = String(row?.llm_model || env.AI_LLM_MODEL || 'deepseek-chat').trim() || 'deepseek-chat';
  const asrBaseUrl = String(row?.asr_base_url || env.AI_ASR_BASE_URL || '').trim();
  const asrApiKey = String(row?.asr_api_key || env.AI_ASR_API_KEY || '').trim();
  const asrModel = String(row?.asr_model || env.AI_ASR_MODEL || 'whisper-1').trim() || 'whisper-1';

  const tempRaw = Number(row?.llm_temperature ?? 0.2);
  const llmTemperature = Number.isFinite(tempRaw) ? Math.max(0, Math.min(1.5, tempRaw)) : 0.2;

  return {
    enabled: row ? Number(row.enabled ?? 1) === 1 : true,
    llmBaseUrl,
    llmApiKey,
    llmModel,
    llmTemperature,
    systemPromptExtra: String(row?.system_prompt_extra || ''),
    asrBaseUrl,
    asrApiKey,
    asrModel,
    accessPolicy,
    dailyLimitPerUser: clampInt(row?.daily_limit_per_user, 1, 1000, 30),
    updatedAt: Number(row?.updated_at || 0),
  };
}

export function toPublicAdminSettings(settings: AiSettingsRecord, env: Partial<AppEnv>) {
  return {
    enabled: settings.enabled,
    llmBaseUrl: settings.llmBaseUrl,
    llmApiKeyMasked: maskSecret(settings.llmApiKey),
    hasLlmApiKey: Boolean(settings.llmApiKey),
    llmFromEnv: !settings.llmApiKey && Boolean(env.AI_LLM_API_KEY),
    llmModel: settings.llmModel,
    llmTemperature: settings.llmTemperature,
    systemPromptExtra: settings.systemPromptExtra,
    asrBaseUrl: settings.asrBaseUrl,
    asrApiKeyMasked: maskSecret(settings.asrApiKey),
    hasAsrApiKey: Boolean(settings.asrApiKey),
    asrModel: settings.asrModel,
    accessPolicy: settings.accessPolicy,
    dailyLimitPerUser: settings.dailyLimitPerUser,
    updatedAt: settings.updatedAt,
  };
}

export async function updateAiSettings(
  db: D1Database,
  env: Partial<AppEnv>,
  patch: Record<string, unknown>
): Promise<AiSettingsRecord> {
  const existingRow = await db
    .prepare('SELECT * FROM ai_settings WHERE id = ?')
    .bind('default')
    .first<Record<string, unknown>>()
    .catch(() => null);

  const now = Date.now();
  const enabled = patch.enabled !== undefined ? (Boolean(patch.enabled) ? 1 : 0) : Number(existingRow?.enabled ?? 1);
  const llmBaseUrl =
    patch.llmBaseUrl !== undefined
      ? normalizeOpenAiBaseUrl(String(patch.llmBaseUrl || ''))
      : String(existingRow?.llm_base_url || '');
  const llmApiKey =
    patch.llmApiKey !== undefined && String(patch.llmApiKey || '').trim() !== ''
      ? String(patch.llmApiKey).trim()
      : patch.clearLlmApiKey === true
        ? ''
        : String(existingRow?.llm_api_key || '');
  const llmModel =
    patch.llmModel !== undefined
      ? String(patch.llmModel || 'deepseek-chat').trim() || 'deepseek-chat'
      : String(existingRow?.llm_model || 'deepseek-chat');
  const tempNum = Number(patch.llmTemperature ?? existingRow?.llm_temperature ?? 0.2);
  const llmTemperature = Number.isFinite(tempNum) ? Math.max(0, Math.min(1.5, Math.round(tempNum * 100) / 100)) : 0.2;
  const systemPromptExtra =
    patch.systemPromptExtra !== undefined
      ? String(patch.systemPromptExtra || '').slice(0, 4000)
      : String(existingRow?.system_prompt_extra || '');
  const asrBaseUrl =
    patch.asrBaseUrl !== undefined
      ? normalizeOpenAiBaseUrl(String(patch.asrBaseUrl || ''))
      : String(existingRow?.asr_base_url || '');
  const asrApiKey =
    patch.asrApiKey !== undefined && String(patch.asrApiKey || '').trim() !== ''
      ? String(patch.asrApiKey).trim()
      : patch.clearAsrApiKey === true
        ? ''
        : String(existingRow?.asr_api_key || '');
  const asrModel =
    patch.asrModel !== undefined
      ? String(patch.asrModel || 'whisper-1').trim() || 'whisper-1'
      : String(existingRow?.asr_model || 'whisper-1');
  const policyStr = String(patch.accessPolicy ?? existingRow?.access_policy ?? 'member_or_trial').trim();
  const accessPolicy: AiAccessPolicy =
    policyStr === 'all' || policyStr === 'pro_only' ? policyStr : 'member_or_trial';
  const dailyLimitPerUser = clampInt(
    patch.dailyLimitPerUser ?? existingRow?.daily_limit_per_user,
    1,
    1000,
    30
  );

  await db
    .prepare(
      `INSERT INTO ai_settings (
         id, enabled, llm_base_url, llm_api_key, llm_model, llm_temperature,
         system_prompt_extra, asr_base_url, asr_api_key, asr_model,
         access_policy, daily_limit_per_user, updated_at
       ) VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         enabled = excluded.enabled,
         llm_base_url = excluded.llm_base_url,
         llm_api_key = excluded.llm_api_key,
         llm_model = excluded.llm_model,
         llm_temperature = excluded.llm_temperature,
         system_prompt_extra = excluded.system_prompt_extra,
         asr_base_url = excluded.asr_base_url,
         asr_api_key = excluded.asr_api_key,
         asr_model = excluded.asr_model,
         access_policy = excluded.access_policy,
         daily_limit_per_user = excluded.daily_limit_per_user,
         updated_at = excluded.updated_at`
    )
    .bind(
      enabled,
      llmBaseUrl,
      llmApiKey,
      llmModel,
      llmTemperature,
      systemPromptExtra,
      asrBaseUrl,
      asrApiKey,
      asrModel,
      accessPolicy,
      dailyLimitPerUser,
      now
    )
    .run();

  return getAiSettings(db, env);
}

function normalizeRiderOptions(raw: unknown): AiRiderOption[] {
  if (!Array.isArray(raw)) return [];
  const out: AiRiderOption[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const code = String(rec.code || '').trim();
    const name = String(rec.name || code).trim();
    if (!name && !code) continue;
    const mRaw = String(rec.amountMode || 'coverage').trim();
    const amountMode: AiAmountMode =
      mRaw === 'premium' || mRaw === 'plan' || mRaw === 'unit' ? mRaw : 'coverage';
    out.push({
      code,
      name,
      amountMode,
      defaultAmount: clampInt(rec.defaultAmount, 0, 1000000000, 0),
      defaultSelected: Boolean(rec.defaultSelected),
    });
  }
  return out;
}

function normalizePayoutAges(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => clampInt(x, 0, 105, -1))
    .filter((x) => x > 0);
}

function mapProductRow(row: Record<string, unknown>): AiProductRecord {
  const catRaw = String(row.category || 'medical').trim();
  const validCats: AiProductCategory[] = [
    'medical',
    'critical_illness',
    'annuity',
    'whole_life',
    'pension',
    'accident',
    'term_life',
  ];
  const category = (validCats.includes(catRaw as AiProductCategory) ? catRaw : 'medical') as AiProductCategory;
  const modeRaw = String(row.amount_mode || 'coverage').trim();
  const amountMode: AiAmountMode =
    modeRaw === 'premium' || modeRaw === 'plan' || modeRaw === 'unit' ? modeRaw : 'coverage';

  return {
    id: String(row.id),
    name: String(row.name || ''),
    productCode: String(row.product_code || ''),
    category,
    matchKeywords: safeJsonParse<string[]>(row.match_keywords_json, []),
    tags: safeJsonParse<string[]>(row.tags_json, []),
    minAge: clampInt(row.min_age, 0, 105, 0),
    maxAge: clampInt(row.max_age, 0, 105, 80),
    minBudget: clampInt(row.min_budget, 0, 100000000, 0),
    maxBudget: clampInt(row.max_budget, 0, 100000000, 0),
    amountMode,
    defaultAmount: clampInt(row.default_amount, 0, 1000000000, 0),
    planTiers: safeJsonParse<string[]>(row.plan_tiers_json, []),
    paymentPeriods: safeJsonParse<string[]>(row.payment_periods_json, []),
    defaultPaymentPeriod: String(row.default_payment_period || ''),
    defaultRiders: safeJsonParse<string[]>(row.default_riders_json, []),
    availableRiders: normalizeRiderOptions(safeJsonParse<unknown[]>(row.available_riders_json, [])),
    coveragePeriods: safeJsonParse<string[]>(row.coverage_periods_json, ['终身']),
    defaultCoveragePeriod: String(row.default_coverage_period || (category === 'medical' || category === 'accident' ? '1年' : '终身')),
    payoutAges: normalizePayoutAges(safeJsonParse<unknown[]>(row.payout_ages_json, [])),
    defaultPayoutAge:
      row.default_payout_age !== null && row.default_payout_age !== undefined && Number(row.default_payout_age) > 0
        ? clampInt(row.default_payout_age, 1, 105, 60)
        : null,
    calcRuleNote: String(row.calc_rule_note || ''),
    featureSummary: String(row.feature_summary || ''),
    sortOrder: clampInt(row.sort_order, 0, 9999, 100),
    active: Number(row.active ?? 1) === 1,
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

const BUILTIN_DEFAULT_PRODUCTS: AiProductRecord[] = [
  {
    id: 'prod_med_value',
    name: '智选逸生百万医疗',
    productCode: 'G_DIMB',
    category: 'medical',
    matchKeywords: ['智选逸生', '智选康逸', '康惠一家', '百万医疗', 'G_DIMB', 'G_MIBSN'],
    tags: ['百万医疗', '性价比', '中低预算', '有社保优选', '保证续保'],
    minAge: 0,
    maxAge: 70,
    minBudget: 0,
    maxBudget: 20000,
    amountMode: 'plan',
    defaultAmount: 4000000,
    planTiers: ['基本责任A（有社保）', '基本责任A（无社保）', '基本责任B-加购（有社保）'],
    paymentPeriods: ['1年'],
    defaultPaymentPeriod: '1年',
    defaultRiders: ['扩展特需国际计划A(DIMRAS)', '院外一般药械(DIMR3S)'],
    availableRiders: [
      { code: 'DIMRAS', name: '扩展特需国际计划A', amountMode: 'plan', defaultAmount: 4000000, defaultSelected: false },
      { code: 'DIMR3S', name: '院外一般药械', amountMode: 'plan', defaultAmount: 4000000, defaultSelected: true },
      { code: 'DIMR4S', name: '全球特药海外医疗', amountMode: 'plan', defaultAmount: 4000000, defaultSelected: false },
    ],
    coveragePeriods: ['1年'],
    defaultCoveragePeriod: '1年',
    payoutAges: [],
    defaultPayoutAge: null,
    calcRuleNote: '固定400万保额（coverageEnable=N），按子计划与有无社保计算保费。',
    featureSummary: '友邦主力高性价比百万医疗险（G_DIMB），400万保额，支持扩展特需、院外药械及全球特药。',
    sortOrder: 10,
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
  {
    id: 'prod_med_highend',
    name: '传世无忧（2026）高端医疗',
    productCode: 'DIYHEM',
    category: 'medical',
    matchKeywords: ['传世无忧', '高端医疗', '尊享医疗', 'DIYHEM'],
    tags: ['高端医疗', '特需/国际部', '中高预算', '0免赔', '直付服务'],
    minAge: 0,
    maxAge: 70,
    minBudget: 20000,
    maxBudget: 0,
    amountMode: 'plan',
    defaultAmount: 8000000,
    planTiers: ['大陆计划（600万）', '大中华计划（800万）', '全球除美国计划（800万）', '全球计划（800万）'],
    paymentPeriods: ['1年'],
    defaultPaymentPeriod: '1年',
    defaultRiders: ['可选门诊/牙科/海外医疗(DIYOCR)'],
    availableRiders: [
      { code: 'DIYOCR', name: '可选门诊/牙科/重疾海外医疗', amountMode: 'plan', defaultAmount: 8000000, defaultSelected: true },
    ],
    coveragePeriods: ['1年'],
    defaultCoveragePeriod: '1年',
    payoutAges: [],
    defaultPayoutAge: null,
    calcRuleNote: '按地区计划与免赔额（2万/1万/0元）及是否含昂贵医院固定保额（600万/800万）试算保费。',
    featureSummary: '覆盖公立特需部、国际部及私立医院直付，适合中高预算家庭及高品质就医需求。',
    sortOrder: 20,
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
  {
    id: 'prod_ci_core',
    name: '友如意顺心版（2025）成人重疾',
    productCode: 'G_QAUWT',
    category: 'critical_illness',
    matchKeywords: ['友如意', '顺心版', '成人重疾', '重疾', 'G_QAUWT', 'G_RPICB2'],
    tags: ['重疾兜底', '轻中重症', '多次赔付', '成人主力'],
    minAge: 18,
    maxAge: 55,
    minBudget: 3000,
    maxBudget: 0,
    amountMode: 'coverage',
    defaultAmount: 500000,
    planTiers: ['A：轻10%中20%', 'B：轻20%中40%', 'C：轻30%中60%'],
    paymentPeriods: ['10年', '20年', '30年'],
    defaultPaymentPeriod: '20年',
    defaultRiders: ['恶性肿瘤多次赔(QCCR10)', '附加豁免保费(QCIWPUB)'],
    availableRiders: [
      { code: 'QCCR10', name: '恶性肿瘤多次赔', amountMode: 'coverage', defaultAmount: 500000, defaultSelected: true },
      { code: 'QMCIU10', name: '多次重疾赔付', amountMode: 'coverage', defaultAmount: 500000, defaultSelected: false },
      { code: 'QCIWPUB', name: '附加轻如意豁免保费', amountMode: 'plan', defaultAmount: 0, defaultSelected: true },
      { code: 'A65TL10', name: '定期寿险附加保障', amountMode: 'coverage', defaultAmount: 500000, defaultSelected: false },
      { code: 'Y23LHI', name: '住院医疗津贴', amountMode: 'coverage', defaultAmount: 200, defaultSelected: false },
    ],
    coveragePeriods: ['终身'],
    defaultCoveragePeriod: '终身',
    payoutAges: [],
    defaultPayoutAge: null,
    calcRuleNote: '输入基本保额（coverageEnable=Y），系统按年龄、性别、计划ABC及交费期试算保费。',
    featureSummary: '成人核心重疾方案（G_QAUWT），覆盖轻症、中症、重疾，建议家庭经济支柱保额30万~50万以上。',
    sortOrder: 30,
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
  {
    id: 'prod_ci_child',
    name: '友如意星享版（2025）少儿重疾',
    productCode: 'G_QAUWJT',
    category: 'critical_illness',
    matchKeywords: ['友如意星享', '星享版', '少儿重疾', '儿童重疾', 'G_QAUWJT', 'G_RPICBJ2'],
    tags: ['少儿重疾', '白血病/特定重疾双倍', '高性价比', '轻中重症', '投保人豁免'],
    minAge: 0,
    maxAge: 17,
    minBudget: 1500,
    maxBudget: 0,
    amountMode: 'coverage',
    defaultAmount: 500000,
    planTiers: ['B：轻20%中40%', 'C：轻30%中60%'],
    paymentPeriods: ['10年', '20年', '30年'],
    defaultPaymentPeriod: '20年',
    defaultRiders: ['投保人保费豁免(QCIWPUB)', '少儿住院医疗(6YLJHSR4)'],
    availableRiders: [
      { code: 'QCIWPUB', name: '投保人保费豁免', amountMode: 'plan', defaultAmount: 0, defaultSelected: true },
      { code: '6YLJHSR4', name: '少儿住院医疗', amountMode: 'plan', defaultAmount: 0, defaultSelected: true },
      { code: 'QCCR20', name: '恶性肿瘤多次赔', amountMode: 'coverage', defaultAmount: 500000, defaultSelected: false },
    ],
    coveragePeriods: ['终身'],
    defaultCoveragePeriod: '终身',
    payoutAges: [],
    defaultPayoutAge: null,
    calcRuleNote: '少儿专属（0-17岁），输入基本保额（coverageEnable=Y）试算年交保费。',
    featureSummary: '专为0-17岁未成年人设计的重疾保障（G_QAUWJT），含少儿特定疾病额外赔付及投保人豁免。',
    sortOrder: 35,
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
  {
    id: 'prod_annuity_retire',
    name: '友邦自在福2026A款养老年金',
    productCode: 'G_SA2026A',
    category: 'annuity',
    matchKeywords: ['自在福', '友自在', '自在未来', '养老年金', '年金', 'G_SA2026A', 'G_RHYBN'],
    tags: ['养老现金流', '分红型', '退休规划', '稳定给付'],
    minAge: 0,
    maxAge: 75,
    minBudget: 10000,
    maxBudget: 0,
    amountMode: 'premium',
    defaultAmount: 30000,
    planTiers: ['年领版', '月领版'],
    paymentPeriods: ['趸交', '3年', '6年'],
    defaultPaymentPeriod: '3年',
    defaultRiders: [],
    availableRiders: [],
    coveragePeriods: ['20年', '25年', '30年'],
    defaultCoveragePeriod: '25年',
    payoutAges: [60, 65, 70],
    defaultPayoutAge: 65,
    calcRuleNote: '输入期交保费（preniumEnable=Y），系统反算基本保额与各年度现金流及分红利益。',
    featureSummary: '高龄/退休养老现金流年金险（G_SA2026A），按保费测算，支持年领/月领及65/70岁起领。',
    sortOrder: 40,
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
  {
    id: 'prod_pension_tax',
    name: '友邦利享年年2026（个人养老金）',
    productCode: 'G_PPB',
    category: 'pension',
    matchKeywords: ['利享年年', '优享未来', '优享年年', '个人养老金', 'G_PPB'],
    tags: ['个人养老金', '税优抵扣', '年上限1.2万', '稳健养老'],
    minAge: 18,
    maxAge: 60,
    minBudget: 1000,
    maxBudget: 0,
    amountMode: 'premium',
    defaultAmount: 12000,
    planTiers: ['个人养老金税优计划'],
    paymentPeriods: ['6年', '8年', '10年', '12年', '15年', '18年', '20年'],
    defaultPaymentPeriod: '20年',
    defaultRiders: [],
    availableRiders: [],
    coveragePeriods: ['至85周岁', '至70周岁', '至80周岁', '终身'],
    defaultCoveragePeriod: '至85周岁',
    payoutAges: [55, 60, 65],
    defaultPayoutAge: 65,
    calcRuleNote: '输入年交保费（preniumEnable=Y，个人养老金默认12,000元上限，优先20年交、65周岁起领至85周岁），系统反算基本保额。',
    featureSummary: '国家个人养老金税优产品（G_PPB），每年最高抵税额度12,000元，适合18-60岁工薪阶层。',
    sortOrder: 50,
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
  {
    id: 'prod_wl_legacy',
    name: '传世盈佳珍藏（增额终身寿·分红型）',
    productCode: 'G_ISWLS6',
    category: 'whole_life',
    matchKeywords: ['传世盈佳', '传世鑫选', '盈佳', '鑫选', '增额终身寿', 'G_ISWLS6', 'G_ISWLF6'],
    tags: ['增额终身寿', '长期储蓄', '灵活减保', '子女教育储备', '财富传承'],
    minAge: 0,
    maxAge: 70,
    minBudget: 20000,
    maxBudget: 0,
    amountMode: 'premium',
    defaultAmount: 50000,
    planTiers: ['单被保人珍藏版'],
    paymentPeriods: ['趸交', '3年', '6年', '10年', '15年', '20年'],
    defaultPaymentPeriod: '6年',
    defaultRiders: [],
    availableRiders: [
      { code: 'Y23LHI', name: '住院医疗津贴', amountMode: 'coverage', defaultAmount: 200, defaultSelected: false },
      { code: 'A65TL10', name: '定期寿险附加保障', amountMode: 'coverage', defaultAmount: 500000, defaultSelected: false },
    ],
    coveragePeriods: ['终身'],
    defaultCoveragePeriod: '终身',
    payoutAges: [],
    defaultPayoutAge: null,
    calcRuleNote: '输入期交保费（preniumEnable=Y），支持设置领取模板（drawflag=2）测算教育金/养老金。',
    featureSummary: '兼顾长期稳健复利增长、灵活减保规划教育金与定向财富传承的增额终身寿险（G_ISWLS6）。',
    sortOrder: 60,
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
  {
    id: 'prod_acc_care',
    name: '友邦悦安益综合意外险',
    productCode: 'G_C26NIPA',
    category: 'accident',
    matchKeywords: ['悦安益', '安益', '守护意外', '综合意外', '意外险', 'G_C26NIPA'],
    tags: ['意外身故伤残', '意外医疗报销', '含猝死保障', '低保费高杠杆', '全年龄段兜底'],
    minAge: 0,
    maxAge: 75,
    minBudget: 100,
    maxBudget: 0,
    amountMode: 'coverage',
    defaultAmount: 500000,
    planTiers: ['基础版', '尊享版'],
    paymentPeriods: ['1年'],
    defaultPaymentPeriod: '1年',
    defaultRiders: ['意外医疗(C26SAMR)', '猝死保障(C26SDIS)', '意外住院津贴(C26SAHI)'],
    availableRiders: [
      { code: 'C26SAMR', name: '意外医药补偿(有社保)', amountMode: 'coverage', defaultAmount: 50000, defaultSelected: true },
      { code: 'C26SDIS', name: '猝死特定保障', amountMode: 'coverage', defaultAmount: 300000, defaultSelected: true },
      { code: 'C26SAHI', name: '意外住院每日津贴', amountMode: 'coverage', defaultAmount: 200, defaultSelected: false },
    ],
    coveragePeriods: ['1年'],
    defaultCoveragePeriod: '1年',
    payoutAges: [],
    defaultPayoutAge: null,
    calcRuleNote: '输入基本保额（coverageEnable=Y），同时可单独勾选并设定意外医疗/猝死/住院津贴保额。',
    featureSummary: '全年龄段综合意外保障（G_C26NIPA），支持附加意外医疗、猝死与住院津贴。',
    sortOrder: 70,
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
  {
    id: 'prod_tl_pillar',
    name: '友邦百倍安欣（精英版）定期寿险',
    productCode: 'G_A65TLB',
    category: 'term_life',
    matchKeywords: ['百倍安欣', '挚爱', '定期寿险', '定寿', '身故保障', 'G_A65TLB'],
    tags: ['家庭经济支柱', '高杠杆身故', '覆盖房贷车贷', '保至65岁', '低保费高保额'],
    minAge: 18,
    maxAge: 55,
    minBudget: 500,
    maxBudget: 0,
    amountMode: 'coverage',
    defaultAmount: 1000000,
    planTiers: ['精英版'],
    paymentPeriods: ['10年', '20年'],
    defaultPaymentPeriod: '20年',
    defaultRiders: ['附加轻如意豁免保费(QCIWPUB)'],
    availableRiders: [
      { code: 'QCIWPUB', name: '附加轻如意豁免保费', amountMode: 'plan', defaultAmount: 0, defaultSelected: false },
    ],
    coveragePeriods: ['至65周岁'],
    defaultCoveragePeriod: '至65周岁',
    payoutAges: [],
    defaultPayoutAge: null,
    calcRuleNote: '输入身故基本保额（coverageEnable=Y），交费期10年/20年，保障至65周岁。',
    featureSummary: '专为家庭经济支柱配置（G_A65TLB），低保费撬动百万级身故全残保障，覆盖房贷与家庭责任。',
    sortOrder: 80,
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
];

const BUILTIN_DEFAULT_RULES: AiStrategyRuleRecord[] = [
  {
    id: 'rule_med_budget_low',
    name: '中低预算/年轻基础医疗策略',
    category: 'medical',
    priority: 10,
    conditions: { minAge: 0, maxAge: 65, minBudget: 0, maxBudget: 20000, goals: ['medical'], hasSocialSecurity: 'any' },
    recommendations: [{ productId: 'prod_med_value', planTier: '普通部标准版', amountMode: 'plan', amountValue: 4000000, paymentPeriod: '1年', coveragePeriod: '1年', riders: [], reasonTemplate: '年预算控制在2万以内，优先配置高性价比百万医疗险兜底大额住院风险' }],
    guidanceNote: '预算2万元及以下时优先推荐性价比百万医疗。',
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
  {
    id: 'rule_med_budget_high',
    name: '中高预算高端/特需医疗策略',
    category: 'medical',
    priority: 15,
    conditions: { minAge: 0, maxAge: 70, minBudget: 20001, maxBudget: 0, goals: ['medical', 'high_end_medical'], hasSocialSecurity: 'any' },
    recommendations: [{ productId: 'prod_med_highend', planTier: '特需计划', amountMode: 'plan', amountValue: 8000000, paymentPeriod: '1年', coveragePeriod: '1年', riders: [], reasonTemplate: '年预算充裕，匹配中高端医疗特需计划，覆盖特需部/国际部优质就医资源' }],
    guidanceNote: '年预算超过2万或明确提到高端医疗时推荐传世无忧高端医疗。',
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
  {
    id: 'rule_ci_core',
    name: '重疾收入损失核心兜底策略',
    category: 'critical_illness',
    priority: 20,
    conditions: { minAge: 0, maxAge: 50, minBudget: 0, maxBudget: 0, goals: ['critical_illness'], hasSocialSecurity: 'any' },
    recommendations: [{ productId: 'prod_ci_core', planTier: '星享版', amountMode: 'coverage', amountValue: 500000, paymentPeriod: '20年', coveragePeriod: '终身', riders: [], reasonTemplate: '配置50万核心重疾保额（20年交），覆盖3-5年收入损失及康复费用' }],
    guidanceNote: '少儿或预算低于1万时可适当将重疾保额调整为30万。',
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
  {
    id: 'rule_retire_annuity',
    name: '退休养老终身现金流年金策略',
    category: 'annuity',
    priority: 30,
    conditions: { minAge: 20, maxAge: 60, minBudget: 10000, maxBudget: 0, goals: ['retirement'], hasSocialSecurity: 'any' },
    recommendations: [{ productId: 'prod_annuity_retire', planTier: '终身领取版', amountMode: 'premium', amountValue: 30000, budgetRatio: 0.5, paymentPeriod: '10年', coveragePeriod: '终身', payoutAge: 60, riders: [], reasonTemplate: '针对退休养老现金流诉求，配置养老年金锁定终身稳定领取现金流' }],
    guidanceNote: '客户明确强调退休后稳定领钱、养老现金流时推荐养老年金。',
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
  {
    id: 'rule_savings_whole_life',
    name: '教育金/稳健储蓄/财富传承增额寿策略',
    category: 'whole_life',
    priority: 35,
    conditions: { minAge: 0, maxAge: 70, minBudget: 20000, maxBudget: 0, goals: ['education', 'savings', 'legacy'], hasSocialSecurity: 'any' },
    recommendations: [{ productId: 'prod_wl_legacy', planTier: '标准版', amountMode: 'premium', amountValue: 50000, budgetRatio: 0.6, paymentPeriod: '5年', coveragePeriod: '终身', riders: [], reasonTemplate: '针对教育储备/稳健增值/财富传承需求，配置增额终身寿兼顾复利增长与灵活减保' }],
    guidanceNote: '客户目的为教育金、稳健增值或财富传承时推荐增额终身寿。',
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
  {
    id: 'rule_tax_pension',
    name: '个税抵扣个人养老金策略（利享年年20年65-85）',
    category: 'pension',
    priority: 40,
    conditions: { minAge: 18, maxAge: 60, minBudget: 0, maxBudget: 0, goals: ['tax_saving'], hasSocialSecurity: 'any' },
    recommendations: [{ productId: 'prod_pension_tax', planTier: '个人养老金税优计划', amountMode: 'premium', amountValue: 12000, paymentPeriod: '20年', coveragePeriod: '至85周岁', payoutAge: 65, riders: [], reasonTemplate: '个人养老金优先配置利享年年，20年交、65周岁起领至85周岁，兼顾每年12,000元个税抵扣与稳健养老现金流' }],
    guidanceNote: '提到节税、抵税、个人养老金时优先推荐利享年年，默认20年交、65岁起领至85周岁、年交12,000元。',
    active: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  },
];

export async function listAiProducts(db: D1Database, onlyActive = false): Promise<AiProductRecord[]> {
  const sql = onlyActive
    ? 'SELECT * FROM ai_products WHERE active = 1 ORDER BY sort_order ASC, created_at ASC'
    : 'SELECT * FROM ai_products ORDER BY sort_order ASC, created_at ASC';
  const { results } = await db.prepare(sql).all<Record<string, unknown>>().catch(() => ({ results: [] }));
  const rows = (results || []).map(mapProductRow);
  if (rows.length === 0) {
    return BUILTIN_DEFAULT_PRODUCTS;
  }
  return rows;
}

export async function upsertAiProduct(
  db: D1Database,
  payload: Record<string, unknown>,
  explicitId?: string
): Promise<AiProductRecord> {
  const now = Date.now();
  const id = String(explicitId || payload.id || '').trim() || `prod_${generateId('').replace(/_/g, '').slice(0, 12)}`;
  const name = String(payload.name || '').trim();
  if (!name) throw new Error('产品名称不能为空');

  const existing = await db
    .prepare('SELECT created_at FROM ai_products WHERE id = ?')
    .bind(id)
    .first<{ created_at: number }>()
    .catch(() => null);

  const catRaw = String(payload.category || 'medical').trim();
  const validCats: AiProductCategory[] = [
    'medical',
    'critical_illness',
    'annuity',
    'whole_life',
    'pension',
    'accident',
    'term_life',
  ];
  const category = validCats.includes(catRaw as AiProductCategory) ? catRaw : 'medical';
  const modeRaw = String(payload.amountMode || 'coverage').trim();
  const amountMode =
    modeRaw === 'premium' || modeRaw === 'plan' || modeRaw === 'unit' ? modeRaw : 'coverage';

  const productCode = String(payload.productCode || '').trim();
  const matchKeywords = normalizeStringArray(payload.matchKeywords);
  const tags = normalizeStringArray(payload.tags);
  const minAge = clampInt(payload.minAge, 0, 105, 0);
  const maxAge = Math.max(minAge, clampInt(payload.maxAge, 0, 105, 80));
  const minBudget = clampInt(payload.minBudget, 0, 100000000, 0);
  const maxBudget = clampInt(payload.maxBudget, 0, 100000000, 0);
  const defaultAmount = clampInt(payload.defaultAmount, 0, 1000000000, 0);
  const planTiers = normalizeStringArray(payload.planTiers);
  const paymentPeriods = normalizeStringArray(payload.paymentPeriods);
  const defaultPaymentPeriod = String(payload.defaultPaymentPeriod || paymentPeriods[0] || '').trim();
  const defaultRiders = normalizeStringArray(payload.defaultRiders);
  const availableRiders = normalizeRiderOptions(payload.availableRiders);
  const coveragePeriods = normalizeStringArray(payload.coveragePeriods);
  const defaultCoveragePeriod = String(
    payload.defaultCoveragePeriod || coveragePeriods[0] || (category === 'medical' || category === 'accident' ? '1年' : '终身')
  ).trim();
  const payoutAges = normalizePayoutAges(payload.payoutAges);
  const defaultPayoutAge =
    payload.defaultPayoutAge !== null && payload.defaultPayoutAge !== undefined && Number(payload.defaultPayoutAge) > 0
      ? clampInt(payload.defaultPayoutAge, 1, 105, 60)
      : null;
  const calcRuleNote = String(payload.calcRuleNote || '').trim().slice(0, 500);
  const featureSummary = String(payload.featureSummary || '').trim().slice(0, 1000);
  const sortOrder = clampInt(payload.sortOrder, 0, 9999, 100);
  const active = payload.active === undefined ? 1 : payload.active ? 1 : 0;
  const createdAt = existing ? Number(existing.created_at || now) : now;

  await db
    .prepare(
      `INSERT INTO ai_products (
         id, name, product_code, category, match_keywords_json, tags_json,
         min_age, max_age, min_budget, max_budget, amount_mode, default_amount,
         plan_tiers_json, payment_periods_json, default_payment_period, default_riders_json,
         available_riders_json, coverage_periods_json, default_coverage_period,
         payout_ages_json, default_payout_age, calc_rule_note,
         feature_summary, sort_order, active, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         product_code = excluded.product_code,
         category = excluded.category,
         match_keywords_json = excluded.match_keywords_json,
         tags_json = excluded.tags_json,
         min_age = excluded.min_age,
         max_age = excluded.max_age,
         min_budget = excluded.min_budget,
         max_budget = excluded.max_budget,
         amount_mode = excluded.amount_mode,
         default_amount = excluded.default_amount,
         plan_tiers_json = excluded.plan_tiers_json,
         payment_periods_json = excluded.payment_periods_json,
         default_payment_period = excluded.default_payment_period,
         default_riders_json = excluded.default_riders_json,
         available_riders_json = excluded.available_riders_json,
         coverage_periods_json = excluded.coverage_periods_json,
         default_coverage_period = excluded.default_coverage_period,
         payout_ages_json = excluded.payout_ages_json,
         default_payout_age = excluded.default_payout_age,
         calc_rule_note = excluded.calc_rule_note,
         feature_summary = excluded.feature_summary,
         sort_order = excluded.sort_order,
         active = excluded.active,
         updated_at = excluded.updated_at`
    )
    .bind(
      id,
      name,
      productCode,
      category,
      JSON.stringify(matchKeywords),
      JSON.stringify(tags),
      minAge,
      maxAge,
      minBudget,
      maxBudget,
      amountMode,
      defaultAmount,
      JSON.stringify(planTiers),
      JSON.stringify(paymentPeriods),
      defaultPaymentPeriod,
      JSON.stringify(defaultRiders),
      JSON.stringify(availableRiders),
      JSON.stringify(coveragePeriods.length > 0 ? coveragePeriods : ['终身']),
      defaultCoveragePeriod,
      JSON.stringify(payoutAges),
      defaultPayoutAge,
      calcRuleNote,
      featureSummary,
      sortOrder,
      active,
      createdAt,
      now
    )
    .run();

  const saved = await db.prepare('SELECT * FROM ai_products WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!saved) throw new Error('保存产品失败');
  return mapProductRow(saved);
}

export async function deleteAiProduct(db: D1Database, id: string): Promise<boolean> {
  const res = await db.prepare('DELETE FROM ai_products WHERE id = ?').bind(id).run();
  return Number(res.meta?.changes || 0) > 0;
}

/**
 * 自动生成并落库初始可推荐产品库与 AI 识别特征标签。
 * 默认不覆盖已有产品（按 id 与产品名称去重）；overwrite=true 时重置内置产品。
 */
export async function seedInitialAiProducts(
  db: D1Database,
  options: { overwrite?: boolean } = {}
): Promise<{ inserted: number; updated: number; skipped: number; total: number; items: AiProductRecord[] }> {
  const overwrite = Boolean(options.overwrite);
  const { results } = await db
    .prepare('SELECT id, name FROM ai_products')
    .all<Record<string, unknown>>()
    .catch(() => ({ results: [] }));
  const existingIds = new Set<string>();
  const existingNames = new Set<string>();
  for (const row of results || []) {
    if (row.id) existingIds.add(String(row.id));
    if (row.name) existingNames.add(String(row.name).trim());
  }

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const prod of BUILTIN_DEFAULT_PRODUCTS) {
    const hasId = existingIds.has(prod.id);
    const hasName = existingNames.has(prod.name.trim());
    if (!overwrite && (hasId || hasName)) {
      skipped += 1;
      continue;
    }
    await upsertAiProduct(
      db,
      {
        name: prod.name,
        productCode: prod.productCode,
        category: prod.category,
        matchKeywords: prod.matchKeywords,
        tags: prod.tags,
        minAge: prod.minAge,
        maxAge: prod.maxAge,
        minBudget: prod.minBudget,
        maxBudget: prod.maxBudget,
        amountMode: prod.amountMode,
        defaultAmount: prod.defaultAmount,
        planTiers: prod.planTiers,
        paymentPeriods: prod.paymentPeriods,
        defaultPaymentPeriod: prod.defaultPaymentPeriod,
        defaultRiders: prod.defaultRiders,
        availableRiders: prod.availableRiders,
        coveragePeriods: prod.coveragePeriods,
        defaultCoveragePeriod: prod.defaultCoveragePeriod,
        payoutAges: prod.payoutAges,
        defaultPayoutAge: prod.defaultPayoutAge,
        calcRuleNote: prod.calcRuleNote,
        featureSummary: prod.featureSummary,
        sortOrder: prod.sortOrder,
        active: prod.active,
      },
      prod.id
    );
    if (hasId) updated += 1;
    else inserted += 1;
  }

  const items = await listAiProducts(db, false);
  return { inserted, updated, skipped, total: items.length, items };
}

function mapRuleRow(row: Record<string, unknown>): AiStrategyRuleRecord {
  return {
    id: String(row.id),
    name: String(row.name || ''),
    category: String(row.category || 'combo'),
    priority: clampInt(row.priority, 1, 9999, 100),
    conditions: safeJsonParse<AiRuleConditions>(row.conditions_json, {}),
    recommendations: safeJsonParse<AiRuleRecommendationSpec[]>(row.recommendations_json, []),
    guidanceNote: String(row.guidance_note || ''),
    active: Number(row.active ?? 1) === 1,
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

export async function listAiStrategyRules(db: D1Database, onlyActive = false): Promise<AiStrategyRuleRecord[]> {
  const sql = onlyActive
    ? 'SELECT * FROM ai_strategy_rules WHERE active = 1 ORDER BY priority ASC, created_at ASC'
    : 'SELECT * FROM ai_strategy_rules ORDER BY priority ASC, created_at ASC';
  const { results } = await db.prepare(sql).all<Record<string, unknown>>().catch(() => ({ results: [] }));
  const rows = (results || []).map(mapRuleRow);
  if (rows.length === 0) {
    return BUILTIN_DEFAULT_RULES;
  }
  return rows;
}

export async function upsertAiStrategyRule(
  db: D1Database,
  payload: Record<string, unknown>,
  explicitId?: string
): Promise<AiStrategyRuleRecord> {
  const now = Date.now();
  const id = String(explicitId || payload.id || '').trim() || `rule_${generateId('').replace(/_/g, '').slice(0, 12)}`;
  const name = String(payload.name || '').trim();
  if (!name) throw new Error('策略名称不能为空');

  const existing = await db
    .prepare('SELECT created_at FROM ai_strategy_rules WHERE id = ?')
    .bind(id)
    .first<{ created_at: number }>()
    .catch(() => null);

  const condIn = (payload.conditions && typeof payload.conditions === 'object' ? payload.conditions : {}) as Record<string, unknown>;
  const conditions: AiRuleConditions = {
    minAge: clampInt(condIn.minAge, 0, 105, 0),
    maxAge: clampInt(condIn.maxAge, 0, 105, 80),
    minBudget: clampInt(condIn.minBudget, 0, 100000000, 0),
    maxBudget: clampInt(condIn.maxBudget, 0, 100000000, 0),
    goals: normalizeStringArray(condIn.goals),
    hasSocialSecurity:
      condIn.hasSocialSecurity === 'yes' || condIn.hasSocialSecurity === 'no' ? condIn.hasSocialSecurity : 'any',
    roles: normalizeStringArray(condIn.roles),
  };

  const recsRaw = Array.isArray(payload.recommendations) ? payload.recommendations : [];
  const recommendations: AiRuleRecommendationSpec[] = recsRaw
    .filter((r) => r && typeof r === 'object' && String((r as Record<string, unknown>).productId || '').trim())
    .map((r) => {
      const rec = r as Record<string, unknown>;
      const modeRaw = String(rec.amountMode || 'coverage').trim();
      const amountMode: AiAmountMode = modeRaw === 'premium' || modeRaw === 'plan' ? modeRaw : 'coverage';
      const ratio = Number(rec.budgetRatio);
      const payout = Number(rec.payoutAge);
      return {
        productId: String(rec.productId).trim(),
        planTier: String(rec.planTier || '').trim(),
        amountMode,
        amountValue: clampInt(rec.amountValue, 0, 1000000000, 0),
        budgetRatio: Number.isFinite(ratio) && ratio > 0 && ratio <= 1 ? Math.round(ratio * 100) / 100 : undefined,
        paymentPeriod: String(rec.paymentPeriod || '').trim(),
        coveragePeriod: String(rec.coveragePeriod || '').trim(),
        payoutAge: Number.isFinite(payout) && payout > 0 && payout <= 105 ? Math.round(payout) : null,
        riders: normalizeStringArray(rec.riders),
        reasonTemplate: String(rec.reasonTemplate || '').trim().slice(0, 500),
      };
    });

  const category = String(payload.category || 'combo').trim() || 'combo';
  const priority = clampInt(payload.priority, 1, 9999, 100);
  const guidanceNote = String(payload.guidanceNote || '').trim().slice(0, 2000);
  const active = payload.active === undefined ? 1 : payload.active ? 1 : 0;
  const createdAt = existing ? Number(existing.created_at || now) : now;

  await db
    .prepare(
      `INSERT INTO ai_strategy_rules (
         id, name, category, priority, conditions_json, recommendations_json,
         guidance_note, active, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         category = excluded.category,
         priority = excluded.priority,
         conditions_json = excluded.conditions_json,
         recommendations_json = excluded.recommendations_json,
         guidance_note = excluded.guidance_note,
         active = excluded.active,
         updated_at = excluded.updated_at`
    )
    .bind(
      id,
      name,
      category,
      priority,
      JSON.stringify(conditions),
      JSON.stringify(recommendations),
      guidanceNote,
      active,
      createdAt,
      now
    )
    .run();

  const saved = await db
    .prepare('SELECT * FROM ai_strategy_rules WHERE id = ?')
    .bind(id)
    .first<Record<string, unknown>>();
  if (!saved) throw new Error('保存策略规则失败');
  return mapRuleRow(saved);
}

export async function deleteAiStrategyRule(db: D1Database, id: string): Promise<boolean> {
  const res = await db.prepare('DELETE FROM ai_strategy_rules WHERE id = ?').bind(id).run();
  return Number(res.meta?.changes || 0) > 0;
}

export async function checkAiAccess(
  db: D1Database,
  userId: string,
  snapshot: { entitlements?: { subscriptionTier?: string | null; trialActive?: boolean } } | null,
  settings: AiSettingsRecord,
  now = Date.now()
): Promise<{
  allowed: boolean;
  denyReason: string;
  usedToday: number;
  dailyLimit: number;
  remainingToday: number;
}> {
  const todayDate = getShanghaiDateStr(now);
  const countRow = await db
    .prepare('SELECT COUNT(*) AS cnt FROM ai_usage_logs WHERE user_id = ? AND usage_date = ? AND mode != ?')
    .bind(userId, todayDate, 'admin_sandbox')
    .first<{ cnt: number }>()
    .catch(() => ({ cnt: 0 }));
  const usedToday = Number(countRow?.cnt || 0);
  const dailyLimit = settings.dailyLimitPerUser;
  const remainingToday = Math.max(0, dailyLimit - usedToday);

  if (!settings.enabled) {
    return {
      allowed: false,
      denyReason: 'AI 智能配单功能暂未开启',
      usedToday,
      dailyLimit,
      remainingToday,
    };
  }

  const tier = snapshot?.entitlements?.subscriptionTier || null;
  const trialActive = Boolean(snapshot?.entitlements?.trialActive);

  if (settings.accessPolicy === 'pro_only' && tier !== 'pro') {
    return {
      allowed: false,
      denyReason: 'AI 智能配单当前仅限「销冠会员」使用，请先升级订阅',
      usedToday,
      dailyLimit,
      remainingToday,
    };
  }

  if (settings.accessPolicy === 'member_or_trial' && !tier && !trialActive) {
    return {
      allowed: false,
      denyReason: '您的 7 天试用已到期，开通「精英会员」或「销冠会员」即可继续使用 AI 智能配单',
      usedToday,
      dailyLimit,
      remainingToday,
    };
  }

  if (usedToday >= dailyLimit) {
    return {
      allowed: false,
      denyReason: `今日 AI 分析次数已达上限（${dailyLimit} 次/日），请明天再试`,
      usedToday,
      dailyLimit,
      remainingToday: 0,
    };
  }

  return {
    allowed: true,
    denyReason: '',
    usedToday,
    dailyLimit,
    remainingToday,
  };
}

function parseChineseBudget(text: string): number | null {
  // 月交/每月 X 元
  const monthMatch = /(?:每月|月交|一个月|月预算)\s*(?:约|大概|在)?\s*(\d+(?:\.\d+)?)\s*(万|w|千|k|元|块)?/i.exec(text);
  if (monthMatch) {
    const val = Number(monthMatch[1]);
    const unit = (monthMatch[2] || '').toLowerCase();
    if (Number.isFinite(val) && val > 0) {
      const monthly = unit === '万' || unit === 'w' ? val * 10000 : unit === '千' || unit === 'k' ? val * 1000 : val;
      return Math.round(monthly * 12);
    }
  }

  // 年预算 / 预算 X 万 / 一年 X w
  const yearMatch =
    /(?:年预算|每年|一年|总预算|预算|保费)\s*(?:约|大概|在|控制在)?\s*(\d+(?:\.\d+)?)\s*(?:[-~到至]\s*(\d+(?:\.\d+)?))?\s*(万|w|千|k|元|块)?/i.exec(
      text
    );
  if (yearMatch) {
    const v1 = Number(yearMatch[1]);
    const v2 = yearMatch[2] ? Number(yearMatch[2]) : NaN;
    const val = Number.isFinite(v2) ? (v1 + v2) / 2 : v1;
    const unit = (yearMatch[3] || '').toLowerCase();
    if (Number.isFinite(val) && val > 0) {
      if (unit === '万' || unit === 'w') return Math.round(val * 10000);
      if (unit === '千' || unit === 'k') return Math.round(val * 1000);
      if (val < 200 && !unit) return Math.round(val * 10000); // e.g. "预算3" rarely without unit, but "预算1.5" -> 1.5w
      return Math.round(val);
    }
  }

  // 兜底：例如 "3万左右" / "5w"
  const looseWan = /(\d+(?:\.\d+)?)\s*(?:万|w)(?:元)?(?:左右|预算|以内)?/i.exec(text);
  if (looseWan) {
    const val = Number(looseWan[1]);
    if (Number.isFinite(val) && val > 0 && val <= 1000) {
      return Math.round(val * 10000);
    }
  }
  return null;
}

const CN_DIGIT_MAP: Record<string, string> = {
  零: '0',
  〇: '0',
  一: '1',
  二: '2',
  两: '2',
  三: '3',
  四: '4',
  五: '5',
  六: '6',
  七: '7',
  八: '8',
  九: '9',
};

function parseCnDigitsToInt(raw: string): number | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^\d+$/.test(s)) return Number(s);
  // 2位或4位逐字年份（如 "九四" -> 94, "一九九四" -> 1994）
  let mapped = '';
  let allDigits = true;
  for (const ch of s) {
    if (CN_DIGIT_MAP[ch] !== undefined) mapped += CN_DIGIT_MAP[ch];
    else {
      allDigits = false;
      break;
    }
  }
  if (allDigits && mapped) return Number(mapped);

  // 中文十进制年龄（如 "三十五" / "二十八" / "十八" / "十"）
  const tenIdx = s.indexOf('十');
  if (tenIdx !== -1) {
    const left = s.slice(0, tenIdx);
    const right = s.slice(tenIdx + 1);
    const tens = left ? Number(CN_DIGIT_MAP[left] ?? NaN) : 1;
    const ones = right ? Number(CN_DIGIT_MAP[right] ?? NaN) : 0;
    if (Number.isFinite(tens) && Number.isFinite(ones)) {
      return tens * 10 + ones;
    }
  }
  return null;
}

function extractPaymentPeriod(text: string): string {
  if (/趸交|一次交清|一次性交/.test(text)) return '趸交';
  const m = /(?:买|交|缴|存|分|投)\s*(\d{1,2})\s*年|(\d{1,2})\s*年(?:交|缴|期|的)/.exec(text);
  const yr = m ? Number(m[1] || m[2]) : NaN;
  if (Number.isFinite(yr) && yr >= 1 && yr <= 30) {
    return `${yr}年`;
  }
  return '';
}

function extractAgesFromText(text: string, nowYear = new Date().getFullYear()): number[] {
  const ages: number[] = [];

  // 1. 显式周岁/岁（阿拉伯数字或中文数字，如 "35岁"、"三十五岁"）
  const ageRe = /(\d{1,3}|[一二三四五六七八九十两]{1,3})\s*(?:岁|周岁)/g;
  let am: RegExpExecArray | null;
  while ((am = ageRe.exec(text)) !== null) {
    const ageVal = parseCnDigitsToInt(am[1]);
    if (ageVal !== null && Number.isFinite(ageVal) && ageVal >= 0 && ageVal <= 105) {
      ages.push(ageVal);
    }
  }

  // 2. 四位出生年份（如 "1994年" / "一九九四年"）
  const fullYearRe = /(?:^|[^\d])(19\d{2}|20[0-2]\d)\s*年/g;
  let ym4: RegExpExecArray | null;
  while ((ym4 = fullYearRe.exec(text)) !== null) {
    const y = Number(ym4[1]);
    const age = nowYear - y;
    if (age >= 0 && age <= 105) ages.push(age);
  }
  const cnYear4Re = /([一二][零〇九][零〇一二三四五六七八九]{2})\s*年/g;
  let cym4: RegExpExecArray | null;
  while ((cym4 = cnYear4Re.exec(text)) !== null) {
    const y = parseCnDigitsToInt(cym4[1]);
    if (y !== null) {
      const age = nowYear - y;
      if (age >= 0 && age <= 105) ages.push(age);
    }
  }

  // 3. 两位中文出生年份（如 "九四年" / "零零年" / "八五年"）
  const cnYear2Re = /(?:^|[^\d一二])([三四五六七八九零〇][零〇一二三四五六七八九])\s*年/g;
  let cym2: RegExpExecArray | null;
  while ((cym2 = cnYear2Re.exec(text)) !== null) {
    const y2 = parseCnDigitsToInt(cym2[1]);
    if (y2 !== null && y2 >= 0 && y2 <= 99) {
      const fullY = y2 >= 30 ? 1900 + y2 : 2000 + y2;
      const age = nowYear - fullY;
      if (age >= 0 && age <= 105) ages.push(age);
    }
  }

  // 4. 两位阿拉伯出生年份（如 "94年" / "94年的女生" / "00年的"），排除 "买20年/交10年/20年交"
  const numYear2Re = /(^|[^\d])(\d{2})\s*年/g;
  let ym2: RegExpExecArray | null;
  while ((ym2 = numYear2Re.exec(text)) !== null) {
    const idx = ym2.index + ym2[1].length;
    const beforeChar = idx > 0 ? text.slice(Math.max(0, idx - 2), idx) : '';
    const afterText = text.slice(idx + ym2[2].length);
    if (/[买交缴存分投]$/.test(beforeChar)) continue;
    if (/^\s*年(?:交|缴|期)/.test(afterText)) continue;
    const y2 = Number(ym2[2]);
    // 两位数年份：>=30 基本为 1930~1999 出生年；<30 仅在明确带 "出生/生/的男生/的女生/的男/的女" 时按 20xx 出生年处理
    const looksLikeBirth = /^\s*年\s*(?:的\s*(?:男|女|宝宝|小孩|孩子|同学|小伙|姑娘)|出生|生)/.test(afterText);
    if (y2 >= 30 || looksLikeBirth) {
      const fullY = y2 >= 30 ? 1900 + y2 : 2000 + y2;
      const age = nowYear - fullY;
      if (age >= 0 && age <= 105) ages.push(age);
    }
  }

  // 5. 年代代称（如 "90后" / "95后" / "00后"）
  if (ages.length === 0) {
    const genMatch = /(?:^|[^\d])([789]0|[789]5|00|05)后/.exec(text);
    if (genMatch) {
      const g = Number(genMatch[1]);
      const baseYear = g >= 50 ? 1900 + g + 2 : 2000 + g + 2;
      const age = nowYear - baseYear;
      if (age >= 0 && age <= 105) ages.push(age);
    }
  }

  return ages;
}

export function extractProfileByHeuristics(rawText: string, nowYear = new Date().getFullYear()): ExtractedCustomerProfile {
  const text = String(rawText || '').trim();
  const lower = text.toLowerCase();

  let relation: 'self' | 'child' | 'spouse' | 'parent' = 'self';
  if (/(?:给|帮|为).{0,6}(?:孩子|宝宝|儿子|女儿|小孩|娃)|少儿|男宝|女宝/.test(text)) {
    relation = 'child';
  } else if (/(?:给|帮|为).{0,6}(?:老公|丈夫|太太|妻子|老婆|配偶)/.test(text)) {
    relation = 'spouse';
  } else if (/(?:给|帮|为).{0,6}(?:父母|爸爸|妈妈|父亲|母亲|老人|爸妈)/.test(text)) {
    relation = 'parent';
  }

  const ages = extractAgesFromText(text, nowYear);

  let applicantAge = ages[0] ?? 32;
  let insuredAge = ages[0] ?? 32;
  if (relation === 'child') {
    if (ages.length >= 2) {
      applicantAge = Math.max(...ages);
      insuredAge = Math.min(...ages);
    } else if (ages.length === 1) {
      if (ages[0] <= 17) {
        insuredAge = ages[0];
        applicantAge = 32;
      } else {
        applicantAge = ages[0];
        insuredAge = 3;
      }
    } else {
      applicantAge = 32;
      insuredAge = 3;
    }
  } else if (relation === 'parent') {
    if (ages.length >= 2) {
      applicantAge = Math.min(...ages);
      insuredAge = Math.max(...ages);
    } else if (ages.length === 1) {
      if (ages[0] >= 48) {
        insuredAge = ages[0];
        applicantAge = 32;
      } else {
        applicantAge = ages[0];
        insuredAge = 58;
      }
    } else {
      applicantAge = 32;
      insuredAge = 58;
    }
  } else if (relation === 'spouse' && ages.length >= 2) {
    applicantAge = ages[0];
    insuredAge = ages[1];
  }

  let applicantGender: 'M' | 'F' = 'M';
  if (
    /妈妈|母亲|女宝|女儿|女生|女孩|女性|姑娘|宝妈|女士|小姐|老婆|妻子|太太|闺女|女的|(?:^|[\s\d，,。的岁后])女(?=$|[\s，,。生孩士性人])/.test(
      text
    )
  ) {
    applicantGender = 'F';
  }
  let insuredGender: 'M' | 'F' = applicantGender;
  if (relation === 'child') {
    if (/女宝|女儿|闺女|女孩/.test(text)) insuredGender = 'F';
    else if (/男宝|儿子|男孩/.test(text)) insuredGender = 'M';
    if (/妈妈|母亲|女士|太太/.test(text)) applicantGender = 'F';
    else if (/爸爸|父亲|先生/.test(text)) applicantGender = 'M';
  } else if (relation === 'spouse') {
    if (/给老公|给丈夫/.test(text)) {
      applicantGender = 'F';
      insuredGender = 'M';
    } else if (/给老婆|给妻子|给太太/.test(text)) {
      applicantGender = 'M';
      insuredGender = 'F';
    }
  }

  let hasSocialSecurity: boolean | null = null;
  if (/无社保|没有社保|没交社保|非社保/.test(text)) {
    hasSocialSecurity = false;
  } else if (/有社保|社保|医保|公费医疗/.test(text)) {
    hasSocialSecurity = true;
  }

  const goals: string[] = [];
  if (/高端医疗|特需|国际部|私立医院|直付|0免赔|中端医疗/.test(text)) {
    goals.push('high_end_medical');
    goals.push('medical');
  } else if (/医疗|住院|百万医疗|门诊/.test(text)) {
    goals.push('medical');
  }
  if (/重疾|大病|防癌|癌症|收入损失/.test(text)) {
    goals.push('critical_illness');
  }
  if (/个人养老金|税优|抵税|节税/.test(text)) {
    goals.push('tax_saving');
  }
  if (/养老年金|退休|年金|现金流|终身领|领钱/.test(text) || (/养老/.test(text) && !/个人养老金/.test(text))) {
    goals.push('retirement');
  }
  if (/教育|上学|大学|留学|婚嫁/.test(text)) {
    goals.push('education');
  }
  if (/增额|增额寿|储蓄|理财|增值|稳健|复利|减保/.test(text)) {
    goals.push('savings');
  }
  if (/传承|遗产|留给|指定受益/.test(text)) {
    goals.push('legacy');
  }
  if (/意外/.test(text)) {
    goals.push('accident');
  }
  if (/寿险|身故|房贷|定寿/.test(text) && !/增额/.test(text)) {
    goals.push('term_life');
  }

  // 若用户未明确说险种，根据年龄和预算给通用保障目标
  const annualBudget = parseChineseBudget(text);
  if (goals.length === 0) {
    goals.push('medical');
    if (insuredAge <= 50) goals.push('critical_illness');
    if (annualBudget && annualBudget >= 30000) goals.push('savings');
  }

  let occupationKeyword = '企业内勤';
  if (/企业主|老板|私企|创业|董事长|总经理/.test(lower)) occupationKeyword = '私营企业主';
  else if (/医生|护士|医护/.test(text)) occupationKeyword = '医护人员';
  else if (/教师|老师/.test(text)) occupationKeyword = '教师';
  else if (/程序员|工程师|it|互联网/i.test(text)) occupationKeyword = '计算机软件工程师';
  else if (relation === 'child' && insuredAge <= 6) occupationKeyword = '学龄前儿童';
  else if (relation === 'child' && insuredAge <= 18) occupationKeyword = '学生';

  const preferredPaymentPeriod =
    extractPaymentPeriod(text) || (goals.includes('tax_saving') ? '20年' : '');

  function resolveOccupation(age: number, isApplicantForChild: boolean): {
    occupationKeyword: string;
    occupationCode: string;
    occupationName: string;
    occupationType: AiOccupationType;
  } {
    if (!isApplicantForChild && (age <= 6 || /婴儿|幼儿|宝宝|学龄前|儿童/.test(text))) {
      return {
        occupationKeyword: '儿童',
        occupationCode: 'RE3',
        occupationName: '儿童',
        occupationType: 'child',
      };
    }
    if (!isApplicantForChild && ((age >= 7 && age <= 17) || /学生|小学|中学|初中|高中|大学|研究生/.test(text))) {
      return {
        occupationKeyword: '学生',
        occupationCode: 'NA1',
        occupationName: '学生',
        occupationType: 'student',
      };
    }
    if (!isApplicantForChild && (age >= 60 || /退休|离休|养老老人/.test(text))) {
      return {
        occupationKeyword: '退休人员',
        occupationCode: 'RE4',
        occupationName: '退休人员',
        occupationType: 'retired',
      };
    }
    if (/企业主|老板|私企|创业|董事长|总经理/.test(lower)) {
      return {
        occupationKeyword: '企业负责人',
        occupationCode: 'AA1',
        occupationName: '企业内勤人员(不从事危险工作)',
        occupationType: 'adult_office',
      };
    }
    return {
      occupationKeyword: occupationKeyword || '企业内勤',
      occupationCode: 'AA1',
      occupationName: '企业内勤人员(不从事危险工作)',
      occupationType: 'adult_office',
    };
  }

  const relationCodeMap: Record<'self' | 'child' | 'spouse' | 'parent', '20' | '21' | '23' | '25'> = {
    self: '20',
    spouse: '21',
    parent: '23',
    child: '25',
  };
  const appOcc = resolveOccupation(applicantAge, relation === 'child');
  const insOcc = relation === 'self' ? appOcc : resolveOccupation(insuredAge, false);

  return {
    relation,
    relationCode: relationCodeMap[relation],
    applicant: {
      gender: applicantGender,
      age: applicantAge,
      occupationKeyword: appOcc.occupationKeyword,
      occupationCode: appOcc.occupationCode,
      occupationName: appOcc.occupationName,
      occupationType: appOcc.occupationType,
    },
    insured: {
      gender: insuredGender,
      age: insuredAge,
      occupationKeyword: insOcc.occupationKeyword,
      occupationCode: insOcc.occupationCode,
      occupationName: insOcc.occupationName,
      occupationType: insOcc.occupationType,
      hasSocialSecurity,
    },
    annualBudget,
    preferredPaymentPeriod,
    goals: Array.from(new Set(goals)),
  };
}

function roundToThousand(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n < 1000) return Math.round(n);
  return Math.round(n / 1000) * 1000;
}

export function evaluateStrategyRules(
  profile: ExtractedCustomerProfile,
  products: AiProductRecord[],
  rules: AiStrategyRuleRecord[]
): {
  matchedRules: AiStrategyRuleRecord[];
  recommendations: AiRecommendationItem[];
} {
  const productMap = new Map<string, AiProductRecord>();
  for (const p of products) {
    if (p.active) productMap.set(p.id, p);
  }

  const insuredAge = profile.insured.age;
  const budget = profile.annualBudget;
  const goalSet = new Set(profile.goals);

  const matchedRules: AiStrategyRuleRecord[] = [];
  const recommendations: AiRecommendationItem[] = [];
  const seenProductIds = new Set<string>();

  const sortedRules = rules.filter((r) => r.active).sort((a, b) => a.priority - b.priority);
  for (const rule of sortedRules) {
    const c = rule.conditions || {};
    const minAge = Number(c.minAge ?? 0);
    const maxAge = Number(c.maxAge ?? 105);
    if (insuredAge < minAge || insuredAge > maxAge) continue;

    if (budget !== null) {
      const minB = Number(c.minBudget ?? 0);
      const maxB = Number(c.maxBudget ?? 0);
      if (minB > 0 && budget < minB) continue;
      if (maxB > 0 && budget > maxB) continue;
    } else if (Number(c.minBudget ?? 0) > 20000) {
      // 未提预算时不触发高门槛专属策略
      continue;
    }

    if (c.hasSocialSecurity === 'yes' && profile.insured.hasSocialSecurity === false) continue;
    if (c.hasSocialSecurity === 'no' && profile.insured.hasSocialSecurity === true) continue;

    if (Array.isArray(c.roles) && c.roles.length > 0 && !c.roles.includes(profile.relation)) continue;

    if (Array.isArray(c.goals) && c.goals.length > 0) {
      const hasGoalMatch = c.goals.some((g) => goalSet.has(g));
      if (!hasGoalMatch) continue;
    }

    matchedRules.push(rule);
    for (const spec of rule.recommendations || []) {
      const prod = productMap.get(spec.productId);
      if (!prod || seenProductIds.has(prod.id)) continue;
      if (insuredAge < prod.minAge || insuredAge > prod.maxAge) continue;

      seenProductIds.add(prod.id);
      const amountMode = spec.amountMode || prod.amountMode;
      let amountValue = Number(spec.amountValue || prod.defaultAmount || 0);
      if (amountMode === 'premium' && spec.budgetRatio && budget && budget > 0) {
        amountValue = Math.max(1000, roundToThousand(budget * spec.budgetRatio));
      } else if (amountMode === 'coverage' && budget && budget > 0 && budget <= 10000 && amountValue > 300000) {
        // 小预算自动温和下调建议保额至 30 万起
        amountValue = 300000;
      }

      const estimatedAnnualPremium =
        amountMode === 'premium'
          ? amountValue
          : prod.category === 'medical'
            ? prod.id === 'prod_med_highend'
              ? 8500
              : 1200
            : Math.max(2000, Math.round(amountValue * 0.015));

      recommendations.push({
        productId: prod.id,
        productCode: prod.productCode,
        productName: prod.name,
        category: prod.category,
        matchKeywords: prod.matchKeywords,
        tags: prod.tags,
        planTier: spec.planTier || prod.planTiers[0] || '',
        amountMode,
        amountValue,
        estimatedAnnualPremium,
        paymentPeriod:
          profile.preferredPaymentPeriod ||
          spec.paymentPeriod ||
          prod.defaultPaymentPeriod ||
          prod.paymentPeriods[0] ||
          '',
        coveragePeriod: spec.coveragePeriod || prod.defaultCoveragePeriod || (prod.category === 'medical' ? '1年' : '终身'),
        payoutAge: spec.payoutAge ?? prod.defaultPayoutAge ?? null,
        riders: spec.riders && spec.riders.length > 0 ? spec.riders : prod.defaultRiders,
        availableRiders: prod.availableRiders || [],
        coveragePeriods: prod.coveragePeriods || [],
        calcRuleNote: prod.calcRuleNote || '',
        reason: spec.reasonTemplate || prod.featureSummary || `匹配策略「${rule.name}」`,
        matchedRuleName: rule.name,
      });
    }
  }

  // 若规则未覆盖的目标仍有对应产品，做标签/类别兜底补充
  const goalToCategory: Record<string, AiProductCategory> = {
    medical: 'medical',
    high_end_medical: 'medical',
    critical_illness: 'critical_illness',
    retirement: 'annuity',
    tax_saving: 'pension',
    education: 'whole_life',
    savings: 'whole_life',
    legacy: 'whole_life',
    accident: 'accident',
    term_life: 'term_life',
  };

  for (const g of profile.goals) {
    const cat = goalToCategory[g];
    if (!cat) continue;
    if (recommendations.some((r) => r.category === cat)) continue;
    const candidate = products.find(
      (p) =>
        p.active &&
        !seenProductIds.has(p.id) &&
        p.category === cat &&
        insuredAge >= p.minAge &&
        insuredAge <= p.maxAge &&
        (budget === null || ((p.minBudget === 0 || budget >= p.minBudget) && (p.maxBudget === 0 || budget <= p.maxBudget)))
    );
    if (candidate) {
      seenProductIds.add(candidate.id);
      recommendations.push({
        productId: candidate.id,
        productCode: candidate.productCode,
        productName: candidate.name,
        category: candidate.category,
        matchKeywords: candidate.matchKeywords,
        tags: candidate.tags,
        planTier: candidate.planTiers[0] || '',
        amountMode: candidate.amountMode,
        amountValue: candidate.defaultAmount,
        estimatedAnnualPremium: candidate.amountMode === 'premium' ? candidate.defaultAmount : 3000,
        paymentPeriod:
          profile.preferredPaymentPeriod ||
          candidate.defaultPaymentPeriod ||
          candidate.paymentPeriods[0] ||
          '',
        coveragePeriod: candidate.defaultCoveragePeriod || (candidate.category === 'medical' ? '1年' : '终身'),
        payoutAge: candidate.defaultPayoutAge ?? null,
        riders: candidate.defaultRiders,
        availableRiders: candidate.availableRiders || [],
        coveragePeriods: candidate.coveragePeriods || [],
        calcRuleNote: candidate.calcRuleNote || '',
        reason: candidate.featureSummary || `按产品特征标签匹配「${candidate.tags.slice(0, 2).join('·')}」`,
        matchedRuleName: '产品标签智能匹配',
      });
    }
  }

  return { matchedRules, recommendations };
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const txt = String(raw || '').trim();
  if (!txt) return null;
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(txt);
  const candidate = fenced ? fenced[1].trim() : txt;
  try {
    const parsed = JSON.parse(candidate);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    const first = candidate.indexOf('{');
    const last = candidate.lastIndexOf('}');
    if (first !== -1 && last > first) {
      try {
        const sliced = JSON.parse(candidate.slice(first, last + 1));
        return sliced && typeof sliced === 'object' ? (sliced as Record<string, unknown>) : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function callOpenAiCompatibleLlm(
  settings: AiSettingsRecord,
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  fetchImpl: typeof fetch = fetch
): Promise<{ content: string; model: string }> {
  const baseUrl = normalizeOpenAiBaseUrl(settings.llmBaseUrl);
  const apiKey = String(settings.llmApiKey || '').trim();
  if (!baseUrl) {
    throw new Error('未配置 LLM 接口地址');
  }

  const endpoint = `${baseUrl}/chat/completions`;
  const model = settings.llmModel || 'deepseek-chat';

  async function doRequest(withJsonFormat: boolean): Promise<Response> {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 28000) : null;
    try {
      const bodyPayload: Record<string, unknown> = {
        model,
        temperature: settings.llmTemperature,
        messages,
      };
      if (withJsonFormat) {
        bodyPayload.response_format = { type: 'json_object' };
      }
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (apiKey) {
        headers.Authorization = `Bearer ${apiKey}`;
      }
      return await fetchImpl(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyPayload),
        signal: controller?.signal,
      });
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  let res = await doRequest(true);
  if (!res.ok && res.status === 400) {
    // 部分 OpenAI 兼容网关不支持 response_format，自动回退一次
    res = await doRequest(false);
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`LLM 请求失败 (${res.status}): ${errText.slice(0, 180)}`);
  }

  const json = (await res.json()) as {
    model?: string;
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = String(json?.choices?.[0]?.message?.content || '').trim();
  if (!content) {
    throw new Error('LLM 返回内容为空');
  }
  return { content, model: String(json?.model || model) };
}

function normalizeLlmOutput(
  parsed: Record<string, unknown>,
  fallbackProfile: ExtractedCustomerProfile,
  products: AiProductRecord[],
  fallbackRecs: AiRecommendationItem[]
): {
  summary: string;
  customer: ExtractedCustomerProfile;
  recommendations: AiRecommendationItem[];
  warnings: string[];
} {
  const prodById = new Map<string, AiProductRecord>();
  const prodByName = new Map<string, AiProductRecord>();
  for (const p of products) {
    prodById.set(p.id, p);
    prodByName.set(p.name.toLowerCase(), p);
  }

  const custIn = (parsed.customer && typeof parsed.customer === 'object'
    ? parsed.customer
    : {}) as Record<string, unknown>;
  const appIn = (custIn.applicant && typeof custIn.applicant === 'object'
    ? custIn.applicant
    : {}) as Record<string, unknown>;
  const insIn = (custIn.insured && typeof custIn.insured === 'object'
    ? custIn.insured
    : {}) as Record<string, unknown>;

  const relRaw = String(custIn.relation || fallbackProfile.relation).trim();
  const relation: 'self' | 'child' | 'spouse' | 'parent' =
    relRaw === 'child' || relRaw === 'spouse' || relRaw === 'parent' ? relRaw : 'self';

  const customer: ExtractedCustomerProfile = {
    relation,
    applicant: {
      gender: appIn.gender === 'F' ? 'F' : appIn.gender === 'M' ? 'M' : fallbackProfile.applicant.gender,
      age: clampInt(appIn.age, 18, 100, fallbackProfile.applicant.age),
      occupationKeyword: String(appIn.occupationKeyword || fallbackProfile.applicant.occupationKeyword || '企业内勤'),
    },
    insured: {
      gender: insIn.gender === 'F' ? 'F' : insIn.gender === 'M' ? 'M' : fallbackProfile.insured.gender,
      age: clampInt(insIn.age, 0, 105, fallbackProfile.insured.age),
      occupationKeyword: String(insIn.occupationKeyword || fallbackProfile.insured.occupationKeyword || '企业内勤'),
      hasSocialSecurity:
        typeof insIn.hasSocialSecurity === 'boolean'
          ? insIn.hasSocialSecurity
          : fallbackProfile.insured.hasSocialSecurity,
    },
    annualBudget:
      custIn.annualBudget !== undefined && custIn.annualBudget !== null && Number(custIn.annualBudget) > 0
        ? clampInt(custIn.annualBudget, 0, 100000000, fallbackProfile.annualBudget || 0)
        : fallbackProfile.annualBudget,
    goals:
      Array.isArray(custIn.goals) && custIn.goals.length > 0
        ? normalizeStringArray(custIn.goals)
        : fallbackProfile.goals,
  };

  const recsIn = Array.isArray(parsed.recommendations) ? parsed.recommendations : [];
  const recommendations: AiRecommendationItem[] = [];
  for (const rawItem of recsIn) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as Record<string, unknown>;
    const pid = String(item.productId || '').trim();
    const pname = String(item.productName || '').trim();
    const matchedProd =
      prodById.get(pid) ||
      prodByName.get(pname.toLowerCase()) ||
      products.find((p) => pname && p.name.includes(pname));

    const modeRaw = String(item.amountMode || matchedProd?.amountMode || 'coverage').trim();
    const amountMode: AiAmountMode = modeRaw === 'premium' || modeRaw === 'plan' ? modeRaw : 'coverage';
    const amountValue = clampInt(item.amountValue, 0, 1000000000, matchedProd?.defaultAmount || 0);

    recommendations.push({
      productId: matchedProd?.id || pid || `custom_${recommendations.length + 1}`,
      productCode: String(item.productCode || matchedProd?.productCode || '').trim(),
      productName: pname || matchedProd?.name || '定制保险方案',
      category: matchedProd?.category || ((item.category as AiProductCategory) || 'medical'),
      matchKeywords: matchedProd?.matchKeywords || (pname ? [pname] : []),
      tags: matchedProd?.tags || [],
      planTier: String(item.planTier || matchedProd?.planTiers?.[0] || '').trim(),
      amountMode,
      amountValue,
      estimatedAnnualPremium: clampInt(
        item.estimatedAnnualPremium,
        0,
        100000000,
        amountMode === 'premium' ? amountValue : 3000
      ),
      paymentPeriod: String(item.paymentPeriod || matchedProd?.defaultPaymentPeriod || '').trim(),
      coveragePeriod: String(item.coveragePeriod || '').trim() || '终身',
      payoutAge:
        item.payoutAge !== null && item.payoutAge !== undefined && Number(item.payoutAge) > 0
          ? clampInt(item.payoutAge, 1, 105, 60)
          : null,
      riders: normalizeStringArray(item.riders),
      availableRiders: matchedProd?.availableRiders || [],
      coveragePeriods: matchedProd?.coveragePeriods || [],
      calcRuleNote: matchedProd?.calcRuleNote || '',
      reason: String(item.reason || matchedProd?.featureSummary || '').trim(),
      matchedRuleName: String(item.matchedRuleName || 'AI 智能策略匹配').trim(),
    });
  }

  return {
    summary: String(parsed.summary || '').trim() || '已结合客户画像与策略规则生成建议配置',
    customer,
    recommendations: recommendations.length > 0 ? recommendations : fallbackRecs,
    warnings: normalizeStringArray(parsed.warnings),
  };
}

export interface ClientStrategyRuleInput {
  demand?: string;
  minAge?: number;
  maxAge?: number;
  minBudget?: number;
  maxBudget?: number;
  productId?: string;
  productName?: string;
  productCode?: string;
  planTier?: string;
  amountMode?: AiAmountMode;
  amountValue?: number;
  paymentPeriod?: string;
  coveragePeriod?: string;
  payoutAge?: number | null;
  riders?: string[];
  reason?: string;
}

export interface SharedStrategyRecord {
  id: string;
  shareCode: string;
  name: string;
  description: string;
  narrative: string;
  authorUserId: string;
  authorName: string;
  tags: string[];
  rules: ClientStrategyRuleInput[];
  parentId: string;
  parentShareCode: string;
  starCount: number;
  forkCount: number;
  version: number;
  isOfficial: boolean;
  isPublic: boolean;
  useCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface StrategyPrRecord {
  id: string;
  targetStrategyId: string;
  targetStrategyName?: string;
  targetShareCode?: string;
  sourceStrategyId: string;
  authorUserId: string;
  authorName: string;
  title: string;
  message: string;
  proposedNarrative: string;
  proposedRules: ClientStrategyRuleInput[];
  status: 'open' | 'merged' | 'closed';
  createdAt: number;
  updatedAt: number;
  resolvedAt: number;
}

const DEMAND_LABEL_CN: Record<string, string> = {
  medical: '医疗保障',
  critical_illness: '重疾保障',
  annuity: '养老年金',
  pension: '个人养老金（税优）',
  whole_life: '教育金/增额终身寿',
  accident: '意外保障',
  term_life: '定期寿险',
};

export function buildNarrativeFromRules(rules: ClientStrategyRuleInput[], fallbackDesc = ''): string {
  if (!Array.isArray(rules) || rules.length === 0) return String(fallbackDesc || '').trim();
  const lines = rules.map((r) => {
    const demandLabel = DEMAND_LABEL_CN[r.demand || ''] || r.demand || '综合保障';
    const ageRange =
      (r.minAge || 0) > 0 || ((r.maxAge || 0) > 0 && (r.maxAge || 105) < 105)
        ? `${r.minAge || 0}-${r.maxAge || 105}岁`
        : '全年龄段';
    let budgetPart = '';
    if ((r.minBudget || 0) > 0 && (r.maxBudget || 0) > 0) {
      budgetPart = `年预算${Math.round(Number(r.minBudget) / 10000)}-${Math.round(Number(r.maxBudget) / 10000)}万`;
    } else if ((r.minBudget || 0) > 0) {
      budgetPart = `年预算≥${Math.round(Number(r.minBudget) / 10000)}万`;
    } else if ((r.maxBudget || 0) > 0) {
      budgetPart = `年预算≤${Math.round(Number(r.maxBudget) / 10000)}万`;
    }
    const amtPart =
      Number(r.amountValue || 0) > 0
        ? r.amountMode === 'premium'
          ? `年交¥${Number(r.amountValue).toLocaleString()}`
          : r.amountMode === 'unit'
            ? `${r.amountValue}份`
            : `保额${Number(r.amountValue) >= 10000 ? Number(r.amountValue) / 10000 + '万' : r.amountValue}`
        : '';
    const terms = [amtPart, r.paymentPeriod ? `${r.paymentPeriod}交` : '', r.coveragePeriod || '', r.payoutAge ? `${r.payoutAge}岁起领` : '']
      .filter(Boolean)
      .join('、');
    const cond = [ageRange, budgetPart, demandLabel].filter(Boolean).join(' / ');
    const reason = r.reason ? `（${r.reason}）` : '';
    return `• ${cond}：推荐「${r.productName || r.productCode || '待定产品'}」${terms ? `，${terms}` : ''}${reason}。`;
  });
  return lines.join('\n');
}

const BUILTIN_SHARED_STRATEGIES: SharedStrategyRecord[] = [
  {
    id: 'strat_official_pension20',
    shareCode: 'WS-PENSION20',
    name: '个人养老金 · 利享年年20年65-85首选',
    description: '针对18-60岁个税抵扣与退休现金流需求，优先推荐友邦利享年年2026，20年交、65周岁起领至85周岁、年交12,000元。',
    narrative: '• 18-60岁有税优/节税需求人群：优先用足每年12,000元个人养老金抵扣额度，主配「友邦利享年年2026」，20年交、65周岁起领至85周岁，兼顾长期确定现金流与税优规划。\n• 预算仍充足时：可叠加百万医疗兜底大额住院风险，或补充重疾保障完善健康防线。',
    authorUserId: '',
    authorName: 'WonderSIS 官方',
    tags: ['个人养老金', '利享年年', '20年交', '65-85'],
    rules: [
      {
        demand: 'pension',
        minAge: 18,
        maxAge: 60,
        minBudget: 0,
        maxBudget: 0,
        productId: 'prod_pension_tax',
        productName: '友邦利享年年2026（个人养老金）',
        productCode: 'G_PPB',
        planTier: '个人养老金税优计划',
        amountMode: 'premium',
        amountValue: 12000,
        paymentPeriod: '20年',
        coveragePeriod: '至85周岁',
        payoutAge: 65,
        riders: [],
        reason: '个人养老金优先配置利享年年，20年交、65周岁起领至85周岁，兼顾每年12,000元税优上限',
      },
    ],
    isOfficial: true,
    isPublic: true,
    parentId: '',
    parentShareCode: '',
    starCount: 36,
    forkCount: 12,
    version: 1,
    useCount: 128,
    createdAt: 1766100000000,
    updatedAt: 1766100000000,
  },
  {
    id: 'strat_official_family_core',
    shareCode: 'WS-FAMILY01',
    name: '年轻家庭高性价比保障',
    description: '适合20-45岁、年预算2万元以内人群：百万医疗兜底大额住院 + 友如意重疾50万20年交。',
    narrative: '• 20-45岁年轻工薪/刚需家庭（年预算2万元以内）：优先用高性价比百万医疗（智选康惠/惠享）兜底大额住院费用。\n• 收入责任较重人群：搭配「友如意重疾保障计划」50万保额、20年交平衡缴费压力。\n• 给学龄前儿童配置：可先做医疗+少儿重疾基础保障，预算有余再规划教育金储蓄。',
    authorUserId: '',
    authorName: 'WonderSIS 官方',
    tags: ['百万医疗', '重疾', '中低预算'],
    rules: [
      {
        demand: 'medical',
        minAge: 0,
        maxAge: 60,
        minBudget: 0,
        maxBudget: 20000,
        productId: 'prod_med_value',
        productName: '智选康惠/惠享百万医疗',
        productCode: '',
        amountMode: 'plan',
        amountValue: 4000000,
        paymentPeriod: '1年',
        coveragePeriod: '1年',
        payoutAge: null,
        riders: [],
        reason: '预算2万元以内优先高性价比百万医疗兜底住院风险',
      },
      {
        demand: 'critical_illness',
        minAge: 18,
        maxAge: 45,
        minBudget: 0,
        maxBudget: 20000,
        productId: 'prod_ci_core',
        productName: '友如意重疾保障计划',
        productCode: '',
        amountMode: 'coverage',
        amountValue: 500000,
        paymentPeriod: '20年',
        coveragePeriod: '终身',
        payoutAge: null,
        riders: ['恶性肿瘤多次赔'],
        reason: '核心收入补偿50万保额，20年交平衡保费压力',
      },
    ],
    isOfficial: true,
    isPublic: true,
    parentId: '',
    parentShareCode: '',
    starCount: 29,
    forkCount: 9,
    version: 1,
    useCount: 96,
    createdAt: 1766100000000,
    updatedAt: 1766100000000,
  },
  {
    id: 'strat_official_highend_retire',
    shareCode: 'WS-HIGHEND1',
    name: '中高预算特需医疗 + 养老双配置',
    description: '适合30-60岁、年预算3万元以上家庭：传世无忧特需医疗 + 个人养老金利享年年（20年交65-85）。',
    narrative: '• 30-60岁中高预算家庭（年预算3万元以上）：医疗层升级为「传世无忧高端医疗」，覆盖公立特需/国际部直付资源。\n• 税优与退休规划：优先配置「友邦利享年年2026（个人养老金）」年交12,000元、20年交、65周岁起领至85周岁。\n• 结余预算：根据家庭结构补充养老年金或稳健增额终身寿，兼顾退休现金流与长期资产安排。',
    authorUserId: '',
    authorName: 'WonderSIS 官方',
    tags: ['高端医疗', '个人养老金', '中高预算'],
    rules: [
      {
        demand: 'medical',
        minAge: 0,
        maxAge: 65,
        minBudget: 30000,
        maxBudget: 0,
        productId: 'prod_med_highend',
        productName: '传世无忧高端医疗',
        productCode: '',
        amountMode: 'plan',
        amountValue: 8000000,
        paymentPeriod: '1年',
        coveragePeriod: '1年',
        payoutAge: null,
        riders: [],
        reason: '中高预算配置公立特需/国际部直付医疗',
      },
      {
        demand: 'pension',
        minAge: 18,
        maxAge: 60,
        minBudget: 12000,
        maxBudget: 0,
        productId: 'prod_pension_tax',
        productName: '友邦利享年年2026（个人养老金）',
        productCode: 'G_PPB',
        amountMode: 'premium',
        amountValue: 12000,
        paymentPeriod: '20年',
        coveragePeriod: '至85周岁',
        payoutAge: 65,
        riders: [],
        reason: '优先用足每年12,000元个人养老金税优额度（20年交65-85）',
      },
    ],
    isOfficial: true,
    isPublic: true,
    parentId: '',
    parentShareCode: '',
    starCount: 24,
    forkCount: 7,
    version: 1,
    useCount: 74,
    createdAt: 1766100000000,
    updatedAt: 1766100000000,
  },
];

function mapSharedStrategyRow(row: Record<string, unknown>): SharedStrategyRecord {
  const rules = safeJsonParse<ClientStrategyRuleInput[]>(row.rules_json, []);
  const desc = String(row.description || '');
  const rawNarrative = String(row.narrative || '').trim();
  return {
    id: String(row.id || ''),
    shareCode: String(row.share_code || ''),
    name: String(row.name || ''),
    description: desc,
    narrative: rawNarrative || buildNarrativeFromRules(rules, desc),
    authorUserId: String(row.author_user_id || ''),
    authorName: String(row.author_name || '顾问分享'),
    tags: safeJsonParse<string[]>(row.tags_json, []),
    rules,
    parentId: String(row.parent_id || ''),
    parentShareCode: String(row.parent_share_code || ''),
    starCount: Number(row.star_count || 0),
    forkCount: Number(row.fork_count || 0),
    version: Math.max(1, Number(row.version || 1)),
    isOfficial: Number(row.is_official || 0) === 1,
    isPublic: Number(row.is_public ?? 1) === 1,
    useCount: Number(row.use_count || 0),
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

function mapStrategyPrRow(row: Record<string, unknown>): StrategyPrRecord {
  const statusRaw = String(row.status || 'open');
  const status: StrategyPrRecord['status'] =
    statusRaw === 'merged' || statusRaw === 'closed' ? statusRaw : 'open';
  return {
    id: String(row.id || ''),
    targetStrategyId: String(row.target_strategy_id || ''),
    targetStrategyName: row.target_name ? String(row.target_name) : undefined,
    targetShareCode: row.target_share_code ? String(row.target_share_code) : undefined,
    sourceStrategyId: String(row.source_strategy_id || ''),
    authorUserId: String(row.author_user_id || ''),
    authorName: String(row.author_name || '顾问贡献'),
    title: String(row.title || ''),
    message: String(row.message || ''),
    proposedNarrative: String(row.proposed_narrative || ''),
    proposedRules: safeJsonParse<ClientStrategyRuleInput[]>(row.proposed_rules_json, []),
    status,
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
    resolvedAt: Number(row.resolved_at || 0),
  };
}

function normalizeRulesList(rawRules: unknown): ClientStrategyRuleInput[] {
  const list = Array.isArray(rawRules) ? rawRules : [];
  return list.slice(0, 20).map((r: Record<string, unknown>) => ({
    demand: String(r?.demand || 'pension').trim(),
    minAge: clampInt(r?.minAge, 0, 105, 0),
    maxAge: clampInt(r?.maxAge, 0, 105, 105),
    minBudget: Math.max(0, Number(r?.minBudget || 0)),
    maxBudget: Math.max(0, Number(r?.maxBudget || 0)),
    productId: String(r?.productId || '').trim(),
    productName: String(r?.productName || '').trim(),
    productCode: String(r?.productCode || '').trim(),
    planTier: String(r?.planTier || '').trim(),
    amountMode: r?.amountMode === 'premium' || r?.amountMode === 'plan' || r?.amountMode === 'unit' ? r.amountMode : 'coverage',
    amountValue: Math.max(0, Number(r?.amountValue || 0)),
    paymentPeriod: String(r?.paymentPeriod || '').trim(),
    coveragePeriod: String(r?.coveragePeriod || '').trim(),
    payoutAge: r?.payoutAge !== null && r?.payoutAge !== undefined && r?.payoutAge !== '' ? Number(r.payoutAge) : null,
    riders: normalizeStringArray(r?.riders),
    reason: String(r?.reason || '').trim(),
  }));
}

export function parseNarrativeToRulesHeuristic(narrative: string): ClientStrategyRuleInput[] {
  const text = String(narrative || '').trim();
  if (!text) return [];
  const rules: ClientStrategyRuleInput[] = [];
  const lines = text
    .split(/[\n；;。]+/)
    .map((l) => l.replace(/^[•\-\*\d\.、\s]+/, '').trim())
    .filter((l) => l.length >= 4);

  for (const line of lines) {
    let demand = '';
    if (/个人养老金|税优|抵税|节税|利享年年|优享年年/.test(line)) demand = 'pension';
    else if (/养老|年金|退休金/.test(line)) demand = 'annuity';
    else if (/重疾|友如意/.test(line)) demand = 'critical_illness';
    else if (/高端医疗|特需|传世无忧|医疗/.test(line)) demand = 'medical';
    else if (/教育金|增额|终身寿|储蓄|传承/.test(line)) demand = 'whole_life';
    else if (/意外/.test(line)) demand = 'accident';
    else if (/定期寿险|定寿/.test(line)) demand = 'term_life';
    if (!demand) continue;

    const ageM = line.match(/(\d{1,2})\s*[-~至到]\s*(\d{1,3})\s*岁/);
    const minAge = ageM ? clampInt(ageM[1], 0, 105, 0) : demand === 'pension' ? 18 : 0;
    const maxAge = ageM ? clampInt(ageM[2], 0, 105, 105) : demand === 'pension' ? 60 : 65;

    let minBudget = 0;
    let maxBudget = 0;
    const budRangeM = line.match(/预算[约大概]?\s*(\d+(?:\.\d+)?)\s*[-~至到]\s*(\d+(?:\.\d+)?)\s*万/);
    const budLowM = line.match(/预算[约大概]?\s*(?:≤|<=|以内|不超过|以下)?\s*(\d+(?:\.\d+)?)\s*万\s*(?:以内|以下)?/);
    const budHighM = line.match(/预算[约大概]?\s*(?:≥|>=|以上|超过)\s*(\d+(?:\.\d+)?)\s*万|(\d+(?:\.\d+)?)\s*万\s*以上/);
    if (budRangeM) {
      minBudget = Math.round(Number(budRangeM[1]) * 10000);
      maxBudget = Math.round(Number(budRangeM[2]) * 10000);
    } else if (budHighM) {
      minBudget = Math.round(Number(budHighM[1] || budHighM[2]) * 10000);
    } else if (budLowM && /以内|以下|≤|<=|不超过/.test(line)) {
      maxBudget = Math.round(Number(budLowM[1]) * 10000);
    }

    const payM = line.match(/(\d{1,2})\s*年交|交\s*(\d{1,2})\s*年/);
    const paymentPeriod = payM ? `${payM[1] || payM[2]}年` : demand === 'pension' ? '20年' : demand === 'medical' ? '1年' : '20年';
    const payoutM = line.match(/(\d{2})\s*(?:周?岁)?起领|(\d{2})\s*[-~至]\s*(\d{2})/);
    const payoutAge = payoutM ? Number(payoutM[1] || payoutM[2]) : demand === 'pension' ? 65 : null;
    const covM = line.match(/至\s*(\d{2,3})\s*周?岁/);
    const coveragePeriod = covM ? `至${covM[1]}周岁` : demand === 'pension' ? '至85周岁' : demand === 'medical' ? '1年' : '终身';

    let productName = '';
    let productCode = '';
    const quoteM = line.match(/[「《“"]([^」》”"]{2,24})[」》”"]/);
    if (quoteM) {
      productName = quoteM[1].trim();
    } else if (demand === 'pension') {
      productName = '友邦利享年年2026（个人养老金）';
      productCode = 'G_PPB';
    } else if (demand === 'medical') {
      productName = /高端|特需|传世无忧/.test(line) ? '传世无忧高端医疗' : '智选康惠/惠享百万医疗';
    } else if (demand === 'critical_illness') {
      productName = '友如意重疾保障计划';
    }

    const amtM = line.match(/(\d+(?:\.\d+)?)\s*万(?:保额|重疾)?/);
    const premM = line.match(/年交\s*([0-9,]+)\s*元?/);
    const amountMode: ClientStrategyRuleInput['amountMode'] =
      demand === 'pension' || demand === 'annuity' || demand === 'whole_life' || premM ? 'premium' : demand === 'medical' ? 'plan' : 'coverage';
    const amountValue = premM
      ? Number(premM[1].replace(/,/g, ''))
      : amtM
        ? Math.round(Number(amtM[1]) * 10000)
        : demand === 'pension'
          ? 12000
          : demand === 'medical'
            ? 4000000
            : 500000;

    rules.push({
      demand,
      minAge,
      maxAge,
      minBudget,
      maxBudget,
      productName,
      productCode,
      amountMode,
      amountValue,
      paymentPeriod,
      coveragePeriod,
      payoutAge,
      riders: /恶性肿瘤/.test(line) ? ['恶性肿瘤多次赔'] : [],
      reason: line.slice(0, 120),
    });
  }
  return rules.slice(0, 20);
}

export async function parseStrategyNarrative(
  db: D1Database,
  env: AppEnv,
  narrative: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ rules: ClientStrategyRuleInput[]; engineMode: 'llm' | 'rules_fallback'; model: string }> {
  const clean = String(narrative || '').trim();
  const fallbackRules = parseNarrativeToRulesHeuristic(clean);
  const settings = await getAiSettings(db, env);
  if (!settings.llmBaseUrl) {
    return { rules: fallbackRules, engineMode: 'rules_fallback', model: 'rule-engine-v1' };
  }
  const sysPrompt = [
    '你是保险策略结构化助手。请将代理人撰写的多场景策略文字描述，整理为结构化 JSON 规则数组。',
    '每条规则描述一类人群/预算/需求对应的配置思路，字段如下：',
    '{ "rules": [{ "demand": "medical|critical_illness|annuity|pension|whole_life|accident|term_life", "minAge": 0, "maxAge": 65, "minBudget": 0, "maxBudget": 0, "productName": "产品名称", "productCode": "", "amountMode": "coverage|premium|plan|unit", "amountValue": 500000, "paymentPeriod": "20年", "coveragePeriod": "终身", "payoutAge": null, "riders": [], "reason": "配置思路说明" }] }',
    '严格只输出合法 JSON 对象。',
  ].join('\n');
  try {
    const res = await callOpenAiCompatibleLlm(
      settings,
      [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: clean },
      ],
      fetchImpl
    );
    const parsed = extractJsonObject(res.content);
    const rules = parsed && Array.isArray(parsed.rules) ? normalizeRulesList(parsed.rules) : [];
    if (rules.length > 0) {
      return { rules, engineMode: 'llm', model: res.model };
    }
  } catch {
    // 降级规则解析
  }
  return { rules: fallbackRules, engineMode: 'rules_fallback', model: 'rule-engine-v1' };
}

function generateShareCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'WS-';
  for (let i = 0; i < 6; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

export async function listUserStarredStrategyIds(db: D1Database, userId: string): Promise<Set<string>> {
  const clean = String(userId || '').trim();
  if (!clean) return new Set();
  const { results } = await db
    .prepare('SELECT strategy_id FROM ai_strategy_stars WHERE user_id = ?')
    .bind(clean)
    .all<{ strategy_id?: string }>()
    .catch(() => ({ results: [] }));
  return new Set((results || []).map((r) => String(r.strategy_id || '')).filter(Boolean));
}

export async function listSharedStrategies(
  db: D1Database,
  opts: { query?: string; onlyPublic?: boolean; authorUserId?: string; scope?: 'public' | 'mine' | 'starred'; viewerUserId?: string } = {}
): Promise<SharedStrategyRecord[]> {
  const q = String(opts.query || '').trim().toLowerCase();
  const { results } = await db
    .prepare('SELECT * FROM ai_shared_strategies ORDER BY is_official DESC, star_count DESC, use_count DESC, updated_at DESC LIMIT 100')
    .all<Record<string, unknown>>()
    .catch(() => ({ results: [] }));
  let list = (results || []).map(mapSharedStrategyRow);
  if (list.length === 0) {
    list = BUILTIN_SHARED_STRATEGIES.slice();
  }
  const scope = opts.scope || 'public';
  const viewerId = opts.viewerUserId || opts.authorUserId || '';
  if (scope === 'mine') {
    list = viewerId ? list.filter((s) => s.authorUserId === viewerId) : [];
  } else if (scope === 'starred') {
    const starredIds = await listUserStarredStrategyIds(db, viewerId);
    list = list.filter((s) => starredIds.has(s.id));
  } else if (opts.onlyPublic !== false) {
    list = list.filter((s) => s.isPublic || (viewerId && s.authorUserId === viewerId));
  }
  if (q) {
    list = list.filter((s) => {
      const hay = `${s.name} ${s.description} ${s.narrative} ${s.shareCode} ${s.authorName} ${s.tags.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }
  return list;
}

export async function getSharedStrategyByCode(db: D1Database, code: string): Promise<SharedStrategyRecord | null> {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return null;
  const row = await db
    .prepare('SELECT * FROM ai_shared_strategies WHERE UPPER(share_code) = ? OR id = ?')
    .bind(clean, String(code || '').trim())
    .first<Record<string, unknown>>()
    .catch(() => null);
  if (row) return mapSharedStrategyRow(row);
  return BUILTIN_SHARED_STRATEGIES.find((s) => s.shareCode.toUpperCase() === clean || s.id === code) || null;
}

export async function createSharedStrategy(
  db: D1Database,
  userId: string,
  authorName: string,
  payload: {
    name?: string;
    description?: string;
    narrative?: string;
    tags?: string[];
    rules?: ClientStrategyRuleInput[];
    isPublic?: boolean;
    parentId?: string;
    parentShareCode?: string;
  }
): Promise<SharedStrategyRecord> {
  const name = String(payload?.name || '').trim();
  if (!name) throw new Error('策略名称不能为空');
  let rules = normalizeRulesList(payload?.rules);
  let narrative = String(payload?.narrative || '').trim();
  if (rules.length === 0 && narrative) {
    rules = parseNarrativeToRulesHeuristic(narrative);
  }
  if (!narrative && rules.length > 0) {
    narrative = buildNarrativeFromRules(rules, payload?.description || '');
  }
  if (rules.length === 0 && !narrative) {
    throw new Error('请填写策略文字描述或至少配置 1 条结构化规则');
  }

  const tags = normalizeStringArray(payload?.tags).slice(0, 8);
  const now = Date.now();
  const id = generateId('strat');
  const shareCode = generateShareCode();
  const desc = String(payload?.description || '').trim() || narrative.split('\n')[0].replace(/^[•\-\s]+/, '').slice(0, 120);
  const isPublic = payload?.isPublic === false ? 0 : 1;
  const parentId = String(payload?.parentId || '').trim();
  const parentShareCode = String(payload?.parentShareCode || '').trim();

  await db
    .prepare(
      `INSERT INTO ai_shared_strategies (
        id, share_code, name, description, narrative, author_user_id, author_name,
        tags_json, rules_json, parent_id, parent_share_code, star_count, fork_count, version,
        is_official, is_public, use_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 1, 0, ?, 1, ?, ?)`
    )
    .bind(
      id,
      shareCode,
      name.slice(0, 60),
      desc.slice(0, 240),
      narrative.slice(0, 4000),
      userId,
      (authorName || '顾问分享').slice(0, 40),
      JSON.stringify(tags),
      JSON.stringify(rules),
      parentId,
      parentShareCode,
      isPublic,
      now,
      now
    )
    .run();

  return {
    id,
    shareCode,
    name: name.slice(0, 60),
    description: desc.slice(0, 240),
    narrative: narrative.slice(0, 4000),
    authorUserId: userId,
    authorName: (authorName || '顾问分享').slice(0, 40),
    tags,
    rules,
    parentId,
    parentShareCode,
    starCount: 0,
    forkCount: 0,
    version: 1,
    isOfficial: false,
    isPublic: isPublic === 1,
    useCount: 1,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateSharedStrategy(
  db: D1Database,
  id: string,
  userId: string,
  patch: {
    name?: string;
    description?: string;
    narrative?: string;
    tags?: string[];
    rules?: ClientStrategyRuleInput[];
    isPublic?: boolean;
  }
): Promise<SharedStrategyRecord | null> {
  const existing = await getSharedStrategyByCode(db, id);
  if (!existing || existing.isOfficial || existing.authorUserId !== userId) return null;

  const name = patch.name !== undefined ? String(patch.name).trim().slice(0, 60) || existing.name : existing.name;
  let rules = patch.rules !== undefined ? normalizeRulesList(patch.rules) : existing.rules;
  let narrative = patch.narrative !== undefined ? String(patch.narrative).trim().slice(0, 4000) : existing.narrative;
  if (patch.narrative !== undefined && patch.rules === undefined && narrative) {
    const parsed = parseNarrativeToRulesHeuristic(narrative);
    if (parsed.length > 0) rules = parsed;
  }
  if (!narrative && rules.length > 0) narrative = buildNarrativeFromRules(rules, existing.description);
  const desc = patch.description !== undefined
    ? String(patch.description).trim().slice(0, 240)
    : existing.description || narrative.split('\n')[0].replace(/^[•\-\s]+/, '').slice(0, 120);
  const tags = patch.tags !== undefined ? normalizeStringArray(patch.tags).slice(0, 8) : existing.tags;
  const isPublic = patch.isPublic !== undefined ? (patch.isPublic ? 1 : 0) : existing.isPublic ? 1 : 0;
  const now = Date.now();
  const nextVersion = existing.version + 1;

  await db
    .prepare(
      `UPDATE ai_shared_strategies
       SET name = ?, description = ?, narrative = ?, tags_json = ?, rules_json = ?,
           is_public = ?, version = ?, updated_at = ?
       WHERE id = ? AND author_user_id = ? AND is_official = 0`
    )
    .bind(name, desc, narrative, JSON.stringify(tags), JSON.stringify(rules), isPublic, nextVersion, now, existing.id, userId)
    .run();

  return {
    ...existing,
    name,
    description: desc,
    narrative,
    tags,
    rules,
    isPublic: isPublic === 1,
    version: nextVersion,
    updatedAt: now,
  };
}

export async function toggleStrategyStar(
  db: D1Database,
  strategyIdOrCode: string,
  userId: string
): Promise<{ starred: boolean; starCount: number } | null> {
  const target = await getSharedStrategyByCode(db, strategyIdOrCode);
  if (!target) return null;

  const existing = await db
    .prepare('SELECT 1 AS ok FROM ai_strategy_stars WHERE strategy_id = ? AND user_id = ?')
    .bind(target.id, userId)
    .first<{ ok: number }>()
    .catch(() => null);
  const now = Date.now();
  if (existing) {
    await db
      .prepare('DELETE FROM ai_strategy_stars WHERE strategy_id = ? AND user_id = ?')
      .bind(target.id, userId)
      .run();
    await db
      .prepare('UPDATE ai_shared_strategies SET star_count = MAX(0, star_count - 1), updated_at = ? WHERE id = ?')
      .bind(now, target.id)
      .run();
    return { starred: false, starCount: Math.max(0, target.starCount - 1) };
  }
  await db
    .prepare('INSERT OR IGNORE INTO ai_strategy_stars (strategy_id, user_id, created_at) VALUES (?, ?, ?)')
    .bind(target.id, userId, now)
    .run();
  await db
    .prepare('UPDATE ai_shared_strategies SET star_count = star_count + 1, updated_at = ? WHERE id = ?')
    .bind(now, target.id)
    .run();
  return { starred: true, starCount: target.starCount + 1 };
}

export async function forkSharedStrategy(
  db: D1Database,
  sourceIdOrCode: string,
  userId: string,
  authorName: string
): Promise<SharedStrategyRecord | null> {
  const source = await getSharedStrategyByCode(db, sourceIdOrCode);
  if (!source) return null;

  const forked = await createSharedStrategy(db, userId, authorName, {
    name: `${source.name}（我的微调）`.slice(0, 60),
    description: source.description,
    narrative: source.narrative || buildNarrativeFromRules(source.rules, source.description),
    tags: source.tags,
    rules: source.rules,
    isPublic: false,
    parentId: source.id,
    parentShareCode: source.shareCode,
  });

  await db
    .prepare('UPDATE ai_shared_strategies SET fork_count = fork_count + 1, use_count = use_count + 1, updated_at = ? WHERE id = ?')
    .bind(Date.now(), source.id)
    .run()
    .catch(() => {});

  return forked;
}

export async function submitStrategyPr(
  db: D1Database,
  targetIdOrCode: string,
  userId: string,
  authorName: string,
  payload: {
    sourceStrategyId?: string;
    title?: string;
    message?: string;
    proposedNarrative?: string;
    proposedRules?: ClientStrategyRuleInput[];
  }
): Promise<StrategyPrRecord> {
  const target = await getSharedStrategyByCode(db, targetIdOrCode);
  if (!target) throw new Error('目标策略不存在');

  let proposedNarrative = String(payload?.proposedNarrative || '').trim();
  let proposedRules = normalizeRulesList(payload?.proposedRules);
  if (payload?.sourceStrategyId) {
    const src = await getSharedStrategyByCode(db, payload.sourceStrategyId);
    if (src) {
      if (!proposedNarrative) proposedNarrative = src.narrative;
      if (proposedRules.length === 0) proposedRules = src.rules;
    }
  }
  if (proposedRules.length === 0 && proposedNarrative) {
    proposedRules = parseNarrativeToRulesHeuristic(proposedNarrative);
  }
  if (!proposedNarrative && proposedRules.length > 0) {
    proposedNarrative = buildNarrativeFromRules(proposedRules, target.description);
  }
  if (!proposedNarrative && proposedRules.length === 0) {
    throw new Error('请填写提交合并的策略文字描述或规则内容');
  }

  const id = generateId('pr');
  const now = Date.now();
  const title = String(payload?.title || '').trim().slice(0, 80) || `优化「${target.name}」配置思路`;
  const message = String(payload?.message || '').trim().slice(0, 500);
  const sourceStrategyId = String(payload?.sourceStrategyId || '').trim();

  await db
    .prepare(
      `INSERT INTO ai_strategy_prs (
        id, target_strategy_id, source_strategy_id, author_user_id, author_name,
        title, message, proposed_narrative, proposed_rules_json, status, created_at, updated_at, resolved_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, 0)`
    )
    .bind(
      id,
      target.id,
      sourceStrategyId,
      userId,
      (authorName || '顾问贡献').slice(0, 40),
      title,
      message,
      proposedNarrative.slice(0, 4000),
      JSON.stringify(proposedRules),
      now,
      now
    )
    .run();

  return {
    id,
    targetStrategyId: target.id,
    targetStrategyName: target.name,
    targetShareCode: target.shareCode,
    sourceStrategyId,
    authorUserId: userId,
    authorName: (authorName || '顾问贡献').slice(0, 40),
    title,
    message,
    proposedNarrative: proposedNarrative.slice(0, 4000),
    proposedRules,
    status: 'open',
    createdAt: now,
    updatedAt: now,
    resolvedAt: 0,
  };
}

export async function listMyStrategyPrs(
  db: D1Database,
  userId: string
): Promise<{ incoming: StrategyPrRecord[]; outgoing: StrategyPrRecord[] }> {
  const incomingRows = await db
    .prepare(
      `SELECT p.*, s.name AS target_name, s.share_code AS target_share_code
       FROM ai_strategy_prs p
       INNER JOIN ai_shared_strategies s ON s.id = p.target_strategy_id
       WHERE s.author_user_id = ?
       ORDER BY p.status = 'open' DESC, p.created_at DESC LIMIT 50`
    )
    .bind(userId)
    .all<Record<string, unknown>>()
    .catch(() => ({ results: [] }));

  const outgoingRows = await db
    .prepare(
      `SELECT p.*, s.name AS target_name, s.share_code AS target_share_code
       FROM ai_strategy_prs p
       LEFT JOIN ai_shared_strategies s ON s.id = p.target_strategy_id
       WHERE p.author_user_id = ?
       ORDER BY p.created_at DESC LIMIT 50`
    )
    .bind(userId)
    .all<Record<string, unknown>>()
    .catch(() => ({ results: [] }));

  return {
    incoming: (incomingRows.results || []).map(mapStrategyPrRow),
    outgoing: (outgoingRows.results || []).map(mapStrategyPrRow),
  };
}

export async function mergeStrategyPr(
  db: D1Database,
  prId: string,
  userId: string
): Promise<{ pr: StrategyPrRecord; strategy: SharedStrategyRecord } | null> {
  const row = await db
    .prepare('SELECT * FROM ai_strategy_prs WHERE id = ?')
    .bind(prId)
    .first<Record<string, unknown>>()
    .catch(() => null);
  if (!row) return null;
  const pr = mapStrategyPrRow(row);
  if (pr.status !== 'open') {
    throw new Error('该合并请求已处理');
  }

  const target = await getSharedStrategyByCode(db, pr.targetStrategyId);
  if (!target || target.isOfficial || target.authorUserId !== userId) {
    return null;
  }

  const now = Date.now();
  const nextVersion = target.version + 1;
  const nextNarrative = pr.proposedNarrative || target.narrative;
  const nextRules = pr.proposedRules.length > 0 ? pr.proposedRules : target.rules;

  await db
    .prepare(
      `UPDATE ai_shared_strategies
       SET narrative = ?, rules_json = ?, version = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(nextNarrative, JSON.stringify(nextRules), nextVersion, now, target.id)
    .run();

  await db
    .prepare(
      `UPDATE ai_strategy_prs
       SET status = 'merged', updated_at = ?, resolved_at = ?
       WHERE id = ?`
    )
    .bind(now, now, pr.id)
    .run();

  return {
    pr: { ...pr, status: 'merged', updatedAt: now, resolvedAt: now },
    strategy: { ...target, narrative: nextNarrative, rules: nextRules, version: nextVersion, updatedAt: now },
  };
}

export async function closeStrategyPr(
  db: D1Database,
  prId: string,
  userId: string
): Promise<StrategyPrRecord | null> {
  const row = await db
    .prepare(
      `SELECT p.*, s.author_user_id AS target_owner_id
       FROM ai_strategy_prs p
       LEFT JOIN ai_shared_strategies s ON s.id = p.target_strategy_id
       WHERE p.id = ?`
    )
    .bind(prId)
    .first<Record<string, unknown>>()
    .catch(() => null);
  if (!row) return null;
  const ownerId = String(row.target_owner_id || '');
  const prAuthorId = String(row.author_user_id || '');
  if (userId !== ownerId && userId !== prAuthorId) return null;

  const now = Date.now();
  await db
    .prepare(`UPDATE ai_strategy_prs SET status = 'closed', updated_at = ?, resolved_at = ? WHERE id = ?`)
    .bind(now, now, prId)
    .run();
  const pr = mapStrategyPrRow(row);
  return { ...pr, status: 'closed', updatedAt: now, resolvedAt: now };
}

export async function incrementSharedStrategyUse(db: D1Database, idOrCode: string): Promise<void> {
  const clean = String(idOrCode || '').trim();
  if (!clean) return;
  await db
    .prepare('UPDATE ai_shared_strategies SET use_count = use_count + 1, updated_at = ? WHERE id = ? OR UPPER(share_code) = ?')
    .bind(Date.now(), clean, clean.toUpperCase())
    .run()
    .catch(() => {});
}

export async function deleteSharedStrategy(db: D1Database, id: string, userId: string): Promise<boolean> {
  const res = await db
    .prepare('DELETE FROM ai_shared_strategies WHERE id = ? AND author_user_id = ? AND is_official = 0')
    .bind(id, userId)
    .run();
  return Boolean(res.meta?.changes && res.meta.changes > 0);
}

function mapDemandToGoals(demand: string): string[] {
  const d = String(demand || '').toLowerCase();
  if (d === 'pension') return ['tax_saving', 'pension'];
  if (d === 'critical_illness') return ['critical_illness'];
  if (d === 'medical') return ['medical'];
  if (d === 'annuity') return ['annuity'];
  if (d === 'whole_life') return ['whole_life', 'education', 'savings', 'legacy'];
  return d ? [d] : [];
}

function convertClientRulesToStrategyRules(
  customStrategy: { name?: string; rules?: ClientStrategyRuleInput[] } | undefined,
  baseProducts: AiProductRecord[]
): { customRules: AiStrategyRuleRecord[]; extraProducts: AiProductRecord[] } {
  const rawRules = customStrategy && Array.isArray(customStrategy.rules) ? customStrategy.rules : [];
  const customRules: AiStrategyRuleRecord[] = [];
  const extraProducts: AiProductRecord[] = [];

  rawRules.forEach((cr, idx) => {
    if (!cr || (!cr.productName && !cr.productCode && !cr.productId)) return;
    let prod = baseProducts.find(
      (p) =>
        (cr.productId && p.id === cr.productId) ||
        (cr.productCode && p.productCode && p.productCode.toUpperCase() === cr.productCode.toUpperCase()) ||
        (cr.productName && p.name.includes(cr.productName))
    );
    if (!prod) {
      const customPid = `custom_prod_${idx}_${Date.now()}`;
      const cat = (['medical', 'critical_illness', 'annuity', 'whole_life', 'pension', 'accident', 'term_life'].includes(
        String(cr.demand || '')
      )
        ? cr.demand
        : 'pension') as AiProductCategory;
      prod = {
        id: customPid,
        name: String(cr.productName || cr.productCode || '自定义推荐产品'),
        productCode: String(cr.productCode || ''),
        category: cat,
        matchKeywords: [String(cr.productName || ''), String(cr.productCode || '')].filter(Boolean),
        tags: [cat],
        minAge: Number(cr.minAge ?? 0),
        maxAge: Number(cr.maxAge ?? 105),
        minBudget: Number(cr.minBudget ?? 0),
        maxBudget: Number(cr.maxBudget ?? 0),
        amountMode: cr.amountMode || 'premium',
        defaultAmount: Number(cr.amountValue || 12000),
        planTiers: cr.planTier ? [cr.planTier] : [],
        paymentPeriods: cr.paymentPeriod ? [cr.paymentPeriod] : ['20年'],
        defaultPaymentPeriod: cr.paymentPeriod || '20年',
        defaultRiders: Array.isArray(cr.riders) ? cr.riders : [],
        availableRiders: [],
        coveragePeriods: cr.coveragePeriod ? [cr.coveragePeriod] : ['至85周岁'],
        defaultCoveragePeriod: cr.coveragePeriod || '至85周岁',
        payoutAges: cr.payoutAge ? [Number(cr.payoutAge)] : [],
        defaultPayoutAge: cr.payoutAge ? Number(cr.payoutAge) : null,
        calcRuleNote: '',
        featureSummary: cr.reason || '',
        sortOrder: -100 + idx,
        active: true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      extraProducts.push(prod);
    }

    const goals = mapDemandToGoals(cr.demand || prod.category);
    customRules.push({
      id: `client_rule_${idx}`,
      name: `${customStrategy?.name || '端侧策略'} #${idx + 1}`,
      category: prod.category,
      priority: -100 + idx,
      conditions: {
        minAge: cr.minAge ?? 0,
        maxAge: cr.maxAge ?? 105,
        minBudget: cr.minBudget ?? 0,
        maxBudget: cr.maxBudget ?? 0,
        goals,
        hasSocialSecurity: 'any',
      },
      recommendations: [
        {
          productId: prod.id,
          planTier: cr.planTier || prod.planTiers[0] || '',
          amountMode: cr.amountMode || prod.amountMode,
          amountValue: Number(cr.amountValue || prod.defaultAmount || 12000),
          paymentPeriod: cr.paymentPeriod || prod.defaultPaymentPeriod,
          coveragePeriod: cr.coveragePeriod || prod.defaultCoveragePeriod,
          payoutAge: cr.payoutAge !== undefined ? cr.payoutAge : prod.defaultPayoutAge,
          riders: Array.isArray(cr.riders) ? cr.riders : prod.defaultRiders,
          reasonTemplate: cr.reason || `按顾问端侧策略优先配置 ${prod.name}`,
        },
      ],
      guidanceNote: cr.reason || `端侧自定义策略：优先推荐 ${prod.name}`,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  });

  return { customRules, extraProducts };
}

export async function analyzeCustomerProfile(
  db: D1Database,
  env: Partial<AppEnv>,
  inputText: string,
  opts: { mode?: 'auto' | 'rules_only'; fetchImpl?: typeof fetch; customStrategy?: { name?: string; rules?: ClientStrategyRuleInput[] } } = {}
): Promise<AiAnalysisResult> {
  const start = Date.now();
  const [settings, baseProducts, baseRules] = await Promise.all([
    getAiSettings(db, env),
    listAiProducts(db, true),
    listAiStrategyRules(db, true),
  ]);

  const { customRules, extraProducts } = convertClientRulesToStrategyRules(opts.customStrategy, baseProducts);
  const products = [...extraProducts, ...baseProducts];
  const rules = [...customRules, ...baseRules];

  const heuristicProfile = extractProfileByHeuristics(inputText);
  const { matchedRules, recommendations: ruleRecs } = evaluateStrategyRules(heuristicProfile, products, rules);

  const matchedRuleSummaries = matchedRules.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    guidanceNote: r.guidanceNote,
  }));

  const hasLlm = Boolean(settings.llmBaseUrl);
  if (!hasLlm || opts.mode === 'rules_only') {
    const budgetText = heuristicProfile.annualBudget ? `年预算约 ¥${heuristicProfile.annualBudget.toLocaleString()}` : '预算未明确';
    const relLabel =
      heuristicProfile.relation === 'child'
        ? '为子女投保'
        : heuristicProfile.relation === 'spouse'
          ? '为配偶投保'
          : heuristicProfile.relation === 'parent'
            ? '为父母投保'
            : '本人投保';
    return {
      engineMode: opts.mode === 'rules_only' ? 'rules_only' : 'rules_fallback',
      model: 'rule-engine-v1',
      latencyMs: Date.now() - start,
      summary: `${relLabel}（被保人 ${heuristicProfile.insured.age} 岁${heuristicProfile.insured.gender === 'F' ? '女' : '男'}，${budgetText}），命中 ${matchedRules.length} 条推荐策略，已匹配 ${ruleRecs.length} 款产品方案。`,
      customer: heuristicProfile,
      recommendations: ruleRecs,
      matchedRules: matchedRuleSummaries,
      warnings: [],
    };
  }

  const productCatalogPrompt = products.map((p) => ({
    id: p.id,
    name: p.name,
    productCode: p.productCode,
    category: p.category,
    tags: p.tags,
    ageRange: [p.minAge, p.maxAge],
    budgetRange: [p.minBudget, p.maxBudget],
    amountMode: p.amountMode,
    defaultAmount: p.defaultAmount,
    planTiers: p.planTiers,
    paymentPeriods: p.paymentPeriods,
    defaultPaymentPeriod: p.defaultPaymentPeriod,
    defaultRiders: p.defaultRiders,
    featureSummary: p.featureSummary,
  }));

  const rulesPrompt = rules.map((r) => ({
    name: r.name,
    priority: r.priority,
    conditions: r.conditions,
    recommendations: r.recommendations,
    guidanceNote: r.guidanceNote,
  }));

  const systemPrompt = [
    '你是友邦保险资深方案规划专家，请根据顾问输入的脱敏客户情况，结合「可用产品库（含产品标签特征）」和「后台配置策略规则」输出精准的保险产品组合与保额/保费建议。',
    '要求：',
    '1. 严格从「可用产品库」中选择最匹配的产品，保留其 productId 和 productCode。',
    '2. 充分遵循策略规则（如不同预算/年龄下的医疗险分层、养老现金流选年金 vs 教育/储蓄/传承选增额寿、税优节税选个人养老金）。',
    '3. 若年预算明确，各项产品的 estimatedAnnualPremium 之和应合理贴近预算。',
    '4. 必须严格输出合法 JSON 对象，字段结构：',
    '{ "summary": "一句话规划思路", "customer": { "relation": "self|child|spouse|parent", "applicant": { "gender": "M|F", "age": 35, "occupationKeyword": "企业内勤" }, "insured": { "gender": "M|F", "age": 35, "occupationKeyword": "企业内勤", "hasSocialSecurity": true }, "annualBudget": 30000, "goals": ["medical"] }, "recommendations": [{ "productId": "...", "productCode": "...", "productName": "...", "category": "medical", "planTier": "...", "amountMode": "coverage|premium|plan", "amountValue": 500000, "estimatedAnnualPremium": 5000, "paymentPeriod": "20年", "coveragePeriod": "终身", "payoutAge": null, "riders": [], "reason": "...", "matchedRuleName": "..." }], "warnings": ["..."] }',
    settings.systemPromptExtra ? `运营补充策略指导：\n${settings.systemPromptExtra}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const userPrompt = JSON.stringify(
    {
      currentYear: new Date().getFullYear(),
      customerInput: inputText,
      heuristicExtracted: heuristicProfile,
      matchedRuleNames: matchedRules.map((r) => r.name),
      strategyRules: rulesPrompt,
      availableProducts: productCatalogPrompt,
    },
    null,
    2
  );

  try {
    const llmRes = await callOpenAiCompatibleLlm(
      settings,
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      opts.fetchImpl
    );
    const parsed = extractJsonObject(llmRes.content);
    if (!parsed) throw new Error('大模型未返回有效 JSON 格式');

    const normalized = normalizeLlmOutput(parsed, heuristicProfile, products, ruleRecs);
    return {
      engineMode: 'llm',
      model: llmRes.model,
      latencyMs: Date.now() - start,
      summary: normalized.summary,
      customer: normalized.customer,
      recommendations: normalized.recommendations,
      matchedRules: matchedRuleSummaries,
      warnings: normalized.warnings,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '大模型调用失败';
    return {
      engineMode: 'rules_fallback',
      model: 'rule-engine-fallback',
      latencyMs: Date.now() - start,
      summary: `已使用策略规则引擎生成 ${ruleRecs.length} 款推荐配置（大模型暂不可用，已自动兜底）。`,
      customer: heuristicProfile,
      recommendations: ruleRecs,
      matchedRules: matchedRuleSummaries,
      warnings: [`大模型调用降级：${msg}`],
    };
  }
}

export interface OptimizeRequirementResult {
  optimizedText: string;
  extracted: ExtractedCustomerProfile;
  tips: string[];
  engineMode: 'llm' | 'rules_fallback';
  model: string;
  latencyMs: number;
}

function buildOptimizedTextFromProfile(profile: ExtractedCustomerProfile): string {
  const parts: string[] = [];
  const relLabel =
    profile.relation === 'child'
      ? '为子女投保'
      : profile.relation === 'spouse'
        ? '为配偶投保'
        : profile.relation === 'parent'
          ? '为父母投保'
          : '本人投保';
  const appGender = profile.applicant.gender === 'F' ? '女' : '男';
  const insGender = profile.insured.gender === 'F' ? '女' : '男';
  if (profile.relation === 'self') {
    parts.push(`${profile.insured.age}岁${insGender}性，${relLabel}`);
  } else {
    parts.push(`${profile.applicant.age}岁${appGender}性投保人${relLabel}（被保人${profile.insured.age}岁${insGender}性）`);
  }
  parts.push(profile.insured.hasSocialSecurity === false ? '无社保' : '有社保');
  if (profile.annualBudget && profile.annualBudget > 0) {
    const budgetStr =
      profile.annualBudget >= 10000 && profile.annualBudget % 10000 === 0
        ? `${profile.annualBudget / 10000}万元`
        : `${profile.annualBudget}元`;
    parts.push(`年预算约${budgetStr}`);
  }
  if (profile.preferredPaymentPeriod) {
    parts.push(`期望交费期${profile.preferredPaymentPeriod}`);
  }
  const goalLabels: Record<string, string> = {
    medical: '医疗保障',
    critical_illness: '重疾保障',
    annuity: '养老金/年金规划',
    pension: '个人养老金税优规划',
    whole_life: '稳健储蓄/教育金/传承',
    accident: '意外保障',
    term_life: '定期寿险保障',
  };
  if (Array.isArray(profile.goals) && profile.goals.length > 0) {
    const mapped = profile.goals.map((g) => goalLabels[g] || g).filter(Boolean);
    if (mapped.length > 0) {
      parts.push(`核心需求：${mapped.join('、')}`);
    }
  }
  return parts.join('，') + '。';
}

function buildOptimizeTips(profile: ExtractedCustomerProfile): string[] {
  const tips: string[] = [];
  if (!profile.annualBudget || profile.annualBudget <= 0) {
    tips.push('建议补充年交保费预算范围');
  }
  if (!profile.preferredPaymentPeriod) {
    tips.push('可指定期望交费年限（如10年/20年）');
  }
  if (!Array.isArray(profile.goals) || profile.goals.length === 0) {
    tips.push('可补充重点保障方向（医疗/重疾/养老/教育金等）');
  }
  return tips;
}

export async function optimizeRequirementDescription(
  db: D1Database,
  env: AppEnv,
  rawText: string,
  fetchImpl: typeof fetch = fetch
): Promise<OptimizeRequirementResult> {
  const start = Date.now();
  const cleanText = String(rawText || '').trim();
  const settings = await getAiSettings(db, env);
  const heuristic = extractProfileByHeuristics(cleanText);
  const fallbackOptimized = buildOptimizedTextFromProfile(heuristic);
  const fallbackTips = buildOptimizeTips(heuristic);

  if (!settings.llmBaseUrl) {
    return {
      optimizedText: fallbackOptimized,
      extracted: heuristic,
      tips: fallbackTips,
      engineMode: 'rules_fallback',
      model: 'rule-engine-v1',
      latencyMs: Date.now() - start,
    };
  }

  const systemPrompt = [
    '你是友邦保险规划需求整理助手。请将顾问输入的口语化、零散的客户需求描述，优化为清晰、专业、简洁且便于后续智能配单的一句话/两句话中文需求描述。',
    '要求：',
    '1. 忠实保留原文明确提到的信息（投被保人关系、性别、年龄、职业、社保状态、年预算、保额/保费偏好、交费期、关注险种或产品名），绝不凭空编造未提供的隐私信息或保证收益承诺。',
    '2. 去除口语冗余，让需求描述结构清晰、信息准确。',
    '3. 若原文缺少关键信息（如年预算、交费期、核心目标），在 tips 中给出简短补充建议（最多 3 条）。',
    '4. 必须严格输出合法 JSON 对象，结构如下：',
    '{ "optimizedText": "优化后的需求描述", "customer": { "relation": "self|child|spouse|parent", "applicant": { "gender": "M|F", "age": 35, "occupationKeyword": "" }, "insured": { "gender": "M|F", "age": 35, "occupationKeyword": "", "hasSocialSecurity": true }, "annualBudget": 30000, "preferredPaymentPeriod": "20年", "goals": ["medical", "critical_illness"] }, "tips": ["补充建议1"] }',
  ].join('\n');

  try {
    const llmRes = await callOpenAiCompatibleLlm(
      settings,
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `原始需求描述：${cleanText}` },
      ],
      fetchImpl
    );
    const parsed = extractJsonObject(llmRes.content) || {};
    const optimizedText = String(parsed.optimizedText || '').trim() || fallbackOptimized;
    const custIn = (parsed.customer && typeof parsed.customer === 'object' ? parsed.customer : {}) as Record<string, unknown>;
    const appIn = (custIn.applicant && typeof custIn.applicant === 'object' ? custIn.applicant : {}) as Record<string, unknown>;
    const insIn = (custIn.insured && typeof custIn.insured === 'object' ? custIn.insured : {}) as Record<string, unknown>;
    const relRaw = String(custIn.relation || heuristic.relation).trim();
    const relation: ExtractedCustomerProfile['relation'] =
      relRaw === 'child' || relRaw === 'spouse' || relRaw === 'parent' || relRaw === 'self'
        ? relRaw
        : heuristic.relation;
    const extracted: ExtractedCustomerProfile = {
      relation,
      relationCode: relation === 'child' ? '25' : relation === 'spouse' ? '21' : relation === 'parent' ? '23' : '20',
      applicant: {
        gender: appIn.gender === 'F' ? 'F' : appIn.gender === 'M' ? 'M' : heuristic.applicant.gender,
        age: Number.isFinite(Number(appIn.age)) && Number(appIn.age) > 0 ? Number(appIn.age) : heuristic.applicant.age,
        occupationKeyword: String(appIn.occupationKeyword || heuristic.applicant.occupationKeyword || '').trim(),
      },
      insured: {
        gender: insIn.gender === 'F' ? 'F' : insIn.gender === 'M' ? 'M' : heuristic.insured.gender,
        age: Number.isFinite(Number(insIn.age)) && Number(insIn.age) >= 0 ? Number(insIn.age) : heuristic.insured.age,
        occupationKeyword: String(insIn.occupationKeyword || heuristic.insured.occupationKeyword || '').trim(),
        hasSocialSecurity:
          typeof insIn.hasSocialSecurity === 'boolean' ? insIn.hasSocialSecurity : heuristic.insured.hasSocialSecurity,
      },
      annualBudget:
        Number.isFinite(Number(custIn.annualBudget)) && Number(custIn.annualBudget) > 0
          ? Number(custIn.annualBudget)
          : heuristic.annualBudget,
      preferredPaymentPeriod:
        String(custIn.preferredPaymentPeriod || heuristic.preferredPaymentPeriod || '').trim() ||
        ((Array.isArray(custIn.goals) && (custIn.goals.includes('pension') || custIn.goals.includes('tax_saving')))
          ? '20年'
          : ''),
      goals: Array.isArray(custIn.goals) && custIn.goals.length > 0
        ? custIn.goals.map((g) => String(g || '').trim()).filter(Boolean)
        : heuristic.goals,
    };
    const tips = Array.isArray(parsed.tips) && parsed.tips.length > 0
      ? (parsed.tips as unknown[]).map((t) => String(t || '').trim()).filter(Boolean).slice(0, 3)
      : buildOptimizeTips(extracted);

    return {
      optimizedText,
      extracted,
      tips,
      engineMode: 'llm',
      model: llmRes.model,
      latencyMs: Date.now() - start,
    };
  } catch {
    return {
      optimizedText: fallbackOptimized,
      extracted: heuristic,
      tips: fallbackTips,
      engineMode: 'rules_fallback',
      model: 'rule-engine-v1',
      latencyMs: Date.now() - start,
    };
  }
}

export async function testLlmConnection(
  settings: AiSettingsRecord,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; model: string; latencyMs: number; reply: string }> {
  const start = Date.now();
  const res = await callOpenAiCompatibleLlm(
    settings,
    [
      { role: 'system', content: '你是一个连通性测试助手，请只回复 OK。' },
      { role: 'user', content: 'ping' },
    ],
    fetchImpl
  );
  return {
    ok: true,
    model: res.model,
    latencyMs: Date.now() - start,
    reply: res.content.slice(0, 80),
  };
}

export async function transcribeAudioWithAsr(
  settings: AiSettingsRecord,
  audioBytes: Uint8Array,
  filename: string,
  mimeType: string,
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  const baseUrl = normalizeOpenAiBaseUrl(settings.asrBaseUrl);
  const apiKey = String(settings.asrApiKey || '').trim();
  if (!baseUrl || !apiKey) {
    throw new Error('未配置语音转写 (ASR) 服务');
  }
  const form = new FormData();
  const copy = new Uint8Array(audioBytes.byteLength);
  copy.set(audioBytes);
  const blob = new Blob([copy.buffer], { type: mimeType || 'audio/webm' });
  form.append('file', blob, filename || 'voice.webm');
  form.append('model', settings.asrModel || 'whisper-1');
  form.append('language', 'zh');

  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 25000) : null;
  try {
    const res = await fetchImpl(`${baseUrl}/audio/transcriptions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
      signal: controller?.signal,
    });
    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      throw new Error(`语音转写失败 (${res.status}): ${errTxt.slice(0, 140)}`);
    }
    const json = (await res.json()) as { text?: string };
    return String(json?.text || '').trim();
  } finally {
    if (timer) clearTimeout(timer);
  }
}
