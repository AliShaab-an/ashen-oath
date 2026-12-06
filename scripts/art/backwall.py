"""Back-wall tiles: the dark carved stone behind caves and interiors (no black voids).

Columns (tile id = column + 1, see Map.back_tile in scripts/levels/rooms.py):
 0-3 plain masonry, 4 cracked, 5 mossy, 6 sand streak, 7 cornice, 8 plinth, 9 niche with an urn,
 10 carved frieze, 11 arched window, 12 back pillar, 13 doorway, 14-16 rough rock.
Three rows, one per theme (tomb, desert, temple). Run: python scripts/art/backwall.py
"""
from __future__ import annotations

import random
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'tilesets' / 'backwall.png'
T = 16
PAL = {  # base, mortar, accent (deep blue-black stone, so the play layer stands out)
    'tomb': ('#2C2440', '#120E1C', '#5A4870'),
    'desert': ('#4A3634', '#22161A', '#7E5E4E'),
    'temple': ('#3E2434', '#1A0E16', '#7A4A42'),
    'valley': ('#5A4452', '#241A26', '#B2704A'),  # plastered fortress interior, warm ember glow on the accents
}


def hx(s):
    s = s.lstrip('#')
    return np.array([int(s[i:i + 2], 16) for i in (0, 2, 4)], dtype=float)


def new():
    img = np.zeros((T, T, 4), dtype=np.uint8)
    img[..., 3] = 255
    return img


def setp(img, x, y, c, k=1.0):
    if 0 <= x < T and 0 <= y < T:
        img[y, x, :3] = np.clip(c * k, 0, 255)


def masonry(pal, v, crack=False, moss=False, sand=False):
    base, mortar, acc = map(hx, pal)
    rnd = random.Random(v * 17 + crack * 3 + moss * 5 + sand * 7)
    img = new()
    for row in range(2):
        off = (v * 5 + row * 8) % 16
        for bx in (-1, 0, 1):
            x0 = bx * 16 + off
            tint = 0.9 + rnd.random() * 0.2
            for y in range(row * 8, row * 8 + 8):
                for x in range(x0, x0 + 16):
                    if not 0 <= x < T:
                        continue
                    edge = y == row * 8 + 7 or x == x0 + 15
                    setp(img, x, y, mortar if edge else base, 1.0 if edge else tint * (1.08 if (y == row * 8 or x == x0) else 1.0))
    if crack:
        x = rnd.randint(4, 11)
        for y in range(0, 14):
            x += rnd.choice((-1, 0, 0, 1))
            setp(img, max(0, min(15, x)), y, mortar, 0.6)
    if moss:
        for x in range(T):
            for y in range(10, 16):
                if rnd.random() < (y - 9) * 0.12:
                    setp(img, x, y, hx('#3E5A3A'), 0.8 + rnd.random() * 0.4)
    if sand:
        x = rnd.randint(3, 12)
        for y in range(T):
            for dx in (0, 1):
                setp(img, x + dx, y, hx('#B08A58'), 0.45 + 0.1 * dx)
    return img


def rough(pal, v):
    base, mortar, acc = map(hx, pal)
    rnd = random.Random(v * 31 + 7)
    img = new()
    cell = [[rnd.random() for _ in range(6)] for _ in range(6)]
    for y in range(T):
        for x in range(T):
            setp(img, x, y, base * 0.78, 0.8 + cell[y // 3][x // 3] * 0.3 + rnd.random() * 0.05)
    for _ in range(4):
        x, y = rnd.randint(1, 13), rnd.randint(1, 13)
        setp(img, x, y, mortar, 0.9)
        setp(img, x + 1, y + 1, mortar, 0.9)
    return img


def make(pal):
    base, mortar, acc = map(hx, pal)
    tiles = [masonry(pal, v) for v in range(4)]
    tiles.append(masonry(pal, 4, crack=True))
    tiles.append(masonry(pal, 5, moss=True))
    tiles.append(masonry(pal, 6, sand=True))
    # cornice
    c = masonry(pal, 1)
    c[0:3, :, :3] = np.clip(acc * 0.9, 0, 255)
    c[3, :, :3] = mortar
    c[4:6, :, :3] = np.clip(c[4:6, :, :3] * 0.7, 0, 255)
    tiles.append(c)
    # plinth
    p = masonry(pal, 2)
    p[10:13, :, :3] = np.clip(acc * 0.85, 0, 255)
    p[13:16, :, :3] = np.clip(acc * 0.6, 0, 255)
    p[9, :, :3] = mortar
    tiles.append(p)
    # niche with an urn
    n = masonry(pal, 3)
    n[3:14, 3:13, :3] = mortar * 0.7
    n[3:5, 3:13, :3] = mortar * 0.45
    for y in range(7, 13):
        w = 2 if y < 9 or y > 11 else 3
        n[y, 8 - w:8 + w, :3] = hx('#8A5A3A') * (0.7 + 0.05 * y / 3)
    n[6, 6:10, :3] = hx('#8A5A3A') * 0.6
    tiles.append(n)
    # frieze: carved glyph band
    f = masonry(pal, 0)
    f[2:14, :, :3] = np.clip(f[2:14, :, :3] * 0.8, 0, 255)
    for x in range(1, 15, 3):
        f[5:11, x, :3] = acc * 0.8
        f[5, x:x + 2, :3] = acc * 0.8
        f[8, x:x + 2, :3] = acc * 0.8
    tiles.append(f)
    # arched window
    w = masonry(pal, 1)
    w[2:15, 4:12, :3] = hx('#1A1A34')
    for y in range(2, 6):
        w[y, 4:12 - (0 if y > 3 else 2) if False else 12, :3] = hx('#1A1A34')
    w[4:12, 6:10, :3] = hx('#5A6A9A') * 0.9
    w[2:3, 4:12, :3] = acc
    tiles.append(w)
    # back pillar
    pl = new()
    pl[..., :3] = base * 0.7
    pl[:, 3:13, :3] = np.clip(base * 1.05, 0, 255)
    pl[:, 3:5, :3] = np.clip(base * 1.3, 0, 255)
    pl[:, 11:13, :3] = base * 0.75
    pl[:, 7, :3] = base * 0.85
    pl[:, 2, :3] = mortar
    pl[:, 13, :3] = mortar
    tiles.append(pl)
    # doorway
    d = masonry(pal, 2)
    d[0:16, 3:13, :3] = mortar * 0.35
    d[0:3, 3:13, :3] = mortar * 0.5
    d[:, 3, :3] = acc * 0.7
    d[:, 12, :3] = acc * 0.5
    tiles.append(d)
    tiles += [rough(pal, v) for v in range(3)]
    return tiles


if __name__ == '__main__':
    rows = []
    for p in PAL.values():
        tl = []
        for t in make(p):
            t = t.copy()
            dark = t[..., :3].sum(axis=2) < 70  # chunkier mortar: every dark line one pixel thicker
            t[1:, :, :3][dark[:-1]] = t[:-1, :, :3][dark[:-1]]
            tl.append(t)
        rows.append(tl)
    sheet = np.zeros((T * len(rows), T * len(rows[0]), 4), dtype=np.uint8)
    for r, tl in enumerate(rows):
        for c, t in enumerate(tl):
            sheet[r * T:(r + 1) * T, c * T:(c + 1) * T] = t
    Image.fromarray(sheet, 'RGBA').save(OUT)
    print(OUT.name, sheet.shape[1], 'x', sheet.shape[0])
