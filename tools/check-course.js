/* 校验课程数据：每课穴位都在图谱数据中、小测题答案索引合法、题量与课数匹配 */
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const w = { window: {} };
vm.createContext(w);
const root = path.join(__dirname, '..');
for (const f of ['js/data/meridians.js', 'js/data/points-1.js', 'js/data/points-2.js', 'js/data/points-3.js', 'js/data/points-4.js', 'js/wuxing.js', 'js/course-data.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), w);
}
const { COURSE } = w.window;
const points = w.window.ACU_POINTS;
const byName = {};
points.forEach(p => { byName[p.n] = p; });

let errors = 0;
const problems = [];
for (const L of COURSE.LESSONS) {
  const m = w.window.MERIDIANS.find(x => x.id === L.meridian);
  if (!m) { errors++; problems.push(`lesson ${L.id}: meridian ${L.meridian} not found`); }
  for (const [name, note] of L.pts) {
    const p = byName[name];
    if (!p) { errors++; problems.push(`lesson ${L.id}: point ${name} not in ACU_POINTS`); continue; }
    if (p.m !== L.meridian) { errors++; problems.push(`lesson ${L.id}: point ${name} belongs to ${p.m}, expected ${L.meridian}`); }
    if (!note) { errors++; problems.push(`lesson ${L.id}: point ${name} missing note`); }
  }
  const q = COURSE.QUIZ[L.id];
  if (!q) { errors++; problems.push(`lesson ${L.id}: no quiz`); continue; }
  q.forEach((item, i) => {
    if (!Array.isArray(item.o) || item.o.length !== 4) { errors++; problems.push(`lesson ${L.id} q${i + 1}: need 4 options`); }
    if (new Set(item.o).size !== item.o.length) { errors++; problems.push(`lesson ${L.id} q${i + 1}: duplicate options`); }
    if (!Number.isInteger(item.a) || item.a < 0 || item.a >= item.o.length) { errors++; problems.push(`lesson ${L.id} q${i + 1}: bad answer index`); }
  });
}

const lessonDays = {};
for (let i = 0; i < 14; i++) {
  const d = new Date(2026, 0, 1 + i);
  const l = COURSE.lessonForDate(d);
  lessonDays[l.id] = (lessonDays[l.id] || 0) + 1;
}
if (Object.keys(lessonDays).length !== 14) { errors++; problems.push('lessonForDate does not cycle all 14 lessons in 14 days'); }

console.log(`lessons ${COURSE.LESSONS.length}, quizzes ${Object.keys(COURSE.QUIZ).length}, points checked ${COURSE.LESSONS.reduce((n, l) => n + l.pts.length, 0)}`);
problems.forEach(p => console.log(' -', p));
console.log(errors === 0 ? 'COURSE DATA OK' : `ERRORS: ${errors}`);
process.exit(errors === 0 ? 0 : 1);
