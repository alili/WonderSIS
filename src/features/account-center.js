(function (root) {
  'use strict';

  var PAGE_ROOT_ID = 'wsAccountPageRoot';
  var STYLE_ID = 'wsAccountCenterStyles';
  var RAIL_ITEM_CLASS = 'ws-account-rail-tab';
  var HOME_BANNER_ID = 'wsHomeAccountBanner';

  var uiState = {
    open: false,
    pageMode: false,
    containerEl: null,
    activeTab: 'profile',
    billingCycle: 'monthly',
    wechatPayMode: 'pack',
    snapshot: null,
    catalog: null,
    packs: null,
    ledger: [],
    activities: null,
    referrals: null,
    selectedPackUsage: null,
    activeWechatOrder: null,
    pollTimer: null,
    loggingIn: false,
    loginStatus: null,
    profileStatus: null,
    pendingConfirm: null,
    toastTimer: null,
    loadSeq: 0,
    strategyHallList: [],
    strategyHallQuery: '',
    strategyDraft: null,
    strategyHallLoading: false,
    upgradeQuotes: {},
    upgradeQuotesLoading: {},
    activityGroup: 'all',
    pendingHeaderAnim: null,
    headerAnimActive: false,
    pendingSilentRerender: false,
    headerAnimFrames: [],
    headerAnimTimers: [],
    headerAnimParticles: []
  };

  function getAiClient() {
    return root && root.WonderSIS && root.WonderSIS.AiClient ? root.WonderSIS.AiClient : null;
  }

  function getClient() {
    return root && root.WonderSIS && root.WonderSIS.AccountClient ? root.WonderSIS.AccountClient : null;
  }

  function getSettings() {
    return root && root.WonderSIS && root.WonderSIS.Settings ? root.WonderSIS.Settings : null;
  }

  function showInlineToast(msg, type) {
    if (typeof document === 'undefined' || !document.body) return;
    ensureStyles();
    var el = document.getElementById('wsAcToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'wsAcToast';
      document.body.appendChild(el);
    }
    var kind = type === 'error' ? 'error' : (type === 'success' ? 'success' : 'info');
    el.className = 'ws-ac-toast is-' + kind;
    el.textContent = (kind === 'success' ? '✓ ' : (kind === 'error' ? '⚠ ' : 'ℹ ')) + String(msg || '');
    if (uiState.toastTimer) clearTimeout(uiState.toastTimer);
    uiState.toastTimer = setTimeout(function () {
      uiState.toastTimer = null;
      var cur = typeof document !== 'undefined' ? document.getElementById('wsAcToast') : null;
      if (cur && cur.parentNode) cur.parentNode.removeChild(cur);
    }, 2600);
  }

  function toast(msg, type) {
    var Settings = getSettings();
    if (Settings && typeof Settings.showToast === 'function') {
      Settings.showToast(msg, type || 'info');
    }
    if (uiState.open || !Settings || typeof Settings.showToast !== 'function') {
      showInlineToast(msg, type || 'info');
    }
    if (typeof console !== 'undefined' && (!Settings || typeof Settings.showToast !== 'function')) {
      console.log('[WonderSIS]', msg);
    }
  }

  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtDate(ms) {
    if (!ms) return '—';
    var d = new Date(Number(ms));
    if (isNaN(d.getTime())) return '—';
    var y = d.getFullYear();
    var m = ('0' + (d.getMonth() + 1)).slice(-2);
    var day = ('0' + d.getDate()).slice(-2);
    return y + '-' + m + '-' + day;
  }

  function fmtDateTime(ms) {
    if (!ms) return '—';
    var d = new Date(Number(ms));
    if (isNaN(d.getTime())) return '—';
    var h = ('0' + d.getHours()).slice(-2);
    var mi = ('0' + d.getMinutes()).slice(-2);
    return fmtDate(ms) + ' ' + h + ':' + mi;
  }

  function ensureStyles() {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '.ws-ac-page{min-height:100vh;background:#f8fafc;color:#1e293b;display:flex;flex-direction:column;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;}',
      '.ws-ac-page-header-wrap{position:sticky;top:0;z-index:20;background:linear-gradient(135deg,#8A0A2E 0%,#D31145 100%);color:#fff;box-shadow:0 4px 20px rgba(138,10,46,.16);}',
      '.ws-ac-page-inner{width:min(1040px,100%);margin:0 auto;box-sizing:border-box;}',
      '.ws-ac-header{display:flex;align-items:center;justify-content:space-between;padding:12px 24px 10px;color:#fff;gap:12px;flex-wrap:wrap;}',
      '.ws-ac-title-wrap{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}',
      '.ws-ac-title{font-size:18px;font-weight:800;letter-spacing:.3px;}',
      '.ws-ac-badge{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.32);padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700;}',
      '.ws-ac-header-stats{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}',
      '.ws-ac-header-stat{position:relative;overflow:visible;display:inline-flex;align-items:center;gap:9px;padding:6px 14px;border-radius:12px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.32);backdrop-filter:blur(6px);transition:transform .24s cubic-bezier(.22,1,.36,1),box-shadow .28s ease,border-color .28s ease,background .28s ease;}',
      '.ws-ac-header-stat.is-plan.is-pro{background:rgba(254,243,199,.22);border-color:rgba(252,211,77,.62);}',
      '.ws-ac-header-stat.is-plan.is-basic{background:rgba(209,250,229,.20);border-color:rgba(110,231,183,.58);}',
      '.ws-ac-header-stat.is-plan.is-trial{background:rgba(224,242,254,.18);border-color:rgba(125,211,252,.52);}',
      '.ws-ac-header-stat.is-plan.is-expired{background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.28);}',
      '.ws-ac-header-stat.is-points{background:rgba(255,251,235,.18);border-color:rgba(253,230,138,.52);}',
      '.ws-ac-header-stat.is-poi{background:rgba(236,253,245,.18);border-color:rgba(167,243,208,.52);}',
      '.ws-ac-header-stat-ico{width:28px;height:28px;border-radius:8px;background:rgba(255,255,255,.22);display:inline-flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;}',
      '.ws-ac-header-stat-meta{display:flex;flex-direction:column;line-height:1.15;gap:1px;}',
      '.ws-ac-header-stat-k{font-size:11px;font-weight:700;color:rgba(255,255,255,.86);}',
      '.ws-ac-header-stat-v{font-size:18px;font-weight:900;color:#fff;font-variant-numeric:tabular-nums;letter-spacing:.2px;}',
      '.ws-ac-header-stat.is-plan .ws-ac-header-stat-v{font-size:15px;line-height:1.25;}',
      '.ws-ac-header-stat-unit{font-size:12px;font-weight:700;color:rgba(255,255,255,.88);margin-left:3px;}',
      '.ws-ac-privacy-wrap{background:#ecfdf5;border-bottom:1px solid #a7f3d0;}',
      '.ws-ac-privacy{display:flex;align-items:center;gap:8px;padding:9px 24px;color:#065f46;font-size:12.5px;font-weight:700;}',
      '.ws-ac-tabs-wrap{background:rgba(0,0,0,.14);border-top:1px solid rgba(255,255,255,.16);border-bottom:none;}',
      '.ws-ac-tabs{display:flex;align-items:center;gap:6px;padding:8px 24px;overflow-x:auto;-webkit-overflow-scrolling:touch;}',
      '.ws-ac-tab{display:inline-flex;align-items:center;justify-content:center;line-height:1.2;box-sizing:border-box;margin:0;border:1px solid rgba(255,255,255,.26);background:rgba(255,255,255,.12);color:#fff;padding:7px 14px;border-radius:9px;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;transition:background .15s ease,color .15s ease,border-color .15s ease;}',
      '.ws-ac-tab:hover{background:rgba(255,255,255,.22);border-color:rgba(255,255,255,.45);}',
      '.ws-ac-tab.active{background:#fff;border-color:#fff;color:#9E001F;box-shadow:0 2px 8px rgba(0,0,0,.12);}',
      '.ws-ac-body{padding:20px 24px 36px;flex:1;display:flex;flex-direction:column;gap:14px;}',
      '.ws-ac-card{border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;background:#fff;}',
      '.ws-ac-card-title{font-size:14px;font-weight:800;color:#0f172a;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;}',
      '.ws-ac-grid-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;}',
      '.ws-ac-grid-2>*{min-width:0;}',
      '.ws-ac-profile-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:8px;}',
      '@media (max-width:680px){.ws-ac-profile-fields{grid-template-columns:1fr;}}',
      '.ws-ac-profile-fields .ws-ac-field{margin-bottom:0;min-width:0;}',
      '.ws-ac-profile-bottom{display:grid;grid-template-columns:220px minmax(0,1fr);gap:12px;align-items:stretch;margin-top:12px;padding-top:12px;border-top:1px solid #f1f5f9;}',
      '@media (max-width:680px){.ws-ac-profile-bottom{grid-template-columns:1fr;}}',
      '.ws-ac-grid-3{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;}',
      '.ws-ac-grid-4{display:grid;grid-template-columns:repeat(auto-fit,minmax(172px,1fr));gap:8px;}',
      '.ws-ac-grid-3>*,.ws-ac-grid-4>*{min-width:0;}',
      '.ws-ac-field{display:flex;flex-direction:column;gap:4px;margin-bottom:8px;min-width:0;}',
      '.ws-ac-label{font-size:12px;font-weight:700;color:#475569;}',
      '.ws-ac-input,.ws-ac-textarea{width:100%;max-width:100%;min-width:0;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:8px;padding:7px 10px;font-size:13px;color:#0f172a;background:#fff;display:block;}',
      '.ws-ac-textarea{resize:vertical;line-height:1.45;min-height:54px;}',
      '.ws-ac-input:focus,.ws-ac-textarea:focus{outline:none;border-color:#D31145;box-shadow:0 0 0 2px rgba(211,17,69,.12);}',
      '.ws-ac-btn{border:none;border-radius:8px;padding:8px 14px;font-size:13px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;}',
      '.ws-ac-btn-primary{background:#D31145;color:#fff;}',
      '.ws-ac-btn-primary:hover{background:#b80c38;}',
      '.ws-ac-btn-ghost{background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;}',
      '.ws-ac-btn-green{background:#059669;color:#fff;}',
      '.ws-ac-btn-disabled,.ws-ac-btn:disabled{background:#e2e8f0 !important;color:#94a3b8 !important;border:1px solid #cbd5e1 !important;cursor:not-allowed;box-shadow:none !important;filter:none !important;}',
      '.ws-ac-confirm-backdrop{position:fixed;inset:0;z-index:2147483050;background:rgba(15,23,42,.48);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;padding:16px;}',
      '.ws-ac-confirm-box{width:min(390px,92%);background:#fff;border-radius:14px;padding:18px 20px;box-shadow:0 20px 48px rgba(15,23,42,.28);border:1px solid #e2e8f0;display:flex;flex-direction:column;gap:12px;}',
      '.ws-ac-confirm-title{font-size:15px;font-weight:800;color:#0f172a;}',
      '.ws-ac-confirm-summary{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:#334155;}',
      '.ws-ac-confirm-row{display:flex;align-items:center;justify-content:space-between;gap:8px;}',
      '.ws-ac-confirm-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:2px;}',
      '.ws-ac-btn-sm{padding:5px 10px;font-size:12px;border-radius:6px;}',
      '.ws-ac-btn-xs{padding:4px 8px;font-size:11.5px;border-radius:6px;white-space:nowrap;}',
      '.ws-ac-kpi-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;}',
      '.ws-ac-kpi{position:relative;overflow:hidden;background:linear-gradient(180deg,#ffffff 0%,#f8fafc 100%);border:1px solid #e2e8f0;border-top:3px solid #D31145;border-radius:12px;padding:11px 13px;box-shadow:0 2px 6px rgba(15,23,42,.04);}',
      '.ws-ac-kpi.is-gold{border-color:#fde68a;border-top-color:#d97706;background:linear-gradient(180deg,#fffbeb 0%,#ffffff 100%);}',
      '.ws-ac-kpi.is-emerald{border-color:#a7f3d0;border-top-color:#059669;background:linear-gradient(180deg,#ecfdf5 0%,#ffffff 100%);}',
      '.ws-ac-kpi.is-slate{border-color:#cbd5e1;border-top-color:#475569;background:linear-gradient(180deg,#f8fafc 0%,#ffffff 100%);}',
      '.ws-ac-kpi-head{display:flex;align-items:center;justify-content:space-between;gap:6px;}',
      '.ws-ac-kpi-k{font-size:11.5px;color:#64748b;font-weight:700;display:inline-flex;align-items:center;gap:4px;}',
      '.ws-ac-kpi-v{font-size:20px;font-weight:800;color:#0f172a;margin-top:4px;font-variant-numeric:tabular-nums;}',
      '.ws-ac-tier-pill{display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:800;white-space:nowrap;}',
      '.ws-ac-tier-pill.is-champion{background:linear-gradient(135deg,#b45309 0%,#d97706 52%,#f59e0b 100%);color:#fff;box-shadow:0 2px 6px rgba(217,119,6,.28);}',
      '.ws-ac-tier-pill.is-elite{background:linear-gradient(135deg,#047857 0%,#059669 52%,#10b981 100%);color:#fff;box-shadow:0 2px 6px rgba(5,150,105,.24);}',
      '.ws-ac-tier-pill.is-trial{background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;}',
      '.ws-ac-tier-pill.is-expired{background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;}',
      '.ws-ac-quota-chips{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:8px;}',
      '.ws-ac-quota-chip{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:6px 10px;font-size:12.5px;font-weight:600;color:#475569;display:flex;align-items:center;justify-content:space-between;gap:6px;}',
      '.ws-ac-quota-chip b{font-size:16px;color:#0f172a;font-weight:800;font-variant-numeric:tabular-nums;}',
      '.ws-ac-checkin-corner{display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:800;white-space:nowrap;}',
      '.ws-ac-checkin-corner.is-done{background:#dcfce7;color:#047857;border:1px solid #a7f3d0;}',
      '.ws-ac-checkin-corner.is-todo{background:#fff1f2;color:#D31145;border:1px solid #fecdd3;cursor:pointer;transition:all .14s ease;}',
      '.ws-ac-checkin-corner.is-todo:hover{background:#D31145;color:#fff;border-color:#D31145;}',
      '.ws-ac-dedup-btn{appearance:none;background:transparent;border:none;padding:0;margin-top:5px;font-size:11.5px;color:#047857;font-weight:600;cursor:pointer;text-align:left;display:inline-flex;align-items:center;gap:4px;text-decoration:underline;text-decoration-style:dotted;text-underline-offset:2px;}',
      '.ws-ac-dedup-btn:hover{color:#065f46;}',
      '.ws-ac-dedup-note{margin-top:6px;padding:6px 8px;border-radius:7px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:11.5px;line-height:1.45;}',
      '.ws-ac-streak-bar{height:4px;border-radius:999px;background:#e2e8f0;overflow:hidden;margin-top:5px;}',
      '.ws-ac-streak-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#f59e0b,#d97706);}',
      '.ws-ac-act-filters{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px;}',
      '.ws-ac-act-pill{border:1px solid #e2e8f0;background:#f8fafc;color:#475569;border-radius:999px;padding:4px 11px;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:4px;transition:all .15s ease;}',
      '.ws-ac-act-pill:hover{border-color:#cbd5e1;background:#f1f5f9;}',
      '.ws-ac-act-pill.active{background:#D31145;border-color:#D31145;color:#fff;}',
      '.ws-ac-act-pill-dot{display:inline-flex;align-items:center;justify-content:center;min-width:16px;height:16px;padding:0 4px;border-radius:999px;background:#ef4444;color:#fff;font-size:10px;font-weight:800;line-height:1;}',
      '.ws-ac-act-pill.active .ws-ac-act-pill-dot{background:#fff;color:#D31145;}',
      '.ws-ac-act-prog{margin-top:6px;height:5px;max-width:220px;border-radius:999px;background:#e2e8f0;overflow:hidden;}',
      '.ws-ac-act-prog-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#3b82f6,#2563eb);transition:width .25s ease;}',
      '.ws-ac-act-prog-fill.is-done{background:linear-gradient(90deg,#10b981,#059669);}',
      '.ws-ac-kpi-row.is-compact{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;}',
      '.ws-ac-kpi-row.is-compact .ws-ac-kpi{padding:8px 10px;border-top-width:2.5px;border-radius:9px;}',
      '.ws-ac-kpi-row.is-compact .ws-ac-kpi-k{font-size:10.5px;}',
      '.ws-ac-kpi-row.is-compact .ws-ac-kpi-v{font-size:15px;margin-top:2px;line-height:1.3;}',
      '.ws-ac-kpi-row.is-compact .ws-ac-kpi-sub{margin-top:3px !important;font-size:10.5px !important;line-height:1.3;}',
      '.ws-ac-kpi-row.is-compact .ws-ac-inline-status{padding:1px 6px;font-size:10px;}',
      '.ws-ac-kpi-row.is-compact .ws-ac-quota-chips{gap:3px;margin-top:4px;}',
      '.ws-ac-kpi-row.is-compact .ws-ac-quota-chip{padding:2px 5px;font-size:10px;}',
      '@media (max-width:720px){.ws-ac-kpi-row.is-compact{grid-template-columns:repeat(2,minmax(0,1fr));}}',
      '.ws-ac-plan{border:1.5px solid #e2e8f0;border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;background:#fff;transition:transform .14s ease,box-shadow .14s ease;}',
      '.ws-ac-plan:hover{transform:translateY(-1px);box-shadow:0 6px 16px rgba(15,23,42,.07);}',
      '.ws-ac-plan.is-elite{border-color:#6ee7b7;background:linear-gradient(180deg,#ecfdf5 0%,#ffffff 100%);}',
      '.ws-ac-plan.is-champion,.ws-ac-plan.is-featured{border-color:#fcd34d;background:linear-gradient(180deg,#fffbeb 0%,#ffffff 100%);box-shadow:0 4px 14px rgba(217,119,6,.10);}',
      '.ws-ac-btn-gold{background:linear-gradient(135deg,#b45309 0%,#d97706 55%,#f59e0b 100%);color:#fff;}',
      '.ws-ac-btn-gold:hover{filter:brightness(1.06);}',
      '.ws-ac-sku{min-width:0;box-sizing:border-box;overflow:hidden;border:1.5px solid #e2e8f0;border-radius:10px;padding:9px 11px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;background:#fff;transition:transform .14s ease,box-shadow .14s ease;}',
      '.ws-ac-sku:hover{transform:translateY(-1px);box-shadow:0 4px 12px rgba(15,23,42,.08);}',
      '.ws-ac-sku-head{display:flex;align-items:center;justify-content:space-between;gap:6px;line-height:1.25;}',
      '.ws-ac-sku-name{font-size:13px;font-weight:800;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.ws-ac-sku-desc{font-size:11.5px;color:#64748b;line-height:1.35;margin:3px 0 0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}',
      '.ws-ac-sku-foot{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;padding-top:5px;border-top:1px dashed rgba(148,163,184,.3);}',
      '.ws-ac-sku-foot.is-stacked{flex-direction:column;align-items:stretch;gap:7px;}',
      '.ws-ac-sku-price-row{display:flex;align-items:baseline;justify-content:space-between;gap:6px;flex-wrap:wrap;}',
      '.ws-ac-sku-price{font-size:14.5px;font-weight:800;color:#D31145;white-space:nowrap;}',
      '.ws-ac-sku-actions{display:flex;align-items:center;gap:4px;flex-shrink:0;}',
      '.ws-ac-sku-actions.is-grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;width:100%;}',
      '.ws-ac-sku-actions.is-grid-2 .ws-ac-btn{width:100%;min-width:0;box-sizing:border-box;padding:5px 6px;}',
      '.ws-ac-promo-badge{display:inline-flex;align-items:center;padding:1px 7px;border-radius:999px;font-size:10.5px;font-weight:800;white-space:nowrap;flex-shrink:0;line-height:1.4;}',
      '.ws-ac-sku.is-promo-slate{border-color:#cbd5e1;background:linear-gradient(180deg,#f8fafc 0%,#ffffff 100%);}',
      '.ws-ac-sku.is-promo-slate .ws-ac-sku-price{color:#334155;}',
      '.ws-ac-sku.is-promo-slate .ws-ac-promo-badge{background:#e2e8f0;color:#334155;}',
      '.ws-ac-sku.is-promo-emerald{border-color:#6ee7b7;background:linear-gradient(180deg,#ecfdf5 0%,#ffffff 100%);}',
      '.ws-ac-sku.is-promo-emerald .ws-ac-sku-price{color:#047857;}',
      '.ws-ac-sku.is-promo-emerald .ws-ac-promo-badge{background:linear-gradient(135deg,#059669,#10b981);color:#fff;}',
      '.ws-ac-sku.is-promo-amber{border-color:#fcd34d;background:linear-gradient(180deg,#fffbeb 0%,#ffffff 100%);}',
      '.ws-ac-sku.is-promo-amber .ws-ac-sku-price{color:#b45309;}',
      '.ws-ac-sku.is-promo-amber .ws-ac-promo-badge{background:linear-gradient(135deg,#d97706,#f59e0b);color:#fff;}',
      '.ws-ac-sku.is-promo-rose{border-color:#fda4af;background:linear-gradient(180deg,#fff1f2 0%,#ffffff 100%);}',
      '.ws-ac-sku.is-promo-rose .ws-ac-sku-price{color:#D31145;}',
      '.ws-ac-sku.is-promo-rose .ws-ac-promo-badge{background:linear-gradient(135deg,#be123c,#e11d48);color:#fff;}',
      '.ws-ac-sku.is-promo-violet{border-color:#c4b5fd;background:linear-gradient(180deg,#f5f3ff 0%,#ffffff 100%);}',
      '.ws-ac-sku.is-promo-violet .ws-ac-sku-price{color:#6d28d9;}',
      '.ws-ac-sku.is-promo-violet .ws-ac-promo-badge{background:linear-gradient(135deg,#6d28d9,#8b5cf6);color:#fff;}',
      '.ws-ac-table{width:100%;border-collapse:collapse;font-size:12.5px;}',
      '.ws-ac-table th,.ws-ac-table td{padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:left;}',
      '.ws-ac-table th{background:#f8fafc;color:#475569;font-weight:700;}',
      '.ws-ac-qr-box{display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px;border:1px dashed #cbd5e1;border-radius:12px;background:#f8fafc;text-align:center;}',
      '.ws-ac-preview-footer{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 14px;border-radius:12px;border:1px solid #e8e2e4;background:#faf5f6;flex-wrap:wrap;}',
      '.ws-ac-preview-avatar{width:56px;height:56px;border-radius:50%;object-fit:cover;border:2px solid #D31145;background:#fff;}',
      '.ws-ac-preview-title-pill{display:inline-block;padding:2px 8px;border-radius:999px;background:#fff1f2;color:#be123c;border:1px solid #fecdd3;font-size:11.5px;font-weight:700;}',
      '.ws-ac-muted{font-size:12px;color:#64748b;}',
      '.ws-ac-inline-status{font-size:12.5px;font-weight:700;padding:4px 10px;border-radius:7px;display:inline-flex;align-items:center;gap:5px;}',
      '.ws-ac-inline-status.is-success{background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;}',
      '.ws-ac-inline-status.is-error{background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;}',
      '.ws-ac-inline-status.is-info{background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;}',
      '.ws-ac-inline-status.is-pending{background:#fffbeb;color:#b45309;border:1px solid #fcd34d;}',
      '.ws-ac-inline-status.is-done{background:#ecfdf5;color:#047857;border:1px solid #6ee7b7;}',
      '.ws-ac-checkin-tag{display:inline-flex;align-items:center;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:800;line-height:1.35;flex-shrink:0;}',
      '.ws-ac-checkin-tag.is-pending{background:#d97706;color:#fff;}',
      '.ws-ac-checkin-tag.is-done{background:#059669;color:#fff;}',
      '.ws-ac-cycle-switch{display:inline-flex;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:9px;padding:3px;gap:4px;}',
      '.ws-ac-cycle-btn,.ws-ac-paymode-btn{border:none;background:transparent;color:#475569;padding:5px 12px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:4px;}',
      '.ws-ac-cycle-btn.active,.ws-ac-paymode-btn.active{background:#fff;color:#D31145;box-shadow:0 1px 3px rgba(15,23,42,.12);}',
      '.ws-ac-cycle-save{background:#fff1f2;color:#be123c;border-radius:999px;padding:1px 6px;font-size:10.5px;font-weight:800;}',
      '.ws-ac-toast{position:fixed;top:22px;left:50%;transform:translateX(-50%);z-index:2147483640;padding:9px 16px;border-radius:999px;font-size:13px;font-weight:700;box-shadow:0 10px 28px rgba(15,23,42,.22);font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;pointer-events:none;}',
      '.ws-ac-toast.is-success{background:#065f46;color:#fff;}',
      '.ws-ac-toast.is-error{background:#b91c1c;color:#fff;}',
      '.ws-ac-toast.is-info{background:#1e293b;color:#fff;}',
      '.ws-ac-alert-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:11px 14px;border-radius:11px;border:1.5px solid #fcd34d;background:linear-gradient(135deg,#fffbeb 0%,#fff7ed 100%);color:#92400e;font-size:12.5px;font-weight:700;}',
      '.ws-ac-alert-banner.is-danger{border-color:#fda4af;background:linear-gradient(135deg,#fff1f2 0%,#fff5f5 100%);color:#9f1239;}',
      '.ws-ac-alert-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex-shrink:0;}',
      '.ws-ac-compare-wrap{overflow-x:auto;border:1px solid #e2e8f0;border-radius:12px;background:#fff;}',
      '.ws-ac-compare-table{width:100%;border-collapse:separate;border-spacing:0;font-size:12.5px;min-width:600px;table-layout:fixed;}',
      '.ws-ac-compare-table th,.ws-ac-compare-table td{padding:11px 10px;border-bottom:1px solid #edf2f7;text-align:center;vertical-align:middle;}',
      '.ws-ac-compare-table th:first-child,.ws-ac-compare-table td:first-child{width:40%;text-align:left;font-weight:600;color:#1e293b;padding:12px 16px;line-height:1.45;}',
      '.ws-ac-compare-table th:not(:first-child),.ws-ac-compare-table td:not(:first-child){width:20%;}',
      '.ws-ac-compare-table thead th{background:#f8fafc;color:#334155;font-weight:800;border-bottom:1px solid #e2e8f0;padding:12px 10px;vertical-align:middle;}',
      '.ws-ac-compare-tier-title{display:inline-flex;align-items:center;justify-content:center;gap:4px;flex-wrap:wrap;font-size:13.5px;font-weight:800;line-height:1.3;}',
      '.ws-ac-compare-tier-price{margin-top:4px;font-size:11.5px;font-weight:600;color:#64748b;font-variant-numeric:tabular-nums;}',
      '.ws-ac-compare-table tbody tr:nth-child(even) td:not(.is-current-col):not(.is-next-tier-col){background:#fafbfc;}',
      '.ws-ac-compare-table tbody tr:hover td:not(.is-current-col):not(.is-upgrade-cell){background:#f8fafc;}',
      '.ws-ac-compare-table tbody tr:last-child td{border-bottom:none;}',
      '.ws-ac-compare-table th.is-col-elite,.ws-ac-compare-table td.is-col-elite{background:#fcfcfd;}',
      '.ws-ac-compare-table th.is-col-champion,.ws-ac-compare-table td.is-col-champion{background:#fcfcfd;}',
      '.ws-ac-compare-table th.is-current-col,.ws-ac-compare-table td.is-current-col{background:#fff1f2 !important;border-left:2px solid #D31145;border-right:2px solid #D31145;}',
      '.ws-ac-compare-table thead th.is-current-col{border-top:2px solid #D31145;border-top-left-radius:10px;border-top-right-radius:10px;color:#9f1239;}',
      '.ws-ac-compare-table tbody tr:last-child td.is-current-col{border-bottom:2px solid #D31145;border-bottom-left-radius:10px;border-bottom-right-radius:10px;}',
      '.ws-ac-compare-table th.is-next-tier-col{background:#fffbeb !important;color:#92400e;}',
      '.ws-ac-compare-table td.is-next-tier-col{background:#fffdf5;}',
      '.ws-ac-compare-table td.is-upgrade-cell{background:linear-gradient(135deg,#fef3c7 0%,#fffbeb 100%) !important;color:#92400e !important;font-weight:800 !important;box-shadow:inset 0 0 0 1px #fcd34d;}',
      '.ws-ac-compare-col-tag{display:inline-block;margin-left:2px;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:800;vertical-align:middle;}',
      '.ws-ac-compare-col-tag.is-current{background:#D31145;color:#fff;}',
      '.ws-ac-compare-col-tag.is-upgrade{background:#d97706;color:#fff;}',
      '.ws-ac-compare-yes{display:inline-flex;align-items:center;justify-content:center;color:#047857;font-weight:700;}',
      '.ws-ac-compare-no{display:inline-flex;align-items:center;justify-content:center;color:#64748b;font-weight:600;}',
      '.ws-ac-compare-icon-badge{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:999px;flex-shrink:0;}',
      '.ws-ac-compare-icon-badge.is-yes{background:linear-gradient(135deg,#ecfdf5 0%,#d1fae5 100%);color:#059669;border:1px solid #a7f3d0;box-shadow:0 1px 2px rgba(5,150,105,0.12);}',
      '.ws-ac-compare-icon-badge.is-no{background:linear-gradient(135deg,#fff1f2 0%,#ffe4e6 100%);color:#e11d48;border:1px solid #fecdd3;}',
      '.ws-ac-compare-pill{display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:3px 10px 3px 4px;border-radius:999px;font-size:11.5px;font-weight:700;line-height:1.25;white-space:nowrap;}',
      '.ws-ac-compare-pill.is-yes{background:#ecfdf5;border:1px solid #a7f3d0;color:#047857;}',
      '.ws-ac-compare-pill.is-no{background:#f8fafc;border:1px solid #e2e8f0;color:#64748b;}',
      '.ws-ac-compare-pill.is-muted{padding:3px 10px;background:#f1f5f9;border:1px solid #e2e8f0;color:#475569;font-weight:600;}',
      '.ws-ac-compare-pill.is-crown{padding:3px 10px;background:linear-gradient(135deg,#fef3c7 0%,#fde68a 100%);border:1px solid #fcd34d;color:#92400e;}',
      '.ws-ac-compare-crown-wrap{display:inline-flex;flex-direction:column;align-items:center;gap:3px;}',
      '.ws-ac-compare-subnote{font-size:10.5px;font-weight:600;color:#b45309;line-height:1.2;}',
      '.ws-ac-strat-row{border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;background:#f8fafc;margin-bottom:8px;display:flex;flex-direction:column;gap:8px;}',
      '.ws-ac-strat-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:7px 9px;}',
      '.ws-ac-strat-field{display:flex;flex-direction:column;gap:3px;}',
      '.ws-ac-strat-field label{font-size:11px;font-weight:700;color:#64748b;}',
      '.ws-ac-strat-field input,.ws-ac-strat-field select{width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:7px;padding:5px 8px;font-size:12px;background:#fff;color:#0f172a;}',
      '.ws-ac-strat-hall-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px;margin-top:10px;}',
      '.ws-ac-strat-hall-card{border:1px solid #e2e8f0;border-radius:11px;padding:12px 13px;background:#fff;display:flex;flex-direction:column;gap:7px;}',
      '.ws-ac-strat-hall-card.is-official{border-color:#f59e0b;background:linear-gradient(135deg,#fffbeb 0%,#ffffff 100%);}',
      '.ws-ac-strat-code{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;background:#f1f5f9;color:#334155;font-size:11px;font-weight:800;font-family:monospace;}',
      '.ws-ac-team-notice{display:flex;align-items:flex-start;gap:10px;padding:12px 14px;border-radius:11px;border:1.5px solid #bfdbfe;background:linear-gradient(135deg,#eff6ff 0%,#f8fafc 100%);color:#1e3a8a;font-size:12.5px;line-height:1.5;}',
      '@keyframes wsAcStatGainPop{0%{transform:scale(1);box-shadow:0 0 0 0 rgba(251,191,36,0);}26%{transform:scale(1.10);box-shadow:0 0 0 6px rgba(251,191,36,.36),0 10px 24px rgba(245,158,11,.35);}55%{transform:scale(.98);box-shadow:0 0 0 3px rgba(251,191,36,.22);}78%{transform:scale(1.03);box-shadow:0 0 0 1px rgba(251,191,36,.12);}100%{transform:scale(1);box-shadow:0 0 0 0 rgba(251,191,36,0);}}',
      '@keyframes wsAcPlanUpgradePop{0%{transform:scale(1);box-shadow:0 0 0 0 rgba(253,224,71,0);}25%{transform:scale(1.12);box-shadow:0 0 0 8px rgba(253,224,71,.44),0 12px 28px rgba(217,119,6,.42);}55%{transform:scale(.97);box-shadow:0 0 0 4px rgba(253,224,71,.24);}78%{transform:scale(1.04);box-shadow:0 0 0 2px rgba(253,224,71,.14);}100%{transform:scale(1);box-shadow:0 0 0 0 rgba(253,224,71,0);}}',
      '@keyframes wsAcStatSpendPop{0%{transform:scale(1);}35%{transform:scale(.96);}100%{transform:scale(1);}}',
      '@keyframes wsAcIconCelebrate{0%{transform:scale(1) rotate(0deg);}30%{transform:scale(1.26) rotate(-10deg);}60%{transform:scale(1.14) rotate(8deg);}100%{transform:scale(1) rotate(0deg);}}',
      '@keyframes wsAcDeltaFloat{0%{opacity:0;transform:translate(-50%,8px) scale(.75);}18%{opacity:1;transform:translate(-50%,-8px) scale(1.06);}72%{opacity:1;transform:translate(-50%,-22px) scale(1);}100%{opacity:0;transform:translate(-50%,-34px) scale(.92);}}',
      '@keyframes wsAcNumFlash{0%{color:#fff;}30%{color:#fef08a;text-shadow:0 0 12px rgba(254,240,138,.78);}100%{color:#fff;text-shadow:none;}}',
      '.ws-ac-header-stat.is-anim-gain{animation:wsAcStatGainPop .82s cubic-bezier(.22,1,.36,1);}',
      '.ws-ac-header-stat.is-anim-upgrade{animation:wsAcPlanUpgradePop .95s cubic-bezier(.22,1,.36,1);}',
      '.ws-ac-header-stat.is-anim-spend{animation:wsAcStatSpendPop .45s ease;}',
      '.ws-ac-header-stat.is-anim-gain .ws-ac-header-stat-ico,.ws-ac-header-stat.is-anim-upgrade .ws-ac-header-stat-ico{animation:wsAcIconCelebrate .78s cubic-bezier(.22,1,.36,1);}',
      '.ws-ac-header-stat.is-anim-gain .ws-ac-header-stat-v,.ws-ac-header-stat.is-anim-upgrade .ws-ac-header-stat-v{animation:wsAcNumFlash .85s ease;}',
      '.ws-ac-stat-delta{position:absolute;left:50%;top:-10px;transform:translate(-50%,0);padding:2px 9px;border-radius:999px;font-size:11.5px;font-weight:900;white-space:nowrap;pointer-events:none;z-index:20;box-shadow:0 4px 12px rgba(15,23,42,.22);animation:wsAcDeltaFloat 1.5s cubic-bezier(.22,1,.36,1) forwards;}',
      '.ws-ac-stat-delta.is-points-gain{background:linear-gradient(135deg,#f59e0b 0%,#fbbf24 100%);color:#451a03;border:1px solid #fef3c7;}',
      '.ws-ac-stat-delta.is-points-spend{background:rgba(15,23,42,.82);color:#e2e8f0;border:1px solid rgba(255,255,255,.24);}',
      '.ws-ac-stat-delta.is-plan-gain{background:linear-gradient(135deg,#059669 0%,#10b981 100%);color:#fff;border:1px solid #a7f3d0;}',
      '.ws-ac-stat-delta.is-plan-pro{background:linear-gradient(135deg,#d97706 0%,#fbbf24 100%);color:#451a03;border:1px solid #fef08a;}',
      '.ws-ac-stat-delta.is-poi-gain{background:linear-gradient(135deg,#0284c7 0%,#38bdf8 100%);color:#fff;border:1px solid #bae6fd;}',
      '.ws-ac-fly-particle{position:fixed;left:0;top:0;z-index:2147483635;pointer-events:none;font-size:16px;line-height:1;filter:drop-shadow(0 3px 8px rgba(245,158,11,.55));will-change:transform,opacity;}',
      '@media (prefers-reduced-motion:reduce){.ws-ac-header-stat.is-anim-gain,.ws-ac-header-stat.is-anim-upgrade,.ws-ac-header-stat.is-anim-spend,.ws-ac-header-stat-ico,.ws-ac-header-stat-v,.ws-ac-stat-delta{animation:none !important;}.ws-ac-fly-particle{display:none !important;}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function stopOrderPolling() {
    if (uiState.pollTimer) {
      clearInterval(uiState.pollTimer);
      uiState.pollTimer = null;
    }
  }

  function normalizeTab(tabId) {
    if (tabId === 'wallet' || tabId === 'points') return 'activities';
    if (tabId === 'team' || tabId === 'packs') return 'subscription';
    if (tabId === 'referral') return 'profile';
    if (tabId === 'strategy' || tabId === 'strategies' || tabId === 'hall') return 'strategy';
    if (tabId === 'subscription' || tabId === 'activities' || tabId === 'profile') return tabId;
    return 'profile';
  }

  function isStandaloneAccountPage() {
    if (uiState.pageMode) return true;
    if (typeof document === 'undefined') return false;
    var html = document.documentElement;
    if (html && html.getAttribute && html.getAttribute('data-ws-account-page') === '1') return true;
    return Boolean(document.getElementById(PAGE_ROOT_ID));
  }

  function getViewRoot() {
    if (uiState.containerEl) return uiState.containerEl;
    if (typeof document === 'undefined') return null;
    return document.getElementById(PAGE_ROOT_ID);
  }

  function buildAccountPageUrl(defaultTab) {
    var tab = normalizeTab(defaultTab);
    var suffix = 'src/account/index.html?tab=' + encodeURIComponent(tab);
    var runtimeApi = (typeof browser !== 'undefined' && browser.runtime && typeof browser.runtime.getURL === 'function')
      ? browser.runtime
      : ((typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function') ? chrome.runtime : null);
    if (runtimeApi) {
      try {
        return runtimeApi.getURL(suffix);
      } catch (e) {
        // Fallback below
      }
    }
    if (typeof window !== 'undefined' && window.location && window.location.protocol === 'wondersis-app:') {
      return 'wondersis-app://bundle/src/account/index.html?tab=' + encodeURIComponent(tab);
    }
    if (typeof window !== 'undefined' && window.location && window.location.pathname) {
      var p = String(window.location.pathname).toLowerCase();
      if (p.indexOf('/src/poi/') !== -1 || p.indexOf('/popup/') !== -1) {
        return '../account/index.html?tab=' + encodeURIComponent(tab);
      }
    }
    return suffix;
  }

  function openAccountPage(defaultTab) {
    var tab = normalizeTab(defaultTab);
    if (typeof window !== 'undefined' && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.wsAccountCenter) {
      try {
        window.webkit.messageHandlers.wsAccountCenter.postMessage({ action: 'open', tab: tab });
        return 'wondersis-app://bundle/src/account/index.html?tab=' + encodeURIComponent(tab);
      } catch (e) {}
    }
    var url = buildAccountPageUrl(tab);
    var runtimeApi = (typeof browser !== 'undefined' && browser.runtime && typeof browser.runtime.sendMessage === 'function')
      ? browser.runtime
      : ((typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') ? chrome.runtime : null);
    if (runtimeApi) {
      try {
        runtimeApi.sendMessage({ type: 'WS_OPEN_ACCOUNT_PAGE', tab: tab, url: url }, function (resp) {
          try {
            if (typeof chrome !== 'undefined' && chrome.runtime) void chrome.runtime.lastError;
          } catch (e) {}
          if (resp && resp.ok) return;
          if (typeof window !== 'undefined' && typeof window.open === 'function') {
            window.open(url, '_blank');
          } else if (typeof window !== 'undefined' && window.location) {
            window.location.href = url;
          }
        });
        return url;
      } catch (e) {
        // Fallback below
      }
    }
    if (typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.create === 'function') {
      chrome.tabs.create({ url: url });
      return url;
    }
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      window.open(url, '_blank');
    } else if (typeof window !== 'undefined' && window.location) {
      window.location.href = url;
    }
    return url;
  }

  function close() {
    cancelHeaderAnimations();
    stopOrderPolling();
    uiState.open = false;
    uiState.pageMode = false;
    uiState.containerEl = null;
    uiState.profileStatus = null;
    uiState.pendingConfirm = null;
    if (uiState.toastTimer) {
      clearTimeout(uiState.toastTimer);
      uiState.toastTimer = null;
    }
    var toastEl = typeof document !== 'undefined' ? document.getElementById('wsAcToast') : null;
    if (toastEl && toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
  }

  function shouldDeferBackgroundRerender(overlay) {
    if (uiState.loggingIn) return true;
    if (!overlay || typeof document === 'undefined') return false;
    var active = document.activeElement;
    if (!active || active === document.body) return false;
    var tag = String(active.tagName || '').toUpperCase();
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return false;
    return typeof overlay.contains === 'function' ? overlay.contains(active) : false;
  }

  function syncProfileCacheFromChromeStorage() {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && typeof chrome.storage.local.get === 'function') {
        return new Promise(function (resolve) {
          chrome.storage.local.get('ws_account_profile_cache', function (res) {
            try {
              if (chrome.runtime) void chrome.runtime.lastError;
            } catch (e) {}
            var stored = res && res.ws_account_profile_cache;
            if (stored && typeof stored === 'object' && typeof localStorage !== 'undefined') {
              try {
                var cur = readLocalProfile();
                var merged = Object.assign({}, stored, {
                  displayName: (cur.displayName && cur.displayName !== '专属保险规划顾问') ? cur.displayName : (stored.displayName || cur.displayName || ''),
                  title: cur.title || stored.title || '',
                  contact: (cur.contact && cur.contact !== '138-0000-0000') ? cur.contact : (stored.contact || cur.contact || ''),
                  bio: cur.bio || stored.bio || '',
                  avatarUrl: cur.avatarUrl || stored.avatarUrl || '',
                  qrcodeUrl: cur.qrcodeUrl || stored.qrcodeUrl || ''
                });
                localStorage.setItem('ws_account_profile_cache', JSON.stringify(merged));
                var curName = localStorage.getItem('poi_agent_name');
                if ((!curName || curName === '专属保险规划顾问') && stored.displayName) localStorage.setItem('poi_agent_name', String(stored.displayName));
                if (!localStorage.getItem('poi_agent_title') && stored.title !== undefined) localStorage.setItem('poi_agent_title', String(stored.title));
                var curContact = localStorage.getItem('poi_agent_contact');
                if ((!curContact || curContact === '138-0000-0000') && stored.contact) localStorage.setItem('poi_agent_contact', String(stored.contact));
                if (!localStorage.getItem('poi_agent_desc') && stored.bio) localStorage.setItem('poi_agent_desc', String(stored.bio));
                if (!localStorage.getItem('poi_agent_avatar') && stored.avatarUrl) localStorage.setItem('poi_agent_avatar', String(stored.avatarUrl));
                if (!localStorage.getItem('poi_agent_qrcode') && stored.qrcodeUrl) localStorage.setItem('poi_agent_qrcode', String(stored.qrcodeUrl));
              } catch (e2) {}
            }
            resolve();
          });
        });
      }
    } catch (e) {}
    return Promise.resolve();
  }

  function ensureLoadedData() {
    var client = getClient();
    if (!client) return syncProfileCacheFromChromeStorage();
    uiState.snapshot = client.getCachedSnapshot();
    var profilePrep = syncProfileCacheFromChromeStorage();
    var sessionPrep = typeof client.loadSession === 'function'
      ? client.loadSession().then(function (loaded) {
          if (loaded && loaded.snapshot) uiState.snapshot = loaded.snapshot;
          return loaded;
        }).catch(function () { return client.getCachedSessionSync(); })
      : Promise.resolve(client.getCachedSessionSync());

    return Promise.all([profilePrep, sessionPrep]).then(function (results) {
      var sess = results[1];
      var autoConnect = Promise.resolve(sess);
      if ((!sess || !sess.token || !sess.snapshot || !sess.snapshot.user) && typeof client.ensureSession === 'function') {
        var detected = typeof client.detectAiaAgentIdentity === 'function'
          ? client.detectAiaAgentIdentity()
          : { agentCode: '', companyCode: '' };
        if (detected && detected.agentCode) {
          autoConnect = client.ensureSession({
            agentCode: detected.agentCode,
            companyCode: detected.companyCode || ''
          }).then(function (synced) {
            if (synced && synced.snapshot) uiState.snapshot = synced.snapshot;
            return synced || sess;
          }).catch(function () { return sess; });
        }
      }

      return autoConnect.then(function (activeSess) {
        var tasks = [];
        tasks.push(
          client.getCatalog().then(function (cat) { uiState.catalog = cat; }).catch(function () {})
        );
        if (activeSess && activeSess.token) {
          tasks.push(
            client.refreshMe().then(function (nextSess) {
              if (nextSess && nextSess.snapshot) uiState.snapshot = nextSess.snapshot;
            }).catch(function () {})
          );
          if (uiState.activeTab === 'activities') {
            tasks.push(client.getPointsLedger(20).then(function (r) { uiState.ledger = r.items || []; }).catch(function () {}));
            if (typeof client.getActivities === 'function') {
              tasks.push(client.getActivities().then(function (r) { uiState.activities = r; }).catch(function () {}));
            }
          } else if (uiState.activeTab === 'profile' || uiState.activeTab === 'team' || uiState.activeTab === 'packs' || uiState.activeTab === 'referral') {
            if (typeof client.getMyPacks === 'function') {
              tasks.push(client.getMyPacks().then(function (r) { uiState.packs = r; }).catch(function () {}));
            }
            if (typeof client.getReferralSummary === 'function') {
              tasks.push(client.getReferralSummary().then(function (r) { uiState.referrals = r; }).catch(function () {}));
            }
            if (typeof client.getActivities === 'function') {
              tasks.push(client.getActivities().then(function (r) { uiState.activities = r; }).catch(function () {}));
            }
          }
        }
        var aiClient = getAiClient();
        if (uiState.activeTab === 'strategy' && aiClient && typeof aiClient.fetchStrategyHall === 'function') {
          tasks.push(aiClient.fetchStrategyHall(uiState.strategyHallQuery).then(function (list) {
            uiState.strategyHallList = Array.isArray(list) ? list : [];
          }).catch(function () {}));
        }
        return Promise.all(tasks);
      });
    });
  }

  function renderLoginRequiredHtml() {
    var client = getClient();
    var detected = client ? client.detectAiaAgentIdentity() : { agentCode: '', companyCode: '' };
    var hasAgent = Boolean(detected && detected.agentCode);
    var apiBase = client ? client.getApiBase() : '';
    var st = uiState.loginStatus;
    var stColor = st && st.type === 'error' ? '#dc2626' : (st && st.type === 'success' ? '#059669' : '#475569');
    var readonlyStyle = 'background:#f8fafc;color:#475569;cursor:not-allowed;';
    return [
      '<div class="ws-ac-card">',
      '<div class="ws-ac-card-title">工号同步与云端服务</div>',
      '<p class="ws-ac-muted" style="margin-bottom:10px;">工号已从友邦 NewSIS 登录态自动获取（不可修改），首次同步自动建档并赠送 <b>7 天</b>建议书进阶试用 + <b>3 次</b>免费保单检视额度。</p>',
      '<div class="ws-ac-grid-2">',
      '<div class="ws-ac-field"><label class="ws-ac-label">顾问工号（登录自动获取）</label><input id="wsAcLoginAgentCode" class="ws-ac-input" style="' + readonlyStyle + '" placeholder="未检测到登录工号（请先登录 NewSIS）" value="' + esc(detected.agentCode || '') + '" readonly disabled></div>',
      '<div class="ws-ac-field"><label class="ws-ac-label">分公司代码（登录自动获取）</label><input id="wsAcLoginCompanyCode" class="ws-ac-input" style="' + readonlyStyle + '" placeholder="自动读取" value="' + esc(detected.companyCode || '') + '" readonly disabled></div>',
      '</div>',
      '<div class="ws-ac-grid-2">',
      '<div class="ws-ac-field"><label class="ws-ac-label">邀请人工号（新工号选填，双方各获 1,000 积分）</label><input id="wsAcLoginInviteCode" class="ws-ac-input" placeholder="好友工号（如 CN123456）"></div>',
      '<div class="ws-ac-field"><label class="ws-ac-label">云端服务地址</label><input id="wsAcApiBaseInput" class="ws-ac-input" value="' + esc(apiBase) + '"></div>',
      '</div>',
      '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">',
      '<button type="button" id="wsAcDoLoginBtn" class="ws-ac-btn ws-ac-btn-primary"' + ((uiState.loggingIn || !hasAgent) ? ' disabled' : '') + '>' + (uiState.loggingIn ? '正在连接...' : (hasAgent ? '立即连接并同步工号' : '请先登录 NewSIS')) + '</button>',
      '<span id="wsAcLoginStatus" class="ws-ac-muted" style="color:' + stColor + ';font-weight:600;">' + esc(st ? st.message : (hasAgent ? '' : '未检测到当前登录工号，请先登录友邦 NewSIS')) + '</span>',
      '</div>',
      '</div>'
    ].join('');
  }

  function renderTabSyncPendingHtml(tabId) {
    var client = getClient();
    var detected = client ? client.detectAiaAgentIdentity() : { agentCode: '', companyCode: '' };
    var hasAgent = Boolean(detected && detected.agentCode);
    var tabTitles = {
      subscription: '订阅&付费方案',
      activities: '积分与活动',
      team: '订阅&付费方案',
      packs: '订阅&付费方案',
      referral: '用户信息'
    };
    var tabDescs = {
      subscription: '同步云端工号后，可查看三级权益对比、切换月付/年付订阅、积分兑换会员及购买保单检视补充包。',
      activities: '同步云端工号后，可查看积分活动任务及最近积分流水。',
      team: '同步云端工号后，可查看三级权益对比、切换月付/年付订阅、积分兑换会员及购买保单检视补充包。',
      packs: '同步云端工号后，可购买保单检视补充包与管理团队共享券码。',
      referral: '同步云端工号后，可使用工号作为邀请码并查看累计邀请奖励。'
    };
    var title = tabTitles[tabId] || '用户中心';
    var desc = tabDescs[tabId] || '';
    var st = uiState.loginStatus;
    var stColor = st && st.type === 'error' ? '#dc2626' : (st && st.type === 'success' ? '#059669' : '#475569');
    return [
      '<div class="ws-ac-card">',
      '<div class="ws-ac-card-title"><span>' + esc(title) + '</span><span class="ws-ac-muted">' + (hasAgent ? ('当前登录工号：' + esc(detected.agentCode)) : '未检测到登录工号') + '</span></div>',
      '<p class="ws-ac-muted" style="margin-bottom:12px;">' + esc(desc) + '</p>',
      '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">',
      (hasAgent
        ? '<button type="button" id="wsAcRetrySyncBtn" class="ws-ac-btn ws-ac-btn-primary"' + (uiState.loggingIn ? ' disabled' : '') + '>' + (uiState.loggingIn ? '正在同步...' : '重新同步云端权益') + '</button>'
        : '<span class="ws-ac-muted" style="color:#b45309;font-weight:600;">请先登录友邦 NewSIS，系统将自动读取您的登录工号。</span>'),
      '<span id="wsAcLoginStatus" class="ws-ac-muted" style="color:' + stColor + ';font-weight:600;">' + esc(st ? st.message : '') + '</span>',
      '</div>',
      '</div>'
    ].join('');
  }

  var DEFAULT_LOCAL_BIO = '专注家庭重疾、医疗防线与年金财富传承规划，提供独立客观中立的保单检视咨询';

  function readLocalProfile() {
    var cached = {};
    if (typeof localStorage === 'undefined') return cached;
    try {
      var raw = localStorage.getItem('ws_account_profile_cache');
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') cached = parsed;
      }
    } catch (e) {}
    try {
      var n = localStorage.getItem('poi_agent_name');
      var t = localStorage.getItem('poi_agent_title');
      var c = localStorage.getItem('poi_agent_contact');
      var d = localStorage.getItem('poi_agent_desc');
      var a = localStorage.getItem('poi_agent_avatar');
      var q = localStorage.getItem('poi_agent_qrcode');
      if (n !== null && n !== '') cached.displayName = n;
      if (t !== null) cached.title = t;
      if (c !== null && c !== '') cached.contact = c;
      if (d !== null && d !== '') cached.bio = d;
      if (a) cached.avatarUrl = a;
      if (q) cached.qrcodeUrl = q;
    } catch (e) {}
    return cached;
  }

  function writeLocalProfile(next) {
    if (!next || typeof localStorage === 'undefined') return;
    try {
      var merged = Object.assign({}, readLocalProfile(), next);
      localStorage.setItem('ws_account_profile_cache', JSON.stringify(merged));
      if (next.displayName !== undefined) localStorage.setItem('poi_agent_name', String(next.displayName || '').trim() || '专属保险规划顾问');
      if (next.title !== undefined) localStorage.setItem('poi_agent_title', String(next.title || '').trim());
      if (next.contact !== undefined) localStorage.setItem('poi_agent_contact', String(next.contact || '').trim() || '138-0000-0000');
      if (next.bio !== undefined) localStorage.setItem('poi_agent_desc', String(next.bio || '').trim() || DEFAULT_LOCAL_BIO);
      if (next.avatarUrl !== undefined && next.avatarUrl) localStorage.setItem('poi_agent_avatar', String(next.avatarUrl));
      if (next.qrcodeUrl !== undefined && next.qrcodeUrl) localStorage.setItem('poi_agent_qrcode', String(next.qrcodeUrl));
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && typeof chrome.storage.local.set === 'function') {
        chrome.storage.local.set({ ws_account_profile_cache: merged }, function () {
          try { if (chrome.runtime) void chrome.runtime.lastError; } catch (e2) {}
        });
      }
    } catch (e) {}
  }

  function getMergedProfile(snap) {
    var localProf = readLocalProfile();
    var cloudProf = (snap && snap.profile) || {};
    return {
      displayName: cloudProf.displayName || localProf.displayName || '',
      title: cloudProf.title !== undefined && cloudProf.title !== '' ? cloudProf.title : (localProf.title || ''),
      contact: cloudProf.contact || localProf.contact || '',
      bio: cloudProf.bio || localProf.bio || '',
      avatarUrl: cloudProf.avatarUrl || localProf.avatarUrl || '',
      qrcodeUrl: cloudProf.qrcodeUrl || localProf.qrcodeUrl || ''
    };
  }

  function getSubscriptionStatusText(ent) {
    ent = ent || {};
    if (ent.subscriptionTier === 'pro') {
      return '销冠会员（至 ' + fmtDate(ent.subscriptionExpiresAt) + '）';
    }
    if (ent.subscriptionTier === 'basic') {
      return '精英会员（至 ' + fmtDate(ent.subscriptionExpiresAt) + '）';
    }
    if (ent.trialActive) {
      return '7 天免费试用中（剩余 ' + ent.trialDaysLeft + ' 天）';
    }
    return '试用已到期（未订阅）';
  }

  function resolveMembershipSummary(snap) {
    var ent = (snap && snap.entitlements) || {};
    var now = Date.now();
    var expiresAt = ent.subscriptionExpiresAt ? Number(ent.subscriptionExpiresAt) : 0;
    var tier = ent.subscriptionTier;
    var subValid = (tier === 'pro' || tier === 'basic') && (!expiresAt || expiresAt > now);

    if (subValid && tier === 'pro') {
      var proDays = expiresAt ? Math.max(0, Math.ceil((expiresAt - now) / 86400000)) : 0;
      return {
        tier: 'pro',
        icon: '👑',
        badgeText: '👑 销冠会员',
        planTitle: '销冠会员',
        planClass: 'is-pro',
        tierCardClass: 'is-gold',
        tierPillClass: 'is-champion',
        remainingDays: proDays,
        remainingMain: expiresAt ? ('剩余 ' + proDays + ' 天') : '有效期内',
        remainingSub: expiresAt ? ('有效期至 ' + fmtDate(expiresAt)) : '尊享全量功能与周期检视',
        shortDateSub: expiresAt ? ('至 ' + fmtDate(expiresAt)) : ''
      };
    }
    if (subValid && tier === 'basic') {
      var basicDays = expiresAt ? Math.max(0, Math.ceil((expiresAt - now) / 86400000)) : 0;
      return {
        tier: 'basic',
        icon: '✦',
        badgeText: '✦ 精英会员',
        planTitle: '精英会员',
        planClass: 'is-basic',
        tierCardClass: 'is-emerald',
        tierPillClass: 'is-elite',
        remainingDays: basicDays,
        remainingMain: expiresAt ? ('剩余 ' + basicDays + ' 天') : '有效期内',
        remainingSub: expiresAt ? ('有效期至 ' + fmtDate(expiresAt)) : '建议书进阶测算已激活',
        shortDateSub: expiresAt ? ('至 ' + fmtDate(expiresAt)) : ''
      };
    }
    if (ent.trialActive) {
      var trialDays = Number(ent.trialDaysLeft || 0);
      return {
        tier: 'trial',
        icon: '⏳',
        badgeText: '体验期',
        planTitle: '体验试用',
        planClass: 'is-trial',
        tierCardClass: 'is-slate',
        tierPillClass: 'is-trial',
        remainingDays: trialDays,
        remainingMain: '剩余 ' + trialDays + ' 天',
        remainingSub: '7 天免费试用中',
        shortDateSub: '7 天体验期'
      };
    }
    return {
      tier: 'expired',
      icon: '🔒',
      badgeText: '未订阅',
      planTitle: '未订阅',
      planClass: 'is-expired',
      tierCardClass: 'is-slate',
      tierPillClass: 'is-expired',
      remainingDays: 0,
      remainingMain: '试用已到期',
      remainingSub: '开通精英/销冠会员解锁全部权益',
      shortDateSub: ''
    };
  }

  function getTierRank(tier) {
    if (tier === 'pro') return 3;
    if (tier === 'basic') return 2;
    if (tier === 'trial') return 1;
    return 0;
  }

  function extractHeaderMetrics(snap) {
    if (!snap || !snap.user) return null;
    var mem = resolveMembershipSummary(snap);
    return {
      pointsBalance: Number(snap.user.pointsBalance || 0),
      tier: mem.tier,
      planTitle: mem.planTitle,
      icon: mem.icon,
      remainingDays: Number(mem.remainingDays || 0),
      remainingMain: mem.remainingMain,
      shortDateSub: mem.shortDateSub,
      poiTotal: Number((snap.poiQuota && snap.poiQuota.total) || 0)
    };
  }

  function computeHeaderAnimationPlan(prev, next) {
    if (!prev || !next) return null;
    var pointsPlan = null;
    if (next.pointsBalance !== prev.pointsBalance) {
      var ptsDelta = next.pointsBalance - prev.pointsBalance;
      pointsPlan = {
        from: prev.pointsBalance,
        to: next.pointsBalance,
        delta: ptsDelta,
        direction: ptsDelta > 0 ? 'gain' : 'spend',
        badgeText: (ptsDelta > 0 ? '+' : '') + ptsDelta.toLocaleString() + ' 积分'
      };
    }

    var membershipPlan = null;
    var upgraded = getTierRank(next.tier) > getTierRank(prev.tier) && (next.tier === 'basic' || next.tier === 'pro');
    var fromDays = (prev.tier === 'basic' && next.tier === 'pro') ? 0 : prev.remainingDays;
    var toDays = next.remainingDays;
    var daysDelta = toDays - fromDays;
    if (toDays > 0 && (daysDelta > 0 || upgraded)) {
      var effectiveDelta = daysDelta > 0 ? daysDelta : toDays;
      var badgePrefix = '+';
      if (upgraded) {
        if (next.tier === 'pro') {
          badgePrefix = prev.tier === 'basic' ? '👑 升级销冠 +' : '👑 开通销冠 +';
        } else {
          badgePrefix = '✦ 开通精英 +';
        }
      }
      membershipPlan = {
        fromDays: Math.max(0, fromDays),
        toDays: toDays,
        deltaDays: effectiveDelta,
        upgraded: upgraded,
        tier: next.tier,
        icon: next.icon,
        shortDateSub: next.shortDateSub,
        finalMain: next.remainingMain,
        badgeText: badgePrefix + effectiveDelta + ' 天'
      };
    }

    var poiPlan = null;
    if (next.poiTotal > prev.poiTotal) {
      var poiDelta = next.poiTotal - prev.poiTotal;
      poiPlan = {
        from: prev.poiTotal,
        to: next.poiTotal,
        delta: poiDelta,
        badgeText: '+' + poiDelta + ' 次'
      };
    }

    if (!pointsPlan && !membershipPlan && !poiPlan) return null;
    return {
      points: pointsPlan,
      membership: membershipPlan,
      poi: poiPlan
    };
  }

  function cancelHeaderAnimations() {
    while (uiState.headerAnimFrames.length) {
      var fid = uiState.headerAnimFrames.pop();
      if (typeof cancelAnimationFrame === 'function') {
        try { cancelAnimationFrame(fid); } catch (e) {}
      }
    }
    while (uiState.headerAnimTimers.length) {
      var tid = uiState.headerAnimTimers.pop();
      clearTimeout(tid);
    }
    while (uiState.headerAnimParticles.length) {
      var pNode = uiState.headerAnimParticles.pop();
      if (pNode && pNode.parentNode) {
        try { pNode.parentNode.removeChild(pNode); } catch (e) {}
      }
    }
    uiState.headerAnimActive = false;
    uiState.pendingSilentRerender = false;
  }

  function captureElementRect(el) {
    if (!el || typeof el.getBoundingClientRect !== 'function') return null;
    try {
      var r = el.getBoundingClientRect();
      if (!r || (!r.width && !r.height)) return null;
      return {
        x: r.left + r.width / 2,
        y: r.top + r.height / 2
      };
    } catch (e) {
      return null;
    }
  }

  function prefersReducedMotion() {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    try {
      return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function animateCount(fromVal, toVal, durationMs, onFrame, onDone) {
    if (fromVal === toVal || prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
      onFrame(toVal, true);
      if (typeof onDone === 'function') onDone();
      return;
    }
    var startTs = null;
    var dur = Math.max(120, Number(durationMs || 650));
    function step(ts) {
      var nowTs = typeof ts === 'number' ? ts : Date.now();
      if (startTs === null) startTs = nowTs;
      var elapsed = Math.max(0, nowTs - startTs);
      var t = Math.min(1, elapsed / dur);
      var eased = 1 - Math.pow(1 - t, 3);
      var curVal = Math.round(fromVal + (toVal - fromVal) * eased);
      var isDone = t >= 1;
      onFrame(isDone ? toVal : curVal, isDone);
      if (isDone) {
        if (typeof onDone === 'function') onDone();
        return;
      }
      var nextId = requestAnimationFrame(step);
      uiState.headerAnimFrames.push(nextId);
    }
    var firstId = requestAnimationFrame(step);
    uiState.headerAnimFrames.push(firstId);
  }

  function spawnFlyingParticles(origin, targetEl, glyph, count) {
    if (!origin || !targetEl || typeof document === 'undefined' || !document.body) return;
    if (typeof targetEl.getBoundingClientRect !== 'function' || typeof requestAnimationFrame !== 'function') return;
    if (prefersReducedMotion()) return;
    var targetRect = captureElementRect(targetEl);
    if (!targetRect) return;
    var tx = targetRect.x;
    var ty = Math.max(16, targetRect.y);
    var total = Math.max(1, Number(count || 5));

    for (var i = 0; i < total; i++) {
      (function (idx) {
        var particle = document.createElement('span');
        particle.className = 'ws-ac-fly-particle';
        particle.textContent = glyph || '💎';
        particle.style.opacity = '0';
        document.body.appendChild(particle);
        uiState.headerAnimParticles.push(particle);

        var spread = (idx - (total - 1) / 2) * 26;
        var ctrlX = (origin.x + tx) / 2 + spread * 1.4;
        var ctrlY = Math.min(origin.y, ty) - 42 - Math.abs(spread) * 0.4;
        var delay = idx * 45;
        var flyDur = 440;
        var startTs = null;

        function stepFly(ts) {
          var nowTs = typeof ts === 'number' ? ts : Date.now();
          if (startTs === null) startTs = nowTs;
          var elapsed = nowTs - startTs;
          if (elapsed < delay) {
            var waitId = requestAnimationFrame(stepFly);
            uiState.headerAnimFrames.push(waitId);
            return;
          }
          var t = Math.min(1, (elapsed - delay) / flyDur);
          var inv = 1 - t;
          var x = inv * inv * origin.x + 2 * inv * t * ctrlX + t * t * tx;
          var y = inv * inv * origin.y + 2 * inv * t * ctrlY + t * t * ty;
          var scale = t < 0.25 ? (0.7 + t * 1.6) : (1.1 - t * 0.45);
          var opacity = t < 0.15 ? (t / 0.15) : (t > 0.78 ? Math.max(0, (1 - t) / 0.22) : 1);
          particle.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) translate(-50%,-50%) scale(' + scale.toFixed(2) + ')';
          particle.style.opacity = opacity.toFixed(2);
          if (t < 1) {
            var fid = requestAnimationFrame(stepFly);
            uiState.headerAnimFrames.push(fid);
          } else {
            if (particle.parentNode) {
              try { particle.parentNode.removeChild(particle); } catch (e) {}
            }
          }
        }
        var initId = requestAnimationFrame(stepFly);
        uiState.headerAnimFrames.push(initId);
      })(i);
    }
  }

  function playHeaderAnimations(rootEl, animReq) {
    if (!rootEl || !animReq || !animReq.plan || typeof document === 'undefined') return;
    var plan = animReq.plan;
    var origin = animReq.origin || null;
    uiState.headerAnimActive = true;

    function appendDelta(statEl, text, variantCls, kind) {
      if (!statEl) return;
      var span = document.createElement('span');
      span.className = 'ws-ac-stat-delta ' + variantCls;
      if (typeof span.setAttribute === 'function') span.setAttribute('data-delta-kind', kind);
      span.textContent = text;
      statEl.appendChild(span);
    }

    var spawnedPrimaryParticles = false;

    if (plan.points) {
      var ptsBadge = rootEl.querySelector('#wsAcHeaderPointsBadge');
      var ptsValEl = ptsBadge ? ptsBadge.querySelector('.ws-ac-header-stat-v') : null;
      if (ptsBadge && ptsValEl) {
        if (plan.points.direction === 'gain') {
          if (ptsBadge.classList) ptsBadge.classList.add('is-anim-gain');
          appendDelta(ptsBadge, plan.points.badgeText, 'is-points-gain', 'points');
          spawnFlyingParticles(origin, ptsBadge, '💎', 6);
          spawnedPrimaryParticles = true;
          animateCount(plan.points.from, plan.points.to, 720, function (val) {
            ptsValEl.textContent = Number(val || 0).toLocaleString();
          });
        } else {
          if (ptsBadge.classList) ptsBadge.classList.add('is-anim-spend');
          appendDelta(ptsBadge, plan.points.badgeText, 'is-points-spend', 'points');
          animateCount(plan.points.from, plan.points.to, 520, function (val) {
            ptsValEl.textContent = Number(val || 0).toLocaleString();
          });
        }
      }
    }

    if (plan.membership) {
      var m = plan.membership;
      var planBadge = rootEl.querySelector('#wsAcHeaderPlanBadge');
      var planValEl = planBadge ? planBadge.querySelector('.ws-ac-header-stat-v') : null;
      if (planBadge && planValEl) {
        if (planBadge.classList) {
          planBadge.classList.add(m.upgraded ? 'is-anim-upgrade' : 'is-anim-gain');
        }
        appendDelta(planBadge, m.badgeText, m.tier === 'pro' ? 'is-plan-pro' : 'is-plan-gain', 'membership');
        spawnFlyingParticles(origin, planBadge, m.icon || '👑', 6);
        spawnedPrimaryParticles = true;
        animateCount(m.fromDays, m.toDays, 820, function (val, isDone) {
          var mainText = isDone ? m.finalMain : ('剩余 ' + val + ' 天');
          planValEl.innerHTML = esc(mainText) + (m.shortDateSub ? '<span class="ws-ac-header-stat-unit">' + esc(m.shortDateSub) + '</span>' : '');
        });
      }
    }

    if (plan.poi) {
      var poiBadge = rootEl.querySelector('#wsAcHeaderPoiBadge');
      var poiValEl = poiBadge ? poiBadge.querySelector('.ws-ac-header-stat-v') : null;
      if (poiBadge && poiValEl) {
        if (poiBadge.classList) poiBadge.classList.add('is-anim-gain');
        appendDelta(poiBadge, plan.poi.badgeText, 'is-poi-gain', 'poi');
        if (!spawnedPrimaryParticles) {
          spawnFlyingParticles(origin, poiBadge, '🛡️', 5);
        }
        animateCount(plan.poi.from, plan.poi.to, 650, function (val) {
          poiValEl.innerHTML = Number(val || 0) + '<span class="ws-ac-header-stat-unit">次</span>';
        });
      }
    }

    var cleanupTimer = setTimeout(function () {
      var curRoot = getViewRoot();
      if (curRoot) {
        var badges = curRoot.querySelectorAll('.ws-ac-header-stat');
        for (var i = 0; i < badges.length; i++) {
          var b = badges[i];
          if (b && b.classList) {
            b.classList.remove('is-anim-gain', 'is-anim-upgrade', 'is-anim-spend');
          }
          var deltas = b && b.querySelectorAll ? b.querySelectorAll('.ws-ac-stat-delta') : [];
          for (var j = 0; j < deltas.length; j++) {
            var d = deltas[j];
            if (d && d.parentNode) {
              try { d.parentNode.removeChild(d); } catch (e) {}
            }
          }
        }
      }
      uiState.headerAnimActive = false;
      if (uiState.pendingSilentRerender) {
        uiState.pendingSilentRerender = false;
        if (uiState.open && !shouldDeferBackgroundRerender(getViewRoot())) {
          renderView();
        }
      }
    }, 1650);
    uiState.headerAnimTimers.push(cleanupTimer);
  }

  function renderQuotaSummaryKpis(snap, opts) {
    if (!snap || !snap.user) return '';
    var compact = Boolean(opts && opts.compact);
    var quota = snap.poiQuota || {};
    var checkin = snap.checkin || {};
    var checkedToday = Boolean(checkin.checkedInToday);
    var checkinReward = Number(checkin.rewardPoints || 50);
    var streakDays = Number(checkin.streakDays || 0);
    var streakBonus = Number(checkin.streakBonusPoints || 150);
    var streakCycle = Number(checkin.streakCycleDays || 7);
    var streakPct = Math.min(100, Math.round(((streakDays % streakCycle) || (checkedToday && streakDays > 0 ? streakCycle : 0)) / streakCycle * 100));
    if (checkedToday && streakDays > 0 && streakDays % streakCycle === 0) streakPct = 100;

    var mem = resolveMembershipSummary(snap);
    var tierCardClass = mem.tierCardClass;
    var tierPillClass = mem.tierPillClass;
    var tierBadgeText = mem.badgeText;
    var remainingMain = mem.remainingMain;
    var remainingSub = mem.remainingSub;

    var checkinCornerHtml = checkedToday
      ? '<span id="wsAcCheckinCorner" class="ws-ac-checkin-corner is-done">✓ 已打卡</span>'
      : '<button type="button" id="wsAcGoProposalBtn" class="ws-ac-checkin-corner is-todo" title="前往新建建议书完成今日打卡">未打卡 · 去做建议书 →</button>';

    var checkinBonusPrefix = (checkin.isStreakBonusToday || checkinReward >= 200) ? '🎁 ' : '';
    var checkinPillHtml = checkedToday
      ? ('<span class="ws-ac-checkin-tag is-done">✓ 已完成</span><span>今日生成建议书 +' + checkinReward + ' 积分已入账</span>')
      : ('<span class="ws-ac-checkin-tag is-pending">待完成</span><span>' + checkinBonusPrefix + '今日生成建议书 +' + checkinReward + ' 积分</span>');
    return [
      '<div class="ws-ac-kpi-row' + (compact ? ' is-compact' : '') + '">',
      '<div class="ws-ac-kpi ' + tierCardClass + '">',
      '<div class="ws-ac-kpi-head"><span class="ws-ac-kpi-k">⏱️ 会员与剩余时间</span><span class="ws-ac-tier-pill ' + tierPillClass + '">' + tierBadgeText + '</span></div>',
      '<div class="ws-ac-kpi-v">' + esc(remainingMain) + '</div>',
      '<div class="ws-ac-muted ws-ac-kpi-sub" style="margin-top:5px;">' + esc(remainingSub) + '</div>',
      '</div>',
      '<div class="ws-ac-kpi">',
      '<div class="ws-ac-kpi-head"><span class="ws-ac-kpi-k">💎 当前可用积分</span>' + checkinCornerHtml + '</div>',
      '<div class="ws-ac-kpi-v">' + Number(snap.user.pointsBalance || 0).toLocaleString() + ' <span style="font-size:12px;font-weight:700;color:#64748b;">积分</span></div>',
      '<div class="ws-ac-kpi-sub" style="margin-top:5px;"><span id="wsAcCheckinStatus" class="ws-ac-inline-status ' + (checkedToday ? 'is-done' : 'is-pending') + '">' + checkinPillHtml + '</span>',
      '<div class="ws-ac-streak-bar"><div class="ws-ac-streak-fill" style="width:' + streakPct + '%;"></div></div>',
      '<div class="ws-ac-muted ws-ac-kpi-sub" style="margin-top:3px;font-size:11px;">已连签 ' + streakDays + ' 天 · 满 ' + streakCycle + ' 天额外 +' + streakBonus + ' 积分</div></div>',
      '</div>',
      '<div class="ws-ac-kpi is-emerald">',
      '<div class="ws-ac-kpi-head"><span class="ws-ac-kpi-k">🛡️ 保单检视可用</span></div>',
      '<div class="ws-ac-kpi-v">' + Number(quota.total || 0) + ' <span style="font-size:12px;font-weight:700;color:#64748b;">次</span></div>',
      '<button type="button" id="wsAcDedupInfoBtn" class="ws-ac-dedup-btn" aria-expanded="false">ⓘ 同内容的保单重复检视不重复扣次数</button>',
      '<div id="wsAcDedupNote" class="ws-ac-dedup-note" style="display:none;">基于文件指纹校对验证，不收集保单隐私信息</div>',
      '</div>',
      '<div class="ws-ac-kpi is-slate">',
      '<div class="ws-ac-kpi-head"><span class="ws-ac-kpi-k">📊 检视额度来源</span></div>',
      '<div class="ws-ac-quota-chips">',
      '<div class="ws-ac-quota-chip"><span>会员</span><b>' + Number(quota.subscriptionRemaining || 0) + '</b></div>',
      '<div class="ws-ac-quota-chip"><span>免费</span><b>' + Number(quota.freeRemaining || 0) + '</b></div>',
      '<div class="ws-ac-quota-chip"><span>个人包</span><b>' + Number(quota.ownPacksRemaining || 0) + '</b></div>',
      '<div class="ws-ac-quota-chip"><span>团队包</span><b>' + Number(quota.sharedPacksRemaining || 0) + '</b></div>',
      '</div>',
      '</div>',
      '</div>'
    ].join('');
  }

  function renderProfileTab(snap) {
    var p = getMergedProfile(snap);
    var isConnected = !!(snap && snap.user);
    var avatarSrc = p.avatarUrl || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#fce7f3"/><circle cx="32" cy="25" r="11" fill="#d31145"/><path d="M12 56c3-11 11-16 20-16s17 5 20 16" fill="#d31145"/></svg>');
    var devCount = isConnected && snap.user.activeDeviceCount > 1 ? (' · ' + snap.user.activeDeviceCount + ' 台设备同工号已同步') : '';
    return [
      '<div class="ws-ac-card">',
      '<div class="ws-ac-card-title"><span>用户信息配置（展示于保单检视报告底部与体检卡）</span><span class="ws-ac-muted">' + (isConnected ? ('工号：' + esc(snap.user.agentCode) + esc(devCount)) : '本地持久化模式（登录后可同步云端）') + '</span></div>',
      '<div class="ws-ac-profile-fields">',
      '<div class="ws-ac-field"><label class="ws-ac-label">顾问姓名</label><input id="wsAcProfName" class="ws-ac-input" placeholder="如 王顾问" value="' + esc(p.displayName || '') + '"></div>',
      '<div class="ws-ac-field"><label class="ws-ac-label">Title / 职级头衔</label><input id="wsAcProfTitle" class="ws-ac-input" placeholder="如 资深保险规划顾问 · MDRT" value="' + esc(p.title || '') + '"></div>',
      '<div class="ws-ac-field"><label class="ws-ac-label">联系方式（手机/微信）</label><input id="wsAcProfContact" class="ws-ac-input" placeholder="如 138-0000-0000" value="' + esc(p.contact || '') + '"></div>',
      '</div>',
      '<div class="ws-ac-field"><label class="ws-ac-label">个人说明</label><textarea id="wsAcProfBio" class="ws-ac-textarea" rows="2" placeholder="' + esc(DEFAULT_LOCAL_BIO) + '">' + esc(p.bio || '') + '</textarea></div>',
      '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">',
      '<button type="button" id="wsAcSaveProfileBtn" class="ws-ac-btn ws-ac-btn-primary ws-ac-btn-sm">' + (isConnected ? '保存配置并同步云端' : '保存用户信息配置') + '</button>',
      (uiState.profileStatus ? '<span id="wsAcProfileStatus" class="ws-ac-inline-status is-' + esc(uiState.profileStatus.type || 'info') + '">' + esc(uiState.profileStatus.message || '') + '</span>' : '<span id="wsAcProfileStatus" class="ws-ac-inline-status" style="display:none;"></span>'),
      '</div>',
      '<div class="ws-ac-profile-bottom">',
      '<div class="ws-ac-card" style="background:#f8fafc;padding:10px 12px;display:flex;flex-direction:column;justify-content:center;">',
      '<div class="ws-ac-label" style="margin-bottom:8px;">头像与微信二维码</div>',
      '<div style="display:flex;align-items:center;justify-content:space-around;gap:10px;">',
      '<div style="display:flex;flex-direction:column;align-items:center;gap:5px;">',
      '<img id="wsAcAvatarPreview" src="' + esc(avatarSrc) + '" class="ws-ac-preview-avatar" style="width:46px;height:46px;" alt="头像">',
      '<input type="file" id="wsAcAvatarInput" accept="image/*" style="display:none;">',
      '<button type="button" id="wsAcPickAvatarBtn" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-xs">上传头像</button>',
      '</div>',
      '<div style="display:flex;flex-direction:column;align-items:center;gap:5px;">',
      (p.qrcodeUrl
        ? '<img id="wsAcQrPreview" src="' + esc(p.qrcodeUrl) + '" style="width:46px;height:46px;border-radius:8px;border:1px solid #cbd5e1;object-fit:cover;" alt="二维码">'
        : '<div id="wsAcQrPreview" style="width:46px;height:46px;border-radius:8px;border:1px dashed #cbd5e1;display:flex;align-items:center;justify-content:center;font-size:10.5px;color:#94a3b8;">未上传</div>'),
      '<input type="file" id="wsAcQrInput" accept="image/*" style="display:none;">',
      '<button type="button" id="wsAcPickQrBtn" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-xs">上传二维码</button>',
      '</div>',
      '</div>',
      '</div>',
      '<div style="min-width:0;display:flex;flex-direction:column;">',
      '<div class="ws-ac-label" style="margin-bottom:6px;">保单检视底部展示预览</div>',
      '<div class="ws-ac-preview-footer" style="flex:1;">',
      '<div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">',
      '<img src="' + esc(avatarSrc) + '" class="ws-ac-preview-avatar" style="width:48px;height:48px;" alt="预览头像">',
      '<div style="min-width:0;">',
      '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><strong style="font-size:13.5px;">' + esc(p.displayName || '专属保险规划顾问') + '</strong><span class="ws-ac-preview-title-pill">' + esc(p.title || '资深保险规划顾问') + '</span></div>',
      '<div style="font-size:12px;color:#334155;margin-top:2px;">📱 ' + esc(p.contact || '138-0000-0000') + '</div>',
      '<div style="font-size:11.5px;color:#64748b;margin-top:2px;word-break:break-word;">' + esc(p.bio || DEFAULT_LOCAL_BIO) + '</div>',
      '</div></div>',
      (p.qrcodeUrl ? '<img src="' + esc(p.qrcodeUrl) + '" style="width:50px;height:50px;border-radius:6px;border:1px solid #cbd5e1;flex-shrink:0;" alt="预览二维码">' : ''),
      '</div></div>',
      '</div>',
      '</div>',
      (isConnected ? [
        renderMyInviteCodeCard(snap),
        renderMyReferralsCard(snap),
        renderMyUsingPacksCard(),
        renderClaimShareCodeCard(),
        '<div id="wsAcDeleteAccountCard" class="ws-ac-card" style="border-color:#fecaca;background:#fffafa;">',
        '<div class="ws-ac-card-title"><span style="color:#b91c1c;">账号与数据管理</span><span class="ws-ac-muted">永久删除云端记录</span></div>',
        '<p class="ws-ac-muted" style="margin-bottom:10px;">如需注销账号，可一键永久删除您的云端账号档案、积分流水、订阅记录、共享补充包及关联图片资产，操作不可撤销。</p>',
        '<button type="button" id="wsAcDeleteAccountBtn" class="ws-ac-btn ws-ac-btn-danger ws-ac-btn-sm">删除云端账号与数据</button>',
        '</div>'
      ].join('') : renderLoginRequiredHtml())
    ].join('');
  }

  function renderQuotaOrExpiryBanner(snap) {
    if (!snap || !snap.user) return '';
    var ent = snap.entitlements || {};
    var quota = snap.poiQuota || {};
    var now = Date.now();
    var expiresAt = ent.subscriptionExpiresAt ? Number(ent.subscriptionExpiresAt) : 0;
    var tier = ent.subscriptionTier;
    var subValid = (tier === 'pro' || tier === 'basic') && (!expiresAt || expiresAt > now);
    var daysLeft = (subValid && expiresAt) ? Math.max(0, Math.ceil((expiresAt - now) / 86400000)) : null;
    var trialExpiringSoon = !subValid && ent.trialActive && Number(ent.trialDaysLeft || 0) <= 2;
    var subExpiringSoon = subValid && daysLeft !== null && daysLeft <= 5;
    var subExpired = !subValid && !ent.trialActive;
    var quotaZero = Number(quota.total || 0) <= 0;

    if (!quotaZero && !subExpiringSoon && !trialExpiringSoon && !subExpired) return '';

    var msgs = [];
    if (quotaZero) {
      msgs.push('当前保单检视可用次数为 0，可购买/兑换检视补充包或参与积分活动');
    }
    if (subExpiringSoon) {
      msgs.push('您的会员剩余 ' + daysLeft + ' 天即将到期，请及时续费或使用积分兑换');
    } else if (trialExpiringSoon) {
      msgs.push('您的 7 天免费体验仅剩 ' + Number(ent.trialDaysLeft || 0) + ' 天，开通会员或参与积分活动可继续使用全部进阶权益');
    } else if (subExpired) {
      msgs.push('您的会员或免费试用已到期，开通精英/销冠会员可立即恢复「仅看收藏」与建议书进阶分析能力');
    }

    var isDanger = quotaZero || subExpired;
    return [
      '<div id="wsAcQuotaExpiryBanner" class="ws-ac-alert-banner' + (isDanger ? ' is-danger' : '') + '">',
      '<span>⚠️ ' + esc(msgs.join('；')) + '</span>',
      '<div class="ws-ac-alert-actions">',
      (quotaZero ? '<button type="button" class="ws-ac-btn ws-ac-btn-primary ws-ac-btn-xs ws-ac-switch-tab" data-target-tab="subscription">兑换/购买补充包</button>' : ''),
      ((subExpiringSoon || trialExpiringSoon || subExpired) ? '<button type="button" class="ws-ac-btn ws-ac-btn-gold ws-ac-btn-xs ws-ac-switch-tab" data-target-tab="subscription">去续费/兑换会员</button>' : ''),
      '</div>',
      '</div>'
    ].join('');
  }

  function renderActivitiesCard(groupFilter, snap) {
    var data = uiState.activities;
    var allTasks = (data && Array.isArray(data.tasks) ? data.tasks : []);
    var activeGroup = groupFilter ? groupFilter : (uiState.activityGroup || 'all');

    var ACTIVITY_GROUP_META = [
      { id: 'all', label: '全部' },
      { id: 'onboarding', label: '新手成长' },
      { id: 'weekly', label: '每周任务' },
      { id: 'growth', label: '日常进阶' },
      { id: 'ai', label: 'AI 与共创' },
      { id: 'referral', label: '邀请里程碑' }
    ];

    var rawTasks = allTasks.filter(function (t) {
      if (groupFilter) return t.group === groupFilter;
      return activeGroup === 'all' || t.group === activeGroup;
    });

    // 非团队过滤时，将“今日建议书任务”融入活动中心
    var items = rawTasks.map(function (t) {
      return { kind: 'activity', task: t };
    });
    if (!groupFilter && (activeGroup === 'all' || activeGroup === 'weekly') && snap && snap.user) {
      var checkin = snap.checkin || {};
      var checkedToday = Boolean(checkin.checkedInToday);
      var checkinReward = Number(checkin.rewardPoints || 50);
      var streakDays = Number(checkin.streakDays || 0);
      var streakBonus = Number(checkin.streakBonusPoints || 150);
      var streakCycle = Number(checkin.streakCycleDays || 7);
      var streakPct = Math.min(100, Math.round(((streakDays % streakCycle) || (checkedToday && streakDays > 0 ? streakCycle : 0)) / streakCycle * 100));
      if (checkedToday && streakDays > 0 && streakDays % streakCycle === 0) streakPct = 100;
      items.unshift({
        kind: 'proposal_daily',
        claimed: checkedToday,
        claimable: !checkedToday,
        rewardPoints: checkinReward,
        streakDays: streakDays,
        streakBonus: streakBonus,
        streakCycle: streakCycle,
        streakPct: streakPct
      });
    }

    if (!allTasks.length && !items.length) return '';

    // 排序：可领取/待完成排前面，进行中排中间，已领取排在后面
    function itemRank(entry) {
      if (entry.kind === 'proposal_daily') {
        return entry.claimed ? 2 : 0;
      }
      var t = entry.task;
      if (t.claimed) return 2;
      if (t.claimable) return 0;
      return 1;
    }
    items.sort(function (a, b) { return itemRank(a) - itemRank(b); });

    var filtersHtml = '';
    if (!groupFilter && allTasks.length > 0) {
      var pillsHtml = ACTIVITY_GROUP_META.map(function (g) {
        var countClaimable = allTasks.filter(function (t) {
          return t.claimable && (g.id === 'all' || t.group === g.id);
        }).length;
        var hasGroupItems = g.id === 'all' || allTasks.some(function (t) { return t.group === g.id; });
        if (!hasGroupItems) return '';
        var isAct = activeGroup === g.id;
        return '<button type="button" class="ws-ac-act-pill' + (isAct ? ' active' : '') + '" data-act-group="' + g.id + '">' +
          esc(g.label) +
          (countClaimable > 0 ? '<span class="ws-ac-act-pill-dot">' + countClaimable + '</span>' : '') +
          '</button>';
      }).join('');
      filtersHtml = '<div class="ws-ac-act-filters">' + pillsHtml + '</div>';
    }

    var rowsHtml = items.map(function (entry) {
      if (entry.kind === 'proposal_daily') {
        var btnHtml = entry.claimed
          ? '<span class="ws-ac-inline-status is-done">✓ 今日已完成</span>'
          : '<span class="ws-ac-inline-status is-pending">待完成</span>';
        return [
          '<div id="wsAcDailyProposalTask" class="ws-ac-sku ' + (entry.claimed ? 'is-promo-slate' : 'is-promo-amber') + '" style="flex-direction:row;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;">',
          '<div style="min-width:0;flex:1;">',
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><strong style="font-size:13px;">今日生成建议书任务</strong><span class="ws-ac-promo-badge">+' + entry.rewardPoints + ' 积分</span></div>',
          '<div class="ws-ac-muted" style="font-size:11.5px;margin-top:2px;">生成任意一份计划书即可自动到账 · 已连签 ' + entry.streakDays + ' 天 · 满 ' + entry.streakCycle + ' 天额外 +' + entry.streakBonus + ' 积分</div>',
          '<div class="ws-ac-streak-bar" style="margin-top:5px;max-width:260px;"><div class="ws-ac-streak-fill" style="width:' + entry.streakPct + '%;"></div></div>',
          '</div>',
          '<div style="flex-shrink:0;">' + btnHtml + '</div>',
          '</div>'
        ].join('');
      }
      var t = entry.task;
      var rewardBadgeText = t.rewardBadge
        ? String(t.rewardBadge)
        : t.rewardLabel
          ? ('赠 ' + String(t.rewardLabel))
          : ('+' + Number(t.points || 0).toLocaleString() + ' 积分');
      var targetNum = Math.max(1, Number(t.target || 1));
      var progNum = Math.min(targetNum, Math.max(0, Number(t.progress || 0)));
      var progPct = Math.round((progNum / targetNum) * 100);
      var progHtml = (!t.claimed && targetNum > 1)
        ? '<div class="ws-ac-act-prog"><div class="ws-ac-act-prog-fill' + (t.claimable ? ' is-done' : '') + '" style="width:' + progPct + '%;"></div></div>'
        : '';
      var tBtnHtml = '';
      if (t.claimed) {
        tBtnHtml = '<button type="button" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-xs" disabled>已领取</button>';
      } else if (t.claimable) {
        var claimBtnLabel = (t.rewardLabel || Number(t.points || 0) <= 0)
          ? '领取奖励'
          : ('领取 +' + Number(t.points || 0).toLocaleString());
        tBtnHtml = '<button type="button" class="ws-ac-btn ws-ac-btn-green ws-ac-btn-xs ws-ac-claim-activity" data-task="' + esc(t.code) + '">' + esc(claimBtnLabel) + '</button>';
      } else {
        tBtnHtml = '<button type="button" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-xs" disabled>进行中 ' + progNum + '/' + targetNum + '</button>';
      }
      return [
        '<div class="ws-ac-sku ' + (t.claimable ? 'is-promo-emerald' : 'is-promo-slate') + '" style="flex-direction:row;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;">',
        '<div style="min-width:0;flex:1;">',
        '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><strong style="font-size:13px;">' + esc(t.title) + '</strong><span class="ws-ac-promo-badge">' + esc(rewardBadgeText) + '</span></div>',
        '<div class="ws-ac-muted" style="font-size:11.5px;margin-top:2px;">' + esc(t.description) + '</div>',
        progHtml,
        '</div>',
        '<div style="flex-shrink:0;">' + tBtnHtml + '</div>',
        '</div>'
      ].join('');
    }).join('');

    var titleText = groupFilter === 'referral' ? '邀请里程碑奖励' : '积分活动中心';
    var claimablePoints = Number((data && data.totalClaimablePoints) || 0);
    var subText = data && Number(data.claimableCount || 0) > 0
      ? ('有 ' + data.claimableCount + ' 项奖励可领取' + (claimablePoints > 0 ? ('（+' + claimablePoints.toLocaleString() + ' 积分）') : ''))
      : '完成日常任务或邀请同事即可领积分与会员奖励';

    return [
      '<div id="wsAcActivitiesBlock" class="ws-ac-card">',
      '<div class="ws-ac-card-title"><span>🎯 ' + titleText + '</span><span class="ws-ac-muted">' + subText + '</span></div>',
      filtersHtml,
      '<div class="ws-ac-grid-2">' + (rowsHtml || '<div class="ws-ac-muted" style="padding:12px 0;">当前分类暂无活动</div>') + '</div>',
      '</div>'
    ].join('');
  }

  function getPromoThemeClass(item, idx, kind) {
    var code = String(item && item.code || '').toLowerCase();
    var badge = String(item && item.badge || '');
    if (code === 'pack_100' || code === 'recharge_300' || badge.indexOf('5,000') !== -1 || badge.indexOf('团队') !== -1) return 'is-promo-violet';
    if (code === 'recharge_100' || badge.indexOf('1,500') !== -1 || badge.indexOf('热') !== -1) return 'is-promo-rose';
    if (code === 'pack_30' || badge.indexOf('¥20') !== -1 || badge.indexOf('超值') !== -1) return 'is-promo-amber';
    if (code === 'recharge_50' || badge.indexOf('多赠 500') !== -1 || badge.indexOf('多赠') !== -1) return 'is-promo-emerald';
    if (!badge && idx === 0) return 'is-promo-slate';
    var palette = kind === 'pack'
      ? ['is-promo-slate', 'is-promo-amber', 'is-promo-violet']
      : ['is-promo-slate', 'is-promo-emerald', 'is-promo-rose', 'is-promo-violet'];
    return palette[idx % palette.length];
  }

  function renderPointsRedeemBtn(userPoints, pointsPrice, sizeCls, roleCls, extraAttr, label, itemName) {
    var price = Math.max(0, Number(pointsPrice || 0));
    var affordable = userPoints >= price;
    var colorCls = affordable ? 'ws-ac-btn-green' : 'ws-ac-btn-disabled';
    var disabledAttr = affordable ? '' : (' disabled title="积分不足，还差 ' + Math.max(0, price - userPoints).toLocaleString() + ' 积分"');
    return '<button type="button" class="ws-ac-btn ' + colorCls + ' ' + sizeCls + ' ' + roleCls + '" ' + extraAttr + ' data-name="' + esc(itemName) + '" data-points="' + price + '"' + disabledAttr + '>' + label + '</button>';
  }

  function renderPointsOnlyStrip(items, userPoints) {
    if (!items || !items.length) return '';
    return [
      '<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;">',
      items.map(function (item) {
        var isSubItem = item.category === 'subscription';
        var roleCls = isSubItem ? 'ws-ac-buy-sub' : 'ws-ac-buy-pack';
        var btnAttr = isSubItem ? ('data-plan="' + esc(item.code) + '"') : ('data-pack="' + esc(item.code) + '"');
        return [
          '<div class="ws-ac-sku is-promo-emerald" style="flex-direction:row;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;">',
          '<div style="min-width:0;">',
          '<div class="ws-ac-sku-head"><span class="ws-ac-sku-name">💎 ' + esc(item.name) + '</span>' + (item.badge ? '<span class="ws-ac-promo-badge">' + esc(item.badge) + '</span>' : '') + '</div>',
          '<div class="ws-ac-muted" style="font-size:11.5px;">' + esc(item.description) + '</div>',
          '</div>',
          '<div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">',
          '<strong style="font-size:13px;color:#047857;">' + Number(item.pointsPrice || 0).toLocaleString() + ' 积分</strong>',
          renderPointsRedeemBtn(userPoints, item.pointsPrice, 'ws-ac-btn-xs', roleCls, btnAttr, '积分兑换', item.name),
          '</div>',
          '</div>'
        ].join('');
      }).join(''),
      '</div>'
    ].join('');
  }

  function renderWechatOrderQrBox() {
    var client = getClient();
    var order = uiState.activeWechatOrder;
    if (!order || !order.codeUrl) return '';
    var svg = client ? client.renderQrSvg(order.codeUrl, 168) : '';
    var orderSummary = Number(order.points || 0) > 0
      ? ('订单号：' + esc(order.outTradeNo) + ' · 金额：¥' + (order.amountFen / 100).toFixed(2) + ' · 到账：' + order.points.toLocaleString() + ' 积分')
      : ('订单号：' + esc(order.outTradeNo) + ' · 商品：' + esc(order.packageName || order.packageId) + ' · 金额：¥' + (order.amountFen / 100).toFixed(2));
    return [
      '<div id="wsAcWechatQrBox" class="ws-ac-qr-box" style="margin-bottom:12px;">',
      '<div style="font-weight:800;font-size:14px;">' + (order.mode === 'wechat_v3' ? '请使用微信扫一扫支付' : '本地沙箱调试模式（未配置微信商户密钥）') + '</div>',
      '<div>' + svg + '</div>',
      '<div class="ws-ac-muted">' + orderSummary + '</div>',
      '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">',
      (order.mode === 'sandbox' ? '<button type="button" id="wsAcSandboxPayBtn" class="ws-ac-btn ws-ac-btn-green ws-ac-btn-sm">沙箱模拟支付成功</button>' : ''),
      '<button type="button" id="wsAcRefreshOrderBtn" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-sm">检查到账状态</button>',
      '</div>',
      '</div>'
    ].join('');
  }

  function renderTierComparisonCard(snap) {
    var ent = (snap && snap.entitlements) || {};
    var now = Date.now();
    var expiresAt = ent.subscriptionExpiresAt ? Number(ent.subscriptionExpiresAt) : 0;
    var tier = ent.subscriptionTier;
    var subValid = (tier === 'pro' || tier === 'basic') && (!expiresAt || expiresAt > now);
    var currentTierKey = (subValid && tier === 'pro')
      ? 'champion'
      : ((subValid && tier === 'basic') ? 'elite' : 'free');
    var nextTierKey = currentTierKey === 'free'
      ? 'elite'
      : (currentTierKey === 'elite' ? 'champion' : null);

    var currentTierLabel = currentTierKey === 'champion'
      ? '当前：销冠会员'
      : (currentTierKey === 'elite'
        ? '当前：精英会员'
        : (ent.trialActive ? '当前：7 天免费体验中' : '当前：普通用户'));

    var CHECK_SVG = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.2L6.5 11.2L12.5 4.8" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var CROSS_SVG = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4.8 4.8L11.2 11.2M11.2 4.8L4.8 11.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    var CROWN_SVG = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2.5 12L1.5 5L5.2 7.6L8 3.5L10.8 7.6L14.5 5L13.5 12H2.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';

    function makeYes(text) {
      var badge = '<span class="ws-ac-compare-icon-badge is-yes">' + CHECK_SVG + '</span>';
      if (!text) return '<span class="ws-ac-compare-yes">' + badge + '</span>';
      return '<span class="ws-ac-compare-yes ws-ac-compare-pill is-yes">' + badge + '<span>' + esc(text) + '</span></span>';
    }

    function makeNo(text) {
      var badge = '<span class="ws-ac-compare-icon-badge is-no">' + CROSS_SVG + '</span>';
      if (!text) return '<span class="ws-ac-compare-no">' + badge + '</span>';
      return '<span class="ws-ac-compare-no ws-ac-compare-pill is-no">' + badge + '<span>' + esc(text) + '</span></span>';
    }

    function makeMuted(text) {
      return '<span class="ws-ac-compare-no ws-ac-compare-pill is-muted">' + esc(text) + '</span>';
    }

    var rows = [
      {
        label: '自动登录、静态资源加速、现代主题与创建流程优化',
        free: makeYes('免费'),
        elite: makeYes(''),
        champion: makeYes(''),
        upgradeFrom: null
      },
      {
        label: '顾问个人名片配置与每日建议书打卡积分',
        free: makeYes('免费'),
        elite: makeYes(''),
        champion: makeYes(''),
        upgradeFrom: null
      },
      {
        label: '产品直通车 / 选主险「★ 仅看收藏」与常用产品收藏',
        free: makeNo('仅限会员'),
        elite: makeYes('解锁'),
        champion: makeYes('解锁'),
        upgradeFrom: 'free'
      },
      {
        label: '建议书表内注入 IRR（内部收益率）与单利列',
        free: makeNo('仅限会员'),
        elite: makeYes('解锁'),
        champion: makeYes('解锁'),
        upgradeFrom: 'free'
      },
      {
        label: '利益分析套件（KPI 卡片、收益走势图表、红利实现率模拟）',
        free: makeNo('仅限会员'),
        elite: makeYes('解锁'),
        champion: makeYes('解锁'),
        upgradeFrom: 'free'
      },
      {
        label: '利益表行列筛选、增强 Excel / 图表 JPG 导出',
        free: makeNo('仅限会员'),
        elite: makeYes('解锁'),
        champion: makeYes('解锁'),
        upgradeFrom: 'free'
      },
      {
        label: '保单检视与缺口分析月度赠送额度',
        free: makeMuted('新用户送 3 次'),
        elite: makeMuted('按次另购/兑换'),
        champion: '<span class="ws-ac-compare-crown-wrap"><span class="ws-ac-compare-yes ws-ac-compare-pill is-crown">' + CROWN_SVG + '<span>12次/月</span></span><span class="ws-ac-compare-subnote">年付 20次/月</span></span>',
        upgradeFrom: 'elite'
      },
      {
        label: '团队共享补充包（券码共享）与积分团队赠与',
        free: makeYes('支持'),
        elite: makeYes('支持'),
        champion: makeYes('支持'),
        upgradeFrom: null
      }
    ];

    function buildColClass(colKey, baseCls, row) {
      var cls = [];
      if (baseCls) cls.push(baseCls);
      if (currentTierKey === colKey) cls.push('is-current-col');
      if (nextTierKey === colKey) {
        cls.push('is-next-tier-col');
        if (row && row.upgradeFrom === currentTierKey) {
          cls.push('is-upgrade-cell');
        }
      }
      return cls.join(' ');
    }

    function buildHeadTag(colKey) {
      if (currentTierKey === colKey) return '<span class="ws-ac-compare-col-tag is-current">当前</span>';
      if (nextTierKey === colKey) return '<span class="ws-ac-compare-col-tag is-upgrade">升级推荐</span>';
      return '';
    }

    var rowsHtml = rows.map(function (r) {
      var freeCls = buildColClass('free', '', r);
      var eliteCls = buildColClass('elite', 'is-col-elite', r);
      var champCls = buildColClass('champion', 'is-col-champion', r);
      return '<tr><td>' + r.label + '</td>' +
        '<td' + (freeCls ? ' class="' + freeCls + '"' : '') + '>' + r.free + '</td>' +
        '<td class="' + eliteCls + '">' + r.elite + '</td>' +
        '<td class="' + champCls + '">' + r.champion + '</td></tr>';
    }).join('');

    var thFreeCls = buildColClass('free', '', null);
    var thEliteCls = buildColClass('elite', 'is-col-elite', null);
    var thChampCls = buildColClass('champion', 'is-col-champion', null);

    return [
      '<div id="wsAcTierComparisonBlock" class="ws-ac-card">',
      '<div class="ws-ac-card-title"><span>📋 普通 / 精英 / 销冠 三级权益对比</span><span class="ws-ac-preview-title-pill">' + esc(currentTierLabel) + '</span></div>',
      '<div class="ws-ac-compare-wrap">',
      '<table class="ws-ac-compare-table">',
      '<thead><tr><th>核心功能与权益</th>' +
      '<th' + (thFreeCls ? ' class="' + thFreeCls + '"' : '') + '><div class="ws-ac-compare-tier-title">普通用户' + buildHeadTag('free') + '</div><div class="ws-ac-compare-tier-price">免费 / 试用到期</div></th>' +
      '<th class="' + thEliteCls + '"><div class="ws-ac-compare-tier-title">✦ 精英会员' + buildHeadTag('elite') + '</div><div class="ws-ac-compare-tier-price">¥29/月 · ¥249/年</div></th>' +
      '<th class="' + thChampCls + '"><div class="ws-ac-compare-tier-title">👑 销冠会员' + buildHeadTag('champion') + '</div><div class="ws-ac-compare-tier-price">¥59/月 · ¥498/年</div></th>' +
      '</tr></thead>',
      '<tbody>' + rowsHtml + '</tbody>',
      '</table>',
      '</div>',
      '</div>'
    ].join('');
  }

  function isAppleIapMode() {
    var client = getClient();
    return Boolean(client && typeof client.isAppleIAPAvailable === 'function' && client.isAppleIAPAvailable());
  }

  function renderSubscriptionTab(snap) {
    var useIap = isAppleIapMode();
    var payPrefix = useIap ? 'App 内购 ¥' : '微信直付 ¥';
    var catItems = (uiState.catalog && uiState.catalog.items) || [];
    var allSubs = catItems.filter(function (i) { return i.category === 'subscription'; });
    var directSubs = allSubs.filter(function (plan) { return Number(plan.amountFen || 0) > 0; });
    var pointsOnlySubs = allSubs.filter(function (plan) { return Number(plan.amountFen || 0) <= 0; });
    var cycle = uiState.billingCycle === 'yearly' ? 'yearly' : 'monthly';
    var subs = directSubs.filter(function (plan) {
      var code = String(plan.code || '').toLowerCase();
      var days = Number(plan.durationDays || 0);
      if (cycle === 'yearly') return code.indexOf('yearly') !== -1 || days >= 300;
      return code.indexOf('monthly') !== -1 || (days > 0 && days <= 35);
    });
    if (subs.length === 0) subs = directSubs;

    var userPoints = Number((snap && snap.user && snap.user.pointsBalance) || 0);
    var curTier = String((snap && snap.entitlements && snap.entitlements.subscriptionTier) || '');
    var canFetchUpgrade = !useIap && curTier === 'basic';
    if (canFetchUpgrade) {
      var client = getClient();
      if (client && typeof client.getUpgradeQuote === 'function') {
        subs.forEach(function (plan) {
          if (plan.tier !== 'pro') return;
          var key = String(plan.code || '');
          if (!key || uiState.upgradeQuotes[key] !== undefined || uiState.upgradeQuotesLoading[key]) return;
          uiState.upgradeQuotesLoading[key] = true;
          client.getUpgradeQuote(key).then(function (quote) {
            uiState.upgradeQuotesLoading[key] = false;
            uiState.upgradeQuotes[key] = quote || null;
            if (uiState.open && uiState.activeTab === 'subscription') {
              if (!uiState.headerAnimActive) renderView();
              else uiState.pendingSilentRerender = true;
            }
          }).catch(function () {
            uiState.upgradeQuotesLoading[key] = false;
            uiState.upgradeQuotes[key] = null;
          });
        });
      }
    }

    var plansHtml = subs.map(function (plan) {
      var isChampion = plan.tier === 'pro';
      var cycleUnit = cycle === 'yearly' ? '/年' : '/月';
      var directFen = Number(plan.amountFen || 0);
      var quote = canFetchUpgrade && isChampion ? (uiState.upgradeQuotes[String(plan.code || '')] || null) : null;
      var hasCashUpgrade = Boolean(quote && quote.isCashUpgrade && Number(quote.discountFen || 0) > 0);
      var hasPointsUpgrade = Boolean(quote && quote.isPointsUpgrade && Number(quote.discountPoints || 0) > 0);
      var displayDirectFen = hasCashUpgrade ? Number(quote.finalAmountFen) : directFen;
      var directYuan = (displayDirectFen / 100).toFixed(displayDirectFen % 100 === 0 ? 0 : 2);
      var origYuan = (directFen / 100).toFixed(0);
      var discountYuan = hasCashUpgrade ? (Number(quote.discountFen) / 100).toFixed(Number(quote.discountFen) % 100 === 0 ? 0 : 2) : '0';
      var pointsPrice = hasPointsUpgrade ? Number(quote.finalPointsPrice) : Number(plan.pointsPrice || 0);
      var pointsWorthYuan = Math.round(Number(plan.pointsPrice || 0) / 100);
      var saveYuan = pointsWorthYuan - Number(origYuan);
      var planCardCls = 'ws-ac-plan ' + (isChampion ? 'is-champion is-featured' : 'is-elite');
      var tierPillHtml = '<span class="ws-ac-tier-pill ' + (isChampion ? 'is-champion' : 'is-elite') + '">' + (isChampion ? '👑 销冠会员' : '✦ 精英会员') + '</span>';
      var priceColor = isChampion ? '#b45309' : '#047857';
      var directBtnLabel = hasCashUpgrade ? ('补差价升级 ¥' + directYuan) : (payPrefix + directYuan);
      var priceLineHtml = hasCashUpgrade
        ? '<div><span style="font-size:17px;font-weight:900;color:' + priceColor + ';">¥' + directYuan + '</span><span class="ws-ac-muted" style="text-decoration:line-through;margin-left:5px;font-size:12px;">¥' + origYuan + cycleUnit + '</span><span style="margin-left:6px;font-size:11px;font-weight:700;color:#047857;">已抵扣剩余' + Number(quote.remainingDays || 0) + '天 ¥' + discountYuan + '</span></div>'
        : '<div><span style="font-size:17px;font-weight:900;color:' + priceColor + ';">¥' + directYuan + '</span><span class="ws-ac-muted">' + cycleUnit + '</span>' + (saveYuan > 0 ? '<span style="margin-left:6px;font-size:11px;font-weight:700;color:' + priceColor + ';">直付省 ¥' + saveYuan + '</span>' : '') + '</div>';
      var pointsLineHtml = hasPointsUpgrade
        ? '<div class="ws-ac-muted" style="font-size:11.5px;">或 ' + pointsPrice.toLocaleString() + ' 积分补差价（已抵扣 ' + Number(quote.discountPoints || 0).toLocaleString() + ' 积分）</div>'
        : '<div class="ws-ac-muted" style="font-size:11.5px;">或 ' + pointsPrice.toLocaleString() + ' 积分兑换</div>';
      return [
        '<div class="' + planCardCls + '">',
        '<div>',
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">',
        '<div style="display:flex;align-items:center;gap:6px;">' + tierPillHtml + '<strong style="font-size:14px;">' + esc(plan.name) + '</strong></div>',
        (plan.badge ? '<span class="ws-ac-preview-title-pill">' + esc(plan.badge) + '</span>' : ''),
        '</div>',
        '<p class="ws-ac-muted" style="margin:6px 0;">' + esc(plan.description) + '</p>',
        '</div>',
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;flex-wrap:wrap;">',
        '<div>',
        priceLineHtml,
        pointsLineHtml,
        '</div>',
        '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">',
        '<button type="button" class="ws-ac-btn ws-ac-btn-gold ws-ac-btn-sm ws-ac-direct-pay" data-pkg="' + esc(plan.code) + '">' + directBtnLabel + '</button>',
        renderPointsRedeemBtn(userPoints, pointsPrice, 'ws-ac-btn-sm', 'ws-ac-buy-sub', 'data-plan="' + esc(plan.code) + '"', hasPointsUpgrade ? '补差价兑换' : '积分开通', plan.name),
        '</div>',
        '</div>',
        '</div>'
      ].join('');
    }).join('');

    var teamNoticeHtml = [
      '<div id="wsAcTeamNotice" class="ws-ac-team-notice">',
      '<span style="font-size:18px;line-height:1.2;">🤝</span>',
      '<div><strong>团队协作权益说明：</strong><br>1. <b>积分支持团队赠与：</b>团队伙伴间可通过积分互助，用于兑换会员体验或单次检视券。<br>2. <b>补充包支持团队共享：</b>购买保单检视补充包后可生成共享券码，团队成员登记券码即可共享检视额度，主管可随时查看用量或开关共享。</div>',
      '</div>'
    ].join('');

    var iapComplianceHtml = useIap ? [
      '<div id="wsAcAppleComplianceCard" class="ws-ac-card" style="background:#f8fafc;">',
      '<div class="ws-ac-card-title"><span>订阅服务说明与法律条款</span><span class="ws-ac-muted">Apple App Store</span></div>',
      '<p class="ws-ac-muted" style="line-height:1.6;margin-bottom:8px;">确认购买后，费用将从您的 Apple ID 账户扣除。订阅将按所选周期（月付或年付）自动续订，除非您在当前订阅期结束前至少 24 小时在系统「设置」&gt;「Apple ID」&gt;「订阅」中关闭自动续订。</p>',
      '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;font-size:12.5px;font-weight:600;">',
      '<a href="https://wonder-sis.defu.wang/privacy" target="_blank" rel="noopener noreferrer" style="color:#0284c7;text-decoration:underline;">隐私政策（Privacy Policy）</a>',
      '<a href="https://wonder-sis.defu.wang/terms" target="_blank" rel="noopener noreferrer" style="color:#0284c7;text-decoration:underline;">服务条款与自动续订协议（Terms of Use）</a>',
      '</div>',
      '</div>'
    ].join('') : '';

    return [
      renderQuotaOrExpiryBanner(snap),
      renderWechatOrderQrBox(),
      '<div id="wsAcSubscriptionBlock" class="ws-ac-card">',
      '<div class="ws-ac-card-title">',
      '<span>订阅方案</span>',
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">',
      (useIap ? '<button type="button" id="wsAcRestoreIapBtn" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-xs">恢复购买</button>' : ''),
      '<div class="ws-ac-cycle-switch" role="group" aria-label="订阅计费周期">',
      '<button type="button" class="ws-ac-cycle-btn' + (cycle === 'monthly' ? ' active' : '') + '" data-cycle="monthly">按月付费</button>',
      '<button type="button" class="ws-ac-cycle-btn' + (cycle === 'yearly' ? ' active' : '') + '" data-cycle="yearly">按年付费 <span class="ws-ac-cycle-save">省28%</span></button>',
      '</div>',
      '</div>',
      '</div>',
      '<div class="ws-ac-grid-2">' + plansHtml + '</div>',
      renderPointsOnlyStrip(pointsOnlySubs, userPoints),
      '</div>',
      renderTierComparisonCard(snap),
      teamNoticeHtml,
      renderTeamPacksCatalogBlock(snap),
      iapComplianceHtml
    ].join('');
  }

  function renderLedgerCardInnerHtml() {
    var ledgerRows = (uiState.ledger || []).map(function (row) {
      var deltaStr = row.delta > 0 ? ('<span style="color:#059669;font-weight:700;">+' + row.delta + '</span>') : ('<span style="color:#dc2626;font-weight:700;">' + row.delta + '</span>');
      return '<tr><td>' + esc(fmtDateTime(row.createdAt)) + '</td><td>' + esc(row.remark || row.bizType) + '</td><td>' + deltaStr + '</td><td>' + row.balanceAfter.toLocaleString() + '</td></tr>';
    }).join('');
    return [
      '<div class="ws-ac-card-title">最近积分流水</div>',
      (ledgerRows
        ? '<table class="ws-ac-table"><thead><tr><th>时间</th><th>事项</th><th>变动</th><th>结余</th></tr></thead><tbody>' + ledgerRows + '</tbody></table>'
        : '<div class="ws-ac-muted">暂无积分变动记录</div>')
    ].join('');
  }

  function updateLedgerSectionInPlace() {
    var rootEl = getViewRoot();
    if (!rootEl) return;
    var ledgerCard = rootEl.querySelector('#wsAcLedgerCard');
    if (ledgerCard) {
      ledgerCard.innerHTML = renderLedgerCardInnerHtml();
    }
  }

  function renderActivitiesTab(snap) {
    return [
      renderActivitiesCard(null, snap),
      renderQuotaOrExpiryBanner(snap),
      '<div id="wsAcLedgerCard" class="ws-ac-card">',
      renderLedgerCardInnerHtml(),
      '</div>'
    ].join('');
  }

  function renderTeamPacksCatalogBlock(snap) {
    var useIap = isAppleIapMode();
    var payPrefix = useIap ? 'App 内购 ¥' : '微信直付 ¥';
    var catItems = (uiState.catalog && uiState.catalog.items) || [];
    var packDefs = catItems.filter(function (i) { return i.category === 'pack'; });
    var directPacks = packDefs.filter(function (pk) { return Number(pk.amountFen || 0) > 0; });
    var pointsOnlyPacks = packDefs.filter(function (pk) { return Number(pk.amountFen || 0) <= 0; });
    var userPoints = Number((snap && snap.user && snap.user.pointsBalance) || 0);

    var packDirectHtml = directPacks.map(function (pk, idx) {
      var promoClass = getPromoThemeClass(pk, idx, 'pack');
      var directFen = Number(pk.amountFen || 0);
      var directYuan = (directFen / 100).toFixed(0);
      return [
        '<div class="ws-ac-sku ' + promoClass + '">',
        '<div>',
        '<div class="ws-ac-sku-head"><span class="ws-ac-sku-name" title="' + esc(pk.name) + '">' + esc(pk.name) + '</span>' + (pk.badge ? '<span class="ws-ac-promo-badge">' + esc(pk.badge) + '</span>' : '') + '</div>',
        '<p class="ws-ac-sku-desc" title="' + esc(pk.description) + '">' + esc(pk.description) + '</p>',
        '</div>',
        '<div class="ws-ac-sku-foot is-stacked">',
        '<div class="ws-ac-sku-price-row"><strong class="ws-ac-sku-price">¥' + directYuan + '</strong><span class="ws-ac-muted" style="font-size:11.5px;white-space:nowrap;">或 ' + Number(pk.pointsPrice || 0).toLocaleString() + ' 积分</span></div>',
        '<div class="ws-ac-sku-actions is-grid-2">',
        '<button type="button" class="ws-ac-btn ws-ac-btn-gold ws-ac-btn-xs ws-ac-direct-pay" data-pkg="' + esc(pk.code) + '" data-kind="pack">' + payPrefix + directYuan + '</button>',
        renderPointsRedeemBtn(userPoints, pk.pointsPrice, 'ws-ac-btn-xs', 'ws-ac-buy-pack', 'data-pack="' + esc(pk.code) + '"', '积分兑换', pk.name),
        '</div>',
        '</div></div>'
      ].join('');
    }).join('');

    return [
      '<div id="wsAcPacksBlock" class="ws-ac-card">',
      '<div class="ws-ac-card-title"><span>保单检视补充包（永久有效 · 可团队共享）</span><span class="ws-ac-muted">直接付款更优惠，也可用积分兑换</span></div>',
      '<div class="ws-ac-grid-3">' + packDirectHtml + '</div>',
      renderPointsOnlyStrip(pointsOnlyPacks, userPoints),
      '</div>'
    ].join('');
  }

  function renderTeamTab(snap) {
    var noticeHtml = [
      '<div id="wsAcTeamNotice" class="ws-ac-team-notice">',
      '<span style="font-size:18px;line-height:1.2;">🤝</span>',
      '<div><strong>团队协作权益说明：</strong><br>1. <b>积分支持团队赠与：</b>团队伙伴间可通过积分互助，用于兑换会员体验或单次检视券。<br>2. <b>补充包支持团队共享：</b>购买保单检视补充包后可生成共享券码，团队成员登记券码即可共享检视额度，主管可随时查看用量或开关共享。</div>',
      '</div>'
    ].join('');

    return [
      noticeHtml,
      renderQuotaOrExpiryBanner(snap),
      renderWechatOrderQrBox(),
      renderTeamPacksCatalogBlock(snap)
    ].join('');
  }

  function renderClaimShareCodeCard() {
    return [
      '<div id="wsAcClaimShareBlock" class="ws-ac-card">',
      '<div class="ws-ac-card-title">领取团队共享券</div>',
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">',
      '<input id="wsAcShareCodeInput" class="ws-ac-input" style="flex:1;min-width:200px;" placeholder="输入主管或同事分享的券码，如 WSPK-XXXX-XXXX">',
      '<button type="button" id="wsAcRedeemShareBtn" class="ws-ac-btn ws-ac-btn-primary">立即领取</button>',
      '</div></div>'
    ].join('');
  }

  function renderMyUsingPacksCard() {
    var packsData = uiState.packs || { owned: [], joined: [] };

    var ownedRows = (packsData.owned || []).map(function (p) {
      return [
        '<tr>',
        '<td><strong>' + esc(p.label) + '</strong><div class="ws-ac-muted">成员：' + p.memberCount + ' 人</div></td>',
        '<td><code>' + esc(p.shareCode) + '</code> <button type="button" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-sm ws-ac-copy-text" data-copy="' + esc(p.shareCode) + '">复制</button></td>',
        '<td>' + p.remainingCredits + ' / ' + p.totalCredits + '</td>',
        '<td>' + (p.shareEnabled ? '<span style="color:#059669;font-weight:700;">共享中</span>' : '<span style="color:#94a3b8;">已暂停</span>') + '</td>',
        '<td style="display:flex;gap:6px;flex-wrap:wrap;">',
        '<button type="button" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-sm ws-ac-toggle-share" data-id="' + esc(p.id) + '" data-next="' + (p.shareEnabled ? '0' : '1') + '">' + (p.shareEnabled ? '暂停共享' : '开启共享') + '</button>',
        '<button type="button" class="ws-ac-btn ws-ac-btn-primary ws-ac-btn-sm ws-ac-view-usage" data-id="' + esc(p.id) + '">成员用量</button>',
        '</td>',
        '</tr>'
      ].join('');
    }).join('');

    var joinedRows = (packsData.joined || []).map(function (p) {
      var limitText = p.myMemberLimit !== null ? ('限 ' + p.myMemberLimit + ' 次') : '不限';
      return '<tr><td><strong>' + esc(p.label) + '</strong><div class="ws-ac-muted">来自 ' + esc(p.ownerName || p.ownerUserId) + '</div></td><td>' + p.remainingCredits + ' / ' + p.totalCredits + '</td><td>已用 ' + p.myUsedCredits + ' 次（' + limitText + '）</td><td>' + (p.memberStatus === 'active' && p.shareEnabled ? '可用' : '已停用') + '</td></tr>';
    }).join('');

    var usageHtml = '';
    if (uiState.selectedPackUsage) {
      var u = uiState.selectedPackUsage;
      var memberRows = (u.members || []).map(function (m) {
        return [
          '<tr>',
          '<td><strong>' + esc(m.userId) + '</strong>' + (m.displayName ? ' · ' + esc(m.displayName) : '') + '<div class="ws-ac-muted">' + esc(m.title || '') + '</div></td>',
          '<td><strong>' + m.usedCredits + '</strong> 次' + (m.memberLimit !== null ? ' / 上限 ' + m.memberLimit : '') + '</td>',
          '<td>' + esc(fmtDateTime(m.lastUsedAt)) + '</td>',
          '<td>' + (m.status === 'active' ? '<span style="color:#059669;">正常</span>' : '<span style="color:#dc2626;">已停用</span>') + '</td>',
          '<td><button type="button" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-sm ws-ac-toggle-member" data-pack="' + esc(u.pack.id) + '" data-member="' + esc(m.userId) + '" data-next="' + (m.status === 'active' ? 'revoked' : 'active') + '">' + (m.status === 'active' ? '停用' : '恢复') + '</button></td>',
          '</tr>'
        ].join('');
      }).join('');
      usageHtml = [
        '<div class="ws-ac-card" style="background:#f8fafc;">',
        '<div class="ws-ac-card-title"><span>主管用量看板：' + esc(u.pack.label) + '（券码：' + esc(u.pack.shareCode) + '）</span><span class="ws-ac-muted">本人已用 ' + u.pack.ownerUsedCredits + ' 次 · 总剩余 ' + u.pack.remainingCredits + ' 次</span></div>',
        (memberRows
          ? '<table class="ws-ac-table"><thead><tr><th>成员工号/姓名</th><th>已用次数</th><th>最近使用</th><th>状态</th><th>操作</th></tr></thead><tbody>' + memberRows + '</tbody></table>'
          : '<div class="ws-ac-muted">暂无其他成员登记使用此券码</div>'),
        '</div>'
      ].join('');
    }

    return [
      '<div id="wsAcUsingPacksBlock" class="ws-ac-card">',
      '<div class="ws-ac-card-title"><span>我在用的补充包</span><span class="ws-ac-muted">如需增购请在「订阅&付费方案」页面下单</span></div>',
      (ownedRows ? '<div class="ws-ac-muted" style="font-weight:700;margin-bottom:4px;">我购买的补充包（主管管理）</div><table class="ws-ac-table" style="margin-bottom:10px;"><thead><tr><th>名称</th><th>共享券码</th><th>剩余/总量</th><th>状态</th><th>管理</th></tr></thead><tbody>' + ownedRows + '</tbody></table>' : ''),
      usageHtml,
      (joinedRows
        ? '<div class="ws-ac-muted" style="font-weight:700;margin-bottom:4px;">我已领取的团队共享补充包</div><table class="ws-ac-table"><thead><tr><th>名称/来源</th><th>包余量</th><th>我的用量</th><th>状态</th></tr></thead><tbody>' + joinedRows + '</tbody></table>'
        : (!ownedRows ? '<div class="ws-ac-muted">暂未购买或领取任何补充包</div>' : '')),
      '</div>'
    ].join('');
  }

  function renderMyInviteCodeCard(snap) {
    var ref = snap.referral || {};
    var myInviteCode = (snap.user && snap.user.agentCode) || ref.inviteCode || '—';
    var detail = uiState.referrals || { records: [], rewardConfig: { inviter: 1000, invitee: 1000, bindInviter: 500, activateInviter: 500 } };
    var rcfg = detail.rewardConfig || {};
    var bindPts = Number(rcfg.bindInviter || 500);
    var activatePts = Number(rcfg.activateInviter || 500);
    var totalPts = Number(rcfg.inviter || (bindPts + activatePts) || 1000);

    return [
      '<div id="wsAcInviteCodeBlock" class="ws-ac-card">',
      '<div class="ws-ac-card-title">我的邀请码（即登录工号）</div>',
      '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">',
      '<div style="font-size:22px;font-weight:900;letter-spacing:1.5px;color:#D31145;background:#fff1f2;padding:8px 16px;border-radius:10px;border:1px solid #fecdd3;">' + esc(myInviteCode) + '</div>',
      '<button type="button" class="ws-ac-btn ws-ac-btn-primary ws-ac-copy-text" data-copy="' + esc(myInviteCode) + '">复制工号邀请码</button>',
      '<span class="ws-ac-muted">好友首次用工号登录并绑定您的工号，<b>双方先各得 ' + bindPts.toLocaleString() + ' 积分</b>，完成首份建议书或保单检视后再各解锁 <b>' + activatePts.toLocaleString() + ' 积分</b>（合计各得 ' + totalPts.toLocaleString() + ' 积分）！</span>',
      '</div>',
      (!ref.invitedBy ? [
        '<div style="margin-top:10px;padding-top:10px;border-top:1px solid #f1f5f9;">',
        '<div class="ws-ac-muted" style="font-weight:700;margin-bottom:6px;">补填邀请人工号（新工号建档 7 天内可领）</div>',
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">',
        '<input id="wsAcBindInviteInput" class="ws-ac-input" style="flex:1;min-width:200px;" placeholder="输入好友工号（如 CN123456）">',
        '<button type="button" id="wsAcBindInviteBtn" class="ws-ac-btn ws-ac-btn-primary">绑定并领积分</button>',
        '</div></div>'
      ].join('') : '<div class="ws-ac-muted" style="margin-top:8px;">已受邀绑定工号：<b>' + esc(ref.invitedBy) + '</b></div>'),
      '</div>'
    ].join('');
  }

  function renderMyReferralsCard(snap) {
    var ref = snap.referral || {};
    var detail = uiState.referrals || { records: [], rewardConfig: { inviter: 1000, invitee: 1000, bindInviter: 500, activateInviter: 500 } };
    var rcfg = detail.rewardConfig || {};
    var activatePts = Number(rcfg.activateInviter || 500);
    var rows = (detail.records || []).map(function (r) {
      var statusBadge = r.activated === false
        ? '<span style="color:#d97706;font-size:11px;font-weight:700;">待首用（再得 +' + Number(r.pendingActivationPoints || activatePts) + '）</span>'
        : '<span style="color:#059669;font-size:11px;font-weight:700;">已激活</span>';
      return '<tr><td>' + esc(r.inviteeUserId) + (r.displayName ? ' · ' + esc(r.displayName) : '') + '</td><td><span style="color:#059669;font-weight:700;">+' + r.pointsEarned + '</span></td><td>' + statusBadge + '</td><td>' + esc(fmtDateTime(r.createdAt)) + '</td></tr>';
    }).join('');

    return [
      '<div id="wsAcMyReferralsBlock" class="ws-ac-card">',
      '<div class="ws-ac-card-title"><span>我的邀请</span><span class="ws-ac-muted">' + Number(ref.invitedCount || 0) + ' 人 · 累计获赠 ' + Number(ref.totalEarnedPoints || 0).toLocaleString() + ' 积分</span></div>',
      (rows ? '<table class="ws-ac-table"><thead><tr><th>受邀同事</th><th>奖励积分</th><th>状态</th><th>时间</th></tr></thead><tbody>' + rows + '</tbody></table>' : '<div class="ws-ac-muted">暂无邀请记录，快分享您的工号给团队伙伴吧</div>'),
      '</div>'
    ].join('');
  }

  function renderPendingConfirmHtml(snap) {
    var pending = uiState.pendingConfirm;
    if (!pending) return '';
    if (pending.kind === 'delete_account') {
      return [
        '<div id="wsAcConfirmDialog" class="ws-ac-confirm-backdrop" role="alertdialog" aria-modal="true" aria-label="确认删除云端账号">',
        '<div class="ws-ac-confirm-box">',
        '<div class="ws-ac-confirm-title" style="color:#b91c1c;">确认永久删除云端账号与数据？</div>',
        '<div class="ws-ac-confirm-summary">',
        '<p style="margin:0;font-size:12.5px;color:#475569;line-height:1.55;">此操作将永久清除您在 WonderSIS 云端的工号档案、积分余额、订阅与充值记录、共享补充包及头像/二维码图片，且不可恢复。若您有仍在生效的 Apple 自动续订，请同时在系统「设置」中取消订阅。</p>',
        '</div>',
        '<div class="ws-ac-confirm-actions">',
        '<button type="button" id="wsAcConfirmCancelBtn" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-sm">取消</button>',
        '<button type="button" id="wsAcConfirmOkBtn" class="ws-ac-btn ws-ac-btn-danger ws-ac-btn-sm">确认永久删除</button>',
        '</div>',
        '</div>',
        '</div>'
      ].join('');
    }
    var balance = Number((snap && snap.user && snap.user.pointsBalance) || 0);
    var cost = Math.max(0, Number(pending.points || 0));
    var afterBalance = Math.max(0, balance - cost);
    return [
      '<div id="wsAcConfirmDialog" class="ws-ac-confirm-backdrop" role="alertdialog" aria-modal="true" aria-label="确认积分兑换">',
      '<div class="ws-ac-confirm-box">',
      '<div class="ws-ac-confirm-title">确认使用积分兑换？</div>',
      '<div class="ws-ac-confirm-summary">',
      '<div class="ws-ac-confirm-row"><span>兑换项目</span><strong>' + esc(pending.name || pending.code) + '</strong></div>',
      '<div class="ws-ac-confirm-row"><span>消耗积分</span><strong style="color:#D31145;">-' + cost.toLocaleString() + ' 积分</strong></div>',
      '<div class="ws-ac-confirm-row"><span>当前余额</span><span>' + balance.toLocaleString() + ' 积分</span></div>',
      '<div class="ws-ac-confirm-row"><span>兑换后结余</span><strong style="color:#059669;">' + afterBalance.toLocaleString() + ' 积分</strong></div>',
      '</div>',
      '<div class="ws-ac-confirm-actions">',
      '<button type="button" id="wsAcConfirmCancelBtn" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-sm">取消</button>',
      '<button type="button" id="wsAcConfirmOkBtn" class="ws-ac-btn ws-ac-btn-green ws-ac-btn-sm">确认兑换</button>',
      '</div>',
      '</div>',
      '</div>'
    ].join('');
  }

  function ensureStrategyDraft() {
    var ai = getAiClient();
    if (!uiState.strategyDraft) {
      var cur = ai && typeof ai.getActiveStrategy === 'function' ? ai.getActiveStrategy() : { name: '我的推荐策略', description: '', rules: [] };
      uiState.strategyDraft = JSON.parse(JSON.stringify(cur));
      if (!Array.isArray(uiState.strategyDraft.rules) || uiState.strategyDraft.rules.length === 0) {
        uiState.strategyDraft.rules = [{
          demand: 'pension', minAge: 18, maxAge: 60, minBudget: 0, maxBudget: 0,
          productName: '友邦利享年年2026（个人养老金）', productCode: 'G_PPB',
          amountMode: 'premium', amountValue: 12000, paymentPeriod: '20年',
          coveragePeriod: '至85周岁', payoutAge: 65, riders: [], reason: ''
        }];
      }
    }
    return uiState.strategyDraft;
  }

  function renderStrategyHallTab(snap) {
    var ai = getAiClient();
    if (!ai) {
      return '<div class="ws-ac-card"><div class="ws-ac-card-title">策略大厅</div><div class="ws-ac-muted">AI 客户端模块尚未加载，请刷新页面重试。</div></div>';
    }
    var active = typeof ai.getActiveStrategy === 'function' ? ai.getActiveStrategy() : null;
    var draft = ensureStrategyDraft();
    var demands = Array.isArray(ai.STRATEGY_DEMANDS) ? ai.STRATEGY_DEMANDS : [
      { id: 'pension', label: '个人养老金（税优）' },
      { id: 'medical', label: '医疗险' },
      { id: 'critical_illness', label: '重疾险' },
      { id: 'annuity', label: '养老年金' },
      { id: 'whole_life', label: '增额终身寿' }
    ];
    var sourceLabels = {
      cloud: 'Cloudflare 官方下发',
      builtin: '内置默认（利享年年20年65-85）',
      custom: '端侧自定义策略',
      hall: '策略大厅加载',
      imported: '策略代码导入'
    };
    var activeSourceText = sourceLabels[(active && active.source) || 'builtin'] || '端侧策略';

    var rulesHtml = (draft.rules || []).map(function (r, idx) {
      var demandOpts = demands.map(function (d) {
        return '<option value="' + esc(d.id) + '"' + (r.demand === d.id ? ' selected' : '') + '>' + esc(d.label) + '</option>';
      }).join('');
      var ridersVal = Array.isArray(r.riders) ? r.riders.join(', ') : String(r.riders || '');
      return '<div class="ws-ac-strat-row" data-rule-idx="' + idx + '">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
          '<b style="font-size:12px;color:#0f172a;">规则 #' + (idx + 1) + '</b>' +
          '<button type="button" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-xs js-ac-del-rule" data-idx="' + idx + '">删除规则</button>' +
        '</div>' +
        '<div class="ws-ac-strat-grid">' +
          '<div class="ws-ac-strat-field"><label>产品需求</label><select class="js-ac-r-demand">' + demandOpts + '</select></div>' +
          '<div class="ws-ac-strat-field"><label>最小年龄</label><input type="number" class="js-ac-r-minage" min="0" max="105" value="' + Number(r.minAge || 0) + '" /></div>' +
          '<div class="ws-ac-strat-field"><label>最大年龄</label><input type="number" class="js-ac-r-maxage" min="0" max="105" value="' + Number(r.maxAge || 105) + '" /></div>' +
          '<div class="ws-ac-strat-field"><label>最低年预算(元)</label><input type="number" class="js-ac-r-minbudget" min="0" step="1000" value="' + Number(r.minBudget || 0) + '" /></div>' +
          '<div class="ws-ac-strat-field"><label>最高年预算(0=不限)</label><input type="number" class="js-ac-r-maxbudget" min="0" step="1000" value="' + Number(r.maxBudget || 0) + '" /></div>' +
          '<div class="ws-ac-strat-field"><label>推荐产品名称</label><input type="text" class="js-ac-r-pname" value="' + esc(r.productName || '') + '" placeholder="如：友邦利享年年2026" /></div>' +
          '<div class="ws-ac-strat-field"><label>产品代码</label><input type="text" class="js-ac-r-pcode" value="' + esc(r.productCode || '') + '" placeholder="如：G_PPB" /></div>' +
          '<div class="ws-ac-strat-field"><label>交费期</label><input type="text" class="js-ac-r-pay" value="' + esc(r.paymentPeriod || '') + '" placeholder="20年" /></div>' +
          '<div class="ws-ac-strat-field"><label>起领岁数</label><input type="number" class="js-ac-r-payout" value="' + (r.payoutAge ? Number(r.payoutAge) : '') + '" placeholder="65" /></div>' +
          '<div class="ws-ac-strat-field"><label>保障期</label><input type="text" class="js-ac-r-cov" value="' + esc(r.coveragePeriod || '') + '" placeholder="至85周岁 / 终身" /></div>' +
          '<div class="ws-ac-strat-field"><label>计算方式</label><select class="js-ac-r-mode">' +
            '<option value="premium"' + (r.amountMode === 'premium' ? ' selected' : '') + '>按年交保费</option>' +
            '<option value="coverage"' + (r.amountMode === 'coverage' ? ' selected' : '') + '>按基本保额</option>' +
            '<option value="plan"' + (r.amountMode === 'plan' ? ' selected' : '') + '>按计划档次</option>' +
          '</select></div>' +
          '<div class="ws-ac-strat-field"><label>建议金额(元)</label><input type="number" class="js-ac-r-amt" min="0" step="1000" value="' + Number(r.amountValue || 0) + '" /></div>' +
        '</div>' +
        '<div class="ws-ac-strat-grid">' +
          '<div class="ws-ac-strat-field"><label>推荐附加险（逗号分隔）</label><input type="text" class="js-ac-r-riders" value="' + esc(ridersVal) + '" placeholder="如：恶性肿瘤多次赔" /></div>' +
          '<div class="ws-ac-strat-field"><label>推荐理由</label><input type="text" class="js-ac-r-reason" value="' + esc(r.reason || '') + '" placeholder="说明该年龄/预算为何优先此方案" /></div>' +
        '</div>' +
      '</div>';
    }).join('');

    var hallItems = Array.isArray(uiState.strategyHallList) && uiState.strategyHallList.length > 0
      ? uiState.strategyHallList
      : [ai.getBuiltinDefaultStrategy()];
    var hallCardsHtml = hallItems.map(function (st, hIdx) {
      var ruleTags = (st.rules || []).slice(0, 3).map(function (rr) {
        return '<span class="ws-ac-preview-title-pill">' + esc((rr.productName || rr.demand) + (rr.paymentPeriod ? ' · ' + rr.paymentPeriod : '')) + '</span>';
      }).join(' ');
      var narrativeText = st.narrative || (ai && typeof ai.buildNarrativeFromRules === 'function' ? ai.buildNarrativeFromRules(st.rules, st.description) : (st.description || ''));
      var forkBadge = st.parentShareCode ? (' · Fork 自 ' + esc(st.parentShareCode)) : '';
      return '<div class="ws-ac-strat-hall-card' + (st.isOfficial ? ' is-official' : '') + '" data-hall-idx="' + hIdx + '">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">' +
          '<strong style="font-size:13.5px;color:#0f172a;">' + esc(st.name) + '</strong>' +
          '<div style="display:flex;gap:4px;align-items:center;">' +
            (st.shareCode ? '<span class="ws-ac-strat-code">' + esc(st.shareCode) + '</span>' : '') +
            '<span class="ws-ac-strat-code">v' + Number(st.version || 1) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="ws-ac-muted">' + esc(st.authorName || '顾问分享') + forkBadge + ' · ★' + Number(st.starCount || 0) + ' · ⑂' + Number(st.forkCount || 0) + '</div>' +
        (narrativeText ? '<div style="font-size:12px;color:#1e293b;background:#fff8f9;border-left:3px solid #d31145;border-radius:6px;padding:6px 8px;white-space:pre-wrap;">' + esc(narrativeText) + '</div>' : '') +
        '<div style="display:flex;flex-wrap:wrap;gap:4px;">' + ruleTags + '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;padding-top:4px;">' +
          '<button type="button" class="ws-ac-btn ws-ac-btn-primary ws-ac-btn-xs js-ac-hall-load" data-hall-idx="' + hIdx + '">加载启用</button>' +
          '<button type="button" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-xs js-ac-hall-fork" data-hall-idx="' + hIdx + '">Fork 微调</button>' +
          (st.parentId ? '<button type="button" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-xs js-ac-hall-pr" data-hall-idx="' + hIdx + '">提交给作者 Merge</button>' : '') +
          '<button type="button" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-xs js-ac-hall-copy" data-hall-idx="' + hIdx + '">复制策略码</button>' +
          (st.isMine ? '<button type="button" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-xs js-ac-hall-del" data-hall-id="' + esc(st.id) + '">删除</button>' : '') +
        '</div>' +
      '</div>';
    }).join('');

    var draftNarrative = draft.narrative || (ai && typeof ai.buildNarrativeFromRules === 'function' ? ai.buildNarrativeFromRules(draft.rules, draft.description) : (draft.description || ''));

    return [
      '<div class="ws-ac-card">',
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">',
          '<div class="ws-ac-card-title" style="margin:0;">当前生效策略 & 策略代码导入</div>',
          '<button type="button" class="ws-ac-btn ws-ac-btn-ghost ws-ac-btn-xs js-ac-open-public-hall">前往公共策略大厅（Star / Fork）↗</button>',
        '</div>',
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">',
          '<div>',
            '<div style="font-size:14px;font-weight:800;color:#0f172a;">' + esc((active && active.name) || '默认策略') + ' <span class="ws-ac-preview-title-pill">' + esc(activeSourceText) + '</span></div>',
            '<div class="ws-ac-muted" style="margin-top:3px;">' + esc((active && active.description) || '包含 ' + ((active && active.rules && active.rules.length) || 0) + ' 条推荐规则') + '</div>',
          '</div>',
          '<div style="display:flex;gap:6px;flex-wrap:wrap;">',
            '<button type="button" id="wsAcCopyActiveStratBtn" class="ws-ac-btn ws-ac-btn-ghost">复制当前策略码</button>',
            '<button type="button" id="wsAcSyncCloudStratBtn" class="ws-ac-btn ws-ac-btn-ghost">同步 Cloudflare 偏好</button>',
            '<button type="button" id="wsAcResetStratBtn" class="ws-ac-btn ws-ac-btn-ghost">恢复官方默认</button>',
          '</div>',
        '</div>',
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">',
          '<input type="text" id="wsAcImportCodeInput" style="flex:1;min-width:220px;border:1px solid #cbd5e1;border-radius:8px;padding:7px 10px;font-size:12.5px;" placeholder="粘贴策略代码（支持 WS-XXXXXX 短码或 WSS1:... 离线完整代码）" />',
          '<button type="button" id="wsAcImportCodeBtn" class="ws-ac-btn ws-ac-btn-primary">导入并启用</button>',
        '</div>',
      '</div>',
      '<div class="ws-ac-card">',
        '<div class="ws-ac-card-title">端侧自定义推荐策略配置（文字描述 → 结构化 JSON）</div>',
        '<div class="ws-ac-strat-grid" style="margin-bottom:8px;">',
          '<div class="ws-ac-strat-field"><label>策略名称</label><input type="text" id="wsAcStratName" value="' + esc(draft.name || '') + '" placeholder="如：我的高净值家庭配置策略" /></div>',
          '<div class="ws-ac-strat-field"><label>一句话摘要</label><input type="text" id="wsAcStratDesc" value="' + esc(draft.description || '') + '" placeholder="适用客群与整体思路" /></div>',
        '</div>',
        '<div class="ws-ac-strat-field" style="margin-bottom:10px;">',
          '<label>策略文字描述（面向不同人群/预算/需求的配置思路，支持整理为背后 JSON）</label>',
          '<textarea id="wsAcStratNarrative" rows="4" style="width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;font-size:12.5px;line-height:1.55;" placeholder="例如：&#10;• 20-35岁年轻低预算人群：优先百万医疗兜底大额住院 + 友如意重疾50万20年交&#10;• 18-60岁个税抵扣人群：个人养老金首选利享年年20年交、65岁起领至85周岁">' + esc(draftNarrative) + '</textarea>',
        '</div>',
        '<div id="wsAcStratRulesWrap">' + rulesHtml + '</div>',
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">',
          '<button type="button" id="wsAcParseNarrativeBtn" class="ws-ac-btn ws-ac-btn-ghost">整理文字为 JSON 规则</button>',
          '<button type="button" id="wsAcAddRuleBtn" class="ws-ac-btn ws-ac-btn-ghost">+ 添加规则</button>',
          '<button type="button" id="wsAcSaveStratBtn" class="ws-ac-btn ws-ac-btn-primary">保存并启用此策略</button>',
          '<button type="button" id="wsAcCopyDraftCodeBtn" class="ws-ac-btn ws-ac-btn-ghost">复制分享代码</button>',
          '<button type="button" id="wsAcPublishHallBtn" class="ws-ac-btn ws-ac-btn-ghost">发布到公共策略大厅</button>',
        '</div>',
      '</div>',
      '<div class="ws-ac-card">',
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">',
          '<div class="ws-ac-card-title" style="margin:0;">我的策略与 Fork 微调（可向原作者提交 Merge）</div>',
          '<div style="display:flex;gap:6px;">',
            '<input type="text" id="wsAcHallSearchInput" value="' + esc(uiState.strategyHallQuery || '') + '" placeholder="搜索策略/代码/标签..." style="border:1px solid #cbd5e1;border-radius:8px;padding:5px 9px;font-size:12px;" />',
            '<button type="button" id="wsAcHallRefreshBtn" class="ws-ac-btn ws-ac-btn-ghost">刷新</button>',
          '</div>',
        '</div>',
        '<div class="ws-ac-strat-hall-grid">' + hallCardsHtml + '</div>',
      '</div>'
    ].join('');
  }

  function renderView() {
    if (typeof document === 'undefined' || !uiState.open) return;
    var rootEl = getViewRoot();
    if (!rootEl) return;
    cancelHeaderAnimations();
    ensureStyles();
    var client = getClient();
    var snap = uiState.snapshot || (client ? client.getCachedSnapshot() : null);

    var privacyText = (client && client.PRIVACY_NOTICE_TEXT) || '本系统不上传任何客户隐私信息到服务器，所有计算均依赖官方接口和互联网公开信息';
    var tabs = [
      { id: 'profile', label: '用户信息' },
      { id: 'subscription', label: '订阅&付费方案' },
      { id: 'activities', label: '积分与活动' },
      { id: 'strategy', label: '我的策略' }
    ];

    var bodyHtml = '';
    if (uiState.activeTab === 'profile') {
      bodyHtml = renderQuotaOrExpiryBanner(snap) + renderProfileTab(snap);
    } else if (uiState.activeTab === 'strategy') {
      bodyHtml = renderStrategyHallTab(snap);
    } else if (!snap || !snap.user) {
      bodyHtml = renderTabSyncPendingHtml(uiState.activeTab);
    } else if (uiState.activeTab === 'subscription') {
      bodyHtml = renderSubscriptionTab(snap);
    } else if (uiState.activeTab === 'activities') {
      bodyHtml = renderActivitiesTab(snap);
    } else {
      bodyHtml = renderTeamTab(snap);
    }

    rootEl.innerHTML = [
      '<div class="ws-ac-page" role="main" aria-label="WonderSIS 用户中心">',
      '<div class="ws-ac-page-header-wrap"><div class="ws-ac-page-inner"><div class="ws-ac-header">',
      '<div class="ws-ac-title-wrap"><span class="ws-ac-title">WonderSIS 用户中心</span></div>',
      (snap && snap.user
        ? (function () {
          var mem = resolveMembershipSummary(snap);
          return '<div class="ws-ac-header-stats">' +
            '<div class="ws-ac-header-stat is-plan ' + mem.planClass + '" id="wsAcHeaderPlanBadge">' +
            '<span class="ws-ac-header-stat-ico" aria-hidden="true">' + mem.icon + '</span>' +
            '<div class="ws-ac-header-stat-meta">' +
            '<span class="ws-ac-header-stat-k">' + esc(mem.planTitle) + '</span>' +
            '<strong class="ws-ac-header-stat-v">' + esc(mem.remainingMain) + (mem.shortDateSub ? '<span class="ws-ac-header-stat-unit">' + esc(mem.shortDateSub) + '</span>' : '') + '</strong>' +
            '</div></div>' +
            '<div class="ws-ac-header-stat is-points" id="wsAcHeaderPointsBadge"><span class="ws-ac-header-stat-ico" aria-hidden="true">💎</span><div class="ws-ac-header-stat-meta"><span class="ws-ac-header-stat-k">可用积分</span><strong class="ws-ac-header-stat-v">' + Number(snap.user.pointsBalance || 0).toLocaleString() + '</strong></div></div>' +
            '<div class="ws-ac-header-stat is-poi" id="wsAcHeaderPoiBadge"><span class="ws-ac-header-stat-ico" aria-hidden="true">🛡️</span><div class="ws-ac-header-stat-meta"><span class="ws-ac-header-stat-k">保单检视</span><strong class="ws-ac-header-stat-v">' + Number((snap.poiQuota && snap.poiQuota.total) || 0) + '<span class="ws-ac-header-stat-unit">次</span></strong></div></div>' +
            '</div>';
        })()
        : ''),
      '</div></div>',
      '<div class="ws-ac-tabs-wrap"><div class="ws-ac-page-inner"><div class="ws-ac-tabs">' + tabs.map(function (t) {
        return '<button type="button" class="ws-ac-tab' + (t.id === uiState.activeTab ? ' active' : '') + '" data-tab="' + t.id + '">' + t.label + '</button>';
      }).join('') + '</div></div></div>',
      '</div>',
      '<div class="ws-ac-privacy-wrap"><div class="ws-ac-page-inner"><div class="ws-ac-privacy"><span>🔒</span><span>' + esc(privacyText) + '</span></div></div></div>',
      '<div class="ws-ac-page-inner"><div class="ws-ac-body">' + bodyHtml + '</div></div>',
      renderPendingConfirmHtml(snap),
      '</div>'
    ].join('');

    bindViewEvents(rootEl);
    if (uiState.pendingHeaderAnim) {
      var animReq = uiState.pendingHeaderAnim;
      uiState.pendingHeaderAnim = null;
      playHeaderAnimations(rootEl, animReq);
    }
  }

  function refreshAuxiliaryDataAfterMutation() {
    var client = getClient();
    if (!client) return Promise.resolve();
    var sess = typeof client.getCachedSessionSync === 'function' ? client.getCachedSessionSync() : null;
    if (!sess || !sess.token) return Promise.resolve();
    var tasks = [];
    if (uiState.activeTab === 'activities' && typeof client.getPointsLedger === 'function') {
      tasks.push(client.getPointsLedger(20).then(function (r) { uiState.ledger = (r && r.items) || []; }).catch(function () {}));
    } else if (uiState.activeTab === 'profile') {
      if (typeof client.getMyPacks === 'function') {
        tasks.push(client.getMyPacks().then(function (r) { uiState.packs = r; }).catch(function () {}));
      }
      if (typeof client.getReferralSummary === 'function') {
        tasks.push(client.getReferralSummary().then(function (r) { uiState.referrals = r; }).catch(function () {}));
      }
    } else if (uiState.activeTab === 'subscription' && typeof client.getMyPacks === 'function') {
      tasks.push(client.getMyPacks().then(function (r) { uiState.packs = r; }).catch(function () {}));
    }
    return Promise.all(tasks);
  }

  function applyMutationAndRefresh(prevMetrics, nextSnapshot, opts) {
    if (nextSnapshot) {
      uiState.snapshot = nextSnapshot;
    }
    var nextMetrics = extractHeaderMetrics(uiState.snapshot);
    var animPlan = computeHeaderAnimationPlan(prevMetrics, nextMetrics);
    if (animPlan && animPlan.membership) {
      uiState.upgradeQuotes = {};
      uiState.upgradeQuotesLoading = {};
    }
    if (animPlan) {
      uiState.pendingHeaderAnim = {
        plan: animPlan,
        origin: (opts && opts.origin) || null
      };
    }
    renderView();
    return refreshAuxiliaryDataAfterMutation().then(function () {
      if (!uiState.open) return;
      if (uiState.headerAnimActive) {
        if (uiState.activeTab === 'activities') updateLedgerSectionInPlace();
        uiState.pendingSilentRerender = true;
      } else if (!shouldDeferBackgroundRerender(getViewRoot())) {
        renderView();
      }
    });
  }

  function bindViewEvents(overlay) {
    var client = getClient();

    overlay.querySelectorAll('.ws-ac-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        stopOrderPolling();
        var nextTab = normalizeTab(btn.getAttribute('data-tab') || 'profile');
        if (nextTab === uiState.activeTab) return;
        uiState.activeTab = nextTab;
        uiState.loginStatus = null;
        uiState.profileStatus = null;
        uiState.pendingConfirm = null;
        syncUrlTabParam(nextTab);
        renderView();
        var seq = ++uiState.loadSeq;
        ensureLoadedData().then(function () {
          if (!uiState.open || seq !== uiState.loadSeq) return;
          if (shouldDeferBackgroundRerender(getViewRoot())) return;
          renderView();
        });
      });
    });

    overlay.querySelectorAll('.ws-ac-switch-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextTab = normalizeTab(btn.getAttribute('data-target-tab') || 'subscription');
        open(nextTab);
      });
    });

    function triggerSyncSession(triggerBtn, idleLabel, inviteCode, apiBase) {
      if (uiState.loggingIn || !client) return;
      var detected = typeof client.detectAiaAgentIdentity === 'function'
        ? client.detectAiaAgentIdentity()
        : { agentCode: '', companyCode: '' };
      var agentCode = detected && detected.agentCode ? detected.agentCode : '';
      var companyCode = detected && detected.companyCode ? detected.companyCode : '';
      uiState.loggingIn = true;
      uiState.loginStatus = { type: 'info', message: '正在连接云端并同步工号...' };
      if (triggerBtn) {
        triggerBtn.disabled = true;
        triggerBtn.textContent = '正在同步...';
      }
      var statusEl = overlay.querySelector('#wsAcLoginStatus');
      if (statusEl) {
        statusEl.style.color = '#475569';
        statusEl.textContent = uiState.loginStatus.message;
      }
      var prep = apiBase ? client.setApiBase(apiBase) : Promise.resolve();
      prep.then(function () {
        if (!agentCode) throw new Error('未检测到当前登录工号，请先登录友邦 NewSIS');
        return client.ensureSession({ agentCode: agentCode, companyCode: companyCode, inviteCode: inviteCode || '', force: true });
      }).then(function (sess) {
        if (!sess) throw new Error('未检测到当前登录工号，请先登录友邦 NewSIS');
        uiState.snapshot = sess.snapshot;
        uiState.loginStatus = null;
        uiState.loggingIn = false;
        toast('工号同步成功', 'success');
        if (uiState.open) renderView();
        var seq = ++uiState.loadSeq;
        ensureLoadedData().then(function () {
          if (!uiState.open || seq !== uiState.loadSeq) return;
          if (shouldDeferBackgroundRerender(getViewRoot())) return;
          renderView();
        });
      }).catch(function (err) {
        uiState.loggingIn = false;
        var msg = (err && err.message) ? err.message : '连接失败';
        uiState.loginStatus = { type: 'error', message: msg };
        var modalEl = getViewRoot();
        var btnId = triggerBtn && triggerBtn.id ? ('#' + triggerBtn.id) : '#wsAcDoLoginBtn';
        var btnNow = modalEl ? modalEl.querySelector(btnId) : triggerBtn;
        if (btnNow) {
          btnNow.disabled = false;
          btnNow.textContent = idleLabel;
        }
        var stNow = modalEl ? modalEl.querySelector('#wsAcLoginStatus') : statusEl;
        if (stNow) {
          stNow.style.color = '#dc2626';
          stNow.textContent = msg;
        }
        toast(msg, 'error');
      });
    }

    var doLoginBtn = overlay.querySelector('#wsAcDoLoginBtn');
    if (doLoginBtn && client) {
      doLoginBtn.addEventListener('click', function () {
        var inviteCode = (overlay.querySelector('#wsAcLoginInviteCode') || {}).value || '';
        var apiBase = (overlay.querySelector('#wsAcApiBaseInput') || {}).value || '';
        triggerSyncSession(doLoginBtn, '立即连接并同步工号', inviteCode, apiBase);
      });
    }

    var retrySyncBtn = overlay.querySelector('#wsAcRetrySyncBtn');
    if (retrySyncBtn && client) {
      retrySyncBtn.addEventListener('click', function () {
        triggerSyncSession(retrySyncBtn, '重新同步云端权益', '', '');
      });
    }

    var dedupBtn = overlay.querySelector('#wsAcDedupInfoBtn');
    if (dedupBtn) {
      dedupBtn.addEventListener('click', function () {
        var note = overlay.querySelector('#wsAcDedupNote');
        if (note) {
          var nextShow = note.style.display === 'none';
          note.style.display = nextShow ? 'block' : 'none';
          dedupBtn.setAttribute('aria-expanded', nextShow ? 'true' : 'false');
        }
        toast('基于文件指纹校对验证，不收集保单隐私信息', 'info');
      });
    }

    var goProposalBtn = overlay.querySelector('#wsAcGoProposalBtn');
    if (goProposalBtn) {
      goProposalBtn.addEventListener('click', function () {
        close();
        if (typeof window !== 'undefined' && window.location) {
          var p = String(window.location.pathname || '');
          var idx = p.indexOf('/NewSIS/SIS/web/');
          var targetUrl = idx !== -1
            ? (p.slice(0, idx) + '/NewSIS/SIS/web/createRecommendation/createRecommendationIndex.html')
            : '/NewSIS/SIS/web/createRecommendation/createRecommendationIndex.html';
          window.location.href = targetUrl;
        }
      });
    }

    var saveProfBtn = overlay.querySelector('#wsAcSaveProfileBtn');
    if (saveProfBtn) {
      saveProfBtn.addEventListener('click', function () {
        var payload = {
          displayName: (overlay.querySelector('#wsAcProfName') || {}).value || '',
          title: (overlay.querySelector('#wsAcProfTitle') || {}).value || '',
          contact: (overlay.querySelector('#wsAcProfContact') || {}).value || '',
          bio: (overlay.querySelector('#wsAcProfBio') || {}).value || ''
        };
        writeLocalProfile(payload);
        var sess = client && typeof client.getCachedSessionSync === 'function' ? client.getCachedSessionSync() : null;
        if (client && sess && sess.token && uiState.snapshot && uiState.snapshot.user) {
          saveProfBtn.disabled = true;
          saveProfBtn.textContent = '正在同步...';
          uiState.profileStatus = { type: 'info', message: '正在保存并同步云端...' };
          var stEl = overlay.querySelector('#wsAcProfileStatus');
          if (stEl) {
            stEl.style.display = '';
            stEl.className = 'ws-ac-inline-status is-info';
            stEl.textContent = uiState.profileStatus.message;
          }
          client.updateProfile(payload).then(function (res) {
            uiState.snapshot = res.snapshot;
            uiState.profileStatus = { type: 'success', message: '✓ 用户信息配置已保存并同步云端' };
            toast('用户信息配置已保存并同步云端', 'success');
            renderView();
          }).catch(function (err) {
            saveProfBtn.disabled = false;
            saveProfBtn.textContent = '保存配置并同步云端';
            var errMsg = (err && err.message) ? err.message : '云端同步失败，已保存在本地';
            uiState.profileStatus = { type: 'error', message: '⚠ ' + errMsg };
            toast(errMsg, 'error');
            renderView();
          });
        } else {
          uiState.profileStatus = { type: 'success', message: '✓ 用户信息配置已保存到本地' };
          toast('用户信息配置已保存到本地', 'success');
          renderView();
        }
      });
    }

    function readMediaAsLocalDataUrl(file, keyField) {
      if (!file || typeof FileReader !== 'function') return;
      var reader = new FileReader();
      reader.onload = function () {
        var patch = {};
        patch[keyField] = String(reader.result || '');
        writeLocalProfile(patch);
        var msg = keyField === 'avatarUrl' ? '头像已保存到本地' : '二维码已保存到本地';
        uiState.profileStatus = { type: 'success', message: '✓ ' + msg };
        toast(msg, 'success');
        refreshLeftRailAccountTab();
        renderView();
      };
      reader.readAsDataURL(file);
    }

    var pickAvatar = overlay.querySelector('#wsAcPickAvatarBtn');
    var avatarInput = overlay.querySelector('#wsAcAvatarInput');
    if (pickAvatar && avatarInput) {
      pickAvatar.addEventListener('click', function () { avatarInput.click(); });
      avatarInput.addEventListener('change', function () {
        var file = avatarInput.files && avatarInput.files[0];
        if (!file) return;
        var sess = client && typeof client.getCachedSessionSync === 'function' ? client.getCachedSessionSync() : null;
        if (client && sess && sess.token && uiState.snapshot && uiState.snapshot.user) {
          client.uploadMedia('avatar', file).then(function (res) {
            uiState.snapshot = res.snapshot;
            uiState.profileStatus = { type: 'success', message: '✓ 头像上传并同步成功' };
            toast('头像上传并同步成功', 'success');
            renderView();
          }).catch(function (err) {
            var errMsg = (err && err.message) || '上传失败';
            uiState.profileStatus = { type: 'error', message: '⚠ ' + errMsg };
            toast(errMsg, 'error');
            renderView();
          });
        } else {
          readMediaAsLocalDataUrl(file, 'avatarUrl');
        }
      });
    }

    var pickQr = overlay.querySelector('#wsAcPickQrBtn');
    var qrInput = overlay.querySelector('#wsAcQrInput');
    if (pickQr && qrInput) {
      pickQr.addEventListener('click', function () { qrInput.click(); });
      qrInput.addEventListener('change', function () {
        var file = qrInput.files && qrInput.files[0];
        if (!file) return;
        var sess = client && typeof client.getCachedSessionSync === 'function' ? client.getCachedSessionSync() : null;
        if (client && sess && sess.token && uiState.snapshot && uiState.snapshot.user) {
          client.uploadMedia('qrcode', file).then(function (res) {
            uiState.snapshot = res.snapshot;
            uiState.profileStatus = { type: 'success', message: '✓ 二维码上传并同步成功' };
            toast('二维码上传并同步成功', 'success');
            renderView();
          }).catch(function (err) {
            var errMsg = (err && err.message) || '上传失败';
            uiState.profileStatus = { type: 'error', message: '⚠ ' + errMsg };
            toast(errMsg, 'error');
            renderView();
          });
        } else {
          readMediaAsLocalDataUrl(file, 'qrcodeUrl');
        }
      });
    }

    overlay.querySelectorAll('.ws-ac-cycle-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextCycle = btn.getAttribute('data-cycle') === 'yearly' ? 'yearly' : 'monthly';
        if (nextCycle === uiState.billingCycle) return;
        uiState.billingCycle = nextCycle;
        renderView();
      });
    });

    overlay.querySelectorAll('.ws-ac-paymode-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextMode = btn.getAttribute('data-pay-mode') === 'pack' ? 'pack' : 'recharge';
        if (nextMode === uiState.wechatPayMode) return;
        uiState.wechatPayMode = nextMode;
        renderView();
      });
    });

    overlay.querySelectorAll('.ws-ac-buy-sub').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        var plan = btn.getAttribute('data-plan');
        var name = btn.getAttribute('data-name') || plan;
        var points = Number(btn.getAttribute('data-points') || 0);
        uiState.pendingConfirm = { kind: 'subscription', code: plan, name: name, points: points };
        renderView();
      });
    });

    var deleteAccBtn = overlay.querySelector('#wsAcDeleteAccountBtn');
    if (deleteAccBtn) {
      deleteAccBtn.addEventListener('click', function () {
        uiState.pendingConfirm = {
          kind: 'delete_account',
          code: 'delete_account',
          name: '删除云端账号与数据'
        };
        renderView();
      });
    }

    var confirmCancelBtn = overlay.querySelector('#wsAcConfirmCancelBtn');
    if (confirmCancelBtn) {
      confirmCancelBtn.addEventListener('click', function () {
        uiState.pendingConfirm = null;
        renderView();
      });
    }

    var confirmOkBtn = overlay.querySelector('#wsAcConfirmOkBtn');
    if (confirmOkBtn && client && uiState.pendingConfirm) {
      confirmOkBtn.addEventListener('click', function () {
        var pending = uiState.pendingConfirm;
        confirmOkBtn.disabled = true;
        if (pending.kind === 'delete_account') {
          if (typeof client.deleteAccount !== 'function') {
            confirmOkBtn.disabled = false;
            toast('当前版本不支持账号删除', 'error');
            return;
          }
          client.deleteAccount().then(function () {
            uiState.pendingConfirm = null;
            uiState.snapshot = null;
            uiState.activities = null;
            uiState.ledger = [];
            uiState.myPacks = [];
            uiState.referralSummary = null;
            uiState.loginStatus = null;
            toast('云端账号与数据已永久删除', 'success');
            renderView();
          }).catch(function (err) {
            confirmOkBtn.disabled = false;
            toast((err && err.message) || '删除账号失败', 'error');
          });
          return;
        }
        var prevMetrics = extractHeaderMetrics(uiState.snapshot);
        var originRect = captureElementRect(confirmOkBtn);
        var reqPromise = pending.kind === 'subscription'
          ? client.purchaseSubscription(pending.code)
          : client.purchasePack(pending.code, '', null);
        reqPromise.then(function (res) {
          uiState.pendingConfirm = null;
          if (pending.kind === 'subscription') {
            toast('订阅开通成功！', 'success');
          } else {
            toast('补充包购买成功！共享券码：' + (res.pack ? res.pack.shareCode : ''), 'success');
          }
          return applyMutationAndRefresh(prevMetrics, res && res.snapshot, { origin: originRect });
        }).catch(function (err) {
          confirmOkBtn.disabled = false;
          if (err && err.code === 'INSUFFICIENT_POINTS') {
            uiState.pendingConfirm = null;
            toast(isAppleIapMode() ? '积分不足，请先参与活动获取积分' : '积分不足，请先在下方充值积分或参与活动领分', 'error');
            renderView();
            var rechargeBox = overlay.querySelector('#wsAcRechargeBlock');
            if (rechargeBox && typeof rechargeBox.scrollIntoView === 'function') {
              try { rechargeBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
            }
          } else {
            toast((err && err.message) || '兑换失败', 'error');
          }
        });
      });
    }

    function startWechatOrderFlow(btn, pkg, opts) {
      btn.disabled = true;
      if (isAppleIapMode() && typeof client.purchaseAppleIAP === 'function') {
        var prevIapMetrics = extractHeaderMetrics(uiState.snapshot);
        var iapOrigin = captureElementRect(btn);
        client.purchaseAppleIAP(pkg).then(function (res) {
          toast('购买成功，权益已到账！', 'success');
          return applyMutationAndRefresh(prevIapMetrics, res && res.snapshot, { origin: iapOrigin });
        }).catch(function (err) {
          btn.disabled = false;
          if (err && err.cancelled) return;
          toast((err && err.message) || 'Apple 内购失败', 'error');
        });
        return;
      }
      client.createWechatOrder(pkg, opts).then(function (res) {
        uiState.activeWechatOrder = res;
        renderView();
        var modalEl = getViewRoot();
        var qrBox = modalEl ? modalEl.querySelector('#wsAcWechatQrBox') : null;
        if (qrBox && typeof qrBox.scrollIntoView === 'function') {
          try { qrBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
        }
        if (res.mode === 'wechat_v3') {
          stopOrderPolling();
          uiState.pollTimer = setInterval(function () {
            client.queryWechatOrder(res.outTradeNo).then(function (q) {
              if (q.order && q.order.status === 'paid') {
                stopOrderPolling();
                var curRoot = getViewRoot();
                var qrOrigin = captureElementRect(curRoot ? curRoot.querySelector('#wsAcWechatQrBox') : null);
                var prevPollMetrics = extractHeaderMetrics(uiState.snapshot);
                uiState.activeWechatOrder = null;
                toast('支付成功，权益已到账！', 'success');
                applyMutationAndRefresh(prevPollMetrics, q.snapshot, { origin: qrOrigin });
              }
            }).catch(function () {});
          }, 2500);
        }
      }).catch(function (err) {
        btn.disabled = false;
        toast((err && err.message) || '下单失败', 'error');
      });
    }

    overlay.querySelectorAll('.ws-ac-wechat-buy').forEach(function (btn) {
      btn.addEventListener('click', function () {
        startWechatOrderFlow(btn, btn.getAttribute('data-pkg'));
      });
    });

    overlay.querySelectorAll('.ws-ac-direct-pay').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pkg = btn.getAttribute('data-pkg');
        startWechatOrderFlow(btn, pkg, null);
      });
    });

    var restoreIapBtn = overlay.querySelector('#wsAcRestoreIapBtn');
    if (restoreIapBtn && client && typeof client.restoreAppleIAP === 'function') {
      restoreIapBtn.addEventListener('click', function () {
        var prevRestoreMetrics = extractHeaderMetrics(uiState.snapshot);
        var restoreOrigin = captureElementRect(restoreIapBtn);
        restoreIapBtn.disabled = true;
        restoreIapBtn.textContent = '正在恢复...';
        client.restoreAppleIAP().then(function (res) {
          var cnt = Number((res && res.restoredCount) || 0);
          toast(cnt > 0 ? ('已恢复 ' + cnt + ' 笔购买权益！') : '暂无需要恢复的购买记录', cnt > 0 ? 'success' : 'info');
          return applyMutationAndRefresh(prevRestoreMetrics, res && res.snapshot, { origin: restoreOrigin });
        }).catch(function (err) {
          restoreIapBtn.disabled = false;
          restoreIapBtn.textContent = '恢复购买';
          toast((err && err.message) || '恢复购买失败', 'error');
        });
      });
    }

    var sandboxBtn = overlay.querySelector('#wsAcSandboxPayBtn');
    if (sandboxBtn && client && uiState.activeWechatOrder) {
      sandboxBtn.addEventListener('click', function () {
        var prevSandboxMetrics = extractHeaderMetrics(uiState.snapshot);
        var sandboxOrigin = captureElementRect(sandboxBtn);
        sandboxBtn.disabled = true;
        client.confirmSandboxOrder(uiState.activeWechatOrder.outTradeNo).then(function (res) {
          uiState.activeWechatOrder = null;
          toast('沙箱充值到账！', 'success');
          return applyMutationAndRefresh(prevSandboxMetrics, res && res.snapshot, { origin: sandboxOrigin });
        }).catch(function (err) {
          sandboxBtn.disabled = false;
          toast(err.message || '模拟失败', 'error');
        });
      });
    }

    var refreshOrderBtn = overlay.querySelector('#wsAcRefreshOrderBtn');
    if (refreshOrderBtn && client && uiState.activeWechatOrder) {
      refreshOrderBtn.addEventListener('click', function () {
        var prevRefreshMetrics = extractHeaderMetrics(uiState.snapshot);
        var refreshOrigin = captureElementRect(refreshOrderBtn);
        client.queryWechatOrder(uiState.activeWechatOrder.outTradeNo).then(function (q) {
          if (q.order && q.order.status === 'paid') {
            stopOrderPolling();
            uiState.activeWechatOrder = null;
            toast('支付成功，积分已到账！', 'success');
            applyMutationAndRefresh(prevRefreshMetrics, q.snapshot, { origin: refreshOrigin });
          } else {
            toast('订单尚未支付，请扫码后重试', 'info');
          }
        }).catch(function (err) { toast(err.message || '查单失败', 'error'); });
      });
    }

    overlay.querySelectorAll('.ws-ac-act-pill').forEach(function (btn) {
      btn.onclick = function () {
        uiState.activityGroup = btn.getAttribute('data-act-group') || 'all';
        renderModal();
      };
    });

    overlay.querySelectorAll('.ws-ac-claim-activity').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!client || typeof client.claimActivity !== 'function') return;
        var taskCode = btn.getAttribute('data-task');
        var prevClaimMetrics = extractHeaderMetrics(uiState.snapshot);
        var claimOrigin = captureElementRect(btn);
        btn.disabled = true;
        client.claimActivity(taskCode).then(function (res) {
          if (res.activities) uiState.activities = res.activities;
          var msg = res.rewardLabel
            ? ('活动奖励已到账：' + res.rewardLabel + '！')
            : ('活动奖励到账 +' + Number(res.pointsAdded || 0).toLocaleString() + ' 积分！');
          toast(msg, 'success');
          return applyMutationAndRefresh(prevClaimMetrics, res && res.snapshot, { origin: claimOrigin });
        }).catch(function (err) {
          btn.disabled = false;
          toast((err && err.message) || '领取失败', 'error');
        });
      });
    });

    var redeemCardBtn = overlay.querySelector('#wsAcRedeemCardBtn');
    if (redeemCardBtn && client) {
      redeemCardBtn.addEventListener('click', function () {
        var code = (overlay.querySelector('#wsAcCardCodeInput') || {}).value || '';
        var prevCardMetrics = extractHeaderMetrics(uiState.snapshot);
        var cardOrigin = captureElementRect(redeemCardBtn);
        redeemCardBtn.disabled = true;
        client.redeemCard(code).then(function (res) {
          toast('兑换成功，入账 +' + res.pointsAdded + ' 积分', 'success');
          return applyMutationAndRefresh(prevCardMetrics, res && res.snapshot, { origin: cardOrigin });
        }).catch(function (err) {
          redeemCardBtn.disabled = false;
          toast(err.message || '兑换失败', 'error');
        });
      });
    }

    overlay.querySelectorAll('.ws-ac-buy-pack').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        var packCode = btn.getAttribute('data-pack');
        var name = btn.getAttribute('data-name') || packCode;
        var points = Number(btn.getAttribute('data-points') || 0);
        uiState.pendingConfirm = { kind: 'pack', code: packCode, name: name, points: points };
        renderView();
      });
    });

    var redeemShareBtn = overlay.querySelector('#wsAcRedeemShareBtn');
    if (redeemShareBtn && client) {
      redeemShareBtn.addEventListener('click', function () {
        var code = (overlay.querySelector('#wsAcShareCodeInput') || {}).value || '';
        var prevShareMetrics = extractHeaderMetrics(uiState.snapshot);
        var shareOrigin = captureElementRect(redeemShareBtn);
        redeemShareBtn.disabled = true;
        client.redeemShareCode(code).then(function (res) {
          toast('团队共享券码登记成功！', 'success');
          return applyMutationAndRefresh(prevShareMetrics, res && res.snapshot, { origin: shareOrigin });
        }).catch(function (err) {
          redeemShareBtn.disabled = false;
          toast(err.message || '登记失败', 'error');
        });
      });
    }

    overlay.querySelectorAll('.ws-ac-toggle-share').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id');
        var next = btn.getAttribute('data-next') === '1';
        client.updatePack(id, { shareEnabled: next }).then(function () {
          toast(next ? '已开启共享' : '已暂停共享', 'success');
          return ensureLoadedData();
        }).then(renderView).catch(function (err) { toast(err.message || '操作失败', 'error'); });
      });
    });

    overlay.querySelectorAll('.ws-ac-view-usage').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id');
        client.getPackUsage(id).then(function (res) {
          uiState.selectedPackUsage = res;
          renderView();
        }).catch(function (err) { toast(err.message || '读取失败', 'error'); });
      });
    });

    overlay.querySelectorAll('.ws-ac-toggle-member').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var packId = btn.getAttribute('data-pack');
        var memberId = btn.getAttribute('data-member');
        var nextStatus = btn.getAttribute('data-next');
        client.updatePackMember(packId, memberId, { status: nextStatus }).then(function () {
          return client.getPackUsage(packId);
        }).then(function (res) {
          uiState.selectedPackUsage = res;
          toast('成员状态已更新', 'success');
          renderView();
        }).catch(function (err) { toast(err.message || '操作失败', 'error'); });
      });
    });

    var bindInviteBtn = overlay.querySelector('#wsAcBindInviteBtn');
    if (bindInviteBtn && client) {
      bindInviteBtn.addEventListener('click', function () {
        var code = (overlay.querySelector('#wsAcBindInviteInput') || {}).value || '';
        var prevBindMetrics = extractHeaderMetrics(uiState.snapshot);
        var bindOrigin = captureElementRect(bindInviteBtn);
        bindInviteBtn.disabled = true;
        client.bindReferral(code).then(function (res) {
          if (Number(res.pendingActivationPoints || 0) > 0) {
            toast('绑定成功！双方先得 +' + res.inviteePoints + ' 积分，完成首份建议书或检视再解锁 +' + res.pendingActivationPoints + ' 积分', 'success');
          } else {
            toast('绑定成功，双方各获得 +' + res.inviteePoints + ' 积分！', 'success');
          }
          return applyMutationAndRefresh(prevBindMetrics, res && res.snapshot, { origin: bindOrigin });
        }).catch(function (err) {
          bindInviteBtn.disabled = false;
          toast(err.message || '绑定失败', 'error');
        });
      });
    }

    overlay.querySelectorAll('.ws-ac-copy-text').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var text = btn.getAttribute('data-copy') || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            toast('已复制：' + text, 'success');
          }).catch(function () {});
        }
      });
    });

    if (uiState.activeTab === 'strategy') {
      bindStrategyHallEvents(overlay);
    }
  }

  function copyStrategyText(text, label) {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast((label || '策略代码') + '已复制到剪贴板', 'success');
      }).catch(function () {
        toast('复制成功：' + String(text).slice(0, 32), 'info');
      });
    } else {
      toast('已生成策略代码：' + String(text).slice(0, 32), 'info');
    }
  }

  function collectDraftFromOverlay(overlay) {
    var draft = ensureStrategyDraft();
    var nameInp = overlay.querySelector('#wsAcStratName');
    var descInp = overlay.querySelector('#wsAcStratDesc');
    var narInp = overlay.querySelector('#wsAcStratNarrative');
    if (nameInp) draft.name = String(nameInp.value || '').trim() || '我的推荐策略';
    if (descInp) draft.description = String(descInp.value || '').trim();
    if (narInp) draft.narrative = String(narInp.value || '').trim();
    var rows = overlay.querySelectorAll('.ws-ac-strat-row');
    var nextRules = [];
    rows.forEach(function (row) {
      var val = function (sel) {
        var el = row.querySelector(sel);
        return el ? String(el.value || '').trim() : '';
      };
      nextRules.push({
        demand: val('.js-ac-r-demand') || 'pension',
        minAge: Number(val('.js-ac-r-minage') || 0),
        maxAge: Number(val('.js-ac-r-maxage') || 105),
        minBudget: Number(val('.js-ac-r-minbudget') || 0),
        maxBudget: Number(val('.js-ac-r-maxbudget') || 0),
        productName: val('.js-ac-r-pname'),
        productCode: val('.js-ac-r-pcode'),
        paymentPeriod: val('.js-ac-r-pay'),
        payoutAge: val('.js-ac-r-payout') ? Number(val('.js-ac-r-payout')) : null,
        coveragePeriod: val('.js-ac-r-cov'),
        amountMode: val('.js-ac-r-mode') || 'premium',
        amountValue: Number(val('.js-ac-r-amt') || 0),
        riders: val('.js-ac-r-riders').split(/[,，、]+/).map(function (x) { return x.trim(); }).filter(Boolean),
        reason: val('.js-ac-r-reason')
      });
    });
    draft.rules = nextRules;
    return draft;
  }

  function bindStrategyHallEvents(overlay) {
    var ai = getAiClient();
    if (!ai) return;

    var copyActiveBtn = overlay.querySelector('#wsAcCopyActiveStratBtn');
    if (copyActiveBtn) {
      copyActiveBtn.onclick = function () {
        var act = ai.getActiveStrategy();
        var code = (act.shareCode && /^WS-/.test(act.shareCode)) ? act.shareCode : ai.encodeStrategyCode(act);
        copyStrategyText(code, '当前策略代码');
      };
    }

    var syncCloudBtn = overlay.querySelector('#wsAcSyncCloudStratBtn');
    if (syncCloudBtn) {
      syncCloudBtn.onclick = function () {
        syncCloudBtn.disabled = true;
        ai.fetchAiConfig(true).then(function () {
          var cloud = ai.resetActiveStrategyToCloud();
          uiState.strategyDraft = JSON.parse(JSON.stringify(cloud));
          toast('已从 Cloudflare 同步最新推荐偏好', 'success');
          renderView();
        }).catch(function (err) {
          syncCloudBtn.disabled = false;
          toast((err && err.message) || '同步失败（请先登录）', 'error');
        });
      };
    }

    var resetBtn = overlay.querySelector('#wsAcResetStratBtn');
    if (resetBtn) {
      resetBtn.onclick = function () {
        var def = ai.resetActiveStrategyToCloud();
        uiState.strategyDraft = JSON.parse(JSON.stringify(def));
        toast('已恢复默认推荐策略', 'info');
        renderView();
      };
    }

    var importBtn = overlay.querySelector('#wsAcImportCodeBtn');
    if (importBtn) {
      importBtn.onclick = function () {
        var inp = overlay.querySelector('#wsAcImportCodeInput');
        var code = inp ? String(inp.value || '').trim() : '';
        if (!code) {
          toast('请输入策略代码', 'info');
          return;
        }
        importBtn.disabled = true;
        ai.fetchStrategyByCode(code).then(function (strat) {
          ai.saveActiveStrategy(strat);
          if (strat.shareCode || strat.id) ai.markStrategyUsed(strat.shareCode || strat.id);
          uiState.strategyDraft = JSON.parse(JSON.stringify(strat));
          toast('已导入并启用策略：' + strat.name, 'success');
          renderView();
        }).catch(function (err) {
          importBtn.disabled = false;
          toast((err && err.message) || '导入策略失败', 'error');
        });
      };
    }

    var addRuleBtn = overlay.querySelector('#wsAcAddRuleBtn');
    if (addRuleBtn) {
      addRuleBtn.onclick = function () {
        var draft = collectDraftFromOverlay(overlay);
        draft.rules.push({
          demand: 'critical_illness',
          minAge: 18,
          maxAge: 55,
          minBudget: 0,
          maxBudget: 0,
          productName: '友如意重疾保障计划',
          productCode: '',
          amountMode: 'coverage',
          amountValue: 500000,
          paymentPeriod: '20年',
          coveragePeriod: '终身',
          payoutAge: null,
          riders: ['恶性肿瘤多次赔'],
          reason: ''
        });
        renderView();
      };
    }

    overlay.querySelectorAll('.js-ac-del-rule').forEach(function (btn) {
      btn.onclick = function () {
        var draft = collectDraftFromOverlay(overlay);
        var idx = Number(btn.getAttribute('data-idx'));
        if (draft.rules.length <= 1) {
          toast('至少保留 1 条规则', 'info');
          return;
        }
        draft.rules.splice(idx, 1);
        renderView();
      };
    });

    var saveStratBtn = overlay.querySelector('#wsAcSaveStratBtn');
    if (saveStratBtn) {
      saveStratBtn.onclick = function () {
        var draft = collectDraftFromOverlay(overlay);
        draft.source = 'custom';
        ai.saveMyStrategy(draft);
        ai.saveActiveStrategy(draft);
        toast('已保存并启用端侧推荐策略：' + draft.name, 'success');
        renderView();
      };
    }

    var copyDraftBtn = overlay.querySelector('#wsAcCopyDraftCodeBtn');
    if (copyDraftBtn) {
      copyDraftBtn.onclick = function () {
        var draft = collectDraftFromOverlay(overlay);
        var code = ai.encodeStrategyCode(draft);
        copyStrategyText(code, '离线分享策略码');
      };
    }

    overlay.querySelectorAll('.js-ac-open-public-hall').forEach(function (btn) {
      btn.onclick = function () {
        if (typeof window !== 'undefined' && typeof window.open === 'function') {
          window.open('https://wonder-sis.defu.wang/strategies', '_blank', 'noopener,noreferrer');
        }
      };
    });

    var parseNarrativeBtn = overlay.querySelector('#wsAcParseNarrativeBtn');
    if (parseNarrativeBtn) {
      parseNarrativeBtn.onclick = function () {
        var narEl = overlay.querySelector('#wsAcStratNarrative');
        var narText = narEl ? String(narEl.value || '').trim() : '';
        if (!narText) {
          toast('请先填写策略文字描述', 'info');
          return;
        }
        parseNarrativeBtn.disabled = true;
        parseNarrativeBtn.textContent = '整理中...';
        ai.parseStrategyNarrative(narText).then(function (res) {
          var draft = collectDraftFromOverlay(overlay);
          draft.narrative = narText;
          if (res && Array.isArray(res.rules) && res.rules.length > 0) {
            draft.rules = res.rules;
            uiState.strategyDraft = draft;
            toast('已整理为 ' + res.rules.length + ' 条结构化 JSON 规则', 'success');
          } else {
            toast('未识别出明确规则，请补充人群/预算/产品关键词', 'info');
          }
          renderView();
        }).catch(function (err) {
          parseNarrativeBtn.disabled = false;
          parseNarrativeBtn.textContent = '整理文字为 JSON 规则';
          toast((err && err.message) || '整理失败', 'error');
        });
      };
    }

    overlay.querySelectorAll('.js-ac-hall-fork').forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute('data-hall-idx'));
        var list = Array.isArray(uiState.strategyHallList) && uiState.strategyHallList.length > 0
          ? uiState.strategyHallList
          : [ai.getBuiltinDefaultStrategy()];
        var st = list[idx];
        if (!st) return;
        btn.disabled = true;
        ai.forkSharedStrategy(st.id || st.shareCode).then(function (forked) {
          uiState.strategyDraft = JSON.parse(JSON.stringify(forked));
          toast('已 Fork 副本到你的策略库：' + forked.name, 'success');
          return ai.fetchStrategyHall(uiState.strategyHallQuery);
        }).then(function (list2) {
          uiState.strategyHallList = list2;
          renderView();
        }).catch(function (err) {
          btn.disabled = false;
          toast((err && err.message) || 'Fork 失败（请先登录）', 'error');
        });
      };
    });

    overlay.querySelectorAll('.js-ac-hall-pr').forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute('data-hall-idx'));
        var list = Array.isArray(uiState.strategyHallList) ? uiState.strategyHallList : [];
        var st = list[idx];
        if (!st || !st.parentId) return;
        btn.disabled = true;
        ai.submitStrategyPr(st.parentId, {
          sourceStrategyId: st.id,
          title: '优化「' + st.name.replace(/（我的微调）$/, '') + '」配置思路',
          message: '基于 Fork 副本微调，提交原作者确认合并。',
          proposedNarrative: st.narrative || '',
          proposedRules: st.rules || []
        }).then(function () {
          toast('已提交 Merge 请求给原作者确认', 'success');
          btn.disabled = false;
        }).catch(function (err) {
          btn.disabled = false;
          toast((err && err.message) || '提交合并请求失败', 'error');
        });
      };
    });

    var publishBtn = overlay.querySelector('#wsAcPublishHallBtn');
    if (publishBtn) {
      publishBtn.onclick = function () {
        var draft = collectDraftFromOverlay(overlay);
        publishBtn.disabled = true;
        ai.publishStrategyToHall(draft).then(function (published) {
          ai.saveActiveStrategy(published);
          uiState.strategyDraft = JSON.parse(JSON.stringify(published));
          copyStrategyText(published.shareCode, '策略短码 ' + published.shareCode);
          return ai.fetchStrategyHall(uiState.strategyHallQuery);
        }).then(function (list) {
          uiState.strategyHallList = list;
          renderView();
        }).catch(function (err) {
          publishBtn.disabled = false;
          toast((err && err.message) || '发布失败（可点击「复制分享代码」离线分享）', 'error');
        });
      };
    }

    var refreshHallBtn = overlay.querySelector('#wsAcHallRefreshBtn');
    if (refreshHallBtn) {
      refreshHallBtn.onclick = function () {
        var qInp = overlay.querySelector('#wsAcHallSearchInput');
        uiState.strategyHallQuery = qInp ? String(qInp.value || '').trim() : '';
        refreshHallBtn.disabled = true;
        ai.fetchStrategyHall(uiState.strategyHallQuery).then(function (list) {
          uiState.strategyHallList = list;
          renderView();
        }).catch(function () {
          refreshHallBtn.disabled = false;
        });
      };
    }

    overlay.querySelectorAll('.js-ac-hall-load').forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute('data-hall-idx'));
        var list = Array.isArray(uiState.strategyHallList) && uiState.strategyHallList.length > 0
          ? uiState.strategyHallList
          : [ai.getBuiltinDefaultStrategy()];
        var st = list[idx];
        if (!st) return;
        var loaded = Object.assign({}, st, { source: 'hall' });
        ai.saveActiveStrategy(loaded);
        ai.markStrategyUsed(st.shareCode || st.id);
        uiState.strategyDraft = JSON.parse(JSON.stringify(loaded));
        toast('已加载并启用大厅策略：' + st.name, 'success');
        renderView();
      };
    });

    overlay.querySelectorAll('.js-ac-hall-copy').forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute('data-hall-idx'));
        var list = Array.isArray(uiState.strategyHallList) && uiState.strategyHallList.length > 0
          ? uiState.strategyHallList
          : [ai.getBuiltinDefaultStrategy()];
        var st = list[idx];
        if (!st) return;
        var code = st.shareCode || ai.encodeStrategyCode(st);
        copyStrategyText(code, '策略代码 ' + code);
      };
    });

    overlay.querySelectorAll('.js-ac-hall-del').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-hall-id');
        if (!id) return;
        ai.deleteSharedStrategyFromHall(id).then(function () {
          toast('已删除大厅策略', 'info');
          return ai.fetchStrategyHall(uiState.strategyHallQuery);
        }).then(function (list) {
          uiState.strategyHallList = list;
          renderView();
        }).catch(function (err) {
          toast((err && err.message) || '删除失败', 'error');
        });
      };
    });
  }

  function syncUrlTabParam(tabId) {
    if (!isStandaloneAccountPage()) return;
    if (typeof window === 'undefined' || !window.history || typeof window.history.replaceState !== 'function' || !window.location) return;
    try {
      var u = new URL(window.location.href);
      u.searchParams.set('tab', normalizeTab(tabId));
      window.history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) {}
  }

  function mountPage(container, defaultTab) {
    uiState.pageMode = true;
    uiState.containerEl = container || getViewRoot();
    uiState.activeTab = normalizeTab(defaultTab);
    uiState.open = true;
    uiState.loginStatus = null;
    uiState.profileStatus = null;
    uiState.pendingConfirm = null;
    renderView();
    var seq = ++uiState.loadSeq;
    ensureLoadedData().then(function () {
      if (!uiState.open || seq !== uiState.loadSeq) return;
      if (shouldDeferBackgroundRerender(getViewRoot())) return;
      renderView();
    });
  }

  function open(defaultTab) {
    var normalized = normalizeTab(defaultTab);
    if (!isStandaloneAccountPage()) {
      return openAccountPage(normalized);
    }
    uiState.pageMode = true;
    uiState.activeTab = normalized;
    uiState.open = true;
    uiState.loginStatus = null;
    uiState.profileStatus = null;
    syncUrlTabParam(normalized);
    renderView();
    var seq = ++uiState.loadSeq;
    ensureLoadedData().then(function () {
      if (!uiState.open || seq !== uiState.loadSeq) return;
      if (shouldDeferBackgroundRerender(getViewRoot())) return;
      renderView();
    });
  }

  function makeUserRightsSvg() {
    return '<svg class="ws-rail-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>' +
      '<circle cx="12" cy="7" r="4"></circle>' +
      '</svg>';
  }

  function ensureBottomMarker(ul) {
    if (!ul) return;
    var items = ul.querySelectorAll ? ul.querySelectorAll('li') : [];
    var firstBottom = null;
    var bestOrder = 9999;
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!item || !item.classList) continue;
      var isBottom = item.classList.contains('goodStart') ||
        item.classList.contains(RAIL_ITEM_CLASS);
      if (!isBottom) continue;
      var styleDisp = item.style && item.style.display;
      var attrStyle = item.getAttribute ? String(item.getAttribute('style') || '') : '';
      if (styleDisp === 'none' || /display\s*:\s*none/i.test(attrStyle)) continue;
      var ord = item.classList.contains(RAIL_ITEM_CLASS) ? 90 : 95;
      if (ord < bestOrder) {
        bestOrder = ord;
        firstBottom = item;
      }
    }
    for (var j = 0; j < items.length; j++) {
      var other = items[j];
      if (!other || !other.classList) continue;
      if (other !== firstBottom && other.classList.contains('ws-rail-bottom-first')) {
        other.classList.remove('ws-rail-bottom-first');
      }
    }
    if (firstBottom && firstBottom.classList && !firstBottom.classList.contains('ws-rail-bottom-first')) {
      firstBottom.classList.add('ws-rail-bottom-first');
    }
    if (ul.classList && typeof document !== 'undefined') {
      var cancelBtn = typeof document.getElementById === 'function'
        ? document.getElementById('cancelAction')
        : (document.querySelector ? document.querySelector('#cancelAction') : null);
      var hasFixedLogout = !!(cancelBtn && cancelBtn.parentNode !== ul.parentNode);
      if (ul.classList.contains('ws-has-fixed-logout') !== hasFixedLogout) {
        if (hasFixedLogout) ul.classList.add('ws-has-fixed-logout');
        else ul.classList.remove('ws-has-fixed-logout');
      }
    }
  }

  var isSyncingAcRail = false;
  var acRailSyncTimer = null;
  var lastAcRailSyncAt = 0;
  var homeBannerSessionBound = false;

  function buildHomeBannerSummary(snap) {
    var hasUser = !!(snap && snap.user);
    var quota = (snap && snap.poiQuota) || {};
    var planLabel = '未同步账号';
    var planClass = 'is-guest';
    var durationText = '点击右侧同步云端权益';
    var durationSub = '';

    if (hasUser) {
      var mem = resolveMembershipSummary(snap);
      planLabel = mem.tier === 'trial' ? mem.planTitle : mem.badgeText;
      planClass = mem.planClass;
      durationText = mem.remainingMain;
      durationSub = mem.shortDateSub;
    }

    return {
      hasUser: hasUser,
      agentCode: hasUser ? String(snap.user.agentCode || '') : '',
      planLabel: planLabel,
      planClass: planClass,
      durationText: durationText,
      durationSub: typeof durationSub !== 'undefined' ? durationSub : '',
      pointsText: hasUser ? Number(snap.user.pointsBalance || 0).toLocaleString() : '--',
      quotaText: hasUser ? (Number(quota.total || 0) + ' 次') : '--'
    };
  }

  function renderHomeMembershipBanner(overrideSnap) {
    if (typeof document === 'undefined') return false;
    var cont = document.querySelector('.landing_page .landing_page_cont');
    var list = cont ? cont.querySelector('ul.cle') : null;
    if (!cont || !list) return false;

    var client = getClient();
    var snap = overrideSnap !== undefined
      ? overrideSnap
      : (uiState.snapshot || (client && typeof client.getCachedSnapshot === 'function' ? client.getCachedSnapshot() : null));
    var summary = buildHomeBannerSummary(snap);

    var banner = document.getElementById(HOME_BANNER_ID);
    if (!banner) {
      banner = document.createElement('div');
      banner.id = HOME_BANNER_ID;
      cont.insertBefore(banner, list);
    }
    banner.className = 'ws-home-account-banner ' + summary.planClass;

    banner.innerHTML = [
      '<div class="ws-home-account-left">',
      '<div class="ws-home-identity">',
      '<span class="ws-home-plan-badge ' + summary.planClass + '">' + esc(summary.planLabel) + '</span>',
      '</div>',
      '<div class="ws-home-account-stats">',
      '<div class="ws-home-stat-pill is-time">',
      '<span class="ws-home-stat-ico" aria-hidden="true">⏱️</span>',
      '<div class="ws-home-stat-meta"><span class="ws-home-stat-k">剩余时间</span><strong class="ws-home-stat-v">' + esc(summary.durationText) + (summary.durationSub ? '<span class="ws-home-stat-sub"> · ' + esc(summary.durationSub) + '</span>' : '') + '</strong></div>',
      '</div>',
      '<div class="ws-home-stat-pill is-points">',
      '<span class="ws-home-stat-ico" aria-hidden="true">💎</span>',
      '<div class="ws-home-stat-meta"><span class="ws-home-stat-k">可用积分</span><strong class="ws-home-stat-v">' + esc(summary.pointsText) + '</strong></div>',
      '</div>',
      '<div class="ws-home-stat-pill is-quota">',
      '<span class="ws-home-stat-ico" aria-hidden="true">🛡️</span>',
      '<div class="ws-home-stat-meta"><span class="ws-home-stat-k">保单检视</span><strong class="ws-home-stat-v">' + esc(summary.quotaText) + '</strong></div>',
      '</div>',
      '</div>',
      '</div>',
      '<div class="ws-home-account-actions">',
      '<button type="button" class="ws-home-account-btn" data-ws-home-tab="profile">名片配置</button>',
      '<button type="button" class="ws-home-account-btn is-primary" data-ws-home-tab="subscription">' + (summary.hasUser ? '会员与积分' : '同步账号') + '</button>',
      '</div>'
    ].join('');

    if (!banner.dataset || banner.dataset.wsBound !== '1') {
      if (banner.dataset) banner.dataset.wsBound = '1';
      banner.addEventListener('click', function (e) {
        var btn = e && e.target && e.target.closest ? e.target.closest('[data-ws-home-tab]') : null;
        if (!btn) return;
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        var tab = btn.getAttribute('data-ws-home-tab') || 'subscription';
        open(tab);
      });
    }
    return true;
  }

  function refreshHomeMembershipData() {
    var client = getClient();
    if (!client) return;
    if (!homeBannerSessionBound && typeof client.onSessionChange === 'function') {
      homeBannerSessionBound = true;
      client.onSessionChange(function (sess) {
        if (sess && sess.snapshot) {
          uiState.snapshot = sess.snapshot;
        }
        renderHomeMembershipBanner(uiState.snapshot);
      });
    }
    ensureLoadedData().then(function () {
      renderHomeMembershipBanner(uiState.snapshot);
    }).catch(function () {});
  }

  function resolveAccountAvatarUrl(overrideSnap) {
    var client = getClient();
    var snap = overrideSnap !== undefined
      ? overrideSnap
      : (uiState.snapshot || (client && typeof client.getCachedSnapshot === 'function' ? client.getCachedSnapshot() : null));
    var merged = getMergedProfile(snap);
    var url = merged && merged.avatarUrl ? String(merged.avatarUrl).trim() : '';
    if (!url) {
      try {
        if (typeof localStorage !== 'undefined' && localStorage) {
          url = String(localStorage.getItem('poi_agent_avatar') || '').trim();
        }
      } catch (e) {}
    }
    return url;
  }

  function setIconElContent(iconEl, overrideSnap) {
    if (!iconEl || typeof document === 'undefined') return;
    var avatarUrl = resolveAccountAvatarUrl(overrideSnap);
    if (avatarUrl) {
      var curImg = iconEl.querySelector ? iconEl.querySelector('.ws-rail-avatar') : null;
      if (curImg && curImg.getAttribute && curImg.getAttribute('src') === avatarUrl) {
        return;
      }
      iconEl.innerHTML = '';
      if (Array.isArray(iconEl.children)) iconEl.children.length = 0;
      var img = document.createElement('img');
      img.className = 'ws-rail-avatar';
      img.setAttribute('src', avatarUrl);
      img.setAttribute('alt', '用户头像');
      iconEl.appendChild(img);
      return;
    }
    if (Array.isArray(iconEl.children) && iconEl.children.length > 0) {
      iconEl.children.length = 0;
    }
    iconEl.innerHTML = makeUserRightsSvg();
  }

  function refreshLeftRailAccountTab(overrideSnap) {
    if (typeof document === 'undefined') return;
    var tab = document.querySelector ? document.querySelector('.' + RAIL_ITEM_CLASS) : null;
    if (!tab) return;
    var iconEl = tab.querySelector ? tab.querySelector('.ws-rail-icon') : null;
    if (iconEl) {
      setIconElContent(iconEl, overrideSnap);
    }
    var labelEl = tab.querySelector ? tab.querySelector('p') : null;
    if (labelEl && labelEl.textContent !== '用户中心') {
      labelEl.textContent = '用户中心';
    }
  }

  function ensureLeftRailAccountTab() {
    if (typeof document === 'undefined' || isSyncingAcRail) return;
    isSyncingAcRail = true;
    try {
      var ul = document.querySelector('ul.left-header');
      if (!ul) return;
      if (ul.querySelector('.' + RAIL_ITEM_CLASS)) {
        refreshLeftRailAccountTab();
        ensureBottomMarker(ul);
        return;
      }
      var hasNavItem = false;
      for (var i = 0; i < (ul.children || []).length; i++) {
        var ch = ul.children[i];
        if (ch && ch.tagName === 'LI' && !ch.classList.contains('logoArea')) {
          hasNavItem = true;
          break;
        }
      }
      if (!hasNavItem) return;

      var li = document.createElement('li');
      li.className = RAIL_ITEM_CLASS + ' left-header ws-rail-item';
      li.setAttribute('role', 'button');
      li.setAttribute('tabindex', '0');
      li.setAttribute('title', '用户中心与权益配置');
      var iconSpan = document.createElement('span');
      iconSpan.className = 'ws-rail-icon';
      iconSpan.setAttribute('aria-hidden', 'true');
      setIconElContent(iconSpan);
      var labelP = document.createElement('p');
      labelP.textContent = '用户中心';
      li.appendChild(iconSpan);
      li.appendChild(labelP);
      li.addEventListener('click', function (e) {
        if (e && e.preventDefault) e.preventDefault();
        if (e && e.stopPropagation) e.stopPropagation();
        open('profile');
      });
      ul.appendChild(li);
      ensureBottomMarker(ul);
    } finally {
      if (typeof window !== 'undefined' && window.__wsAcRailObserver && typeof window.__wsAcRailObserver.takeRecords === 'function') {
        window.__wsAcRailObserver.takeRecords();
      }
      isSyncingAcRail = false;
    }
  }

  function init(page) {
    if (page === 'login' || typeof document === 'undefined') return;
    lastAcRailSyncAt = Date.now();
    if (page === 'home') {
      renderHomeMembershipBanner();
      refreshHomeMembershipData();
      if (typeof MutationObserver === 'function' && !window.__wsAcHomeObserver && document.body) {
        window.__wsAcHomeObserver = new MutationObserver(function () {
          if (!document.getElementById(HOME_BANNER_ID)) {
            renderHomeMembershipBanner();
          }
        });
        window.__wsAcHomeObserver.observe(document.body, { childList: true, subtree: true });
      }
      return;
    }
    ensureLeftRailAccountTab();
    var client = getClient();
    if (client && typeof client.loadSession === 'function') {
      client.loadSession().then(function (sess) {
        if (sess && sess.snapshot) {
          uiState.snapshot = sess.snapshot;
          refreshLeftRailAccountTab(sess.snapshot);
        }
      }).catch(function () {});
    }
    if (client && typeof client.onSessionChange === 'function' && !window.__wsAcRailSessionBound) {
      window.__wsAcRailSessionBound = true;
      client.onSessionChange(function (sess) {
        if (sess && sess.snapshot) {
          uiState.snapshot = sess.snapshot;
        }
        refreshLeftRailAccountTab(sess && sess.snapshot);
      });
    }
    if (typeof MutationObserver === 'function' && !window.__wsAcRailObserver) {
      var target = document.querySelector('.left_bar_lef') ||
        document.querySelector('.headUl') ||
        document.querySelector('.left_bar') ||
        document.body;
      if (target) {
        window.__wsAcRailObserver = new MutationObserver(function () {
          if (isSyncingAcRail) return;
          var now = Date.now();
          if (now - lastAcRailSyncAt < 24) {
            if (!acRailSyncTimer) {
              acRailSyncTimer = setTimeout(function () {
                acRailSyncTimer = null;
                lastAcRailSyncAt = Date.now();
                ensureLeftRailAccountTab();
              }, 30);
            }
            return;
          }
          lastAcRailSyncAt = now;
          ensureLeftRailAccountTab();
        });
        window.__wsAcRailObserver.observe(target, { childList: true, subtree: true });
      }
    }
  }

  var api = {
    init: init,
    mountPage: mountPage,
    open: open,
    close: close,
    buildAccountPageUrl: buildAccountPageUrl,
    _renderHomeMembershipBanner: renderHomeMembershipBanner,
    _refreshLeftRailAccountTab: refreshLeftRailAccountTab,
    _renderStrategyHallTab: renderStrategyHallTab,
    _extractHeaderMetrics: extractHeaderMetrics,
    _computeHeaderAnimationPlan: computeHeaderAnimationPlan
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.AccountCenter = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
