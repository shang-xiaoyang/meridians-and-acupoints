"""Inspect the 10mm crown hole and the two eye/face holes (original vs final)."""
import sys
from pathlib import Path
from collections import defaultdict

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np

CROWN = np.array([0.0, 1707.5, -2.2])
FACE = np.array([0.0, 1528.0, 96.9])

for name in sys.argv[1:]:
    v, n, f = io.read_glb(name)
    print(f'\n{name}: verts={len(v)} faces={len(f)}')
    for label, c in (('crown', CROWN), ('face', FACE)):
        d = np.linalg.norm(v - c, axis=1)
        ids = np.flatnonzero(d < 14)
        if len(ids) == 0:
            print(f'  {label}: no vertices within 14mm')
            continue
        pts = v[ids]
        print(f'  {label}: {len(ids)} verts within 14mm, y range '
              f'{pts[:,1].min():.1f}-{pts[:,1].max():.1f}, r max '
              f'{np.linalg.norm(pts - c, axis=1).max():.2f}')
        # faces touching these vertices
        s = set(int(i) for i in ids)
        fs = [k for k, fa in enumerate(f) if s.intersection(int(i) for i in fa)]
        print(f'    faces touching: {len(fs)}')
        # normal direction: outward?
        p = pts - c
        nn = np.linalg.norm(p, axis=1)
        out = p / np.maximum(nn, 1e-9)[:, None]
        cos = np.einsum('ij,ij->i', n[ids], out)
        print(f'    normal·radial mean={cos.mean():+.2f} min={cos.min():+.2f}')
