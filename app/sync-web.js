/* 把站点根目录的 index.html / privacy.html / css / js / data / assets 同步到 app/www（Capacitor 的 web 资源目录） */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const out = path.join(__dirname, 'www');

fs.mkdirSync(out, { recursive: true });
for (const name of ['index.html', 'privacy.html', 'css', 'js', 'data', 'assets']) {
  const src = path.join(root, name);
  if (!fs.existsSync(src)) continue;
  const dst = path.join(out, name);
  /* 先清空目标：源码里删掉的文件（如旧版 app.js / body.js）不能在 APK 资源里残留 */
  fs.rmSync(dst, { recursive: true, force: true });
  fs.cpSync(src, dst, { recursive: true });
  console.log('synced', name);
}
