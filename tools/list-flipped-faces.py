"""List the faces that oppose their vertex normals, with location, so we can
decide between dropping and reversing each one."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np
from scipy.spatial import cKDTree

v, n, f = io.read_glb('shading_softened.glb')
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
cen = p.mean(1)
tree = cKDTree(cen[ok])
ids = np.flatnonzero(ok)
pos_of = {int(k): t for t, k in enumerate(ids)}
for k in bad:
    nb = tree.query_ball_point(cen[k], .6)
    twin = None
    for u in nb:
        j = int(ids[u])
        if j != k and float(unit[k] @ unit[j]) < -.7 and agree[j] > .5:
            twin = j
            break
    c = cen[k]
    print(f'f{k:6d} {np.round(c,1).tolist()} area={area[k]:.3f} agree={agree[k]:+.2f} '
          f'{"DROP(twin %d)" % twin if twin is not None else "FLIP"}')
