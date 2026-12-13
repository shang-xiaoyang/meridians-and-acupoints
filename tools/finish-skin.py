"""Finalize the verified skin and close the scalp along its original boundary."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.tools/mesh-libs'))
import numpy as np,trimesh
from scipy.spatial import cKDTree
import mapbox_earcut
original=trimesh.load(ROOT/'tools/_qa_models/before_spots.glb',force='mesh')
m=trimesh.load(ROOT/'tools/_qa_models/boundary_smooth.glb',force='mesh')
def scalp(p):return p[1]>1694 and abs(p[0])<33 and -59<p[2]<34
_,nearest=cKDTree(m.vertices).query(original.vertices)
restore=nearest[original.faces[[scalp(p) for p in original.triangles_center]]]
keep=np.array([not scalp(p) for p in m.triangles_center])
v=m.vertices.copy();f=np.vstack([m.faces[keep],restore])
# Resolve the original midline's coincident vertices before closing its small holes.
_,idx,inv=np.unique(np.round(v.astype(np.float64),4),axis=0,return_index=True,return_inverse=True)
v=v[idx];f=inv[f]
tree=cKDTree(v)
def vertex(point):
 d,i=tree.query(np.array(point,dtype=float))
 if d>.03:raise RuntimeError(f'Original scalp vertex not found: {point}, {d}')
 return int(i)
# True posterior/superior opening, from the original vertex sequence. The front
# and rear boundaries are not joined into a single fan across the head.
rear=[
 [0,1704.851,-48.662],[0,1708.208,-28.911],[.069,1708.904,-17.235],
 [2.262,1709.153,-16.688],[3.821,1708.979,-14.93],[4.7,1709.013,-11.659],
 [3.644,1708.995,-8.711],[2.609,1708.601,-7.158],[.062,1708.823,-6.779],
 [.019,1707.921,2.887],[-.009,1707.263,7.327],[.009,1707.263,7.327],
 [-.019,1707.921,2.887],[-.062,1708.823,-6.779],[-2.609,1708.601,-7.158],
 [-3.644,1708.995,-8.711],[-4.7,1709.013,-11.659],[-3.821,1708.979,-14.93],
 [-2.262,1709.153,-16.688],[-.069,1708.904,-17.235],[0,1708.208,-28.911],
]
ring=[vertex(p) for p in rear]
points=v[ring]
tri=mapbox_earcut.triangulate_float64(points[:,[0,2]],np.array([len(points)],dtype=np.uint32)).reshape(-1,3)
added=[np.asarray(ring,dtype=np.int64)[tri]]
# The small anterior loop shares the posterior cap's last midline edge.
front=[
 [-.43,1703.494,25.137],[-11.549,1702.953,24.415],[0,1703.701,23.93],
 [11.549,1702.953,24.415],[-.009,1707.263,7.327],[.009,1707.263,7.327],
]
a,b,c,d,e,g=[vertex(p) for p in front]
added.append(np.array([[a,b,c],[a,c,d],[a,e,g],[a,g,d]],dtype=np.int64))
for group in added:
 for face in group:
  p=v[face];n=np.cross(p[1]-p[0],p[2]-p[0])
  if n[1]<0:face[1],face[2]=face[2],face[1]
f=np.vstack([f,*added])
f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,2]!=f[:,0])]
out=trimesh.Trimesh(vertices=v,faces=f,process=False)
out.remove_unreferenced_vertices()
out.export(ROOT/'tools/_qa_models/final_skin.glb',include_normals=True)
print('original scalp faces',len(restore),'posterior cap',len(added[0]),'anterior cap',len(added[1]),flush=True)
print('output',len(out.vertices),len(out.faces),'zero faces',sum(out.area_faces<1e-5),'zero normals',sum(np.linalg.norm(out.vertex_normals,axis=1)<.5),flush=True)
