"""Auto-tiled terrain: 16 px tiles, one row per theme (0 tomb, 1 desert, 2 temple).

Each row: 16 edge masks x 2 variants, then 2 deep-rock tiles = 34 tiles.
mask bits (an exposed side = air next to it): 1 north, 2 east, 4 south, 8 west.
Column = mask * 2 + variant; columns 32-33 = deep rock (no air within 2 tiles).

Look: staggered sandstone bricks with per-brick colour, bevelled (lit top-left), a crust on top
(sand / dune with dry grass / gilded trim), a dark outline and shade on exposed sides, darker
deep rock inside big masses. GameScene picks the tile from the neighbours at load time.

Run: python scripts/art/terrain.py -> public/assets/tilesets/terrain.png
"""
from __future__ import annotations

import random
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'tilesets' / 'terrain.png'
T = 16
COLS = 34


def hx(s):
    s = s.lstrip('#')
    return np.array([int(s[i:i + 2], 16) for i in (0, 2, 4)], dtype=float)


THEMES = {
    'tomb': dict(
        brick=['#A07650', '#946A46', '#AA8058', '#8C6442'], hi='#C89C6C', shade='#6A4A30', mortar='#3E2A1A',
        line='#1C120C', crust=['#E2BC7C', '#D2A868', '#B88E54'], crest='#F4D8A0', speck='#8A6A44', grass=None,
    ),
    'desert': dict(
        brick=['#CC9E64', '#C09058', '#D6A870', '#B8884E'], hi='#EAC28A', shade='#8E663C', mortar='#5E3E22',
        line='#2A1A0E', crust=['#F2D290', '#E6C27C', '#CFA866'], crest='#FFF0C0', speck='#B08A58', grass='#A8A44C',
    ),
    'temple': dict(
        brick=['#946052', '#8A5648', '#9E6A5A', '#80503F'], hi='#BC8670', shade='#5E382E', mortar='#2E1814',
        line='#140A08', crust=['#E8B850', '#C89434', '#7A4E2A'], crest='#FFE89A', speck='#5E3A20', grass=None,
    ),
}


def tile(th: dict, mask: int, variant: int, deep: bool = False) -> np.ndarray:
    rnd = random.Random(mask * 31 + variant * 7 + (999 if deep else 0) + hash(th['hi']) % 1000)
    img = np.zeros((T, T, 4), dtype=np.uint8)
    n, e, s, w = bool(mask & 1), bool(mask & 2), bool(mask & 4), bool(mask & 8)
    mortar = hx(th['mortar'])
    dark = 0.72 if deep else 1.0
    # stone blocks: 2 rows of 8 px, 16 px wide, staggered by 8 (pattern repeats every 16 px)
    for row in range(2):
        y0 = row * 8
        off = (variant * 4 + row * 8) % 16
        for bx in range(-1, 2):
            x0 = bx * 16 + off
            base = hx(rnd.choice(th['brick'])) * dark * (0.94 + rnd.random() * 0.1)
            for y in range(y0, y0 + 8):
                for x in range(x0, x0 + 16):
                    if not (0 <= x < T):
                        continue
                    if y == y0 + 7 or x == x0 + 15:
                        col = mortar * dark
                    elif y == y0 or x == x0:
                        col = hx(th['hi']) * dark if not deep else base * 1.06
                    elif y >= y0 + 5 or x >= x0 + 13:
                        col = base * 0.86
                    else:
                        col = base
                    img[y, x, :3] = np.clip(col, 0, 255)
                    img[y, x, 3] = 255
            # chips, speckles and a hairline crack now and then
            for _ in range(rnd.randint(1, 3)):
                cx, cy = x0 + rnd.randint(2, 12), y0 + rnd.randint(1, 5)
                if 0 <= cx < T:
                    img[cy, cx, :3] = np.clip(hx(th['shade']) * dark, 0, 255)
                    if 0 <= cx + 1 < T and rnd.random() < 0.5:
                        img[cy, cx + 1, :3] = np.clip(hx(th['hi']) * dark, 0, 255)
            if rnd.random() < 0.3:
                cx = x0 + rnd.randint(3, 11)
                for k in range(3):
                    if 0 <= cx + k < T:
                        img[y0 + 2 + k, cx + (k % 2), :3] = mortar * dark
    if deep:
        return img
    line = hx(th['line'])
    # exposed sides: dark outline + shade (east/south) or highlight (west)
    if w:
        img[:, 0, :3] = line
        img[:, 1, :3] = np.clip((img[:, 1, :3] * 0.5 + hx(th['hi']) * 0.5), 0, 255)
    if e:
        img[:, T - 1, :3] = line
        img[:, T - 2, :3] = np.clip(img[:, T - 2, :3] * 0.7, 0, 255)
    if s:
        img[T - 1, :, :3] = line
        img[T - 2, :, :3] = np.clip(img[T - 2, :, :3] * 0.65, 0, 255)
        for x in range(1, T - 1):  # drips
            if rnd.random() < 0.15:
                img[T - 3, x, :3] = np.clip(img[T - 3, x, :3] * 0.7, 0, 255)
    if n:
        crust = [hx(c) for c in th['crust']]
        depth = [rnd.choice((3, 3, 4, 4, 5)) for _ in range(T)]
        for x in range(T):
            d = depth[x]
            for y in range(d):
                col = hx(th['crest']) if y == 0 else crust[min(len(crust) - 1, (y - 1) * len(crust) // max(1, d - 1))]
                img[y, x, :3] = col
                img[y, x, 3] = 255
            img[d, x, :3] = np.clip(img[d, x, :3] * 0.55, 0, 255)  # shadow under the crust
            if rnd.random() < 0.12:
                img[1 + rnd.randint(0, 1), x, :3] = hx(th['speck'])
        if th['grass']:
            for _ in range(2):
                gx = rnd.randint(2, T - 3)
                g = hx(th['grass'])
                img[0, gx, :3] = g
                img[0, gx + 1, :3] = g * 0.8
        if th is THEMES['temple']:
            img[1, :, :3] = hx(th['crest'])  # gilded trim line
    # rounded outer corners
    for (cx, cy, cond) in ((0, 0, n and w), (T - 1, 0, n and e), (0, T - 1, s and w), (T - 1, T - 1, s and e)):
        if cond:
            img[cy, cx, 3] = 0
            ix = 1 if cx == 0 else T - 2
            iy = 1 if cy == 0 else T - 2
            img[cy, ix, :3] = line
            img[iy, cx, :3] = line
    return img


if __name__ == '__main__':
    sheet = np.zeros((T * len(THEMES), T * COLS, 4), dtype=np.uint8)
    for r, th in enumerate(THEMES.values()):
        for mask in range(16):
            for v in range(2):
                c = mask * 2 + v
                sheet[r * T:(r + 1) * T, c * T:(c + 1) * T] = tile(th, mask, v)
        for v in range(2):
            c = 32 + v
            sheet[r * T:(r + 1) * T, c * T:(c + 1) * T] = tile(th, 0, v, deep=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(sheet, 'RGBA').save(OUT)
    print(OUT.name, sheet.shape[1], 'x', sheet.shape[0])
