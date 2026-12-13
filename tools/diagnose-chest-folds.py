"""Inspect the measured chest crease geometry without modifying the face."""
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

names = ['original', 'before_final_skin', 'current_clean', 'smooth_body_original_head']
points = [[-107.53, 1246.11, 117.996], [106.25, 1244.28, 117.63], [22.35, 1252.24, 122.46]]
for name in names:
    vertices, normals, faces = io.read_glb(name + '.glb')
    print('\n', name, len(vertices), len(faces), flush=True)
    for point in points:
        near = np.flatnonzero(np.linalg.norm(vertices - point, axis=1) < 1)
        print('near', point, 'vertex ids', near.tolist(), flush=True)
        if name == 'smooth_body_original_head':
            for i in near:
                fs = np.flatnonzero(np.any(faces == i, axis=1))
                print('vertex', i, vertices[i], 'normal', normals[i])
                for f in fs:
                    p = vertices[faces[f]]
                    print('face', f, faces[f].tolist(), 'center', p.mean(0), 'normal', np.cross(p[1]-p[0], p[2]-p[0]))
        else:
            distance, closest = cKDTree(vertices).query(point)
            adjacent = np.flatnonzero(np.any(faces == closest, axis=1))
            print('closest', vertices[closest], 'distance', distance, 'faces', adjacent.tolist(), flush=True)
            for f in adjacent:
                p = vertices[faces[f]]
                print('face', f, faces[f].tolist(), 'center', p.mean(0), 'normal', np.cross(p[1]-p[0], p[2]-p[0]), flush=True)
