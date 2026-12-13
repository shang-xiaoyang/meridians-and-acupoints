"""Verify the bounded final arm edits without changing the model."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np

before = io.read_glb('before_arm_repair.glb')
after = io.read_glb('arm_folds_repaired.glb')
v, n, f = after
moved = np.flatnonzero(np.linalg.norm(v - before[0], axis=1) > .0001)
normals = np.flatnonzero(np.linalg.norm(n - before[1], axis=1) > .0001)
print('Vertices:', len(v), 'triangles:', len(f))
print('Indices unchanged:', np.array_equal(f, before[2]))
print('Moved positions:', len(moved), 'max displacement mm:',
      float(np.linalg.norm(v - before[0], axis=1).max()))
print('Normals changed:', len(normals))
print('Finite normals:', bool(np.isfinite(n).all()))
region = ((v[:, 0] > 155) & (v[:, 0] < 200) & (v[:, 1] > 1100) &
          (v[:, 1] < 1250) & (v[:, 2] > -50) & (v[:, 2] < 40))
reversed_vertices = []
for i in np.flatnonzero(region):
    adjacent = f[np.any(f == i, axis=1)]
    if not len(adjacent):
        continue
    p = v[adjacent]
    q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    length = np.linalg.norm(q, axis=1)
    if np.any(length < 1e-5):
        continue
    if np.all((q / length[:, None]) @ n[i] < -.8):
        reversed_vertices.append(int(i))
print('Remaining fully reversed normals in bounded arm strip:', reversed_vertices)
assert np.array_equal(f, before[2])
assert len(moved) == 3
assert not reversed_vertices
