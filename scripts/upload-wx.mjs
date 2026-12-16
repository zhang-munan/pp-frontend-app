/**
 * 毛与叶小程序自动上传体验版
 * 用法：
 *   node scripts/upload-wx.mjs                # 使用 package.json version
 *   node scripts/upload-wx.mjs 1.0.2 "社区功能"  # 指定版本号和描述
 * 前置：
 *   1. HBuilderX 已运行（脚本会自动调 cli 编译，也可先手动发行）
 *   2. private.wx492578b4c8018e67.key 在项目根目录（微信公众平台下载）
 */
import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { readFileSync } from 'fs';
import path from 'path';

const ROOT = path.resolve(import.meta.dirname, '..');
const APPID = 'wx492578b4c8018e67';
const KEY_FILE = path.join(ROOT, `private.${APPID}.key`);
const DIST = path.join(ROOT, 'unpackage/dist/build/mp-weixin');
const HBX_CLI = '/Applications/HBuilderX.app/Contents/MacOS/cli';

const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const [version = pkg.version || '1.0.0', desc = 'build ' + new Date().toLocaleString('zh-CN')] = process.argv.slice(2);

async function main() {
  // 1. 密钥检查
  if (!existsSync(KEY_FILE)) {
    console.error(`\n✗ 未找到上传密钥 ${KEY_FILE}\n  请到微信公众平台 → 开发管理 → 开发设置 → 小程序代码上传 → 生成并下载密钥\n  重命名为 private.${APPID}.key 放到项目根目录\n`);
    process.exit(1);
  }

  // 2. 编译（产物不存在或 --rebuild 时走 HBuilderX cli）
  const needBuild = !existsSync(path.join(DIST, 'app.json')) || process.argv.includes('--rebuild');
  if (needBuild) {
    console.log('▶ 调用 HBuilderX 编译 mp-weixin（生产发行）…');
    try {
      execSync(`"${HBX_CLI}" open`, { stdio: 'inherit', timeout: 30000 });
      execSync(`"${HBX_CLI}" publish --platform mp-weixin --project "${ROOT}"`, { stdio: 'inherit', timeout: 600000 });
    } catch (e) {
      console.error('\n✗ HBuilderX 编译失败。备选方案：在 HBuilderX 里手动「发行 → 小程序-微信」，然后重跑本脚本（不带 --rebuild）\n');
      process.exit(1);
    }
  } else {
    console.log('▶ 使用现有编译产物 unpackage/dist/build/mp-weixin（如需重新编译加 --rebuild）');
  }

  // 3. 上传
  const ci = (await import('miniprogram-ci')).default;
  const wxConfig = JSON.parse(readFileSync(path.join(DIST, 'project.config.json'), 'utf8'));
  const ignores = (wxConfig.packOptions?.ignore || [])
    .filter(item => item.type === 'file' && item.value.startsWith('static/maoyu/'))
    .map(item => item.value);
  const project = new ci.Project({
    ignores,
    appid: APPID,
    type: 'miniProgram',
    privateKeyPath: KEY_FILE,
    projectPath: DIST,
  });

  console.log(`▶ 上传 v${version}：${desc}`);
  const result = await ci.upload({
    project,
    version,
    desc: desc.slice(0, 100),
    robot: 1,
    setting: { es6: true, minify: true, autoPrefixWXSS: true },
  });

  console.log(`\n✓ 上传完成 robot=1 v${version}`);
  console.log('  微信后台「版本管理」中已生成新开发版本；体验版二维码不变，扫码即是此版本');
  if (result) console.log('  上传详情:', JSON.stringify(result).slice(0, 200));
}

main().catch(e => { console.error('\n✗ 上传失败:', e.message); process.exit(1); });
