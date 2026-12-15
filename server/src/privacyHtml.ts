export function renderPrivacyPageHtml(): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>WonderSIS 隐私政策（Privacy Policy）</title>
  <style>
    :root {
      --bg: #f8fafc;
      --card: #ffffff;
      --ink: #0f172a;
      --muted: #475569;
      --line: #e2e8f0;
      --accent: #d31145;
      --accent-soft: #fff1f2;
      --green-bg: #ecfdf5;
      --green-ink: #065f46;
      --green-line: #a7f3d0;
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
    .container {
      width: min(860px, 100%);
      margin: 0 auto;
    }
    .header h1 {
      margin: 0 0 8px;
      font-size: 26px;
      font-weight: 800;
    }
    .header p {
      margin: 0;
      font-size: 14px;
      opacity: 0.92;
    }
    .main {
      padding: 28px 20px 56px;
    }
    .card {
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: 14px;
      padding: 28px 28px;
      box-shadow: 0 4px 20px rgba(15, 23, 42, 0.04);
    }
    .highlight {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 14px 16px;
      background: var(--green-bg);
      border: 1px solid var(--green-line);
      border-radius: 10px;
      color: var(--green-ink);
      font-size: 14px;
      font-weight: 700;
      margin-bottom: 24px;
    }
    h2 {
      font-size: 18px;
      font-weight: 800;
      color: var(--ink);
      margin: 26px 0 10px;
      padding-left: 10px;
      border-left: 4px solid var(--accent);
    }
    p, li {
      font-size: 14.5px;
      color: var(--muted);
    }
    ul {
      padding-left: 20px;
      margin: 8px 0 14px;
    }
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
      .header h1 { font-size: 22px; }
    }
  </style>
</head>
<body>
  <header class="header">
    <div class="container">
      <h1>WonderSIS 隐私政策（Privacy Policy）</h1>
      <p>生效与最近更新日期：2026 年 12 月 15 日 · 适用于 WonderSIS iPadOS / iOS 应用及浏览器扩展</p>
    </div>
  </header>

  <main class="main">
    <div class="container">
      <article class="card">
        <div class="highlight">
          <span>🔒</span>
          <span>核心承诺：本系统不上传任何客户隐私信息到服务器，所有建议书收益测算与 PDF 保单解析均在您的本地设备完成，所有计算均依赖官方接口和互联网公开信息。</span>
        </div>

        <p>欢迎使用 <strong>WonderSIS</strong>（以下简称“本产品”）。我们非常重视您的隐私与客户数据安全。本隐私政策旨在向您说明我们在提供服务过程中如何收集、使用、存储及保护相关信息。</p>

        <h2>一、我们绝不收集和上传的信息</h2>
        <ul>
          <li><strong>客户个人与投保隐私</strong>：您在友邦 NewSIS 系统中填写或浏览的客户姓名、身份证号、手机号、生日、健康告知、保单号、投保金额及受益人等任何客户敏感信息，<strong>均不会上传至 WonderSIS 服务器</strong>。</li>
          <li><strong>保单 PDF 原文与解析结果</strong>：在“保单检视与缺口分析”功能中，PDF 文件的读取、解析与图表生成完全在您本地设备（浏览器 / iPadOS 沙盒内）运行，PDF 原文及保单明细永不离开您的设备。</li>
          <li><strong>您的 NewSIS 登录密码</strong>：若您启用“记住密码 / 自动登录”，登录凭据仅使用 Web Crypto API（AES-GCM）加密保存在您自己的本地设备中，绝不会发送至 WonderSIS 服务器。</li>
        </ul>

        <h2>二、我们仅在必要范围内收集的信息</h2>
        <p>为实现会员权益同步、跨设备协作、保单检视额度管理与内购核销，我们仅收集以下最低限度的必要信息：</p>
        <ul>
          <li><strong>工号与设备标识</strong>：您的顾问工号（如 CN 开头工号）及本地生成的随机设备标识符（<code>deviceId</code>），用于在多设备间同步您的会员等级、积分余额与可用检视次数。</li>
          <li><strong>顾问名片信息（您主动填写）</strong>：您在“用户权益中心”主动编辑的顾问姓名、头衔、联系电话、个人简介、头像及微信二维码，仅用于展示在您本地生成的保单检视报告页脚，并同步至您同一工号下的其他设备。</li>
          <li><strong>匿名文件指纹</strong>：当您消耗一次“保单检视”额度时，客户端仅在本地计算 PDF 文件的 SHA-256 哈希摘要并上传该匿名摘要，用于实现“24 小时内同一份保单重复检视不重复扣次”，服务器无法从哈希值反推任何保单内容。</li>
          <li><strong>订单与内购核销记录</strong>：当您通过 Apple App 内购（StoreKit 2）或微信支付购买会员订阅或检视补充包时，我们仅校验并记录交易单号、商品编码与交易状态用于发放权益与防止重复核销，不会收集或存储您的 Apple ID 密码或银行卡号。</li>
        </ul>

        <h2>三、信息存储、共享与第三方服务</h2>
        <ul>
          <li><strong>存储位置</strong>：上述必要的账号与权益数据安全存储于 Cloudflare D1 与 R2 云端基础设施中，全程采用 HTTPS/TLS 加密传输。</li>
          <li><strong>禁止出售或共享</strong>：我们不会向任何无关第三方出售、出租或共享您的任何信息。</li>
          <li><strong>团队共享机制</strong>：仅当您主动购买并开启“团队共享补充包”或主动加入他人分享的券码时，该补充包内的剩余次数与成员消耗计数会在对应团队成员间可见，不涉及任何保单或客户内容。</li>
        </ul>

        <h2>四、您的权利与数据删除</h2>
        <ul>
          <li>您随时可以在“用户权益中心 → 用户信息”中修改或清除您的顾问名片、头像及微信二维码。</li>
          <li>您也可以在浏览器扩展设置或 iPadOS 应用设置中一键清除本地缓存数据。</li>
          <li>如需彻底注销账号及清除云端关联工号与名片记录，请通过下方联系方式与我们联系，我们将在核实身份后 7 个工作日内完成处理。</li>
        </ul>

        <h2>五、未成年人保护与政策更新</h2>
        <p>本产品面向成年保险从业人员提供专业辅助工具，不面向未满 18 周岁的未成年人提供服务。如本隐私政策发生重大变更，我们将在本页面更新生效日期并及时通知。</p>

        <h2>六、联系我们</h2>
        <p>如果您对本隐私政策或数据安全有任何疑问、建议或数据删除请求，请联系：<br>
        <strong>运营主体</strong>：北京好奇鱼鱼科技有限公司 / WonderSIS 团队<br>
        <strong>联系邮箱</strong>：<a href="mailto:support@defu.wang">support@defu.wang</a><br>
        <strong>官方网站</strong>：<a href="https://wonder-sis.defu.wang/">https://wonder-sis.defu.wang/</a></p>

        <div class="footer-links">
          <span>© 2026 WonderSIS</span>
          <a href="/">← 返回 WonderSIS 首页</a>
        </div>
      </article>
    </div>
  </main>
</body>
</html>
`;
}
