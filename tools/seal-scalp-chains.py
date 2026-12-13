"""Seal the remaining tiny scalp boundary chains independently."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.tools/mesh-libs'))
import numpy as np,trimesh
from collections import defaultdict
m=trimesh.load(ROOT/'tools/_qa_models/scalp_curved.glb',force='mesh')
v=m.vertices.copy();f=m.faces.copy()
e=np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1)
u,c=np.unique(e,axis=0,return_counts=True)
g=defaultdict(list)
for a,b in u[c==1]:
 a=int(a);b=int(b);p=v[a]
 if a==b or abs(p[0])>28 or p[1]<1698 or p[2]<-55 or p[2]>29:continue
 g[a].append(b);g[b].append(a)
seen=set();added=[]
for first in g:
 if first in seen:continue
 st=[first];seen.add(first);component=[]
 while st:
  a=st.pop();component.append(a)
  for b in g[a]:
   if b not in seen:seen.add(b);st.append(b)
 endpoints=[a for a in component if len(g[a])==1]
 if len(endpoints)!=2:
  print('not an open chain',component,flush=True);continue
 order=[endpoints[0]]
 previous=None
 while True:
  nxt=[a for a in g[order[-1]] if a!=previous]
  if not nxt:break
  previous=order[-1];order.append(nxt[0])
 # The missing connection is between the two endpoints. Triangulate the closed chain.
 points=v[order+[order[0]]]
 center=points.mean(0)
 if np.linalg.norm(points[0]-points[-1])<.001:continue
 print('close chain',len(order),'center',np.round(center,2),'endpoints',points[0],points[-1],flush=True)
 # Use the first non-collinear vertex to form a fan; no arbitrary far-away point.
 for i in range(1,len(order)-1):
  face=np.array([order[0],order[i],order[i+1]],dtype=np.int64)
  p=v[face];n=np.cross(p[1]-p[0],p[2]-p[0])
  if np.linalg.norm(n)<1e-7:continue
  if n[1]<0:face[1],face[2]=face[2],face[1]
  added.append(face)
  print('cap normal',np.round(n/np.linalg.norm(n),3),flush=True)
if added:f=np.vstack([f,added])
out=trimesh.Trimesh(vertices=v,faces=f,process=False)
out.remove_unreferenced_vertices()
out.export(ROOT/'tools/_qa_models/skin_final.glb',include_normals=True)
print('wrote',len(out.vertices),len(out.faces),'zero',sum(out.area_faces<1e-5),flush=True)
