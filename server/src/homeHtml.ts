export function renderHomePageHtml(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WonderSIS — 友邦 NewSIS 私人银行级建议书与保单检视工作台</title>
  <meta name="description" content="WonderSIS 为友邦 NewSIS 打造的现代化工作台，支持 Chrome / Edge 扩展与 iPadOS 独立 App，提供精算级 IRR / 折合单利测算、4 大交互图表、专业 Excel 导出与本地保单检视缺口分析。" />
  <style>
    :root {
      --canvas: #F7F6F4;
      --surface: #FFFFFF;
      --surface-subtle: #F2F0EC;
      --obsidian: #141821;
      --obsidian-soft: #1E2433;
      --crimson: #C8102E;
      --crimson-dark: #9E0B23;
      --crimson-soft: #FFF1F3;
      --gold: #B4832E;
      --gold-soft: #FDF8EC;
      --emerald: #0D7A56;
      --emerald-soft: #ECFDF5;
      --text: #141821;
      --text-secondary: #525866;
      --muted: #7C8291;
      --border: #E6E4E0;
      --radius-lg: 20px;
      --radius-md: 14px;
      --shadow-sm: 0 2px 10px rgba(20, 24, 33, 0.04);
      --shadow-md: 0 12px 32px rgba(20, 24, 33, 0.07);
      --shadow-lg: 0 24px 60px rgba(20, 24, 33, 0.14);
    }

    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      background: var(--canvas);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
      font-size: 15px;
      line-height: 1.65;
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; text-decoration: none; }

    .container {
      width: 100%;
      max-width: 1180px;
      margin: 0 auto;
      padding: 0 24px;
    }

    /* Sticky Navbar */
    .nav-wrap {
      position: sticky;
      top: 0;
      z-index: 100;
      background: rgba(247, 246, 244, 0.86);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border-bottom: 1px solid rgba(230, 228, 224, 0.85);
    }
    .nav {
      height: 68px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-weight: 800;
      font-size: 18px;
      letter-spacing: -0.02em;
      color: var(--obsidian);
    }
    .brand-mark {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: linear-gradient(135deg, var(--crimson) 0%, var(--crimson-dark) 100%);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      box-shadow: 0 4px 12px rgba(200, 16, 46, 0.25);
    }
    .ver-pill {
      font-size: 11px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--crimson-soft);
      color: var(--crimson);
      border: 1px solid rgba(200, 16, 46, 0.16);
      font-variant-numeric: tabular-nums;
    }
    .nav-links {
      display: flex;
      align-items: center;
      gap: 28px;
      font-size: 14px;
      font-weight: 600;
      color: var(--text-secondary);
    }
    .nav-links a:hover { color: var(--crimson); }
    .nav-actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    /* Buttons */
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 10px 20px;
      border-radius: 999px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      border: 1px solid transparent;
      transition: transform 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
    }
    .btn:active { transform: translateY(1px); }
    .btn-primary {
      background: linear-gradient(135deg, var(--crimson) 0%, var(--crimson-dark) 100%);
      color: #fff;
      box-shadow: 0 6px 18px rgba(200, 16, 46, 0.24);
    }
    .btn-primary:hover { box-shadow: 0 8px 22px rgba(200, 16, 46, 0.34); transform: translateY(-1px); }
    .btn-secondary {
      background: var(--surface);
      color: var(--obsidian);
      border-color: var(--border);
      box-shadow: var(--shadow-sm);
    }
    .btn-secondary:hover { border-color: #CFCBC4; background: #FDFCFB; }
    .btn-lg { padding: 13px 26px; font-size: 15px; }

    /* Hero */
    .hero {
      padding: 68px 0 60px;
      position: relative;
      overflow: hidden;
    }
    .hero-grid {
      display: grid;
      grid-template-columns: 1.08fr 0.92fr;
      gap: 44px;
      align-items: center;
    }
    .eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 5px 14px;
      border-radius: 999px;
      background: var(--surface);
      border: 1px solid var(--border);
      font-size: 12.5px;
      font-weight: 700;
      color: var(--crimson);
      box-shadow: var(--shadow-sm);
      margin-bottom: 18px;
    }
    .eyebrow-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--emerald);
      box-shadow: 0 0 0 3px rgba(13, 122, 86, 0.16);
    }
    .hero h1 {
      margin: 0 0 18px;
      font-size: clamp(32px, 4.1vw, 46px);
      line-height: 1.16;
      font-weight: 800;
      letter-spacing: -0.025em;
      color: var(--obsidian);
    }
    .hero h1 .accent { color: var(--crimson); }
    .hero-sub {
      margin: 0 0 28px;
      font-size: 16.5px;
      color: var(--text-secondary);
      line-height: 1.7;
      max-width: 560px;
    }
    .hero-cta {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 26px;
    }
    .trust-row {
      display: flex;
      flex-wrap: wrap;
      gap: 18px;
      font-size: 13px;
      font-weight: 600;
      color: var(--text-secondary);
    }
    .trust-item {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .trust-item svg { color: var(--emerald); flex-shrink: 0; }

    /* Hero Workbench Mock */
    .mock-shell {
      background: var(--obsidian);
      border-radius: 22px;
      padding: 18px;
      color: #fff;
      box-shadow: var(--shadow-lg);
      border: 1px solid rgba(255, 255, 255, 0.08);
      position: relative;
    }
    .mock-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 14px;
      padding-bottom: 12px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .mock-dots { display: flex; gap: 6px; }
    .mock-dots span { width: 9px; height: 9px; border-radius: 50%; background: rgba(255,255,255,0.22); }
    .mock-dots span:first-child { background: #F43F5E; }
    .mock-dots span:nth-child(2) { background: #F59E0B; }
    .mock-dots span:nth-child(3) { background: #10B981; }
    .mock-badge {
      font-size: 11px;
      font-weight: 700;
      padding: 3px 10px;
      border-radius: 999px;
      background: rgba(200, 16, 46, 0.24);
      color: #FDA4AF;
      border: 1px solid rgba(253, 164, 175, 0.25);
    }
    .mock-kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 14px;
    }
    .mock-kpi {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 12px;
      padding: 12px;
    }
    .mock-kpi-k { font-size: 11px; color: #94A3B8; font-weight: 600; }
    .mock-kpi-v {
      margin-top: 4px;
      font-size: 20px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: #fff;
    }
    .mock-kpi-v.is-crimson { color: #FB7185; }
    .mock-kpi-v.is-gold { color: #FCD34D; }
    .mock-kpi-v.is-emerald { color: #34D399; }
    .mock-chart-card {
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 14px;
      padding: 14px;
    }
    .mock-chart-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12px;
      color: #CBD5E1;
      margin-bottom: 10px;
      font-weight: 600;
    }
    .mock-bars {
      display: flex;
      align-items: flex-end;
      gap: 8px;
      height: 112px;
      padding-top: 8px;
    }
    .mock-bar-col {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5px;
      height: 100%;
      justify-content: flex-end;
    }
    .mock-bar {
      width: 100%;
      border-radius: 6px 6px 2px 2px;
      background: linear-gradient(180deg, #FB7185 0%, #C8102E 100%);
      transition: height 0.3s ease;
    }
    .mock-bar.is-muted { background: rgba(148, 163, 184, 0.35); }
    .mock-bar-lbl { font-size: 10px; color: #94A3B8; font-variant-numeric: tabular-nums; }
    .mock-privacy {
      margin-top: 12px;
      padding: 9px 12px;
      border-radius: 10px;
      background: rgba(13, 122, 86, 0.18);
      border: 1px solid rgba(52, 211, 153, 0.25);
      font-size: 11.5px;
      color: #A7F3D0;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    /* Sections */
    .section { padding: 64px 0; }
    .section-head {
      text-align: center;
      max-width: 680px;
      margin: 0 auto 40px;
    }
    .section-tag {
      display: inline-block;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--crimson);
      margin-bottom: 8px;
    }
    .section-head h2 {
      margin: 0 0 10px;
      font-size: clamp(24px, 3vw, 32px);
      font-weight: 800;
      letter-spacing: -0.02em;
      color: var(--obsidian);
    }
    .section-head p {
      margin: 0;
      color: var(--text-secondary);
      font-size: 15.5px;
    }

    /* Features Bento */
    .bento-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 20px;
    }
    .feature-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      padding: 26px 28px;
      box-shadow: var(--shadow-sm);
      transition: transform 0.16s ease, box-shadow 0.16s ease;
    }
    .feature-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }
    .feature-num {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 800;
      color: var(--crimson);
      background: var(--crimson-soft);
      padding: 4px 10px;
      border-radius: 999px;
      margin-bottom: 14px;
    }
    .feature-card h3 {
      margin: 0 0 10px;
      font-size: 19px;
      font-weight: 800;
      color: var(--obsidian);
    }
    .feature-card p {
      margin: 0 0 16px;
      color: var(--text-secondary);
      font-size: 14.5px;
    }
    .feature-list {
      margin: 0;
      padding: 0;
      list-style: none;
      display: grid;
      gap: 8px;
      font-size: 13.5px;
      color: var(--text);
    }
    .feature-list li {
      display: flex;
      align-items: flex-start;
      gap: 8px;
    }
    .feature-list li::before {
      content: "";
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--crimson);
      margin-top: 8px;
      flex-shrink: 0;
    }

    /* Pricing */
    .cycle-wrap {
      display: flex;
      justify-content: center;
      margin-bottom: 28px;
    }
    .cycle-switch {
      display: inline-flex;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 999px;
      padding: 4px;
      box-shadow: var(--shadow-sm);
    }
    .cycle-btn {
      border: none;
      background: transparent;
      padding: 8px 18px;
      border-radius: 999px;
      font-size: 13.5px;
      font-weight: 700;
      color: var(--text-secondary);
      cursor: pointer;
    }
    .cycle-btn.active {
      background: var(--obsidian);
      color: #fff;
    }
    .save-tag {
      margin-left: 4px;
      font-size: 11px;
      padding: 1px 6px;
      border-radius: 999px;
      background: var(--crimson);
      color: #fff;
    }
    .pricing-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 20px;
    }
    .price-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      padding: 26px 24px;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      position: relative;
    }
    .price-card.is-elite {
      border-color: #A7F3D0;
      background: linear-gradient(180deg, #F3FCF8 0%, #FFFFFF 45%);
    }
    .price-card.is-champion {
      border-color: #FCD34D;
      border-width: 2px;
      background: linear-gradient(180deg, #FFFBEB 0%, #FFFFFF 45%);
      box-shadow: var(--shadow-md);
    }
    .price-badge {
      position: absolute;
      top: 18px;
      right: 18px;
      font-size: 11px;
      font-weight: 800;
      padding: 3px 10px;
      border-radius: 999px;
    }
    .price-card.is-elite .price-badge { background: var(--emerald-soft); color: var(--emerald); }
    .price-card.is-champion .price-badge { background: #FEF3C7; color: #92400E; }
    .price-card h3 { margin: 0 0 6px; font-size: 19px; font-weight: 800; }
    .price-desc { margin: 0 0 18px; font-size: 13px; color: var(--text-secondary); }
    .price-num {
      font-size: 34px;
      font-weight: 900;
      color: var(--obsidian);
      font-variant-numeric: tabular-nums;
      line-height: 1.1;
      margin-bottom: 18px;
    }
    .price-num small { font-size: 13.5px; font-weight: 600; color: var(--muted); margin-left: 4px; }
    .price-items {
      margin: 0;
      padding: 0;
      list-style: none;
      display: grid;
      gap: 10px;
      font-size: 13.5px;
      color: var(--text);
      flex: 1;
    }
    .price-items li { display: flex; align-items: flex-start; gap: 8px; }
    .ico-yes { color: var(--emerald); font-weight: 800; flex-shrink: 0; }
    .ico-no { color: var(--muted); font-weight: 700; flex-shrink: 0; }
    .pack-strip {
      margin-top: 22px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 18px 22px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
    }
    .pack-chips { display: flex; flex-wrap: wrap; gap: 10px; }
    .pack-chip {
      padding: 6px 14px;
      border-radius: 999px;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      font-size: 13px;
      font-weight: 700;
      color: var(--obsidian);
      font-variant-numeric: tabular-nums;
    }

    /* Install Section */
    .install-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      padding: 28px;
      box-shadow: var(--shadow-md);
    }
    .install-tabs {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 22px;
      border-bottom: 1px solid var(--border);
      padding-bottom: 14px;
    }
    .install-tab {
      border: 1px solid var(--border);
      background: var(--surface-subtle);
      padding: 9px 18px;
      border-radius: 999px;
      font-size: 13.5px;
      font-weight: 700;
      color: var(--text-secondary);
      cursor: pointer;
    }
    .install-tab.active {
      background: var(--crimson);
      border-color: var(--crimson);
      color: #fff;
    }
    .install-panel { display: none; }
    .install-panel.active { display: block; }
    .steps-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 14px;
    }
    .step-box {
      background: var(--canvas);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 16px;
    }
    .step-num {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: var(--obsidian);
      color: #fff;
      font-size: 12px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 10px;
    }
    .step-box h4 { margin: 0 0 6px; font-size: 14.5px; font-weight: 800; }
    .step-box p { margin: 0; font-size: 13px; color: var(--text-secondary); }
    .code-line {
      margin-top: 8px;
      padding: 6px 10px;
      border-radius: 8px;
      background: var(--obsidian);
      color: #E2E8F0;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11.5px;
      word-break: break-all;
    }

    /* Footer */
    .footer {
      border-top: 1px solid var(--border);
      padding: 34px 0 44px;
      color: var(--text-secondary);
      font-size: 13px;
    }
    .footer-inner {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 20px;
    }
    .footer-privacy {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      border-radius: 10px;
      background: var(--emerald-soft);
      border: 1px solid #A7F3D0;
      color: #065F46;
      font-weight: 700;
      font-size: 13px;
    }

    @media (max-width: 960px) {
      .hero-grid, .bento-grid, .pricing-grid, .steps-grid {
        grid-template-columns: 1fr;
      }
      .nav-links { display: none; }
    }
  </style>
</head>
<body>
  <header class="nav-wrap">
    <div class="container nav">
      <a href="#top" class="brand">
        <span class="brand-mark" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M12 2L4 5.6V11.8C4 16.9 7.4 21.5 12 23C16.6 21.5 20 16.9 20 11.8V5.6L12 2Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
            <path d="M8.5 12.2L10.8 14.5L15.8 9.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </span>
        <span>WonderSIS</span>
        <span class="ver-pill" id="wsHomeVersion">v1.2.81</span>
      </a>
      <nav class="nav-links">
        <a href="#features">核心能力</a>
        <a href="#pricing">权益与方案</a>
        <a href="#install">下载与安装</a>
      </nav>
      <div class="nav-actions">
        <a href="#install" class="btn btn-primary">立即安装使用</a>
      </div>
    </div>
  </header>

  <main id="top">
    <section class="hero">
      <div class="container hero-grid">
        <div>
          <div class="eyebrow">
            <span class="eyebrow-dot"></span>
            <span>友邦 NewSIS 专业增强 · Chrome / Edge / iPadOS</span>
          </div>
          <h1>
            为友邦 NewSIS 打造的<br />
            <span class="accent">私人银行级</span>建议书工作台
          </h1>
          <p class="hero-sub">
            集计划书流畅创建、精算级 <strong>IRR / 折合单利测算</strong>、<strong>4 大交互图表</strong>、专业 Excel / JPG 导出及 <strong>本地保单检视与缺口分析</strong> 于一体，让每一次方案呈现更专业、更高效。
          </p>
          <div class="hero-cta">
            <a href="#install" class="btn btn-primary btn-lg">获取插件与 iPad 版</a>
            <a href="#features" class="btn btn-secondary btn-lg">探索全部功能</a>
          </div>
          <div class="trust-row">
            <span class="trust-item">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.2L6.5 11.2L12.5 4.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              7 天全功能免费体验
            </span>
            <span class="trust-item">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.2L6.5 11.2L12.5 4.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              新工号赠 3 次保单检视
            </span>
            <span class="trust-item">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.2L6.5 11.2L12.5 4.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              零客户隐私上传服务器
            </span>
          </div>
        </div>

        <div class="mock-shell" aria-label="WonderSIS 利益分析工作台预览">
          <div class="mock-top">
            <div class="mock-dots"><span></span><span></span><span></span></div>
            <span class="mock-badge">第 30 保单年度 · 测算节点预览</span>
          </div>
          <div class="mock-kpi-grid">
            <div class="mock-kpi">
              <div class="mock-kpi-k">红利复利 IRR</div>
              <div class="mock-kpi-v is-crimson">3.42%</div>
            </div>
            <div class="mock-kpi">
              <div class="mock-kpi-k">折合单利</div>
              <div class="mock-kpi-v is-gold">4.18%</div>
            </div>
            <div class="mock-kpi">
              <div class="mock-kpi-k">总收益倍数</div>
              <div class="mock-kpi-v is-emerald">2.35×</div>
            </div>
          </div>
          <div class="mock-chart-card">
            <div class="mock-chart-head">
              <span>利益成长曲线 · 支持红利实现率模拟（0%–120%）</span>
              <span>已交保费 vs 生存总利益</span>
            </div>
            <div class="mock-bars">
              <div class="mock-bar-col"><div class="mock-bar is-muted" style="height:22%"></div><span class="mock-bar-lbl">5年</span></div>
              <div class="mock-bar-col"><div class="mock-bar is-muted" style="height:36%"></div><span class="mock-bar-lbl">10年</span></div>
              <div class="mock-bar-col"><div class="mock-bar" style="height:50%"></div><span class="mock-bar-lbl">15年</span></div>
              <div class="mock-bar-col"><div class="mock-bar" style="height:68%"></div><span class="mock-bar-lbl">20年</span></div>
              <div class="mock-bar-col"><div class="mock-bar" style="height:84%"></div><span class="mock-bar-lbl">25年</span></div>
              <div class="mock-bar-col"><div class="mock-bar" style="height:100%"></div><span class="mock-bar-lbl">30年</span></div>
            </div>
          </div>
          <div class="mock-privacy">
            <span>🔒</span>
            <span>本系统不上传任何客户隐私信息到服务器，所有计算均依赖官方接口和互联网公开信息</span>
          </div>
        </div>
      </div>
    </section>

    <section class="section" id="features">
      <div class="container">
        <div class="section-head">
          <span class="section-tag">Core Capabilities</span>
          <h2>从建议书创建到保单检视的全链路增强</h2>
          <p>深入友邦 NewSIS 业务流与复杂多级表头结构，零侵入提升操作效率与客户沟通质感。</p>
        </div>

        <div class="bento-grid">
          <article class="feature-card">
            <span class="feature-num">01 · 创建流加速</span>
            <h3>流畅的建议书创建与界面重塑</h3>
            <p>重新梳理登录、客户信息、选品、保费测算与多计划总览页视觉层次，告别繁琐弹窗与横向滚动迷失。</p>
            <ul class="feature-list">
              <li>本地 AES-GCM 加密保存账号并支持异常退出安全自动重登</li>
              <li>客户信息页支持快捷模板、日历生日选择与内联客户联想胶囊</li>
              <li>产品直通车支持全类目展开、关键词检索与「★ 仅看收藏」</li>
              <li>个人养老金产品自动填充 12,000 保费，保费就绪自动测算</li>
            </ul>
          </article>

          <article class="feature-card">
            <span class="feature-num">02 · 精算引擎</span>
            <h3>利益表 IRR / 折合单利与 4 大图表</h3>
            <p>内置高精度区间扫描 + Newton-Raphson 求解器，自动兼容 2 级与 3 级复合合并表头。</p>
            <ul class="feature-list">
              <li>表内实时注入复利 IRR 与折合单利列，节点数据一目了然</li>
              <li>支持 0%–120% 红利实现率滑块模拟与年初/年末口径切换</li>
              <li>提供利益成长、IRR/单利走势、现金流分析、关键节点 4 大图表</li>
              <li>纯前端一键导出带多级合并表头的专业 Excel (.xlsx) 与高清图表 JPG</li>
            </ul>
          </article>

          <article class="feature-card">
            <span class="feature-num">03 · 保单检视</span>
            <h3>家庭保单检视与保障缺口分析</h3>
            <p>支持直接导入多份官方保单 PDF，在本地完成条款结构化解析与家庭保障体检。</p>
            <ul class="feature-list">
              <li>自动汇总医疗、疾病、意外、身故四维保障额度与待领年金趋势</li>
              <li>清晰呈现跨保单缴费计划、领取计划时间轴与交费提醒待办</li>
              <li>支持隐私脱敏展示模式、自定义顾问个人名片与客户健康体检卡导出</li>
              <li>保障缺口卡片可一键携带客户信息直达对应产品测算配置</li>
            </ul>
          </article>

          <article class="feature-card">
            <span class="feature-num">04 · 多端与团队</span>
            <h3>同工号多设备同步与团队共享</h3>
            <p>一个友邦工号打通 Chrome / Edge 与 iPadOS 独立客户端，兼顾个人展业与团队协作。</p>
            <ul class="feature-list">
              <li>同工号不同设备自动识别同步个人名片、收藏产品与会员权益</li>
              <li>保单检视补充包永久有效，可生成共享券码供团队成员登记使用</li>
              <li>主管可随时开启/暂停券码共享，并实时查看各成员使用明细</li>
              <li>支持工号邀请奖励机制，日常生成建议书打卡即可获赠积分</li>
            </ul>
          </article>
        </div>
      </div>
    </section>

    <section class="section" id="pricing">
      <div class="container">
        <div class="section-head">
          <span class="section-tag">Plans &amp; Pricing</span>
          <h2>灵活透明的三级权益与团队补充包</h2>
          <p>基础界面增强与创建加速永久免费，按需订阅进阶精算分析或团队共享额度。</p>
        </div>

        <div class="cycle-wrap">
          <div class="cycle-switch" role="group" aria-label="订阅计费周期">
            <button type="button" class="cycle-btn active" data-cycle="monthly">按月付费</button>
            <button type="button" class="cycle-btn" data-cycle="yearly">按年付费 <span class="save-tag">省 28%</span></button>
          </div>
        </div>

        <div class="pricing-grid">
          <div class="price-card">
            <h3>普通用户</h3>
            <p class="price-desc">新工号自带 7 天全功能体验与 3 次保单检视</p>
            <div class="price-num">¥0 <small>/ 永久基础免费</small></div>
            <ul class="price-items">
              <li><span class="ico-yes">✓</span>自动登录、静态加速、现代主题与创建优化</li>
              <li><span class="ico-yes">✓</span>顾问个人名片配置与每日建议书打卡积分</li>
              <li><span class="ico-yes">✓</span>团队共享补充包（券码共享）与积分团队赠与</li>
              <li><span class="ico-no">—</span>产品「★ 仅看收藏」与常用产品收藏</li>
              <li><span class="ico-no">—</span>表内 IRR / 折合单利列与 4 大利益分析图表</li>
            </ul>
          </div>

          <div class="price-card is-elite">
            <span class="price-badge">高频建议书推荐</span>
            <h3>✦ 精英会员</h3>
            <p class="price-desc">解锁全套建议书精算分析、图表与导出能力</p>
            <div class="price-num" data-monthly="¥29" data-yearly="¥249">¥29 <small data-monthly-unit="/ 月" data-yearly-unit="/ 年">/ 月</small></div>
            <ul class="price-items">
              <li><span class="ico-yes">✓</span>包含普通用户全部基础与创建加速功能</li>
              <li><span class="ico-yes">✓</span>产品直通车 / 选主险「★ 仅看收藏」与收藏</li>
              <li><span class="ico-yes">✓</span>建议书表内注入 IRR（内部收益率）与单利列</li>
              <li><span class="ico-yes">✓</span>KPI 卡片、4 大走势图表与红利实现率模拟</li>
              <li><span class="ico-yes">✓</span>利益表行列筛选、增强 Excel / JPG 导出</li>
            </ul>
          </div>

          <div class="price-card is-champion">
            <span class="price-badge">全能旗舰</span>
            <h3>👑 销冠会员</h3>
            <p class="price-desc">建议书高阶分析 + 每月保单检视赠送额度</p>
            <div class="price-num" data-monthly="¥59" data-yearly="¥498">¥59 <small data-monthly-unit="/ 月" data-yearly-unit="/ 年">/ 月</small></div>
            <ul class="price-items">
              <li><span class="ico-yes">✓</span>包含精英会员全部建议书与图表导出权益</li>
              <li><span class="ico-yes">✓</span><strong>每月赠送 12 次</strong>（年付赠 20 次/月）保单检视额度</li>
              <li><span class="ico-yes">✓</span>家庭四维保障缺口评估与客户体检卡生成</li>
              <li><span class="ico-yes">✓</span>支持微信直付或日常积分兑换会员时长</li>
            </ul>
          </div>
        </div>

        <div class="pack-strip">
          <div>
            <strong>保单检视补充包（永久有效 · 可生成券码团队共享）</strong>
            <div style="font-size:13px;color:var(--text-secondary);margin-top:2px;">支持微信直付或积分兑换，未用完次数永久保留</div>
          </div>
          <div class="pack-chips">
            <span class="pack-chip">10 次包 · ¥40</span>
            <span class="pack-chip">30 次包 · ¥100</span>
            <span class="pack-chip">100 次包 · ¥300</span>
          </div>
        </div>
      </div>
    </section>

    <section class="section" id="install">
      <div class="container">
        <div class="section-head">
          <span class="section-tag">Get Started</span>
          <h2>快速安装与多端部署</h2>
          <p>选择适合您展业设备的客户端方式，1 分钟内即可在友邦 NewSIS 中启用 WonderSIS。</p>
        </div>

        <div class="install-card">
          <div class="install-tabs" role="tablist">
            <button type="button" class="install-tab active" data-target="panel-chrome">Chrome / Edge 浏览器扩展</button>
            <button type="button" class="install-tab" data-target="panel-ipad">iPadOS 原生独立 App</button>
          </div>

          <div id="panel-chrome" class="install-panel active">
            <div class="steps-grid">
              <div class="step-box">
                <span class="step-num">1</span>
                <h4>获取扩展源码</h4>
                <p>从 GitHub 克隆仓库或下载 ZIP 压缩包并解压到本地文件夹：</p>
                <div class="code-line">git clone https://github.com/alili/WonderSIS.git</div>
              </div>
              <div class="step-box">
                <span class="step-num">2</span>
                <h4>打开扩展管理页</h4>
                <p>在 Chrome 或 Edge 地址栏访问扩展程序页面，开启右上角<strong>开发者模式</strong>。</p>
                <div class="code-line">chrome://extensions/</div>
              </div>
              <div class="step-box">
                <span class="step-num">3</span>
                <h4>加载已解压扩展</h4>
                <p>点击「加载已解压的扩展程序」，选择包含 <code>manifest.json</code> 的根目录。</p>
              </div>
              <div class="step-box">
                <span class="step-num">4</span>
                <h4>登录 NewSIS 生效</h4>
                <p>打开友邦 NewSIS 登录页即可自动启用，点击右上角图标可随时微调功能。</p>
                <div class="code-line">https://m.aia.com.cn/NewSIS/</div>
              </div>
            </div>
            <div style="margin-top:20px;display:flex;gap:12px;flex-wrap:wrap;">
              <a href="https://github.com/alili/WonderSIS" target="_blank" rel="noopener noreferrer" class="btn btn-primary">访问 GitHub 仓库</a>
              <a href="https://github.com/alili/WonderSIS/archive/refs/heads/main.zip" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">下载最新源码 ZIP</a>
            </div>
          </div>

          <div id="panel-ipad" class="install-panel">
            <div class="steps-grid">
              <div class="step-box">
                <span class="step-num">1</span>
                <h4>原生 WebKit 容器</h4>
                <p>专为 iPad 移动展业打造，内置 NewSIS 适配层、Retina 图表触控与本地 PDF 检视。</p>
              </div>
              <div class="step-box">
                <span class="step-num">2</span>
                <h4>在线 OTA 资源热更新</h4>
                <p>自动同步最新前端脚本与样式资源，无需频繁重装即可体验新功能。</p>
                <div class="code-line" id="wsOtaStatusLine">当前线上资源版本：检测中...</div>
              </div>
              <div class="step-box">
                <span class="step-num">3</span>
                <h4>Xcode 构建或企业分发</h4>
                <p>使用仓库内 <code>ios-app/</code> 工程配合 Xcode / XcodeGen 即可构建签名安装到 iPad。</p>
              </div>
              <div class="step-box">
                <span class="step-num">4</span>
                <h4>同工号自动协同</h4>
                <p>登录友邦工号后自动与桌面端同步会员权益、个人名片与产品收藏列表。</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>

  <footer class="footer">
    <div class="container footer-inner">
      <div>
        <strong style="color:var(--obsidian);">WonderSIS</strong> · 友邦 NewSIS 计划书增强与保单检视工作台 · <a href="/privacy" style="color:var(--crimson);font-weight:700;">隐私政策</a> · <a href="/terms" style="color:var(--crimson);font-weight:700;">使用条款</a>
        <div style="margin-top:6px;">所有测算数据与展示内容仅供专业交流学习参考，正式投保与利益演示请以保险公司官方计划书及合同为准。</div>
      </div>
      <div class="footer-privacy">
        <span>🔒</span>
        <span>本系统不上传任何客户隐私信息到服务器，所有计算均依赖官方接口和互联网公开信息</span>
      </div>
    </div>
  </footer>

  <script>
    (function () {
      var cycleBtns = document.querySelectorAll('.cycle-btn');
      var priceEls = document.querySelectorAll('.price-num[data-monthly]');
      var unitEls = document.querySelectorAll('.price-num small[data-monthly-unit]');

      cycleBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cycle = btn.getAttribute('data-cycle') === 'yearly' ? 'yearly' : 'monthly';
          cycleBtns.forEach(function (b) {
            b.classList.toggle('active', b === btn);
          });
          priceEls.forEach(function (el) {
            var val = el.getAttribute('data-' + cycle);
            var small = el.querySelector('small');
            if (val && el.firstChild) el.firstChild.nodeValue = val + ' ';
            if (small) {
              var unit = small.getAttribute('data-' + cycle + '-unit');
              if (unit) small.textContent = unit;
            }
          });
          unitEls.forEach(function (s) {
            var unit = s.getAttribute('data-' + cycle + '-unit');
            if (unit) s.textContent = unit;
          });
        });
      });

      var installTabs = document.querySelectorAll('.install-tab');
      var installPanels = document.querySelectorAll('.install-panel');
      installTabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
          var targetId = tab.getAttribute('data-target');
          installTabs.forEach(function (t) { t.classList.toggle('active', t === tab); });
          installPanels.forEach(function (p) { p.classList.toggle('active', p.id === targetId); });
        });
      });

      fetch('/api/v1/app/ipad/manifest')
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          if (!data || !data.version) return;
          var verBadge = document.getElementById('wsHomeVersion');
          if (verBadge) verBadge.textContent = 'v' + String(data.version).replace(/^v/i, '');
          var otaLine = document.getElementById('wsOtaStatusLine');
          if (otaLine) otaLine.textContent = '当前线上资源版本：v' + String(data.version).replace(/^v/i, '');
        })
        .catch(function () {});
    })();
  </script>
</body>
</html>`;
}
