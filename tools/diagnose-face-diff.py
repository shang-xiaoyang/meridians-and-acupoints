"""Locate degenerate faces and current/original face differences by region."""
import json
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(r'D:\code\xueweibiao') / '.tools/mesh-libs'))
import numpy as np

CURRENT = r'D:\code\xueweibiao\data\acu361\skin.glb'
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
areas = np.array([np.linalg.norm(np.cross(v[a[1]] - v[a[0]], v[a[2]] - v[a[0]])) / 2 for a in f])
centers = v[f].mean(1)
deg = np.flatnonzero(areas < 1e-5)
print('degenerate faces:', len(deg))
for i in deg:
    c = centers[i]
    print(' face', int(i), 'center', np.round(c, 1).tolist(), 'area', round(float(areas[i]), 8),
          'verts', np.round(v[f[i]], 1).tolist())
print('\nzero-normal vertices:', np.flatnonzero(np.linalg.norm(n, axis=1) < .5).tolist())

# Compare triangle sets by rounded vertex coordinates.
def keys(verts, faces):
    rounded = np.round(verts, 2)
    return set(tuple(sorted(map(tuple, rounded[face]))) for face in faces)

ck = keys(v, f)
ok = keys(ov, of)
missing = ok - ck
added = ck - ok
print('\noriginal triangles missing from current:', len(missing))
print('current triangles not in original:', len(added))
buckets = {}
for tri in list(missing):
    y = sum(p[1] for p in tri) / 3
    key = ('y>1450' if y > 1450 else '1250<y<1450' if y > 1250 else '900<y<1250' if y > 900 else 'y<900')
    buckets[key] = buckets.get(key, 0) + 1
print('missing by band:', buckets)
buckets = {}
for tri in list(added):
    y = sum(p[1] for p in tri) / 3
    key = ('y>1450' if y > 1450 else '1250<y<1450' if y > 1250 else '900<y<1250' if y > 900 else 'y<900')
    buckets[key] = buckets.get(key, 0) + 1
print('added by band:', buckets)
for tri in list(missing)[:10]:
    print('  missing', [list(p) for p in tri])
for tri in list(added)[:10]:
    print('  added  ', [list(p) for p in tri])
