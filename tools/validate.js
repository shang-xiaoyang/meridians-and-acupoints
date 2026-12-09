const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const sandbox = { window: {} };
vm.createContext(sandbox);

const files = [
  'js/data/meridians.js',
  'js/data/points-1.js',
  'js/data/points-2.js',
  'js/data/points-3.js',
  'js/data/points-4.js'
];
for (const f of files) {
  const code = fs.readFileSync(path.join(root, f), 'utf8');
  vm.runInContext(code, sandbox, { filename: f });
}

const pts = sandbox.window.ACU_POINTS || [];
const mers = sandbox.window.MERIDIANS || [];
const merView = {};
mers.forEach(m => merView[m.id] = m.view);
pts.forEach(p => { if (!p.v) p.v = merView[p.m] || 'f'; });
let errors = [];

console.log('经脉数:', mers.length);
console.log('穴位总数:', pts.length);

const expect = { LU:11, LI:20, ST:45, SP:21, HT:9, SI:19, BL:67, KI:27, PC:9, TE:23, GB:44, LR:14, CV:24, GV:28, EX:2 };
const byM = {};
for (const p of pts) {
  byM[p.m] = byM[p.m] || [];
  byM[p.m].push(p);
}
let sum = 0;
for (const m of mers) {
  const arr = byM[m.id] || [];
  sum += arr.length;
  const ok = arr.length === expect[m.id];
  console.log(`${ok ? 'OK ' : 'ERR'} ${m.id.padEnd(3)} ${m.name.padEnd(8)} 实际 ${arr.length} / 预期 ${expect[m.id]} / 元数据 ${m.count}`);
  if (!ok) errors.push(`${m.id} count ${arr.length} != ${expect[m.id]}`);
  if (arr.length !== m.count) errors.push(`${m.id} metadata count mismatch`);
}

// 重复编号
const seen = new Set();
for (const p of pts) {
  if (seen.has(p.c)) errors.push('重复编号 ' + p.c);
  seen.add(p.c);
  for (const k of ['n','p','loc','eff','ind']) {
    if (!p[k] || !String(p[k]).trim()) errors.push(`${p.c} 缺少字段 ${k}`);
  }
  if (typeof p.x !== 'number' || typeof p.y !== 'number') errors.push(`${p.c} 坐标异常`);
  if (p.x < 0 || p.x > 1000 || p.y < 0 || p.y > 1900) errors.push(`${p.c} 坐标越界 (${p.x},${p.y})`);
  if (!p.v) errors.push(`${p.c} 缺少显示面 v`);
}

// 按经脉编号连续性
for (const m of mers) {
  const arr = (byM[m.id] || []).map(p => parseInt(p.c.replace(/\D/g,''),10)).sort((a,b)=>a-b);
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] !== i + 1) { errors.push(`${m.id} 编号不连续，缺 ${i+1}`); break; }
  }
}

console.log('\n合计:', sum, '| 目标是 363');
if (sum !== 363) errors.push('总数不是 363');

if (errors.length) {
  console.log('\n发现问题:');
  errors.forEach(e => console.log(' -', e));
  process.exit(1);
} else {
  console.log('\n全部校验通过 ✓');
}
