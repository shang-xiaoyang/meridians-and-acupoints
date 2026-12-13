"""Final shading pass: restore original normals for every remaining shading error.

Input : winding_restored.glb  (original face winding already restored)
Output: shading_softened.glb
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np
from scipy.spatial import cKDTree

v, n, f = io.read_glb('winding_restored.glb')
ov, on, of = io.read_glb('original.glb')


def build(V, F):
    p = V[F]
    q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    a = np.linalg.norm(q, axis=1) / 2
    u = np.zeros_like(q)
    u[a > 1e-7] = q[a > 1e-7] / (2 * a[a > 1e-7, None])
    adj = [[] for _ in V]
    for k, fa in enumerate(F):
        for i in fa:
            adj[i].append(k)
    geo = np.zeros_like(V)
    for fa, vec in zip(F, q):
        geo[fa] += vec
    geo /= np.maximum(np.linalg.norm(geo, axis=1), 1e-9)[:, None]
    return q, a, u, adj, geo


q, area, unit, adj, geo = build(v, f)
okf = area > 1e-7
cos = np.einsum('ij,ij->i', n, geo)

tree = cKDTree(ov)
dist, idx = tree.query(v)

errors = []
for i in np.flatnonzero(np.linalg.norm(n, axis=1) > .5):
    faces = [k for k in adj[i] if okf[k]]
    if len(faces) < 3:
        continue
    u = unit[faces]
    if float((u @ u.T).min()) < .6:
        continue
    if cos[i] < .5:
        errors.append(i)
print('remaining shading errors:', len(errors))

fixed_orig = fixed_geo = 0
for i in errors:
    if dist[i] < .01 and float(on[idx[i]] @ geo[i]) > .5:
        n[i] = on[idx[i]]
        fixed_orig += 1
    else:
        faces = [k for k in adj[i] if okf[k]]
        vec = (unit[faces] * area[faces, None]).sum(0)
        n[i] = vec / np.linalg.norm(vec)
        fixed_geo += 1
    print(f'  v{i:6d} {np.round(v[i],1).tolist()} '
          f'orig={dist[i] < .01} cos_now={float(n[i]@geo[i]):.2f}')
print(f'from original: {fixed_orig}   from geometry: {fixed_geo}')

# Upper-back dimples: lift each vertex half of its measured sink, capped 0.4mm.
DENTS = [[-71.1, 1339.2, -135.9], [71.1, 1339.2, -135.9]]
moved = []
for point in DENTS:
    d = np.linalg.norm(v - np.array(point), axis=1)
    i = int(d.argmin())
    assert d[i] < .5
    ring = sorted({j for k in adj[i] for j in f[k]} - {i})
    depth = float(np.mean((v[ring] - v[i]) @ geo[i]))
    lift = min(max(-depth * .5, 0), .4)
    v[i] = v[i] + geo[i] * lift
    moved.append(i)
    print(f'dent v{i} {np.round(v[i],1).tolist()} depth={depth:.2f}mm lift={lift:.2f}mm')

# Recompute normals for touched vertices and their one ring.
touched = set(errors) | set(moved)
for i in list(touched):
    touched.update({j for k in adj[i] for j in f[k]})
p = v[f]
q2 = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area2 = np.linalg.norm(q2, axis=1) / 2
ok2 = area2 > 1e-7
for i in touched:
    vec = q2[[k for k in adj[i] if ok2[k]]].sum(0)
    if np.linalg.norm(vec) > 1e-6:
        n[i] = vec / np.linalg.norm(vec)

disp = np.linalg.norm(v - io.read_glb('winding_restored.glb')[0], axis=1)
print('moved vertices:', int((disp > 1e-6).sum()), 'max mm:', float(disp.max()))
assert disp.max() < .41
assert np.isfinite(n).all()

io.write_glb(ROOT / 'tools/_qa_models/shading_softened.glb',
             'winding_restored.glb', v, n, f)
print('Exported', len(v), len(f))
