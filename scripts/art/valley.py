"""World 2, The Valley of Fortresses: night backdrop layers and decoration sheet (all original, chunky style).

Parallax layers (512x288, tile horizontally) -> public/assets/tilesets/:
  bg_valley_sky.png    night gradient, stars, a big moon, thin clouds
  bg_valley_hills.png  far hills with fortress silhouettes and a few ember-lit windows
  bg_valley_palms.png  a grove of palms (dark silhouettes with a lit rim)
  bg_valley_near.png   the nearest fortress wall and towers, crenellations, ember glow from inside
Decoration sheet 40x64 cells, bottom-centre anchored -> public/assets/props/deco_valley.png:
  0 date palm   1 leaning palm   2 reeds   3 well   4 tent   5 banner pole (plain cloth)   6 oil cauldron
  7 broken cart   8 hay   9 pottery   10 ladder   11 hanging lantern (top anchored)   12 arrow slit   13 torch post
  14 crates   15 barricade (stakes)   16 palm stump with fruit basket   17 water jar + channel

Run: python scripts/art/valley.py
"""
from __future__ import annotations

import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import pixlib  # noqa: E402
from pixlib import Canvas, hx, save, sheet  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
TILES = ROOT / 'public' / 'assets' / 'tilesets'
PROPS = ROOT / 'public' / 'assets' / 'props'
WD, HT = 512, 288


# ============================================================================ backdrop
def tileable_noise(rnd: random.Random, n: int) -> list[float]:
    return [rnd.random() for _ in range(n)]


def sky() -> Image.Image:
    rnd = random.Random(7)
    a = np.zeros((HT, WD, 4), dtype=np.uint8)
    top, mid, low = np.array([10, 12, 34]), np.array([30, 24, 62]), np.array([120, 58, 66])  # blue-black -> violet -> ember haze
    for y in range(HT):
        t = y / (HT - 1)
        c = top * (1 - t * 2) + mid * (t * 2) if t < 0.5 else mid * (2 - t * 2) + low * (t * 2 - 1)
        a[y, :, :3] = np.clip(c, 0, 255)
        a[y, :, 3] = 255
    # stars: tiny, some twinkle-bright
    for _ in range(170):
        x, y = rnd.randrange(WD), rnd.randrange(int(HT * 0.62))
        v = rnd.choice((150, 190, 230))
        a[y, x, :3] = (v, v, min(255, v + 20))
        if rnd.random() < 0.12:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if 0 <= y + dy < HT:
                    a[y + dy, (x + dx) % WD, :3] = (110, 110, 150)
    # a big moon with a lit rim and craters
    mx, my, r = 360, 72, 26
    for y in range(my - r - 3, my + r + 4):
        for x in range(mx - r - 3, mx + r + 4):
            d = math.hypot(x - mx, y - my)
            if d <= r:
                lit = (x - mx) * -0.5 + (y - my) * -0.5
                col = np.array([244, 232, 200]) if lit > -6 else np.array([214, 198, 170])
                a[y, x, :3] = col
            elif d <= r + 3:
                a[y, x, :3] = np.clip(a[y, x, :3] * 0.6 + np.array([120, 110, 140]) * 0.4, 0, 255)
    for cx, cy, cr in ((mx - 8, my - 6, 4), (mx + 9, my + 8, 5), (mx + 4, my - 12, 3)):
        for y in range(cy - cr, cy + cr + 1):
            for x in range(cx - cr, cx + cr + 1):
                if math.hypot(x - cx, y - cy) <= cr:
                    a[y, x, :3] = (190, 176, 150)
    # thin clouds
    for _ in range(6):
        cx, cy, w = rnd.randrange(WD), rnd.randrange(30, 150), rnd.randint(50, 110)
        for x in range(w):
            for dy in (0, 1):
                xx = (cx + x) % WD
                yy = cy + dy + int(math.sin(x / 9) * 1.5)
                a[yy, xx, :3] = np.clip(a[yy, xx, :3] * 0.5 + np.array([90, 80, 130]) * 0.5, 0, 255)
    return Image.fromarray(a, 'RGBA')


def silhouette(seed: int, body, rim, base_y: int, kind: str) -> Image.Image:
    """Draws on a 3x wide strip and keeps the middle so the edges tile."""
    rnd = random.Random(seed)
    from PIL import ImageDraw

    m = Image.new('L', (WD * 3, HT), 0)
    d = ImageDraw.Draw(m)
    glows: list[tuple[int, int]] = []
    x = 0
    while x < WD * 3:
        if kind == 'hills':
            w = rnd.randint(70, 150)
            h = rnd.randint(18, 54)
            d.ellipse([x - 10, base_y - h, x + w + 10, base_y + h * 2], fill=255)
            if rnd.random() < 0.55:  # a fortress on the hill: wall, towers, crenels
                fx = x + w // 2 - 22
                fy = base_y - h + 4
                d.rectangle([fx, fy - 14, fx + 44, fy + 8], fill=255)
                for tx in (fx - 4, fx + 36):
                    d.rectangle([tx, fy - 28, tx + 10, fy + 8], fill=255)
                    for k in range(0, 10, 4):
                        d.rectangle([tx + k, fy - 32, tx + k + 2, fy - 28], fill=255)
                for k in range(0, 44, 6):
                    d.rectangle([fx + k, fy - 18, fx + k + 3, fy - 14], fill=255)
                glows += [(fx + 12, fy - 6), (fx + 30, fy - 6), (fx + 2, fy - 20)]
            x += w - rnd.randint(10, 40)
        elif kind == 'palms':
            h = rnd.randint(50, 96)
            lean = rnd.randint(-8, 8)
            top = base_y - h
            d.line([x, base_y, x + lean, top], fill=255, width=4)
            for ang in (-150, -115, -80, -50, -20, 15):  # fronds
                a_ = math.radians(ang)
                ex, ey = x + lean + math.cos(a_) * 26, top + math.sin(a_) * 14 + 6
                d.line([x + lean, top, ex, ey], fill=255, width=3)
                d.line([ex, ey, ex + math.cos(a_) * 8, ey + 9], fill=255, width=2)
            x += rnd.randint(18, 52)
        else:  # near fortress wall
            w = rnd.randint(110, 220)
            h = rnd.randint(70, 120)
            top = base_y - h
            d.rectangle([x, top, x + w, base_y], fill=255)
            for k in range(0, w, 12):  # crenellations
                d.rectangle([x + k, top - 8, x + k + 6, top], fill=255)
            if rnd.random() < 0.7:  # tower
                tw = rnd.randint(34, 50)
                tx = x + rnd.randint(0, max(1, w - tw))
                d.rectangle([tx, top - 36, tx + tw, base_y], fill=255)
                for k in range(0, tw, 10):
                    d.rectangle([tx + k, top - 44, tx + k + 5, top - 36], fill=255)
                glows += [(tx + tw // 2 - 2, top - 20), (tx + tw // 2 - 2, top + 6)]
            for k in range(rnd.randint(1, 3)):  # arrow slits glow from inside
                glows.append((x + 14 + k * rnd.randint(30, 60), top + rnd.randint(12, 30)))
            x += w + rnd.randint(-10, 50)
    d.rectangle([0, base_y, WD * 3, HT], fill=255)
    a = (np.array(m)[:, WD:WD * 2] > 0)
    out = np.zeros((HT, WD, 4), dtype=np.uint8)
    out[a] = (*body, 255)
    up = np.zeros_like(a)
    up[1:] = a[1:] & ~a[:-1]
    up2 = np.zeros_like(a)
    up2[1:] = up[:-1] & a[1:]
    lf = np.zeros_like(a)
    lf[:, 1:] = a[:, 1:] & ~a[:, :-1]
    out[(up | lf)] = (*rim, 255)
    out[up2 & ~up] = tuple(int(c * 0.7 + b * 0.3) for c, b in zip(rim, body)) + (255,)
    # ember-lit windows (slits): 2 wide, 4 tall, warm
    for gx, gy in glows:
        gx -= WD
        if 0 <= gx < WD - 3 and 0 <= gy < HT - 5 and a[gy:gy + 4, gx:gx + 2].all():
            out[gy:gy + 4, gx:gx + 2] = (255, 138, 60, 255)
            out[gy:gy + 1, gx:gx + 2] = (255, 220, 140, 255)
    return Image.fromarray(out, 'RGBA')


def backdrop() -> None:
    TILES.mkdir(parents=True, exist_ok=True)
    sky().save(TILES / 'bg_valley_sky.png')
    silhouette(11, (38, 30, 66), (94, 74, 120), 232, 'hills').save(TILES / 'bg_valley_hills.png')
    silhouette(12, (22, 22, 44), (62, 74, 92), 250, 'palms').save(TILES / 'bg_valley_palms.png')
    silhouette(13, (26, 20, 40), (130, 82, 80), 276, 'near').save(TILES / 'bg_valley_near.png')


# ============================================================================ decoration sheet
W, H = 40, 64
B = H - 1
CX = 20
M = pixlib._mats


def addm(name, hi, base, shade, line):
    if name not in M:
        pixlib._add(name, hi, base, shade, line)
        pixlib.M[name] = M[name].id
        pixlib._by_id[M[name].id] = M[name]


addm('leaf', '#A6EA62', '#52A63C', '#2A6A2C', '#0C2A10')
addm('wood', '#B88050', '#7E5230', '#4A2C18', '#1C0E08')
addm('plaster', '#F6E6C2', '#DEC6A0', '#A88A60', '#3A2A1A')
addm('cloth', '#FF8E5C', '#D0482E', '#8A2418', '#2E0A08')
addm('date', '#FFB05A', '#E27A28', '#9A4A18', '#3A1A08')
addm('hay', '#FFE890', '#E6C45A', '#A8862E', '#4A3810')


def palm(lean: int = 0, h: int = 50, fruit: bool = True) -> Canvas:
    c = Canvas(W, H)
    top = B - h
    # curved trunk with ring marks
    pts = [(CX + lean * (1 - (1 - i / 12) ** 2), B - i * h / 12) for i in range(13)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        c.line('wood', x0, y0, x1, y1, 3)
    for i in range(1, 12, 2):
        x, y = pts[i]
        c.line('leather', x - 2, y, x + 2, y, 1)
    c.rect('wood', CX - 4, B - 3, 9, 3)  # root flare
    tx, ty = pts[-1]
    # fronds: curved leaves drooping, light on top
    for ang, ln in ((-165, 17), (-130, 18), (-98, 14), (-60, 18), (-25, 18), (10, 15), (-185, 12)):
        a = math.radians(ang)
        mx, my = tx + math.cos(a) * ln * 0.6, ty + math.sin(a) * ln * 0.45
        ex, ey = tx + math.cos(a) * ln, ty + math.sin(a) * ln * 0.3 + 6
        c.line('leaf', tx, ty, mx, my, 2)
        c.line('leaf', mx, my, ex, ey, 2)
        c.px('leaf', ex, ey + 1)
    if fruit:  # date clusters hanging under the crown
        for dx in (-3, 3):
            c.ell('date', tx + dx, ty + 5, 2, 3)
        c.px('e_gold', tx - 3, ty + 4)
    return c


def reeds() -> Canvas:
    c = Canvas(W, H)
    for i, (dx, hh) in enumerate(((-8, 18), (-4, 24), (0, 16), (4, 26), (8, 20), (12, 14))):
        c.line('leaf', CX + dx, B, CX + dx + (i % 3 - 1) * 2, B - hh, 2)
        if hh > 20:
            c.rect('wood', CX + dx - 1 + (i % 3 - 1) * 2, B - hh - 4, 3, 5)  # cattail
    return c


def well() -> Canvas:
    c = Canvas(W, H)
    c.rect('plaster', CX - 11, B - 14, 22, 14)
    c.rect('dark', CX - 8, B - 14, 16, 3)  # water mouth
    c.rect('wood', CX - 12, B - 30, 3, 17)  # posts
    c.rect('wood', CX + 9, B - 30, 3, 17)
    c.rect('wood', CX - 13, B - 33, 26, 3)  # beam
    c.rect('hay', CX - 12, B - 36, 24, 3)  # thatch
    c.line('leather', CX, B - 30, CX, B - 17, 1)  # rope
    c.rect('wood', CX - 3, B - 18, 6, 4)  # bucket
    return c


def tent() -> Canvas:
    c = Canvas(W, H)
    c.poly('cloth', [(CX - 18, B), (CX, B - 30), (CX + 18, B)])
    c.poly('plaster', [(CX - 4, B), (CX, B - 16), (CX + 4, B)])  # flap
    c.line('wood', CX, B - 30, CX, B - 38, 2)  # pole
    c.poly('cloth', [(CX, B - 38), (CX + 9, B - 36), (CX, B - 33)])  # plain pennant
    c.line('leather', CX - 18, B, CX - 22, B + 0, 1)
    return c


def banner_pole() -> Canvas:
    c = Canvas(W, H)
    c.rect('wood', CX - 1, B - 52, 3, 52)
    c.rect('bronze', CX - 2, B - 54, 5, 3)
    c.poly('cloth', [(CX + 2, B - 50), (CX + 16, B - 46), (CX + 12, B - 40), (CX + 16, B - 34), (CX + 2, B - 36)])  # plain cloth, no symbol
    c.line('wrap', CX + 2, B - 43, CX + 13, B - 43, 1)  # a plain stripe
    return c


def cauldron() -> Canvas:
    c = Canvas(W, H)
    for dx in (-9, 0, 9):
        c.line('wood', CX + dx * 0.5, B - 14, CX + dx, B, 2)  # tripod
    c.ell('iron', CX, B - 17, 11, 8)
    c.rect('iron', CX - 11, B - 22, 22, 3)  # rim
    c.rect('e_org', CX - 8, B - 24, 16, 2)  # glowing oil
    c.rect('e_core', CX - 4, B - 24, 6, 1)
    c.line('dark', CX - 12, B - 20, CX - 15, B - 14, 1)  # handles
    c.line('dark', CX + 12, B - 20, CX + 15, B - 14, 1)
    return c


def cart() -> Canvas:
    c = Canvas(W, H)
    c.rect('wood', CX - 16, B - 12, 30, 7)  # bed
    c.rect('leather', CX - 16, B - 12, 30, 2)
    c.ell('wood', CX - 8, B - 4, 7, 7)  # wheel
    c.ell('dark', CX - 8, B - 4, 3, 3)
    c.line('wood', CX + 14, B - 10, CX + 24, B - 2, 2)  # broken shaft
    c.line('wood', CX - 14, B - 12, CX - 18, B - 20, 2)  # splintered side
    c.rect('hay', CX - 10, B - 17, 14, 5)  # spilled load
    return c


def hay() -> Canvas:
    c = Canvas(W, H)
    c.ell('hay', CX - 6, B - 6, 9, 6)
    c.ell('hay', CX + 7, B - 5, 8, 5)
    c.line('wood', CX - 4, B - 9, CX + 4, B - 3, 1)
    for k in range(5):
        c.line('hay', CX - 8 + k * 4, B - 10, CX - 6 + k * 4, B - 13, 1)
    return c


def pottery() -> Canvas:
    c = Canvas(W, H)
    for dx, hh, w in ((-10, 14, 5), (0, 20, 6), (10, 11, 5)):
        c.ell('sand', CX + dx, B - hh // 2 - 1, w, hh // 2 + 1)
        c.rect('sand', CX + dx - 2, B - hh - 2, 5, 3)
        c.line('red', CX + dx - w + 1, B - hh // 2, CX + dx + w - 1, B - hh // 2, 1)
    return c


def ladder() -> Canvas:
    c = Canvas(W, H)
    c.rect('wood', CX - 6, B - 56, 3, 56)
    c.rect('wood', CX + 4, B - 56, 3, 56)
    for y in range(B - 52, B, 8):
        c.rect('wood', CX - 6, y, 13, 2)
    return c


def lantern() -> Canvas:  # top anchored
    c = Canvas(W, H)
    c.line('iron', CX, 0, CX, 10, 1)
    c.rect('iron', CX - 5, 10, 10, 3)
    c.rect('e_org', CX - 4, 13, 8, 10)
    c.rect('e_core', CX - 2, 15, 4, 6)
    c.rect('iron', CX - 5, 23, 10, 3)
    c.poly('iron', [(CX - 5, 10), (CX, 6), (CX + 5, 10)])
    return c


def arrow_slit() -> Canvas:
    c = Canvas(W, H)
    c.rect('plaster', CX - 8, B - 30, 16, 30)
    c.rect('dark', CX - 2, B - 24, 4, 16)
    c.rect('e_org', CX - 1, B - 18, 2, 3)
    c.rect('plaster', CX - 6, B - 4, 12, 4)
    return c


def torch_post() -> Canvas:
    c = Canvas(W, H)
    c.rect('wood', CX - 1, B - 32, 3, 32)
    c.rect('iron', CX - 4, B - 36, 9, 5)
    c.ell('e_org', CX, B - 42, 4, 6)
    c.ell('e_core', CX, B - 40, 2, 3)
    return c


def crates() -> Canvas:
    c = Canvas(W, H)
    c.rect('wood', CX - 14, B - 12, 14, 12)
    c.rect('wood', CX + 1, B - 10, 12, 10)
    c.rect('wood', CX - 8, B - 24, 13, 12)
    for (x, y, w, h) in ((CX - 14, B - 12, 14, 12), (CX + 1, B - 10, 12, 10), (CX - 8, B - 24, 13, 12)):
        c.line('leather', x, y, x + w - 1, y + h - 1, 1)
    return c


def barricade() -> Canvas:
    c = Canvas(W, H)
    for dx in (-12, -4, 4, 12):
        c.line('wood', CX + dx - 6, B, CX + dx + 4, B - 22, 2)
        c.px('steel', CX + dx + 4, B - 23)
    c.line('wood', CX - 16, B - 8, CX + 16, B - 8, 2)
    return c


def basket() -> Canvas:
    c = Canvas(W, H)
    c.ell('hay', CX, B - 6, 9, 6)
    for k in range(4):
        c.ell('date', CX - 6 + k * 4, B - 11, 2, 2)
    c.line('wood', CX - 9, B - 8, CX + 9, B - 8, 1)
    return c


def jar_channel() -> Canvas:
    c = Canvas(W, H)
    c.ell('sand', CX - 8, B - 9, 6, 9)
    c.rect('sand', CX - 11, B - 20, 6, 3)
    c.rect('plaster', CX - 2, B - 4, 22, 4)  # an irrigation channel edge
    c.rect('e_core', CX, B - 2, 18, 1)
    return c


def sheet_valley() -> None:
    frames = [palm(0, 50), palm(7, 40), reeds(), well(), tent(), banner_pole(), cauldron(), cart(), hay(), pottery(), ladder(), lantern(),
              arrow_slit(), torch_post(), crates(), barricade(), basket(), jar_channel()]
    save(sheet([f.render() for f in frames]), PROPS / 'deco_valley.png')
    print('deco_valley.png', len(frames), 'frames')


if __name__ == '__main__':
    backdrop()
    sheet_valley()
    print('valley backdrop layers written')
