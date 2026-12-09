const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'js/app3d.js'), 'utf8');
const start = src.indexOf('const SPECIAL');
const end = src.indexOf('function specialHTML');
const code = src.slice(start, end) + '\nout = SPECIAL;';

const ctx = { out: null };
vm.createContext(ctx);
vm.runInContext(code, ctx);
const SPECIAL = ctx.out;

const cats = {};
for (const code of Object.keys(SPECIAL)) {
  for (const item of SPECIAL[code]) {
    const cat = item.label.split(' · ')[0];
    (cats[cat] = cats[cat] || []).push(code);
  }
}
for (const k of Object.keys(cats).sort()) {
  console.log(`\n## ${k} (${cats[k].length})`);
  console.log(cats[k].join(' '));
}
