"""Find isolated / duplicated triangles using position-merged adjacency."""
import sys
from pathlib import Path
from collections import defaultdict

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np

name = sys.argv[1] if len(sys.argv) > 1 else 'shading_softened.glb'
v, n, f = io.read_glb(name)
p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
ok = area > 1e-7
unit = np.zeros_like(q)
unit[ok] = q[ok] / (2 * area[ok, None])

pos = {}
key = np.zeros(len(v), dtype=int)
for i, pt in enumerate(np.round(v, 3)):
    kk = tuple(pt)
    if kk not in pos:
        pos[kk] = len(pos)
    key[i] = pos[kk]
pf = key[f]

edge = defaultdict(list)
for k, fa in enumerate(pf):
    for a, b in ((fa[0], fa[1]), (fa[1], fa[2]), (fa[2], fa[0])):
        edge[(min(a, b), max(a, b))].append(k)
neigh = defaultdict(set)
for ks in edge.values():
    if len(ks) == 2:
        neigh[ks[0]].add(ks[1])
        neigh[ks[1]].add(ks[0])
    elif len(ks) > 2:
        for a in ks:
            for b in ks:
                if a != b:
                    neigh[a].add(b)

rows = []
for k in np.flatnonzero(ok):
    ns = [j for j in neigh[k] if ok[j]]
    best = max((float(unit[k] @ unit[j]) for j in ns), default=-2.0)
    if best < .3:
        rows.append((best, k, len(ns)))
rows.sort(key=lambda r: r[0])


def zone(c):
    x, y, z = c
    if y > 1490:
        return 'head-top'
    if y > 1330 and z > 40:
        return 'face'
    if 1250 < y <= 1330 and z > 40:
        return 'jaw-lip-neck'
    if y > 1300 and z < -85:
        return 'upper-back'
    if 1000 < y <= 1300 and abs(x) > 120:
        return 'upper-arm'
    if 800 < y <= 1000 and abs(x) > 150:
        return 'forearm'
    if 700 < y <= 1150:
        return 'hip-thigh'
    if y <= 700:
        return 'lower-leg-foot'
    return 'other'


print(f'{name}: odd faces = {len(rows)}')
cnt = defaultdict(int)
for best, k, ns in rows:
    cnt[zone(v[f[k]].mean(0))] += 1
for z, c in sorted(cnt.items(), key=lambda kv: -kv[1]):
    print(f'  {z:14s} {c}')
print('\ntop 60')
for best, k, ns in rows[:60]:
    c = v[f[k]].mean(0)
    print(f'  f{k:6d} {np.round(c,1).tolist()} best={best:+.2f} neigh={ns} '
          f'area={area[k]:.3f} zone={zone(c)}')

# coincident duplicate triangles (same 3 positions) -> z-fighting speckles
sig = defaultdict(list)
for k, fa in enumerate(pf):
    sig[tuple(sorted(fa))].append(k)
dup = [(ks, np.round(v[f[ks[0]]].mean(0), 1).tolist()) for ks in sig.values() if len(ks) > 1]
print(f'\ncoincident duplicate triangle groups: {len(dup)}')
for ks, c in dup[:20]:
    print(f'  {c} faces={ks}')
