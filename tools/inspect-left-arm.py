"""Inspect only the remaining visible left-upper-arm triangle."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from importlib.util import spec_from_file_location,module_from_spec
spec=spec_from_file_location('skin_io',ROOT/'tools/restore-face-normals.py')
io=module_from_spec(spec);spec.loader.exec_module(io)
import numpy as np
from scipy.spatial import cKDTree
v,n,f=io.read_glb('arm_folds_repaired.glb')
point=np.array([-193.236832,1289.848726,16.825979])
c=v[f].mean(1)
for i in np.flatnonzero(np.linalg.norm(c-point,axis=1)<16):
 p=v[f[i]];q=np.cross(p[1]-p[0],p[2]-p[0]);length=np.linalg.norm(q)
 if length>1e-5:q/=length
 print('face',i,'center',np.round(c[i],3),'area',round(length/2,3),'normal',np.round(q,3),'verts',np.round(p,3).tolist(),flush=True)
print('near vertices')
for i in cKDTree(v).query(point,k=16)[1]:
 print(i,np.round(v[i],3).tolist(),'normal',np.round(n[i],3).tolist(),flush=True)
