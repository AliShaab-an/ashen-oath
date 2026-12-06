"""Rakan, last of the Oathguard (original hero). 80x68 frames, facing right, feet on row 66.

v2 (bigger, more detailed, readable on dark backgrounds): ~40 px tall. Light sand head-wrap with
trailing tails, a cloth mask over the lower face and one ember eye; bronze pauldron, leather vest
over a linen tunic, red sash with a bronze buckle, navy Oathguard cape, red scarf that streams in
motion, wrapped boots. The cursed (front) arm is charred, with ember cracks pulsing frame to frame.

Poses are written in the original 31 px units (see anims()) and scaled by K here, so every
animation keeps its timing and silhouette. Pivot (feet centre) x = CX.

Run: python scripts/art/rakan.py   ->  public/assets/hero/rakan/rakan_<anim>.png
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from pixlib import Canvas, save, sheet, stride_cycle, two_bone  # noqa: E402

FACE = 'calm'  # expression for the poses being built: calm / fierce / pain

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'hero' / 'rakan'
W, H = 80, 68
G = 66  # ground row (feet)
CX = 34  # pivot x
K = 1.0  # pose scale (same size as the original rig, more detail)
CX0, G0 = 26, 46  # the old rig's pivot (for the scaled helper below)


class KC:
    """Draws old-rig coordinates onto the new canvas, scaled about the feet."""

    def __init__(self, c: Canvas):
        self.c = c

    def X(self, x):
        return CX + (x - CX0) * K

    def Y(self, y):
        return G + (y - G0) * K

    def px(self, m, x, y):
        self.c.px(m, self.X(x), self.Y(y))

    def line(self, m, x0, y0, x1, y1, t=1):
        self.c.line(m, self.X(x0), self.Y(y0), self.X(x1), self.Y(y1), max(1, round(t * K)))

    def rect(self, m, x, y, w, h):
        self.c.rect(m, round(self.X(x)), round(self.Y(y)), max(1, round(w * K)), max(1, round(h * K)))

    def ell(self, m, cx, cy, rx, ry):
        self.c.ell(m, self.X(cx), self.Y(cy), rx * K, ry * K)

    def poly(self, m, pts):
        self.c.poly(m, [(self.X(x), self.Y(y)) for x, y in pts])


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
    c.line('leather', hx - ca * 2, hy - sa * 2, gx, gy, 2)  # grip
    c.px('bronze', hx - ca * 2, hy - sa * 2)  # pommel
    nx, ny = hx + ca * 6, hy + sa * 6
    c.line('bronze', gx, gy, nx, ny, 2)  # neck
    b = a + math.radians(-55)  # hook bends "up" relative to the swing
    ex, ey = nx + math.cos(b) * 7, ny + math.sin(b) * 7
    c.line('bronze', nx, ny, ex, ey, 2)
    tip = b + math.radians(-40)
    c.line('bronze', ex, ey, ex + math.cos(tip) * 3, ey + math.sin(tip) * 3, 2)
    # bright cutting edge on the outside of the hook
    ox, oy = -math.sin(b), math.cos(b)
    c.line('bone', nx + ox * 1.5, ny + oy * 1.5, ex + ox, ey + oy, 1)
    # guard
    px_, py_ = -sa, ca
    c.line('bronze', gx - px_ * 2, gy - py_ * 2, gx + px_ * 2, gy + py_ * 2, 1)
    if smear:
        a0, a1, r = smear
        r *= K
        n = 54
        for k in range(n):
            t = math.radians(a0 + (a1 - a0) * k / (n - 1))
            w = 1 + (3 * k) // n  # thickens toward the blade (end of the swing)
            for d in range(w):
                c.px('e_bone' if d == 0 else 'e_gold', hx + math.cos(t) * (r - d), hy + math.sin(t) * (r - d))


def maul(c: Canvas, hx, hy, ang, smear=None):
    """Stone Maul: long wooden haft, a heavy sandstone head bound with bronze."""
    a = math.radians(ang)
    ca, sa = math.cos(a), math.sin(a)
    ex, ey = hx + ca * 13, hy + sa * 13
    c.line('leather', hx - ca * 3, hy - sa * 3, ex, ey, 2)
    px, py = -sa, ca
    c.line('sand', ex - px * 4, ey - py * 4, ex + px * 4, ey + py * 4, 6)
    c.line('bronze', ex - px * 5, ey - py * 5, ex + px * 5, ey + py * 5, 1)
    c.line('bronze', ex + ca * 3 - px * 5, ey + sa * 3 - py * 5, ex + ca * 3 + px * 5, ey + sa * 3 + py * 5, 1)
    if smear:
        a0, a1, r = smear
        r *= K
        for k in range(48):
            t = math.radians(a0 + (a1 - a0) * k / 47)
            w = 1 + (4 * k) // 48
            for d in range(w):
                c.px('e_sand' if d else 'e_bone', hx + math.cos(t) * (r - d), hy + math.sin(t) * (r - d))


def javelin(c: Canvas, hx, hy, ang):
    a = math.radians(ang)
    ca, sa = math.cos(a), math.sin(a)
    c.line('leather', hx - ca * 9, hy - sa * 9, hx + ca * 12, hy + sa * 12, 1)
    c.line('bronze', hx + ca * 12, hy + sa * 12, hx + ca * 16, hy + sa * 16, 2)
    c.px('bone', hx + ca * 16, hy + sa * 16)
    c.px('red', hx - ca * 8, hy - sa * 8 - 1)
    c.px('red', hx - ca * 7, hy - sa * 7 - 1)


def cracks(c: Canvas, sh, hand, t):
    """Ember cracks along the cursed arm (shoulder -> hand), pulsing with t."""
    n = 8
    for k in range(n):
        f = (k + 0.5) / n
        x = sh[0] + (hand[0] - sh[0]) * f
        y = sh[1] + (hand[1] - sh[1]) * f
        m = ('e_org', 'e_gold', 'e_red')[(k + t) % 3]
        if (k + t) % 4 != 3:
            c.px(m, x, y)
    c.px('e_gold' if t % 2 else 'e_org', hand[0], hand[1])


def boot(c: Canvas, x, y):
    x, y = round(x), round(y)
    c.rect('boot', x - 2, y - 3, 6, 4)
    c.line('wrap', x - 2, y - 5, x + 2, y - 5, 1)  # shin wrap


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
    hipY = G - 14 + round(hip_drop * K)
    shY = hipY - 9 + round(dy * K)
    sx = CX + round(lean * K)
    cl, lift = cape[0] * K, cape[1] * K
    wave = (0, 1, 0, -1)[t % 4]

    # cape (behind everything): shoulders down the back, tattered hem, sways
    hem = hipY + 8 - lift
    c.poly('cloak', [
        (sx - 4, shY - 1), (sx + 3, shY), (CX + 2, hipY + 3),
        (CX - 2 - cl, hem), (CX - 5 - cl, hem - 3), (CX - 8 - cl, hem + 1 + wave),
        (CX - 9 - cl, hem - 4 - lift / 2), (sx - 7 - cl / 2, shY + 5),
    ])
    # scarf: from the neck, streaming back (longer / higher in motion)
    nx, ny = sx - 2, shY
    tl = 5 + cl * 0.8
    mx, my = nx - tl * 0.5, ny + 2 - lift * 0.35 + wave * 0.5
    c.line('red', nx, ny, mx, my, 2)
    c.line('red', mx, my, nx - tl, ny + 4 - lift * 0.7 - wave, 2)

    # back arm (linen sleeve, bare hand)
    bs = (sx - 3, shY + 2)
    bh = (bs[0] + bhand[0] * K, bs[1] + bhand[1] * K)
    limb(c, 'wrap', bs, bh, 4.6, 4.6, -1, 2)
    c.ell('skin', bh[0], bh[1], 1.2, 1.2)

    # back leg
    bf = (CX - 1 + back[0] * K, G - 1 - back[1] * K)
    limb(c, 'sand', (CX - 2, hipY), bf, 7.3, 7.3, knee_bend, 3)
    boot(c, bf[0], bf[1] + 1)

    # torso: linen tunic, leather vest, chest strap, red sash + bronze buckle, skirt
    c.poly('wrap', [(sx - 4, shY), (sx + 3, shY), (CX + 4, hipY + 1), (CX - 4, hipY + 1)])
    c.poly('leather', [(sx - 3, shY + 1), (sx + 2, shY + 1), (CX + 3, hipY - 3), (CX - 3, hipY - 3)])
    c.line('boot', sx + 2, shY + 1, CX - 2, hipY - 4, 1)
    c.poly('wrap', [(CX - 3, hipY), (CX + 3, hipY), (CX + 3, hipY + 1), (CX - 3, hipY + 1)])
    c.rect('red', CX - 4, hipY - 3, 9, 2)
    c.line('red', CX - 5, hipY - 1, CX - 8 - cl * 0.3, hipY + 4 - lift * 0.3, 2)
    c.rect('bronze', CX + 1, hipY - 3, 2, 2)

    # front leg
    ff = (CX + 1 + front[0] * K, G - 1 - front[1] * K)
    limb(c, 'sand', (CX + 1, hipY + 1), ff, 7.3, 7.3, knee_bend, 3)
    boot(c, ff[0], ff[1] + 1)

    # head: a big, readable face (13 px). Sand head-wrap with a red brow band, dark umber hair at the
    # nape, brows, white eyes with dark pupils (the near one is the ember eye), nose, mouth, ear.
    hx, hy = sx + 1 + head[0] * K, shY - 7 + head[1] * K
    hx, hy = round(hx), round(hy)
    c.ell('skin', hx, hy, 6, 6)  # head
    c.rect('skin', hx - 1, hy + 6, 4, 2)  # neck
    c.rect('hair', hx - 7, hy - 1, 3, 5)  # hair at the back of the head
    c.ell('hair', hx - 5, hy + 2, 2, 3)
    # the wrap hugs the crown and wraps down the back; the face stays clear below the band
    c.ell('wrap', hx - 1, hy - 3, 6, 5)
    c.rect('wrap', hx - 7, hy - 3, 4, 5)
    c.rect('skin', hx - 3, hy - 1, 10, 4)  # forehead and cheeks over the wrap
    c.ell('skin', hx + 1, hy + 3, 5, 4)
    c.line('red', hx - 7, hy - 3, hx + 6, hy - 3, 2)  # brow band (a scarf-ramp colour)
    c.ell('wrap', hx - 8, hy - 1, 2, 2)  # knot
    tail = 3 + cl * 0.5
    c.line('wrap', hx - 8, hy, hx - 11 - tail, hy + 2 - lift * 0.4 + wave * 0.5, 2)
    c.line('wrap', hx - 8, hy + 1, hx - 10 - tail * 0.6, hy + 4 - lift * 0.3, 1)
    # ear
    c.rect('skin', hx - 3, hy, 2, 3)
    c.px('hair', hx - 3, hy + 1)
    # eyes, brows and mouth follow the expression of the pose (FACE)
    for ex, ember in ((hx, False), (hx + 3, True)):
        if FACE == 'fierce':  # brows slanting down toward the nose
            c.px('hair', ex, hy - 3)
            c.rect('hair', ex + 1, hy - 2, 2, 1)
        else:
            c.rect('hair', ex, hy - 2, 3, 1)
        if FACE == 'pain':  # eyes squeezed shut
            c.rect('hair', ex, hy, 3, 1)
            c.px('hair', ex + (2 if ember else 0), hy - 1)
            continue
        c.rect('bone', ex, hy - 1, 3, 3)  # eye white
        if ember:
            c.rect(eyes, ex + 1, hy - 1, 2, 3)
            c.px('e_core', ex + 2, hy)
        else:
            c.rect('dark', ex + 1, hy - 1, 2, 3)
            c.px('bone', ex + 2, hy - 1)  # catch-light
        c.px('skin', ex, hy + 2)  # lower lid
    c.px('hair', hx + 5, hy - 1)  # a lock of hair under the band
    c.px('skin', hx + 7, hy + 2)  # nose
    c.px('skin', hx + 6, hy + 3)
    c.px('hair', hx + 7, hy + 3)  # nostril shadow
    if FACE == 'fierce':  # teeth bared
        c.rect('hair', hx + 2, hy + 4, 4, 2)
        c.rect('bone', hx + 3, hy + 4, 2, 1)
    elif FACE == 'pain':
        c.rect('hair', hx + 3, hy + 4, 2, 2)
    else:
        c.rect('hair', hx + 3, hy + 5, 3, 1)  # mouth
        c.px('skin', hx + 2, hy + 4)  # cheek light
    c.px('sand', hx + 1, hy + 3)  # cheek shade

    # front (cursed) arm + weapon, bronze pauldron on top
    fs = (sx + 2, shY + 2)
    hnd = (fs[0] + hand[0] * K, fs[1] + hand[1] * K)
    if weapon == 'khopesh':
        khopesh(c, hnd[0], hnd[1], blade, smear)
    elif weapon == 'maul':
        maul(c, hnd[0], hnd[1], blade, smear)
    elif weapon == 'javelin':
        javelin(c, hnd[0], hnd[1], blade)
    limb(c, 'ash', fs, hnd, 4.6, 4.6, -1, 2)
    # bronze bracer just behind the hand
    dx, dy_ = hnd[0] - fs[0], hnd[1] - fs[1]
    dl = max(1.0, math.hypot(dx, dy_))
    c.line('bronze', hnd[0] - dx / dl * 3, hnd[1] - dy_ / dl * 3, hnd[0] - dx / dl * 1.5, hnd[1] - dy_ / dl * 1.5, 2)
    cracks(c, fs, hnd, t)
    c.ell('bronze', fs[0], fs[1] - 1, 2.5, 2)
    c.px('bone', fs[0] - 1, fs[1] - 2)
    if fist:  # Ash Strike: the cursed fist blazes
        f = fist * K
        c.ell('e_red', hnd[0], hnd[1], f + 1, f + 1)
        c.ell('e_org', hnd[0], hnd[1], f, f)
        c.ell('e_core', hnd[0], hnd[1], max(1, f - 2), max(1, f - 2))
    return c


# --------------------------------------------------------------------------- special poses


def roll(step: int, t: int) -> Canvas:
    """Dodge roll: tucked cape ball; the wrapped head orbits the centre, the ember arm traces an
    arc along the rim, a sash stripe shows the spin."""
    base = Canvas(W, H)
    c = KC(base)
    cx, cy = CX0 + step - 1, G0 - 7
    ang = math.radians(-90 + step * 90)
    c.ell('cloak', cx, cy, 7, 7)
    lx, ly = cx - math.cos(ang) * 4, cy - math.sin(ang) * 4
    c.ell('leather', lx, ly, 2.5, 2.5)
    pa = ang + math.pi / 2
    c.line('red', cx - math.cos(pa) * 5, cy - math.sin(pa) * 5, cx + math.cos(pa) * 5, cy + math.sin(pa) * 5, 1)
    hx, hy = cx + math.cos(ang) * 4, cy + math.sin(ang) * 4
    c.ell('sand', hx, hy, 3, 3)
    fx, fy = hx + math.cos(ang) * 1.5, hy + math.sin(ang) * 1.5
    c.rect('skin', round(fx) - 1, round(fy) - 1, 2, 2)
    c.px('e_org', round(fx), round(fy) - 1)
    for k in range(5):
        aa = ang + 1.2 + k * 0.24
        c.px(('e_org', 'e_gold', 'e_org', 'e_red')[(k + t) % 4], cx + math.cos(aa) * 7, cy + math.sin(aa) * 7)
    if step in (1, 2):
        c.px('e_sand', cx - 9, G0 - 1)
        c.px('e_dsand', cx - 11, G0 - 2)
    return base


def head_profile(c: KC, hx, hy, eye='e_dsand'):
    """Head seen from the side (used by the fallen poses): wrap, face, eye."""
    c.ell('skin', hx, hy, 4, 4)
    c.poly('wrap', [(hx - 4, hy + 1), (hx - 4, hy - 3), (hx, hy - 5), (hx + 3, hy - 3), (hx, hy - 1)])
    c.line('red', hx - 4, hy - 2, hx + 4, hy - 2, 1)
    c.rect('bone', hx + 1, hy - 1, 2, 2)
    c.px(eye, hx + 2, hy - 1)
    c.px(eye, hx + 2, hy)


def corpse(step: int) -> Canvas:
    base = Canvas(W, H)
    c = KC(base)
    x0 = CX0 - 4
    G_ = G0
    if step == 0:  # falling forward
        c.poly('cloak', [(x0 + 2, G_ - 6), (x0 + 10, G_ - 12), (x0 + 16, G_ - 8), (x0 + 12, G_ - 1), (x0 + 4, G_ - 1)])
        head_profile(c, x0 + 16, G_ - 11, 'e_org')
        c.line('arm', x0 + 14, G_ - 6, x0 + 20, G_ - 2, 2)
        c.px('e_org', x0 + 17, G_ - 4)
        c.line('bronze', x0 + 21, G_ - 2, x0 + 26, G_ - 3, 2)
    elif step == 1:  # down
        c.poly('cloak', [(x0 - 2, G_), (x0 + 2, G_ - 5), (x0 + 14, G_ - 5), (x0 + 18, G_)])
        c.rect('leather', x0 - 4, G_ - 2, 6, 2)
        head_profile(c, x0 + 19, G_ - 3, 'e_red')
        c.line('arm', x0 + 18, G_ - 1, x0 + 24, G_ - 1, 2)
        c.px('e_red', x0 + 21, G_ - 1)
        c.line('bronze', x0 + 25, G_ - 1, x0 + 30, G_ - 2, 2)
    else:  # embers die out
        c.poly('cloak', [(x0 - 2, G_), (x0 + 2, G_ - 4), (x0 + 14, G_ - 4), (x0 + 18, G_)])
        c.rect('leather', x0 - 4, G_ - 2, 6, 2)
        head_profile(c, x0 + 19, G_ - 3)
        c.line('arm', x0 + 18, G_ - 1, x0 + 24, G_ - 1, 2)
        c.line('bronze', x0 + 25, G_ - 1, x0 + 30, G_ - 2, 2)
    return base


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
        # a real run: planted foot slides back, the other kicks up behind and swings through with the knee high
        f, b, low = stride_cycle(i, 8, 6, 6, contact=0.38)
        sw = f[0] / 6  # arms swing opposite the legs
        run.append(rakan(t=i, dy=low - 1, lean=3, front=f, back=b, cape=(3 + i % 2, 1 + (i % 3 == 0)),
                         hand=(3 - round(sw * 4), 5 - round(abs(sw))), bhand=(-1 + round(sw * 4), 6), blade=40 - sw * 25))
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
    global FACE
    FACE = 'fierce'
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
    FACE = 'calm'
    a['dodge'] = [
        rakan(t=0, lean=3, hip_drop=4, front=(5, 0), back=(-4, 0), hand=(5, 7), blade=60, cape=(3, 0)),
        roll(1, 1), roll(2, 2), roll(3, 0), roll(4, 1),
        rakan(t=1, lean=2, hip_drop=3, front=(4, 0), back=(-3, 0), hand=(5, 6), blade=55, cape=(2, -1)),
    ]
    FACE = 'pain'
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
    FACE = 'fierce'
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
    FACE = 'calm'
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
    FACE = 'fierce'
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
    FACE = 'calm'
    return a


INK = (20, 12, 18)


def inked(canvas: Canvas):
    """Render with one uniform dark outline around the whole silhouette (readable on every background)."""
    from pixlib import _by_id
    import numpy as np
    from PIL import Image

    img = canvas.render(outline=False)
    a = np.array(img)
    idx = canvas.idx
    h, w = idx.shape
    for y in range(h):
        for x in range(w):
            if idx[y, x]:
                continue
            for dy, dx in ((1, 0), (0, 1), (0, -1), (-1, 0)):
                yy, xx = y + dy, x + dx
                if 0 <= yy < h and 0 <= xx < w and idx[yy, xx] and not _by_id[int(idx[yy, xx])].emissive:
                    a[y, x] = (*INK, 255)
                    break
    return Image.fromarray(a, 'RGBA')


if __name__ == '__main__':
    for name, frames in anims().items():
        img = sheet([inked(f) for f in frames])
        save(img, OUT / f'rakan_{name}.png')
        print(f'rakan_{name}.png {len(frames)} frames')
