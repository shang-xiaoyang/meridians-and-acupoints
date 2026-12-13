"""Keep the smooth body candidate, with an untouched original head and neck."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np
from scipy.spatial import cKDTree

original = io.read_glb('original.glb')
current = io.read_glb('boundary_smooth.glb')
distance, index = cKDTree(current[0]).query(original[0])
head = original[0][:, 1] > 1390
print('Original head exact matches:', np.sum(head & (distance < .001)), '/', head.sum())
assert np.sum(head & (distance > .001)) < 8
head_faces = original[0][original[2]].mean(1)[:, 1] > 1450
keep = current[0][current[2]].mean(1)[:, 1] <= 1450
faces = np.vstack([current[2][keep], index[original[2][head_faces]]])
normals = current[1].copy()
normal_match = distance < .0005
normals[index[normal_match]] = original[1][normal_match]
io.write_glb(
    ROOT / 'tools/_qa_models/smooth_body_original_head.glb',
    'boundary_smooth.glb', current[0], normals, faces,
)
print('Body faces retained:', keep.sum())
print('Original head faces restored:', head_faces.sum())
print('Original head maximum movement:', distance[head].max())
