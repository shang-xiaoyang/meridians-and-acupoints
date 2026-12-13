"""Colour the skin by view-space N·V to tell back-facing geometry from dark shading."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np
import struct, json, base64

SRC, OUT = sys.argv[1], sys.argv[2]
v, n, f = io.read_glb(SRC)
cam = np.array([float(x) for x in sys.argv[3].split(',')])
view = cam / np.linalg.norm(cam)
nrm = np.linalg.norm(n, axis=1, keepdims=True)
u = n / np.maximum(nrm, 1e-9)
nv = u @ view
# red = faces away from camera (N·V<0), green = grazing, blue = facing
col = np.zeros((len(v), 4), dtype=np.float32)
col[:, 3] = 1
col[:, 0] = np.clip(-nv, 0, 1)
col[:, 2] = np.clip(nv, 0, 1)
col[:, 1] = np.clip(1 - np.abs(nv) * 2, 0, 1) * .6
col8 = (col * 255).astype(np.uint8)
# splice COLOR_0 into the glTF JSON/binary of a copy of the source
data = bytearray(open(ROOT / 'tools/_qa_models' / SRC, 'rb').read())
magic, ver, length = struct.unpack_from('<III', data, 0)
off = 12
chunks = []
while off < length:
    clen, ctype = struct.unpack_from('<II', data, off)
    chunks.append((ctype, bytes(data[off + 8:off + 8 + clen])))
    off += 8 + clen
js = json.loads(chunks[0][1].decode('utf-8').rstrip('\x00 '))
bin_ = bytearray(chunks[1][1])
while len(bin_) % 4:
    bin_.append(0)
acc = js['accessors']
bufv = js['bufferViews']
bstart = len(bin_)
bin_ += col8.tobytes()
bufv.append({'buffer': 0, 'byteOffset': bstart, 'byteLength': len(col8.tobytes()),
             'target': 34962})
acc.append({'bufferView': len(bufv) - 1, 'componentType': 5121, 'count': len(v),
            'type': 'VEC4', 'normalized': True,
            'min': [0, 0, 0, 1], 'max': [1, 1, 1, 1]})
for prim in js['meshes'][0]['primitives']:
    prim['attributes']['COLOR_0'] = len(acc) - 1
for m in js.get('materials', []):
    m.pop('pbrMetallicRoughness', None)
    m['pbrMetallicRoughness'] = {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 1}
    m['emissiveFactor'] = [0, 0, 0]
jsb = json.dumps(js).encode('utf-8')
while len(jsb) % 4:
    jsb += b' '
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(jsb) + 8 + len(bin_))
out += struct.pack('<II', len(jsb), 0x4E4F534A) + jsb
out += struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_)
open(ROOT / 'tools/_qa_models' / OUT, 'wb').write(out)
print('nv<0 verts:', int((nv < 0).sum()), 'of', len(v))
print('wrote', OUT)
