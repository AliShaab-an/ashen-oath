"""World decoration sprites (original), scattered by GameScene.decorate() at load time.

One sheet, 32x56 cells, bottom-centre anchored (ceiling pieces are top anchored: see DECO in
src/data/assets.ts). Frames:
 0 broken column      1 tall column       2 Oathguard statue (kneeling)   3 urns
 4 bones + skull      5 dry shrub         6 dead tree                     7 rocks
 8 banner (ceiling)   9 roots (ceiling)  10 chain (ceiling)              11 cobweb (ceiling corner)
12 brazier           13 grass tuft       14 wall carving                 15 fallen block
16 desert grass      17 pottery shards   18 obelisk                      19 hanging lantern (ceiling)

Run: python scripts/art/deco.py -> public/assets/props/deco.png
"""
from __future__ import annotations

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from pixlib import Canvas, save, sheet  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'props' / 'deco.png'
W, H = 32, 56
B = H - 1  # bottom row
CXm = 16


def broken_column() -> Canvas:
    c = Canvas(W, H)
    c.rect('sand', 10, B - 4, 12, 5)  # base
    c.rect('sand', 12, B - 26, 8, 23)
    for x in (13, 16, 18):
        c.line('leather', x, B - 25, x, B - 5, 1)  # fluting
    # broken top, jagged
    c.poly('sand', [(12, B - 26), (14, B - 30), (16, B - 27), (18, B - 32), (20, B - 28), (20, B - 26)])
    c.rect('sand', 23, B - 3, 4, 3)  # fallen chunk
    return c


def tall_column() -> Canvas:
    c = Canvas(W, H)
    c.rect('sand', 9, B - 4, 14, 5)
    c.rect('sand', 12, B - 46, 8, 43)
    for x in (13, 16, 18):
        c.line('leather', x, B - 45, x, B - 5, 1)
    c.rect('sand', 9, B - 50, 14, 4)  # capital
    c.rect('bronze', 10, B - 47, 12, 1)
    return c


def statue() -> Canvas:
    """A kneeling stone Oathguard, sword point down, head bowed."""
    c = Canvas(W, H)
    c.rect('ash', 6, B - 5, 20, 6)  # plinth
    c.rect('ash', 8, B - 7, 16, 2)
    c.poly('ash', [(10, B - 7), (12, B - 22), (20, B - 22), (22, B - 7)])  # cloak/body
    c.ell('ash', 15, B - 26, 4, 4)  # head
    c.rect('ash', 11, B - 29, 7, 2)  # hood rim
    c.line('ash', 20, B - 20, 23, B - 15, 2)  # arm
    c.line('iron', 24, B - 30, 24, B - 8, 2)  # sword, point down
    c.line('iron', 21, B - 27, 27, B - 27, 1)  # guard
    c.px('e_org', 16, B - 26)  # a last ember in the eye
    return c


def urns() -> Canvas:
    c = Canvas(W, H)
    c.ell('sand', 11, B - 6, 5, 6)
    c.rect('sand', 9, B - 14, 4, 3)
    c.rect('leather', 8, B - 15, 6, 1)
    c.line('red', 6, B - 6, 16, B - 6, 1)
    c.ell('leather', 21, B - 4, 4, 4)
    c.rect('leather', 20, B - 10, 3, 2)
    c.line('bronze', 17, B - 4, 25, B - 4, 1)
    return c


def bones() -> Canvas:
    c = Canvas(W, H)
    c.line('bone', 7, B - 1, 15, B - 3, 1)
    c.line('bone', 12, B, 22, B - 1, 1)
    c.ell('bone', 19, B - 4, 3, 3)  # skull
    c.px('dark', 18, B - 4)
    c.px('dark', 20, B - 4)
    c.rect('bone', 18, B - 2, 3, 1)
    c.px('bone', 6, B - 2)
    c.px('bone', 24, B - 1)
    return c


def shrub() -> Canvas:
    c = Canvas(W, H)
    rnd = random.Random(5)
    for k in range(9):
        a = math.radians(-160 + k * 17)
        ln = 6 + rnd.randint(0, 4)
        c.line('leather', 16, B, 16 + math.cos(a) * ln, B + math.sin(a) * ln, 1)
    for k in range(6):
        c.px('moss', 16 + rnd.randint(-6, 6), B - rnd.randint(3, 8))
    return c


def dead_tree() -> Canvas:
    c = Canvas(W, H)
    c.line('leather', 16, B, 15, B - 26, 3)
    c.line('leather', 15, B - 18, 7, B - 28, 2)
    c.line('leather', 15, B - 22, 24, B - 34, 2)
    c.line('leather', 15, B - 26, 13, B - 40, 2)
    c.line('leather', 7, B - 28, 4, B - 33, 1)
    c.line('leather', 24, B - 34, 28, B - 36, 1)
    c.line('leather', 13, B - 40, 16, B - 46, 1)
    c.line('leather', 11, B, 21, B, 1)  # roots
    return c


def rocks() -> Canvas:
    c = Canvas(W, H)
    c.ell('ash', 12, B - 3, 5, 3)
    c.ell('sand', 20, B - 2, 3, 2)
    c.px('ash', 25, B - 1)
    return c


def banner() -> Canvas:
    """Hangs from the ceiling: red cloth with the Oathguard's open-hand sigil."""
    c = Canvas(W, H)
    c.line('bronze', 8, 1, 24, 1, 2)
    c.poly('red', [(10, 3), (22, 3), (22, 30), (16, 26), (10, 30)])
    for x, y in ((15, 10), (16, 10), (17, 10), (14, 12), (18, 12), (15, 14), (16, 14), (17, 14), (16, 16), (16, 18)):
        c.px('e_gold', x, y)
    c.line('bronze', 10, 22, 22, 22, 1)
    return c


def roots() -> Canvas:
    c = Canvas(W, H)
    rnd = random.Random(3)
    for x0 in (10, 15, 20):
        x, y = x0, 0
        ln = rnd.randint(12, 22)
        for _ in range(ln):
            nx = x + rnd.choice((-1, 0, 0, 1))
            c.line('leather', x, y, nx, y + 1, 1)
            x, y = nx, y + 1
        c.px('moss', x, y)
    return c


def chain() -> Canvas:
    c = Canvas(W, H)
    for y in range(0, 26, 3):
        c.rect('iron', 15, y, 2, 2)
        c.px('iron', 16, y + 2)
    c.line('iron', 13, 27, 19, 27, 1)
    c.line('iron', 16, 26, 16, 31, 1)  # hook
    c.px('iron', 15, 31)
    return c


def cobweb() -> Canvas:
    c = Canvas(W, H)
    for k in range(5):
        a = math.radians(5 + k * 20)
        c.line('e_bone', 0, 0, math.cos(a) * 14, math.sin(a) * 14, 1)
    for r in (5, 9, 13):
        for k in range(12):
            a = math.radians(5 + k * 7)
            c.px('e_bone', math.cos(a) * r, math.sin(a) * r)
    return c


def brazier() -> Canvas:
    c = Canvas(W, H)
    c.line('bronze', 12, B, 15, B - 10, 1)
    c.line('bronze', 20, B, 17, B - 10, 1)
    c.poly('bronze', [(9, B - 14), (23, B - 14), (20, B - 10), (12, B - 10)])
    c.rect('dark', 11, B - 15, 10, 1)
    c.ell('e_red', 16, B - 18, 5, 4)
    c.ell('e_org', 16, B - 19, 3, 4)
    c.ell('e_core', 16, B - 18, 1.5, 2)
    return c


def grass() -> Canvas:
    c = Canvas(W, H)
    rnd = random.Random(9)
    for k in range(10):
        x = 8 + k * 1.6
        ln = rnd.randint(3, 7)
        c.line('moss', x, B, x + rnd.choice((-2, -1, 1, 2)), B - ln, 1)
    return c


def carving() -> Canvas:
    """Glyphs cut into a wall slab (background)."""
    c = Canvas(W, H)
    c.rect('leather', 6, B - 22, 20, 22)
    rnd = random.Random(11)
    for row in range(4):
        y = B - 19 + row * 5
        x = 9
        while x < 23:
            k = rnd.randint(0, 3)
            if k == 0:
                c.rect('sand', x, y, 2, 3)
            elif k == 1:
                c.line('sand', x, y + 2, x + 2, y, 1)
            elif k == 2:
                c.ell('sand', x + 1, y + 1, 1, 1)
            else:
                c.line('sand', x, y, x, y + 3, 1)
            x += 4
    return c


def fallen_block() -> Canvas:
    c = Canvas(W, H)
    c.poly('sand', [(6, B), (8, B - 9), (20, B - 11), (24, B - 2), (22, B)])
    c.line('leather', 10, B - 6, 20, B - 7, 1)
    c.px('leather', 14, B - 3)
    return c


def desert_grass() -> Canvas:
    c = Canvas(W, H)
    rnd = random.Random(21)
    for k in range(12):
        x = 6 + k * 1.7
        ln = rnd.randint(4, 10)
        c.line('sand', x, B, x + rnd.choice((-3, -2, 2, 3)), B - ln, 1)
    return c


def shards() -> Canvas:
    c = Canvas(W, H)
    c.poly('sand', [(8, B), (11, B - 3), (13, B)])
    c.poly('leather', [(15, B), (17, B - 4), (20, B - 1)])
    c.line('red', 16, B - 2, 18, B - 2, 1)
    c.poly('sand', [(22, B), (24, B - 2), (26, B)])
    return c


def obelisk() -> Canvas:
    c = Canvas(W, H)
    c.rect('iron', 9, B - 3, 14, 4)
    c.poly('iron', [(12, B - 3), (13, B - 44), (16, B - 50), (19, B - 44), (20, B - 3)])
    for y in range(B - 40, B - 6, 6):
        c.px('e_org', 16, y)
    return c


def lantern() -> Canvas:
    c = Canvas(W, H)
    c.line('iron', 16, 0, 16, 12, 1)
    c.rect('bronze', 13, 12, 7, 2)
    c.rect('e_gold', 14, 14, 5, 6)
    c.rect('e_core', 15, 15, 3, 4)
    c.rect('bronze', 13, 20, 7, 2)
    return c


DECO = [broken_column, tall_column, statue, urns, bones, shrub, dead_tree, rocks, banner, roots, chain, cobweb,
        brazier, grass, carving, fallen_block, desert_grass, shards, obelisk, lantern]

if __name__ == '__main__':
    img = sheet([f().render() for f in DECO])
    save(img, OUT)
    print(OUT.name, len(DECO), 'frames')
