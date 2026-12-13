"""Keep the local body smoothing; revert the whole head to the earlier mesh."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
import numpy as np
import trimesh
from scipy.spatial import cKDTree

before = trimesh.load(ROOT / 'tools/_qa_models/before_spots.glb', force='mesh')
current = trimesh.load(ROOT / 'tools/_qa_models/boundary_smooth.glb', force='mesh')
# No head vertex moved during body smoothing. Match original indices, not a
# newly welded/reordered mesh, to retain the earlier eyelids and eye rims.
distance, nearest = cKDTree(current.vertices).query(before.vertices)
head = before.vertices[:, 1] > 1450
if distance[head].max() > 1:
    raise RuntimeError(f'Unexpected head movement: {distance[head].max()}')
print('Head nearest-vertex differences above 0.01 mm:', np.sum(distance[head] > .01))
restore = nearest[before.faces[before.triangles_center[:, 1] > 1450]]
keep = current.triangles_center[:, 1] <= 1450
out = trimesh.Trimesh(
    vertices=current.vertices.copy(),
    faces=np.vstack([current.faces[keep], restore]),
    process=False,
)
out.remove_unreferenced_vertices()
out.export(ROOT / 'tools/_qa_models/natural_face.glb', include_normals=True)
print('Kept body faces:', keep.sum(), 'restored head faces:', len(restore))
print('Maximum original head vertex movement:', distance[head].max())
print('Exported:', len(out.vertices), len(out.faces))
