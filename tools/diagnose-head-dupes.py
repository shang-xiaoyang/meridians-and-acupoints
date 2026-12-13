"""Find co-located duplicate vertices whose normals disagree in the head region."""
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


def report(name, path):
    v, n, f = read_glb(path)
    used = np.unique(f)
    head = used[v[used, 1] > 1440]
    key = np.round(v[head], 2)
    order = np.lexsort((key[:, 2], key[:, 1], key[:, 0]))
    head, key = head[order], key[order]
    groups = []
    start = 0
    for i in range(1, len(head) + 1):
        if i == len(head) or not np.array_equal(key[i], key[start]):
            if i - start > 1:
                groups.append(head[start:i])
            start = i
    sharp = []
    for g in groups:
        normals = n[g]
        lengths = np.linalg.norm(normals, axis=1)
        valid = normals[lengths > .5] / lengths[lengths > .5, None]
        if len(valid) < 2:
            continue
        dots = valid @ valid.T
        worst = float(dots.min())
        if worst < .8:
            sharp.append((worst, g))
    sharp.sort()
    print(f'\n=== {name}: head used verts={len(head)} duplicate groups={len(groups)} sharp={len(sharp)}')
    for worst, g in sharp[:25]:
        print('  worst dot', round(worst, 3), 'count', len(g),
              'pos', np.round(v[g[0]], 1).tolist(), 'ids', g.tolist())
    return v, n, f, sharp


report('current', CURRENT)
report('original', ORIGINAL)
