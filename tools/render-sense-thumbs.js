'use strict';
/* 渲染「大脑 / 眼睛 / 耳朵」缩略图（透明 PNG），补足足底器官图里只有标签、没有图的三项。
   用法：
     1) 下载神经模型到 .tools/nerve.glb（不进仓库、不进 APK）：
        curl -L -o .tools/nerve.glb https://raw.githubusercontent.com/Elwyn921/Acu361/main/data/body/nerve.glb
     2) node tools/render-sense-thumbs.js
   输出：assets/reflex/brain.png、eye.png、ear.png
   说明：
   - 大脑 / 眼 / 内耳来自 nerve.glb（Z-Anatomy / BodyParts3D，CC BY-SA 4.0）；
     外耳来自 skin.glb 的耳廓部分（同一许可）。仅输出渲染图，不打包原始模型。 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..');
const NERVE = process.env.XWB_NERVE_GLB || path.join(ROOT, '.tools/nerve.glb');
const SKIN = path.join(ROOT, 'data/acu361/skin.glb');
const OUT = path.join(ROOT, 'assets/reflex');
const SIZE = 320;
const SS = 2;
const W = SIZE * SS, H = SIZE * SS;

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

function accessorFloats(json, bin, accIdx) {
  const acc = json.accessors[accIdx];
  const bv = json.bufferViews[acc.bufferView];
  const off = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const comps = acc.type === 'VEC3' ? 3 : 1;
  const out = new Float32Array(acc.count * comps);
  for (let i = 0; i < out.length; i++) out[i] = bin.readFloatLE(off + i * 4);
  return out;
}

function accessorIndices(json, bin, accIdx) {
  const acc = json.accessors[accIdx];
  const bv = json.bufferViews[acc.bufferView];
  const off = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  if (acc.componentType === 5125) return new Uint32Array(bin.buffer, bin.byteOffset + off, acc.count);
  if (acc.componentType === 5123) return new Uint16Array(bin.buffer, bin.byteOffset + off, acc.count);
  throw new Error('unsupported index type ' + acc.componentType);
}

/* spec: { names:[{name,color}], groups:[{group,color}], filter:(x,y,z)=>bool, color:[r,g,b] } */
function collect(model, spec) {
  const { json, bin } = model;
  const pos = [], nrm = [], col = [], idx = [];
  let base = 0;

  const addNode = (node, color, filter) => {
    if (!node || node.mesh == null) return;
    for (const p of json.meshes[node.mesh].primitives) {
      const P = accessorFloats(json, bin, p.attributes.POSITION);
      const N = p.attributes.NORMAL != null ? accessorFloats(json, bin, p.attributes.NORMAL) : null;
      const I = accessorIndices(json, bin, p.indices);
      const vOffset = base;
      const keep = new Uint8Array(P.length / 3);
      for (let i = 0; i < P.length / 3; i++) keep[i] = !filter || filter(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) ? 1 : 0;
      for (let i = 0; i < P.length / 3; i++) {
        pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
        if (N) nrm.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
        else nrm.push(0, 1, 0);
        col.push(color[0], color[1], color[2]);
      }
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t], b = I[t + 1], c = I[t + 2];
        if (!keep[a] || !keep[b] || !keep[c]) continue;
        idx.push(vOffset + a, vOffset + b, vOffset + c);
      }
      base += P.length / 3;
    }
  };

  for (const n of json.nodes) {
    const g = n.extras && n.extras.group_en;
    const named = (spec.names || []).find(s => s.name === n.name);
    if (named) { addNode(n, named.color, named.filter || spec.filter); continue; }
    const grouped = (spec.groups || []).find(s => s.group === g);
    if (grouped) addNode(n, grouped.color, grouped.filter || spec.filter);
  }
  return { pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), col: Float32Array.from(col), idx: Uint32Array.from(idx) };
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

function render(m, opts) {
  const { pos, nrm, idx, col } = m;
  const nv = pos.length / 3;
  if (!nv || !idx.length) throw new Error('no triangles');

  let minx = Infinity, miny = Infinity, minz = Infinity, maxx = -Infinity, maxy = -Infinity, maxz = -Infinity;
  for (let k = 0; k < idx.length; k++) {
    const i = idx[k];
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (x < minx) minx = x; if (x > maxx) maxx = x;
    if (y < miny) miny = y; if (y > maxy) maxy = y;
    if (z < minz) minz = z; if (z > maxz) maxz = z;
  }
  const c = opts.center || [(minx + maxx) / 2, (miny + maxy) / 2, (minz + maxz) / 2];
  const cx = c[0], cy = c[1], cz = c[2];

  const d = opts.dir || [0.48, 0.2, 0.85];
  const dl = Math.hypot(...d);
  const D = [d[0] / dl, d[1] / dl, d[2] / dl];
  const up = [0, 1, 0];
  const right = [D[1] * up[2] - D[2] * up[1], D[2] * up[0] - D[0] * up[2], D[0] * up[1] - D[1] * up[0]];
  const rl = Math.hypot(...right) || 1;
  const R = [right[0] / rl, right[1] / rl, right[2] / rl];
  const U = [R[1] * D[2] - R[2] * D[1], R[2] * D[0] - R[0] * D[2], R[0] * D[1] - R[1] * D[0]];
  // depth 必须朝相机为正，否则 z-buffer 会留下背面（眼睛会被巩膜后壁挡住）
  const F = [D[0], D[1], D[2]];

  let ex = 0, ey = 0;
  for (let k = 0; k < idx.length; k++) {
    const i = idx[k];
    const x = pos[i * 3] - cx, y = pos[i * 3 + 1] - cy, z = pos[i * 3 + 2] - cz;
    const px = x * R[0] + y * R[1] + z * R[2];
    const py = x * U[0] + y * U[1] + z * U[2];
    if (Math.abs(px) > ex) ex = Math.abs(px);
    if (Math.abs(py) > ey) ey = Math.abs(py);
  }
  const fit = opts.fit || 0.44;
  const scale = opts.scale || Math.min(W * fit / (ex || 1), H * fit / (ey || 1));

  const img = Buffer.alloc(W * H * 4, 0);
  const zbuf = new Float32Array(W * H).fill(-1e9);

  const L1 = [0.35, 0.55, 0.76], l1 = Math.hypot(...L1);
  const L2 = [-0.55, 0.18, 0.42], l2 = Math.hypot(...L2);
  const L = [L1[0] / l1, L1[1] / l1, L1[2] / l1];
  const Lb = [L2[0] / l2, L2[1] / l2, L2[2] / l2];
  const shade = (nx, ny, nz) => {
    const d1 = Math.abs(nx * L[0] + ny * L[1] + nz * L[2]);
    const d2 = Math.abs(nx * Lb[0] + ny * Lb[1] + nz * Lb[2]);
    return 0.30 + 0.58 * d1 + 0.16 * d2;
  };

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

    const proj = i => {
      const x = pos[i * 3] - cx, y = pos[i * 3 + 1] - cy, z = pos[i * 3 + 2] - cz;
      return {
        sx: W / 2 + (x * R[0] + y * R[1] + z * R[2]) * scale,
        sy: H / 2 - (x * U[0] + y * U[1] + z * U[2]) * scale,
        depth: x * F[0] + y * F[1] + z * F[2]
      };
    };
    const pa = proj(a), pb = proj(b), pc = proj(c);
    const sa = shade(nrm[a * 3], nrm[a * 3 + 1], nrm[a * 3 + 2]);
    const sb = shade(nrm[b * 3], nrm[b * 3 + 1], nrm[b * 3 + 2]);
    const sc = shade(nrm[c * 3], nrm[c * 3 + 1], nrm[c * 3 + 2]);
    const cr = (col[a * 3] + col[b * 3] + col[c * 3]) / 3;
    const cg = (col[a * 3 + 1] + col[b * 3 + 1] + col[c * 3 + 1]) / 3;
    const cb = (col[a * 3 + 2] + col[b * 3 + 2] + col[c * 3 + 2]) / 3;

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
      const s = w2 * sa + w1 * sb + w0 * sc;
      img[zi * 4] = Math.min(255, Math.round(cr * s));
      img[zi * 4 + 1] = Math.min(255, Math.round(cg * s));
      img[zi * 4 + 2] = Math.min(255, Math.round(cb * s));
      img[zi * 4 + 3] = 255;
    }
  }

  const out = Buffer.alloc(SIZE * SIZE * 4, 0);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) {
      const si = ((y * SS + dy) * W + (x * SS + dx)) * 4;
      const al = img[si + 3] / 255;
      r += img[si] * al; g += img[si + 1] * al; b += img[si + 2] * al; a += al;
    }
    const oi = (y * SIZE + x) * 4;
    if (a > 0) {
      out[oi] = Math.round(r / a);
      out[oi + 1] = Math.round(g / a);
      out[oi + 2] = Math.round(b / a);
      out[oi + 3] = Math.round(a / (SS * SS) * 255);
    }
  }
  if (opts.mask === 'circle') {
    const rr = (opts.maskR || 0.47) * SIZE;
    const inner = rr - SIZE * 0.05;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const dx = x - SIZE / 2 + 0.5, dy = y - SIZE / 2 + 0.5;
      const d = Math.hypot(dx, dy);
      const k = d <= inner ? 1 : d >= rr ? 0 : (rr - d) / (rr - inner);
      if (k < 1) out[(y * SIZE + x) * 4 + 3] = Math.round(out[(y * SIZE + x) * 4 + 3] * k);
    }
  }
  if (opts.brighten) {
    const f = opts.brighten;
    for (let i = 0; i < out.length; i += 4) {
      out[i] = Math.min(255, Math.round(out[i] * f));
      out[i + 1] = Math.min(255, Math.round(out[i + 1] * f));
      out[i + 2] = Math.min(255, Math.round(out[i + 2] * f));
    }
  }
  return { png: encodePNG(SIZE, SIZE, out), rgba: out, nv, nt: idx.length / 3, bbox: [maxx - minx, maxy - miny, maxz - minz] };
}

/* 虹膜/晶状体在巩膜球内部，直接画会被巩膜挡住。巩膜单独做底图，
   虹膜+晶状体再渲染一张，按 alpha 叠上去（相当于给眼球贴虹膜贴花）。 */
function over(base, top) {
  const out = Buffer.from(base);
  for (let i = 0; i < out.length; i += 4) {
    const a = top[i + 3] / 255;
    if (!a) continue;
    out[i] = Math.round(top[i] * a + out[i] * (1 - a));
    out[i + 1] = Math.round(top[i + 1] * a + out[i + 1] * (1 - a));
    out[i + 2] = Math.round(top[i + 2] * a + out[i + 2] * (1 - a));
    out[i + 3] = Math.max(out[i + 3], top[i + 3]);
  }
  return out;
}

const BRAIN_GROUPS = ['Frontal lobe', 'Temporal lobe', 'Parietal lobe', 'Occipital lobe', 'Limbic lobe', 'Insula', 'Cerebellum', 'Brainstem', 'Midbrain', 'Telencephalon', 'Basal forebrain'];

if (!fs.existsSync(NERVE)) {
  console.error('缺少神经模型：' + NERVE);
  console.error('先下载：curl -L -o .tools/nerve.glb https://raw.githubusercontent.com/Elwyn921/Acu361/main/data/body/nerve.glb');
  process.exit(1);
}

fs.mkdirSync(OUT, { recursive: true });
const nerve = parseGLB(NERVE);
const skin = parseGLB(SKIN);

const jobs = [
  {
    id: 'brain',
    model: nerve,
    spec: { groups: BRAIN_GROUPS.map(g => ({ group: g, color: [210, 164, 158] })) },
    opts: { dir: [0.80, 0.28, 0.53], fit: 0.44 }
  },
  {
    id: 'eye',
    // 巩膜完整球面做底，虹膜+晶状体叠在正面
    layers: [
      {
        model: nerve,
        spec: { names: [{ name: 'Sclera.l', color: [238, 232, 220] }] },
        opts: { dir: [0.10, 0.12, 1], center: [31.15, 1591.2, 63.3], scale: 12.2 }
      },
      {
        model: nerve,
        spec: {
          names: [
            { name: 'Iris.l', color: [106, 76, 52] },
            { name: 'Lens.l', color: [18, 13, 10] }
          ]
        },
        opts: { dir: [0.10, 0.12, 1], center: [31.15, 1591.2, 63.3], scale: 12.2 }
      }
    ]
  },
  {
    id: 'ear',
    model: skin,
    spec: {
      names: [{ name: 'Skin', color: [250, 205, 186] }]
    },
    // 取左耳（+x）侧视：整块皮肤按耳中心裁切，再用圆形软遮罩做耳部特写
    opts: { dir: [1, 0, 0.04], center: [0, 1588, -6], scale: 8.8, mask: 'circle', maskR: 0.47, brighten: 1.18 }
  }
];

for (const job of jobs) {
  try {
    if (job.layers) {
      const parts = job.layers.map(l => render(collect(l.model, l.spec), l.opts));
      const rgba = parts.slice(1).reduce((acc, p) => over(acc, p.rgba), parts[0].rgba);
      fs.writeFileSync(path.join(OUT, job.id + '.png'), encodePNG(SIZE, SIZE, rgba));
      console.log(job.id.padEnd(8), 'layers', parts.length, 'size', parts[0].bbox.map(n => n.toFixed(0)).join('x'));
      continue;
    }
    const m = collect(job.model, job.spec);
    const r = render(m, job.opts);
    fs.writeFileSync(path.join(OUT, job.id + '.png'), r.png);
    console.log(job.id.padEnd(8), 'v', r.nv, 't', r.nt, 'size', r.bbox.map(n => n.toFixed(0)).join('x'));
  } catch (e) {
    console.error(job.id, 'FAILED', e.message);
  }
}
console.log('wrote', OUT);