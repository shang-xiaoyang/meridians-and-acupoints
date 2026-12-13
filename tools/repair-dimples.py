"""Soften only the hip and upper-back dimples the user circled."""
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
p = v[f]
q = np.cross(p[:, 1] - v[f[:, 0]], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
okf = area > 1e-7
unit = np.zeros_like(q)
unit[okf] = q[okf] / (2 * area[okf, None])

adj = [[] for _ in v]
for k, face in enumerate(f):
    for i in face:
        adj[i].append(k)

# 1) Five shading errors: stored normal is nearly perpendicular to a locally
#    consistent patch. Recompute from the adjacent faces only.
NORMAL_FIX = [
    ('hip', [-173.5, 807.9, 22.7]),
    ('hip', [-158.6, 924.2, -24.8]),
    ('hip', [-233.6, 852.2, 13.1]),
    ('back', [-54.7, 1366.3, -130.9]),
    ('back', [54.7, 1366.3, -130.9]),
]
fixed = []
for label, point in NORMAL_FIX:
    distance = np.linalg.norm(v - np.array(point), axis=1)
    # Coincident duplicates are common here; pick the worst-shaded one.
    ids = [int(i) for i in np.flatnonzero(distance < .5)]
    assert ids, (label, point)
    i = min(ids, key=lambda k: float(n[k] @ (np.cross(
        v[f[adj[k]][1]] - v[f[adj[k]][0]],
        v[f[adj[k]][2]] - v[f[adj[k]][0]]).sum(0))))
    assert len(ids) <= 3, ('too many candidates', label, point, ids)
    faces = [k for k in adj[i] if okf[k]]
    assert len(faces) >= 3
    patch = unit[faces] @ unit[faces].T
    assert patch.min() > .5, ('not a smooth patch', label, point)
    normal = (unit[faces] * area[faces, None]).sum(0)
    normal /= np.linalg.norm(normal)
    print(f'{label} v{i} {np.round(v[i],1).tolist()} '
          f'{np.round(n[i],2).tolist()} -> {np.round(normal,2).tolist()}')
    n[i] = normal
    fixed.append(i)
assert len(fixed) == 5

# 2) Upper-back dents: lift each vertex a fraction of its measured sink, capped
#    at 0.4mm, then rebuild the normals of the touched vertices and their ring.
DENTS = [[-71.1, 1339.2, -135.9], [71.1, 1339.2, -135.9]]
moved = []
for point in DENTS:
    distance = np.linalg.norm(v - np.array(point), axis=1)
    i = int(distance.argmin())
    assert distance[i] < .5, (point, float(distance[i]))
    assert np.sum(distance < .01) == 1, ('ambiguous', point)
    ring = sorted({j for k in adj[i] for j in f[k]} - {i})
    normal = np.zeros(3)
    for k in adj[i]:
        if okf[k]:
            normal += q[k]
    normal /= np.linalg.norm(normal)
    depth = float(np.mean((v[ring] - v[i]) @ normal))
    lift = min(max(-depth * .5, 0), .4)
    print(f'dent v{i} depth={depth:.2f}mm lift={lift:.2f}mm')
    v[i] = v[i] + normal * lift
    moved.append(i)
assert len(moved) == 2

# Rebuild normals for every vertex whose position or normal changed, plus rings.
touched = set(fixed) | set(moved)
for i in list(touched):
    touched.update({j for k in adj[i] for j in f[k]})
p = v[f]
q2 = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area2 = np.linalg.norm(q2, axis=1) / 2
okf2 = area2 > 1e-7
for i in touched:
    vec = np.zeros(3)
    for k in adj[i]:
        if okf2[k]:
            vec += q2[k]
    if np.linalg.norm(vec) > 1e-6:
        n[i] = vec / np.linalg.norm(vec)

displacement = float(np.linalg.norm(v - io.read_glb('reported_spots_repaired.glb')[0], axis=1).max())
print('Max displacement mm:', displacement)
assert displacement < .41
assert np.isfinite(n).all()

io.write_glb(ROOT / 'tools/_qa_models/dimples_softened.glb',
             'reported_spots_repaired.glb', v, n, f)
print('Exported', len(v), len(f))
