"""Quantify near-coincident double-layer faces (z-fighting specks)."""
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

name = sys.argv[1] if len(sys.argv) > 1 else 'shading_softened.glb'
v, n, f = io.read_glb(name)
p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
ok = area > 1e-7
unit = np.zeros_like(q)
unit[ok] = q[ok] / (2 * area[ok, None])
cen = p.mean(1)


def zone(c):
    x, y, z = c
    if y > 1490:
        return 'head-top'
    if y > 1330 and z > 40:
        return 'face'
    if 1250 < y <= 1330 and z > 40:
        return 'jaw-lip-neck'
    if y > 1300 and z < -85:
        return 'upper-back'
    if 1000 < y <= 1300 and abs(x) > 120:
        return 'upper-arm'
    if 800 < y <= 1000 and abs(x) > 150:
        return 'forearm'
    if 700 < y <= 1150:
        return 'hip-thigh'
    if y <= 700:
        return 'lower-leg-foot'
    return 'other'


tree = cKDTree(cen[ok])
ids = np.flatnonzero(ok)
pairs = tree.query_pairs(0.6, output_type='ndarray')
anti = defaultdict(int)
same = defaultdict(int)
worst = []
for a, b in pairs:
    i, j = ids[a], ids[b]
    d = float(unit[i] @ unit[j])
    z = zone(cen[i])
    if d < -.7:
        anti[z] += 1
        worst.append((abs(area[i] - area[j]), i, j, d, cen[i]))
    elif d > .9:
        same[z] += 1
print(f'{name}: near pairs <0.6mm = {len(pairs)}')
print('opposite-normal pairs per zone:', dict(anti))
print('same-normal pairs per zone:', dict(same))
worst.sort(key=lambda r: r[4][1], reverse=True)
print('\nhead-area opposite pairs:')
for gap, i, j, d, c in worst[:25]:
    if c[1] > 1400:
        print(f'  f{i} f{j} {np.round(c,1).tolist()} dot={d:.2f} '
              f'area {area[i]:.3f}/{area[j]:.3f} zone={zone(c)}')
