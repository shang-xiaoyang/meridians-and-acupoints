"""List faces near a point with their winding agreement (for dark/white patches)."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np

name = sys.argv[1]
cx, cy, cz, r = (float(x) for x in sys.argv[2:6])
v, n, f = io.read_glb(name)
c = np.array([cx, cy, cz])
p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
unit = np.zeros_like(q)
ok = area > 1e-9
unit[ok] = q[ok] / (2 * area[ok, None])
vn = n[f].mean(1)
vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-9)[:, None]
agree = np.einsum('ij,ij->i', unit, vn)
cen = p.mean(1)
dist = np.linalg.norm(cen - c, axis=1)
ids = np.flatnonzero(dist < r)
ids = ids[np.argsort(dist[ids])]
print(f'{name}: {len(ids)} faces within {r}mm of {c.tolist()}')
for k in ids[:40]:
    print(f'  f{k:6d} c={np.round(cen[k],1).tolist()} d={dist[k]:5.2f} area={area[k]:7.2f} '
          f'agree={agree[k]:+.2f} verts={f[k].tolist()}')
bad = [k for k in ids if agree[k] < -.5]
print(f'  opposing faces within {r}mm: {len(bad)}')
