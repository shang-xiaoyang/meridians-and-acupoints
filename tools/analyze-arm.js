/* 分析皮肤网格的手臂区域：顶点分布、到手臂轴线的距离，用于设计骨骼权重 */
const fs = require('fs');
const path = require('path');
const file = process.argv[2] || path.join(__dirname, '..', 'data', 'acu361', 'skin.glb');
const buf = fs.readFileSync(file);

let off = 12;
let json = null;
let bin = null;
while (off < buf.length) {
  const len = buf.readUInt32LE(off);
  const type = buf.readUInt32LE(off + 4);
  const data = buf.slice(off + 8, off + 8 + len);
  if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8'));
  if (type === 0x004e4942) bin = data;
  off += 8 + len + ((4 - (len % 4)) % 4);
}

const CT = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function readAccessor(i) {
  const a = json.accessors[i];
  const bv = json.bufferViews[a.bufferView];
  const [Arr, sz] = CT[a.componentType];
  const comps = NC[a.type];
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const stride = bv.byteStride || comps * sz;
  const out = [];
  for (let k = 0; k < a.count; k++) {
    const row = [];
    for (let c = 0; c < comps; c++) {
      const o = start + k * stride + c * sz;
      row.push(new Arr(bin.buffer, bin.byteOffset + o, 1)[0]);
    }
    out.push(comps === 1 ? row[0] : row);
  }
  return out;
}

const mesh = json.meshes[0];
const prim = mesh.primitives[0];
const pos = readAccessor(prim.attributes.POSITION);
console.log('vertices', pos.length, 'attrs', Object.keys(prim.attributes), 'mode', prim.mode);

/* 左手：肩 → 肘 → 腕 → 指尖（来自穴位坐标） */
const S = [175, 1400, 0], E = [265, 1117, -30], W = [295, 860, 15], T = [284, 699, 90];
function distToSeg(p, a, b) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const l2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
  let t = (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / l2;
  t = Math.max(0, Math.min(1, t));
  const q = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
  return { d: Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), t };
}
function armDist(p) {
  const segs = [[S, E], [E, W], [W, T]];
  let best = { d: 1e9, seg: 0, t: 0 };
  segs.forEach(([a, b], i) => {
    const r = distToSeg(p, a, b);
    if (r.d < best.d) best = { d: r.d, seg: i, t: r.t };
  });
  return best;
}

const buckets = {};
[30, 40, 50, 60, 70, 80, 90, 100, 120].forEach(t => buckets[t] = 0);
let leftCount = 0;
let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
for (const p of pos) {
  if (p[0] <= 0) continue;
  const r = armDist(p);
  if (r.d < 120) {
    leftCount++;
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
    for (const t of Object.keys(buckets)) if (r.d < +t) buckets[t]++;
  }
}
console.log('left-ish vertices within 120mm of arm axis:', leftCount);
console.log('x range', minX.toFixed(0), maxX.toFixed(0), 'y range', minY.toFixed(0), maxY.toFixed(0));
console.log('distance buckets', buckets);

/* 肩部附近：距离轴线 100mm 内且 y>1300 的顶点，看是否会带上胸部 */
let chestRisk = 0;
for (const p of pos) {
  if (p[0] <= 0) continue;
  const r = armDist(p);
  if (r.d < 100 && p[1] > 1320 && p[0] < 150) chestRisk++;
}
console.log('near-shoulder chest-risk vertices (x<150, y>1320, d<100):', chestRisk);