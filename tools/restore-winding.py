"""Restore the original triangle winding for faces that were flipped by earlier edits."""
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
ov, on, of = io.read_glb('original.glb')


def key(V, F):
    out = {}
    for k, fa in enumerate(F):
        pts = [tuple(np.round(V[j], 3)) for j in fa]
        s = min(range(3), key=lambda t: pts[t])
        out[tuple(pts[s:] + pts[:s])] = k
    return out


ko = key(ov, of)
flipped = []
missing = 0
for k, fa in enumerate(f):
    pts = [tuple(np.round(v[j], 3)) for j in fa]
    s = min(range(3), key=lambda t: pts[t])
    kk = tuple(pts[s:] + pts[:s])
    if kk in ko:
        continue
    if (kk[0], kk[2], kk[1]) in ko:
        flipped.append(k)
    else:
        missing += 1

print(f'reversed faces to restore: {len(flipped)}')
print(f'unmatched faces (created by repairs): {missing}')
f = f.copy()
f[flipped] = f[flipped][:, [0, 2, 1]]

# Normals must agree with the restored winding again.
p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
okf = area > 1e-7
geo = np.zeros_like(v)
for fa, vec in zip(f, q):
    geo[fa] += vec
glen = np.linalg.norm(geo, axis=1)
okv = glen > 1e-6
print(f'vertices without valid faces: {int((~okv).sum())}')
geo[okv] /= glen[okv, None]
cos = np.einsum('ij,ij->i', n, geo)
print(f'normals with cos<0 after restore: {int((cos < 0).sum())}')

# Flip the normal for any vertex now systematically opposed to its patch.
fix = np.flatnonzero((cos < -.5) & okv)
for i in fix:
    n[i] = geo[i]
print(f'normals flipped to match winding: {len(fix)}')

io.write_glb(ROOT / 'tools/_qa_models/winding_restored.glb',
             'reported_spots_repaired.glb', v, n, f)
print('Exported', len(v), len(f))
