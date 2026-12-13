"""Second shading pass: detect errors with position-merged adjacency.

The mesh carries many coincident duplicate vertices, so index-only adjacency
misses real neighbours and can report/leave errors. Also fix duplicate faces
that sit on a double layer with the opposite orientation (z-fighting specks).
"""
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
from scipy.spatial import cKDTree

SRC = 'shading_softened.glb'
v, n, f = io.read_glb(SRC)
ov, on, of = io.read_glb('original.glb')
f = f.copy()

# 1) Remove coincident duplicate faces that face the opposite way to a twin.
#    Keep exactly one copy per position-triplet.
pos = {}
key = np.zeros(len(v), dtype=int)
for i, pt in enumerate(np.round(v, 3)):
    kk = tuple(pt)
    if kk not in pos:
        pos[kk] = len(pos)
    key[i] = pos[kk]
pf = key[f]

p = v[f]
q = np.cross(p[:, 1] - v[f[:, 0]], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
ok = area > 1e-7
unit = np.zeros_like(q)
unit[ok] = q[ok] / (2 * area[ok, None])

groups = defaultdict(list)
for k in range(len(f)):
    groups[tuple(sorted(pf[k]))].append(k)

drop = set()
for ks in groups.values():
    if len(ks) < 2:
        continue
    # Group by orientation: dot of geometric normals > 0 means same way.
    keep = []
    for k in sorted(ks, key=lambda t: -area[t]):
        if any(float(unit[k] @ unit[j]) > 0 for j in keep if ok[k] and ok[j]):
            drop.add(k)            # exact or near-exact duplicate
        else:
            keep.append(k)
print(f'duplicate faces removed: {len(drop)}')
if drop:
    keep_mask = np.ones(len(f), bool)
    keep_mask[list(drop)] = False
    f = f[keep_mask]

# 2) Rebuild geometry tables on the cleaned face list.
p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
ok = area > 1e-7
unit = np.zeros_like(q)
unit[ok] = q[ok] / (2 * area[ok, None])

pf = key[f]
edge = defaultdict(list)
for k, fa in enumerate(pf):
    for a, b in ((fa[0], fa[1]), (fa[1], fa[2]), (fa[2], fa[0])):
        edge[(min(a, b), max(a, b))].append(k)
neigh = defaultdict(set)
for ks in edge.values():
    for a in ks:
        for b in ks:
            if a != b:
                neigh[a].add(b)

geo = np.zeros_like(v)
for fa, vec in zip(f, q):
    geo[fa] += vec
geo /= np.maximum(np.linalg.norm(geo, axis=1), 1e-9)[:, None]

tree = cKDTree(ov)
dist, idx = tree.query(v)

# Vertices sharing a position must share one normal: average them first.
n = n.copy()
sums = defaultdict(list)
for i in range(len(v)):
    sums[key[i]].append(i)
for ks in sums.values():
    if len(ks) > 1:
        m = n[ks].sum(0)
        if np.linalg.norm(m) > 1e-6:
            n[ks] = m / np.linalg.norm(m)

errors = []
for k in np.flatnonzero(ok):
    ns = [j for j in neigh[k] if ok[j]]
    if len(ns) < 3:
        continue
    u = unit[ns]
    if float((u @ u.T).min()) < .6:
        continue
    for i in f[k]:
        if float(n[i] @ geo[i]) < .5:
            errors.append(i)
errors = sorted(set(errors))
print('remaining shading errors:', len(errors))

fixed_orig = fixed_geo = 0
for i in errors:
    if dist[i] < .01 and float(on[idx[i]] @ geo[i]) > .5:
        n[i] = on[idx[i]]
        fixed_orig += 1
    else:
        ks = [k for k in range(len(f)) if key[i] in pf[k] and ok[k]]
        vec = (unit[ks] * area[ks, None]).sum(0)
        n[i] = vec / np.linalg.norm(vec)
        fixed_geo += 1
    print(f'  v{i:6d} {np.round(v[i],1).tolist()} orig={dist[i] < .01} '
          f'cos_now={float(n[i] @ geo[i]):.2f}')
print(f'from original: {fixed_orig}   from geometry: {fixed_geo}')

# Keep coincident copies consistent with the fixed normal.
for ks in sums.values():
    if len(ks) > 1:
        m = n[ks].sum(0)
        if np.linalg.norm(m) > 1e-6:
            n[ks] = m / np.linalg.norm(m)

assert np.isfinite(n).all()
io.write_glb(ROOT / 'tools/_qa_models/shading_softened2.glb', SRC, v, n, f)
print('Exported', len(v), len(f))
