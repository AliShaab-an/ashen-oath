"""Memories of Nizar: three small keepsakes hidden in World 1's secret areas (20x20 each, chunky style
with the dark outline, same palette as the characters and props).
  0 toy horse (wood, worn smooth)   1 practice spear (tip blunted with cloth)   2 carving (a warrior and a boy)
Run: python scripts/art/memories.py -> public/assets/props/memories.png
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from pixlib import Canvas, save, sheet  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'props'
S = 20


def toy_horse() -> Canvas:
    c = Canvas(S, S)
    # four stubby legs, body, neck, head with ear and mane, a tiny red saddle cloth
    for x in (5, 8, 12, 15):
        c.rect('leather', x, 12, 2, 5)
    c.rect('leather', 5, 16, 2, 1)
    c.rect('leather', 15, 16, 2, 1)
    c.rect('sand', 4, 8, 13, 5)  # body
    c.rect('sand', 14, 3, 4, 7)  # neck
    c.rect('sand', 15, 2, 5, 4)  # head
    c.rect('sand', 18, 5, 2, 3)  # muzzle
    c.px('leather', 16, 1)  # ear
    c.px('leather', 17, 1)
    c.rect('leather', 13, 3, 2, 6)  # mane
    c.px('dark', 17, 3)  # eye
    c.rect('red', 7, 8, 5, 2)  # saddle cloth
    c.line('leather', 4, 9, 2, 12, 1)  # tail
    return c


def practice_spear() -> Canvas:
    c = Canvas(S, S)
    c.line('leather', 3, 17, 15, 5, 2)  # shaft, leaning
    c.line('bronze', 3, 17, 5, 15, 2)  # butt cap
    c.poly('wrap', [(14, 7), (18, 2), (19, 3), (16, 9)])  # blunt head wrapped in cloth
    c.ell('wrap', 16, 5, 3, 3)
    c.line('red', 13, 8, 17, 6, 1)  # cloth ties
    c.line('red', 12, 10, 15, 8, 1)
    c.px('bone', 15, 4)
    return c


def carving() -> Canvas:
    c = Canvas(S, S)
    c.rect('sand', 2, 2, 16, 16)  # stone slab
    c.rect('dark', 4, 4, 12, 12)  # recess
    # a tall warrior and a small boy, sharing one spear between them
    c.ell('bone', 7, 7, 1.6, 1.6)  # warrior head
    c.rect('bone', 6, 9, 3, 6)  # warrior body
    c.rect('bone', 5, 14, 5, 1)  # feet
    c.ell('bone', 13, 10, 1.4, 1.4)  # boy head
    c.rect('bone', 12, 12, 2, 3)  # boy body
    c.rect('bone', 11, 14, 4, 1)  # feet
    c.line('bronze', 5, 13, 16, 5, 1)  # the spear across both hands
    c.px('e_org', 16, 5)  # ember tip
    c.px('e_gold', 15, 6)
    return c


if __name__ == '__main__':
    save(sheet([toy_horse().render(), practice_spear().render(), carving().render()]), OUT / 'memories.png')
    print('memories.png 3 frames')
