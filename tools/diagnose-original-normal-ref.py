"""Restore original normals wherever the current stored normal clearly disagrees."""
import json
import struct
import sys
from pathlib import Path

ROOT = Path(r'D:\code\xueweibiao')
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
import numpy as np
from scipy.spatial import cKDTree

CURRENT = r'D:\code\xueweibiao\tools\_qa_models\reported_spots_repaired.glb'
ORIGINAL = r'D:\code\_xueweibiao_skin_backup_20261211\_skin_original.glb'


def read_glb(path):
    raw = Path(path).read_bytes()
    length, kind = struct.unpack_from('<II', raw, 12)
    assert kind == 0x4E4F534A
    doc = json.loads(raw[20:20 + length])
    binary = raw[28 + length:]

    def acc(i):
        a = doc['accessors'][i]
        view = doc['bufferViews'][a['bufferView']]
        dtype = np.dtype({5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']])
        count = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        return np.ndarray(
            (a['count'], count), dtype=dtype, buffer=binary,
            offset=view.get('byteOffset', 0) + a.get('byteOffset', 0),
            strides=(view.get('byteStride', count * dtype.itemsize), dtype.itemsize),
        ).copy()

    prim = doc['meshes'][0]['primitives'][0]
    return (acc(prim['attributes']['POSITION']),
            acc(prim['attributes']['NORMAL']),
            acc(prim['indices']).reshape(-1, 3))


v, n, f = read_glb(CURRENT)
ov, on, of = read_glb(ORIGINAL)
dist, idx = cKDTree(ov).query(v)
matched = dist < .01
print('vertices matched to original:', int(matched.sum()), '/', len(v))

geo = np.zeros_like(v)
for face in f:
    geo[face] += np.cross(v[face[1]] - v[face[0]], v[face[2]] - v[face[0]])
length = np.linalg.norm(geo, axis=1)
ok = length > 1e-6
geo[ok] /= length[ok, None]

cur_ok = np.linalg.norm(n, axis=1) > .5
cur_vs_geo = np.einsum('ij,ij->i', n, geo)
org_vs_geo = np.einsum('ij,ij->i', on[idx], geo)
wrong_now = matched & cur_ok & ok & (cur_vs_geo < 0) & (org_vs_geo > .5)
print('current normals opposed to geometry while original agrees:', int(wrong_now.sum()))
for i in np.flatnonzero(wrong_now)[:40]:
    print('  v', int(i), np.round(v[i], 1).tolist(),
          'current', np.round(n[i], 2).tolist(),
          'original', np.round(on[idx[i]], 2).tolist(),
          'geo', np.round(geo[i], 2).tolist())
