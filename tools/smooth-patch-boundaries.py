"""Smooth only the measured groin patch boundaries; keep the leg silhouette."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.tools/mesh-libs'))
import numpy as np,trimesh
m=trimesh.load(ROOT/'tools/_qa_models/current_clean.glb',force='mesh')
v=m.vertices.copy();original=v.copy();n=len(v)
adj=[set() for _ in range(n)]
for f in m.faces:
 for a,b in zip(f,f[[1,2,0]]):
  a=int(a);b=int(b)
  if a!=b:adj[a].add(b);adj[b].add(a)
weights=np.zeros(n)
for i,(x,y,z) in enumerate(v):
 # The two uneven strips at the edge of the previous patch, not the central mound.
 side=np.exp(-((abs(x)-39)/17)**4)
 vertical=np.exp(-((y-793)/84)**6)
 front=np.exp(-((z-57)/27)**4)
 weights[i]=side*vertical*front
 # Actual ray-hit dark flakes at the inferior breast crease.
 if 82<abs(x)<137 and 1228<y<1262 and z>91:
  weights[i]=max(weights[i],.8*np.exp(-((abs(x)-108)/25)**4)*np.exp(-((y-1245)/16)**4))
weights*=.8
for _ in range(28):
 new=v.copy()
 for i in range(n):
  if weights[i]<.001 or not adj[i]:continue
  avg=v[list(adj[i])].mean(axis=0)
  delta=(avg-v[i])*weights[i]
  # Preserve gross shape; only high-frequency patch creases are smoothed.
  length=np.linalg.norm(delta)
  if length>.35:delta*=.35/length
  new[i]=v[i]+delta
 v=new
delta=v-original
print('max displacement',np.linalg.norm(delta,axis=1).max(),'mean selected',np.linalg.norm(delta[weights>.1],axis=1).mean(),flush=True)
m=trimesh.Trimesh(vertices=v,faces=m.faces.copy(),process=False)
m.export(ROOT/'tools/_qa_models/boundary_smooth.glb',include_normals=True)
print('wrote',len(m.vertices),len(m.faces),'zero',sum(m.area_faces<1e-5),flush=True)
