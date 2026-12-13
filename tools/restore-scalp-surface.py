"""Restore the original scalp connectivity before closing its real small holes."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.tools/mesh-libs'))
import numpy as np,trimesh
from scipy.spatial import cKDTree
import mapbox_earcut
orig=trimesh.load(ROOT/'tools/_qa_models/before_spots.glb',force='mesh')
m=trimesh.load(ROOT/'tools/_qa_models/final_skin_indexed.glb',force='mesh')
def region(p):
 return p[1]>1694 and abs(p[0])<33 and -59<p[2]<34
_,nearest=cKDTree(m.vertices).query(orig.vertices)
sel=np.array([region(p) for p in orig.triangles_center])
restored=nearest[orig.faces[sel]]
print('restore original scalp faces',len(restored),flush=True)
removed=np.array([region(p) for p in m.triangles_center])
v=m.vertices.copy();f=np.vstack([m.faces[~removed],restored])
# Weld exact positions only; preserve all original surface coordinates.
_,idx,inv=np.unique(np.round(v.astype(np.float64),5),axis=0,return_index=True,return_inverse=True)
v=v[idx];f=inv[f]
f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,2]!=f[:,0])]
e=np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1)
u,c=np.unique(e,axis=0,return_counts=True)
g={}
for a,b in u[c==1]:
 a=int(a);b=int(b)
 if a==b or not(region(v[a]) and region(v[b])):continue
 g.setdefault(a,[]).append(b);g.setdefault(b,[]).append(a)
seen=set();added=[]
for first in g:
 if first in seen:continue
 st=[first];seen.add(first);component=[]
 while st:
  a=st.pop();component.append(a)
  for b in g[a]:
   if b not in seen:seen.add(b);st.append(b)
 if not all(len(g[a])==2 for a in component):
  junction=[a for a in component if len(g[a])==4]
  if len(junction)!=1:
   print('unsupported scalp boundary',len(component),flush=True);continue
  j=junction[0];walks=[]
  for start in g[j]:
   order=[j,start]
   while order[-1]!=j and len(order)<60:
    nxt=[a for a in g[order[-1]] if a!=order[-2]]
    if not nxt:break
    order.append(nxt[0])
   if order[-1]==j:walks.append(order[:-1])
  # Two closed loops share the central vertex; split each loop's first edge.
  if len(walks)!=4:
   print('unresolved scalp junction',len(walks),flush=True);continue
  # Each half-loop returns to the shared central vertex. Join front and rear
  # halves by their adjacent endpoints, rather than making a cross-head fan.
  walks.sort(key=lambda q:float(v[q[1],2]))
  loops=[]
  for k in range(0,len(walks),2):
   a=walks[k];b=walks[k+1]
   # Both start and end at the shared vertex; reverse one half before joining.
   loops.append(a+b[-2:0:-1])
  print('split shared scalp vertex into',[(len(q),round(float(v[q,2].mean()),2)) for q in loops],flush=True)
  for order in loops:
   p=v[order];center=p.mean(0)
   tri=mapbox_earcut.triangulate_float64(p[:,[0,2]],np.array([len(p)],dtype=np.uint32)).reshape(-1,3)
   print('split cap',len(order),'triangles',len(tri),flush=True)
   for face in np.asarray(order,dtype=np.int64)[tri]:
    pts=v[face];n=np.cross(pts[1]-pts[0],pts[2]-pts[0])
    if n[1]<0:face[1],face[2]=face[2],face[1]
    added.append(face)
  continue
 order=[first,g[first][0]]
 while order[-1]!=first and len(order)<100:
  nxt=[a for a in g[order[-1]] if a!=order[-2]]
  if not nxt:break
  order.append(nxt[0])
 if order[-1]!=first:continue
 order=order[:-1]
 p=v[order];center=p.mean(0)
 print('boundary',len(order),'center',np.round(center,2),flush=True)
 if len(order)<3 or len(order)>40:continue
 # The scalp is predominantly horizontal; retain each original boundary height.
 tri=mapbox_earcut.triangulate_float64(p[:,[0,2]],np.array([len(p)],dtype=np.uint32)).reshape(-1,3)
 if len(tri)==0:
  print('non-projectable boundary retained',flush=True);continue
 for face in np.asarray(order,dtype=np.int64)[tri]:
  pts=v[face];n=np.cross(pts[1]-pts[0],pts[2]-pts[0])
  if n[1]<0:face[1],face[2]=face[2],face[1]
  added.append(face)
  print('cap',face,'n',np.round(n/max(np.linalg.norm(n),1e-12),3),flush=True)
if added:f=np.vstack([f,np.array(added,dtype=np.int64)])
out=trimesh.Trimesh(vertices=v,faces=f,process=False)
out.remove_unreferenced_vertices()
out.export(ROOT/'tools/_qa_models/scalp_original_repaired.glb',include_normals=True)
print('wrote',len(out.vertices),len(out.faces),'zero',sum(out.area_faces<1e-5),flush=True)
