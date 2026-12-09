'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const pts = JSON.parse(fs.readFileSync(path.join(root, 'data/acu361/points.json'), 'utf8')).points;
const mers = JSON.parse(fs.readFileSync(path.join(root, 'data/acu361/meridians.json'), 'utf8')).meridians;
const byId = new Map(pts.map(p => [p.id, p]));
const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function minDist(rec, line) {
  let best = 1e9, at = -1;
  line.points.forEach((s, i) => { const dd = d(rec.pos, s); if (dd < best) { best = dd; at = i; } });
  return [Number(best.toFixed(1)), at];
}

const st = mers.ST.lines.L;
const probes = ['GB3_L', 'CV24_M', 'LI20_L', 'BL1_L', 'ST40_L'];
for (const id of probes) {
  const rec = byId.get(id);
  if (!rec) { console.log('missing', id); continue; }
  for (let i = 0; i < st.length; i++) {
    if (i === 4) continue;
    const r = minDist(rec, st[i]);
    if (r[0] < 30) console.log(id, 'vs ST seg', i, st[i].id, r);
  }
}
console.log('--- ST/GB head samples ---');
const face = st[0];
for (let i = 56; i < face.points.length; i++) {
  const s = face.points[i];
  console.log(i, s.map(v => v.toFixed(1)).join(', '), ' dGB3=', d(s, byId.get('GB3_L').pos).toFixed(1));
}
