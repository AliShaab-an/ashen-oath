"""World 2 enemies: Azhar's pact-bound forces (original, chunky style; ash-grey faces with ember eyes, no real
peoples or symbols). Frames face right, feet on the bottom-2 row. Every enemy has idle / move / windup (the
telegraph) / attack / hurt / death.

  pact_raider   fast, light, twin curved blades; hops back when you swing (extra 'dodge' frames)
  spear_guard   long spear (long-reach thrust), plumed bronze helm; 'block' frames
  wall_archer   hooded archer for the battlements (volleys of three)
  oil_pourer    stands on walls with a cauldron; windup = it tilts, attack = a column of burning oil
  siege_brute   big, slow, horned, charges (64x56 frames)
  ember_hound   fast pack animal, cracked ember hide

Run: python scripts/art/valley_enemies.py -> public/assets/enemies/<id>/<id>_<anim>.png
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import pixlib  # noqa: E402
from pixlib import Canvas, save, sheet, stride_cycle, two_bone  # noqa: E402

import pixlib as _pl  # noqa: E402
_pl.set_style('knight')  # characters use the knight look (pixlib._KNIGHT)

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'enemies'
W, H = 53, 44
G = H - 1
CX = 22


def addm(name, hi, base, shade, line):
    if name not in pixlib._mats:
        pixlib._add(name, hi, base, shade, line)
        m = pixlib._mats[name]
        pixlib.M[name] = m.id
        pixlib._by_id[m.id] = m


addm('plume', '#FF9A60', '#D8482C', '#8A2418', '#2E0A08')
addm('ashskin', '#B8B0C0', '#8C849C', '#5C5470', '#1C1824')  # grey, ash-touched complexion of the pact-bound
addm('wood', '#B88050', '#7E5230', '#4A2C18', '#1C0E08')
addm('hide', '#6E5260', '#463842', '#2A202A', '#0C0810')  # hound hide
addm('oil', '#FFB05A', '#E27A28', '#9A4A18', '#3A1A08')


def limb(c, mat, a, b, l1, l2, bend, t):
    j = two_bone(a[0], a[1], b[0], b[1], l1, l2, bend)
    c.line(mat, a[0], a[1], j[0], j[1], t)
    c.line(mat, j[0], j[1], b[0], b[1], t)


# ============================================================================ shared humanoid
def head(c, hx, hy, kind, eyes='e_org', mouth=False, flare=False):
    """Round head with a face: brow, two sockets with ember pupils, nose, mouth with teeth."""
    c.ell('ashskin', hx, hy, 4.5, 4.5)
    c.rect('ashskin', hx - 1, hy + 3, 4, 3)  # neck / jaw
    if kind == 'wrap':  # raider: red head wrap, loose tail
        c.ell('cloth', hx - 1, hy - 2, 5, 3.5)
        c.line('cloth', hx - 5, hy - 1, hx - 11, hy + 2, 2)
    elif kind == 'helm':  # guard: bronze helm, nasal guard, plume
        c.ell('bronze', hx, hy - 1, 5.5, 4.5)
        c.rect('bronze', hx - 6, hy - 1, 3, 6)  # neck guard
        c.rect('bronze', hx + 2, hy - 1, 2, 5)  # nasal guard
        c.line('plume', hx - 2, hy - 5, hx - 7, hy - 8, 2)
        c.rect('plume', hx - 8, hy - 8, 4, 2)
    elif kind == 'hood':  # archer: leather hood with a shadowed brow
        c.ell('leather', hx - 1, hy - 1, 5.5, 5)
        c.rect('leather', hx - 6, hy, 4, 6)
        c.rect('dark', hx, hy - 3, 5, 1)
    elif kind == 'cap':  # pourer: iron cap with a rag tied round the mouth
        c.ell('iron', hx, hy - 2, 5, 3.5)
        c.rect('wrap', hx - 1, hy + 2, 6, 2)
    # face (right side, a little forward of the head's centre)
    c.rect('dark', hx + 0, hy, 2, 2)
    c.rect('dark', hx + 3, hy, 2, 2)
    c.px(eyes, hx + 1, hy)
    c.px(eyes, hx + 4, hy)
    if flare:
        c.px('e_core', hx + 1, hy + 1)
        c.px('e_core', hx + 4, hy + 1)
    c.px('dark', hx, hy - 1)  # brow
    c.px('dark', hx + 1, hy - 1)
    c.px('dark', hx + 3, hy - 1)
    c.px('dark', hx + 4, hy - 1)
    c.px('ashskin', hx + 5, hy + 1)  # nose
    if kind != 'cap':
        if mouth:
            c.rect('dark', hx + 1, hy + 3, 4, 2)
            c.px('bone', hx + 2, hy + 3)
            c.px('bone', hx + 4, hy + 3)
        else:
            c.rect('dark', hx + 2, hy + 3, 3, 1)


def humanoid(kind, dy=0, lean=0, front=(2, 0), back=(-2, 0), arm_f=(8, 3), arm_b=(-2, 8), hip_drop=0, hy_off=(0, 0),
             eyes='e_org', mouth=False, flare=False, weapon=None, torso='rust', pants='leather', crouch=0):
    """kind = headgear. weapon(c, hand) draws the held item. Returns (canvas, hand, sx, shY)."""
    c = Canvas(W, H)
    hipY = G - 12 + hip_drop + crouch
    shY = hipY - 10 + dy
    sx = CX + lean
    # back arm
    bs = (sx - 2, shY + 2)
    bh = (bs[0] + arm_b[0], bs[1] + arm_b[1])
    limb(c, 'ashskin', bs, bh, 5, 5, -1, 2)
    # back leg
    bf = (CX - 1 + back[0], G - 1 - back[1])
    limb(c, pants, (CX - 2, hipY), bf, 6.5, 6.5, 1, 2)
    c.rect('boot', round(bf[0]) - 1, round(bf[1]), 5, 2)
    # torso: tunic over the hips, belt, chest plate edge
    c.poly(torso, [(sx - 4, shY), (sx + 4, shY), (CX + 4, hipY + 2), (CX - 4, hipY + 2)])
    c.rect('leather', CX - 4, hipY - 1, 9, 2)  # belt
    c.px('bronze', CX, hipY - 1)
    # front leg
    ff = (CX + 1 + front[0], G - 1 - front[1])
    limb(c, pants, (CX + 1, hipY + 1), ff, 6.5, 6.5, 1, 2)
    c.rect('boot', round(ff[0]) - 1, round(ff[1]), 5, 2)
    hx, hy = round(sx + 2 + hy_off[0]), round(shY - 6 + hy_off[1])
    head(c, hx, hy, 'wrap' if kind == 'raider' else 'helm' if kind == 'guard' else 'hood' if kind == 'archer' else 'cap', eyes, mouth, flare)
    fs = (sx + 2, shY + 2)
    hand = (fs[0] + arm_f[0], fs[1] + arm_f[1])
    if weapon:
        weapon(c, hand)
    limb(c, 'ashskin', fs, hand, 5, 5, -1, 2)
    c.rect('leather', round(hand[0]) - 1, round(hand[1]) - 1, 3, 3)  # glove / wrist wrap
    c.ell('iron', fs[0], fs[1] - 1, 2.5, 2)  # shoulder plate
    return c


def lying(kind, step, torso='rust'):
    """Heap frames: a fallen soldier, then bones of the fight (helm, weapon) beside it; the body goes to ash."""
    c = Canvas(W, H)
    y = G - 2
    flat = (6, 3, 1)[min(step, 2)]
    c.rect(torso, CX - 8, y - flat, 18, flat + 1)
    c.rect('leather', CX - 12, y - 1, 6, 2)  # legs/boots
    c.ell('ashskin', CX + 13, y - 1, 4, 3)
    c.px('e_red', CX + 14, y - 2)
    if kind == 'guard':
        c.line('wood', CX - 16, y + 1, CX + 20, y + 1, 1)
        c.poly('steel', [(CX + 20, y), (CX + 24, y + 1), (CX + 20, y + 2)])
        c.rect('bronze', CX + 10, y - 5, 5, 2)
    elif kind == 'raider':
        c.line('steel', CX + 2, y + 1, CX + 12, y - 1, 1)
        c.line('cloth', CX - 6, y - 2, CX - 14, y, 1)
    elif kind == 'archer':
        c.line('leather', CX - 4, y - 6, CX + 6, y + 1, 1)
        c.line('bone', CX - 4, y - 6, CX + 6, y + 1, 1)
    else:
        c.ell('iron', CX + 6, y - 1, 4, 2)
        c.rect('e_org', CX + 3, y - 3, 6, 1)
    return c


def death_frames(kind, torso, base):
    """Three falling poses then three heaps."""
    return [
        base(lean=-3, dy=1, eyes='e_core'),
        base(lean=-5, hip_drop=4, dy=2, eyes='e_red'),
        base(lean=-7, hip_drop=7, dy=4, eyes='e_red'),
        lying(kind, 0, torso), lying(kind, 1, torso), lying(kind, 2, torso),
    ]


# ============================================================================ Pact Raider
def blades(ang_a, ang_b=None, smear=False):
    def draw(c, hand):
        for ang in (ang_a,) if ang_b is None else (ang_a, ang_b):
            a = math.radians(ang)
            ex, ey = hand[0] + math.cos(a) * 11, hand[1] + math.sin(a) * 11
            mx, my = hand[0] + math.cos(a - 0.35) * 6, hand[1] + math.sin(a - 0.35) * 6
            c.line('steel', hand[0], hand[1], mx, my, 1)
            c.line('steel', mx, my, ex, ey, 1)
            c.px('e_org', ex, ey)
        if smear:
            a = math.radians(ang_a)
            for k in range(4):
                c.px('e_bone', hand[0] + math.cos(a - 0.9 + k * 0.28) * 14, hand[1] + math.sin(a - 0.9 + k * 0.28) * 14)
    return draw


def raider_anims():
    def r(**k):
        k.setdefault('weapon', blades(-25, 20))
        return humanoid('raider', torso='rust', pants='leather', **k)

    a = {}
    a['idle'] = [r(dy=(0, 0, 1, 1)[i], lean=2, hy_off=(0, (0, 1, 1, 0)[i]), arm_f=(7, 5 + (0, 0, 1, 1)[i])) for i in range(4)]
    a['move'] = []
    for i in range(6):  # a sprint: long stride, high knee, arms pumping
        f, b, low = stride_cycle(i, 6, 5, 5, contact=0.4)
        a['move'].append(r(dy=low - 1, lean=4, front=f, back=b, arm_f=(6 - round(f[0] / 2), 4), arm_b=(-3 + round(f[0] / 2), 7)))
    a['windup'] = [r(lean=-1, crouch=2, arm_f=(-3, -3), weapon=blades(-150, -120), flare=True, eyes='e_core'),
                   r(lean=-2, crouch=3, arm_f=(-4, -4), weapon=blades(-160, -130), flare=True, eyes='e_core', mouth=True),
                   r(lean=-2, crouch=3, arm_f=(-4, -4), weapon=blades(-160, -130), flare=True, eyes='e_core', mouth=True)]
    a['attack'] = [r(lean=6, dy=1, front=(6, 0), back=(-4, 0), arm_f=(10, 1), weapon=blades(-20, 30, True), mouth=True),
                   r(lean=7, dy=2, front=(6, 0), back=(-4, 0), arm_f=(10, 5), weapon=blades(30, 70, True), mouth=True),
                   r(lean=4, dy=1, arm_f=(8, 6), weapon=blades(60, 90))]
    a['hurt'] = [r(lean=-3, hy_off=(-2, -1), arm_f=(3, 2), eyes='e_core'), r(lean=-2, arm_f=(5, 4))]
    # dodge back: a crouched hop away from the swing
    a['dodge'] = [r(lean=-4, crouch=3, front=(-3, 0), back=(-6, 1), arm_f=(2, 4), weapon=blades(-100, -60)),
                  r(lean=-6, dy=-3, front=(-4, 3), back=(-7, 4), arm_f=(0, 2), weapon=blades(-110, -70))]
    a['death'] = death_frames('raider', 'rust', lambda **k: r(**k))
    return a


# ============================================================================ Spear Guard
def spear(ang, length=30, tip=True):
    def draw(c, hand):
        a = math.radians(ang)
        bx, by = hand[0] - math.cos(a) * 8, hand[1] - math.sin(a) * 8
        ex, ey = hand[0] + math.cos(a) * length, hand[1] + math.sin(a) * length
        c.line('wood', bx, by, ex, ey, 1)
        if tip:
            c.poly('steel', [(ex, ey - 2), (ex + math.cos(a) * 6, ey + math.sin(a) * 6), (ex, ey + 2)])
            c.px('e_org', ex + math.cos(a) * 6, ey + math.sin(a) * 6)
    return draw


def guard_anims():
    def g(**k):
        k.setdefault('weapon', spear(-70, 28))
        return humanoid('guard', torso='iron', pants='iron', **k)

    a = {}
    a['idle'] = [g(dy=(0, 0, 1, 1)[i], lean=1, arm_f=(6, 3 + (0, 0, 1, 1)[i])) for i in range(4)]
    a['move'] = []
    for i in range(6):
        f, b, low = stride_cycle(i, 6, 3, 3, contact=0.55)
        a['move'].append(g(dy=low, lean=2, front=f, back=b, arm_f=(6, 3)))
    a['windup'] = [g(lean=-2, crouch=1, arm_f=(-2, 3), weapon=spear(-5, 28), flare=True, eyes='e_core'),
                   g(lean=-3, crouch=2, arm_f=(-4, 4), weapon=spear(-3, 28), flare=True, eyes='e_core', mouth=True),
                   g(lean=-3, crouch=2, arm_f=(-4, 4), weapon=spear(-3, 28), flare=True, eyes='e_core', mouth=True)]
    a['attack'] = [g(lean=5, front=(5, 0), back=(-3, 0), arm_f=(8, 2), weapon=spear(-2, 34), mouth=True),
                   g(lean=6, front=(6, 0), back=(-3, 0), arm_f=(10, 3), weapon=spear(0, 38), mouth=True),
                   g(lean=3, arm_f=(6, 3), weapon=spear(-30, 30))]
    a['block'] = [g(lean=-1, crouch=1, arm_f=(5, 5), weapon=spear(15, 26)), g(lean=-2, crouch=1, arm_f=(6, 5), weapon=spear(20, 26))]
    a['hurt'] = [g(lean=-3, hy_off=(-2, -1), arm_f=(3, 2), weapon=spear(-100, 26), eyes='e_core'), g(lean=-2, arm_f=(4, 3))]
    a['death'] = death_frames('guard', 'iron', lambda **k: g(**k))
    return a


# ============================================================================ Wall Archer
def bow(pull=0, arrow=False, snap=False):
    def draw(c, hand):
        gx, gy = hand[0] + 2, hand[1]
        tips = [(gx - 2 - pull // 2, gy - 9), (gx - 2 - pull // 2, gy + 9)]
        arc = [tips[0], (gx, gy - 6), (gx + 1, gy - 3), (gx + 1, gy + 3), (gx, gy + 6), tips[1]]
        for (x0, y0), (x1, y1) in zip(arc, arc[1:]):
            c.line('wood', x0, y0, x1, y1, 1)
        hnd = (gx - 2 - pull, gy)
        c.line('bone', tips[0][0], tips[0][1], gx + 2 if snap else hnd[0], gy if snap else hnd[1], 1)
        c.line('bone', gx + 2 if snap else hnd[0], gy if snap else hnd[1], tips[1][0], tips[1][1], 1)
        if arrow:
            c.line('wood', hnd[0], hnd[1], gx + 8, gy, 1)
            c.px('steel', gx + 9, gy)
            c.px('e_org', gx + 10, gy)
    return draw


def archer_anims():
    def r(**k):
        k.setdefault('weapon', bow())
        return humanoid('archer', torso='leather', pants='boot', **k)

    a = {}
    a['idle'] = [r(dy=(0, 0, 1, 1)[i], lean=0, arm_f=(8, 1)) for i in range(4)]
    a['move'] = []
    for i in range(6):
        f, b, low = stride_cycle(i, 6, 3, 3, contact=0.55)
        a['move'].append(r(dy=low, front=f, back=b, arm_f=(8, 2)))
    a['windup'] = [r(lean=-1, arm_f=(9, 0), weapon=bow(0, True), flare=True, eyes='e_core'),
                   r(lean=-2, arm_f=(9, -1), weapon=bow(5, True), flare=True, eyes='e_core', mouth=True),
                   r(lean=-2, arm_f=(9, -1), weapon=bow(8, True), flare=True, eyes='e_core', mouth=True)]
    a['attack'] = [r(lean=1, arm_f=(10, -1), weapon=bow(0, False, True), mouth=True), r(lean=0, arm_f=(9, 0), weapon=bow())]
    a['hurt'] = [r(lean=-3, hy_off=(-2, -1), arm_f=(5, 6), eyes='e_core'), r(lean=-2, arm_f=(6, 6))]
    a['death'] = death_frames('archer', 'leather', lambda **k: r(**k))
    return a


# ============================================================================ Oil Pourer
def cauldron(tilt, pour=False, drip=False):
    """tilt 0 = upright, 1 = fully tipped toward the front."""
    def draw(c, hand):
        cx, cy = hand[0] + 5, hand[1] + 2 - tilt * 3
        c.ell('iron', cx, cy + 5, 8, 6)
        c.rect('iron', cx - 8 - tilt, cy - 1 + tilt * 2, 16, 3)
        c.rect('oil', cx - 6, cy - 2 + tilt * 3, 12, 2)
        c.px('e_core', cx - 2, cy - 2 + tilt * 3)
        lipx, lipy = cx + 8 + tilt * 3, cy - 1 + tilt * 5
        if drip:
            c.px('e_org', lipx, lipy + 3)
            c.px('e_org', lipx + 1, lipy + 6)
        if pour:
            for k in range(0, 30, 2):  # a column of burning oil falling in front of the wall
                c.px('e_org' if k % 4 == 0 else 'e_gold', lipx + 1, lipy + 2 + k)
                if k % 4 == 0:
                    c.px('e_org', lipx + 2, lipy + 3 + k)
    return draw


def pourer_anims():
    def r(**k):
        return humanoid('pourer', torso='leather', pants='boot', **k)

    def p(tilt, **k):
        return humanoid('pourer', torso='leather', pants='boot', arm_f=(6, 6), arm_b=(1, 8), weapon=cauldron(tilt, **{kk: vv for kk, vv in k.items() if kk in ('pour', 'drip')}),
                        **{kk: vv for kk, vv in k.items() if kk not in ('pour', 'drip')})

    a = {}
    a['idle'] = [p(0, dy=(0, 0, 1, 1)[i], lean=1) for i in range(4)]
    a['move'] = a['idle'][:1] * 6
    a['windup'] = [p(0.4, lean=-1, drip=True, flare=True, eyes='e_core'), p(0.7, lean=0, drip=True, flare=True, eyes='e_core', mouth=True),
                   p(0.9, lean=1, drip=True, flare=True, eyes='e_core', mouth=True)]
    a['attack'] = [p(1, lean=3, pour=True, mouth=True), p(1, lean=3, dy=1, pour=True, mouth=True), p(1, lean=3, pour=True, mouth=True)]
    a['hurt'] = [p(0.3, lean=-3, hy_off=(-2, -1), eyes='e_core'), p(0, lean=-2)]
    a['death'] = death_frames('pourer', 'leather', lambda **k: p(0.2, **k))
    return a


# ============================================================================ Ember Hound
def hound(i=0, n=6, run=0.0, crouch=0, lunge=0, jaw=False, eyes='e_org', head_up=0, lying=0, flare=False):
    c = Canvas(W, H)
    if lying:
        c.ell('hide', CX, G - 3, 11, 3.5)
        c.ell('hide', CX + 12, G - 3, 4, 3)
        c.line('hide', CX + 14, G - 3, CX + 20, G - 2, 2)
        c.px('e_red', CX + 14, G - 5)
        c.line('e_org', CX - 6, G - 5, CX + 6, G - 4, 1)
        return c
    bodyY = G - 12 + crouch
    x0 = 12 + lunge
    # legs: front pair and rear pair on the shared stride cycle
    f, b, _ = stride_cycle(i, n, 4 * run, 4 * run, contact=0.5)
    for lx, ft in ((x0 + 3, b), (x0 + 5, f), (x0 + 16, f), (x0 + 18, b)):
        foot = (lx + ft[0], G - 1 - ft[1])
        limb(c, 'hide', (lx, bodyY + 3), foot, 5, 5, 1, 2)
    c.ell('hide', x0 + 11, bodyY, 11, 5)  # body
    for k in range(3):  # ember cracks along the flank
        c.line('e_org', x0 + 6 + k * 5, bodyY - 2, x0 + 8 + k * 5, bodyY + 2, 1)
    c.poly('hide', [(x0 + 1, bodyY - 2), (x0 - 6, bodyY - 6 + crouch), (x0, bodyY + 2)])  # tail
    c.px('e_org', x0 - 6, bodyY - 6 + crouch)
    hx, hy = x0 + 24, bodyY - 5 - head_up + crouch // 2
    c.line('hide', x0 + 19, bodyY - 1, hx, hy, 3)  # neck
    c.ell('hide', hx, hy, 4.5, 4)  # head
    c.poly('hide', [(hx + 3, hy - 2), (hx + 10, hy + 1), (hx + 3, hy + 3)])  # snout
    c.poly('hide', [(hx - 3, hy - 3), (hx - 2, hy - 9), (hx + 1, hy - 4)])  # ears
    c.poly('hide', [(hx, hy - 3), (hx + 2, hy - 8), (hx + 3, hy - 3)])
    c.rect('dark', hx + 1, hy - 2, 3, 2)
    c.px(eyes, hx + 2, hy - 2)
    c.px(eyes, hx + 3, hy - 2)
    if flare:
        c.px('e_core', hx + 2, hy - 1)
    c.px('dark', hx + 10, hy + 1)  # nose
    if jaw:
        c.line('dark', hx + 3, hy + 2, hx + 9, hy + 4, 1)
        c.px('bone', hx + 5, hy + 2)
        c.px('bone', hx + 7, hy + 3)
        c.px('bone', hx + 8, hy + 3)
    return c


def hound_anims():
    a = {}
    a['idle'] = [hound(head_up=(0, 1, 1, 0)[i], i=0) for i in range(4)]
    a['move'] = [hound(i=i, run=1.0) for i in range(6)]
    a['windup'] = [hound(crouch=2, jaw=True, eyes='e_core', flare=True), hound(crouch=3, jaw=True, eyes='e_core', lunge=-2, flare=True),
                   hound(crouch=3, jaw=True, eyes='e_core', lunge=-3, flare=True)]
    a['attack'] = [hound(lunge=5, jaw=True, run=0.6, i=1), hound(lunge=7, jaw=True, run=0.6, i=2), hound(lunge=3, run=0.3, i=3)]
    a['hurt'] = [hound(lunge=-2, eyes='e_core', head_up=2), hound(lunge=-1)]
    a['death'] = [hound(lunge=-2, eyes='e_core', head_up=3), hound(crouch=4, eyes='e_red'), hound(lying=1), hound(lying=1), hound(lying=1), hound(lying=1)]
    return a


# ============================================================================ Siege Brute (64x56)
BW, BH = 64, 56
BG = BH - 1
BCX = 26


def brute(dy=0, lean=0, front=(3, 0), back=(-3, 0), arm=(10, 5), club=60.0, hip_drop=0, eyes='e_org', mouth=False, charge=0, crouch=0, flare=False):
    c = Canvas(BW, BH)
    hipY = BG - 15 + hip_drop + crouch
    shY = hipY - 14 + dy
    sx = BCX + lean
    # back arm
    limb(c, 'ashskin', (sx - 4, shY + 3), (sx - 4 + 6, shY + 3 + 12), 8, 8, -1, 4)
    for ft, lx in ((back, BCX - 4), (front, BCX + 4)):  # thick legs
        foot = (lx + ft[0], BG - 1 - ft[1])
        limb(c, 'iron', (lx, hipY), foot, 8.5, 8.5, 1, 4)
        c.rect('boot', round(foot[0]) - 2, round(foot[1]) - 1, 8, 3)
    # barrel torso with an iron chest plate and glowing cracks
    c.poly('ashskin', [(sx - 9, shY), (sx + 8, shY - 1), (BCX + 8, hipY + 2), (BCX - 8, hipY + 2)])
    c.poly('iron', [(sx - 8, shY + 1), (sx + 7, shY), (sx + 6, shY + 10), (sx - 7, shY + 11)])
    c.rect('bronze', sx - 6, shY + 4, 12, 2)
    for k in range(3):
        c.line('e_org', sx - 5 + k * 5, shY + 6, sx - 4 + k * 5, shY + 10, 1)
    c.rect('leather', BCX - 9, hipY - 1, 19, 3)
    # head: bald plated brow, horned helm, tusks
    hx, hy = sx + 3, shY - 8
    c.ell('ashskin', hx, hy, 6, 5.5)
    c.rect('ashskin', hx - 3, hy + 4, 8, 4)
    c.poly('iron', [(hx - 7, hy - 1), (hx - 5, hy - 7), (hx + 2, hy - 8), (hx + 6, hy - 3), (hx, hy - 1)])  # helm
    c.poly('bone', [(hx - 6, hy - 5), (hx - 11, hy - 11), (hx - 4, hy - 8)])  # horn
    c.poly('bone', [(hx + 2, hy - 8), (hx + 6, hy - 13), (hx + 5, hy - 6)])
    c.rect('dark', hx + 0, hy + 0, 3, 2)
    c.rect('dark', hx + 4, hy + 0, 3, 2)
    c.px(eyes, hx + 1, hy)
    c.px(eyes, hx + 5, hy)
    if flare:
        c.px('e_core', hx + 1, hy + 1)
        c.px('e_core', hx + 5, hy + 1)
    c.rect('dark', hx - 1, hy - 2, 8, 1)  # heavy brow
    c.px('ashskin', hx + 7, hy + 2)
    c.rect('dark', hx + 1, hy + 4, 6, 2 if mouth else 1)
    c.px('bone', hx + 1, hy + 3)  # tusks
    c.px('bone', hx + 6, hy + 3)
    # front arm and the iron-banded log club
    fs = (sx + 5, shY + 3)
    hand = (fs[0] + arm[0], fs[1] + arm[1])
    a = math.radians(club)
    ex, ey = hand[0] + math.cos(a) * 20, hand[1] + math.sin(a) * 20
    c.line('wood', hand[0], hand[1], ex, ey, 4)
    for k in (0.5, 0.8):
        c.line('iron', hand[0] + (ex - hand[0]) * k - 3, hand[1] + (ey - hand[1]) * k, hand[0] + (ex - hand[0]) * k + 3, hand[1] + (ey - hand[1]) * k, 1)
    c.px('e_org', ex, ey)
    limb(c, 'ashskin', fs, hand, 8, 8, -1, 4)
    c.ell('iron', fs[0], fs[1] - 1, 4, 3)  # shoulder plate
    return c


def brute_lying(step):
    c = Canvas(BW, BH)
    y = BG - 3
    c.rect('ashskin', BCX - 12, y - (8, 5, 3)[step], 28, (9, 6, 4)[step])
    c.ell('ashskin', BCX + 18, y - 2, 6, 5)
    c.px('e_red', BCX + 20, y - 3)
    c.poly('bone', [(BCX + 14, y - 6), (BCX + 11, y - 12), (BCX + 17, y - 7)])
    c.line('wood', BCX - 22, y, BCX - 4, y + 1, 3)
    c.line('e_org', BCX - 6, y - 4, BCX + 8, y - 3, 1)
    return c


def brute_anims():
    a = {}
    a['idle'] = [brute(dy=(0, 0, 1, 1)[i], lean=1, arm=(8, 6 + (0, 0, 1, 1)[i])) for i in range(4)]
    a['move'] = []
    for i in range(6):
        f, b, low = stride_cycle(i, 6, 3, 2, contact=0.6)
        a['move'].append(brute(dy=low, lean=2, front=f, back=b, arm=(7, 6)))
    a['windup'] = [brute(lean=-2, crouch=2, arm=(-2, -5), club=-120, flare=True, eyes='e_core'),
                   brute(lean=-3, crouch=3, arm=(-3, -8), club=-100, flare=True, eyes='e_core', mouth=True),
                   brute(lean=-3, crouch=3, arm=(-3, -8), club=-100, flare=True, eyes='e_core', mouth=True)]
    a['attack'] = [brute(lean=8, crouch=2, front=(7, 0), back=(-4, 0), arm=(12, 4), club=30, mouth=True, charge=1),
                   brute(lean=9, crouch=3, dy=1, front=(8, 0), back=(-5, 0), arm=(13, 7), club=60, mouth=True, charge=1),
                   brute(lean=5, crouch=1, arm=(9, 7), club=70)]
    a['hurt'] = [brute(lean=-3, arm=(2, 3), club=100, eyes='e_core'), brute(lean=-2, arm=(5, 5), club=80)]
    a['death'] = [brute(lean=-3, arm=(3, 6), club=110, eyes='e_core'), brute(lean=-6, hip_drop=5, dy=2, arm=(4, 8), club=130, eyes='e_red'),
                  brute(lean=-8, hip_drop=9, dy=5, arm=(6, 10), club=150, eyes='e_red'), brute_lying(0), brute_lying(1), brute_lying(2)]
    return a


def export(name, anims, ):
    for anim, frames in anims.items():
        save(sheet([pixlib_render(f) for f in frames]), OUT / name / f'{name}_{anim}.png')
    print(name, {k: len(v) for k, v in anims.items()})


def pixlib_render(c):
    return c.render()


if __name__ == '__main__':
    export('pact_raider', raider_anims())
    export('spear_guard', guard_anims())
    export('wall_archer', archer_anims())
    export('oil_pourer', pourer_anims())
    export('ember_hound', hound_anims())
    export('siege_brute', brute_anims())
