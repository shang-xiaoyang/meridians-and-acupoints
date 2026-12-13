"""Resolve coincident triangle pairs that face opposite ways.

Two triangles on the same three positions with opposite winding are one surface
stored twice. Keeping both makes the renderer fight over the pixel; the stored
vertex normals say which of the two the artist meant, so keep the one that
agrees with them and delete the other. Deleting is safe here because both cover
exactly the same area.
"""
import sys
from pathlib import Path
from collections import defaultdict
from importlib.util import spec_from_file_location, module_from_spec

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
MIN_AREA = float(sys.argv[3]) if len(sys.argv) > 3 else 1e-7

v, n, f = io.read_glb(SRC)
f = f.copy()

key = {}
w = np.zeros(len(v), dtype=np.int64)
for i, pt in enumerate(np.round(v, 3)):
    w[i] = key.setdefault(tuple(pt), len(key))

p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
ok = area > MIN_AREA
unit = np.zeros_like(q)
unit[ok] = q[ok] / (2 * area[ok, None])

u = n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
vn = u[f].mean(1)
vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-9)[:, None]
agree = np.einsum('ij,ij->i', unit, vn)

buckets = defaultdict(list)
for k in np.flatnonzero(ok):
    buckets[tuple(sorted(int(x) for x in w[f[k]]))].append(int(k))

drop = []
pairs = 0
for ks, members in buckets.items():
    if len(members) < 2:
        continue
    for i in range(len(members)):
        for j in range(i + 1, len(members)):
            a, b = members[i], members[j]
            if float(unit[a] @ unit[b]) > -.5:
                continue            # same way round: duplicates, leave alone
            pairs += 1
            lose = a if agree[a] < agree[b] else b
            if lose not in drop:
                drop.append(lose)

print(f'coincident opposite pairs: {pairs}, faces to drop: {len(drop)}')
if drop:
    print(f'  worst kept {min(agree[m] for m in range(len(f)) if m not in drop):+.2f} vs '
          f'worst dropped {min(agree[m] for m in drop):+.2f}')
keep = np.ones(len(f), dtype=bool)
keep[drop] = False
f = f[keep]
print(f'faces {len(keep)} -> {len(f)}')

pv = v[f]
qv = np.cross(pv[:, 1] - pv[:, 0], pv[:, 2] - pv[:, 0])
av = np.linalg.norm(qv, axis=1) / 2
okv = av > MIN_AREA
uv = np.zeros_like(qv)
uv[okv] = qv[okv] / (2 * av[okv, None])
vnv = u[f].mean(1)
vnv /= np.maximum(np.linalg.norm(vnv, axis=1), 1e-9)[:, None]
agv = np.einsum('ij,ij->i', uv, vnv)
print(f'after: faces opposing their normals (<-0.5): {int((okv & (agv < -.5)).sum())}')

io.write_glb(ROOT / 'tools/_qa_models' / OUT, SRC, v, n, f)
print('Exported', OUT, len(v), len(f))
