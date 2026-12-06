"""Chunky terrain tiles (the game's style): big bricks with 2 px dark mortar, big flat stones for
natural rock, a bright crust on top with a dark ink line, 2 px ink on exposed sides, rounded outer
corners. One palette per theme. Used by terrain.py."""
from __future__ import annotations

import random

import numpy as np

T = 16
INK = np.array((20, 12, 18), dtype=float)


def hx(s):
    s = s.lstrip('#')
    return np.array([int(s[i:i + 2], 16) for i in (0, 2, 4)], dtype=float)


CHUNKY = {
    'tomb': dict(brick=['#A06A44', '#966040', '#AC744A'], hi='#D29A62', shade='#5E3A24', mortar='#24141A',
                 crust=['#FFD88A', '#F0B85E', '#C88A3E'], rock='#6E4A34', rock_hi='#94684A', rock_dk='#3E281E', tuft='#7EB04A'),
    'desert': dict(brick=['#D8A464', '#CC985A', '#E2B070'], hi='#F6D08E', shade='#9A6A3A', mortar='#3A2216',
                   crust=['#FFF2BC', '#F6D486', '#D6AA5E'], rock='#A87A4C', rock_hi='#CC9C6A', rock_dk='#6E4A2C', tuft='#B8B44E'),
    'temple': dict(brick=['#9C5E50', '#925446', '#A86A58'], hi='#CC8E74', shade='#5A3028', mortar='#20100E',
                   crust=['#FFE27E', '#F0B83C', '#B47A2A'], rock='#6A4038', rock_hi='#8E5A4C', rock_dk='#3A2220', tuft='#7EB04A'),
    # the valley: pale mudbrick and plaster for the fortresses, dark wet earth under green grass
    'valley': dict(brick=['#D6A872', '#CC9E68', '#E0B47E'], hi='#F6D8A4', shade='#96683E', mortar='#3A2416',
                   crust=['#FFF2C0', '#EEC98A', '#C79A5A'], rock='#6A4C34', rock_hi='#8E6A48', rock_dk='#3A281C', tuft='#8CCB5A',
                   crust_rock=['#B6E86E', '#6EB04A', '#3E7A34']),
}


def chunky(th: dict, mask: int, v: int, rock: bool, dark: float = 1.0, deep: bool = False) -> np.ndarray:
    rnd = random.Random(mask * 97 + v * 13 + rock * 1000 + int(dark * 100) + sum(map(ord, th['hi'])))
    img = np.zeros((T, T, 4), dtype=np.uint8)
    img[..., 3] = 255
    n, e, s, w = bool(mask & 1), bool(mask & 2), bool(mask & 4), bool(mask & 8)
    img[..., :3] = hx(th['mortar'])
    if rock:
        stones = [(0, 0, 9, 7), (9, 0, 7, 7), (0, 7, 6, 9), (6, 7, 10, 9)] if v % 2 == 0 else [(0, 0, 7, 8), (7, 0, 9, 8), (0, 8, 10, 8), (10, 8, 6, 8)]
        for (sx, sy, sw, sh) in stones:
            base = hx(th['rock']) * (0.9 + rnd.random() * 0.2)
            for y in range(sy + 1, min(T, sy + sh)):
                for x in range(sx + 1, min(T, sx + sw)):
                    c = base
                    if y == sy + 1 or x == sx + 1:
                        c = hx(th['rock_hi'])
                    elif y >= sy + sh - 2 or x >= sx + sw - 2:
                        c = hx(th['rock_dk'])
                    img[y, x, :3] = np.clip(c * dark, 0, 255)
    else:
        for row in range(2):
            y0 = row * 8
            off = (v * 4 + row * 8) % 16
            for bx in (-1, 0, 1):
                x0 = bx * 16 + off
                base = hx(rnd.choice(th['brick']))
                for y in range(y0, y0 + 6):
                    for x in range(max(0, x0), min(T, x0 + 14)):
                        c = base
                        if y == y0 or x == x0:
                            c = hx(th['hi'])
                        elif y >= y0 + 4 or x >= x0 + 12:
                            c = hx(th['shade'])
                        img[y, x, :3] = np.clip(c * dark, 0, 255)
                if rnd.random() < 0.35:  # a chip
                    cx = x0 + rnd.randint(3, 9)
                    if 0 <= cx < T - 1:
                        img[y0 + 2:y0 + 4, cx:cx + 2, :3] = np.clip(hx(th['shade']) * dark, 0, 255)
    if deep:
        return img
    if w:
        img[:, 0:2, :3] = INK
    if e:
        img[:, T - 2:T, :3] = INK
    if s:
        img[T - 2:T, :, :3] = INK
        for x in range(2, T - 2, 5):
            img[T - 3, x:x + 2, :3] = np.clip(img[T - 3, x:x + 2, :3] * 0.5, 0, 255)
    if n:
        crust = [hx(c) for c in (th.get('crust_rock') if rock and th.get('crust_rock') else th['crust'])]
        img[0, :, :3] = INK
        for x in range(T):
            d = 4 + (1 if (x + v) % 7 in (2, 3) else 0)
            img[1, x, :3] = crust[0]
            img[2:d, x, :3] = crust[1]
            img[d, x, :3] = crust[2]
            img[d + 1, x, :3] = np.clip(INK * 1.2, 0, 255)
        if v == 2 and rock:
            img[1:3, 9:13, :3] = hx(th['tuft'])
    for (cx, cy, cond) in ((0, 0, n and w), (T - 2, 0, n and e), (0, T - 2, s and w), (T - 2, T - 2, s and e)):
        if cond:
            img[cy:cy + 2, cx:cx + 2, 3] = 0
    return img
