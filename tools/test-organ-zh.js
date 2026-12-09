const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const b = fs.readFileSync(path.join(root, 'data/acu361/organ.glb'));
const len = b.readUInt32LE(12);
const j = JSON.parse(b.slice(20, 20 + len).toString('utf8').replace(/\0+$/, ''));
const NAMES = j.nodes.map(n => n.name).filter(Boolean);

const src = fs.readFileSync(path.join(root, 'js/app3d.js'), 'utf8');
const start = src.indexOf('const ORGAN_ZH');
const end = src.indexOf('let lastOrganAt');
const seg = src.slice(start, end);

const ctx = { NAMES, out: null };
vm.createContext(ctx);
vm.runInContext(seg + '\nout = NAMES.map(n => organZh(n));', ctx);

const bad = ctx.out.filter(s => /[A-Za-z]/.test(s));
console.log('meshes:', NAMES.length, 'english/fallback leaks:', bad.length);
bad.slice(0, 20).forEach(s => console.log('  leaked:', s));
const uniq = [...new Set(ctx.out)];
console.log('distinct zh labels:', uniq.length);
console.log(uniq.join('、'));
