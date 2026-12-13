"""Read only the measured small chest fold neighborhoods."""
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
o = io.read_glb('original.glb')
for point in [[-105.516, 1244.605, 118.318], [22.348, 1252.236, 122.463]]:
    print('\nREGION', point)
    center = v[f].mean(1)
    fs = np.flatnonzero(np.linalg.norm(center - point, axis=1) < 8)
    for i in fs:
        p = v[f[i]]
        normal = np.cross(p[1]-p[0], p[2]-p[0])
        area = np.linalg.norm(normal)/2
        print(i, f[i].tolist(), 'p', np.round(p,3).tolist(), 'center', np.round(center[i],3).tolist(), 'area', area, 'n', np.round(normal/(2*area) if area else normal,3).tolist())
    near = np.linalg.norm(v - point, axis=1) < 12
    for i in np.flatnonzero(near):
        if np.linalg.norm(v[i] - point) < 1:
            fs = np.flatnonzero(np.any(f == i, axis=1))
            face_normals=[]
            for face in fs:
                p=v[f[face]];q=np.cross(p[1]-p[0],p[2]-p[0]);l=np.linalg.norm(q)
                if l>1e-4:face_normals.append(q/l)
            print('VERTEX',i,np.round(v[i],4).tolist(),'stored',np.round(n[i],4).tolist(),'geometric',np.round(np.mean(face_normals,axis=0),4).tolist())
            original_close=cKDTree(o[0]).query(v[i],k=4)
            print('original neighbors',[(int(j),float(d),o[0][j].tolist(),o[1][j].tolist()) for d,j in zip(*original_close)])
