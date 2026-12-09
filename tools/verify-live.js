const https = require('https');

const base = 'https://combative-raccoon-d4di0z66b3fa1e-1321611930.tcloudbaseapp.com';
const stamp = Date.now();
const checks = [
  ['/index.html', 'btn-pulse', 'pulse-modal', '脉诊'],
  ['/js/pulse.js', 'PULSE_UI', 'GB/T 40665.4-2021', '28 脉'],
  ['/js/data/points-4.js', 'Jīnsuō', '横平耻骨联合上缘'],
  ['/css/style.css', '.pulse-card', '.pulse-grid']
];

function get(path) {
  return new Promise((resolve, reject) => {
    https.get(base + path + '?v=' + stamp, {
      headers: { 'Cache-Control': 'no-cache', 'User-Agent': 'Mozilla/5.0' }
    }, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => resolve({ status: res.statusCode, body: d }));
    }).on('error', reject);
  });
}

(async () => {
  for (const [path, ...needles] of checks) {
    try {
      const r = await get(path);
      const missing = needles.filter(n => !r.body.includes(n));
      console.log(`${r.status} ${path} len=${r.body.length} missing=${missing.length ? missing.join(',') : 'none'}`);
    } catch (e) {
      console.log('ERR', path, e.message);
    }
  }
})();