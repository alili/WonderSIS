# WonderSIS Cloud API (`server/`)

基于 **Cloudflare Workers + Hono + D1 + R2** 的轻量级云端服务，提供顾问工号建档、云端名片（头像/二维码/Title/联系方式/说明）、积分钱包（微信支付 API v3 Native 扫码 + 卡密兑换）、7 天试用与订阅管理、保单检视补充包多人共享与主管用量看板、以及双边邀请奖励。

## 1. 本地开发与联调

```bash
cd server
npm install
cp .dev.vars.example .dev.vars
# 初始化本地 D1 数据库
npm run db:migrate:local
# 启动本地 Workers (http://127.0.0.1:8787)
npm run dev
```

## 2. 生产部署 (Cloudflare)

1. 创建 D1 数据库与 R2 存储桶：
   ```bash
   npx wrangler d1 create wondersis-db
   npx wrangler r2 bucket create wondersis-assets
   ```
2. 将返回的 `database_id` 填入 `server/wrangler.jsonc`，执行远程迁移：
   ```bash
   npm run db:migrate:remote
   ```
3. 配置 Secrets（参考 `.dev.vars.example` 与 `podcraft-studio` 微信支付参数）：
   ```bash
   npx wrangler secret put ADMIN_API_KEY
   npx wrangler secret put WECHAT_PAY_MCH_ID
   npx wrangler secret put WECHAT_PAY_APP_ID
   npx wrangler secret put WECHAT_PAY_SERIAL_NO
   npx wrangler secret put WECHAT_PAY_PRIVATE_KEY
   npx wrangler secret put WECHAT_PAY_APIV3_KEY
   ```
4. 部署上线：
   ```bash
   npm run deploy
   ```

## 3. 测试与类型检查

```bash
npm run types
npm run typecheck
npm test
```
