"""Original enemies at the hero's scale (Rakan ~31px). Facing right, feet on the bottom-2 row.

Each enemy has: idle, move, windup (the TELEGRAPH: a held, readable pose), attack, hurt, death.
Run: python scripts/art/enemies.py  ->  public/assets/enemies/<id>/<id>_<anim>.png
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from pixlib import Canvas, Scaled, save, sheet, stride_cycle, two_bone  # noqa: E402

import pixlib as _pl  # noqa: E402
_pl.set_style('knight')  # characters use the knight look (pixlib._KNIGHT)

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'enemies'

EK = 1.1  # enemies drawn 1.1x their original rig, in proportion to Rakan (~33 px)


def canvas(ow: int, oh: int, ay: int, k: float = EK) -> Scaled:
    """New canvas k times the old frame; old ground row `ay` lands 2 rows above the new bottom."""
    nh = round(oh * k)
    return Scaled(round(ow * k), nh, k, 0, ay, 0, nh - (oh - ay))


def limb(c, mat, a, b, l1, l2, bend, t):
    j = two_bone(a[0], a[1], b[0], b[1], l1, l2, bend)
    c.line(mat, a[0], a[1], j[0], j[1], t)
    c.line(mat, j[0], j[1], b[0], b[1], t)


def gait(i, n, stride, lift):
    """Walk cycle (pixlib.stride_cycle): planted foot slides back, the other lifts and steps through."""
    return stride_cycle(i, n, stride * 1.3, lift * 1.6, contact=0.55)


def rusty_blade(c, hand, ang, smear=None):
    """The husks still carry the curved swords of Ur-Saba's guard, eaten by rust."""
    a = math.radians(ang)
    ca, sa = math.cos(a), math.sin(a)
    hx, hy = hand
    c.line('leather', hx - ca * 1.5, hy - sa * 1.5, hx + ca * 1.5, hy + sa * 1.5, 1)
    gx, gy = hx + ca * 1.5, hy + sa * 1.5
    px, py = -sa, ca
    c.line('bronze', gx - px * 1.5, gy - py * 1.5, gx + px * 1.5, gy + py * 1.5, 1)
    mx, my = gx + ca * 5, gy + sa * 5
    b = a + math.radians(-18)
    ex, ey = mx + math.cos(b) * 4.5, my + math.sin(b) * 4.5
    c.line('steel', gx, gy, mx, my, 2)
    c.line('steel', mx, my, ex, ey, 2)
    c.px('rust', gx + ca * 2.5, gy + sa * 2.5)  # rust bites
    c.px('rust', mx + math.cos(b) * 2, my + math.sin(b) * 2)
    c.px('bone', ex, ey)
    if smear:
        a0, a1, r = smear
        for k in range(30):
            t = math.radians(a0 + (a1 - a0) * k / 29)
            m = 'e_bone' if k > 20 else 'e_red'
            c.px(m, hx + math.cos(t) * r, hy + math.sin(t) * r)


# =========================================================================== SAND HUSK
# Hunched, linen-wrapped corpse that shambles forward, arms reaching. ~28px tall. 48x40.
HW, HH, HG, HCX = 48, 40, 38, 20


def husk(dy=0, lean=3, front=(2, 0), back=(-2, 0), arm_f=(9, 4), arm_b=(7, 6), head=(0, 0),
         eyes='e_org', hip_drop=0, t=0, claws=False, mouth=False, blade=70.0, smear=None) -> Canvas:
    c = canvas(HW, HH, HG)
    hipY = HG - 10 + hip_drop
    shY = hipY - 9 + dy
    sx = HCX + lean
    # back arm
    bs = (sx, shY + 2)
    limb(c, 'sand', bs, (bs[0] + arm_b[0], bs[1] + arm_b[1]), 5, 5, -1, 3)
    # legs (short, wrapped, dragging)
    limb(c, 'wrap', (HCX - 1, hipY), (HCX - 1 + back[0], HG - 1 - back[1]), 5.5, 5.5, 1, 3)
    limb(c, 'wrap', (HCX + 2, hipY), (HCX + 2 + front[0], HG - 1 - front[1]), 5.5, 5.5, 1, 3)
    for fx, fl in ((HCX - 1 + back[0], back[1]), (HCX + 2 + front[0], front[1])):
        c.rect('sand', round(fx) - 1, round(HG - fl) - 1, 4, 2)
    # hunched torso (leans forward), bandage bands
    c.poly('wrap', [(sx - 5, shY), (sx + 3, shY - 1), (HCX + 5, hipY + 1), (HCX - 4, hipY + 1)])
    for k in range(3):
        y = shY + 2 + k * 3
        c.line('bandage', sx - 4 + k, y, sx + 2 + k, y + 1, 1)
    c.px('dark', sx - 1, shY + 4)
    c.px('dark', HCX + 1, hipY - 2)
    # trailing torn bandage
    c.line('wrap', HCX - 4, hipY - 2, HCX - 8 - t % 2, hipY + 2, 1)
    # head pushed forward, below shoulder line
    hx, hy = sx + 4 + head[0], shY + head[1]
    # a mummy's face: wrapped skull, bandage bands, two sunken sockets with ember pupils,
    # a ridge of nose, a lipless mouth with teeth (gaping in the telegraph and the attack)
    c.ell('wrap', hx, hy, 4.5, 4.5)
    c.line('bandage', hx - 4, hy - 3, hx + 4, hy - 2, 1)
    c.line('bandage', hx - 4, hy + 3, hx + 3, hy + 4, 1)
    for ex in (hx, hx + 3):
        c.rect('dark', ex, hy - 1, 2, 2)
        c.px(eyes, ex + 1, hy - 1)
    if eyes == 'e_core':  # flare during the telegraph
        c.px('e_org', hx + 1, hy)
        c.px('e_org', hx + 4, hy)
    c.px('bandage', hx + 2, hy)  # nose ridge
    c.px('bandage', hx + 5, hy + 1)
    if mouth:
        c.rect('dark', hx + 1, hy + 2, 4, 2)
        c.px('bone', hx + 2, hy + 2)
        c.px('bone', hx + 4, hy + 2)
        c.px('bone', hx + 3, hy + 3)
    else:
        c.rect('dark', hx + 1, hy + 2, 4, 1)
        c.px('bone', hx + 2, hy + 2)
        c.px('bone', hx + 4, hy + 2)
    # front arm reaching
    fs = (sx + 2, shY + 2)
    hand = (fs[0] + arm_f[0], fs[1] + arm_f[1])
    if blade is not None:
        rusty_blade(c, hand, blade, smear)
    limb(c, 'sand', fs, hand, 5, 5, -1, 3)
    c.px('bandage', fs[0], fs[1])  # shoulder wrap
    return c


def husk_heap(step):
    c = canvas(HW, HH, HG)
    x0 = HCX - 8
    if step == 0:
        c.poly('wrap', [(x0 + 2, HG), (x0 + 6, HG - 8), (x0 + 14, HG - 10), (x0 + 20, HG - 3), (x0 + 22, HG)])
        c.ell('wrap', x0 + 19, HG - 6, 4, 3)
        c.px('e_red', x0 + 20, HG - 7)
    elif step == 1:
        c.poly('wrap', [(x0, HG), (x0 + 6, HG - 5), (x0 + 16, HG - 5), (x0 + 24, HG)])
        c.poly('sand', [(x0 + 2, HG), (x0 + 8, HG - 3), (x0 + 14, HG - 3), (x0 + 20, HG)])
        c.rect('leather', x0 + 14, HG - 1, 8, 1)
        c.px('e_dsand', x0 + 18, HG - 3)
    else:
        c.poly('sand', [(x0, HG), (x0 + 8, HG - 3), (x0 + 16, HG - 3), (x0 + 24, HG)])
        c.poly('wrap', [(x0 + 3, HG - 1), (x0 + 8, HG - 3), (x0 + 12, HG - 3), (x0 + 9, HG - 1)])
        c.rect('leather', x0 + 15, HG - 1, 7, 1)
    return c


def husk_anims():
    a = {}
    a['idle'] = [husk(dy=(0, 0, 1, 1)[i], head=(0, (0, 1, 1, 0)[i]), arm_f=(7, 6 + (0, 0, 1, 1)[i]), t=i, blade=75)
                 for i in range(4)]
    a['move'] = []
    for i in range(6):
        f, b, bob = gait(i, 6, 3, 1.5)  # shuffling: low lift
        a['move'].append(husk(dy=bob, front=f, back=b, arm_f=(7, 5 + bob), arm_b=(7, 5 + bob), t=i,
                              head=(0, bob), blade=62 + bob * 6))
    # TELEGRAPH: rears back, arms raised, eyes flare, jaw open (held ~450ms in game)
    a['windup'] = [
        husk(lean=1, dy=-1, arm_f=(4, -7), arm_b=(4, -8), head=(-2, -1), eyes='e_core', mouth=True, front=(3, 0), blade=-110),
        husk(lean=0, dy=-2, arm_f=(3, -9), arm_b=(5, -10), head=(-3, -2), eyes='e_core', mouth=True, front=(3, 0), blade=-130),
        husk(lean=0, dy=-2, arm_f=(3, -9), arm_b=(5, -10), head=(-3, -2), eyes='e_core', mouth=True, front=(3, 0), t=1, blade=-135),
    ]
    # ATTACK: lunging double swipe
    a['attack'] = [
        husk(lean=6, dy=1, arm_f=(10, 2), arm_b=(10, 4), front=(6, 0), back=(-3, 0), mouth=True, blade=15, smear=(-120, 20, 11)),
        husk(lean=7, dy=2, arm_f=(10, 6), arm_b=(9, 8), front=(6, 0), back=(-3, 0), blade=55, smear=(10, 60, 11)),
        husk(lean=4, dy=1, arm_f=(8, 7), arm_b=(6, 8), front=(4, 0), back=(-2, 0), blade=75),
    ]
    a['hurt'] = [husk(lean=0, head=(-3, -2), arm_f=(4, 2), arm_b=(2, 4), eyes='e_core', blade=110),
                 husk(lean=1, head=(-2, -1), arm_f=(6, 3), arm_b=(4, 5), blade=95)]
    a['death'] = [husk(lean=0, head=(-3, -2), arm_f=(3, 2), eyes='e_core', blade=120),
                  husk(lean=4, hip_drop=4, dy=2, arm_f=(8, 8), arm_b=(6, 9), head=(1, 3), eyes='e_red', blade=150),
                  husk(lean=6, hip_drop=8, dy=4, arm_f=(9, 10), arm_b=(7, 10), head=(3, 6), eyes='e_red', blade=175),
                  husk_heap(0), husk_heap(1), husk_heap(2)]
    return a


# =========================================================================== CURSED ARCHER
# Hooded skeletal archer, bone mask, ember eyes, red scarf. ~29px tall. 48x40.
AW, AH, AG, ACX = 48, 40, 38, 18


def archer(dy=0, lean=0, front=(2, 0), back=(-2, 0), bow=(8, 6), pull=0, arrow=False, draw=False,
           eyes='e_org', head=(0, 0), flutter=0, glow=False, hip_drop=0, snap=False) -> Canvas:
    c = canvas(AW, AH, AG)
    hipY = AG - 11 + hip_drop
    shY = hipY - 8 + dy
    sx = ACX + lean
    limb(c, 'bone', (ACX - 1, hipY), (ACX - 1 + back[0], AG - 1 - back[1]), 6, 6, 1, 2)
    c.rect('leather', round(ACX - 1 + back[0]) - 1, round(AG - back[1]) - 1, 4, 2)
    # quiver
    c.rect('leather', sx - 7, shY - 1, 3, 10)
    c.px('bone', sx - 7, shY - 2)
    c.px('bone', sx - 5, shY - 3)
    c.px('red', sx - 6, shY - 2)
    # tattered cloak
    c.poly('ash', [(sx - 5, shY), (sx + 1, shY), (ACX + 1, hipY + 3), (ACX - 4 - flutter, hipY + 8),
                   (ACX - 6 - flutter, hipY + 4), (ACX - 9 - flutter, hipY + 7), (sx - 8, shY + 5)])
    # bone ribcage torso
    c.poly('bone', [(sx - 3, shY), (sx + 4, shY), (ACX + 3, hipY - 1), (ACX - 2, hipY - 1)])
    for k in range(3):
        c.line('dark', sx - 2, shY + 2 + k * 2, sx + 3, shY + 2 + k * 2, 1)
    c.line('bone', sx, shY + 1, sx, shY + 7, 1)
    c.rect('leather', ACX - 3, hipY - 1, 7, 2)
    limb(c, 'bone', (ACX + 1, hipY), (ACX + 1 + front[0], AG - 1 - front[1]), 6, 6, 1, 2)
    c.rect('leather', round(ACX + 1 + front[0]) - 1, round(AG - front[1]) - 1, 4, 2)
    # head
    hx, hy = sx + 1 + head[0], shY - 5 + head[1]
    c.ell('ash', hx, hy, 5, 5)
    c.rect('ash', hx - 5, hy, 6, 6)
    # skull under the hood: shadowed brow, two sockets with ember pupils, nose hole, teeth and jaw
    c.rect('bone', hx, hy - 1, 6, 7)
    c.rect('dark', hx, hy - 1, 6, 1)
    for ex in (hx, hx + 3):
        c.rect('dark', ex, hy, 2, 2)
        c.px(eyes, ex + 1, hy)
    if glow:
        c.px('e_gold', hx + 1, hy + 1)
        c.px('e_org', hx + 4, hy + 1)
    c.px('dark', hx + 3, hy + 2)  # nose
    for k in range(4):  # teeth
        c.px('dark' if k % 2 else 'bone', hx + 1 + k, hy + 4)
    c.rect('bone', hx + 1, hy + 5, 4, 1)  # jaw
    # scarf
    c.rect('red', sx - 2, shY - 1, 7, 2)
    c.line('red', sx - 2, shY, sx - 6 - flutter, shY + 3, 1)
    # bow arm + bow: one curved limb arc bending away from the archer, straight string to the hand
    shoulder = (sx + 2, shY + 2)
    bh = (shoulder[0] + bow[0], shoulder[1] + bow[1])
    limb(c, 'bone', shoulder, bh, 5, 5, -1, 2)
    gx, gy = bh[0] + 2, bh[1]
    bend = pull // 2  # limbs flex back as the string is drawn
    tips = [(gx - 2 - bend, gy - 9), (gx - 2 - bend, gy + 9)]
    arc = [tips[0], (gx, gy - 6), (gx + 1, gy - 3), (gx + 1, gy + 3), (gx, gy + 6), tips[1]]
    for (x0, y0), (x1, y1) in zip(arc, arc[1:]):
        c.line('leather', x0, y0, x1, y1, 1)
    c.px('sand', gx + 1, gy)
    hand = (gx - 2 - pull, gy) if draw else (tips[0][0], gy)
    if snap:  # release: the string whips forward past the grip, motion ticks ahead
        c.line('bone', tips[0][0], tips[0][1], gx + 2, gy, 1)
        c.line('bone', gx + 2, gy, tips[1][0], tips[1][1], 1)
        c.px('e_bone', gx + 6, gy - 1)
        c.px('e_bone', gx + 9, gy)
    else:
        c.line('bone', tips[0][0], tips[0][1], hand[0], hand[1], 1)
        c.line('bone', hand[0], hand[1], tips[1][0], tips[1][1], 1)
    if arrow:
        c.line('leather', hand[0], hand[1], gx + 8, gy, 1)
        c.px('iron', gx + 9, gy)
        c.px('e_org' if glow else 'iron', gx + 10, gy)
        c.px('red', hand[0], hand[1] - 1)
    s2 = hand
    if draw:
        limb(c, 'bone', (sx - 1, shY + 2), s2, 5, 5, -1, 2)
    elif snap:  # string hand flung back after the release
        limb(c, 'bone', (sx - 1, shY + 2), (sx - 6, shY - 1), 4, 4, -1, 2)
    else:
        limb(c, 'bone', (sx - 1, shY + 2), (sx - 3, shY + 9), 4, 4, -1, 2)
    return c


def archer_heap(step):
    c = canvas(AW, AH, AG)
    x0 = 6
    if step == 0:
        c.poly('ash', [(x0 + 5, AG - 13), (x0 + 11, AG - 14), (x0 + 18, AG - 4), (x0 + 13, AG - 1), (x0 + 8, AG - 5)])
        c.ell('ash', x0 + 6, AG - 14, 4, 4)
        c.rect('bone', x0 + 4, AG - 16, 4, 4)
        c.line('leather', x0 + 17, AG - 3, x0 + 27, AG - 1, 2)
    elif step == 1:
        c.rect('bone', x0 + 7, AG - 4, 13, 4)
        c.line('dark', x0 + 9, AG - 3, x0 + 17, AG - 3, 1)
        c.ell('ash', x0 + 4, AG - 4, 4, 3)
        c.rect('bone', x0 + 2, AG - 6, 4, 4)
        c.rect('red', x0 + 9, AG - 6, 4, 1)
        c.line('leather', x0 + 8, AG - 7, x0 + 20, AG - 8, 1)
        c.rect('ash', x0 + 21, AG - 3, 8, 3)
    else:
        c.poly('sand', [(x0 + 2, AG), (x0 + 7, AG - 4), (x0 + 16, AG - 5), (x0 + 24, AG - 3), (x0 + 30, AG)])
        c.rect('bone', x0 + 4, AG - 5, 5, 3)
        c.line('bone', x0 + 13, AG - 4, x0 + 19, AG - 4, 1)
        c.line('leather', x0 + 20, AG - 5, x0 + 26, AG - 2, 1)
    return c


def archer_anims():
    a = {}
    a['idle'] = [archer(dy=(0, 0, 1, 1)[i], head=(0, (0, 0, 1, 1)[i]), flutter=i % 2) for i in range(4)]
    a['move'] = []
    for i in range(6):
        f, b, bob = gait(i, 6, 3, 2.5)
        a['move'].append(archer(dy=bob, front=f, back=b, flutter=i % 3))
    # TELEGRAPH: raise, nock, full draw with the arrowhead and eyes glowing (held in game)
    a['windup'] = [
        archer(bow=(10, 1), arrow=True, draw=True, pull=0),
        archer(bow=(10, 0), arrow=True, draw=True, pull=4, lean=-1, glow=True),
        archer(bow=(10, 0), arrow=True, draw=True, pull=7, lean=-1, glow=True, eyes='e_core'),
        archer(bow=(10, 0), arrow=True, draw=True, pull=7, lean=-1, glow=True, eyes='e_core', flutter=1),
    ]
    a['attack'] = [archer(bow=(11, -1), snap=True, lean=1, flutter=2, glow=True),
                   archer(bow=(10, 1), lean=0, flutter=1)]
    a['hurt'] = [archer(lean=-3, head=(-2, -1), bow=(5, 6), eyes='e_core'),
                 archer(lean=-2, head=(-1, 0), bow=(6, 6), flutter=1)]
    a['death'] = [archer(lean=-3, head=(-2, -1), bow=(5, 7), eyes='e_core'),
                  archer(lean=-4, hip_drop=4, front=(4, 0), back=(-3, 0), bow=(5, 9), eyes='e_red'),
                  archer_heap(0), archer_heap(1), archer_heap(2), archer_heap(2)]
    return a


def export(name, anims):
    for anim, frames in anims.items():
        img = sheet([f.render() for f in frames])
        save(img, OUT / name / f'{name}_{anim}.png')
        print(f'{name}_{anim} {len(frames)}f', end='  ')
    print()


if __name__ == '__main__':
    export('sand_husk', husk_anims())
    export('cursed_archer', archer_anims())
