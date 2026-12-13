"""Compare a vertex in current vs its original counterpart: adjacency + patch."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np
from scipy.spatial import cKDTree


def build(v, f):
    p = v[f]
    q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    a = np.linalg.norm(q, axis=1) / 2
    u = np.zeros_like(q)
    u[a > 1e-7] = q[a > 1e-7] / (2 * a[a > 1e-7, None])
    adj = [[] for _ in v]
    for k, fa in enumerate(f):
        for i in fa:
            adj[i].append(k)
    return p, q, a, u, adj


v, n, f = io.read_glb('reported_spots_repaired.glb')
ov, on, of = io.read_glb('original.glb')
p, q, a, u, adj = build(v, f)
op, oq, oa, ou, oadj = build(ov, of)
tree = cKDTree(ov)
_, idx = tree.query(v)

for i in [int(x) for x in sys.argv[1:]]:
    oi = int(idx[i])
    for tag, V, N, A, U, ADJ, j in (('cur', v, n, a, u, adj, i), ('org', ov, on, oa, ou, oadj, oi)):
        fs = [k for k in ADJ[j] if A[k] > 1e-7]
        if not fs:
            print(f'{tag} v{j} no faces')
            continue
        uu = U[fs]
        print(f'{tag} v{j} {np.round(V[j],1).tolist()} faces={len(fs)} '
              f'patchmin={float((uu@uu.T).min()):.3f} cos={float(N[j]@uu.mean(0)/np.linalg.norm(uu.mean(0))):.2f}')
