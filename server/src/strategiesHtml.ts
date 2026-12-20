export function renderStrategiesPageHtml(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WonderSIS 公共策略大厅 — 顾问配置思路共享社区</title>
  <style>
    :root {
      --red: #D31145;
      --red-dark: #a60d36;
      --bg: #f6f7f9;
      --card: #ffffff;
      --line: #e5e7eb;
      --text: #0f172a;
      --muted: #64748b;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.55;
    }
    header {
      background: linear-gradient(135deg, #9d0c33 0%, #d31145 100%);
      color: #fff;
      padding: 28px 20px 32px;
    }
    .wrap { max-width: 1080px; margin: 0 auto; }
    .topbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 18px; color: #fff; text-decoration: none; }
    .brand-dot { width: 10px; height: 10px; border-radius: 50%; background: #fde047; }
    .nav-links { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .nav-links a, .btn-auth {
      color: #fff; text-decoration: none; font-size: 13px; font-weight: 600;
      padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.35);
      background: rgba(255,255,255,0.12); cursor: pointer;
    }
    .hero { margin-top: 20px; }
    .hero h1 { margin: 0 0 8px; font-size: 28px; letter-spacing: -0.02em; }
    .hero p { margin: 0; opacity: 0.92; font-size: 14.5px; max-width: 720px; }
    .toolbar {
      margin: -18px auto 18px; background: #fff; border: 1px solid var(--line);
      border-radius: 14px; padding: 12px 14px; display: flex; gap: 10px; flex-wrap: wrap;
      align-items: center; box-shadow: 0 8px 24px rgba(15,23,42,0.06);
    }
    .toolbar input {
      flex: 1; min-width: 220px; border: 1px solid #cbd5e1; border-radius: 9px;
      padding: 9px 12px; font-size: 14px; outline: none;
    }
    .toolbar input:focus { border-color: var(--red); }
    .btn {
      border: 1px solid var(--line); background: #fff; color: #334155;
      border-radius: 9px; padding: 8px 13px; font-size: 13px; font-weight: 700; cursor: pointer;
      display: inline-flex; align-items: center; gap: 5px; transition: all 0.14s ease;
    }
    .btn:hover { border-color: var(--red); color: var(--red); }
    .btn-primary { background: var(--red); border-color: var(--red); color: #fff; }
    .btn-primary:hover { background: var(--red-dark); color: #fff; }
    .btn-starred { background: #fff1f2; border-color: #fecdd3; color: #be123c; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; padding-bottom: 48px; }
    .card {
      background: var(--card); border: 1px solid var(--line); border-radius: 16px;
      padding: 18px; display: flex; flex-direction: column; gap: 11px;
      box-shadow: 0 4px 14px rgba(15,23,42,0.04);
    }
    .card-head { display: flex; justify-content: space-between; gap: 8px; align-items: flex-start; }
    .card-title { margin: 0; font-size: 16px; font-weight: 800; color: var(--text); }
    .badge {
      font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px;
      background: #fff1f2; color: #be123c; border: 1px solid #fecdd3; white-space: nowrap;
    }
    .badge-ver { background: #f1f5f9; color: #475569; border-color: #e2e8f0; }
    .meta { font-size: 12px; color: var(--muted); display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
    .code-pill { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: #f8fafc; border: 1px solid #e2e8f0; padding: 1px 6px; border-radius: 6px; color: #0f172a; font-weight: 700; }
    .narrative {
      background: #fff8f9; border: 1px solid #fde4ea; border-left: 3px solid var(--red);
      border-radius: 10px; padding: 10px 12px; font-size: 13.5px; color: #1e293b;
      white-space: pre-wrap; line-height: 1.6;
    }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; }
    .tag { font-size: 11.5px; padding: 2px 8px; border-radius: 999px; background: #f1f5f9; color: #475569; font-weight: 600; }
    .json-box {
      display: none; background: #0f172a; color: #e2e8f0; border-radius: 10px;
      padding: 10px 12px; font-size: 11.5px; overflow-x: auto; max-height: 240px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace; margin: 0;
    }
    .json-box.is-open { display: block; }
    .card-foot { display: flex; gap: 8px; flex-wrap: wrap; margin-top: auto; padding-top: 8px; border-top: 1px dashed #e2e8f0; }
    .empty { text-align: center; padding: 48px 16px; color: var(--muted); background: #fff; border-radius: 14px; border: 1px dashed var(--line); }
    .toast {
      position: fixed; bottom: 24px; right: 24px; background: #0f172a; color: #fff;
      padding: 10px 16px; border-radius: 10px; font-size: 13px; font-weight: 600;
      box-shadow: 0 10px 30px rgba(15,23,42,0.22); opacity: 0; transform: translateY(8px);
      transition: all 0.18s ease; pointer-events: none; z-index: 99;
    }
    .toast.is-show { opacity: 1; transform: translateY(0); }
    .modal-bg {
      position: fixed; inset: 0; background: rgba(15,23,42,0.45); display: none;
      align-items: center; justify-content: center; padding: 16px; z-index: 90;
    }
    .modal-bg.is-open { display: flex; }
    .modal {
      background: #fff; border-radius: 16px; max-width: 420px; width: 100%;
      padding: 20px; box-shadow: 0 24px 60px rgba(15,23,42,0.24);
    }
    .modal h3 { margin: 0 0 8px; font-size: 17px; }
    .modal input { width: 100%; padding: 9px 11px; border: 1px solid #cbd5e1; border-radius: 9px; font-size: 14px; margin: 10px 0 14px; }
  </style>
</head>
<body>
  <header>
    <div class="wrap">
      <div class="topbar">
        <a class="brand" href="/"><span class="brand-dot"></span>WonderSIS 公共策略大厅</a>
        <div class="nav-links">
          <a href="/">返回首页</a>
          <button type="button" class="btn-auth" id="authBtn">工号登录（Star / Fork）</button>
        </div>
      </div>
      <div class="hero">
        <h1>顾问配置策略大厅</h1>
        <p>每套策略是一套完整的文字配置思路，覆盖不同年龄、预算与需求人群，底层自动整理为结构化 JSON。支持类似 Git 的 <strong>Star 收藏</strong>、<strong>Fork 复制微调</strong> 与向原作者提交 <strong>Merge 请求</strong>。</p>
      </div>
    </div>
  </header>

  <main class="wrap" style="padding: 0 16px;">
    <div class="toolbar">
      <input id="searchInput" type="search" placeholder="搜索策略名称、人群场景、预算、标签、作者或分享码（如 WS-PENSION20）..." />
      <button type="button" class="btn btn-primary" id="searchBtn">搜索</button>
      <button type="button" class="btn" id="refreshBtn">刷新</button>
    </div>
    <div id="grid" class="grid"></div>
  </main>

  <div id="loginModal" class="modal-bg">
    <div class="modal">
      <h3>输入友邦工号登录</h3>
      <p style="margin:0;color:#64748b;font-size:13px;">登录后即可 Star 收藏、Fork 复制策略到「用户中心 → 我的策略」进行微调。</p>
      <input id="agentCodeInput" type="text" placeholder="例如：CN12345" />
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn" id="loginCancelBtn">取消</button>
        <button type="button" class="btn btn-primary" id="loginConfirmBtn">确认登录</button>
      </div>
    </div>
  </div>

  <div id="toast" class="toast"></div>

  <script>
    (function () {
      const TOKEN_KEY = 'ws_strategies_hall_token';
      const AGENT_KEY = 'ws_strategies_hall_agent';
      let items = [];

      function getToken() { return localStorage.getItem(TOKEN_KEY) || ''; }
      function getAgent() { return localStorage.getItem(AGENT_KEY) || ''; }
      function showToast(msg) {
        const el = document.getElementById('toast');
        el.textContent = msg;
        el.classList.add('is-show');
        clearTimeout(showToast._t);
        showToast._t = setTimeout(() => el.classList.remove('is-show'), 2600);
      }
      function esc(s) {
        return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
      }
      function syncAuthBtn() {
        const btn = document.getElementById('authBtn');
        const agent = getAgent();
        btn.textContent = agent ? ('已登录：' + agent + '（切换）') : '工号登录（Star / Fork）';
      }
      function headers() {
        const h = { 'Content-Type': 'application/json' };
        const t = getToken();
        if (t) h['Authorization'] = 'Bearer ' + t;
        return h;
      }
      function ensureLogin() {
        if (getToken()) return true;
        document.getElementById('loginModal').classList.add('is-open');
        document.getElementById('agentCodeInput').focus();
        return false;
      }

      async function loadStrategies() {
        const q = (document.getElementById('searchInput').value || '').trim();
        const url = '/api/v1/ai/strategies' + (q ? ('?q=' + encodeURIComponent(q)) : '');
        const res = await fetch(url, { headers: headers() });
        const data = await res.json();
        items = (data && data.items) || [];
        render();
      }

      function render() {
        const grid = document.getElementById('grid');
        if (!items.length) {
          grid.innerHTML = '<div class="empty" style="grid-column:1/-1;">未找到匹配的策略，换个关键词试试。</div>';
          return;
        }
        grid.innerHTML = items.map((s, idx) => {
          const tags = (s.tags || []).map((t) => '<span class="tag">' + esc(t) + '</span>').join('');
          const forkFrom = s.parentShareCode ? ('<span>Fork 自 <span class="code-pill">' + esc(s.parentShareCode) + '</span></span>') : '';
          const jsonText = JSON.stringify(s.rules || [], null, 2);
          return '<article class="card">' +
            '<div class="card-head">' +
              '<h2 class="card-title">' + esc(s.name) + '</h2>' +
              '<div style="display:flex;gap:5px;align-items:center;">' +
                (s.isOfficial ? '<span class="badge">官方</span>' : '') +
                '<span class="badge badge-ver">v' + esc(s.version || 1) + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="meta">' +
              '<span>作者：' + esc(s.authorName || '顾问分享') + '</span>' +
              '<span class="code-pill">' + esc(s.shareCode) + '</span>' +
              forkFrom +
            '</div>' +
            '<div class="narrative">' + esc(s.narrative || s.description || '') + '</div>' +
            (tags ? '<div class="tags">' + tags + '</div>' : '') +
            '<pre class="json-box" id="json-' + idx + '">' + esc(jsonText) + '</pre>' +
            '<div class="card-foot">' +
              '<button type="button" class="btn ' + (s.starredByMe ? 'btn-starred' : '') + '" data-star="' + esc(s.id) + '">★ ' + (s.starredByMe ? '已收藏' : 'Star') + ' (' + (s.starCount || 0) + ')</button>' +
              '<button type="button" class="btn btn-primary" data-fork="' + esc(s.id) + '">⑂ Fork (' + (s.forkCount || 0) + ')</button>' +
              '<button type="button" class="btn" data-copy="' + esc(s.shareCode) + '">复制码</button>' +
              '<button type="button" class="btn" data-toggle-json="' + idx + '">查看 JSON</button>' +
            '</div>' +
          '</article>';
        }).join('');

        grid.querySelectorAll('[data-toggle-json]').forEach((b) => {
          b.onclick = () => {
            const box = document.getElementById('json-' + b.getAttribute('data-toggle-json'));
            const open = box.classList.toggle('is-open');
            b.textContent = open ? '收起 JSON' : '查看 JSON';
          };
        });
        grid.querySelectorAll('[data-copy]').forEach((b) => {
          b.onclick = () => {
            const code = b.getAttribute('data-copy');
            if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
            showToast('已复制策略码：' + code);
          };
        });
        grid.querySelectorAll('[data-star]').forEach((b) => {
          b.onclick = async () => {
            if (!ensureLogin()) return;
            const id = b.getAttribute('data-star');
            const res = await fetch('/api/v1/ai/strategies/' + encodeURIComponent(id) + '/star', { method: 'POST', headers: headers() });
            const d = await res.json();
            if (!res.ok) { showToast(d.error || '操作失败'); return; }
            showToast(d.starred ? '已 Star 收藏该策略' : '已取消收藏');
            loadStrategies();
          };
        });
        grid.querySelectorAll('[data-fork]').forEach((b) => {
          b.onclick = async () => {
            if (!ensureLogin()) return;
            const id = b.getAttribute('data-fork');
            const res = await fetch('/api/v1/ai/strategies/' + encodeURIComponent(id) + '/fork', { method: 'POST', headers: headers() });
            const d = await res.json();
            if (!res.ok) { showToast(d.error || 'Fork 失败'); return; }
            showToast('已 Fork 到你的策略库（' + (d.item && d.item.shareCode || '') + '），可在扩展「用户中心 → 我的策略」微调');
            loadStrategies();
          };
        });
      }

      document.getElementById('searchBtn').onclick = loadStrategies;
      document.getElementById('refreshBtn').onclick = loadStrategies;
      document.getElementById('searchInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') loadStrategies(); });
      document.getElementById('authBtn').onclick = () => {
        document.getElementById('loginModal').classList.add('is-open');
        document.getElementById('agentCodeInput').value = getAgent();
      };
      document.getElementById('loginCancelBtn').onclick = () => document.getElementById('loginModal').classList.remove('is-open');
      document.getElementById('loginConfirmBtn').onclick = async () => {
        const code = (document.getElementById('agentCodeInput').value || '').trim();
        if (!code) { showToast('请输入工号'); return; }
        const res = await fetch('/api/v1/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ agentCode: code, deviceId: 'web-strategies-hall', clientType: 'web' })
        });
        const d = await res.json();
        if (!res.ok || !d.token) { showToast(d.error || '登录失败'); return; }
        localStorage.setItem(TOKEN_KEY, d.token);
        localStorage.setItem(AGENT_KEY, code.toUpperCase());
        document.getElementById('loginModal').classList.remove('is-open');
        syncAuthBtn();
        showToast('登录成功：' + code.toUpperCase());
        loadStrategies();
      };

      syncAuthBtn();
      loadStrategies();
    })();
  </script>
</body>
</html>`;
}
