"""Generates the effect sprite sheets in public/assets/fx/ (1:1 pixels, palette from pixlib).

  fx_hit_slash      28x28  x5   Khopesh quick slash (crescent + sparks)       faces right of the hit
  fx_hit_dust       40x40  x6   Stone Maul heavy impact (flash, sand ring, debris)
  fx_hit_spark      16x16  x4   Oath Javelin small spark
  fx_ash_burst     128x128 x8   Ash Strike: expanding ember fire ring (radius 64 = ASH.radius)
  fx_death_puff     32x32  x6   Enemy death: sand/ash cloud
  fx_coin_sparkle   16x16  x5   Coin pickup twinkle
  fx_particles       8x8   x8   Particle frames: sand, ash, embers, bone mote
  proj_arrow        12x5        Cursed Archer arrow
  proj_fireball     12x12       Hollow Warden flame shot

Run: python scripts/gen-fx.py
"""
from __future__ import annotations

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from pixlib import Canvas, sheet, save  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / 'public' / 'assets' / 'fx'


def rend(c: Canvas):
    return c.render(outline=False, shade=False)


def ring_pts(cx, cy, r, a0, a1, n=40):
    return [(cx + math.cos(math.radians(a0 + (a1 - a0) * i / n)) * r,
             cy + math.sin(math.radians(a0 + (a1 - a0) * i / n)) * r) for i in range(n + 1)]


# --------------------------------------------------------------------------- hit slash
def hit_slash():
    frames = []
    for f in range(5):
        c = Canvas(28, 28)
        cx, cy = 18, 14  # arc centre (crescent bulges to the right = away from the attacker)
        r = [9, 11, 12, 12, 12][f]
        width = [2, 4, 4, 2, 1][f]
        span = [(-70, 70), (-62, 62), (-55, 55), (-45, 45), (-35, 35)][f]
        outer = ring_pts(cx - 6, cy, r + 2, *span)
        inner = ring_pts(cx - 6 - width, cy, r + 2, *span)[::-1]
        if f < 4:
            c.poly('e_sand', outer + inner)
            outer2 = ring_pts(cx - 6, cy, r + 1, span[0] + 8, span[1] - 8)
            inner2 = ring_pts(cx - 6 - max(1, width - 1), cy, r + 1, span[0] + 8, span[1] - 8)[::-1]
            c.poly('e_gold', outer2 + inner2)
            if f in (1, 2):
                core_o = ring_pts(cx - 6, cy, r + 1, span[0] + 18, span[1] - 18)
                core_i = ring_pts(cx - 6 - 1, cy, r + 1, span[0] + 18, span[1] - 18)[::-1]
                c.poly('e_bone', core_o + core_i)
        # sparks flying outward
        for k in range(5):
            a = math.radians(-60 + k * 30)
            d = 6 + f * 3 + (k % 2) * 2
            if f < 4 or k % 2:
                c.px('e_gold' if k % 2 else 'e_org', cx - 2 + math.cos(a) * (r + d - 4), cy + math.sin(a) * (r + d - 4))
        frames.append(rend(c))
    return sheet(frames)


# --------------------------------------------------------------------------- hit dust (maul)
def hit_dust():
    rng = random.Random(11)
    frames = []
    debris = [(rng.uniform(0, 2 * math.pi), rng.uniform(0.7, 1.2)) for _ in range(9)]
    for f in range(6):
        c = Canvas(40, 40)
        cx = cy = 20
        if f == 0:  # impact flash
            for a in range(8):
                ang = a * math.pi / 4
                c.line('e_bone', cx, cy, cx + math.cos(ang) * 8, cy + math.sin(ang) * 8, 1)
            c.ell('e_bone', cx, cy, 3, 3)
            c.ell('e_gold', cx, cy, 1, 1)
        else:
            r = 4 + f * 3
            n = 12
            for i in range(n):
                ang = 2 * math.pi * i / n + f * 0.2
                bx, by = cx + math.cos(ang) * r, cy + math.sin(ang) * r * 0.75
                size = 3 if f < 4 else 2
                col = 'e_sand' if i % 3 else 'e_bone'
                if f >= 4 and i % 2:
                    col = 'e_dsand'
                if f == 5 and i % 3 == 0:
                    continue
                c.rect(col, int(bx) - 1, int(by) - 1, size, size - (1 if f > 3 else 0))
        # debris chunks thrown out and up
        for k, (ang, spd) in enumerate(debris):
            if f == 0:
                continue
            d = f * 3.4 * spd
            x = cx + math.cos(ang) * d
            y = cy + math.sin(ang) * d * 0.8 - f * 1.2 + (f * f) * 0.35
            if f == 5 and k % 2:
                continue
            c.rect('e_dsand' if k % 2 else 'e_sand', int(x), int(y), 2, 2)
        frames.append(rend(c))
    return sheet(frames)


# --------------------------------------------------------------------------- hit spark (javelin)
def hit_spark():
    frames = []
    for f in range(4):
        c = Canvas(16, 16)
        cx = cy = 8
        L = [3, 6, 5, 3][f]
        for a in range(4):
            ang = a * math.pi / 2
            c.line('e_gold', cx, cy, cx + math.cos(ang) * L, cy + math.sin(ang) * L, 1)
        if f in (1, 2):
            for a in range(4):
                ang = a * math.pi / 2 + math.pi / 4
                c.line('e_org', cx, cy, cx + math.cos(ang) * (L - 2), cy + math.sin(ang) * (L - 2), 1)
        c.rect('e_bone', cx - 1, cy - 1, 2, 2)
        if f == 3:
            c.px('e_org', 3, 4)
            c.px('e_org', 12, 11)
            c.px('e_red', 11, 3)
        frames.append(rend(c))
    return sheet(frames)


# --------------------------------------------------------------------------- ash burst
def ash_burst():
    S = 128
    C = 63.5
    rng = random.Random(7)
    spikes = [rng.uniform(0.0, 1.0) for _ in range(72)]
    frames = []
    radii = [10, 26, 42, 54, 62, 63, 64, 64]
    for f in range(8):
        c = Canvas(S, S)
        r = radii[f]
        thick = [10, 18, 16, 14, 11, 8, 5, 3][f]
        for y in range(S):
            for x in range(S):
                dx, dy = x - C, y - C
                d = math.hypot(dx, dy)
                ang = math.atan2(dy, dx)
                k = int(((ang + math.pi) / (2 * math.pi)) * 72) % 72
                edge = r + spikes[k] * (3 if f < 6 else 1)  # ragged leading edge
                inner = r - thick
                if f == 0:
                    if d <= edge:
                        c.px('e_core' if d < r * 0.5 else 'e_gold', x, y)
                    continue
                if d > edge or d < inner:
                    continue
                depth = (d - inner) / max(1e-6, edge - inner)  # 0 inner .. 1 outer
                if f <= 2 and d < r - thick * 0.6:
                    col = 'e_gold' if f == 1 else 'e_org'
                elif depth > 0.85:
                    col = 'e_core' if f < 5 else 'e_gold'
                elif depth > 0.6:
                    col = 'e_gold' if f < 5 else 'e_org'
                elif depth > 0.3:
                    col = 'e_org'
                else:
                    col = 'e_red'
                # licks of flame: dissolve the inner edge with a dither as the ring thins
                if f >= 4 and rng.random() < 0.5 and depth < 0.35:
                    continue
                if f >= 6 and rng.random() < 0.35:
                    continue
                c.px(col, x, y)
        # ash flecks and embers flung outwards / left inside the ring
        for k in range(30 + f * 6):
            ang = rng.uniform(0, 2 * math.pi)
            d = rng.uniform(4, min(63, r + 8))
            col = rng.choice(['e_ash', 'e_ash', 'e_org', 'e_gold', 'e_dsand'])
            if f >= 4 and col in ('e_gold',):
                col = 'e_org'
            x, y = C + math.cos(ang) * d, C + math.sin(ang) * d
            if f == 0 and d > 12:
                continue
            c.px(col, x, y)
            if col == 'e_ash' and f > 1:
                c.px(col, x + 1, y)
        frames.append(rend(c))
    return sheet(frames)


# --------------------------------------------------------------------------- death puff
def death_puff():
    rng = random.Random(3)
    blobs = [(rng.uniform(-9, 9), rng.uniform(-2, 7), rng.uniform(3, 6)) for _ in range(9)]
    frames = []
    for f in range(6):
        c = Canvas(32, 32)
        cx, cy = 16, 20
        for k, (bx, by, br) in enumerate(blobs):
            grow = 0.5 + f * 0.22
            x = cx + bx * (0.6 + f * 0.18)
            y = cy + by - f * 1.6
            rr = br * grow * (1.0 - f * 0.08)
            col = 'e_sand' if k % 3 else 'e_ash'
            c.ell(col, x, y, rr, rr * 0.85)
        # shade pass: dark underside, light top for volume (manual because emissive skips shading)
        out = Canvas(32, 32)
        out.idx[:] = c.idx
        for y in range(32):
            for x in range(32):
                m = c.idx[y, x]
                if not m:
                    continue
                below = c.idx[y + 1, x] if y + 1 < 32 else 0
                above = c.idx[y - 1, x] if y > 0 else 0
                if not above:
                    out.idx[y, x] = _mat('e_bone') if m == _mat('e_sand') else _mat('e_sand')
                elif not below:
                    out.idx[y, x] = _mat('e_dsand') if m == _mat('e_sand') else _mat('e_ash')
        # dissolve: later frames lose pixels
        keep = [1.0, 1.0, 0.9, 0.7, 0.45, 0.2][f]
        r2 = random.Random(f * 31 + 5)
        for y in range(32):
            for x in range(32):
                if out.idx[y, x] and r2.random() > keep:
                    out.idx[y, x] = 0
        frames.append(rend(out))
    return sheet(frames)


def _mat(name: str) -> int:
    from pixlib import M
    return M[name]


# --------------------------------------------------------------------------- coin sparkle
def coin_sparkle():
    frames = []
    for f in range(5):
        c = Canvas(16, 16)
        cx = cy = 8
        L = [1, 3, 5, 3, 1][f]
        if f < 4:
            c.line('e_gold', cx, cy - L, cx, cy + L, 1)
            c.line('e_gold', cx - L, cy, cx + L, cy, 1)
        if f in (1, 2, 3):
            d = max(1, L - 2)
            c.px('e_org', cx - d, cy - d)
            c.px('e_org', cx + d, cy - d)
            c.px('e_org', cx - d, cy + d)
            c.px('e_org', cx + d, cy + d)
        if f in (1, 2, 3):
            c.px('e_bone', cx, cy)
            if f == 2:
                c.rect('e_bone', cx - 1, cy - 1, 2, 2)
        if f == 4:
            c.px('e_gold', 4, 4)
            c.px('e_bone', 12, 11)
            c.px('e_org', 11, 3)
        frames.append(rend(c))
    return sheet(frames)


# --------------------------------------------------------------------------- particles
def particles():
    frames = []
    defs = [
        lambda c: c.px('e_sand', 3, 3),  # 0 sand grain
        lambda c: (c.rect('e_sand', 3, 3, 2, 2), c.px('e_dsand', 4, 4)),  # 1 sand grain 2px
        lambda c: (c.rect('e_ash', 3, 3, 2, 2)),  # 2 ash fleck
        lambda c: c.rect('e_org', 3, 3, 2, 2),  # 3 ember small
        lambda c: (c.rect('e_org', 2, 3, 4, 2), c.rect('e_org', 3, 2, 2, 4), c.rect('e_gold', 3, 3, 2, 2)),  # 4 ember big
        lambda c: (c.rect('e_red', 3, 3, 2, 2), c.px('e_org', 3, 3)),  # 5 ember red
        lambda c: c.rect('e_bone', 3, 3, 2, 1),  # 6 bone mote
        lambda c: (c.rect('e_ash', 2, 3, 4, 2), c.px('e_dsand', 3, 2)),  # 7 ash flake
    ]
    for d in defs:
        c = Canvas(8, 8)
        d(c)
        frames.append(rend(c))
    return sheet(frames)


# --------------------------------------------------------------------------- projectiles
def proj_arrow():
    c = Canvas(12, 5)
    c.line('leather', 1, 2, 9, 2, 1)  # shaft
    c.rect('bone', 2, 2, 5, 1)
    c.poly('iron', [(9, 0), (11, 2), (9, 4)])  # head
    c.px('bone', 9, 2)
    c.px('red', 0, 1)
    c.px('red', 0, 3)
    c.px('red', 1, 1)
    c.px('red', 1, 3)
    return c.render(outline=True, shade=False)


def proj_fireball():
    c = Canvas(12, 12)
    # trailing flame to the left, round head to the right
    c.poly('e_red', [(0, 6), (4, 3), (8, 2), (11, 4), (11, 8), (8, 10), (4, 9)])
    c.poly('e_org', [(2, 6), (5, 4), (8, 3), (10, 5), (10, 7), (8, 9), (5, 8)])
    c.ell('e_gold', 8, 6, 2, 2)
    c.px('e_core', 8, 6)
    c.px('e_org', 1, 4)
    c.px('e_red', 0, 8)
    return rend(c)


if __name__ == '__main__':
    out = {
        'fx_hit_slash': hit_slash(),
        'fx_hit_dust': hit_dust(),
        'fx_hit_spark': hit_spark(),
        'fx_ash_burst': ash_burst(),
        'fx_death_puff': death_puff(),
        'fx_coin_sparkle': coin_sparkle(),
        'fx_particles': particles(),
        'proj_arrow': proj_arrow(),
        'proj_fireball': proj_fireball(),
    }
    for name, img in out.items():
        save(img, OUT / f'{name}.png')
        print(f'fx/{name}.png {img.size}')
