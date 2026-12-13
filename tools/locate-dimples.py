"""Locate the hip and upper-back dimples the user circled: normal error or geometric dent."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np

v, n, f = io.read_glb('reported_spots_repaired.glb')
p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
okf = area > 1e-7
unit = np.zeros_like(q)
unit[okf] = q[okf] / (2 * area[okf, None])

adj = [[] for _ in v]
for k, face in enumerate(f):
    for i in face:
        adj[i].append(k)

geo = np.zeros_like(v)
for face, vec in zip(f, q):
    geo[face] += vec
glen = np.linalg.norm(geo, axis=1)
okv = glen > 1e-6
geo[okv] /= glen[okv, None]

REGIONS = [
    ('hip', (v[:, 0] < -120) & (v[:, 0] > -260) & (v[:, 1] > 780) & (v[:, 1] < 930) & (v[:, 2] > -40) & (v[:, 2] < 110)),
    ('back', (np.abs(v[:, 0]) < 95) & (v[:, 1] > 1290) & (v[:, 1] < 1430) & (v[:, 2] < -85)),
]

for label, mask in REGIONS:
    print(f'\n=== {label}')
    ids = np.flatnonzero(mask)
    # a) shading candidates: stored normal disagrees with the surrounding patch
    for i in ids:
        faces = [k for k in adj[i] if okf[k]]
        if len(faces) < 3 or not okv[i]:
            continue
        patch = unit[faces] @ unit[faces].T
        if patch.min() < .6:
            continue                      # a seam, not a smooth patch
        cos = float(geo[i] @ n[i])
        if cos > .5:
            continue
        print(f'  normal v{i} {np.round(v[i],1).tolist()} cos={cos:.2f} '
              f'stored={np.round(n[i],2).tolist()} geo={np.round(geo[i],2).tolist()}')
    # b) geometric dents: vertex sinks below the ring around it
    for i in ids:
        ring = sorted({j for k in adj[i] for j in f[k]} - {i})
        if len(ring) < 4 or not okv[i]:
            continue
        depth = float(np.mean((v[ring] - v[i]) @ geo[i]))
        if depth < -1.2:
            print(f'  dent   v{i} {np.round(v[i],1).tolist()} depth={depth:.2f}mm ring={len(ring)}')
