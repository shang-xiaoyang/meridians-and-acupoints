const fs = require('fs');
const path = require('path');

const b = fs.readFileSync(path.join(__dirname, '..', 'data/acu361/organ.glb'));
const len = b.readUInt32LE(12);
const j = JSON.parse(b.slice(20, 20 + len).toString('utf8').replace(/\0+$/, ''));

const byName = new Map();
j.nodes.forEach(n => { if (n.name && n.mesh != null) byName.set(n.name, n); });

function box(name) {
  const n = byName.get(name);
  if (!n) return null;
  const m = j.meshes[n.mesh];
  const a = j.accessors[m.primitives[0].attributes.POSITION];
  return { min: a.min, max: a.max, count: a.count };
}

console.log('meshes', j.meshes.length);
const wanted = ['Liver', 'Stomach', 'Mucosa of stomach', 'Spleen', 'Pancreas', 'Kidney.l', 'Kidney.r', 'Urinary bladder', 'Gallbladder', 'Duodenum', 'Jejunum', 'Ileum'];
for (const w of wanted) {
  const x = box(w);
  console.log(w, x ? JSON.stringify([x.min, x.max]) : 'MISSING');
}

console.log('--- liver-related ---');
for (const n of j.nodes) {
  if (n.name && /liver/i.test(n.name) && n.mesh != null) {
    const x = box(n.name);
    console.log(n.name, JSON.stringify([x.min, x.max]));
  }
}
