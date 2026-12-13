#!/usr/bin/env node
/**
 * WonderSIS 管理员命令行工具：生成积分充值卡密 / 给指定工号发分
 * 用法：
 *   ADMIN_API_KEY=xxx node scripts/admin-cli.mjs gen-cards --points 2900 --count 10 --api http://127.0.0.1:8787
 *   ADMIN_API_KEY=xxx node scripts/admin-cli.mjs grant-points --agent CN123456 --delta 6900 --remark "线下转账充值"
 */
const args = process.argv.slice(2);
const cmd = args[0];

function getArg(flag, fallback = '') {
  const idx = args.indexOf(flag);
  if (idx !== -1 && idx + 1 < args.length) return args[idx + 1];
  return fallback;
}

const apiBase = (getArg('--api', process.env.WONDERSIS_API_BASE || 'http://127.0.0.1:8787')).replace(/\/+$/, '');
const adminKey = process.env.ADMIN_API_KEY || getArg('--key', '');

if (!adminKey) {
  console.error('错误：请通过环境变量 ADMIN_API_KEY 或 --key 提供管理员密钥');
  process.exit(1);
}

async function main() {
  if (cmd === 'gen-cards') {
    const points = Number(getArg('--points', '0'));
    const count = Number(getArg('--count', '1'));
    const batchNo = getArg('--batch', '');
    const res = await fetch(`${apiBase}/api/v1/admin/cards/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
      body: JSON.stringify({ points, count, batchNo: batchNo || undefined }),
    });
    const data = await res.json();
    console.log(JSON.stringify(data, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }

  if (cmd === 'grant-points') {
    const agentCode = getArg('--agent', '');
    const delta = Number(getArg('--delta', '0'));
    const remark = getArg('--remark', '');
    const res = await fetch(`${apiBase}/api/v1/admin/points/grant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
      body: JSON.stringify({ agentCode, delta, remark }),
    });
    const data = await res.json();
    console.log(JSON.stringify(data, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }

  console.log('支持命令: gen-cards | grant-points');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
