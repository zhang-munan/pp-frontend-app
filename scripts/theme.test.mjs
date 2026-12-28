import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { computed } from 'vue';
import { currentTheme, setTheme, THEMES, useTheme } from '../utils/theme.ts';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('恢复已保存的皮肤，切换或回退时同步更新已打开的页面和开关', t => {
  const storage = new Map([['maoyu_theme', 'night']]);
  globalThis.uni = {
    getStorageSync: key => storage.get(key),
    setStorageSync: (key, value) => storage.set(key, value),
    removeStorageSync: key => storage.delete(key)
  };
  t.after(() => { delete globalThis.uni; });

  const page = useTheme();
  const switchTheme = useTheme();
  const primary = computed(() => switchTheme.value.primary);
  assert.equal(page.value.key, 'night');
  assert.equal(primary.value, '#1f5a43');
  setTheme('amber');
  assert.equal(page.value.key, 'amber');
  assert.equal(primary.value, '#e3a33a');
  assert.equal(storage.get('maoyu_theme'), currentTheme());
  setTheme('leaf');
  assert.equal(page.value.key, 'leaf');
  assert.equal(primary.value, '#48aa7b');
  assert.equal(storage.has('maoyu_theme'), false);
  setTheme('unknown');
  assert.equal(currentTheme(), 'leaf');
  assert.equal(storage.has('maoyu_theme'), false);
});

test('所有路由都接入主题，原生开关使用当前主题的实色', () => {
  const { pages, subPackages } = JSON.parse(read('pages.json'));
  const routes = [
    ...pages.map(p => p.path),
    ...subPackages.flatMap(g => g.pages.map(p => g.root + '/' + p.path))
  ];
  for (const route of ['components/MPage', ...routes]) {
    const source = read(route + '.uvue');
    if (!source.includes('<MPage')) {
      assert.match(source, /'theme-' \+ theme\.key/, route);
      assert.match(source, /['"]--m-primary['"]:\s*theme\.(value\.)?primary/, route);
    }
    for (const [tag] of source.matchAll(/<switch\b[^>]*>/g)) {
      assert.match(tag, /:color="theme\.primary"/, route);
    }
  }
});

test('每种皮肤都定义了各页面和公共组件用到的主题变量', () => {
  const shared = read('styles/maoyu.scss');
  const files = ['pages', 'package-user', 'components'].flatMap(dir =>
    readdirSync(new URL('../' + dir, import.meta.url))
      .filter(f => f.endsWith('.uvue')).map(f => dir + '/' + f)
  );
  const styles = [shared, ...files.map(read)].join('\n');
  const used = new Set(Array.from(styles.matchAll(/var\((--m-[\w-]+)/g), m => m[1]));
  used.delete('--m-primary'); // 来自页面根节点的内联样式
  for (const { key } of THEMES) {
    const palette = shared.split('.theme-' + key + ' {')[1]?.split('}')[0] || '';
    for (const name of used) assert.ok(palette.includes(name + ':'), key + ' 缺少 ' + name);
  }
});
