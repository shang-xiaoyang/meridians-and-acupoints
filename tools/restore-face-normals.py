"""Compare and preserve the original face's GLB shading seams directly."""
import json
import struct
from pathlib import Path
import sys
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
import numpy as np
from scipy.spatial import cKDTree

QA = ROOT / 'tools/_qa_models'


def read_glb(name):
    raw = (QA / name).read_bytes()
    length, kind = struct.unpack_from('<II', raw, 12)
    assert kind == 0x4E4F534A
    document = json.loads(raw[20:20 + length])
    binary = raw[28 + length:]
    def accessor(index):
        a = document['accessors'][index]
        view = document['bufferViews'][a['bufferView']]
        dtype = np.dtype({5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']])
        count = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        return np.ndarray(
            (a['count'], count), dtype=dtype, buffer=binary,
            offset=view.get('byteOffset', 0) + a.get('byteOffset', 0),
            strides=(view.get('byteStride', count * dtype.itemsize), dtype.itemsize),
        ).copy()
    primitive = document['meshes'][0]['primitives'][0]
    return (
        accessor(primitive['attributes']['POSITION']),
        accessor(primitive['attributes']['NORMAL']),
        accessor(primitive['indices']).reshape(-1, 3),
    )


def write_glb(path, source_name, vertices, normals, faces):
    source = (QA / source_name).read_bytes()
    length = struct.unpack_from('<I', source, 12)[0]
    document = json.loads(source[20:20 + length])
    position = np.asarray(vertices, dtype='<f4')
    normal = np.asarray(normals, dtype='<f4')
    indices = np.asarray(faces, dtype='<u4').reshape(-1)
    chunks = [position.tobytes(), normal.tobytes(), indices.tobytes()]
    offsets = np.cumsum([0] + [(len(c) + 3) // 4 * 4 for c in chunks])
    binary = b''.join(c + b'\0' * (-len(c) % 4) for c in chunks)
    document['buffers'] = [{'byteLength': len(binary)}]
    document['bufferViews'] = [
        {'buffer': 0, 'byteOffset': int(offsets[i]), 'byteLength': len(chunks[i])}
        for i in range(3)
    ]
    document['accessors'] = [
        {'bufferView': 0, 'componentType': 5126, 'count': len(position), 'type': 'VEC3',
         'min': position.min(0).tolist(), 'max': position.max(0).tolist()},
        {'bufferView': 1, 'componentType': 5126, 'count': len(normal), 'type': 'VEC3'},
        {'bufferView': 2, 'componentType': 5125, 'count': len(indices), 'type': 'SCALAR'},
    ]
    document['meshes'][0]['primitives'][0]['attributes'] = {'POSITION': 0, 'NORMAL': 1}
    document['meshes'][0]['primitives'][0]['indices'] = 2
    document['meshes'][0]['primitives'][0].pop('material', None)
    document.pop('materials', None)
    header = json.dumps(document, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    output = struct.pack('<III', 0x46546C67, 2, 28 + len(header) + len(binary))
    output += struct.pack('<II', len(header), 0x4E4F534A) + header
    output += struct.pack('<II', len(binary), 0x004E4942) + binary
    path.write_bytes(output)


original = read_glb('original.glb')
current = read_glb('boundary_smooth.glb')
before = read_glb('before_spots.glb')
distance, index = cKDTree(current[0]).query(original[0])
head = original[0][:, 1] > 1450
print('Original head vertices with exact match:', np.sum(head & (distance < .001)), '/', head.sum())
centers = original[0][original[2]].mean(1)
eye = (centers[:, 1] > 1570) & (centers[:, 1] < 1665) & (abs(centers[:, 0]) < 75) & (centers[:, 2] > 30)
faces = index[original[2][eye]]
print('Eye faces:', len(faces))
print('Retained identical eye faces in before_spots:', sum(np.any(np.all(before[2] == face, axis=1)) for face in faces))
print('Retained identical eye faces in current:', sum(np.any(np.all(current[2] == face, axis=1)) for face in faces))
# Exact positional duplicates are retained as distinct GLB vertices: they carry
# different original normals across the anatomical eyelid seam.
normal = current[1].copy()
match = distance < .0005
normal[index[match]] = original[1][match]
write_glb(QA / 'preserved_face_normals.glb', 'boundary_smooth.glb', current[0], normal, current[2])
print('Preserved original normals:', match.sum())
print('Eye vertex normal differences before/after:', np.abs(current[1][index[match & head]] - original[1][match & head]).mean())
