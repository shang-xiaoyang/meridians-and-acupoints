'use strict';
const fs = require('fs');
const path = require('path');
const { buildMesh } = require('./geo-path');
const root = path.join(__dirname, '..');
const mesh = buildMesh(path.join(root, 'data/acu361/skin.glb'));
const N = mesh.nVert;
const parent = new Int32Array(N);
for (let i = 0; i < N; i++) parent[i] = i;
function find(a) { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; }
function union(a, b) { a = find(a); b = find(b); if (a !== b) parent[a] = b; }
for (let t = 0; t < mesh.nTri; t++) {
  const a = mesh.idx[t * 3], b = mesh.idx[t * 3 + 1], c = mesh.idx[t * 3 + 2];
  union(a, b); union(b, c);
}
const rootOf = i => find(i);
// component of vertex 8680 (GV26)
const target = find(8680);
const verts = [];
for (let i = 0; i < N; i++) if (find(i) === target) verts.push(i);
console.log('component verts', verts.length);
let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (const i of verts) for (let k = 0; k < 3; k++) {
  const v = mesh.pos[i * 3 + k];
  if (v < lo[k]) lo[k] = v;
  if (v > hi[k]) hi[k] = v;
}
console.log('bbox', lo.map(v => v.toFixed(1)), hi.map(v => v.toFixed(1)));
console.log('verts', verts.map(i => mesh.vert(i).map(v => v.toFixed(1)).join(',')).slice(0, 25));
// closest point on main component only, for the lip midpoint
const MID = [0, 1547.5, 91.5];
let best = null, bestD = 1e18;
for (let t = 0; t < mesh.nTri; t++) {
  const a = mesh.idx[t * 3], b = mesh.idx[t * 3 + 1], c = mesh.idx[t * 3 + 2];
  if (find(a) !== find(2518)) continue; // main comp sample
  const A = mesh.vert(a), B = mesh.vert(b), C = mesh.vert(c);
  // brute closest via sampling? use plane projection
  const ab = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
  const ac = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
  const n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
  const nl = Math.hypot(n[0], n[1], n[2]);
  if (nl < 1e-9) continue;
  const d = ((MID[0] - A[0]) * n[0] + (MID[1] - A[1]) * n[1] + (MID[2] - A[2]) * n[2]) / nl;
  if (Math.abs(d) < bestD) { bestD = Math.abs(d); best = { t, A, B, C, d, n: [n[0] / nl, n[1] / nl, n[2] / nl] }; }
}
console.log('nearest plane on main comp', bestD.toFixed(2), best.A, best.B, best.C, 'normal', best.n);
const cp = mesh.closestPoint(MID);
console.log('closestPoint (all comps)', cp.point, 'normal', cp.normal, 'dist', cp.dist);