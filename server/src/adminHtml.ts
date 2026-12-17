export function renderAdminPageHtml(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WonderSIS 线上运营管理后台</title>
  <style>
    :root {
      --bg: #f8fafc;
      --surface: #ffffff;
      --border: #e2e8f0;
      --text: #0f172a;
      --muted: #64748b;
      --crimson: #c8102e;
      --crimson-dark: #9f0c24;
      --crimson-soft: #fff1f2;
      --green: #059669;
      --green-soft: #ecfdf5;
      --amber: #d97706;
      --amber-soft: #fffbeb;
      --red: #dc2626;
      --red-soft: #fef2f2;
      --radius: 12px;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
      font-size: 13.5px;
      line-height: 1.5;
    }
    .login-wrap {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: linear-gradient(135deg, #141821 0%, #2a1119 100%);
    }
    .login-card {
      width: min(420px, 96vw);
      background: #fff;
      border-radius: 16px;
      padding: 28px 26px;
      box-shadow: 0 24px 60px rgba(0,0,0,0.35);
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 10px;
    }
    .brand-dot {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: linear-gradient(135deg, #9f0c24, #d31145);
      color: #fff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-weight: 900;
      font-size: 16px;
    }
    .brand h1 { font-size: 18px; margin: 0; }
    .muted { color: var(--muted); font-size: 12.5px; }
    .field { margin: 14px 0; display: flex; flex-direction: column; gap: 6px; }
    .label { font-size: 12px; font-weight: 700; color: #475569; }
    input, select, textarea {
      width: 100%;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 10px;
      font-size: 13px;
      background: #fff;
      color: var(--text);
    }
    input:focus, select:focus {
      outline: none;
      border-color: var(--crimson);
      box-shadow: 0 0 0 2px rgba(200,16,46,0.12);
    }
    .btn {
      border: none;
      border-radius: 8px;
      padding: 8px 14px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      white-space: nowrap;
    }
    .btn:disabled { opacity: 0.6; cursor: not-allowed; }
    .btn-primary { background: var(--crimson); color: #fff; }
    .btn-primary:hover:not(:disabled) { background: var(--crimson-dark); }
    .btn-ghost { background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; }
    .btn-green { background: var(--green); color: #fff; }
    .btn-sm { padding: 4px 10px; font-size: 12px; border-radius: 6px; }

    .app-shell { display: none; min-height: 100vh; flex-direction: column; }
    .topbar {
      background: #141821;
      color: #fff;
      padding: 12px 22px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .topbar-left { display: flex; align-items: center; gap: 12px; }
    .topbar-title { font-size: 16px; font-weight: 800; }
    .topbar-pill {
      font-size: 11.5px;
      padding: 2px 9px;
      border-radius: 999px;
      background: rgba(255,255,255,0.12);
      color: #e2e8f0;
    }
    .tabs-bar {
      background: #fff;
      border-bottom: 1px solid var(--border);
      padding: 0 22px;
      display: flex;
      gap: 6px;
      overflow-x: auto;
    }
    .tab-btn {
      border: none;
      background: transparent;
      padding: 12px 14px;
      font-size: 13.5px;
      font-weight: 700;
      color: var(--muted);
      cursor: pointer;
      border-bottom: 2.5px solid transparent;
      white-space: nowrap;
    }
    .tab-btn.active { color: var(--crimson); border-bottom-color: var(--crimson); }
    .main {
      max-width: 1360px;
      width: 100%;
      margin: 0 auto;
      padding: 18px 20px 40px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(195px, 1fr));
      gap: 12px;
    }
    .kpi-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-left: 4px solid var(--crimson);
      border-radius: var(--radius);
      padding: 13px 15px;
    }
    .kpi-k { font-size: 12px; color: var(--muted); font-weight: 600; }
    .kpi-v { font-size: 22px; font-weight: 800; margin: 4px 0 2px; }
    .kpi-sub { font-size: 11.5px; color: var(--muted); }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 16px;
    }
    .card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .card-title { font-size: 15px; font-weight: 800; }
    .filters { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    .filters input { width: 230px; }
    .filters select { width: 140px; }
    .grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(380px, 1fr));
      gap: 14px;
    }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    th, td { padding: 9px 10px; border-bottom: 1px solid var(--border); text-align: left; vertical-align: middle; }
    th { background: #f8fafc; color: #475569; font-weight: 700; white-space: nowrap; }
    tr:hover td { background: #fcfcfd; }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
    }
    .badge-green { background: var(--green-soft); color: var(--green); }
    .badge-amber { background: var(--amber-soft); color: var(--amber); }
    .badge-red { background: var(--red-soft); color: var(--red); }
    .badge-crimson { background: var(--crimson-soft); color: var(--crimson); }
    .badge-gray { background: #f1f5f9; color: #475569; }
    .actions { display: flex; gap: 5px; flex-wrap: wrap; }
    .toast {
      position: fixed;
      top: 16px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 9999;
      padding: 9px 16px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 700;
      color: #fff;
      background: #1e293b;
      box-shadow: 0 10px 26px rgba(15,23,42,0.25);
    }
    .toast.is-success { background: var(--green); }
    .toast.is-error { background: var(--red); }
    .modal-mask {
      position: fixed;
      inset: 0;
      z-index: 9000;
      background: rgba(15,23,42,0.56);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .modal-box {
      width: min(860px, 96vw);
      max-height: 90vh;
      background: #fff;
      border-radius: 14px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: 0 24px 60px rgba(15,23,42,0.28);
    }
    .modal-head {
      padding: 13px 18px;
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-weight: 800;
      font-size: 15px;
    }
    .modal-body { padding: 16px 18px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; }
    .trend-bars {
      display: flex;
      align-items: flex-end;
      gap: 6px;
      height: 120px;
      padding-top: 10px;
      border-bottom: 1px solid var(--border);
    }
    .trend-col {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      min-width: 0;
    }
    .trend-pair {
      display: flex;
      align-items: flex-end;
      gap: 2px;
      height: 90px;
      width: 100%;
      justify-content: center;
    }
    .bar-rev { width: 8px; background: var(--crimson); border-radius: 3px 3px 0 0; }
    .bar-use { width: 8px; background: #0ea5e9; border-radius: 3px 3px 0 0; }
    .trend-lbl { font-size: 10px; color: var(--muted); white-space: nowrap; }
    code { background: #f1f5f9; padding: 2px 6px; border-radius: 5px; font-size: 12px; }
    .subtabs { display: flex; gap: 8px; flex-wrap: wrap; }
    .subtab-btn { border: 1px solid var(--border); background: #fff; color: var(--muted); padding: 7px 14px; border-radius: 999px; font-size: 13px; font-weight: 700; cursor: pointer; }
    .subtab-btn.active { background: var(--crimson); border-color: var(--crimson); color: #fff; }
    .tag-chip { display: inline-block; padding: 2px 8px; border-radius: 999px; background: #f1f5f9; color: #334155; font-size: 11px; font-weight: 600; margin: 2px 4px 2px 0; }
    .tag-pick { cursor: pointer; border: 1px solid #cbd5e1; background: #fff; padding: 3px 9px; border-radius: 999px; font-size: 11.5px; color: #334155; }
    .tag-pick:hover { border-color: var(--crimson); color: var(--crimson); }
    .form-grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
    .rec-row-card { border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; background: #f8fafc; display: flex; flex-direction: column; gap: 8px; }
    .chk-grid { display: flex; flex-wrap: wrap; gap: 8px 14px; }
    .chk-item { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; cursor: pointer; }
    .chk-item input { width: auto; }
  </style>
</head>
<body>
  <div id="loginScreen" class="login-wrap">
    <div class="login-card">
      <div class="brand">
        <span class="brand-dot">W</span>
        <div>
          <h1>WonderSIS 运营管理后台</h1>
          <div class="muted">Cloudflare Workers · D1 · R2 线上控制台</div>
        </div>
      </div>
      <div class="field">
        <label class="label">管理员密钥（ADMIN_API_KEY）</label>
        <input id="adminKeyInput" type="password" placeholder="请输入管理员密钥" autocomplete="current-password" />
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:#475569;margin-bottom:14px;cursor:pointer;">
        <input id="rememberKeyChk" type="checkbox" style="width:auto;" />
        在本机记住管理员密钥（localStorage）
      </label>
      <button id="loginBtn" type="button" class="btn btn-primary" style="width:100%;">进入管理后台</button>
      <div id="loginErr" class="muted" style="color:#dc2626;margin-top:10px;min-height:18px;"></div>
    </div>
  </div>

  <div id="appShell" class="app-shell">
    <header class="topbar">
      <div class="topbar-left">
        <span class="brand-dot" style="width:28px;height:28px;font-size:14px;">W</span>
        <span class="topbar-title">WonderSIS 线上管理后台</span>
        <span id="payModePill" class="topbar-pill">检查配置中...</span>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button id="refreshBtn" type="button" class="btn btn-ghost btn-sm">刷新数据</button>
        <button id="logoutBtn" type="button" class="btn btn-ghost btn-sm">退出登录</button>
      </div>
    </header>

    <nav class="tabs-bar">
      <button type="button" class="tab-btn active" data-tab="overview">运营总览</button>
      <button type="button" class="tab-btn" data-tab="users">用户与权益</button>
      <button type="button" class="tab-btn" data-tab="orders">付费订单</button>
      <button type="button" class="tab-btn" data-tab="usage">使用情况</button>
      <button type="button" class="tab-btn" data-tab="cards">卡密管理</button>
      <button type="button" class="tab-btn" data-tab="ai">AI 策略配置</button>
    </nav>

    <main id="mainArea" class="main"></main>
  </div>

  <div id="modalMask" class="modal-mask">
    <div class="modal-box">
      <div class="modal-head">
        <span id="modalTitle">详情</span>
        <button id="modalCloseBtn" type="button" class="btn btn-ghost btn-sm">关闭</button>
      </div>
      <div id="modalBody" class="modal-body"></div>
    </div>
  </div>

  <script>
    (function () {
      var SESSION_KEY = 'ws_admin_key_session';
      var LOCAL_KEY = 'ws_admin_key_local';
      var state = {
        adminKey: '',
        activeTab: 'overview',
        overview: null,
        users: { total: 0, items: [], q: '', tier: 'all' },
        orders: { summary: {}, items: [], status: 'all', q: '' },
        usage: { logs: [], topUsers: [], packs: [], q: '', sourceType: 'all' },
        cards: { summary: {}, items: [], status: 'all', q: '', generated: null },
        ai: { subTab: 'rules', settings: null, products: [], rules: [], productCategory: 'all', sandboxInput: '35岁男，有社保，年预算4万，想配高端医疗和退休养老金', sandboxMode: 'auto', sandboxResult: null, sandboxLoading: false }
      };

      function esc(v) {
        return String(v === null || v === undefined ? '' : v)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      function fmtYuan(fen) {
        return '¥' + (Number(fen || 0) / 100).toFixed(2);
      }

      function fmtTime(ms) {
        if (!ms) return '—';
        var d = new Date(Number(ms));
        if (isNaN(d.getTime())) return '—';
        var p = function (n) { return ('0' + n).slice(-2); };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
      }

      function fmtDate(ms) {
        if (!ms) return '—';
        var d = new Date(Number(ms));
        if (isNaN(d.getTime())) return '—';
        var p = function (n) { return ('0' + n).slice(-2); };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
      }

      var toastTimer = null;
      function toast(msg, kind) {
        var el = document.getElementById('wsAdminToast');
        if (!el) {
          el = document.createElement('div');
          el.id = 'wsAdminToast';
          document.body.appendChild(el);
        }
        el.className = 'toast' + (kind === 'success' ? ' is-success' : (kind === 'error' ? ' is-error' : ''));
        el.textContent = msg;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
          if (el && el.parentNode) el.parentNode.removeChild(el);
        }, 2800);
      }

      function apiFetch(path, opts) {
        var o = opts || {};
        var headers = Object.assign({ 'X-Admin-Key': state.adminKey }, o.headers || {});
        if (o.body !== undefined) headers['Content-Type'] = 'application/json';
        return fetch(path, {
          method: o.method || 'GET',
          headers: headers,
          body: o.body !== undefined ? JSON.stringify(o.body) : undefined
        }).then(function (r) {
          return r.json().catch(function () { return { ok: false, error: '响应解析失败' }; }).then(function (data) {
            if (r.status === 401) {
              clearSavedKey();
              showLogin('管理员密钥无效或已失效，请重新输入');
              throw new Error(data.error || '未授权');
            }
            if (!r.ok || data.ok === false) {
              throw new Error(data.error || ('请求失败 (' + r.status + ')'));
            }
            return data;
          });
        });
      }

      function saveKey(key, remember) {
        state.adminKey = key;
        try { sessionStorage.setItem(SESSION_KEY, key); } catch (e) {}
        try {
          if (remember) localStorage.setItem(LOCAL_KEY, key);
          else localStorage.removeItem(LOCAL_KEY);
        } catch (e) {}
      }

      function clearSavedKey() {
        state.adminKey = '';
        try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
        try { localStorage.removeItem(LOCAL_KEY); } catch (e) {}
      }

      function showLogin(errMsg) {
        document.getElementById('loginScreen').style.display = 'flex';
        document.getElementById('appShell').style.display = 'none';
        document.getElementById('loginErr').textContent = errMsg || '';
      }

      function showApp() {
        document.getElementById('loginScreen').style.display = 'none';
        document.getElementById('appShell').style.display = 'flex';
      }

      function openModal(title, html) {
        document.getElementById('modalTitle').textContent = title;
        document.getElementById('modalBody').innerHTML = html;
        document.getElementById('modalMask').style.display = 'flex';
      }

      function closeModal() {
        document.getElementById('modalMask').style.display = 'none';
      }

      function statusBadge(u) {
        var now = Date.now();
        if (u.subscriptionTier === 'pro' && u.subscriptionExpiresAt > now) {
          return '<span class="badge badge-amber">销冠会员 · 至 ' + fmtDate(u.subscriptionExpiresAt) + '</span>';
        }
        if (u.subscriptionTier === 'basic' && u.subscriptionExpiresAt > now) {
          return '<span class="badge badge-green">精英会员 · 至 ' + fmtDate(u.subscriptionExpiresAt) + '</span>';
        }
        if (u.trialExpiresAt > now) {
          return '<span class="badge badge-amber">试用中 · 至 ' + fmtDate(u.trialExpiresAt) + '</span>';
        }
        return '<span class="badge badge-gray">未订阅（试用已到期）</span>';
      }

      function renderOverview() {
        var o = state.overview;
        if (!o) return '<div class="card">加载中...</div>';
        var k = o.kpis || {};
        document.getElementById('payModePill').textContent = k.wechatPayConfigured ? '微信支付：正式模式' : '微信支付：沙箱模式';
        var trend = o.dailyTrend || [];
        var maxRev = Math.max(100, Math.max.apply(null, trend.map(function (d) { return d.revenueFen || 0; }).concat([100])));
        var maxUse = Math.max(1, Math.max.apply(null, trend.map(function (d) { return d.poiUsages || 0; }).concat([1])));

        var barsHtml = trend.map(function (d) {
          var hRev = Math.max(2, Math.round(((d.revenueFen || 0) / maxRev) * 86));
          var hUse = Math.max(2, Math.round(((d.poiUsages || 0) / maxUse) * 86));
          return '<div class="trend-col" title="' + esc(d.date) + '：营收 ' + fmtYuan(d.revenueFen) + ' · 检视 ' + (d.poiUsages || 0) + ' 次 · 新增 ' + (d.newUsers || 0) + ' 人">' +
            '<div class="trend-pair"><div class="bar-rev" style="height:' + hRev + 'px"></div><div class="bar-use" style="height:' + hUse + 'px"></div></div>' +
            '<span class="trend-lbl">' + esc(d.date.slice(5)) + '</span></div>';
        }).join('');

        var ordRows = (o.recentOrders || []).map(function (r) {
          return '<tr><td><code>' + esc(r.outTradeNo) + '</code></td><td>' + esc(r.userId) + (r.displayName ? ' · ' + esc(r.displayName) : '') + '</td><td>' + fmtYuan(r.amountFen) + '</td><td>' + (r.status === 'paid' ? '<span class="badge badge-green">已支付</span>' : '<span class="badge badge-amber">待支付</span>') + '</td><td>' + fmtTime(r.createdAt) + '</td></tr>';
        }).join('');

        var useRows = (o.recentUsages || []).map(function (r) {
          return '<tr><td>' + esc(r.userId) + (r.displayName ? ' · ' + esc(r.displayName) : '') + '</td><td>' + esc(r.sourceType) + '</td><td>' + Number(r.fileCount || 1) + ' 份</td><td>' + fmtTime(r.createdAt) + '</td></tr>';
        }).join('');

        return [
          '<div class="kpi-grid">',
          '<div class="kpi-card"><div class="kpi-k">注册工号总数</div><div class="kpi-v">' + (k.totalUsers || 0) + '</div><div class="kpi-sub">近7日新增 ' + (k.newUsers7d || 0) + ' · 近7日活跃 ' + (k.activeUsers7d || 0) + '</div></div>',
          '<div class="kpi-card"><div class="kpi-k">累计实收金额</div><div class="kpi-v">' + fmtYuan(k.totalRevenueFen) + '</div><div class="kpi-sub">近7日 ' + fmtYuan(k.revenue7dFen) + ' · 已付 ' + (k.paidOrdersCount || 0) + ' 笔</div></div>',
          '<div class="kpi-card"><div class="kpi-k">有效付费订阅</div><div class="kpi-v">' + (k.activeSubscriptionsCount || 0) + '</div><div class="kpi-sub">进阶 ' + (k.activeProCount || 0) + ' · 基础 ' + (k.activeBasicCount || 0) + '</div></div>',
          '<div class="kpi-card"><div class="kpi-k">保单检视总调用</div><div class="kpi-v">' + (k.totalPoiUsages || 0) + '</div><div class="kpi-sub">近7日调用 ' + (k.poiUsages7d || 0) + ' 次</div></div>',
          '<div class="kpi-card"><div class="kpi-k">补充包与卡密</div><div class="kpi-v">' + (k.activePacksCount || 0) + ' 包</div><div class="kpi-sub">未核销卡密 ' + (k.unusedCardsCount || 0) + ' 张 · 待付订单 ' + (k.pendingOrdersCount || 0) + '</div></div>',
          '</div>',
          '<div class="card"><div class="card-head"><span class="card-title">近 14 日营收与检视调用趋势</span><span class="muted"><span style="color:var(--crimson);font-weight:700;">■ 营收</span> &nbsp; <span style="color:#0ea5e9;font-weight:700;">■ 检视调用</span></span></div><div class="trend-bars">' + barsHtml + '</div></div>',
          '<div class="grid-2">',
          '<div class="card"><div class="card-head"><span class="card-title">最新充值订单</span></div><div class="table-wrap"><table><thead><tr><th>订单号</th><th>工号</th><th>金额</th><th>状态</th><th>时间</th></tr></thead><tbody>' + (ordRows || '<tr><td colspan="5" class="muted">暂无订单</td></tr>') + '</tbody></table></div></div>',
          '<div class="card"><div class="card-head"><span class="card-title">最新保单检视记录</span></div><div class="table-wrap"><table><thead><tr><th>工号</th><th>扣次来源</th><th>PDF数</th><th>时间</th></tr></thead><tbody>' + (useRows || '<tr><td colspan="4" class="muted">暂无记录</td></tr>') + '</tbody></table></div></div>',
          '</div>'
        ].join('');
      }

      function renderUsers() {
        var u = state.users;
        var rows = (u.items || []).map(function (item) {
          var poiLeft = Number(item.freePoiRemaining || 0) + Number(item.subPoiRemaining || 0) + Number(item.ownPackRemaining || 0);
          return [
            '<tr>',
            '<td><strong>' + esc(item.agentCode) + '</strong><div class="muted">' + esc(item.companyCode || '—') + '</div></td>',
            '<td>' + esc(item.displayName || '未填') + '<div class="muted">' + esc(item.title || '') + '</div></td>',
            '<td><strong>' + Number(item.pointsBalance || 0).toLocaleString() + '</strong></td>',
            '<td>' + fmtYuan(item.totalPaidFen) + '<div class="muted">' + Number(item.paidOrderCount || 0) + ' 笔</div></td>',
            '<td>' + statusBadge(item) + '</td>',
            '<td>余 ' + poiLeft + ' 次<div class="muted">已用 ' + Number(item.poiUsageCount || 0) + ' 次</div></td>',
            '<td>' + fmtTime(item.lastSeenAt || item.createdAt) + '</td>',
            '<td><div class="actions">' +
              '<button type="button" class="btn btn-ghost btn-sm js-user-detail" data-code="' + esc(item.agentCode) + '">详情</button>' +
              '<button type="button" class="btn btn-primary btn-sm js-user-points" data-code="' + esc(item.agentCode) + '">积分</button>' +
              '<button type="button" class="btn btn-ghost btn-sm js-user-sub" data-code="' + esc(item.agentCode) + '">赠订阅</button>' +
              '<button type="button" class="btn btn-ghost btn-sm js-user-poi" data-code="' + esc(item.agentCode) + '">补次/延试用</button>' +
            '</div></td>',
            '</tr>'
          ].join('');
        }).join('');

        return [
          '<div class="card">',
          '<div class="card-head">',
          '<span class="card-title">用户列表（共 ' + (u.total || 0) + ' 人）</span>',
          '<div class="filters">',
          '<input id="uSearchInput" placeholder="搜索工号/姓名/联系方式" value="' + esc(u.q) + '" />',
          '<select id="uTierSelect">' +
            '<option value="all"' + (u.tier === 'all' ? ' selected' : '') + '>全部状态</option>' +
            '<option value="pro"' + (u.tier === 'pro' ? ' selected' : '') + '>销冠会员</option>' +
            '<option value="basic"' + (u.tier === 'basic' ? ' selected' : '') + '>精英会员</option>' +
            '<option value="trial"' + (u.tier === 'trial' ? ' selected' : '') + '>试用期</option>' +
            '<option value="expired"' + (u.tier === 'expired' ? ' selected' : '') + '>已到期</option>' +
          '</select>',
          '<button id="uFilterBtn" type="button" class="btn btn-primary btn-sm">查询</button>',
          '</div>',
          '</div>',
          '<div class="table-wrap"><table><thead><tr><th>工号</th><th>顾问</th><th>积分</th><th>累计付费</th><th>权益状态</th><th>检视额度</th><th>最近活跃</th><th>操作</th></tr></thead><tbody>' +
          (rows || '<tr><td colspan="8" class="muted">暂无匹配用户</td></tr>') +
          '</tbody></table></div></div>'
        ].join('');
      }

      function renderOrders() {
        var o = state.orders;
        var s = o.summary || {};
        var rows = (o.items || []).map(function (r) {
          var badge = r.status === 'paid' ? '<span class="badge badge-green">已支付</span>' : '<span class="badge badge-amber">待支付</span>';
          var act = r.status !== 'paid'
            ? '<button type="button" class="btn btn-green btn-sm js-confirm-order" data-no="' + esc(r.outTradeNo) + '">手动确认入账</button>'
            : '<span class="muted">' + esc(r.transactionId || '已入账') + '</span>';
          return '<tr><td><code>' + esc(r.outTradeNo) + '</code></td><td><strong>' + esc(r.userId) + '</strong>' + (r.displayName ? ' · ' + esc(r.displayName) : '') + '</td><td>' + esc(r.packageId) + '</td><td><strong>' + fmtYuan(r.amountFen) + '</strong></td><td>+' + Number(r.pointsToGrant || 0).toLocaleString() + '</td><td>' + badge + '</td><td>' + fmtTime(r.paidAt || r.createdAt) + '</td><td>' + act + '</td></tr>';
        }).join('');

        return [
          '<div class="kpi-grid">',
          '<div class="kpi-card"><div class="kpi-k">筛选订单总数</div><div class="kpi-v">' + (s.totalCount || 0) + '</div></div>',
          '<div class="kpi-card"><div class="kpi-k">已支付订单</div><div class="kpi-v">' + (s.paidCount || 0) + '</div></div>',
          '<div class="kpi-card"><div class="kpi-k">已支付总金额</div><div class="kpi-v">' + fmtYuan(s.paidRevenueFen) + '</div></div>',
          '<div class="kpi-card"><div class="kpi-k">待支付订单</div><div class="kpi-v">' + (s.pendingCount || 0) + '</div></div>',
          '</div>',
          '<div class="card">',
          '<div class="card-head"><span class="card-title">微信支付订单明细</span><div class="filters">' +
          '<input id="oSearchInput" placeholder="搜索订单号或工号" value="' + esc(o.q) + '" />' +
          '<select id="oStatusSelect"><option value="all"' + (o.status === 'all' ? ' selected' : '') + '>全部状态</option><option value="paid"' + (o.status === 'paid' ? ' selected' : '') + '>已支付</option><option value="pending"' + (o.status === 'pending' ? ' selected' : '') + '>待支付</option></select>' +
          '<button id="oFilterBtn" type="button" class="btn btn-primary btn-sm">查询</button>' +
          '</div></div>',
          '<div class="table-wrap"><table><thead><tr><th>订单号</th><th>工号</th><th>档位</th><th>金额</th><th>发放积分</th><th>状态</th><th>时间</th><th>核单/交易号</th></tr></thead><tbody>' +
          (rows || '<tr><td colspan="8" class="muted">暂无订单记录</td></tr>') +
          '</tbody></table></div></div>'
        ].join('');
      }

      function renderUsage() {
        var u = state.usage;
        var logRows = (u.logs || []).map(function (r) {
          return '<tr><td><strong>' + esc(r.userId) + '</strong>' + (r.displayName ? ' · ' + esc(r.displayName) : '') + '</td><td><span class="badge badge-gray">' + esc(r.sourceType) + '</span></td><td>' + Number(r.fileCount || 1) + '</td><td>' + Number(r.creditsUsed || 1) + '</td><td><code>' + esc(String(r.reportHash || '').slice(0, 12)) + '</code></td><td>' + fmtTime(r.createdAt) + '</td></tr>';
        }).join('');

        var topRows = (u.topUsers || []).map(function (r, idx) {
          return '<tr><td>#' + (idx + 1) + '</td><td><strong>' + esc(r.userId) + '</strong>' + (r.displayName ? ' · ' + esc(r.displayName) : '') + '</td><td><strong>' + Number(r.usageCount || 0) + '</strong> 次</td><td>' + Number(r.totalFiles || 0) + ' 份</td><td>' + fmtTime(r.lastUsedAt) + '</td></tr>';
        }).join('');

        var packRows = (u.packs || []).map(function (p) {
          return '<tr><td><strong>' + esc(p.label || p.packCode) + '</strong><div class="muted">券码：<code>' + esc(p.shareCode) + '</code></div></td><td>' + esc(p.ownerUserId) + (p.ownerName ? ' · ' + esc(p.ownerName) : '') + '</td><td>' + p.remainingCredits + ' / ' + p.totalCredits + '</td><td>' + Number(p.memberCount || 0) + ' 人</td><td>' + (p.shareEnabled ? '<span class="badge badge-green">共享中</span>' : '<span class="badge badge-gray">已暂停</span>') + '</td><td>' + fmtTime(p.createdAt) + '</td></tr>';
        }).join('');

        return [
          '<div class="card">',
          '<div class="card-head"><span class="card-title">保单检视使用流水</span><div class="filters">' +
          '<input id="useSearchInput" placeholder="搜索工号或姓名" value="' + esc(u.q) + '" />' +
          '<select id="useSourceSelect">' +
            '<option value="all"' + (u.sourceType === 'all' ? ' selected' : '') + '>全部来源</option>' +
            '<option value="free_trial"' + (u.sourceType === 'free_trial' ? ' selected' : '') + '>免费额度</option>' +
            '<option value="subscription"' + (u.sourceType === 'subscription' ? ' selected' : '') + '>订阅额度</option>' +
            '<option value="own_pack"' + (u.sourceType === 'own_pack' ? ' selected' : '') + '>个人补充包</option>' +
            '<option value="shared_pack"' + (u.sourceType === 'shared_pack' ? ' selected' : '') + '>团队共享包</option>' +
          '</select>' +
          '<button id="useFilterBtn" type="button" class="btn btn-primary btn-sm">查询</button>' +
          '</div></div>',
          '<div class="table-wrap"><table><thead><tr><th>工号</th><th>扣次来源</th><th>PDF数</th><th>扣减次</th><th>报告指纹</th><th>时间</th></tr></thead><tbody>' +
          (logRows || '<tr><td colspan="6" class="muted">暂无使用流水</td></tr>') +
          '</tbody></table></div></div>',
          '<div class="grid-2">',
          '<div class="card"><div class="card-head"><span class="card-title">高频使用顾问 Top 20</span></div><div class="table-wrap"><table><thead><tr><th>排名</th><th>工号</th><th>调用次数</th><th>累计PDF</th><th>最近使用</th></tr></thead><tbody>' + (topRows || '<tr><td colspan="5" class="muted">暂无数据</td></tr>') + '</tbody></table></div></div>',
          '<div class="card"><div class="card-head"><span class="card-title">团队共享补充包总览</span></div><div class="table-wrap"><table><thead><tr><th>名称/券码</th><th>购买人</th><th>余量</th><th>成员</th><th>状态</th><th>时间</th></tr></thead><tbody>' + (packRows || '<tr><td colspan="6" class="muted">暂无补充包</td></tr>') + '</tbody></table></div></div>',
          '</div>'
        ].join('');
      }

      function renderCards() {
        var c = state.cards;
        var genHtml = '';
        if (c.generated && c.generated.codes && c.generated.codes.length) {
          genHtml = '<div class="card" style="background:#ecfdf5;border-color:#a7f3d0;"><div class="card-head"><span class="card-title">本次新生成卡密（批次 ' + esc(c.generated.batchNo) + ' · ' + c.generated.points + ' 积分/张）</span><button id="copyGenCodesBtn" type="button" class="btn btn-green btn-sm">复制全部卡密</button></div><textarea id="genCodesText" rows="4" readonly>' + esc(c.generated.codes.join('\\n')) + '</textarea></div>';
        }
        var rows = (c.items || []).map(function (r) {
          return '<tr><td><code>' + esc(r.code) + '</code></td><td><strong>' + Number(r.points || 0).toLocaleString() + '</strong></td><td>' + esc(r.batchNo) + '</td><td>' + (r.status === 'unused' ? '<span class="badge badge-green">未使用</span>' : '<span class="badge badge-gray">已兑换</span>') + '</td><td>' + esc(r.redeemedBy || '—') + '</td><td>' + fmtTime(r.redeemedAt || r.createdAt) + '</td></tr>';
        }).join('');

        return [
          '<div class="card">',
          '<div class="card-head"><span class="card-title">批量生成积分充值卡密</span></div>',
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;align-items:end;">',
          '<div><label class="label">单张面额（积分）</label><input id="genPointsInput" type="number" min="100" value="3000" /></div>',
          '<div><label class="label">生成数量（1-200）</label><input id="genCountInput" type="number" min="1" max="200" value="5" /></div>',
          '<div><label class="label">批次号（选填）</label><input id="genBatchInput" placeholder="自动生成" /></div>',
          '<div><label class="label">有效天数（0 不限）</label><input id="genDaysInput" type="number" min="0" value="365" /></div>',
          '<div><button id="genCardsBtn" type="button" class="btn btn-primary" style="width:100%;">生成卡密</button></div>',
          '</div></div>',
          genHtml,
          '<div class="card">',
          '<div class="card-head"><span class="card-title">卡密台账</span><div class="filters">' +
          '<input id="cSearchInput" placeholder="搜索卡密/批次/核销工号" value="' + esc(c.q) + '" />' +
          '<select id="cStatusSelect"><option value="all"' + (c.status === 'all' ? ' selected' : '') + '>全部状态</option><option value="unused"' + (c.status === 'unused' ? ' selected' : '') + '>未使用</option><option value="redeemed"' + (c.status === 'redeemed' ? ' selected' : '') + '>已兑换</option></select>' +
          '<button id="cFilterBtn" type="button" class="btn btn-primary btn-sm">查询</button>' +
          '</div></div>',
          '<div class="table-wrap"><table><thead><tr><th>卡密</th><th>积分</th><th>批次</th><th>状态</th><th>核销工号</th><th>时间</th></tr></thead><tbody>' +
          (rows || '<tr><td colspan="6" class="muted">暂无卡密记录</td></tr>') +
          '</tbody></table></div></div>'
        ].join('');
      }

      function renderAi() {
        var ai = state.ai;
        var catNames = {
          medical: '医疗险',
          critical_illness: '重疾险',
          annuity: '年金险',
          whole_life: '增额终身寿',
          pension: '个人养老金',
          accident: '意外险',
          term_life: '定期寿险',
          combo: '综合组合'
        };
        var goalNames = {
          medical: '医疗保障',
          high_end_medical: '高端医疗',
          critical_illness: '重疾保障',
          retirement: '退休养老',
          education: '子女教育',
          savings: '稳健储蓄',
          legacy: '财富传承',
          tax_saving: '税优抵扣'
        };
        var modeNames = { coverage: '按保额', premium: '按年交保费', plan: '按计划档次' };

        var subNav = '<div class="subtabs">' +
          '<button type="button" class="subtab-btn' + (ai.subTab === 'rules' ? ' active' : '') + '" data-ai-sub="rules">推荐与额度策略 (' + ai.rules.length + ')</button>' +
          '<button type="button" class="subtab-btn' + (ai.subTab === 'products' ? ' active' : '') + '" data-ai-sub="products">产品库与标签特征 (' + ai.products.length + ')</button>' +
          '<button type="button" class="subtab-btn' + (ai.subTab === 'settings' ? ' active' : '') + '" data-ai-sub="settings">模型与权限设置</button>' +
          '<button type="button" class="subtab-btn' + (ai.subTab === 'sandbox' ? ' active' : '') + '" data-ai-sub="sandbox">策略沙盒测试</button>' +
          '</div>';

        var bodyHtml = '';
        if (ai.subTab === 'rules') {
          var prodMap = {};
          (ai.products || []).forEach(function (p) { prodMap[p.id] = p; });
          var rRows = (ai.rules || []).map(function (r) {
            var c = r.conditions || {};
            var ageTxt = (c.minAge || 0) + '-' + (c.maxAge || 105) + '岁';
            var bMin = Number(c.minBudget || 0);
            var bMax = Number(c.maxBudget || 0);
            var budgetTxt = bMin === 0 && bMax === 0 ? '预算不限' : (bMax === 0 ? '≥ ¥' + bMin.toLocaleString() : '¥' + bMin.toLocaleString() + '~' + bMax.toLocaleString());
            var goalsTxt = (c.goals || []).map(function (g) { return '<span class="tag-chip">' + esc(goalNames[g] || g) + '</span>'; }).join('');
            var recTxt = (r.recommendations || []).map(function (rec) {
              var pName = (prodMap[rec.productId] && prodMap[rec.productId].name) || rec.productId;
              var amtDesc = rec.budgetRatio ? ('预算 ' + Math.round(rec.budgetRatio * 100) + '%') : (rec.amountValue ? ('¥' + Number(rec.amountValue).toLocaleString()) : (rec.planTier || '默认'));
              return '<div><strong>' + esc(pName) + '</strong> <span class="muted">(' + esc(modeNames[rec.amountMode] || rec.amountMode) + ' · ' + esc(amtDesc) + (rec.paymentPeriod ? ' · ' + esc(rec.paymentPeriod) : '') + ')</span></div>';
            }).join('');
            return '<tr>' +
              '<td><strong>#' + Number(r.priority || 100) + '</strong></td>' +
              '<td><strong>' + esc(r.name) + '</strong><div class="muted">' + esc(catNames[r.category] || r.category) + '</div></td>' +
              '<td><div>' + esc(ageTxt) + ' · ' + esc(budgetTxt) + '</div><div>' + (goalsTxt || '<span class="muted">不限目标</span>') + '</div></td>' +
              '<td>' + (recTxt || '<span class="muted">未配置推荐产品</span>') + '</td>' +
              '<td>' + (r.active ? '<span class="badge badge-green">启用</span>' : '<span class="badge badge-gray">停用</span>') + '</td>' +
              '<td><div class="actions"><button type="button" class="btn btn-ghost btn-sm js-ai-edit-rule" data-id="' + esc(r.id) + '">编辑</button><button type="button" class="btn btn-ghost btn-sm js-ai-del-rule" data-id="' + esc(r.id) + '">删除</button></div></td>' +
              '</tr>';
          }).join('');
          bodyHtml = '<div class="card"><div class="card-head"><span class="card-title">AI 推荐与额度策略规则（按优先级从小到大匹配）</span><button id="aiNewRuleBtn" type="button" class="btn btn-primary btn-sm">+ 新增策略规则</button></div>' +
            '<div class="table-wrap"><table><thead><tr><th>优先级</th><th>策略名称</th><th>适用画像条件</th><th>推荐产品与额度</th><th>状态</th><th>操作</th></tr></thead><tbody>' +
            (rRows || '<tr><td colspan="6" class="muted">暂无策略规则，请点击右上角新增</td></tr>') +
            '</tbody></table></div></div>';
        } else if (ai.subTab === 'products') {
          var filteredProds = (ai.products || []).filter(function (p) {
            return ai.productCategory === 'all' || p.category === ai.productCategory;
          });
          var pRows = filteredProds.map(function (p) {
            var tagsHtml = (p.tags || []).map(function (t) { return '<span class="tag-chip">' + esc(t) + '</span>'; }).join('');
            var ridersCount = (p.availableRiders || []).length;
            var bRange = (p.minBudget || 0) === 0 && (p.maxBudget || 0) === 0 ? '不限' : ((p.minBudget || 0) + '~' + (p.maxBudget || '不限'));
            return '<tr>' +
              '<td><strong>' + esc(p.name) + '</strong><div class="muted">代码：<code>' + esc(p.productCode || '按名称匹配') + '</code>' + (ridersCount > 0 ? (' · 附加险 ' + ridersCount + ' 项') : '') + '</div></td>' +
              '<td><span class="badge badge-crimson">' + esc(catNames[p.category] || p.category) + '</span></td>' +
              '<td>' + (tagsHtml || '<span class="muted">无标签</span>') + '</td>' +
              '<td>' + Number(p.minAge) + '-' + Number(p.maxAge) + '岁<div class="muted">预算 ' + esc(bRange) + '</div></td>' +
              '<td>' + esc(modeNames[p.amountMode] || p.amountMode || '按保额') + '<div class="muted">默认 ' + Number(p.defaultAmount || 0).toLocaleString() + (p.defaultPaymentPeriod ? ' · ' + esc(p.defaultPaymentPeriod) : '') + '</div></td>' +
              '<td>' + (p.active ? '<span class="badge badge-green">启用</span>' : '<span class="badge badge-gray">停用</span>') + '</td>' +
              '<td><div class="actions"><button type="button" class="btn btn-ghost btn-sm js-ai-edit-prod" data-id="' + esc(p.id) + '">编辑</button><button type="button" class="btn btn-ghost btn-sm js-ai-del-prod" data-id="' + esc(p.id) + '">删除</button></div></td>' +
              '</tr>';
          }).join('');
          bodyHtml = '<div class="card"><div class="card-head"><span class="card-title">可推荐产品库与 AI 识别特征标签</span><div class="filters">' +
            '<select id="aiProdCatFilter">' +
            '<option value="all"' + (ai.productCategory === 'all' ? ' selected' : '') + '>全部分类</option>' +
            '<option value="medical"' + (ai.productCategory === 'medical' ? ' selected' : '') + '>医疗险</option>' +
            '<option value="critical_illness"' + (ai.productCategory === 'critical_illness' ? ' selected' : '') + '>重疾险</option>' +
            '<option value="annuity"' + (ai.productCategory === 'annuity' ? ' selected' : '') + '>年金险</option>' +
            '<option value="whole_life"' + (ai.productCategory === 'whole_life' ? ' selected' : '') + '>增额终身寿</option>' +
            '<option value="pension"' + (ai.productCategory === 'pension' ? ' selected' : '') + '>个人养老金</option>' +
            '<option value="accident"' + (ai.productCategory === 'accident' ? ' selected' : '') + '>意外险</option>' +
            '<option value="term_life"' + (ai.productCategory === 'term_life' ? ' selected' : '') + '>定期寿险</option>' +
            '</select>' +
            '<button id="aiSeedProdBtn" type="button" class="btn btn-ghost btn-sm">✨ 自动生成初始产品库</button>' +
            '<button id="aiNewProdBtn" type="button" class="btn btn-primary btn-sm">+ 新增产品</button></div></div>' +
            '<div class="table-wrap"><table><thead><tr><th>产品名称 / 代码</th><th>分类</th><th>特征标签（AI 识别依据）</th><th>适用范围</th><th>主填维度</th><th>状态</th><th>操作</th></tr></thead><tbody>' +
            (pRows || '<tr><td colspan="7" class="muted">暂无产品</td></tr>') +
            '</tbody></table></div></div>';
        } else if (ai.subTab === 'settings') {
          var s = ai.settings || {};
          bodyHtml = '<div class="card">' +
            '<div class="card-head"><span class="card-title">大模型接口与权限设置</span><div class="actions">' +
            '<button type="button" class="btn btn-ghost btn-sm js-ai-preset" data-url="https://api.deepseek.com/v1" data-model="deepseek-chat">DeepSeek</button>' +
            '<button type="button" class="btn btn-ghost btn-sm js-ai-preset" data-url="https://dashscope.aliyuncs.com/compatible-mode/v1" data-model="qwen-plus">通义千问</button>' +
            '<button type="button" class="btn btn-ghost btn-sm js-ai-preset" data-url="https://api.openai.com/v1" data-model="gpt-4o-mini">OpenAI</button>' +
            '<button type="button" class="btn btn-ghost btn-sm js-ai-preset" data-url="https://generativelanguage.googleapis.com/v1beta/openai" data-model="gemini-2.5-flash">Gemini</button>' +
            '</div></div>' +
            '<div class="form-grid-2">' +
            '<div class="field"><label class="label">功能总开关</label><select id="aiSetEnabled"><option value="1"' + (s.enabled !== false ? ' selected' : '') + '>开启 AI 识别</option><option value="0"' + (s.enabled === false ? ' selected' : '') + '>关闭 AI 识别</option></select></div>' +
            '<div class="field"><label class="label">会员访问权限</label><select id="aiSetPolicy"><option value="member_or_trial"' + (s.accessPolicy === 'member_or_trial' ? ' selected' : '') + '>试用期及精英/销冠会员可用</option><option value="pro_only"' + (s.accessPolicy === 'pro_only' ? ' selected' : '') + '>仅限销冠会员</option><option value="all"' + (s.accessPolicy === 'all' ? ' selected' : '') + '>全员免费开放</option></select></div>' +
            '<div class="field"><label class="label">每人每日调用上限（次）</label><input id="aiSetLimit" type="number" min="1" max="1000" value="' + Number(s.dailyLimitPerUser || 30) + '" /></div>' +
            '<div class="field"><label class="label">LLM Temperature (0~1.5)</label><input id="aiSetTemp" type="number" step="0.1" min="0" max="1.5" value="' + Number(s.llmTemperature ?? 0.2) + '" /></div>' +
            '<div class="field"><label class="label">LLM Base URL（OpenAI 兼容协议）</label><input id="aiSetLlmUrl" placeholder="如 https://api.deepseek.com/v1" value="' + esc(s.llmBaseUrl || '') + '" /></div>' +
            '<div class="field"><label class="label">LLM Model 名称</label><input id="aiSetLlmModel" placeholder="如 deepseek-chat / qwen-plus" value="' + esc(s.llmModel || 'deepseek-chat') + '" /></div>' +
            '</div>' +
            '<div class="field"><label class="label">LLM API Key' + (s.hasLlmApiKey ? '（已配置：' + esc(s.llmApiKeyMasked) + (s.llmFromEnv ? ' · 来自环境变量' : '') + '，留空保持不变）' : '（未配置，当前将使用规则引擎兜底）') + '</label><input id="aiSetLlmKey" type="password" placeholder="输入新 API Key 覆盖，留空则不修改" /></div>' +
            '<div class="field"><label class="label">运营补充系统提示词（可选，追加给大模型）</label><textarea id="aiSetPromptExtra" rows="3" placeholder="例如：高预算客户优先考虑特需医疗；客户有传承需求时优先增额终身寿...">' + esc(s.systemPromptExtra || '') + '</textarea></div>' +
            '<div class="form-grid-2">' +
            '<div class="field"><label class="label">语音转写 ASR Base URL（可选，如不支持浏览器语音时的服务端兜底）</label><input id="aiSetAsrUrl" placeholder="https://api.openai.com/v1" value="' + esc(s.asrBaseUrl || '') + '" /></div>' +
            '<div class="field"><label class="label">ASR Model</label><input id="aiSetAsrModel" placeholder="whisper-1" value="' + esc(s.asrModel || 'whisper-1') + '" /></div>' +
            '</div>' +
            '<div class="field"><label class="label">ASR API Key' + (s.hasAsrApiKey ? '（已配置：' + esc(s.asrApiKeyMasked) + '）' : '') + '</label><input id="aiSetAsrKey" type="password" placeholder="留空则不修改" /></div>' +
            '<div class="actions"><button id="aiSaveSettingsBtn" type="button" class="btn btn-primary">保存配置</button><button id="aiTestConnBtn" type="button" class="btn btn-ghost">测试 LLM 连通性</button></div>' +
            '</div>';
        } else {
          var sbRes = ai.sandboxResult;
          var sbHtml = '';
          if (sbRes) {
            var recsHtml = (sbRes.recommendations || []).map(function (item) {
              return '<div class="rec-row-card"><div><strong>' + esc(item.productName) + '</strong> <span class="badge badge-crimson">' + esc(catNames[item.category] || item.category) + '</span> <span class="badge badge-gray">' + esc(item.matchedRuleName) + '</span></div>' +
                '<div class="muted">档次：' + esc(item.planTier || '默认') + ' · 模式：' + esc(modeNames[item.amountMode] || item.amountMode) + ' · 数值：<strong>' + Number(item.amountValue || 0).toLocaleString() + '</strong> · 交费期：' + esc(item.paymentPeriod || '—') + '</div>' +
                '<div>' + esc(item.reason || '') + '</div></div>';
            }).join('');
            sbHtml = '<div class="card"><div class="card-head"><span class="card-title">沙盒识别结果</span><span class="badge badge-green">' + esc(sbRes.engineMode) + ' · ' + esc(sbRes.model) + ' · ' + Number(sbRes.latencyMs || 0) + 'ms</span></div>' +
              '<p><strong>AI 总结：</strong>' + esc(sbRes.summary) + '</p>' +
              '<p class="muted"><strong>命中策略：</strong>' + ((sbRes.matchedRules || []).map(function (r) { return esc(r.name); }).join('、') || '无（产品标签兜底）') + '</p>' +
              '<p class="muted"><strong>解析画像：</strong>关系 ' + esc(sbRes.customer && sbRes.customer.relation) + ' · 被保人 ' + esc(sbRes.customer && sbRes.customer.insured && sbRes.customer.insured.age) + '岁' + (sbRes.customer && sbRes.customer.insured && sbRes.customer.insured.gender === 'F' ? '女' : '男') + ' · 预算 ¥' + Number((sbRes.customer && sbRes.customer.annualBudget) || 0).toLocaleString() + ' · 目标 ' + esc((sbRes.customer && sbRes.customer.goals || []).join(', ')) + '</p>' +
              '<div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">' + (recsHtml || '<div class="muted">未匹配到推荐产品</div>') + '</div></div>';
          }
          bodyHtml = '<div class="card">' +
            '<div class="card-head"><span class="card-title">策略与模型沙盒测试</span><div class="actions">' +
            '<button type="button" class="btn btn-ghost btn-sm js-sb-sample" data-text="28岁女，有社保，年预算8000，想买百万医疗和重疾险">低预算基础保障</button>' +
            '<button type="button" class="btn btn-ghost btn-sm js-sb-sample" data-text="38岁男企业主，有社保，年预算5万，想配高端特需医疗和退休养老金">中高预算医疗+养老</button>' +
            '<button type="button" class="btn btn-ghost btn-sm js-sb-sample" data-text="42岁妈妈给5岁儿子存教育金和稳健储蓄，年预算10万">子女教育增额寿</button>' +
            '</div></div>' +
            '<div class="field"><label class="label">模拟客户描述文本</label><textarea id="aiSandboxInput" rows="3">' + esc(ai.sandboxInput || '') + '</textarea></div>' +
            '<div class="filters"><select id="aiSandboxMode"><option value="auto"' + (ai.sandboxMode === 'auto' ? ' selected' : '') + '>自动模式（优先 LLM，未配降级规则）</option><option value="rules_only"' + (ai.sandboxMode === 'rules_only' ? ' selected' : '') + '>仅测试策略规则引擎</option></select>' +
            '<button id="aiRunSandboxBtn" type="button" class="btn btn-primary"' + (ai.sandboxLoading ? ' disabled' : '') + '>' + (ai.sandboxLoading ? '分析中...' : '模拟 AI 分析') + '</button></div>' +
            '</div>' + sbHtml;
        }

        return subNav + bodyHtml;
      }

      function render() {
        document.querySelectorAll('.tab-btn').forEach(function (btn) {
          btn.classList.toggle('active', btn.getAttribute('data-tab') === state.activeTab);
        });
        var main = document.getElementById('mainArea');
        if (state.activeTab === 'overview') main.innerHTML = renderOverview();
        else if (state.activeTab === 'users') main.innerHTML = renderUsers();
        else if (state.activeTab === 'orders') main.innerHTML = renderOrders();
        else if (state.activeTab === 'usage') main.innerHTML = renderUsage();
        else if (state.activeTab === 'ai') main.innerHTML = renderAi();
        else main.innerHTML = renderCards();
        bindDynamicEvents();
      }

      function loadCurrentTab() {
        if (state.activeTab === 'overview') {
          return apiFetch('/api/v1/admin/overview').then(function (res) { state.overview = res; render(); });
        }
        if (state.activeTab === 'users') {
          var u = state.users;
          return apiFetch('/api/v1/admin/users?q=' + encodeURIComponent(u.q) + '&tier=' + encodeURIComponent(u.tier) + '&limit=80')
            .then(function (res) { state.users.total = res.total; state.users.items = res.items || []; render(); });
        }
        if (state.activeTab === 'orders') {
          var o = state.orders;
          return apiFetch('/api/v1/admin/orders?status=' + encodeURIComponent(o.status) + '&q=' + encodeURIComponent(o.q) + '&limit=80')
            .then(function (res) { state.orders.summary = res.summary || {}; state.orders.items = res.items || []; render(); });
        }
        if (state.activeTab === 'usage') {
          var us = state.usage;
          return apiFetch('/api/v1/admin/usage?q=' + encodeURIComponent(us.q) + '&sourceType=' + encodeURIComponent(us.sourceType) + '&limit=80')
            .then(function (res) { state.usage.logs = res.logs || []; state.usage.topUsers = res.topUsers || []; state.usage.packs = res.packs || []; render(); });
        }
        if (state.activeTab === 'ai') {
          return Promise.all([
            apiFetch('/api/v1/admin/ai/settings'),
            apiFetch('/api/v1/admin/ai/products'),
            apiFetch('/api/v1/admin/ai/rules')
          ]).then(function (arr) {
            state.ai.settings = arr[0].settings || {};
            state.ai.products = arr[1].items || [];
            state.ai.rules = arr[2].items || [];
            render();
          });
        }
        var c = state.cards;
        return apiFetch('/api/v1/admin/cards?status=' + encodeURIComponent(c.status) + '&q=' + encodeURIComponent(c.q) + '&limit=80')
          .then(function (res) { state.cards.summary = res.summary || {}; state.cards.items = res.items || []; render(); });
      }

      function showUserDetailModal(code) {
        apiFetch('/api/v1/admin/users/' + encodeURIComponent(code)).then(function (res) {
          var s = res.snapshot || {};
          var prof = s.profile || {};
          var quota = s.poiQuota || {};
          var ordRows = (res.orders || []).map(function (r) {
            return '<tr><td><code>' + esc(r.outTradeNo) + '</code></td><td>' + esc(r.packageId) + '</td><td>' + fmtYuan(r.amountFen) + '</td><td>' + (r.status === 'paid' ? '已支付' : '待支付') + '</td><td>' + fmtTime(r.createdAt) + '</td></tr>';
          }).join('');
          var legRows = (res.ledger || []).slice(0, 20).map(function (r) {
            return '<tr><td>' + esc(r.remark || r.bizType) + '</td><td>' + (r.delta >= 0 ? '+' + r.delta : r.delta) + '</td><td>' + r.balanceAfter + '</td><td>' + fmtTime(r.createdAt) + '</td></tr>';
          }).join('');
          var useRows = (res.poiUsages || []).slice(0, 20).map(function (r) {
            return '<tr><td>' + esc(r.sourceType) + '</td><td>' + Number(r.fileCount || 1) + '</td><td>' + fmtTime(r.createdAt) + '</td></tr>';
          }).join('');
          openModal('用户详情：' + esc(code), [
            '<div class="kpi-grid">',
            '<div class="kpi-card"><div class="kpi-k">顾问姓名</div><div class="kpi-v" style="font-size:16px;">' + esc(prof.displayName || '未填') + '</div><div class="kpi-sub">' + esc(prof.title || '') + ' · ' + esc(prof.contact || '') + '</div></div>',
            '<div class="kpi-card"><div class="kpi-k">积分余额</div><div class="kpi-v">' + Number((s.user && s.user.pointsBalance) || 0).toLocaleString() + '</div></div>',
            '<div class="kpi-card"><div class="kpi-k">检视总剩余</div><div class="kpi-v">' + Number(quota.total || 0) + ' 次</div><div class="kpi-sub">免费 ' + (quota.freeRemaining || 0) + ' · 订阅 ' + (quota.subscriptionRemaining || 0) + ' · 包 ' + (quota.ownPacksRemaining || 0) + '+' + (quota.sharedPacksRemaining || 0) + '</div></div>',
            '</div>',
            '<div class="card"><div class="card-title" style="margin-bottom:8px;">付费订单</div><table><thead><tr><th>订单号</th><th>档位</th><th>金额</th><th>状态</th><th>时间</th></tr></thead><tbody>' + (ordRows || '<tr><td colspan="5" class="muted">暂无订单</td></tr>') + '</tbody></table></div>',
            '<div class="card"><div class="card-title" style="margin-bottom:8px;">积分与操作流水</div><table><thead><tr><th>事项</th><th>变动</th><th>结余</th><th>时间</th></tr></thead><tbody>' + (legRows || '<tr><td colspan="4" class="muted">暂无流水</td></tr>') + '</tbody></table></div>',
            '<div class="card"><div class="card-title" style="margin-bottom:8px;">最近保单检视记录</div><table><thead><tr><th>来源</th><th>PDF数</th><th>时间</th></tr></thead><tbody>' + (useRows || '<tr><td colspan="3" class="muted">暂无记录</td></tr>') + '</tbody></table></div>'
          ].join(''));
        }).catch(function (err) { toast(err.message, 'error'); });
      }

      function bindDynamicEvents() {
        var uBtn = document.getElementById('uFilterBtn');
        if (uBtn) {
          uBtn.onclick = function () {
            state.users.q = document.getElementById('uSearchInput').value.trim();
            state.users.tier = document.getElementById('uTierSelect').value;
            loadCurrentTab().catch(function (e) { toast(e.message, 'error'); });
          };
        }
        var oBtn = document.getElementById('oFilterBtn');
        if (oBtn) {
          oBtn.onclick = function () {
            state.orders.q = document.getElementById('oSearchInput').value.trim();
            state.orders.status = document.getElementById('oStatusSelect').value;
            loadCurrentTab().catch(function (e) { toast(e.message, 'error'); });
          };
        }
        var useBtn = document.getElementById('useFilterBtn');
        if (useBtn) {
          useBtn.onclick = function () {
            state.usage.q = document.getElementById('useSearchInput').value.trim();
            state.usage.sourceType = document.getElementById('useSourceSelect').value;
            loadCurrentTab().catch(function (e) { toast(e.message, 'error'); });
          };
        }
        var cBtn = document.getElementById('cFilterBtn');
        if (cBtn) {
          cBtn.onclick = function () {
            state.cards.q = document.getElementById('cSearchInput').value.trim();
            state.cards.status = document.getElementById('cStatusSelect').value;
            loadCurrentTab().catch(function (e) { toast(e.message, 'error'); });
          };
        }

        var genBtn = document.getElementById('genCardsBtn');
        if (genBtn) {
          genBtn.onclick = function () {
            var points = Number(document.getElementById('genPointsInput').value || 0);
            var count = Number(document.getElementById('genCountInput').value || 1);
            var batchNo = document.getElementById('genBatchInput').value.trim();
            var expiresInDays = Number(document.getElementById('genDaysInput').value || 0);
            genBtn.disabled = true;
            apiFetch('/api/v1/admin/cards/generate', {
              method: 'POST',
              body: { points: points, count: count, batchNo: batchNo || undefined, expiresInDays: expiresInDays || undefined }
            }).then(function (res) {
              state.cards.generated = res;
              toast('已生成 ' + res.count + ' 张卡密', 'success');
              return loadCurrentTab();
            }).catch(function (e) {
              genBtn.disabled = false;
              toast(e.message, 'error');
            });
          };
        }
        var copyGenBtn = document.getElementById('copyGenCodesBtn');
        if (copyGenBtn) {
          copyGenBtn.onclick = function () {
            var txt = document.getElementById('genCodesText').value;
            if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast('已复制卡密', 'success'); });
          };
        }

        document.querySelectorAll('.js-user-detail').forEach(function (btn) {
          btn.onclick = function () { showUserDetailModal(btn.getAttribute('data-code')); };
        });

        document.querySelectorAll('.js-user-points').forEach(function (btn) {
          btn.onclick = function () {
            var code = btn.getAttribute('data-code');
            openModal('调整积分：' + code, [
              '<div class="field"><label class="label">积分变动（正数发分，负数扣分）</label><input id="mPtsDelta" type="number" value="1000" /></div>',
              '<div class="field"><label class="label">备注</label><input id="mPtsRemark" value="管理员后台调账" /></div>',
              '<button id="mPtsSubmit" type="button" class="btn btn-primary">确认调整</button>'
            ].join(''));
            document.getElementById('mPtsSubmit').onclick = function () {
              var delta = Number(document.getElementById('mPtsDelta').value || 0);
              var remark = document.getElementById('mPtsRemark').value.trim();
              apiFetch('/api/v1/admin/points/grant', { method: 'POST', body: { agentCode: code, delta: delta, remark: remark } })
                .then(function (res) { closeModal(); toast('调整成功，结余 ' + res.balanceAfter + ' 积分', 'success'); return loadCurrentTab(); })
                .catch(function (e) { toast(e.message, 'error'); });
            };
          };
        });

        document.querySelectorAll('.js-user-sub').forEach(function (btn) {
          btn.onclick = function () {
            var code = btn.getAttribute('data-code');
            openModal('赠送订阅：' + code, [
              '<div class="field"><label class="label">订阅方案</label><select id="mSubPlan"><option value="basic_trial_7d">精英会员（7天体验）</option><option value="basic_monthly">精英会员（30天）</option><option value="basic_yearly">精英会员（365天）</option><option value="pro_monthly" selected>销冠会员（30天 + 12次检视）</option><option value="pro_yearly">销冠会员（365天 + 每周期20次）</option></select></div>',
              '<div class="field"><label class="label">备注</label><input id="mSubRemark" value="管理员后台赠送订阅" /></div>',
              '<button id="mSubSubmit" type="button" class="btn btn-primary">确认赠送</button>'
            ].join(''));
            document.getElementById('mSubSubmit').onclick = function () {
              var planCode = document.getElementById('mSubPlan').value;
              var remark = document.getElementById('mSubRemark').value.trim();
              apiFetch('/api/v1/admin/users/' + encodeURIComponent(code) + '/subscription', { method: 'POST', body: { planCode: planCode, remark: remark } })
                .then(function () { closeModal(); toast('订阅赠送成功', 'success'); return loadCurrentTab(); })
                .catch(function (e) { toast(e.message, 'error'); });
            };
          };
        });

        document.querySelectorAll('.js-user-poi').forEach(function (btn) {
          btn.onclick = function () {
            var code = btn.getAttribute('data-code');
            openModal('补充保单检视次数 / 延长试用：' + code, [
              '<div class="field"><label class="label">增减免费检视次数（如 5 或 -1）</label><input id="mPoiDelta" type="number" value="5" /></div>',
              '<div class="field"><label class="label">延长试用天数（如 7，不延长填 0）</label><input id="mTrialDays" type="number" min="0" value="0" /></div>',
              '<div class="field"><label class="label">备注</label><input id="mPoiRemark" value="管理员后台补充额度" /></div>',
              '<button id="mPoiSubmit" type="button" class="btn btn-primary">确认执行</button>'
            ].join(''));
            document.getElementById('mPoiSubmit').onclick = function () {
              var freePoiDelta = Number(document.getElementById('mPoiDelta').value || 0);
              var extendTrialDays = Number(document.getElementById('mTrialDays').value || 0);
              var remark = document.getElementById('mPoiRemark').value.trim();
              apiFetch('/api/v1/admin/users/' + encodeURIComponent(code) + '/poi-credits', {
                method: 'POST',
                body: { freePoiDelta: freePoiDelta, extendTrialDays: extendTrialDays, remark: remark }
              }).then(function () { closeModal(); toast('额度调整成功', 'success'); return loadCurrentTab(); })
                .catch(function (e) { toast(e.message, 'error'); });
            };
          };
        });

        document.querySelectorAll('.js-confirm-order').forEach(function (btn) {
          btn.onclick = function () {
            var outTradeNo = btn.getAttribute('data-no');
            if (!confirm('确认将订单 ' + outTradeNo + ' 标记为已支付并发放对应积分吗？')) return;
            btn.disabled = true;
            apiFetch('/api/v1/admin/orders/' + encodeURIComponent(outTradeNo) + '/confirm', { method: 'POST', body: {} })
              .then(function () { toast('订单已核销入账', 'success'); return loadCurrentTab(); })
              .catch(function (e) { btn.disabled = false; toast(e.message, 'error'); });
          };
        });

        // AI 策略配置子页面事件
        document.querySelectorAll('[data-ai-sub]').forEach(function (btn) {
          btn.onclick = function () {
            state.ai.subTab = btn.getAttribute('data-ai-sub') || 'rules';
            render();
          };
        });

        var prodCatSel = document.getElementById('aiProdCatFilter');
        if (prodCatSel) {
          prodCatSel.onchange = function () {
            state.ai.productCategory = prodCatSel.value || 'all';
            render();
          };
        }

        function openAiProductModal(prod) {
          var p = prod || { name: '', productCode: '', category: 'medical', matchKeywords: [], tags: [], minAge: 0, maxAge: 70, minBudget: 0, maxBudget: 0, amountMode: 'coverage', defaultAmount: 500000, planTiers: [], paymentPeriods: ['10年', '20年'], defaultPaymentPeriod: '20年', coveragePeriods: ['终身'], defaultCoveragePeriod: '终身', availableRiders: [], defaultRiders: [], calcRuleNote: '', featureSummary: '', sortOrder: 100, active: true };
          var ridersDraft = JSON.parse(JSON.stringify(p.availableRiders || []));
          var quickTags = ['百万医疗', '高端医疗', '特需/国际部', '0免赔', '保证续保', '性价比', '有社保优选', '重疾兜底', '少儿重疾', '养老现金流', '终身领取', '增额终身寿', '灵活减保', '子女教育储备', '财富传承', '个人养老金', '税优抵扣'];
          var tagPicks = quickTags.map(function (t) { return '<button type="button" class="tag-pick js-pick-tag" data-tag="' + esc(t) + '">+ ' + esc(t) + '</button>'; }).join(' ');
          openModal((prod ? '编辑产品：' : '新增产品：') + esc(p.name || ''), [
            '<div class="form-grid-2">',
            '<div class="field"><label class="label">产品名称 *</label><input id="apName" value="' + esc(p.name) + '" placeholder="如：传世无忧高端医疗" /></div>',
            '<div class="field"><label class="label">AIA 产品代码（选填，用于精确匹配）</label><input id="apCode" value="' + esc(p.productCode || '') + '" placeholder="如：G_PPB / G_QAUWT / G_DIMB" /></div>',
            '<div class="field"><label class="label">产品分类</label><select id="apCat">' +
              '<option value="medical"' + (p.category === 'medical' ? ' selected' : '') + '>医疗险</option>' +
              '<option value="critical_illness"' + (p.category === 'critical_illness' ? ' selected' : '') + '>重疾险</option>' +
              '<option value="annuity"' + (p.category === 'annuity' ? ' selected' : '') + '>年金险</option>' +
              '<option value="whole_life"' + (p.category === 'whole_life' ? ' selected' : '') + '>增额终身寿</option>' +
              '<option value="pension"' + (p.category === 'pension' ? ' selected' : '') + '>个人养老金</option>' +
              '<option value="accident"' + (p.category === 'accident' ? ' selected' : '') + '>意外险</option>' +
              '<option value="term_life"' + (p.category === 'term_life' ? ' selected' : '') + '>定期寿险</option>' +
            '</select></div>',
            '<div class="field"><label class="label">保费计算方式（主填维度）</label><select id="apMode">' +
              '<option value="coverage"' + (p.amountMode === 'coverage' ? ' selected' : '') + '>按保额算保费（填基本保额）</option>' +
              '<option value="premium"' + (p.amountMode === 'premium' ? ' selected' : '') + '>按保费算保额（填年交保费）</option>' +
              '<option value="plan"' + (p.amountMode === 'plan' ? ' selected' : '') + '>按保障计划档次（固定保额）</option>' +
              '<option value="unit"' + (p.amountMode === 'unit' ? ' selected' : '') + '>按份数（每份固定保额）</option>' +
            '</select></div>',
            '<div class="field"><label class="label">默认推荐数值（元/份）</label><input id="apDefAmt" type="number" min="0" value="' + Number(p.defaultAmount || 0) + '" /></div>',
            '<div class="field"><label class="label">默认交费期</label><input id="apDefPay" value="' + esc(p.defaultPaymentPeriod || '') + '" placeholder="如：20年 / 5年 / 1年" /></div>',
            '<div class="field"><label class="label">适用最小年龄</label><input id="apMinAge" type="number" min="0" max="105" value="' + Number(p.minAge || 0) + '" /></div>',
            '<div class="field"><label class="label">适用最大年龄</label><input id="apMaxAge" type="number" min="0" max="105" value="' + Number(p.maxAge ?? 80) + '" /></div>',
            '<div class="field"><label class="label">建议最小年预算（0不限）</label><input id="apMinBudget" type="number" min="0" value="' + Number(p.minBudget || 0) + '" /></div>',
            '<div class="field"><label class="label">建议最大年预算（0不限）</label><input id="apMaxBudget" type="number" min="0" value="' + Number(p.maxBudget || 0) + '" /></div>',
            '</div>',
            '<div class="field"><label class="label">保费计算规则说明</label><input id="apCalcNote" value="' + esc(p.calcRuleNote || '') + '" placeholder="如：输入基本保额（coverageEnable=Y），系统自动试算年交保费" /></div>',
            '<div class="field"><label class="label">特征标签（逗号分隔，点击下方标签快捷添加）</label><input id="apTags" value="' + esc((p.tags || []).join(', ')) + '" /><div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">' + tagPicks + '</div></div>',
            '<div class="field"><label class="label">匹配关键词（逗号分隔，用于选产品页定位）</label><input id="apKeywords" value="' + esc((p.matchKeywords || []).join(', ')) + '" /></div>',
            '<div class="form-grid-2">',
            '<div class="field"><label class="label">可选计划档次（逗号分隔）</label><input id="apTiers" value="' + esc((p.planTiers || []).join(', ')) + '" placeholder="如：标准计划, 特需计划" /></div>',
            '<div class="field"><label class="label">可选交费期（逗号分隔）</label><input id="apPays" value="' + esc((p.paymentPeriods || []).join(', ')) + '" placeholder="如：趸交, 3年, 5年, 10年" /></div>',
            '<div class="field"><label class="label">可选保障期间（逗号分隔）</label><input id="apCovPeriods" value="' + esc((p.coveragePeriods || ['终身']).join(', ')) + '" placeholder="如：终身, 至70周岁, 1年" /></div>',
            '<div class="field"><label class="label">默认保障期间</label><input id="apDefCovPeriod" value="' + esc(p.defaultCoveragePeriod || '终身') + '" /></div>',
            '</div>',
            '<div class="field"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;"><label class="label" style="margin:0;">可选附加险方案（供 AI 配单弹窗勾选）</label><button type="button" id="apAddRiderBtn" class="btn btn-ghost btn-sm">+ 添加附加险</button></div><div id="apRidersList" style="display:flex;flex-direction:column;gap:6px;"></div></div>',
            '<div class="field"><label class="label">产品卖点与 AI 识别说明</label><textarea id="apSummary" rows="2">' + esc(p.featureSummary || '') + '</textarea></div>',
            '<div class="form-grid-2">',
            '<div class="field"><label class="label">排序权重（越小越靠前）</label><input id="apSort" type="number" value="' + Number(p.sortOrder ?? 100) + '" /></div>',
            '<div class="field"><label class="label">启用状态</label><select id="apActive"><option value="1"' + (p.active !== false ? ' selected' : '') + '>启用</option><option value="0"' + (p.active === false ? ' selected' : '') + '>停用</option></select></div>',
            '</div>',
            '<button id="apSaveBtn" type="button" class="btn btn-primary">保存产品</button>'
          ].join(''));

          function renderRidersEditor() {
            var box = document.getElementById('apRidersList');
            if (!box) return;
            if (ridersDraft.length === 0) {
              box.innerHTML = '<div class="muted" style="font-size:12px;">暂无可选附加险，点击右上角添加</div>';
              return;
            }
            box.innerHTML = ridersDraft.map(function (rd, rIdx) {
              return '<div style="display:grid;grid-template-columns:110px 1fr 110px 100px auto auto;gap:6px;align-items:center;">' +
                '<input class="js-rd-code" data-idx="' + rIdx + '" value="' + esc(rd.code || '') + '" placeholder="代码如QCCR10" />' +
                '<input class="js-rd-name" data-idx="' + rIdx + '" value="' + esc(rd.name || '') + '" placeholder="附加险名称" />' +
                '<select class="js-rd-mode" data-idx="' + rIdx + '">' +
                  '<option value="coverage"' + (rd.amountMode === 'coverage' ? ' selected' : '') + '>按保额</option>' +
                  '<option value="premium"' + (rd.amountMode === 'premium' ? ' selected' : '') + '>按保费</option>' +
                  '<option value="plan"' + (rd.amountMode === 'plan' ? ' selected' : '') + '>随主险/计划</option>' +
                '</select>' +
                '<input class="js-rd-amt" type="number" data-idx="' + rIdx + '" value="' + Number(rd.defaultAmount || 0) + '" placeholder="默认额度" />' +
                '<label style="font-size:12px;display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" class="js-rd-def" data-idx="' + rIdx + '"' + (rd.defaultSelected ? ' checked' : '') + ' />默认</label>' +
                '<button type="button" class="btn btn-ghost btn-sm js-rd-del" data-idx="' + rIdx + '">删</button>' +
              '</div>';
            }).join('');
            box.querySelectorAll('.js-rd-code').forEach(function (el) { el.oninput = function () { ridersDraft[Number(el.getAttribute('data-idx'))].code = el.value.trim(); }; });
            box.querySelectorAll('.js-rd-name').forEach(function (el) { el.oninput = function () { ridersDraft[Number(el.getAttribute('data-idx'))].name = el.value.trim(); }; });
            box.querySelectorAll('.js-rd-mode').forEach(function (el) { el.onchange = function () { ridersDraft[Number(el.getAttribute('data-idx'))].amountMode = el.value; }; });
            box.querySelectorAll('.js-rd-amt').forEach(function (el) { el.oninput = function () { ridersDraft[Number(el.getAttribute('data-idx'))].defaultAmount = Number(el.value || 0); }; });
            box.querySelectorAll('.js-rd-def').forEach(function (el) { el.onchange = function () { ridersDraft[Number(el.getAttribute('data-idx'))].defaultSelected = el.checked; }; });
            box.querySelectorAll('.js-rd-del').forEach(function (el) { el.onclick = function () { ridersDraft.splice(Number(el.getAttribute('data-idx')), 1); renderRidersEditor(); }; });
          }
          renderRidersEditor();
          var addRdBtn = document.getElementById('apAddRiderBtn');
          if (addRdBtn) {
            addRdBtn.onclick = function () {
              ridersDraft.push({ code: '', name: '', amountMode: 'coverage', defaultAmount: 0, defaultSelected: false });
              renderRidersEditor();
            };
          }

          document.querySelectorAll('.js-pick-tag').forEach(function (tBtn) {
            tBtn.onclick = function () {
              var inp = document.getElementById('apTags');
              var tag = tBtn.getAttribute('data-tag');
              var arr = inp.value.split(/[,，]+/).map(function (x) { return x.trim(); }).filter(Boolean);
              if (arr.indexOf(tag) === -1) arr.push(tag);
              inp.value = arr.join(', ');
            };
          });

          document.getElementById('apSaveBtn').onclick = function () {
            var payload = {
              name: document.getElementById('apName').value.trim(),
              productCode: document.getElementById('apCode').value.trim(),
              category: document.getElementById('apCat').value,
              amountMode: document.getElementById('apMode').value,
              defaultAmount: Number(document.getElementById('apDefAmt').value || 0),
              defaultPaymentPeriod: document.getElementById('apDefPay').value.trim(),
              minAge: Number(document.getElementById('apMinAge').value || 0),
              maxAge: Number(document.getElementById('apMaxAge').value || 80),
              minBudget: Number(document.getElementById('apMinBudget').value || 0),
              maxBudget: Number(document.getElementById('apMaxBudget').value || 0),
              calcRuleNote: document.getElementById('apCalcNote').value.trim(),
              tags: document.getElementById('apTags').value,
              matchKeywords: document.getElementById('apKeywords').value,
              planTiers: document.getElementById('apTiers').value,
              paymentPeriods: document.getElementById('apPays').value,
              coveragePeriods: document.getElementById('apCovPeriods').value,
              defaultCoveragePeriod: document.getElementById('apDefCovPeriod').value.trim() || '终身',
              availableRiders: ridersDraft.filter(function (x) { return x.name || x.code; }),
              defaultRiders: ridersDraft.filter(function (x) { return x.defaultSelected && (x.name || x.code); }).map(function (x) { return x.code ? (x.name + '(' + x.code + ')') : x.name; }),
              featureSummary: document.getElementById('apSummary').value.trim(),
              sortOrder: Number(document.getElementById('apSort').value || 100),
              active: document.getElementById('apActive').value === '1'
            };
            var url = prod ? ('/api/v1/admin/ai/products/' + encodeURIComponent(prod.id)) : '/api/v1/admin/ai/products';
            apiFetch(url, { method: prod ? 'PUT' : 'POST', body: payload })
              .then(function () { closeModal(); toast('产品已保存', 'success'); return loadCurrentTab(); })
              .catch(function (e) { toast(e.message, 'error'); });
          };
        }

        function openAiRuleModal(rule) {
          var r = rule || { name: '', category: 'combo', priority: 50, conditions: { minAge: 0, maxAge: 80, minBudget: 0, maxBudget: 0, goals: ['medical'], hasSocialSecurity: 'any' }, recommendations: [{ productId: (state.ai.products[0] && state.ai.products[0].id) || '', planTier: '', amountMode: 'coverage', amountValue: 500000, paymentPeriod: '20年', coveragePeriod: '终身', reasonTemplate: '' }], guidanceNote: '', active: true };
          var c = r.conditions || {};
          var goalOpts = [
            ['medical', '医疗保障'], ['high_end_medical', '高端医疗'], ['critical_illness', '重疾保障'],
            ['retirement', '退休养老'], ['education', '子女教育'], ['savings', '稳健储蓄'],
            ['legacy', '财富传承'], ['tax_saving', '税优抵扣']
          ];
          var goalChks = goalOpts.map(function (g) {
            var checked = (c.goals || []).indexOf(g[0]) !== -1 ? ' checked' : '';
            return '<label class="chk-item"><input type="checkbox" class="ar-goal-chk" value="' + g[0] + '"' + checked + ' />' + g[1] + '</label>';
          }).join('');

          var recsState = (r.recommendations || []).map(function (x) { return Object.assign({}, x); });
          if (recsState.length === 0) recsState.push({ productId: (state.ai.products[0] && state.ai.products[0].id) || '', amountMode: 'coverage', amountValue: 500000 });

          function renderRecRows() {
            var box = document.getElementById('arRecsBox');
            if (!box) return;
            box.innerHTML = recsState.map(function (rec, idx) {
              var prodOpts = (state.ai.products || []).map(function (p) {
                return '<option value="' + esc(p.id) + '"' + (rec.productId === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>';
              }).join('');
              return '<div class="rec-row-card" data-rec-idx="' + idx + '">' +
                '<div class="form-grid-2">' +
                '<div><label class="label">推荐产品</label><select class="ar-rec-prod">' + prodOpts + '</select></div>' +
                '<div><label class="label">计划档次（选填）</label><input class="ar-rec-tier" value="' + esc(rec.planTier || '') + '" placeholder="如：特需计划" /></div>' +
                '<div><label class="label">额度模式</label><select class="ar-rec-mode">' +
                  '<option value="coverage"' + (rec.amountMode === 'coverage' ? ' selected' : '') + '>固定保额（元）</option>' +
                  '<option value="premium"' + (rec.amountMode === 'premium' ? ' selected' : '') + '>年交保费（元/预算占比）</option>' +
                  '<option value="plan"' + (rec.amountMode === 'plan' ? ' selected' : '') + '>按计划档次</option>' +
                '</select></div>' +
                '<div><label class="label">固定额度数值（元）</label><input class="ar-rec-amt" type="number" min="0" value="' + Number(rec.amountValue || 0) + '" /></div>' +
                '<div><label class="label">预算占比（0~1，如 0.5 表示 50%，优先于固定值）</label><input class="ar-rec-ratio" type="number" step="0.05" min="0" max="1" value="' + (rec.budgetRatio ? Number(rec.budgetRatio) : '') + '" /></div>' +
                '<div><label class="label">交费期 / 领取年龄</label><div style="display:flex;gap:6px;"><input class="ar-rec-pay" value="' + esc(rec.paymentPeriod || '') + '" placeholder="如 10年" /><input class="ar-rec-payout" type="number" placeholder="领取岁" value="' + (rec.payoutAge ? Number(rec.payoutAge) : '') + '" style="width:90px;" /></div></div>' +
                '</div>' +
                '<div><label class="label">推荐理由模板</label><div style="display:flex;gap:6px;"><input class="ar-rec-reason" value="' + esc(rec.reasonTemplate || '') + '" placeholder="说明为什么在此条件推荐该产品和额度" /><button type="button" class="btn btn-ghost btn-sm js-ar-del-rec" data-idx="' + idx + '">移除</button></div></div>' +
                '</div>';
            }).join('');

            box.querySelectorAll('.rec-row-card').forEach(function (card) {
              var i = Number(card.getAttribute('data-rec-idx'));
              card.querySelector('.ar-rec-prod').onchange = function (e) { recsState[i].productId = e.target.value; };
              card.querySelector('.ar-rec-tier').oninput = function (e) { recsState[i].planTier = e.target.value; };
              card.querySelector('.ar-rec-mode').onchange = function (e) { recsState[i].amountMode = e.target.value; };
              card.querySelector('.ar-rec-amt').oninput = function (e) { recsState[i].amountValue = Number(e.target.value || 0); };
              card.querySelector('.ar-rec-ratio').oninput = function (e) { recsState[i].budgetRatio = e.target.value ? Number(e.target.value) : undefined; };
              card.querySelector('.ar-rec-pay').oninput = function (e) { recsState[i].paymentPeriod = e.target.value; };
              card.querySelector('.ar-rec-payout').oninput = function (e) { recsState[i].payoutAge = e.target.value ? Number(e.target.value) : null; };
              card.querySelector('.ar-rec-reason').oninput = function (e) { recsState[i].reasonTemplate = e.target.value; };
            });
            box.querySelectorAll('.js-ar-del-rec').forEach(function (delBtn) {
              delBtn.onclick = function () {
                var idx = Number(delBtn.getAttribute('data-idx'));
                recsState.splice(idx, 1);
                renderRecRows();
              };
            });
          }

          openModal((rule ? '编辑策略：' : '新增策略：') + esc(r.name || ''), [
            '<div class="form-grid-2">',
            '<div class="field"><label class="label">策略名称 *</label><input id="arName" value="' + esc(r.name) + '" placeholder="如：30-50岁高预算高端医疗策略" /></div>',
            '<div class="field"><label class="label">优先级（越小越优先）</label><input id="arPriority" type="number" min="1" value="' + Number(r.priority || 50) + '" /></div>',
            '<div class="field"><label class="label">最小年龄</label><input id="arMinAge" type="number" min="0" max="105" value="' + Number(c.minAge || 0) + '" /></div>',
            '<div class="field"><label class="label">最大年龄</label><input id="arMaxAge" type="number" min="0" max="105" value="' + Number(c.maxAge ?? 80) + '" /></div>',
            '<div class="field"><label class="label">最小年预算（0不限）</label><input id="arMinBudget" type="number" min="0" value="' + Number(c.minBudget || 0) + '" /></div>',
            '<div class="field"><label class="label">最大年预算（0不限）</label><input id="arMaxBudget" type="number" min="0" value="' + Number(c.maxBudget || 0) + '" /></div>',
            '<div class="field"><label class="label">社保条件</label><select id="arSocial"><option value="any"' + ((c.hasSocialSecurity || 'any') === 'any' ? ' selected' : '') + '>不限</option><option value="yes"' + (c.hasSocialSecurity === 'yes' ? ' selected' : '') + '>有社保</option><option value="no"' + (c.hasSocialSecurity === 'no' ? ' selected' : '') + '>无社保</option></select></div>',
            '<div class="field"><label class="label">启用状态</label><select id="arActive"><option value="1"' + (r.active !== false ? ' selected' : '') + '>启用</option><option value="0"' + (r.active === false ? ' selected' : '') + '>停用</option></select></div>',
            '</div>',
            '<div class="field"><label class="label">匹配客户目的（可多选，不选表示不限）</label><div class="chk-grid">' + goalChks + '</div></div>',
            '<div class="field"><div style="display:flex;justify-content:space-between;align-items:center;"><label class="label">推荐产品与额度配置</label><button id="arAddRecBtn" type="button" class="btn btn-ghost btn-sm">+ 添加产品</button></div><div id="arRecsBox" style="display:flex;flex-direction:column;gap:8px;"></div></div>',
            '<div class="field"><label class="label">补充给 AI 的决策指导语</label><textarea id="arGuidance" rows="2" placeholder="例如：强调终身养老现金流选年金；强调灵活取用或教育传承选增额寿">' + esc(r.guidanceNote || '') + '</textarea></div>',
            '<button id="arSaveBtn" type="button" class="btn btn-primary">保存策略规则</button>'
          ].join(''));

          renderRecRows();
          document.getElementById('arAddRecBtn').onclick = function () {
            recsState.push({ productId: (state.ai.products[0] && state.ai.products[0].id) || '', amountMode: 'coverage', amountValue: 500000, paymentPeriod: '20年' });
            renderRecRows();
          };
          document.getElementById('arSaveBtn').onclick = function () {
            var goals = [];
            document.querySelectorAll('.ar-goal-chk:checked').forEach(function (chk) { goals.push(chk.value); });
            var payload = {
              name: document.getElementById('arName').value.trim(),
              priority: Number(document.getElementById('arPriority').value || 50),
              category: r.category || 'combo',
              active: document.getElementById('arActive').value === '1',
              conditions: {
                minAge: Number(document.getElementById('arMinAge').value || 0),
                maxAge: Number(document.getElementById('arMaxAge').value || 80),
                minBudget: Number(document.getElementById('arMinBudget').value || 0),
                maxBudget: Number(document.getElementById('arMaxBudget').value || 0),
                hasSocialSecurity: document.getElementById('arSocial').value,
                goals: goals
              },
              recommendations: recsState,
              guidanceNote: document.getElementById('arGuidance').value.trim()
            };
            var url = rule ? ('/api/v1/admin/ai/rules/' + encodeURIComponent(rule.id)) : '/api/v1/admin/ai/rules';
            apiFetch(url, { method: rule ? 'PUT' : 'POST', body: payload })
              .then(function () { closeModal(); toast('策略已保存', 'success'); return loadCurrentTab(); })
              .catch(function (e) { toast(e.message, 'error'); });
          };
        }

        var seedProdBtn = document.getElementById('aiSeedProdBtn');
        if (seedProdBtn) seedProdBtn.onclick = function () {
          if (!confirm('将为产品库自动生成并补充缺失的友邦初始产品与 AI 识别特征标签（不会覆盖已修改的产品），确定继续吗？')) return;
          seedProdBtn.disabled = true;
          seedProdBtn.textContent = '生成中...';
          apiFetch('/api/v1/admin/ai/products/seed', {
            method: 'POST',
            body: JSON.stringify({ overwrite: false })
          }).then(function (res) {
            state.ai.products = res.items || [];
            toast('已生成初始产品库：新增 ' + Number(res.inserted || 0) + ' 个，跳过已有 ' + Number(res.skipped || 0) + ' 个，当前共 ' + Number(res.total || state.ai.products.length) + ' 个产品', 'success');
            render();
          }).catch(function (e) {
            toast(e.message, 'error');
            seedProdBtn.disabled = false;
            seedProdBtn.textContent = '✨ 自动生成初始产品库';
          });
        };
        var newProdBtn = document.getElementById('aiNewProdBtn');
        if (newProdBtn) newProdBtn.onclick = function () { openAiProductModal(null); };
        document.querySelectorAll('.js-ai-edit-prod').forEach(function (btn) {
          btn.onclick = function () {
            var id = btn.getAttribute('data-id');
            var p = (state.ai.products || []).find(function (x) { return x.id === id; });
            if (p) openAiProductModal(p);
          };
        });
        document.querySelectorAll('.js-ai-del-prod').forEach(function (btn) {
          btn.onclick = function () {
            var id = btn.getAttribute('data-id');
            if (!confirm('确认删除该产品配置吗？')) return;
            apiFetch('/api/v1/admin/ai/products/' + encodeURIComponent(id), { method: 'DELETE' })
              .then(function () { toast('产品已删除', 'success'); return loadCurrentTab(); })
              .catch(function (e) { toast(e.message, 'error'); });
          };
        });

        var newRuleBtn = document.getElementById('aiNewRuleBtn');
        if (newRuleBtn) newRuleBtn.onclick = function () { openAiRuleModal(null); };
        document.querySelectorAll('.js-ai-edit-rule').forEach(function (btn) {
          btn.onclick = function () {
            var id = btn.getAttribute('data-id');
            var r = (state.ai.rules || []).find(function (x) { return x.id === id; });
            if (r) openAiRuleModal(r);
          };
        });
        document.querySelectorAll('.js-ai-del-rule').forEach(function (btn) {
          btn.onclick = function () {
            var id = btn.getAttribute('data-id');
            if (!confirm('确认删除该策略规则吗？')) return;
            apiFetch('/api/v1/admin/ai/rules/' + encodeURIComponent(id), { method: 'DELETE' })
              .then(function () { toast('策略已删除', 'success'); return loadCurrentTab(); })
              .catch(function (e) { toast(e.message, 'error'); });
          };
        });

        document.querySelectorAll('.js-ai-preset').forEach(function (btn) {
          btn.onclick = function () {
            var u = document.getElementById('aiSetLlmUrl');
            var m = document.getElementById('aiSetLlmModel');
            if (u) u.value = btn.getAttribute('data-url') || '';
            if (m) m.value = btn.getAttribute('data-model') || '';
          };
        });

        var saveAiSetBtn = document.getElementById('aiSaveSettingsBtn');
        if (saveAiSetBtn) {
          saveAiSetBtn.onclick = function () {
            var payload = {
              enabled: document.getElementById('aiSetEnabled').value === '1',
              accessPolicy: document.getElementById('aiSetPolicy').value,
              dailyLimitPerUser: Number(document.getElementById('aiSetLimit').value || 30),
              llmTemperature: Number(document.getElementById('aiSetTemp').value || 0.2),
              llmBaseUrl: document.getElementById('aiSetLlmUrl').value.trim(),
              llmModel: document.getElementById('aiSetLlmModel').value.trim(),
              llmApiKey: document.getElementById('aiSetLlmKey').value.trim(),
              systemPromptExtra: document.getElementById('aiSetPromptExtra').value.trim(),
              asrBaseUrl: document.getElementById('aiSetAsrUrl').value.trim(),
              asrModel: document.getElementById('aiSetAsrModel').value.trim(),
              asrApiKey: document.getElementById('aiSetAsrKey').value.trim()
            };
            apiFetch('/api/v1/admin/ai/settings', { method: 'PUT', body: payload })
              .then(function (res) { state.ai.settings = res.settings; toast('AI 设置已保存', 'success'); render(); })
              .catch(function (e) { toast(e.message, 'error'); });
          };
        }

        var testConnBtn = document.getElementById('aiTestConnBtn');
        if (testConnBtn) {
          testConnBtn.onclick = function () {
            testConnBtn.disabled = true;
            apiFetch('/api/v1/admin/ai/test-connection', {
              method: 'POST',
              body: {
                llmBaseUrl: document.getElementById('aiSetLlmUrl').value.trim(),
                llmModel: document.getElementById('aiSetLlmModel').value.trim(),
                llmApiKey: document.getElementById('aiSetLlmKey').value.trim()
              }
            }).then(function (res) {
              testConnBtn.disabled = false;
              toast('连接成功：' + res.model + ' (' + res.latencyMs + 'ms)', 'success');
            }).catch(function (e) {
              testConnBtn.disabled = false;
              toast(e.message, 'error');
            });
          };
        }

        document.querySelectorAll('.js-sb-sample').forEach(function (btn) {
          btn.onclick = function () {
            var txt = btn.getAttribute('data-text') || '';
            state.ai.sandboxInput = txt;
            var inp = document.getElementById('aiSandboxInput');
            if (inp) inp.value = txt;
          };
        });

        var runSbBtn = document.getElementById('aiRunSandboxBtn');
        if (runSbBtn) {
          runSbBtn.onclick = function () {
            var txt = document.getElementById('aiSandboxInput').value.trim();
            var mode = document.getElementById('aiSandboxMode').value;
            state.ai.sandboxInput = txt;
            state.ai.sandboxMode = mode;
            state.ai.sandboxLoading = true;
            render();
            apiFetch('/api/v1/admin/ai/sandbox', { method: 'POST', body: { text: txt, mode: mode } })
              .then(function (res) {
                state.ai.sandboxLoading = false;
                state.ai.sandboxResult = res.result;
                render();
              }).catch(function (e) {
                state.ai.sandboxLoading = false;
                render();
                toast(e.message, 'error');
              });
          };
        }
      }

      document.getElementById('loginBtn').onclick = function () {
        var key = document.getElementById('adminKeyInput').value.trim();
        var remember = document.getElementById('rememberKeyChk').checked;
        if (!key) { document.getElementById('loginErr').textContent = '请输入管理员密钥'; return; }
        saveKey(key, remember);
        apiFetch('/api/v1/admin/overview').then(function (res) {
          state.overview = res;
          showApp();
          render();
        }).catch(function (e) {
          document.getElementById('loginErr').textContent = e.message || '登录失败';
        });
      };

      document.getElementById('logoutBtn').onclick = function () {
        clearSavedKey();
        showLogin('');
      };

      document.getElementById('refreshBtn').onclick = function () {
        loadCurrentTab().then(function () { toast('数据已刷新', 'success'); }).catch(function (e) { toast(e.message, 'error'); });
      };

      document.getElementById('modalCloseBtn').onclick = closeModal;
      document.getElementById('modalMask').onclick = function (e) { if (e.target.id === 'modalMask') closeModal(); };

      document.querySelectorAll('.tab-btn').forEach(function (btn) {
        btn.onclick = function () {
          state.activeTab = btn.getAttribute('data-tab') || 'overview';
          render();
          loadCurrentTab().catch(function (e) { toast(e.message, 'error'); });
        };
      });

      var saved = '';
      try { saved = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(LOCAL_KEY) || ''; } catch (e) {}
      if (saved) {
        state.adminKey = saved;
        apiFetch('/api/v1/admin/overview').then(function (res) {
          state.overview = res;
          showApp();
          render();
        }).catch(function () {
          showLogin('');
        });
      }
    })();
  </script>
</body>
</html>`;
}
