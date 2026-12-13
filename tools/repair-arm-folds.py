"""Repair only the two measured arm shading folds, preserving the silhouette."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from importlib.util import spec_from_file_location,module_from_spec
spec=spec_from_file_location('skin_io',ROOT/'tools/restore-face-normals.py')
io=module_from_spec(spec);spec.loader.exec_module(io)
import numpy as np
from scipy.spatial import cKDTree

v,n,f=io.read_glb('chest_crease_repaired.glb')
original=io.read_glb('original.glb')
# The forearm vertex is at the right position but its stored normal points
# forward, whereas the outer forearm faces outward/backward at this location.
forearm=[158.610123,924.233643,-24.828075]
ids=np.flatnonzero(np.linalg.norm(v-forearm,axis=1)<.01)
assert len(ids)==1
adjacent=f[np.any(f==ids[0],axis=1)]
p=v[adjacent]
q=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
q=q[np.linalg.norm(q,axis=1)>1e-4]
normal=q.sum(0);normal/=np.linalg.norm(normal)
print('Forearm normal:',n[ids[0]],'->',normal)
n[ids[0]]=normal
# Smooth just the measured two-ring upper-arm fold, not the shoulder silhouette.
center=np.array([166.2,1294.4,17.2])
distance=np.linalg.norm(v-center,axis=1)
weights=np.exp(-(distance/7)**4)*.75
weights[distance>12]=0
adj=[set() for _ in v]
for face in f:
 for a,b in zip(face,face[[1,2,0]]):
  if a!=b:adj[a].add(b);adj[b].add(a)
initial=v.copy()
for _ in range(16):
 new=v.copy()
 for i in np.flatnonzero(weights>.001):
  delta=(v[list(adj[i])].mean(0)-v[i])*weights[i]
  length=np.linalg.norm(delta)
  if length>.12:delta*=.12/length
  new[i]=v[i]+delta
 v=new
print('Upper-arm maximum displacement:',np.linalg.norm(v-initial,axis=1).max())
# Recompute normals only for moved upper-arm vertices and their one-ring boundary.
affected=np.flatnonzero(np.linalg.norm(v-initial,axis=1)>.0001)
for i in set(affected)|{j for i in affected for j in adj[i]}:
 adjacent=f[np.any(f==i,axis=1)]
 p=v[adjacent]
 q=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
 q=q[np.linalg.norm(q,axis=1)>1e-4]
 if len(q):
  normal=q.sum(0)
  if np.linalg.norm(normal)>.001:n[i]=normal/np.linalg.norm(normal)
# The remaining visible upper-arm dark triangle also has a wrong vertex
# normal: its face points forward, but the stored normal points down/inward.
upper_point=[-196.857849,1297.453369,17.100588]
upper_ids=np.flatnonzero(np.linalg.norm(v-upper_point,axis=1)<.01)
assert len(upper_ids)==1
adjacent=f[np.any(f==upper_ids[0],axis=1)]
p=v[adjacent]
q=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
q=q[np.linalg.norm(q,axis=1)>1e-4]
normal=q.sum(0);normal/=np.linalg.norm(normal)
print('Other upper-arm normal:',n[upper_ids[0]],'->',normal)
n[upper_ids[0]]=normal
# The phone's straight-on chest view exposes one more wrong vertex normal
# immediately below that fold. Its five adjacent faces share a consistent
# outward normal; keep their positions and correct only this stored normal.
seam_point=[-214.706070,1279.937378,2.930538]
seam_ids=np.flatnonzero(np.linalg.norm(v-seam_point,axis=1)<.01)
assert len(seam_ids)==1
adjacent=f[np.any(f==seam_ids[0],axis=1)]
assert len(adjacent)==5
p=v[adjacent]
q=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
q=q[np.linalg.norm(q,axis=1)>1e-4]
normal=q.sum(0);normal/=np.linalg.norm(normal)
print('Upper-arm seam normal:',n[seam_ids[0]],'->',normal)
n[seam_ids[0]]=normal
# This narrow seam also contains a two-column strip whose stored normals face
# away from their actual outward-facing triangles. Recompute only vertices that
# are almost exactly antiparallel to all their adjacent face normals; preserve
# the anatomical boundary and all neighbouring normals elsewhere.
region=((v[:,0]>155)&(v[:,0]<200)&(v[:,1]>1100)&(v[:,1]<1250)&(v[:,2]>-50)&(v[:,2]<40))
reversed_ids=[]
for i in np.flatnonzero(region):
 adjacent=f[np.any(f==i,axis=1)]
 if not len(adjacent):continue
 p=v[adjacent]
 q=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
 length=np.linalg.norm(q,axis=1)
 if np.any(length<1e-5):continue
 dots=(q/length[:,None])@n[i]
 if np.all(dots<-.8):
  normal=q.sum(0);normal/=np.linalg.norm(normal)
  print('Upper-arm strip normal:',i,n[i],'->',normal)
  n[i]=normal
  reversed_ids.append(i)
assert len(reversed_ids)==20
io.write_glb(ROOT/'tools/_qa_models/arm_folds_repaired.glb','chest_crease_repaired.glb',v,n,f)
print('Exported',len(v),len(f),'moved vertices',len(affected))
