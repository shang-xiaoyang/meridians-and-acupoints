const fs = require('fs');
const path = require('path');

const b = fs.readFileSync(path.join(__dirname, '..', 'data/acu361/organ.glb'));
const len = b.readUInt32LE(12);
const j = JSON.parse(b.slice(20, 20 + len).toString('utf8').replace(/\0+$/, ''));

const src = fs.readFileSync(path.join(__dirname, '..', 'js/app3d.js'), 'utf8');
const seg = src.slice(src.indexOf('const ORGAN_ZH'), src.indexOf('function organZh'));
const rules = [];
for (const line of seg.split(/\r?\n/)) {
  for (const m of line.matchAll(/\[\/(.+?)\/i,\s*'([^']*)'\]/g)) {
    rules.push([new RegExp(m[1], 'i'), m[2]]);
  }
}

const names = j.nodes.map(n => n.name).filter(Boolean);
const miss = [];
for (let raw of names) {
  let name = raw, side = '';
  if (/\.l$/.test(name)) { side = '（左）'; name = name.slice(0, -2); }
  else if (/\.r$/.test(name)) { side = '（右）'; name = name.slice(0, -2); }
  const probe = name.replace(/_/g, ' ');
  if (!rules.some(r => r[0].test(probe))) miss.push(raw);
}

console.log('rules', rules.length, 'unmatched', miss.length);
miss.forEach(n => console.log(n));
