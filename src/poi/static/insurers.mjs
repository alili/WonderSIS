import insurersData from "../data/insurers_data.js";
const allCompanies = insurersData?.companies || {};

let currentCat = 'all';
let searchQuery = '';

// Brand Logos
const BRAND_LOGOS = {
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

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function getLogoHtml(shortName) {
  const s = String(shortName || '');
  let found = null;
  for (const [k, v] of Object.entries(BRAND_LOGOS)) {
    if (s.includes(k)) { found = v; break; }
  }
  if (!found) {
    found = { bg: '#18191C', text: s.slice(0, 2) || '保司', color: '#FFCB26' };
  }
  return `
    <div class="ins-brand-logo" style="background:${found.bg};color:${found.color};font-size:${found.text.length > 2 ? '11px' : '13px'};">
      ${esc(found.text)}
    </div>
  `;
}

function extractRatingLetter(r) {
  if (!r) return '—';
  const str = String(r).trim();
  const m = str.match(/^([A-D]+)/i) || str.match(/([A-D]{1,4})/i);
  if (m) return m[1].toUpperCase();
  if (str.includes('豁免') || str.includes('承接') || str.includes('过渡')) return '豁免';
  return '—';
}

function getCapitalTypeBadgeHtml(info, name) {
  const cap = info?.capital_type || (() => {
    const s = String(name || '');
    const n = String(info?.note || '');
    const c = String(info?.category || '');
    if (c.includes('外资独资') || n.includes('外资独资') || s.includes('友邦') || s.includes('汇丰') || s.includes('安联')) return '外资独资';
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

window.toggleCardDetail = function (key) {
  const pane = document.getElementById(`pane-${encodeURIComponent(key)}`);
  const btn = document.getElementById(`btn-toggle-${encodeURIComponent(key)}`);
  if (!pane) return;
  const isShow = pane.style.display === 'flex';
  pane.style.display = isShow ? 'none' : 'flex';
  if (btn) {
    btn.innerHTML = isShow ? `<span>▾ 展开详情、股东与历史偿付能力</span>` : `<span>▴ 收起详细信息</span>`;
  }
};

window.setCategoryFilter = function (cat) {
  currentCat = cat;
  const catMap = {
    'all': 'pill-all',
    '人身寿险': 'pill-life',
    '财产保险': 'pill-prop',
    '养老保险': 'pill-pension',
    '外资合资': 'pill-foreign',
    '央企国资': 'pill-state',
  };
  Object.entries(catMap).forEach(([k, id]) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('active', k === cat);
  });
  renderList();
};

window.handleSearch = function (q) {
  searchQuery = (q || '').trim().toLowerCase();
  renderList();
};

function renderList() {
  const grid = document.getElementById('insurersGrid');
  const badge = document.getElementById('statBadge');
  if (!grid) return;

  let entries = Object.entries(allCompanies);

  // 分类过滤
  if (currentCat !== 'all') {
    entries = entries.filter(([name, info]) => {
      const c = info.category || '';
      const n = info.note || '';
      const f = info.full_name || '';
      if (currentCat === '人身寿险') return c.includes('寿') || f.includes('寿');
      if (currentCat === '财产保险') return c.includes('财') || c.includes('产') || f.includes('财') || f.includes('产');
      if (currentCat === '养老保险') return c.includes('养老') || f.includes('养老');
      if (currentCat === '外资合资') return n.includes('外资') || n.includes('合资') || n.includes('外方') || f.includes('友邦') || f.includes('中意') || f.includes('中英') || f.includes('工银安盛') || f.includes('安盛') || f.includes('同方');
      if (currentCat === '央企国资') return n.includes('国资') || n.includes('央企') || n.includes('财政厅') || n.includes('汇金') || f.includes('中国人寿') || f.includes('人保') || f.includes('中邮') || f.includes('建信') || f.includes('农银') || f.includes('紫金') || f.includes('国富');
      return true;
    });
  }

  // 关键词搜索
  if (searchQuery) {
    entries = entries.filter(([name, info]) => {
      const text = `${name} ${info.full_name || ''} ${info.short || ''} ${info.hq || ''} ${info.rating || ''} ${info.note || ''} ${(info.shareholders || []).map(s => s.name).join(' ')}`.toLowerCase();
      return text.includes(searchQuery);
    });
  }

  if (badge) {
    badge.innerHTML = `共检索到 <b>${entries.length}</b> 家保险公司`;
  }

  if (entries.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1/-1; text-align:center; padding: 60px 0; color: var(--gray);">
        <div style="font-size:36px;margin-bottom:10px;">🔍</div>
        <div style="font-size:15px;font-weight:700;">未找到符合条件的保险公司资料</div>
        <div style="font-size:12.5px;margin-top:4px;">请尝试其他搜索词或切换分类筛选</div>
      </div>
    `;
    return;
  }

  grid.innerHTML = entries.map(([name, info]) => {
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
    const history = info.solvency_history || [];

    let ratingClass = 'rating-ok';
    const rUpper = String(ratingLetter).toUpperCase();
    if (rUpper.startsWith('A')) ratingClass = 'rating-ok';
    else if (rUpper.startsWith('B')) ratingClass = 'rating-warn';
    else if (rUpper.startsWith('C') || rUpper.startsWith('D')) ratingClass = 'rating-bad';
    else ratingClass = 'rating-mid';

    return `
      <div class="ins-card">
        <div class="ins-card-head">
          <div class="ins-brand-wrap">
            ${getLogoHtml(shortName)}
            <div class="ins-brand-info">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="ins-title" title="${esc(fullName)}">${esc(shortName)}</span>
                ${getCapitalTypeBadgeHtml(info, shortName)}
              </div>
              <div class="ins-subtitle">${esc(info.category || '人身寿险')} · 总部 ${esc(hq)}</div>
            </div>
          </div>
          <div class="tag-rating ${ratingClass}" title="监管风险综合评级: ${esc(rating)}">
            评级 ${esc(ratingLetter)}
          </div>
        </div>

        <!-- 核心数据 -->
        <div class="metrics-grid">
          <div class="metric-item">
            <span class="metric-label">综合偿付充足率</span>
            <span class="metric-val">${esc(comp.split('；')[0] || comp)}</span>
          </div>
          <div class="metric-item">
            <span class="metric-label">核心偿付充足率</span>
            <span class="metric-val">${esc(core.split('；')[0] || core)}</span>
          </div>
          <div class="metric-item">
            <span class="metric-label">注册资本</span>
            <span class="metric-val">${esc(regCap)}</span>
          </div>
          <div class="metric-item">
            <span class="metric-label">成立时间</span>
            <span class="metric-val">${esc(founded)}</span>
          </div>
        </div>

        <!-- 经营评价 -->
        <div class="ins-note-box">
          <span style="font-weight:800;color:var(--deep);">💡 经营与资本透视：</span>
          <span>${esc(note || dividend)}</span>
        </div>

        <!-- 切换折叠按钮 -->
        <button class="toggle-detail-btn" id="btn-toggle-${encodeURIComponent(name)}" data-ins-action="toggle-detail" data-ins-arg="${esc(name)}">
          <span>▾ 展开详情、股东与历史偿付能力</span>
        </button>

        <!-- 深度展开面板 -->
        <div class="ins-detail-pane" id="pane-${encodeURIComponent(name)}">
          <div class="detail-row">
            <span class="detail-label">公司全称：</span>
            <span class="detail-content" style="font-weight:700;">${esc(fullName)}</span>
          </div>
          ${hotline ? `
            <div class="detail-row">
              <span class="detail-label">客服热线：</span>
              <span class="detail-content">📞 <a href="tel:${esc(hotline)}" style="color:var(--primary);font-weight:800;text-decoration:none;">${esc(hotline)}</a></span>
            </div>
          ` : ''}
          ${address ? `
            <div class="detail-row">
              <span class="detail-label">公司地址：</span>
              <span class="detail-content">📍 ${esc(address)}</span>
            </div>
          ` : ''}
          <div class="detail-row">
            <span class="detail-label">偿付披露：</span>
            <span class="detail-content">${esc(comp)}（核心 ${esc(core)}）</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">分红主营：</span>
            <span class="detail-content">${esc(dividend)}</span>
          </div>

          <!-- 股东结构 -->
          ${shareholders && shareholders.length > 0 ? `
            <div style="margin-top:6px;">
              <div style="font-weight:800;margin-bottom:4px;color:var(--deep);">🏛️ 主要股东信息（持股 ≥ 5%）：</div>
              <div class="shareholders-list">
                ${shareholders.map(s => `
                  <div class="sh-row">
                    <span>${esc(s.name)} <span style="color:var(--gray);font-size:11px;">(${esc(s.type || '战略股东')})</span></span>
                    <b style="color:var(--deep);">${esc(s.ratio)}</b>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <!-- 历年偿付趋势 -->
          ${history && history.length > 0 ? `
            <div style="margin-top:6px;">
              <div style="font-weight:800;margin-bottom:4px;color:var(--deep);">📊 历年偿付能力与收益演进：</div>
              <table class="solvency-table">
                <thead>
                  <tr>
                    <th>年份</th>
                    <th>综合偿付</th>
                    <th>核心偿付</th>
                    <th>评级</th>
                    <th>投资收益</th>
                  </tr>
                </thead>
                <tbody>
                  ${history.map(h => `
                    <tr>
                      <td><b>${esc(h.year)}</b></td>
                      <td>${esc(h.comp)}</td>
                      <td>${esc(h.core)}</td>
                      <td><b>${esc(h.rating)}</b></td>
                      <td>${esc(h.comp_roi || '-')}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
}

// 宽度与主题控制
window.togglePageWidth = function () {
  const isCompact = document.body.classList.toggle('page-width-compact');
  localStorage.setItem('poi_page_width', isCompact ? 'compact' : 'full');
  document.getElementById('txtWidth').textContent = isCompact ? '🖥️ 宽屏' : '📱 紧凑';
};

const THEMES = ['yellow', 'red', 'blue', 'dark'];
window.toggleThemeNext = function () {
  const current = document.documentElement.getAttribute('data-theme') || 'yellow';
  const next = THEMES[(THEMES.indexOf(current) + 1) % THEMES.length];
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('poi_theme', next);
};

// 初始化
const savedTheme = localStorage.getItem('poi_theme') || 'yellow';
document.documentElement.setAttribute('data-theme', savedTheme);

const savedWidth = localStorage.getItem('poi_page_width') || 'full';
if (savedWidth === 'compact') {
  document.body.classList.add('page-width-compact');
  document.getElementById('txtWidth').textContent = '🖥️ 宽屏';
}

renderList();

document.addEventListener("input", (e) => {
  const el = e.target && e.target.closest ? e.target.closest("[data-ins-input]") : null;
  if (!el) return;
  if (el.getAttribute("data-ins-input") === "search") {
    window.handleSearch(el.value);
  }
});

document.addEventListener("click", (e) => {
  const el = e.target && e.target.closest ? e.target.closest("[data-ins-action]") : null;
  if (!el) return;
  const action = el.getAttribute("data-ins-action");
  const arg = el.getAttribute("data-ins-arg") || "";
  if (action === "toggle-width") window.togglePageWidth();
  else if (action === "toggle-theme") window.toggleThemeNext();
  else if (action === "category") window.setCategoryFilter(arg);
  else if (action === "toggle-detail") window.toggleCardDetail(arg);
});
