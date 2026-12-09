'use strict';
const fs = require('fs');
const path = require('path');
const { buildMesh, dist } = require('./geo-path');
const root = path.join(__dirname, '..');
const pts = JSON.parse(fs.readFileSync(path.join(root, 'data/acu361/points.json'), 'utf8')).points;
const byId = new Map(pts.map(p => [p.id, p]));
const mesh = buildMesh(path.join(root, 'data/acu361/skin.glb'));

// union-find components
const parent = new Int32Array(mesh.nVert);
for (let i = 0; i < mesh.nVert; i++) parent[i] = i;
function find(a) { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; }
function union(a, b) { a = find(a); b = find(b); if (a !== b) parent[a] = b; }
for (let t = 0; t < mesh.nTri; t++) {
  const a = mesh.idx[t * 3], b = mesh.idx[t * 3 + 1], c = mesh.idx[t * 3 + 2];
  union(a, b); union(b, c);
}
const comps = new Map();
for (let i = 0; i < mesh.nVert; i++) { const r = find(i); comps.set(r, (comps.get(r) || 0) + 1); }
const P = id => byId.get(id).pos;
const checks = {
  ST4: P('ST4_L'), ST5: P('ST5_L'), GV26: P('GV26_M'), CV24: P('CV24_M'),
  LI19: P('LI19_L'), midLI19: [(P('LI19_L')[0] + P('LI19_R')[0]) / 2, (P('LI19_L')[1] + P('LI19_R')[1]) / 2, (P('LI19_L')[2] + P('LI19_R')[2]) / 2],
};
for (const [name, p] of Object.entries(checks)) {
  const nr = mesh.nearestVertex(p);
  console.log(name, 'p', p.map(v => v.toFixed(1)).join(','), 'nearest', nr.i, 'd', nr.d.toFixed(2), 'comp', find(nr.i), 'compSize', comps.get(find(nr.i)));
}
