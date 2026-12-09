/* 按高度切片测量手臂截面的 x/z 范围，用来校准手臂轴线 */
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

const q = (arr, f) => arr[Math.floor((arr.length - 1) * f)];
const bands = [1430, 1400, 1350, 1300, 1250, 1200, 1150, 1100, 1050, 1000, 950, 900, 850, 800, 750, 700, 650];
console.log('y     n      x2%  x50%  x98%     z2%  z50%  z98%');
bands.forEach(y => {
  const xs = [], zs = [];
  for (let i = 0; i < a.count; i++) {
    const x = P[i * 3], yy = P[i * 3 + 1], z = P[i * 3 + 2];
    if (Math.abs(yy - y) < 6 && x > 170 && z > -170 && z < 170) { xs.push(x); zs.push(z); }
  }
  if (!xs.length) { console.log(y, 'none'); return; }
  xs.sort((p, r) => p - r); zs.sort((p, r) => p - r);
  console.log(y, String(xs.length).padStart(5),
    q(xs, 0.02).toFixed(0).padStart(5), q(xs, 0.5).toFixed(0).padStart(5), q(xs, 0.98).toFixed(0).padStart(5),
    q(zs, 0.02).toFixed(0).padStart(6), q(zs, 0.5).toFixed(0).padStart(5), q(zs, 0.98).toFixed(0).padStart(5));
});