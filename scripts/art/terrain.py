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

from terrain_chunky import CHUNKY, INK, chunky

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'tilesets' / 'terrain.png'
T = 16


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
    'valley': dict(
        brick=['#D6A872', '#CC9E68', '#E0B47E'], hi='#F0CC96', shade='#8A5E38', mortar='#3A2416',
        line='#1C120C', crest='#FFF2C0', speck='#9A7448', grass=None,
    ),
}


def rock_fill(th, rnd, dark):
    """Packed earth and rubble: mottled, with pebbles and darker pockets (no bricks)."""
    img = np.zeros((T, T, 4), dtype=np.uint8)
    base = (hx(th['brick']) if isinstance(th['brick'], str) else hx(th['brick'][0])) * 0.62 + hx(th['mortar']) * 0.38
    cell = np.array([[rnd.random() for _ in range(6)] for _ in range(6)])
    for y in range(T):
        for x in range(T):
            v = 0.84 + cell[y // 3, x // 3] * 0.26 + rnd.random() * 0.05
            img[y, x, :3] = np.clip(base * v * dark, 0, 255)
            img[y, x, 3] = 255
    for _ in range(rnd.randint(3, 5)):  # pebbles with a highlight
        cx, cy = rnd.randint(1, 13), rnd.randint(1, 13)
        for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1)):
            img[cy + dy, cx + dx, :3] = np.clip(base * 0.62 * dark, 0, 255)
        img[cy, cx, :3] = np.clip(base * 1.25 * dark, 0, 255)
    if rnd.random() < 0.5:  # a crack
        x, y = rnd.randint(3, 12), rnd.randint(1, 4)
        for k in range(rnd.randint(4, 8)):
            img[min(15, y + k), min(15, x + (k % 3 == 2)), :3] = np.clip(base * 0.42 * dark, 0, 255)
    return img


def tile(th: dict, mask: int, variant: int, deep: bool = False, rock: bool = False, darkness: float = 0.72) -> np.ndarray:
    rnd = random.Random(mask * 31 + variant * 7 + (999 if deep else 0) + int(darkness * 100) + sum(map(ord, th['hi'])) + (5000 if rock else 0))
    img = np.zeros((T, T, 4), dtype=np.uint8)
    n, e, s, w = bool(mask & 1), bool(mask & 2), bool(mask & 4), bool(mask & 8)
    mortar = hx(th['mortar'])
    dark = darkness if deep else 1.0
    if rock:
        img = rock_fill(th, rnd, dark if deep else 0.86)
    else:
        img = brick_fill(th, rnd, dark, deep, img, variant)
    return finish(th, img, mask, rnd, deep)


def brick_fill(th, rnd, dark, deep, img, variant):
    mortar = hx(th['mortar'])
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
    return img


def finish(th, img, mask, rnd, deep):
    n, e, s, w = bool(mask & 1), bool(mask & 2), bool(mask & 4), bool(mask & 8)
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


def pillar(th, state, half, cracked):
    """state 0 capital, 1 shaft, 2 base; half 0 left, 1 right, 2 single column."""
    rnd = random.Random(state * 13 + half * 5 + cracked * 29)
    img = np.zeros((T, T, 4), dtype=np.uint8)
    stone = hx(th['hi']) * 0.82
    dark = hx(th['shade'])
    line = hx(th['line'])
    for y in range(T):
        for x in range(T):
            v = stone * (0.95 + 0.05 * ((x + y) % 2))
            lit = x < 4 if half != 1 else x < 2
            shd = x > 11 if half != 0 else x > 13
            if lit:
                v = np.clip(v * 1.15, 0, 255)
            if shd:
                v = v * 0.72
            if half == 0 and x < 1 or half == 1 and x > 14 or half == 2 and (x < 1 or x > 14):
                v = line
            img[y, x, :3] = np.clip(v, 0, 255)
            img[y, x, 3] = 255
    if state == 1:
        for x in range(2, 14, 4):  # fluting
            img[:, x, :3] = np.clip(img[:, x, :3] * 0.8, 0, 255)
    if state == 0:  # capital: wider slab with a gilded edge
        img[0:3, :, :3] = hx(th['crest']) * 0.9
        img[3, :, :3] = line
        img[4:7, :, :3] = np.clip(img[4:7, :, :3] * 1.1, 0, 255)
    if state == 2:  # base: plinth
        img[13:16, :, :3] = np.clip(img[13:16, :, :3] * 0.85, 0, 255)
        img[12, :, :3] = line
    if cracked:
        x = rnd.randint(4, 10)
        for y in range(2, 14):
            x += rnd.choice((-1, 0, 0, 1))
            img[y, max(1, min(14, x)), :3] = dark * 0.5
        for _ in range(3):
            img[rnd.randint(1, 14), rnd.randint(1, 14), 3] = 0  # missing chips
    return img


def plank(th):
    """A wooden plank walk (one-way): top lit, rope-knot ends, shadow underneath, transparent below."""
    img = np.zeros((T, T, 4), dtype=np.uint8)
    wood = [hx('#8A5A32'), hx('#7A4C28'), hx('#9A6A3C')]
    for x in range(T):
        col = wood[(x // 5) % 3]
        for y in range(0, 5):
            img[y, x, :3] = col * (1.15 if y == 0 else 1.0 if y < 4 else 0.7)
            img[y, x, 3] = 255
        if x % 5 == 4:
            img[0:5, x, :3] = hx('#2A180C')
    img[5, :, :3] = hx('#1C1008')
    img[5, :, 3] = 200
    img[2, 1, :3] = img[2, 11, :3] = hx('#3A2410')  # nail heads
    return img


COLS = 64
KINDS = 3  # brick, rock, pillar


if __name__ == '__main__':
    sheet = np.zeros((T * (len(THEMES) * KINDS + 1), T * COLS, 4), dtype=np.uint8)

    def put(row, col, im):
        sheet[row * T:(row + 1) * T, col * T:(col + 1) * T] = im

    for ti, (name, th) in enumerate(THEMES.items()):
        ch = CHUNKY[name]  # the chunky style (terrain_chunky.py)
        for kind in range(2):  # 0 masonry, 1 rock
            row = ti * KINDS + kind
            for mask in range(16):
                for v in range(3):
                    put(row, mask * 3 + v, chunky(ch, mask, v, bool(kind)))
            for d, dk in enumerate((0.72, 0.52, 0.36)):  # deeper = darker
                for v in range(2):
                    put(row, 48 + d * 2 + v, chunky(ch, 0, v, bool(kind), dk, deep=True))
        row = ti * KINDS + 2
        for st in range(3):
            for half in range(3):
                for cr in range(2):
                    p = pillar(th, st, half, cr)
                    if half in (0, 2):
                        p[:, 0, :3] = INK
                    if half in (1, 2):
                        p[:, T - 1, :3] = INK
                    put(row, cr * 12 + st * 3 + half, p)
        # mid-pillar variant with the shaft only
    put(len(THEMES) * KINDS, 0, plank(None))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(sheet, 'RGBA').save(OUT)
    print(OUT.name, sheet.shape[1], 'x', sheet.shape[0])
