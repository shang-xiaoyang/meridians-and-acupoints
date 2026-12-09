const fs = require('fs');
const path = require('path');

const b = fs.readFileSync(path.join(__dirname, '..', 'data/acu361/skin.glb'));
const len = b.readUInt32LE(12);
const j = JSON.parse(b.slice(20, 20 + len).toString('utf8').replace(/\0+$/, ''));
const binStart = 20 + len + 8;

function accessorFloats(idx) {
  const a = j.accessors[idx];
  const bv = j.bufferViews[a.bufferView];
  const off = binStart + (bv.byteOffset || 0) + (a.byteOffset || 0);
  const stride = bv.byteStride || 12;
  const out = [];
  for (let i = 0; i < a.count; i++) {
    const p = off + i * stride;
    out.push([b.readFloatLE(p), b.readFloatLE(p + 4), b.readFloatLE(p + 8)]);
  }
  return out;
}

const verts = [];
for (const m of j.meshes) {
  for (const prim of m.primitives) {
    if (prim.attributes.POSITION != null) verts.push(...accessorFloats(prim.attributes.POSITION));
  }
}
console.log('skin verts', verts.length);

function nearest(p) {
  let best = null, bd = Infinity;
  for (const v of verts) {
    const d = (v[0] - p[0]) ** 2 + (v[1] - p[1]) ** 2 + (v[2] - p[2]) ** 2;
    if (d < bd) { bd = d; best = v; }
  }
  return { v: best, dist: Math.sqrt(bd) };
}

const y = 1602.4, z = 49.1, x = 58.28;
for (const px of [x, -x]) {
  const r = nearest([px, y, z]);
  console.log('target', [px, y, z], '->', r.v, 'dist', r.dist.toFixed(2));
}
