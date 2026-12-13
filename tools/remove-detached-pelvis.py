"""Keep original vertex identity while removing the detached genital shell."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.tools/mesh-libs'))
import numpy as np,trimesh
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
m=trimesh.load(ROOT/'tools/_qa_models/original.glb',force='mesh')
# Face adjacency preserves the component faces even where vertex indices are shared.
graph=coo_matrix((np.ones(len(m.face_adjacency)),(m.face_adjacency[:,0],m.face_adjacency[:,1])),shape=(len(m.faces),len(m.faces)))
n,labels=connected_components(graph,directed=False)
remove=np.zeros(len(m.faces),dtype=bool)
for label in range(n):
 idx=np.flatnonzero(labels==label);p=m.triangles_center[idx]
 if not 900<len(idx)<1300:continue
 lo=p.min(0);hi=p.max(0)
 if abs(lo[0])<40 and abs(hi[0])<40 and 710<lo[1]<740 and 825<hi[1]<850 and lo[2]>20 and hi[2]<125:
  print('remove component',len(idx),lo,hi,flush=True)
  remove[idx]=True
keep=~remove
out=trimesh.Trimesh(vertices=m.vertices.copy(),faces=m.faces[keep].copy(),process=False)
out.remove_unreferenced_vertices()
out.export(ROOT/'tools/_qa_models/clean_indexed.glb',include_normals=True)
print('wrote',len(out.vertices),len(out.faces),'degenerate',sum(out.area_faces<1e-5),flush=True)
for y in [725,750,775,800,825]:
 loc,_,_=out.ray.intersects_location(np.array([[0,y,200]]),np.array([[0,0,-1]]),multiple_hits=True)
 print('front center hits',y,np.round(loc,1).tolist(),flush=True)
