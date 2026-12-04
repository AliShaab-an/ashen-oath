"""Rakan, last of the Oathguard (original hero). 64x48 frames, facing right, feet on row 46.

Dark wrapped cloak, sand head-wrap and shin wraps, ember-red sash, bronze khopesh held in the
cursed (front) arm: charred skin with glowing ember cracks that pulse frame to frame.
Body ~31px tall = 2 tiles. Pivot (feet centre) x = 26.

Run: python scripts/art/rakan.py   ->  public/assets/hero/rakan/rakan_<anim>.png
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from pixlib import Canvas, save, sheet, two_bone  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'hero' / 'rakan'
W, H = 64, 48
G = 46  # ground row (feet)
CX = 26  # pivot x


def limb(c, mat, a, b, l1, l2, bend, t):
    j = two_bone(a[0], a[1], b[0], b[1], l1, l2, bend)
    c.line(mat, a[0], a[1], j[0], j[1], t)
    c.line(mat, j[0], j[1], b[0], b[1], t)
    return j


def khopesh(c: Canvas, hx, hy, ang, smear=None):
    """Bronze sickle-sword: grip, straight neck, then a forward hook. ang in degrees (0 = right)."""
    a = math.radians(ang)
    ca, sa = math.cos(a), math.sin(a)
    gx, gy = hx + ca * 2, hy + sa * 2
    c.line('leather', hx - ca, hy - sa, gx, gy, 2)  # grip
    nx, ny = hx + ca * 6, hy + sa * 6
    c.line('bronze', gx, gy, nx, ny, 2)  # neck
    b = a + math.radians(-55)  # hook bends "up" relative to the swing
    ex, ey = nx + math.cos(b) * 6, ny + math.sin(b) * 6
    c.line('bronze', nx, ny, ex, ey, 2)
    tip = b + math.radians(-40)
    c.px('bronze', ex + math.cos(tip) * 2, ey + math.sin(tip) * 2)
    # bright cutting edge on the outside of the hook
    ox, oy = -math.sin(b), math.cos(b)
    c.line('bone', nx + ox, ny + oy, ex + ox * 0.5, ey + oy * 0.5, 1)
    if smear:
        a0, a1, r = smear
        n = 40
        for k in range(n):
            t = math.radians(a0 + (a1 - a0) * k / (n - 1))
            w = 1 + (2 * k) // n  # thickens toward the blade (end of the swing)
            for d in range(w):
                c.px('e_bone' if d == 0 else 'e_gold', hx + math.cos(t) * (r - d), hy + math.sin(t) * (r - d))


def maul(c: Canvas, hx, hy, ang, smear=None):
    """Stone Maul: long wooden haft, a heavy sandstone head bound with bronze."""
    a = math.radians(ang)
    ca, sa = math.cos(a), math.sin(a)
    ex, ey = hx + ca * 12, hy + sa * 12
    c.line('leather', hx - ca * 2, hy - sa * 2, ex, ey, 2)
    px, py = -sa, ca
    c.line('sand', ex - px * 4, ey - py * 4, ex + px * 4, ey + py * 4, 5)
    c.line('bronze', ex + ca * 0 - px * 4, ey - py * 4, ex + px * 4, ey + py * 4, 1)
    if smear:
        a0, a1, r = smear
        for k in range(36):
            t = math.radians(a0 + (a1 - a0) * k / 35)
            w = 1 + (3 * k) // 36
            for d in range(w):
                c.px('e_sand' if d else 'e_bone', hx + math.cos(t) * (r - d), hy + math.sin(t) * (r - d))


def javelin(c: Canvas, hx, hy, ang):
    a = math.radians(ang)
    ca, sa = math.cos(a), math.sin(a)
    c.line('leather', hx - ca * 7, hy - sa * 7, hx + ca * 9, hy + sa * 9, 1)
    c.line('bronze', hx + ca * 9, hy + sa * 9, hx + ca * 12, hy + sa * 12, 2)
    c.px('red', hx - ca * 6, hy - sa * 6 - 1)


def cracks(c: Canvas, sh, hand, t):
    """Ember cracks along the cursed arm (shoulder -> hand), pulsing with t."""
    n = 6
    for k in range(n):
        f = (k + 0.5) / n
        x = sh[0] + (hand[0] - sh[0]) * f
        y = sh[1] + (hand[1] - sh[1]) * f
        m = ('e_org', 'e_gold', 'e_red')[(k + t) % 3]
        if (k + t) % 4 != 3:
            c.px(m, x, y)
    c.px('e_gold' if t % 2 else 'e_org', hand[0], hand[1])


def rakan(
    t=0,
    dy=0,
    lean=0,
    hip_drop=0,
    front=(2, 0),
    back=(-2, 0),
    hand=(3, 6),  # sword hand rel. shoulder
    bhand=(-2, 7),  # back hand rel. back shoulder
    blade=60.0,
    smear=None,
    cape=(0, 0),  # (extra length back, lift)
    head=(0, 0),
    eyes='e_org',
    knee_bend=1,
    weapon='khopesh',
    fist=0,
) -> Canvas:
    c = Canvas(W, H)
    hipY = G - 13 + hip_drop
    shY = hipY - 9 + dy
    sx = CX + lean
    # cloak (behind everything): from shoulders down the back, tattered hem, sways
    cl, lift = cape
    hem = hipY + 8 - lift
    c.poly('dark', [
        (sx - 3, shY - 1), (sx + 2, shY), (CX + 1, hipY + 2),
        (CX - 2 - cl, hem), (CX - 4 - cl, hem - 2), (CX - 6 - cl, hem + 1),
        (CX - 8 - cl, hem - 3 - lift // 2), (sx - 6 - cl // 2, shY + 5),
    ])
    # back arm (wrapped)
    bs = (sx - 2, shY + 2)
    limb(c, 'wrap', bs, (bs[0] + bhand[0], bs[1] + bhand[1]), 4, 4, -1, 2)
    # back leg
    limb(c, 'leather', (CX - 1, hipY), (CX - 1 + back[0], G - 1 - back[1]), 7, 7, knee_bend, 3)
    bx, by = CX - 1 + back[0], G - back[1]
    c.rect('dark', round(bx) - 1, round(by) - 1, 5, 2)
    # torso: wrapped tunic + red sash
    c.poly('dark', [(sx - 4, shY), (sx + 3, shY), (CX + 4, hipY + 1), (CX - 4, hipY + 1)])
    c.poly('wrap', [(sx - 2, shY + 1), (sx + 3, shY + 1), (CX + 3, hipY - 3), (CX - 1, hipY - 3)])
    c.rect('red', CX - 4, hipY - 2, 8, 2)
    c.px('red', CX - 5, hipY - 1)
    c.px('red', CX - 6, hipY)
    # front leg
    limb(c, 'leather', (CX + 1, hipY), (CX + 1 + front[0], G - 1 - front[1]), 7, 7, knee_bend, 3)
    fx, fy = CX + 1 + front[0], G - front[1]
    c.rect('dark', round(fx) - 1, round(fy) - 1, 5, 2)
    c.px('wrap', round(fx), round(fy) - 4)
    # head: dark hood framing a wrapped face, one ember eye, hood tail flowing back
    hx, hy = sx + 1 + head[0], shY - 4 + head[1]
    c.ell('dark', hx - 1, hy - 1, 4, 4)
    c.rect('dark', hx - 5, hy - 1, 4, 4)
    c.rect('skin', hx + 1, hy - 2, 3, 3)
    c.px('dark', hx + 1, hy - 2)
    c.px(eyes, hx + 2, hy - 1)
    c.px(eyes, hx + 3, hy - 1)
    c.rect('sand', hx + 0, hy + 1, 4, 2)  # face wrap
    c.rect('sand', hx - 2, hy + 2, 3, 2)
    tail = cl // 2 + lift // 2
    c.line('dark', hx - 5, hy + 1, hx - 7 - tail, hy + 3 - lift // 2, 2)
    # front (cursed) arm + khopesh
    fs = (sx + 2, shY + 2)
    hnd = (fs[0] + hand[0], fs[1] + hand[1])
    if weapon == 'khopesh':
        khopesh(c, hnd[0], hnd[1], blade, smear)
    elif weapon == 'maul':
        maul(c, hnd[0], hnd[1], blade, smear)
    elif weapon == 'javelin':
        javelin(c, hnd[0], hnd[1], blade)
    limb(c, 'arm', fs, hnd, 4, 4, -1, 2)
    cracks(c, fs, hnd, t)
    if fist:  # Ash Strike: the cursed fist blazes
        c.ell('e_red', hnd[0], hnd[1], fist + 1, fist + 1)
        c.ell('e_org', hnd[0], hnd[1], fist, fist)
        c.ell('e_core', hnd[0], hnd[1], max(1, fist - 2), max(1, fist - 2))
    return c


# --------------------------------------------------------------------------- special poses


def roll(step: int, t: int) -> Canvas:
    """Dodge roll: tucked cloak ball; the hooded head (sand face wrap + ember eye) orbits the
    centre, the ember arm traces an arc along the rim, a sash stripe shows the spin."""
    c = Canvas(W, H)
    cx, cy = CX + step - 1, G - 7
    ang = math.radians(-90 + step * 90)
    c.ell('dark', cx, cy, 7, 7)
    lx, ly = cx - math.cos(ang) * 4, cy - math.sin(ang) * 4
    c.ell('leather', lx, ly, 2.5, 2.5)
    pa = ang + math.pi / 2
    c.line('red', cx - math.cos(pa) * 5, cy - math.sin(pa) * 5, cx + math.cos(pa) * 5, cy + math.sin(pa) * 5, 1)
    hx, hy = cx + math.cos(ang) * 4, cy + math.sin(ang) * 4
    c.ell('dark', hx, hy, 3, 3)
    fx, fy = hx + math.cos(ang) * 1.5, hy + math.sin(ang) * 1.5
    c.rect('sand', round(fx) - 1, round(fy) - 1, 3, 2)
    c.px('e_org', round(fx), round(fy) - 1)
    for k in range(4):
        aa = ang + 1.2 + k * 0.28
        c.px(('e_org', 'e_gold', 'e_org', 'e_red')[(k + t) % 4], cx + math.cos(aa) * 7, cy + math.sin(aa) * 7)
    if step in (1, 2):
        c.px('e_sand', cx - 9, G - 1)
        c.px('e_dsand', cx - 11, G - 2)
    return c


def hood_profile(c: Canvas, hx, hy, eye='e_dsand'):
    """Hooded head seen from the side (used by the fallen poses)."""
    c.ell('dark', hx, hy, 3.5, 3.5)
    c.rect('skin', hx + 1, hy - 1, 2, 2)
    c.px(eye, hx + 2, hy - 1)
    c.rect('sand', hx, hy + 1, 3, 2)


def corpse(step: int) -> Canvas:
    c = Canvas(W, H)
    x0 = CX - 4
    if step == 0:  # falling forward
        c.poly('dark', [(x0 + 2, G - 6), (x0 + 10, G - 12), (x0 + 16, G - 8), (x0 + 12, G - 1), (x0 + 4, G - 1)])
        hood_profile(c, x0 + 16, G - 11, 'e_org')
        c.line('arm', x0 + 14, G - 6, x0 + 20, G - 2, 2)
        c.px('e_org', x0 + 17, G - 4)
        c.line('bronze', x0 + 21, G - 2, x0 + 26, G - 3, 2)
    elif step == 1:  # down
        c.poly('dark', [(x0 - 2, G), (x0 + 2, G - 5), (x0 + 14, G - 5), (x0 + 18, G)])
        c.rect('leather', x0 - 4, G - 2, 6, 2)
        hood_profile(c, x0 + 19, G - 3, 'e_red')
        c.line('arm', x0 + 18, G - 1, x0 + 24, G - 1, 2)
        c.px('e_red', x0 + 21, G - 1)
        c.line('bronze', x0 + 25, G - 1, x0 + 30, G - 2, 2)
    else:  # embers die out
        c.poly('dark', [(x0 - 2, G), (x0 + 2, G - 4), (x0 + 14, G - 4), (x0 + 18, G)])
        c.rect('leather', x0 - 4, G - 2, 6, 2)
        hood_profile(c, x0 + 19, G - 3)
        c.line('arm', x0 + 18, G - 1, x0 + 24, G - 1, 2)
        c.line('bronze', x0 + 25, G - 1, x0 + 30, G - 2, 2)
    return c


# --------------------------------------------------------------------------- animations


def anims() -> dict[str, list[Canvas]]:
    a: dict[str, list[Canvas]] = {}
    a['idle'] = [
        rakan(t=i, dy=(0, 0, 1, 1, 1, 0)[i], head=(0, (0, 0, 1, 1, 1, 0)[i]), cape=((0, 1, 1, 2, 1, 0)[i], 0),
              hand=(3, 6 + (0, 0, 1, 1, 1, 0)[i]))
        for i in range(6)
    ]
    run = []
    for i in range(8):
        th = 2 * math.pi * i / 8
        f = (5 * math.cos(th), max(0.0, -math.sin(th)) * 4)
        b = (-5 * math.cos(th), max(0.0, math.sin(th)) * 4)
        bob = round(abs(math.sin(th)) * -1)  # body rises when legs pass
        sw = math.cos(th)
        run.append(rakan(t=i, dy=bob, lean=2, front=f, back=b, cape=(3 + i % 2, 1 + (i % 3 == 0)),
                         hand=(3 - round(sw * 3), 5), bhand=(-1 + round(sw * 3), 6), blade=40 - sw * 20))
    a['run'] = run
    a['jump'] = [
        rakan(t=0, dy=-1, front=(3, 5), back=(-2, 2), cape=(1, -2), hand=(4, 3), bhand=(-3, 4), blade=10),
        rakan(t=1, dy=-1, front=(2, 6), back=(-1, 4), cape=(0, -1), hand=(4, 4), bhand=(-3, 5), blade=20),
    ]
    a['fall'] = [
        rakan(t=0, front=(3, 2), back=(-3, 1), cape=(2, 3), hand=(5, 1), bhand=(-4, 2), blade=-20),
        rakan(t=1, front=(3, 2), back=(-3, 1), cape=(3, 4), hand=(5, 0), bhand=(-4, 1), blade=-25),
    ]
    a['land'] = [
        rakan(t=0, hip_drop=4, dy=1, front=(4, 0), back=(-4, 0), cape=(0, -2), hand=(5, 7), bhand=(-3, 7), blade=50),
        rakan(t=1, hip_drop=1, front=(3, 0), back=(-3, 0), cape=(1, -1), hand=(4, 6), blade=55),
    ]
    # attack 1: fast horizontal cut
    a['attack1'] = [
        rakan(t=0, lean=-1, front=(2, 0), back=(-3, 0), hand=(-2, -3), blade=-150, cape=(1, 0), bhand=(2, 6)),
        rakan(t=1, lean=2, front=(5, 0), back=(-3, 0), hand=(8, 1), blade=0, cape=(3, 1), smear=(-120, 10, 13)),
        rakan(t=2, lean=2, front=(5, 0), back=(-3, 0), hand=(7, 4), blade=35, cape=(3, 0)),
        rakan(t=0, lean=1, front=(4, 0), back=(-3, 0), hand=(5, 5), blade=50, cape=(2, 0)),
    ]
    # attack 2: rising backhand
    a['attack2'] = [
        rakan(t=1, lean=0, front=(4, 0), back=(-3, 0), hand=(1, 7), blade=150, cape=(2, 0), hip_drop=1),
        rakan(t=2, lean=2, front=(5, 0), back=(-3, 0), hand=(7, -4), blade=-60, cape=(3, 2), smear=(100, -40, 12)),
        rakan(t=0, lean=2, front=(5, 0), back=(-3, 0), hand=(5, -6), blade=-100, cape=(3, 1)),
        rakan(t=1, lean=1, front=(4, 0), back=(-3, 0), hand=(5, 2), blade=-10, cape=(2, 0)),
    ]
    # attack 3: overhead slam (finisher): anticipation, rise, slam, hold, recover
    a['attack3'] = [
        rakan(t=0, lean=-2, hip_drop=2, front=(3, 0), back=(-3, 0), hand=(-3, -6), blade=-130, cape=(0, -1), bhand=(-3, 3)),
        rakan(t=1, lean=-1, dy=-2, front=(3, 2), back=(-3, 0), hand=(0, -9), blade=-100, cape=(1, -2), bhand=(-3, 1)),
        rakan(t=2, lean=4, hip_drop=4, front=(7, 0), back=(-4, 0), hand=(9, 6), blade=60, cape=(4, 3), smear=(-110, 60, 14)),
        rakan(t=0, lean=4, hip_drop=4, front=(7, 0), back=(-4, 0), hand=(9, 7), blade=70, cape=(4, 1)),
        rakan(t=1, lean=1, hip_drop=1, front=(4, 0), back=(-3, 0), hand=(5, 5), blade=40, cape=(2, 0)),
    ]
    a['airattack'] = [
        rakan(t=0, front=(3, 5), back=(-2, 3), hand=(-2, -3), blade=-160, cape=(1, -1)),
        rakan(t=1, lean=1, front=(3, 5), back=(-2, 3), hand=(8, 3), blade=20, cape=(2, 1), smear=(-150, 40, 13)),
        rakan(t=2, lean=1, front=(3, 4), back=(-2, 3), hand=(6, 6), blade=70, cape=(2, 2)),
        rakan(t=0, front=(3, 4), back=(-2, 2), hand=(4, 4), blade=10, cape=(1, 1)),
    ]
    a['dodge'] = [
        rakan(t=0, lean=3, hip_drop=4, front=(5, 0), back=(-4, 0), hand=(5, 7), blade=60, cape=(3, 0)),
        roll(1, 1), roll(2, 2), roll(3, 0), roll(4, 1),
        rakan(t=1, lean=2, hip_drop=3, front=(4, 0), back=(-3, 0), hand=(5, 6), blade=55, cape=(2, -1)),
    ]
    a['hurt'] = [
        rakan(t=0, lean=-4, dy=1, head=(-3, -1), front=(3, 1), back=(-4, 0), hand=(-2, 2), bhand=(-5, 1), blade=-140,
              cape=(-2, -3), eyes='e_core'),
        rakan(t=1, lean=-3, head=(-2, 0), front=(2, 0), back=(-4, 0), hand=(0, 4), blade=-100, cape=(0, -2)),
    ]
    a['death'] = [
        rakan(t=0, lean=-3, head=(-2, -1), hand=(1, 5), blade=80, eyes='e_core'),
        rakan(t=1, lean=-2, hip_drop=4, front=(4, 0), back=(-4, 0), hand=(3, 8), blade=90),
        rakan(t=2, lean=1, hip_drop=7, front=(6, 0), back=(-2, 0), hand=(6, 8), blade=10, eyes='e_red'),
        corpse(0), corpse(1), corpse(1), corpse(2), corpse(2),
    ]
    # Stone Maul: big wind-up over the shoulder, smash into the floor, heavy recovery
    a['maul'] = [
        rakan(t=0, lean=-2, hip_drop=1, front=(3, 0), back=(-3, 0), hand=(-3, -5), blade=-120, weapon='maul', cape=(0, -1)),
        rakan(t=1, lean=-3, dy=-1, front=(3, 1), back=(-3, 0), hand=(-1, -8), blade=-95, weapon='maul', cape=(0, -2)),
        rakan(t=2, lean=4, hip_drop=4, front=(7, 0), back=(-4, 0), hand=(9, 4), blade=22, weapon='maul', cape=(4, 3), smear=(-100, 22, 15)),
        rakan(t=0, lean=4, hip_drop=4, front=(7, 0), back=(-4, 0), hand=(9, 5), blade=30, weapon='maul', cape=(4, 1)),
        rakan(t=1, lean=1, hip_drop=1, front=(4, 0), back=(-3, 0), hand=(5, 5), blade=40, weapon='maul', cape=(2, 0)),
    ]
    # Oath Javelin throw
    a['throw'] = [
        rakan(t=0, lean=-2, front=(3, 0), back=(-3, 0), hand=(-4, -2), blade=-10, weapon='javelin', bhand=(4, 2)),
        rakan(t=1, lean=3, front=(5, 0), back=(-3, 0), hand=(8, -1), blade=-5, weapon='none', bhand=(-4, 4), cape=(3, 1)),
        rakan(t=2, lean=2, front=(5, 0), back=(-3, 0), hand=(7, 3), blade=30, weapon='none', cape=(2, 0)),
        rakan(t=0, lean=1, front=(4, 0), back=(-3, 0), hand=(4, 6), blade=60, weapon='none'),
    ]
    # Ash Strike: gather (fist ignites), rise, slam the ember fist down, hold, recover
    a['ash'] = [
        rakan(t=0, lean=-1, hip_drop=3, front=(4, 0), back=(-4, 0), hand=(2, 2), weapon='none', fist=2, cape=(0, -2)),
        rakan(t=1, lean=-1, dy=-2, front=(3, 2), back=(-3, 1), hand=(1, -9), weapon='none', fist=4, cape=(1, -3), eyes='e_core'),
        rakan(t=2, lean=2, dy=-2, front=(3, 2), back=(-3, 1), hand=(2, -10), weapon='none', fist=5, cape=(1, -3), eyes='e_core'),
        rakan(t=0, lean=3, hip_drop=5, front=(6, 0), back=(-5, 0), hand=(6, 9), weapon='none', fist=4, cape=(4, 3), eyes='e_core'),
        rakan(t=1, lean=3, hip_drop=5, front=(6, 0), back=(-5, 0), hand=(6, 9), weapon='none', fist=2, cape=(3, 1)),
        rakan(t=2, lean=1, hip_drop=1, front=(4, 0), back=(-3, 0), hand=(4, 6), weapon='khopesh', blade=50),
    ]
    # Ledge hang (both hands up on the edge, legs dangling) and the climb over it
    a['hang'] = [
        rakan(t=0, hand=(3, -10), bhand=(5, -9), front=(1, 1), back=(-1, 0), weapon='none', cape=(0, -2), head=(0, 1)),
        rakan(t=1, hand=(3, -10), bhand=(5, -9), front=(2, 1), back=(-2, 0), weapon='none', cape=(1, -2), head=(0, 1)),
    ]
    a['climb'] = [
        rakan(t=0, lean=2, hand=(3, -5), bhand=(5, -5), front=(4, 7), back=(-2, 3), weapon='none', cape=(1, -1)),
        rakan(t=1, lean=3, hip_drop=4, dy=1, hand=(5, 3), bhand=(4, 4), front=(5, 0), back=(-4, 2), weapon='none', cape=(2, 0)),
    ]
    # Phase 1 combat poses, one sheet per weapon (khopesh / maul / javelin)
    for suffix, wpn in (('', 'khopesh'), ('_maul', 'maul'), ('_jav', 'javelin')):
        # Parry: snap the weapon up across the body (guard), hold, ease back
        a['parry' + suffix] = [
            rakan(t=0, lean=-1, hip_drop=2, front=(4, 0), back=(-4, 0), hand=(4, 1), blade=-70, weapon=wpn, cape=(1, -1)),
            rakan(t=1, lean=-2, hip_drop=3, front=(5, 0), back=(-5, 0), hand=(6, -2), blade=-95, weapon=wpn, cape=(2, -2),
                  eyes='e_core'),
            rakan(t=2, lean=0, hip_drop=1, front=(4, 0), back=(-3, 0), hand=(5, 3), blade=-40, weapon=wpn, cape=(1, 0)),
        ]
        # Down strike: plunging with the weapon pointed straight down, cloak streaming up
        a['plunge' + suffix] = [
            rakan(t=0, dy=-2, front=(3, 7), back=(-1, 6), hand=(2, 6), blade=95, weapon=wpn, cape=(1, 5), head=(0, 1)),
            rakan(t=1, dy=-2, front=(3, 7), back=(-1, 6), hand=(2, 7), blade=92, weapon=wpn, cape=(2, 6), head=(0, 1)),
        ]
        # Dash: low, stretched forward, weapon trailing behind
        a['dash' + suffix] = [
            rakan(t=0, lean=4, hip_drop=3, front=(7, 1), back=(-7, 2), hand=(-5, 4), blade=165, weapon=wpn, cape=(6, 2)),
            rakan(t=1, lean=5, hip_drop=3, front=(7, 2), back=(-8, 3), hand=(-6, 4), blade=170, weapon=wpn, cape=(7, 3)),
            rakan(t=2, lean=2, hip_drop=2, front=(5, 0), back=(-4, 0), hand=(2, 6), blade=90, weapon=wpn, cape=(3, 1)),
        ]
    return a


if __name__ == '__main__':
    for name, frames in anims().items():
        img = sheet([f.render() for f in frames])
        save(img, OUT / f'rakan_{name}.png')
        print(f'rakan_{name}.png {len(frames)} frames')
