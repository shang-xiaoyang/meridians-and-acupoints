"""Check only the thin upper-arm seam seen in the phone's chest view."""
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
normal = np.zeros_like(v)
for face in f:
    q = np.cross(v[face[1]] - v[face[0]], v[face[2]] - v[face[0]])
    if np.linalg.norm(q) > 1e-5:
        normal[face] += q
length = np.linalg.norm(normal, axis=1)
normal[length > 1e-5] /= length[length > 1e-5, None]
dot = (normal * n).sum(1)
region = ((v[:, 0] > 155) & (v[:, 0] < 200) &
          (v[:, 1] > 1100) & (v[:, 1] < 1250) &
          (v[:, 2] > -50) & (v[:, 2] < 40))
ids = np.flatnonzero(region & (dot < .7))
print('Local reversed-normal vertices:', len(ids))
for i in ids:
    adjacent = np.flatnonzero(np.any(f == i, axis=1))
    print('Vertex', i, 'position', np.round(v[i], 4).tolist(),
          'stored', np.round(n[i], 4).tolist(),
          'geometric', np.round(normal[i], 4).tolist(),
          'dot', round(float(dot[i]), 4), 'adjacent faces', adjacent.tolist())
