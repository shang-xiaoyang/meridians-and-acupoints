"""Compare hard shading edges (dihedral creases) in the head between original and current."""
import json
import struct
import sys
from collections import defaultdict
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


def creases(path, ymin=1440, angle=45):
    v, n, f = read_glb(path)
    normals = []
    areas = []
    for face in f:
        q = np.cross(v[face[1]] - v[face[0]], v[face[2]] - v[face[0]])
        area = np.linalg.norm(q) / 2
        areas.append(area)
        normals.append(q / (2 * area) if area > 1e-7 else np.zeros(3))
    normals = np.array(normals)
    areas = np.array(areas)
    edges = defaultdict(list)
    for k, face in enumerate(f):
        for a, b in ((face[0], face[1]), (face[1], face[2]), (face[2], face[0])):
            edges[(min(a, b), max(a, b))].append(k)
    hard = []
    for (a, b), faces in edges.items():
        if len(faces) != 2:
            continue
        f1, f2 = faces
        if areas[f1] < 1e-6 or areas[f2] < 1e-6:
            continue
        mid = (v[a] + v[b]) / 2
        if mid[1] < ymin:
            continue
        dot = float(np.clip(normals[f1] @ normals[f2], -1, 1))
        deg = float(np.degrees(np.arccos(dot)))
        if deg > angle:
            hard.append((deg, mid))
    return hard, len(f)


for label, path in (('current', CURRENT), ('original', ORIGINAL)):
    hard, nfaces = creases(path)
    print(f'\n=== {label}: faces={nfaces} hard head edges >45deg = {len(hard)}')
    hard.sort(key=lambda item: -item[0])
    for deg, mid in hard[:18]:
        print(f'   {deg:6.1f} deg at {np.round(mid, 1).tolist()}')
