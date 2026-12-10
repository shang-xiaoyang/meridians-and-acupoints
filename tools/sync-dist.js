/* 把源码里的站点文件同步到 dist/site（线上部署目录）：
 * index.html / privacy.html / css / js / data / assets 原样复制，并顺带更新 dist/xueweibiao-site.zip。
 * 用法：node tools/sync-dist.js
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist', 'site');
const entries = ['index.html', 'privacy.html', 'css', 'js', 'data', 'assets'];

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
for (const name of entries) {
  const src = path.join(root, name);
  const dst = path.join(dist, name);
  if (!fs.existsSync(src)) continue;
  fs.cpSync(src, dst, { recursive: true, force: true });
}
console.log('synced -> ' + dist);

// 打包备份（Windows 用 PowerShell Compress-Archive；其他平台用 zip）
const zip = path.join(root, 'dist', 'xueweibiao-site.zip');
try {
  if (fs.existsSync(zip)) fs.unlinkSync(zip);
  if (process.platform === 'win32') {
    execFileSync('powershell', ['-NoProfile', '-Command',
      `Compress-Archive -Path '${dist}\\*' -DestinationPath '${zip}' -Force`], { stdio: 'inherit' });
  } else {
    execFileSync('zip', ['-qr', zip, '.'], { cwd: dist, stdio: 'inherit' });
  }
  console.log('zip -> ' + zip);
} catch (e) {
  console.warn('zip 失败（不影响部署）：' + e.message);
}
