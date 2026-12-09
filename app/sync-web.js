/* 把站点根目录的 index.html / privacy.html / css / js / data 同步到 app/www（Capacitor 的 web 资源目录） */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const out = path.join(__dirname, 'www');

fs.mkdirSync(out, { recursive: true });
for (const name of ['index.html', 'privacy.html', 'css', 'js', 'data']) {
  const src = path.join(root, name);
  if (!fs.existsSync(src)) continue;
  fs.cpSync(src, path.join(out, name), { recursive: true });
  console.log('synced', name);
}
