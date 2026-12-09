/* 给静态人体 GLB 加一套“手臂骨骼 + 蒙皮权重”，输出可抬臂的 skinned GLB。
   坐标系与源文件一致（mm，+x 身体左侧，+y 向上，+z 向前）。
   只做肩关节外展所需的三段骨：上臂 / 前臂 / 手。 */
const fs = require('fs');
const path = require('path');

const SRC = process.argv[2] || path.join(__dirname, '..', 'data', 'acu361', 'skin.glb');
const OUT = process.argv[3] || path.join(__dirname, '..', 'data', 'acu361', 'skin-rigged.glb');

/* ---------------- GLB 读写 ---------------- */
function parseGlb(buf) {
  let off = 12, json = null, bin = null;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off);
    const type = buf.readUInt32LE(off + 4);
    const data = buf.slice(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8'));
    if (type === 0x004e4942) bin = data;
    off += 8 + len + ((4 - (len % 4)) % 4);
  }
  return { json, bin };
}

function buildGlb(json, bin) {
  let j = Buffer.from(JSON.stringify(json), 'utf8');
  j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
  bin = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4, 0)]);
  const total = 12 + 8 + j.length + 8 + bin.length;
  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(total, 8);
  const jh = Buffer.alloc(8);
  jh.writeUInt32LE(j.length, 0);
  jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8);
  bh.writeUInt32LE(bin.length, 0);
  bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, jh, j, bh, bin]);
}

const CT = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function accessorReader(json, bin) {
  return function read(i) {
    const a = json.accessors[i];
    const bv = json.bufferViews[a.bufferView];
    const [Arr, sz] = CT[a.componentType];
    const comps = NC[a.type];
    const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
    const stride = bv.byteStride || comps * sz;
    const out = new Array(a.count);
    for (let k = 0; k < a.count; k++) {
      if (comps === 1) {
        out[k] = new Arr(bin.buffer, bin.byteOffset + start + k * stride, 1)[0];
      } else {
        const row = new Array(comps);
        for (let c = 0; c < comps; c++) {
          row[c] = new Arr(bin.buffer, bin.byteOffset + start + k * stride + c * sz, 1)[0];
        }
        out[k] = row;
      }
    }
    return out;
  };
}

/* ---------------- 几何：手臂轴线 ---------------- */
/* 骨骼实测（bone.glb）：肱骨 145–249 / y1087–1405，桡尺骨 y856–1111 */
const S = [172, 1392, -20];     // 肩关节（肱骨头）——旋转支点
const E = [224, 1100, -28];     // 肘
const W = [270, 862, -5];       // 腕
const T = [282, 700, 60];       // 指尖方向

/* 手臂“中心线”用于判定手臂范围（比骨轴略偏外，避开胸壁） */
const AX_S = [200, 1390, -25];
const AX_E = [235, 1100, -25];
const AX_W = [272, 862, 0];
const AX_T = [285, 700, 60];
const SEG = [[AX_S, AX_E], [AX_E, AX_W], [AX_W, AX_T]];
const SEG_R = [46, 40, 50];     // 各段半径（mm）
const FADE = 18;                // 径向羽化

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.sqrt(dot(a, a));

function segInfo(p, a, b) {
  const ab = sub(b, a), ap = sub(p, a);
  const l2 = dot(ab, ab);
  let t = l2 ? dot(ap, ab) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const q = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
  return { d: len(sub(p, q)), t, segLen: Math.sqrt(l2) };
}

const smooth = x => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/* 返回 [rootW, upW, foreW, handW]，坐标已取绝对值侧 */
function armWeights(q) {
  let best = null;
  for (let i = 0; i < 3; i++) {
    const r = segInfo(q, SEG[i][0], SEG[i][1]);
    if (!best || r.d < best.d) best = { ...r, i };
  }

  /* 手臂判定：轴半径 65mm 内且不在躯干椭圆内；边缘平滑过渡，避免腋下被剪成薄片 */
  if (best.d > 72) return null;
  const torsoR = Math.sqrt((q[0] / 165) ** 2 + (q[2] / 105) ** 2);
  if (torsoR < 1.10) return null;

  const dS = Math.sqrt((q[0] - S[0]) ** 2 + (q[1] - S[1]) ** 2 + (q[2] - S[2]) ** 2);
  let w = smooth((dS - 12) / 50);
  if (w < 0.02) return null;

  let up = 0, fore = 0, hand = 0;
  if (best.i === 0) up = 1;
  else if (best.i === 1) fore = 1;
  else hand = 1;
  if (best.i === 1 && best.t > 0.85) {
    const k = smooth((best.t - 0.85) / 0.15) * 0.6;
    hand += k;
    fore -= k;
  }
  return { w, up, fore, hand };
}

/* ---------------- 主流程 ---------------- */
const parsed = parseGlb(fs.readFileSync(SRC));
const json = parsed.json;
let bin = parsed.bin;
const read = accessorReader(json, bin);

const mesh = json.meshes[0];
const prim = mesh.primitives[0];
if (prim.attributes.POSITION === undefined) throw new Error('no POSITION');
if (prim.attributes.JOINTS_0 !== undefined) throw new Error('已经带蒙皮，跳过');

const pos = read(prim.attributes.POSITION);
const n = pos.length;

/* 关节顺序：root, L_up, L_fore, L_hand, R_up, R_fore, R_hand */
const jointHeads = [
  [0, 0, 0], S, E, W,
  [-S[0], S[1], S[2]], [-E[0], E[1], E[2]], [-W[0], W[1], W[2]]
];

const joints = new Uint8Array(n * 4);
const weights = new Float32Array(n * 4);
let armVerts = 0;
let maxLeak = 0;

for (let v = 0; v < n; v++) {
  const p = pos[v];
  const side = p[0] >= 0 ? 0 : 1;      // 0=左(x>0), 1=右
  const q = [Math.abs(p[0]), p[1], p[2]];
  const aw = armWeights(q);
  // 关节顺序：root0, L_up1, L_fore2, L_hand3, R_up4, R_fore5, R_hand6
  const idxForSide = side === 0 ? [0, 1, 2, 3] : [0, 4, 5, 6];

  let idx = [0, 0, 0, 0];
  let wts = [1, 0, 0, 0];

  if (aw) {
    idx = idxForSide.slice();
    const sum = aw.up + aw.fore + aw.hand;
    const up = aw.w * (aw.up / sum), fore = aw.w * (aw.fore / sum), hand = aw.w * (aw.hand / sum);
    wts = [1 - aw.w, up, fore, hand];
    armVerts++;
    if (p[0] >= 0 && p[0] < 130 && aw.w > 0.5) maxLeak++;
  }

  for (let k = 0; k < 4; k++) {
    joints[v * 4 + k] = idx[k];
    weights[v * 4 + k] = wts[k];
  }
}

console.log(`vertices ${n}, arm-weighted ${armVerts}, chest-leak>0.5 ${maxLeak}`);

/* ---------------- 追加 bufferView / accessor ---------------- */
function appendBuffer(data, target) {
  const pad = (4 - (bin.length % 4)) % 4;
  if (pad) bin = Buffer.concat([bin, Buffer.alloc(pad, 0)]);
  const offset = bin.length;
  bin = Buffer.concat([bin, data]);
  const bv = { buffer: 0, byteOffset: offset, byteLength: data.length };
  if (target) bv.target = target;
  json.bufferViews.push(bv);
  return json.bufferViews.length - 1;
}

const bvJ = appendBuffer(Buffer.from(joints.buffer));
const bvW = appendBuffer(Buffer.from(weights.buffer));

json.accessors.push({ bufferView: bvJ, componentType: 5121, count: n, type: 'VEC4' });
const accJ = json.accessors.length - 1;
json.accessors.push({ bufferView: bvW, componentType: 5126, count: n, type: 'VEC4' });
const accW = json.accessors.length - 1;

prim.attributes.JOINTS_0 = accJ;
prim.attributes.WEIGHTS_0 = accW;

/* ---------------- 骨骼节点 ---------------- */
const mat4InvTrans = h => [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  -h[0], -h[1], -h[2], 1
];

const ibm = [];
jointHeads.forEach(h => ibm.push(...mat4InvTrans(h)));
const ibmBuf = Buffer.from(new Float32Array(ibm).buffer);
const bvI = appendBuffer(ibmBuf);
json.accessors.push({ bufferView: bvI, componentType: 5126, count: jointHeads.length, type: 'MAT4' });
const accI = json.accessors.length - 1;

const nodes = json.nodes;
const meshNodeIndex = json.scenes[0].nodes[0];

// 先算节点索引
const idxRig = nodes.length;
nodes.push({ name: 'Rig', children: [] });
const idxRoot = nodes.length;
nodes.push({ name: 'root', translation: [0, 0, 0], children: [] });
const idxLUp = nodes.length;
nodes.push({ name: 'L_upperarm', translation: S.slice(), children: [] });
const idxLFore = nodes.length;
nodes.push({ name: 'L_forearm', translation: sub(E, S), children: [] });
const idxLHand = nodes.length;
nodes.push({ name: 'L_hand', translation: sub(W, E), children: [] });
const idxRUp = nodes.length;
nodes.push({ name: 'R_upperarm', translation: [-S[0], S[1], S[2]], children: [] });
const idxRFore = nodes.length;
nodes.push({ name: 'R_forearm', translation: [-E[0] + S[0], E[1] - S[1], E[2] - S[2]], children: [] });
const idxRHand = nodes.length;
nodes.push({ name: 'R_hand', translation: [-W[0] + E[0], W[1] - E[1], W[2] - E[2]], children: [] });

nodes[idxRig].children = [idxRoot];
nodes[idxRoot].children = [idxLUp, idxRUp];
nodes[idxLUp].children = [idxLFore];
nodes[idxLFore].children = [idxLHand];
nodes[idxRUp].children = [idxRFore];
nodes[idxRFore].children = [idxRHand];

const skin = {
  joints: [idxRoot, idxLUp, idxLFore, idxLHand, idxRUp, idxRFore, idxRHand],
  skeleton: idxRoot,
  inverseBindMatrices: accI
};
json.skins = json.skins || [];
json.skins.push(skin);
nodes[meshNodeIndex].skin = json.skins.length - 1;

json.scenes[0].nodes = [meshNodeIndex, idxRig];

json.buffers[0].byteLength = bin.length;

const out = buildGlb(json, bin);
fs.writeFileSync(OUT, out);
console.log('written', OUT, (out.length / 1048576).toFixed(2) + ' MB');
console.log('nodes', json.nodes.length, 'skins', json.skins.length, 'joints', skin.joints.length);