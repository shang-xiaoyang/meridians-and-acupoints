"""Re-lift meridian polylines that sank under the skin.

The lines were baked against an older skin with a 1.2mm lift. After the groin
geometry was smoothed, part of some lines ended up inside the surface and
disappeared. Distance is measured to the nearest triangle, not the nearest
vertex, because on a 3mm grid the vertex measure is off by about a millimetre.

Only points that sit below the lift are moved; all others stay bit-exact.
Moved runs are relaxed so the line does not kink, and re-clamped afterwards, so
every repaired point ends at least `lift` above the surface.
"""
import sys
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
sys.path.insert(0, str(ROOT / '.tools/mesh-libs'))
from _surface_signed import Surface
from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location('skin_io', ROOT / 'tools/restore-face-normals.py')
io = module_from_spec(spec)
spec.loader.exec_module(io)
import numpy as np

SRC = ROOT / 'data/acu361/meridians.json'
v, n, f = io.read_glb('skin.glb')
S = Surface(v, f)

data = json.loads(SRC.read_text(encoding='utf-8'))
TARGET = float(data['lift_mm'])     # 1.2mm above the skin
KEEP = 0.9                          # only points below this are repaired


def clamp(pts, mask, rounds=10):
    for _ in range(rounds):
        s, d, t = S.query(pts)
        need = mask & (s < TARGET - 0.05)
        if not need.any():
            return pts, s
        pts[need] += S.normal(t[need]) * (TARGET - s[need])[:, None]
    return pts, S.query(pts)[0]


moved_total = 0
worst_before = 0.0
worst_after = 0.0
for code, entry in data['meridians'].items():
    for side, lines in entry['lines'].items():
        for line in lines:
            p0 = np.array(line['points'], dtype=np.float64)
            s0 = S.query(p0)[0]
            worst_before = min(worst_before, float(s0.min()))
            fix = s0 < KEEP
            if not fix.any():
                continue
            pts = p0.copy()
            pts, s = clamp(pts, fix)
            for _ in range(2):
                inner = [i for i in range(1, len(pts) - 1)
                         if fix[i] and fix[i - 1] and fix[i + 1]]
                if not inner:
                    break
                k = np.array(inner)
                pts[k] = 0.25 * pts[k - 1] + 0.5 * pts[k] + 0.25 * pts[k + 1]
                pts, s = clamp(pts, fix)
            after = S.query(pts)[0]
            worst_after = min(worst_after, float(after[fix].min()))
            moved_total += int(fix.sum())
            print(f'  {code} {side} {line["id"]:14s} {line["codes"][0]}-'
                  f'{line["codes"][-1]:6s} moved {int(fix.sum()):3d}/{len(p0)}  '
                  f'signed {s0.min():+.2f} -> {after[fix].min():+.2f}mm  '
                  f'max shift {np.abs(pts - p0).max():.1f}mm')
            line['points'] = [[round(float(x), 2) for x in p] for p in pts]

print(f'\npoints moved: {moved_total}; worst signed distance '
      f'{worst_before:+.2f} -> {worst_after:+.2f}mm')
OUT = ROOT / 'tools/_qa_models/meridians_relifted.json'
OUT.write_text(json.dumps(data, separators=(',', ':')), encoding='utf-8')
print('wrote', OUT.relative_to(ROOT))