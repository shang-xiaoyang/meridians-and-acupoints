/* 校验：纳子法补母泻子开穴 + 穴位配伍编码/穴名一致性 */
const path = require('path');

global.window = {};
require(path.join(__dirname, '..', 'js', 'wuxing.js'));
['points-1', 'points-2', 'points-3', 'points-4'].forEach(f =>
  require(path.join(__dirname, '..', 'js', 'data', f + '.js')));
require(path.join(__dirname, '..', 'js', 'peiwu.js'));

const WX = global.window.WUXING;
const PEI = global.window.PEIWU;
const PTS = global.window.ACU_POINTS || [];
const byCode = new Map(PTS.map(p => [p.c, p]));

let fail = 0;
const ok = (cond, msg) => {
  if (!cond) { fail++; console.log('  ✗ ' + msg); }
};

/* ---------- 1. 纳子法：十二经补母 / 泻子（教材通行表） ---------- */
const EXPECT = {
  LU: ['LU9', 'LU5'], LI: ['LI11', 'LI2'], ST: ['ST41', 'ST45'], SP: ['SP2', 'SP5'],
  HT: ['HT9', 'HT7'], SI: ['SI3', 'SI8'], BL: ['BL67', 'BL65'], KI: ['KI7', 'KI1'],
  PC: ['PC9', 'PC7'], TE: ['TE3', 'TE10'], GB: ['GB43', 'GB38'], LR: ['LR8', 'LR2']
};

console.log('纳子法开穴（补母 / 泻子）');
WX.SHICHEN.forEach(s => {
  const bx = WX.buXie(s.meridian);
  const [bu, xie] = EXPECT[s.meridian];
  const nb = byCode.get(bx.bu), nx = byCode.get(bx.xie);
  ok(bx.bu === bu, `${s.zhi}时 ${s.meridian} 补母应为 ${bu}，实为 ${bx.bu}`);
  ok(bx.xie === xie, `${s.zhi}时 ${s.meridian} 泻子应为 ${xie}，实为 ${bx.xie}`);
  console.log(`  ${s.zhi}时 ${s.name}  ${bx.element}  补 ${nb ? nb.n : '?'}(${bx.bu}·${bx.buStage}${bx.mother})  泻 ${nx ? nx.n : '?'}(${bx.xie}·${bx.xieStage}${bx.child})`);
});

/* ---------- 2. 配伍：编码存在、穴名一致 ---------- */
console.log('\n穴位配伍校验');
let pairCount = 0;
PEI.PAIRS.forEach(p => {
  p.pts.forEach(pt => {
    pairCount++;
    const d = byCode.get(pt.c);
    ok(!!d, `配伍「${p.title}」编码 ${pt.c} 不在 363 穴中`);
    if (d) ok(d.n === pt.n, `配伍「${p.title}」穴名不符：${pt.c} 数据为「${d.n}」，写成「${pt.n}」`);
  });
});
console.log(`  共 ${PEI.PAIRS.length} 组配伍，${pairCount} 处穴位引用`);

const uncovered = ['LI4', 'LR3', 'PC6'].filter(c => !PEI.forCode(c).length);
ok(!uncovered.length, `常用穴无配伍：${uncovered.join(',')}`);

/* ---------- 3. 五输穴表与 363 穴编码一致性 ---------- */
console.log('\n五输穴编码校验');
Object.keys(WX.WUSHU).forEach(mid => {
  WX.WUSHU[mid].forEach((code, i) => {
    const d = byCode.get(code);
    ok(!!d, `五输穴 ${mid} 第${i + 1}穴编码 ${code} 不在 363 穴中`);
    if (d) ok(d.m === mid, `五输穴 ${code} 应属 ${mid}，数据为 ${d.m}`);
  });
});

console.log(fail === 0 ? '\nALL CHECKS PASSED' : `\n${fail} CHECK(S) FAILED`);
process.exit(fail === 0 ? 0 : 1);