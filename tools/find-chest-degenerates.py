"""Locate only degenerate or inward-folded faces in the measured chest strip."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np

v, n, f = io.read_glb('smooth_legs_original_chest.glb')
p = v[f]
cross = np.cross(p[:, 1]-p[:, 0], p[:, 2]-p[:, 0])
area = np.linalg.norm(cross, axis=1)/2
center = p.mean(1)
normal = cross / np.maximum(np.linalg.norm(cross, axis=1, keepdims=True), 1e-20)
selected = (center[:, 1] > 1225) & (center[:, 1] < 1265) & (abs(center[:, 0]) < 140) & (center[:, 2] > 95)
print('Degenerate chest faces:')
for i in np.flatnonzero(selected & (area < .05)):
    print(i, 'area', area[i], 'center', center[i].tolist(), 'vertices', f[i].tolist(), p[i].tolist())
print('Inward chest faces:')
for i in np.flatnonzero(selected & (normal[:, 2] < 0)):
    print(i, 'area', area[i], 'center', center[i].tolist(), 'normal', normal[i].tolist(), 'vertices', f[i].tolist(), p[i].tolist())
