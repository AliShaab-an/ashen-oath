"""World 2, stage 2 art (original, chunky style): the Gatekeeper mini-boss (64x56 frames, public/assets/enemies/gatekeeper),
the battering ram (public/assets/props/ram.png, 2 frames 80x44) and Nizar's ember silhouette (props/nizar_glimpse.png).
Run: python scripts/art/valley_stage2.py
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import valley_enemies as ve  # noqa: E402,F401  (registers the shared materials)
from pixlib import Canvas, save, sheet, stride_cycle, set_style, style  # noqa: E402

set_style('chunky')  # world props; characters below switch to the knight look
from valley_enemies import limb  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets'
BW, BH = 64, 56
BG = BH - 1
BCX = 26


def gk(dy=0, lean=0, front=(3, 0), back=(-3, 0), arm=(8, 3), pole=-70.0, shield=(-3, 6), hip_drop=0, crouch=0,
       eyes='e_org', mouth=False, flare=False, bash=0):
    """The Gatekeeper: a bronze-helmed warden with a halberd and a round shield (bash = shield thrust forward)."""
    c = Canvas(BW, BH)
    hipY = BG - 15 + hip_drop + crouch
    shY = hipY - 14 + dy
    sx = BCX + lean
    for ft, lx in ((back, BCX - 4), (front, BCX + 4)):
        foot = (lx + ft[0], BG - 1 - ft[1])
        limb(c, 'iron', (lx, hipY), foot, 8.5, 8.5, 1, 4)
        c.rect('boot', round(foot[0]) - 2, round(foot[1]) - 1, 8, 3)
    # back arm carries the shield
    bs = (sx - 4, shY + 3)
    bh = (bs[0] + shield[0] + bash * 9, bs[1] + shield[1])
    limb(c, 'ashskin', bs, bh, 8, 8, -1, 4)
    # torso: a long tabard over plate
    c.poly('ashskin', [(sx - 9, shY), (sx + 8, shY - 1), (BCX + 8, hipY + 2), (BCX - 8, hipY + 2)])
    c.poly('iron', [(sx - 8, shY + 1), (sx + 7, shY), (sx + 6, shY + 10), (sx - 7, shY + 11)])
    c.poly('cloth', [(BCX - 6, shY + 9), (BCX + 6, shY + 9), (BCX + 7, hipY + 8), (BCX - 7, hipY + 8)])  # tabard
    c.rect('bronze', sx - 6, shY + 4, 12, 2)
    for k in range(3):
        c.line('e_org', sx - 5 + k * 5, shY + 6, sx - 4 + k * 5, shY + 10, 1)
    c.rect('leather', BCX - 9, hipY - 1, 19, 3)
    # head: ash-grey face under a tall bronze helm with a plume
    hx, hy = sx + 3, shY - 8
    c.ell('ashskin', hx, hy, 6, 5.5)
    c.rect('ashskin', hx - 3, hy + 4, 8, 4)
    c.poly('bronze', [(hx - 7, hy - 1), (hx - 6, hy - 8), (hx + 2, hy - 9), (hx + 6, hy - 3), (hx, hy - 1)])
    c.rect('bronze', hx - 8, hy - 1, 3, 8)  # neck guard
    c.rect('bronze', hx + 4, hy - 2, 2, 7)  # nasal guard
    c.line('plume', hx - 3, hy - 9, hx - 10, hy - 13, 3)
    c.rect('dark', hx + 0, hy + 0, 3, 2)
    c.rect('dark', hx + 5, hy + 0, 2, 2)
    c.px(eyes, hx + 1, hy)
    c.px(eyes, hx + 5, hy)
    if flare:
        c.px('e_core', hx + 1, hy + 1)
        c.px('e_core', hx + 5, hy + 1)
    c.rect('dark', hx - 1, hy - 2, 8, 1)
    c.px('ashskin', hx + 7, hy + 2)
    c.rect('dark', hx + 1, hy + 4, 5, 2 if mouth else 1)
    # front arm and the halberd: a long pole with an axe blade and a spike
    fs = (sx + 5, shY + 3)
    hand = (fs[0] + arm[0], fs[1] + arm[1])
    a = math.radians(pole)
    ex, ey = hand[0] + math.cos(a) * 26, hand[1] + math.sin(a) * 26
    bx, by = hand[0] - math.cos(a) * 12, hand[1] - math.sin(a) * 12
    c.line('wood', bx, by, ex, ey, 2)
    nx, ny = -math.sin(a), math.cos(a)
    c.poly('steel', [(ex - math.cos(a) * 6, ey - math.sin(a) * 6), (ex + nx * 9 - math.cos(a) * 2, ey + ny * 9 - math.sin(a) * 2),
                     (ex + nx * 3 + math.cos(a) * 1, ey + ny * 3 + math.sin(a) * 1)])
    c.line('steel', ex, ey, ex + math.cos(a) * 5, ey + math.sin(a) * 5, 1)
    c.px('e_org', ex + math.cos(a) * 5, ey + math.sin(a) * 5)
    limb(c, 'ashskin', fs, hand, 8, 8, -1, 4)
    c.ell('iron', fs[0], fs[1] - 1, 4, 3)
    # the round shield (in front of the back arm), bigger when it bashes
    sxs, sys_ = bh[0] + 2 + bash * 3, bh[1]
    c.ell('bronze', sxs, sys_, 7 if bash else 6, 9)
    c.ell('iron', sxs, sys_, 2.5, 3.5)
    c.px('e_org', sxs, sys_)
    return c


def lying(step):
    c = Canvas(BW, BH)
    y = BG - 3
    c.rect('ashskin', BCX - 12, y - (8, 5, 3)[step], 28, (9, 6, 4)[step])
    c.ell('bronze', BCX + 18, y - 2, 6, 5)
    c.px('e_red', BCX + 20, y - 3)
    c.line('wood', BCX - 22, y, BCX - 4, y + 1, 2)
    c.ell('bronze', BCX - 14, y - 4, 7, 3)
    return c


def gatekeeper_anims():
    a = {}
    a['idle'] = [gk(dy=(0, 0, 1, 1)[i], lean=1, arm=(7, 4 + (0, 0, 1, 1)[i]), pole=-80) for i in range(4)]
    a['move'] = []
    for i in range(6):
        f, b, low = stride_cycle(i, 6, 3, 2, contact=0.6)
        a['move'].append(gk(dy=low, lean=2, front=f, back=b, arm=(7, 5), pole=-78))
    a['windup'] = [gk(lean=-2, crouch=2, arm=(-3, -6), pole=-150, flare=True, eyes='e_core'),
                   gk(lean=-3, crouch=3, arm=(-4, -9), pole=-135, flare=True, eyes='e_core', mouth=True),
                   gk(lean=-3, crouch=3, arm=(-4, -9), pole=-135, flare=True, eyes='e_core', mouth=True)]
    a['attack'] = [gk(lean=7, crouch=2, front=(6, 0), back=(-4, 0), arm=(11, 2), pole=-20, mouth=True),
                   gk(lean=9, crouch=3, dy=1, front=(8, 0), back=(-5, 0), arm=(13, 8), pole=45, mouth=True),
                   gk(lean=5, crouch=1, arm=(10, 9), pole=60)]
    a['bashwind'] = [gk(lean=-3, crouch=2, shield=(-6, 5), arm=(6, 4), pole=-95, flare=True, eyes='e_core'),
                     gk(lean=-4, crouch=3, shield=(-8, 5), arm=(6, 4), pole=-95, flare=True, eyes='e_core', mouth=True)]
    a['bash'] = [gk(lean=6, crouch=1, front=(5, 0), back=(-3, 0), shield=(3, 4), bash=1, arm=(6, 4), pole=-95, mouth=True),
                 gk(lean=8, crouch=2, front=(7, 0), back=(-4, 0), shield=(6, 4), bash=1, arm=(6, 4), pole=-95, mouth=True),
                 gk(lean=4, shield=(0, 5), arm=(7, 4), pole=-90)]
    a['hurt'] = [gk(lean=-3, arm=(3, 2), pole=-110, eyes='e_core'), gk(lean=-2, arm=(5, 3), pole=-100)]
    a['death'] = [gk(lean=-3, arm=(3, 6), pole=-120, eyes='e_core'), gk(lean=-6, hip_drop=5, dy=2, arm=(4, 8), pole=-140, eyes='e_red'),
                  gk(lean=-8, hip_drop=9, dy=5, arm=(6, 10), pole=-160, eyes='e_red'), lying(0), lying(1), lying(2)]
    return a


# ============================================================================ the battering ram (80x44, 2 frames)
def ram(frame):
    c = Canvas(80, 44)
    G = 43
    # wheels
    for wx in (16, 62):
        c.ell('wood', wx, G - 6, 6, 6)
        c.ell('iron', wx, G - 6, 2, 2)
        sp = frame * 0.6
        for k in range(4):
            a = sp + k * math.pi / 2
            c.line('wood', wx, G - 6, wx + math.cos(a) * 6, G - 6 + math.sin(a) * 6, 1)
    # frame and shed roof covered in hide
    c.rect('wood', 8, G - 13, 64, 4)
    c.rect('wood', 12, G - 31, 3, 18)
    c.rect('wood', 62, G - 31, 3, 18)
    c.poly('leather', [(8, G - 30), (40, G - 38), (72, G - 30), (72, G - 27), (8, G - 27)])
    c.poly('hay', [(10, G - 28), (40, G - 35), (70, G - 28)])
    for x in (20, 34, 48):
        c.line('wood', x, G - 33, x - 2, G - 27, 1)
    # the log, hung on chains, with an iron head
    c.rect('wood', 2, G - 22, 70, 7)
    c.rect('iron', 66, G - 24, 12, 11)
    c.poly('steel', [(78, G - 18), (71, G - 25), (71, G - 11)])
    c.line('iron', 28, G - 27, 28, G - 22, 1)
    c.line('iron', 52, G - 27, 52, G - 22, 1)
    c.px('e_org', 77, G - 18)
    return c


# ============================================================================ Nizar's ember silhouette (20x34)
def nizar():
    c = Canvas(20, 34)
    G = 33
    # a boy seen from the front, drawn as a dark ember-lit figure: the ember is his name, burning
    c.ell('dark', 10, G - 26, 4.5, 4.5)
    c.rect('dark', 6, G - 21, 9, 12)
    c.rect('dark', 6, G - 10, 3, 10)
    c.rect('dark', 12, G - 10, 3, 10)
    c.line('dark', 6, G - 20, 3, G - 11, 2)
    c.line('dark', 15, G - 20, 18, G - 12, 2)
    c.line('e_org', 5, G - 29, 15, G - 29, 1)  # ember rim light on the crown
    c.line('e_org', 5, G - 20, 5, G - 10, 1)
    c.line('e_org', 15, G - 20, 15, G - 10, 1)
    c.px('e_core', 8, G - 26)
    c.px('e_core', 12, G - 26)
    c.px('e_org', 10, G - 5)
    return c


if __name__ == '__main__':
    d = OUT / 'enemies' / 'gatekeeper'
    for anim, frames in gatekeeper_anims().items():
        with style('knight'):
            save(sheet([f.render() for f in frames]), d / f'gatekeeper_{anim}.png')
    save(sheet([ram(0).render(), ram(1).render()]), OUT / 'props' / 'ram.png')
    with style('knight'):
        save(nizar().render(), OUT / 'props' / 'nizar_glimpse.png')
    # a quick preview
    prev = [gk().render(), gk(lean=7, arm=(11, 2), pole=-20).render(), gk(lean=6, bash=1, shield=(3, 4)).render(), ram(0).render(), nizar().render()]
    save(sheet(prev), Path(__file__).resolve().parents[2] / 'docs' / 'styletest' / 'valley_stage2.png')
    print('ok')
