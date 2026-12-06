"""Parallax backdrop: the buried skyline of Ur-Saba (domes, arches, towers, broken colonnades),
two depths, tileable horizontally. Drawn as flat silhouettes with a lit rim and a few glowing
windows, so they sit behind the play field without competing with it.

Run: python scripts/art/backdrop.py -> public/assets/tilesets/bg_city_far.png, bg_city_near.png
"""
from __future__ import annotations

import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'tilesets'
WD, HT = 512, 216


def skyline(seed: int, body, rim, win, base_y: int, scale: float) -> Image.Image:
    rnd = random.Random(seed)
    m = Image.new('L', (WD * 3, HT), 0)  # draw 3 tiles wide, keep the middle (seamless edges)
    d = ImageDraw.Draw(m)
    x = 0
    while x < WD * 3:
        kind = rnd.choice(['dome', 'tower', 'arch', 'cols', 'block', 'block', 'ziggurat'])
        w = int(rnd.randint(28, 64) * scale)
        h = int(rnd.randint(40, 110) * scale)
        top = base_y - h
        if kind == 'dome':
            d.rectangle([x, top + w // 2, x + w, base_y], fill=255)
            d.ellipse([x, top, x + w, top + w], fill=255)
            d.rectangle([x + w // 2 - 1, top - 8, x + w // 2 + 1, top], fill=255)  # spire
        elif kind == 'tower':
            w = max(10, w // 2)
            d.rectangle([x, top - 20, x + w, base_y], fill=255)
            for k in range(0, w, 4):  # crenels
                d.rectangle([x + k, top - 24, x + k + 2, top - 20], fill=255)
        elif kind == 'arch':
            d.rectangle([x, top, x + w, base_y], fill=255)
            aw = w // 2
            d.ellipse([x + w // 4, top + h // 3, x + w // 4 + aw, top + h // 3 + aw], fill=0)
            d.rectangle([x + w // 4, top + h // 3 + aw // 2, x + w // 4 + aw, base_y], fill=0)
        elif kind == 'cols':
            for k in range(rnd.randint(3, 5)):
                cx = x + k * 10
                ch = h - rnd.randint(0, h // 2)
                d.rectangle([cx, base_y - ch, cx + 5, base_y], fill=255)
            d.rectangle([x - 2, base_y - h - 4, x + 44, base_y - h], fill=255)
            w = 46
        elif kind == 'ziggurat':
            for k in range(4):
                inset = k * w // 8
                d.rectangle([x + inset, base_y - (k + 1) * h // 4, x + w - inset, base_y], fill=255)
        else:
            d.rectangle([x, top, x + w, base_y], fill=255)
            # broken top
            for k in range(0, w, 3):
                if rnd.random() < 0.3:
                    d.rectangle([x + k, top - rnd.randint(1, 6), x + k + 2, top], fill=255)
        x += w + rnd.randint(0, 18)
    d.rectangle([0, base_y, WD * 3, HT], fill=255)  # sand that buried the city
    a = np.array(m)[:, WD:WD * 2] > 0
    out = np.zeros((HT, WD, 4), dtype=np.uint8)
    out[a] = (*body, 255)
    # lit rim on top / left edges
    up = np.zeros_like(a)
    up[1:] = a[1:] & ~a[:-1]
    lf = np.zeros_like(a)
    lf[:, 1:] = a[:, 1:] & ~a[:, :-1]
    out[up | lf] = (*rim, 255)
    # a few glowing windows
    ys, xs = np.nonzero(a)
    for _ in range(26):
        i = rnd.randrange(len(xs))
        wx, wy = xs[i], ys[i]
        if wy < base_y - 8 and a[wy:wy + 4, wx:wx + 2].all():
            out[wy:wy + 3, wx:wx + 2] = (*win, 255)
    return Image.fromarray(out, 'RGBA')


if __name__ == '__main__':
    far = skyline(1, body=(40, 34, 58), rim=(86, 70, 104), win=(170, 100, 70), base_y=170, scale=0.8)
    near = skyline(2, body=(22, 18, 34), rim=(110, 76, 92), win=(255, 120, 50), base_y=196, scale=1.1)

    def bold(img):  # a second lit row under the rim: bolder silhouettes
        a = np.array(img)
        solid = a[..., 3] > 0
        top = solid & ~np.vstack([np.zeros((1, a.shape[1]), bool), solid[:-1]])
        top2 = np.vstack([np.zeros((1, a.shape[1]), bool), top[:-1]]) & solid & ~top
        a[top2, :3] = (60, 46, 66)
        return Image.fromarray(a, 'RGBA')

    far, near = bold(far), bold(near)
    OUT.mkdir(parents=True, exist_ok=True)
    far.save(OUT / 'bg_city_far.png')
    near.save(OUT / 'bg_city_near.png')
    print('bg_city_far.png bg_city_near.png')
