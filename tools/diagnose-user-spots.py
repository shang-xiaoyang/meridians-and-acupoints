"""Compare user-reported defect regions between the original skin and the current model."""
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


REGIONS = [
    ('hip-outer', lambda v: (v[:, 1] > 800) & (v[:, 1] < 1000) & (np.abs(v[:, 0]) > 120) & (v[:, 2] > -20)),
    ('forehead', lambda v: (v[:, 1] > 1600) & (np.abs(v[:, 0]) < 90) & (v[:, 2] > 30)),
    ('nose', lambda v: (v[:, 1] > 1530) & (v[:, 1] < 1610) & (np.abs(v[:, 0]) < 45) & (v[:, 2] > 55)),
    ('jaw-neck', lambda v: (v[:, 1] > 1450) & (v[:, 1] < 1540) & (np.abs(v[:, 0]) < 100) & (v[:, 2] > 20)),
    ('upper-back', lambda v: (v[:, 1] > 1250) & (v[:, 1] < 1450) & (v[:, 2] < -60)),
    ('flank', lambda v: (v[:, 1] > 1080) & (v[:, 1] < 1360) & (np.abs(v[:, 0]) > 130)),
]


def analyse(name, path):
    v, n, f = read_glb(path)
    geo = np.zeros_like(v)
    areas = np.zeros(len(f))
    for k, face in enumerate(f):
        q = np.cross(v[face[1]] - v[face[0]], v[face[2]] - v[face[0]])
        areas[k] = np.linalg.norm(q) / 2
        geo[face] += q
    length = np.linalg.norm(geo, axis=1)
    ok = length > 1e-6
    geo[ok] /= length[ok, None]
    dot = (geo * n).sum(1)
    edges = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    edges = np.sort(edges, axis=1)
    uniq, counts = np.unique(edges, axis=0, return_counts=True)
    border = uniq[counts == 1]
    print('\n===', name, len(v), 'verts', len(f), 'faces')
    print('degenerate faces:', int((areas < 1e-5).sum()),
          ' zero normals:', int((np.linalg.norm(n, axis=1) < .5).sum()),
          ' border edges:', len(border))
    for label, pick in REGIONS:
        mask = pick(v)
        bad = np.flatnonzero(mask & (dot < -.5))
        deg = np.flatnonzero(mask[f].all(1) & (areas < 1e-5))
        print(f'  {label:11s} verts={int(mask.sum()):5d} reversed={len(bad):3d} degenerate_faces={len(deg)}')
        for i in bad[:6]:
            print('      v', int(i), np.round(v[i], 1).tolist(),
                  'stored', np.round(n[i], 2).tolist(),
                  'geo', np.round(geo[i], 2).tolist(), 'dot', round(float(dot[i]), 2))
    return v, n, f


cur = analyse('current', CURRENT)
org = analyse('original', ORIGINAL)
