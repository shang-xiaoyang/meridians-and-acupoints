"""One global pass over the whole skin instead of patch-by-patch edits.

Steps, each applied to every vertex/face with the same rule:
  1. weld coincident vertices by position
  2. drop exact duplicate triangles and triangles that collapse when welded
  3. orient every face consistently outward (BFS per shell, signed volume check)
  4. recompute smooth normals with crease preservation, and write them back to
     every original vertex copy by picking the crease group closest to that
     copy's stored normal
  5. lift isolated spikes/dents a fraction of the way to their one-ring plane,
     capped, moving all coincident copies together

Nothing is decided per region, so a fix here cannot disturb a fix there.
"""
import sys
from pathlib import Path
from collections import defaultdict, deque

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np

SRC = sys.argv[1]
OUT = sys.argv[2]
CREASE_COS = float(sys.argv[3]) if len(sys.argv) > 3 else 0.57   # ~55 deg
SPIKE_DEPTH = float(sys.argv[4]) if len(sys.argv) > 4 else 1.2
SPIKE_MOVE = float(sys.argv[5]) if len(sys.argv) > 5 else 0.5

v, n, f = io.read_glb(SRC)
v0 = v.copy()
n0 = n.copy()

# ---------------------------------------------------------------- 1. weld
key_of = {}
w = np.zeros(len(v), dtype=np.int64)
for i, pt in enumerate(np.round(v, 3)):
    kk = tuple(pt)
    w[i] = key_of.setdefault(kk, len(key_of))
nv = len(key_of)
pos = np.zeros((nv, 3))
seen = np.zeros(nv, dtype=bool)
for i in range(len(v)):
    if not seen[w[i]]:
        pos[w[i]] = v[i]
        seen[w[i]] = True
print(f'weld: {len(v)} vertices -> {nv} unique positions')

# ------------------------------------------------- 2. welded faces, dedupe
fw = w[f]
keep = (fw[:, 0] != fw[:, 1]) & (fw[:, 1] != fw[:, 2]) & (fw[:, 2] != fw[:, 0])
print(f'dropped {int((~keep).sum())} collapsed faces')
fw = fw[keep]
fo = f[keep]
srt = np.sort(fw, axis=1)
_, uniq_idx = np.unique(srt, axis=0, return_index=True)
dup_mask = np.ones(len(fw), dtype=bool)
dup_mask[uniq_idx] = False
print(f'dropped {int(dup_mask.sum())} exact duplicate faces')
fw = fw[~dup_mask]
fo = fo[~dup_mask]

# ------------------------------------------------- 3. consistent outward
edge_faces = defaultdict(list)
for k, (a, b, c) in enumerate(fw):
    for x, y in ((a, b), (b, c), (c, a)):
        e = (min(int(x), int(y)), max(int(x), int(y)))
        edge_faces[e].append((k, int(x), int(y)))

flip = np.zeros(len(fw), dtype=bool)
visited = np.zeros(len(fw), dtype=bool)
shells = []
for start in range(len(fw)):
    if visited[start]:
        continue
    visited[start] = True
    comp = [start]
    q = deque([start])
    while q:
        k = q.popleft()
        a, b, c = fw[k]
        a, b, c = (int(a), int(b), int(c))
        if flip[k]:
            a, b, c = a, c, b
        for x, y in ((a, b), (b, c), (c, a)):
            e = (min(x, y), max(x, y))
            for j, jx, jy in edge_faces[e]:
                if j == k or visited[j]:
                    continue
                ja, jb, jc = (int(t) for t in fw[j])
                same_dir = (jx, jy) == (x, y)
                # a consistent neighbour must run the shared edge the other way
                flip[j] = same_dir if not flip[j] else same_dir
                visited[j] = True
                comp.append(j)
                q.append(j)
    shells.append(comp)
print(f'shells: {len(shells)}; faces to reverse: {int(flip.sum())}')

fw[flip] = fw[flip][:, [0, 2, 1]]
fo[flip] = fo[flip][:, [0, 2, 1]]

# signed volume per shell -> make it positive (outward)
for comp in shells:
    if len(comp) < 4:
        continue
    tri = pos[fw[comp]]
    vol = float(np.einsum('ij,ij->i', tri[:, 0], np.cross(tri[:, 1], tri[:, 2])).sum() / 6)
    if vol < 0:
        fw[comp] = fw[comp][:, [0, 2, 1]]
        fo[comp] = fo[comp][:, [0, 2, 1]]
        print(f'  shell of {len(comp)} faces reversed (volume {vol:.0f})')

# ------------------------------------------------- 4. crease-aware normals
p = pos[fw]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
unit = np.zeros_like(q)
ok = area > 1e-9
unit[ok] = q[ok] / (2 * area[ok, None])

inc = defaultdict(list)
for k, (a, b, c) in enumerate(fw):
    if not ok[k]:
        continue
    for t in (a, b, c):
        inc[int(t)].append(k)

gnorm = np.zeros((nv, 3))
groups = [None] * nv
for i, ks in inc.items():
    ks = sorted(ks, key=lambda k: -area[k])
    gs = []
    used = np.zeros(len(ks), dtype=bool)
    for t, k in enumerate(ks):
        if used[t]:
            continue
        base = unit[k]
        members = [k]
        used[t] = True
        for u in range(t + 1, len(ks)):
            if used[u]:
                continue
            if float(unit[ks[u]] @ base) >= CREASE_COS:
                used[u] = True
                members.append(ks[u])
        vec = (unit[members] * area[members, None]).sum(0)
        ln = np.linalg.norm(vec)
        if ln > 1e-9:
            gs.append(vec / ln)
    if gs:
        groups[i] = np.array(gs)

changed = 0
maxang = 0.0
for i in range(len(v)):
    gs = groups[w[i]]
    if gs is None or len(gs) == 0:
        continue
    cur = n0[i] / max(np.linalg.norm(n0[i]), 1e-9)
    best = gs[int(np.argmax(gs @ cur))]
    ang = float(np.degrees(np.arccos(np.clip(best @ cur, -1, 1))))
    if ang > 5:
        changed += 1
        maxang = max(maxang, ang)
    n[i] = best
print(f'normals updated: {changed} copies (max change {maxang:.1f} deg)')


def disagreeing_copies(verts, faces, normals):
    """Copies whose normal ends up pointing away from their own faces."""
    tri = verts[faces]
    qq = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    ar = np.linalg.norm(qq, axis=1) / 2
    okk = ar > 1e-9
    uu = np.zeros_like(qq)
    uu[okk] = qq[okk] / (2 * ar[okk, None])
    vv = normals[faces].mean(1)
    vv /= np.maximum(np.linalg.norm(vv, axis=1), 1e-9)[:, None]
    ag = np.einsum('ij,ij->i', uu, vv)
    bad = okk & (ag < -.5)
    out = set()
    for fa in faces[bad]:
        out.update(int(x) for x in fa)
    return out, int(bad.sum())


# Global result, then keep the stored normal wherever the global one would make
# a face render upside down. The guard runs on faces, so it cannot miss a spot.
for it in range(3):
    bad_copies, bad_faces = disagreeing_copies(v, fo, n)
    print(f'guard pass {it}: faces disagreeing {bad_faces}, copies to restore {len(bad_copies)}')
    if not bad_copies:
        break
    for c in bad_copies:
        n[c] = n0[c]

# ------------------------------------------------- 5. isolated spikes/dents
ring = defaultdict(set)
for k, (a, b, c) in enumerate(fw):
    a, b, c = (int(a), int(b), int(c))
    ring[a].update((b, c))
    ring[b].update((a, c))
    ring[c].update((a, b))
geo = np.zeros((nv, 3))
for k, (a, b, c) in enumerate(fw):
    geo[[a, b, c]] += q[k]
geo /= np.maximum(np.linalg.norm(geo, axis=1), 1e-9)[:, None]

depth = {}
for i, r in ring.items():
    if len(r) >= 4:
        depth[i] = float(np.mean((pos[list(r)] - pos[i]) @ geo[i]))
spikes = []
for i, d in depth.items():
    nb = [abs(depth[j]) for j in ring[i] if j in depth]
    if not nb:
        continue
    if abs(d) > SPIKE_DEPTH and float(np.mean(nb)) < 0.4:
        spikes.append((i, d))
print(f'isolated spikes/dents: {len(spikes)}')
copies = defaultdict(list)
for i in range(len(v)):
    copies[w[i]].append(i)
moved = 0
for i, d in spikes:
    delta = geo[i] * max(-SPIKE_MOVE, min(SPIKE_MOVE, -d * 0.5))
    for c in copies[i]:
        v[c] = v[c] + delta.astype(v.dtype)
    moved += 1
disp = np.linalg.norm(v - v0, axis=1)
print(f'spike vertices moved: {moved}; max displacement {float(disp.max()):.2f}mm')

# ---------------------------------------------------------------- report
pv = v[fo]
qv = np.cross(pv[:, 1] - pv[:, 0], pv[:, 2] - pv[:, 0])
av = np.linalg.norm(qv, axis=1) / 2
uv = np.zeros_like(qv)
okv = av > 1e-9
uv[okv] = qv[okv] / (2 * av[okv, None])
vn = n[fo].mean(1)
vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-9)[:, None]
opp = int((okv & (np.einsum('ij,ij->i', uv, vn) < -.5)).sum())
print(f'faces opposing their vertex normals: {opp}')
print(f'output: {len(v)} vertices, {len(fo)} faces')

io.write_glb(ROOT / 'tools/_qa_models' / OUT, SRC, v, n, fo)
print('Exported', OUT)
