"""Check whether face winding changed vs the original, using position-matched faces."""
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
    # canonical key from rounded vertex positions, orientation preserving
    out = {}
    for k, fa in enumerate(F):
        pts = [tuple(np.round(V[j], 3)) for j in fa]
        # rotate so the lexicographically smallest point is first
        s = min(range(3), key=lambda t: pts[t])
        out[tuple(pts[s:] + pts[:s])] = k
    return out


kc, ko = key(v, f), key(ov, of)
same = flipped = 0
missing = []
for kk, k in kc.items():
    if kk in ko:
        same += 1
    else:
        # try the reversed order
        rev = (kk[0], kk[2], kk[1])
        if rev in ko:
            flipped += 1
        else:
            missing.append(k)
print(f'faces current={len(f)} original={len(of)}')
print(f'position-matched same winding: {same}')
print(f'position-matched reversed winding: {flipped}')
print(f'unmatched current faces: {len(missing)}')
if missing:
    pts = v[f[missing]]
    print('  unmatched bbox', np.round(pts.reshape(-1, 3).min(0), 1).tolist(),
          np.round(pts.reshape(-1, 3).max(0), 1).tolist())
