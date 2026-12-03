/** 手机号授权 code 与微信登录 code 分开获取，拒绝授权时不发起登录。 */
export async function getMiniPhoneCredentials(detail?: { errMsg?: string; code?: string }) {
  if (detail?.errMsg !== 'getPhoneNumber:ok') {
    throw new Error('需要授权手机号才能继续');
  }
  const phoneCode = detail.code;
  if (!phoneCode) throw new Error('未获取到手机号授权凭证，请重试');
  const code = await new Promise<string>((resolve, reject) => {
    uni.login({
      provider: 'weixin',
      success: result => {
        if (result.code) resolve(result.code);
        else reject(new Error('未获取到微信登录凭证，请重试'));
      },
      fail: reject,
    });
  });
  return { code, phoneCode };
}
