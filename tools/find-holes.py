"""Find open boundary loops (holes) and compare current vs original."""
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


def holes(v, f, label):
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
    # chain edges into loops
    adj = defaultdict(list)
    for a, b in boundary:
        adj[a].append(b)
        adj[b].append(a)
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
            nxt = [x for x in adj[cur] if x != prev and ((cur, x) not in seen and (x, cur) not in seen)]
            if not nxt:
                break
            seen.add((cur, nxt[0]))
            prev, cur = cur, nxt[0]
        if len(loop) > 2:
            loops.append(loop)
    inv = {}
    for i in range(len(v)):
        inv.setdefault(int(key[i]), i)
    print(f'\n{label}: boundary edges={len(boundary)} loops={len(loops)}')
    out = []
    for lp in loops:
        pts = np.array([v[inv[k]] for k in lp])
        c = pts.mean(0)
        r = float(np.linalg.norm(pts - c, axis=1).max())
        out.append((r, len(lp), np.round(c, 1).tolist()))
    out.sort(reverse=True)
    for r, n_, c in out:
        if r < 16:
            print(f'  loop n={n_:3d} r={r:6.2f}mm c={c}')
    return out


v, n, f = io.read_glb('shading_softened.glb')
ov, on, of = io.read_glb('original.glb')
holes(v, f, 'current')
holes(ov, of, 'original')
