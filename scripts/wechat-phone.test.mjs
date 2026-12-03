import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { getMiniPhoneCredentials } from '../utils/wechat-phone.ts';

afterEach(() => { delete globalThis.uni; });

test('拒绝手机号授权时不调用微信登录', async () => {
  globalThis.uni = { login() { assert.fail('不应调用 uni.login'); } };
  await assert.rejects(getMiniPhoneCredentials({ errMsg: 'getPhoneNumber:fail user deny' }), /需要授权手机号/);
});

test('缺失手机号授权 code 时不调用微信登录', async () => {
  globalThis.uni = { login() { assert.fail('不应调用 uni.login'); } };
  await assert.rejects(getMiniPhoneCredentials({ errMsg: 'getPhoneNumber:ok' }), /未获取到手机号授权凭证/);
});

test('分别返回微信登录 code 和手机号授权 code', async () => {
  globalThis.uni = { login(options) { options.success({ code: 'login-code' }); } };
  assert.deepEqual(await getMiniPhoneCredentials({ errMsg: 'getPhoneNumber:ok', code: 'phone-code' }), {
    code: 'login-code', phoneCode: 'phone-code',
  });
});

test('微信登录失败或未返回 code 时终止流程', async () => {
  const detail = { errMsg: 'getPhoneNumber:ok', code: 'phone-code' };
  globalThis.uni = { login(options) { options.fail(new Error('network failed')); } };
  await assert.rejects(getMiniPhoneCredentials(detail), /network failed/);
  globalThis.uni = { login(options) { options.success({}); } };
  await assert.rejects(getMiniPhoneCredentials(detail), /未获取到微信登录凭证/);
});
