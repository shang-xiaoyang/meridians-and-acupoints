'use strict';
const fs = require('fs');
const path = require('path');

function parseGLB(file) {
  const b = fs.readFileSync(file);
  let off = 12, json = null, bin = null;
  while (off < b.length) {
    const cl = b.readUInt32LE(off);
    const ct = b.toString('ascii', off + 4, off + 8);
    if (ct === 'JSON') json = JSON.parse(b.toString('utf8', off + 8, off + 8 + cl));
    else if (ct.startsWith('BIN')) bin = b.subarray(off + 8, off + 8 + cl);
    off += 8 + cl + ((4 - (cl % 4)) % 4);
  }
  const mesh = json.meshes[0].primitives[0];
  const accPos = json.accessors[mesh.attributes.POSITION];
  const accNor = json.accessors[mesh.attributes.NORMAL];
  const accIdx = json.accessors[mesh.indices];
  const bvPos = json.bufferViews[accPos.bufferView];
  const bvNor = json.bufferViews[accNor.bufferView];
  const bvIdx = json.bufferViews[accIdx.bufferView];
  const pos = new Float32Array(bin.buffer, bin.byteOffset + (bvPos.byteOffset || 0) + (accPos.byteOffset || 0), accPos.count * 3);
  const nor = new Float32Array(bin.buffer, bin.byteOffset + (bvNor.byteOffset || 0) + (accNor.byteOffset || 0), accNor.count * 3);
  const idx = new Uint32Array(bin.buffer, bin.byteOffset + (bvIdx.byteOffset || 0) + (accIdx.byteOffset || 0), accIdx.count);
  return { pos, nor, idx, nVert: accPos.count, nTri: accIdx.count / 3 };
}

const file = path.join(__dirname, '..', 'data/acu361/skin.glb');
const { pos, nor, idx, nVert, nTri } = parseGLB(file);
console.log('verts', nVert, 'tris', nTri);

// connected components via union-find over triangle edges
const parent = new Int32Array(nVert);
for (let i = 0; i < nVert; i++) parent[i] = i;
function find(a) { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; }
function union(a, b) { a = find(a); b = find(b); if (a !== b) parent[a] = b; }
for (let t = 0; t < nTri; t++) {
  const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
  union(a, b); union(b, c);
}
const comps = new Map();
for (let i = 0; i < nVert; i++) { const r = find(i); comps.set(r, (comps.get(r) || 0) + 1); }
console.log('components', comps.size);
console.log([...comps.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10));

const pts = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data/acu361/points.json'), 'utf8')).points;
const byCode = new Map();
for (const p of pts) if (p.side === 'L') byCode.set(p.code, p.pos);
function nearest(p) {
  let best = 1e9, bi = -1;
  for (let i = 0; i < nVert; i++) {
    const dx = pos[i * 3] - p[0], dy = pos[i * 3 + 1] - p[1], dz = pos[i * 3 + 2] - p[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < best) { best = d2; bi = i; }
  }
  return { i: bi, d: Math.sqrt(best), comp: find(bi) };
}
for (const c of ['ST39', 'ST40', 'ST41', 'ST4', 'ST5', 'LI19', 'CV24', 'GB3']) {
  const p = c === 'CV24' ? pts.find(q => q.code === c && q.side === 'M').pos : byCode.get(c);
  const r = nearest(p);
  console.log(c, 'nearest', r.i, 'd', r.d.toFixed(2), 'comp', r.comp, 'n', comps.get(r.comp));
}
