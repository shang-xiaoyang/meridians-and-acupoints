const fs = require('fs');
const path = require('path');

const b = fs.readFileSync(path.join(__dirname, '..', 'data/acu361/organ.glb'));
const len = b.readUInt32LE(12);
const j = JSON.parse(b.slice(20, 20 + len).toString('utf8').replace(/\0+$/, ''));

const boxes = [];
for (const n of j.nodes) {
  if (n.mesh == null || !n.name) continue;
  const m = j.meshes[n.mesh];
  const a = j.accessors[m.primitives[0].attributes.POSITION];
  boxes.push({ name: n.name, min: a.min, max: a.max });
}

function vol(x) {
  return Math.max(0, x.max[0] - x.min[0]) * Math.max(0, x.max[1] - x.min[1]) * Math.max(0, x.max[2] - x.min[2]);
}
function inter(a, b) {
  let v = 1;
  for (let i = 0; i < 3; i++) v *= Math.max(0, Math.min(a.max[i], b.max[i]) - Math.max(a.min[i], b.min[i]));
  return v;
}

const pairs = [];
for (let i = 0; i < boxes.length; i++) {
  for (let k = i + 1; k < boxes.length; k++) {
    const A = boxes[i], B = boxes[k];
    const vi = inter(A, B);
    if (!vi) continue;
    const iou = vi / (vol(A) + vol(B) - vi);
    if (iou > 0.6) pairs.push({ a: A.name, b: B.name, iou: +iou.toFixed(2) });
  }
}
pairs.sort((x, y) => y.iou - x.iou);
console.log('pairs', pairs.length);
pairs.slice(0, 40).forEach(p => console.log(p.iou, '|', p.a, '<->', p.b));
