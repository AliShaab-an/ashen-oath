"""Audit spritesheets against src/data/assets.ts.

Checks, per sheet: image width divides by frameWidth (and height matches), every ANIMS range
fits inside the real frame count, and where the opaque pixels sit (bottom padding = the actor
would float above the ground, since actors are positioned by their feet / frame bottom).

Run:  python scripts/audit-sheets.py
"""
import re
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'public' / 'assets'
SRC = (ROOT / 'src' / 'data' / 'assets.ts').read_text(encoding='utf-8')

consts = dict(re.findall(r"const (\w+) = '([^']*)';", SRC))


def resolve(expr: str) -> str:
    expr = expr.strip()
    if expr.startswith('`'):
        return re.sub(r'\$\{(\w+)\}', lambda m: consts[m.group(1)], expr.strip('`'))
    return expr.strip("'")


sheets = {}
for m in re.finditer(
    r"key:\s*'(\w+)',\s*path:\s*([^,\n]+),\s*frameWidth:\s*(\d+),\s*frameHeight:\s*(\d+)", SRC
):
    sheets[m.group(1)] = (resolve(m.group(2)), int(m.group(3)), int(m.group(4)))

problems = 0
counts = {}
print(f"{'sheet':22} {'size':>10} {'frames':>6}  content rows (min..max of opaque y) / frame")
for key, (path, fw, fh) in sheets.items():
    img = Image.open(ASSETS / path).convert('RGBA')
    w, h = img.size
    ok = w % fw == 0 and h == fh
    n = w // fw
    counts[key] = n
    alpha = img.getchannel('A')
    ys = []
    for i in range(n):
        bb = alpha.crop((i * fw, 0, (i + 1) * fw, fh)).getbbox()
        ys.append(bb)
    top = min((b[1] for b in ys if b), default=0)
    bot = max((b[3] for b in ys if b), default=0)
    pad = fh - bot
    flag = '' if ok else '  <-- SIZE MISMATCH'
    if pad > 2:
        flag += f'  (bottom padding {pad}px)'
    print(f'{key:22} {w:>4}x{h:<4}  {n:>5}  {top:>3}..{bot:<3}{flag}')
    if not ok:
        problems += 1

print()
for m in re.finditer(
    r"key:\s*'(\w+)',\s*sheet:\s*'(\w+)',\s*start:\s*(\d+),\s*end:\s*(\d+)", SRC
):
    k, s, a, b = m.group(1), m.group(2), int(m.group(3)), int(m.group(4))
    if s not in counts:
        print(f'anim {k}: unknown sheet {s}')
        problems += 1
    elif b >= counts[s]:
        print(f'anim {k}: end {b} but sheet {s} only has {counts[s]} frames')
        problems += 1
print('problems:', problems)
sys.exit(1 if problems else 0)
