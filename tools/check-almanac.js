/* 校验 js/almanac.js 的节气推算：与公开天文年历对照（UTC 时刻）
   说明：Meeus 简化式含行星摄动缺失，标称精度约 ±0.01°（换算约 ±14 分钟）；
   节气只按「哪一天」使用，故门槛设为 15 分钟。参考值来源：Wikipedia 节气条目（天文年历 UTC） */
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'almanac.js'), 'utf8'), ctx);
const A = ctx.window.ALMANAC;

/* [年, 节气, UTC 时刻] */
const REF = [
  // 2024
  [2024, '立春', '2024-02-04T08:27'], [2024, '春分', '2024-03-20T03:06'], [2024, '夏至', '2024-06-20T20:51'],
  [2024, '秋分', '2024-09-22T12:44'], [2024, '冬至', '2024-12-21T09:21'],
  // 2025
  [2025, '立春', '2025-02-03T14:10'], [2025, '春分', '2025-03-20T09:01'], [2025, '夏至', '2025-06-21T02:42'],
  [2025, '秋分', '2025-09-22T18:19'], [2025, '冬至', '2025-12-21T15:03'],
  // 2026
  [2026, '立春', '2026-02-03T20:02'], [2026, '春分', '2026-03-20T14:46'], [2026, '夏至', '2026-06-21T08:25'],
  [2026, '秋分', '2026-09-23T00:05'], [2026, '冬至', '2026-12-21T20:50']
];

let maxErr = 0;
let fails = 0;
const cache = {};
for (const [year, name, iso] of REF) {
  const terms = cache[year] || (cache[year] = A.termsInYear(year));
  const t = terms.find(x => x.name === name);
  const ref = new Date(iso + ':00Z');
  const errMin = (t.date - ref) / 60000;
  maxErr = Math.max(maxErr, Math.abs(errMin));
  const ok = Math.abs(errMin) <= 15;
  if (!ok) fails++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${year} ${name}: got ${t.date.toISOString().slice(0, 16)}Z ref ${iso}Z (${errMin > 0 ? '+' : ''}${errMin.toFixed(1)} min)`);
}
console.log(`max |error| ${maxErr.toFixed(1)} min, fails ${fails}`);

/* 结构检查：每个公历年 24 条、名称唯一、日期落在该年 */
let shapeOk = true;
for (let y = 2020; y <= 2035; y++) {
  const t = A.termsInYear(y);
  if (t.length !== 24 || new Set(t.map(x => x.name)).size !== 24 || t.some(x => x.date.getFullYear() !== y)) {
    shapeOk = false;
    console.log('BAD YEAR', y, t.length);
  }
  for (let i = 1; i < t.length; i++) {
    if (t[i].date <= t[i - 1].date) { shapeOk = false; console.log('ORDER BAD', y, t[i].name); }
  }
}
console.log('structure:', shapeOk ? 'OK' : 'FAIL');

/* 当前节气 */
const now = A.currentTerm(new Date());
console.log('now:', now.current.name, now.current.date.toISOString(), '→ next', now.next.name, 'in', now.daysToNext, 'd');

process.exit(fails === 0 && shapeOk ? 0 : 1);
