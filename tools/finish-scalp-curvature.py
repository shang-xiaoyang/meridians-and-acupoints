"""Close scalp micro-openings with a curved, upward-facing local surface."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.tools/mesh-libs'))
import numpy as np,trimesh
import mapbox_earcut
m=trimesh.load(ROOT/'tools/_qa_models/scalp_original_repaired.glb',force='mesh')
v=m.vertices.copy();f=m.faces.copy()
bad=(m.triangles_center[:,1]>1702)&(abs(m.triangles_center[:,0])<23)&(m.triangles_center[:,2]>-52)&(m.triangles_center[:,2]<27)&(abs(m.face_normals[:,0])>.85)
print('remove lateral cap',np.flatnonzero(bad).tolist(),flush=True)
f=f[~bad]
# Weld exported near-coincident midline vertices before finding independent loops.
_,idx,inv=np.unique(np.round(v.astype(np.float64),4),axis=0,return_index=True,return_inverse=True)
v=v[idx];f=inv[f]
f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,2]!=f[:,0])]
e=np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1)
u,c=np.unique(e,axis=0,return_counts=True)
g={}
for a,b in u[c==1]:
 a=int(a);b=int(b);p=v[a]
 if a==b or abs(p[0])>28 or p[1]<1698 or p[2]<-55 or p[2]>29:continue
 g.setdefault(a,[]).append(b);g.setdefault(b,[]).append(a)
seen=set();new=[]
for first in g:
 if first in seen:continue
 stack=[first];seen.add(first);component=[]
 while stack:
  a=stack.pop();component.append(a)
  for b in g[a]:
   if b not in seen:seen.add(b);stack.append(b)
 if not all(len(g[a])==2 for a in component):
  print('non-simple remainder',[(a,len(g[a])) for a in component],flush=True);continue
 order=[first,g[first][0]]
 while order[-1]!=first and len(order)<100:
  nxt=[a for a in g[order[-1]] if a!=order[-2]]
  if not nxt:break
  order.append(nxt[0])
 if order[-1]!=first:continue
 order=order[:-1];p=v[order];center=p.mean(0)
 print('simple scalp loop',len(order),'center',center,flush=True)
 tri=mapbox_earcut.triangulate_float64(p[:,[0,2]],np.array([len(p)],dtype=np.uint32)).reshape(-1,3)
 if len(tri)==0:continue
 for face in np.asarray(order,dtype=np.int64)[tri]:
  pts=v[face];n=np.cross(pts[1]-pts[0],pts[2]-pts[0])
  if n[1]<0:face[1],face[2]=face[2],face[1]
  new.append(face)
if new:f=np.vstack([f,new])
out=trimesh.Trimesh(vertices=v,faces=f,process=False)
out.remove_unreferenced_vertices()
out.export(ROOT/'tools/_qa_models/scalp_curved.glb',include_normals=True)
print('wrote',len(out.vertices),len(out.faces),'zero',sum(out.area_faces<1e-5),flush=True)
