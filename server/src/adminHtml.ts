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
        cards: { summary: {}, items: [], status: 'all', q: '', generated: null }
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

      function render() {
        document.querySelectorAll('.tab-btn').forEach(function (btn) {
          btn.classList.toggle('active', btn.getAttribute('data-tab') === state.activeTab);
        });
        var main = document.getElementById('mainArea');
        if (state.activeTab === 'overview') main.innerHTML = renderOverview();
        else if (state.activeTab === 'users') main.innerHTML = renderUsers();
        else if (state.activeTab === 'orders') main.innerHTML = renderOrders();
        else if (state.activeTab === 'usage') main.innerHTML = renderUsage();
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
