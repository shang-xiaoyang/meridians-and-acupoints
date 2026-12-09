const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

const s = fs.readFileSync(path.join(root, 'js/app3d.js'), 'utf8');
const start = s.indexOf('const SPECIAL');
const end = s.indexOf('function specialHTML');
const seg = s.slice(start, end);

const codes = [...seg.matchAll(/'((?:LU|LI|ST|SP|HT|SI|BL|KI|PC|TE|GB|LR|CV|GV)\d+)'/g)].map(m => m[1]);
const uniq = [...new Set(codes)];

const all = new Set();
for (const f of ['points-1', 'points-2', 'points-3', 'points-4']) {
  const txt = fs.readFileSync(path.join(root, 'js/data', f + '.js'), 'utf8');
  for (const m of txt.matchAll(/\bc:'([A-Z]+\d+)'/g)) all.add(m[1]);
}

const missing = uniq.filter(c => !all.has(c));
console.log('segment length:', seg.length);
console.log('special codes:', uniq.length);
console.log('missing in detail:', missing.length, missing.join(','));
