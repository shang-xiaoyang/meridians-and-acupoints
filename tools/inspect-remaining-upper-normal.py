"""Inspect the last phone-visible upper-arm shading seam without changing geometry."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np

v, n, f = io.read_glb('arm_folds_repaired.glb')
point = np.array([-214.70606994628906, 1279.9373779296875, 2.9305381774902344])
ids = np.flatnonzero(np.linalg.norm(v - point, axis=1) < .001)
assert len(ids) == 1
vid = ids[0]
print('Vertex', vid, 'position', v[vid], 'normal', n[vid])
q = []
for face_id in np.flatnonzero(np.any(f == vid, axis=1)):
    p = v[f[face_id]]
    normal = np.cross(p[1] - p[0], p[2] - p[0])
    area = np.linalg.norm(normal) / 2
    if area > 1e-5:
        normal /= 2 * area
    else:
        normal[:] = 0
    q.append(normal)
    print('Face', face_id, 'center', p.mean(0), 'area', area,
          'normal', normal, 'vertex normals', n[f[face_id]])
normal = np.asarray(q).sum(0)
normal /= np.linalg.norm(normal)
print('Area-weighted adjacent normal', normal)
