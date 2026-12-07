"""Phase 2 enemies at the hero's scale: Shieldbearer, Dune Scorpion, Carrion Swarm (vulture).
48x40 frames, facing right, feet on row 38 (flyers: body centred around row 22).
Every enemy has a distinct TELEGRAPH (windup) pose.

Run: python scripts/art/enemies2.py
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
W, H, G = 48, 40, 38


def limb(c, mat, a, b, l1, l2, bend, t):
    j = two_bone(a[0], a[1], b[0], b[1], l1, l2, bend)
    c.line(mat, a[0], a[1], j[0], j[1], t)
    c.line(mat, j[0], j[1], b[0], b[1], t)


def gait(i, n, stride, lift):
    """Walk cycle (pixlib.stride_cycle): planted foot slides back, the other lifts and steps through."""
    return stride_cycle(i, n, stride * 1.3, lift * 1.6, contact=0.55)


# =========================================================================== SHIELDBEARER
SCX = 17


def shield(dy=0, lean=0, front=(2, 0), back=(-2, 0), sh=(9, 5), sh_h=20, sword=None, ang=0.0,
           hip_drop=0, head=(0, 0), eyes='e_org', cape=0) -> Canvas:
    """sword: None = lowered behind; (dx, dy) hand offset; ang 0 = up, 1 = forward thrust."""
    c = canvas(W, H, G)
    hipY = G - 11 + hip_drop
    shY = hipY - 9 + dy
    sx = SCX + lean
    limb(c, 'iron', (SCX - 1, hipY), (SCX - 1 + back[0], G - 1 - back[1]), 6, 6, 1, 3)
    c.rect('bronze', round(SCX - 1 + back[0]) - 1, round(G - back[1]) - 1, 5, 2)
    c.poly('red', [(sx - 5, shY), (sx, shY), (SCX, hipY + 3), (SCX - 4 - cape, hipY + 8),
                   (SCX - 6 - cape, hipY + 4), (sx - 8, shY + 7)])
    c.poly('iron', [(sx - 5, shY), (sx + 4, shY), (SCX + 4, hipY + 1), (SCX - 4, hipY + 1)])
    c.rect('bronze', sx - 4, shY + 1, 8, 3)
    c.rect('leather', SCX - 4, hipY, 9, 2)
    limb(c, 'iron', (SCX + 2, hipY), (SCX + 2 + front[0], G - 1 - front[1]), 6, 6, 1, 3)
    c.rect('bronze', round(SCX + 2 + front[0]) - 1, round(G - front[1]) - 1, 5, 2)
    bs = (sx - 1, shY + 2)
    if sword is not None:
        hnd = (sx + 2 + sword[0], shY + 2 + sword[1])
        limb(c, 'bone', bs, hnd, 5, 5, -1, 2)
        ex = hnd[0] + 1 + round(ang * 12)
        ey = hnd[1] - round((1 - ang) * 12)
        c.line('bone', hnd[0], hnd[1], ex, ey, 2)
        c.px('e_org', ex, ey)
        c.rect('bronze', hnd[0] - 1, hnd[1], 3, 1)
    else:
        limb(c, 'bone', bs, (sx - 3, shY + 9), 5, 4, -1, 2)
    # crested helm over a skull
    hx, hy = sx + 1 + head[0], shY - 5 + head[1]
    c.rect('bone', hx - 2, hy - 1, 6, 7)
    c.rect('iron', hx - 3, hy - 4, 8, 5)
    c.rect('iron', hx - 3, hy + 1, 2, 5)
    c.rect('bronze', hx - 3, hy, 8, 1)
    c.line('red', hx - 1, hy - 5, hx - 6, hy - 4, 2)
    # face under the helm: cheek guards, two dark sockets with ember pupils, nose hole, teeth
    c.rect('dark', hx, hy + 1, 2, 2)
    c.rect('dark', hx + 3, hy + 1, 2, 2)
    c.px(eyes, hx + 1, hy + 1)
    c.px(eyes, hx + 4, hy + 1)
    c.px('dark', hx + 3, hy + 3)
    for k in range(3):
        c.px('dark' if k % 2 else 'bone', hx + 1 + k, hy + 5)
    # big bronze round shield
    shx, shy = sx + sh[0] + 1, shY + sh[1]
    rx, ry = 5, sh_h // 2
    c.ell('bronze', shx, shy, rx, ry)
    c.ell('dark', shx, shy, rx - 1, ry - 1)
    c.ell('bronze', shx, shy, rx - 2, ry - 3)
    c.rect('bronze', shx - 1, shy - 1, 3, 3)
    c.px('e_org', shx, shy)
    c.line('dark', shx, shy - ry + 2, shx, shy - 3, 1)
    c.line('dark', shx, shy + 3, shx, shy + ry - 2, 1)
    limb(c, 'bone', (sx + 2, shY + 2), (shx - 3, shy + 1), 4, 4, -1, 2)
    return c


def shield_heap(step):
    c = canvas(W, H, G)
    x0 = 6
    if step == 0:
        c.poly('iron', [(x0 + 4, G - 12), (x0 + 10, G - 13), (x0 + 17, G - 4), (x0 + 13, G - 1), (x0 + 8, G - 4)])
        c.rect('bone', x0 + 2, G - 13, 5, 5)
        c.rect('iron', x0 + 1, G - 16, 7, 4)
        c.ell('bronze', x0 + 26, G - 9, 5, 9)
        c.ell('dark', x0 + 26, G - 9, 3, 7)
    elif step == 1:
        c.rect('iron', x0 + 7, G - 4, 14, 4)
        c.rect('bronze', x0 + 8, G - 5, 7, 2)
        c.rect('bone', x0 + 2, G - 5, 5, 5)
        c.rect('iron', x0 + 1, G - 8, 7, 4)
        c.ell('bronze', x0 + 27, G - 4, 7, 3)
        c.ell('dark', x0 + 27, G - 4, 5, 2)
    else:
        c.poly('sand', [(x0 + 2, G), (x0 + 7, G - 3), (x0 + 16, G - 4), (x0 + 24, G - 3), (x0 + 30, G)])
        c.poly('wrap', [(x0 + 5, G - 1), (x0 + 9, G - 3), (x0 + 13, G - 3), (x0 + 10, G - 1)])
        c.rect('iron', x0 + 3, G - 5, 6, 3)
        c.ell('bronze', x0 + 24, G - 3, 6, 2)
    return c


def shield_anims():
    a = {}
    a['idle'] = [shield(dy=(0, 0, 1, 1)[i], head=(0, (0, 0, 1, 1)[i]), cape=i % 2) for i in range(4)]
    a['move'] = []
    for i in range(6):
        f, b, bob = gait(i, 6, 3, 2)
        a['move'].append(shield(dy=bob, front=f, back=b, cape=i % 3, lean=1 if bob else 0))
    # TELEGRAPH: shield braced low, sword cocked high behind the helm
    a['windup'] = [shield(lean=-1, sword=(1, -5), ang=0, sh=(8, 6), hip_drop=1),
                   shield(lean=-2, sword=(-1, -7), ang=0, sh=(7, 7), hip_drop=2, eyes='e_core'),
                   shield(lean=-2, sword=(-1, -7), ang=0, sh=(7, 7), hip_drop=2, eyes='e_core', cape=1)]
    a['attack'] = [shield(lean=3, sword=(7, 0), ang=1, sh=(11, 4), front=(3, 0)),
                   shield(lean=3, sword=(8, 1), ang=1, sh=(11, 4), front=(4, 0)),
                   shield(lean=1, sword=(3, 3), ang=0, sh=(9, 5))]
    a['block'] = [shield(sh=(10, 3), sh_h=22, hip_drop=2, dy=2, lean=1),
                  shield(sh=(11, 4), sh_h=22, hip_drop=2, dy=2, lean=2, front=(3, 0))]
    a['hurt'] = [shield(lean=-3, head=(-2, -1), sh=(6, 6), eyes='e_core'), shield(lean=-2, head=(-1, 0), sh=(7, 6))]
    a['death'] = [shield(lean=-3, head=(-2, -1), sh=(5, 7), eyes='e_core'),
                  shield(lean=-3, hip_drop=4, front=(3, 0), back=(-3, 0), sh=(5, 9)),
                  shield(lean=-4, hip_drop=7, front=(5, 0), back=(-1, 0), sh=(6, 10), eyes='e_red'),
                  shield_heap(0), shield_heap(1), shield_heap(2)]
    return a


# =========================================================================== DUNE SCORPION
def scorpion(t=0, crouch=0, lunge=0, tail=0.0, sting='e_org', legs=0, claw=0, flip=False) -> Canvas:
    """tail: 0 = curled over the back (rest), 1 = raised high + cocked (telegraph), 2 = struck forward."""
    c = canvas(W, H, G)
    bx = 18 + lunge
    by = G - 6 + crouch
    # legs (3 pairs, scuttling)
    for k in range(3):
        lx = bx - 4 + k * 5
        ph = (legs + k) % 2
        c.line('leather', lx, by + 1, lx - 2 + ph * 2, G - 1, 1)
        c.line('leather', lx + 1, by + 1, lx + 3 - ph * 2, G - 1, 1)
    # body segments
    c.ell('bronze', bx, by - 1, 9, 4)
    for k in range(4):
        c.line('leather', bx - 6 + k * 4, by - 4, bx - 6 + k * 4, by + 2, 1)
    # head + pincers
    hx = bx + 9
    c.ell('bronze', hx, by - 1, 3, 3)
    c.px('e_org', hx + 1, by - 2)
    cl = claw
    c.line('bronze', hx + 2, by, hx + 7 + cl, by - 1, 2)
    c.line('bronze', hx + 7 + cl, by - 1, hx + 10 + cl, by - 3, 1)
    c.line('bronze', hx + 7 + cl, by, hx + 10 + cl, by + 1, 1)
    # tail: chain of segments from the rear
    rx, ry = bx - 9, by - 1
    if tail < 1:
        pts = [(rx, ry), (rx - 4, ry - 4), (rx - 4, ry - 10), (rx, ry - 14), (rx + 6, ry - 15), (rx + 10, ry - 12)]
    elif tail < 2:
        pts = [(rx, ry), (rx - 5, ry - 6), (rx - 5, ry - 13), (rx - 1, ry - 19), (rx + 5, ry - 21), (rx + 8, ry - 18)]
    else:
        pts = [(rx, ry), (rx - 2, ry - 7), (rx + 4, ry - 13), (rx + 12, ry - 15), (rx + 20, ry - 12), (rx + 26, ry - 7)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        c.line('bronze', x0, y0, x1, y1, 3 if pts.index((x0, y0)) < 3 else 2)
    sx, sy = pts[-1]
    c.ell('red', sx, sy, 2, 2)
    c.px(sting, sx + 1, sy + 1)
    c.px('e_gold' if tail >= 1 and t % 2 else sting, sx + 2, sy + 2)
    return c


def scorpion_heap(step):
    c = canvas(W, H, G)
    x0 = 10
    if step == 0:  # flipped on its back, legs up
        c.ell('bronze', x0 + 10, G - 4, 9, 4)
        for k in range(3):
            c.line('leather', x0 + 6 + k * 5, G - 7, x0 + 5 + k * 5, G - 11, 1)
        c.line('bronze', x0, G - 3, x0 - 5, G - 6, 2)
    elif step == 1:
        c.ell('bronze', x0 + 10, G - 3, 9, 3)
        c.poly('sand', [(x0 + 2, G), (x0 + 8, G - 3), (x0 + 16, G - 3), (x0 + 22, G)])
    else:
        c.poly('sand', [(x0 + 1, G), (x0 + 8, G - 3), (x0 + 15, G - 3), (x0 + 22, G)])
        c.poly('wrap', [(x0 + 4, G - 1), (x0 + 8, G - 3), (x0 + 11, G - 3), (x0 + 9, G - 1)])
        c.ell('red', x0 + 18, G - 2, 1, 1)
    return c


def scorpion_anims():
    a = {}
    a['idle'] = [scorpion(t=i, legs=0, tail=0, crouch=(0, 0, 1, 1)[i]) for i in range(4)]
    a['move'] = [scorpion(t=i, legs=i, crouch=i % 2) for i in range(6)]
    a['windup'] = [scorpion(t=0, tail=1, crouch=1, lunge=-1, claw=-1),
                   scorpion(t=1, tail=1, crouch=2, lunge=-2, claw=-1, sting='e_core'),
                   scorpion(t=0, tail=1, crouch=2, lunge=-2, claw=-2, sting='e_core')]
    a['attack'] = [scorpion(t=1, tail=2, lunge=4, claw=2, legs=1),
                   scorpion(t=0, tail=2, lunge=6, claw=2, legs=0),
                   scorpion(t=1, tail=0, lunge=3, legs=1)]
    a['hurt'] = [scorpion(t=0, crouch=-1, lunge=-3, tail=0, sting='e_core'), scorpion(t=1, lunge=-2)]
    a['death'] = [scorpion(t=0, crouch=-2, lunge=-3, sting='e_core'), scorpion(t=1, crouch=2, lunge=-2, sting='e_red'),
                  scorpion_heap(0), scorpion_heap(0), scorpion_heap(1), scorpion_heap(2)]
    return a


# =========================================================================== CARRION SWARM (vulture)
VY = 20


def vulture(wing=0.0, dy=0, head=(0, 0), eyes='e_org', dive=False, beak_open=False, t=0) -> Canvas:
    """wing: -1 up, 0 level, 1 down. dive: wings tucked, body angled down-forward."""
    c = canvas(W, H, G)
    cx, cy = 22, VY + dy
    if dive:
        c.poly('dark', [(cx - 9, cy - 6), (cx + 5, cy - 1), (cx + 10, cy + 6), (cx - 2, cy + 3)])
        c.poly('ash', [(cx - 8, cy - 7), (cx - 1, cy - 3), (cx - 6, cy - 2)])
        hx, hy = cx + 11, cy + 7
    else:
        # far wing
        tip_y = cy - 12 if wing < 0 else (cy + 10 if wing > 0 else cy - 2)
        c.poly('ash', [(cx - 2, cy - 2), (cx - 12, tip_y - 1), (cx - 16, tip_y + 2), (cx - 6, cy + 2)])
        # body
        c.ell('dark', cx, cy, 8, 5)
        c.poly('dark', [(cx - 7, cy), (cx - 14, cy + 3), (cx - 12, cy + 5), (cx - 6, cy + 4)])  # tail
        c.poly('wrap', [(cx + 4, cy - 4), (cx + 8, cy - 3), (cx + 6, cy)])  # ruff
        # near wing
        c.poly('dark', [(cx - 1, cy - 2), (cx - 8, tip_y), (cx - 4, tip_y + 1), (cx + 1, tip_y + 3), (cx + 4, cy + 1)])
        for k in range(3):
            c.px('ash', cx - 6 + k * 3, (cy + tip_y) // 2 + k)
        # talons
        c.line('bone', cx + 1, cy + 5, cx + 2, cy + 8, 1)
        c.line('bone', cx - 2, cy + 5, cx - 2, cy + 8, 1)
        hx, hy = cx + 9 + head[0], cy - 5 + head[1]
    # bone skull head, red wattle, hooked beak
    c.rect('bone', hx - 2, hy - 2, 5, 4)
    c.px('red', hx - 2, hy + 2)
    c.px('red', hx - 1, hy + 2)
    c.px(eyes, hx + 1, hy - 1)
    c.line('leather', hx + 3, hy - 1, hx + 5, hy + 1, 1)
    if beak_open:
        c.line('leather', hx + 3, hy + 2, hx + 5, hy + 3, 1)
    return c


def vulture_heap(step):
    c = canvas(W, H, G)
    x0 = 14
    if step == 0:
        c.ell('dark', x0 + 8, G - 3, 7, 3)
        c.poly('ash', [(x0 + 2, G - 2), (x0 - 6, G - 6), (x0 - 4, G - 1)])
        c.rect('bone', x0 + 14, G - 4, 4, 3)
    else:
        c.poly('ash', [(x0, G), (x0 + 6, G - 2), (x0 + 14, G - 2), (x0 + 20, G)])
        c.rect('bone', x0 + 14, G - 3, 3, 2)
        if step == 2:
            c.px('ash', x0 + 3, G - 6)
            c.px('ash', x0 + 10, G - 8)
    return c


def vulture_anims():
    a = {}
    flap = [-1, 0, 1, 0]
    a['idle'] = [vulture(wing=flap[i], dy=(0, 1, 2, 1)[i], t=i) for i in range(4)]
    a['move'] = [vulture(wing=flap[i], dy=(0, 1, 2, 1)[i], t=i) for i in range(4)]
    # TELEGRAPH: wings thrown back and up, head pulled in, screech
    a['windup'] = [vulture(wing=-1, dy=-2, head=(-2, -1), beak_open=True),
                   vulture(wing=-1, dy=-3, head=(-3, -1), beak_open=True, eyes='e_core'),
                   vulture(wing=-1, dy=-3, head=(-3, -1), beak_open=True, eyes='e_core', t=1)]
    a['attack'] = [vulture(dive=True, eyes='e_core'), vulture(dive=True, beak_open=True)]
    a['hurt'] = [vulture(wing=1, dy=-1, head=(-2, 0), eyes='e_core'), vulture(wing=0, dy=0)]
    a['death'] = [vulture(wing=1, dy=2, eyes='e_core'), vulture(wing=-1, dy=8, eyes='e_red'),
                  vulture(wing=1, dy=14, eyes='e_red'), vulture_heap(0), vulture_heap(1), vulture_heap(2)]
    return a


def export(name, anims):
    for anim, frames in anims.items():
        save(sheet([f.render() for f in frames]), OUT / name / f'{name}_{anim}.png')
    print(name, {k: len(v) for k, v in anims.items()})


if __name__ == '__main__':
    export('shieldbearer', shield_anims())
    export('dune_scorpion', scorpion_anims())
    export('carrion_swarm', vulture_anims())
