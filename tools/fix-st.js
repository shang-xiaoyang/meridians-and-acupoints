'use strict';
/* 修正足阳明胃经：
   1) 小腿：ST39 下巨虚 → ST40 丰隆 → ST41 解溪 并入主线，去掉 ST38→ST40 支线；
   2) 面部：ST4 地仓 → CV24 承浆 → ST5 大迎，补上“环唇、下交承浆”的走向。 */
const fs = require('fs');
const path = require('path');
const { buildMesh, surfacePath, dist } = require('./geo-path');

const root = path.join(__dirname, '..');
const DO_WRITE = process.argv.includes('--write');

const pts = JSON.parse(fs.readFileSync(path.join(root, 'data/acu361/points.json'), 'utf8')).points;
const doc = JSON.parse(fs.readFileSync(path.join(root, 'data/acu361/meridians.json'), 'utf8'));
const byId = new Map(pts.map(p => [p.id, p]));
const mesh = buildMesh(path.join(root, 'data/acu361/skin.glb'));

function P(id) { return byId.get(id).pos; }
function copy(p) { return p.map(v => v); }

function buildPath(anchors, label) {
  const pathObj = surfacePath(mesh, anchors, { step: 4, lift: 1.2 });
  let L = 0;
  for (let i = 1; i < pathObj.points.length; i++) L += dist(pathObj.points[i - 1], pathObj.points[i]);
  console.log(label, 'samples', pathObj.points.length, 'length', L.toFixed(1));
  return pathObj.points;
}

function replaceInterior(oldPts, a, b, newPts) {
  // 保留 oldPts[a]..oldPts[b] 两端，用 newPts 的内部点替换中间
  const mid = newPts.slice(1, -1);
  return oldPts.slice(0, a + 1).concat(mid, oldPts.slice(b));
}

function applySide(side) {
  const lines = doc.meridians.ST.lines[side];
  const face = lines[0];
  const leg = lines[3];

  /* --- 面部：ST4 → CV24 → ST5 --- */
  const aF = face.codes.indexOf('ST4');
  const bF = face.codes.indexOf('ST5');
  if (aF < 0 || bF < 0) throw new Error('face codes missing');
  const k4 = face.knots[aF], k5 = face.knots[bF];
  const facePath = buildPath([P('ST4_' + side), P('CV24_M'), P('ST5_' + side)], `face ${side}`);
  // 端点继承原采样，保证与前后段无缝
  facePath[0] = copy(face.points[k4]);
  facePath[facePath.length - 1] = copy(face.points[k5]);
  const cvIdx = Math.min(...facePath.map((p, i) => [i, dist(p, P('CV24_M'))]).filter(x => x[1] < 4).map(x => x[0]));
  if (!isFinite(cvIdx)) throw new Error('CV24 knot not found in new face path');
  const newFacePts = replaceInterior(face.points, k4, k5, facePath);
  const deltaF = newFacePts.length - face.points.length;
  face.points = newFacePts;
  face.codes.splice(aF + 1, 0, 'CV24');
  face.knots = face.knots.map((k, i) => i > aF ? k + deltaF : k);
  face.knots.splice(aF + 1, 0, k4 + facePath.findIndex((p, i) => i > 0 && dist(p, facePath[cvIdx]) < 1e-9));
  // 上面 findIndex 对 CV24 的实际位置：直接取 cvIdx
  face.knots[aF + 1] = k4 + cvIdx;
  face.via = Array.from(new Set([...(face.via || []), 'CV24']));

  /* --- 小腿：ST39 → ST40 → ST41 --- */
  const aL = leg.codes.indexOf('ST39');
  const bL = leg.codes.indexOf('ST41');
  if (aL < 0 || bL < 0) throw new Error('leg codes missing');
  const l39 = leg.knots[aL], l41 = leg.knots[bL];
  const legPath = buildPath([P('ST39_' + side), P('ST40_' + side), P('ST41_' + side)], `leg ${side}`);
  legPath[0] = copy(leg.points[l39]);
  legPath[legPath.length - 1] = copy(leg.points[l41]);
  let st40Idx = -1, st40Best = 1e9;
  legPath.forEach((p, i) => { const d = dist(p, P('ST40_' + side)); if (d < st40Best) { st40Best = d; st40Idx = i; } });
  if (st40Best > 4) throw new Error('ST40 knot too far: ' + st40Best);
  const newLegPts = replaceInterior(leg.points, l39, l41, legPath);
  const deltaL = newLegPts.length - leg.points.length;
  leg.points = newLegPts;
  leg.codes.splice(aL + 1, 0, 'ST40');
  leg.knots = leg.knots.map((k, i) => i > aL ? k + deltaL : k);
  leg.knots.splice(aL + 1, 0, l39 + st40Idx);

  /* --- 去掉丰隆支线 --- */
  const stub = lines.findIndex(l => l.id === 'fenglong');
  if (stub >= 0) lines.splice(stub, 1);

  console.log(`${side}: face knots`, face.codes.map((c, i) => c + '@' + face.knots[i]).join(' '));
  console.log(`${side}: leg knots `, leg.codes.map((c, i) => c + '@' + leg.knots[i]).join(' '));
}

applySide('L');
applySide('R');

doc.description = doc.description + ' 本项目修正：胃经小腿段改为 ST39→ST40→ST41 主线（去掉 ST38→ST40 支线）；面部 ST4→CV24→ST5 补“环唇下交承浆”。';

const outTmp = path.join(__dirname, '_st_patched.json');
fs.writeFileSync(outTmp, JSON.stringify(doc));
console.log('wrote', outTmp);
if (DO_WRITE) {
  fs.writeFileSync(path.join(root, 'data/acu361/meridians.json'), JSON.stringify(doc));
  console.log('overwrote data/acu361/meridians.json');
}