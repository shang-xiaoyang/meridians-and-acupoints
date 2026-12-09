'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const pts = JSON.parse(fs.readFileSync(path.join(root, 'data/acu361/points.json'), 'utf8')).points;
const doc = JSON.parse(fs.readFileSync(path.join(root, 'tools/_st_patched.json'), 'utf8'));
const byId = new Map(pts.map(p => [p.id, p]));
const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

for (const side of ['L', 'R']) {
  const lines = doc.meridians.ST.lines[side];
  console.log('---', side, 'segments', lines.length);
  for (const line of lines) {
    let maxJump = 0, sum = 0;
    for (let i = 1; i < line.points.length; i++) {
      const dd = d(line.points[i - 1], line.points[i]);
      sum += dd;
      if (dd > maxJump) maxJump = dd;
    }
    console.log(line.id || '(no id)', 'samples', line.points.length, 'len', sum.toFixed(0), 'maxJump', maxJump.toFixed(1));
    for (let i = 0; i < line.codes.length; i++) {
      const code = line.codes[i];
      const rec = byId.get(code + '_' + side) || byId.get(code + '_M') || byId.get(code);
      if (!rec) { console.log('  missing', code); continue; }
      const k = line.knots[i];
      const dd = d(line.points[k], rec.pos);
      if (dd > 3.5) console.log('  FAR', code, 'knot', k, 'dist', dd.toFixed(1));
    }
  }
}