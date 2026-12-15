
function parse_amount(v) {
  if (typeof v === 'number') return isNaN(v) ? 0 : v;
  if (!v) return 0;
  const s = String(v).replace(/[,，\s]/g, '');
  const mWan = s.match(/([\d.]+)\s*万/);
  if (mWan) return (parseFloat(mWan[1]) || 0) * 10000;
  const mNum = s.match(/([\d.]+)/);
  return mNum ? (parseFloat(mNum[1]) || 0) : 0;
}

function cleanCompanyName(comp) {
  if (!comp) return "";
  let s = String(comp)
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\ufeff]/g, "")
    .trim();
  s = s.replace(/[\d\s\-—_#*]+$/g, "").trim();
  s = s.replace(/^[\d\s\-—_#*]+/g, "").trim();
  s = s.replace(/[A-Za-z0-9]{2,}$/g, "").trim();
  if (!s || s.length <= 1 || /^(?:[寿险司保人有限股份责任公司]+|(?:人寿|寿险|财险|产险|财产|健康|养老|在线|相互|保险|公司|分公司|支公司|中心支公司)+)$/.test(s)) {
    return "";
  }
  const KNOWN_MAP = [
    [/^中信保诚|^信诚/, '中信保诚人寿'],
    [/^友邦/, '友邦人寿'],
    [/^中意/, '中意人寿'],
    [/^中英/, '中英人寿'],
    [/^工银安盛/, '工银安盛人寿'],
    [/^安盛|馨选/, '安盛天平'],
    [/^太保|太平洋/, '太平洋人寿'],
    [/^平安健康/, '平安健康'],
    [/^平安产险|中国平安财产/, '平安产险'],
    [/^平安养老/, '平安养老'],
    [/^平安/, '平安人寿'],
    [/^国寿|中国人寿/, '中国人寿'],
    [/^中国人保财险|人保财险/, '中国人保财险'],
    [/^人保寿险/, '人保寿险'],
    [/^人保健康/, '人保健康'],
    [/^人保|中国人保/, '中国人保'],
    [/^光大永明/, '光大永明人寿'],
    [/^同方全球/, '同方全球人寿'],
    [/^华贵/, '华贵人寿'],
    [/^中荷/, '中荷人寿'],
    [/^中汇/, '中汇人寿'],
    [/^泰康/, '泰康人寿'],
    [/^新华/, '新华人寿'],
    [/^阳光/, '阳光人寿'],
    [/^富德生命/, '富德生命人寿'],
    [/^太平(?!洋)/, '太平人寿'],
    [/^中邮/, '中邮人寿'],
    [/^中宏/, '中宏人寿'],
    [/^恒安标准/, '恒安标准人寿'],
    [/^汇丰/, '汇丰人寿'],
    [/^安联|^中德安联/, '安联人寿'],
    [/^建信/, '建信人寿'],
    [/^农银/, '农银人寿'],
    [/^交银/, '交银人寿'],
    [/^大家/, '大家人寿'],
    [/^瑞众|^华夏人寿/, '瑞众人寿'],
    [/^海港/, '海港人寿'],
    [/^百年/, '百年人寿'],
    [/^招商信诺/, '招商信诺'],
    [/^长城/, '长城人寿'],
    [/^复星联合/, '复星联合健康'],
    [/^复星保德信/, '复星保德信人寿'],
    [/^众安/, '众安保险'],
    [/^国富/, '国富人寿'],
    [/^紫金/, '紫金财险'],
    [/^美亚|AIG/, '美亚保险'],
    [/^安盛天平|天平保险/, '安盛天平'],
    [/^陆家嘴国泰/, '陆家嘴国泰'],
    [/^弘康/, '弘康人寿'],
    [/^信泰/, '信泰人寿'],
    [/^信美/, '信美人寿'],
  ];
  for (const [regex, stdName] of KNOWN_MAP) {
    if (regex.test(s)) return stdName;
  }
  const finalS = s.replace(/\d+/g, "").replace(/[A-Za-z]+$/g, "").trim();
  if (!finalS || finalS.length <= 1 || /^(?:[寿险司保人有限股份责任公司]+|(?:人寿|寿险|财险|产险|财产|健康|养老|在线|相互|保险|公司|分公司|支公司|中心支公司)+)$/.test(finalS)) {
    return "";
  }
  return finalS;
}


function toggleMatrixCollapse() {
  const box = document.getElementById("matrix-collapse-box");
  const btn = document.getElementById("btn-toggle-matrix");
  if (!box) return;
  const isCollapsed = box.classList.toggle("collapsed");
  if (btn) {
    btn.textContent = isCollapsed ? "▼ 展开矩阵" : "▲ 收起矩阵";
  }
}


// 上传新报告时清空所有现有内容
function clearAllExistingContent() {
  state.model = null;

  // 销毁并清空现有全部 ECharts 图表
  Object.values(state.charts).forEach(c => {
    try { c.dispose(); } catch { }
  });
  state.charts = {};

  // 1. 顶部 Header
  const headSub = document.getElementById("head-sub");
  if (headSub) headSub.textContent = "正在解析新报告…";

  // 2. 总览页
  const famBar = document.getElementById("family-members-bar");
  if (famBar) famBar.style.display = "none";

  const kpiRow = document.getElementById("kpi-row");
  if (kpiRow) {
    kpiRow.innerHTML = `
      <div class="kpi kpi-policies"><div class="k">有效保单</div><div class="v">-</div><div class="s">正在解析新数据...</div></div>
      <div class="kpi kpi-paid"><div class="k">累计已缴保费</div><div class="v">-</div><div class="s">正在解析新数据...</div></div>
      <div class="kpi kpi-due"><div class="k">未来待缴保费</div><div class="v">-</div><div class="s">正在解析新数据...</div></div>
      <div class="kpi kpi-annuity"><div class="k">待领取年金总额</div><div class="v">-</div><div class="s">正在解析新数据...</div></div>
      <div class="kpi kpi-cv"><div class="k">保单现金价值</div><div class="v">-</div><div class="s">正在解析新数据...</div></div>
    `;
  }

  const pyrView = document.getElementById("pyramid-view");
  if (pyrView) pyrView.innerHTML = `<div style="text-align:center;padding:40px 0;color:var(--gray);font-size:13px;">正在解析新保单构成…</div>`;

  const tblList = document.getElementById("tbl-list");
  if (tblList) tblList.innerHTML = `<tr><td style="text-align:center;padding:30px 0;color:var(--gray);">正在加载保单清单…</td></tr>`;

  // 3. 保障缺口页
  const gapMemBar = document.getElementById("gap-members-bar");
  if (gapMemBar) gapMemBar.style.display = "none";
  const dimGrid = document.getElementById("dim-grid");
  if (dimGrid) dimGrid.innerHTML = "";
  const tblMatrix = document.getElementById("tbl-matrix");
  if (tblMatrix) tblMatrix.innerHTML = "";
  const gapAdvice = document.getElementById("gap-advice");
  if (gapAdvice) gapAdvice.innerHTML = "";

  // 4. 财务与保费页
  const tblFin = document.getElementById("tbl-fin");
  if (tblFin) tblFin.innerHTML = "";

  // 5. 报告洞察
  const insights = document.getElementById("insights");
  if (insights) insights.innerHTML = "";

  // 自动切回保单总览 Tab
  switchTab("t-overview");
}


function switchGapMember(idx) {
  state.selectedGapMemberIndex = idx;
  renderGap();
}

/* 保单检视分析仪表盘 · 前端全局状态管理 */
const state = {
  config: null,
  raw: null,
  model: null,
  charts: {},
  currentTheme: "red",
  structureMode: "pyramid", // "pyramid" | "donut"
  activeTab: "t-overview",
  policyListFilter: "all", // "all" | "personal" | "group" | "family"
  policyListViewMode: "table", // "table" | "gantt"
  policySortMode: "member", // "member" | "category" | "date"
  policySortOrder: "asc", // "asc" | "desc"
  policyListMember: null,
  selectedGapMemberIndex: 0,
  structureViewMode: "tier", // "tier" | "company"
  policyListRidersExpanded: false, // 保单清单附加险默认折叠
  compStructureRidersExpanded: false, // 保司解析附加险默认折叠
  lifecycleRange: "all", // "10" | "30" | "all"
  lifecycleMemberIdx: 0,
};


/* ---------- 成员专属配色生成器 ---------- */
const MEMBER_COLOR_PALETTES = [
  { name: "blue", color: "#1D4ED8", bg: "#EFF6FF", border: "#BFDBFE", rowClass: "member-row-0" },
  { name: "pink", color: "#BE185D", bg: "#FDF2F8", border: "#FBCFE8", rowClass: "member-row-1" },
  { name: "green", color: "#047857", bg: "#ECFDF5", border: "#A7F3D0", rowClass: "member-row-2" },
  { name: "amber", color: "#B45309", bg: "#FFFBEB", border: "#FDE68A", rowClass: "member-row-3" },
];

function getMemberStyle(memberName) {
  const m = state.model;
  if (!m || !m.family_members || !m.family_members.length) {
    return MEMBER_COLOR_PALETTES[0];
  }
  const idx = m.family_members.findIndex(mem => mem.name === memberName);
  if (idx >= 0) {
    return MEMBER_COLOR_PALETTES[idx % MEMBER_COLOR_PALETTES.length];
  }
  return MEMBER_COLOR_PALETTES[0];
}



function setPolicySort(sortMode) {
  const isFamily = !!(state.model?.is_family && state.model?.family_members?.length > 1);
  if (!isFamily && sortMode === "member") {
    sortMode = "category";
  }

  if (state.policySortMode === sortMode) {
    state.policySortOrder = state.policySortOrder === "asc" ? "desc" : "asc";
  } else {
    state.policySortMode = sortMode;
    state.policySortOrder = "asc";
  }

  ["member", "category", "date"].forEach(s => {
    const btn = document.getElementById("btn-sort-" + s);
    if (btn) {
      if (s === "member" && !isFamily) {
        btn.style.display = "none";
      } else {
        btn.style.display = "";
      }
      if (s === state.policySortMode) {
        btn.classList.add("active");
        btn.textContent = (s === "member" ? "成员" : s === "category" ? "险种" : "生效日期") + (state.policySortOrder === "asc" ? " ↑" : " ↓");
      } else {
        btn.classList.remove("active");
        btn.textContent = (s === "member" ? "成员" : s === "category" ? "险种" : "生效日期");
      }
    }
  });

  renderPolicyListTable();
}


function showUploadMask(title = "正在解析保单检视报告") {
  const mask = document.getElementById("uploadProgressMask");
  const t = document.getElementById("maskTitle");
  const bar = document.getElementById("maskProgressBar");
  const pct = document.getElementById("maskPercentText");
  const step = document.getElementById("maskStepText");

  if (t) t.textContent = title;
  if (bar) bar.style.width = "10%";
  if (pct) pct.textContent = "10%";
  if (step) step.textContent = "正在读取文件并推导密码...";
  if (mask) mask.classList.add("active");
}

function updateUploadMaskProgress(percent, stepText) {
  const bar = document.getElementById("maskProgressBar");
  const pct = document.getElementById("maskPercentText");
  const step = document.getElementById("maskStepText");

  if (bar) bar.style.width = percent + "%";
  if (pct) pct.textContent = percent + "%";
  if (step && stepText) step.textContent = stepText;
}

function hideUploadMask() {
  const mask = document.getElementById("uploadProgressMask");
  if (mask) mask.classList.remove("active");
}




/* ---------- 险种全局配色方案管理（终身寿绿色，重疾黄色，支持自定义修改） ---------- */
const COLOR_PRESETS = {
  default: {
    "终身寿险": "#10B981", // 绿色 🟢
    "重疾/疾病": "#F59E0B", // 黄色 🟡
    "年金/养老": "#8B5CF6", // 紫色
    "定期寿险": "#3B82F6", // 蓝色
    "医疗保险": "#06B6D4", // 青色
    "意外伤害": "#F43F5E", // 红色
    "护理保险": "#F97316", // 橙色
  },
  vibrant: {
    "终身寿险": "#059669",
    "重疾/疾病": "#EAB308",
    "年金/养老": "#9333EA",
    "定期寿险": "#2563EB",
    "医疗保险": "#0891B2",
    "意外伤害": "#E11D48",
    "护理保险": "#EA580C",
  },
  morandi: {
    "终身寿险": "#609966",
    "重疾/疾病": "#DDA15E",
    "年金/养老": "#9F87AF",
    "定期寿险": "#7286D3",
    "医疗保险": "#82A0AA",
    "意外伤害": "#C08261",
    "护理保险": "#BC6C25",
  }
};

let activeCategoryColors = { ...COLOR_PRESETS.default };

try {
  const savedColors = localStorage.getItem("poi_category_colors");
  if (savedColors) {
    activeCategoryColors = { ...activeCategoryColors, ...JSON.parse(savedColors) };
  }
} catch { }

function getCategoryColor(cat) {
  const c = String(cat || "").trim();
  if (c.includes("终身寿险")) return activeCategoryColors["终身寿险"] || "#10B981"; // 绿色
  if (c.includes("疾病") || c.includes("重疾")) return activeCategoryColors["重疾/疾病"] || "#F59E0B"; // 黄色
  if (c.includes("年金") || c.includes("养老") || c.includes("教育")) return activeCategoryColors["年金/养老"] || "#8B5CF6";
  if (c.includes("定期寿险")) return activeCategoryColors["定期寿险"] || "#3B82F6";
  if (c.includes("医疗")) return activeCategoryColors["医疗保险"] || "#06B6D4";
  if (c.includes("意外")) return activeCategoryColors["意外伤害"] || "#F43F5E";
  if (c.includes("护理")) return activeCategoryColors["护理保险"] || "#F97316";
  return "#64748B";
}

function hexToRgba(hex, alpha = 0.15) {
  let c = hex.replace("#", "");
  if (c.length === 3) c = c.split("").map(x => x + x).join("");
  const num = parseInt(c, 16);
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

function getCategoryBadgeHtml(cat) {
  const c = String(cat || "").trim();
  const color = getCategoryColor(c);
  const bg = hexToRgba(color, 0.14);
  const border = hexToRgba(color, 0.35);

  let label = c || "其他";
  return `<span class="cat-tag" style="background:${bg};color:${color};border:1px solid ${border};font-weight:700;">${esc(label)}</span>`;
}

// 弹窗管理
window.switchColorModalTab = function (tab) {
  const isTheme = tab === 'theme';
  const pTheme = document.getElementById('panel-colortab-theme');
  const pGap = document.getElementById('panel-colortab-gap');
  const btnTheme = document.getElementById('btn-colortab-theme');
  const btnGap = document.getElementById('btn-colortab-gap');
  if (pTheme) pTheme.style.display = isTheme ? 'block' : 'none';
  if (pGap) pGap.style.display = isTheme ? 'none' : 'block';
  if (btnTheme) btnTheme.classList.toggle('active', isTheme);
  if (btnGap) btnGap.classList.toggle('active', !isTheme);
};

window.applyCfgGapColorPreset = function (presetKey) {
  const p = GAP_COLOR_PRESETS[presetKey] || DEFAULT_GAP_COLORS;
  const okEl = document.getElementById('cfg-col-ok');
  const warnEl = document.getElementById('cfg-col-warn');
  const badEl = document.getElementById('cfg-col-bad');
  if (okEl) { okEl.value = p.ok; const t = document.getElementById('cfg-col-ok-txt'); if (t) t.textContent = p.ok; }
  if (warnEl) { warnEl.value = p.warn; const t = document.getElementById('cfg-col-warn-txt'); if (t) t.textContent = p.warn; }
  if (badEl) { badEl.value = p.bad; const t = document.getElementById('cfg-col-bad-txt'); if (t) t.textContent = p.bad; }
};

window.openColorModal = function () {
  closeToolsDropdown();
  const modal = document.getElementById("colorModal");
  const grid = document.getElementById("color-pickers-grid");
  if (!modal || !grid) return;

  grid.innerHTML = Object.entries(activeCategoryColors).map(([name, hex]) => `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:var(--light);border-radius:8px;border:1px solid var(--line);">
      <span style="font-size:13px;font-weight:700;color:var(--ink);">${esc(name)}</span>
      <div style="display:flex;align-items:center;gap:8px;">
        <input type="color" id="picker-${encodeURIComponent(name)}" value="${hex}" style="width:34px;height:28px;border:none;border-radius:5px;cursor:pointer;background:transparent;">
        <span style="font-family:monospace;font-size:11.5px;color:var(--gray);" id="val-${encodeURIComponent(name)}">${hex}</span>
      </div>
    </div>
  `).join("");

  // 绑定险种取色器 input 事件
  Object.keys(activeCategoryColors).forEach(name => {
    const picker = document.getElementById("picker-" + encodeURIComponent(name));
    const valText = document.getElementById("val-" + encodeURIComponent(name));
    if (picker && valText) {
      picker.addEventListener("input", (e) => {
        valText.textContent = e.target.value;
      });
    }
  });

  // 填充保障额度区间基准
  const bm = state.benchmarks || getBenchmarks();
  const dEl = document.getElementById('cfg-bm-disease');
  const mEl = document.getElementById('cfg-bm-medical');
  const deathEl = document.getElementById('cfg-bm-death');
  const tEl = document.getElementById('cfg-bm-tax');
  if (dEl) dEl.value = bm.disease_wan || 20;
  if (mEl) mEl.value = bm.medical_wan || 100;
  if (deathEl) deathEl.value = bm.death_wan || 100;
  if (tEl) tEl.value = bm.tax_yuan || 14400;

  // 填充三色呈现色彩
  const gc = state.gapColors || getGapColors();
  const okEl = document.getElementById('cfg-col-ok');
  const warnEl = document.getElementById('cfg-col-warn');
  const badEl = document.getElementById('cfg-col-bad');
  if (okEl) {
    okEl.value = gc.ok || '#10B981';
    const t = document.getElementById('cfg-col-ok-txt'); if (t) t.textContent = okEl.value;
    okEl.oninput = (e) => { const el = document.getElementById('cfg-col-ok-txt'); if (el) el.textContent = e.target.value; };
  }
  if (warnEl) {
    warnEl.value = gc.warn || '#F59E0B';
    const t = document.getElementById('cfg-col-warn-txt'); if (t) t.textContent = warnEl.value;
    warnEl.oninput = (e) => { const el = document.getElementById('cfg-col-warn-txt'); if (el) el.textContent = e.target.value; };
  }
  if (badEl) {
    badEl.value = gc.bad || '#EF4444';
    const t = document.getElementById('cfg-col-bad-txt'); if (t) t.textContent = badEl.value;
    badEl.oninput = (e) => { const el = document.getElementById('cfg-col-bad-txt'); if (el) el.textContent = e.target.value; };
  }

  switchColorModalTab('theme');
  modal.style.display = "flex";
};

window.closeColorModal = function () {
  const modal = document.getElementById("colorModal");
  if (modal) modal.style.display = "none";
};

window.applyColorPreset = function (presetKey) {
  const preset = COLOR_PRESETS[presetKey] || COLOR_PRESETS.default;
  Object.entries(preset).forEach(([name, hex]) => {
    const picker = document.getElementById("picker-" + encodeURIComponent(name));
    const valText = document.getElementById("val-" + encodeURIComponent(name));
    if (picker) picker.value = hex;
    if (valText) valText.textContent = hex;
  });
};

window.saveCustomColorsAndBenchmarks = function () {
  // 1. 保存险种配色
  const updatedColors = {};
  Object.keys(activeCategoryColors).forEach(name => {
    const picker = document.getElementById("picker-" + encodeURIComponent(name));
    if (picker) {
      updatedColors[name] = picker.value;
    }
  });
  activeCategoryColors = updatedColors;
  try {
    localStorage.setItem("poi_category_colors", JSON.stringify(updatedColors));
  } catch { }

  // 2. 保存保障额度达标基准区间
  const dVal = parseFloat(document.getElementById('cfg-bm-disease')?.value) || 20;
  const mVal = parseFloat(document.getElementById('cfg-bm-medical')?.value) || 100;
  const deathVal = parseFloat(document.getElementById('cfg-bm-death')?.value) || 100;
  const tVal = parseFloat(document.getElementById('cfg-bm-tax')?.value) || 14400;

  const newBm = {
    disease_wan: dVal,
    medical_wan: mVal,
    tax_yuan: tVal,
    death_wan: deathVal,
  };
  saveBenchmarks(newBm);

  // 3. 保存三色状态色彩
  const newGc = {
    ok: document.getElementById('cfg-col-ok')?.value || '#10B981',
    warn: document.getElementById('cfg-col-warn')?.value || '#F59E0B',
    bad: document.getElementById('cfg-col-bad')?.value || '#EF4444',
  };
  saveGapColors(newGc);

  closeColorModal();
  renderAll();

  const toast = document.createElement('div');
  toast.style.cssText = `position:fixed;bottom:28px;right:28px;background:#10B981;color:#ffffff;font-size:14px;font-weight:700;padding:12px 22px;border-radius:10px;box-shadow:0 8px 24px rgba(16,185,129,0.35);z-index:10000;display:flex;align-items:center;gap:8px;animation:fadeIn 0.3s ease;`;
  toast.innerHTML = `<span>🎉</span><span>配色方案与保障额度达标区间已保存并实时生效！</span>`;
  document.body.appendChild(toast);
  setTimeout(() => { toast.remove(); }, 3200);
};

window.saveCustomColors = function () {
  window.saveCustomColorsAndBenchmarks();
};

window.resetAllColorsAndBenchmarks = function () {
  applyColorPreset("default");
  applyCfgGapColorPreset("classic");
  const dEl = document.getElementById('cfg-bm-disease');
  const mEl = document.getElementById('cfg-bm-medical');
  const deathEl = document.getElementById('cfg-bm-death');
  const tEl = document.getElementById('cfg-bm-tax');
  if (dEl) dEl.value = DEFAULT_BENCHMARKS.disease_wan;
  if (mEl) mEl.value = DEFAULT_BENCHMARKS.medical_wan;
  if (deathEl) deathEl.value = DEFAULT_BENCHMARKS.death_wan;
  if (tEl) tEl.value = DEFAULT_BENCHMARKS.tax_yuan;
};


// 模态弹窗控制
function parsePolicyMoneyVal(raw) {
  if (raw === null || raw === undefined || raw === '') return 0;
  const n = typeof raw === 'number' ? raw : parseFloat(String(raw).replace(/,/g, '').trim());
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function fmtPolicyValueDisplay(yuan) {
  const n = Number(yuan) || 0;
  if (n >= 10000) {
    const w = n / 10000;
    return `${w % 1 === 0 ? w : w.toFixed(2).replace(/\.?0+$/, '')} 万元`;
  }
  const hasFrac = Math.abs(n % 1) > 1e-6;
  return `${n.toLocaleString('en-US', { minimumFractionDigits: hasFrac ? 2 : 0, maximumFractionDigits: 2 })} 元`;
}

function isValueFocusedPolicy(p) {
  if (!p || isRiderPolicy(p)) return false;
  const text = `${p.保险条款名称 || p.条款名称 || ''}${p.险种类别 || ''}`;
  return /(终身寿|增额|寿险|两全|年金|养老|分红|万能)/.test(text);
}

function renderPolicyValueStripHtml(p) {
  if (!p) return '';
  const rawCv = p.现金价值 ?? p.详情?.属性?.现金价值;
  const hasExplicitCv = rawCv !== null && rawCv !== undefined && String(rawCv).trim() !== '' && String(rawCv).trim() !== '-';
  const cvNum = parsePolicyMoneyVal(rawCv);
  const paidNum = parsePolicyMoneyVal(p.已交保费 ?? p.累计交费 ?? p.详情?.已交保费合计 ?? p.详情?.属性?.已交保费);
  const divNum = parsePolicyMoneyVal(p.累计红利 ?? p.详情?.属性?.累计红利);
  const accNum = parsePolicyMoneyVal(p.账户价值 ?? p.详情?.属性?.账户价值);

  if (!(cvNum > 0 || divNum > 0 || accNum > 0 || isValueFocusedPolicy(p))) {
    return '';
  }

  const metrics = [];
  const cvText = cvNum > 0 ? fmtPolicyValueDisplay(cvNum) : (hasExplicitCv ? '0 元' : '未披露');
  const cvTitle = cvNum > 0 ? `${cvNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} 元` : '';
  metrics.push({
    label: '当前现金价值',
    value: cvText,
    title: cvTitle,
    cls: 'is-primary',
  });

  if (paidNum > 0) {
    metrics.push({
      label: '累计已交保费',
      value: fmtPolicyValueDisplay(paidNum),
      title: `${paidNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} 元`,
      cls: '',
    });
  }

  if (cvNum > 0 && paidNum > 0) {
    const ratioPct = ((cvNum / paidNum) * 100).toFixed(1);
    metrics.push({
      label: '现价 / 已交比',
      value: `${ratioPct}%`,
      title: `当前现金价值占累计已交保费 ${ratioPct}%`,
      cls: cvNum >= paidNum ? 'is-ratio-ok' : '',
    });
  }

  if (divNum > 0 || /分红/.test(p.保险条款名称 || p.条款名称 || '')) {
    metrics.push({
      label: '累计红利',
      value: divNum > 0 ? fmtPolicyValueDisplay(divNum) : '0 元',
      title: divNum > 0 ? `${divNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} 元` : '',
      cls: '',
    });
  }

  if (accNum > 0 || /万能/.test(p.保险条款名称 || p.条款名称 || '')) {
    metrics.push({
      label: '账户价值',
      value: accNum > 0 ? fmtPolicyValueDisplay(accNum) : '0 元',
      title: accNum > 0 ? `${accNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} 元` : '',
      cls: '',
    });
  }

  return `
    <div class="policy-value-strip">
      <div class="policy-value-head">
        <span class="policy-value-title">💎 保单价值概览</span>
      </div>
      <div class="policy-value-grid">
        ${metrics.map(m => `
          <div class="policy-value-item ${m.cls === 'is-primary' ? 'is-primary' : ''}"${m.title ? ` title="${esc(m.title)}"` : ''}>
            <div class="policy-value-label">${esc(m.label)}</div>
            <div class="policy-value-num ${m.cls === 'is-ratio-ok' ? 'is-ratio-ok' : ''}">${esc(m.value)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function openPolicyDetailModal(categoryKey, memberIdx = null) {
  const m = state.model;
  if (!m) return;
  const isFamily = !!(m.is_family && m.family_members && m.family_members.length > 1);
  let targetModel = m;
  let ownerName = m.meta?.客户姓名 || m.person?.name || '';
  if (isFamily && memberIdx !== null && memberIdx !== undefined && !isNaN(memberIdx)) {
    const idxNum = Number(memberIdx);
    if (m.members_models && m.members_models[idxNum]) {
      targetModel = m.members_models[idxNum];
      ownerName = m.family_members[idxNum]?.name || targetModel.meta?.客户姓名 || ownerName;
    }
  }
  const { insuredMain } = getModelPolicyBuckets(targetModel, ownerName);
  const filtered = insuredMain.filter(p => classifyPyramidCategory(p) === categoryKey);
  state._policyModalContext = { categoryKey, memberIdx, policies: filtered };

  const modal = document.getElementById("policyModal");
  const title = document.getElementById("modalTitle");
  const body = document.getElementById("modalBody");
  if (!modal || !title || !body) return;

  title.textContent = `【${categoryKey}】包含保单详情（共 ${filtered.length} 件）`;

  if (filtered.length === 0) {
    body.innerHTML = `<div style="text-align:center;padding:30px 0;color:var(--gray);">当前客户暂未配置【${categoryKey}】类别的保单。</div>`;
  } else {
    const aiBenefits = [];

    body.innerHTML = `
      <!-- 表格区域（带横向自适应滚动容器，点击行可联动切换下方保单 Tab） -->
      <div class="policy-modal-table-wrap">
        <table class="policy-modal-table">
          <thead>
            <tr>
              ${m.is_family ? "<th style='white-space:nowrap;'>所属成员</th>" : ""}
              <th style="white-space:nowrap;">保险公司</th>
              <th style="min-width:180px;">保险条款</th>
              <th style="white-space:nowrap;">所属保障类别</th>
              <th style="white-space:nowrap;">是否节税</th>
              <th style="white-space:nowrap;">现金价值</th>
              <th style="white-space:nowrap;">身故受益人</th>
              <th style="white-space:nowrap;">团/个</th>
              <th style="white-space:nowrap;">生效日期</th>
              <th style="white-space:nowrap;">满期日期</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map((p, idx) => {
              const rowCv = parsePolicyMoneyVal(p.现金价值 ?? p.详情?.属性?.现金价值);
              const rowCvTitle = rowCv > 0 ? `${rowCv.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} 元` : '';
              const curPyramidCat = classifyPyramidCategory(p);
              const isTax = !!(p.is_tax_advantaged || (p.covered_dims || []).includes('节税'));
              return `<tr class="policy-modal-row${idx === 0 ? ' is-active' : ''}" data-poi-click="switchPolicyDetailTab" data-idx="${idx}">
              ${m.is_family ? `<td><span class="tag tag-mid member-tag" style="white-space:nowrap;">${esc(p.member_name || "本人")}</span></td>` : ""}
              <td style="white-space:nowrap;"><b>${esc(p.公司)}</b></td>
              <td><span style="font-weight:700;color:var(--deep);">${esc(p.保险条款名称)}</span></td>
              <td style="white-space:nowrap;">
                <select class="policy-inline-cat-select" data-poi-change="quickUpdatePolicyCategory" data-idx="${idx}" title="手动调整所属保障维度类别">
                  ${PYRAMID_CATEGORY_META.map(c => `<option value="${esc(c.key)}" ${curPyramidCat === c.key ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}
                </select>
              </td>
              <td style="white-space:nowrap;">
                <button type="button" class="tax-toggle-btn is-compact ${isTax ? 'active' : ''}" data-poi-click="quickTogglePolicyTax" data-idx="${idx}" data-stop="1" title="点击切换是否享受税收优惠政策">
                  ${isTax ? '🟢 节税' : '⚪ 非节税'}
                </button>
              </td>
              <td style="white-space:nowrap;font-weight:700;color:${rowCv > 0 ? '#047857' : 'var(--gray)'};"${rowCvTitle ? ` title="${esc(rowCvTitle)}"` : ''}>${rowCv > 0 ? esc(fmtPolicyValueDisplay(rowCv)) : '—'}</td>
              <td>${getBeneficiaryBadgeHtml(p.身故受益人, p)}</td>
              <td>${p.团个 === "团体" ? "<span class='tag tag-mid tag-nowrap'>团体</span>" : "<span class='tag tag-ok tag-nowrap'>个人</span>"}</td>
              <td style="white-space:nowrap;font-size:11.5px;color:var(--gray);">${esc(p.生效日期)}</td>
              <td style="white-space:nowrap;font-size:11.5px;color:var(--gray);">${esc(p.满期日期)}</td>
            </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>

      <!-- 单张保单单品透视（按保单分 Tab 页展示） -->
      <div class="policy-detail-section-head">
        <h4 style="font-size:13px;margin:0;display:flex;align-items:center;gap:6px;color:var(--ink);font-weight:800;">
          <span class="ai-badge">单品透视</span> <span>在案保单单品详情</span>
        </h4>
        <span class="policy-detail-section-hint">共 ${filtered.length} 份保单${filtered.length > 1 ? ' · 点击标签切换查看' : ''}</span>
      </div>

      <div class="policy-detail-tabs" role="tablist">
        ${filtered.map((p, idx) => `
          <button
            type="button"
            class="policy-detail-tab-btn${idx === 0 ? ' active' : ''}"
            id="policy-detail-tab-${idx}"
            role="tab"
            aria-selected="${idx === 0 ? 'true' : 'false'}"
            aria-controls="policy-detail-panel-${idx}"
            data-poi-click="switchPolicyDetailTab"
            data-idx="${idx}"
            title="${esc(p.公司 || '')} · ${esc(p.保险条款名称 || '')}">
            <span class="policy-detail-tab-meta">
              <span class="policy-detail-tab-index">${idx + 1}</span>
              <span class="policy-detail-tab-company">${esc(p.公司 || '在案保司')}</span>
              ${p.团个 === '团体' ? '<span class="policy-detail-tab-group">团</span>' : ''}
            </span>
            <span class="policy-detail-tab-name">${esc(p.保险条款名称 || `保单 ${idx + 1}`)}</span>
          </button>
        `).join("")}
      </div>

      <div class="policy-detail-panels">
        ${filtered.map((p, idx) => {
          const ai = aiBenefits.find(b =>
            (b.policy_name && p.保险条款名称 && (b.policy_name.includes(p.保险条款名称) || p.保险条款名称.includes(b.policy_name))) ||
            (b.company === p.公司 && b.policy_name && p.保险条款名称 && b.policy_name.slice(0, 4) === p.保险条款名称.slice(0, 4))
          ) || {};

          const metaParts = [];
          if (m.is_family && p.member_name) metaParts.push(`<span>被保成员：<b>${esc(p.member_name)}</b></span>`);
          if (p.保单号) metaParts.push(`<span>保单号：<b>${esc(p.保单号)}</b></span>`);
          if (p.生效日期) metaParts.push(`<span>生效：<b>${esc(p.生效日期)}</b></span>`);
          if (p.满期日期) metaParts.push(`<span>满期：<b>${esc(p.满期日期)}</b></span>`);
          const payFreq = p.详情?.属性?.交费频率;
          const payTerm = p.详情?.属性?.交费期间;
          const payParts = [payFreq, payTerm].filter(v => v && v !== '-' && v !== '—');
          if (payParts.length > 0) metaParts.push(`<span>交费：<b>${esc(payParts.join(' · '))}</b></span>`);

          return `
            <div
              class="policy-detail-panel${idx === 0 ? ' active' : ''}"
              id="policy-detail-panel-${idx}"
              role="tabpanel"
              aria-labelledby="policy-detail-tab-${idx}"
              data-idx="${idx}"
              style="${idx === 0 ? '' : 'display:none;'}">
              <div class="ai-compact-policy-card policy-detail-card" id="policy-card-${idx}">
                <div class="ai-compact-header policy-detail-card-head">
                  <div class="policy-detail-card-title-group">
                    <div class="ai-compact-title">
                      <span>📄 <b>${esc(p.公司)}</b> · ${esc(p.保险条款名称)}</span>
                    </div>
                    ${metaParts.length > 0 ? `<div class="policy-detail-meta-strip">${metaParts.join("")}</div>` : ''}
                  </div>
                  <div class="policy-detail-card-badges">
                    ${getCategoryBadgeHtml(p.险种类别)}
                    ${p.主附险 === '附加险' || p.is_rider ? '<span class="tag-rider">附</span>' : ''}
                    ${p.团个 === '团体' ? "<span class='tag tag-mid tag-nowrap'>团体</span>" : "<span class='tag tag-ok tag-nowrap'>个人</span>"}
                    ${getBeneficiaryBadgeHtml(p.身故受益人, p)}
                  </div>
                </div>

                <div class="policy-detail-card-body">
                  ${getPolicySingleFeatureHtml(p, ai, idx)}
                </div>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  modal.classList.add("active");
}

window.switchPolicyDetailTab = function (idx) {
  const targetIdx = Number(idx);
  if (isNaN(targetIdx)) return;
  const root = document.getElementById("modalBody") || document;

  root.querySelectorAll(".policy-detail-tab-btn").forEach((btn, i) => {
    const bIdx = btn.getAttribute("data-idx");
    const active = (bIdx !== null ? Number(bIdx) : i) === targetIdx;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });

  root.querySelectorAll(".policy-detail-panel").forEach((panel, i) => {
    const pIdx = panel.getAttribute("data-idx");
    const active = (pIdx !== null ? Number(pIdx) : i) === targetIdx;
    panel.classList.toggle("active", active);
    panel.style.display = active ? "block" : "none";
  });

  root.querySelectorAll(".policy-modal-row").forEach((row, i) => {
    const rIdx = row.getAttribute("data-idx");
    const active = (rIdx !== null ? Number(rIdx) : i) === targetIdx;
    row.classList.toggle("is-active", active);
  });
};

function formatSingleDutyNumber(rawToken) {
  const cleaned = String(rawToken || "").trim();
  const hasStar = cleaned.endsWith("*");
  const numStr = cleaned.replace(/\*$/, "").replace(/,/g, "");
  const num = Number(numStr);
  if (!numStr || isNaN(num) || num <= 0) return null;
  if (num >= 10000) {
    const w = num / 10000;
    const wStr = (w % 1 === 0 ? String(w) : w.toFixed(2).replace(/\.?0+$/, ""));
    return `${wStr} 万元${hasStar ? "*" : ""}`;
  }
  return `${num.toLocaleString()} 元${hasStar ? "*" : ""}`;
}

function formatCoreDutyAmount(rawAmt) {
  if (rawAmt === undefined || rawAmt === null) {
    return { text: "按合同约定", title: "", isMuted: true };
  }
  const s = String(rawAmt).trim();
  if (!s || s === "-" || s === "—" || s === "是" || s === "0" || s === "0.00") {
    return { text: "按合同约定", title: "", isMuted: true };
  }
  if (/[万元]/.test(s)) {
    return { text: s, title: s, isMuted: false };
  }
  const rangeMatch = s.match(/^([\d,]+(?:\.\d+)?\*?)\s*[-~～—]\s*([\d,]+(?:\.\d+)?\*?)$/);
  if (rangeMatch) {
    const left = formatSingleDutyNumber(rangeMatch[1]);
    const right = formatSingleDutyNumber(rangeMatch[2]);
    if (left && right) {
      return { text: `${left} ~ ${right}`, title: `${s} 元`, isMuted: false };
    }
  }
  const single = formatSingleDutyNumber(s);
  if (single) {
    return { text: single, title: `${s} 元`, isMuted: false };
  }
  return { text: s, title: s, isMuted: false };
}

function extractPolicyDutyGroups(p) {
  const rawItems = Array.isArray(p?.详情?.保障项) ? p.详情.保障项 : [];
  const validGroups = rawItems
    .map(item => ({
      title: String(item?.条款名称 || p?.保险条款名称 || "").trim(),
      isRider: item?.主附险 === "附加险",
      duties: Array.isArray(item?.保障责任) ? item.保障责任.filter(r => r && (r.责任 || r.名称)) : []
    }))
    .filter(g => g.duties.length > 0);

  if (validGroups.length > 1) {
    return validGroups;
  }

  const flatDuties = Array.isArray(p?.保障责任) ? p.保障责任.filter(r => r && (r.责任 || r.名称)) : [];
  if (flatDuties.length > 0) {
    return [{ title: "", isRider: false, duties: flatDuties }];
  }
  return [];
}

function renderCoreCoverageHtml(p, ai) {
  const groups = extractPolicyDutyGroups(p);
  const totalCount = groups.reduce((acc, g) => acc + g.duties.length, 0);

  if (groups.length > 0) {
    const multiGroup = groups.length > 1;
    const groupsHtml = groups.map(group => {
      const groupHead = multiGroup ? `
        <div class="core-duty-group-head">
          <span class="${group.isRider ? 'tag-rider' : 'tag-main'}">${group.isRider ? '附加险' : '主险'}</span>
          <span class="core-duty-group-title">${esc(group.title)}</span>
          <span class="core-duty-group-count">${group.duties.length} 项</span>
        </div>
      ` : '';

      const itemsHtml = group.duties.map((r, i) => {
        const seq = String(r.序号 || (i + 1)).padStart(2, "0");
        const dutyName = String(r.责任 || r.名称 || "").trim();
        const amtInfo = formatCoreDutyAmount(r.金额);
        return `
          <div class="core-duty-item">
            <div class="core-duty-main">
              <span class="core-duty-seq">${esc(seq)}</span>
              <span class="core-duty-name">${esc(dutyName)}</span>
            </div>
            <span class="core-duty-amt${amtInfo.isMuted ? ' is-muted' : ''}"${amtInfo.title ? ` title="${esc(amtInfo.title)}"` : ''}>${esc(amtInfo.text)}</span>
          </div>
        `;
      }).join("");

      return `
        <div class="core-duty-group">
          ${groupHead}
          <div class="core-duty-grid${group.duties.length === 1 ? ' is-single' : ''}">
            ${itemsHtml}
          </div>
        </div>
      `;
    }).join("");

    return `
      <div class="core-coverage-box">
        <div class="core-coverage-head">
          <span class="core-coverage-title">核心责任</span>
          <span class="core-coverage-count">共 ${totalCount} 项责任</span>
        </div>
        ${groupsHtml}
      </div>
    `;
  }

  const aiText = String(ai?.core_coverage || "").trim();
  if (aiText) {
    const parts = aiText.split(/[；;\n]+/).map(s => s.trim()).filter(Boolean);
    if (parts.length > 1) {
      return `
        <div class="core-coverage-box">
          <div class="core-coverage-head">
            <span class="core-coverage-title">核心责任</span>
            <span class="core-coverage-count">共 ${parts.length} 项说明</span>
          </div>
          <div class="core-duty-grid">
            ${parts.map((part, i) => `
              <div class="core-duty-item">
                <div class="core-duty-main">
                  <span class="core-duty-seq">${String(i + 1).padStart(2, "0")}</span>
                  <span class="core-duty-name">${esc(part)}</span>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      `;
    }
    return `
      <div class="core-coverage-box">
        <div class="core-coverage-head">
          <span class="core-coverage-title">核心责任</span>
        </div>
        <div class="core-coverage-fallback">${esc(aiText)}</div>
      </div>
    `;
  }

  return `
    <div class="core-coverage-box">
      <div class="core-coverage-head">
        <span class="core-coverage-title">核心责任</span>
      </div>
      <div class="core-coverage-fallback">涵盖该险种标准合同责任约定（保单报告未列出逐项责任明细）。</div>
    </div>
  `;
}

function getPolicySingleFeatureHtml(p, ai, idx) {
  const isDeath = hasDeathBenefit(p);
  const isLegalBen = isDeath && String(p.身故受益人 || '').includes('法定');

  const highlight = ai?.rights_highlights || "";
  const caveat = ai?.caveats || "";
  const advice = ai?.action_advice || "";

  const notes = [];
  if (highlight) {
    notes.push(`
      <div class="ai-pill-block ai-pill-green">
        <div class="ai-pill-label">✨ 亮点与权益特征:</div>
        <div>${esc(highlight)}</div>
      </div>
    `);
  }
  if (caveat) {
    notes.push(`
      <div class="ai-pill-block ai-pill-amber">
        <div class="ai-pill-label">⚠️ 注意事项与免责/等待期:</div>
        <div>${esc(caveat)}</div>
      </div>
    `);
  }
  if (isLegalBen) {
    notes.push(`
      <div class="ai-pill-block ai-pill-red">
        <div class="ai-pill-label">🚨 身故受益人法定义务提醒:</div>
        <div>保单注明为法定受益人，理赔金将进入遗产继承与债务清偿程序，建议尽快联系保司明确指定受益人及份额。</div>
      </div>
    `);
  }
  if (advice) {
    notes.push(`
      <div class="ai-pill-block ai-pill-blue">
        <div class="ai-pill-label">💡 专家配置建议:</div>
        <div>${esc(advice)}</div>
      </div>
    `);
  } else if (isDeath && p.身故受益人) {
    notes.push(`
      <div class="ai-pill-block ai-pill-blue">
        <div class="ai-pill-label">💡 专家配置建议:</div>
        <div>受益人架构完备，按期足额缴费以确保持续有效。</div>
      </div>
    `);
  }

  return `
    <div class="policy-single-feature">
      ${renderPolicyValueStripHtml(p)}
      ${renderCoreCoverageHtml(p, ai)}
      ${notes.length > 0 ? `<div class="policy-detail-notes">${notes.join("")}</div>` : ''}
    </div>
  `;
}

function closePolicyModal() {
  const modal = document.getElementById("policyModal");
  if (modal) modal.classList.remove("active");
}

// Sparkline 迷你无坐标轴折线图
function mkSparkline(containerId, dataValues, lineColor = "#D31145") {
  const el = document.getElementById(containerId);
  if (!el) return;
  if (state.charts[containerId]) {
    try { state.charts[containerId].dispose(); } catch { }
  }
  const c = echarts.init(el);
  c.setOption({
    grid: { left: 0, right: 0, top: 4, bottom: 2 },
    xAxis: { show: false, type: "category", data: dataValues.map((_, i) => i) },
    yAxis: { show: false, type: "value", min: "dataMin" },
    series: [{
      type: "line",
      smooth: true,
      showSymbol: false,
      data: dataValues,
      lineStyle: { width: 2, color: lineColor },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: lineColor + "66" },
          { offset: 1, color: lineColor + "05" },
        ])
      }
    }]
  });
  state.charts[containerId] = c;
}

// 字符串清洗辅助函数：清除不可见控制字符与首尾空白
function cleanPolicyStr(s) {
  return String(s || '').replace(/[\u0000-\u001f\s]/g, '').trim();
}

// 判定是否属于附加险（优先尊重显式 is_rider / 主附险 标记）
function isRiderPolicy(p) {
  if (!p) return false;
  if (p.is_rider === true || p.主附险 === '附加险') return true;
  if (p.is_rider === false || p.主附险 === '主险') return false;
  const name = cleanPolicyStr(p.保险条款名称 || p.条款名称 || '');
  return name.startsWith('附加') || name.includes('附加');
}

// 判定是否属于家人保单（被保人非本人）
function isFamilyInsuredPolicy(p, ownerName) {
  if (!p) return false;
  const insured = cleanPolicyStr(p.被保人);
  if (!insured) return false;
  if (insured === '本人') return false;
  if (p.member_name && insured === cleanPolicyStr(p.member_name)) return false;
  const resolvedOwner = cleanPolicyStr(ownerName || state.model?.meta?.客户姓名 || state.model?.person?.name || '');
  if (resolvedOwner && insured === resolvedOwner) return false;
  return true;
}

// 生成保单去重唯一键
function getPolicyDedupKey(p, ownerName) {
  const pNo = cleanPolicyStr(p.保单号);
  const name = cleanPolicyStr(p.保险条款名称 || p.条款名称);
  const normInsured = isFamilyInsuredPolicy(p, ownerName) ? cleanPolicyStr(p.被保人) : '本人';
  const member = cleanPolicyStr(p.member_name);
  if (pNo) {
    return `${pNo}_${name}_${normInsured}_${member}`;
  }
  const comp = cleanPolicyStr(p.公司);
  const eff = cleanPolicyStr(p.生效日期);
  const mat = cleanPolicyStr(p.满期日期);
  return `__nopno_${comp}_${name}_${normInsured}_${member}_${eff}_${mat}`;
}

// 按保单唯一键稳定去重
function dedupPolicies(list, ownerName) {
  const out = [];
  const seen = new Set();
  for (const p of (list || [])) {
    if (!p) continue;
    const key = getPolicyDedupKey(p, ownerName);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(p);
    }
  }
  return out;
}

// 统一计算模型的去重保单分桶（确保顶部 KPI / 保障概览 / 保障维度 / 保单清单口径 100% 一致）
function getModelPolicyBuckets(targetModel, ownerName) {
  const resolvedOwner = ownerName || targetModel?.meta?.客户姓名 || targetModel?.person?.name || '';
  const personalRaw = targetModel?.person?.personal || [];
  const groupRaw = targetModel?.person?.group || [];
  const applicantRaw = targetModel?.person?.applicant || targetModel?.applicant_view?.policies || [];

  const insuredDedup = dedupPolicies([...personalRaw, ...groupRaw], resolvedOwner);
  const allDedup = dedupPolicies([...insuredDedup, ...applicantRaw], resolvedOwner);
  const allMain = allDedup.filter(p => !isRiderPolicy(p));
  const familyMain = allMain.filter(p => isFamilyInsuredPolicy(p, resolvedOwner));
  const insuredMain = allMain.filter(p => !isFamilyInsuredPolicy(p, resolvedOwner));
  const personalMain = insuredMain.filter(p => p.团个 !== '团体');
  const groupMain = insuredMain.filter(p => p.团个 === '团体');

  return {
    insuredDedup,
    allDedup,
    allMain,
    insuredMain,
    personalMain,
    groupMain,
    familyMain,
  };
}

// 保单清单 Tab 筛选
window.filterPolicyList = function (type) {
  if (type === 'applicant') type = 'family';
  state.policyListFilter = type;
  ["all", "personal", "group", "family", "applicant"].forEach(t => {
    const btn = document.getElementById("btn-list-" + t);
    if (btn) {
      if (t === type || (t === 'applicant' && type === 'family') || (t === 'family' && type === 'applicant')) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    }
  });
  renderPolicyListTable();
};

// 获取筛选并排序后的保单列表（基于保单号让附加险紧随正确的主险展示）
function getFilteredPolicyList() {
  const m = state.model;
  if (!m) return [];
  const ownerName = m.meta?.客户姓名 || m.person?.name || '';
  const { allDedup } = getModelPolicyBuckets(m, ownerName);

  let list = [];

  // 1. 按 Tab 类型过滤
  const currentFilter = state.policyListFilter;
  if (currentFilter === "personal") {
    // 本人个人商业保单
    list = allDedup.filter(p => !isFamilyInsuredPolicy(p, ownerName) && p.团个 !== '团体');
  } else if (currentFilter === "group") {
    // 团体保单
    list = allDedup.filter(p => !isFamilyInsuredPolicy(p, ownerName) && p.团个 === '团体');
  } else if (currentFilter === "family" || currentFilter === "applicant") {
    // 「家人」分类：显示被保人非本人的保单（如配偶、子女、父母、家属等）
    list = allDedup.filter(p => isFamilyInsuredPolicy(p, ownerName));
  } else {
    // 全部保单：包含本人个人、团体、家人保单
    list = [...allDedup];
  }

  // 2. 按家庭成员过滤（多成员报告）
  if (state.policyListMember) {
    list = list.filter(p => p.member_name === state.policyListMember);
  }

  // 3. 基于保单号进行主附险关联并排序
  const categoryOrder = ["终身寿险", "养老年金", "教育金/年金", "重疾/疾病", "医疗保险", "意外伤害", "定期寿险"];
  const sortMultiplier = state.policySortOrder === "desc" ? -1 : 1;

  // 将列表中的主险和附加险按保单号进行归组组织
  const mainPolicies = [];
  const riderMap = new Map(); // key: policy_no, value: array of riders
  const orphanRiders = [];

  list.forEach(p => {
    const isRider = isRiderPolicy(p);
    const pNo = String(p.保单号 || '').trim();
    if (!isRider) {
      mainPolicies.push(p);
    } else {
      if (pNo) {
        if (!riderMap.has(pNo)) riderMap.set(pNo, []);
        riderMap.get(pNo).push(p);
      } else if (p.parent_main_no) {
        const pmNo = String(p.parent_main_no).trim();
        if (!riderMap.has(pmNo)) riderMap.set(pmNo, []);
        riderMap.get(pmNo).push(p);
      } else {
        orphanRiders.push(p);
      }
    }
  });

  // 对主险按选定维度进行排序
  mainPolicies.sort((a, b) => {
    if (state.policySortMode === "member" && m.is_family) {
      const ma = a.member_name || "";
      const mb = b.member_name || "";
      if (ma !== mb) return ma.localeCompare(mb, "zh-CN") * sortMultiplier;
      const da = a.生效日期 || "9999";
      const db = b.生效日期 || "9999";
      if (da !== db) return (da > db ? 1 : -1) * sortMultiplier;
      return (a.保单号 || '').localeCompare(b.保单号 || '', 'zh-CN');
    } else if (state.policySortMode === "category" || state.policySortMode === "member") {
      const ca = a.险种类别 || "";
      const cb = b.险种类别 || "";
      const ia = categoryOrder.findIndex(c => ca.includes(c) || c.includes(ca));
      const ib = categoryOrder.findIndex(c => cb.includes(c) || c.includes(cb));
      const wa = ia >= 0 ? ia : 99;
      const wb = ib >= 0 ? ib : 99;
      if (wa !== wb) return (wa - wb) * sortMultiplier;
      const da = a.生效日期 || "9999";
      const db = b.生效日期 || "9999";
      if (da !== db) return (da > db ? 1 : -1) * sortMultiplier;
      return (a.保单号 || '').localeCompare(b.保单号 || '', 'zh-CN');
    } else if (state.policySortMode === "date") {
      const da = a.生效日期 || "9999";
      const db = b.生效日期 || "9999";
      if (da !== db) {
        return (da > db ? 1 : -1) * sortMultiplier;
      }
      const noA = a.保单号 || '';
      const noB = b.保单号 || '';
      if (noA !== noB) return noA.localeCompare(noB, 'zh-CN');
      return (a.保险条款名称 || '').localeCompare(b.保险条款名称 || '', 'zh-CN');
    }
    return 0;
  });

  // 重新组装列表：每个主险下方紧跟其保单号对应的附加险，并打上折叠关联标识
  const resultList = [];
  mainPolicies.forEach((mp, mIdx) => {
    const mainId = `main_row_${mIdx}_${cleanPolicyStr(mp.保单号)}`;
    const pNo = String(mp.保单号 || '').trim();
    let attachedRiders = [];
    if (pNo && riderMap.has(pNo)) {
      attachedRiders = riderMap.get(pNo);
      riderMap.delete(pNo);
    }
    attachedRiders.sort((r1, r2) => {
      const d1 = r1.生效日期 || '9999';
      const d2 = r2.生效日期 || '9999';
      if (d1 !== d2) return d1 > d2 ? 1 : -1;
      return (r1.保险条款名称 || '').localeCompare(r2.保险条款名称 || '', 'zh-CN');
    });

    mp._mainId = mainId;
    mp._ridersCount = attachedRiders.length;
    resultList.push(mp);

    attachedRiders.forEach(r => {
      r._parentMainId = mainId;
      resultList.push(r);
    });
  });

  // 追加未匹配到主险的附加险（如果有）
  let orphanIdx = 0;
  riderMap.forEach(riders => {
    riders.forEach(r => {
      r._parentMainId = `orphan_${orphanIdx++}`;
      resultList.push(r);
    });
  });
  orphanRiders.forEach(r => {
    r._parentMainId = `orphan_${orphanIdx++}`;
    resultList.push(r);
  });

  return resultList;
}

// 辅助函数：提取保障维度徽标 HTML
function getPolicyDimsHtml(p) {
  let dimsList = p.covered_dims;
  const VALID_DIMS = new Set(['身故', '疾病', '医疗', '生存金', '节税']);
  if (!dimsList || dimsList.length === 0) {
    const dSet = new Set();
    const nm = p.保险条款名称 || "";
    const ct = p.险种类别 || "";
    const isMedOnly = (ct.includes("医疗") && !ct.includes("疾病")) || (/(医疗|住院|门诊|特药|百万医|惠民保)/.test(nm) && !/(重疾险|重大疾病保险|疾病保险)/.test(nm));
    const isPureAccMed = /(意外医疗|意外伤害医疗|意外门急诊|意外住院)/.test(nm) && !/(意外身故|综合意外|意外伤害保险)/.test(nm);
    if (nm.includes("寿") || ct.includes("寿")) dSet.add("身故");
    if ((nm.includes("意外") || ct.includes("意外")) && !isPureAccMed) dSet.add("身故");
    if (!isMedOnly && (nm.includes("重疾") || nm.includes("疾病") || ct.includes("疾病") || nm.includes("康健") || nm.includes("健康源"))) dSet.add("疾病");
    if (nm.includes("医疗") || ct.includes("医疗") || nm.includes("住院") || nm.includes("津贴") || isPureAccMed) dSet.add("医疗");
    if (nm.includes("养老") || nm.includes("年金") || ct.includes("年金")) dSet.add("生存金");
    dimsList = Array.from(dSet);
  } else {
    dimsList = dimsList.map(d => (d === '意外' ? '身故' : d));
  }
  const nm = p.保险条款名称 || "";
  const ct = p.险种类别 || "";
  const isTax = p.is_tax_advantaged !== undefined
    ? p.is_tax_advantaged
    : (nm.includes("优享年年") || nm.includes("利享年年") || nm.includes("个人养老金") || nm.includes("税优") || nm.includes("税延") || nm.includes("商业健康税优") || ct.includes("税优") || ct.includes("个人养老金") || (nm.includes("护理") && nm.includes("税")));
  if (isTax) {
    dimsList = [...dimsList, "节税"];
  }
  const cleanDims = Array.from(new Set(dimsList)).filter(d => VALID_DIMS.has(d));
  const dimBadgesHtml = cleanDims.map(d => `<span class="dim-badge">${d}</span>`).join("");

  return `<div class="dim-badge-list">${dimBadgesHtml}</div>`;
}

/* ---------- 保单清单字段定义与动态显隐控制 ---------- */
const POLICY_COLUMNS = [
  { id: 'member', name: '所属成员', isFamilyOnly: true, default: true },
  { id: 'company', name: '保险公司', default: true },
  { id: 'name', name: '产品名', locked: true, default: true },
  { id: 'applicant', name: '投保人', default: true },
  { id: 'insured', name: '被保人', default: true },
  { id: 'beneficiary', name: '受益人', default: true },
  { id: 'paid', name: '已缴保费', default: true },
  { id: 'due', name: '待缴保费', default: true },
  { id: 'due_periods', name: '待缴期数', default: true },
  { id: 'cash_value', name: '现金价值', default: true },
  { id: 'start_date', name: '生效日期', default: true },
  { id: 'end_date', name: '满期日期', default: true },
  // 可选字段
  { id: 'policy_no', name: '保单号', default: false },
  { id: 'category', name: '险种类别', default: false },
  { id: 'dims', name: '保障维度', default: false },
];

const DEFAULT_VISIBLE_COLUMNS = [
  'member',
  'company',
  'name',
  'applicant',
  'insured',
  'beneficiary',
  'paid',
  'due',
  'due_periods',
  'cash_value',
  'start_date',
  'end_date',
];

function fmtWan(n) { // 现金价值以万元为单位展示
  if (n === null || n === undefined || n === '') return '—';
  const num = typeof n === 'number' ? n : parseFloat(String(n).replace(/,/g, ''));
  if (isNaN(num)) return '—';
  const w = num / 10000;
  return (w % 1 === 0 ? w.toFixed(0) : w.toFixed(2)) + ' 万元';
}

function getDuePeriodsDisplay(p) {
  if (!p) return '—';
  if (isRiderPolicy(p)) {
    return '<span style="color:var(--gray);">—</span>';
  }
  const dueVal = parse_amount(p.待交保费);
  if ((p.待交保费 !== null && p.待交保费 !== undefined && dueVal === 0) || (p.团个 === '团体' || p.投保人 === '团体')) {
    return '<span style="font-weight:700;color:var(--gray);">0</span>';
  }

  // 1. 从年度保费 map 计算剩余有缴费金额的年份数（期数）
  const feeMap = p.年度保费 || p.详情?.年度保费 || {};
  const remainingYears = Object.entries(feeMap)
    .filter(([y, amt]) => parseFloat(amt) > 0)
    .length;

  if (remainingYears > 0) {
    return `<span style="font-weight:800;color:var(--deep);">${remainingYears}</span>`;
  }

  // 2. 若有明确交费期间（如 趸交 / 10年）
  const period = p.详情?.属性?.['交费期间'] || p.属性?.['交费期间'] || p['交费期间'] || '';
  if (period) {
    if (period.includes('趸')) {
      return '<span style="font-weight:700;color:var(--gray);">0</span>';
    }
    const mPeriodNum = period.match(/\d+/);
    if (mPeriodNum && dueVal > 0) {
      return `<span style="font-weight:800;color:var(--deep);">${mPeriodNum[0]}</span>`;
    }
  }

  if (dueVal > 0) {
    // 尝试从 待交保费 / 年交保费 计算期数
    const annualAmt = parse_amount(p.保费金额 || p.年度保费金额 || p.年缴保费);
    if (annualAmt > 0) {
      const periods = Math.round(dueVal / annualAmt);
      if (periods > 0) return `<span style="font-weight:800;color:var(--deep);">${periods}</span>`;
    }
    return '<span style="font-weight:700;color:var(--deep);">1</span>';
  }

  return '<span style="font-weight:700;color:var(--gray);">0</span>';
}

function getSavedVisibleColumns() {
  try {
    const s = localStorage.getItem('poi_visible_columns_v3');
    if (s) {
      const arr = JSON.parse(s);
      if (Array.isArray(arr) && arr.length > 0) return arr;
    }
  } catch { }
  return [...DEFAULT_VISIBLE_COLUMNS];
}

state.visibleColumns = getSavedVisibleColumns();

window.isColumnVisible = function (colId) {
  return state.visibleColumns.includes(colId);
};

window.toggleColumnVisibility = function (colId) {
  const idx = state.visibleColumns.indexOf(colId);
  if (idx > -1) {
    if (colId === 'name') return; // 条款名称锁定
    state.visibleColumns.splice(idx, 1);
  } else {
    state.visibleColumns.push(colId);
  }
  try {
    localStorage.setItem('poi_visible_columns_v3', JSON.stringify(state.visibleColumns));
  } catch { }
  renderColCheckboxes();
  renderPolicyListTable();
};

window.resetDefaultColumns = function () {
  state.visibleColumns = [...DEFAULT_VISIBLE_COLUMNS];
  try {
    localStorage.setItem('poi_visible_columns_v3', JSON.stringify(state.visibleColumns));
  } catch { }
  renderColCheckboxes();
  renderPolicyListTable();
};

window.toggleColSettingsDropdown = function (e) {
  if (e) e.stopPropagation();
  const dropdown = document.getElementById('col-settings-dropdown');
  if (!dropdown) return;
  const isShow = dropdown.classList.contains('show');
  document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('show'));
  if (!isShow) {
    dropdown.classList.add('show');
    renderColCheckboxes();
  }
};

// 点击空白区域自动关闭字段设置下拉菜单
document.addEventListener('click', function (e) {
  const wrap = document.getElementById('col-settings-dropdown-wrapper');
  const dropdown = document.getElementById('col-settings-dropdown');
  if (dropdown && dropdown.classList.contains('show')) {
    if (wrap && !wrap.contains(e.target)) {
      dropdown.classList.remove('show');
    }
  }
});

function renderColCheckboxes() {
  const container = document.getElementById('col-checkboxes-container');
  if (!container) return;
  const isFamily = !!(state.model?.is_family && state.model?.family_members?.length > 1);

  container.innerHTML = POLICY_COLUMNS.map(col => {
    if (col.isFamilyOnly && !isFamily) return '';
    const checked = isColumnVisible(col.id);
    return `
      <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--ink);cursor:pointer;padding:4px 6px;border-radius:4px;user-select:none;transition:background .15s;" class="poi-hover-row">
        <input type="checkbox" ${checked ? 'checked' : ''} ${col.locked ? 'disabled' : ''} data-poi-change="toggleColumnVisibility" data-arg="${col.id}" style="cursor:pointer;accent-color:var(--primary);">
        <span style="font-weight:${checked ? '700' : 'normal'};">${esc(col.name)} ${col.locked ? '<small style="color:var(--gray);">(锁定)</small>' : ''}</span>
      </label>
    `;
  }).join('');
}

// 判定保单是否具有身故责任（医疗报销型保险直接赔付给被保险人本人，无身故受益人概念）
function hasDeathBenefit(p) {
  if (!p) return false;
  const name = String(p.保险条款名称 || p.条款名称 || '');
  const cat = String(p.险种类别 || '');

  // 纯医疗险、住院医疗、门诊医疗属于损失报销型，直接赔付给被保险人本人，无身故受益人概念
  if ((cat.includes('医疗') || name.includes('医疗') || name.includes('门诊') || name.includes('住院')) &&
    !name.includes('寿') && !name.includes('重疾') && !name.includes('疾病') && !name.includes('意外')) {
    return false;
  }
  if (cat === '健康-医疗保险' && !name.includes('意外') && !name.includes('寿')) {
    return false;
  }

  // 寿险、年金/生存金、重疾、意外险带有身故责任
  if (name.includes('寿') || cat.includes('寿')) return true;
  if (name.includes('重疾') || name.includes('疾病') || cat.includes('疾病') || name.includes('康健') || name.includes('健康源')) return true;
  if (name.includes('意外') || cat.includes('意外')) return true;
  if (name.includes('年金') || name.includes('养老') || cat.includes('年金')) return true;

  return (p.covered_dims || []).some(d => d === '身故' || d === '意外');
}

/* ---------- 身故受益人 Badge 标签（附加险不展示受益人；仅明确提取到法定/指定时展示，其余默认中性「—」） ---------- */
function getBeneficiaryBadgeHtml(ben, p) {
  if (p && isRiderPolicy(p)) {
    return `<span class="tag tag-mid tag-nowrap" style="color:var(--gray);background:transparent;border:none;">—</span>`;
  }
  if (p && !hasDeathBenefit(p)) {
    return `<span class="tag tag-mid tag-nowrap" style="color:var(--gray);background:transparent;border:none;" title="医疗报销型保险直接给付被保险人本人，不涉及身故受益人">—</span>`;
  }
  const s = String(ben || '').trim();
  if (!s || s === '—' || s === '-' || s === '未指定' || s === '未明确') {
    return `<span class="tag tag-mid tag-nowrap" style="color:var(--gray);background:transparent;border:none;">—</span>`;
  }
  if (s.includes('法定')) {
    return `<span class="tag tag-bad tag-nowrap" style="background:rgba(239, 68, 68, 0.12);color:#DC2626;border:1px solid rgba(239, 68, 68, 0.38);font-weight:800;letter-spacing:0.2px;" title="⚠️ 身故受益人明确为法定：理赔时保险金将作为被保人遗产处理，面临债务清偿与遗产继承纠纷风险，建议尽快联系保司明确指定受益人及份额">⚠️ 法定</span>`;
  }
  return `<span class="tag tag-ok tag-nowrap" style="background:rgba(16, 185, 129, 0.12);color:#047857;border:1px solid rgba(16, 185, 129, 0.38);font-weight:800;" title="✨ 身故受益人已指定：${esc(s)}">✓ ${esc(s)}</span>`;
}

/* ---------- 保单清单附加险展开/折叠交互逻辑 ---------- */
window.toggleMainRiderRows = function (mainId, e) {
  if (e) e.stopPropagation();
  const riderRows = document.querySelectorAll(`tr.policy-rider-row[data-parent-main="${mainId}"]`);
  const pill = document.querySelector(`.rider-toggle-pill[data-main-id="${mainId}"]`);
  if (!riderRows || riderRows.length === 0) return;

  const isCurrentlyVisible = Array.from(riderRows).some(r => r.style.display !== 'none');
  const nextDisplay = isCurrentlyVisible ? 'none' : '';

  riderRows.forEach(r => {
    r.style.display = nextDisplay;
  });

  if (pill) {
    if (nextDisplay === 'none') {
      pill.classList.remove('expanded');
      const arrow = pill.querySelector('.rider-pill-arrow');
      if (arrow) arrow.textContent = '▸';
    } else {
      pill.classList.add('expanded');
      const arrow = pill.querySelector('.rider-pill-arrow');
      if (arrow) arrow.textContent = '▾';
    }
  }
  updateAllListRidersButtonText();
};

window.toggleAllListRiders = function () {
  const allRiderRows = document.querySelectorAll('tr.policy-rider-row');
  const allPills = document.querySelectorAll('#tbl-list .rider-toggle-pill');
  if (!allRiderRows || allRiderRows.length === 0) return;

  const anyVisible = Array.from(allRiderRows).some(r => r.style.display !== 'none');
  const nextDisplay = anyVisible ? 'none' : '';
  state.policyListRidersExpanded = !anyVisible;

  allRiderRows.forEach(r => {
    r.style.display = nextDisplay;
  });

  allPills.forEach(pill => {
    if (nextDisplay === 'none') {
      pill.classList.remove('expanded');
      const arrow = pill.querySelector('.rider-pill-arrow');
      if (arrow) arrow.textContent = '▸';
    } else {
      pill.classList.add('expanded');
      const arrow = pill.querySelector('.rider-pill-arrow');
      if (arrow) arrow.textContent = '▾';
    }
  });

  updateAllListRidersButtonText();
};

function updateAllListRidersButtonText() {
  const btn = document.getElementById('btn-toggle-all-riders');
  if (!btn) return;
  const allRiderRows = document.querySelectorAll('tr.policy-rider-row');
  if (allRiderRows.length === 0) {
    btn.style.display = 'none';
    return;
  }
  btn.style.display = 'flex';
  const anyVisible = Array.from(allRiderRows).some(r => r.style.display !== 'none');
  btn.innerHTML = anyVisible ? '<span>➖ 折叠附加险</span>' : '<span>➕ 展开附加险</span>';
}

// 渲染保单清单表格（纯粹平铺明细 + 财务明细合并 + 字段动态显示/隐藏）
function renderPolicyListTable() {
  const m = state.model;
  if (!m) return;
  const { allMain, personalMain, groupMain, familyMain } = getModelPolicyBuckets(m);

  // 更新各 Tab 上的数量 Badge
  const elCountAll = document.getElementById("count-all");
  const elCountPersonal = document.getElementById("count-personal");
  const elCountGroup = document.getElementById("count-group");
  const elCountFamily = document.getElementById("count-family") || document.getElementById("count-applicant");

  if (elCountAll) elCountAll.textContent = allMain.length;
  if (elCountPersonal) elCountPersonal.textContent = personalMain.length;
  if (elCountGroup) elCountGroup.textContent = groupMain.length;
  if (elCountFamily) elCountFamily.textContent = familyMain.length;

  const isFamily = !!(m.is_family && m.family_members && m.family_members.length > 1);
  const btnSortMember = document.getElementById("btn-sort-member");
  if (btnSortMember) {
    btnSortMember.style.display = isFamily ? "" : "none";
  }

  if (!isFamily && state.policySortMode === "member") {
    state.policySortMode = "category";
  }

  const targetList = getFilteredPolicyList();

  const isMemberSorted = isFamily && state.policySortMode === "member";
  const isCategorySorted = state.policySortMode === "category";
  const isDateSorted = state.policySortMode === "date";
  const arrow = state.policySortOrder === "asc" ? " ↑" : " ↓";

  const isVis = (colId) => {
    if (colId === 'member' && !isFamily) return false;
    return isColumnVisible(colId);
  };

  let tableHtml = `<tr>
    ${isVis('member') ? `<th class="sortable-th ${isMemberSorted ? 'sorted' : ''}" data-poi-click="setPolicySort" data-arg="member" style="white-space:nowrap;" title="点击按成员排序">所属成员${isMemberSorted ? arrow : ''}</th>` : ""}
    ${isVis('company') ? `<th>保险公司</th>` : ""}
    ${isVis('name') ? `<th>产品名</th>` : ""}
    ${isVis('applicant') ? `<th style="white-space:nowrap;">投保人</th>` : ""}
    ${isVis('insured') ? `<th>被保人</th>` : ""}
    ${isVis('beneficiary') ? `<th style="white-space:nowrap;">受益人</th>` : ""}
    ${isVis('paid') ? `<th>已缴保费</th>` : ""}
    ${isVis('due') ? `<th>待缴保费</th>` : ""}
    ${isVis('due_periods') ? `<th style="white-space:nowrap;">待缴期数</th>` : ""}
    ${isVis('cash_value') ? `<th>现金价值</th>` : ""}
    ${isVis('start_date') ? `<th class="sortable-th ${isDateSorted ? 'sorted' : ''}" data-poi-click="setPolicySort" data-arg="date" style="white-space:nowrap;" title="点击按生效日期排序">生效日期${isDateSorted ? arrow : ''}</th>` : ""}
    ${isVis('end_date') ? `<th>满期日期</th>` : ""}
    ${isVis('policy_no') ? `<th style="white-space:nowrap;">保单号</th>` : ""}
    ${isVis('category') ? `<th class="sortable-th ${isCategorySorted ? 'sorted' : ''}" data-poi-click="setPolicySort" data-arg="category" style="white-space:nowrap;" title="点击按险种类别排序">险种类别${isCategorySorted ? arrow : ''}</th>` : ""}
    ${isVis('dims') ? `<th>保障维度</th>` : ""}
  </tr>`;

  let totalPaid = 0;
  let totalDue = 0;
  let totalCv = 0;

  if (targetList.length === 0) {
    const totalCols = [
      isVis('member'), isVis('company'), isVis('name'), isVis('applicant'), isVis('insured'),
      isVis('beneficiary'), isVis('paid'), isVis('due'), isVis('due_periods'), isVis('cash_value'),
      isVis('start_date'), isVis('end_date'), isVis('policy_no'), isVis('category'), isVis('dims')
    ].filter(Boolean).length;
    tableHtml += `
      <tr>
        <td colspan="${totalCols}" style="text-align:center;padding:40px 0;color:var(--gray);font-size:13px;">
          当前分类下暂无保单数据
        </td>
      </tr>
    `;
  } else {
    tableHtml += targetList.map(p => {
      const memStyle = getMemberStyle(p.member_name);
      const isRider = isRiderPolicy(p);
      const isFamInsured = isFamilyInsuredPolicy(p);

      // 财务数据仅统计主险，避免附加险重复累计
      const paidVal = !isRider ? parse_amount(p.已交保费) : 0;
      const dueVal = !isRider ? parse_amount(p.待交保费) : 0;
      const cvVal = !isRider ? parse_amount(p.现金价值) : 0;
      totalPaid += paidVal;
      totalDue += dueVal;
      totalCv += cvVal;

      const isRiderExpanded = state.policyListRidersExpanded;
      const riderCount = p._ridersCount || 0;

      return `
        <tr class="${isRider ? 'policy-rider-row' : 'policy-main-row'} ${isFamily ? memStyle.rowClass : ''}" ${isRider ? `data-parent-main="${p._parentMainId || 'orphan'}" style="${isRiderExpanded ? '' : 'display:none;'}"` : `data-main-id="${p._mainId || ''}"`}>
          ${isVis('member') ? `<td><span class="tag member-tag" style="background:${memStyle.bg};color:${memStyle.color};border:1px solid ${memStyle.border};">${esc(getMaskedName(p.member_name || "本人"))}</span></td>` : ""}
          ${isVis('company') ? `<td>${isRider ? '' : `<b>${esc(p.公司)}</b>`}</td>` : ""}
          ${isVis('name') ? `
            <td>
              <div class="policy-name-cell" style="${isRider ? 'padding-left:10px;' : ''}">
                ${isRider ? '<span class="tree-connector">└──</span><span class="tag-rider">附</span>' : ''}
                <span class="policy-list-name-text" style="${isRider ? 'color:var(--ink);font-size:12.5px;' : 'font-weight:700;color:var(--deep);'}" title="${esc(p.保险条款名称 || p.条款名称 || '')}">${esc(p.保险条款名称 || p.条款名称 || '')}</span>
                ${!isRider && riderCount > 0 ? `
                  <span class="rider-toggle-pill ${isRiderExpanded ? 'expanded' : ''}" data-main-id="${p._mainId}" data-poi-click="toggleMainRiderRows" data-arg="${p._mainId}" title="点击展开/收起附加险">
                    附 ${riderCount} <span class="rider-pill-arrow">${isRiderExpanded ? '▾' : '▸'}</span>
                  </span>
                ` : ''}
              </div>
            </td>
          ` : ""}
          ${isVis('applicant') ? `<td>${p.团个 === "团体" || p.投保人 === "团体" ? "<span class='tag tag-mid tag-nowrap'>团体</span>" : `<span class='tag tag-ok tag-nowrap'>${esc(getMaskedName(p.投保人 || '本人'))}</span>`}</td>` : ""}
          ${isVis('insured') ? `<td><span class="tag ${isFamInsured ? 'tag-family' : 'tag-ok'}" style="font-size:12px;font-weight:600;" title="被保人：${esc(p.被保人 || p.member_name || '本人')}">${esc(getMaskedName(p.被保人 || p.member_name || "本人"))}</span></td>` : ""}
          ${isVis('beneficiary') ? `<td>${getBeneficiaryBadgeHtml(p.身故受益人, p)}</td>` : ""}
          ${isVis('paid') ? `<td>${!isRider && p.已交保费 !== null && p.已交保费 !== undefined ? fmtW(p.已交保费) : '<span style="color:var(--gray);">—</span>'}</td>` : ""}
          ${isVis('due') ? `<td>${!isRider && p.待交保费 !== null && p.待交保费 !== undefined ? `<span style="color:var(--red);font-weight:700;">${fmtW(p.待交保费)}</span>` : '<span style="color:var(--gray);">—</span>'}</td>` : ""}
          ${isVis('due_periods') ? `<td>${getDuePeriodsDisplay(p)}</td>` : ""}
          ${isVis('cash_value') ? `<td>${!isRider && p.现金价值 !== null && p.现金价值 !== undefined ? fmtWan(p.现金价值) : '<span style="color:var(--gray);">—</span>'}</td>` : ""}
          ${isVis('start_date') ? `<td>${esc(p.生效日期)}</td>` : ""}
          ${isVis('end_date') ? `<td>${esc(p.满期日期)}</td>` : ""}
          ${isVis('policy_no') ? `<td><span style="font-family:monospace;font-size:11.5px;color:var(--gray);white-space:nowrap;">${esc(p.保单号 || '-')}</span></td>` : ""}
          ${isVis('category') ? `<td>${getCategoryBadgeHtml(p.险种类别)}</td>` : ""}
          ${isVis('dims') ? `<td>${getPolicyDimsHtml(p)}</td>` : ""}
        </tr>
      `;
    }).join("");
  }

  // 如果显示了财务相关列，底部展示统计汇总行
  if (targetList.length > 0 && (isVis('paid') || isVis('due') || isVis('cash_value'))) {
    const leadingCols = [
      isVis('member'), isVis('company'), isVis('name'), isVis('applicant'), isVis('insured'),
      isVis('beneficiary')
    ].filter(Boolean).length;

    const trailingCols = [
      isVis('start_date'), isVis('end_date'), isVis('policy_no'), isVis('category'), isVis('dims')
    ].filter(Boolean).length;

    tableHtml += `
      <tr style="font-weight:700;background:var(--light);">
        <td colspan="${leadingCols}" style="text-align:right;color:var(--deep);">财务合计：</td>
        ${isVis('paid') ? `<td>${fmtW(totalPaid)}</td>` : ''}
        ${isVis('due') ? `<td style="color:var(--red);font-weight:800;">${fmtW(totalDue)}</td>` : ''}
        ${isVis('due_periods') ? `<td><span style="color:var(--gray);">—</span></td>` : ''}
        ${isVis('cash_value') ? `<td>${fmtWan(totalCv)}</td>` : ''}
        ${trailingCols > 0 ? `<td colspan="${trailingCols}"></td>` : ''}
      </tr>
    `;
  }

  document.getElementById("tbl-list").innerHTML = tableHtml;
  updateAllListRidersButtonText();
}

const THEME_PALETTES = {
  red: {
    donut: ['#D31145', '#C8A15C', '#E83865', '#2F855A', '#8E6BA6', '#F57C00', '#4A5568', '#B80C38'],
    barPrimary: '#D31145',
    barGroup: '#C8A15C',
    barMissing: '#FCE8EE',
    annualBarFirst: '#FCE8EE',
    annualBar: '#D31145',
    line: '#C8A15C',
    radarArea: 'rgba(211, 17, 69, 0.25)',
    radarLine: '#D31145',
    textMain: '#1F2328',
  },
};

function getPalette() {
  return THEME_PALETTES.red;
}

function changeTheme() {
  state.currentTheme = 'red';
  document.documentElement.setAttribute('data-theme', 'red');
  try {
    localStorage.setItem('poi_theme', 'red');
  } catch { }

  // 清除已有图表并重新渲染以适配配色
  Object.values(state.charts).forEach(c => {
    try { c.dispose(); } catch { }
  });
  state.charts = {};
  if (state.model) {
    renderAll();
  }
}

const fmtW = (n) => { // 元 -> 万元/元
  if (n === null || n === undefined) return '-';
  if (n >= 10000) return (n / 10000).toFixed(2) + ' 万';
  return n.toLocaleString() + ' 元';
};

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function showToast(msg, type = 'info') {
  const existing = document.querySelectorAll('.poi-toast-item');
  existing.forEach(el => el.remove());

  const toast = document.createElement('div');
  toast.className = 'poi-toast-item';
  let bg = '#10B981';
  let icon = '🎉';
  if (type === 'error') {
    bg = '#EF4444';
    icon = '❌';
  } else if (type === 'warn') {
    bg = '#F59E0B';
    icon = '⚠️';
  } else if (type === 'info') {
    bg = '#4F46E5';
    icon = 'ℹ️';
  }

  const cleanMsg = String(msg || '').replace(/^[\s\S]*?(?:[🎉❌⚠️ℹ️🚀✨]+)\s*/, '');
  toast.style.cssText = `position:fixed;bottom:28px;right:28px;background:${bg};color:#ffffff;font-size:13.5px;font-weight:700;padding:11px 20px;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,0.22);z-index:99999;display:flex;align-items:center;gap:8px;animation:fadeIn 0.25s ease;max-width:420px;line-height:1.4;`;
  toast.innerHTML = `<span>${icon}</span><span>${esc(cleanMsg || msg)}</span>`;
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease';
    setTimeout(() => { toast.remove(); }, 300);
  }, 3500);
}
window.showToast = showToast;

function mkChart(id, option) {
  const el = document.getElementById(id);
  if (!el) return null;
  if (state.charts[id.replace('ch-', '')]) {
    try { state.charts[id.replace('ch-', '')].dispose(); } catch { }
  }
  const c = echarts.init(el);
  c.setOption(option);
  state.charts[id.replace('ch-', '')] = c;
  return c;
}

function downloadChart(name) {
  const c = state.charts[name];
  if (!c) return;
  const url = c.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#fff' });
  const a = document.createElement('a');
  a.href = url;
  a.download = name + '.png';
  a.click();
}

/* ---------- 数据加载与 Tab 调度 ---------- */
state.activeTab = "t-overview";

const TAB_RENDERERS = {
  't-overview': renderOverview,
  't-company': () => { switchTab('t-overview'); switchStructureView('company'); },
  't-json': () => loadJsonData(),
};

window.showEmptyUploadHero = function () {
  const heroSection = document.getElementById('hero-upload-section');
  const overviewTab = document.getElementById('t-overview');
  const headSub = document.getElementById('head-sub');
  const clearBtn = document.getElementById('btn-clear-report');
  if (heroSection) heroSection.style.display = 'block';
  if (overviewTab) {
    overviewTab.style.display = 'none';
    overviewTab.classList.remove('active');
  }
  if (headSub) headSub.textContent = '等待上传保单检视报告 (PDF) · 开启全景智能分析';
  if (clearBtn) clearBtn.style.display = 'none';
};

window.showAnalysisOverview = function () {
  const heroSection = document.getElementById('hero-upload-section');
  const overviewTab = document.getElementById('t-overview');
  const clearBtn = document.getElementById('btn-clear-report');
  if (heroSection) heroSection.style.display = 'none';
  if (overviewTab) {
    overviewTab.style.display = 'block';
    overviewTab.classList.add('active');
  }
  if (clearBtn) clearBtn.style.display = '';
};

const poiStore = (function () {
  const DB_NAME = "wondersis_poi_db";
  const STORE_NAME = "reports";
  const RECORD_KEY = "latest";
  let memFallback = null;

  function openDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("IndexedDB open failed"));
    });
  }

  return {
    async save(payload) {
      memFallback = payload;
      try {
        const db = await openDb();
        await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).put({
            config: payload.config || null,
            raw: payload.raw || null,
            model: payload.model || null,
            updatedAt: Date.now()
          }, RECORD_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        db.close();
      } catch (e) {
        // Ignore storage quota/availability errors
      }
    },
    async load() {
      try {
        const db = await openDb();
        const rec = await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readonly");
          const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        });
        db.close();
        if (rec) return rec;
      } catch (e) {
        // Fallback to memory
      }
      return memFallback;
    },
    async clear() {
      memFallback = null;
      try {
        const db = await openDb();
        await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).delete(RECORD_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        db.close();
      } catch (e) {
        // Ignore
      }
    }
  };
})();

window.clearSavedReport = async function () {
  if (typeof closeToolsDropdown === 'function') closeToolsDropdown();
  await poiStore.clear();
  state.config = null;
  state.raw = null;
  state.model = null;
  if (typeof jsonState !== "undefined") {
    jsonState.configData = null;
    jsonState.rawData = null;
    jsonState.analysisData = null;
  }
  const fileInput = document.getElementById('file');
  if (fileInput) fileInput.value = '';
  const nameEl = document.getElementById('head-client-name');
  if (nameEl) nameEl.textContent = state.maskClientName ? '***' : '客户';
  const ageInput = document.getElementById('head-age-input');
  if (ageInput) ageInput.value = '';
  const ageWrap = document.getElementById('head-age-wrap');
  if (ageWrap && ageWrap.classList) ageWrap.classList.add('is-empty');
  clearAllExistingContent();
  showEmptyUploadHero();
};

async function loadData() {
  try {
    const saved = await poiStore.load();
    let cfg = saved && saved.config ? saved.config : null;
    let raw = saved && saved.raw ? saved.raw : null;
    let m = saved && saved.model ? saved.model : null;

    if (cfg || raw) {
      try {
        const engine = await (window.__loadPoiEngine ? window.__loadPoiEngine() : import("./static/poi_engine.js"));
        if (!cfg && raw && typeof engine.generateStructuredConfig === "function") {
          cfg = engine.generateStructuredConfig(raw, { preferences: collectCurrentPreferences() });
        }
        if (cfg && (!m || m.engine_version !== engine.ENGINE_VERSION || !saved.config)) {
          raw = engine.configToRaw ? engine.configToRaw(cfg) : raw;
          m = engine.buildFromConfig ? engine.buildFromConfig(cfg) : engine.enrichModel(engine.build(raw));
          await poiStore.save({ config: cfg, raw, model: m });
        }
      } catch (e) {
        // Fallback to saved model if engine fails to load
      }
    }
    if (!m || (!m.person?.personal?.length && !m.person?.group?.length && !m.overview)) {
      showEmptyUploadHero();
      return;
    }
    state.config = cfg || null;
    state.raw = raw || null;
    state.model = m;
    showAnalysisOverview();
    renderAll();
    if (typeof recomputePortfolioEvaluation === 'function') {
      recomputePortfolioEvaluation({ silent: true });
    }
  } catch (e) {
    showEmptyUploadHero();
  }
}

function switchTab(tabId) {
  window.closeQuickProposalPicker?.();
  state.activeTab = tabId;
  document.querySelectorAll('#nav button').forEach(x => {
    if (x.dataset.t === tabId) x.classList.add('active');
    else x.classList.remove('active');
  });
  document.querySelectorAll('.tab').forEach(t => {
    if (t.id === tabId) t.classList.add('active');
    else t.classList.remove('active');
  });

  // 立即渲染当前激活的 Tab
  if (state.model && TAB_RENDERERS[tabId]) {
    TAB_RENDERERS[tabId]();
  }
  setTimeout(() => {
    Object.values(state.charts).forEach(c => {
      try { c.resize(); } catch { }
    });
  }, 60);
}

// 默认开启隐私模式（隐藏真实姓名），仅当用户显式切换为关闭时持久化为 'false'
state.maskClientName = localStorage.getItem('poi_mask_client_name') !== 'false';

function updatePrivacyModeButton() {
  const privacyBtn = document.getElementById('btn-privacy-mode');
  if (!privacyBtn) return;
  if (state.maskClientName) {
    privacyBtn.textContent = '🙈 隐私模式：已开启';
    privacyBtn.classList.add('active');
  } else {
    privacyBtn.textContent = '👁️ 隐私模式：已关闭';
    privacyBtn.classList.remove('active');
  }
}
updatePrivacyModeButton();

window.toggleClientNameMask = function () {
  state.maskClientName = !state.maskClientName;
  try {
    localStorage.setItem('poi_mask_client_name', state.maskClientName ? 'true' : 'false');
  } catch { }
  updatePrivacyModeButton();
  updateHeaderClientName();
  if (state.activeTab === 't-overview') {
    renderOverview();
  } else {
    renderAll();
  }
};

function getMaskedName(rawName) {
  const nm = String(rawName || '').trim();
  if (!nm) return '客户';
  if (state.maskClientName) {
    if (nm.startsWith('家庭方案')) return '家庭方案';
    if (nm.includes('-')) {
      const parts = nm.split('-');
      return `${parts[0]}-***`;
    }
    return '***';
  }
  return nm;
}

const MASK_NON_NAME_WORDS = new Set([
  '本人', '客户', '团体', '家庭', '家庭方案', '成员', '法定', '法定受益人',
  '未载明', '未指定', '空白', '无', '配偶', '子女', '父母', '父亲', '母亲',
  '丈夫', '妻子', '老公', '老婆', '儿子', '女儿', '在案家属', '经济支柱', '—', '-',
]);

function collectKnownClientNames(m) {
  const names = new Set();
  const addName = (raw) => {
    const nm = String(raw || '').trim();
    if (!nm || nm.length < 2) return;
    if (nm.startsWith('家庭方案') || MASK_NON_NAME_WORDS.has(nm)) return;
    names.add(nm);
    if (nm.includes('-')) {
      nm.split('-').forEach((part) => {
        const p = part.trim();
        if (p && p.length >= 2 && !MASK_NON_NAME_WORDS.has(p)) names.add(p);
      });
    }
  };
  if (!m) return [];
  addName(m.meta?.['客户姓名']);
  addName(m.person?.name);
  (m.family_members || []).forEach(mem => addName(mem?.name));
  (m.evaluation_summary?.family_matrix || []).forEach(row => addName(row?.name));
  (m.insights || []).forEach(it => {
    addName(it?.member_name);
    (it?.affected_policies || []).forEach(p => addName(p?.被保人));
  });
  [m.policies, m.insured_policies, m.applicant_policies].forEach(list => {
    (list || []).forEach(p => {
      addName(p?.被保人);
      addName(p?.投保人);
      addName(p?.member_name);
    });
  });
  return Array.from(names).sort((a, b) => b.length - a.length);
}

function maskInsightText(text, model = state.model) {
  const str = String(text ?? '');
  if (!state.maskClientName || !str) return str;
  const names = collectKnownClientNames(model);
  let out = str;
  for (const nm of names) {
    if (out.includes(nm)) {
      out = out.split(nm).join(getMaskedName(nm));
    }
  }
  return out;
}

/* ---------- 客户生日与年龄智能推算管理 ---------- */
function getClientBirthday() {
  if (state.clientBirthday !== undefined && state.clientBirthday !== null) return state.clientBirthday;
  const local = localStorage.getItem('poi_client_birthday');
  if (local) return local;
  const m = state.model;
  return m?.meta?.出生日期 || m?.meta?.客户生日 || m?.person?.birthday || m?.person?.出生日期 || '';
}

function getClientAge() {
  if (state.clientAge !== undefined && state.clientAge !== null && state.clientAge !== '') {
    const n = parseInt(state.clientAge, 10);
    if (Number.isFinite(n) && n >= 0 && n <= 105) return n;
  }
  const stored = localStorage.getItem('poi_client_age');
  if (stored !== null && stored !== '') {
    const n = parseInt(stored, 10);
    if (Number.isFinite(n) && n >= 0 && n <= 105) return n;
  }
  const bday = getClientBirthday();
  if (bday) {
    const mYear = String(bday).match(/(\d{4})/);
    if (mYear) {
      const age = new Date().getFullYear() - parseInt(mYear[1], 10);
      if (age >= 0 && age <= 105) return age;
    }
  }
  const m = state.model;
  const fallbackAgeRaw = m?.meta?.当前年龄 ?? m?.meta?.客户年龄 ?? m?.person?.age ?? m?.person?.年龄;
  if (fallbackAgeRaw !== undefined && fallbackAgeRaw !== null && fallbackAgeRaw !== '') {
    const parsedFallback = parseInt(fallbackAgeRaw, 10);
    if (Number.isFinite(parsedFallback) && parsedFallback >= 0 && parsedFallback <= 105) return parsedFallback;
  }
  return null;
}

function syncHeaderAgeDisplay() {
  const inputEl = document.getElementById('head-age-input');
  const wrapEl = document.getElementById('head-age-wrap');
  const age = getClientAge();
  if (inputEl) {
    inputEl.value = age !== null ? String(age) : '';
  }
  if (wrapEl) {
    wrapEl.classList.toggle('is-empty', age === null);
  }
}

window.setClientAge = function (rawVal) {
  const trimmed = String(rawVal ?? '').trim();
  if (!trimmed) {
    state.clientAge = null;
    localStorage.removeItem('poi_client_age');
    syncHeaderAgeDisplay();
    return;
  }
  const ageNum = parseInt(trimmed, 10);
  if (!Number.isFinite(ageNum) || ageNum < 0 || ageNum > 105) {
    syncHeaderAgeDisplay();
    return;
  }
  state.clientAge = ageNum;
  localStorage.setItem('poi_client_age', String(ageNum));

  const curYear = new Date().getFullYear();
  const birthYear = curYear - ageNum;
  const prevBday = getClientBirthday();
  const mdMatch = String(prevBday || '').match(/^\d{4}(-\d{2}-\d{2})$/);
  const nextBday = mdMatch ? `${birthYear}${mdMatch[1]}` : String(birthYear);

  state.clientBirthday = nextBday;
  localStorage.setItem('poi_client_birthday', nextBday);
  if (state.config && state.config.client) {
    state.config.client.birthday = nextBday;
    poiStore.save({ config: state.config, raw: state.raw || null, model: state.model || null });
  }
  if (state.model) {
    renderAll();
  } else {
    syncHeaderAgeDisplay();
  }
};

function setClientBirthday(bday) {
  state.clientBirthday = bday ? String(bday).trim() : '';
  if (state.clientBirthday) {
    localStorage.setItem('poi_client_birthday', state.clientBirthday);
    const mYear = state.clientBirthday.match(/(\d{4})/);
    if (mYear) {
      const age = new Date().getFullYear() - parseInt(mYear[1], 10);
      if (age >= 0 && age <= 105) {
        state.clientAge = age;
        localStorage.setItem('poi_client_age', String(age));
      }
    }
  } else {
    localStorage.removeItem('poi_client_birthday');
    state.clientAge = null;
    localStorage.removeItem('poi_client_age');
  }
  if (state.config && state.config.client) {
    state.config.client.birthday = state.clientBirthday;
    poiStore.save({ config: state.config, raw: state.raw || null, model: state.model || null });
  }
  renderAll();
}

function calcAgeForYear(yearVal, customBirthday) {
  const bday = customBirthday || getClientBirthday();
  if (!bday) return null;
  const mYear = String(bday).match(/(\d{4})/);
  if (!mYear) return null;
  const birthYear = parseInt(mYear[1]);
  const yNum = parseInt(String(yearVal).match(/(\d{4})/)?.[1] || yearVal);
  if (isNaN(birthYear) || isNaN(yNum)) return null;
  const age = yNum - birthYear;
  return age >= 0 ? `${age}岁` : null;
}

function getClientGender() {
  if (state.clientGender !== undefined && state.clientGender !== null && state.clientGender !== '') {
    return state.clientGender;
  }
  const local = localStorage.getItem('poi_client_gender');
  if (local === 'M' || local === 'F') return local;
  const cfgGender = state.config?.client?.gender;
  if (cfgGender === 'M' || cfgGender === 'F') return cfgGender;
  const m = state.model;
  const raw = m?.meta?.性别 || m?.person?.gender || m?.person?.性别 || '';
  if (raw === '女' || raw === 'F' || raw === 'female') return 'F';
  if (raw === '男' || raw === 'M' || raw === 'male') return 'M';
  return '';
}

function getClientOccupation() {
  if (state.clientOccupation !== undefined && state.clientOccupation !== null && state.clientOccupation !== '') {
    return state.clientOccupation;
  }
  const local = localStorage.getItem('poi_client_occupation');
  if (local) return local;
  const cfgOcc = state.config?.client?.occupation;
  if (cfgOcc) return String(cfgOcc).trim();
  const m = state.model;
  return m?.meta?.职业 || m?.person?.occupation || '';
}

function getClientOccupationCode() {
  if (state.clientOccupationCode !== undefined && state.clientOccupationCode !== null && state.clientOccupationCode !== '') {
    return state.clientOccupationCode;
  }
  const local = localStorage.getItem('poi_client_occupation_code');
  if (local) return local;
  const cfgCode = state.config?.client?.occupationCode;
  if (cfgCode) return String(cfgCode).trim();
  const m = state.model;
  return m?.meta?.职业代码 || m?.person?.occupationCode || '';
}

function setClientGender(genderVal) {
  const g = (genderVal === 'M' || genderVal === 'F') ? genderVal : '';
  state.clientGender = g;
  if (g) localStorage.setItem('poi_client_gender', g);
  else localStorage.removeItem('poi_client_gender');
  if (state.config && state.config.client) {
    state.config.client.gender = g;
    poiStore.save({ config: state.config, raw: state.raw || null, model: state.model || null });
  }
}

function setClientOccupation(occName, occCode) {
  const name = occName ? String(occName).trim() : '';
  const code = occCode ? String(occCode).trim().toUpperCase() : '';
  state.clientOccupation = name;
  state.clientOccupationCode = code;
  if (name) localStorage.setItem('poi_client_occupation', name);
  else localStorage.removeItem('poi_client_occupation');
  if (code) localStorage.setItem('poi_client_occupation_code', code);
  else localStorage.removeItem('poi_client_occupation_code');
  if (state.config && state.config.client) {
    state.config.client.occupation = name;
    state.config.client.occupationCode = code;
    poiStore.save({ config: state.config, raw: state.raw || null, model: state.model || null });
  }
}

window.openClientBirthdayModal = function () {
  if (typeof closeToolsDropdown === 'function') closeToolsDropdown();
  const inputEl = document.getElementById('modal-client-birthday-input');
  const ageInputEl = document.getElementById('modal-client-age-input');
  const genderEl = document.getElementById('modal-client-gender-select');
  const occEl = document.getElementById('modal-client-occupation-input');
  const occCodeEl = document.getElementById('modal-client-occupation-code');
  const bday = getClientBirthday();
  const age = getClientAge();
  const gender = getClientGender();
  const occ = getClientOccupation();
  const occCode = getClientOccupationCode();

  if (inputEl) {
    inputEl.value = bday || '';
    previewModalBirthdayAge(inputEl.value);
  }
  if (ageInputEl) {
    ageInputEl.value = age !== null ? String(age) : '';
  }
  if (genderEl) {
    genderEl.value = gender || '';
  }
  if (occEl) {
    occEl.value = occ || '';
  }
  if (occCodeEl) {
    occCodeEl.value = occCode || '';
  }
  const modal = document.getElementById('clientBirthdayModal');
  if (modal) modal.style.display = 'flex';
  setTimeout(() => inputEl?.focus(), 50);
};

window.closeClientBirthdayModal = function () {
  const modal = document.getElementById('clientBirthdayModal');
  if (modal) modal.style.display = 'none';
};

window.previewModalBirthdayAge = function (val) {
  const prevEl = document.getElementById('modal-client-birthday-preview');
  const ageInputEl = document.getElementById('modal-client-age-input');
  const v = (val || '').trim();
  if (!v) {
    if (prevEl) prevEl.innerHTML = '<span style="color:var(--gray);">暂未设置生日，图表与时间轴将仅展示年份</span>';
    return;
  }
  const curYear = new Date().getFullYear();
  const ageStr = calcAgeForYear(curYear, v);
  if (ageStr) {
    if (ageInputEl) {
      const mYear = v.match(/(\d{4})/);
      if (mYear) {
        const num = curYear - parseInt(mYear[1], 10);
        if (num >= 0 && num <= 105) ageInputEl.value = String(num);
      }
    }
    if (prevEl) prevEl.innerHTML = `当前(${curYear}年)年龄约为 <b>${ageStr}</b>，已自动匹配各年度年龄推算！`;
  } else if (prevEl) {
    prevEl.innerHTML = '<span style="color:var(--red);">未能解析年份，请输入如 1989-05-12 或 1989</span>';
  }
};

window.previewModalAgeInput = function (val) {
  const bdayEl = document.getElementById('modal-client-birthday-input');
  const prevEl = document.getElementById('modal-client-birthday-preview');
  const trimmed = String(val ?? '').trim();
  if (!trimmed) return;
  const ageNum = parseInt(trimmed, 10);
  if (!Number.isFinite(ageNum) || ageNum < 0 || ageNum > 105) return;
  const curYear = new Date().getFullYear();
  const birthYear = curYear - ageNum;
  const prevBday = bdayEl ? bdayEl.value.trim() : '';
  const mdMatch = prevBday.match(/^\d{4}(-\d{2}-\d{2})$/);
  const nextBday = mdMatch ? `${birthYear}${mdMatch[1]}` : String(birthYear);
  if (bdayEl) bdayEl.value = nextBday;
  if (prevEl) prevEl.innerHTML = `已根据 ${ageNum} 岁推算出生年份为 <b>${nextBday}</b>`;
};

window.selectClientOccupationPreset = function (argStr) {
  const parts = String(argStr || '').split('|');
  const name = (parts[0] || '').trim();
  const code = (parts[1] || '').trim();
  const occEl = document.getElementById('modal-client-occupation-input');
  const occCodeEl = document.getElementById('modal-client-occupation-code');
  if (occEl) occEl.value = name;
  if (occCodeEl) occCodeEl.value = code;
};

window.saveClientBirthdayFromModal = function () {
  const inputEl = document.getElementById('modal-client-birthday-input');
  const ageInputEl = document.getElementById('modal-client-age-input');
  const genderEl = document.getElementById('modal-client-gender-select');
  const occEl = document.getElementById('modal-client-occupation-input');
  const occCodeEl = document.getElementById('modal-client-occupation-code');

  let bdayVal = (inputEl?.value || '').trim();
  const ageRaw = (ageInputEl?.value || '').trim();
  if (!bdayVal && ageRaw) {
    const ageNum = parseInt(ageRaw, 10);
    if (Number.isFinite(ageNum) && ageNum >= 0 && ageNum <= 105) {
      bdayVal = String(new Date().getFullYear() - ageNum);
    }
  }
  if (genderEl) setClientGender(genderEl.value);
  if (occEl || occCodeEl) setClientOccupation(occEl?.value || '', occCodeEl?.value || '');
  setClientBirthday(bdayVal);
  closeClientBirthdayModal();
  if (typeof recomputePortfolioEvaluation === 'function') {
    recomputePortfolioEvaluation();
  }
};

window.promptEditClientBirthday = function () {
  openClientBirthdayModal();
};

function updateHeaderClientName() {
  updatePrivacyModeButton();
  const m = state.model;
  if (!m) return;
  const nameEl = document.getElementById('head-client-name');
  const subEl = document.getElementById('head-sub');

  const rawName = m.meta?.客户姓名 || '客户';
  const displayName = getMaskedName(rawName);
  const dateStr = m.meta?.生成日期 ? `报告日期：${m.meta.生成日期}` : '';

  if (nameEl) {
    nameEl.textContent = displayName;
  }
  if (subEl) {
    subEl.textContent = dateStr;
  }
  const bdayBtn = document.getElementById('head-birthday-btn');
  const bdayText = document.getElementById('head-birthday-text');
  if (bdayBtn && bdayText) {
    const bday = getClientBirthday();
    if (bday) {
      const age = calcAgeForYear(new Date().getFullYear(), bday);
      bdayText.textContent = age ? `${bday} (${age})` : bday;
      bdayBtn.classList.remove('is-empty');
    } else {
      bdayText.textContent = '设置生日';
      bdayBtn.classList.add('is-empty');
    }
  }
  const genderBtn = document.getElementById('head-gender-btn');
  const genderText = document.getElementById('head-gender-text');
  if (genderBtn && genderText) {
    const g = getClientGender();
    if (g === 'M' || g === 'F') {
      genderText.textContent = g === 'F' ? '女' : '男';
      genderBtn.classList.remove('is-empty');
    } else {
      genderText.textContent = '设置性别';
      genderBtn.classList.add('is-empty');
    }
  }
  const occBtn = document.getElementById('head-occupation-btn');
  const occText = document.getElementById('head-occupation-text');
  if (occBtn && occText) {
    const occ = getClientOccupation();
    const occCode = getClientOccupationCode();
    if (occ || occCode) {
      const shortOcc = occ && occ.length > 8 ? occ.slice(0, 8) + '…' : occ;
      occText.textContent = occCode && shortOcc ? `${shortOcc} (${occCode})` : (shortOcc || occCode);
      occBtn.classList.remove('is-empty');
    } else {
      occText.textContent = '设置职业';
      occBtn.classList.add('is-empty');
    }
  }
  syncHeaderAgeDisplay();
  document.title = `${displayName} 的保单检视报告`;
}

const POI_QUICK_PROPOSAL_MAP = {
  '终身寿险': { expressTab: '财富', searchHint: '传世', label: '终身寿险' },
  '养老年金': { expressTab: '财富', searchHint: '养老', label: '养老年金' },
  '教育金/年金': { expressTab: '财富', searchHint: '年金', label: '教育金/年金' },
  '意外伤害': { expressTab: '医疗意外', searchHint: '意外', label: '意外伤害' },
  '重疾/疾病': { expressTab: '保障', searchHint: '如意', label: '重疾/疾病' },
  '医疗保险': { expressTab: '医疗意外', searchHint: '医疗', label: '医疗保险' },
  '定期寿险': { expressTab: '保障', searchHint: '寿险', label: '定期寿险' },
  '身故': { expressTab: '保障', searchHint: '', label: '身故保障' },
  '疾病': { expressTab: '保障', searchHint: '如意', label: '重疾保障' },
  '生存金': { expressTab: '财富', searchHint: '年金', label: '年金/生存金' },
  '节税': { expressTab: '税优', searchHint: '养老', label: '税优规划' },
  '一般医疗': { expressTab: '医疗意外', searchHint: '医疗', label: '一般医疗' },
  '重疾医疗': { expressTab: '医疗意外', searchHint: '医疗', label: '重疾医疗' },
  '恶性肿瘤医疗': { expressTab: '医疗意外', searchHint: '医疗', label: '恶性肿瘤医疗' },
  '意外医疗': { expressTab: '医疗意外', searchHint: '意外', label: '意外医疗' },
};

let quickPickerContext = {
  planKey: '',
  planSource: 'pyramid',
  memberIdx: null,
  mode: 'config',
  anchorEl: null,
  products: [],
  allExpressProducts: [],
  filteredProducts: [],
};

function mergeExpressProductsCache(rawObj) {
  if (!rawObj || typeof rawObj !== 'object') return null;
  const next = Object.assign({}, state.expressProductsCache || {});
  let hasAny = false;
  for (const [tabName, list] of Object.entries(rawObj)) {
    if (!tabName || !Array.isArray(list) || list.length === 0) continue;
    next[tabName] = list.filter((item) => item && item.name);
    if (next[tabName].length > 0) hasAny = true;
  }
  if (!hasAny) return state.expressProductsCache || null;
  state.expressProductsCache = next;
  try {
    localStorage.setItem('ws_express_products_cache_v1', JSON.stringify(next));
  } catch (e) {
    // ignore storage errors
  }
  return next;
}

function readExpressProductsCache() {
  if (state.expressProductsCache && typeof state.expressProductsCache === 'object') {
    return state.expressProductsCache;
  }
  try {
    if (typeof window !== 'undefined' && window.__wsNativeExpressProductsCache && typeof window.__wsNativeExpressProductsCache === 'object') {
      const merged = mergeExpressProductsCache(window.__wsNativeExpressProductsCache);
      if (merged) return merged;
    }
  } catch (e) {
    // ignore
  }
  try {
    const raw = localStorage.getItem('ws_express_products_cache_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        state.expressProductsCache = parsed;
        return parsed;
      }
    }
  } catch (e) {
    // ignore
  }
  return null;
}

function refreshOpenQuickPopoverIfVisible() {
  const popover = document.getElementById('quickProductPopover');
  if (!popover || popover.style.display === 'none' || !quickPickerContext.planKey) return;
  const products = window.getQuickProposalProducts(quickPickerContext.planKey);
  quickPickerContext.products = products;
  quickPickerContext.allExpressProducts = collectAllExpressProducts();
  const searchEl = document.getElementById('quickPickerSearchInput');
  const q = searchEl ? String(searchEl.value || '').trim() : '';
  if (q) {
    window.filterQuickProposalProducts(q);
  } else {
    quickPickerContext.filteredProducts = products;
    renderQuickPickerList();
  }
}

function readFavoriteProducts() {
  if (Array.isArray(state.favoriteProducts)) {
    return state.favoriteProducts;
  }
  try {
    if (typeof window !== 'undefined' && Array.isArray(window.__wsNativeFavoriteProducts)) {
      state.favoriteProducts = window.__wsNativeFavoriteProducts.map((c) => String(c || '').trim()).filter(Boolean);
      return state.favoriteProducts;
    }
  } catch (e) {
    // ignore
  }
  try {
    const raw = localStorage.getItem('ws_favorite_products');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        state.favoriteProducts = parsed.map((c) => String(c || '').trim()).filter(Boolean);
        return state.favoriteProducts;
      }
    }
  } catch (e) {
    // ignore
  }
  return [];
}

function setFavoriteProducts(favList) {
  if (!Array.isArray(favList)) return [];
  const clean = favList.map((c) => String(c || '').trim()).filter(Boolean);
  state.favoriteProducts = clean;
  try {
    localStorage.setItem('ws_favorite_products', JSON.stringify(clean));
  } catch (e) {
    // ignore
  }
  return clean;
}

function isFavoriteExpressProduct(product, favSet) {
  if (!product || !favSet || favSet.size === 0) return false;
  const code = String(product.code || '').trim();
  const name = String(product.name || '').trim();
  return Boolean((code && favSet.has(code)) || (name && favSet.has(name)));
}

function hydrateExpressProductsCacheAsync() {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && typeof chrome.storage.local.get === 'function') {
      chrome.storage.local.get(['ws_express_products_cache_v1', 'ws_favorite_products'], (res) => {
        const cached = res && res.ws_express_products_cache_v1;
        const favs = res && res.ws_favorite_products;
        let changed = false;
        if (cached && typeof cached === 'object') {
          mergeExpressProductsCache(cached);
          changed = true;
        }
        if (Array.isArray(favs)) {
          setFavoriteProducts(favs);
          changed = true;
        }
        if (changed) refreshOpenQuickPopoverIfVisible();
      });
    }
  } catch (e) {
    // ignore extension storage errors
  }
}

function collectAllExpressProducts() {
  const cache = readExpressProductsCache();
  if (!cache || typeof cache !== 'object') return [];
  const favSet = new Set(readFavoriteProducts());
  if (favSet.size === 0) return [];
  const all = [];
  const seen = new Set();
  for (const [tabName, list] of Object.entries(cache)) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item || !item.name) continue;
      if (!isFavoriteExpressProduct(item, favSet)) continue;
      const key = `${item.code || ''}::${item.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      all.push({
        name: item.name,
        code: item.code || '',
        tag: tabName,
        expressTab: tabName,
        searchHint: item.code || item.name,
      });
    }
  }
  return all;
}

window.getQuickProposalProducts = function (planKey) {
  const rule = POI_QUICK_PROPOSAL_MAP[planKey] || { expressTab: '保障', searchHint: '', label: planKey || '产品计划书' };
  const allFavs = collectAllExpressProducts();
  if (allFavs.length === 0) return [];

  const hint = String(rule.searchHint || '').toLowerCase();
  const preferredTab = String(rule.expressTab || '');

  const sameTab = allFavs.filter((p) => !preferredTab || String(p.expressTab || '').includes(preferredTab));
  if (sameTab.length > 0) {
    if (!hint) return sameTab;
    const hintMatched = [];
    const restInTab = [];
    for (const p of sameTab) {
      const hay = `${p.name || ''} ${p.code || ''}`.toLowerCase();
      if (hay.includes(hint)) hintMatched.push(p);
      else restInTab.push(p);
    }
    return hintMatched.concat(restInTab);
  }

  if (hint) {
    const crossMatched = allFavs.filter((p) => `${p.name || ''} ${p.code || ''}`.toLowerCase().includes(hint));
    if (crossMatched.length > 0) return crossMatched;
  }

  return allFavs;
};

function positionQuickPopover(popover, anchorEl) {
  if (!popover || !popover.style) return;
  const vw = typeof window !== 'undefined' ? (window.innerWidth || 1024) : 1024;
  const vh = typeof window !== 'undefined' ? (window.innerHeight || 768) : 768;
  const popWidth = Math.min(340, vw - 24);
  const maxPopHeight = 410;

  if (!anchorEl || typeof anchorEl.getBoundingClientRect !== 'function') {
    popover.style.left = Math.max(12, Math.round((vw - popWidth) / 2)) + 'px';
    popover.style.top = Math.max(12, Math.round((vh - Math.min(maxPopHeight, vh - 24)) / 2)) + 'px';
    return;
  }

  const rect = anchorEl.getBoundingClientRect();
  let left = rect.left;
  if (left + popWidth > vw - 12) {
    left = rect.right - popWidth;
  }
  left = Math.max(12, Math.min(left, vw - popWidth - 12));

  const spaceBelow = vh - rect.bottom - 12;
  const spaceAbove = rect.top - 12;
  let top = rect.bottom + 6;
  if (spaceBelow < 240 && spaceAbove > spaceBelow) {
    const estimatedHeight = Math.min(popover.offsetHeight || 340, maxPopHeight);
    top = Math.max(12, rect.top - estimatedHeight - 6);
  } else {
    top = Math.max(12, Math.min(top, vh - 180));
  }

  popover.style.left = Math.round(left) + 'px';
  popover.style.top = Math.round(top) + 'px';
}

function renderQuickPickerList() {
  const listEl = document.getElementById('quickPickerList');
  const searchWrap = document.getElementById('quickPopoverSearchWrap');
  if (!listEl) return;

  const hasRawCache = Boolean(readExpressProductsCache());
  const favCount = readFavoriteProducts().length;
  const hasAnyCache = (quickPickerContext.allExpressProducts || []).length > 0;
  if (searchWrap && searchWrap.style) {
    searchWrap.style.display = hasAnyCache ? '' : 'none';
  }

  const items = quickPickerContext.filteredProducts || [];
  if (!hasRawCache) {
    listEl.innerHTML = `<div class="quick-popover-empty">暂未同步产品直通车在售清单<br>点击下方按钮前往「产品直通车」浏览并收藏产品后，将自动同步到此处</div>`;
    return;
  }
  if (favCount === 0 || !hasAnyCache) {
    listEl.innerHTML = `<div class="quick-popover-empty">仅展示已收藏产品<br>暂未收藏任何产品，请点击下方前往「产品直通车」点击 ☆ 收藏常用产品</div>`;
    return;
  }
  if (items.length === 0) {
    listEl.innerHTML = `<div class="quick-popover-empty">未在已收藏产品中找到匹配项，可清空关键词或前往产品直通车收藏更多</div>`;
    return;
  }
  listEl.innerHTML = items.map((p, idx) => `
    <button type="button" class="quick-popover-item" role="menuitem" data-poi-click="selectQuickProposalProduct" data-idx="${idx}">
      <div class="quick-popover-item-main">
        <span class="quick-popover-item-name">${esc(p.name)}</span>
        <div class="quick-popover-item-meta">
          ${p.tag ? `<span class="quick-popover-item-badge">${esc(p.tag)}</span>` : ''}
          ${p.code ? `<span>代码: ${esc(p.code)}</span>` : ''}
        </div>
      </div>
      <span class="quick-popover-item-arrow">→</span>
    </button>
  `).join('');
}

window.openQuickProposalPicker = function (planKey, planSource = 'pyramid', memberIdx = null, mode = 'config', anchorEl = null) {
  const popover = document.getElementById('quickProductPopover');
  if (popover && popover.style && popover.style.display !== 'none' && anchorEl && quickPickerContext.anchorEl === anchorEl) {
    window.closeQuickProposalPicker();
    return;
  }

  hydrateExpressProductsCacheAsync();
  const allExpressProducts = collectAllExpressProducts();
  const products = window.getQuickProposalProducts(planKey);
  quickPickerContext = {
    planKey,
    planSource,
    memberIdx,
    mode: mode === 'supplement' ? 'supplement' : 'config',
    anchorEl: anchorEl || null,
    products,
    allExpressProducts,
    filteredProducts: products,
  };

  if (!popover) {
    return window.quickCreateProposalFromCard(planKey, planSource, memberIdx, products[0] || null);
  }

  const rule = POI_QUICK_PROPOSAL_MAP[planKey] || { label: planKey || '保障方案', expressTab: '保障' };
  const titleEl = document.getElementById('quickPickerTitle');
  const clientBarEl = document.getElementById('quickPickerClientBar');
  const searchEl = document.getElementById('quickPickerSearchInput');
  const previewPayload = window.buildQuickProposalPayload(planKey, planSource, memberIdx);

  if (titleEl) {
    titleEl.textContent = `${quickPickerContext.mode === 'supplement' ? '⚡ 补充' : '＋ 配置'} · ${rule.label}`;
  }
  if (clientBarEl) {
    const c = previewPayload.client || {};
    const nameStr = c.name || '当前客户';
    const hasAge = c.age !== null && c.age !== undefined;
    const ageStr = hasAge ? `${c.age} 岁` : '未设年龄';
    const genderStr = c.gender === 'F' ? '女' : (c.gender === 'M' ? '男' : '');
    const occStr = c.occupationCode || '';
    const metaParts = [genderStr, ageStr, occStr].filter(Boolean);
    const clientSummary = `${esc(nameStr)}（${esc(metaParts.join(' · '))}）`;
    const fillHint = hasAge ? `自动填表 · ${esc(occStr || 'AA1')} · 本人` : `直通车：${esc(rule.expressTab)}`;
    clientBarEl.innerHTML = `<span>👤 ${clientSummary}</span><span style="color:var(--primary);font-weight:700;">${fillHint}</span>`;
  }
  if (searchEl) searchEl.value = '';
  renderQuickPickerList();
  popover.style.display = 'flex';
  positionQuickPopover(popover, anchorEl);
};

window.filterQuickProposalProducts = function (query) {
  const q = String(query || '').trim().toLowerCase();
  const pool = q ? (quickPickerContext.allExpressProducts || quickPickerContext.products || []) : (quickPickerContext.products || []);
  quickPickerContext.filteredProducts = !q
    ? pool
    : pool.filter((p) => `${p.name || ''} ${p.code || ''} ${p.tag || ''}`.toLowerCase().includes(q));
  renderQuickPickerList();
};

window.selectQuickProposalProduct = function (idx) {
  const items = quickPickerContext.filteredProducts || [];
  const selected = items[Number(idx)] || null;
  window.closeQuickProposalPicker();
  return window.quickCreateProposalFromCard(
    quickPickerContext.planKey,
    quickPickerContext.planSource,
    quickPickerContext.memberIdx,
    selected
  );
};

window.launchAllExpressProducts = function () {
  window.closeQuickProposalPicker();
  return window.quickCreateProposalFromCard(
    quickPickerContext.planKey,
    quickPickerContext.planSource,
    quickPickerContext.memberIdx,
    null
  );
};

window.closeQuickProposalPicker = function () {
  const popover = document.getElementById('quickProductPopover');
  if (popover) popover.style.display = 'none';
  quickPickerContext.anchorEl = null;
};

window.buildQuickProposalPayload = function (planKey, planSource = 'dim', memberIdx = null, selectedProduct = null) {
  const m = state.model;
  let targetModel = m;
  let memberName = '';
  if (m && m.is_family && Array.isArray(m.family_members) && memberIdx !== null && memberIdx !== undefined && memberIdx !== '') {
    const idxNum = Number(memberIdx);
    if (Number.isFinite(idxNum) && m.members_models && m.members_models[idxNum]) {
      targetModel = m.members_models[idxNum];
      memberName = m.family_members[idxNum]?.name || '';
    }
  }

  const rawName = memberName || targetModel?.meta?.客户姓名 || targetModel?.person?.name || m?.meta?.客户姓名 || '';
  const cleanName = (rawName && rawName !== '本人' && rawName !== '客户') ? String(rawName).trim() : '';

  const targetBday = targetModel?.meta?.出生日期 || targetModel?.meta?.客户生日 || targetModel?.person?.birthday || targetModel?.person?.出生日期 || '';
  let resolvedBday = targetBday || getClientBirthday() || '';
  let resolvedAge = getClientAge();

  const memberAgeRaw = targetModel?.meta?.当前年龄 ?? targetModel?.meta?.客户年龄 ?? targetModel?.person?.age ?? targetModel?.person?.年龄;
  if (memberAgeRaw !== undefined && memberAgeRaw !== null && memberAgeRaw !== '') {
    const parsedMemAge = parseInt(memberAgeRaw, 10);
    if (Number.isFinite(parsedMemAge) && parsedMemAge >= 0 && parsedMemAge <= 105) {
      resolvedAge = parsedMemAge;
    }
  } else if (targetBday) {
    const ym = String(targetBday).match(/(\d{4})/);
    if (ym) {
      const memAge = new Date().getFullYear() - parseInt(ym[1], 10);
      if (memAge >= 0 && memAge <= 105) resolvedAge = memAge;
    }
  }

  const isSelfTarget = !m?.is_family || memberIdx === null || memberIdx === undefined || memberIdx === '';
  const rawGender = targetModel?.meta?.性别 || targetModel?.person?.gender || m?.meta?.性别 || '';
  let gender = '';
  if (rawGender === '女' || rawGender === 'F' || rawGender === 'female') gender = 'F';
  else if (rawGender === '男' || rawGender === 'M' || rawGender === 'male') gender = 'M';
  if (isSelfTarget) {
    const customGender = getClientGender();
    if (customGender === 'M' || customGender === 'F') gender = customGender;
  }

  const occupation = (isSelfTarget ? getClientOccupation() : '') || targetModel?.meta?.职业 || targetModel?.person?.occupation || '企业内勤人员(不从事危险工作)';
  const occupationCode = (isSelfTarget ? getClientOccupationCode() : '') || targetModel?.meta?.职业代码 || targetModel?.person?.occupationCode || 'AA1';

  const rule = POI_QUICK_PROPOSAL_MAP[planKey] || { expressTab: '保障', searchHint: '', label: planKey || '产品计划书' };
  const prod = selectedProduct && typeof selectedProduct === 'object' ? selectedProduct : null;
  return {
    type: 'ws_poi_quick_proposal',
    version: 1,
    timestamp: Date.now(),
    source: planSource || 'dim',
    planKey: String(planKey || ''),
    planLabel: prod?.name || rule.label,
    productName: prod?.name || '',
    productCode: prod?.code || '',
    expressTab: prod?.expressTab || rule.expressTab,
    searchHint: prod ? (prod.searchHint || prod.code || prod.name || rule.searchHint) : rule.searchHint,
    client: {
      name: cleanName,
      age: resolvedAge,
      birthday: resolvedBday,
      gender,
      occupation,
      occupationCode,
    },
  };
};

window.quickCreateProposalFromCard = function (planKey, planSource = 'dim', memberIdx = null, selectedProduct = null) {
  const payload = window.buildQuickProposalPayload(planKey, planSource, memberIdx, selectedProduct);
  try {
    localStorage.setItem('ws_poi_quick_proposal', JSON.stringify(payload));
  } catch (e) {
    // Ignore storage errors
  }
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ ws_poi_quick_proposal: payload });
    }
  } catch (e) {
    // Ignore extension storage errors
  }

  const isEmbedded = typeof window !== 'undefined' && window.parent && window.parent !== window;
  if (isEmbedded) {
    try {
      window.parent.postMessage(payload, '*');
      return payload;
    } catch (e) {
      // Fallback to standalone open below
    }
  }

  try {
    if (typeof window !== 'undefined' && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.wsQuickProposal) {
      window.webkit.messageHandlers.wsQuickProposal.postMessage(payload);
      return payload;
    }
  } catch (e) {
    // Fallback to standalone open below
  }

  const expressUrl = 'https://m.aia.com.cn/NewSIS/SIS/web/productModem/productModemIndex.html';
  try {
    window.open?.(expressUrl, '_blank');
  } catch (e) {
    // Ignore popup blocked errors
  }
  return payload;
};

function renderAll() {
  const m = state.model;
  if (!m) return;
  updateHeaderClientName();

  // 重新渲染当前 Tab
  if (TAB_RENDERERS[state.activeTab]) {
    TAB_RENDERERS[state.activeTab]();
  }
}

/* ---------- 绑定 Tab 按钮 ---------- */
document.querySelectorAll('#nav button').forEach(b => b.addEventListener('click', () => {
  switchTab(b.dataset.t);
}));

/* ---------- 全局卡片/模块折叠收起交互 ---------- */
window.toggleBlockCollapse = function (blockId, btnEl) {
  const block = document.getElementById(blockId);
  if (!block) return;
  const isCurrentlyHidden = block.style.display === 'none';
  const willBeHidden = !isCurrentlyHidden;
  block.style.display = willBeHidden ? 'none' : '';

  // 联动所在的 card 元素添加/移除 card-collapsed 类名，保证折叠后上下 padding 严格对称
  const cardEl = block.closest('.card');
  if (cardEl) {
    if (willBeHidden) {
      cardEl.classList.add('card-collapsed');
    } else {
      cardEl.classList.remove('card-collapsed');
    }
  }

  // 更新 icon 状态
  const icon = btnEl ? (btnEl.querySelector('.collapse-icon') || btnEl) : null;
  if (icon) {
    icon.innerHTML = willBeHidden ? '▸' : '▾';
    if (btnEl.tagName === 'BUTTON') {
      btnEl.setAttribute('title', willBeHidden ? '展开' : '收起');
    }
  }

  // 触发 ECharts 图表自适应
  if (!willBeHidden) {
    setTimeout(() => {
      Object.values(state.charts || {}).forEach(chart => {
        try { chart.resize(); } catch { }
      });
    }, 50);
  }
};

/* ---------- 保单构成图表（保司解析模块） ---------- */
function renderStructureChart() {
  const m = state.model;
  if (!m) return;
  const { allDedup } = getModelPolicyBuckets(m);
  renderCompanyStructureView(allDedup, m);
}

const PYRAMID_CATEGORY_META = [
  { key: '终身寿险', value: '终身寿险', label: '🏛️ 终身寿险', defaultCat: '人寿-终身寿险', defDim: '身故' },
  { key: '养老年金', value: '养老年金', label: '⏳ 养老年金', defaultCat: '年金-养老年金', defDim: '生存金' },
  { key: '教育金/年金', value: '教育金/年金', label: '🎓 教育金/年金', defaultCat: '年金-年金保险', defDim: '生存金' },
  { key: '意外伤害', value: '意外伤害', label: '⚡ 意外伤害', defaultCat: '意外伤害保险', defDim: '身故' },
  { key: '重疾/疾病', value: '重疾/疾病', label: '🛡️ 重疾/疾病', defaultCat: '健康-疾病保险', defDim: '疾病' },
  { key: '医疗保险', value: '医疗保险', label: '🏥 医疗保险', defaultCat: '健康-医疗保险', defDim: '医疗' },
  { key: '定期寿险', value: '定期寿险', label: '☂️ 定期寿险', defaultCat: '人寿-定期寿险', defDim: '身故' },
];
const VALID_PYRAMID_CATS = new Set(PYRAMID_CATEGORY_META.map(c => c.key));

// 统一金字塔保障维度互斥分类（供保障维度金字塔与点击详情弹窗共用）
function classifyPyramidCategory(p) {
  if (p?.pyramid_category && VALID_PYRAMID_CATS.has(p.pyramid_category)) {
    return p.pyramid_category;
  }
  const cat = p.险种类别 || '';
  const name = p.保险条款名称 || p.条款名称 || '';

  if (cat.includes('终身寿险') || (name.includes('终身寿险') && !name.includes('定期') && !name.includes('重疾'))) {
    return '终身寿险';
  }
  if (name.includes('养老') || (cat.includes('年金') && name.includes('养老'))) {
    return '养老年金';
  }
  if (cat.includes('年金') || cat.includes('教育') || name.includes('年金') || name.includes('教育')) {
    return '教育金/年金';
  }
  if (cat.includes('意外') || name.includes('意外')) {
    return '意外伤害';
  }
  if (cat.includes('疾病') || name.includes('重疾') || name.includes('疾病') || name.includes('康健') || name.includes('健康源')) {
    return '重疾/疾病';
  }
  if (cat.includes('医疗') || name.includes('医疗') || name.includes('津贴') || cat.includes('护理') || name.includes('护理')) {
    return '医疗保险';
  }
  if (cat.includes('定期寿险') || name.includes('定期寿险') || name.includes('大麦')) {
    return '定期寿险';
  }
  return '重疾/疾病';
}

function generatePyramidHtml(allPolicies, memberIdx = null, ownerName = '') {
  // 1. 顶层：传承保障 (终身寿险)
  // 2. 中层：生存保障 (养老年金 / 教育金年金)
  // 3. 底层：风险保障 (意外伤害 / 重疾疾病 / 医疗保险 / 定期寿险)
  // 保障概览中只算主险，且统一去重
  const mainPolicies = dedupPolicies(allPolicies, ownerName).filter(p => !isRiderPolicy(p));

  const categories = {
    // 顶层
    '终身寿险': { tier: 'top', icon: '🏛️', desc: '身故传承 / 资产隔离', policies: [] },
    // 中层
    '养老年金': { tier: 'mid', icon: '⏳', desc: '确定现金流 / 终身领', policies: [] },
    '教育金/年金': { tier: 'mid', icon: '🎓', desc: '定期储备 / 专款专用', policies: [] },
    // 底层
    '意外伤害': { tier: 'bottom', icon: '⚡', desc: '意外身故 / 伤残津贴', policies: [] },
    '重疾/疾病': { tier: 'bottom', icon: '🛡️', desc: '大病补偿 / 收入损失', policies: [] },
    '医疗保险': { tier: 'bottom', icon: '🏥', desc: '住院报销 / 医疗补偿', policies: [] },
    '定期寿险': { tier: 'bottom', icon: '☂️', desc: '家庭责任 / 早亡防御', policies: [] },
  };

  mainPolicies.forEach(p => {
    const targetKey = classifyPyramidCategory(p);
    if (categories[targetKey]) {
      categories[targetKey].policies.push(p);
    }
  });

  const memberAttr = (memberIdx !== null && memberIdx !== undefined) ? ` data-idx="${memberIdx}"` : '';

  const renderBox = (key) => {
    const item = categories[key];
    const count = item.policies.length;
    const isActive = count > 0;

    const boxColor = getCategoryColor(key);
    const activeBorder = isActive ? `border-color:${boxColor};` : "";
    const activeBg = isActive ? `background:${hexToRgba(boxColor, 0.05)};` : "";

    const listHtml = count > 0 ? `
      <div class="cat-policies-list">
        ${item.policies.map(p => {
          const isTax = !!(p.is_tax_advantaged || (p.covered_dims || []).includes('节税'));
          return `
          <div class="policy-row-item">
            <span class="company-highlight">${esc(p.公司)}</span>
            <span class="policy-name-text" title="${esc(p.保险条款名称)}">${esc(p.保险条款名称)}</span>
            ${isTax ? '<span class="pyr-tax-badge" title="已标记为节税保单">节税</span>' : ''}
          </div>
        `;
        }).join("")}
      </div>
    ` : `<div class="cat-empty-tip">暂无配置</div>`;

    const numColor = isActive ? boxColor : "#94A3B8";
    const numOpacity = isActive ? "0.14" : "0.06";

    return `
      <div class="pyr-box ${isActive ? 'active' : 'missing'}" style="${activeBorder}${activeBg}" data-poi-click="openPolicyDetailModal" data-arg="${key}"${memberAttr}>
        <div class="pyr-box-bg-count" style="color:${numColor};opacity:${numOpacity};">${count}</div>
        <div class="box-header">
          <div class="cat-name">${item.icon} ${key}</div>
          <button type="button" class="quick-plan-btn ${isActive ? 'is-supplement' : 'is-config'} no-export" data-poi-click="openQuickProposalPicker" data-stop="1" data-plan-source="pyramid" data-plan-mode="${isActive ? 'supplement' : 'config'}" data-arg="${esc(key)}"${memberAttr} title="${isActive ? `选择产品补充 ${esc(key)} 保障` : `选择产品配置 ${esc(key)} 保障`}">${isActive ? '⚡ 补充' : '＋ 配置'}</button>
        </div>
        ${listHtml}
      </div>
    `;
  };

  return `
    <div class="pyramid-wrapper">
      <!-- 第一行：传承保障 -->
      <div class="pyramid-row">
        <div class="pyramid-row-header">🏛️ 传承保障</div>
        <div class="pyramid-row-grid-1">
          ${renderBox('终身寿险')}
        </div>
      </div>

      <!-- 第二行：生存保障 -->
      <div class="pyramid-row">
        <div class="pyramid-row-header">⏳ 生存保障</div>
        <div class="pyramid-row-grid-2">
          ${renderBox('养老年金')}
          ${renderBox('教育金/年金')}
        </div>
      </div>

      <!-- 第三行：风险保障 -->
      <div class="pyramid-row">
        <div class="pyramid-row-header">🛡️ 风险保障</div>
        <div class="pyramid-row-grid-4">
          ${renderBox('意外伤害')}
          ${renderBox('重疾/疾病')}
          ${renderBox('医疗保险')}
          ${renderBox('定期寿险')}
        </div>
      </div>
    </div>
  `;
}

/* ---------- 保司 Brand Logo 徽标渲染 ---------- */
function getInsurerLogoHtml(name) {
  const s = String(name || '');
  const brandLogos = {
    '中信保诚': { bg: '#C8102E', text: '中信', color: '#FFFFFF' },
    '信诚': { bg: '#C8102E', text: '中信', color: '#FFFFFF' },
    '友邦': { bg: '#D31145', text: 'AIA', color: '#FFFFFF' },
    '太平洋': { bg: '#004098', text: 'CPIC', color: '#FFFFFF' },
    '太保': { bg: '#004098', text: 'CPIC', color: '#FFFFFF' },
    '中国人寿': { bg: '#00805A', text: '国寿', color: '#FFFFFF' },
    '国寿': { bg: '#00805A', text: '国寿', color: '#FFFFFF' },
    '平安': { bg: '#EA5404', text: '平安', color: '#FFFFFF' },
    '中意': { bg: '#C8102E', text: '中意', color: '#FFFFFF' },
    '中英': { bg: '#004F9F', text: '中英', color: '#FFFFFF' },
    '安盛': { bg: '#00008F', text: 'AXA', color: '#FFFFFF' },
    '同方': { bg: '#0B2341', text: '同方', color: '#00D2FF' },
    '华贵': { bg: '#6B21A8', text: '华贵', color: '#FFFFFF' },
    '中荷': { bg: '#FF6200', text: '中荷', color: '#FFFFFF' },
    '中汇': { bg: '#1E3A8A', text: '中汇', color: '#FFD700' },
    '泰康': { bg: '#008B45', text: '泰康', color: '#FFFFFF' },
    '新华': { bg: '#005BAC', text: '新华', color: '#FFFFFF' },
    '阳光': { bg: '#F59E0B', text: '阳光', color: '#FFFFFF' },
    '富德': { bg: '#991B1B', text: '富德', color: '#FFFFFF' },
    '人保': { bg: '#E60012', text: 'PICC', color: '#FFFFFF' },
    '中邮': { bg: '#007A3D', text: '中邮', color: '#FFFFFF' },
    '太平': { bg: '#003366', text: '太平', color: '#FFFFFF' },
    '招商': { bg: '#0072CE', text: '招商', color: '#FFFFFF' },
    '长城': { bg: '#B45309', text: '长城', color: '#FFFFFF' },
    '众安': { bg: '#0284C7', text: '众安', color: '#FFFFFF' },
    '紫金': { bg: '#5B147D', text: '紫金', color: '#FFD700' },
    '国富': { bg: '#0055A5', text: '国富', color: '#FFFFFF' },
    '美亚': { bg: '#002B49', text: 'AIG', color: '#00A3E0' },
    'AIG': { bg: '#002B49', text: 'AIG', color: '#00A3E0' },
    '安盛天平': { bg: '#00008F', text: 'AXA', color: '#FFFFFF' },
    '天平': { bg: '#00008F', text: 'AXA', color: '#FFFFFF' },
  };

  let found = null;
  for (const [k, v] of Object.entries(brandLogos)) {
    if (s.includes(k)) {
      found = v;
      break;
    }
  }
  if (!found) {
    const txt = s.slice(0, 2) || '保司';
    found = { bg: '#8A0A2E', text: txt, color: '#FFFFFF' };
  }

  return `
    <span class="company-brand-logo" style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:6px;background:${found.bg};color:${found.color};font-size:${found.text.length > 2 ? '10px' : '11.5px'};font-weight:900;letter-spacing:-0.2px;box-shadow:0 2px 5px rgba(0,0,0,0.12);flex-shrink:0;user-select:none;margin-right:6px;">
      ${esc(found.text)}
    </span>
  `;
}

/* ---------- 保司资本背景属性标签 (国资/外资/合资/民营) ---------- */
function getCapitalTypeBadgeHtml(info, name) {
  const cap = info?.capital_type || (() => {
    const s = String(name || '');
    const n = String(info?.note || '');
    const c = String(info?.category || '');
    if (c.includes('外资独资') || n.includes('外资独资') || s.includes('友邦') || s.includes('汇丰') || s.includes('安联') || s.includes('美亚') || s.includes('AIG') || s.includes('安盛天平')) return '外资独资';
    if (c.includes('合资') || n.includes('合资') || n.includes('外资') || s.includes('中信保诚') || s.includes('信诚') || s.includes('中意') || s.includes('中英') || s.includes('同方') || s.includes('中荷') || s.includes('工银安盛') || s.includes('建信') || s.includes('交银') || s.includes('招商信诺') || s.includes('中宏') || s.includes('恒安标准') || s.includes('德华安顾') || s.includes('光大永明') || s.includes('农银人寿') || s.includes('中邮人寿') || s.includes('复星保德信')) return '中外合资';
    if (n.includes('央企') || n.includes('财政部') || n.includes('汇金') || s.includes('中国人寿') || s.includes('人保') || s.includes('太平') || s.includes('新华') || s.includes('中汇') || s.includes('瑞众') || s.includes('太保') || s.includes('太平洋')) return '央企国资';
    if (n.includes('国资') || n.includes('财政厅') || n.includes('省属') || n.includes('市属') || s.includes('紫金') || s.includes('国富') || s.includes('长城') || s.includes('横琴') || s.includes('海港') || s.includes('华贵') || s.includes('信泰') || s.includes('东吴') || s.includes('国联') || s.includes('利安') || s.includes('财信吉祥') || s.includes('三峡人寿') || s.includes('北京人寿')) return '地方国资';
    if (c.includes('相互') || s.includes('信美')) return '相互保险';
    return '民营资本';
  })();

  const clsMap = {
    '央企国资': 'tag-cap-central',
    '地方国资': 'tag-cap-local',
    '外资独资': 'tag-cap-foreign',
    '中外合资': 'tag-cap-jv',
    '民营资本': 'tag-cap-private',
    '相互保险': 'tag-cap-mutual',
  };

  const iconMap = {
    '央企国资': '🏛️',
    '地方国资': '🏛️',
    '外资独资': '🌐',
    '中外合资': '🤝',
    '民营资本': '🏢',
    '相互保险': '🛡️',
  };

  const cls = clsMap[cap] || 'tag-cap-private';
  const icon = iconMap[cap] || '🏢';

  return `<span class="tag-cap ${cls}" title="保司资本性质: ${esc(cap)}">${icon} ${esc(cap)}</span>`;
}

/* ---------- 评级字母提取辅助函数（仅保留纯粹最新评级如 AAA / AA / A / BBB / BB / B / C / D） ---------- */
function extractRatingLetter(r) {
  if (!r) return '—';
  const str = String(r).trim();
  const m = str.match(/^([A-D]+)/i) || str.match(/([A-D]{1,4})/i);
  if (m) return m[1].toUpperCase();
  if (str.includes('豁免') || str.includes('承接') || str.includes('特别') || str.includes('过渡')) return '豁免';
  return '—';
}

/* ---------- 保司聚合卡片整体折叠/展开（直接点击头部切换，无额外按钮） ---------- */
window.toggleCompanyCard = function (idx) {
  const el = document.getElementById(`comp-body-${idx}`);
  const card = document.getElementById(`comp-card-${idx}`);
  if (!el) return;
  const isHidden = el.style.display === 'none';
  el.style.display = isHidden ? 'block' : 'none';
  if (card) {
    if (isHidden) {
      card.classList.remove('comp-card-collapsed');
    } else {
      card.classList.add('comp-card-collapsed');
    }
  }
};

/* ---------- 保单构成 · 保司聚合视图渲染 ---------- */
function formatCompactSolvency(rawStr) {
  const s = String(rawStr || '').trim();
  if (!s || s === '—' || s === '-') return { value: '—', period: '', full: '' };
  const parts = s.split(/[；;]+/).map(x => x.trim()).filter(Boolean);
  let best = null;
  let bestScore = -1;
  for (const part of parts) {
    const pctMatch = part.match(/(\d+(?:\.\d+)?%)/);
    if (!pctMatch) continue;
    const periodMatch = part.match(/(20\d{2})\s*(?:Q([1-4])|年([一二三四])季度|年末|Q4)?/i);
    let score = 0;
    let period = '';
    if (periodMatch) {
      const yr = parseInt(periodMatch[1], 10);
      let q = 0;
      if (periodMatch[2]) {
        q = parseInt(periodMatch[2], 10);
        period = `${yr}Q${q}`;
      } else if (periodMatch[3]) {
        const qMap = { '一': 1, '二': 2, '三': 3, '四': 4 };
        q = qMap[periodMatch[3]] || 0;
        period = q ? `${yr}Q${q}` : `${yr}`;
      } else if (/年末/.test(part)) {
        q = 4;
        period = `${yr}Q4`;
      } else {
        period = `${yr}`;
      }
      score = yr * 10 + q;
    }
    if (score >= bestScore) {
      bestScore = score;
      best = { value: pctMatch[1], period, full: s };
    }
  }
  if (best) return best;
  if (/过渡期|豁免|监管/.test(s)) return { value: '过渡期', period: '', full: s };
  return { value: s.length > 10 ? `${s.slice(0, 10)}…` : s, period: '', full: s };
}

function renderCompanyStructureView(allPolicies, m) {
  const compView = document.getElementById('company-structure-view');
  if (!compView) return;

  const catalog = m.company_catalog || {};
  const companyGroups = {};

  const inferCompFromTerm = (name) => {
    const s = String(name || '');
    if (s.includes('中信保诚') || s.includes('信诚')) return '中信保诚人寿';
    if (s.includes('友邦')) return '友邦人寿';
    if (s.includes('中意')) return '中意人寿';
    if (s.includes('中英')) return '中英人寿';
    if (s.includes('工银安盛')) return '工银安盛人寿';
    if (s.includes('安盛') || s.includes('馨选')) return '安盛天平';
    if (s.includes('太保') || s.includes('太平洋') || s.includes('财富管家') || s.includes('岁优保') || s.includes('守护安康') || s.includes('金佑人生') || s.includes('爱无忧')) return '太平洋人寿';
    if (s.includes('国寿') || s.includes('中国人寿')) return '中国人寿';
    if (s.includes('平安')) return '平安人寿';
    if (s.includes('同方全球') || s.includes('康健一生')) return '同方全球人寿';
    if (s.includes('华贵') || s.includes('大麦')) return '华贵人寿';
    if (s.includes('中荷') || s.includes('岁岁享')) return '中荷人寿';
    if (s.includes('中汇') || s.includes('天安人寿')) return '中汇人寿';
    if (s.includes('泰康')) return '泰康人寿';
    if (s.includes('新华')) return '新华人寿';
    if (s.includes('阳光')) return '阳光人寿';
    if (s.includes('富德生命') || s.includes('生命人寿')) return '富德生命人寿';
    if (s.includes('太平') && !s.includes('安盛天平') && !s.includes('太平洋')) return '太平人寿';
    if (s.includes('人保')) return '中国人保';
    if (s.includes('中邮')) return '中邮人寿';
    if (s.includes('国富')) return '国富人寿';
    if (s.includes('美亚') || s.includes('AIG') || s.includes('万国游踪')) return '美亚保险';
    if (s.includes('百年')) return '百年人寿';
    if (s.includes('招商信诺')) return '招商信诺';
    if (s.includes('长城')) return '长城人寿';
    if (s.includes('众安')) return '众安保险';
    if (s.includes('紫金')) return '紫金保险';
    return '';
  };

  allPolicies.forEach(p => {
    let compName = cleanCompanyName(p.公司 || '');
    if (!compName || compName === '在案保司' || compName === '其他保司') {
      compName = cleanCompanyName(p.详情?.公司 || '') || inferCompFromTerm(p.保险条款名称) || inferCompFromTerm(p.parent_main_name) || '';
      if (!compName && p.company_info?.short) {
        compName = p.company_info.short;
      }
      if (!compName) compName = '综合承保保司';
      p.公司 = compName;
    }

    let info = p.company_info || catalog[compName] || null;
    if (!info && compName.length >= 2) {
      const sortedCatalog = Object.entries(catalog).sort((a, b) => b[0].length - a[0].length);
      const entry = sortedCatalog.find(([k, v]) => {
        const kShort = (v.short || k).replace(/(?:人寿|寿险|财险|产险|保险)$/, '');
        return k === compName || v.short === compName || (kShort.length >= 2 && compName.includes(kShort)) || (compName.length >= 2 && k.includes(compName));
      });
      if (entry) info = entry[1];
    }

    const groupKey = (info && info.short) ? info.short : compName;
    if (!companyGroups[groupKey]) {
      companyGroups[groupKey] = {
        name: groupKey,
        info: info || {},
        policies: [],
        main_count: 0,   // 仅主险计入件数
        personal_count: 0,
        group_count: 0,
        applicant_count: 0,
      };
    }
    companyGroups[groupKey].policies.push(p);
    const isRider = isRiderPolicy(p);
    if (!isRider) {
      companyGroups[groupKey].main_count++;
      if (p.role === 'applicant' || p.客户角色 === '投保人' || isFamilyInsuredPolicy(p)) companyGroups[groupKey].applicant_count++;
      else if (p.团个 === '团体') companyGroups[groupKey].group_count++;
      else companyGroups[groupKey].personal_count++;
    }
  });

  const list = Object.values(companyGroups);
  if (list.length === 0) {
    compView.innerHTML = `<div class="cat-empty-tip" style="padding:24px;text-align:center;">暂无在案保司产品数据</div>`;
    return;
  }

  // 排序：按保单数量降序
  list.sort((a, b) => b.policies.length - a.policies.length);

  compView.innerHTML = `
    <div class="company-struct-list">
      ${list.map((cg, idx) => {
    const info = cg.info;
    const shortName = info.short || cg.name;
    const fullName = info.full_name || '';
    const hq = info.hq || '中国';
    const rating = info.rating || '—';
    const ratingLetter = extractRatingLetter(rating);
    const core = info.core_solvency || '—';
    const comp = info.comp_solvency || '—';
    const coreCompact = formatCompactSolvency(core);
    const compCompact = formatCompactSolvency(comp);
    const solvencyPeriod = coreCompact.period || compCompact.period || '';
    const regCap = info.reg_capital ? `${info.reg_capital}亿` : '—';
    const dividend = info.dividend_ratio || '官方披露分红水平稳定';
    const note = info.note || '';

    // 风险评级配色：A类绿色，B类琥珀黄色，C/D类红色，其他灰色
    let ratingCls = 'rating-green';
    let tagCls = 'tag-ok';
    const rUpper = String(ratingLetter).toUpperCase();
    if (rUpper.startsWith('A')) {
      ratingCls = 'rating-green';
      tagCls = 'tag-ok';
    } else if (rUpper.startsWith('B')) {
      ratingCls = 'rating-amber';
      tagCls = 'tag-warn';
    } else if (rUpper.startsWith('C') || rUpper.startsWith('D')) {
      ratingCls = 'rating-red';
      tagCls = 'tag-bad';
    } else {
      ratingCls = 'rating-gray';
      tagCls = 'tag-mid';
    }

    // 险种类别分布统计
    const catMap = {};
    cg.policies.forEach(p => {
      const cat = p.险种类别 || '其他险种';
      catMap[cat] = (catMap[cat] || 0) + 1;
    });

    const countsDesc = [
      cg.personal_count > 0 ? `个人 ${cg.personal_count}` : '',
      cg.group_count > 0 ? `团体 ${cg.group_count}` : '',
      cg.applicant_count > 0 ? `家人 ${cg.applicant_count}` : '',
    ].filter(Boolean).join(' · ') || `${cg.policies.length} 份`;

    return `
          <div class="company-struct-card" id="comp-card-${idx}">
            <!-- 仅显示评级字母的半透明大字风险评级水印 -->
            <div class="comp-watermark-rating ${ratingCls}">${esc(ratingLetter)}</div>

            <div class="company-card-inner">
              <!-- 头部：直接点击切换展开/折叠，上方精炼展示核心/综合偿付能力等关键指标 -->
              <div class="company-struct-head" style="display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:8px 14px;cursor:pointer;" data-poi-click="toggleCompanyCard" data-idx="${idx}" title="点击收起/展开保司详情">
                <div class="company-title-wrap" style="display:flex;flex-direction:column;gap:4px;min-width:0;flex:1 1 320px;">
                  <div class="company-name-main" style="display:inline-flex;align-items:center;flex-wrap:wrap;gap:6px;">
                    ${getInsurerLogoHtml(shortName || cg.name)}
                    <span style="font-size:16px;font-weight:800;color:var(--deep);">${esc(shortName)}</span>
                    ${getCapitalTypeBadgeHtml(info, shortName || cg.name)}
                    <span class="tag tag-ok" style="font-size:12px;font-weight:800;padding:2px 9px;">
                      主险 ${cg.main_count} 份 (${countsDesc})
                    </span>
                  </div>
                  ${fullName ? `<div class="company-name-sub">${esc(fullName)} · 总部：${esc(hq)}</div>` : `<div class="company-name-sub">总部：${esc(hq)}</div>`}
                </div>
                <div class="company-head-metrics" title="最新披露偿付能力（点击卡片展开详情）">
                  ${solvencyPeriod ? `<span class="comp-metric-period">${esc(solvencyPeriod)}</span>` : ''}
                  <span class="comp-metric-chip" title="核心偿付能力充足率：${esc(core)}"><span class="comp-metric-k">核心</span><b class="comp-metric-v">${esc(coreCompact.value)}</b></span>
                  <span class="comp-metric-chip" title="综合偿付能力充足率：${esc(comp)}"><span class="comp-metric-k">综合</span><b class="comp-metric-v">${esc(compCompact.value)}</b></span>
                </div>
              </div>

              <!-- 保司可折叠主体部分（险种分布及旗下产品明细） -->
              <div class="company-struct-body" id="comp-body-${idx}" style="margin-top:10px;">

                <!-- 险种产品类别分布 -->
                <div class="company-cat-dist-row">
                  <span class="company-dist-title">📊 险种产品分布：</span>
                  <div class="company-dist-chips">
                    ${Object.entries(catMap).map(([catName, count]) => {
      const color = getCategoryColor(catName);
      return `
                        <span class="company-dist-chip" style="background:${hexToRgba(color, 0.12)};color:${color};border:1px solid ${hexToRgba(color, 0.35)};">
                          <b>${esc(catName)}</b> (${count}单)
                        </span>
                      `;
    }).join('')}
                  </div>
                </div>

                <!-- 旗下产品列表（主附险归组，附加险默认折叠，支持一键展开） -->
                <div class="company-products-list" id="comp-prod-list-${idx}" style="margin-top:10px;">
                  ${(() => {
        const isRiderFn = p => isRiderPolicy(p);
        const mainList = [];
        const riderMap = new Map();
        const orphanRiders = [];

        cg.policies.forEach(p => {
          const isRider = isRiderFn(p);
          const pNo = String(p.保单号 || '').trim();
          if (!isRider) {
            mainList.push(p);
          } else {
            if (pNo) {
              if (!riderMap.has(pNo)) riderMap.set(pNo, []);
              riderMap.get(pNo).push(p);
            } else {
              orphanRiders.push(p);
            }
          }
        });

        const structuredProducts = [];
        mainList.forEach((mp, mIdx) => {
          const pNo = String(mp.保单号 || '').trim();
          let attachedRiders = [];
          if (pNo && riderMap.has(pNo)) {
            attachedRiders = riderMap.get(pNo);
            riderMap.delete(pNo);
          }
          const compMainId = `comp_${idx}_main_${mIdx}_${cleanPolicyStr(mp.保单号)}`;
          structuredProducts.push({
            main: mp,
            mainId: compMainId,
            riders: attachedRiders
          });
        });

        // 孤立附加险（若有）
        let orphanIdx = 0;
        riderMap.forEach(riders => {
          riders.forEach(r => {
            structuredProducts.push({
              main: null,
              mainId: `comp_${idx}_orphan_${orphanIdx++}`,
              riders: [r]
            });
          });
        });
        orphanRiders.forEach(r => {
          structuredProducts.push({
            main: null,
            mainId: `comp_${idx}_orphan_${orphanIdx++}`,
            riders: [r]
          });
        });

        return structuredProducts.map(item => {
          const mp = item.main;
          const riders = item.riders || [];
          const compMainId = item.mainId;
          const isExpanded = state.compStructureRidersExpanded;
          let html = '';

          const formatPolicyExpiry = (p) => {
            if (!p) return { text: '—', full: '', cls: '' };
            let expire = p.满期日期 || p.详情?.满期日期 || p.保险期间 || p.详情?.保险期间 || p.保障期限 || '';
            expire = String(expire).trim();
            if (!expire || expire === '—' || expire === '-') {
              return { text: '终身', full: '终身有效', cls: 'expiry-lifetime' };
            }
            if (expire.includes('终身') || expire.includes('9999') || expire.includes('105岁') || expire.includes('100岁')) {
              return { text: '终身', full: '终身有效', cls: 'expiry-lifetime' };
            }

            // 相对基准年份：优先以报告日期所在年份，否则以当前年份
            const reportDate = state.model?.meta?.生成日期 || '';
            const curY = parseInt(String(reportDate).slice(0, 4)) || new Date().getFullYear();

            // 匹配以 YYYY 开头的到期年份
            const mYear = expire.match(/^(\d{4})/);
            if (mYear) {
              const expY = parseInt(mYear[1]);
              const diff = expY - curY;
              if (diff <= 1) return { text: '一年期', full: `保障期限：一年期 (到期日：${expire})`, cls: 'expiry-annual' };
              return { text: `${diff}年后`, full: `到期时间：${expire} (约${diff}年后)`, cls: 'expiry-longterm' };
            }

            // 匹配年数描述如 "1年"、"30年"
            const mYears = expire.match(/(\d+)\s*年/);
            if (mYears) {
              const yrs = parseInt(mYears[1]);
              if (yrs <= 1) return { text: '一年期', full: `保障期限：${expire}`, cls: 'expiry-annual' };
              return { text: `${yrs}年后`, full: `保障期限：${expire}`, cls: 'expiry-longterm' };
            }

            return { text: `${expire}`, full: `到期时间：${expire}`, cls: 'expiry-longterm' };
          };

          if (mp) {
            const isGroup = mp.团个 === '团体' || mp.团个 === '团险' || mp.投保人 === '团体' || mp.is_group || mp.保单类型 === '团体' || (mp.详情?.团个 === '团体');
            const isApplicant = !isGroup && (mp.role === 'applicant' || mp.客户角色 === '投保人' || isFamilyInsuredPolicy(mp));
            const expObj = formatPolicyExpiry(mp);
            html += `
                          <div class="company-product-item company-product-main" data-comp-main-id="${compMainId}">
                            <div style="display:flex;align-items:center;gap:6px;min-width:0;flex:1;">
                              <span style="font-weight:700;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(mp.保险条款名称 || mp.条款名称 || '')}">
                                ${esc(mp.保险条款名称 || mp.条款名称 || '')}
                              </span>
                              ${riders.length > 0 ? `
                                <span class="rider-toggle-pill ${isExpanded ? 'expanded' : ''}" data-comp-main-id="${compMainId}" data-poi-click="toggleCompMainRiders" data-arg="${compMainId}" title="点击展开/收起附加险">
                                  附 ${riders.length} <span class="rider-pill-arrow">${isExpanded ? '▾' : '▸'}</span>
                                </span>
                              ` : ''}
                            </div>
                            <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                              ${getCategoryBadgeHtml(mp.险种类别)}
                              ${isGroup ? '<span class="tag tag-group" style="font-size:10.5px;padding:1px 6px;">团单</span>' : (isApplicant ? '<span class="tag tag-family" style="font-size:10.5px;padding:1px 6px;">家人</span>' : '')}
                              <span class="comp-prod-expiry ${expObj.cls}" title="${esc(expObj.full)}">
                                ${esc(expObj.text)}
                              </span>
                            </div>
                          </div>
                        `;
          }

          // 附属附加险（默认折叠）
          riders.forEach(r => {
            const isGroupRider = r.团个 === '团体' || r.团个 === '团险' || r.投保人 === '团体' || r.is_group || r.保单类型 === '团体' || (r.详情?.团个 === '团体');
            const isApp = !isGroupRider && (r.role === 'applicant' || r.客户角色 === '投保人' || isFamilyInsuredPolicy(r));
            const rExpObj = formatPolicyExpiry(r);
            html += `
                          <div class="company-product-item company-product-rider" data-comp-parent-main="${compMainId}" style="${isExpanded ? 'display:flex;' : 'display:none;'}">
                            <div style="display:flex;align-items:center;gap:6px;min-width:0;flex:1;">
                              <span class="tree-connector">└──</span>
                              <span class="tag-rider">附</span>
                              <span style="font-size:12.5px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(r.保险条款名称 || r.条款名称 || '')}">
                                ${esc(r.保险条款名称 || r.条款名称 || '')}
                              </span>
                            </div>
                            <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                              ${getCategoryBadgeHtml(r.险种类别)}
                              ${isGroupRider ? '<span class="tag tag-group" style="font-size:10.5px;padding:1px 6px;">团单</span>' : (isApp ? '<span class="tag tag-family" style="font-size:10.5px;padding:1px 6px;">家人</span>' : '')}
                              <span class="comp-prod-expiry ${rExpObj.cls}" title="${esc(rExpObj.full)}">
                                ${esc(rExpObj.text)}
                              </span>
                            </div>
                          </div>
                        `;
          });

          return html;
        }).join('');
      })()}
                </div>
              </div>
            </div>
          </div>
        `;
  }).join('')}
    </div>
  `;
  updateAllCompRidersButtonText();
}

/* ---------- 保司解析附加险展开/折叠交互逻辑 ---------- */
window.toggleCompMainRiders = function (compMainId, e) {
  if (e) e.stopPropagation();
  const riderItems = document.querySelectorAll(`.company-product-rider[data-comp-parent-main="${compMainId}"]`);
  const pill = document.querySelector(`.rider-toggle-pill[data-comp-main-id="${compMainId}"]`);
  if (!riderItems || riderItems.length === 0) return;

  const isCurrentlyVisible = Array.from(riderItems).some(r => r.style.display !== 'none');
  const nextDisplay = isCurrentlyVisible ? 'none' : 'flex';

  riderItems.forEach(r => {
    r.style.display = nextDisplay;
  });

  if (pill) {
    if (nextDisplay === 'none') {
      pill.classList.remove('expanded');
      const arrow = pill.querySelector('.rider-pill-arrow');
      if (arrow) arrow.textContent = '▸';
    } else {
      pill.classList.add('expanded');
      const arrow = pill.querySelector('.rider-pill-arrow');
      if (arrow) arrow.textContent = '▾';
    }
  }
  updateAllCompRidersButtonText();
};

window.toggleAllCompStructureRiders = function () {
  const allCompRiderItems = document.querySelectorAll('.company-product-rider');
  const allPills = document.querySelectorAll('#company-structure-view .rider-toggle-pill');
  if (!allCompRiderItems || allCompRiderItems.length === 0) return;

  const anyVisible = Array.from(allCompRiderItems).some(r => r.style.display !== 'none');
  const nextDisplay = anyVisible ? 'none' : 'flex';
  state.compStructureRidersExpanded = !anyVisible;

  allCompRiderItems.forEach(r => {
    r.style.display = nextDisplay;
  });

  allPills.forEach(pill => {
    if (nextDisplay === 'none') {
      pill.classList.remove('expanded');
      const arrow = pill.querySelector('.rider-pill-arrow');
      if (arrow) arrow.textContent = '▸';
    } else {
      pill.classList.add('expanded');
      const arrow = pill.querySelector('.rider-pill-arrow');
      if (arrow) arrow.textContent = '▾';
    }
  });

  updateAllCompRidersButtonText();
};

function updateAllCompRidersButtonText() {
  const btn = document.getElementById('btn-toggle-comp-all-riders');
  if (!btn) return;
  const allCompRiderItems = document.querySelectorAll('.company-product-rider');
  if (allCompRiderItems.length === 0) {
    btn.style.display = 'none';
    return;
  }
  btn.style.display = 'flex';
  const anyVisible = Array.from(allCompRiderItems).some(r => r.style.display !== 'none');
  btn.innerHTML = anyVisible ? '<span>➖ 折叠附加险</span>' : '<span>➕ 展开附加险</span>';
}

/* ---------- 总览 ---------- */
function parseSurvivalAmountYuan(val) {
  if (val === undefined || val === null || val === '') return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? Math.max(0, val) : 0;
  const s = String(val).replace(/,/g, '').trim();
  const m = s.match(/[\d.]+/);
  if (!m) return 0;
  const num = parseFloat(m[0]);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return s.includes('万') ? num * 10000 : num;
}

function calcPendingAnnuitySummary(model) {
  if (!model) return { totalYuan: 0, yearCount: 0, trendWan: [] };
  const targetModels = (model.is_family && Array.isArray(model.members_models) && model.members_models.length > 1)
    ? model.members_models
    : [model];

  const yearMap = new Map();
  let totalYuan = 0;

  for (const tm of targetModels) {
    const survDetail = tm?.coverage_detail?.['生存金责任'] || {};
    const survSum = tm?.coverage_summary?.['生存金责任'] || {};
    const tl = survDetail['未来年金明细'] || tm?.future_detail?.['未来年金明细'] || {};
    const tlYears = Array.isArray(tl?.年度) ? tl.年度 : [];
    const tlAmts = Array.isArray(tl?.金额) ? tl.金额 : [];

    let tlSum = 0;
    tlYears.forEach((yr, idx) => {
      const amt = parseSurvivalAmountYuan(tlAmts[idx]);
      if (amt <= 0) return;
      tlSum += amt;
      const ym = String(yr || '').match(/\d{4}/);
      const yearNum = ym ? parseInt(ym[0], 10) : NaN;
      if (!Number.isNaN(yearNum)) {
        yearMap.set(yearNum, (yearMap.get(yearNum) || 0) + amt);
      }
    });

    const summaryVal = parseSurvivalAmountYuan(
      survDetail['年金']?.['金额'] || survSum['二级']?.['年金'] || tm?.payouts?.['年金'] || ''
    );
    totalYuan += summaryVal > 0 ? summaryVal : tlSum;
  }

  const sortedYears = Array.from(yearMap.keys()).sort((a, b) => a - b);
  let trendWan = [];
  if (sortedYears.length >= 2) {
    let running = 0;
    trendWan = sortedYears.map(y => {
      running += yearMap.get(y) || 0;
      return +(running / 10000).toFixed(2);
    });
  } else if (totalYuan > 0) {
    trendWan = [0, +(totalYuan / 10000).toFixed(2)];
  }

  return {
    totalYuan,
    yearCount: sortedYears.length,
    trendWan,
  };
}

function formatKpiAnnuityValueHtml(totalYuan) {
  if (!Number.isFinite(totalYuan) || totalYuan <= 0) {
    return '0<span class="unit">元</span>';
  }
  if (totalYuan >= 10000) {
    return `${(totalYuan / 10000).toFixed(2)}<span class="unit">万元</span>`;
  }
  return `${totalYuan.toLocaleString('en-US', { maximumFractionDigits: 2 })}<span class="unit">元</span>`;
}

function renderOverview() {
  const m = state.model, ov = m.overview, fin = m.financials;
  const pal = getPalette();

  // 渲染家庭成员指示条
  const famBar = document.getElementById("family-members-bar");
  const famChips = document.getElementById("family-members-chips");
  const famStats = document.getElementById("family-members-stats");
  if (famBar && famChips) {
    if (m.is_family && m.family_members && m.family_members.length > 1) {
      famBar.style.display = "flex";
      famChips.innerHTML = m.family_members.map((mem, idx) => {
        const mm = m.members_models && m.members_models[idx];
        const mb = mm ? getModelPolicyBuckets(mm, mem.name) : null;
        const pTotal = mb ? mb.insuredMain.length : mem.policies_count;
        const pPersonal = mb ? mb.personalMain.length : mem.personal_count;
        const pGroup = mb ? mb.groupMain.length : mem.group_count;
        return `
        <span class="tag tag-ok" style="font-size:12px;padding:3px 10px;">
          ${esc(mem.name)}（${pTotal} 张保单 / 个人 ${pPersonal} 团 ${pGroup}）
        </span>
      `;
      }).join("");
      if (famStats) {
        famStats.textContent = `已自动合并 ${m.family_members.length} 位成员的保单现金流与保障权益`;
      }
    } else {
      famBar.style.display = "none";
    }
  }

  const annualVals = (fin?.annual?.values || []).map(v => +(v / 10000).toFixed(2));
  // 模拟现价未来逐年增长趋势
  const currentCv = parseFloat(ov?.现金价值万元 || "12.18");
  const cvTrend = [currentCv, currentCv * 1.15, currentCv * 1.32, currentCv * 1.55, currentCv * 1.82, currentCv * 2.15, currentCv * 2.58, currentCv * 3.05, currentCv * 3.62, currentCv * 4.28];
  const dueTrend = annualVals.length ? annualVals : [4.23, 4.23, 4.23, 4.23, 4.23, 4.23, 4.23, 3.99, 3.99, 0];

  const { personalMain, groupMain, familyMain, allMain } = getModelPolicyBuckets(m);
  const totalMainCount = allMain.length;

  const cvVal = ov?.现金价值万元 ?? '-';
  const paidVal = ov?.累计已交保费万元 ?? ov?.累计已缴保费万元 ?? '-';
  const dueTotalNum = fin?.待交保费合计 || fin?.待缴保费合计;
  const annuitySummary = calcPendingAnnuitySummary(m);

  document.getElementById('kpi-row').innerHTML = `
    <div class="kpi kpi-policies" data-kpi="policies" style="position:relative;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;min-width:0;width:100%;">
        <div class="kpi-text-wrap">
          <div class="k">有效保单</div>
          <div class="v">${totalMainCount}<span class="unit">件</span></div>
        </div>
        <div class="kpi-faint-watermark">
          <div class="faint-row"><span class="faint-lbl">个</span><span class="faint-val">${personalMain.length}</span></div>
          <div class="faint-row"><span class="faint-lbl">团</span><span class="faint-val">${groupMain.length}</span></div>
          ${familyMain.length > 0 ? `<div class="faint-row"><span class="faint-lbl">家</span><span class="faint-val">${familyMain.length}</span></div>` : ''}
        </div>
      </div>
    </div>
    <div class="kpi kpi-paid" data-kpi="paid">
      <div class="kpi-text-wrap">
        <div class="k">累计已缴保费</div>
        <div class="v">${esc(paidVal)}<span class="unit">万元</span></div>
      </div>
    </div>
    <div class="kpi kpi-due" data-kpi="due">
      <div class="kpi-with-spark">
        <div class="kpi-text-wrap">
          <div class="k">未来待缴保费</div>
          <div class="v">${(() => {
            if (dueTotalNum === null || dueTotalNum === undefined || dueTotalNum === '') return '-';
            const num = parseFloat(dueTotalNum);
            if (isNaN(num)) return esc(dueTotalNum);
            if (num >= 10000) return `${(num / 10000).toFixed(2)}<span class="unit">万元</span>`;
            return `${num.toLocaleString()}<span class="unit">元</span>`;
          })()}</div>
        </div>
        <div class="kpi-sparkline" id="kpi-spark-due"></div>
      </div>
    </div>
    <div class="kpi kpi-annuity" data-kpi="pending-annuity">
      <div class="kpi-with-spark">
        <div class="kpi-text-wrap">
          <div class="k">待领取年金总额</div>
          <div class="v">${formatKpiAnnuityValueHtml(annuitySummary.totalYuan)}</div>
        </div>
        ${annuitySummary.trendWan.length >= 2 ? '<div class="kpi-sparkline" id="kpi-spark-annuity"></div>' : ''}
      </div>
    </div>
    <div class="kpi kpi-cv" data-kpi="cash-value">
      <div class="kpi-with-spark">
        <div class="kpi-text-wrap">
          <div class="k">保单现金价值</div>
          <div class="v">${esc(cvVal)}<span class="unit">万元</span></div>
        </div>
        <div class="kpi-sparkline" id="kpi-spark-cv"></div>
      </div>
    </div>
  `;

  setTimeout(() => {
    mkSparkline("kpi-spark-due", dueTrend, "#E11D48");
    if (annuitySummary.trendWan.length >= 2) {
      mkSparkline("kpi-spark-annuity", annuitySummary.trendWan, "#10B981");
    } else if (state.charts["kpi-spark-annuity"]) {
      try { state.charts["kpi-spark-annuity"].dispose(); } catch { }
      delete state.charts["kpi-spark-annuity"];
    }
    mkSparkline("kpi-spark-cv", cvTrend, "#7C3AED");
  }, 40);

  // 渲染清单表格
  renderPolicyListTable();

  // 渲染保障概览（保障维度 + 保障额度覆盖左右合并）
  renderCoverageOverview();

  // 渲染全生命周期时间轴（缴费期 · 领取期 · 当年身价）
  renderLifecycleTimeline();

  // 渲染保障责任明细（医疗责任 + 生存责任）
  renderCoverageDetailModules();

  // 渲染保司聚合视图
  renderStructureChart();

  // 渲染未来十年缴费规划与月度缴费备忘录
  renderAnnualAndMonthlyCharts();

  // 渲染报告洞察
  renderInsights();
}

/* ---------- 月度缴费计划与年度缴费计划（双纵向时间轴） ---------- */
function renderAnnualAndMonthlyCharts() {
  const m = state.model, fin = m?.financials;
  if (!fin) return;
  const pal = getPalette();

  // 1. 月度缴费计划（未来12个月纵向时间轴）
  const timelineEl = document.getElementById('monthly-timeline-container');
  const months = fin.monthly || [];
  const peakMonthMap = {};
  const monthlyTotal = months.reduce((s, mm) => s + (+(mm.保费合计 || 0)), 0);
  const activeMonthCount = months.filter(mm => +(mm.保费合计 || 0) > 0).length;

  if (months.length > 0) {
    // 计算月度保费方差与均值，精准识别高峰月份（方差偏大时高亮，分布均匀时不高亮）
    const feeAmounts = months.map(m => +(m.保费合计 || 0)).filter(v => v > 0);
    if (feeAmounts.length >= 2) {
      const mean = feeAmounts.reduce((s, v) => s + v, 0) / feeAmounts.length;
      const variance = feeAmounts.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / feeAmounts.length;
      const stdDev = Math.sqrt(variance);
      const cv = stdDev / (mean || 1); // 变异系数

      // 变异系数大于等于 0.35 时说明缴费分布显著不均，计算阈值并高亮显著偏高的月份
      if (cv >= 0.35) {
        const threshold = Math.max(mean + 0.5 * stdDev, mean * 1.35);
        months.forEach(m => {
          const val = +(m.保费合计 || 0);
          if (val >= threshold && val > 0) {
            peakMonthMap[m.月份] = true;
          }
        });
      }
    } else if (feeAmounts.length === 1 && feeAmounts[0] > 10000) {
      // 全年仅有单一月份有保费且金额较高
      const singleMonth = months.find(m => +(m.保费合计 || 0) > 0);
      if (singleMonth) peakMonthMap[singleMonth.月份] = true;
    }
  }

  if (timelineEl) {
    if (months.length === 0) {
      timelineEl.innerHTML = `<div class="cat-empty-tip" style="padding:24px;text-align:center;">暂无未来12个月缴费数据</div>`;
    } else {

      // 构建保单号到保险条款名称与缴费人的映射表
      const policyNameMap = {};
      const policyPayerMap = {};
      const allPoliciesForMonthly = [];
      const isFamForMonthly = !!(m.is_family && m.family_members && m.family_members.length > 1);

      if (isFamForMonthly && m.members_models) {
        m.family_members.forEach((mem, idx) => {
          const mm = m.members_models[idx] || m;
          const memPolicies = [...(mm.person?.personal || []), ...(mm.person?.group || [])];
          memPolicies.forEach(p => {
            let payer = p.投保人 || p.缴费人 || '';
            if (!payer || payer === '本人' || payer === '客户') {
              payer = mem.name;
            }
            allPoliciesForMonthly.push({ ...p, member_name: mem.name, payer_name: payer });
            if (p.保单号) {
              policyPayerMap[p.保单号] = payer;
              const cleanNo = String(p.保单号).replace(/\*/g, '');
              if (cleanNo) policyPayerMap[cleanNo] = payer;
            }
          });
        });
      }
      [...(m.person?.personal || []), ...(m.person?.group || [])].forEach(p => {
        allPoliciesForMonthly.push(p);
        let payer = p.投保人 || p.缴费人 || (m.meta?.客户姓名) || '本人';
        if (p.保单号) {
          if (!policyPayerMap[p.保单号]) policyPayerMap[p.保单号] = payer;
          const cleanNo = String(p.保单号).replace(/\*/g, '');
          if (cleanNo && !policyPayerMap[cleanNo]) policyPayerMap[cleanNo] = payer;
        }
      });
      if (m.financials?.policy_details) {
        allPoliciesForMonthly.push(...m.financials.policy_details);
      }
      allPoliciesForMonthly.forEach(p => {
        if (p.保单号 && (p.保险条款名称 || p.条款名称 || p.名称)) {
          const termNm = p.保险条款名称 || p.条款名称 || p.名称;
          policyNameMap[p.保单号] = termNm;
          const cleanNo = String(p.保单号).replace(/\*/g, '');
          if (cleanNo) policyNameMap[cleanNo] = termNm;
        }
      });

      const getTermName = (d) => {
        if (d.保险条款名称) return d.保险条款名称;
        if (d.保单号) {
          if (policyNameMap[d.保单号]) return policyNameMap[d.保单号];
          const cleanNo = String(d.保单号).replace(/\*/g, '');
          if (cleanNo && policyNameMap[cleanNo]) return policyNameMap[cleanNo];
        }
        return d.保单号 || '在案保单';
      };

      const getPayerName = (d) => {
        if (d.投保人 && d.投保人 !== '本人' && d.投保人 !== '客户') return d.投保人;
        if (d.缴费人) return d.缴费人;
        if (d.payer_name) return d.payer_name;
        if (d.member_name) return d.member_name;
        if (d.保单号) {
          if (policyPayerMap[d.保单号]) return policyPayerMap[d.保单号];
          const cleanNo = String(d.保单号).replace(/\*/g, '');
          if (cleanNo && policyPayerMap[cleanNo]) return policyPayerMap[cleanNo];
        }
        return isFamForMonthly ? (d.被保人 || '本人') : '';
      };

      timelineEl.innerHTML = `
        <div class="monthly-timeline-box">
          ${months.map(mm => {
        const amt = +(mm.保费合计 || 0);
        const hasFee = amt > 0;
        const isPeak = !!peakMonthMap[mm.月份];
        const details = mm.明细 || [];
        return `
              <div class="monthly-timeline-item ${hasFee ? 'has-fee' : ''} ${isPeak ? 'is-peak-month' : ''}">
                <div class="monthly-timeline-dot"></div>
                <div class="monthly-timeline-header">
                  <div class="monthly-timeline-month">
                    <span>${esc(mm.月份)}</span>
                    ${isPeak ? `<span class="peak-month-badge">⚡ 高峰月份</span>` : ''}
                  </div>
                  <span class="monthly-timeline-amount" style="${hasFee ? (isPeak ? 'color:var(--red);font-weight:900;' : 'color:var(--deep);font-weight:800;') : 'color:var(--gray);font-weight:normal;'}">
                    ${hasFee ? fmtW(amt) : '无缴费计划'}
                  </span>
                </div>
                ${hasFee && details.length > 0 ? `
                  <div class="monthly-timeline-details">
                    ${details.filter(d => (d.保费金额 || 0) > 0).map(d => {
          const prodName = getTermName(d);
          const comp = d.保险公司 || '保司';
          const payerName = getPayerName(d);
          const payerStyle = payerName ? getMemberStyle(payerName) : null;
          const fullTip = `${comp} · ${prodName} (${fmtW(d.保费金额)})${payerName ? ' · 缴费人: ' + getMaskedName(payerName) : ''}`;
          return `
                      <div class="monthly-timeline-detail-chip" data-tooltip="${esc(fullTip)}" title="${esc(fullTip)}">
                        <span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;display:inline-flex;align-items:center;gap:4px;" title="${esc(fullTip)}">
                          <span>${esc(comp)} · ${esc(prodName)}</span>
                          ${isFamForMonthly && payerName ? `
                            <span class="tag member-tag" style="background:${payerStyle.bg};color:${payerStyle.color};border:1px solid ${payerStyle.border};font-size:9.5px;padding:0 5px;flex-shrink:0;line-height:1.3;">
                              ${esc(getMaskedName(payerName))}
                            </span>
                          ` : ''}
                        </span>
                        <span style="font-weight:800;color:var(--deep);white-space:nowrap;flex-shrink:0;">${fmtW(d.保费金额)}</span>
                      </div>
                      `;
        }).join('')}
                  </div>
                ` : ''}
              </div>
            `;
      }).join('')}
        </div>
      `;
    }
  }

  // 2. 年度缴费计划（未来十年纵向时间轴）
  const annual = fin.annual || {};
  const years = annual.years || [], vals = annual.values || [];

  // 收集全保单集合以便提取各年度各险种缴费明细
  const allPolicies = [];
  const policyPayerMap = {};
  const isFamily = !!(m.is_family && m.family_members && m.family_members.length > 1);
  if (isFamily && m.members_models) {
    m.family_members.forEach((mem, idx) => {
      const mm = m.members_models[idx] || m;
      [...(mm.person?.personal || []), ...(mm.person?.group || [])].forEach(p => {
        let payer = p.投保人 || p.缴费人 || '';
        if (!payer || payer === '本人' || payer === '客户') {
          payer = mem.name;
        }
        allPolicies.push({ ...p, member_name: mem.name, payer_name: payer });
        if (p.保单号) {
          policyPayerMap[p.保单号] = payer;
          const cleanNo = String(p.保单号).replace(/\*/g, '');
          if (cleanNo) policyPayerMap[cleanNo] = payer;
        }
      });
    });
  } else {
    [...(m.person?.personal || []), ...(m.person?.group || [])].forEach(p => {
      let payer = p.投保人 || p.缴费人 || (m.meta?.客户姓名) || '本人';
      allPolicies.push({ ...p, payer_name: payer });
      if (p.保单号) {
        policyPayerMap[p.保单号] = payer;
        const cleanNo = String(p.保单号).replace(/\*/g, '');
        if (cleanNo) policyPayerMap[cleanNo] = payer;
      }
    });
  }

  // 筛选出有缴费的有效年份项（过滤掉 0 缴费年份）
  const validYearItems = [];
  years.forEach((y, i) => {
    const v = +(vals[i] || 0);

    // 获取当年度各个主险产品的具体缴费金额明细（排除附加险）
    let yearProds = ((fin.annual?.details && (fin.annual.details[String(y)] || fin.annual.details[y])) || [])
      .filter(d => !d.is_rider && !String(d.保险条款名称 || d.名称 || '').startsWith('附加') && !String(d.保险条款名称 || d.名称 || '').includes('附加'));

    if (yearProds.length === 0 && v > 0) {
      allPolicies.forEach(p => {
        const isRider = p.is_rider || p.主附险 === '附加险' || String(p.保险条款名称 || '').startsWith('附加') || String(p.保险条款名称 || '').includes('附加');
        if (isRider) return; // 仅统计主险
        const feeMap = p.年度保费 || p.详情?.年度保费 || {};
        const pFee = parseFloat(feeMap[String(y)] || feeMap[y] || 0);
        if (pFee > 0) {
          yearProds.push({
            保单号: p.保单号,
            保险公司: p.公司 || '保司',
            保险条款名称: p.保险条款名称,
            is_rider: false,
            保费金额: pFee,
            member_name: p.member_name || p.被保人 || '本人',
            payer_name: p.payer_name || p.投保人 || p.member_name || '本人',
          });
        }
      });
    }

    // 只有当期有待交保费 (v > 0) 或有具体险种待交明细时才纳入展示
    if (v > 0 || yearProds.length > 0) {
      validYearItems.push({
        year: y,
        index: i,
        val: v,
        yearProds: yearProds,
      });
    }
  });

  const hasAnnualPayment = validYearItems.length > 0 || (annual.十年合计 > 0) || (annual.长期合计 > 0);
  const tenYrTotal = +(annual.十年合计 || 0) || validYearItems.slice(0, 10).reduce((s, it) => s + (+(it.val || 0)), 0);
  const longTermTotal = +(annual.长期合计 || 0);
  const validYearCount = validYearItems.length;
  const peakMonthNames = Object.keys(peakMonthMap);

  // 渲染缴费计划顶部 KPI 指标条（与左侧领取计划 .surv-kpi-banner 视觉完全一致）
  const payKpiEl = document.getElementById('payment-kpi-banner');
  if (payKpiEl) {
    const showLongTerm = longTermTotal > 0;
    if (payKpiEl.classList) {
      payKpiEl.classList.toggle('has-care', showLongTerm);
    }
    payKpiEl.innerHTML = `
      <div class="surv-kpi-box kpi-pay-monthly">
        <div class="surv-kpi-title">
          <span>📅 未来12个月缴费</span>
        </div>
        <div class="surv-kpi-val">${respFmtAmt(monthlyTotal)}</div>
        <div class="surv-kpi-desc">${activeMonthCount > 0 ? `共 ${activeMonthCount} 个缴费月${peakMonthNames.length ? ` · 高峰 ${esc(peakMonthNames[0])}` : ''}` : '未来12个月暂无缴费'}</div>
      </div>
      <div class="surv-kpi-box kpi-pay-annual">
        <div class="surv-kpi-title">
          <span>📈 未来十年待交</span>
        </div>
        <div class="surv-kpi-val">${respFmtAmt(tenYrTotal)}</div>
        <div class="surv-kpi-desc">${validYearCount > 0 ? `涵盖 ${validYearCount} 个缴费年度` : '未来十年暂无待交保费'}</div>
      </div>
      ${showLongTerm ? `
      <div class="surv-kpi-box kpi-pay-longterm">
        <div class="surv-kpi-title">
          <span>🏛️ 长期总待交</span>
        </div>
        <div class="surv-kpi-val">${respFmtAmt(longTermTotal)}</div>
        <div class="surv-kpi-desc">在案保单全部待交保费</div>
      </div>
      ` : ''}
    `;
  }

  // 更新月度/年度子标题元信息与右侧胶囊
  const monthlyMetaEl = document.getElementById('monthly-subhead-meta');
  if (monthlyMetaEl) {
    monthlyMetaEl.textContent = activeMonthCount > 0 ? `(${activeMonthCount}个缴费月)` : '(未来12个月)';
  }
  const monthlyBadgeEl = document.getElementById('monthly-subhead-badge');
  if (monthlyBadgeEl) {
    if (peakMonthNames.length > 0) {
      const txt = `高峰 ${peakMonthNames.slice(0, 2).join('、')}`;
      monthlyBadgeEl.textContent = txt;
      monthlyBadgeEl.title = txt;
      monthlyBadgeEl.style.display = 'inline-block';
    } else if (monthlyTotal > 0) {
      const txt = `合计 ${respFmtAmt(monthlyTotal)}`;
      monthlyBadgeEl.textContent = txt;
      monthlyBadgeEl.title = txt;
      monthlyBadgeEl.style.display = 'inline-block';
    } else {
      monthlyBadgeEl.textContent = '';
      monthlyBadgeEl.title = '';
      monthlyBadgeEl.style.display = 'none';
    }
  }

  const annualMetaEl = document.getElementById('annual-subhead-meta');
  if (annualMetaEl) {
    annualMetaEl.textContent = validYearCount > 0 ? `(${validYearCount}个缴费年度)` : '(未来十年)';
  }
  const annualBadgeEl = document.getElementById('annual-subhead-badge');
  if (annualBadgeEl) {
    if (validYearItems.length > 0 && validYearItems[0].val > 0) {
      const txt = `首年 ${respFmtAmt(validYearItems[0].val)}`;
      annualBadgeEl.textContent = txt;
      annualBadgeEl.title = txt;
      annualBadgeEl.style.display = 'inline-block';
    } else if (tenYrTotal > 0) {
      const txt = `合计 ${respFmtAmt(tenYrTotal)}`;
      annualBadgeEl.textContent = txt;
      annualBadgeEl.title = txt;
      annualBadgeEl.style.display = 'inline-block';
    } else {
      annualBadgeEl.textContent = '';
      annualBadgeEl.title = '';
      annualBadgeEl.style.display = 'none';
    }
  }

  // 十年合计和总金额统计徽章（统一使用 .detail-badge-pill 与左侧领取计划对齐）
  const badgesEl = document.getElementById('annual-summary-badges');
  if (badgesEl) {
    if (hasAnnualPayment && (tenYrTotal > 0 || longTermTotal > 0)) {
      badgesEl.innerHTML = `
        <span class="detail-badge-pill">十年合计 <b>${respFmtAmt(tenYrTotal)}</b></span>
        ${longTermTotal > 0 ? `<span class="detail-badge-pill">长期总额 <b>${respFmtAmt(longTermTotal)}</b></span>` : ''}
      `;
    } else {
      badgesEl.innerHTML = '';
    }
  }

  const annualTimelineEl = document.getElementById('annual-timeline-container');
  if (annualTimelineEl) {
    if (validYearItems.length === 0) {
      annualTimelineEl.innerHTML = `<div class="cat-empty-tip" style="padding:24px;text-align:center;">暂无年度缴费计划数据</div>`;
    } else {
      const currentYear = new Date().getFullYear();
      annualTimelineEl.innerHTML = `
        <div class="annual-timeline-box">
          ${validYearItems.map((item, itemIdx) => {
        const y = item.year;
        const v = item.val;
        const isFirst = itemIdx === 0;
        const isCur = String(y).includes(String(currentYear));
        const yearProds = item.yearProds;
        const ageStr = calcAgeForYear(y);

        return `
              <div class="annual-timeline-item ${isFirst ? 'first-year' : ''}">
                <div class="annual-timeline-dot"></div>
                <div class="annual-timeline-header">
                  <div class="annual-timeline-year">
                    <span>${y}年</span>
                    ${ageStr ? `<span class="timeline-age-tag">${esc(ageStr)}</span>` : ''}
                    <span class="annual-timeline-tag ${isCur ? 'tag-current' : ''}">${isCur ? '本年度' : (isFirst ? '首年' : `第${itemIdx + 1}期`)}</span>
                  </div>
                  <div class="annual-timeline-amount" title="¥${v.toLocaleString()}">
                    <span>${fmtW(v)}</span>
                  </div>
                </div>
                ${yearProds.length > 0 ? `
                  <div class="annual-timeline-details">
                    ${yearProds.map(d => {
                      const cleanNo = String(d.保单号 || '').replace(/\*/g, '');
                      const payer = d.payer_name || d.投保人 || policyPayerMap[d.保单号] || (cleanNo && policyPayerMap[cleanNo]) || d.member_name || '';
                      const payerStyle = payer ? getMemberStyle(payer) : null;
                      return `
                      <div class="annual-timeline-detail-chip">
                        <span class="annual-prod-info" title="${esc(d.保险公司 || d.公司)} · ${esc(d.保险条款名称 || d.名称)}${payer ? ' · 缴费人: ' + getMaskedName(payer) : ''}">
                          <span class="annual-prod-comp">${esc(d.保险公司 || d.公司 || '保司')}</span>
                          ${d.is_rider ? '<span class="tag-rider" style="font-size:9px;padding:0 3px;margin:0 2px;">附</span>' : ''}
                          <span class="annual-prod-name">${esc(d.保险条款名称 || d.名称 || '在案险种')}</span>
                          ${isFamily && payer ? `
                            <span class="tag member-tag" style="background:${payerStyle.bg};color:${payerStyle.color};border:1px solid ${payerStyle.border};font-size:9.5px;padding:0 5px;margin-left:4px;line-height:1.3;">
                              ${esc(getMaskedName(payer))}
                            </span>
                          ` : ''}
                        </span>
                        <span class="annual-prod-amt">${fmtW(d.保费金额 || d.金额 || 0)}</span>
                      </div>
                    `;
                    }).join('')}
                  </div>
                ` : `
                  <div class="annual-timeline-empty">${v > 0 ? '当期保费合计在案' : '无当期缴费计划'}</div>
                `}
              </div>
            `;
      }).join('')}
        </div>
      `;
    }
  }
}

function renderCoverageBarChart() {
  const m = state.model;
  if (!m) return;
  const pal = getPalette();
  const dims = m.person?.dimensions || {};
  const order = ["身故", "疾病", "医疗", "生存金", "节税"];
  const parseAmt = (t) => {
    const s = String(t || '').replace(/[,，\s*]/g, '');
    const mRange = s.match(/([\d.]+)(万|元)?[-~～—]([\d.]+)(万|元)?/);
    if (mRange) {
      const u2 = mRange[4] || (s.includes('万') ? '万' : '');
      const num = parseFloat(mRange[3]) || 0;
      return u2 === '元' && !s.includes('万') ? num / 10000 : num;
    }
    const mm = s.match(/[\d.]+/);
    if (!mm) return 0;
    const num = parseFloat(mm[0]);
    if (s.endsWith("元") && !s.includes("万")) return num / 10000;
    return num;
  };
  const items = order.map(d => {
    const v = dims[d] || {};
    if (d === "身故") {
      const pureText = v.pure_text || v.text || "0元";
      const accText = v.accident_text || v.text || "0元";
      const pureVal = typeof v.pure_amount === 'number' ? v.pure_amount / 10000 : parseAmt(pureText);
      const accVal = typeof v.accident_amount === 'number' ? v.accident_amount / 10000 : parseAmt(accText);
      return {
        name: d,
        value: Math.max(pureVal, accVal),
        status: v.status || "缺失",
        text: `纯身故 ${pureText} / 意外 ${accText}`,
      };
    }
    return { name: d, value: parseAmt(v.text || 0), status: v.status || "缺失", text: v.text || "0" };
  });

  mkChart("ch-covbar", {
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      formatter: p => {
        const it = items[p[0].dataIndex];
        return `${it.name}：${it.text}（${it.status}）`;
      },
    },
    grid: { left: 70, right: 70, top: 20, bottom: 30 },
    xAxis: { type: "value", name: "万元", nameTextStyle: { color: pal.textMain }, axisLabel: { color: pal.textMain } },
    yAxis: { type: "category", data: items.map(i => i.name), inverse: true, axisLabel: { color: pal.textMain } },
    series: [{
      type: "bar",
      barWidth: 18,
      data: items.map(i => ({
        value: i.value,
        itemStyle: {
          color: i.status === "缺失" ? ((state.gapColors && state.gapColors.bad) || pal.barMissing) : ((i.status === "仅团体" || i.status === "可补充") ? ((state.gapColors && state.gapColors.warn) || pal.barGroup) : ((state.gapColors && state.gapColors.ok) || pal.barPrimary)),
          borderRadius: 4,
        },
        label: {
          show: true,
          position: "right",
          formatter: p => items[p.dataIndex].text,
          color: pal.textMain,
          fontWeight: "bold",
        },
      })),
    }],
  });
}


/* ---------- 自定义保障维度建议标准与着色标准管理 ---------- */
const DEFAULT_BENCHMARKS = {
  disease_wan: 30,
  medical_wan: 100,
  tax_yuan: 14400,
  death_wan: 100,
  accident_wan: 200,
};

const DEFAULT_FAMILY_PROFILE = {
  annual_income_wan: '',
  debt_wan: '',
  member_roles: {},
};

const DEFAULT_GAP_COLORS = {
  ok: '#10B981',
  warn: '#F59E0B',
  bad: '#EF4444'
};

const GAP_COLOR_PRESETS = {
  classic: { ok: '#10B981', warn: '#F59E0B', bad: '#EF4444' },
  vibrant: { ok: '#2563EB', warn: '#EA580C', bad: '#DC2626' },
  morandi: { ok: '#609966', warn: '#DDA15E', bad: '#BC6C25' }
};

function hexToRgb(hex) {
  const c = String(hex || '').replace('#', '');
  if (c.length === 3) {
    const r = parseInt(c[0] + c[0], 16);
    const g = parseInt(c[1] + c[1], 16);
    const b = parseInt(c[2] + c[2], 16);
    return `${r}, ${g}, ${b}`;
  }
  const r = parseInt(c.substring(0, 2), 16) || 0;
  const g = parseInt(c.substring(2, 4), 16) || 0;
  const b = parseInt(c.substring(4, 6), 16) || 0;
  return `${r}, ${g}, ${b}`;
}

function getBenchmarks() {
  try {
    const saved = localStorage.getItem('poi_benchmarks');
    if (saved) return { ...DEFAULT_BENCHMARKS, ...JSON.parse(saved) };
  } catch { }
  return { ...DEFAULT_BENCHMARKS };
}

function saveBenchmarks(bm) {
  try {
    localStorage.setItem('poi_benchmarks', JSON.stringify(bm));
  } catch { }
  state.benchmarks = bm;
}

function getFamilyProfile() {
  try {
    const saved = localStorage.getItem('poi_family_profile');
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        ...DEFAULT_FAMILY_PROFILE,
        ...parsed,
        member_roles: { ...(parsed?.member_roles || {}) },
      };
    }
  } catch { }
  return { ...DEFAULT_FAMILY_PROFILE, member_roles: {} };
}

function saveFamilyProfile(fp) {
  try {
    localStorage.setItem('poi_family_profile', JSON.stringify(fp));
  } catch { }
  state.familyProfile = fp;
}

function getEffectiveEvalProfile() {
  const fp = state.familyProfile || getFamilyProfile();
  let clientAge = null;
  const bday = typeof getClientBirthday === 'function' ? getClientBirthday() : '';
  if (bday) {
    const mYear = String(bday).match(/(\d{4})/);
    if (mYear) {
      const age = new Date().getFullYear() - parseInt(mYear[1], 10);
      if (age >= 0 && age <= 120) clientAge = age;
    }
  }
  return {
    annual_income_wan: fp.annual_income_wan !== '' && fp.annual_income_wan != null ? Number(fp.annual_income_wan) : null,
    debt_wan: fp.debt_wan !== '' && fp.debt_wan != null ? Number(fp.debt_wan) : null,
    client_age: clientAge,
    member_roles: { ...(fp.member_roles || {}) },
  };
}

async function recomputePortfolioEvaluation(opts = {}) {
  const m = state.model;
  if (!m) return;
  try {
    const engine = await (window.__loadPoiEngine ? window.__loadPoiEngine() : import("./static/poi_engine.js"));
    if (typeof engine?.evaluatePolicyPortfolio !== 'function') return;
    const evalRes = engine.evaluatePolicyPortfolio(m, {
      benchmarks: state.benchmarks || getBenchmarks(),
      profile: getEffectiveEvalProfile(),
    });
    m.health_score = evalRes.health_score;
    m.insights = evalRes.insights;
    m.evaluation_summary = evalRes.evaluation_summary;
    renderInsights();
  } catch (e) {
    // ignore in isolated test sandboxes without dynamic import
  }
}

function getGapColors() {
  try {
    const saved = localStorage.getItem('poi_gap_colors');
    if (saved) return { ...DEFAULT_GAP_COLORS, ...JSON.parse(saved) };
  } catch { }
  return { ...DEFAULT_GAP_COLORS };
}

function saveGapColors(colors) {
  try {
    localStorage.setItem('poi_gap_colors', JSON.stringify(colors));
  } catch { }
  state.gapColors = colors;
  applyGapColors(colors);
}

function applyGapColors(colors) {
  const root = document.documentElement;
  const c = colors || getGapColors();
  root.style.setProperty('--gap-ok', c.ok || '#10B981');
  root.style.setProperty('--gap-ok-rgb', hexToRgb(c.ok || '#10B981'));
  root.style.setProperty('--gap-warn', c.warn || '#F59E0B');
  root.style.setProperty('--gap-warn-rgb', hexToRgb(c.warn || '#F59E0B'));
  root.style.setProperty('--gap-bad', c.bad || '#EF4444');
  root.style.setProperty('--gap-bad-rgb', hexToRgb(c.bad || '#EF4444'));
}

state.benchmarks = getBenchmarks();
state.familyProfile = getFamilyProfile();
state.gapColors = getGapColors();
applyGapColors(state.gapColors);

window.switchBenchmarkTab = function (tab) {
  const pA = document.getElementById('bm-panel-amount');
  const pC = document.getElementById('bm-panel-color');
  const pP = document.getElementById('bm-panel-profile');
  if (pA) pA.style.display = tab === 'amount' ? 'block' : 'none';
  if (pC) pC.style.display = tab === 'color' ? 'block' : 'none';
  if (pP) pP.style.display = tab === 'profile' ? 'block' : 'none';
  document.getElementById('btn-bm-tab-amount')?.classList.toggle('active', tab === 'amount');
  document.getElementById('btn-bm-tab-color')?.classList.toggle('active', tab === 'color');
  document.getElementById('btn-bm-tab-profile')?.classList.toggle('active', tab === 'profile');
};

window.applyGapColorPreset = function (presetKey) {
  const p = GAP_COLOR_PRESETS[presetKey] || DEFAULT_GAP_COLORS;
  const okEl = document.getElementById('gap-col-ok');
  const warnEl = document.getElementById('gap-col-warn');
  const badEl = document.getElementById('gap-col-bad');
  if (okEl) { okEl.value = p.ok; document.getElementById('gap-col-ok-txt').textContent = p.ok; }
  if (warnEl) { warnEl.value = p.warn; document.getElementById('gap-col-warn-txt').textContent = p.warn; }
  if (badEl) { badEl.value = p.bad; document.getElementById('gap-col-bad-txt').textContent = p.bad; }
};

function renderMemberRolesInputs() {
  const wrap = document.getElementById('bm-member-roles-list');
  if (!wrap) return;
  const m = state.model;
  const fp = state.familyProfile || getFamilyProfile();
  const roles = fp.member_roles || {};
  const memberNames = [];
  if (m?.is_family && Array.isArray(m.family_members) && m.family_members.length > 0) {
    m.family_members.forEach(fm => {
      if (fm?.name && !memberNames.includes(fm.name)) memberNames.push(fm.name);
    });
  } else {
    const selfName = m?.person?.name || m?.meta?.['客户姓名'] || '本人';
    memberNames.push(selfName);
  }
  const opts = [
    { val: 'breadwinner', label: '家庭经济支柱（按收入/负债校准）' },
    { val: 'spouse', label: '配偶（均衡基础防线）' },
    { val: 'child', label: '未成年子女（免定寿考核·重医疗重疾）' },
    { val: 'elder', label: '父母长辈（免定寿/重疾·重防癌意外）' },
  ];
  wrap.innerHTML = memberNames.map((name, idx) => {
    const cur = roles[name] || 'breadwinner';
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;background:var(--light);border-radius:8px;border:1px solid var(--line);gap:10px;">
        <span style="font-size:13px;font-weight:700;color:var(--ink);">👤 ${esc(name)}</span>
        <select class="json-search-input bm-member-role-select" data-member-name="${esc(name)}" id="bm-member-role-${idx}" style="font-size:12.5px;padding:5px 8px;min-width:210px;">
          ${opts.map(o => `<option value="${o.val}" ${cur === o.val ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
        </select>
      </div>
    `;
  }).join('');
}

window.openBenchmarkModal = function () {
  closeToolsDropdown();
  const bm = state.benchmarks || getBenchmarks();
  const dEl = document.getElementById('bm-disease');
  const mEl = document.getElementById('bm-medical');
  const tEl = document.getElementById('bm-tax');
  const deathEl = document.getElementById('bm-death');
  const accEl = document.getElementById('bm-accident');
  const bdayEl = document.getElementById('bm-client-birthday');
  if (dEl) dEl.value = bm.disease_wan || 30;
  if (mEl) mEl.value = bm.medical_wan || 100;
  if (tEl) tEl.value = bm.tax_yuan || 14400;
  if (deathEl) deathEl.value = bm.death_wan || 100;
  if (accEl) accEl.value = bm.accident_wan || 200;
  if (bdayEl) bdayEl.value = getClientBirthday();

  const fp = state.familyProfile || getFamilyProfile();
  const incEl = document.getElementById('bm-annual-income');
  const debtEl = document.getElementById('bm-total-debt');
  if (incEl) incEl.value = fp.annual_income_wan !== '' && fp.annual_income_wan != null ? fp.annual_income_wan : '';
  if (debtEl) debtEl.value = fp.debt_wan !== '' && fp.debt_wan != null ? fp.debt_wan : '';
  renderMemberRolesInputs();

  const gc = state.gapColors || getGapColors();
  const okEl = document.getElementById('gap-col-ok');
  const warnEl = document.getElementById('gap-col-warn');
  const badEl = document.getElementById('gap-col-bad');
  if (okEl) {
    okEl.value = gc.ok || '#10B981';
    document.getElementById('gap-col-ok-txt').textContent = okEl.value;
    okEl.oninput = (e) => document.getElementById('gap-col-ok-txt').textContent = e.target.value;
  }
  if (warnEl) {
    warnEl.value = gc.warn || '#F59E0B';
    document.getElementById('gap-col-warn-txt').textContent = warnEl.value;
    warnEl.oninput = (e) => document.getElementById('gap-col-warn-txt').textContent = e.target.value;
  }
  if (badEl) {
    badEl.value = gc.bad || '#EF4444';
    document.getElementById('gap-col-bad-txt').textContent = badEl.value;
    badEl.oninput = (e) => document.getElementById('gap-col-bad-txt').textContent = e.target.value;
  }

  switchBenchmarkTab('amount');
  const modal = document.getElementById('benchmarkSettingsModal');
  if (modal) modal.style.display = 'flex';
};

window.closeBenchmarkModal = function () {
  const modal = document.getElementById('benchmarkSettingsModal');
  if (modal) modal.style.display = 'none';
};

window.submitBenchmarkSettings = function () {
  const dVal = parseFloat(document.getElementById('bm-disease')?.value) || 30;
  const mVal = parseFloat(document.getElementById('bm-medical')?.value) || 100;
  const tVal = parseFloat(document.getElementById('bm-tax')?.value) || 14400;
  const deathVal = parseFloat(document.getElementById('bm-death')?.value) || 100;
  const accVal = parseFloat(document.getElementById('bm-accident')?.value) || 200;
  const bdayVal = document.getElementById('bm-client-birthday')?.value;

  if (bdayVal !== undefined && bdayVal !== null) {
    state.clientBirthday = bdayVal.trim();
    if (state.clientBirthday) {
      localStorage.setItem('poi_client_birthday', state.clientBirthday);
    } else {
      localStorage.removeItem('poi_client_birthday');
    }
  }

  const newBm = {
    disease_wan: dVal,
    medical_wan: mVal,
    tax_yuan: tVal,
    death_wan: deathVal,
    accident_wan: accVal,
  };

  const incRaw = document.getElementById('bm-annual-income')?.value?.trim();
  const debtRaw = document.getElementById('bm-total-debt')?.value?.trim();
  const memberRoles = { ...(state.familyProfile?.member_roles || {}) };
  document.querySelectorAll('.bm-member-role-select').forEach(sel => {
    const mName = sel.getAttribute('data-member-name');
    if (mName) memberRoles[mName] = sel.value || 'breadwinner';
  });
  saveFamilyProfile({
    annual_income_wan: incRaw !== '' && incRaw != null ? parseFloat(incRaw) : '',
    debt_wan: debtRaw !== '' && debtRaw != null ? parseFloat(debtRaw) : '',
    member_roles: memberRoles,
  });

  const newGc = {
    ok: document.getElementById('gap-col-ok')?.value || '#10B981',
    warn: document.getElementById('gap-col-warn')?.value || '#F59E0B',
    bad: document.getElementById('gap-col-bad')?.value || '#EF4444',
  };

  saveBenchmarks(newBm);
  saveGapColors(newGc);
  if (state.config) {
    state.config.preferences = collectCurrentPreferences();
    poiStore.save({ config: state.config, raw: state.raw || null, model: state.model || null });
  }
  closeBenchmarkModal();
  renderGap();
  renderCoverageBarChart();
  recomputePortfolioEvaluation();
};

window.resetDefaultBenchmarks = function () {
  saveBenchmarks({ ...DEFAULT_BENCHMARKS });
  saveFamilyProfile({ ...DEFAULT_FAMILY_PROFILE, member_roles: {} });
  saveGapColors({ ...DEFAULT_GAP_COLORS });
  const bm = state.benchmarks;
  const dEl = document.getElementById('bm-disease');
  const mEl = document.getElementById('bm-medical');
  const tEl = document.getElementById('bm-tax');
  const deathEl = document.getElementById('bm-death');
  const accEl = document.getElementById('bm-accident');
  const incEl = document.getElementById('bm-annual-income');
  const debtEl = document.getElementById('bm-total-debt');
  if (dEl) dEl.value = bm.disease_wan;
  if (mEl) mEl.value = bm.medical_wan;
  if (tEl) tEl.value = bm.tax_yuan;
  if (deathEl) deathEl.value = bm.death_wan;
  if (accEl) accEl.value = bm.accident_wan;
  if (incEl) incEl.value = '';
  if (debtEl) debtEl.value = '';
  renderMemberRolesInputs();

  applyGapColorPreset('classic');
  renderGap();
  renderCoverageBarChart();
  recomputePortfolioEvaluation({ force: true });
};

function fmtProdAmt(amt) {
  if (!amt || amt === '-' || amt === '0' || amt === '0.00') return '已覆盖';
  if (typeof amt === 'string') {
    // 移除括号说明（如 (年度保费计划) 等）和 /年 后缀
    let clean = amt.replace(/\s*\([^)]*\)/g, '').replace(/\/年/g, '').trim();
    if (clean.includes('万') || clean.includes('元') || clean.includes('已覆盖') || clean.includes('团险')) return clean;
    amt = clean;
  }
  const num = typeof amt === 'number' ? amt : parse_amount(amt);
  if (!num || isNaN(num)) return typeof amt === 'string' ? amt : '已覆盖';
  if (num >= 10000) {
    const w = num / 10000;
    return (w % 1 === 0 ? w : w.toFixed(2).replace(/\.?0+$/, '')) + ' 万元';
  }
  return num.toLocaleString() + ' 元';
}

/* ---------- 配置完整度全景计算与渲染（SVG 环形仪表 + 子弹进度条 + 家庭热力矩阵） ---------- */
function computeCompletenessView(targetModel, customBenchmarks) {
  const bm = {
    death_wan: 100,
    accident_wan: customBenchmarks?.accident_wan ?? 200,
    disease_wan: 20,
    medical_wan: 100,
    tax_yuan: 14400,
    ...(customBenchmarks || state.benchmarks || getBenchmarks() || {}),
  };

  const dims = targetModel?.person?.dimensions || {};
  const personal = targetModel?.person?.personal || [];
  const survDetail = targetModel?.coverage_detail?.['生存金责任'] || {};
  const cvTotal = targetModel?.financials?.['现金价值合计'] || 0;

  const deathDim = dims['身故'] || {};
  const disDim = dims['疾病'] || {};
  const medDim = dims['医疗'] || {};
  const survDim = dims['生存金'] || {};
  const taxDim = dims['节税'] || {};

  const parseDimAmtLocal = (v, overrideTxt = null) => {
    const txt = String(overrideTxt !== null ? overrideTxt : (v?.text || '')).replace(/[,，\s*]/g, '');
    if (txt && txt !== '0' && txt !== '-' && txt !== '已覆盖' && txt !== '仅团体') {
      const mRange = txt.match(/([\d.]+)(万|元)?[~～—-]([\d.]+)(万|元)?/);
      if (mRange) {
        const u2 = mRange[4] || (txt.includes('万') ? '万' : '');
        const val = parseFloat(mRange[3]) || 0;
        return u2 === '万' ? val * 10000 : val;
      }
      const mWan = txt.match(/([\d.]+)万/);
      if (mWan) return (parseFloat(mWan[1]) || 0) * 10000;
      const mYuan = txt.match(/([\d.]+)元/);
      if (mYuan) return parseFloat(mYuan[1]) || 0;
      const mNum = txt.match(/([\d.]+)/);
      if (mNum) return parseFloat(mNum[1]) || 0;
    }
    return typeof v?.amount === 'number' && !isNaN(v.amount) ? v.amount : 0;
  };

  const isGroupOnlyDim = (d, actual) => {
    const pLen = (d?.policies || []).length;
    const gLen = (d?.group_policies || []).length;
    return d?.status === '仅团体' || (pLen === 0 && gLen > 0 && actual === 0);
  };

  const makeItem = (key, label, weight, actual, target, dObj) => {
    const groupOnly = isGroupOnlyDim(dObj, actual);
    const rawRatio = target > 0 ? actual / target : (actual > 0 ? 1 : 0);
    let ratio = Math.min(Math.max(rawRatio, 0), 1);
    if (groupOnly) ratio = Math.min(Math.max(ratio, 0.5), 0.5);
    const gap = Math.max(0, target - actual);
    const status = ratio >= 1 ? 'ok' : (ratio > 0 || groupOnly ? 'warn' : 'bad');
    return { key, label, weight, actual, target, rawRatio, ratio, gap, status, groupOnly };
  };

  const pureDeathActual = typeof deathDim.pure_amount === 'number' ? deathDim.pure_amount : parseDimAmtLocal(deathDim, deathDim.pure_text);
  const accDeathActual = typeof deathDim.accident_amount === 'number' ? deathDim.accident_amount : Math.max(pureDeathActual, parseDimAmtLocal(deathDim, deathDim.accident_text));
  const diseaseActual = parseDimAmtLocal(disDim);
  const medicalActual = parseDimAmtLocal(medDim);
  const taxActual = parseDimAmtLocal(taxDim);

  const hasFutureSurv = ['未来年金明细', '未来关爱金/特别保险金明细', '未来满期保险金明细']
    .some(k => Array.isArray(survDetail[k]?.金额) && survDetail[k].金额.some(v => (parseFloat(v) || 0) > 0));
  const hasSurvAmt = parseDimAmtLocal(survDim) > 0 || cvTotal >= 50000;
  const hasSurvPolicy = (survDim.policies || []).length > 0 || personal.some(p => {
    if (p.is_rider || p.主附险 === '附加险') return false;
    const cat = String(p.险种类别 || '');
    const nm = String(p.保险条款名称 || '');
    return cat.includes('年金') || cat.includes('两全') || nm.includes('年金') || nm.includes('养老');
  });
  let survRatio = 0;
  let survDesc = '待规划';
  if (hasFutureSurv || hasSurvAmt) {
    survRatio = 1;
    survDesc = '已规划现金流';
  } else if (hasSurvPolicy) {
    survRatio = 0.6;
    survDesc = '已配置待明晰';
  }
  const survItem = {
    key: 'survival',
    label: '生存规划',
    weight: 10,
    actual: survRatio,
    target: 1,
    rawRatio: survRatio,
    ratio: survRatio,
    gap: survRatio < 1 ? 1 : 0,
    status: survRatio >= 1 ? 'ok' : (survRatio > 0 ? 'warn' : 'bad'),
    groupOnly: false,
    descText: survDesc,
  };

  const items = [
    makeItem('pure_death', '纯身故', 20, pureDeathActual, (bm.death_wan || 100) * 10000, deathDim),
    makeItem('accident_death', '意外身故', 10, accDeathActual, (bm.accident_wan || 200) * 10000, deathDim),
    makeItem('disease', '重大疾病', 25, diseaseActual, (bm.disease_wan || 20) * 10000, disDim),
    makeItem('medical', '住院医疗', 25, medicalActual, (bm.medical_wan || 100) * 10000, medDim),
    survItem,
    makeItem('tax', '税务优化', 10, taxActual, bm.tax_yuan || 14400, taxDim),
  ];

  const totalW = items.reduce((s, it) => s + it.weight, 0) || 100;
  const score = Math.round((items.reduce((s, it) => s + it.ratio * it.weight, 0) / totalW) * 100);
  return {
    score,
    okCount: items.filter(it => it.status === 'ok').length,
    warnCount: items.filter(it => it.status === 'warn').length,
    badCount: items.filter(it => it.status === 'bad').length,
    totalCount: items.length,
    items,
  };
}

function fmtCompShortAmt(yuan) {
  const n = Number(yuan) || 0;
  if (n <= 0) return '0';
  if (n >= 1e8) {
    const y = n / 1e8;
    return `${y % 1 === 0 ? y : y.toFixed(2).replace(/\.?0+$/, '')}亿`;
  }
  if (n >= 10000) {
    const w = n / 10000;
    return `${w % 1 === 0 ? w : w.toFixed(2).replace(/\.?0+$/, '')}万`;
  }
  return `${Math.round(n).toLocaleString()}元`;
}

function generateCompletenessHtml(targetModel) {
  const comp = computeCompletenessView(targetModel);
  const r = 42;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - Math.max(0, Math.min(comp.score, 100)) / 100);
  const ringColor = comp.score >= 80
    ? 'var(--gap-ok, #10B981)'
    : (comp.score >= 50 ? 'var(--gap-warn, #F59E0B)' : 'var(--gap-bad, #EF4444)');

  const STANDARD_MARK_PCT = 100 / 3;
  const rowsHtml = comp.items.map(it => {
    const isFlag = it.key === 'survival';
    const effectiveRatio = isFlag
      ? it.ratio
      : (it.groupOnly ? Math.max(it.rawRatio, it.ratio) : it.rawRatio);
    const barPct = Math.min(100, Math.max(0, +(effectiveRatio * STANDARD_MARK_PCT).toFixed(2)));
    const pctTitle = (!isFlag && it.rawRatio > 1)
      ? `${it.label}：达到标准额度的 ${Math.round(it.rawRatio * 100)}%（已达标）`
      : `${it.label}：完成度 ${Math.round(it.ratio * 100)}%`;

    let metaHtml = '';
    if (isFlag) {
      metaHtml = `<span class="bullet-gap-text ${it.status}">${esc(it.descText)} (${Math.round(it.ratio * 100)}%)</span>`;
    } else if (it.groupOnly) {
      metaHtml = `<span class="bullet-group-tag">仅团险</span><span class="bullet-gap-text warn">建议补个人长险</span>`;
    } else if (it.status === 'ok') {
      metaHtml = `<span>${fmtCompShortAmt(it.actual)} / ${fmtCompShortAmt(it.target)}</span><span class="bullet-gap-text ok">已达标 ✓</span>`;
    } else if (it.actual > 0) {
      metaHtml = `<span>${fmtCompShortAmt(it.actual)} / ${fmtCompShortAmt(it.target)}</span><span class="bullet-gap-text warn">缺口 ${fmtCompShortAmt(it.gap)}</span>`;
    } else {
      metaHtml = `<span>0 / ${fmtCompShortAmt(it.target)}</span><span class="bullet-gap-text bad">缺失</span>`;
    }

    return `
      <div class="bullet-row" data-comp-key="${it.key}">
        <div class="bullet-label">${esc(it.label)}</div>
        <div class="bullet-track" title="${esc(pctTitle)}">
          <div class="bullet-fill ${it.status}" style="width:${barPct}%;"></div>
          <div class="bullet-target-mark" title="达标基准线 (100%)"></div>
        </div>
        <div class="bullet-meta">${metaHtml}</div>
      </div>
    `;
  }).join('');

  return `
    <div class="completeness-panel">
      <div class="completeness-gauge-card">
        <div class="completeness-ring-wrap">
          <svg class="completeness-ring-svg" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="${r}" fill="none" stroke="#E2E8F0" stroke-width="9"></circle>
            <circle cx="50" cy="50" r="${r}" fill="none" stroke="${ringColor}" stroke-width="9"
              stroke-linecap="round" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}"></circle>
          </svg>
          <div class="completeness-ring-center">
            <div class="completeness-ring-pct">${comp.score}<small>%</small></div>
            <div class="completeness-ring-label">配置完整度</div>
          </div>
        </div>
        <div class="completeness-counts-row">
          <span class="comp-cnt-pill ok">${comp.okCount} 达标</span>
          <span class="comp-cnt-pill warn">${comp.warnCount} 待补</span>
          <span class="comp-cnt-pill bad">${comp.badCount} 缺失</span>
        </div>
      </div>
      <div class="bullet-list">
        ${rowsHtml}
      </div>
    </div>
  `;
}

function generateFamilyCompletenessMatrixHtml(m) {
  const members = m?.family_members || [];
  if (!m?.is_family || members.length < 2) return '';

  const rows = members.map((mem, idx) => {
    const memModel = (m.members_models && m.members_models[idx]) ? m.members_models[idx] : m;
    const comp = computeCompletenessView(memModel);
    const memStyle = getMemberStyle(mem.name);
    const displayName = getMaskedName(mem.name);
    const cells = comp.items.map(it => {
      const pct = Math.round(it.ratio * 100);
      const txt = it.key === 'survival'
        ? it.descText
        : (it.groupOnly ? '仅团险' : (it.status === 'ok' ? `${fmtCompShortAmt(it.actual)} ✓` : `${pct}%`));
      return `<td><span class="matrix-cell-pill ${it.status}">${esc(txt)}</span></td>`;
    }).join('');
    return `
      <tr>
        <td>
          <span class="tag member-tag" style="background:${memStyle.bg};color:${memStyle.color};border:1px solid ${memStyle.border};font-size:11.5px;">
            ${esc(displayName)}
          </span>
        </td>
        <td><b>${comp.score}%</b></td>
        ${cells}
      </tr>
    `;
  }).join('');

  return `
    <div class="card family-matrix-card">
      <div class="card-header-row" style="margin-bottom:8px;">
        <div class="card-title-wrap" data-poi-click="toggleBlockCollapse" data-arg="block-family-matrix">
          <button class="block-collapse-btn" title="收起/展开"><span class="collapse-icon">▾</span></button>
          <h3>家庭配置完整度对比矩阵</h3>
        </div>
        <span style="font-size:11.5px;color:var(--gray);">横向核验家庭成员保障均衡度与经济支柱优先原则</span>
      </div>
      <div id="block-family-matrix" class="collapsible-block-content family-matrix-table-wrap">
        <table class="family-completeness-matrix">
          <thead>
            <tr>
              <th>家庭成员</th>
              <th>综合完整度</th>
              <th>纯身故</th>
              <th>意外身故</th>
              <th>重大疾病</th>
              <th>住院医疗</th>
              <th>生存规划</th>
              <th>税务优化</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `;
}

/* ---------- 全生命周期时间轴（缴费期 · 领取期 · 当年身价 双轨联动 ECharts） ---------- */
window.setLifecycleRange = function (range) {
  state.lifecycleRange = range || 'all';
  renderLifecycleTimeline();
};

window.setLifecycleMember = function (idx) {
  state.lifecycleMemberIdx = Number(idx) || 0;
  renderLifecycleTimeline();
};

function buildFallbackLifecycleFromModel(targetModel) {
  const curY = new Date().getFullYear();
  const annual = targetModel?.financials?.annual || {};
  const surv = targetModel?.coverage_detail?.['生存金责任'] || {};
  const dims = targetModel?.person?.dimensions || {};
  const yearsSet = new Set([curY]);
  (annual.years || []).forEach(y => {
    const yn = parseInt(String(y).match(/\d{4}/)?.[0] || '0', 10);
    if (yn >= curY) yearsSet.add(yn);
  });
  ['未来关爱金/特别保险金明细', '未来年金明细', '未来满期保险金明细'].forEach(k => {
    (surv[k]?.年度 || []).forEach(y => {
      const yn = parseInt(String(y).match(/\d{4}/)?.[0] || '0', 10);
      if (yn >= curY) yearsSet.add(yn);
    });
  });
  const endY = Math.max(curY + 9, Math.min(Math.max(...Array.from(yearsSet), curY + 29), curY + 75));
  const years = [];
  for (let y = curY; y <= endY; y++) years.push(y);
  const idxMap = new Map(years.map((y, i) => [y, i]));
  const premiums = new Array(years.length).fill(0);
  const care_payouts = new Array(years.length).fill(0);
  const annuity_payouts = new Array(years.length).fill(0);
  const maturity_payouts = new Array(years.length).fill(0);
  (annual.years || []).forEach((y, i) => {
    const yn = parseInt(String(y).match(/\d{4}/)?.[0] || '0', 10);
    const ix = idxMap.get(yn);
    if (ix !== undefined) premiums[ix] = parseFloat(annual.values?.[i]) || 0;
  });
  const fillP = (tl, arr) => (tl?.年度 || []).forEach((y, i) => {
    const yn = parseInt(String(y).match(/\d{4}/)?.[0] || '0', 10);
    const ix = idxMap.get(yn);
    if (ix !== undefined) arr[ix] += parseFloat(tl.金额?.[i]) || 0;
  });
  fillP(surv['未来关爱金/特别保险金明细'], care_payouts);
  fillP(surv['未来年金明细'], annuity_payouts);
  fillP(surv['未来满期保险金明细'], maturity_payouts);
  const pureAmt = dims['身故']?.pure_amount ?? dims['身故']?.amount ?? 0;
  const accAmt = dims['身故']?.accident_amount ?? pureAmt;
  const cvAmt = Math.max(Number(targetModel?.financials?.['现金价值合计']) || 0, (parseFloat(targetModel?.overview?.['现金价值万元']) || 0) * 10000);
  const paidBaseAmt = Math.max(Number(targetModel?.financials?.['已交保费合计']) || 0, (parseFloat(targetModel?.overview?.['累计已交保费万元']) || 0) * 10000);
  return {
    startYear: curY,
    endYear: endY,
    years,
    paid_base: paidBaseAmt,
    premiums,
    premiumEstimatedFlags: new Array(years.length).fill(false),
    care_payouts,
    annuity_payouts,
    maturity_payouts,
    cash_value_series: new Array(years.length).fill(cvAmt),
    pure_death_series: new Array(years.length).fill(pureAmt),
    accident_death_series: new Array(years.length).fill(accAmt),
    milestones: { lastPayYear: null, firstPayoutYear: null, peakMaturityYear: null, peakMaturityAmt: 0, deathDropYears: [] },
    summary: { currentPureDeath: pureAmt, currentAccDeath: accAmt, currentCashValue: cvAmt, totalFuturePremium: premiums.reduce((a, b) => a + b, 0), totalFuturePayout: 0 },
  };
}

function chooseLifecycleScale(maxAbsYuan) {
  const v = Math.abs(Number(maxAbsYuan) || 0);
  if (v >= 1e8) return { unit: '亿', divisor: 1e8 };
  if (v >= 1e7) return { unit: '千万', divisor: 1e7 };
  if (v >= 1e4) return { unit: '万', divisor: 1e4 };
  return { unit: '元', divisor: 1 };
}

function niceAxisStep(rawMax, segments = 2) {
  const seg = Math.max(1, Number(segments) || 2);
  const v = Math.abs(Number(rawMax) || 0);
  if (v <= 0) return { step: 5, max: 5 * seg };
  const target = (v * 1.12) / seg;
  const pow = Math.pow(10, Math.floor(Math.log10(target)));
  const norm = target / pow;
  const candidates = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const picked = candidates.find(c => c >= norm - 1e-9) || 10;
  const step = +(picked * pow).toPrecision(6);
  return { step, max: +(step * seg).toPrecision(6) };
}

function fmtAxisTick(val) {
  const n = Number(val) || 0;
  if (Math.abs(n) < 1e-9) return '0';
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (abs >= 1000) return `${sign}${Math.round(abs).toLocaleString('en-US')}`;
  return `${sign}${Number(abs.toFixed(2))}`;
}

function fmtLifecycleExactAmt(yuan) {
  const n = Math.abs(Number(yuan) || 0);
  if (n === 0) return '0 元';
  if (n >= 1e8) {
    const y = n / 1e8;
    return `${y % 1 === 0 ? y : y.toFixed(2).replace(/\.?0+$/, '')} 亿元`;
  }
  if (n >= 1e4) {
    const w = n / 1e4;
    return `${w % 1 === 0 ? w : w.toFixed(2).replace(/\.?0+$/, '')} 万元`;
  }
  return `${Math.round(n).toLocaleString('en-US')} 元`;
}

function renderLifecycleTimeline() {
  const m = state.model;
  const chartEl = document.getElementById('ch-lifecycle');
  if (!m || !chartEl) return;

  const isFamily = !!(m.is_family && m.family_members && m.family_members.length > 1);
  const memTabsEl = document.getElementById('lifecycle-member-tabs');
  let targetModel = m;
  let targetBirthday = getClientBirthday(m);

  if (isFamily) {
    const members = m.family_members || [];
    if (state.lifecycleMemberIdx >= members.length) state.lifecycleMemberIdx = 0;
    const idx = state.lifecycleMemberIdx;
    targetModel = (m.members_models && m.members_models[idx]) ? m.members_models[idx] : m;
    targetBirthday = targetModel.meta?.出生日期 || targetModel.person?.birthday || '';
    if (memTabsEl) {
      memTabsEl.style.display = 'inline-flex';
      memTabsEl.innerHTML = members.map((mem, i) => `
        <button type="button" class="lifecycle-seg-btn ${i === idx ? 'active' : ''}" data-poi-click="setLifecycleMember" data-idx="${i}">
          ${esc(getMaskedName(mem.name))}
        </button>
      `).join('');
    }
  } else if (memTabsEl) {
    memTabsEl.style.display = 'none';
    memTabsEl.innerHTML = '';
  }

  const rangeMode = state.lifecycleRange || 'all';
  document.querySelectorAll('#lifecycle-range-tabs .lifecycle-seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-arg') === rangeMode);
  });

  const tl = targetModel.lifecycle_timeline || buildFallbackLifecycleFromModel(targetModel);
  const allYears = tl.years || [];
  if (!allYears.length) return;

  const limitCount = rangeMode === '10' ? 10 : (rangeMode === '30' ? 30 : allYears.length);
  const sliceLen = Math.min(allYears.length, limitCount);
  const years = allYears.slice(0, sliceLen);

  const sliceAbs = (arr) => (arr || []).slice(0, sliceLen).map(v => Math.abs(parseFloat(v) || 0));
  const payRaw = sliceAbs(tl.premiums);
  const careRaw = sliceAbs(tl.care_payouts);
  const annRaw = sliceAbs(tl.annuity_payouts);
  const matRaw = sliceAbs(tl.maturity_payouts);
  const pureRaw = sliceAbs(tl.pure_death_series);
  const estFlags = (tl.premiumEstimatedFlags || []).slice(0, sliceLen);

  const fallbackCv = Math.max(Number(targetModel?.financials?.['现金价值合计']) || 0, (parseFloat(targetModel?.overview?.['现金价值万元']) || 0) * 10000);
  const cashValueRaw = (Array.isArray(tl.cash_value_series) && tl.cash_value_series.length >= sliceLen)
    ? sliceAbs(tl.cash_value_series)
    : new Array(sliceLen).fill(fallbackCv);
  const paidBase = typeof tl.paid_base === 'number'
    ? Math.max(0, tl.paid_base)
    : Math.max(Number(targetModel?.financials?.['已交保费合计']) || 0, (parseFloat(targetModel?.overview?.['累计已交保费万元']) || 0) * 10000);

  // 累计缴费、累计收益、生存总利益（领取+现价）、保险总利益（领取+身故）
  const payoutTotals = years.map((_, i) => careRaw[i] + annRaw[i] + matRaw[i]);
  const cumPayRaw = [];
  const cumPayoutRaw = [];
  const survivalTotalRaw = [];
  const insuranceTotalRaw = [];
  let runPay = paidBase;
  let runPayout = 0;
  for (let i = 0; i < years.length; i++) {
    runPay += payRaw[i];
    runPayout += payoutTotals[i];
    cumPayRaw.push(+runPay.toFixed(2));
    cumPayoutRaw.push(+runPayout.toFixed(2));
    survivalTotalRaw.push(+(runPayout + (cashValueRaw[i] || 0)).toFixed(2));
    insuranceTotalRaw.push(+(runPayout + (pureRaw[i] || 0)).toFixed(2));
  }

  // 上轨统一共享纵轴，保证 保险总利益 >= 生存总利益 >= 累计收益 与 累计缴费 的同尺对比
  const maxUpperYuan = Math.max(0, ...cumPayRaw, ...cumPayoutRaw, ...survivalTotalRaw, ...insuranceTotalRaw);
  const upperScale = chooseLifecycleScale(maxUpperYuan);

  // 下轨（年度收支）单位与双轴决策
  const maxPayoutYuan = Math.max(0, ...payoutTotals);
  const maxPayYuan = Math.max(0, ...payRaw);
  const hasBothCash = maxPayYuan > 0 && maxPayoutYuan > 0;
  const splitCashAxis = hasBothCash && (Math.max(maxPayYuan, maxPayoutYuan) / Math.min(maxPayYuan, maxPayoutYuan) > 2.5);
  const posScale = chooseLifecycleScale(maxPayoutYuan);
  const negScale = chooseLifecycleScale(maxPayYuan);
  const sharedCashScale = chooseLifecycleScale(Math.max(maxPayYuan, maxPayoutYuan));

  const scaleArr = (arr, divisor, neg = false) => arr.map(v => {
    if (v <= 0) return null;
    const scaled = (neg ? -v : v) / divisor;
    return +scaled.toFixed(4);
  });

  const cumPayoutSeriesData = cumPayoutRaw.map(v => +((v / upperScale.divisor).toFixed(4)));
  const cumPaySeriesData = cumPayRaw.map(v => +((v / upperScale.divisor).toFixed(4)));
  const survivalTotalSeriesData = survivalTotalRaw.map(v => +((v / upperScale.divisor).toFixed(4)));
  const insuranceTotalSeriesData = insuranceTotalRaw.map(v => +((v / upperScale.divisor).toFixed(4)));

  const posDivisor = splitCashAxis ? posScale.divisor : (hasBothCash ? sharedCashScale.divisor : posScale.divisor);
  const negDivisor = splitCashAxis ? negScale.divisor : (hasBothCash ? sharedCashScale.divisor : negScale.divisor);
  const paySeriesData = scaleArr(payRaw, negDivisor, true);
  const careSeriesData = scaleArr(careRaw, posDivisor, false);
  const annSeriesData = scaleArr(annRaw, posDivisor, false);
  const matSeriesData = scaleArr(matRaw, posDivisor, false);

  const msBar = document.getElementById('lifecycle-milestones-bar');
  if (msBar) {
    const ms = tl.milestones || {};
    const finalSurv = survivalTotalRaw[survivalTotalRaw.length - 1] || 0;
    const finalIns = insuranceTotalRaw[insuranceTotalRaw.length - 1] || 0;
    const pills = [
      `<span class="lifecycle-milestone-pill is-pay">💳 累计缴费：${fmtCompShortAmt(runPay)}</span>`,
      `<span class="lifecycle-milestone-pill is-payout">💰 累计收益：${fmtCompShortAmt(runPayout)}</span>`,
      `<span class="lifecycle-milestone-pill is-surv">💎 生存总利益：${fmtCompShortAmt(finalSurv)}</span>`,
      `<span class="lifecycle-milestone-pill is-ins">🛡️ 保险总利益：${fmtCompShortAmt(finalIns)}</span>`,
    ];
    if (ms.lastPayYear) {
      const age = calcAgeForYear(ms.lastPayYear, targetBirthday);
      pills.push(`<span class="lifecycle-milestone-pill is-pay">📅 缴费至 ${ms.lastPayYear}年${age ? ` (${age})` : ''}</span>`);
    }
    if (ms.firstPayoutYear) {
      const age = calcAgeForYear(ms.firstPayoutYear, targetBirthday);
      pills.push(`<span class="lifecycle-milestone-pill is-payout">🌱 ${ms.firstPayoutYear}年${age ? ` (${age})` : ''} 起领生存金</span>`);
    }
    if (ms.peakMaturityYear && ms.peakMaturityAmt > 0) {
      const age = calcAgeForYear(ms.peakMaturityYear, targetBirthday);
      pills.push(`<span class="lifecycle-milestone-pill is-mature">🎉 ${ms.peakMaturityYear}年${age ? ` (${age})` : ''} 满期 ${fmtCompShortAmt(ms.peakMaturityAmt)}</span>`);
    }
    msBar.innerHTML = pills.join('');
  }

  const footnoteEl = document.getElementById('lifecycle-footnote');
  if (footnoteEl) {
    const hasEst = estFlags.some(Boolean);
    const axisNotes = [];
    if (splitCashAxis) axisNotes.push('年度收支区左右纵轴独立刻度（左轴领取/右轴缴费）');
    footnoteEl.innerHTML = `
      <span>注：上轨展示累计缴费、累计收益（折线面积）及生存总利益（累计领取+现价）、保险总利益（累计领取+身故保额）曲线，下轨展示各年度收支明细；现金价值与身故保额按当前在案有效保单及满期日保守推演（未计未来增额/分红复利）${hasEst ? '；10 年后保费含按条款交费期间推算值' : ''}${axisNotes.length ? `；${axisNotes.join('；')}` : ''}。</span>
      <span>时间跨度：${years[0]}年 ~ ${years[years.length - 1]}年（共 ${years.length} 年）</span>
    `;
  }

  const pal = getPalette();
  const xLabels = years.map(y => {
    const age = calcAgeForYear(y, targetBirthday);
    return age ? `${y}\n${age}` : `${y}`;
  });

  const payIndices = payRaw.map((v, i) => (v > 0 ? i : -1)).filter(i => i >= 0);
  const payoutIndices = payoutTotals.map((v, i) => (v > 0 ? i : -1)).filter(i => i >= 0);
  const markAreas = [];
  if (payIndices.length > 0) {
    markAreas.push([{ xAxis: payIndices[0], itemStyle: { color: 'rgba(211, 17, 69, 0.04)' } }, { xAxis: payIndices[payIndices.length - 1] }]);
  }
  if (payoutIndices.length > 0) {
    markAreas.push([{ xAxis: payoutIndices[0], itemStyle: { color: 'rgba(16, 185, 129, 0.04)' } }, { xAxis: payoutIndices[payoutIndices.length - 1] }]);
  }

  // 构建 yAxis 列表（yAxis[0] 为上轨共享纵轴、yAxis[1] 为下轨左轴）
  const yAxes = [];
  const upperNice = niceAxisStep(maxUpperYuan / upperScale.divisor, 3);
  yAxes.push({
    type: 'value',
    gridIndex: 0,
    name: `总利益/累计(${upperScale.unit})`,
    min: 0,
    max: upperNice.max,
    interval: upperNice.step,
    nameTextStyle: { fontSize: 10, color: pal.textMain },
    axisLabel: { fontSize: 10, color: pal.textMain, formatter: fmtAxisTick },
    splitLine: { lineStyle: { type: 'dashed', color: '#E2E8F0' } },
  });

  if (splitCashAxis) {
    const posNice = niceAxisStep(maxPayoutYuan / posScale.divisor, 2);
    yAxes.push({
      type: 'value',
      gridIndex: 1,
      name: `领取(${posScale.unit})`,
      min: -posNice.max,
      max: posNice.max,
      interval: posNice.step,
      nameTextStyle: { fontSize: 10, color: '#059669', fontWeight: 700 },
      axisLabel: { fontSize: 10, color: '#059669', formatter: (v) => (v < -1e-9 ? '' : fmtAxisTick(v)) },
      splitLine: { lineStyle: { type: 'dashed', color: '#E2E8F0' } },
    });
  } else if (hasBothCash) {
    const cashStep = niceAxisStep(Math.max(maxPayYuan, maxPayoutYuan) / sharedCashScale.divisor, 2).step;
    const posSteps = Math.max(1, Math.ceil((maxPayoutYuan / sharedCashScale.divisor) / cashStep));
    const negSteps = Math.max(1, Math.ceil((maxPayYuan / sharedCashScale.divisor) / cashStep));
    yAxes.push({
      type: 'value',
      gridIndex: 1,
      name: `收支(${sharedCashScale.unit})`,
      min: +( -negSteps * cashStep ).toPrecision(6),
      max: +( posSteps * cashStep ).toPrecision(6),
      interval: cashStep,
      nameTextStyle: { fontSize: 10, color: pal.textMain },
      axisLabel: { fontSize: 10, color: pal.textMain, formatter: fmtAxisTick },
      splitLine: { lineStyle: { type: 'dashed', color: '#E2E8F0' } },
    });
  } else if (maxPayoutYuan > 0) {
    const posNice = niceAxisStep(maxPayoutYuan / posScale.divisor, 3);
    yAxes.push({
      type: 'value',
      gridIndex: 1,
      name: `领取(${posScale.unit})`,
      min: 0,
      max: posNice.max,
      interval: posNice.step,
      nameTextStyle: { fontSize: 10, color: '#059669' },
      axisLabel: { fontSize: 10, color: pal.textMain, formatter: fmtAxisTick },
      splitLine: { lineStyle: { type: 'dashed', color: '#E2E8F0' } },
    });
  } else if (maxPayYuan > 0) {
    const negNice = niceAxisStep(maxPayYuan / negScale.divisor, 3);
    yAxes.push({
      type: 'value',
      gridIndex: 1,
      name: `缴费(${negScale.unit})`,
      min: -negNice.max,
      max: 0,
      interval: negNice.step,
      nameTextStyle: { fontSize: 10, color: '#D31145' },
      axisLabel: { fontSize: 10, color: pal.textMain, formatter: fmtAxisTick },
      splitLine: { lineStyle: { type: 'dashed', color: '#E2E8F0' } },
    });
  } else {
    yAxes.push({
      type: 'value',
      gridIndex: 1,
      name: '收支(万)',
      min: 0,
      max: 10,
      interval: 5,
      nameTextStyle: { fontSize: 10, color: pal.textMain },
      axisLabel: { fontSize: 10, color: pal.textMain, formatter: fmtAxisTick },
      splitLine: { lineStyle: { type: 'dashed', color: '#E2E8F0' } },
    });
  }

  let cashRightAxisIdx = 1;
  if (splitCashAxis) {
    const negNice = niceAxisStep(maxPayYuan / negScale.divisor, 2);
    cashRightAxisIdx = yAxes.length;
    yAxes.push({
      type: 'value',
      gridIndex: 1,
      position: 'right',
      name: `缴费(${negScale.unit})`,
      min: -negNice.max,
      max: negNice.max,
      interval: negNice.step,
      nameTextStyle: { fontSize: 10, color: '#D31145', fontWeight: 700 },
      axisLabel: { fontSize: 10, color: '#D31145', formatter: (v) => (v > 1e-9 ? '' : fmtAxisTick(v)) },
      splitLine: { show: false },
    });
  }

  const hasRightAxis = splitCashAxis;
  const gridLeft = 62;
  const gridRight = hasRightAxis ? 62 : 24;
  const showZoom = years.length > 18;
  const zeroBaseline = hasBothCash ? {
    silent: true,
    symbol: 'none',
    label: { show: false },
    lineStyle: { color: '#94A3B8', type: 'solid', width: 1 },
    data: [{ yAxis: 0 }],
  } : undefined;

  const mkAreaFill = (topColor, bottomColor, fallback) => (
    typeof echarts !== 'undefined' && echarts?.graphic?.LinearGradient
      ? new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: topColor },
          { offset: 1, color: bottomColor },
        ])
      : fallback
  );

  const option = {
    animationDuration: 450,
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross', link: [{ xAxisIndex: 'all' }] },
      formatter: (params) => {
        if (!params || !params.length) return '';
        const idx = params[0].dataIndex;
        const y = years[idx];
        const age = calcAgeForYear(y, targetBirthday);
        const payVal = payRaw[idx] || 0;
        const careVal = careRaw[idx] || 0;
        const annVal = annRaw[idx] || 0;
        const matVal = matRaw[idx] || 0;
        const cumPayVal = cumPayRaw[idx] || 0;
        const cumPayoutVal = cumPayoutRaw[idx] || 0;
        const cvVal = cashValueRaw[idx] || 0;
        const survTotVal = survivalTotalRaw[idx] || 0;
        const insTotVal = insuranceTotalRaw[idx] || 0;
        const lines = [
          `<div style="font-weight:800;margin-bottom:4px;">${y}年${age ? ` (${age})` : ''}</div>`,
          `<div style="color:#6D28D9;">🛡️ 保险总利益（领取+身故）：<b>${fmtLifecycleExactAmt(insTotVal)}</b></div>`,
          `<div style="color:#1D4ED8;">💎 生存总利益（领取+现价）：<b>${fmtLifecycleExactAmt(survTotVal)}</b></div>`,
          `<div style="color:#059669;">📈 累计收益：<b>${fmtLifecycleExactAmt(cumPayoutVal)}</b></div>`,
          ...(cvVal > 0 ? [`<div style="color:#0F766E;">🏦 当年现价：<b>${fmtLifecycleExactAmt(cvVal)}</b></div>`] : []),
          `<div style="color:#E11D48;">📉 累计缴费：<b>${fmtLifecycleExactAmt(cumPayVal)}</b></div>`,
        ];
        if (payVal > 0) lines.push(`<div style="color:#E11D48;">💳 年度缴费：<b>-${fmtLifecycleExactAmt(payVal)}</b>${estFlags[idx] ? ' (推算)' : ''}</div>`);
        if (careVal > 0) lines.push(`<div style="color:#2563EB;">🎁 关爱/特别金：<b>+${fmtLifecycleExactAmt(careVal)}</b></div>`);
        if (annVal > 0) lines.push(`<div style="color:#059669;">💰 年金领取：<b>+${fmtLifecycleExactAmt(annVal)}</b></div>`);
        if (matVal > 0) lines.push(`<div style="color:#D97706;">🎉 满期给付：<b>+${fmtLifecycleExactAmt(matVal)}</b></div>`);
        return lines.join('');
      },
    },
    legend: {
      top: 0,
      left: 'center',
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { fontSize: 11, color: pal.textMain },
      data: ['保险总利益', '生存总利益', '累计收益', '累计缴费', '年度缴费', '关爱/特别金', '年金领取', '满期给付'],
    },
    axisPointer: { link: [{ xAxisIndex: 'all' }] },
    grid: [
      { left: gridLeft, right: gridRight, top: 38, height: '32%' },
      { left: gridLeft, right: gridRight, top: '50%', bottom: showZoom ? 48 : 28 },
    ],
    xAxis: [
      {
        type: 'category',
        gridIndex: 0,
        data: xLabels,
        axisLabel: { show: false },
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#CBD5E1' } },
      },
      {
        type: 'category',
        gridIndex: 1,
        data: xLabels,
        axisLabel: { fontSize: 10, color: pal.textMain, hideOverlap: true },
        axisLine: { lineStyle: { color: '#CBD5E1' } },
      },
    ],
    yAxis: yAxes,
    dataZoom: showZoom ? [
      { type: 'inside', xAxisIndex: [0, 1], start: 0, end: 100 },
      { type: 'slider', xAxisIndex: [0, 1], bottom: 4, height: 18, start: 0, end: 100 },
    ] : [],
    series: [
      {
        name: '保险总利益',
        type: 'line',
        xAxisIndex: 0,
        yAxisIndex: 0,
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 2, color: '#7C3AED' },
        itemStyle: { color: '#7C3AED' },
        data: insuranceTotalSeriesData,
      },
      {
        name: '生存总利益',
        type: 'line',
        xAxisIndex: 0,
        yAxisIndex: 0,
        smooth: 0.25,
        symbol: 'none',
        lineStyle: { width: 2.2, color: '#2563EB' },
        itemStyle: { color: '#2563EB' },
        areaStyle: { color: mkAreaFill('rgba(37, 99, 235, 0.14)', 'rgba(37, 99, 235, 0.01)', 'rgba(37, 99, 235, 0.09)') },
        data: survivalTotalSeriesData,
      },
      {
        name: '累计收益',
        type: 'line',
        xAxisIndex: 0,
        yAxisIndex: 0,
        smooth: 0.25,
        symbol: 'none',
        lineStyle: { width: 2.2, color: '#10B981' },
        itemStyle: { color: '#10B981' },
        areaStyle: { color: mkAreaFill('rgba(16, 185, 129, 0.26)', 'rgba(16, 185, 129, 0.03)', 'rgba(16, 185, 129, 0.16)') },
        data: cumPayoutSeriesData,
      },
      {
        name: '累计缴费',
        type: 'line',
        xAxisIndex: 0,
        yAxisIndex: 0,
        smooth: 0.25,
        symbol: 'none',
        lineStyle: { width: 2, color: '#D31145' },
        itemStyle: { color: '#D31145' },
        areaStyle: { color: mkAreaFill('rgba(211, 17, 69, 0.18)', 'rgba(211, 17, 69, 0.02)', 'rgba(211, 17, 69, 0.12)') },
        data: cumPaySeriesData,
      },
      {
        name: '年度缴费',
        type: 'bar',
        xAxisIndex: 1,
        yAxisIndex: cashRightAxisIdx,
        stack: 'pay',
        barMaxWidth: 16,
        barMinHeight: 3,
        itemStyle: { color: '#D31145', borderRadius: [0, 0, 3, 3] },
        markArea: markAreas.length ? { silent: true, data: markAreas } : undefined,
        markLine: zeroBaseline,
        data: paySeriesData,
      },
      {
        name: '关爱/特别金',
        type: 'bar',
        xAxisIndex: 1,
        yAxisIndex: 1,
        stack: 'payout',
        barMaxWidth: 16,
        barMinHeight: 3,
        itemStyle: { color: '#2563EB', borderRadius: [2, 2, 0, 0] },
        data: careSeriesData,
      },
      {
        name: '年金领取',
        type: 'bar',
        xAxisIndex: 1,
        yAxisIndex: 1,
        stack: 'payout',
        barMaxWidth: 16,
        barMinHeight: 3,
        itemStyle: { color: '#10B981', borderRadius: [2, 2, 0, 0] },
        data: annSeriesData,
      },
      {
        name: '满期给付',
        type: 'bar',
        xAxisIndex: 1,
        yAxisIndex: 1,
        stack: 'payout',
        barMaxWidth: 16,
        barMinHeight: 3,
        itemStyle: { color: '#D97706', borderRadius: [3, 3, 0, 0] },
        label: {
          show: true,
          position: 'top',
          fontSize: 10,
          fontWeight: 700,
          color: '#B45309',
          formatter: (p) => (p.value > 0 ? fmtLifecycleExactAmt(matRaw[p.dataIndex]).replace(/\s+/g, '') : ''),
        },
        data: matSeriesData,
      },
    ],
  };

  mkChart('ch-lifecycle', option);
}

/* ---------- 保障概览（保障维度金字塔 + 保障额度覆盖 左右双子Block，支持多被保人） ---------- */
function renderCoverageOverview() {
  const m = state.model;
  if (!m) return;

  const container = document.getElementById('coverage-overview-container');
  if (!container) return;

  const bm = state.benchmarks || getBenchmarks();
  const order = ['身故', '疾病', '生存金', '节税'];
  const cls = { '已覆盖': 'ok', '仅团体': 'warn', '可补充': 'warn', '缺失': 'bad' };
  const label = { '已覆盖': '已覆盖', '仅团体': '仅团体', '可补充': '可补充', '缺失': '缺失' };

  // 深度文字建议生成器（纯净自然表达，不带机械基准对比标语）
  const getActuarialAdvice = (d, v) => {
    const st = v.status || '缺失';
    const txt = v.text || '0';
    if (d === '身故') {
      const pTxt = v.pure_text || txt || '0元';
      const aTxt = v.accident_text || txt || '0元';
      const pAmt = v._pureAmt || 0;
      const aAmt = v._accAmt || 0;
      if (st === '已覆盖') return `纯身故 ${pTxt} · 意外身故 ${aTxt}，含寿险与意外高额覆盖，家庭支柱责任保障充足。`;
      if (st === '仅团体') return `仅雇主团险覆盖身故/意外，离职失效，建议补充个人长期定寿与综合意外险。`;
      if (st === '可补充') {
        if (pAmt === 0 && aAmt > 0) {
          return `当前仅配置意外身故 ${aTxt}（疾病身故无赔付），建议补充个人定期寿险或终身寿险补齐纯身故保障。`;
        }
        return `当前纯身故 ${pTxt} · 意外身故 ${aTxt}，建议适度补充个人定期寿险、终身寿险或综合意外险。`;
      }
      return '未配置身故及意外身故责任，无法抵御极端身故风险，建议优先补充定寿与综合意外险。';
    }
    if (d === '疾病') {
      if (st === '已覆盖') return `重疾保额 ${txt}，大病给付与收入补偿防线扎实；建议关注轻中症多次赔付与保额通胀递增。`;
      if (st === '可补充' || st === '仅团体') return `当前重疾保额 ${txt}，大病风险抵御仍有提升空间，建议尽早补充纯保障重疾险。`;
      return '重大疾病保障缺失，面临大病医疗与收入中断损失，建议尽早补充纯保障重疾险。';
    }
    if (d === '医疗') {
      if (st === '已覆盖') return `医疗责任 ${txt}，住院自费与大病药械兜底充分；建议搭配中高端特需医疗防范高额自费风险。`;
      if (st === '可补充' || st === '仅团体') return `当前医疗保额 ${txt}，主要为基础小额医疗，建议补充百万医疗险防范高额自费支出。`;
      return '缺少医疗费用补偿，需自负医保外自费药与耗材支出。';
    }
    if (d === '生存金') {
      if (st === '已覆盖') return '年金/生存金利益明确，可提供稳定长期的确定性现金流储备。';
      return '生存金/年金现金流待规划，建议确认保单满期领取利益。';
    }
    if (d === '节税') {
      if (st === '已覆盖') return `节税额度已配置 ${txt}，充分享受个人养老金与税优健康险个税抵扣红利。`;
      if (st === '仅团体' || st === '可补充') return `当前节税额度 ${txt}，未达顶格个税抵扣限额，建议补充个人养老金或税优健康险。`;
      return '尚未配置税优健康险或个人养老金保单，建议利用政策额度降税增保。';
    }
    return '暂无解读';
  };

  const renderSinglePersonDimGrid = (targetModel, memberIdx = null) => {
    const memberAttr = (memberIdx !== null && memberIdx !== undefined) ? ` data-idx="${memberIdx}"` : '';
    const dims = targetModel.person?.dimensions || {};
    const diseaseMin = (bm.disease_wan || 30) * 10000;
    const medicalMin = (bm.medical_wan || 100) * 10000;
    const taxMin = bm.tax_yuan || 14400;
    const deathMin = (bm.death_wan || 100) * 10000;

    function parseDimAmount(v, overrideText = null) {
      if (!v && !overrideText) return 0;
      const txt = String(overrideText !== null ? overrideText : (v?.text || '')).replace(/[,，\s*]/g, '');
      if (txt && txt !== '0' && txt !== '-' && txt !== '已覆盖' && txt !== '仅团体') {
        const mRange = txt.match(/([\d.]+)(万|元)?[~～—-]([\d.]+)(万|元)?/);
        if (mRange) {
          const u2 = mRange[4] || (txt.includes('万') ? '万' : '');
          const val = parseFloat(mRange[3]) || 0;
          return u2 === '万' ? val * 10000 : val;
        }
        const mWan = txt.match(/([\d.]+)万/);
        if (mWan) return (parseFloat(mWan[1]) || 0) * 10000;
        const mYuan = txt.match(/([\d.]+)元/);
        if (mYuan) return parseFloat(mYuan[1]) || 0;
        const mNum = txt.match(/([\d.]+)/);
        if (mNum) return parseFloat(mNum[1]) || 0;
      }
      if (overrideText === null && typeof v?.amount === 'number' && !isNaN(v.amount)) return v.amount;
      return 0;
    }

    return order.map(d => {
      const v = dims[d] || {};
      let st = v.status || '缺失';

      // 动态依据当前配置基准重新计算状态
      const amt = parseDimAmount(v);
      let pureAmt = 0;
      let accAmt = 0;
      let pureText = v.pure_text || v.text || '0元';
      let accText = v.accident_text || v.text || '0元';

      if (d === '疾病') {
        if (amt >= diseaseMin) st = '已覆盖';
        else if (amt > 0 || (v.policies || []).length > 0 || (v.group_policies || []).length > 0) st = '可补充';
        else st = '缺失';
      } else if (d === '医疗') {
        if (amt >= medicalMin) st = '已覆盖';
        else if (amt > 0 || (v.policies || []).length > 0 || (v.group_policies || []).length > 0) st = '可补充';
        else st = '缺失';
      } else if (d === '节税') {
        const hasPersonal = (v.policies || []).length > 0;
        const hasGroup = (v.group_policies || []).length > 0;
        if (amt >= taxMin) {
          st = '已覆盖'; // 绿色已达标
        } else if (amt > 0 || hasPersonal || hasGroup) {
          st = '可补充'; // 黄色未满额（未满 14400 不显示绿色）
        } else {
          st = '缺失'; // 红色缺失
        }
      } else if (d === '身故') {
        pureAmt = typeof v.pure_amount === 'number' ? v.pure_amount : parseDimAmount(v, v.pure_text || v.text);
        accAmt = typeof v.accident_amount === 'number' ? v.accident_amount : Math.max(pureAmt, parseDimAmount(v, v.accident_text || v.text));
        pureText = v.pure_text || (pureAmt > 0 ? fmtProdAmt(pureAmt).replace(/\s+/g, '') : (v.text && v.text !== '0' ? v.text : '0元'));
        accText = v.accident_text || (accAmt > 0 ? fmtProdAmt(accAmt).replace(/\s+/g, '') : pureText);

        if (pureAmt >= deathMin && (deathMin > 0 || pureAmt > 0)) {
          st = '已覆盖';
        } else if (pureAmt > 0 || accAmt > 0 || (v.policies || []).length > 0) {
          st = '可补充';
        } else if ((v.group_policies || []).length > 0) {
          st = '仅团体';
        } else {
          st = '缺失';
        }
      }

      const statusCls = cls[st] || 'bad';
      let statusText = label[st] || '缺失';
      if (d === '节税') {
        if (st === '已覆盖') statusText = '已达标';
        else if (st === '仅团体' || st === '可补充') statusText = '未满额';
        else statusText = '缺失';
      } else if (d === '疾病' || d === '医疗') {
        if (st === '已覆盖') statusText = '已覆盖';
        else if (st === '可补充' || st === '仅团体') statusText = '可补充';
        else statusText = '缺失';
      }
      const pCnt = (v.policies || []).length;
      const gCnt = (v.group_policies || []).length;
      const adviceText = getActuarialAdvice(d, { ...v, status: st, pure_text: pureText, accident_text: accText, _pureAmt: pureAmt, _accAmt: accAmt });

      // 额度块内具体产品及保额列表（节税维度保留全部税优产品；其他维度排除附加险，避免重复计算与展示）
      const cleanProdName = (nm) => String(nm || '').replace(/[\u0000-\u001F\u007F-\u009F]/g, '').trim();
      const mainSources = (d === '节税')
        ? (v.source || [])
        : (v.source || []).filter(s => !s.is_rider && !String(s.名称 || '').startsWith('附加') && !String(s.名称 || '').includes('附加'));
      const mainGroupPolicies = (d === '节税')
        ? (v.group_policies || [])
        : (v.group_policies || []).filter(gp => !gp.is_rider && !String(gp.名称 || '').startsWith('附加') && !String(gp.名称 || '').includes('附加'));

      const productsListHtml = (pCnt > 0 || gCnt > 0 || mainSources.length > 0 || mainGroupPolicies.length > 0) ? `
        <div class="dim-products-list">
          ${mainSources.map(s => {
        const rawNm = cleanProdName(s.名称);
        const comp = cleanProdName(s.公司 || '保司');
        const amtStr = fmtProdAmt(s.金额);
        const isAccOnly = d === '身故' && s.death_type === 'accident';
        const subTag = isAccOnly ? '<span class="dim-prod-subtag">意外</span>' : '';
        const fullTip = d === '身故' && (s.纯身故金额 > 0 || s.意外身故金额 > 0)
          ? `${comp} · ${rawNm} (纯身故 ${fmtProdAmt(s.纯身故金额 || 0)} / 意外身故 ${fmtProdAmt(s.意外身故金额 || 0)})`
          : `${comp} · ${rawNm}${amtStr ? ` (${amtStr})` : ''}`;
        return `
            <div class="dim-product-row" data-tooltip="${esc(fullTip)}" title="${esc(fullTip)}">
              <span class="dim-prod-company" title="${esc(s.公司 || '在案保司')}">${esc(s.公司 || '保司')}</span>
              <span class="dim-prod-name" data-tooltip="${esc(fullTip)}" title="${esc(fullTip)}">${subTag}${esc(rawNm)}</span>
              <span class="dim-prod-amt">${esc(amtStr)}</span>
            </div>
            `;
      }).join('')}
          ${mainGroupPolicies.map(gp => {
        const rawNm = cleanProdName(gp.名称);
        const comp = cleanProdName(gp.公司 || '团险');
        const fullTip = `${comp} · ${rawNm} (团险覆盖)`;
        return `
            <div class="dim-product-row dim-prod-group" data-tooltip="${esc(fullTip)}" title="${esc(fullTip)}">
              <span class="dim-prod-company" style="background:#EEF2FF;color:#4338CA;border-color:#C7D2FE;" title="${esc(gp.公司 || '团险')}">${esc(gp.公司 || '团险')}</span>
              <span class="dim-prod-name" data-tooltip="${esc(fullTip)}" title="${esc(fullTip)}">${esc(rawNm)}</span>
              <span class="dim-prod-amt">团险覆盖</span>
            </div>
            `;
      }).join('')}
        </div>
      ` : `
        <div class="dim-empty-products">暂无在案主险</div>
      `;

      const amountHtml = d === '身故'
        ? `
          <div class="dim-val-dual">
            <div class="dim-val-sub">
              <span class="dim-val-sub-label">纯身故</span>
              <span class="dim-val-text">${esc(pureText)}</span>
            </div>
            <div class="dim-val-sub-divider"></div>
            <div class="dim-val-sub">
              <span class="dim-val-sub-label">意外身故</span>
              <span class="dim-val-text">${esc(accText)}</span>
            </div>
          </div>
        `
        : `<div class="dim-val-text">${esc(v.text || '0 元')}</div>`;

      return `
        <div class="dim ${statusCls}" data-dim="${d}" data-tooltip="${esc(adviceText)}" title="${esc(adviceText)}">
          <div class="dim-bg-watermark ${statusCls}">${statusText}</div>
          <div class="dim-content-box">
            <div class="dim-top-row">
              <span class="dim-name-title">${d}</span>
              <div class="dim-top-actions">
                <div class="dim-count-pill" title="个人保单 ${pCnt} 单 / 团体保单 ${gCnt} 单">
                  <span class="cnt-p">个 ${pCnt}</span> · <span class="cnt-g">团 ${gCnt}</span>
                </div>
              </div>
            </div>
            ${amountHtml}
          </div>
        </div>
      `;
    }).join('');
  };

  const isFamily = !!(m.is_family && m.family_members && m.family_members.length > 1);

  if (isFamily) {
    // 多被保人模式：顶部展示家庭配置完整度对比矩阵 + 各被保人独立保障概览卡片
    const members = m.family_members || [];
    const matrixHtml = generateFamilyCompletenessMatrixHtml(m);
    container.innerHTML = matrixHtml + members.map((mem, idx) => {
      const memModel = (m.members_models && m.members_models[idx]) ? m.members_models[idx] : m;
      const memStyle = getMemberStyle(mem.name);
      const memBuckets = getModelPolicyBuckets(memModel, mem.name);
      const memInsuredCnt = memBuckets.insuredMain.length;
      const memPersonalCnt = memBuckets.personalMain.length;
      const memGroupCnt = memBuckets.groupMain.length;
      const memFamilyCnt = memBuckets.familyMain.length;
      const memScopeText = `本人被保 ${memInsuredCnt} 件`;
      const displayName = getMaskedName(mem.name);
      const memDetail = memModel.coverage_detail || {};
      const memSummary = memModel.coverage_summary || {};
      const medSum = memSummary['医疗责任'] || {};

      return `
        <div class="card member-coverage-card" style="margin-bottom:12px;">
          <div class="card-header-row">
            <div class="card-title-wrap" data-poi-click="toggleBlockCollapse" data-arg="block-coverage-overview-${idx}">
              <button class="block-collapse-btn" title="收起/展开"><span class="collapse-icon">▾</span></button>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <h3>保障概览 · ${esc(displayName)}</h3>
                <span class="tag" style="background:${memStyle.bg};color:${memStyle.color};border:1px solid ${memStyle.border};font-size:11.5px;">
                  本人被保 ${memInsuredCnt} 份 (个人 ${memPersonalCnt} · 团体 ${memGroupCnt})
                </span>
                ${memFamilyCnt > 0 ? `<span class="tag tag-family" style="font-size:11.5px;" title="客户作为投保人为家人投保的保单不计入本人保障概览，可在下方「保单清单 → 家人」查看">为家人投保 ${memFamilyCnt} 份</span>` : ''}
              </div>
            </div>
          </div>
          <div id="block-coverage-overview-${idx}" class="collapsible-block-content">
            ${generateCompletenessHtml(memModel)}
            <!-- 模块 1 & 模块 2：保障维度 (金字塔) + 保障额度·医疗责任 Bento Grid -->
            <div class="coverage-overview-row">
              <!-- 模块 1：保障维度 (金字塔) -->
              <div class="coverage-sub-block coverage-dim-subblock">
                <div class="coverage-sub-header">
                  <span class="sub-title">🏛️ 保障维度</span>
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span class="coverage-scope-pill" title="仅统计本人作为被保人的主险保单">${memScopeText}</span>
                    <button type="button" class="mini-btn no-export dim-edit-entry-btn" data-poi-click="openProductTagModal" title="手动修改每张保单所属的保障维度类别与是否节税标记">🏷️ 调整类别 / 节税</button>
                  </div>
                </div>
                ${generatePyramidHtml(memBuckets.insuredMain, idx, mem.name)}
              </div>

              <!-- 模块 2：保障额度与医疗责任混排 Bento Grid -->
              <div class="coverage-sub-block coverage-gap-subblock coverage-bento-subblock">
                <div class="coverage-sub-header">
                  <span class="sub-title">📊 保障额度</span>
                  <div class="subhead-badges">
                    ${medSum['金额'] ? `<span class="detail-badge-pill">医疗合计 <b>${respFmtAmt(medSum['金额'])}</b></span>` : ''}
                  </div>
                </div>
                <div class="bento-coverage-grid">
                  ${renderSinglePersonDimGrid(memModel, idx)}
                  ${generateMedicalResponsibilityBentoCardsHtml(memDetail['医疗责任'] || {}, medSum, idx)}
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  } else {
    // 单被保人模式：保障概览展示 保障维度 + 保障额度·医疗责任 Bento Grid
    const rawClient = m.meta?.客户姓名 || m.person?.name || '本人';
    const buckets = getModelPolicyBuckets(m, rawClient);
    const insuredCnt = buckets.insuredMain.length;
    const personalCnt = buckets.personalMain.length;
    const groupCnt = buckets.groupMain.length;
    const familyCnt = buckets.familyMain.length;
    const scopeText = `本人被保 ${insuredCnt} 件`;
    const displayName = getMaskedName(rawClient);
    const detail = m.coverage_detail || {};
    const summary = m.coverage_summary || {};
    const medSum = summary['医疗责任'] || {};

    container.innerHTML = `
      <div class="card" style="margin-bottom:12px;">
        <div class="card-header-row">
          <div class="card-title-wrap" data-poi-click="toggleBlockCollapse" data-arg="block-coverage-overview">
            <button class="block-collapse-btn" title="收起/展开"><span class="collapse-icon">▾</span></button>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h3>保障概览 · ${esc(displayName)}</h3>
              <span class="tag tag-ok" style="font-size:11.5px;">
                本人被保 ${insuredCnt} 份 (个人 ${personalCnt} · 团体 ${groupCnt})
              </span>
              ${familyCnt > 0 ? `<span class="tag tag-family" style="font-size:11.5px;" title="客户作为投保人为家人投保的保单不计入本人保障概览，可在下方「保单清单 → 家人」查看">为家人投保 ${familyCnt} 份</span>` : ''}
            </div>
          </div>
        </div>
        <div id="block-coverage-overview" class="collapsible-block-content">
          ${generateCompletenessHtml(m)}
          <!-- 模块 1 & 模块 2：保障维度 (金字塔) + 保障额度·医疗责任 Bento Grid -->
          <div class="coverage-overview-row">
            <!-- 模块 1：保障维度 (金字塔) -->
            <div class="coverage-sub-block coverage-dim-subblock">
              <div class="coverage-sub-header">
                <span class="sub-title">🏛️ 保障维度</span>
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span class="coverage-scope-pill" title="仅统计本人作为被保人的主险保单">${scopeText}</span>
                  <button type="button" class="mini-btn no-export dim-edit-entry-btn" data-poi-click="openProductTagModal" title="手动修改每张保单所属的保障维度类别与是否节税标记">🏷️ 调整类别 / 节税</button>
                </div>
              </div>
              ${generatePyramidHtml(buckets.insuredMain, null, rawClient)}
            </div>

            <!-- 模块 2：保障额度与医疗责任混排 Bento Grid -->
            <div class="coverage-sub-block coverage-gap-subblock coverage-bento-subblock">
              <div class="coverage-sub-header">
                <span class="sub-title">📊 保障额度</span>
                <div class="subhead-badges">
                  ${medSum['金额'] ? `<span class="detail-badge-pill">医疗合计 <b>${respFmtAmt(medSum['金额'])}</b></span>` : ''}
                </div>
              </div>
              <div class="bento-coverage-grid">
                ${renderSinglePersonDimGrid(m, null)}
                ${generateMedicalResponsibilityBentoCardsHtml(detail['医疗责任'] || {}, medSum, null)}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }
}

// 兼容别名
function renderGap() {
  renderCoverageOverview();
}

/* ---------- 保障责任明细（医疗责任分栏 + 生存责任时间轴） ---------- */
function respFmtAmt(amt) {
  if (amt === undefined || amt === null || amt === '') return '—';
  const s = String(amt).replace(/,/g, '');
  const m = s.match(/^[\d.]+$/);
  if (!m) return esc(amt);
  const num = parseFloat(s);
  if (isNaN(num)) return esc(amt);
  if (num === 0) return '0.00 元';
  if (num >= 10000) {
    const w = num / 10000;
    return (w % 1 === 0 ? w : w.toFixed(2).replace(/\.?0+$/, '')) + ' 万元';
  }
  return num.toLocaleString('en-US') + ' 元';
}

function parseAmtNum(amt) {
  if (amt === undefined || amt === null || amt === '') return 0;
  const s = String(amt).replace(/,/g, '');
  const m = s.match(/[\d.]+/);
  return m ? parseFloat(m[0]) : 0;
}

function formatMedicalCardItemTitle(catCls, rawName) {
  const name = String(rawName || '').trim();
  if (!name) return '';
  let stripped = name;
  if (catCls === 'cat-general') {
    stripped = name.replace(/^一般医疗(?:\s*[-－—–·\/]\s*|\s+)?/, '');
  } else if (catCls === 'cat-critical') {
    stripped = name.replace(/^(?:重大疾病医疗|重疾医疗)(?:\s*[-－—–·\/]\s*|\s+)?/, '');
  } else if (catCls === 'cat-cancer') {
    stripped = name.replace(/^恶性肿瘤医疗(?:\s*[-－—–·\/]\s*|\s+)?/, '');
  } else if (catCls === 'cat-accident') {
    stripped = name.replace(/^意外医疗(?:\s*[-－—–·\/]\s*|\s+)?/, '');
  }
  return stripped.trim() || name;
}

function generateMedicalResponsibilityBentoCardsHtml(medical, medicalSum, memberIdx = null) {
  const memberAttr = (memberIdx !== null && memberIdx !== undefined) ? ` data-idx="${memberIdx}"` : '';
  const entries = Object.entries(medical || {});

  // 按银保信标准二级医疗分类归类：一般医疗 / 重疾医疗 / 恶性肿瘤医疗（兼容显式意外医疗）
  const cats = {
    general: { name: '一般医疗', icon: '🩺', cls: 'cat-general', items: [], sum: 0 },
    critical: { name: '重疾医疗', icon: '🧬', cls: 'cat-critical', items: [], sum: 0 },
    cancer: { name: '恶性肿瘤医疗', icon: '🎗️', cls: 'cat-cancer', items: [], sum: 0 },
    accident: { name: '意外医疗', icon: '⚡', cls: 'cat-accident', items: [], sum: 0 },
  };

  entries.forEach(([name, v]) => {
    const amtNum = parseAmtNum(v && v['金额']);
    const subs = Object.entries(v?.['三级'] || {}).filter(([sn, sa]) => sn && sn !== '-' && sa !== '' && sa !== '-');

    // 如果金额为0且无三级明细，跳过该项
    if (amtNum === 0 && subs.length === 0) return;

    let targetCat = 'general';
    if (/恶性肿瘤|癌症|防癌/.test(name)) {
      targetCat = 'cancer';
    } else if (/重大疾病|重疾|特疾|特定疾病/.test(name)) {
      targetCat = 'critical';
    } else if (name.includes('意外')) {
      targetCat = 'accident';
    } else {
      targetCat = 'general';
    }

    cats[targetCat].items.push({ name, ...v, amtNum, subs });
    cats[targetCat].sum += amtNum;
  });

  // 如果某些分栏金额为0且没有责任项，但汇总表中有，则从二级责任补充
  const sec = medicalSum?.['二级'] || {};
  Object.entries(sec).forEach(([sn, sv]) => {
    const sNum = parseAmtNum(sv);
    if (sNum <= 0) return;
    if (/恶性肿瘤|癌症|防癌/.test(sn) && cats.cancer.items.length === 0) {
      cats.cancer.sum = Math.max(cats.cancer.sum, sNum);
    } else if (/重大疾病|重疾|特疾|特定疾病/.test(sn) && cats.critical.items.length === 0) {
      cats.critical.sum = Math.max(cats.critical.sum, sNum);
    } else if (sn.includes('意外') && cats.accident.items.length === 0) {
      cats.accident.sum = Math.max(cats.accident.sum, sNum);
    } else if ((sn.includes('一般') || sn.includes('普通')) && cats.general.items.length === 0) {
      cats.general.sum = Math.max(cats.general.sum, sNum);
    }
  });

  const hasAccident = cats.accident.items.length > 0 || cats.accident.sum > 0;
  let catList = [cats.general, cats.critical, cats.cancer];
  if (hasAccident) {
    if (cats.cancer.items.length === 0 && cats.cancer.sum === 0) {
      catList = [cats.general, cats.accident, cats.critical];
    } else if (cats.critical.items.length === 0 && cats.critical.sum === 0) {
      catList = [cats.general, cats.accident, cats.cancer];
    } else {
      catList = [cats.general, cats.critical, cats.cancer, cats.accident];
    }
  }

  return catList.map(cat => {
    const hasItems = cat.items.length > 0;
    const generalHint = (cat.cls === 'cat-general' && (cat.sum >= 1000000 || hasItems))
      ? '<div class="med-cat-hint">含疾病及意外一般医疗</div>'
      : '';
    return `
      <div class="med-cat-card ${cat.cls}">
        <div class="med-cat-head">
          <div class="med-cat-name">
            <span>${cat.icon}</span>
            <span>${esc(cat.name)}</span>
          </div>
          <div class="med-cat-total">
            ${cat.sum > 0 ? respFmtAmt(cat.sum) : (hasItems ? '在案保障' : '未配置')}
          </div>
        </div>
        ${generalHint}
        ${hasItems ? `
          <div class="med-items-list">
            ${cat.items.map(item => {
              const displayTitle = formatMedicalCardItemTitle(cat.cls, item.name);
              const titleAttr = displayTitle !== item.name ? ` title="${esc(item.name)}"` : '';
              return `
              <div class="med-item-row">
                <div class="med-item-top">
                  <span class="med-item-title"${titleAttr}>${esc(displayTitle)}</span>
                  <span class="med-item-amt">${respFmtAmt(item.金额)}</span>
                </div>
                ${item.subs && item.subs.length > 0 ? `
                  <div class="med-sub-tags">
                    ${item.subs.map(([sn, sa]) => {
      const cleanName = sn.replace(/^.*?-/, '');
      return `
                        <span class="med-sub-tag">
                          ${esc(cleanName)} <b>${respFmtAmt(sa)}</b>
                        </span>
                      `;
    }).join('')}
                  </div>
                ` : ''}
              </div>
            `;
            }).join('')}
          </div>
        ` : `
          <div style="font-size:11.5px;color:var(--gray);font-style:italic;padding:4px 0;">暂无在案${cat.name}责任</div>
        `}
        <div class="med-cat-foot no-export">
          <button type="button" class="quick-plan-btn ${hasItems ? 'is-supplement' : 'is-config'}" data-poi-click="openQuickProposalPicker" data-stop="1" data-plan-source="medical" data-plan-mode="${hasItems ? 'supplement' : 'config'}" data-arg="${esc(cat.name)}"${memberAttr} title="${hasItems ? `选择产品补充 ${esc(cat.name)} 保障` : `选择产品配置 ${esc(cat.name)} 保障`}">${hasItems ? '⚡ 补充' : '＋ 配置'}</button>
        </div>
      </div>
    `;
  }).join('');
}

function generateMedicalResponsibilityHtml(medical, medicalSum) {
  const entries = Object.entries(medical || {});
  if (entries.length === 0) {
    return `<div class="cat-empty-tip" style="padding:24px;text-align:center;">暂无医疗责任明细</div>`;
  }
  return `
    <div class="med-categories-wrap">
      ${generateMedicalResponsibilityBentoCardsHtml(medical, medicalSum)}
    </div>
  `;
}

function _parseYearBoundLocal(dateStr) {
  const m = String(dateStr || '').match(/(19|20|21)\d{2}/);
  return m ? parseInt(m[0], 10) : null;
}

function _extractSurvivalCandidatesLocal(policies) {
  const seen = new Set();
  const candidates = [];
  const push = (company, name, effDate, matDate, duties) => {
    const cleanName = String(name || '').trim();
    if (!cleanName) return;
    const startYear = _parseYearBoundLocal(effDate);
    const endYear = _parseYearBoundLocal(matDate);
    let maturityTotal = 0;
    let annuityTotal = 0;
    let careTotal = 0;
    for (const r of (duties || [])) {
      const rName = String(r?.责任 || r?.名称 || '').trim();
      if (!rName) continue;
      const amt = parseAmtNum(r?.金额);
      if (amt <= 0) continue;
      if (/满期/.test(rName)) maturityTotal += amt;
      else if (/(?:普通年金|养老年金|生存年金|年金)/.test(rName)) annuityTotal += amt;
      else if (/(?:关爱金|特别保险金|特别生存金|生存保险金|生存金|教育金|祝寿金)/.test(rName)) careTotal += amt;
    }
    maturityTotal = Math.round(maturityTotal * 100) / 100;
    annuityTotal = Math.round(annuityTotal * 100) / 100;
    careTotal = Math.round(careTotal * 100) / 100;
    if (maturityTotal <= 0 && annuityTotal <= 0 && careTotal <= 0) return;
    const key = `${company || ''}|${cleanName}|${startYear ?? ''}|${endYear ?? ''}|${maturityTotal}|${annuityTotal}|${careTotal}`;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({ company: String(company || '').trim(), name: cleanName, startYear, endYear, maturityTotal, annuityTotal, careTotal });
  };
  for (const p of (policies || [])) {
    if (!p) continue;
    const items = Array.isArray(p.详情?.保障项) ? p.详情.保障项 : [];
    if (items.length > 0) {
      for (const sub of items) {
        push(p.公司 || '', sub?.条款名称 || p.保险条款名称, sub?.属性?.生效日期 || p.生效日期, sub?.属性?.满期日期 || p.满期日期, sub?.保障责任 || []);
      }
    } else {
      push(p.公司 || '', p.保险条款名称, p.生效日期, p.满期日期, p.保障责任 || []);
    }
  }
  return candidates;
}

function _solvePeriodicLocal(entries, candidates, totalField) {
  const pool = candidates
    .filter(c => c[totalField] > 0)
    .map(c => ({ company: c.company, name: c.name, startYear: c.startYear, endYear: c.endYear, total: c[totalField] }));
  const assigned = entries.map(() => []);
  if (!pool.length || !entries.length) return assigned;
  if (pool.length === 1) {
    const only = pool[0];
    entries.forEach((e, i) => { assigned[i].push({ company: only.company, name: only.name, amount: Math.round(e.amount * 100) / 100 }); });
    return assigned;
  }
  const n = entries.length;
  const rem = entries.map(e => e.amount);
  let pending = pool.slice();
  const cmp = (a, b) => {
    if (a.exactRatio !== b.exactRatio) return a.exactRatio - b.exactRatio;
    if (a.isCentExact !== b.isCentExact) return (a.isCentExact ? 1 : 0) - (b.isCentExact ? 1 : 0);
    if (a.endMatch !== b.endMatch) return (a.endMatch ? 1 : 0) - (b.endMatch ? 1 : 0);
    if (a.isContiguous !== b.isContiguous) return (a.isContiguous ? 1 : 0) - (b.isContiguous ? 1 : 0);
    return a.exactZeroCount - b.exactZeroCount;
  };
  while (pending.length > 0) {
    let best = null;
    for (let pi = 0; pi < pending.length; pi++) {
      const c = pending[pi];
      const minY = c.startYear || 0;
      const maxY = c.endYear || 9999;
      for (let L = 0; L < n; L++) {
        if (entries[L].year < minY) continue;
        for (let R = L; R < n; R++) {
          if (entries[R].year > maxY) break;
          const k = R - L + 1;
          const rate = c.total / k;
          if (rate <= 0) continue;
          let feasible = true;
          let exactZeroCount = 0;
          for (let i = L; i <= R; i++) {
            if (rem[i] < rate - 0.05) { feasible = false; break; }
            if (Math.abs(rem[i] - rate) < 0.05) exactZeroCount++;
          }
          if (!feasible || exactZeroCount === 0) continue;
          const score = {
            exactRatio: exactZeroCount / k,
            isCentExact: Math.abs(rate * 100 - Math.round(rate * 100)) < 1e-3,
            endMatch: c.endYear !== null && (entries[R].year === c.endYear - 1 || entries[R].year === c.endYear),
            isContiguous: (entries[R].year - entries[L].year) === (k - 1),
            exactZeroCount,
          };
          if (!best || cmp(score, best.score) > 0) best = { pi, L, R, rate, score };
        }
      }
    }
    if (!best) break;
    const cand = pending[best.pi];
    const amtR = Math.round(best.rate * 100) / 100;
    for (let i = best.L; i <= best.R; i++) {
      rem[i] = Math.max(0, rem[i] - best.rate);
      if (rem[i] < 0.05) rem[i] = 0;
      assigned[i].push({ company: cand.company, name: cand.name, amount: amtR });
    }
    pending.splice(best.pi, 1);
  }
  if (pending.length >= 2) {
    const active = [];
    for (let i = 0; i < n; i++) if (rem[i] > 0.05) active.push(i);
    if (active.length > 0 && active[active.length - 1] - active[0] + 1 === active.length) {
      const L = active[0], R = active[active.length - 1], k = active.length;
      if (pending.every(c => entries[L].year >= (c.startYear || 0) && entries[R].year <= (c.endYear || 9999))) {
        const sumTot = pending.reduce((s, c) => s + c.total, 0);
        const sumRem = active.reduce((s, i) => s + rem[i], 0);
        if (Math.abs(sumTot - sumRem) < 0.1 * k) {
          for (const c of pending) {
            const rate = c.total / k, amtR = Math.round(rate * 100) / 100;
            for (const i of active) {
              rem[i] = Math.max(0, rem[i] - rate);
              if (rem[i] < 0.05) rem[i] = 0;
              assigned[i].push({ company: c.company, name: c.name, amount: amtR });
            }
          }
          pending = [];
        }
      }
    }
  }
  if (pending.length === 1) {
    const only = pending[0];
    let absorbed = false;
    for (let i = 0; i < n; i++) {
      if (rem[i] > 0.05 && entries[i].year >= (only.startYear || 0) && entries[i].year <= (only.endYear || 9999)) {
        assigned[i].push({ company: only.company, name: only.name, amount: Math.round(rem[i] * 100) / 100 });
        rem[i] = 0;
        absorbed = true;
      }
    }
    if (absorbed) pending = [];
  }
  if (pending.length > 0) {
    for (let i = 0; i < n; i++) {
      if (rem[i] <= 0.05) continue;
      const eligible = pending.filter(c => entries[i].year >= (c.startYear || 0) && entries[i].year <= (c.endYear || 9999));
      if (eligible.length === 1) {
        assigned[i].push({ company: eligible[0].company, name: eligible[0].name, amount: Math.round(rem[i] * 100) / 100 });
      } else if (eligible.length > 1) {
        eligible.forEach(c => assigned[i].push({ company: c.company, name: c.name, amount: null }));
      }
    }
  }
  return assigned;
}

function _solveMaturityLocal(entries, candidates) {
  const pool = candidates.filter(c => c.maturityTotal > 0);
  const assigned = entries.map(() => []);
  if (!pool.length || !entries.length) return assigned;
  const used = new Set();
  entries.forEach((e, i) => {
    const idx = pool.findIndex((c, ci) => !used.has(ci) && c.endYear === e.year && Math.abs(c.maturityTotal - e.amount) < 0.05);
    if (idx !== -1) {
      used.add(idx);
      assigned[i].push({ company: pool[idx].company, name: pool[idx].name, amount: Math.round(pool[idx].maturityTotal * 100) / 100 });
    }
  });
  entries.forEach((e, i) => {
    if (assigned[i].length > 0) return;
    const sameYr = pool.map((c, ci) => (!used.has(ci) && c.endYear === e.year ? ci : -1)).filter(ci => ci !== -1);
    if (sameYr.length >= 2 && Math.abs(sameYr.reduce((s, ci) => s + pool[ci].maturityTotal, 0) - e.amount) < 0.05 * sameYr.length) {
      sameYr.forEach(ci => { used.add(ci); assigned[i].push({ company: pool[ci].company, name: pool[ci].name, amount: Math.round(pool[ci].maturityTotal * 100) / 100 }); });
    }
  });
  entries.forEach((e, i) => {
    if (assigned[i].length > 0) return;
    const idx = pool.findIndex((c, ci) => !used.has(ci) && Math.abs(c.maturityTotal - e.amount) < 0.05);
    if (idx !== -1) {
      used.add(idx);
      assigned[i].push({ company: pool[idx].company, name: pool[idx].name, amount: Math.round(pool[idx].maturityTotal * 100) / 100 });
    }
  });
  if (pool.length === 1) {
    entries.forEach((e, i) => {
      if (assigned[i].length === 0) assigned[i].push({ company: pool[0].company, name: pool[0].name, amount: Math.round(e.amount * 100) / 100 });
    });
  }
  return assigned;
}

function attributeSurvivalPayoutProductsLocal(survival, policies) {
  if (!survival || typeof survival !== 'object') return survival || {};
  if (!Array.isArray(policies) || policies.length === 0) return survival;
  const candidates = _extractSurvivalCandidatesLocal(policies);
  const out = { ...survival };
  const parseEntries = (obj) => {
    const yrs = obj?.年度 || [], amts = obj?.金额 || [];
    const list = [];
    for (let i = 0; i < yrs.length; i++) {
      const yNum = _parseYearBoundLocal(yrs[i]);
      if (yNum !== null) list.push({ idx: i, year: yNum, amount: parseFloat(amts[i]) || 0 });
    }
    return list;
  };
  if (out['未来年金明细']?.年度 && !Array.isArray(out['未来年金明细'].来源)) {
    const entries = parseEntries(out['未来年金明细']);
    const solved = _solvePeriodicLocal(entries, candidates, 'annuityTotal');
    const sources = out['未来年金明细'].年度.map(() => []);
    entries.forEach((e, idx) => { sources[e.idx] = solved[idx] || []; });
    out['未来年金明细'] = { ...out['未来年金明细'], 来源: sources };
  }
  for (const ck of ['未来关爱金/特别保险金明细', '未来特别保险金明细', '未来关爱金明细', '未来生存金明细']) {
    if (out[ck]?.年度 && !Array.isArray(out[ck].来源)) {
      const entries = parseEntries(out[ck]);
      const solved = _solvePeriodicLocal(entries, candidates, 'careTotal');
      const sources = out[ck].年度.map(() => []);
      entries.forEach((e, idx) => { sources[e.idx] = solved[idx] || []; });
      out[ck] = { ...out[ck], 来源: sources };
    }
  }
  if (out['未来满期保险金明细']?.年度 && !Array.isArray(out['未来满期保险金明细'].来源)) {
    const entries = parseEntries(out['未来满期保险金明细']);
    const solved = _solveMaturityLocal(entries, candidates);
    const sources = out['未来满期保险金明细'].年度.map(() => []);
    entries.forEach((e, idx) => { sources[e.idx] = solved[idx] || []; });
    out['未来满期保险金明细'] = { ...out['未来满期保险金明细'], 来源: sources };
  }
  if (!out['产品汇总']) {
    out['产品汇总'] = {
      annuity: candidates.filter(c => c.annuityTotal > 0).map(c => ({ company: c.company, name: c.name, amount: c.annuityTotal })),
      care: candidates.filter(c => c.careTotal > 0).map(c => ({ company: c.company, name: c.name, amount: c.careTotal })),
      maturity: candidates.filter(c => c.maturityTotal > 0).map(c => ({ company: c.company, name: c.name, amount: c.maturityTotal })),
    };
  }
  return out;
}

function mergePayoutSources(target, list) {
  for (const src of (list || [])) {
    if (!src || !src.name) continue;
    const key = `${src.company || ''}|${src.name}`;
    const existing = target.find(x => `${x.company || ''}|${x.name}` === key);
    if (existing) {
      if (typeof existing.amount === 'number' && typeof src.amount === 'number') {
        existing.amount = Math.round((existing.amount + src.amount) * 100) / 100;
      } else {
        existing.amount = null;
      }
    } else {
      target.push({ company: src.company || '', name: src.name, amount: typeof src.amount === 'number' ? src.amount : null });
    }
  }
}

function renderPayoutChips(sources, totalAmt, kind) {
  const cfg = kind === 'care'
    ? { cls: 'is-care', tag: '关爱金', fallback: '🎁 关爱金 / 特别生存金给付' }
    : (kind === 'maturity'
      ? { cls: 'is-mature', tag: '满期', fallback: '🎉 满期保险金给付 (保单期满确定性给付)' }
      : { cls: 'is-annuity', tag: '年金', fallback: '💰 年金领取 (确定性现金流)' });

  const list = Array.isArray(sources) ? sources.filter(s => s && s.name) : [];
  if (list.length > 0) {
    const allHaveAmount = list.every(s => typeof s.amount === 'number' && s.amount > 0);
    if (allHaveAmount) {
      return list.map(s => {
        const tip = `${cfg.tag} · ${s.company ? s.company + ' · ' : ''}${s.name} (${respFmtAmt(s.amount)})`;
        return `
          <div class="survival-timeline-chip ${cfg.cls}" title="${esc(tip)}">
            <span class="survival-chip-info">
              <span class="survival-type-tag ${cfg.cls}">${cfg.tag}</span>
              <span class="survival-prod-name">${esc(s.name)}</span>
            </span>
            <span class="survival-chip-amt ${cfg.cls}">${respFmtAmt(s.amount)}</span>
          </div>
        `;
      }).join('');
    }
    const joinedNames = list.map(s => s.name).join('、');
    const tip = `${cfg.tag} · ${joinedNames} (${respFmtAmt(totalAmt)})`;
    return `
      <div class="survival-timeline-chip ${cfg.cls}" title="${esc(tip)}">
        <span class="survival-chip-info">
          <span class="survival-type-tag ${cfg.cls}">${cfg.tag}</span>
          <span class="survival-prod-name">${esc(joinedNames)}</span>
        </span>
        <span class="survival-chip-amt ${cfg.cls}">${respFmtAmt(totalAmt)}</span>
      </div>
    `;
  }

  return `
    <div class="survival-timeline-chip ${cfg.cls}">
      <span class="survival-chip-info">
        <span class="survival-type-tag ${cfg.cls}">${cfg.tag}</span>
        <span class="survival-prod-name">${cfg.fallback}</span>
      </span>
      <span class="survival-chip-amt ${cfg.cls}">${respFmtAmt(totalAmt)}</span>
    </div>
  `;
}

function generateSurvivalResponsibilityHtml(survival, survivalSum, customBirthday, policies = null) {
  const enrichedSurvival = attributeSurvivalPayoutProductsLocal(survival, policies);
  const matureItem = (enrichedSurvival || {})['满期保险金'] || {};
  const annuityItem = (enrichedSurvival || {})['年金'] || {};
  const careItem = (enrichedSurvival || {})['关爱金/特别保险金'] || {};
  const annuityTimeline = (enrichedSurvival || {})['未来年金明细'] || {};
  const careTimeline = (enrichedSurvival || {})['未来关爱金/特别保险金明细']
    || (enrichedSurvival || {})['未来特别保险金明细']
    || (enrichedSurvival || {})['未来关爱金明细']
    || (enrichedSurvival || {})['未来生存金明细']
    || {};
  const maturityTimeline = (enrichedSurvival || {})['未来满期保险金明细'] || {};

  const annYears = annuityTimeline['年度'] || [];
  const annAmts = annuityTimeline['金额'] || [];
  const annSourcesList = annuityTimeline['来源'] || [];
  const careYears = careTimeline['年度'] || [];
  const careAmts = careTimeline['金额'] || [];
  const careSourcesList = careTimeline['来源'] || [];
  const matYears = maturityTimeline['年度'] || [];
  const matAmts = maturityTimeline['金额'] || [];
  const matSourcesList = maturityTimeline['来源'] || [];

  // 将未来年金明细、未来关爱金/特别保险金明细、未来满期保险金明细按年份聚合
  const yearMap = new Map();
  const ensureYear = (yr) => {
    const yNum = parseInt(String(yr).match(/\d{4}/)?.[0] || '0', 10);
    if (!yNum) return null;
    if (!yearMap.has(yNum)) {
      const s = String(yr);
      yearMap.set(yNum, { yearNum: yNum, yearStr: s.includes('年') ? s : `${s}年`, annAmt: 0, careAmt: 0, matAmt: 0, annSources: [], careSources: [], matSources: [] });
    }
    return yearMap.get(yNum);
  };

  annYears.forEach((yr, idx) => {
    const entry = ensureYear(yr);
    if (entry) {
      entry.annAmt += (parseFloat(annAmts[idx]) || 0);
      mergePayoutSources(entry.annSources, annSourcesList[idx]);
    }
  });
  careYears.forEach((yr, idx) => {
    const entry = ensureYear(yr);
    if (entry) {
      entry.careAmt += (parseFloat(careAmts[idx]) || 0);
      mergePayoutSources(entry.careSources, careSourcesList[idx]);
    }
  });
  matYears.forEach((yr, idx) => {
    const entry = ensureYear(yr);
    if (entry) {
      entry.matAmt += (parseFloat(matAmts[idx]) || 0);
      mergePayoutSources(entry.matSources, matSourcesList[idx]);
    }
  });

  const mergedTimelineList = Array.from(yearMap.values())
    .filter(item => (item.annAmt + item.careAmt + item.matAmt) > 0)
    .sort((a, b) => a.yearNum - b.yearNum);

  // 统计信息与汇总回退
  const annTotal = mergedTimelineList.reduce((s, x) => s + x.annAmt, 0);
  const careTotal = mergedTimelineList.reduce((s, x) => s + x.careAmt, 0);
  const matTotal = mergedTimelineList.reduce((s, x) => s + x.matAmt, 0);

  const rawMatureAmt = matureItem['金额'] || survivalSum?.['二级']?.['满期保险金'] || '0.00';
  const rawAnnuityAmt = annuityItem['金额'] || survivalSum?.['二级']?.['年金'] || '0.00';
  const rawCareAmt = careItem['金额'] || survivalSum?.['二级']?.['关爱金/特别保险金'] || '0.00';

  const matureAmt = parseAmtNum(rawMatureAmt) > 0 ? rawMatureAmt : (matTotal > 0 ? String(matTotal) : '0.00');
  const annuityAmt = parseAmtNum(rawAnnuityAmt) > 0 ? rawAnnuityAmt : (annTotal > 0 ? String(annTotal) : '0.00');
  const careAmt = parseAmtNum(rawCareAmt) > 0 ? rawCareAmt : (careTotal > 0 ? String(careTotal) : '0.00');
  const hasCareBanner = parseAmtNum(careAmt) > 0 || careTotal > 0;

  const positiveAnnAmts = mergedTimelineList.filter(x => x.annAmt > 0).map(x => x.annAmt);
  const annMin = positiveAnnAmts.length ? Math.min(...positiveAnnAmts) : 0;
  const annMax = positiveAnnAmts.length ? Math.max(...positiveAnnAmts) : 0;
  const amountVaries = positiveAnnAmts.some(a => a !== annMin);

  let payBadge = '';
  if (mergedTimelineList.length > 0) {
    const parts = [];
    if (careTotal > 0) parts.push(`关爱/特别金 ${respFmtAmt(careTotal)}`);
    if (annTotal > 0) {
      parts.push(amountVaries
        ? `年金合计 ${respFmtAmt(annTotal)} (${respFmtAmt(annMin)}~${respFmtAmt(annMax)}/年)`
        : (careTotal > 0 || matTotal > 0 ? `年金合计 ${respFmtAmt(annTotal)}` : `每年固定领取 ${respFmtAmt(annMin)}`));
    }
    if (matTotal > 0) {
      const matCnt = mergedTimelineList.filter(x => x.matAmt > 0).length;
      parts.push(annTotal > 0 || careTotal > 0 ? `满期 ${matCnt}笔共 ${respFmtAmt(matTotal)}` : `满期确定性给付合计 ${respFmtAmt(matTotal)}`);
    }
    payBadge = parts.join(' · ');
  }

  // 构建生存与满期综合时间轴 HTML
  let timelineHtml = '';
  if (mergedTimelineList.length > 0) {
    const startAge = calcAgeForYear(mergedTimelineList[0].yearStr, customBirthday);
    const endAge = calcAgeForYear(mergedTimelineList[mergedTimelineList.length - 1].yearStr, customBirthday);
    const ageSpanText = (startAge && endAge) ? ` · ${startAge}~${endAge}` : (startAge ? ` · 起领${startAge}` : '');

    timelineHtml = `
      <div>
        <div class="plan-timeline-head">
          <div class="plan-timeline-title">
            <span>📅 未来领取给付时间轴</span>
            <span class="plan-timeline-sub">(${mergedTimelineList.length}个给付年度${ageSpanText})</span>
          </div>
          ${payBadge ? `<span class="plan-timeline-pill is-survival" title="${esc(payBadge)}">${payBadge}</span>` : ''}
        </div>
        <div class="survival-timeline-scroll">
          <div class="survival-timeline-box">
            ${mergedTimelineList.map(item => {
              const totalYearAmt = item.annAmt + item.careAmt + item.matAmt;
              const hasMat = item.matAmt > 0;
              const hasAnn = item.annAmt > 0;
              const hasCare = item.careAmt > 0;
              const ageStr = calcAgeForYear(item.yearStr, customBirthday);
              return `
                <div class="survival-timeline-item ${hasMat ? 'is-mature' : ''}">
                  <div class="survival-timeline-dot"></div>
                  <div class="survival-timeline-header">
                    <div class="survival-timeline-year">
                      <span>${esc(item.yearStr)}</span>
                      ${ageStr ? `<span class="timeline-age-tag">${esc(ageStr)}</span>` : ''}
                    </div>
                    <span class="survival-timeline-amt" style="${hasMat && !hasAnn && !hasCare ? 'color:#78350F;' : ''}">+${respFmtAmt(totalYearAmt)}</span>
                  </div>
                  ${hasCare ? renderPayoutChips(item.careSources, item.careAmt, 'care') : ''}
                  ${hasAnn ? renderPayoutChips(item.annSources, item.annAmt, 'annuity') : ''}
                  ${hasMat ? renderPayoutChips(item.matSources, item.matAmt, 'maturity') : ''}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  } else {
    // 若没有年份数组，但有汇总满期金、年金或关爱金
    const hasMature = parseAmtNum(matureAmt) > 0;
    const hasAnnuity = parseAmtNum(annuityAmt) > 0;
    const hasCare = parseAmtNum(careAmt) > 0;
    const prodSum = enrichedSurvival?.['产品汇总'] || {};
    const fallbackBody = (hasMature || hasAnnuity || hasCare) ? `
      <div class="survival-timeline-box">
        ${hasCare ? `
          <div class="survival-timeline-item">
            <div class="survival-timeline-dot"></div>
            <div class="survival-timeline-header">
              <span class="survival-timeline-year">关爱金/特别保险金</span>
              <span class="survival-timeline-amt" style="color:#1D4ED8;">${respFmtAmt(careAmt)}</span>
            </div>
            ${renderPayoutChips(prodSum.care, careAmt, 'care')}
          </div>
        ` : ''}
        ${hasAnnuity ? `
          <div class="survival-timeline-item">
            <div class="survival-timeline-dot"></div>
            <div class="survival-timeline-header">
              <span class="survival-timeline-year">年金给付利益</span>
              <span class="survival-timeline-amt">${respFmtAmt(annuityAmt)}</span>
            </div>
            ${renderPayoutChips(prodSum.annuity, annuityAmt, 'annuity')}
          </div>
        ` : ''}
        ${hasMature ? `
          <div class="survival-timeline-item is-mature">
            <div class="survival-timeline-dot"></div>
            <div class="survival-timeline-header">
              <span class="survival-timeline-year">满期保险金</span>
              <span class="survival-timeline-amt" style="color:#78350F;font-weight:800;">${respFmtAmt(matureAmt)}</span>
            </div>
            ${renderPayoutChips(prodSum.maturity, matureAmt, 'maturity')}
          </div>
        ` : ''}
      </div>
    ` : `<div class="cat-empty-tip" style="padding:24px;text-align:center;">暂无未来生存金/年金领取计划</div>`;

    timelineHtml = `
      <div>
        <div class="plan-timeline-head">
          <div class="plan-timeline-title">
            <span>📅 未来领取给付时间轴</span>
            <span class="plan-timeline-sub">(${(hasMature || hasAnnuity || hasCare) ? '按保单给付汇总' : '暂无逐年明细'})</span>
          </div>
        </div>
        <div class="survival-timeline-scroll">
          ${fallbackBody}
        </div>
      </div>
    `;
  }

  return `
    <!-- 表头 KPI 指标条（展示满期 / 年金 / 关爱金） -->
    <div class="surv-kpi-banner ${hasCareBanner ? 'has-care' : ''}">
      <div class="surv-kpi-box">
        <div class="surv-kpi-title">
          <span>🏛️ 满期保险金</span>
        </div>
        <div class="surv-kpi-val">${respFmtAmt(matureAmt)}</div>
        <div class="surv-kpi-desc">期满确定性一次性给付</div>
      </div>
      <div class="surv-kpi-box kpi-annuity">
        <div class="surv-kpi-title">
          <span>📈 年金给付总额</span>
        </div>
        <div class="surv-kpi-val">${respFmtAmt(annuityAmt)}</div>
        <div class="surv-kpi-desc">长期持续稳定现金流</div>
      </div>
      ${hasCareBanner ? `
      <div class="surv-kpi-box kpi-care">
        <div class="surv-kpi-title">
          <span>🎁 关爱金/特别金</span>
        </div>
        <div class="surv-kpi-val">${respFmtAmt(careAmt)}</div>
        <div class="surv-kpi-desc">早期祝寿/特别生存给付</div>
      </div>
      ` : ''}
    </div>

    <!-- 纵向时间轴展示年金与满期综合给付 -->
    ${timelineHtml}
  `;
}

function renderMedicalResponsibility(medical, medicalSum) {
  const container = document.getElementById('medical-responsibility-container');
  const badgesEl = document.getElementById('medical-subhead-badges');
  if (!container) return;
  if (badgesEl) {
    badgesEl.innerHTML = medicalSum?.['金额'] ? `<span class="detail-badge-pill">合计 <b>${respFmtAmt(medicalSum['金额'])}</b></span>` : '';
  }
  container.innerHTML = generateMedicalResponsibilityHtml(medical, medicalSum);
}

function renderSurvivalResponsibility(survival, survivalSum) {
  const container = document.getElementById('survival-responsibility-container');
  const badgesEl = document.getElementById('survival-summary-badges') || document.getElementById('survival-subhead-badges');
  if (!container) return;

  const m = state.model;
  const isFamily = !!(m && m.is_family && m.family_members && m.family_members.length > 1);
  const sumTl = (tl) => (tl?.金额 || []).reduce((s, v) => s + (parseFloat(v) || 0), 0);

  const calcSurvivalMetrics = (survDetail, survSum) => {
    const matureItem = (survDetail || {})['满期保险金'] || {};
    const annuityItem = (survDetail || {})['年金'] || {};
    const careItem = (survDetail || {})['关爱金/特别保险金'] || {};
    const tlMat = sumTl((survDetail || {})['未来满期保险金明细']);
    const tlAnn = sumTl((survDetail || {})['未来年金明细']);
    const tlCare = sumTl((survDetail || {})['未来关爱金/特别保险金明细'] || (survDetail || {})['未来特别保险金明细'] || (survDetail || {})['未来关爱金明细'] || (survDetail || {})['未来生存金明细']);
    const rawMat = matureItem['金额'] || survSum?.['二级']?.['满期保险金'] || '0.00';
    const rawAnn = annuityItem['金额'] || survSum?.['二级']?.['年金'] || '0.00';
    const rawCare = careItem['金额'] || survSum?.['二级']?.['关爱金/特别保险金'] || '0.00';
    return {
      matureAmt: parseAmtNum(rawMat) > 0 ? rawMat : (tlMat > 0 ? String(tlMat) : '0.00'),
      annuityAmt: parseAmtNum(rawAnn) > 0 ? rawAnn : (tlAnn > 0 ? String(tlAnn) : '0.00'),
      careAmt: parseAmtNum(rawCare) > 0 ? rawCare : (tlCare > 0 ? String(tlCare) : '0.00'),
    };
  };

  if (isFamily) {
    const members = m.family_members || [];
    if (badgesEl) {
      badgesEl.innerHTML = `<span class="detail-badge-pill">家庭成员 <b>${members.length} 位</b></span>`;
    }
    container.innerHTML = members.map((mem, idx) => {
      const memModel = (m.members_models && m.members_models[idx]) ? m.members_models[idx] : m;
      const memStyle = getMemberStyle(mem.name);
      const displayName = getMaskedName(mem.name);
      const memDetail = memModel.coverage_detail || {};
      const memSummary = memModel.coverage_summary || {};
      const survDetail = memDetail['生存金责任'] || {};
      const survSum = memSummary['生存金责任'] || {};
      const { matureAmt, annuityAmt, careAmt } = calcSurvivalMetrics(survDetail, survSum);
      const memBirthday = memModel.meta?.出生日期 || memModel.person?.birthday || '';
      const memPolicies = memModel.person?.insured_policies || [...(memModel.person?.personal || []), ...(memModel.person?.group || [])];
      return `
        <div class="family-survival-member-block" style="${idx > 0 ? 'margin-top:14px;padding-top:12px;border-top:1px dashed var(--line);' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
            <span class="tag" style="background:${memStyle.bg};color:${memStyle.color};border:1px solid ${memStyle.border};font-size:11.5px;">${esc(displayName)}</span>
            <div class="subhead-badges" style="display:inline-flex;gap:6px;flex-wrap:wrap;">
              <span class="detail-badge-pill">满期 <b>${respFmtAmt(matureAmt)}</b></span>
              <span class="detail-badge-pill">年金 <b>${respFmtAmt(annuityAmt)}</b></span>
              ${parseAmtNum(careAmt) > 0 ? `<span class="detail-badge-pill">关爱/特别金 <b>${respFmtAmt(careAmt)}</b></span>` : ''}
            </div>
          </div>
          ${generateSurvivalResponsibilityHtml(survDetail, survSum, memBirthday, memPolicies)}
        </div>
      `;
    }).join('');
    return;
  }

  const { matureAmt, annuityAmt, careAmt } = calcSurvivalMetrics(survival, survivalSum);
  if (badgesEl) {
    badgesEl.innerHTML = `
      <span class="detail-badge-pill">满期 <b>${respFmtAmt(matureAmt)}</b></span>
      <span class="detail-badge-pill">年金 <b>${respFmtAmt(annuityAmt)}</b></span>
      ${parseAmtNum(careAmt) > 0 ? `<span class="detail-badge-pill">关爱/特别金 <b>${respFmtAmt(careAmt)}</b></span>` : ''}
    `;
  }
  const singlePolicies = m?.person?.insured_policies || [...(m?.person?.personal || []), ...(m?.person?.group || [])];
  container.innerHTML = generateSurvivalResponsibilityHtml(survival, survivalSum, getClientBirthday(), singlePolicies);
}

function renderCoverageDetailModules() {
  const m = state.model;
  if (!m) return;
  const detail = m.coverage_detail || {};
  const summary = m.coverage_summary || {};
  const medSum = summary['医疗责任'] || {};
  const survSum = summary['生存金责任'] || {};

  const totalBadgeEl = document.getElementById('coverage-detail-total-badge');
  if (totalBadgeEl) {
    totalBadgeEl.innerHTML = `
      <span class="tag" style="background:#EFF6FF;color:#1D4ED8;border:1px solid #DBEAFE;font-size:11.5px;">
        医疗 ${respFmtAmt(medSum['金额'])} · 生存 ${respFmtAmt(survSum['金额'])}
      </span>
    `;
  }

  renderMedicalResponsibility(detail['医疗责任'] || {}, medSum);
  renderSurvivalResponsibility(detail['生存金责任'] || {}, survSum);
}

function parseAmt2(t) {
  const mm = String(t ?? '').match(/[\d.]+/);
  return mm ? parseFloat(mm[0]) : 0;
}

/* ---------- 保费与价值 ---------- */
function renderMoney() {
  renderCoverageBarChart();
  const m = state.model, fin = m.financials;
  const pal = getPalette();
  const annual = fin?.annual || {};
  const years = annual.years || [], vals = annual.values || [];

  document.getElementById('annual-sub').textContent =
    `十年合计 ${fmtW(annual.十年合计)} · 长期合计 ${fmtW(annual.长期合计)}（至保单满期）`;

  mkChart('ch-annual', {
    tooltip: {
      trigger: 'axis',
      formatter: p => {
        const i = p[0]?.dataIndex ?? 0, y = years[i], v = vals[i];
        const age = calcAgeForYear(y);
        return `<b>${y}年${age ? ` (${age})` : ''}</b>：${fmtW(v)}`;
      }
    },
    grid: { left: 60, right: 30, top: 40, bottom: 30 },
    xAxis: {
      type: 'category',
      data: years.map(y => {
        const a = calcAgeForYear(y);
        return a ? `${y}年\n(${a})` : `${y}年`;
      }),
      axisLabel: { color: pal.textMain, interval: 0, fontSize: 10 }
    },
    yAxis: { type: 'value', name: '万元', nameTextStyle: { color: pal.textMain }, axisLabel: { color: pal.textMain } },
    series: [
      {
        name: '年度待缴保费',
        type: 'bar',
        barWidth: 22,
        data: vals.map((v, i) => ({
          value: +(v / 10000).toFixed(2),
          itemStyle: { color: i === 0 ? pal.annualBarFirst : pal.annualBar, borderRadius: 4 },
        })),
        label: {
          show: true,
          position: 'top',
          formatter: p => p.value.toFixed(2),
          fontSize: 10,
          color: pal.textMain,
          fontWeight: 'bold',
        },
      },
      {
        name: '趋势',
        type: 'line',
        smooth: true,
        data: vals.map(v => +(v / 10000).toFixed(2)),
        lineStyle: { color: pal.line, width: 2.5 },
        itemStyle: { color: pal.line },
      },
    ],
  });

  const months = fin?.monthly || [];
  const mlabels = months.map(x => x.月份), mvals = months.map(x => +(x.保费合计 || 0).toFixed(0));

  mkChart('ch-monthly', {
    tooltip: {
      trigger: 'axis',
      formatter: p => {
        const i = p[0].dataIndex, mm = months[i];
        let s = `${mm.月份}：${fmtW(mm.保费合计)}`;
        (mm.明细 || []).forEach(d => {
          if (d.保费金额 > 0) s += `<br>${esc(d.保单号)} ${esc(d.保险公司)} ${fmtW(d.保费金额)}`;
        });
        return s;
      },
    },
    grid: { left: 60, right: 30, top: 30, bottom: 40 },
    xAxis: { type: 'category', data: mlabels, axisLabel: { rotate: 40, fontSize: 10, color: pal.textMain } },
    yAxis: { type: 'value', name: '元', nameTextStyle: { color: pal.textMain }, axisLabel: { color: pal.textMain } },
    series: [{
      type: 'bar',
      barWidth: 16,
      data: mvals.map(v => ({
        value: v,
        itemStyle: { color: v > 0 ? pal.barPrimary : pal.barMissing, borderRadius: 3 },
      })),
    }],
  });

  // 财务明细表
  const rows = fin?.个人保单 || [];
  const sum = (k) => rows.reduce((a, r) => a + (parseFloat(r[k]) || 0), 0);
  document.getElementById('fin-total').textContent =
    `已缴合计 ${fmtW(fin?.已交保费合计)} · 待缴合计 ${fmtW(fin?.待交保费合计)} · 现金价值合计 ${fmtW(fin?.现金价值合计)}`;
  const isFamily = m.is_family && m.family_members && m.family_members.length > 1;
  document.getElementById('tbl-fin').innerHTML =
    `<tr>${isFamily ? "<th style='white-space:nowrap;'>所属成员</th>" : ""}<th>保险公司</th><th>保险名称</th><th>已缴保费</th><th>待缴保费</th><th>现金价值</th></tr>` +
    rows.map(r => {
      const memStyle = getMemberStyle(r.member_name);
      return `<tr class="${isFamily ? memStyle.rowClass : ""}">
        ${isFamily ? `<td><span class="tag member-tag" style="background:${memStyle.bg};color:${memStyle.color};border:1px solid ${memStyle.border};">${esc(r.member_name || "本人")}</span></td>` : ""}
        <td><b>${esc(r.公司)}</b></td><td>${esc(r.名称)}</td>
        <td>${fmtW(r.已交保费)}</td><td style="color:var(--red);font-weight:700">${fmtW(r.待交保费)}</td>
        <td>${fmtW(r.现金价值)}</td></tr>`;
    }).join('') +
    `<tr style="font-weight:700;background:var(--light)">
      <td colspan="${isFamily ? 3 : 2}">合计</td><td>${fmtW(fin?.已交保费合计)}</td><td style="color:var(--red)">${fmtW(fin?.待交保费合计)}</td>
      <td>${fmtW(fin?.现金价值合计)}</td></tr>`;

  // 未来领取
  const pay = fin?.payout || {};
  document.getElementById('payout').innerHTML = `
    <div class="kpi" style="margin-bottom:10px"><div class="k">生存金责任（报告口径）</div><div class="v">${pay.生存金责任金额 || '0.00'}</div>
      <div class="s">满期保险金 ${pay.满期保险金} · 年金 ${pay.年金} · 关爱金 ${pay.关爱金}</div></div>
    <div class="note">${esc(pay.note || '')}</div>`;

  // 为家庭成员投保
  const fl = m.applicant_view?.family_list || {};
  const famRows = fl.rows || [];
  document.getElementById('family').innerHTML = famRows.length
    ? `<div class="note" style="margin-bottom:10px">保单件数 ${fl.保单件数 ?? '-'} · 已缴保费 ${fmtW(fl.已交保费)}</div>
       <table><tr><th>公司</th><th>条款</th><th>被保人</th><th>已缴保费</th></tr>` +
    famRows.map(r => `<tr><td>${esc(r.公司)}</td><td>${esc(r.保单条款名称)}</td><td>${esc(r.被保人)}</td><td>${fmtW(r.已交保费)}</td></tr>`).join('') + `</table>`
    : '<div class="note">本报告客户作为投保人的保单，被保人均为本人（暂未为其他家庭成员投保）。</div>';
}

/* ---------- 保司信息（仅展示在案保司） ---------- */
window.filterCompanyList = function () {
  const m = state.model;
  if (!m) return;
  const cat = m.company_catalog || {};
  const kw = (document.getElementById('company-search-kw')?.value || '').trim().toLowerCase();

  // 提取在案保单关联的所有保险公司
  const inScope = new Set();
  [...(m.person?.personal || []), ...(m.person?.group || [])].forEach(p => {
    if (p.公司) inScope.add(p.公司.trim());
  });

  // 仅筛选在案保司
  let list = Object.entries(cat).filter(([k, v]) => {
    return inScope.has(k) || inScope.has(v.short) || inScope.has(v.full_name) ||
      Array.from(inScope).some(c => c.includes(k) || k.includes(c) || (v.short && c.includes(v.short)));
  });

  // 关键词搜索（在在案保司范围内）
  if (kw) {
    list = list.filter(([k, v]) => {
      const matchKey = k.toLowerCase().includes(kw);
      const matchShort = (v.short || '').toLowerCase().includes(kw);
      const matchFull = (v.full_name || '').toLowerCase().includes(kw);
      const matchHq = (v.hq || '').toLowerCase().includes(kw);
      return matchKey || matchShort || matchFull || matchHq;
    });
  }

  // 排序：按注册资本降序
  list.sort((a, b) => (b[1].reg_capital || 0) - (a[1].reg_capital || 0));

  const tbl = document.getElementById('tbl-company');
  if (tbl) {
    if (list.length === 0) {
      tbl.innerHTML = `<tr><th>在案保险公司</th><th>险企类别</th><th>注册资本</th><th>核心偿付能力</th><th>综合偿付能力</th><th>风险综合评级</th></tr><tr><td colspan="6" style="text-align:center;color:var(--gray);padding:24px;">暂无匹配的在案保险公司数据</td></tr>`;
    } else {
      tbl.innerHTML =
        `<tr><th>在案保险公司</th><th>险企类别</th><th>注册资本</th><th>核心偿付能力</th><th>综合偿付能力</th><th>风险综合评级</th></tr>` +
        list.map(([k, v]) => {
          return `<tr>
            <td><b>${esc(v.short || k)}</b><br><span style="font-size:11px;color:var(--gray)">${esc(v.full_name || '')} (${esc(v.hq || '—')})</span></td>
            <td><span class="tag" style="background:var(--light);color:var(--primary);font-size:11px;">${esc(v.category || '保险')}</span></td>
            <td>${v.reg_capital ? v.reg_capital + ' 亿' : '—'}</td>
            <td>${esc(v.core_solvency || '—')}</td>
            <td>${esc(v.comp_solvency || '—')}</td>
            <td>${esc(v.rating || '—')}</td>
          </tr>`;
        }).join('');
    }
  }
};

function renderCompany() {
  filterCompanyList();

  const m = state.model;
  if (!m) return;
  const cat = m.company_catalog || {};
  const inScope = new Set();
  [...(m.person?.personal || []), ...(m.person?.group || [])].forEach(p => inScope.add(p.公司));

  // 对照表
  const all = [...(m.person?.personal || []), ...(m.person?.group || [])];
  document.getElementById('tbl-company-map').innerHTML =
    `<tr><th>在案保司</th><th>保险条款名称</th><th>险种类别</th><th>保司评级</th><th>核心偿付能力</th><th>综合偿付能力</th></tr>` +
    all.map(p => {
      const c = p.company_info || {};
      return `<tr>
        <td><b>${esc(p.公司)}</b></td><td>${esc(p.保险条款名称)}</td>
        <td>${esc(p.险种类别)}</td><td>${esc(c.rating || '—')}</td><td>${esc(c.core_solvency || '—')}</td><td>${esc(c.comp_solvency || '—')}</td>
      </tr>`;
    }).join('');

  // 备注
  const list = Object.entries(cat);
  document.getElementById('company-notes').innerHTML =
    (m.company_summary ? `<div class="note" style="margin-bottom:12px;line-height:1.8"><b>保司偿付能力总况：</b>${esc(m.company_summary)}</div>` : '') +
    list.filter(([k, v]) => (inScope.has(k) || inScope.has(v.short) || inScope.has(v.full_name)) && v.note).map(([k, v]) =>
      `<div style="padding:10px 14px;border:1px solid var(--line);border-radius:8px;margin-bottom:8px;background:var(--card)">
        <b>${esc(v.short || k)}：</b>${esc(v.note)}
        <div style="font-size:11px;color:var(--gray);margin-top:4px">数据来源：${esc(v.source || '')}</div>
      </div>`).join('');
}

/* ---------- 报告洞察（红黄绿三色分类 + Skill 加载策略） ---------- */
state.currentSkillId = 'comprehensive';

window.switchAnalysisSkill = function (skillId) {
  state.currentSkillId = skillId;
  const skillBtns = ['comprehensive', 'medical', 'wealth', 'family'];
  skillBtns.forEach(id => {
    const item = document.getElementById(`menu-skill-${id}`);
    if (item) {
      if (id === skillId) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    }
  });

  // 关闭下拉菜单并重新渲染洞察报告
  const menu = document.getElementById('toolsDropdownMenu');
  if (menu) menu.style.display = 'none';

  renderInsights();
};

/* ---------- 📋 TODO 待办建议：行内编辑、单条隐藏、级别切换与模块隐藏 ---------- */
window.updateTodoField = function (todoIdx, fieldPath, el) {
  const allItems = state.model?.insights;
  if (!Array.isArray(allItems) || !allItems[todoIdx] || !el) return;
  const val = el.innerText.trim();
  const item = allItems[todoIdx];
  if (state.maskClientName) {
    let rawVal = '';
    if (fieldPath === 'title') rawVal = item.title || '';
    else if (fieldPath === 'desc') rawVal = item.desc || '';
    else if (fieldPath.startsWith('guide.')) rawVal = item.guide?.[fieldPath.slice(6)] || '';
    if (val === maskInsightText(rawVal).trim()) return;
  }
  if (fieldPath === 'title') {
    item.title = val;
  } else if (fieldPath === 'desc') {
    item.desc = val;
  } else if (fieldPath.startsWith('guide.')) {
    if (!item.guide) item.guide = {};
    const subKey = fieldPath.slice(6);
    item.guide[subKey] = val;
  }
};

window.focusTodoTitle = function (todoIdx) {
  const titleEl = document.getElementById(`todo-title-edit-${todoIdx}`);
  if (titleEl) {
    titleEl.focus();
    // 将光标移至末尾
    const range = document.createRange();
    range.selectNodeContents(titleEl);
    range.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }
};

window.hideTodoItem = function (todoIdx) {
  const allItems = state.model?.insights;
  if (!Array.isArray(allItems) || !allItems[todoIdx]) return;
  allItems[todoIdx]._hidden = true;
  renderInsights();
};

window.restoreAllHiddenTodos = function () {
  const allItems = state.model?.insights;
  if (!Array.isArray(allItems)) return;
  allItems.forEach(it => {
    delete it._hidden;
  });
  renderInsights();
};

window.toggleTodoItemLevel = function (todoIdx) {
  const allItems = state.model?.insights;
  if (!Array.isArray(allItems) || !allItems[todoIdx]) return;
  const it = allItems[todoIdx];
  const isDanger = it.level === 'danger' || it.level === 'red' || it.category === 'danger';
  if (isDanger) {
    it.level = 'warn';
    it.category = 'warn';
  } else {
    it.level = 'danger';
    it.category = 'danger';
  }
  renderInsights();
};

window.addCustomTodoItem = function () {
  if (!state.model) return;
  if (!Array.isArray(state.model.insights)) state.model.insights = [];
  state.model.insights.unshift({
    level: 'warn',
    category: 'warn',
    title: '自定义保障补充建议（点击此处修改标题）',
    desc: '点击此处填写针对客户家庭现状的专属诊断说明...',
    guide: {
      product_type: '建议补充险种名称',
      tag: '专属定制方案',
      target_goal: '建议配置保额/目标',
      action: '点击此处填写具体投保或保全行动方案指引...'
    }
  });
  // 若模块当前被收起或隐藏，自动展开
  state.hideTodoModuleOnExport = false;
  const blockEl = document.getElementById('block-insights');
  if (blockEl && blockEl.classList.contains('collapsed')) {
    const cardEl = document.getElementById('card-todo-insights');
    const btn = cardEl?.querySelector('.block-collapse-btn');
    toggleBlockCollapse('block-insights', btn);
  }
  updateTodoModuleExportBtnUI();
  renderInsights();
  setTimeout(() => {
    focusTodoTitle(0);
  }, 60);
};

window.toggleTodoModuleExport = function () {
  state.hideTodoModuleOnExport = !state.hideTodoModuleOnExport;
  const blockEl = document.getElementById('block-insights');
  const cardEl = document.getElementById('card-todo-insights');
  const collapseBtn = cardEl?.querySelector('.block-collapse-btn');

  if (state.hideTodoModuleOnExport) {
    if (blockEl && !blockEl.classList.contains('collapsed')) {
      toggleBlockCollapse('block-insights', collapseBtn);
    }
  } else {
    if (blockEl && blockEl.classList.contains('collapsed')) {
      toggleBlockCollapse('block-insights', collapseBtn);
    }
  }
  updateTodoModuleExportBtnUI();
};

function updateTodoModuleExportBtnUI() {
  const btn = document.getElementById('btn-toggle-todo-export');
  const cardEl = document.getElementById('card-todo-insights');
  if (!btn) return;
  if (state.hideTodoModuleOnExport) {
    btn.innerHTML = '👁️ 显示本模块（当前导出不显示）';
    btn.style.background = '#FEF2F2';
    btn.style.color = '#DC2626';
    btn.style.borderColor = '#FCA5A5';
    if (cardEl) cardEl.classList.add('todo-card-muted');
  } else {
    btn.innerHTML = '🙈 隐藏本模块';
    btn.style.background = '';
    btn.style.color = '';
    btn.style.borderColor = '';
    if (cardEl) cardEl.classList.remove('todo-card-muted');
  }
}

window.setTodoActionFilter = function (filterKey) {
  state.todoActionFilter = filterKey || 'all';
  renderInsights();
};

function renderInsights() {
  const m = state.model, allItems = m?.insights || [];
  const el = document.getElementById('insights');
  if (!el) return;

  // 为每条原始 insight 记录绑定其真实索引 _todoIdx
  allItems.forEach((it, idx) => {
    it._todoIdx = idx;
  });

  // 统计被隐藏的待办项（仅统计待办类 danger/warn）
  const hiddenCount = allItems.filter(it =>
    it._hidden && (it.level === 'danger' || it.level === 'red' || it.category === 'danger' || it.level === 'warn' || it.level === 'yellow' || it.category === 'warn' || it.level === 'info')
  ).length;

  const restoreBtn = document.getElementById('btn-restore-hidden-todos');
  const hiddenCountEl = document.getElementById('hidden-todos-count');
  if (restoreBtn && hiddenCountEl) {
    if (hiddenCount > 0) {
      hiddenCountEl.textContent = hiddenCount;
      restoreBtn.style.display = 'inline-flex';
    } else {
      restoreBtn.style.display = 'none';
    }
  }

  updateTodoModuleExportBtnUI();

  const currentSkill = state.currentSkillId || 'comprehensive';
  const activeFilter = state.todoActionFilter || 'all';

  // 过滤掉已隐藏的条目
  const visibleItems = allItems.filter(it => !it._hidden);

  // 根据当前加载的 Skill 策略过滤/聚焦洞察项目
  let filteredItems = visibleItems;
  if (currentSkill === 'medical') {
    filteredItems = visibleItems.filter(it =>
      it.title.includes('医疗') || it.title.includes('疾病') || it.title.includes('大病') || it.title.includes('重疾') || it.desc.includes('医疗') || it.desc.includes('重疾')
    );
    if (filteredItems.length === 0) filteredItems = visibleItems;
  } else if (currentSkill === 'wealth') {
    filteredItems = visibleItems.filter(it =>
      it.title.includes('财富') || it.title.includes('现金价值') || it.title.includes('年金') || it.title.includes('保费') || it.title.includes('保司') || it.desc.includes('现金价值') || it.desc.includes('保司') || it.title.includes('储蓄') || it.title.includes('杠杆')
    );
    if (filteredItems.length === 0) filteredItems = visibleItems;
  } else if (currentSkill === 'family') {
    filteredItems = visibleItems.filter(it =>
      it.title.includes('支柱') || it.title.includes('身故') || it.title.includes('团体') || it.title.includes('意外') || it.title.includes('缺口') || it.desc.includes('身故') || it.desc.includes('团体') || it.title.includes('家庭') || it.title.includes('法定') || it.action_type === 'fill_family_gap'
    );
    if (filteredItems.length === 0) filteredItems = visibleItems;
  }

  // 统计五大调整动作分布（仅统计待办类）
  const actionableOnly = filteredItems.filter(it => it.level !== 'positive' && it.category !== 'positive');
  const filterDefs = [
    { key: 'all', icon: '📋', label: '全部待办', count: actionableOnly.length },
    { key: 'trim_duplicate', icon: '✂️', label: '退保/精简', count: actionableOnly.filter(i => i.action_type === 'trim_duplicate').length },
    { key: 'fix_beneficiary', icon: '✍️', label: '修改受益人', count: actionableOnly.filter(i => i.action_type === 'fix_beneficiary').length },
    { key: 'add_missing_type', icon: '➕', label: '缺失险种', count: actionableOnly.filter(i => i.action_type === 'add_missing_type').length },
    { key: 'boost_coverage', icon: '📈', label: '补充保额', count: actionableOnly.filter(i => i.action_type === 'boost_coverage').length },
    { key: 'fill_family_gap', icon: '👨‍👩‍👧', label: '全家填充', count: actionableOnly.filter(i => i.action_type === 'fill_family_gap').length },
    { key: 'sequence_cashflow', icon: '⚖️', label: '顺序与现金流', count: actionableOnly.filter(i => i.action_type === 'sequence_cashflow').length },
  ];

  const afterActionFilter = activeFilter === 'all'
    ? filteredItems
    : filteredItems.filter(it => it.action_type === activeFilter);

  // 分为 🔴 P0 紧急待办 / 🟡 P1 重点优化
  const dangers = afterActionFilter.filter(it => it.level === 'danger' || it.level === 'red' || it.category === 'danger');
  const warns = afterActionFilter.filter(it => it.level === 'warn' || it.level === 'yellow' || it.category === 'warn' || it.level === 'info');

  const fmtGapVal = (val, unit = '元') => {
    const num = Number(val) || 0;
    if (unit === '元' && num >= 10000) {
      const w = num / 10000;
      return `${w % 1 === 0 ? w : w.toFixed(1).replace(/\.0$/, '')} 万`;
    }
    return `${num.toLocaleString()} ${unit}`;
  };

  // 全家保障覆盖矩阵（多成员或识别到在案家属时展示）
  const renderFamilyMatrix = () => {
    const fm = m?.evaluation_summary?.family_matrix;
    if (!Array.isArray(fm) || fm.length <= 1) return '';
    const pillCls = (st) => {
      if (st === '已覆盖' || st === '豁免') return 'ok';
      if (st === '缺失') return 'bad';
      if (st === '—') return 'muted';
      return 'warn';
    };
    return `
      <div class="family-matrix-card">
        <div class="family-matrix-head">
          <span>👨‍👩‍👧 全家保障覆盖矩阵（先大人后小孩 · 支柱倾斜评估）</span>
          ${m?.evaluation_summary?.pillar_inversion ? '<span class="fm-inversion-badge">⚠️ 检测到先小孩后大人配置倒挂</span>' : ''}
        </div>
        <div style="overflow-x:auto;">
          <table class="family-matrix-table">
            <thead>
              <tr>
                <th>家庭成员</th>
                <th>角色定位</th>
                <th>医疗</th>
                <th>重疾</th>
                <th>纯身故</th>
                <th>意外</th>
                <th>税优</th>
                <th>年缴参考</th>
              </tr>
            </thead>
            <tbody>
              ${fm.map(row => `
                <tr>
                  <td><b>${esc(getMaskedName(row.name))}</b>${row.is_discovered ? ' <span class="fm-sub-tag">在案家属</span>' : ''}</td>
                  <td>${esc(row.role_label || '成员')}</td>
                  <td><span class="fm-pill ${pillCls(row.statuses?.医疗)}">${esc(row.statuses?.医疗 || '—')}</span></td>
                  <td><span class="fm-pill ${pillCls(row.statuses?.疾病)}">${esc(row.statuses?.疾病 || '—')}</span></td>
                  <td><span class="fm-pill ${pillCls(row.statuses?.身故)}">${esc(row.statuses?.身故 || '—')}</span></td>
                  <td><span class="fm-pill ${pillCls(row.statuses?.意外)}">${esc(row.statuses?.意外 || '—')}</span></td>
                  <td><span class="fm-pill ${pillCls(row.statuses?.节税)}">${esc(row.statuses?.节税 || '—')}</span></td>
                  <td>${row.annualFee > 0 ? esc(fmtGapVal(row.annualFee, '元')) + '/年' : '—'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  };

  // 定量缺口进度条
  const renderGapMeter = (gm) => {
    if (!gm || !gm.target) return '';
    const pct = Math.max(0, Math.min(100, Math.round(((Number(gm.current) || 0) / gm.target) * 100)));
    return `
      <div class="todo-gap-meter">
        <div class="todo-gap-labels">
          <span>📊 当前已有：<b>${esc(fmtGapVal(gm.current, gm.unit))}</b></span>
          <span>🎯 目标基准：<b>${esc(fmtGapVal(gm.target, gm.unit))}</b></span>
          <span class="todo-gap-deficit">待补缺口：<b>${esc(fmtGapVal(gm.deficit, gm.unit))}</b>（达成率 ${pct}%）</span>
        </div>
        <div class="todo-gap-bar">
          <div class="todo-gap-fill" style="width:${pct}%;"></div>
        </div>
      </div>
    `;
  };

  const formatBeneficiary = (rawBen) => {
    const ben = String(rawBen || '未载明').trim() || '未载明';
    if (!state.maskClientName) return ben;
    const maskedByKnown = maskInsightText(ben);
    if (maskedByKnown !== ben) return maskedByKnown;
    if (/法定|未载明|未指定|空白|本人|指定|配偶|父母|子女|丈夫|妻子|父亲|母亲|儿子|女儿|顺位|^无$/.test(ben)) {
      return ben;
    }
    return getMaskedName(ben);
  };

  // 涉及保单明细微表（用于退保精简、修改受益人；同一个待办内同保司电话合并展示一次）
  const renderAffectedPolicies = (list, actionType) => {
    if (!Array.isArray(list) || list.length === 0) return '';
    const isBen = actionType === 'fix_beneficiary';
    const isTrim = actionType === 'trim_duplicate';

    const groupMap = new Map();
    const groups = [];
    for (const p of list) {
      const comp = String(p?.公司 || '在案保司').trim() || '在案保司';
      const rawHotline = String(p?.客服热线 || '').trim();
      const normTel = rawHotline.replace(/[\s\-()（）]/g, '');
      const hasValidTel = /\d{4,}/.test(normTel) && !rawHotline.includes('官方客服热线');
      const groupKey = hasValidTel ? `tel:${normTel}` : `comp:${comp}`;
      let grp = groupMap.get(groupKey);
      if (!grp) {
        grp = {
          key: groupKey,
          hotline: rawHotline,
          companies: [],
          company: comp,
          items: [],
        };
        groupMap.set(groupKey, grp);
        groups.push(grp);
      }
      const coveredIdx = grp.companies.findIndex(c => c === comp || c.startsWith(comp) || comp.startsWith(c));
      if (coveredIdx === -1) {
        grp.companies.push(comp);
      } else if (comp.length > grp.companies[coveredIdx].length) {
        grp.companies[coveredIdx] = comp;
      }
      grp.company = grp.companies.join(' / ');
      if (!grp.hotline && rawHotline) grp.hotline = rawHotline;
      grp.items.push(p);
    }

    return `
      <div class="todo-policy-table-wrap">
        <table class="todo-policy-mini-table">
          <thead>
            <tr>
              <th>被保人</th>
              <th>承保保司 / 热线</th>
              <th>保险条款 / 保单号</th>
              ${isBen ? '<th>当前受益人</th>' : ''}
              ${isTrim ? '<th>已交 / 现价 / 年缴</th>' : ''}
              <th>建议处置</th>
            </tr>
          </thead>
          <tbody>
            ${groups.map(grp => grp.items.map((p, itemIdx) => `
              <tr>
                <td>${esc(getMaskedName(p.被保人 || '本人'))}</td>
                ${itemIdx === 0 ? `
                <td${grp.items.length > 1 ? ` rowspan="${grp.items.length}" class="todo-insurer-merged-cell"` : ''}>
                  <div>${esc(grp.company || '在案保司')}</div>
                  ${grp.hotline ? `<div class="todo-hotline-txt">📞 ${esc(grp.hotline)}</div>` : ''}
                </td>` : ''}
                <td>
                  <div style="font-weight:600;color:var(--ink);">${esc(p.条款名称 || '—')}</div>
                  <div class="todo-policy-no">${esc(p.保单号 || '—')}</div>
                </td>
                ${isBen ? `<td><span class="todo-ben-pill">${esc(formatBeneficiary(p.当前受益人))}</span></td>` : ''}
                ${isTrim ? `
                  <td>
                    <div>已交 ${p.已交保费 > 0 ? esc(fmtGapVal(p.已交保费, '元')) : '—'} / 现价 ${p.现金价值 > 0 ? esc(fmtGapVal(p.现金价值, '元')) : '0元'}</div>
                    <div class="todo-policy-no">${p.年缴保费 > 0 ? `约 ${p.年缴保费.toLocaleString()} 元/年` : ''}</div>
                  </td>
                ` : ''}
                <td><span class="todo-disp-pill ${esc(p.disposition || '')}">${esc(p.处置建议 || '核查')}</span></td>
              </tr>
            `).join('')).join('')}
          </tbody>
        </table>
      </div>
    `;
  };

  // 渲染产品配置指引与行动指南模块（支持直接点击编辑）
  const renderGuide = (guide, todoIdx) => {
    if (!guide) return '';
    return `
      <div class="insight-guide-box">
        <div class="guide-header-row">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="guide-type-badge">🎯 建议动作/险种：<span class="todo-editable" contenteditable="true" data-poi-blur="updateTodoField" data-idx="${todoIdx}" data-field="guide.product_type" title="点击修改建议补充险种">${esc(maskInsightText(guide.product_type))}</span></span>
            ${guide.tag ? `<span class="insight-badge todo-editable" contenteditable="true" data-poi-blur="updateTodoField" data-idx="${todoIdx}" data-field="guide.tag" title="点击修改标签">${esc(maskInsightText(guide.tag))}</span>` : ''}
          </div>
          ${guide.target_goal ? `<span class="guide-goal-tag">🎯 配置目标：<span class="todo-editable" contenteditable="true" data-poi-blur="updateTodoField" data-idx="${todoIdx}" data-field="guide.target_goal" title="点击修改配置目标">${esc(maskInsightText(guide.target_goal))}</span></span>` : ''}
        </div>
        ${guide.action ? `<div class="guide-action-text">💡 <b>具体行为指导 (Action Plan)：</b><span class="todo-editable" contenteditable="true" data-poi-blur="updateTodoField" data-idx="${todoIdx}" data-field="guide.action" title="点击修改具体行为指导">${esc(maskInsightText(guide.action))}</span></div>` : ''}
      </div>
    `;
  };

  const renderTodoActions = (it, isDanger) => {
    const tIdx = it._todoIdx;
    return `
      <div class="todo-item-actions no-export">
        <button type="button" class="todo-action-btn" data-poi-click="focusTodoTitle" data-idx="${tIdx}" title="点击编辑此条待办内容">✏️ 修改</button>
        <button type="button" class="todo-action-btn" data-poi-click="toggleTodoItemLevel" data-idx="${tIdx}" title="${isDanger ? '转为 P1 重点优化待办' : '升为 P0 紧急待办'}">${isDanger ? '🔽 设为P1' : '🔼 设为P0'}</button>
        <button type="button" class="todo-action-btn hide-btn" data-poi-click="hideTodoItem" data-idx="${tIdx}" title="在报告和导出图片中隐藏此条待办">🙈 隐藏</button>
      </div>
    `;
  };

  const renderTodoItemHtml = (it, num, isDanger) => {
    const actionBadge = it.action_label
      ? `<span class="todo-action-tag type-${esc(it.action_type || 'general')}">${esc(it.action_label)}</span>`
      : '';
    const memberBadge = it.member_name
      ? `<span class="todo-member-tag">👤 ${esc(getMaskedName(it.member_name))}</span>`
      : '';
    return `
      <div class="insight ${isDanger ? 'danger' : 'warn'}">
        <div class="dot"></div>
        <div style="flex:1;min-width:0;">
          <div class="it" style="justify-content:space-between;">
            <span style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <b>待办 ${num}：</b>
              ${actionBadge}
              ${memberBadge}
              <span id="todo-title-edit-${it._todoIdx}" class="todo-editable" contenteditable="true" data-poi-blur="updateTodoField" data-idx="${it._todoIdx}" data-field="title" title="点击直接修改标题">${esc(maskInsightText(it.title))}</span>
            </span>
            ${renderTodoActions(it, isDanger)}
          </div>
          <div class="id todo-editable" contenteditable="true" data-poi-blur="updateTodoField" data-idx="${it._todoIdx}" data-field="desc" title="点击直接修改现状诊断描述">${esc(maskInsightText(it.desc))}</div>
          ${renderGapMeter(it.gap_metrics)}
          ${renderAffectedPolicies(it.affected_policies, it.action_type)}
          ${it.risk_warning ? `<div class="todo-risk-warning">${esc(maskInsightText(it.risk_warning))}</div>` : ''}
          ${renderGuide(it.guide, it._todoIdx)}
        </div>
      </div>
    `;
  };

  const filterBarHtml = actionableOnly.length > 0 ? `
    <div class="todo-action-filter-bar no-export">
      ${filterDefs.map(f => `
        <button type="button" class="todo-filter-pill ${activeFilter === f.key ? 'active' : ''} ${f.count === 0 && f.key !== 'all' ? 'is-zero' : ''}"
          data-poi-click="setTodoActionFilter" data-arg="${f.key}">
          <span>${f.icon} ${esc(f.label)}</span>
          <span class="todo-filter-count">${f.count}</span>
        </button>
      `).join('')}
    </div>
  ` : '';

  let html = renderFamilyMatrix() + filterBarHtml;

  if (dangers.length > 0) {
    html += `
      <div class="insights-category-title">
        <span>🔴 P0 紧急待办（核心缺口与急需调整）</span>
        <span style="font-size:11px;font-weight:normal;color:var(--gray);">共 ${dangers.length} 项</span>
      </div>
      ${dangers.map((it, idx) => renderTodoItemHtml(it, idx + 1, true)).join('')}
    `;
  }

  if (warns.length > 0) {
    html += `
      <div class="insights-category-title">
        <span>🟡 P1 重点优化待办（配置完善与产品升级指南）</span>
        <span style="font-size:11px;font-weight:normal;color:var(--gray);">共 ${warns.length} 项</span>
      </div>
      ${warns.map((it, idx) => renderTodoItemHtml(it, dangers.length + idx + 1, false)).join('')}
    `;
  }

  if (dangers.length === 0 && warns.length === 0) {
    if (activeFilter !== 'all' && actionableOnly.length > 0) {
      html += `
        <div class="cat-empty-tip no-export" style="padding:20px;text-align:center;background:var(--light);border:1px dashed var(--line);border-radius:10px;margin-top:6px;">
          <div style="font-size:13px;font-weight:700;color:var(--deep);">当前分类暂无待办调整项</div>
          <div style="margin-top:8px;">
            <button type="button" class="mini-btn" data-poi-click="setTodoActionFilter" data-arg="all">查看全部待办 (${actionableOnly.length})</button>
          </div>
        </div>
      `;
    } else if (hiddenCount > 0) {
      html += `
        <div class="cat-empty-tip no-export" style="padding:22px 20px;text-align:center;background:rgba(245,158,11,0.05);border:1px dashed rgba(245,158,11,0.35);border-radius:10px;margin-top:6px;">
          <div style="font-size:13px;font-weight:800;color:#B45309;">🙈 已隐藏全部 ${hiddenCount} 条待办事项（导出长图时将自动隐藏本模块）</div>
          <div style="margin-top:8px;display:flex;justify-content:center;gap:8px;">
            <button type="button" class="mini-btn" data-poi-click="restoreAllHiddenTodos">🔄 恢复全部待办</button>
            <button type="button" class="mini-btn" data-poi-click="addCustomTodoItem">➕ 新增自定义待办</button>
          </div>
        </div>
      `;
    } else {
      html += `
        <div class="cat-empty-tip" style="padding:28px 20px;text-align:center;background:rgba(16,185,129,0.04);border:1px dashed rgba(16,185,129,0.3);border-radius:10px;margin-top:6px;">
          <div style="font-size:24px;margin-bottom:6px;">🎉</div>
          <div style="font-size:13.5px;font-weight:800;color:#065F46;">家庭人身保障与财富配置非常稳健！</div>
          <div style="font-size:12px;color:var(--gray);margin-top:4px;">核心险种额度充足、配置均衡且无明显冗余，暂无待办优化项。</div>
        </div>
      `;
    }
  }

  el.innerHTML = html;
}

/* ---------- 交互操作（支持点击选择、按钮拖拽、全屏拖拽上传） ---------- */
const dz = document.getElementById("dz");
const fileInput = document.getElementById("file");
const dragOverlay = document.getElementById("dragDropOverlay");

// 全局待处理文件暂存（用于输入密码后重新解析）
state.pendingPdfFiles = null;

function collectCurrentPreferences() {
  let benchmarks = null;
  let familyProfile = null;
  try {
    benchmarks = typeof getBenchmarks === "function" ? getBenchmarks() : null;
  } catch {}
  try {
    const fpRaw = localStorage.getItem("poi_family_profile");
    if (fpRaw) familyProfile = JSON.parse(fpRaw);
  } catch {}
  const advisorName = localStorage.getItem("poi_agent_name") || "";
  const advisorTitle = localStorage.getItem("poi_agent_title") || "";
  const advisorContact = localStorage.getItem("poi_agent_contact") || "";
  const advisorDesc = localStorage.getItem("poi_agent_desc") || "";
  return {
    benchmarks,
    family_profile: familyProfile,
    advisor: {
      name: advisorName,
      title: advisorTitle,
      contact: advisorContact,
      desc: advisorDesc,
    },
  };
}

function applyConfigPreferences(config, options = {}) {
  if (!config || typeof config !== "object") return;
  const bday = config.client?.birthday;
  if (bday) {
    state.clientBirthday = String(bday).trim();
    localStorage.setItem("poi_client_birthday", state.clientBirthday);
  }
  const cGender = config.client?.gender;
  if (cGender === 'M' || cGender === 'F') {
    state.clientGender = cGender;
    localStorage.setItem('poi_client_gender', cGender);
  }
  const cOcc = config.client?.occupation;
  if (cOcc) {
    state.clientOccupation = String(cOcc).trim();
    localStorage.setItem('poi_client_occupation', state.clientOccupation);
  }
  const cOccCode = config.client?.occupationCode;
  if (cOccCode) {
    state.clientOccupationCode = String(cOccCode).trim();
    localStorage.setItem('poi_client_occupation_code', state.clientOccupationCode);
  }
  if (!options.applyPreferences || !config.preferences) return;
  const prefs = config.preferences;
  if (prefs.benchmarks && typeof prefs.benchmarks === "object" && typeof saveBenchmarks === "function") {
    saveBenchmarks(prefs.benchmarks);
  }
  if (prefs.family_profile && typeof prefs.family_profile === "object" && typeof saveFamilyProfile === "function") {
    saveFamilyProfile(prefs.family_profile);
  }
  if (prefs.advisor && typeof prefs.advisor === "object") {
    if (prefs.advisor.name) localStorage.setItem("poi_agent_name", String(prefs.advisor.name));
    if (prefs.advisor.title !== undefined && prefs.advisor.title !== '') {
      localStorage.setItem("poi_agent_title", String(prefs.advisor.title));
      const titleEl = document.getElementById("footer-agent-title");
      if (titleEl) titleEl.textContent = String(prefs.advisor.title);
    }
    if (prefs.advisor.contact) localStorage.setItem("poi_agent_contact", String(prefs.advisor.contact));
    if (prefs.advisor.desc !== undefined && prefs.advisor.desc !== '') {
      localStorage.setItem("poi_agent_desc", String(prefs.advisor.desc));
      const descEl = document.getElementById("footer-agent-desc");
      if (descEl) descEl.textContent = String(prefs.advisor.desc);
    }
    if (typeof loadAgentFooterInfo === "function") loadAgentFooterInfo();
  }
}

async function renderFromConfig(config, options = {}) {
  const engine = options.engine || await (window.__loadPoiEngine ? window.__loadPoiEngine() : import("./static/poi_engine.js"));
  const normalizedConfig = engine.isStructuredConfig(config)
    ? engine.generateStructuredConfig(config, { preferences: collectCurrentPreferences() })
    : engine.generateStructuredConfig(config, {
        birthday: getClientBirthday(),
        preferences: collectCurrentPreferences(),
      });

  applyConfigPreferences(normalizedConfig, options);

  const raw = engine.configToRaw(normalizedConfig);
  const model = engine.buildFromConfig(normalizedConfig);

  state.config = normalizedConfig;
  state.raw = raw;
  state.model = model;

  if (typeof jsonState !== "undefined") {
    jsonState.configData = normalizedConfig;
    jsonState.rawData = raw;
    jsonState.analysisData = model;
  }

  if (!options.skipSave) {
    await poiStore.save({ config: normalizedConfig, raw, model });
  }

  if (!options.skipRender) {
    showAnalysisOverview();
    renderAll();
    if (typeof recomputePortfolioEvaluation === "function") {
      recomputePortfolioEvaluation({ silent: true });
    }
  }

  return { config: normalizedConfig, raw, model };
}
window.renderFromConfig = renderFromConfig;

async function importConfigJsonFile(file) {
  if (!file) return;
  clearAllExistingContent();
  showUploadMask("正在读取结构化配置文件");
  updateUploadMaskProgress(35, "正在校验结构化配置 JSON...");
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const engine = await (window.__loadPoiEngine ? window.__loadPoiEngine() : import("./static/poi_engine.js"));
    if (!engine.isStructuredConfig(parsed) && !parsed.insured_policies && !parsed.policy_details) {
      throw new Error("文件内容不是有效的 WonderSIS 保单配置文件或原始报告 JSON");
    }
    updateUploadMaskProgress(75, "正在基于配置文件构建渲染模型...");
    await renderFromConfig(parsed, { engine, applyPreferences: true, skipRender: true });
    updateUploadMaskProgress(100, "配置文件渲染完成！");
    setTimeout(() => {
      hideUploadMask();
      showAnalysisOverview();
      renderAll();
      if (typeof recomputePortfolioEvaluation === "function") {
        recomputePortfolioEvaluation({ silent: true });
      }
    }, 250);
  } catch (err) {
    hideUploadMask();
    alert("配置文件导入失败: " + (err.message || "JSON 格式有误"));
    if (!state.model) showEmptyUploadHero();
  } finally {
    if (fileInput) fileInput.value = "";
  }
}

// 统一上传文件处理函数（先解析生成结构化配置文件，再基于配置文件渲染）
async function uploadPdfFiles(files, explicitPwd = '') {
  if (!files || files.length === 0) return;
  const fileArr = Array.from(files).filter(Boolean);
  const validFiles = fileArr.filter(f => f.name && (String(f.name).toLowerCase().endsWith(".pdf") || String(f.type || '').includes("pdf")));
  const jsonFiles = fileArr.filter(f => f.name && (String(f.name).toLowerCase().endsWith(".json") || String(f.type || '').includes("json")));

  if (validFiles.length === 0 && jsonFiles.length > 0) {
    await importConfigJsonFile(jsonFiles[0]);
    return;
  }

  if (validFiles.length === 0) {
    alert("请上传 PDF 保单检视报告，或已生成的结构化配置文件 (.json)！");
    return;
  }

  state.pendingPdfFiles = validFiles;

  // 立即清空现有旧内容与图表
  clearAllExistingContent();

  showUploadMask(validFiles.length > 1 ? ("正在本地合并解析 " + validFiles.length + " 份家庭报告") : "正在本地安全解析保单报告");
  updateUploadMaskProgress(15, "正在初始化本地安全解析内核...");

  try {
    let pdfjsLib = window.pdfjsLib;
    if (!pdfjsLib) {
      updateUploadMaskProgress(30, "正在加载本地解析组件...");
      pdfjsLib = await import("./static/pdf.min.mjs");
      if (pdfjsLib.GlobalWorkerOptions) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = "./static/pdf.worker.min.mjs";
      }
      window.pdfjsLib = pdfjsLib;
    }

    updateUploadMaskProgress(45, "阶段 1/2：正在提取保单数据并生成结构化配置文件...");
    const engine = await (window.__loadPoiEngine ? window.__loadPoiEngine() : import("./static/poi_engine.js"));

    const { config } = await engine.parsePdfFilesToConfig(validFiles, explicitPwd, (p, text) => {
      updateUploadMaskProgress(p, text);
    }, pdfjsLib, {
      birthday: getClientBirthday(),
      preferences: collectCurrentPreferences(),
    });

    const acClient = window.WonderSIS && window.WonderSIS.AccountClient;
    if (acClient && acClient.getCachedSessionSync && acClient.getCachedSessionSync()?.token) {
      updateUploadMaskProgress(82, "正在校验保单检视额度...");
      const reportHash = await acClient.computeFilesFingerprint(validFiles);
      const preferredPackId = localStorage.getItem(acClient.PREFERRED_PACK_KEY || 'ws_preferred_poi_pack_v1') || '';
      try {
        const consumeRes = await acClient.consumePoiCredit({
          reportHash,
          fileCount: validFiles.length,
          preferredPackId: preferredPackId || undefined,
        });
        if (typeof window.refreshPoiAccountBadge === "function") window.refreshPoiAccountBadge();
        if (consumeRes && consumeRes.charged && window.WonderSIS?.Settings?.showToast) {
          const left = consumeRes.snapshot?.poiQuota?.total ?? '';
          window.WonderSIS.Settings.showToast(`已使用 1 次检视额度（剩余 ${left} 次）`, 'info');
        }
      } catch (consumeErr) {
        if (consumeErr && (consumeErr.code === 'INSUFFICIENT_CREDITS' || consumeErr.status === 402)) {
          hideUploadMask();
          window.openPoiQuotaExhaustedModal?.();
          return;
        }
      }
    }

    updateUploadMaskProgress(86, "阶段 2/2：结构化配置文件已生成，正在基于配置渲染报告...");
    await renderFromConfig(config, { engine, skipRender: true });

    closePdfPasswordModal();
    updateUploadMaskProgress(100, "配置文件生成并渲染完成！");

    setTimeout(() => {
      hideUploadMask();
      const heroSection = document.getElementById('hero-upload-section');
      const overviewTab = document.getElementById('t-overview');
      if (heroSection) heroSection.style.display = 'none';
      if (overviewTab) {
        overviewTab.style.display = 'block';
        overviewTab.classList.add('active');
      }
      renderAll();
      if (typeof recomputePortfolioEvaluation === 'function') {
        recomputePortfolioEvaluation({ silent: true });
      }
    }, 350);

  } catch (err) {
    hideUploadMask();
    console.error("本地解析异常:", err);
    const errLower = String(err.message || '').toLowerCase();
    if (errLower.includes("密码") || errLower.includes("password") || errLower.includes("encrypt") || errLower.includes("decrypt")) {
      // 密码错误或需输入密码 -> 优雅弹出输入密码框
      openPdfPasswordModal(err.message || "该 PDF 文件已加密，请输入密码查看");
    } else {
      alert("保单解析失败: " + (err.message || "未知错误"));
    }
  } finally {
    if (fileInput) fileInput.value = "";
  }
}

// 1. 点击选择文件
if (dz && fileInput) {
  dz.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    uploadPdfFiles(fileInput.files);
  });
}

// 2. 右上角 drop-zone 按钮局部拖拽
if (dz) {
  ["dragenter", "dragover"].forEach(evt => {
    dz.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dz.classList.add("drag-over");
    });
  });
  ["dragleave", "drop"].forEach(evt => {
    dz.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dz.classList.remove("drag-over");
    });
  });
  dz.addEventListener("drop", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer && e.dataTransfer.files) {
      uploadPdfFiles(e.dataTransfer.files);
    }
  });
}

// 3. 全页面全局拖拽上传体验
let dragCounter = 0;

window.addEventListener("dragenter", (e) => {
  e.preventDefault();
  dragCounter++;
  if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) {
    if (dragOverlay) dragOverlay.classList.add("active");
  }
});

window.addEventListener("dragover", (e) => {
  e.preventDefault();
});

window.addEventListener("dragleave", (e) => {
  e.preventDefault();
  dragCounter--;
  if (dragCounter <= 0) {
    dragCounter = 0;
    if (dragOverlay) dragOverlay.classList.remove("active");
  }
});

window.addEventListener("drop", (e) => {
  e.preventDefault();
  dragCounter = 0;
  if (dragOverlay) dragOverlay.classList.remove("active");
  if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
    uploadPdfFiles(e.dataTransfer.files);
  }
});

// 顶部更多设置折叠菜单交互
window.toggleToolsDropdown = function (e) {
  if (e) e.stopPropagation();
  const wrap = document.getElementById("toolsDropdownWrap");
  if (wrap) wrap.classList.toggle("open");
};

window.closeToolsDropdown = function () {
  const wrap = document.getElementById("toolsDropdownWrap");
  if (wrap) wrap.classList.remove("open");
};

// 顶部快速进入结构化配置文件管理 (JSON 编辑与重算 Modal 弹窗)
window.openJsonViewFromTop = function () {
  closeToolsDropdown();
  const modal = document.getElementById("jsonDataModal");
  if (modal) {
    modal.style.display = "flex";
    switchJsonView(jsonState.currentType || "config");
  }
};

window.closeJsonModal = function () {
  const modal = document.getElementById("jsonDataModal");
  if (modal) {
    modal.style.display = "none";
  }
};

document.addEventListener("click", (e) => {
  const wrap = document.getElementById("toolsDropdownWrap");
  if (wrap && !wrap.contains(e.target)) {
    wrap.classList.remove("open");
  }
  const colWrap = document.getElementById("col-settings-dropdown-wrapper");
  const colDropdown = document.getElementById("col-settings-dropdown");
  if (colWrap && !colWrap.contains(e.target) && colDropdown) {
    colDropdown.classList.remove("show");
  }
});

function quickApplyPreset(presetKey) {
  applyColorPreset(presetKey);
  saveCustomColors();
  closeToolsDropdown();
}

function openColorModalFromDropdown() {
  closeToolsDropdown();
  openColorModal();
}

/* ---------- PDF 密码提示弹窗逻辑 ---------- */
window.openPdfPasswordModal = function (errMsg) {
  const modal = document.getElementById("pdfPasswordModal");
  const errEl = document.getElementById("modal-pdf-pwd-err");
  const inputEl = document.getElementById("modal-pdf-pwd");
  if (errEl) {
    if (errMsg) {
      errEl.textContent = errMsg;
      errEl.style.display = "block";
    } else {
      errEl.style.display = "none";
    }
  }
  if (inputEl) {
    inputEl.value = "";
  }
  if (modal) {
    modal.style.display = "flex";
    setTimeout(() => { if (inputEl) inputEl.focus(); }, 120);
  }
};

window.closePdfPasswordModal = function () {
  const modal = document.getElementById("pdfPasswordModal");
  if (modal) modal.style.display = "none";
};

window.submitPdfPassword = function () {
  const inputEl = document.getElementById("modal-pdf-pwd");
  const pwd = (inputEl?.value || "").trim();
  const errEl = document.getElementById("modal-pdf-pwd-err");
  if (!pwd) {
    if (errEl) {
      errEl.textContent = "请输入 PDF 密码后重试";
      errEl.style.display = "block";
    }
    return;
  }
  if (state.pendingPdfFiles && state.pendingPdfFiles.length > 0) {
    closePdfPasswordModal();
    uploadPdfFiles(state.pendingPdfFiles, pwd);
  } else {
    alert("暂无可重试的文件，请重新选择保单 PDF。");
    closePdfPasswordModal();
  }
};

window.setPageWidth = function (mode) {
  const pageEl = document.getElementById('page');
  const btnWide = document.getElementById('btn-width-wide');
  const btnCompact = document.getElementById('btn-width-compact');
  if (!pageEl) return;

  if (mode === 'compact') {
    pageEl.classList.add('page-compact');
    if (btnWide) btnWide.classList.remove('active');
    if (btnCompact) btnCompact.classList.add('active');
  } else {
    pageEl.classList.remove('page-compact');
    if (btnWide) btnWide.classList.add('active');
    if (btnCompact) btnCompact.classList.remove('active');
  }
  try {
    localStorage.setItem('poi_page_width', mode);
  } catch { }

  // 触发 ECharts 图表自适应重绘
  setTimeout(() => {
    Object.values(state.charts || {}).forEach(chart => {
      try { chart.resize(); } catch { }
    });
  }, 100);
};

window.exportPage = function () {
  if (!state.model) {
    alert("暂无保单分析数据，请先上传保单检视报告 (PDF) 后再保存图片！");
    return;
  }
  const el = document.getElementById('report-export-wrap') || document.getElementById('page');
  if (!el) return;

  const btn = document.getElementById('btn-export-page');
  const origHtml = btn ? btn.innerHTML : '📷 保存图片';
  if (btn) {
    btn.innerHTML = '⏳ 正在生成图片...';
    btn.disabled = true;
  }

  // 确保所有 ECharts 图表先行自适应当前版面宽度
  Object.values(state.charts || {}).forEach(chart => {
    try { chart.resize(); } catch { }
  });

  const rootEl = document.documentElement;
  const currentTheme = 'red';
  const isCompact = document.getElementById('page')?.classList.contains('page-compact');
  const exportWidth = isCompact ? 1080 : 1560;

  setTimeout(() => {
    html2canvas(el, {
      scale: 3, // 3x 超清 Retina 分辨率，保证文字与图表极致锐利清晰
      useCORS: true,
      backgroundColor: '#FFFFFF', // 纯白高亮背景，彻底消除灰蒙版
      logging: false,
      windowWidth: exportWidth,
      onclone: (clonedDoc) => {
        // 1. 强行禁用克隆文档内的所有 CSS 动画与过渡，开启顶级字体平滑抗锯齿
        const overrideStyle = clonedDoc.createElement('style');
        overrideStyle.innerHTML = `
          * {
            animation: none !important;
            transition: none !important;
            backdrop-filter: none !important;
            -webkit-backdrop-filter: none !important;
            -webkit-font-smoothing: antialiased !important;
            -moz-osx-font-smoothing: grayscale !important;
            text-rendering: optimizeLegibility !important;
          }
          .modal-overlay, .dropdown-menu {
            display: none !important;
          }
          .chart, #ch-annual {
            width: 100% !important;
            box-sizing: border-box !important;
          }
          #monthly-timeline-container,
          #annual-timeline-container,
          .survival-timeline-scroll {
            width: 100% !important;
            height: 400px !important;
            max-height: 400px !important;
            overflow: hidden !important;
            box-sizing: border-box !important;
          }
          .dim-products-list {
            max-height: none !important;
            overflow: visible !important;
          }
          .dim-prod-name {
            white-space: normal !important;
            overflow: visible !important;
            text-overflow: clip !important;
          }
          .footer-qrcode-img {
            width: 96px !important;
            height: 96px !important;
            border-radius: 10px !important;
            padding: 4px !important;
          }
          .footer-qrcode-label {
            font-size: 11.5px !important;
            font-weight: 700 !important;
            color: var(--deep) !important;
          }
          .footer-agent-qrcode-wrap.is-empty {
            display: none !important;
          }
          .head-birthday-pill.is-empty,
          .head-age-pill.is-empty {
            display: none !important;
          }
        `;
        clonedDoc.head.appendChild(overrideStyle);

        const origAgeInp = document.getElementById('head-age-input');
        const clonedAgeInp = clonedDoc.getElementById('head-age-input');
        if (clonedAgeInp && origAgeInp && origAgeInp.value) {
          const ageSpan = clonedDoc.createElement('span');
          ageSpan.className = 'head-age-input';
          ageSpan.textContent = origAgeInp.value;
          clonedAgeInp.parentNode?.replaceChild(ageSpan, clonedAgeInp);
        }

        // 2. 先同步复制 Canvas（避免后续移除折叠卡片造成 canvas 索引错位）
        const origCanvases = el.querySelectorAll('canvas');
        const clonedCanvases = clonedDoc.querySelectorAll('#report-export-wrap canvas');
        origCanvases.forEach((origCanvas, i) => {
          const clonedCanvas = clonedCanvases[i];
          if (clonedCanvas) {
            clonedCanvas.width = origCanvas.width;
            clonedCanvas.height = origCanvas.height;
            const ctx = clonedCanvas.getContext('2d');
            if (ctx) {
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(origCanvas, 0, 0);
            }
          }
        });

        // 3. 移除顶部栏操作区、设置下拉菜单及所有标记为 .no-export 的交互控件
        clonedDoc.querySelectorAll('header .actions, .modal-overlay, .dropdown-menu, .no-export, script').forEach(n => n.remove());

        // 3.1 隐藏完全折叠的一级模块（含保障概览 / 全生命周期时间轴 / 领取计划 / 缴费计划 / 保单清单 / 保司解析 / TODO）
        const isCardFullyCollapsed = (cardEl) => {
          if (!cardEl) return false;
          if (cardEl.classList.contains('card-collapsed')) return true;
          const blocks = Array.from(cardEl.querySelectorAll('.collapsible-block-content'));
          if (!blocks.length) return false;
          return blocks.every(b => b.style.display === 'none' || b.classList.contains('collapsed'));
        };
        const clonedOverview = clonedDoc.getElementById('t-overview');
        if (clonedOverview) {
          clonedOverview.querySelectorAll('.card').forEach(card => {
            if (isCardFullyCollapsed(card)) {
              card.remove();
            }
          });
          clonedOverview.querySelectorAll('.survival-payment-row').forEach(row => {
            const remCards = row.querySelectorAll('.card');
            if (remCards.length === 0) {
              row.remove();
            } else if (remCards.length === 1) {
              row.style.gridTemplateColumns = '1fr';
            }
          });
        }

        // 3.2 若用户隐藏或收起了 TODO 待办模块（或已将全部待办隐藏），导出长图时彻底隐藏整个 TODO 卡片
        const origTodoBlock = document.getElementById('block-insights');
        const clonedTodoCard = clonedDoc.getElementById('card-todo-insights');
        const hasVisibleTodos = clonedTodoCard ? clonedTodoCard.querySelectorAll('#insights .insight, #insights .cat-empty-tip:not(.no-export)').length > 0 : false;
        if (clonedTodoCard && (state.hideTodoModuleOnExport || origTodoBlock?.classList.contains('collapsed') || !hasVisibleTodos)) {
          clonedTodoCard.remove();
        }

        // 2.2 清除可编辑区域的虚线框与悬浮背景，确保导出画面如印刷品般纯净
        clonedDoc.querySelectorAll('.todo-editable').forEach(ed => {
          ed.removeAttribute('contenteditable');
          ed.style.background = 'transparent';
          ed.style.boxShadow = 'none';
          ed.style.padding = '0';
          ed.style.margin = '0';
        });

        // 3. 同步所有全局 CSS 变量与主题色
        const clonedHtml = clonedDoc.documentElement;
        clonedHtml.setAttribute('data-theme', currentTheme);
        const rootStyles = getComputedStyle(rootEl);
        const cssVarList = [
          '--bg', '--card', '--line', '--ink', '--deep', '--primary', '--primary-hover', '--primary-text',
          '--gold', '--red', '--green', '--amber', '--gray', '--light', '--mid',
          '--gap-ok', '--gap-ok-rgb', '--gap-warn', '--gap-warn-rgb', '--gap-bad', '--gap-bad-rgb'
        ];
        cssVarList.forEach(v => {
          const val = rootStyles.getPropertyValue(v).trim();
          if (val) {
            clonedHtml.style.setProperty(v, val);
            clonedDoc.body.style.setProperty(v, val);
          }
        });

        // 4. 设置高清白底长图容器与舒适留白
        const clonedPage = clonedDoc.getElementById('page');
        if (clonedPage && isCompact) clonedPage.classList.add('page-compact');

        const clonedWrap = clonedDoc.getElementById('report-export-wrap');
        if (clonedWrap) {
          clonedWrap.style.backgroundColor = '#FFFFFF';
          clonedWrap.style.padding = isCompact ? '24px 28px 36px' : '32px 36px 48px';
          clonedWrap.style.margin = '0 auto';
          clonedWrap.style.maxWidth = exportWidth + 'px';
          clonedWrap.style.width = exportWidth + 'px';
          clonedWrap.style.boxSizing = 'border-box';
          clonedWrap.style.opacity = '1';
          clonedWrap.style.filter = 'none';

          // 卡片样式强化：纯白卡片 + 细腻边框与柔和微阴影
          clonedWrap.querySelectorAll('.card, .kpi, .dim, .company-card, .report-footer-card, header').forEach(card => {
            card.style.backgroundColor = '#FFFFFF';
            card.style.borderColor = '#E2E8F0';
            card.style.boxShadow = '0 2px 12px rgba(0, 0, 0, 0.04)';
            card.style.opacity = '1';
          });
        }
      }
    }).then(canvas => {
      const a = document.createElement('a');
      // 采用高质量 JPG (0.94 质量比)，体积比庞大的 PNG 小 80%，同时画质细腻锐利
      a.href = canvas.toDataURL('image/jpeg', 0.94);
      const rawClient = state.model?.meta?.客户姓名 || state.model?.person?.name || '客户';
      const clientName = getMaskedName(rawClient);
      a.download = `保单检视报告_${clientName}.jpg`;
      a.click();
    }).catch(err => {
      console.error('保存图片失败:', err);
      alert('保存图片失败，请稍后重试');
    }).finally(() => {
      if (btn) {
        btn.innerHTML = origHtml;
        btn.disabled = false;
      }
    });
  }, 80);
};

/* ---------- 家庭保单体检卡（生成、月历提醒、事件保司热线与图片下载） ---------- */
const FALLBACK_INSURER_HOTLINES = [
  ['友邦', '400-820-5588'],
  ['平安', '95511'],
  ['中国人寿', '95519'],
  ['国寿', '95519'],
  ['太保', '95500'],
  ['太平洋', '95500'],
  ['太平', '95589'],
  ['新华', '95567'],
  ['泰康', '95522'],
  ['人保', '95518'],
  ['招商信诺', '400-888-8288'],
  ['瑞众', '400-818-5588'],
  ['华夏', '400-818-5588'],
  ['众安', '1010-9955'],
  ['中意', '400-888-9888'],
  ['同方全球', '95105768'],
  ['中信保诚', '95558'],
  ['工银安盛', '400-888-8080'],
  ['中宏', '400-883-8038'],
  ['中英', '400-880-0088'],
  ['阳光', '95510'],
  ['中邮', '400-890-9999'],
];

function lookupInsurerHotline(companyName, policy, model) {
  const direct = String(policy?.company_info?.hotline || '').trim();
  if (direct && !direct.includes('官方客服热线')) return direct;

  const comp = String(companyName || policy?.公司 || '').trim();
  const catalog = model?.company_catalog || {};
  if (comp) {
    const clean = comp.replace(/(?:保险)?(?:股份)?有限公司.*$/, '').replace(/(?:人寿|财险|产险|保险|寿险)$/, '');
    for (const [k, info] of Object.entries(catalog)) {
      if (!info?.hotline || String(info.hotline).includes('官方客服热线')) continue;
      if (k === comp || info.full_name === comp || info.short === comp || k.includes(clean) || comp.includes(k.replace(/(?:人寿|财险|产险|保险|寿险)$/, ''))) {
        return info.hotline;
      }
    }
    for (const [kw, num] of FALLBACK_INSURER_HOTLINES) {
      if (comp.includes(kw)) return num;
    }
  }
  return direct || '详询保单官方客服';
}

function buildNextYearCalendarData(model) {
  const metaDate = String(model?.meta?.生成日期 || '');
  const mRepY = metaDate.match(/(\d{4})/);
  const reportYear = mRepY ? parseInt(mRepY[1], 10) : new Date().getFullYear();
  const nextYear = reportYear + 1;
  const nextYearStr = String(nextYear);

  const months = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    payments: [],
    payouts: [],
    payTotal: 0,
    payoutTotal: 0,
  }));

  const parseMonthFromDate = (dateStr) => {
    const mm = String(dateStr || '').match(/\d{4}[-/.年](\d{1,2})/);
    if (!mm) return 1;
    const m = parseInt(mm[1], 10);
    return (m >= 1 && m <= 12) ? m : 1;
  };

  // 1. 下一年缴费提醒：优先月度明细，补充年度计划与单保单年度保费
  const seenPayKeys = new Set();
  const monthlyList = model?.financials?.monthly || [];
  for (const row of monthlyList) {
    const ym = String(row?.月份 || '').match(/(\d{4})年(\d{1,2})月/);
    if (!ym || parseInt(ym[1], 10) !== nextYear) continue;
    const mIdx = parseInt(ym[2], 10) - 1;
    if (mIdx < 0 || mIdx >= 12) continue;
    const items = Array.isArray(row.明细) && row.明细.length > 0
      ? row.明细
      : ((parseFloat(row.保费合计) || parseFloat(row.保费金额) || 0) > 0
          ? [{ 保单号: row.保单号, 保险公司: row.保险公司, 保费金额: row.保费合计 || row.保费金额, 保险条款名称: row.保险条款名称 || row.保单号 }]
          : []);
    for (const it of items) {
      const amt = parseFloat(it?.保费金额) || 0;
      if (amt <= 0) continue;
      const key = `${it.保单号 || ''}_${it.保险条款名称 || ''}`;
      seenPayKeys.add(key);
      months[mIdx].payments.push({
        name: it.保险条款名称 || it.保单号 || '待交保费',
        company: it.保险公司 || '',
        amount: amt,
      });
      months[mIdx].payTotal += amt;
    }
  }

  const buckets = getModelPolicyBuckets(model);
  const allMainPolicies = buckets.allMain || [];
  const annualDetails = model?.financials?.annual?.details?.[nextYearStr] || [];
  for (const it of annualDetails) {
    const amt = parseFloat(it?.保费金额) || 0;
    if (amt <= 0) continue;
    const key = `${it.保单号 || ''}_${it.保险条款名称 || ''}`;
    if (seenPayKeys.has(key)) continue;
    seenPayKeys.add(key);
    const matchedPol = allMainPolicies.find(p => (it.保单号 && p.保单号 === it.保单号) || (it.保险条款名称 && p.保险条款名称 === it.保险条款名称));
    const mIdx = parseMonthFromDate(matchedPol?.生效日期) - 1;
    months[mIdx].payments.push({
      name: it.保险条款名称 || it.保单号 || '年度续期保费',
      company: it.保险公司 || matchedPol?.公司 || '',
      amount: amt,
    });
    months[mIdx].payTotal += amt;
  }

  // 2. 下一年领取提醒：从个人/成员生存金明细提取
  const modelsToScan = (model?.is_family && Array.isArray(model?.members_models) && model.members_models.length > 0)
    ? model.members_models
    : [model];

  const payoutSources = [
    ['未来年金明细', '年金'],
    ['未来关爱金/特别保险金明细', '关爱金'],
    ['未来满期保险金明细', '满期金'],
  ];

  for (const mItem of modelsToScan) {
    const surv = mItem?.coverage_detail?.['生存金责任'] || {};
    const mBuckets = getModelPolicyBuckets(mItem);
    const insuredMain = mBuckets.insuredMain || [];

    for (const [tlKey, label] of payoutSources) {
      const tl = surv[tlKey];
      if (!tl || !Array.isArray(tl.年度)) continue;
      tl.年度.forEach((yStr, idx) => {
        const yMatch = String(yStr || '').match(/(\d{4})/);
        if (!yMatch || parseInt(yMatch[1], 10) !== nextYear) return;
        const amt = parseFloat(tl.金额?.[idx]) || 0;
        if (amt <= 0) return;

        let targetPol = null;
        if (label === '满期金') {
          targetPol = insuredMain.find(p => String(p.满期日期 || '').startsWith(nextYearStr));
        } else {
          targetPol = insuredMain.find(p => {
            const txt = `${p.险种类别 || ''}${p.保险条款名称 || ''}`;
            const effY = parseInt(String(p.生效日期 || '').match(/(\d{4})/)?.[1] || '0', 10);
            const matStr = String(p.满期日期 || '');
            const matY = matStr.includes('终身') ? 9999 : parseInt(matStr.match(/(\d{4})/)?.[1] || '9999', 10);
            return /年金|养老|两全|生存/.test(txt) && (!effY || effY <= nextYear) && matY >= nextYear;
          });
        }

        const dateStr = label === '满期金' ? (targetPol?.满期日期 || targetPol?.生效日期) : targetPol?.生效日期;
        const mIdx = parseMonthFromDate(dateStr) - 1;
        months[mIdx].payouts.push({
          type: label,
          name: targetPol?.保险条款名称 || label,
          amount: amt,
        });
        months[mIdx].payoutTotal += amt;
      });
    }
  }

  const yearPayTotal = months.reduce((s, m) => s + m.payTotal, 0);
  const yearPayoutTotal = months.reduce((s, m) => s + m.payoutTotal, 0);
  return { nextYear, months, yearPayTotal, yearPayoutTotal };
}

function buildEventInsurerContacts(model) {
  const buckets = getModelPolicyBuckets(model);
  const allMain = buckets.allMain || [];
  const ownerName = model?.meta?.客户姓名 || model?.person?.name || '';

  const eventDefs = [
    { key: 'medical', title: '🏥 住院 / 门急诊医疗理赔', match: (p, txt) => /医疗|住院|门诊|津贴|护理/.test(txt) },
    { key: 'disease', title: '🧬 确诊重大疾病 / 轻中症', match: (p, txt) => (/重疾|疾病/.test(txt) && !/医疗/.test(txt)) || (p.covered_dims || []).includes('疾病') },
    { key: 'accident', title: '⚡ 意外身故 / 伤残 / 交通意外', match: (p, txt) => /意外/.test(txt) || (p.保障责任 || []).some(r => /意外/.test(r.责任 || '') && parsePolicyMoneyVal(r.金额) > 0) && /两全/.test(txt) },
    { key: 'death', title: '🛡️ 身故 / 全残传承理赔', match: (p, txt) => /终身寿|定期寿|寿险/.test(txt) || hasDeathBenefit(p) },
    { key: 'survival', title: '💰 年金领取 / 满期金 / 保全', match: (p, txt) => /年金|养老|两全/.test(txt) },
  ];

  return eventDefs.map(ev => {
    const seen = new Set();
    const policies = [];
    for (const p of allMain) {
      const name = p.保险条款名称 || p.条款名称 || '';
      const cat = p.险种类别 || '';
      const txt = `${name}${cat}`;
      if (!ev.match(p, txt)) continue;
      const comp = p.公司 || '在案保司';
      const pNo = p.保单号 || '';
      const uniq = `${comp}_${pNo}_${name}`;
      if (seen.has(uniq)) continue;
      seen.add(uniq);
      const isFam = isFamilyInsuredPolicy(p, ownerName);
      const roleTag = p.团个 === '团体' ? '团体' : (isFam ? `家人·${p.被保人 || ''}` : '');
      policies.push({
        company: comp,
        hotline: lookupInsurerHotline(comp, p, model),
        name,
        policyNo: pNo,
        tag: roleTag,
      });
    }
    const groupMap = new Map();
    const groups = [];
    for (const pol of policies) {
      const hotline = String(pol.hotline || '').trim();
      const normTel = hotline.replace(/[\s\-()（）]/g, '');
      const hasValidTel = /\d{4,}/.test(normTel) && !hotline.includes('官方客服热线');
      const groupKey = hasValidTel ? `tel:${normTel}` : `comp:${pol.company}`;
      let grp = groupMap.get(groupKey);
      if (!grp) {
        grp = {
          key: groupKey,
          hotline,
          companies: [],
          company: pol.company,
          policies: [],
        };
        groupMap.set(groupKey, grp);
        groups.push(grp);
      }
      if (pol.company) {
        const coveredIdx = grp.companies.findIndex(c => c === pol.company || c.startsWith(pol.company) || pol.company.startsWith(c));
        if (coveredIdx === -1) {
          grp.companies.push(pol.company);
        } else if (pol.company.length > grp.companies[coveredIdx].length) {
          grp.companies[coveredIdx] = pol.company;
        }
        grp.company = grp.companies.join(' / ');
      }
      grp.policies.push(pol);
    }
    return { key: ev.key, title: ev.title, policies, groups };
  }).filter(ev => ev.groups.length > 0);
}

function buildHealthCardHtml(model) {
  const m = model || state.model;
  if (!m) return '';
  const todayStr = new Date().toISOString().slice(0, 10);
  const rawName = m.meta?.客户姓名 || m.person?.name || '客户';
  const displayName = getMaskedName(rawName);
  const buckets = getModelPolicyBuckets(m, rawName);

  const insuredCnt = buckets.insuredMain.length;
  const personalCnt = buckets.personalMain.length;
  const groupCnt = buckets.groupMain.length;
  const familyCnt = buckets.familyMain.length;
  const totalCv = Math.max(Number(m.financials?.['现金价值合计']) || 0, (parseFloat(m.overview?.['现金价值万元']) || 0) * 10000);

  // 维度分布统计
  const pyrOrder = ['终身寿险', '养老年金', '教育金/年金', '意外伤害', '重疾/疾病', '医疗保险', '定期寿险'];
  const pyrCounts = Object.fromEntries(pyrOrder.map(k => [k, 0]));
  for (const p of buckets.insuredMain) {
    const cat = classifyPyramidCategory(p);
    if (pyrCounts[cat] !== undefined) pyrCounts[cat]++;
  }

  const dims = m.person?.dimensions || {};
  const pureDeathText = dims['身故']?.pure_text || dims['身故']?.text || '0元';
  const accDeathText = dims['身故']?.accident_text || dims['身故']?.text || '0元';
  const disText = dims['疾病']?.text || '0元';
  const medText = dims['医疗']?.text || '0元';

  // 下一年月历视图
  const cal = buildNextYearCalendarData(m);

  // 事件对应保单及保司联系方式
  const events = buildEventInsurerContacts(m);

  // 专属顾问信息（与页面底部同步）
  const agentName = (document.getElementById('footer-agent-name')?.textContent || '专属保险规划顾问').trim();
  const agentTitle = (document.getElementById('footer-agent-title')?.textContent || '资深保险规划顾问').trim();
  const agentContact = (document.getElementById('footer-agent-contact')?.textContent || '138-0000-0000').trim();
  const agentDesc = (document.getElementById('footer-agent-desc')?.textContent || '').trim() || '理赔协助 · 保单保全 · 年度家庭保障检视服务';
  const agentAvatar = document.getElementById('footer-agent-avatar-img')?.getAttribute('src') || './static/agent_avatar.png';
  const qrWrap = document.getElementById('footer-agent-qrcode-wrap');
  const qrImg = document.getElementById('footer-agent-qrcode-img');
  const hasQr = qrWrap && !qrWrap.classList.contains('is-empty') && qrImg && qrImg.getAttribute('src');

  return `
    <div class="hc-banner">
      <div>
        <div class="hc-title">🪪 ${esc(displayName)} · 家庭保单体检卡</div>
        <div class="hc-sub">保障全景速览 · 缴费领取月历 · 理赔服务通讯录</div>
      </div>
      <div class="hc-dates">
        <div>生成日期：<b>${esc(todayStr)}</b></div>
        ${m.meta?.生成日期 ? `<div>报告基准：${esc(m.meta.生成日期)}</div>` : ''}
      </div>
    </div>

    <div class="hc-body">
      <!-- 核心指标 -->
      <div class="hc-kpi-grid">
        <div class="hc-kpi-box">
          <div class="hc-kpi-label">当前保障主险单数</div>
          <div class="hc-kpi-val">${insuredCnt} <small style="font-size:12px;font-weight:700;">件</small></div>
          <div class="hc-kpi-sub">个人 ${personalCnt} 件 · 团体 ${groupCnt} 件${familyCnt > 0 ? ` · 为家人 ${familyCnt} 件` : ''}</div>
        </div>
        <div class="hc-kpi-box is-highlight">
          <div class="hc-kpi-label">累计现金价值</div>
          <div class="hc-kpi-val">${esc(fmtPolicyValueDisplay(totalCv))}</div>
          <div class="hc-kpi-sub">确定性保单储蓄现价储备</div>
        </div>
        <div class="hc-kpi-box">
          <div class="hc-kpi-label">${cal.nextYear} 年收支提醒</div>
          <div class="hc-kpi-val" style="font-size:14px;">领 ${esc(fmtCompShortAmt(cal.yearPayoutTotal))} / 交 ${esc(fmtCompShortAmt(cal.yearPayTotal))}</div>
          <div class="hc-kpi-sub">提前预留资金，避免断保漏领</div>
        </div>
      </div>

      <!-- 保障维度分布 -->
      <div class="hc-section">
        <div class="hc-section-head">
          <span class="hc-section-title">🏛️ 保障维度分布与核心保额</span>
          <span class="hc-section-sub">本人被保主险 ${insuredCnt} 件</span>
        </div>
        <div class="hc-dim-chips">
          ${pyrOrder.map(k => {
            const cnt = pyrCounts[k];
            return `
              <div class="hc-dim-chip ${cnt > 0 ? 'is-active' : ''}">
                <span>${esc(k)}</span>
                <span>${cnt > 0 ? `${cnt} 件` : '未配'}</span>
              </div>
            `;
          }).join('')}
        </div>
        <div class="hc-quota-pills">
          <span class="hc-quota-pill">纯身故：<b>${esc(pureDeathText)}</b></span>
          <span class="hc-quota-pill">意外身故：<b>${esc(accDeathText)}</b></span>
          <span class="hc-quota-pill">重大疾病：<b>${esc(disText)}</b></span>
          <span class="hc-quota-pill">住院医疗：<b>${esc(medText)}</b></span>
        </div>
      </div>

      <!-- 下一年月历视图（缴费与领取提醒） -->
      <div class="hc-section">
        <div class="hc-section-head">
          <span class="hc-section-title">📅 ${cal.nextYear} 年保单月历提醒（缴费 &amp; 领取）</span>
          <span class="hc-section-sub">合计待交 ${esc(fmtCompShortAmt(cal.yearPayTotal))} · 预计领取 ${esc(fmtCompShortAmt(cal.yearPayoutTotal))}</span>
        </div>
        <div class="hc-cal-grid">
          ${cal.months.map(mo => {
            const hasEv = mo.payments.length > 0 || mo.payouts.length > 0;
            return `
              <div class="hc-cal-cell ${hasEv ? 'has-event' : ''}">
                <div class="hc-cal-month">
                  <span>${mo.month}月</span>
                </div>
                ${mo.payments.map(p => `
                  <div class="hc-cal-pill is-pay">💳 交 ${esc(fmtCompShortAmt(p.amount))} · ${esc(p.name)}</div>
                `).join('')}
                ${mo.payouts.map(g => `
                  <div class="hc-cal-pill is-payout">💰 领 ${esc(fmtCompShortAmt(g.amount))} · ${esc(g.type)}</div>
                `).join('')}
                ${!hasEv ? '<div class="hc-cal-empty">本月无待交/领取</div>' : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- 不同保险事件对应的保单保司联系方式 -->
      <div class="hc-section">
        <div class="hc-section-head">
          <span class="hc-section-title">📞 出险与保全 · 保司官方服务热线</span>
          <span class="hc-section-sub">建议收藏备用，遇事按场景一键联系对应保司</span>
        </div>
        <div class="hc-event-list">
          ${events.length > 0 ? events.map(ev => `
            <div class="hc-event-row">
              <div class="hc-event-name">${esc(ev.title)}</div>
              <div class="hc-event-groups">
                ${(ev.groups || []).map(grp => `
                  <div class="hc-event-group">
                    <div class="hc-event-group-head">
                      <span class="hc-event-group-comp">
                        <b>${esc(grp.company)}</b>
                        ${grp.policies.length > 1 ? `<span class="hc-event-group-cnt">${grp.policies.length} 件</span>` : ''}
                      </span>
                      <span class="hc-hotline-badge">☎️ ${esc(grp.hotline)}</span>
                    </div>
                    <div class="hc-event-group-policies">
                      ${grp.policies.map(pol => `
                        <div class="hc-event-policy-item">
                          <span>• ${esc(pol.name)}${pol.policyNo ? ` (${esc(pol.policyNo)})` : ''}${pol.tag ? ` <span class="fm-sub-tag">${esc(pol.tag)}</span>` : ''}</span>
                        </div>
                      `).join('')}
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('') : '<div style="font-size:12px;color:#64748B;">暂无在案保单记录</div>'}
        </div>
      </div>

      <!-- 专属顾问联系方式 -->
      <div class="hc-advisor-footer">
        <div class="hc-advisor-left">
          <img src="${esc(agentAvatar)}" alt="专属顾问头像" class="hc-advisor-avatar">
          <div>
            <div style="font-size:13.5px;font-weight:800;color:#0F172A;">${esc(agentName)} <span style="font-size:11px;font-weight:700;color:#BE123C;background:#FFF1F2;border:1px solid #FECDD3;border-radius:999px;padding:1px 7px;margin-left:4px;">${esc(agentTitle)}</span></div>
            <div style="font-size:12px;color:#334155;margin-top:2px;">📱 专属顾问联系方式：<b>${esc(agentContact)}</b></div>
            <div style="font-size:10.5px;color:#64748B;margin-top:2px;">${esc(agentDesc)}</div>
          </div>
        </div>
        ${hasQr ? `<img src="${esc(qrImg.getAttribute('src'))}" alt="顾问微信二维码" class="hc-advisor-qr">` : ''}
      </div>
    </div>
  `;
}

window.openHealthCardModal = function () {
  if (!state.model) {
    alert('暂无保单分析数据，请先上传保单检视报告 (PDF) 后再生成体检卡！');
    return;
  }
  const captureEl = document.getElementById('health-card-capture');
  if (captureEl) {
    captureEl.innerHTML = buildHealthCardHtml(state.model);
  }
  const modal = document.getElementById('healthCardModal');
  if (modal) {
    modal.style.display = 'flex';
  }
};

window.closeHealthCardModal = function () {
  const modal = document.getElementById('healthCardModal');
  if (modal) {
    modal.style.display = 'none';
  }
};

window.downloadHealthCardImage = function () {
  const el = document.getElementById('health-card-capture');
  if (!el || !state.model) return;
  const btn = document.getElementById('btn-download-health-card');
  const origHtml = btn ? btn.innerHTML : '📥 下载体检卡图片';
  if (btn) {
    btn.innerHTML = '⏳ 正在生成...';
    btn.disabled = true;
  }
  const rawClient = state.model?.meta?.客户姓名 || state.model?.person?.name || '客户';
  const clientName = getMaskedName(rawClient);
  const todayStr = new Date().toISOString().slice(0, 10);

  html2canvas(el, {
    scale: 3,
    useCORS: true,
    backgroundColor: '#FFFFFF',
    logging: false,
    windowWidth: 780,
  }).then(canvas => {
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${clientName}_家庭保单体检卡_${todayStr}.png`;
    a.click();
  }).catch(err => {
    console.error('下载体检卡失败:', err);
    alert('生成体检卡图片失败，请稍后重试');
  }).finally(() => {
    if (btn) {
      btn.innerHTML = origHtml;
      btn.disabled = false;
    }
  });
};

window.triggerAvatarUpload = function () {
  const inp = document.getElementById('input-agent-avatar');
  if (inp) inp.click();
};

window.handleAgentAvatarUpload = function (e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (evt) {
    const dataUrl = evt.target.result;
    const imgEl = document.getElementById('footer-agent-avatar-img');
    if (imgEl) imgEl.src = dataUrl;
    try {
      localStorage.setItem('poi_agent_avatar', dataUrl);
    } catch (err) {
      console.warn('头像数据过大，无法存入 localStorage');
    }
    const acClient = window.WonderSIS && window.WonderSIS.AccountClient;
    if (acClient && acClient.getCachedSessionSync?.()?.token) {
      acClient.uploadMedia('avatar', dataUrl).then((res) => {
        if (res?.url && imgEl) imgEl.src = res.url;
      }).catch(() => {});
    }
  };
  reader.readAsDataURL(file);
};

window.triggerQrUpload = function () {
  const inp = document.getElementById('input-agent-qr');
  if (inp) inp.click();
};

function setAgentQrDisplay(dataUrl) {
  const wrapEl = document.getElementById('footer-agent-qrcode-wrap');
  const imgEl = document.getElementById('footer-agent-qrcode-img');
  const placeholderEl = document.getElementById('footer-agent-qrcode-placeholder');
  const labelEl = document.getElementById('footer-agent-qrcode-label');
  const hasQr = Boolean(dataUrl);

  if (wrapEl) wrapEl.classList.toggle('is-empty', !hasQr);
  if (imgEl) {
    if (hasQr) {
      imgEl.src = dataUrl;
      imgEl.style.display = 'block';
    } else {
      imgEl.removeAttribute('src');
      imgEl.style.display = 'none';
    }
  }
  if (placeholderEl) placeholderEl.style.display = hasQr ? 'none' : 'flex';
  if (labelEl) labelEl.textContent = hasQr ? '扫码添加微信' : '点击上传微信';
}

window.handleAgentQrUpload = function (e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (evt) {
    const dataUrl = evt.target.result;
    setAgentQrDisplay(dataUrl);
    try {
      localStorage.setItem('poi_agent_qrcode', dataUrl);
    } catch (err) {
      console.warn('二维码数据过大，无法存入 localStorage');
    }
    const acClient = window.WonderSIS && window.WonderSIS.AccountClient;
    if (acClient && acClient.getCachedSessionSync?.()?.token) {
      acClient.uploadMedia('qrcode', dataUrl).then((res) => {
        if (res?.url) setAgentQrDisplay(res.url);
      }).catch(() => {});
    }
  };
  reader.readAsDataURL(file);
};

const DEFAULT_AGENT_DESC = '专注家庭重疾、医疗防线与年金财富传承规划，提供独立客观中立的保单检视咨询';
const DEFAULT_AGENT_TITLE = '资深保险规划顾问';

let cloudProfileSyncTimer = null;
function scheduleCloudProfileSync() {
  const acClient = window.WonderSIS && window.WonderSIS.AccountClient;
  if (!acClient || !acClient.getCachedSessionSync?.()?.token) return;
  if (cloudProfileSyncTimer) clearTimeout(cloudProfileSyncTimer);
  cloudProfileSyncTimer = setTimeout(() => {
    const nameEl = document.getElementById('footer-agent-name');
    const titleEl = document.getElementById('footer-agent-title');
    const contactEl = document.getElementById('footer-agent-contact');
    const descEl = document.getElementById('footer-agent-desc');
    acClient.updateProfile({
      displayName: nameEl ? nameEl.textContent.trim() : '',
      title: titleEl ? titleEl.textContent.trim() : '',
      contact: contactEl ? contactEl.textContent.trim() : '',
      bio: descEl ? descEl.textContent.trim() : '',
    }).catch(() => {});
  }, 600);
}

window.refreshPoiAccountBadge = function () {
  const badgeEl = document.getElementById('poi-account-badge-text');
  if (!badgeEl) return;
  const acClient = window.WonderSIS && window.WonderSIS.AccountClient;
  const snap = acClient && acClient.getCachedSnapshot ? acClient.getCachedSnapshot() : null;
  if (!snap || !snap.user) {
    badgeEl.textContent = '账户 / 名片';
    return;
  }
  const total = snap.poiQuota && typeof snap.poiQuota.total === 'number' ? snap.poiQuota.total : 0;
  badgeEl.textContent = `${snap.user.agentCode} · 余 ${total} 次`;
};

function applyCloudProfileToFooter(profile) {
  if (!profile || typeof profile !== 'object') return;
  const nameEl = document.getElementById('footer-agent-name');
  const titleEl = document.getElementById('footer-agent-title');
  const contactEl = document.getElementById('footer-agent-contact');
  const descEl = document.getElementById('footer-agent-desc');
  const avatarImg = document.getElementById('footer-agent-avatar-img');
  if (profile.displayName && nameEl) nameEl.textContent = profile.displayName;
  if (profile.title && titleEl) titleEl.textContent = profile.title;
  if (profile.contact && contactEl) contactEl.textContent = profile.contact;
  if (profile.bio && descEl) descEl.textContent = profile.bio;
  if (profile.avatarUrl && avatarImg) avatarImg.src = profile.avatarUrl;
  if (profile.qrcodeUrl) setAgentQrDisplay(profile.qrcodeUrl);
}

window.resetAgentInfo = function () {
  if (!confirm('确定重置顾问名片（头像、姓名、头衔、电话、简介与个人二维码）为默认值吗？')) return;
  localStorage.removeItem('poi_agent_name');
  localStorage.removeItem('poi_agent_title');
  localStorage.removeItem('poi_agent_contact');
  localStorage.removeItem('poi_agent_desc');
  localStorage.removeItem('poi_agent_avatar');
  localStorage.removeItem('poi_agent_qrcode');

  const nameEl = document.getElementById('footer-agent-name');
  const titleEl = document.getElementById('footer-agent-title');
  const contactEl = document.getElementById('footer-agent-contact');
  const descEl = document.getElementById('footer-agent-desc');
  const avatarImg = document.getElementById('footer-agent-avatar-img');

  if (nameEl) nameEl.textContent = '专属保险规划顾问';
  if (titleEl) titleEl.textContent = DEFAULT_AGENT_TITLE;
  if (contactEl) contactEl.textContent = '138-0000-0000';
  if (descEl) descEl.textContent = DEFAULT_AGENT_DESC;
  if (avatarImg) avatarImg.src = './static/agent_avatar.png';
  setAgentQrDisplay('');
  scheduleCloudProfileSync();
};

function initAgentInfo() {
  const nameEl = document.getElementById('footer-agent-name');
  const titleEl = document.getElementById('footer-agent-title');
  const contactEl = document.getElementById('footer-agent-contact');
  const descEl = document.getElementById('footer-agent-desc');
  const avatarImg = document.getElementById('footer-agent-avatar-img');

  if (nameEl) {
    const savedName = localStorage.getItem('poi_agent_name');
    if (savedName) nameEl.textContent = savedName;
    nameEl.addEventListener('input', () => {
      localStorage.setItem('poi_agent_name', nameEl.textContent.trim());
      scheduleCloudProfileSync();
    });
    nameEl.addEventListener('blur', () => {
      localStorage.setItem('poi_agent_name', nameEl.textContent.trim());
      scheduleCloudProfileSync();
    });
  }
  if (titleEl) {
    const savedTitle = localStorage.getItem('poi_agent_title');
    if (savedTitle !== null && savedTitle !== '') titleEl.textContent = savedTitle;
    titleEl.addEventListener('input', () => {
      localStorage.setItem('poi_agent_title', titleEl.textContent.trim());
      scheduleCloudProfileSync();
    });
    titleEl.addEventListener('blur', () => {
      localStorage.setItem('poi_agent_title', titleEl.textContent.trim());
      scheduleCloudProfileSync();
    });
  }
  if (contactEl) {
    const savedContact = localStorage.getItem('poi_agent_contact');
    if (savedContact) contactEl.textContent = savedContact;
    contactEl.addEventListener('input', () => {
      localStorage.setItem('poi_agent_contact', contactEl.textContent.trim());
      scheduleCloudProfileSync();
    });
    contactEl.addEventListener('blur', () => {
      localStorage.setItem('poi_agent_contact', contactEl.textContent.trim());
      scheduleCloudProfileSync();
    });
  }
  if (descEl) {
    const savedDesc = localStorage.getItem('poi_agent_desc');
    if (savedDesc !== null) descEl.textContent = savedDesc;
    descEl.addEventListener('input', () => {
      localStorage.setItem('poi_agent_desc', descEl.textContent.trim());
      scheduleCloudProfileSync();
    });
    descEl.addEventListener('blur', () => {
      localStorage.setItem('poi_agent_desc', descEl.textContent.trim());
      scheduleCloudProfileSync();
    });
  }
  if (avatarImg) {
    const savedAvatar = localStorage.getItem('poi_agent_avatar');
    if (savedAvatar) avatarImg.src = savedAvatar;
  }
  const savedQr = localStorage.getItem('poi_agent_qrcode');
  setAgentQrDisplay(savedQr || '');

  const acClient = window.WonderSIS && window.WonderSIS.AccountClient;
  if (acClient) {
    acClient.loadSession().then((sess) => {
      if (sess && sess.snapshot) {
        applyCloudProfileToFooter(sess.snapshot.profile);
        window.refreshPoiAccountBadge();
      }
      if (sess && sess.token) {
        acClient.refreshMe().then((next) => {
          if (next && next.snapshot) {
            applyCloudProfileToFooter(next.snapshot.profile);
            window.refreshPoiAccountBadge();
          }
        }).catch(() => {});
      }
    });
    acClient.onSessionChange((sess) => {
      if (sess && sess.snapshot) {
        applyCloudProfileToFooter(sess.snapshot.profile);
      }
      window.refreshPoiAccountBadge();
    });
  }
}

window.openPoiQuotaExhaustedModal = function (customDesc) {
  const modal = document.getElementById('poiQuotaExhaustedModal');
  if (!modal) return;
  const descEl = document.getElementById('poiQuotaExhaustedDesc');
  if (descEl && customDesc) {
    descEl.textContent = String(customDesc);
  }
  modal.style.display = 'flex';
};

window.closePoiQuotaExhaustedModal = function () {
  const modal = document.getElementById('poiQuotaExhaustedModal');
  if (modal) modal.style.display = 'none';
};

window.goToAccountCenterFromQuotaModal = function (tabId) {
  window.closePoiQuotaExhaustedModal();
  window.WonderSIS?.AccountCenter?.open?.(tabId || 'subscription');
};

window.addEventListener('message', (e) => {
  if (e && e.data && e.data.type === 'WS_ACCOUNT_SYNC' && e.data.session) {
    const acClient = window.WonderSIS && window.WonderSIS.AccountClient;
    if (acClient && typeof acClient.saveSession === 'function') {
      acClient.saveSession(e.data.session).then(() => {
        if (e.data.session.snapshot) applyCloudProfileToFooter(e.data.session.snapshot.profile);
        window.refreshPoiAccountBadge();
      });
    }
  } else if (e && e.data && e.data.type === 'WS_EXPRESS_PRODUCTS_SYNC') {
    if (e.data.productsCache) mergeExpressProductsCache(e.data.productsCache);
    if (Array.isArray(e.data.favorites)) setFavoriteProducts(e.data.favorites);
    refreshOpenQuickPopoverIfVisible();
  } else if (e && e.data && e.data.type === 'WS_FAVORITE_PRODUCTS_SYNC' && Array.isArray(e.data.favorites)) {
    setFavoriteProducts(e.data.favorites);
    refreshOpenQuickPopoverIfVisible();
  }
});

// 初始化（刷新或进入页面时：自动恢复已解析数据，若无数据则展示居中上传卡片）
window.addEventListener('DOMContentLoaded', () => {
  changeTheme('red');
  const savedWidth = localStorage.getItem('poi_page_width') || 'wide';
  setPageWidth(savedWidth);
  initAgentInfo();
  window.refreshPoiAccountBadge();
  hydrateExpressProductsCacheAsync();

  if (typeof window.location !== 'undefined' && window.location.search.includes('account=1')) {
    const accountPageUrl = window.WonderSIS?.AccountCenter?.buildAccountPageUrl?.('profile') || '../account/index.html';
    window.location.replace(accountPageUrl);
    return;
  }

  loadData();
});


/* ---------- 数据管理 (JSON 查看/修改/导出) ---------- */
const jsonState = {
  currentType: "config", // "config" | "raw" | "analysis"
  configData: null,
  rawData: null,
  analysisData: null,
};

async function loadJsonData(force = false) {
  const editor = document.getElementById("json-editor");
  if (!editor) return;

  try {
    if (force || (!state.config && !state.raw && !state.model)) {
      const saved = await poiStore.load();
      if (saved) {
        if (saved.config && (!state.config || force)) state.config = saved.config;
        if (saved.raw && (!state.raw || force)) state.raw = saved.raw;
        if (saved.model && (!state.model || force)) state.model = saved.model;
      }
    }
    if (jsonState.currentType === "config") {
      if (!jsonState.configData || force) {
        if (state.config) {
          jsonState.configData = state.config;
        } else if (state.raw) {
          const engine = await (window.__loadPoiEngine ? window.__loadPoiEngine() : import("./static/poi_engine.js"));
          jsonState.configData = engine.generateStructuredConfig(state.raw, {
            birthday: getClientBirthday(),
            preferences: collectCurrentPreferences(),
          });
        } else {
          jsonState.configData = null;
        }
      }
      editor.value = jsonState.configData ? JSON.stringify(jsonState.configData, null, 2) : "// 暂无结构化配置数据，请先上传保单 PDF 或导入配置文件";
    } else if (jsonState.currentType === "raw") {
      if (!jsonState.rawData || force) {
        jsonState.rawData = state.raw || (state.model ? {
          meta: state.model.meta || {},
          is_family: state.model.is_family,
          family_members: state.model.family_members,
          insured_policies: [
            ...(state.model.person?.personal || []),
            ...(state.model.person?.group || []),
          ],
          applicant_policies: state.model.person?.applicant || [],
          policy_details: state.model.policies || [],
        } : null);
      }
      editor.value = jsonState.rawData ? JSON.stringify(jsonState.rawData, null, 2) : "// 暂无原始解析数据，请先上传保单 PDF 报告";
    } else {
      if (!jsonState.analysisData || force) {
        jsonState.analysisData = state.model || null;
      }
      editor.value = jsonState.analysisData ? JSON.stringify(jsonState.analysisData, null, 2) : "// 暂无分析结果数据，请先上传保单 PDF 报告";
    }
    updateJsonStatusBar();
  } catch (err) {
    editor.value = "// 加载失败: " + err.message;
  }
}

function switchJsonView(type) {
  jsonState.currentType = type;
  const btnConfig = document.getElementById("btn-show-config");
  const btnRaw = document.getElementById("btn-show-raw");
  const btnAnalysis = document.getElementById("btn-show-analysis");
  const hint = document.getElementById("json-hint");
  const saveBtn = document.getElementById("btn-save-json");

  btnConfig?.classList.toggle("active", type === "config");
  btnRaw?.classList.toggle("active", type === "raw");
  btnAnalysis?.classList.toggle("active", type === "analysis");

  if (type === "config") {
    if (hint) hint.textContent = "当前正在查看结构化配置文件 (config.json)，可在此编辑并点击右上角「保存配置并重新渲染」。";
    if (saveBtn) {
      saveBtn.style.display = "inline-block";
      saveBtn.textContent = "💾 保存配置并重新渲染";
    }
  } else if (type === "raw") {
    if (hint) hint.textContent = "当前正在查看原始提取数据 (raw.json)，修改后将自动同步更新结构化配置并重新渲染。";
    if (saveBtn) {
      saveBtn.style.display = "inline-block";
      saveBtn.textContent = "💾 保存修改并重新分析";
    }
  } else {
    if (hint) hint.textContent = "当前正在查看渲染结果模型 (analysis.json)。此模型由结构化配置文件编译生成，建议修改 config.json。";
    if (saveBtn) {
      saveBtn.style.display = "none";
    }
  }

  loadJsonData();
}

function formatJsonEditor() {
  const editor = document.getElementById("json-editor");
  if (!editor) return;
  try {
    const obj = JSON.parse(editor.value);
    editor.value = JSON.stringify(obj, null, 2);
    updateJsonStatusBar();
  } catch (e) {
    alert("JSON 格式有误，无法格式化: " + e.message);
  }
}

function updateJsonStatusBar() {
  const editor = document.getElementById("json-editor");
  const infoLeft = document.getElementById("json-info-left");
  const infoRight = document.getElementById("json-info-right");
  if (!editor) return;

  const len = editor.value.length;
  const kb = (len / 1024).toFixed(1);
  const lines = editor.value.split("\n").length;
  if (infoLeft) infoLeft.textContent = `行数: ${lines} | 字符数: ${len.toLocaleString()} | 大小: ${kb} KB`;

  try {
    JSON.parse(editor.value);
    if (infoRight) {
      infoRight.textContent = "✓ 格式正确";
      infoRight.style.color = "#10B981";
    }
  } catch (err) {
    if (infoRight) {
      infoRight.textContent = "⚠ 语法错误: " + err.message.slice(0, 35);
      infoRight.style.color = "#EF4444";
    }
  }
}

async function saveRawJsonData() {
  const editor = document.getElementById("json-editor");
  if (!editor) return;

  let parsed = null;
  try {
    parsed = JSON.parse(editor.value);
  } catch (e) {
    alert("保存失败：JSON 语法错误！\n" + e.message);
    return;
  }

  const saveBtn = document.getElementById("btn-save-json");
  const oldText = saveBtn ? saveBtn.textContent : "";
  if (saveBtn) saveBtn.textContent = "⏳ 正在本地重算...";

  try {
    if (jsonState.currentType === "config" || jsonState.currentType === "raw") {
      await renderFromConfig(parsed, { applyPreferences: jsonState.currentType === "config" });
    } else {
      state.model = parsed;
      jsonState.analysisData = parsed;
      await poiStore.save({ config: state.config || null, raw: state.raw || null, model: state.model });
      showAnalysisOverview();
      switchTab("t-overview");
      renderAll();
    }

    setTimeout(() => {
      alert("🎉 配置文件保存成功！\n仪表盘分析页面已基于最新配置重新渲染。");
    }, 80);
  } catch (err) {
    alert("本地重算失败: " + err.message);
  } finally {
    if (saveBtn) saveBtn.textContent = oldText;
  }
}

function downloadCurrentJson() {
  const type = jsonState.currentType;
  let data = null;
  let filename = "poi-config.json";
  if (type === "config") {
    data = jsonState.configData || state.config;
    const clientName = String(data?.client?.name || state.model?.meta?.客户姓名 || "").replace(/[\\/:*?"<>|]/g, "").trim();
    filename = clientName ? `${clientName}-保单结构化配置.json` : "poi-config.json";
  } else if (type === "analysis") {
    data = jsonState.analysisData || state.model;
    filename = "poi-analysis.json";
  } else {
    data = jsonState.rawData || state.raw;
    filename = "poi-raw.json";
  }
  if (!data) {
    alert("暂无可导出的 JSON 数据");
    return;
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 1500);
}

window.triggerConfigImport = function () {
  const input = document.getElementById("config-file-input");
  if (input) input.click();
};

window.handleConfigFileImport = async function (e) {
  const file = e?.target?.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    await renderFromConfig(parsed, { applyPreferences: true });
    switchJsonView("config");
    loadJsonData(true);
    alert("🎉 结构化配置文件导入成功！页面已基于导入配置重新渲染。");
  } catch (err) {
    alert("导入配置文件失败: " + (err.message || "JSON 格式有误"));
  } finally {
    if (e?.target) e.target.value = "";
  }
};

function searchJsonText() {
  const kw = (document.getElementById("json-search-kw")?.value || "").trim();
  const editor = document.getElementById("json-editor");
  if (!editor || !kw) return;

  const content = editor.value;
  const idx = content.toLowerCase().indexOf(kw.toLowerCase(), editor.selectionEnd);
  const foundIdx = idx !== -1 ? idx : content.toLowerCase().indexOf(kw.toLowerCase(), 0);

  if (foundIdx !== -1) {
    editor.focus();
    editor.setSelectionRange(foundIdx, foundIdx + kw.length);
    // 粗略计算并滚动到对应位置
    const linesBefore = content.substring(0, foundIdx).split("\n").length;
    const totalLines = content.split("\n").length;
    editor.scrollTop = (linesBefore / totalLines) * editor.scrollHeight - 100;
  } else {
    alert("未找到关键字: " + kw);
  }
}

// 绑定快捷键与事件
document.addEventListener("DOMContentLoaded", () => {
  const editor = document.getElementById("json-editor");
  if (editor) {
    editor.addEventListener("input", updateJsonStatusBar);
    editor.addEventListener("keydown", (e) => {
      // Tab 键插入2个空格
      if (e.key === "Tab") {
        e.preventDefault();
        const start = editor.selectionStart;
        const end = editor.selectionEnd;
        editor.value = editor.value.substring(0, start) + "  " + editor.value.substring(end);
        editor.selectionStart = editor.selectionEnd = start + 2;
        updateJsonStatusBar();
      }
      // Ctrl+S / Cmd+S 快速保存
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        if (jsonState.currentType === "raw") {
          saveRawJsonData();
        } else {
          formatJsonEditor();
        }
      }
    });
  }

  // 导航切换到 JSON Tab 时自动载入
  document.querySelectorAll("#nav button").forEach(b => {
    b.addEventListener("click", () => {
      if (b.dataset.t === "t-json") {
        loadJsonData();
      }
    });
  });

  // 监听 Skill Markdown 编辑器字数
  const skillTextarea = document.getElementById("skill-markdown-textarea");
  if (skillTextarea) {
    skillTextarea.addEventListener("input", () => {
      const countEl = document.getElementById("skill-word-count");
      if (countEl) {
        countEl.textContent = `${skillTextarea.value.length} 字符 · ${skillTextarea.value.split('\n').length} 行`;
      }
    });
  }
});

/* ---------- 自定义 Skill Markdown 在线编辑器 ---------- */
window.openSkillModal = function () {
  const modal = document.getElementById('skillEditorModal');
  const menu = document.getElementById('toolsDropdownMenu');
  if (menu) menu.style.display = 'none';
  if (modal) {
    modal.style.display = 'flex';
    setSkillEditorTab('edit');
    reloadSkillContent();
  }
};

window.closeSkillModal = function () {
  const modal = document.getElementById('skillEditorModal');
  if (modal) modal.style.display = 'none';
};

window.setSkillEditorTab = function (tab) {
  const btnEdit = document.getElementById('btn-skill-tab-edit');
  const btnPrev = document.getElementById('btn-skill-tab-preview');
  const editPane = document.getElementById('skill-edit-pane');
  const prevPane = document.getElementById('skill-preview-pane');
  const prevContent = document.getElementById('skill-preview-content');
  const textarea = document.getElementById('skill-markdown-textarea');

  if (tab === 'edit') {
    btnEdit?.classList.add('active');
    btnPrev?.classList.remove('active');
    if (editPane) editPane.style.display = 'block';
    if (prevPane) prevPane.style.display = 'none';
  } else {
    btnEdit?.classList.remove('active');
    btnPrev?.classList.add('active');
    if (editPane) editPane.style.display = 'none';
    if (prevPane) prevPane.style.display = 'block';
    if (prevContent && textarea) {
      prevContent.textContent = textarea.value || '(暂无内容)';
    }
  }
};

window.reloadSkillContent = async function () {
  const textarea = document.getElementById("skill-markdown-textarea");
  const statusEl = document.getElementById("skill-file-status");
  const countEl = document.getElementById("skill-word-count");
  if (!textarea) return;

  try {
    let content = "";
    try {
      content = localStorage.getItem("poi_custom_skill_md") || "";
    } catch (e) {}
    if (!content) content = window.__POI_DEFAULT_SKILL_MD || "";
    textarea.value = content;
    if (statusEl) statusEl.textContent = "✅ 已加载本地分析规约（保存在浏览器本地存储）";
    if (countEl) countEl.textContent = `${textarea.value.length} 字符 · ${textarea.value.split("\n").length} 行`;
  } catch (err) {
    if (statusEl) statusEl.textContent = "❌ 加载失败: " + err.message;
  }
};

window.saveSkillContent = async function () {
  const textarea = document.getElementById("skill-markdown-textarea");
  const statusEl = document.getElementById("skill-file-status");
  if (!textarea) return;

  const content = textarea.value;
  try {
    localStorage.setItem("poi_custom_skill_md", content);
    if (statusEl) statusEl.textContent = "🎉 Skill Markdown 已保存到本地浏览器存储！";
    alert("🎉 Skill Markdown 已保存到本地浏览器存储并生效！");
    renderInsights();
  } catch (err) {
    if (statusEl) statusEl.textContent = "❌ 保存失败: " + err.message;
    alert("保存失败: " + err.message);
  }
};

/* ---------- 产品标签与保障维度分类可视化管理 Modal ---------- */
const PRODUCT_CATEGORIES = PYRAMID_CATEGORY_META;

const EDITABLE_DIMS = ['身故', '疾病', '医疗', '生存金', '节税', '护理'];

window.openProductTagModal = function () {
  closeToolsDropdown();
  const m = state.model;
  if (!m) {
    alert('暂无在案保单数据，请先上传保单报告！');
    return;
  }

  const modal = document.getElementById('productTagModal');
  if (!modal) return;
  modal.style.display = 'flex';

  // 聚合当前所有产品明细构建可编辑 draft
  const allList = [];
  const addPolicyToDraft = (p, memberName) => {
    if (!p) return;
    const exists = allList.some(item => item.保单号 === p.保单号 && item.保险条款名称 === p.保险条款名称);
    if (!exists) {
      const dims = Array.isArray(p.covered_dims) ? [...p.covered_dims] : [];
      const isTax = !!(p.is_tax_advantaged || dims.includes('节税'));
      allList.push({
        保单号: p.保单号 || '',
        公司: p.公司 || '',
        保险条款名称: p.保险条款名称 || p.条款名称 || '未知产品',
        is_rider: !!(p.is_rider || p.主附险 === '附加险'),
        险种类别: p.险种类别 || '',
        pyramid_category: classifyPyramidCategory(p),
        is_tax_advantaged: isTax,
        covered_dims: dims,
        member_name: memberName || p.member_name || p.被保人 || '本人',
        被保人: p.被保人 || memberName || '本人',
        团个: p.团个 || '个人',
      });
    }
  };

  const isFamily = !!(m.is_family && m.family_members && m.family_members.length > 1);
  if (isFamily && m.members_models) {
    m.family_members.forEach((mem, idx) => {
      const mm = m.members_models[idx] || m;
      (mm.person?.personal || []).forEach(p => addPolicyToDraft(p, mem.name));
      (mm.person?.group || []).forEach(p => addPolicyToDraft(p, mem.name));
      (mm.person?.applicant || []).forEach(p => addPolicyToDraft(p, mem.name));
    });
  } else {
    (m.person?.personal || []).forEach(p => addPolicyToDraft(p, m.person?.name || '本人'));
    (m.person?.group || []).forEach(p => addPolicyToDraft(p, m.person?.name || '本人'));
    (m.person?.applicant || []).forEach(p => addPolicyToDraft(p, m.person?.name || '本人'));
  }

  state._ptagDraft = allList;
  state._ptagSelectedMember = 'all';
  state._ptagOnlyNoDims = false;

  // 渲染成员过滤 Chips
  const memFilterEl = document.getElementById('ptag-member-filters');
  if (memFilterEl) {
    if (isFamily) {
      const members = m.family_members || [];
      memFilterEl.innerHTML = `
        <button class="mini-btn ${state._ptagSelectedMember === 'all' ? 'active' : ''}" style="padding:4px 10px;font-size:11.5px;" data-poi-click="filterProductTagMember" data-arg="all">全部成员</button>
        ${members.map(mem => `
          <button class="mini-btn ${state._ptagSelectedMember === mem.name ? 'active' : ''}" style="padding:4px 10px;font-size:11.5px;" data-poi-click="filterProductTagMember" data-arg="${esc(mem.name)}">${esc(getMaskedName(mem.name))}</button>
        `).join('')}
      `;
    } else {
      memFilterEl.innerHTML = '';
    }
  }

  renderProductTagList();
};

window.closeProductTagModal = function () {
  const modal = document.getElementById('productTagModal');
  if (modal) modal.style.display = 'none';
};

window.toggleOnlyNoDimsFilter = function () {
  state._ptagOnlyNoDims = !state._ptagOnlyNoDims;
  renderProductTagList();
};

window.filterProductTagMember = function (memName) {
  state._ptagSelectedMember = memName;
  const memFilterEl = document.getElementById('ptag-member-filters');
  if (memFilterEl) {
    memFilterEl.querySelectorAll('.mini-btn').forEach(btn => {
      if (btn.textContent.includes(getMaskedName(memName)) || (memName === 'all' && btn.textContent.includes('全部'))) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }
  renderProductTagList();
};

window.renderProductTagList = function () {
  const tbody = document.getElementById('ptag-table-body');
  const statsEl = document.getElementById('ptag-stats-info');
  const searchInput = document.getElementById('ptag-search-input');
  const noDimsBtn = document.getElementById('btn-ptag-no-dims');
  const noDimsBadge = document.getElementById('ptag-no-dims-badge');
  if (!tbody || !state._ptagDraft) return;

  const kw = (searchInput?.value || '').trim().toLowerCase();
  const selMember = state._ptagSelectedMember || 'all';
  const onlyNoDims = !!state._ptagOnlyNoDims;

  // 统计无维度保单产品数量
  const noDimsTotal = state._ptagDraft.filter(p => !p.covered_dims || p.covered_dims.length === 0).length;
  if (noDimsBadge) {
    if (noDimsTotal > 0) {
      noDimsBadge.textContent = noDimsTotal;
      noDimsBadge.style.display = 'inline-block';
    } else {
      noDimsBadge.style.display = 'none';
    }
  }

  if (noDimsBtn) {
    if (onlyNoDims) {
      noDimsBtn.classList.add('active');
      noDimsBtn.style.background = '#FEF08A';
      noDimsBtn.style.color = '#854D0E';
      noDimsBtn.style.borderColor = '#EAB308';
      noDimsBtn.style.fontWeight = '800';
    } else {
      noDimsBtn.classList.remove('active');
      noDimsBtn.style.background = '';
      noDimsBtn.style.color = '';
      noDimsBtn.style.borderColor = '';
      noDimsBtn.style.fontWeight = '';
    }
  }

  let filtered = state._ptagDraft.filter((p, i) => {
    p._idx = i;
    if (selMember !== 'all' && p.member_name !== selMember && p.被保人 !== selMember) return false;
    if (onlyNoDims && (p.covered_dims && p.covered_dims.length > 0)) return false;
    if (kw) {
      const matchName = (p.保险条款名称 || '').toLowerCase().includes(kw);
      const matchComp = (p.公司 || '').toLowerCase().includes(kw);
      const matchNo = (p.保单号 || '').toLowerCase().includes(kw);
      const matchMem = (p.member_name || '').toLowerCase().includes(kw);
      if (!matchName && !matchComp && !matchNo && !matchMem) return false;
    }
    return true;
  });

  if (statsEl) {
    if (onlyNoDims) {
      statsEl.innerHTML = `<span style="color:#D97706;">⚠️ 仅看无维度：显示 ${filtered.length} / 共 ${state._ptagDraft.length} 份</span>`;
    } else {
      statsEl.textContent = `显示 ${filtered.length} / 共 ${state._ptagDraft.length} 份产品`;
    }
  }

  if (filtered.length === 0) {
    const emptyMsg = onlyNoDims ? '🎉 棒极了！当前未找到缺少保障维度的保单产品' : '未找到符合条件的保单产品';
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:36px 0;color:var(--gray);">${emptyMsg}</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(p => {
    const idx = p._idx;
    const isRider = p.is_rider;
    const curPyramidCat = p.pyramid_category || classifyPyramidCategory(p);
    const dims = p.covered_dims || [];
    const memStyle = getMemberStyle(p.member_name);

    return `
      <tr>
        <td>
          <span class="tag member-tag" style="background:${memStyle.bg};color:${memStyle.color};border:1px solid ${memStyle.border};font-size:11px;">
            ${esc(getMaskedName(p.member_name || '本人'))}
          </span>
        </td>
        <td>
          <span class="dim-prod-company" title="${esc(p.公司 || '保司')}">${esc(p.公司 || '保司')}</span>
        </td>
        <td>
          <div style="display:flex;align-items:center;gap:5px;font-weight:700;color:var(--ink);">
            ${isRider ? '<span class="tag-rider">附</span>' : ''}
            <span title="${esc(p.保险条款名称)}">${esc(p.保险条款名称)}</span>
          </div>
        </td>
        <td>
          <span style="font-family:monospace;font-size:11px;color:var(--gray);">${esc(p.保单号 || '-')}</span>
        </td>
        <td>
          <select class="cat-select" data-poi-change="onProductCategoryChange" data-idx="${idx}">
            ${PRODUCT_CATEGORIES.map(c => `
              <option value="${esc(c.value)}" ${curPyramidCat === c.value ? 'selected' : ''}>
                ${esc(c.label)}
              </option>
            `).join('')}
          </select>
        </td>
        <td>
          <button type="button" class="tax-toggle-btn ${p.is_tax_advantaged ? 'active' : ''}" data-poi-click="toggleProductTaxTag" data-idx="${idx}" title="点击切换是否享受税收优惠政策">
            ${p.is_tax_advantaged ? '🟢 节税保单' : '⚪ 非节税'}
          </button>
        </td>
        <td>
          <div class="dim-chips-container">
            ${EDITABLE_DIMS.map(d => `
              <span class="dim-chip-toggle ${dims.includes(d) ? 'active' : ''}" data-poi-click="toggleProductDimChip" data-idx="${idx}" data-arg="${d}" title="点击添加/移除 ${d} 维度">
                ${d}
              </span>
            `).join('')}
          </div>
        </td>
      </tr>
    `;
  }).join('');
};

window.onProductCategoryChange = function (idx, newPyramidCat) {
  if (!state._ptagDraft || !state._ptagDraft[idx]) return;
  const p = state._ptagDraft[idx];
  p.pyramid_category = newPyramidCat;

  const catObj = PRODUCT_CATEGORIES.find(c => c.key === newPyramidCat);
  if (catObj) {
    if (catObj.defaultCat) p.险种类别 = catObj.defaultCat;
    if (catObj.defDim && !p.covered_dims.includes(catObj.defDim)) {
      p.covered_dims.push(catObj.defDim);
    }
  }

  renderProductTagList();
};

window.toggleProductTaxTag = function (idx) {
  if (!state._ptagDraft || !state._ptagDraft[idx]) return;
  const p = state._ptagDraft[idx];
  p.is_tax_advantaged = !p.is_tax_advantaged;
  if (p.is_tax_advantaged) {
    if (!p.covered_dims.includes('节税')) p.covered_dims.push('节税');
  } else {
    p.covered_dims = p.covered_dims.filter(d => d !== '节税');
  }
  renderProductTagList();
};

window.toggleProductDimChip = function (idx, dim) {
  if (!state._ptagDraft || !state._ptagDraft[idx]) return;
  const p = state._ptagDraft[idx];
  if (p.covered_dims.includes(dim)) {
    p.covered_dims = p.covered_dims.filter(d => d !== dim);
    if (dim === '节税') p.is_tax_advantaged = false;
  } else {
    p.covered_dims.push(dim);
    if (dim === '节税') p.is_tax_advantaged = true;
  }
  renderProductTagList();
};

window.resetProductTagsModal = function () {
  openProductTagModal();
};

async function applyPolicyTagUpdates(updates) {
  if (!Array.isArray(updates) || updates.length === 0) return;

  const updateMap = new Map();
  updates.forEach(u => {
    const key = (u.policy_no || '') + '::' + (u.name || '');
    updateMap.set(key, u);
  });

  const applyToPolicyList = (list) => {
    if (!Array.isArray(list)) return;
    for (const p of list) {
      const key = (p.保单号 || '') + '::' + (p.保险条款名称 || p.条款名称 || '');
      const u = updateMap.get(key) || updates.find(item => item.policy_no === p.保单号 && item.name === (p.保险条款名称 || p.条款名称));
      if (u) {
        if (u.pyramid_category) p.pyramid_category = u.pyramid_category;
        if (u.category) p.险种类别 = u.category;
        if (u.is_tax_advantaged !== undefined) {
          p.is_tax_advantaged = !!u.is_tax_advantaged;
          p.is_tax_override = true;
        }
        if (Array.isArray(u.covered_dims)) {
          const nextDims = u.is_tax_advantaged
            ? Array.from(new Set([...u.covered_dims, '节税']))
            : u.covered_dims.filter(d => d !== '节税');
          p.custom_dims = nextDims;
          p.covered_dims = nextDims;
        }
      }
    }
  };

  // 1. 确保并更新 state.raw
  if (!state.raw && state.model) {
    state.raw = {
      meta: state.model.meta || {},
      is_family: state.model.is_family,
      family_members: state.model.family_members,
      insured_policies: [
        ...(state.model.person?.personal || []),
        ...(state.model.person?.group || []),
      ],
      applicant_policies: state.model.person?.applicant || [],
      policy_details: state.model.policies || [],
    };
  }

  if (state.raw) {
    applyToPolicyList(state.raw.insured_policies);
    applyToPolicyList(state.raw.applicant_policies);
    if (Array.isArray(state.raw.policy_details)) {
      applyToPolicyList(state.raw.policy_details);
    }
    if (Array.isArray(state.raw.members_raw)) {
      state.raw.members_raw.forEach(mr => {
        applyToPolicyList(mr.insured_policies);
        applyToPolicyList(mr.applicant_policies);
        applyToPolicyList(mr.policy_details);
      });
    }
    if (Array.isArray(state.raw.raw_reports)) {
      state.raw.raw_reports.forEach(rr => {
        applyToPolicyList(rr.insured_policies);
        applyToPolicyList(rr.applicant_policies);
        applyToPolicyList(rr.policy_details);
      });
    }
  }

  // 2. 本地同步更新当前 state.model 的保单对象
  if (state.model) {
    applyToPolicyList(state.model.person?.personal);
    applyToPolicyList(state.model.person?.group);
    applyToPolicyList(state.model.person?.applicant);
    applyToPolicyList(state.model.policies);
    if (Array.isArray(state.model.members_models)) {
      state.model.members_models.forEach(mm => {
        applyToPolicyList(mm.person?.personal);
        applyToPolicyList(mm.person?.group);
        applyToPolicyList(mm.person?.applicant);
        applyToPolicyList(mm.policies);
      });
    }
  }

  // 3. 本地调用 POI_ENGINE 同步结构化配置并重新全景分析
  try {
    const engine = await (window.__loadPoiEngine ? window.__loadPoiEngine() : import("./static/poi_engine.js"));
    if (state.raw) {
      if (typeof engine.generateStructuredConfig === 'function' && typeof engine.buildFromConfig === 'function') {
        state.config = engine.generateStructuredConfig(state.raw, {
          generatedAt: state.config?.generated_at,
          birthday: getClientBirthday(),
          preferences: collectCurrentPreferences(),
        });
        state.model = engine.buildFromConfig(state.config);
      } else {
        const newModel = engine.build(state.raw);
        state.model = engine.enrichModel(newModel);
      }
    }
  } catch (e) {
    console.warn("本地重新分析模块调用失败，尝试向服务端同步:", e);
  }

  // 4. 清除已有图表缓存，确保新分析维度和险种分类完全重新绘制
  Object.values(state.charts || {}).forEach(c => {
    try { c.dispose(); } catch { }
  });
  state.charts = {};

  // 重置 JSON 视图缓存
  if (typeof jsonState !== 'undefined') {
    jsonState.configData = state.config || null;
    jsonState.rawData = state.raw || null;
    jsonState.analysisData = state.model;
  }

  await poiStore.save({ config: state.config || null, raw: state.raw || null, model: state.model });
  renderAll();
  if (typeof recomputePortfolioEvaluation === 'function') {
    recomputePortfolioEvaluation({ silent: true });
  }
}

window.quickUpdatePolicyCategory = async function (idx, newPyramidCat) {
  const ctx = state._policyModalContext;
  const p = ctx?.policies?.[idx];
  if (!p || !newPyramidCat) return;
  const catObj = PYRAMID_CATEGORY_META.find(c => c.key === newPyramidCat);
  const curDims = Array.isArray(p.covered_dims) ? [...p.covered_dims] : [];
  if (catObj?.defDim && !curDims.includes(catObj.defDim)) curDims.push(catObj.defDim);

  await applyPolicyTagUpdates([{
    policy_no: p.保单号,
    name: p.保险条款名称 || p.条款名称,
    pyramid_category: newPyramidCat,
    category: catObj?.defaultCat || p.险种类别,
    is_tax_advantaged: !!(p.is_tax_advantaged || curDims.includes('节税')),
    covered_dims: curDims,
  }]);

  const nextBucket = getModelPolicyBuckets(state.model).insuredMain || [];
  const remainInOld = nextBucket.some(item => classifyPyramidCategory(item) === ctx.categoryKey);
  openPolicyDetailModal(remainInOld ? ctx.categoryKey : newPyramidCat, ctx.memberIdx);
};

window.quickTogglePolicyTax = async function (idx, e) {
  if (e && e.stopPropagation) e.stopPropagation();
  const ctx = state._policyModalContext;
  const p = ctx?.policies?.[idx];
  if (!p) return;
  const curDims = Array.isArray(p.covered_dims) ? [...p.covered_dims] : [];
  const nextTax = !(p.is_tax_advantaged || curDims.includes('节税'));
  const nextDims = nextTax
    ? Array.from(new Set([...curDims, '节税']))
    : curDims.filter(d => d !== '节税');

  await applyPolicyTagUpdates([{
    policy_no: p.保单号,
    name: p.保险条款名称 || p.条款名称,
    pyramid_category: classifyPyramidCategory(p),
    category: p.险种类别,
    is_tax_advantaged: nextTax,
    covered_dims: nextDims,
  }]);

  openPolicyDetailModal(ctx.categoryKey, ctx.memberIdx);
};

window.saveProductTagsModal = async function () {
  if (!state._ptagDraft || state._ptagDraft.length === 0) return;
  const saveBtn = document.getElementById('btn-save-ptags');
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = '⏳ 正在重新分析...';
  }

  try {
    const updates = state._ptagDraft.map(p => ({
      policy_no: p.保单号,
      name: p.保险条款名称,
      pyramid_category: p.pyramid_category || classifyPyramidCategory(p),
      category: p.险种类别,
      is_tax_advantaged: !!p.is_tax_advantaged,
      covered_dims: Array.isArray(p.covered_dims) ? [...p.covered_dims] : [],
    }));

    await applyPolicyTagUpdates(updates);
    closeProductTagModal();

    // 提示成功
    const toast = document.createElement('div');
    toast.style.cssText = `position:fixed;bottom:28px;right:28px;background:#10B981;color:#ffffff;font-size:14px;font-weight:700;padding:12px 22px;border-radius:10px;box-shadow:0 8px 24px rgba(16,185,129,0.35);z-index:10000;display:flex;align-items:center;gap:8px;animation:fadeIn 0.3s ease;`;
    toast.innerHTML = `<span>🎉</span><span>保障维度类别与节税标记已保存，保障概览与节税额度已实时更新！</span>`;
    document.body.appendChild(toast);
    setTimeout(() => { toast.remove(); }, 3200);

  } catch (err) {
    alert('保存产品标签失败: ' + err.message);
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = '💾 保存并重新分析';
    }
  }
};

// 全局浮动 Tooltip 管理器（支持保障额度模块及全局 data-tooltip 属性，不受 overflow:hidden 限制）
(function initGlobalFloatingTooltip() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (document.getElementById('app-global-floating-tooltip')) return;

  const tip = document.createElement('div');
  tip.id = 'app-global-floating-tooltip';
  tip.style.cssText = `
    position: fixed;
    z-index: 999999;
    pointer-events: none;
    background: rgba(15, 23, 42, 0.94);
    color: #f8fafc;
    padding: 6px 12px;
    border-radius: 7px;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.45;
    max-width: 360px;
    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.35), 0 8px 10px -6px rgba(0, 0, 0, 0.25);
    border: 1px solid rgba(255, 255, 255, 0.15);
    backdrop-filter: blur(8px);
    opacity: 0;
    transition: opacity 0.12s ease-out;
    display: none;
    word-break: break-word;
    white-space: normal;
  `;
  document.body.appendChild(tip);

  let currentTarget = null;

  document.addEventListener('mouseover', (e) => {
    const target = e.target.closest('[data-tooltip]');
    if (!target) return;
    const text = target.getAttribute('data-tooltip');
    if (!text) return;

    currentTarget = target;
    tip.textContent = text;
    tip.style.display = 'block';

    const rect = target.getBoundingClientRect();
    const tipWidth = tip.offsetWidth;
    const tipHeight = tip.offsetHeight;

    let top = rect.top - tipHeight - 7;
    let left = rect.left + (rect.width / 2) - (tipWidth / 2);

    if (top < 8) {
      top = rect.bottom + 7;
    }
    if (left < 8) {
      left = 8;
    } else if (left + tipWidth > window.innerWidth - 8) {
      left = window.innerWidth - tipWidth - 8;
    }

    tip.style.top = `${top}px`;
    tip.style.left = `${left}px`;
    tip.style.opacity = '1';
  }, true);

  document.addEventListener('mouseout', (e) => {
    if (currentTarget && (!e.relatedTarget || !currentTarget.contains(e.relatedTarget))) {
      currentTarget = null;
      tip.style.opacity = '0';
      tip.style.display = 'none';
    }
  }, true);

  window.addEventListener('scroll', () => {
    if (currentTarget) {
      tip.style.opacity = '0';
      tip.style.display = 'none';
      currentTarget = null;
    }
  }, true);
})();

/* ---------- 🏛️ 保司全景资料库管理 ---------- */
let _insLibState = {
  activeCat: 'all',
  searchQuery: '',
};

window.openInsurersLibraryModal = function () {
  closeToolsDropdown();
  try {
    const win = window.open("./insurers.html", "_blank");
    if (win) return;
  } catch (e) {}
  const modal = document.getElementById("insurersLibraryModal");
  if (modal) {
    modal.style.display = "flex";
    if (typeof renderInsurersLibrary === "function") renderInsurersLibrary();
  }
};

window.closeInsurersLibraryModal = function () {
  const modal = document.getElementById('insurersLibraryModal');
  if (modal) modal.style.display = 'none';
};

window.filterInsurersLibrary = function (query) {
  _insLibState.searchQuery = (query || '').trim().toLowerCase();
  renderInsurersLibraryList();
};

window.filterInsurersByCategory = function (cat) {
  _insLibState.activeCat = cat;
  updateInsCatTabButtons();
  renderInsurersLibraryList();
};

function updateInsCatTabButtons() {
  const cats = {
    'all': 'btn-ins-cat-all',
    '人身寿险': 'btn-ins-cat-life',
    '财产保险': 'btn-ins-cat-prop',
    '养老保险': 'btn-ins-cat-pension',
    '外资合资': 'btn-ins-cat-foreign',
    '央企国资': 'btn-ins-cat-state',
  };
  Object.entries(cats).forEach(([k, btnId]) => {
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.classList.toggle('active', _insLibState.activeCat === k);
    }
  });
}

window.toggleInsLibCardDetail = function (key) {
  const body = document.getElementById(`ins-lib-detail-${encodeURIComponent(key)}`);
  const arrow = document.getElementById(`ins-lib-arrow-${encodeURIComponent(key)}`);
  if (!body) return;
  const isHidden = body.style.display === 'none' || body.style.display === '';
  body.style.display = isHidden ? 'block' : 'none';
  if (arrow) arrow.textContent = isHidden ? '▴ 收起详情' : '▾ 展开详情与股东';
};

function renderInsurersLibraryList() {
  const container = document.getElementById('insurers-lib-list-container');
  const countBadge = document.getElementById('insurers-lib-count-badge');
  if (!container) return;

  const catalog = (state.model?.company_catalog) || (window.DEFAULT_COMPANIES_CATALOG) || {};
  let entries = Object.entries(catalog);

  // 1. 分类过滤
  const cat = _insLibState.activeCat;
  if (cat && cat !== 'all') {
    entries = entries.filter(([name, info]) => {
      const c = info.category || '';
      const n = info.note || '';
      const f = info.full_name || '';
      if (cat === '人身寿险') return c.includes('寿') || f.includes('寿');
      if (cat === '财产保险') return c.includes('财') || c.includes('产') || f.includes('财') || f.includes('产');
      if (cat === '养老保险') return c.includes('养老') || f.includes('养老');
      if (cat === '外资合资') return n.includes('外资') || n.includes('合资') || n.includes('外方') || f.includes('友邦') || f.includes('中意') || f.includes('中英') || f.includes('工银安盛') || f.includes('安盛') || f.includes('同方');
      if (cat === '央企国资') return n.includes('国资') || n.includes('央企') || n.includes('财政厅') || n.includes('汇金') || f.includes('中国人寿') || f.includes('人保') || f.includes('中邮') || f.includes('建信') || f.includes('农银') || f.includes('交银') || f.includes('紫金') || f.includes('国富');
      return true;
    });
  }

  // 2. 搜索关键词过滤
  const q = _insLibState.searchQuery;
  if (q) {
    entries = entries.filter(([name, info]) => {
      const text = `${name} ${info.full_name || ''} ${info.short || ''} ${info.hq || ''} ${info.rating || ''} ${info.note || ''} ${(info.shareholders || []).map(s => s.name).join(' ')}`.toLowerCase();
      return text.includes(q);
    });
  }

  if (countBadge) {
    countBadge.textContent = `共 ${entries.length} 家保司`;
  }

  if (entries.length === 0) {
    container.innerHTML = `<div class="cat-empty-tip" style="padding:40px 0;text-align:center;">未找到匹配的保险公司资料</div>`;
    return;
  }

  container.innerHTML = `
    <div class="insurers-lib-grid">
      ${entries.map(([name, info]) => {
        const shortName = info.short || name;
        const fullName = info.full_name || name;
        const hq = info.hq || '—';
        const founded = info.founded ? `${info.founded} 年` : (info.founded_date || '—');
        const regCap = info.reg_capital ? `${info.reg_capital} 亿元` : '—';
        const rating = info.rating || '—';
        const ratingLetter = extractRatingLetter(rating);
        const core = info.core_solvency || '—';
        const comp = info.comp_solvency || '—';
        const dividend = info.dividend_ratio || '官方披露分红水平稳健';
        const note = info.note || '';
        const shareholders = info.shareholders || [];
        const hotline = info.hotline || '';
        const address = info.address || '';

        // 风险评级配色
        let tagCls = 'tag-ok';
        const rUpper = String(ratingLetter).toUpperCase();
        if (rUpper.startsWith('A')) tagCls = 'tag-ok';
        else if (rUpper.startsWith('B')) tagCls = 'tag-warn';
        else if (rUpper.startsWith('C') || rUpper.startsWith('D')) tagCls = 'tag-bad';
        else tagCls = 'tag-mid';

        return `
          <div class="ins-lib-card">
            <div class="ins-lib-head">
              <div class="ins-lib-name-wrap">
                ${getInsurerLogoHtml(shortName)}
                <div style="min-width:0;">
                  <div class="ins-lib-name" title="${esc(fullName)}">${esc(shortName)}</div>
                  <div style="font-size:11px;color:var(--gray);">${esc(info.category || '人身寿险')} · 总部 ${esc(hq)}</div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="tag ${tagCls} tag-nowrap" style="font-weight:800;" title="监管风险综合评级: ${esc(rating)}">
                  ${esc(ratingLetter)}
                </span>
              </div>
            </div>

            <div class="ins-lib-metrics-grid">
              <div class="ins-lib-metric-item">
                <span class="ins-lib-metric-label">综合偿付充足率</span>
                <span class="ins-lib-metric-val" style="color:var(--deep);">${esc(comp.split('；')[0] || comp)}</span>
              </div>
              <div class="ins-lib-metric-item">
                <span class="ins-lib-metric-label">核心偿付充足率</span>
                <span class="ins-lib-metric-val" style="color:var(--deep);">${esc(core.split('；')[0] || core)}</span>
              </div>
              <div class="ins-lib-metric-item">
                <span class="ins-lib-metric-label">注册资本</span>
                <span class="ins-lib-metric-val">${esc(regCap)}</span>
              </div>
              <div class="ins-lib-metric-item">
                <span class="ins-lib-metric-label">成立时间</span>
                <span class="ins-lib-metric-val">${esc(founded)}</span>
              </div>
            </div>

            <div style="font-size:12px;color:var(--deep);line-height:1.6;background:rgba(0,0,0,0.02);padding:6px 10px;border-radius:6px;border:1px solid var(--line);">
              <span style="font-weight:700;color:var(--deep);">💡 经营与资本评价：</span>
              <span>${esc(note || dividend)}</span>
            </div>

            <!-- 展开详情按钮与折叠区 -->
            <div style="display:flex;justify-content:flex-end;">
              <button class="policy-toggle-expand-btn" data-poi-click="toggleInsLibCardDetail" data-arg="${esc(name)}">
                <span id="ins-lib-arrow-${encodeURIComponent(name)}">▾ 展开详情与股东</span>
              </button>
            </div>

            <div id="ins-lib-detail-${encodeURIComponent(name)}" style="display:none;padding-top:8px;border-top:1px dashed var(--line);font-size:12px;color:var(--deep);">
              <div style="margin-bottom:6px;"><b>公司全称：</b>${esc(fullName)}</div>
              ${hotline ? `<div style="margin-bottom:6px;"><b>客服热线：</b>📞 <a href="tel:${esc(hotline)}" style="color:var(--primary);font-weight:700;">${esc(hotline)}</a></div>` : ''}
              ${address ? `<div style="margin-bottom:6px;"><b>公司地址：</b>📍 ${esc(address)}</div>` : ''}
              <div style="margin-bottom:6px;"><b>偿付与评级明细：</b><span style="color:var(--ink);">${esc(rating)}（${esc(comp)}）</span></div>
              <div style="margin-bottom:6px;"><b>分红实现与主营业务：</b><span style="color:var(--ink);">${esc(dividend)}</span></div>
              ${shareholders && shareholders.length > 0 ? `
                <div style="margin-top:8px;padding-top:6px;border-top:1px solid var(--line);">
                  <div style="font-weight:700;margin-bottom:4px;color:var(--deep);">🏛️ 主要股东信息（持股 ≥ 5%）：</div>
                  <div style="display:flex;flex-direction:column;gap:3px;">
                    ${shareholders.map(s => `
                      <div style="display:flex;justify-content:space-between;padding:3px 6px;background:var(--light);border-radius:4px;font-size:11.5px;">
                        <span>${esc(s.name)} <span style="color:var(--gray);">(${esc(s.type || '股东')})</span></span>
                        <b style="color:var(--deep);">${esc(s.ratio)}</b>
                      </div>
                    `).join('')}
                  </div>
                </div>
              ` : ''}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}


/* ---------- CSP-safe 统一事件委托 ---------- */
(function bindPoiDelegatedEvents() {
  if (typeof document === "undefined" || window.__poiDelegatedEventsBound) return;
  window.__poiDelegatedEventsBound = true;

  document.addEventListener("click", (e) => {
    const popover = document.getElementById("quickProductPopover");
    if (popover && popover.style && popover.style.display !== "none") {
      const target = e.target;
      const insidePopover = target && typeof target.closest === "function" && target.closest("#quickProductPopover");
      const isTriggerBtn = target && typeof target.closest === "function" && target.closest(".quick-plan-btn");
      if (!insidePopover && !isTriggerBtn) {
        window.closeQuickProposalPicker?.();
      }
    }
  }, true);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      window.closeQuickProposalPicker?.();
      window.closePoiQuotaExhaustedModal?.();
    }
  });

  document.addEventListener("click", (e) => {
    const quotaModal = document.getElementById("poiQuotaExhaustedModal");
    if (quotaModal && e.target === quotaModal) {
      window.closePoiQuotaExhaustedModal?.();
      return;
    }
  });

  document.addEventListener("click", (e) => {
    const backdropEl = e.target && e.target.closest ? e.target.closest("[data-poi-backdrop]") : null;
    if (backdropEl && e.target === backdropEl) {
      const fnName = backdropEl.getAttribute("data-poi-backdrop");
      if (fnName === "closePolicyModal" && typeof window.closePolicyModal === "function") window.closePolicyModal();
      else if (fnName === "closeInsurersLibraryModal" && typeof window.closeInsurersLibraryModal === "function") window.closeInsurersLibraryModal();
      return;
    }

    const el = e.target && e.target.closest ? e.target.closest("[data-poi-click]") : null;
    if (!el) return;

    if (el.getAttribute("data-stop") === "1") {
      e.stopPropagation();
    }

    const action = el.getAttribute("data-poi-click");
    const arg = el.getAttribute("data-arg") || "";
    const idxStr = el.getAttribute("data-idx");
    const idx = idxStr !== null ? Number(idxStr) : 0;
    const field = el.getAttribute("data-field") || "";
    const subIdx = Number(el.getAttribute("data-subidx") || "0");

    switch (action) {
      case "openAccountCenter": window.WonderSIS?.AccountCenter?.open?.('profile'); break;
      case "toggleClientNameMask": window.toggleClientNameMask?.(); break;
      case "setLifecycleRange": window.setLifecycleRange?.(arg); break;
      case "setLifecycleMember": window.setLifecycleMember?.(idx); break;
      case "exportPage": window.exportPage?.(); break;
      case "openHealthCardModal": window.openHealthCardModal?.(); break;
      case "closeHealthCardModal": window.closeHealthCardModal?.(); break;
      case "downloadHealthCardImage": window.downloadHealthCardImage?.(); break;
      case "setPageWidth": window.setPageWidth?.(arg); break;
      case "toggleToolsDropdown": window.toggleToolsDropdown?.(e); break;
      case "closeToolsDropdown": window.closeToolsDropdown?.(); break;
      case "openProductTagModal": window.closeToolsDropdown?.(); window.openProductTagModal?.(); break;
      case "openSkillModal": window.closeToolsDropdown?.(); window.openSkillModal?.(); break;
      case "openColorModal": window.closeToolsDropdown?.(); window.openColorModal?.(); break;
      case "openJsonViewFromTop": window.closeToolsDropdown?.(); window.openJsonViewFromTop?.(); break;
      case "openClientBirthdayModal": window.closeToolsDropdown?.(); window.openClientBirthdayModal?.(); break;
      case "clearSavedReport": window.clearSavedReport?.(); break;
      case "triggerFileUpload": document.getElementById("file")?.click(); break;
      case "toggleBlockCollapse": window.toggleBlockCollapse?.(arg, el.querySelector(".block-collapse-btn")); break;
      case "filterPolicyList": window.filterPolicyList?.(arg); break;
      case "setPolicySort": window.setPolicySort?.(arg); break;
      case "toggleAllListRiders": window.toggleAllListRiders?.(); break;
      case "toggleColSettingsDropdown": window.toggleColSettingsDropdown?.(e); break;
      case "resetDefaultColumns": window.resetDefaultColumns?.(); break;
      case "toggleAllCompStructureRiders": window.toggleAllCompStructureRiders?.(); break;
      case "addCustomTodoItem": window.addCustomTodoItem?.(); break;
      case "restoreAllHiddenTodos": window.restoreAllHiddenTodos?.(); break;
      case "toggleTodoModuleExport": window.toggleTodoModuleExport?.(); break;
      case "setTodoActionFilter": window.setTodoActionFilter?.(arg); break;
      case "triggerAvatarUpload": window.triggerAvatarUpload?.(); break;
      case "triggerQrUpload": window.triggerQrUpload?.(); break;
      case "closePdfPasswordModal": window.closePdfPasswordModal?.(); break;
      case "submitPdfPassword": window.submitPdfPassword?.(); break;
      case "closePolicyModal": window.closePolicyModal?.(); break;
      case "closeInsurersLibraryModal": window.closeInsurersLibraryModal?.(); break;
      case "filterInsurersByCategory": window.filterInsurersByCategory?.(arg); break;
      case "closeBenchmarkModal": window.closeBenchmarkModal?.(); break;
      case "switchBenchmarkTab": window.switchBenchmarkTab?.(arg); break;
      case "applyGapColorPreset": window.applyGapColorPreset?.(arg); break;
      case "resetDefaultBenchmarks": window.resetDefaultBenchmarks?.(); break;
      case "submitBenchmarkSettings": window.submitBenchmarkSettings?.(); break;
      case "closeSkillModal": window.closeSkillModal?.(); break;
      case "setSkillEditorTab": window.setSkillEditorTab?.(arg); break;
      case "reloadSkillContent": window.reloadSkillContent?.(); break;
      case "saveSkillContent": window.saveSkillContent?.(); break;
      case "closeProductTagModal": window.closeProductTagModal?.(); break;
      case "toggleOnlyNoDimsFilter": window.toggleOnlyNoDimsFilter?.(); break;
      case "resetProductTagsModal": window.resetProductTagsModal?.(); break;
      case "saveProductTagsModal": window.saveProductTagsModal?.(); break;
      case "closeJsonModal": window.closeJsonModal?.(); break;
      case "switchJsonView": window.switchJsonView?.(arg); break;
      case "searchJsonText": window.searchJsonText?.(); break;
      case "formatJsonEditor": window.formatJsonEditor?.(); break;
      case "downloadCurrentJson": window.downloadCurrentJson?.(); break;
      case "triggerConfigImport": window.triggerConfigImport?.(); break;
      case "loadJsonDataForce": window.loadJsonData?.(true); break;
      case "saveRawJsonData": window.saveRawJsonData?.(); break;
      case "closeColorModal": window.closeColorModal?.(); break;
      case "switchColorModalTab": window.switchColorModalTab?.(arg); break;
      case "applyColorPreset": window.applyColorPreset?.(arg); break;
      case "applyCfgGapColorPreset": window.applyCfgGapColorPreset?.(arg); break;
      case "resetAllColorsAndBenchmarks": window.resetAllColorsAndBenchmarks?.(); break;
      case "saveCustomColorsAndBenchmarks": window.saveCustomColorsAndBenchmarks?.(); break;
      case "closeClientBirthdayModal": window.closeClientBirthdayModal?.(); break;
      case "saveClientBirthdayFromModal": window.saveClientBirthdayFromModal?.(); break;
      case "switchPolicyDetailTab":
        if (e.target && e.target.closest && e.target.closest('.policy-inline-cat-select, .tax-toggle-btn')) break;
        window.switchPolicyDetailTab?.(idx);
        break;
      case "quickTogglePolicyTax": window.quickTogglePolicyTax?.(idx, e); break;
      case "toggleMainRiderRows": window.toggleMainRiderRows?.(arg, e); break;
      case "openPolicyDetailModal":
        if (e.target && e.target.closest && e.target.closest('.quick-plan-btn')) break;
        window.openPolicyDetailModal?.(arg, idxStr !== null ? idx : null);
        break;
      case "openQuickProposalPicker":
        window.openQuickProposalPicker?.(arg, el.getAttribute("data-plan-source") || "pyramid", idxStr !== null ? idx : null, el.getAttribute("data-plan-mode") || "config", el);
        break;
      case "selectQuickProposalProduct":
        window.selectQuickProposalProduct?.(idx);
        break;
      case "launchAllExpressProducts":
        window.launchAllExpressProducts?.();
        break;
      case "closeQuickProposalPicker":
        window.closeQuickProposalPicker?.();
        break;
      case "closePoiQuotaExhaustedModal":
        window.closePoiQuotaExhaustedModal?.();
        break;
      case "goToAccountCenterFromQuotaModal":
        window.goToAccountCenterFromQuotaModal?.(arg || "subscription");
        break;
      case "quickCreateProposalFromCard":
        window.quickCreateProposalFromCard?.(arg, el.getAttribute("data-plan-source") || "dim", idxStr !== null ? idx : null);
        break;
      case "toggleCompanyCard": window.toggleCompanyCard?.(idx); break;
      case "toggleCompMainRiders": window.toggleCompMainRiders?.(arg, e); break;
      case "focusTodoTitle": window.focusTodoTitle?.(idx); break;
      case "toggleTodoItemLevel": window.toggleTodoItemLevel?.(idx); break;
      case "hideTodoItem": window.hideTodoItem?.(idx); break;
      case "filterProductTagMember": window.filterProductTagMember?.(arg); break;
      case "toggleProductTaxTag": window.toggleProductTaxTag?.(idx); break;
      case "toggleProductDimChip": window.toggleProductDimChip?.(idx, arg); break;
      case "toggleInsLibCardDetail": window.toggleInsLibCardDetail?.(arg); break;
    }
  });

  document.addEventListener("change", (e) => {
    const el = e.target && e.target.closest ? e.target.closest("[data-poi-change]") : null;
    if (!el) return;
    const action = el.getAttribute("data-poi-change");
    if (action === "handleAgentAvatarUpload") window.handleAgentAvatarUpload?.(e);
    else if (action === "handleAgentQrUpload") window.handleAgentQrUpload?.(e);
    else if (action === "handleConfigFileImport") window.handleConfigFileImport?.(e);
    else if (action === "toggleColumnVisibility") window.toggleColumnVisibility?.(el.getAttribute("data-arg") || "");
    else if (action === "onProductCategoryChange") window.onProductCategoryChange?.(Number(el.getAttribute("data-idx") || "0"), el.value);
    else if (action === "quickUpdatePolicyCategory") window.quickUpdatePolicyCategory?.(Number(el.getAttribute("data-idx") || "0"), el.value);
    else if (action === "onHeaderAgeChange") window.setClientAge?.(el.value);
  });

  document.addEventListener("input", (e) => {
    const el = e.target && e.target.closest ? e.target.closest("[data-poi-input]") : null;
    if (!el) return;
    const action = el.getAttribute("data-poi-input");
    if (action === "filterInsurersLibrary") window.filterInsurersLibrary?.(el.value);
    else if (action === "renderProductTagList") window.renderProductTagList?.();
    else if (action === "previewModalBirthdayAge") window.previewModalBirthdayAge?.(el.value);
    else if (action === "filterQuickProposalProducts") window.filterQuickProposalProducts?.(el.value);
  });

  document.addEventListener("keyup", (e) => {
    if (e.key !== "Enter") return;
    const el = e.target && e.target.closest ? e.target.closest("[data-poi-enter]") : null;
    if (!el) return;
    const action = el.getAttribute("data-poi-enter");
    if (action === "submitPdfPassword") window.submitPdfPassword?.();
    else if (action === "searchJsonText") window.searchJsonText?.();
    else if (action === "saveClientBirthdayFromModal") window.saveClientBirthdayFromModal?.();
    else if (action === "commitHeaderAge") { window.setClientAge?.(el.value); el.blur?.(); }
  });

  document.addEventListener("focusout", (e) => {
    const el = e.target && e.target.closest ? e.target.closest("[data-poi-blur]") : null;
    if (!el) return;
    const action = el.getAttribute("data-poi-blur");
    const idx = Number(el.getAttribute("data-idx") || "0");
    const field = el.getAttribute("data-field") || "";

    if (action === "updateTodoField") window.updateTodoField?.(idx, field, el);
  });

  syncHeaderAgeDisplay();
})();
