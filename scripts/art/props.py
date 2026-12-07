"""Original tomb props: breakable pot, Oath stele (checkpoint, dormant/lit), inscription tablet,
tomb exit door. Run: python scripts/art/props.py -> public/assets/props/*.png
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from pixlib import Canvas, save, sheet, style  # noqa: E402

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


# ----------------------------------------------------------------------------- phase 2 props
def shrine(full: bool, weapon: str) -> Canvas:
    """Weapon altar: stone pedestal, the weapon floating over an ember glow (empty once taken)."""
    c = Canvas(24, 32)
    c.rect('sand', 4, 22, 16, 9)
    c.rect('sand', 2, 29, 20, 3)
    c.rect('leather', 4, 22, 16, 1)
    c.px('e_org', 11, 26)
    c.px('e_org', 12, 26)
    if full:
        c.ell('e_red', 12, 12, 5, 5)
        c.ell('e_org', 12, 12, 3, 3)
        if weapon == 'maul':
            c.line('leather', 7, 18, 16, 6, 2)
            c.line('sand', 13, 4, 19, 9, 5)
            c.line('bronze', 13, 4, 19, 9, 1)
        else:
            for k in range(3):
                c.line('leather', 6 + k * 3, 19, 10 + k * 3, 4, 1)
                c.line('bronze', 10 + k * 3, 4, 11 + k * 3, 2, 1)
    return c


def lever(on: bool) -> Canvas:
    c = Canvas(16, 16)
    c.rect('iron', 3, 11, 10, 5)
    c.rect('bronze', 3, 11, 10, 1)
    c.line('leather', 8, 12, 4 if not on else 12, 4, 2)
    c.ell('e_org' if on else 'red', 4 if not on else 12, 4, 1.5, 1.5)
    return c


def gate() -> Canvas:
    c = Canvas(16, 48)
    c.rect('iron', 0, 0, 16, 3)
    c.rect('iron', 0, 45, 16, 3)
    for x in (2, 6, 10, 13):
        c.rect('iron', x, 3, 2, 42)
    for y in (14, 30):
        c.rect('bronze', 0, y, 16, 2)
    return c


def crumble(stage: int) -> Canvas:
    c = Canvas(16, 16)
    c.rect('sand', 0, 0, 16, 16)
    c.rect('wrap', 0, 0, 16, 2)
    for (x0, y0, x1, y1) in ((3, 3, 6, 9), (6, 9, 4, 14), (10, 2, 12, 8), (12, 8, 15, 11)):
        c.line('leather', x0, y0, x1, y1, 1)
    if stage:
        c.line('dark', 1, 6, 8, 7, 1)
        c.line('dark', 8, 7, 14, 13, 1)
    return c


def weapon_icons() -> list[Canvas]:
    out = []
    k = Canvas(16, 16)  # khopesh
    k.line('leather', 3, 13, 6, 10, 2)
    k.line('bronze', 6, 10, 9, 6, 2)
    k.line('bronze', 9, 6, 13, 6, 2)
    k.line('bone', 10, 5, 13, 5, 1)
    out.append(k)
    m = Canvas(16, 16)  # maul
    m.line('leather', 3, 13, 10, 6, 2)
    m.line('sand', 8, 3, 14, 9, 5)
    m.line('bronze', 8, 3, 14, 9, 1)
    out.append(m)
    j = Canvas(16, 16)  # javelin
    j.line('leather', 2, 14, 11, 5, 1)
    j.line('bronze', 11, 5, 14, 2, 2)
    j.px('red', 3, 12)
    out.append(j)
    sw = Canvas(16, 16)  # Sayf al-Ahd: forked twin-tipped blade
    sw.line('leather', 3, 14, 6, 11, 2)
    sw.rect('bronze', 4, 10, 4, 2)
    sw.line('bronze', 6, 10, 12, 4, 2)
    sw.line('bronze', 8, 10, 14, 7, 1)
    sw.px('e_org', 9, 8)
    sw.px('e_org', 11, 6)
    sw.px('e_core', 13, 5)
    out.append(sw)
    return out


def heart_shard() -> Canvas:
    c = Canvas(12, 12)
    c.ell('red', 4, 5, 3, 3)
    c.ell('red', 8, 5, 3, 3)
    c.poly('red', [(1, 6), (11, 6), (6, 11)])
    c.px('e_core', 4, 4)
    return c


if __name__ == '__main__':
    with style('knight'):
        save(sheet([shrine(True, 'maul').render(), shrine(False, 'maul').render()]), OUT / 'shrine_maul.png')
        save(sheet([shrine(True, 'javelins').render(), shrine(False, 'javelins').render()]), OUT / 'shrine_javelins.png')
    save(sheet([lever(False).render(), lever(True).render()]), OUT / 'lever.png')
    save(gate().render(), OUT / 'gate.png')
    save(sheet([crumble(0).render(), crumble(1).render()]), OUT / 'crumble.png')
    with style('knight'):
        save(sheet([w.render() for w in weapon_icons()]), OUT / 'weapon_icons.png')
        save(heart_shard().render(), OUT / 'heart.png')
    print('phase 2 props ok')
