"""Sefa, the Lantern Keeper (original story guide) + dialogue portraits.

sefa_idle.png   40x48, 6 frames: a small, hunched spirit-woman in a violet hooded robe, floating a
                hand's breadth above the ground; a lantern on a crooked staff, its flame breathing.
portraits.png   48x48 each: 0 Sefa, 1 Rakan, 2 the Hollow Warden (freed)

Run: python scripts/art/npc.py -> public/assets/props/sefa_idle.png, portraits.png
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from pixlib import Canvas, save, sheet  # noqa: E402

import pixlib as _pl  # noqa: E402
_pl.set_style('knight')  # characters use the knight look (pixlib._KNIGHT)

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'props'
W, H = 40, 48
G = 44  # hover line (the shadow is drawn in game)


def sefa(t: int) -> Canvas:
    c = Canvas(W, H)
    bob = round(math.sin(t / 6 * 2 * math.pi) * 1.5)
    y = G + bob
    cx = 18
    # robe: wide at the hem, ragged, wisps instead of feet
    hem = y
    c.poly('robe', [(cx - 4, y - 24), (cx + 5, y - 24), (cx + 9, hem - 2), (cx + 6, hem), (cx + 3, hem - 2),
                    (cx, hem + 1), (cx - 3, hem - 2), (cx - 7, hem), (cx - 9, hem - 3)])
    for k, xo in enumerate((-6, -1, 4)):
        c.px('e_gold' if (t + k) % 3 == 0 else 'robe', cx + xo, hem + 1)
    # sash of old scrolls and a hanging charm
    c.line('wrap', cx - 5, y - 15, cx + 6, y - 13, 1)
    c.rect('bone', cx - 3, y - 13, 2, 3)
    c.px('red', cx + 3, y - 12)
    # hunched shoulders + hood (head bowed forward)
    c.ell('robe', cx + 1, y - 25, 6, 4)
    c.ell('robe', cx + 4, y - 30, 5, 5)
    c.ell('dark', cx + 6, y - 29, 3, 3.5)  # hood opening
    c.px('skin', cx + 7, y - 27)  # nose tip
    c.px('e_gold', cx + 7, y - 30)  # kind, glowing eyes
    c.px('e_gold', cx + 5, y - 30)
    c.line('bone', cx + 5, y - 26, cx + 8, y - 24, 1)  # a wisp of white hair
    # staff + lantern held out in front
    sx = cx + 11
    c.line('leather', sx, y - 1, sx - 1, y - 30, 2)
    c.line('leather', sx - 1, y - 30, sx + 3, y - 34, 1)  # crook
    c.ell('skin', sx - 1, y - 18, 1.5, 1.5)  # hand on the staff
    c.line('robe', cx + 4, y - 22, sx - 2, y - 18, 2)  # sleeve
    lx, ly = sx + 3, y - 31
    c.line('iron', lx, ly - 2, lx, ly + 1, 1)
    c.rect('bronze', lx - 2, ly + 1, 5, 1)
    flick = (0, 1, 0, 1, 1, 0)[t % 6]
    c.rect('e_gold', lx - 2, ly + 2, 5, 5)
    c.rect('e_core', lx - 1, ly + 3 - flick, 3, 3 + flick)
    c.rect('bronze', lx - 2, ly + 7, 5, 1)
    return c


def portrait_sefa() -> Canvas:
    c = Canvas(48, 48)
    c.ell('robe', 24, 46, 20, 14)  # shoulders
    c.ell('robe', 24, 22, 15, 17)  # hood
    c.ell('dark', 25, 25, 10, 12)  # opening
    c.ell('skin', 25, 27, 7, 9)  # face
    c.line('leather', 20, 25, 23, 25, 1)  # wrinkles / brows
    c.line('leather', 27, 25, 30, 25, 1)
    c.px('e_gold', 22, 27)
    c.px('e_gold', 28, 27)
    c.line('leather', 23, 33, 27, 33, 1)  # mouth
    c.line('bone', 18, 30, 16, 40, 2)  # white hair strands
    c.line('bone', 32, 30, 34, 40, 2)
    c.ell('e_gold', 40, 40, 4, 5)  # the lantern's glow at the edge
    c.ell('e_core', 40, 40, 2, 3)
    c.line('wrap', 10, 40, 38, 44, 1)
    return c


def portrait_rakan() -> Canvas:
    """Face-on, knight style: open steel helm with a red wrap (tails behind), one dark eye, one ember
    eye, red scarf over the mouth, steel pauldron over the navy-blue cape."""
    c = Canvas(48, 48)
    c.ell('cloak', 24, 49, 21, 12)  # shoulders / cape
    c.line('cloth', 34, 16, 45, 30, 3)  # wrap tails behind
    c.line('cloth', 35, 19, 42, 38, 2)
    c.ell('steel', 24, 21, 13, 15)  # helm
    c.rect('steel', 11, 22, 26, 12)  # cheek guards
    c.rect('skin', 16, 18, 16, 14)  # the open face
    c.line('cloth', 10, 13, 38, 13, 3)  # red wrap round the helm
    c.ell('cloth', 36, 15, 3, 3)  # knot
    c.rect('hair', 18, 21, 2, 4)  # dark eye
    c.rect('e_org', 28, 21, 2, 4)  # the ember eye
    c.rect('e_core', 28, 21, 2, 1)
    c.px('e_red', 31, 25)  # crack under the cursed eye
    c.px('e_red', 31, 27)
    c.rect('red', 14, 27, 20, 9)  # scarf over the mouth
    c.line('cloth', 15, 31, 32, 31, 1)  # fold
    c.ell('steel', 9, 43, 8, 5)  # pauldron
    return c


def portrait_warden() -> Canvas:
    c = Canvas(48, 48)
    c.ell('iron', 24, 48, 21, 12)
    c.ell('iron', 24, 22, 13, 15)  # helm
    c.rect('dark', 17, 20, 15, 4)  # visor slit
    c.px('e_bone', 21, 21)  # the fire in him is gone: pale light
    c.px('e_bone', 27, 21)
    c.line('bronze', 24, 7, 24, 34, 1)
    c.rect('red', 22, 2, 5, 6)  # crest
    return c


def portrait_champion() -> Canvas:
    """The Stone-Helm Champion: a whole grey stone helm with an ember-lit visor slit and a stone crest."""
    c = Canvas(48, 48)
    c.ell('iron', 24, 48, 21, 12)
    c.ell('bronze', 10, 43, 7, 4)
    c.ell('stone', 24, 22, 14, 16)
    c.rect('stone', 11, 22, 26, 14)
    c.rect('dark', 15, 21, 19, 4)
    c.px('e_org', 20, 22)
    c.px('e_org', 29, 22)
    c.rect('stone', 22, 18, 4, 16)
    c.line('stone', 24, 8, 24, 3, 4)
    c.line('e_org', 16, 12, 20, 18, 1)
    c.line('e_org', 31, 14, 28, 20, 1)
    return c


def portrait_azhar() -> Canvas:
    """Azhar of the Hollow Flame: a deep hood over a face that is only ember light and shadow."""
    c = Canvas(48, 48)
    c.ell('cloak', 24, 49, 21, 12)
    c.ell('dark', 24, 22, 14, 17)
    c.rect('dark', 12, 20, 24, 20)
    c.ell('e_red', 24, 24, 8, 9)
    c.ell('dark', 24, 24, 6, 7)
    c.rect('e_org', 19, 22, 3, 2)
    c.rect('e_org', 27, 22, 3, 2)
    c.px('e_core', 20, 22)
    c.px('e_core', 28, 22)
    c.line('e_org', 20, 29, 28, 29, 1)
    c.line('e_red', 10, 12, 14, 20, 1)
    c.line('e_red', 38, 12, 34, 20, 1)
    return c


if __name__ == '__main__':
    save(sheet([sefa(t).render() for t in range(6)]), OUT / 'sefa_idle.png')
    save(sheet([p().render() for p in (portrait_sefa, portrait_rakan, portrait_warden, portrait_champion, portrait_azhar)]), OUT / 'portraits.png')
    print('sefa_idle.png portraits.png')
