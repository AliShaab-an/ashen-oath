"""Original tomb props: breakable pot, Oath stele (checkpoint, dormant/lit), inscription tablet,
tomb exit door. Run: python scripts/art/props.py -> public/assets/props/*.png
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from pixlib import Canvas, save, sheet  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'props'


def pot() -> Canvas:
    c = Canvas(16, 16)
    c.ell('sand', 8, 10, 5, 5)
    c.rect('sand', 6, 3, 5, 3)
    c.rect('leather', 5, 2, 7, 2)  # lip
    c.line('red', 4, 9, 12, 9, 1)  # painted band
    c.px('dark', 6, 11)
    c.px('dark', 9, 12)
    return c


def stele(lit: bool, t: int = 0) -> Canvas:
    c = Canvas(16, 32)
    c.rect('iron', 3, 6, 10, 24)
    c.rect('iron', 4, 4, 8, 2)
    c.rect('iron', 2, 28, 12, 3)
    # carved oath sigil: an open hand with an eye
    m = ('e_org', 'e_gold')[t % 2] if lit else 'dark'
    for x, y in ((6, 12), (7, 11), (8, 11), (9, 12), (7, 14), (8, 14), (6, 16), (9, 16), (7, 18), (8, 18), (7, 20), (8, 21)):
        c.px(m, x, y)
    if lit:
        c.px('e_core', 7, 14)
        c.px('e_red', 5, 26)
        c.px('e_org', 10, 24)
    return c


def tablet() -> Canvas:
    c = Canvas(16, 16)
    c.rect('sand', 2, 2, 12, 12)
    for y in (5, 8, 11):
        c.line('leather', 4, y, 11, y, 1)
    c.px('leather', 4, 4)
    c.px('dark', 12, 12)
    return c


def door() -> Canvas:
    c = Canvas(32, 48)
    c.rect('sand', 2, 4, 28, 44)
    c.rect('bronze', 2, 4, 28, 3)
    c.rect('dark', 7, 10, 18, 38)
    c.ell('dark', 16, 12, 9, 5)
    # faint daylight from the stairs beyond
    c.rect('e_sand', 11, 16, 10, 2)
    c.rect('e_dsand', 9, 22, 14, 2)
    c.rect('e_dsand', 8, 30, 16, 1)
    c.px('e_org', 16, 6)
    return c


if __name__ == '__main__':
    save(pot().render(), OUT / 'pot.png')
    save(sheet([stele(False).render(), stele(True, 0).render(), stele(True, 1).render()]), OUT / 'stele.png')
    save(tablet().render(), OUT / 'tablet.png')
    save(door().render(), OUT / 'door.png')
    print('props ok')
