/* 经络线审计：逐段检查点序、贴穴误差、路径绕行比、分支结构 */
'use strict';
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const pointsDoc = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/acu361/points.json'), 'utf8'));
const MER_FILE = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, 'data/acu361/meridians.json');
const meridiansDoc = JSON.parse(fs.readFileSync(MER_FILE, 'utf8'));

const byId = new Map();
for (const p of pointsDoc.points) byId.set(p.id, p);

function dist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

// 标准经穴序号（仅经穴，不含奇穴/带脉等）
const STD_ORDER = {};
for (let i = 1; i <= 11; i++) STD_ORDER['LU' + i] = i;
for (let i = 1; i <= 20; i++) STD_ORDER['LI' + i] = i;
for (let i = 1; i <= 45; i++) STD_ORDER['ST' + i] = i;
for (let i = 1; i <= 21; i++) STD_ORDER['SP' + i] = i;
for (let i = 1; i <= 9; i++) STD_ORDER['HT' + i] = i;
for (let i = 1; i <= 19; i++) STD_ORDER['SI' + i] = i;
for (let i = 1; i <= 67; i++) STD_ORDER['BL' + i] = i;
for (let i = 1; i <= 27; i++) STD_ORDER['KI' + i] = i;
for (let i = 1; i <= 9; i++) STD_ORDER['PC' + i] = i;
for (let i = 1; i <= 23; i++) STD_ORDER['TE' + i] = i;
for (let i = 1; i <= 44; i++) STD_ORDER['GB' + i] = i;
for (let i = 1; i <= 14; i++) STD_ORDER['LR' + i] = i;
for (let i = 1; i <= 28; i++) STD_ORDER['GV' + i] = i;
for (let i = 1; i <= 24; i++) STD_ORDER['CV' + i] = i;

const issues = [];
function issue(sev, id, side, seg, msg) {
  issues.push({ sev, id, side, seg, msg });
}

for (const id of Object.keys(meridiansDoc.meridians)) {
  const lines = meridiansDoc.meridians[id].lines || {};
  for (const side of Object.keys(lines)) {
    const arr = Array.isArray(lines[side]) ? lines[side] : [lines[side]];
    const seen = new Map(); // code -> [segIdx]
    arr.forEach((line, si) => {
      const codes = line.codes || [];
      const knots = line.knots || [];
      const pts = line.points || [];
      // 1) 点序
      const numeric = codes.filter(c => /^[A-Z]+\d+$/.test(c));
      const seq = numeric.map(c => STD_ORDER[c]).filter(n => n !== undefined);
      const bad = [];
      for (let i = 1; i < seq.length; i++) if (seq[i] !== seq[i - 1] + 1) bad.push(numeric[i - 1] + '->' + numeric[i]);
      if (bad.length) issue('WARN', id, side, si, '非连续点序: ' + bad.join(', '));
      // 2) 每段贴穴误差与绕行比
      for (let i = 0; i < codes.length; i++) {
        const code = codes[i];
        const knot = knots[i];
        if (knot === undefined || !pts[knot]) continue;
        if (code.startsWith('mid:')) continue;
        const refSide = side === 'M' ? 'M' : side;
        const rec = byId.get(code + '_' + refSide) || byId.get(code + '_M') || byId.get(code);
        if (!rec) { issue('WARN', id, side, si, '找不到穴位 ' + code); continue; }
        const d = dist(pts[knot], rec.pos);
        if (d > 3.5) issue('WARN', id, side, si, `${code} 采样点偏离穴位 ${d.toFixed(1)}mm`);
      }
      for (let i = 1; i < codes.length; i++) {
        const a = codes[i - 1], b = codes[i];
        if (a === b) continue;
        const ka = knots[i - 1], kb = knots[i];
        if (ka === undefined || kb === undefined) continue;
        let L = 0;
        for (let k = ka + 1; k <= kb && k < pts.length; k++) L += dist(pts[k - 1], pts[k]);
        const D = dist(pts[ka], pts[kb]);
        if (D > 1 && L / D > 2.6) {
          issue('WARN', id, side, si, `${a}->${b} 绕行 ${L.toFixed(0)}mm / 直线 ${D.toFixed(0)}mm = ${(L / D).toFixed(2)}`);
        }
      }
      numeric.forEach(c => {
        if (!seen.has(c)) seen.set(c, []);
        seen.get(c).push(si);
      });
      // 3) 段首尾（记录供分支结构分析）
      issue('INFO', id, side, si, `codes=${codes.join(' ')} | start=${(line.points[0] || []).map(v => v.toFixed(0)).join(',')} end=${(line.points[line.points.length - 1] || []).map(v => v.toFixed(0)).join(',')}`);
    });
    // 4) 分支结构：同一穴被多段共享（fork）是否合理
    const multi = [...seen.entries()].filter(([, v]) => v.length > 1);
    if (multi.length) {
      issue('INFO', id, side, -1, '共享穴位(分支点): ' + multi.map(([c, v]) => `${c}@${v.join('/')}`).join(' '));
    }
  }
}

const sevRank = { WARN: 0, INFO: 1 };
issues.sort((a, b) => sevRank[a.sev] - sevRank[b.sev]);
let warn = 0;
for (const it of issues) {
  if (it.sev === 'WARN') warn++;
  console.log(`${it.sev} ${it.id}/${it.side} seg${it.seg}: ${it.msg}`);
}
console.log(`\n== WARN ${warn} 条 ==`);
