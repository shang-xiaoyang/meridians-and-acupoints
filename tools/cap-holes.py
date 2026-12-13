"""Cap the open hole at the crown (and any other hole inside a given ball).

Fan-triangulate each boundary loop around its centroid, with winding chosen so
the new triangles face the same way as the loop's existing neighbours.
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

SRC = sys.argv[1]
OUT = sys.argv[2]
CENTERS = [tuple(float(x) for x in tok.split(',')) for tok in sys.argv[3].split(';')]
RADIUS = float(sys.argv[4]) if len(sys.argv) > 4 else 20.0

v, n, f = io.read_glb(SRC)
v = v.copy()
n = n.copy()
f = f.copy()

key = np.zeros(len(v), dtype=int)
pos = {}
for i, pt in enumerate(np.round(v, 3)):
    kk = tuple(pt)
    if kk not in pos:
        pos[kk] = len(pos)
    key[i] = pos[kk]
inv = {}
for i in range(len(v)):
    inv.setdefault(int(key[i]), i)
pf = key[f]

edge = defaultdict(int)
for fa in pf:
    for a, b in ((fa[0], fa[1]), (fa[1], fa[2]), (fa[2], fa[0])):
        edge[(int(a), int(b))] += 1
boundary = [e for e, c in edge.items() if c == 1]
badj = defaultdict(list)
for a, b in boundary:
    badj[a].append(b)
    badj[b].append(a)

# walk loops with orientation (a->b as stored in the face)
seen = set()
loops = []
for a, b in boundary:
    if (a, b) in seen or (b, a) in seen:
        continue
    loop = [a]
    seen.add((a, b))
    cur, prev = b, a
    while cur != a:
        loop.append(cur)
        nxt = [x for x in badj[cur] if x != prev and (cur, x) not in seen and (x, cur) not in seen]
        if not nxt:
            break
        seen.add((cur, nxt[0]))
        prev, cur = cur, nxt[0]
    if len(loop) > 2:
        loops.append(loop)

new_faces = []
new_normals = []
for lp in loops:
    pts = np.array([v[inv[k]] for k in lp])
    c = pts.mean(0).astype(np.float64)
    center = c.astype(v.dtype)
    if not any(np.linalg.norm(c - np.array(cc)) < RADIUS for cc in CENTERS):
        continue
    # the loop was recorded along boundary a->b; a hole boundary runs opposite
    # to its faces, so walking lp backwards gives the outward-facing order
    ring = [inv[k] for k in lp[::-1]]
    ci = len(v)
    v = np.vstack([v, c[None].astype(v.dtype)])
    ref = np.zeros(3)
    for t in range(len(ring)):
        a, b = ring[t], ring[(t + 1) % len(ring)]
        ref += np.cross(v[b] - v[a], center - v[a])
    refn = ref / max(np.linalg.norm(ref), 1e-9)
    added = 0
    for t in range(len(ring)):
        a, b = ring[t], ring[(t + 1) % len(ring)]
        tri = np.array([a, b, ci])
        q = np.cross(v[b] - v[a], center - v[a])
        if float(q @ refn) < 0:
            tri = tri[[0, 2, 1]]
        new_faces.append(tri)
        added += 1
    new_normals.append(refn)
    print(f'  c={np.round(c,1).tolist()} ring={len(ring)} -> {added} faces, '
          f'normal={np.round(refn,2).tolist()}')

f = np.vstack([f, np.array(new_faces, dtype=f.dtype)])
n = np.vstack([n, np.array(new_normals, dtype=n.dtype)]) if new_normals else n
print(f'added {len(new_faces)} faces; verts {len(v)} faces {len(f)}')

io.write_glb(ROOT / 'tools/_qa_models' / OUT, SRC, v, n, f)
print('Exported', OUT)
