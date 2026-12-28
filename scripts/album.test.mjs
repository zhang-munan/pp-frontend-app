import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { transformSync } from 'esbuild';

const source = readFileSync(new URL('../api/album.ts', import.meta.url), 'utf8');
function album(weixin, uni = {}, api = {}) {
  const skip = weixin ? 'ifndef' : 'ifdef';
  const script = source
    .replace(/\/\/ #ifdef H5[\s\S]*?\/\/ #endif/g, '')
    .replace(new RegExp('// #' + skip + ' MP-WEIXIN[\\s\\S]*?// #endif', 'g'), '');
  const { code } = transformSync(script, { loader: 'ts', format: 'cjs' });
  const context = { uni, module: { exports: {} }, require: () => api };
  runInNewContext(code, context);
  return context.module.exports;
}

test('微信选原视频，保留图片压缩，限制 60 秒和 100 MB', () => {
  let picker, action = 1, selected, warnings = 0;
  const { chooseMedia, isVideo } = album(true, {
    showActionSheet: ({ success }) => success({ tapIndex: action }),
    chooseMedia: options => { picker = options; },
    showToast: () => warnings++
  });
  chooseMedia(3, items => { selected = items; });
  assert.equal(picker.sizeType[0], 'original');
  assert.equal(picker.mediaType[0], 'video');
  const choose = (duration, size) => picker.success({ tempFiles: [{ tempFilePath: 'clip.mov', size, duration }] });
  choose(60, 100000000);
  assert.equal(selected[0].src, 'clip.mov');
  assert.equal(selected[0].video, true);
  assert.equal(isVideo('https://test.invalid/media?key=clip.mov'), true);
  choose(60.01, 100000000);
  choose(60, 100000001);
  assert.equal(warnings, 2);
  action = 0;
  chooseMedia(1, () => {});
  assert.equal(picker.sizeType[0], 'compressed');
  assert.equal(picker.mediaType[0], 'image');
});

test('其他端关闭视频压缩', () => {
  let picker;
  album(false, {
    showActionSheet: ({ success }) => success({ tapIndex: 1 }),
    chooseVideo: options => { picker = options; }
  }).chooseMedia(1, () => {});
  assert.equal(picker.compressed, false);
  assert.equal(picker.maxDuration, 60);
});

test('超额后拒绝新附件，旧文件和文字记录仍可保留，终身卡仅引导清理', async () => {
  let dialog, calls = 0;
  const { uploadMedia, storageFull } = album(true, {
    showModal: value => { dialog = value; }
  }, {
    request: async () => {
      calls++;
      return { base: { plan: 2 }, usedBytes: 600, totalBytes: 500, availableBytes: 0 };
    }
  });
  assert.equal(storageFull({ usedBytes: 500, totalBytes: 500 }), true);
  assert.equal(storageFull({ usedBytes: 499, totalBytes: 500 }), false);
  assert.equal((await uploadMedia([])).length, 0);
  assert.equal((await uploadMedia([{ remote: 'old' }]))[0], 'old');
  await assert.rejects(uploadMedia([{ src: 'new', size: 100 }]), /空间不足/);
  assert.equal(calls, 1);
  assert.match(dialog.content, /不能新增上传/);
  assert.equal(dialog.confirmText, '管理空间');
});
