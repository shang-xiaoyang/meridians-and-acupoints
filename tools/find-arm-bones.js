/* 从骨骼模型里找肱骨/尺骨/桡骨，输出包围盒中心，用于校准手臂轴线 */
const fs = require('fs');
const path = require('path');
const buf = fs.readFileSync(path.join(__dirname, '..', 'data', 'acu361', 'bone.glb'));
let off = 12, json = null, bin = null;
while (off < buf.length) {
  const l = buf.readUInt32LE(off), t = buf.readUInt32LE(off + 4);
  const d = buf.slice(off + 8, off + 8 + l);
  if (t === 0x4e4f534a) json = JSON.parse(d.toString('utf8'));
  if (t === 0x004e4942) bin = d;
  off += 8 + l + ((4 - (l % 4)) % 4);
}
const CT = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };

function centers(meshIndex) {
  const m = json.meshes[meshIndex];
  const out = [];
  m.primitives.forEach(prim => {
    const a = json.accessors[prim.attributes.POSITION];
    const bv = json.bufferViews[a.bufferView];
    const [Arr, sz] = CT[a.componentType];
    const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
    const stride = bv.byteStride || 12;
    const c = [0, 0, 0];
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < a.count; i++) {
      for (let k = 0; k < 3; k++) {
        const v = new Arr(bin.buffer, bin.byteOffset + start + i * stride + k * 4, 1)[0];
        c[k] += v;
        if (v < mn[k]) mn[k] = v;
        if (v > mx[k]) mx[k] = v;
      }
    }
    out.push({ center: c.map(v => Math.round(v / a.count)), min: mn.map(Math.round), max: mx.map(Math.round) });
  });
  return out;
}

const hits = [];
json.meshes.forEach((m, i) => {
  const n = (m.name || '') + ' ' + (json.nodes.find(nd => nd.mesh === i) || {}).name;
  if (/humerus|radius|ulna|clavicle|scapula/i.test(n)) {
    hits.push({ i, name: m.name, centers: centers(i), count: m.primitives.length });
  }
});
hits.forEach(h => console.log(h.i, h.name, JSON.stringify(h.centers), 'prims', h.count));

if (!hits.length) {
  console.log('no bone meshes matched; total meshes', json.meshes.length);
  console.log(json.meshes.slice(0, 40).map(m => m.name).join(' | '));
}