export function renderTermsPageHtml(): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>WonderSIS 服务条款与自动续期订阅协议（Terms of Use）</title>
  <style>
    :root {
      --bg: #f8fafc;
      --card: #ffffff;
      --ink: #0f172a;
      --muted: #475569;
      --line: #e2e8f0;
      --accent: #d31145;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
      line-height: 1.75;
    }
    .header {
      background: linear-gradient(135deg, #8a0a2e 0%, #d31145 100%);
      color: #fff;
      padding: 36px 20px;
    }
    .container { width: min(860px, 100%); margin: 0 auto; }
    .header h1 { margin: 0 0 8px; font-size: 25px; font-weight: 800; }
    .header p { margin: 0; font-size: 14px; opacity: 0.92; }
    .main { padding: 28px 20px 56px; }
    .card {
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: 14px;
      padding: 28px;
      box-shadow: 0 4px 20px rgba(15, 23, 42, 0.04);
    }
    h2 {
      font-size: 18px;
      font-weight: 800;
      margin: 24px 0 10px;
      padding-left: 10px;
      border-left: 4px solid var(--accent);
    }
    p, li { font-size: 14.5px; color: var(--muted); }
    ul { padding-left: 20px; margin: 8px 0 14px; }
    li { margin-bottom: 6px; }
    .footer-links {
      margin-top: 28px;
      padding-top: 18px;
      border-top: 1px solid var(--line);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      font-size: 13px;
      color: #64748b;
    }
    a { color: var(--accent); text-decoration: none; font-weight: 600; }
    a:hover { text-decoration: underline; }
    @media (max-width: 640px) {
      .card { padding: 20px 18px; }
      .header h1 { font-size: 21px; }
    }
  </style>
</head>
<body>
  <header class="header">
    <div class="container">
      <h1>WonderSIS 服务条款与自动续期订阅协议（EULA）</h1>
      <p>生效与最近更新日期：2026 年 12 月 16 日 · 适用于 WonderSIS iPadOS / iOS 应用及浏览器扩展</p>
    </div>
  </header>

  <main class="main">
    <div class="container">
      <article class="card">
        <p>欢迎使用 <strong>WonderSIS</strong>。在使用本应用及相关订阅服务前，请仔细阅读本服务条款。您下载、安装、使用或订阅本产品即表示同意受本协议约束。</p>

        <h2>一、服务内容与免责声明</h2>
        <ul>
          <li>WonderSIS 是一款面向保险从业人员的本地化效率与分析辅助工具，提供建议书视图优化、本地 IRR/单利测算、可视化图表与本地保单 PDF 检视分析。</li>
          <li><strong>所有测算结果与分析报告仅供专业交流学习参考</strong>，不构成任何投保要约或收益承诺；正式投保与保单利益请以保险公司官方计划书及正式保险合同条款为准。</li>
        </ul>

        <h2>二、Apple 自动续期订阅说明（Auto-Renewable Subscriptions）</h2>
        <ul>
          <li><strong>订阅方案与价格</strong>：
            <ul>
              <li>精英会员（月付）：¥29 / 月；精英会员（年付）：¥249 / 年。</li>
              <li>销冠会员（月付）：¥59 / 月；销冠会员（年付）：¥498 / 年。</li>
            </ul>
          </li>
          <li><strong>付款与扣费</strong>：确认购买并付款后，费用将直接从您的 Apple ID 账户扣除。</li>
          <li><strong>自动续期与取消</strong>：订阅将在当前订阅周期结束前 24 小时内自动续期并扣费，除非您在当前周期结束前至少 24 小时在 iPad / iPhone 的 <strong>「设置 → Apple ID → 订阅」</strong> 中手动关闭自动续期。</li>
          <li><strong>管理与退订</strong>：购买后您随时可以前往系统「设置 → Apple ID → 订阅」管理或取消订阅，取消后已生效周期内仍可继续使用对应权益。</li>
          <li><strong>恢复购买</strong>：如更换设备或重装应用，可在「用户权益中心 → 订阅方案」点击「恢复购买」按钮同步有效权益。</li>
        </ul>

        <h2>三、账号与数据删除</h2>
        <p>您可在应用内「用户权益中心 → 用户信息」中随时修改您的个人名片信息，或点击「删除云端账号与数据」永久删除您在云端保存的工号记录、名片、头像、二维码与会话数据。</p>

        <h2>四、隐私保护</h2>
        <p>关于个人信息的收集与保护规则，请参阅我们的 <a href="/privacy">《WonderSIS 隐私政策》</a>。</p>

        <h2>五、联系我们</h2>
        <p>运营主体：北京好奇鱼鱼科技有限公司 / WonderSIS 团队<br>
        联系邮箱：<a href="mailto:support@defu.wang">support@defu.wang</a></p>

        <div class="footer-links">
          <span>© 2026 WonderSIS</span>
          <div style="display:flex;gap:14px;">
            <a href="/privacy">隐私政策</a>
            <a href="/">返回首页</a>
          </div>
        </div>
      </article>
    </div>
  </main>
</body>
</html>
`;
}
