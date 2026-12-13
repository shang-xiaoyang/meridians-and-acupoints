"""Inspect a handful of vertices: position, faces, total area, depth."""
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

v, n, f = io.read_glb(sys.argv[1])
adj = defaultdict(list)
for k, fa in enumerate(f):
    for i in fa:
        adj[i].append(k)
geo = np.zeros_like(v)
q = np.cross(v[f][:, 1] - v[f][:, 0], v[f][:, 2] - v[f][:, 0])
for fa, vec in zip(f, q):
    geo[fa] += vec
geo /= np.maximum(np.linalg.norm(geo, axis=1), 1e-9)[:, None]
for tok in sys.argv[2:]:
    i = int(tok)
    ks = adj[i]
    ring = sorted({j for k in ks for j in f[k]} - {i})
    depth = float(np.mean((v[ring] - v[i]) @ geo[i])) if ring else float('nan')
    tot = float(sum(np.linalg.norm(np.cross(v[f[k][1]] - v[f[k][0]], v[f[k][2]] - v[f[k][0]])) / 2 for k in ks))
    print(f'v{i} {np.round(v[i],1).tolist()} nfaces={len(ks)} area={tot:.2f} '
          f'depth={depth:+.2f} normal={np.round(n[i],2).tolist()}')
