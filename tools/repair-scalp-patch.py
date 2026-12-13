"""Replace only the mis-oriented scalp patch with a boundary-following surface."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.tools/mesh-libs'))
import numpy as np,trimesh
from scipy.spatial import cKDTree
from collections import defaultdict
import mapbox_earcut
orig=trimesh.load(ROOT/'tools/_qa_models/original.glb',force='mesh')
m=trimesh.load(ROOT/'data/acu361/skin.glb',force='mesh')
e=np.sort(orig.edges,axis=1);u,c=np.unique(e,axis=0,return_counts=True)
g=defaultdict(list)
for a,b in u[c==1]:
 a=int(a);b=int(b);g[a].append(b);g[b].append(a)
start=int(np.argmin(np.linalg.norm(orig.vertices-[0,1707.5,-2.2],axis=1)))
st=[start];seen={start};loop=[]
while st:
 a=st.pop();loop.append(a)
 for b in g[a]:
  if b not in seen:seen.add(b);st.append(b)
# Trace the cyclic boundary using its original adjacency.
ordered=[loop[0],g[loop[0]][0]]
while ordered[-1]!=ordered[0]:
 candidates=[v for v in g[ordered[-1]] if v!=ordered[-2]]
 ordered.append(candidates[0])
ordered=ordered[:-1]
_,nearest=cKDTree(m.vertices).query(orig.vertices[ordered])
print('original loop',len(ordered),'mapped unique',len(set(nearest.tolist())),flush=True)
# Remove the previously added scalp patch: faces entirely in the 2.5 mm scalp strip.
cent=m.triangles_center
bad=(cent[:,1]>1702)&(abs(cent[:,0])<23)&(cent[:,2]>-52)&(cent[:,2]<27)&(np.abs(m.face_normals[:,0])>.85)
print('remove side-facing scalp faces',np.flatnonzero(bad).tolist(),flush=True)
keep=~bad
# Also remove tiny cap fans that connect the original forehead loop to the center.
for i,f in enumerate(m.faces):
 p=m.vertices[f]
 if np.all((p[:,1]>1701)&(abs(p[:,0])<23)&(p[:,2]>-52)&(p[:,2]<27)) and np.linalg.norm(p.mean(0)-[0,1707.5,-2.2])<30:
  # Do not remove original surrounding skin, only faces with an upward-facing patch vertex at a scalp boundary.
  pass
v=m.vertices.copy();f=m.faces[keep].copy()
_,idx,inv=np.unique(np.round(v.astype(np.float64),5),axis=0,return_index=True,return_inverse=True)
v=v[idx];f=inv[f]
# Recover the remaining boundary near the scalp; exclude duplicate zero-length arcs.
e=np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1)
u,c=np.unique(e,axis=0,return_counts=True)
g=defaultdict(list)
for a,b in u[c==1]:
 a=int(a);b=int(b)
 if a==b:continue
 if abs(v[a,0])<25 and v[a,1]>1698 and -53<v[a,2]<28:g[a].append(b);g[b].append(a)
starts=[a for a in g if len(g[a])==2]
print('remaining scalp boundary verts',len(starts),flush=True)
if starts:
 first=starts[0];order=[first,g[first][0]]
 while order[-1]!=first and len(order)<100:
  nxt=[a for a in g[order[-1]] if a!=order[-2]]
  if not nxt:break
  order.append(nxt[0])
 if order[-1]!=first:raise RuntimeError('Scalp loop did not close')
 order=order[:-1]
 print('cap loop',len(order),np.round(v[order].mean(0),2),flush=True)
 p=v[order];center=p.mean(0)
 # Project the long, narrow scalp loop onto its dominant plane (XZ).
 # A YZ projection folds the loop because front and back share the same height.
 normal=np.array([0.,1.,0.])
 coords=p[:,[0,2]]
 tri=mapbox_earcut.triangulate_float64(coords,np.array([len(coords)],dtype=np.uint32)).reshape(-1,3)
 new=np.asarray(order,dtype=np.int64)[np.asarray(tri,dtype=np.int64)]
 for face in new:
  pts=v[face];n=np.cross(pts[1]-pts[0],pts[2]-pts[0])
  if np.dot(n,normal)<0:face[1],face[2]=face[2],face[1]
 f=np.vstack([f,new])
 print('new cap triangles',len(new),'normal',normal,flush=True)
out=trimesh.Trimesh(vertices=v,faces=f,process=False)
out.remove_unreferenced_vertices()
out.export(ROOT/'tools/_qa_models/scalp_repaired.glb',include_normals=True)
print('wrote',len(out.vertices),len(out.faces),'zero',sum(out.area_faces<1e-5),flush=True)
