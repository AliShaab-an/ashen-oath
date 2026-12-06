"""ART STYLE TEST (not used by the game unless F9 is pressed in a level).

Question: does Ashen Oath read better with chunkier pixel art: one uniform dark outline around every
silhouette, dark contour lines between parts, flatter 3-tone cel shading with wider shadow bands,
thicker limbs, and more saturated accents? Same scale (16 px tiles, Rakan ~34 px), same rigs and poses
as the shipped art (our own drawings re-rendered, nothing traced), same palette family (sand/ochre,
bone, deep blue-black, ember red/orange), darker tombs.

Writes public/assets/styletest/ with files the SAME SIZE as the shipped ones, so the game can swap them
in place:
  rakan_idle / rakan_run / rakan_attack1, sand_husk_idle / _attack, cursed_archer_idle / _attack,
  terrain.png (tomb rows redrawn), backwall.png (tomb row redrawn), bg_city_near.png.
Run: python scripts/art/styletest.py
"""
from __future__ import annotations

import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(HERE))
import pixlib  # noqa: E402

ROOT = HERE.parents[1]
OUT = ROOT / 'public' / 'assets' / 'styletest'
INK = (20, 12, 18)  # the one outline colour: darker than every pixel inside

# ---------------------------------------------------------------- palette: same family, more punch
STYLE = {  # hi, base, shade
    'sand': ('#F0BC6C', '#CC8E40', '#8C5428'),
    'bone': ('#FFF6DE', '#EADCB8', '#B09670'),
    'dark': ('#3E4A80', '#262C54', '#161A34'),
    'red': ('#FF6A44', '#D8301E', '#8E1612'),
    'bronze': ('#FFD670', '#E29A2E', '#9C5818'),
    'leather': ('#A2683E', '#744426', '#472616'),
    'wrap': ('#F6E6B0', '#DCC488', '#A08654'),
    'iron': ('#8492BC', '#525C86', '#30365A'),
    'skin': ('#F0B47C', '#C88458', '#8A5032'),
    'arm': ('#64484C', '#3C2A30', '#22161C'),
    'cloak': ('#5C9AE8', '#3366B8', '#1E3C7A'),
    'boot': ('#6A4430', '#46281A', '#2A160E'),
    'steel': ('#FFFFFF', '#C2D0E8', '#6E7EA0'),
    'rust': ('#CC7048', '#9A4A2C', '#5E2A1A'),
    'bandage': ('#EEDCA8', '#CCB27A', '#8E7448'),
}
for name, (hi, base, sh) in STYLE.items():
    m = pixlib._mats[name]
    m.hi, m.base, m.shade = pixlib.hx(hi), pixlib.hx(base), pixlib.hx(sh)

# thicker limbs and blades: every 1-px stroke becomes 2 px (chunky silhouettes)
_line = pixlib.Canvas.line


def chunky_line(self, mat, x0, y0, x1, y1, t=1):
    _line(self, mat, x0, y0, x1, y1, t + 1 if t <= 2 else t)


pixlib.Canvas.line = chunky_line


def chunky_render(self, outline: bool = True, shade: bool = True) -> Image.Image:
    """Flat 3-tone cel: 1 px light on top/left edges, a 2 px shadow band on bottom/right edges,
    a dark contour where two solid parts meet (the part in front keeps its colour), and one uniform
    ink outline (4-neighbour) around the whole silhouette."""
    h, w = self.h, self.w
    idx = self.idx
    by = pixlib._by_id
    out = np.zeros((h, w, 4), dtype=np.uint8)

    def at(y, x):
        return int(idx[y, x]) if 0 <= x < w and 0 <= y < h else 0

    for y in range(h):
        for x in range(w):
            m = at(y, x)
            if not m:
                continue
            mat = by[m]
            col = mat.base
            if not mat.emissive:
                up, lf = at(y - 1, x), at(y, x - 1)
                dn1, dn2, rt1, rt2 = at(y + 1, x), at(y + 2, x), at(y, x + 1), at(y, x + 2)
                if dn1 != m or dn2 != m or rt1 != m:
                    col = mat.shade
                if (up != m or lf != m) and dn1 == m and rt1 == m:
                    col = mat.hi
                # a dark seam where a part sits on top of another (only across wide parts, so thin
                # straps and faces stay clean)
                if up and up != m and not by[up].emissive and at(y + 1, x) == m and at(y, x - 1) == m and at(y, x + 1) == m:
                    col = tuple(int(c * 0.6) for c in mat.shade)
            out[y, x] = (*col, 255)
    if outline:
        solid = idx > 0
        for y in range(h):
            for x in range(w):
                if solid[y, x]:
                    continue
                if any(0 <= y + dy < h and 0 <= x + dx < w and solid[y + dy, x + dx] and not by[int(idx[y + dy, x + dx])].emissive
                       for dy, dx in ((1, 0), (0, 1), (0, -1), (-1, 0))):
                    out[y, x] = (*INK, 255)
    return Image.fromarray(out, 'RGBA')


pixlib.Canvas.render = chunky_render

import rakan  # noqa: E402  (imported after the patches: draws with the style)
import enemies  # noqa: E402


def characters() -> None:
    ra = rakan.anims()
    for anim in ('idle', 'run', 'attack1'):
        pixlib.save(pixlib.sheet([f.render() for f in ra[anim]]), OUT / f'rakan_{anim}.png')
    for name, fn in (('sand_husk', enemies.husk_anims), ('cursed_archer', enemies.archer_anims)):
        a = fn()
        for anim in ('idle', 'move', 'attack'):
            pixlib.save(pixlib.sheet([f.render() for f in a[anim]]), OUT / f'{name}_{anim}.png')


# ---------------------------------------------------------------- tomb tiles (same layout as terrain.png)
T = 16


def hx(s):
    return np.array(pixlib.hx(s), dtype=float)


TOMB = dict(brick=['#A06A44', '#966040', '#AC744A'], hi='#D29A62', shade='#5E3A24', mortar='#24141A',
            crust=['#FFD88A', '#F0B85E', '#C88A3E'], rock='#6E4A34', rock_hi='#94684A', rock_dk='#3E281E', moss='#7EB04A')


def tile(mask: int, v: int, rock: bool, dark: float = 1.0, deep: bool = False) -> np.ndarray:
    rnd = random.Random(mask * 97 + v * 13 + rock * 1000 + int(dark * 100))
    img = np.zeros((T, T, 4), dtype=np.uint8)
    img[..., 3] = 255
    n, e, s, w = bool(mask & 1), bool(mask & 2), bool(mask & 4), bool(mask & 8)
    mortar = hx(TOMB['mortar'])
    if rock:
        # big chunky stones (two or three per tile), flat with a light top-left lip and 2 px shadow
        img[..., :3] = mortar
        stones = [(0, 0, 9, 7), (9, 0, 7, 7), (0, 7, 6, 9), (6, 7, 10, 9)] if v % 2 == 0 else [(0, 0, 7, 8), (7, 0, 9, 8), (0, 8, 10, 8), (10, 8, 6, 8)]
        for (sx, sy, sw, sh) in stones:
            base = hx(TOMB['rock']) * (0.9 + rnd.random() * 0.2)
            for y in range(sy + 1, sy + sh):
                for x in range(sx + 1, sx + sw):
                    if x >= T or y >= T:
                        continue
                    c = base
                    if y == sy + 1 or x == sx + 1:
                        c = hx(TOMB['rock_hi'])
                    elif y >= sy + sh - 2 or x >= sx + sw - 2:
                        c = hx(TOMB['rock_dk'])
                    img[y, x, :3] = np.clip(c * dark, 0, 255)
    else:
        # masonry: 2 rows of 8 px bricks, 2 px dark mortar, staggered
        img[..., :3] = mortar
        for row in range(2):
            y0 = row * 8
            off = (v * 4 + row * 8) % 16
            for bx in (-1, 0, 1):
                x0 = bx * 16 + off
                base = hx(rnd.choice(TOMB['brick']))
                for y in range(y0, y0 + 6):
                    for x in range(x0, x0 + 14):
                        if not 0 <= x < T:
                            continue
                        c = base
                        if y == y0 or x == x0:
                            c = hx(TOMB['hi'])
                        elif y >= y0 + 4 or x >= x0 + 12:
                            c = hx(TOMB['shade'])
                        img[y, x, :3] = np.clip(c * dark, 0, 255)
                if rnd.random() < 0.35:  # a chip
                    cx = x0 + rnd.randint(3, 9)
                    if 0 <= cx < T - 1:
                        img[y0 + 2:y0 + 4, cx:cx + 2, :3] = np.clip(hx(TOMB['shade']) * dark, 0, 255)
    if deep:
        return img
    ink = np.array(INK, dtype=float)
    # exposed sides: 2 px ink edge (chunky), crust on top
    if w:
        img[:, 0:2, :3] = ink
    if e:
        img[:, T - 2:T, :3] = ink
    if s:
        img[T - 2:T, :, :3] = ink
        for x in range(2, T - 2, 5):
            img[T - 3, x:x + 2, :3] = np.clip(img[T - 3, x:x + 2, :3] * 0.5, 0, 255)
    if n:
        crust = [hx(c) for c in TOMB['crust']]
        img[0, :, :3] = ink
        for x in range(T):
            d = 4 + (1 if (x + v) % 7 in (2, 3) else 0)
            img[1, x, :3] = crust[0]
            img[2:d, x, :3] = crust[1]
            img[d, x, :3] = crust[2]
            img[d + 1, x, :3] = ink * 1.2
        if v == 1:
            img[1:3, 5:7, :3] = hx('#FFF6DE')  # a bone fleck
        if v == 2 and rock:
            img[1:3, 9:13, :3] = hx(TOMB['moss'])
    # rounded outer corners
    for (cx, cy, cond) in ((0, 0, n and w), (T - 2, 0, n and e), (0, T - 2, s and w), (T - 2, T - 2, s and e)):
        if cond:
            img[cy:cy + 2, cx:cx + 2, 3] = 0
    return img


def tiles() -> None:
    cur = np.array(Image.open(ROOT / 'public' / 'assets' / 'tilesets' / 'terrain.png').convert('RGBA'))
    for kind in (0, 1):  # tomb masonry, tomb rock
        r = kind
        for mask in range(16):
            for v in range(3):
                c = mask * 3 + v
                cur[r * T:(r + 1) * T, c * T:(c + 1) * T] = tile(mask, v, bool(kind))
        for d, dk in enumerate((0.72, 0.52, 0.36)):
            for v in range(2):
                c = 48 + d * 2 + v
                cur[r * T:(r + 1) * T, c * T:(c + 1) * T] = tile(0, v, bool(kind), dk, deep=True)
    Image.fromarray(cur, 'RGBA').save(OUT / 'terrain.png')

    import backwall
    pal = ('#2C2440', '#120E1C', '#5A4870')  # deep blue-black stone, violet accent
    bw = np.array(Image.open(ROOT / 'public' / 'assets' / 'tilesets' / 'backwall.png').convert('RGBA'))
    row = backwall.make(pal)
    for c, t in enumerate(row):
        t = t.copy()
        # chunkier mortar: thicken every dark line by one pixel downwards
        dark = t[..., :3].sum(axis=2) < 70
        t[1:, :, :3][dark[:-1]] = t[:-1, :, :3][dark[:-1]]
        bw[0:T, c * T:(c + 1) * T] = t
    Image.fromarray(bw, 'RGBA').save(OUT / 'backwall.png')

    import backdrop
    near = backdrop.skyline(2, body=(22, 18, 34), rim=(110, 76, 92), win=(255, 120, 50), base_y=196, scale=1.1)
    a = np.array(near)
    solid = a[..., 3] > 0
    # 2 px lit rim on the top edges and an ink line under it: bolder silhouettes
    top = solid & ~np.vstack([np.zeros((1, a.shape[1]), bool), solid[:-1]])
    top2 = np.vstack([np.zeros((1, a.shape[1]), bool), top[:-1]]) & solid
    a[top2 & ~top, :3] = (70, 52, 70)
    Image.fromarray(a, 'RGBA').save(OUT / 'bg_city_near.png')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    characters()
    tiles()
    for p in sorted(OUT.glob('*.png')):
        print(p.name, Image.open(p).size)
