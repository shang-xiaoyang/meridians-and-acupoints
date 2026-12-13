"""Diagnose the black specks near the mouth: geometry, winding, shading per vertex."""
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

v, n, f = io.read_glb('dupes_removed.glb')
ov, on, of = io.read_glb('original.glb')

# Mouth region: lower lip / chin area
m = (v[:, 1] > 1330) & (v[:, 1] < 1370) & (np.abs(v[:, 0]) < 45) & (v[:, 2] > 85)
ids = np.flatnonzero(m)
print('vertices in mouth region:', len(ids))
p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
ok = area > 1e-7
unit = np.zeros_like(q)
unit[ok] = q[ok] / (2 * area[ok, None])

geo = np.zeros_like(v)
for fa, vec in zip(f, q):
    geo[fa] += vec
geo /= np.maximum(np.linalg.norm(geo, axis=1), 1e-9)[:, None]

faces_in = defaultdict(int)
for k in np.flatnonzero(ok):
    if m[f[k]].any():
        faces_in[k] = 1

bad = 0
for k in faces_in:
    agree = np.einsum('ij,ij->i', np.repeat(unit[k][None], 3, 0), n[f[k]])
    if agree.min() < 0:
        bad += 1
        print(f'  face {k} c={np.round(v[f[k]].mean(0),1).tolist()} '
              f'n={np.round(unit[k],2).tolist()} vtx-agree={np.round(agree,2).tolist()} '
              f'area={area[k]:.3f}')
print('faces in region with a disagreeing vertex normal:', bad)

# Vertex normals disagreeing with their own smooth patch
adj = defaultdict(set)
for k in np.flatnonzero(ok):
    for a in f[k]:
        for b in f[k]:
            if a != b:
                adj[a].add(k)
print('\nvertex normals vs patch:')
for i in ids:
    ks = list(adj[i])
    u = unit[ks]
    c = float(n[i] @ geo[i])
    print(f'  v{i} {np.round(v[i],1).tolist()} faces={len(ks)} '
          f'patchmin={float((u@u.T).min()):.2f} cos={c:+.2f} '
          f'n={np.round(n[i],2).tolist()}')
