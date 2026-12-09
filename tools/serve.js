const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const root = path.join(__dirname, '..');
const port = process.env.PORT ? Number(process.env.PORT) : 8080;
const host = '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.woff2': 'font/woff2'
};

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  const filePath = path.join(root, urlPath);
  if (!filePath.startsWith(root)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found: ' + urlPath);
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(data);
  });
});

function lanAddresses() {
  const out = [];
  const ifaces = os.networkInterfaces();
  Object.keys(ifaces).forEach(name => {
    (ifaces[name] || []).forEach(it => {
      if (it.family === 'IPv4' && !it.internal) out.push({ name, address: it.address });
    });
  });
  return out;
}

server.listen(port, host, () => {
  console.log('');
  console.log('  人体经络穴位 3D 图谱 已启动');
  console.log('  ----------------------------------------');
  console.log('  电脑本机:   http://127.0.0.1:' + port);
  const addrs = lanAddresses();
  if (addrs.length) {
    console.log('  手机同一 Wi-Fi 访问:');
    addrs.forEach(a => console.log('    http://' + a.address + ':' + port + '    (' + a.name + ')'));
  } else {
    console.log('  未检测到局域网地址（请检查网络连接）');
  }
  console.log('  ----------------------------------------');
  console.log('  提示：手机与电脑需在同一 Wi-Fi；若无法访问，');
  console.log('        请在 Windows 防火墙中允许 Node.js 的专用网络访问。');
  console.log('');
});