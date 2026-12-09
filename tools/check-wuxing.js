global.window = {};
require('../js/wuxing.js');
const W = window.WUXING;

for (const y of [2024, 2025, 2026, 2027]) {
  const q = W.yunqi(new Date(y, 6, 1));
  console.log(y, q.ganzhi.name, '岁运', q.yunEl, q.yunState, '| 司天', q.sitian, '| 在泉', q.zaquan);
}
console.log('shichen 12:30 ->', JSON.stringify(W.shichen(new Date(2026, 0, 1, 12, 30))));
console.log('shichen 23:30 ->', JSON.stringify(W.shichen(new Date(2026, 0, 1, 23, 30))));
console.log('shu LU 输 ->', W.shuElement('LU', 2), '| LI 输 ->', W.shuElement('LI', 2));

const q = W.yunqi(new Date(2026, 6, 1));
console.log('keQi ', q.keQi.map(x => x.qi).join(' / '));
console.log('keYun', q.keYun.map(x => x.el + x.state).join(' / '));
console.log('curQi at Jul 1:', q.curQi, 'curYun:', q.curYun);