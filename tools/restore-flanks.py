"""Restore exact original thigh faces; rebuild only the central perineal transition."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.tools/mesh-libs'))
import numpy as np,trimesh
from scipy.spatial import cKDTree
orig=trimesh.load(ROOT/'tools/_qa_models/original.glb',force='mesh')
m=trimesh.load(ROOT/'data/acu361/skin.glb',force='mesh')
d,i=cKDTree(orig.vertices).query(m.vertices)
lookup={int(k):int(j) for j,k in enumerate(i) if d[j]<.01}
def region(p):
 return abs(p[0])>24 and abs(p[0])<72 and 675<p[1]<890 and p[2]>8
restored=[]
for f in orig.faces:
 p=orig.vertices[f].mean(0)
 if not region(p):continue
 if all(int(v) in lookup for v in f):restored.append([lookup[int(v)] for v in f])
removed=np.array([region(p) for p in m.triangles_center])
print('replace side patch faces',sum(removed),'with original',len(restored),flush=True)
faces=np.vstack([m.faces[~removed],np.array(restored,dtype=np.int64)])
out=trimesh.Trimesh(vertices=m.vertices.copy(),faces=faces,process=False)
out.remove_unreferenced_vertices()
# Explicit index welding, no old cached unique-edge map.
v=np.round(out.vertices.astype(np.float64),4)
_,idx,inv=np.unique(v,axis=0,return_index=True,return_inverse=True)
out=trimesh.Trimesh(vertices=out.vertices[idx],faces=inv[out.faces],process=False)
out.export(ROOT/'tools/_qa_models/flank_restored.glb',include_normals=True)
print('wrote',len(out.vertices),len(out.faces),'zero',sum(out.area_faces<1e-5),flush=True)
