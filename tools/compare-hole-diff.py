"""List boundary loops that exist in B but not in A (matched by centroid+radius)."""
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


def loops_of(v, f):
    pos = {}
    key = np.zeros(len(v), dtype=int)
    for i, pt in enumerate(np.round(v, 3)):
        kk = tuple(pt)
        if kk not in pos:
            pos[kk] = len(pos)
        key[i] = pos[kk]
    pf = key[f]
    edge = defaultdict(int)
    for fa in pf:
        for a, b in ((fa[0], fa[1]), (fa[1], fa[2]), (fa[2], fa[0])):
            edge[(min(a, b), max(a, b))] += 1
    boundary = [e for e, c in edge.items() if c == 1]
    adj = defaultdict(list)
    for a, b in boundary:
        adj[a].append(b)
        adj[b].append(a)
    seen = set()
    inv = {}
    for i in range(len(v)):
        inv.setdefault(int(key[i]), i)
    out = []
    for a, b in boundary:
        if (a, b) in seen or (b, a) in seen:
            continue
        loop = [a]
        seen.add((a, b))
        cur, prev = b, a
        while cur != a:
            loop.append(cur)
            nxt = [x for x in adj[cur] if x != prev and ((cur, x) not in seen and (x, cur) not in seen)]
            if not nxt:
                break
            seen.add((cur, nxt[0]))
            prev, cur = cur, nxt[0]
        if len(loop) > 2:
            pts = np.array([v[inv[k]] for k in loop])
            c = pts.mean(0)
            r = float(np.linalg.norm(pts - c, axis=1).max())
            span = float(np.linalg.norm(pts.max(0) - pts.min(0)))
            out.append((c, r, len(loop), span))
    return out


av, an, af = io.read_glb(sys.argv[1])
bv, bn, bf = io.read_glb(sys.argv[2])
A = loops_of(av, af)
B = loops_of(bv, bf)
print(f'{sys.argv[1]}: {len(A)} loops   {sys.argv[2]}: {len(B)} loops')
new = []
for c, r, n, span in B:
    if any(np.linalg.norm(c - ca) < 1.5 and abs(r - ra) < 1.5 for ca, ra, _, _ in A):
        continue
    new.append((c, r, n, span))
print(f'loops only in B: {len(new)}')
for c, r, n, span in sorted(new, key=lambda t: -t[1]):
    print(f'  c={np.round(c,1).tolist()} r={r:.2f} n={n} bbox={span:.2f}')
