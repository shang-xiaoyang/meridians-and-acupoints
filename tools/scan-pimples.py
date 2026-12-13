"""Find isolated single-vertex pimples/dents (bumps not shared with the ring)."""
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

name = sys.argv[1] if len(sys.argv) > 1 else 'skin_final.glb'
v, n, f = io.read_glb(name)
p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
ok = area > 1e-7
unit = np.zeros_like(q)
unit[ok] = q[ok] / (2 * area[ok, None])

adj = defaultdict(set)
for k in np.flatnonzero(ok):
    for i in f[k]:
        adj[i].add(k)
ring = {i: sorted({j for k in ks for j in f[k]} - {i}) for i, ks in adj.items()}

geo = np.zeros_like(v)
for fa, vec in zip(f, q):
    geo[fa] += vec
geo /= np.maximum(np.linalg.norm(geo, axis=1), 1e-9)[:, None]

depth = {}
for i, r in ring.items():
    if len(r) >= 4:
        depth[i] = float(np.mean((v[r] - v[i]) @ geo[i]))

rows = []
for i, d in depth.items():
    r = ring[i]
    nb = [abs(depth[j]) for j in r if j in depth]
    if not nb:
        continue
    if abs(d) > 1.2 and np.mean(nb) < .4:
        rows.append((d, i, len(r), float(np.mean(nb))))
rows.sort(key=lambda t: -abs(t[0]))


def zone(c):
    x, y, z = c
    if y > 1490:
        return 'head'
    if 1250 < y <= 1490 and z > 40:
        return 'face-neck'
    if y > 1300 and z < -85:
        return 'back'
    if 1000 < y <= 1300 and abs(x) > 120:
        return 'upper-arm'
    if 800 < y <= 1000 and abs(x) > 150:
        return 'forearm'
    if 700 < y <= 1150:
        return 'hip-thigh'
    if y <= 700:
        return 'lower-leg-foot'
    return 'torso'


print(f'{name}: isolated pimples/dents = {len(rows)}')
cnt = defaultdict(int)
for d, i, r, nb in rows:
    cnt[zone(v[i])] += 1
for z, c in sorted(cnt.items(), key=lambda kv: -kv[1]):
    print(f'  {z:14s} {c}')
for d, i, r, nb in rows[:45]:
    print(f'  v{i:6d} {np.round(v[i],1).tolist()} depth={d:+.2f}mm '
          f'ring={r} nbdepth={nb:.2f} zone={zone(v[i])}')
