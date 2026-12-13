"""Remove only the measured chest-crease folds and reconnect their small holes."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np
from scipy.spatial import cKDTree

v, n, f = io.read_glb('smooth_legs_original_chest.glb')
p = v[f]
center = p.mean(1)
cross = np.cross(p[:, 1]-p[:, 0], p[:, 2]-p[:, 0])
area = np.linalg.norm(cross, axis=1)/2
normal = cross / np.maximum(np.linalg.norm(cross, axis=1, keepdims=True), 1e-20)
chest = (center[:, 1] > 1215) & (center[:, 1] < 1265) & (abs(center[:, 0]) < 140) & (center[:, 2] > 95)
# Exact narrow, rear-facing paired folds at x=112.09, y=1241.38, z=106.52.
fold = chest & (normal[:, 2] < -.7) & (area < 15)
# Degenerate triangles in the same measured strip can share incorrect normals.
degenerate = chest & (area < .05)
remove = fold | degenerate
assert fold.sum() == 2 and degenerate.sum() == 12
print('Remove two inward folds:', np.flatnonzero(fold).tolist())
print('Remove local degenerate faces:', np.flatnonzero(degenerate).tolist())
f = f[~remove]
# Weld only coincident vertices in that strip, preserving all other seams.
strip = (v[:, 1] > 1215) & (v[:, 1] < 1265) & (abs(v[:, 0]) < 140) & (v[:, 2] > 95)
for point in [[-107.200645,1248.171875,112.036285],[107.200645,1248.171875,112.036278],[-22.347967,1252.235840,122.463379],[22.347971,1252.235961,122.463379]]:
    ids=np.flatnonzero(strip & (np.linalg.norm(v-point,axis=1)<.001))
    print('Weld local coincident vertices',ids.tolist())
    if len(ids)>1:f[f==ids[1]]=ids[0]
# Re-triangulate only the two small holes left by the rear-facing folds.
for sign in [-1,1]:
    points=np.array([[sign*107.200645,1248.171875,112.036285],[sign*110.958809,1241.494019,107.395775],[sign*118.103226,1234.488770,100.124245]])
    ids=cKDTree(v).query(points)[1]
    hole=[ids]
    boundary={tuple(sorted((int(a),int(b)))) for face in f for a,b in zip(face,face[[1,2,0]])}
    for a,b in zip(ids,ids[[1,2,0]]):
        if tuple(sorted((int(a),int(b)))) not in boundary:
            print('Chest fold edge already present',a,b)
            hole=[]
    for face in hole:
        p=v[face]
        if np.cross(p[1]-p[0],p[2]-p[0])[2]<0:face[[1,2]]=face[[2,1]]
        f=np.vstack([f,face])
# Local outward normals from the connected chest surface, not the stale fold normals.
for point in [[-105.5,1244.6,118.3],[105.5,1244.6,118.3],[-22.348,1252.236,122.463],[22.348,1252.236,122.463]]:
    ids=np.flatnonzero(np.linalg.norm(v-point,axis=1)<.01)
    for i in ids:
        adjacent=f[np.any(f==i,axis=1)]
        p=v[adjacent]
        q=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
        q=q[np.linalg.norm(q,axis=1)>1e-5]
        normal=q.sum(0)
        if np.linalg.norm(normal)>.001:n[i]=normal/np.linalg.norm(normal)
# Only degenerate faces in the explicitly measured strip are removed.
p=v[f]
center=p.mean(1)
area=np.linalg.norm(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]),axis=1)/2
keep=~((center[:,1]>1225)&(center[:,1]<1265)&(abs(center[:,0])<140)&(center[:,2]>95)&(area<.05))
f=f[keep]
io.write_glb(ROOT/'tools/_qa_models/chest_crease_repaired.glb','smooth_legs_original_chest.glb',v,n,f)
print('Exported chest candidate:',len(v),len(f))
