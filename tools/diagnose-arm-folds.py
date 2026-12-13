"""Inspect the two ray-hit arm defects in the current formal GLB."""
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
for name,point in [('upper',[167.03,1296.56,22.70]),('forearm',[158.58,932.41,-23.60])]:
 print('\nREGION',name,flush=True)
 center=v[f].mean(1)
 near=np.flatnonzero(np.linalg.norm(center-point,axis=1)<12)
 for i in near:
  p=v[f[i]];q=np.cross(p[1]-p[0],p[2]-p[0]);length=np.linalg.norm(q)
  if length<1e-4:q[:]=0
  else:q/=length
  print('face',i,'center',np.round(center[i],3),'area',round(length/2,3),'normal',np.round(q,3),'verts',np.round(p,3).tolist(),flush=True)
 print('closest vertices',flush=True)
 for i in cKDTree(v).query(point,k=9)[1]:
  print(i,np.round(v[i],3).tolist(),'normal',np.round(n[i],3).tolist(),flush=True)
