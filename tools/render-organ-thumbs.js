'use strict';
/* 从 data/acu361/organ.glb 渲染器官缩略图（透明 PNG），供足底反射区图使用。
   用法：node tools/render-organ-thumbs.js
   输出：assets/reflex/<id>.png
   说明：organ.glb 的节点没有变换，网格坐标就是人体世界坐标（mm）。 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..');
const GLB = path.join(ROOT, 'data/acu361/organ.glb');
const OUT = path.join(ROOT, 'assets/reflex');
const SIZE = 320;          // 最终尺寸
const SS = 2;              // 超采样倍数
const W = SIZE * SS, H = SIZE * SS;

const GROUPS = {
  heart: {
    color: [190, 54, 54],
    nodes: [
      'Right atrium', 'Right ventricle', 'Left atrium', 'Left ventricle',
      'Inferior papillary muscle of right ventricle', 'Anterior papillary muscle of right ventricle',
      'Septal papillary muscle of right ventricle', 'Inferior papillary muscle of left ventricle',
      'Inferior leaflet of right atrioventricular valve', 'Septal leaflet of right atrioventricular valve',
      'Posterior leaflet of left atrioventricular valve',
      'Left coronary leaflet', 'Non-coronary leaflet', 'Right coronary leaflet',
      'Anterior semilunar leaflet of pulmonary valve',
      'Left semilunar leaflet of pulmonary valve', 'Right semilunar leaflet of pulmonary valve'
    ]
  },
  lung: {
    color: [214, 128, 128],
    nodes: [
      'Superior lobe of right lung', 'Middle lobe of right lung', 'Inferior lobe of right lung',
      'Superior lobe of left lung', 'Inferior lobe of left lung',
      'Trachea', 'Right main bronchus', 'Left main bronchus'
    ]
  },
  liver: { color: [128, 62, 40], nodes: ['Liver'] },
  gallbladder: { color: [104, 132, 48], nodes: ['Gallbladder'] },
  spleen: { color: [126, 66, 78], nodes: ['Spleen'] },
  stomach: { color: [198, 126, 96], nodes: ['Stomach'] },
  pancreas: { color: [210, 158, 88], nodes: ['Pancreas'] },
  smallint: { color: [204, 122, 104], nodes: ['Duodenum', 'Jejunum'] },
  largeint: {
    color: [176, 88, 62],
    nodes: ['Ascending colon', 'Transverse colon', 'Descending colon', 'Sigmoid colon']
  },
  kidney: { color: [132, 64, 52], nodes: ['Kidney.l', 'Kidney.r'] },
  kidney1: { color: [132, 64, 52], nodes: ['Kidney.l'] },
  bladder: { color: [206, 172, 132], nodes: ['Urinary bladder'] },
  thyroid: { color: [176, 82, 62], nodes: ['Thyroid gland'] },
  parathyroid: {
    color: [198, 138, 84],
    nodes: ['Inferior parathyroid gland.r', 'Superior parathyroid gland.r',
      'Inferior parathyroid gland.l', 'Superior parathyroid gland.l']
  },
  adrenal: { color: [196, 150, 70], nodes: ['Suprarenal gland.l', 'Suprarenal gland.r'] },
  pituitary: { color: [170, 108, 124], nodes: ['Adenohypophysis', 'Neurohypophysis'] }
};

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
const NODES = new Map(json.nodes.map(n => [n.name, n]));

function accessorFloats(accIdx) {
  const acc = json.accessors[accIdx];
  const bv = json.bufferViews[acc.bufferView];
  const off = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const n = acc.count * (acc.type === 'VEC3' ? 3 : 1);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = bin.readFloatLE(off + i * 4);
  return out;
}

function accessorIndices(accIdx) {
  const acc = json.accessors[accIdx];
  const bv = json.bufferViews[acc.bufferView];
  const off = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const n = acc.count;
  if (acc.componentType === 5125) return new Uint32Array(bin.buffer, bin.byteOffset + off, n);
  if (acc.componentType === 5123) return new Uint16Array(bin.buffer, bin.byteOffset + off, n);
  throw new Error('unsupported index type ' + acc.componentType);
}

function collect(group) {
  const pos = [], nrm = [], idx = [];
  let base = 0;
  for (const name of group.nodes) {
    const node = NODES.get(name);
    if (!node || node.mesh == null) {
      console.warn('  missing node:', name);
      continue;
    }
    const prims = json.meshes[node.mesh].primitives;
    for (const p of prims) {
      const P = accessorFloats(p.attributes.POSITION);
      const N = p.attributes.NORMAL != null ? accessorFloats(p.attributes.NORMAL) : null;
      const I = accessorIndices(p.indices);
      for (let i = 0; i < P.length; i++) pos.push(P[i]);
      if (N) for (let i = 0; i < N.length; i++) nrm.push(N[i]);
      else for (let i = 0; i < P.length / 3; i++) nrm.push(0, 1, 0);
      for (let i = 0; i < I.length; i++) idx.push(base + I[i]);
      base += P.length / 3;
    }
  }
  return { pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), idx: Uint32Array.from(idx) };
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
  const idat = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function render(group, color) {
  const { pos, nrm, idx } = collect(group);
  const nv = pos.length / 3;
  if (!nv || !idx.length) throw new Error('no triangles');

  // bbox
  let minx = Infinity, miny = Infinity, minz = Infinity, maxx = -Infinity, maxy = -Infinity, maxz = -Infinity;
  for (let i = 0; i < nv; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (x < minx) minx = x; if (x > maxx) maxx = x;
    if (y < miny) miny = y; if (y > maxy) maxy = y;
    if (z < minz) minz = z; if (z > maxz) maxz = z;
  }
  const cx = (minx + maxx) / 2, cy = (miny + maxy) / 2, cz = (minz + maxz) / 2;

  // 3/4 front view
  const d = [0.48, 0.2, 0.85];
  const dl = Math.hypot(...d);
  const D = [d[0] / dl, d[1] / dl, d[2] / dl];
  const up = [0, 1, 0];
  const right = [D[1] * up[2] - D[2] * up[1], D[2] * up[0] - D[0] * up[2], D[0] * up[1] - D[1] * up[0]];
  const rl = Math.hypot(...right);
  const R = [right[0] / rl, right[1] / rl, right[2] / rl];
  const U = [R[1] * D[2] - R[2] * D[1], R[2] * D[0] - R[0] * D[2], R[0] * D[1] - R[1] * D[0]];
  const F = [-D[0], -D[1], -D[2]]; // from camera toward object

  // projected extents for orthographic fit
  let ex = 0, ey = 0;
  for (let i = 0; i < nv; i++) {
    const x = pos[i * 3] - cx, y = pos[i * 3 + 1] - cy, z = pos[i * 3 + 2] - cz;
    const px = x * R[0] + y * R[1] + z * R[2];
    const py = x * U[0] + y * U[1] + z * U[2];
    if (Math.abs(px) > ex) ex = Math.abs(px);
    if (Math.abs(py) > ey) ey = Math.abs(py);
  }
  const scale = Math.min(W * 0.42 / (ex || 1), H * 0.42 / (ey || 1));

  const img = Buffer.alloc(W * H * 4, 0); // RGBA transparent
  const zbuf = new Float32Array(W * H).fill(-1e9);

  // lights
  const L1 = [0.35, 0.55, 0.76], l1 = Math.hypot(...L1);
  const L2 = [-0.55, 0.18, 0.42], l2 = Math.hypot(...L2);
  const L = [L1[0] / l1, L1[1] / l1, L1[2] / l1];
  const Lb = [L2[0] / l2, L2[1] / l2, L2[2] / l2];

  function shade(nx, ny, nz) {
    const d1 = Math.abs(nx * L[0] + ny * L[1] + nz * L[2]);
    const d2 = Math.abs(nx * Lb[0] + ny * Lb[1] + nz * Lb[2]);
    return 0.30 + 0.58 * d1 + 0.16 * d2;
  }

  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
    const bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
    const cx3 = pos[c * 3], cy3 = pos[c * 3 + 1], cz3 = pos[c * 3 + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const wx = cx3 - ax, wy = cy3 - ay, wz = cz3 - az;
    let fnx = uy * wz - uz * wy, fny = uz * wx - ux * wz, fnz = ux * wy - uy * wx;
    const fl = Math.hypot(fnx, fny, fnz);
    if (fl < 1e-9) continue;
    fnx /= fl; fny /= fl; fnz /= fl;
    // face forward? keep both sides; shade uses abs
    const proj = i => {
      const x = pos[i * 3] - cx, y = pos[i * 3 + 1] - cy, z = pos[i * 3 + 2] - cz;
      return {
        sx: W / 2 + (x * R[0] + y * R[1] + z * R[2]) * scale,
        sy: H / 2 - (x * U[0] + y * U[1] + z * U[2]) * scale,
        depth: x * F[0] + y * F[1] + z * F[2]
      };
    };
    const pa = proj(a), pb = proj(b), pc = proj(c);
    const shadeA = shade(nrm[a * 3], nrm[a * 3 + 1], nrm[a * 3 + 2]);
    const shadeB = shade(nrm[b * 3], nrm[b * 3 + 1], nrm[b * 3 + 2]);
    const shadeC = shade(nrm[c * 3], nrm[c * 3 + 1], nrm[c * 3 + 2]);

    const minX = Math.max(0, Math.floor(Math.min(pa.sx, pb.sx, pc.sx)));
    const maxX = Math.min(W - 1, Math.ceil(Math.max(pa.sx, pb.sx, pc.sx)));
    const minY = Math.max(0, Math.floor(Math.min(pa.sy, pb.sy, pc.sy)));
    const maxY = Math.min(H - 1, Math.ceil(Math.max(pa.sy, pb.sy, pc.sy)));
    const area = (pb.sx - pa.sx) * (pc.sy - pa.sy) - (pc.sx - pa.sx) * (pb.sy - pa.sy);
    if (Math.abs(area) < 1e-9) continue;

    for (let py = minY; py <= maxY; py++) for (let px = minX; px <= maxX; px++) {
      const w0 = ((pb.sx - pa.sx) * (py - pa.sy) - (px - pa.sx) * (pb.sy - pa.sy)) / area;
      const w1 = ((px - pa.sx) * (pc.sy - pa.sy) - (pc.sx - pa.sx) * (py - pa.sy)) / area;
      const w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w2 * pa.depth + w1 * pb.depth + w0 * pc.depth;
      const zi = py * W + px;
      if (z <= zbuf[zi]) continue;
      zbuf[zi] = z;
      const s = w2 * shadeA + w1 * shadeB + w0 * shadeC;
      img[zi * 4] = Math.min(255, Math.round(color[0] * s));
      img[zi * 4 + 1] = Math.min(255, Math.round(color[1] * s));
      img[zi * 4 + 2] = Math.min(255, Math.round(color[2] * s));
      img[zi * 4 + 3] = 255;
    }
  }

  // downsample RGBA (premultiplied)
  const outW = SIZE, outH = SIZE;
  const out = Buffer.alloc(outW * outH * 4, 0);
  for (let y = 0; y < outH; y++) for (let x = 0; x < outW; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) {
      const si = ((y * SS + dy) * W + (x * SS + dx)) * 4;
      const al = img[si + 3] / 255;
      r += img[si] * al; g += img[si + 1] * al; b += img[si + 2] * al; a += al;
    }
    const n = SS * SS;
    const oi = (y * outW + x) * 4;
    if (a > 0) {
      out[oi] = Math.round(r / a);
      out[oi + 1] = Math.round(g / a);
      out[oi + 2] = Math.round(b / a);
      out[oi + 3] = Math.round(a / n * 255);
    }
  }
  return { png: encodePNG(outW, outH, out), nv, nt: idx.length / 3, bbox: [maxx - minx, maxy - miny, maxz - minz] };
}

fs.mkdirSync(OUT, { recursive: true });
for (const [id, group] of Object.entries(GROUPS)) {
  try {
    const r = render(group, group.color);
    fs.writeFileSync(path.join(OUT, id + '.png'), r.png);
    console.log(id.padEnd(14), 'v', r.nv, 't', r.nt, 'size', r.bbox.map(n => n.toFixed(0)).join('x'));
  } catch (e) {
    console.error(id, 'FAILED', e.message);
  }
}
console.log('wrote', OUT);
