"""Full-surface scan: shading errors, degenerate faces, geometric spikes/dents."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np

src = sys.argv[1] if len(sys.argv) > 1 else 'reported_spots_repaired.glb'
v, n, f = io.read_glb(src)
p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
okf = area > 1e-7
unit = np.zeros_like(q)
unit[okf] = q[okf] / (2 * area[okf, None])

adj = [[] for _ in v]
for k, face in enumerate(f):
    for i in face:
        adj[i].append(k)

geo = np.zeros_like(v)
for face, vec in zip(f, q):
    geo[face] += vec
glen = np.linalg.norm(geo, axis=1)
okv = glen > 1e-6
geo[okv] /= glen[okv, None]

cos = np.einsum('ij,ij->i', n, geo)
nlen = np.linalg.norm(n, axis=1)

print(f'source {src}')
print(f'{len(v)} vertices, {len(f)} faces')
print(f'degenerate faces (area<1e-7): {int((~okf).sum())}')
print(f'zero-length normals: {int((nlen < .5).sum())}')


def zone(p3):
    x, y, z = p3
    if y > 1490:
        return 'head-top'
    if y > 1330 and z > 40:
        return 'face'
    if 1250 < y <= 1330 and z > 40:
        return 'jaw-lip-neck'
    if y > 1300 and z < -85:
        return 'upper-back'
    if y > 1350 and z < -20:
        return 'back-head'
    if 1000 < y <= 1300 and abs(x) > 120:
        return 'upper-arm'
    if 800 < y <= 1000 and abs(x) > 150:
        return 'forearm'
    if y > 1150 and abs(x) <= 140 and z > 0:
        return 'chest-abdomen'
    if 700 < y <= 1150 and z > 20:
        return 'thigh-front'
    if 700 < y <= 1150 and z <= 20:
        return 'hip-thigh-back'
    if y <= 700:
        return 'lower-leg-foot'
    return 'other'


shading = []
for i in np.flatnonzero(okv):
    faces = [k for k in adj[i] if okf[k]]
    if len(faces) < 3:
        continue
    u = unit[faces]
    if float((u @ u.T).min()) < .6:
        continue                       # real seam / double layer
    c = float(cos[i])
    if c < .5:
        shading.append((c, i))
shading.sort()
print(f'\nshading errors on smooth patches (cos<0.5): {len(shading)}')
by_zone = {}
for c, i in shading:
    by_zone.setdefault(zone(v[i]), []).append((c, i))
for name in sorted(by_zone):
    rows = by_zone[name]
    print(f'  {name:16s} {len(rows):4d}  worst cos={rows[0][0]:.2f}')

print('\nTop 40 shading errors:')
for c, i in shading[:40]:
    print(f'  v{i:6d} {np.round(v[i], 1).tolist()} cos={c:.2f} '
          f'stored={np.round(n[i], 2).tolist()} geo={np.round(geo[i], 2).tolist()}')

spikes, dents = [], []
for i in np.flatnonzero(okv):
    ring = sorted({j for k in adj[i] for j in f[k]} - {i})
    if len(ring) < 4:
        continue
    depth = float(np.mean((v[ring] - v[i]) @ geo[i]))
    if depth < -1.2:
        dents.append((depth, i, len(ring)))
    elif depth > 1.2:
        spikes.append((depth, i, len(ring)))
dents.sort()
spikes.sort(reverse=True)

print(f'\ngeometric dents (sink > 1.2mm): {len(dents)}')
for d, i, r in dents[:40]:
    print(f'  v{i:6d} {np.round(v[i], 1).tolist()} depth={d:.2f}mm ring={r} zone={zone(v[i])}')
print(f'\ngeometric spikes (bump > 1.2mm): {len(spikes)}')
for d, i, r in spikes[:40]:
    print(f'  v{i:6d} {np.round(v[i], 1).tolist()} depth={d:.2f}mm ring={r} zone={zone(v[i])}')
