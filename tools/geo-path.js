'use strict';
/* 在真实皮肤网格上求测地线，并做贴面平滑、等距重采样、沿法线外移。
   仅依赖数据文件，供修正 meridians.json 使用。 */
const fs = require('fs');
const path = require('path');

function parseGLB(file) {
  const b = fs.readFileSync(file);
  let off = 12, json = null, bin = null;
  while (off < b.length) {
    const cl = b.readUInt32LE(off);
    const ct = b.toString('ascii', off + 4, off + 8);
    if (ct === 'JSON') json = JSON.parse(b.toString('utf8', off + 8, off + 8 + cl));
    else if (ct.startsWith('BIN')) bin = b.subarray(off + 8, off + 8 + cl);
    off += 8 + cl + ((4 - (cl % 4)) % 4);
  }
  const prim = json.meshes[0].primitives[0];
  const ap = json.accessors[prim.attributes.POSITION];
  const an = json.accessors[prim.attributes.NORMAL];
  const ai = json.accessors[prim.indices];
  const bp = json.bufferViews[ap.bufferView];
  const bn = json.bufferViews[an.bufferView];
  const bi = json.bufferViews[ai.bufferView];
  const pos = new Float32Array(bin.buffer, bin.byteOffset + (bp.byteOffset || 0) + (ap.byteOffset || 0), ap.count * 3);
  const nor = new Float32Array(bin.buffer, bin.byteOffset + (bn.byteOffset || 0) + (an.byteOffset || 0), an.count * 3);
  const idx = new Uint32Array(bin.buffer, bin.byteOffset + (bi.byteOffset || 0) + (ai.byteOffset || 0), ai.count);
  return { pos, nor, idx, nVert: ap.count, nTri: ai.count / 3 };
}

function v3(a) { return [a[0], a[1], a[2]]; }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function len(a) { return Math.hypot(a[0], a[1], a[2]); }
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
function norm(a) { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

function closestPtTri(p, a, b, c) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return { point: a, bary: [1, 0, 0] };
  const bp = sub(p, b);
  const d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return { point: b, bary: [0, 1, 0] };
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3);
    return { point: add(a, mul(ab, v)), bary: [1 - v, v, 0] };
  }
  const cp = sub(p, c);
  const d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return { point: c, bary: [0, 0, 1] };
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6);
    return { point: add(a, mul(ac, w)), bary: [1 - w, 0, w] };
  }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) {
    const w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
    return { point: add(b, mul(sub(c, b), w)), bary: [0, 1 - w, w] };
  }
  const den = 1 / (va + vb + vc);
  const v = vb * den, w = vc * den;
  return { point: add(a, add(mul(ab, v), mul(ac, w))), bary: [1 - v - w, v, w] };
}

function buildMesh(glbFile) {
  const { pos, nor, idx, nVert, nTri } = parseGLB(glbFile);

  // 邻接表（去重）
  const edgeMap = new Map();
  const addEdge = (a, b) => {
    const k = a < b ? a * nVert + b : b * nVert + a;
    if (edgeMap.has(k)) return;
    const w = dist([pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]], [pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]]);
    edgeMap.set(k, [a, b, w]);
  };
  for (let t = 0; t < nTri; t++) {
    const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
    addEdge(a, b); addEdge(b, c); addEdge(c, a);
  }
  const deg = new Int32Array(nVert);
  for (const [, b] of edgeMap) { deg[b[0]]++; deg[b[1]]++; }
  const off = new Int32Array(nVert + 1);
  for (let i = 0; i < nVert; i++) off[i + 1] = off[i] + deg[i];
  const adj = new Int32Array(off[nVert]);
  const wgt = new Float32Array(off[nVert]);
  const cur = off.slice(0, nVert);
  for (const [, e] of edgeMap) {
    adj[cur[e[0]]] = e[1]; wgt[cur[e[0]]++] = e[2];
    adj[cur[e[1]]] = e[0]; wgt[cur[e[1]]++] = e[2];
  }

  // 三角形空间网格
  const cell = 20;
  const triGrid = new Map();
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (let i = 0; i < nVert; i++) for (let k = 0; k < 3; k++) {
    const v = pos[i * 3 + k];
    if (v < min[k]) min[k] = v;
    if (v > max[k]) max[k] = v;
  }
  const key = (x, y, z) => x + ',' + y + ',' + z;
  for (let t = 0; t < nTri; t++) {
    let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let j = 0; j < 3; j++) {
      const vi = idx[t * 3 + j];
      for (let k = 0; k < 3; k++) {
        const v = pos[vi * 3 + k];
        if (v < lo[k]) lo[k] = v;
        if (v > hi[k]) hi[k] = v;
      }
    }
    const x0 = Math.floor((lo[0] - min[0]) / cell), x1 = Math.floor((hi[0] - min[0]) / cell);
    const y0 = Math.floor((lo[1] - min[1]) / cell), y1 = Math.floor((hi[1] - min[1]) / cell);
    const z0 = Math.floor((lo[2] - min[2]) / cell), z1 = Math.floor((hi[2] - min[2]) / cell);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const k = key(x, y, z);
      if (!triGrid.has(k)) triGrid.set(k, []);
      triGrid.get(k).push(t);
    }
  }

  const vert = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  const normal = i => norm([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]]);

  function closestPoint(p) {
    const cx = Math.floor((p[0] - min[0]) / cell), cy = Math.floor((p[1] - min[1]) / cell), cz = Math.floor((p[2] - min[2]) / cell);
    let best = null, bestD = 1e18;
    for (let r = 0; r <= 3 && !best; r++) {
      const seen = new Set();
      for (let x = cx - r; x <= cx + r; x++) for (let y = cy - r; y <= cy + r; y++) for (let z = cz - r; z <= cz + r; z++) {
        const arr = triGrid.get(key(x, y, z));
        if (!arr) continue;
        for (const t of arr) {
          if (seen.has(t)) continue;
          seen.add(t);
          const a = vert(idx[t * 3]), b = vert(idx[t * 3 + 1]), c = vert(idx[t * 3 + 2]);
          const cp = closestPtTri(p, a, b, c);
          const d = dist(p, cp.point);
          if (d < bestD) { bestD = d; best = { point: cp.point, bary: cp.bary, tri: t }; }
        }
      }
      if (best) break;
    }
    if (!best) {
      for (let t = 0; t < nTri; t++) {
        const a = vert(idx[t * 3]), b = vert(idx[t * 3 + 1]), c = vert(idx[t * 3 + 2]);
        const cp = closestPtTri(p, a, b, c);
        const d = dist(p, cp.point);
        if (d < bestD) { bestD = d; best = { point: cp.point, bary: cp.bary, tri: t }; }
      }
    }
    const t = best.tri;
    const n0 = normal(idx[t * 3]), n1 = normal(idx[t * 3 + 1]), n2 = normal(idx[t * 3 + 2]);
    const n = norm(add(add(mul(n0, best.bary[0]), mul(n1, best.bary[1])), mul(n2, best.bary[2])));
    return { point: best.point, normal: n, dist: bestD };
  }

  function nearestVertex(p) {
    let bi = -1, bd = 1e18;
    for (let i = 0; i < nVert; i++) {
      const dx = pos[i * 3] - p[0], dy = pos[i * 3 + 1] - p[1], dz = pos[i * 3 + 2] - p[2];
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bd) { bd = d; bi = i; }
    }
    return { i: bi, d: Math.sqrt(bd) };
  }

  // Dijkstra（二叉堆）
  function dijkstra(s, t) {
    const distArr = new Float64Array(nVert).fill(Infinity);
    const prev = new Int32Array(nVert).fill(-1);
    const done = new Uint8Array(nVert);
    const heap = [];
    const push = (n, d) => {
      heap.push([d, n]);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]]; i = p;
      }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
        }
      }
      return top;
    };
    distArr[s] = 0; push(s, 0);
    while (heap.length) {
      const [d, u] = pop();
      if (done[u]) continue;
      done[u] = 1;
      if (u === t) break;
      for (let e = off[u]; e < off[u + 1]; e++) {
        const v = adj[e], nd = d + wgt[e];
        if (nd < distArr[v]) { distArr[v] = nd; prev[v] = u; push(v, nd); }
      }
    }
    if (!isFinite(distArr[t])) return null;
    const out = [];
    for (let u = t; u !== -1; u = prev[u]) out.push(u);
    out.reverse();
    return out;
  }

  return { pos, nor, idx, nVert, nTri, cell, min, max, closestPoint, nearestVertex, dijkstra, vert, normal, key };
}

function resample(points, step) {
  if (points.length < 2) return points.slice();
  const out = [points[0]];
  let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const seg = dist(a, b);
    if (seg < 1e-9) continue;
    let t = 0;
    while (carry + (seg - t) >= step) {
      const need = step - carry;
      t += need;
      const p = add(a, mul(sub(b, a), t / seg));
      out.push(p);
      carry = 0;
    }
    carry += seg - t;
  }
  const last = points[points.length - 1];
  if (dist(out[out.length - 1], last) > 0.5) out.push(last);
  return out;
}

/* 在网格上生成一条经过 anchors 的贴面曲线（逐段平滑，保证每个 anchor 都在线上） */
function surfacePath(mesh, anchors, opts = {}) {
  const step = opts.step || 4;
  const lift = opts.lift == null ? 1.2 : opts.lift;
  const smoothIters = opts.smoothIters || 10;

  let all = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i], b = anchors[i + 1];
    const sa = mesh.nearestVertex(a), sb = mesh.nearestVertex(b);
    const vp = mesh.dijkstra(sa.i, sb.i);
    if (!vp) throw new Error('no path between anchors ' + i);
    let pts = [a].concat(vp.map(mesh.vert), [b]);
    // 粗重采样 + 平滑（每次平滑后投影回皮肤，端点固定）
    pts = resample(pts, Math.max(3, step * 0.75));
    for (let it = 0; it < smoothIters; it++) {
      for (let k = 1; k < pts.length - 1; k++) {
        const avg = mul(add(pts[k - 1], pts[k + 1]), 0.5);
        pts[k] = add(mul(pts[k], 0.5), mul(avg, 0.5));
      }
      for (let k = 1; k < pts.length - 1; k++) pts[k] = mesh.closestPoint(pts[k]).point;
      pts[0] = a;
      pts[pts.length - 1] = b;
    }
    pts = resample(pts, step);
    if (all.length) pts.shift();
    all = all.concat(pts);
  }

  // 沿法线外移
  const lifted = all.map(p => {
    const cp = mesh.closestPoint(p);
    return add(cp.point, mul(cp.normal, lift));
  });
  return { points: lifted, anchors: anchors.length };
}

module.exports = { parseGLB, buildMesh, surfacePath, resample, dist, norm, add, mul, sub, dot, len };
