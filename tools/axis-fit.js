/* 用 x>185 的皮肤顶点估计手臂截面中心（排除躯干） */
const fs = require('fs');
const path = require('path');
const buf = fs.readFileSync(path.join(__dirname, '..', 'data', 'acu361', 'skin.glb'));
let off = 12, json = null, bin = null;
while (off < buf.length) {
  const l = buf.readUInt32LE(off), t = buf.readUInt32LE(off + 4);
  const d = buf.slice(off + 8, off + 8 + l);
  if (t === 0x4e4f534a) json = JSON.parse(d.toString('utf8'));
  if (t === 0x004e4942) bin = d;
  off += 8 + l + ((4 - (l % 4)) % 4);
}
const a = json.accessors[json.meshes[0].primitives[0].attributes.POSITION];
const bv = json.bufferViews[a.bufferView];
const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
const P = new Float32Array(bin.buffer, bin.byteOffset + start, a.count * 3);
const med = arr => { arr.sort((p, q) => p - q); return arr.length ? arr[Math.floor(arr.length / 2)] : NaN; };

console.log('y     n   xMed  zMed   xMin xMax  zMin zMax');
[1400, 1370, 1340, 1310, 1280, 1250, 1220, 1190, 1160, 1130, 1100, 1070, 1040, 1010, 980, 950, 920, 890, 860, 830, 800, 770, 740, 710].forEach(y => {
  const xs = [], zs = [];
  for (let i = 0; i < a.count; i++) {
    const x = P[i * 3], yy = P[i * 3 + 1], z = P[i * 3 + 2];
    if (Math.abs(yy - y) < 5 && x > 185) { xs.push(x); zs.push(z); }
  }
  if (!xs.length) { console.log(y, 'none'); return; }
  console.log(y, String(xs.length).padStart(4), med(xs).toFixed(0), med(zs).toFixed(0),
    Math.min(...xs).toFixed(0), Math.max(...xs).toFixed(0),
    Math.min(...zs).toFixed(0), Math.max(...zs).toFixed(0));
});