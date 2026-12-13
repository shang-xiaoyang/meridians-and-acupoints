'use strict';
/* 从 data/acu361/skin.glb 渲染真实足底（透明 PNG）。
   用法：node tools/render-foot-sole.js
   输出：assets/reflex/foot-L.png（左足，微右足镜像使用）

   投影：相机在足底下方朝上看，图像上方 = +z（足趾方向），
   图像右方 = +x。模型 +x 为受试者左侧（由 organ.glb 肝/脾位置确认），
   因此 +x 足 = 左足，大趾落在图像左侧，与分区图的「左足」一致。 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..');
const GLB = path.join(ROOT, 'data/acu361/skin.glb');
const OUT = path.join(ROOT, 'assets/reflex');
const W = 540, H = 1140;      // 最终尺寸，比例约 1:2.11（足宽 107 / 长 255），2x/3x 屏也够清晰
const SS = 2;
const RW = W * SS, RH = H * SS;
const Y_MAX = 95;             // 只取足部 + 踝下缘，再往上会被足底挡住，不需要
const SKIN = [234, 180, 163];

function parseGLB(file) {
  const b = fs.readFileSync(file);
  let off = 12, json = null, bin = null;
  while (off < b.length) {
    const len = b.readUInt32LE(off);
    const type = b.toString('ascii', off + 4, off + 8);
    if (type === 'JSON') json = JSON.parse(b.toString('utf8', off + 8, off + 8 + len));
    else if (type.startsWith('BIN')) bin = b.subarray(off + 8, off + 8 + len);
    off += 8 + len + ((4 - (len % 4)) % 4);
  }
  return { json, bin };
}

const { json, bin } = parseGLB(GLB);
const prim = json.meshes[0].primitives[0];
const acc = json.accessors, bvs = json.bufferViews;

function floats(accIdx, comps) {
  const a = acc[accIdx], v = bvs[a.bufferView];
  const o = (v.byteOffset || 0) + (a.byteOffset || 0);
  const out = new Float32Array(a.count * comps);
  for (let i = 0; i < out.length; i++) out[i] = bin.readFloatLE(o + i * 4);
  return out;
}
function indices(accIdx) {
  const a = acc[accIdx], v = bvs[a.bufferView];
  const o = (v.byteOffset || 0) + (a.byteOffset || 0);
  if (a.componentType === 5125) return new Uint32Array(bin.buffer, bin.byteOffset + o, a.count);
  if (a.componentType === 5123) return new Uint16Array(bin.buffer, bin.byteOffset + o, a.count);
  throw new Error('bad index type');
}

const P = floats(prim.attributes.POSITION, 3);
const I = indices(prim.indices);

/* 重新计算平滑法线：skin.glb 的法线是分面法线，Gouraud 后仍能看到
   三角面块；按面积加权平均顶点法线可以把足底抹平。
   同名位置的重复顶点（UV/拼接缝）按位置合并，避免足弓处出现接缝。 */
const keyOf = i => Math.round(P[i * 3] * 100) + ',' + Math.round(P[i * 3 + 1] * 100) + ',' + Math.round(P[i * 3 + 2] * 100);
const accN = new Map();
for (let t = 0; t < I.length; t += 3) {
  const a = I[t], b = I[t + 1], c = I[t + 2];
  const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
  const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  [a, b, c].forEach(i => {
    const k = keyOf(i);
    let n = accN.get(k);
    if (!n) { n = [0, 0, 0]; accN.set(k, n); }
    n[0] += nx; n[1] += ny; n[2] += nz;
  });
}
const N = new Float32Array(P.length);
for (let i = 0; i < P.length / 3; i++) {
  const n = accN.get(keyOf(i)) || [0, 1, 0];
  const l = Math.hypot(n[0], n[1], n[2]) || 1;
  N[i * 3] = n[0] / l; N[i * 3 + 1] = n[1] / l; N[i * 3 + 2] = n[2] / l;
}

/* 只保留左足（x>0）且低于踝部的三角形 */
const keep = new Uint8Array(P.length / 3);
for (let i = 0; i < keep.length; i++) keep[i] = P[i * 3] > 0 && P[i * 3 + 1] < Y_MAX ? 1 : 0;

let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
for (let i = 0; i < keep.length; i++) {
  if (!keep[i]) continue;
  const x = P[i * 3], z = P[i * 3 + 2];
  if (x < minX) minX = x; if (x > maxX) maxX = x;
  if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
}
const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
const scale = Math.min(RW * 0.94 / (maxX - minX), RH * 0.94 / (maxZ - minZ));

/* 投影：图像右 = +x，图像上 = +z，depth = -y（离相机越近越大） */
function project(i) {
  const x = P[i * 3] - cx, z = P[i * 3 + 2] - cz, y = P[i * 3 + 1];
  return {
    sx: RW / 2 + x * scale,
    sy: RH / 2 - z * scale,
    depth: -y,
    y
  };
}

const img = Buffer.alloc(RW * RH * 4, 0);
const zbuf = new Float32Array(RW * RH).fill(-1e9);

const L1 = norm([-0.38, -0.86, 0.34]);
const L2 = norm([0.55, -0.62, -0.56]);
function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
}
function shade(nx, ny, nz, y) {
  if (!N) return 0.85;
  const d1 = Math.max(0, nx * L1[0] + ny * L1[1] + nz * L1[2]);
  const d2 = Math.max(0, nx * L2[0] + ny * L2[1] + nz * L2[2]);
  // 足弓离相机较远（y 大），压暗，形成自然足弓阴影
  const arch = 1 - 0.38 * Math.min(1, Math.max(0, y / 58));
  return Math.min(1.12, 0.34 + 0.64 * d1 + 0.14 * d2) * arch;
}

let tris = 0;
for (let t = 0; t < I.length; t += 3) {
  const a = I[t], b = I[t + 1], c = I[t + 2];
  if (!keep[a] || !keep[b] || !keep[c]) continue;
  tris++;

  const pa = project(a), pb = project(b), pc = project(c);
  const minPX = Math.max(0, Math.floor(Math.min(pa.sx, pb.sx, pc.sx)));
  const maxPX = Math.min(RW - 1, Math.ceil(Math.max(pa.sx, pb.sx, pc.sx)));
  const minPY = Math.max(0, Math.floor(Math.min(pa.sy, pb.sy, pc.sy)));
  const maxPY = Math.min(RH - 1, Math.ceil(Math.max(pa.sy, pb.sy, pc.sy)));
  const area = (pb.sx - pa.sx) * (pc.sy - pa.sy) - (pc.sx - pa.sx) * (pb.sy - pa.sy);
  if (Math.abs(area) < 1e-9) continue;

  const sa = shade(N[a * 3], N[a * 3 + 1], N[a * 3 + 2], pa.y);
  const sb = shade(N[b * 3], N[b * 3 + 1], N[b * 3 + 2], pb.y);
  const sc = shade(N[c * 3], N[c * 3 + 1], N[c * 3 + 2], pc.y);

  for (let py = minPY; py <= maxPY; py++) for (let px = minPX; px <= maxPX; px++) {
    const w0 = ((pb.sx - pa.sx) * (py - pa.sy) - (px - pa.sx) * (pb.sy - pa.sy)) / area;
    const w1 = ((px - pa.sx) * (pc.sy - pa.sy) - (pc.sx - pa.sx) * (py - pa.sy)) / area;
    const w2 = 1 - w0 - w1;
    if (w0 < 0 || w1 < 0 || w2 < 0) continue;
    const z = w2 * pa.depth + w1 * pb.depth + w0 * pc.depth;
    const zi = py * RW + px;
    if (z <= zbuf[zi]) continue;
    zbuf[zi] = z;
    const s = w2 * sa + w1 * sb + w0 * sc;
    img[zi * 4] = Math.min(255, Math.round(SKIN[0] * s));
    img[zi * 4 + 1] = Math.min(255, Math.round(SKIN[1] * s));
    img[zi * 4 + 2] = Math.min(255, Math.round(SKIN[2] * s));
    img[zi * 4 + 3] = 255;
  }
}

/* 2x 超采样降采样（预乘 alpha） */
const out = Buffer.alloc(W * H * 4, 0);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  let r = 0, g = 0, b = 0, a = 0;
  for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) {
    const si = ((y * SS + dy) * RW + (x * SS + dx)) * 4;
    const al = img[si + 3] / 255;
    r += img[si] * al; g += img[si + 1] * al; b += img[si + 2] * al; a += al;
  }
  const oi = (y * W + x) * 4;
  if (a > 0) {
    out[oi] = Math.round(r / a);
    out[oi + 1] = Math.round(g / a);
    out[oi + 2] = Math.round(b / a);
    out[oi + 3] = Math.round(a / (SS * SS) * 255);
  }
}

function encodePNG(w, h, rgba) {
  function chunk(type, data) {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const t = Buffer.from(type, 'ascii');
    const crcTable = [];
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
    let crc = 0xffffffff;
    const all = Buffer.concat([t, data]);
    for (let i = 0; i < all.length; i++) crc = crcTable[(crc ^ all[i]) & 0xff] ^ (crc >>> 8);
    crc = (crc ^ 0xffffffff) >>> 0;
    const cb = Buffer.alloc(4); cb.writeUInt32BE(crc);
    return Buffer.concat([len, t, data, cb]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'foot-L.png'), encodePNG(W, H, out));
console.log('foot-L.png', W + 'x' + H, 'tris', tris, 'bounds x', minX.toFixed(0), maxX.toFixed(0), 'z', minZ.toFixed(0), maxZ.toFixed(0), 'scale', scale.toFixed(2));