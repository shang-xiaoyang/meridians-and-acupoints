"""Give the worst-shaded faces their own vertex copies.

A face whose vertex normals point far away from its own plane is a crease face
whose vertices belong to the surfaces on either side. Sharing those copies
means the face is lit with someone else's normals, which reads as a dark or
milky wedge. Splitting the copy lets the face keep its own direction without
touching a single neighbour.
"""
import sys
from pathlib import Path
from importlib.util import spec_from_file_location, module_from_spec

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
BREAK = float(sys.argv[3]) if len(sys.argv) > 3 else 60.0
YMIN = float(sys.argv[4]) if len(sys.argv) > 4 else 1440.0

v, n, f = io.read_glb(SRC)
v = v.copy()
n = n.copy()
f = f.copy()

p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
ok = area > 1e-9
unit = np.zeros_like(q)
unit[ok] = q[ok] / (2 * area[ok, None])

u = n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
vn = u[f].mean(1)
vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-9)[:, None]
dev = np.degrees(np.arccos(np.clip(np.einsum('ij,ij->i', unit, vn), -1, 1)))

target = np.flatnonzero(ok & (dev > BREAK) & (p.mean(1)[:, 1] > YMIN))
print(f'faces to split: {len(target)}')

new_v = [v]
new_n = [n]
next_id = len(v)
for k in target:
    ids = []
    for x in f[k]:
        ids.append(next_id)
        next_id += 1
        new_v.append(v[int(x)][None])
        new_n.append(unit[k].astype(n.dtype)[None])
    f[k] = np.array(ids, dtype=f.dtype)
    if next_id - len(v) <= 24:
        c = p[k].mean(0)
        print(f'  f{k} dev {dev[k]:5.1f} at [{c[0]:7.1f},{c[1]:7.1f},{c[2]:6.1f}]')

v = np.vstack(new_v)
n = np.vstack(new_n)
print(f'vertices {len(new_v[0])} -> {len(v)}, faces {len(f)}')

io.write_glb(ROOT / 'tools/_qa_models' / OUT, SRC, v, n, f)
print('Exported', OUT)
