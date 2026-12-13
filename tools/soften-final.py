"""Final local pass over dupes_removed.glb.

Only vertices that sit inside a mutually consistent (smooth) patch but whose
stored normal points elsewhere get the patch normal. Everything else stays.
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

SRC = sys.argv[1] if len(sys.argv) > 1 else 'dupes_removed.glb'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'skin_final.glb'
v, n, f = io.read_glb(SRC)
n = n.copy()
p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
ok = area > 1e-7
unit = np.zeros_like(q)
unit[ok] = q[ok] / (2 * area[ok, None])

adj = defaultdict(list)
for k in np.flatnonzero(ok):
    for i in f[k]:
        adj[i].append(k)

for round_ in range(4):
    geo = np.zeros_like(v)
    for fa, vec in zip(f, q):
        geo[fa] += vec
    geo /= np.maximum(np.linalg.norm(geo, axis=1), 1e-9)[:, None]
    cos = np.einsum('ij,ij->i', n, geo)
    fixed = 0
    for i in np.flatnonzero(cos < .5):
        ks = adj[i]
        if len(ks) < 3:
            continue
        u = unit[ks]
        if float((u @ u.T).min()) < .6:
            continue
        vec = (unit[ks] * area[ks, None]).sum(0)
        n[i] = vec / np.linalg.norm(vec)
        fixed += 1
        print(f'  round{round_} v{i:6d} {np.round(v[i],1).tolist()} '
              f'cos {cos[i]:+.2f} -> {float(n[i] @ geo[i]):+.2f}')
    print(f'round {round_}: fixed {fixed}')
    if not fixed:
        break

cos = np.einsum('ij,ij->i', n, geo)
print('remaining cos<0.5:', int((cos < .5).sum()))
print('zero-length normals:', int((np.linalg.norm(n, axis=1) < .5).sum()))
assert np.isfinite(n).all()

io.write_glb(ROOT / 'tools/_qa_models' / OUT, SRC, v, n, f)
print('Exported', len(v), len(f))
