"""Restore the original chest only, retaining the smooth groin and thighs."""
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
current = io.read_glb('smooth_body_original_head.glb')
distance, index = cKDTree(current[0]).query(original[0])
centers = original[0][original[2]].mean(1)
restore = (centers[:, 1] > 1200) & (centers[:, 1] < 1300) & (abs(centers[:, 0]) < 165) & (centers[:, 2] > 65)
vertices = original[0][original[2][restore]]
print('Original chest faces:', restore.sum())
print('Maximum nearest-vertex difference:', np.linalg.norm(vertices - current[0][index[original[2][restore]]], axis=1).max())
keep_centers = current[0][current[2]].mean(1)
keep = ~((keep_centers[:, 1] > 1200) & (keep_centers[:, 1] < 1300) & (abs(keep_centers[:, 0]) < 165) & (keep_centers[:, 2] > 65))
faces = np.vstack([current[2][keep], index[original[2][restore]]])
normals = current[1].copy()
matching = distance < .0005
normals[index[matching]] = original[1][matching]
io.write_glb(ROOT / 'tools/_qa_models/smooth_legs_original_chest.glb', 'smooth_body_original_head.glb', current[0], normals, faces)
print('Body faces retained:', keep.sum())
