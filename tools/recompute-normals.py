"""Recompute all vertex normals from the cleaned faces (area weighted).

Vertices are duplicated at real seams, so each copy keeps its own normal and
hard edges stay hard. This fixes the last stragglers and keeps the shading
consistent with the geometry everywhere.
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

SRC = 'dupes_removed.glb'
v, n, f = io.read_glb(SRC)
p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
ok = area > 1e-7

sums = defaultdict(lambda: np.zeros(3))
for k in np.flatnonzero(ok):
    for i in f[k]:
        sums[i] += q[k]

new = n.copy()
changed = []
for i, vec in sums.items():
    L = np.linalg.norm(vec)
    if L > 1e-9:
        new[i] = vec / L

cos = np.einsum('ij,ij->i', n, new)
big = np.flatnonzero((cos < .866) & (np.linalg.norm(new, axis=1) > .5))
print(f'vertices whose normal turns >30 deg: {len(big)} / {len(v)}')
for z, sel in (('>60', cos < .5), ('30-60', (cos < .866) & (cos >= .5))):
    print(f'  {z}: {int(sel.sum())}')
print('\nbiggest turns:')
order = np.argsort(cos)[:25]
for i in order:
    print(f'  v{i:6d} {np.round(v[i],1).tolist()} {np.round(n[i],2).tolist()} -> '
          f'{np.round(new[i],2).tolist()} cos={cos[i]:+.2f}')

io.write_glb(ROOT / 'tools/_qa_models/normals_recomputed.glb', SRC, v, new, f)
print('Exported', len(v), len(f))
