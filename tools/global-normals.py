"""Global normal rebuild: crease-aware, and never contradicting its own faces.

Same rule for every vertex in the model:
  * group a vertex's faces into crease groups (face normals within a threshold)
  * the target normal is the area-weighted normal of the largest group, blended
    with the stored normal so shading stays close to the artist's original
  * each vertex copy keeps the group that matches its stored normal
  * a copy is left alone if the new normal would make one of its faces render
    upside down (DoubleSide + flipped normal is exactly the dark/white speck)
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
CREASE_COS = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5
BLEND = float(sys.argv[4]) if len(sys.argv) > 4 else 0.5
GUARD = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0   # cos a face must keep

v, n, f = io.read_glb(SRC)
n0 = n.copy()

key_of = {}
w = np.zeros(len(v), dtype=np.int64)
for i, pt in enumerate(np.round(v, 3)):
    w[i] = key_of.setdefault(tuple(pt), len(key_of))

p = v[f]
q = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
area = np.linalg.norm(q, axis=1) / 2
ok = area > 1e-9
unit = np.zeros_like(q)
unit[ok] = q[ok] / (2 * area[ok, None])

inc = defaultdict(list)
for k, fa in enumerate(f):
    if not ok[k]:
        continue
    for t in fa:
        inc[int(w[t])].append(k)

target = {}
for g, ks in inc.items():
    ks = sorted(ks, key=lambda k: -area[k])
    used = set()
    groups = []
    for k in ks:
        if k in used:
            continue
        base = unit[k]
        mem = [k]
        used.add(k)
        for j in ks:
            if j not in used and float(unit[j] @ base) >= CREASE_COS:
                mem.append(j)
                used.add(j)
        vec = (unit[mem] * area[mem, None]).sum(0)
        ln = np.linalg.norm(vec)
        if ln > 1e-9:
            groups.append((len(mem), vec / ln))
    if groups:
        target[g] = [gn for _, gn in groups]

new = n.copy()
changed = 0
for i in range(len(v)):
    gs = target.get(int(w[i]))
    if not gs:
        continue
    cur = n0[i] / max(np.linalg.norm(n0[i]), 1e-9)
    g = gs[int(np.argmax(np.array(gs) @ cur))]
    mix = (1 - BLEND) * cur + BLEND * g
    mix /= max(np.linalg.norm(mix), 1e-9)
    if float(mix @ cur) < 0.0:
        mix = g
    new[i] = mix
    if float(np.degrees(np.arccos(np.clip(mix @ cur, -1, 1)))) > 3:
        changed += 1
print(f'normals changed on {changed} of {len(v)} copies')


def face_agree(nrm):
    vn = nrm[f].mean(1)
    vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-9)[:, None]
    return np.einsum('ij,ij->i', unit, vn)


guard_vertices = set()
it = 0
while True:
    ag = face_agree(new)
    bad = ok & (ag < GUARD)
    if not bad.any() or it > 5:
        print(f'guard {it}: faces below {GUARD}: {int(bad.sum())}')
        break
    touched = set()
    for fa in f[bad]:
        touched.update(int(x) for x in fa)
    touched -= guard_vertices
    guard_vertices |= touched
    for c in touched:
        new[c] = n0[c]
    print(f'guard {it}: restoring {len(touched)} copies')
    it += 1

final = face_agree(new)
print(f'final: faces disagreeing (<-0.5) {int((ok & (final < -.5)).sum())}, '
      f'min agree {float(final[ok].min()):+.2f}')

io.write_glb(ROOT / 'tools/_qa_models' / OUT, SRC, v, new, f)
print('Exported', OUT)
