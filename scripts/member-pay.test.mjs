import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { errorMessage } from '../utils/error.ts';

const require = createRequire(import.meta.url);
const { parse, compileScript } = require('vue/compiler-sfc');
const { transformSync } = require('esbuild');
const source = readFileSync(new URL('../package-user/member-pay.uvue', import.meta.url), 'utf8');
const script = compileScript(parse(source).descriptor, { id: 'member-pay' });
const { code } = transformSync(script.content, { loader: 'ts', format: 'cjs' });

const annual = { id: 2, planType: 1, payAmount: 1500, storageMB: 3000, version: 'v1' };
const unavailable = async () => { throw { message: '/app/user/album/summary Not Found' }; };

function checkout(product, summary, overrides = {}) {
  const orders = [];
  const modules = {
    vue: require('vue'),
    '@/utils/error': { errorMessage },
    '@/api/album': { summary },
    '@/api/order': {
      productList: async () => [product],
      createOrder: async (...args) => { orders.push(args); return { id: 10 }; },
      mockPay: async () => ({ status: 1 }),
      memberStatus: async () => ({ isPlus: true, expireTime: '2027-12-17' }),
      ...overrides
    }
  };
  let onLoad;
  const context = {
    module: { exports: {} },
    require: name => modules[name] || {},
    onLoad: fn => { onLoad = fn; }
  };
  runInNewContext(code, context);
  const page = context.module.exports.default.setup({}, { expose() {} });
  return { page, orders, start: () => onLoad({ productId: '2', version: product.version }) };
}

test('空间接口 Not Found 时仍能确认年卡、勾选协议和读取支付后的会员状态', async () => {
  const { page, start, orders } = checkout(annual, unavailable);
  await start();
  assert.equal(page.ready.value, true);
  assert.equal(page.error.value, '');
  assert.equal(page.space.value, null);
  assert.equal(page.payAmount.value, 1500);
  assert.equal(page.canPay.value, false);
  page.agreed.value = true;
  assert.equal(page.canPay.value, true);
  await page.pay('mock');
  assert.deepEqual(orders, [[2, 'v1']]);
  assert.equal(page.status.value.expireTime, '2027-12-17');
});

test('旧版套餐没有容量字段时跳过空间请求', async () => {
  let calls = 0;
  const { page, start } = checkout({ id: 2, planType: 1, payAmount: 1500 }, async () => calls++);
  await start();
  assert.equal(page.ready.value, true);
  assert.equal(calls, 0);
});

test('扩容包必须取得账号空间，失败可重试，重试成功后按当前总量叠加', async () => {
  let retry = false;
  const { page, start, orders } = checkout({ ...annual, planType: 3 },
    () => retry ? Promise.resolve({ totalBytes: 500000000, base: { plan: -1 } }) : unavailable());
  await start();
  assert.equal(page.error.value, '账号空间加载失败');
  page.agreed.value = true;
  await page.pay('mock');
  assert.equal(orders.length, 0);
  retry = true;
  await page.load();
  assert.equal(page.error.value, '');
  assert.equal(page.canPay.value, true);
  assert.equal(page.afterBytes.value, 3500000000);
});

test('支付前的空间请求迟到时不会覆盖支付后的空间数据', async () => {
  let resolvePreview;
  const preview = new Promise(resolve => { resolvePreview = resolve; });
  let calls = 0;
  const { page, start } = checkout(annual, async () => ++calls === 1 ? preview : { totalBytes: 3000000000 });
  const loading = start();
  await new Promise(resolve => setImmediate(resolve));
  page.agreed.value = true;
  assert.equal(page.canPay.value, true);
  await page.pay('mock');
  resolvePreview({ totalBytes: 500000000 });
  await loading;
  assert.equal(page.space.value.totalBytes, 3000000000);
});

test('套餐请求失败仍显示可重试的错误并禁止支付', async () => {
  const { page, start } = checkout(annual, unavailable, {
    productList: async () => { throw new Error('套餐暂不可用'); }
  });
  await start();
  page.agreed.value = true;
  assert.equal(page.error.value, '套餐暂不可用');
  assert.equal(page.canPay.value, false);
});

test('终身卡与扩容包互斥，旧页面重新打开也无法提交冲突订单', async () => {
  for (const [planType, plan, extraMB] of [[2, -1, 5000], [3, 2, 0]]) {
    const { page, orders, start } = checkout({ ...annual, planType }, async () => ({
      base: { plan }, extraMB, totalBytes: 5500000000, packs: []
    }));
    await start();
    page.agreed.value = true;
    assert.match(page.conflict.value, /终身卡/);
    assert.equal(page.canPay.value, false);
    assert.equal(page.afterBytes.value, 5500000000);
    await page.pay('mock');
    assert.equal(orders.length, 0);
  }
});
