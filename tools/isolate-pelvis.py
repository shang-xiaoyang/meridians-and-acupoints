"""Isolate the original outer skin around the pelvis for topology inspection."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.tools/mesh-libs'))
import numpy as np,trimesh
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
m=trimesh.load(ROOT/'tools/_qa_models/original.glb',force='mesh')
a=m.face_adjacency
g=coo_matrix((np.ones(len(a)),(a[:,0],a[:,1])),shape=(len(m.faces),len(m.faces)))
_,labels=connected_components(g,directed=False)
keep=np.ones(len(m.faces),dtype=bool)
for label in np.unique(labels):
 idx=np.flatnonzero(labels==label);p=m.triangles_center[idx];lo=p.min(0);hi=p.max(0)
 if len(idx)<1500 and lo[1]>650 and hi[1]<1000 and abs(lo[0])<140 and abs(hi[0])<140:
  print('exclude small pelvis component',len(idx),np.round(lo,1),np.round(hi,1),flush=True)
  keep[idx]=False
out=trimesh.Trimesh(vertices=m.vertices.copy(),faces=m.faces[keep],process=False)
out.remove_unreferenced_vertices()
out.export(ROOT/'tools/_qa_models/pelvis_outer.glb',include_normals=True)
print('outer skin',len(out.vertices),len(out.faces),flush=True)
