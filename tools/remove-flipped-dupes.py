"""Remove z-fighting duplicates: faces whose winding opposes their own vertex normals.

A face whose geometric normal points against the stored vertex normals is a
flipped copy sitting on top of the real surface. That is what makes the
black/white speckles on the forehead, crown, cheeks and feet.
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

SRC = sys.argv[1] if len(sys.argv) > 1 else 'shading_softened.glb'
v, n, f = io.read_glb(SRC)
f = f.copy()

p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
ok = area > 1e-7
unit = np.zeros_like(q)
unit[ok] = q[ok] / (2 * area[ok, None])
vn = n[f].mean(1)
vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-9)[:, None]
agree = np.einsum('ij,ij->i', unit, vn)
bad = np.flatnonzero(ok & (agree < -.5))
print(f'faces opposing their own vertex normals: {len(bad)}')

cen = p.mean(1)
tree = cKDTree(cen[ok])
ids = np.flatnonzero(ok)
pos_of = {int(k): t for t, k in enumerate(ids)}

drop, flip = [], []
for k in bad:
    t = pos_of[int(k)]
    nb = tree.query_ball_point(cen[k], .6)
    twin = None
    for u in nb:
        j = int(ids[u])
        if j == k:
            continue
        if float(unit[k] @ unit[j]) < -.7 and agree[j] > .5:
            twin = j
            break
    # Only drop when the twin shares the same corners: dropping a differently
    # shaped coincident face leaves a gap where its unique area was.
    if twin is not None and set(int(i) for i in f[twin]) == set(int(i) for i in f[k]):
        drop.append(k)
    else:
        flip.append(k)
print(f'  with a correct coincident twin -> drop: {len(drop)}')
print(f'  lone flipped face -> reverse winding: {len(flip)}')

f[flip] = f[flip][:, [0, 2, 1]]
keep = np.ones(len(f), bool)
keep[drop] = False
f = f[keep]
print('faces:', len(f))

# Normals still consistent with the surviving winding.
p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
ok = area > 1e-7
unit = np.zeros_like(q)
unit[ok] = q[ok] / (2 * area[ok, None])
vn = n[f].mean(1)
vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-9)[:, None]
agree = np.einsum('ij,ij->i', unit, vn)
print('still opposing after fix:', int((ok & (agree < -.5)).sum()))

io.write_glb(ROOT / 'tools/_qa_models/dupes_removed.glb', SRC, v, n, f)
print('Exported', len(v), len(f))
