"""Finalize exported GLB indices without moving any normal skin vertex."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.tools/mesh-libs'))
import numpy as np,trimesh
m=trimesh.load(ROOT/'tools/_qa_models/boundary_smooth.glb',force='mesh')
v=m.vertices.copy();f=m.faces.copy()
# Weld only exact coincident exported vertices (including -0/+0).
_,idx,inv=np.unique(np.round(v.astype(np.float64),5),axis=0,return_index=True,return_inverse=True)
v=v[idx];f=inv[f]
# The one collinear triangle lies on the side of the left nostril.
keep=np.ones(len(f),dtype=bool)
for i in np.flatnonzero(m.area_faces<1e-5):
 center=m.triangles_center[i]
 if abs(center[0]+29.63)<.1 and abs(center[1]-1532.65)<.1 and abs(center[2]-83.82)<.1:
  keep[i]=False
  print('remove collinear nostril face',i,center,flush=True)
 else:
  print('retain anatomical crease',i,center,flush=True)
f=f[keep]
# No triangle may reference the same welded vertex twice.
f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,2]!=f[:,0])]
out=trimesh.Trimesh(vertices=v,faces=f,process=False)
out.remove_unreferenced_vertices()
out.export(ROOT/'tools/_qa_models/final_skin_indexed.glb',include_normals=True)
print('output',len(out.vertices),len(out.faces),'zero',sum(out.area_faces<1e-5),flush=True)
