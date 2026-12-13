"""Flatten isolated pimples and fill isolated dents with a tiny displacement.

A vertex whose height above/below its one-ring is much larger than its
neighbours' is a modelling artifact, not anatomy. Move it a fraction of the way
to the ring plane, capped, then rebuild the ring normals.
"""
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

SRC = sys.argv[1] if len(sys.argv) > 1 else 'skin_final.glb'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'skin_pimples_fixed.glb'
CAP = float(sys.argv[3]) if len(sys.argv) > 3 else 1.6
RATIO = .5

v0, n, f = io.read_glb(SRC)
v = v0.copy()


def tables(V):
    q = np.cross(V[f][:, 1] - V[f][:, 0], V[f][:, 2] - V[f][:, 0])
    a = np.linalg.norm(q, axis=1) / 2
    g = np.zeros_like(V)
    for fa, vec in zip(f, q):
        g[fa] += vec
    g /= np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]
    return q, a, g


q, area, geo = tables(v)
adj = defaultdict(list)
for k, fa in enumerate(f):
    for i in fa:
        adj[i].append(k)
ring = {i: sorted({j for k in ks for j in f[k]} - {i}) for i, ks in adj.items()}

depth = {i: float(np.mean((v[r] - v[i]) @ geo[i])) for i, r in ring.items() if len(r) >= 4}

targets = []
for i, d in depth.items():
    nb = [abs(depth[j]) for j in ring[i] if j in depth]
    if not nb:
        continue
    mean_nb = float(np.mean(nb))
    if abs(d) > 1.2 and mean_nb < .4:
        targets.append((i, d, mean_nb))

print(f'targets: {len(targets)}')
for i, d, nb in sorted(targets, key=lambda t: -abs(t[1])):
    move = -d * RATIO
    move = max(-CAP, min(CAP, move))
    v[i] = v[i] + geo[i] * move
    print(f'  v{i:6d} {np.round(v0[i],1).tolist()} depth={d:+.2f} nbdepth={nb:.2f} '
          f'move={move:+.2f}mm')

touched = set()
for i, _, _ in targets:
    touched.add(i)
    touched.update(ring[i])
q2, area2, _ = tables(v)
for i in touched:
    ks = [k for k in adj[i] if area2[k] > 1e-7]
    vec = q2[ks].sum(0)
    if np.linalg.norm(vec) > 1e-9:
        n[i] = vec / np.linalg.norm(vec)

disp = np.linalg.norm(v - v0, axis=1)
print(f'moved: {int((disp > 1e-9).sum())}  max {float(disp.max()):.2f}mm')
io.write_glb(ROOT / 'tools/_qa_models' / OUT, SRC, v, n, f)
print('Exported', len(v), len(f))
