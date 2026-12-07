"""Animals of the Sunken City (original): Tomb Bat, Desert Jackal, Sand Cobra.

Same rig and scale as the other enemies (48x40 rig drawn 1.1x, ground row 38 of the rig). Each has
idle, move, windup (the readable telegraph), attack, hurt, death.
 - tomb_bat      flies, hangs back, folds its wings and dives (uses the 'swarm' brain)
 - desert_jackal fast, low, bites after a crouch (the 'husk' brain)
 - sand_cobra    rears and flares its hood, spits venom (the 'archer' brain)

Run: python scripts/art/animals.py -> public/assets/enemies/<id>/<id>_<anim>.png
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from pixlib import Scaled, save, sheet  # noqa: E402

import pixlib as _pl  # noqa: E402
_pl.set_style('knight')  # characters use the knight look (pixlib._KNIGHT)

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'enemies'
W, H, G = 48, 40, 38
EK = 1.1


def canvas() -> Scaled:
    nh = round(H * EK)
    return Scaled(round(W * EK), nh, EK, 0, G, 0, nh - (H - G))


# =========================================================================== TOMB BAT
# Body centre around rig (22, 24): the 'swarm' pivot sits at rig row 27.


def bat(wing=0.0, dy=0, eyes='e_org', fold=False, dive=False, mouth=False, t=0):
    c = canvas()
    cx, cy = 22, 23 + dy
    if dive:  # head first, wings swept back
        c.poly('char', [(cx - 2, cy - 2), (cx - 12, cy - 6), (cx - 9, cy), (cx - 13, cy + 3), (cx - 2, cy + 3)])
        c.ell('dark', cx, cy, 4, 3)
        c.ell('dark', cx + 4, cy + 1, 2.5, 2.5)
        c.px(eyes, cx + 5, cy)
        c.line('bone', cx + 6, cy + 2, cx + 7, cy + 3, 1)
        return c
    span = 12 if not fold else 6
    lift = wing * 6  # -1 wings down .. +1 wings up
    for side in (-1, 1):
        tip = (cx + side * span, cy - lift)
        mid = (cx + side * span * 0.55, cy - lift * 0.6 - 2)
        c.poly('char', [(cx + side * 2, cy - 2), mid, tip, (cx + side * span * 0.75, cy + 2 - lift * 0.3),
                        (cx + side * span * 0.45, cy + 1), (cx + side * 2, cy + 3)])
        c.line('leather', cx + side * 2, cy - 2, mid[0], mid[1], 1)  # wing bone
        c.line('leather', mid[0], mid[1], tip[0], tip[1], 1)
    c.ell('dark', cx, cy, 3.5, 4)
    c.px('dark', cx - 2, cy - 5)  # ears
    c.px('dark', cx + 2, cy - 5)
    c.px(eyes, cx - 1, cy - 1)
    c.px(eyes, cx + 1, cy - 1)
    if mouth:
        c.px('bone', cx - 1, cy + 2)
        c.px('bone', cx + 1, cy + 2)
    c.line('dark', cx - 1, cy + 4, cx - 1, cy + 6, 1)  # feet
    c.line('dark', cx + 1, cy + 4, cx + 1, cy + 6, 1)
    return c


def bat_dead(step):
    c = canvas()
    if step < 2:
        c.ell('dark', 22, 28 + step * 4, 3.5, 3)
        c.poly('char', [(19, 27 + step * 4), (12, 25 + step * 5), (16, 31 + step * 4)])
        c.poly('char', [(25, 27 + step * 4), (32, 26 + step * 5), (28, 31 + step * 4)])
    else:
        c.poly('char', [(12, G), (16, G - 3), (22, G - 3), (28, G - 2), (32, G)])
        c.ell('dark', 22, G - 2, 3, 2)
    return c


def bat_anims():
    flap = (1, 0.3, -1, 0.3)
    return {
        'idle': [bat(wing=flap[i], dy=(0, 1, 2, 1)[i], t=i) for i in range(4)],
        'move': [bat(wing=flap[i], dy=(0, 1, 1, 0)[i], t=i) for i in range(4)],
        'windup': [bat(wing=1, eyes='e_core', mouth=True), bat(wing=1.2, dy=-1, eyes='e_core', mouth=True),
                   bat(wing=1.2, dy=-2, eyes='e_core', mouth=True, fold=True)],
        'attack': [bat(dive=True, eyes='e_core'), bat(dive=True)],
        'hurt': [bat(wing=-1, eyes='e_core', dy=1), bat(wing=0.5)],
        'death': [bat(wing=-1, eyes='e_core'), bat_dead(0), bat_dead(1), bat_dead(2), bat_dead(2), bat_dead(2)],
    }


# =========================================================================== DESERT JACKAL


def jackal(i=0, n=6, run=0.0, crouch=0, lunge=0, jaw=False, eyes='e_org', head_up=0, lying=0):
    c = canvas()
    if lying:
        c.ell('sand', 22, G - 3, 9, 3)
        c.ell('sand', 32, G - 3, 3.5, 2.5)
        c.line('sand', 34, G - 3, 39, G - 2, 2)  # snout
        c.line('sand', 13, G - 3, 7, G - 5, 2)  # tail
        c.px('dark', 33, G - 4)
        return c
    bodyY = G - 10 + crouch
    x0 = 14 + lunge
    th = 2 * math.pi * i / n
    # legs: two pairs, opposite phases while running
    for k, (lx, ph) in enumerate(((x0 + 3, 0), (x0 + 13, math.pi))):
        for side in (0, 1):
            a = th + ph + side * math.pi * 0.5
            sw = math.sin(a) * 3 * run
            lift = max(0.0, math.cos(a)) * 2 * run
            mat = 'leather' if side == 0 else 'sand'
            c.line(mat, lx + side, bodyY + 3, lx + side + sw, G - 1 - lift, 2)
    c.ell('sand', x0 + 8, bodyY, 9, 4)  # body
    c.line('leather', x0 + 2, bodyY - 3, x0 + 14, bodyY - 3, 1)  # dark back stripe
    c.line('sand', x0, bodyY - 1, x0 - 6, bodyY - 5 + crouch, 2)  # tail
    c.px('bone', x0 - 6, bodyY - 5 + crouch)
    hx, hy = x0 + 18, bodyY - 4 - head_up + crouch // 2
    c.line('sand', x0 + 15, bodyY - 1, hx, hy, 3)  # neck
    c.ell('sand', hx, hy, 3.5, 3)
    c.poly('sand', [(hx + 2, hy - 2), (hx + 8, hy + 1), (hx + 2, hy + 2)])  # snout
    c.poly('leather', [(hx - 2, hy - 2), (hx - 1, hy - 8), (hx + 1, hy - 3)])  # ears
    c.poly('leather', [(hx, hy - 2), (hx + 2, hy - 7), (hx + 2, hy - 2)])
    c.px(eyes, hx + 1, hy - 1)
    c.px('dark', hx + 8, hy + 1)  # nose
    if jaw:
        c.line('dark', hx + 3, hy + 2, hx + 8, hy + 3, 1)
        c.px('bone', hx + 5, hy + 2)
        c.px('bone', hx + 7, hy + 2)
    return c


def jackal_anims():
    return {
        'idle': [jackal(i=0, head_up=(0, 1, 1, 0)[i]) for i in range(4)],
        'move': [jackal(i=i, run=1.0) for i in range(6)],
        'windup': [jackal(crouch=2, jaw=True, eyes='e_core'), jackal(crouch=3, jaw=True, eyes='e_core', lunge=-2),
                   jackal(crouch=3, jaw=True, eyes='e_core', lunge=-2)],
        'attack': [jackal(lunge=5, jaw=True, head_up=-1, run=0.6, i=1), jackal(lunge=6, jaw=True, run=0.6, i=2),
                   jackal(lunge=3, run=0.3, i=3)],
        'hurt': [jackal(lunge=-2, eyes='e_core', head_up=2), jackal(lunge=-1)],
        'death': [jackal(lunge=-2, eyes='e_core', head_up=3), jackal(crouch=4, eyes='e_red'), jackal(lying=1),
                  jackal(lying=1), jackal(lying=1), jackal(lying=1)],
    }


# =========================================================================== SAND COBRA


def cobra(rise=0, hood=0.0, mouth=False, spit=False, eyes='e_org', sway=0, flat=0):
    c = canvas()
    if flat:
        c.line('sand', 8, G - 1, 34, G - 1, 3)
        c.ell('sand', 35, G - 2, 2.5, 2)
        c.line('leather', 12, G - 1, 30, G - 1, 1)
        return c
    # coils on the ground
    c.ell('sand', 18, G - 3, 9, 3)
    c.ell('leather', 18, G - 3, 5, 1.5)
    c.ell('sand', 18, G - 4, 4, 1.5)
    c.line('sand', 10, G - 2, 4, G - 1, 2)  # tail
    # raised neck
    top = G - 14 - rise
    hx = 22 + sway
    c.line('sand', 20, G - 5, hx - 1, top + 6, 3)
    c.line('sand', hx - 1, top + 6, hx, top + 2, 3)
    # hood
    if hood > 0:
        hw = 2 + hood * 3
        c.poly('sand', [(hx - hw, top + 6), (hx - 1, top), (hx + 2, top), (hx + hw, top + 6), (hx, top + 9)])
        c.line('red', hx - 1, top + 3, hx - 1, top + 6, 1)  # markings
        c.px('red', hx - hw + 1, top + 5)
        c.px('red', hx + hw - 1, top + 5)
    c.ell('sand', hx + 2, top + 1, 3, 2)  # head
    c.px(eyes, hx + 3, top)
    if mouth:
        c.line('dark', hx + 3, top + 2, hx + 6, top + 3, 1)
        c.px('bone', hx + 4, top + 2)
        c.line('red', hx + 5, top + 3, hx + 7, top + 4, 1)  # tongue
    if spit:
        for k in range(3):
            c.px('moss', hx + 8 + k * 3, top + 2 + k % 2)
    return c


def cobra_anims():
    return {
        'idle': [cobra(sway=(0, 1, 1, 0)[i], rise=(0, 0, 1, 0)[i]) for i in range(4)],
        'move': [cobra(sway=(0, 1, 2, 1, 0, -1)[i], rise=-2) for i in range(6)],
        'windup': [cobra(rise=1, hood=0.5, eyes='e_core'), cobra(rise=2, hood=1, mouth=True, eyes='e_core'),
                   cobra(rise=3, hood=1.2, mouth=True, eyes='e_core', sway=-1), cobra(rise=3, hood=1.2, mouth=True, eyes='e_core', sway=-1)],
        'attack': [cobra(rise=2, hood=1, mouth=True, spit=True, sway=2), cobra(rise=1, hood=0.8, sway=1)],
        'hurt': [cobra(rise=-2, eyes='e_core', sway=-2), cobra(rise=-1)],
        'death': [cobra(rise=-1, hood=0.5, eyes='e_core', sway=-2), cobra(rise=-6, eyes='e_red'), cobra(flat=1),
                  cobra(flat=1), cobra(flat=1), cobra(flat=1)],
    }


def export(name, anims):
    for anim, frames in anims.items():
        save(sheet([f.render() for f in frames]), OUT / name / f'{name}_{anim}.png')
    print(name, {k: len(v) for k, v in anims.items()})


if __name__ == '__main__':
    export('tomb_bat', bat_anims())
    export('desert_jackal', jackal_anims())
    export('sand_cobra', cobra_anims())
