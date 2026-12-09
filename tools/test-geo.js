'use strict';
const fs = require('fs');
const path = require('path');
const { buildMesh, surfacePath, dist, len } = require('./geo-path');

const root = path.join(__dirname, '..');
const pts = JSON.parse(fs.readFileSync(path.join(root, 'data/acu361/points.json'), 'utf8')).points;
const byId = new Map(pts.map(p => [p.id, p]));
const mesh = buildMesh(path.join(root, 'data/acu361/skin.glb'));

function P(id) { return byId.get(id).pos; }
function mirror(p) { return [-p[0], p[1], p[2]]; }

function stats(name, points) {
  let L = 0, maxSeg = 0;
  for (let i = 1; i < points.length; i++) { const d = dist(points[i - 1], points[i]); L += d; if (d > maxSeg) maxSeg = d; }
  const d0 = dist(points[0], points[points.length - 1]);
  console.log(name, 'samples', points.length, 'length', L.toFixed(1), 'chord', d0.toFixed(1), 'maxSeg', maxSeg.toFixed(1));
}

console.time('leg-L');
const legL = surfacePath(mesh, [P('ST39_L'), P('ST40_L'), P('ST41_L')], { step: 4, lift: 1.2 });
console.timeEnd('leg-L');
stats('leg L ST39-40-41', legL.points);

console.time('face-L');
const faceL = surfacePath(mesh, [P('ST4_L'), P('GV26_M'), P('CV24_M'), P('ST5_L')], { step: 4, lift: 1.2 });
console.timeEnd('face-L');
stats('face L ST4-GV26-CV24-ST5', faceL.points);

fs.writeFileSync(path.join(__dirname, '_test_paths.json'), JSON.stringify({ legL: legL.points, faceL: faceL.points }));
console.log('saved');