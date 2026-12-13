"""Retain local body smoothing and restore exact original head connectivity."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
import numpy as np
import trimesh
from scipy.spatial import cKDTree

original = trimesh.load(ROOT / 'tools/_qa_models/original.glb', force='mesh')
body = trimesh.load(ROOT / 'tools/_qa_models/boundary_smooth.glb', force='mesh')
distance, nearest = cKDTree(body.vertices).query(original.vertices)
head_vertices = original.vertices[:, 1] > 1440
print('Head maximum match distance:', distance[head_vertices].max())
print('Head matches above .001 mm:', np.flatnonzero(head_vertices & (distance > .001)).tolist())
head_faces = original.triangles_center[:, 1] > 1450
restore = nearest[original.faces[head_faces]]
keep = body.triangles_center[:, 1] <= 1450
out = trimesh.Trimesh(
    vertices=body.vertices.copy(),
    faces=np.vstack([body.faces[keep], restore]),
    process=False,
)
out.remove_unreferenced_vertices()
out.export(ROOT / 'tools/_qa_models/original_face.glb', include_normals=True)
print('Exact head vertex match:', distance[head_vertices].max())
print('Original head faces restored:', len(restore))
print('Output:', len(out.vertices), len(out.faces), 'zero faces:', sum(out.area_faces < 1e-6))
