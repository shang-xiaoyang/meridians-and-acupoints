"""Compare boundary loops of two skin GLBs, focused on the head/crown."""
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
            out.append((r, len(loop), c))
    return len(boundary), out


for name in sys.argv[1:]:
    v, n, f = io.read_glb(name)
    ne, out = loops_of(v, f)
    out.sort(key=lambda t: -t[0])
    print(f'\n{name}: boundary edges={ne} loops={len(out)}')
    print('  top loops by radius:')
    for r, nn, c in out[:12]:
        print(f'   r={r:7.2f} n={nn:4d} c={np.round(c,1).tolist()}')
    head = [t for t in out if t[2][1] > 1450]
    print(f'  loops with centroid y>1450: {len(head)}')
    for r, nn, c in sorted(head, key=lambda t: -t[0])[:12]:
        print(f'   r={r:7.2f} n={nn:4d} c={np.round(c,1).tolist()}')
