"""Repair only defects introduced by earlier edits: zero-area faces and isolated flipped normals."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np

v, n, f = io.read_glb('arm_folds_repaired.glb')

p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
areas = np.linalg.norm(q, axis=1) / 2
zero = areas < 1e-7
print('Zero-area faces:', int(zero.sum()))
f = f[~zero]
q = q[~zero]
areas = areas[~zero]

unit = q / (2 * areas[:, None])
adj = [[] for _ in v]
for k, face in enumerate(f):
    for i in face:
        adj[i].append(k)

normal = np.zeros_like(v)
for face, vec in zip(f, q):
    normal[face] += vec
length = np.linalg.norm(normal, axis=1)
ok = length > 1e-6
normal[ok] /= length[ok, None]

# Only the three regions the user circled. A genuine flipped vertex sits on an
# otherwise smooth patch: its adjacent faces agree with each other, and the
# stored normal opposes all of them. Anything else (seams, double layers) is left.
REGIONS = [
    ('hip',   (v[:, 1] > 800) & (v[:, 1] < 1000) & (np.abs(v[:, 0]) > 120) & (v[:, 2] > -20)),
    ('back',  (v[:, 1] > 1250) & (v[:, 1] < 1450) & (v[:, 2] < -60)),
    ('flank', (v[:, 1] > 1080) & (v[:, 1] < 1360) & (np.abs(v[:, 0]) > 130)),
]
fixed = []
for label, mask in REGIONS:
    for i in np.flatnonzero(mask):
        if not ok[i] or len(adj[i]) < 2:
            continue
        faces = adj[i]
        dots = unit[faces] @ unit[faces].T
        if dots.min() < .3:          # not a single smooth patch
            continue
        if not np.all(unit[faces] @ n[i] < -.5):
            continue
        print(f'  {label} v{i} {np.round(v[i], 1).tolist()} '
              f'{np.round(n[i], 2).tolist()} -> {np.round(normal[i], 2).tolist()}')
        n[i] = normal[i]
        fixed.append(int(i))

zero_normals = np.flatnonzero(np.linalg.norm(n, axis=1) < .5)
for i in zero_normals:
    if ok[i]:
        print('  zero-normal v', int(i), '->', np.round(normal[i], 2).tolist())
        n[i] = normal[i]

print('Region flipped normals corrected:', len(fixed))

# The remaining flipped vertices sit on split seams, so a local recompute is not
# trustworthy. The original Z-Anatomy data already carries the correct normal
# for these exact vertices; restore it instead of inventing one.
import struct, json
ORIGINAL = r'D:\code\_xueweibiao_skin_backup_20261211\_skin_original.glb'
raw = Path(ORIGINAL).read_bytes()
length, kind = struct.unpack_from('<II', raw, 12)
assert kind == 0x4E4F534A
doc = json.loads(raw[20:20 + length])
binary = raw[28 + length:]
def oacc(index):
    a = doc['accessors'][index]
    view = doc['bufferViews'][a['bufferView']]
    dtype = np.dtype({5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']])
    count = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    return np.ndarray((a['count'], count), dtype=dtype, buffer=binary,
                      offset=view.get('byteOffset', 0) + a.get('byteOffset', 0),
                      strides=(view.get('byteStride', count * dtype.itemsize), dtype.itemsize)).copy()
prim = doc['meshes'][0]['primitives'][0]
ov = oacc(prim['attributes']['POSITION'])
on = oacc(prim['attributes']['NORMAL'])
from scipy.spatial import cKDTree
dist, idx = cKDTree(ov).query(v)
cur_ok = np.linalg.norm(n, axis=1) > .5
cur_vs_geo = np.einsum('ij,ij->i', n, normal)
org_vs_geo = np.einsum('ij,ij->i', on[idx], normal)
wrong = (dist < .01) & cur_ok & ok & (cur_vs_geo < 0) & (org_vs_geo > .5)
print('Normals restored from original data:', int(wrong.sum()))
for i in np.flatnonzero(wrong):
    print('  v', int(i), np.round(v[i], 1).tolist(),
          np.round(n[i], 2).tolist(), '->', np.round(on[idx[i]], 2).tolist())
    n[i] = on[idx[i]]

assert np.isfinite(n).all()
print('Remaining zero normals:', int((np.linalg.norm(n, axis=1) < .5).sum()))

io.write_glb(ROOT / 'tools/_qa_models/reported_spots_repaired.glb',
             'arm_folds_repaired.glb', v, n, f)
print('Exported', len(v), len(f))
