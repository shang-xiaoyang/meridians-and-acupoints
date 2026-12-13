"""Restore the original scalp topology, without any of the previous cap faces."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.tools/mesh-libs'))
import numpy as np,trimesh
from scipy.spatial import cKDTree
original=trimesh.load(ROOT/'tools/_qa_models/before_spots.glb',force='mesh')
m=trimesh.load(ROOT/'tools/_qa_models/boundary_smooth.glb',force='mesh')
def scalp(p):return p[1]>1694 and abs(p[0])<33 and -59<p[2]<34
_,nearest=cKDTree(m.vertices).query(original.vertices)
restore=nearest[original.faces[[scalp(p) for p in original.triangles_center]]]
keep=np.array([not scalp(p) for p in m.triangles_center])
out=trimesh.Trimesh(vertices=m.vertices.copy(),faces=np.vstack([m.faces[keep],restore]),process=False)
out.remove_unreferenced_vertices()
out.export(ROOT/'tools/_qa_models/scalp_before_cap.glb',include_normals=True)
print('output',len(out.vertices),len(out.faces),'zero',sum(out.area_faces<1e-5),flush=True)
