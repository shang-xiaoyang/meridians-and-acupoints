"""Cap open boundary loops using directed edges.

Every boundary edge has an owner face and therefore a direction as that face
winds it. A cap triangle must traverse the edge the other way, which gives a
consistent outward winding without any normal heuristic.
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

SRC, OUT = sys.argv[1], sys.argv[2]
CENTERS = [tuple(float(x) for x in tok.split(',')) for tok in sys.argv[3].split(';')]
RADIUS = float(sys.argv[4])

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

count = defaultdict(int)
directed = {}
for fa in f:
    a, b, c = (int(x) for x in fa)
    for x, y in ((a, b), (b, c), (c, a)):
        e = (min(int(key[x]), int(key[y])), max(int(key[x]), int(key[y])))
        count[e] += 1
        directed.setdefault(e, []).append((int(key[x]), int(key[y])))

boundary = {}
for e, c in count.items():
    if c == 1:
        boundary[e] = directed[e][0]      # directed as its single face winds it

out_edges = defaultdict(list)
for e, d in boundary.items():
    out_edges[d[0]].append(d[1])

seen = set()
loops = []
for e, d in boundary.items():
    if e in seen:
        continue
    loop = [d[0]]
    cur = d[1]
    seen.add(e)
    while True:
        loop.append(cur)
        nxts = out_edges.get(cur, [])
        nxt = None
        for cand in nxts:
            if (min(cur, cand), max(cur, cand)) not in seen:
                nxt = cand
                break
        if nxt is None:
            break
        seen.add((min(cur, nxt), max(cur, nxt)))
        cur = nxt
        if cur == loop[0]:
            break
    if len(loop) >= 3:
        loops.append(loop)

new_faces = []
caps = []          # (cap_index, boundary edge start, boundary edge end)
n_before = len(f)
owner_of = {}
for t in range(n_before):
    fa = f[t]
    for u in range(3):
        a, b = int(fa[u]), int(fa[(u + 1) % 3])
        owner_of.setdefault((min(int(key[a]), int(key[b])), max(int(key[a]), int(key[b]))), t)
for loop in loops:
    pts = np.array([v[inv[k]] for k in loop])
    c = pts.mean(0)
    if not any(np.linalg.norm(c - np.array(cc)) < RADIUS for cc in CENTERS):
        continue
    ci = len(v)
    # Continue the local curvature instead of leaving a flat dish: a spherical
    # cap of radius ~0.2*ring radius matches the head's R (~75mm here).
    rr = float(np.linalg.norm(pts - c, axis=1).mean())
    nb = []
    for t in range(len(loop)):
        e = (min(loop[t], loop[(t + 1) % len(loop)]), max(loop[t], loop[(t + 1) % len(loop)]))
        owner = owner_of[e]
        fa = f[owner]
        nb.append(np.cross(v[fa[1]] - v[fa[0]], v[fa[2]] - v[fa[0]]))
    nb = np.array(nb, dtype=np.float64)
    nn = nb / np.maximum(np.linalg.norm(nb, axis=1), 1e-9)[:, None]
    apex = c + nn.mean(0) * (0.2 * rr)
    v = np.vstack([v, apex.astype(v.dtype)[None]])
    n = np.vstack([n, np.zeros(3, dtype=n.dtype)[None]])
    # loop holds boundaries as faces wind them (a->b). Cap must use b->a.
    made = 0
    for t in range(len(loop)):
        a = inv[loop[t]]
        b = inv[loop[(t + 1) % len(loop)]]
        tri = np.array([b, a, ci], dtype=f.dtype)
        caps.append((len(new_faces), loop[t], loop[(t + 1) % len(loop)]))
        new_faces.append(tri)
        made += 1
    print(f'  c={np.round(c,1).tolist()} ring={len(loop)} -> {made} cap faces')

if new_faces:
    f = np.vstack([f, np.array(new_faces, dtype=f.dtype)])
print(f'added {len(new_faces)} faces; verts {len(v)} faces {len(f)}')

# rebuild normals for every touched vertex from geometry
p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
ok = area > 1e-9
unit = np.zeros_like(q)
unit[ok] = q[ok] / (2 * area[ok, None])

# The stored normal at a boundary vertex was averaged over one-sided faces and
# is unreliable. Compare each cap against the surface face across its shared
# edge instead: a consistent cap continues that face's direction.
flip = 0
for ci_, a, b in caps:
    k = n_before + ci_
    owner = owner_of[(min(a, b), max(a, b))]
    if float(unit[k] @ unit[owner]) < -.5:
        f[k] = f[k][[0, 2, 1]]
        flip += 1
print(f'cap faces reversed to agree with owner face: {flip}')

geo = np.zeros_like(v)
q = np.cross(v[f][:, 1] - v[f][:, 0], v[f][:, 2] - v[f][:, 0])
for fa, vec in zip(f, q):
    geo[fa] += vec
geo /= np.maximum(np.linalg.norm(geo, axis=1), 1e-9)[:, None]
vn = n[f].mean(1)
vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-9)[:, None]
q2 = np.cross(v[f][:, 1] - v[f][:, 0], v[f][:, 2] - v[f][:, 0])
a2 = np.linalg.norm(q2, axis=1) / 2
u2 = np.zeros_like(q2)
u2[a2 > 1e-9] = q2[a2 > 1e-9] / (2 * a2[a2 > 1e-9, None])
bad = int(((a2 > 1e-9) & (np.einsum('ij,ij->i', u2, vn) < -.5)).sum())
print(f'faces opposing their own vertex normals (whole mesh): {bad}')
if bad:
    raise SystemExit('cap winding is wrong, refusing to export')

touched = set(int(x) for x in np.array(new_faces).ravel())
for i in touched:
    n[i] = geo[i]

io.write_glb(ROOT / 'tools/_qa_models' / OUT, SRC, v, n, f)
print('Exported', OUT)
