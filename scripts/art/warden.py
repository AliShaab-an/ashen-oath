"""Hollow Warden boss (phase 1 + burning phase 2). Original art; only the warden is exported.

Output: public/assets/enemies/<name>/<anim>.png - one horizontal strip per animation, all
characters drawn FACING RIGHT, feet on the bottom row (frame bottom = ground), 1px outline included.

Run:  python scripts/gen-characters.py          (Pillow + numpy)
Then: python <skill>/scripts/quality_check.py public/assets/enemies/<name>/<anim>.png
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from pixlib import Canvas, Scaled, sheet, save, stride_cycle, two_bone  # noqa: E402

import pixlib as _pl  # noqa: E402
_pl.set_style('knight')  # characters use the knight look (pixlib._KNIGHT)

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'enemies'


# --------------------------------------------------------------------------- shared helpers


def limb(c: Canvas, mat: str, root, target, l1, l2, bend=1, t=2, joint_mat=None):
    jx, jy = two_bone(root[0], root[1], target[0], target[1], l1, l2, bend)
    c.line(mat, root[0], root[1], jx, jy, t)
    c.line(mat, jx, jy, target[0], target[1], t)
    return jx, jy


def walk_phase(i: int, n: int, stride: float, lift: float):
    """A heavy walk (pixlib.stride_cycle): long planted phase, the free foot lifts and steps through."""
    return stride_cycle(i, n, stride * 1.2, lift * 1.5, contact=0.6)


def boot(c: Canvas, mat: str, x: float, ground: float, lift: float, w: int = 4):
    c.rect(mat, int(round(x)) - 1, int(round(ground - lift)) - 1, w, 2)


def breathe(i: int, n: int) -> int:
    return 1 if (i % n) >= n // 2 else 0


# =========================================================================== CURSED ARCHER
A_W, A_H = 32, 32
A_G = A_H - 2  # ground row
A_CX = 11


def draw_archer(
    lean=0,
    dy=0,
    front=(0, 0),
    back=(0, 0),
    bow_hand=(7, 6),  # offsets from shoulder (x right, y down)
    string_hand=None,  # None = relaxed (hand low at side)
    pull=0,
    arrow=False,
    hip_drop=0,
    flutter=0,
    eyes='e_org',
    head_dx=0,
    head_dy=0,
    bow_drop=False,
    crouch_legs=0,
) -> Canvas:
    c = Canvas(A_W, A_H)
    cx, G = A_CX, A_G
    hipY = G - 9 + hip_drop
    shY = hipY - 6 + dy
    sx = cx + lean  # shoulder centre x
    # --- back leg, then back arm hand (string hand drawn later) ---
    limb(c, 'dark', (cx - 1, hipY), (cx - 1 + back[0], G - 1 - back[1]), 4.5, 4.5, 1, 2)
    boot(c, 'leather', cx - 1 + back[0] + 1, G, back[1])
    # --- quiver on the back ---
    c.rect('leather', sx - 6, shY - 1, 3, 8)
    c.px('bone', sx - 6, shY - 2)
    c.px('bone', sx - 4, shY - 3)
    c.px('red', sx - 5, shY - 2)
    # --- tattered cloak behind torso ---
    sway = flutter
    c.poly(
        'dark',
        [
            (sx - 4, shY),
            (sx + 1, shY),
            (cx + 1, hipY + 2),
            (cx - 3 - sway, hipY + 5),
            (cx - 5 - sway, hipY + 2),
            (cx - 7 - sway, hipY + 4),
            (sx - 6, shY + 4),
        ],
    )
    # --- torso (linen wraps) ---
    c.poly('wrap', [(sx - 3, shY), (sx + 3, shY), (cx + 3, hipY + 1), (cx - 3, hipY + 1)])
    c.line('sand', sx - 3, shY + 3, cx + 3, hipY - 2, 1)  # bandage strap
    c.rect('leather', cx - 3, hipY, 7, 1)  # belt
    # --- front leg ---
    limb(c, 'dark', (cx + 1, hipY), (cx + 1 + front[0], G - 1 - front[1]), 4.5, 4.5, 1, 2)
    boot(c, 'leather', cx + 1 + front[0] + 1, G, front[1])
    # --- head: bone skull face inside a dark hood, red scarf ---
    hx_, hy_ = sx + 1 + head_dx, shY - 4 + head_dy
    c.ell('dark', hx_, hy_, 4, 4)
    c.rect('dark', hx_ - 4, hy_, 5, 5)  # hood drapes at the back of the neck
    c.rect('bone', hx_ + 0, hy_ - 1, 5, 5)  # face (right side = forward)
    c.rect('dark', hx_ + 0, hy_ - 2, 5, 1)  # hood brim over the brow
    c.rect('dark', hx_ + 0, hy_ - 1, 5, 2)  # shadowed eye band
    c.px('bone', hx_ + 4, hy_ + 4)  # jaw
    c.px('dark', hx_ + 2, hy_ + 3)  # mouth gap
    c.px(eyes, hx_ + 3, hy_)
    c.px(eyes, hx_ + 1, hy_)
    # scarf (ember red) flutters behind the neck
    c.rect('red', sx - 2, shY - 1, 6, 2)
    c.line('red', sx - 2, shY, sx - 5 - sway, shY + 2 + (flutter and 1), 1)
    c.px('red', sx - 6 - sway, shY + 3)
    # --- bow arm (front) ---
    shoulder = (sx + 2, shY + 2)
    bh = (shoulder[0] + bow_hand[0], shoulder[1] + bow_hand[1])
    if bow_drop:
        bh = (cx + 8, G - 3)
    limb(c, 'wrap', shoulder, bh, 4, 4, -1, 2)
    # --- bow: wood arc, string, arrow ---
    bx, by = bh[0] + 1, bh[1]
    if not bow_drop:
        c.line('leather', bx + 2, by - 7, bx + 3, by - 4, 1)
        c.line('leather', bx + 3, by - 4, bx + 3, by + 4, 1)
        c.line('leather', bx + 3, by + 4, bx + 2, by + 7, 1)
        c.px('sand', bx + 3, by - 1)
        c.px('sand', bx + 3, by)
        c.px('sand', bx + 3, by + 1)
        sx2 = bx + 2 - pull
        sy2 = by
        c.line('bone', bx + 2, by - 7, sx2, sy2, 1)
        c.line('bone', sx2, sy2, bx + 2, by + 7, 1)
        if arrow:
            c.line('bone', sx2, sy2, bx + 8, by, 1)
            c.px('iron', bx + 9, by)
            c.px('red', sx2, sy2 - 1)
    else:
        c.line('leather', cx + 5, G - 2, cx + 13, G - 1, 1)
    # --- string / back hand ---
    if string_hand is not None and not bow_drop:
        hnd = (bx + 2 - pull, by)
        limb(c, 'wrap', (sx - 1, shY + 2), hnd, 4, 4, -1, 2)
        c.px('bone', hnd[0], hnd[1])
    else:
        limb(c, 'wrap', (sx - 1, shY + 2), (sx - 3, shY + 8), 3.5, 3.5, -1, 2)
    return c


def archer_frames():
    out = {}
    # idle: slow breathing, bow held low across the body
    out['idle'] = [
        draw_archer(dy=breathe(i, 4), head_dy=breathe(i, 4), flutter=i % 2, bow_hand=(6, 6))
        for i in range(4)
    ]
    # walk
    walk = []
    for i in range(6):
        f, b, bob = walk_phase(i, 6, 3, 2.5)
        walk.append(
            draw_archer(dy=bob, front=f, back=b, flutter=i % 3, bow_hand=(6, 6), lean=1 if bob else 0)
        )
    out['walk'] = walk
    # shoot: raise -> draw -> hold -> release -> recover
    out['shoot'] = [
        draw_archer(bow_hand=(8, 1), string_hand=True, pull=0, arrow=True, lean=0),
        draw_archer(bow_hand=(8, 0), string_hand=True, pull=3, arrow=True, lean=-1),
        draw_archer(bow_hand=(8, 0), string_hand=True, pull=6, arrow=True, lean=-1, head_dx=0),
        draw_archer(bow_hand=(8, 0), string_hand=True, pull=0, arrow=False, lean=1, flutter=2),
        draw_archer(bow_hand=(7, 3), lean=0),
    ]
    out['hurt'] = [
        draw_archer(lean=-3, head_dx=-2, head_dy=-1, dy=0, bow_hand=(4, 5), eyes='e_core'),
        draw_archer(lean=-2, head_dx=-1, bow_hand=(5, 5), flutter=1),
    ]
    # death: stagger, knees buckle, kneel, topple, heap, dust
    death = [
        draw_archer(lean=-3, head_dx=-2, bow_hand=(4, 6), eyes='e_core', flutter=2),
        draw_archer(lean=-3, hip_drop=3, front=(3, 0), back=(-3, 0), bow_hand=(5, 8), flutter=1),
        draw_archer(lean=-4, hip_drop=5, front=(5, 0), back=(-1, 0), bow_drop=True, eyes='e_red'),
    ]
    out['death'] = death + archer_corpse()
    return out


def archer_corpse():
    """Three frames: toppling, lying, bones + dust. Drawn directly (lying on the ground)."""
    frames = []
    G = A_G
    for step in range(3):
        c = Canvas(A_W, A_H)
        x0 = 3
        if step == 0:  # toppling backwards: body diagonal
            c.poly('wrap', [(x0 + 4, G - 12), (x0 + 9, G - 13), (x0 + 15, G - 4), (x0 + 11, G - 1), (x0 + 7, G - 4)])
            c.ell('dark', x0 + 4, G - 13, 4, 4)
            c.rect('bone', x0 + 2, G - 14, 4, 4)
            c.px('e_dsand', x0 + 3, G - 13)
            c.line('leather', x0 + 14, G - 3, x0 + 22, G - 1, 2)
            c.line('leather', x0 + 22, G - 5, x0 + 26, G - 3, 1)
        elif step == 1:  # lying flat
            c.rect('wrap', x0 + 6, G - 4, 12, 4)
            c.line('sand', x0 + 9, G - 4, x0 + 11, G - 1, 1)
            c.ell('dark', x0 + 4, G - 4, 4, 3)
            c.rect('bone', x0 + 1, G - 5, 4, 4)
            c.px('e_dsand', x0 + 2, G - 4)
            c.rect('wrap', x0 + 18, G - 3, 7, 3)
            c.rect('leather', x0 + 25, G - 3, 3, 3)
            c.line('leather', x0 + 8, G - 6, x0 + 17, G - 7, 1)  # dropped bow
            c.rect('red', x0 + 8, G - 5, 3, 1)  # scarf
        else:  # settled bones + sand
            c.poly('sand', [(x0 + 3, G), (x0 + 6, G - 3), (x0 + 12, G - 4), (x0 + 19, G - 3), (x0 + 25, G)])
            c.rect('bone', x0 + 4, G - 4, 4, 3)
            c.px('dark', x0 + 5, G - 3)
            c.line('bone', x0 + 11, G - 3, x0 + 15, G - 3, 1)
            c.line('bone', x0 + 12, G - 5, x0 + 17, G - 4, 1)
            c.line('leather', x0 + 18, G - 4, x0 + 22, G - 2, 1)
        frames.append(c)
    return frames


# =========================================================================== SHIELDBEARER
S_W, S_H = 40, 32
S_G = S_H - 2
S_CX = 14


def draw_shield(
    lean=0,
    dy=0,
    front=(0, 0),
    back=(0, 0),
    shield=(8, 5),  # shield centre relative to shoulder
    shield_h=18,
    sword=None,  # None = hidden behind; (dx, dy) = hand offset from shoulder, sword up-forward
    sword_ang=0,  # 0 = pointing up, 1 = forward horizontal thrust
    hip_drop=0,
    head_dx=0,
    head_dy=0,
    eyes='e_org',
    cape=0,
) -> Canvas:
    c = Canvas(S_W, S_H)
    cx, G = S_CX, S_G
    hipY = G - 9 + hip_drop
    shY = hipY - 8 + dy
    sx = cx + lean
    # back leg
    limb(c, 'dark', (cx - 1, hipY), (cx - 1 + back[0], G - 1 - back[1]), 5, 5, 1, 3)
    boot(c, 'bronze', cx - 1 + back[0] + 1, G, back[1], 5)
    # tattered cape
    c.poly(
        'red',
        [(sx - 4, shY), (sx, shY), (cx, hipY + 3), (cx - 3 - cape, hipY + 7), (cx - 5 - cape, hipY + 3), (sx - 7, shY + 6)],
    )
    # torso: dark tunic + bronze cuirass band
    c.poly('dark', [(sx - 4, shY), (sx + 4, shY), (cx + 4, hipY + 1), (cx - 4, hipY + 1)])
    c.rect('bronze', sx - 3, shY + 1, 7, 3)
    c.px('sand', sx, shY + 2)
    c.rect('leather', cx - 4, hipY, 8, 1)
    c.rect('leather', cx - 3, hipY + 1, 6, 2)  # kilt
    # front leg
    limb(c, 'dark', (cx + 2, hipY), (cx + 2 + front[0], G - 1 - front[1]), 5, 5, 1, 3)
    boot(c, 'bronze', cx + 2 + front[0] + 1, G, front[1], 5)
    # sword arm (behind shield): blade pokes above / ahead of it
    shoulder_b = (sx - 1, shY + 2)
    if sword is not None:
        hnd = (sx + 2 + sword[0], shY + 2 + sword[1])
        limb(c, 'wrap', shoulder_b, hnd, 4, 4, -1, 2)
        ex = hnd[0] + 1 + round(sword_ang * 10)
        ey = hnd[1] - round((1 - sword_ang) * 10)
        c.line('bone', hnd[0], hnd[1], ex, ey, 2)
        c.px('e_org', ex, ey)  # ember-heated tip
        c.rect('bronze', hnd[0] - 1, hnd[1], 3, 1)
    else:
        limb(c, 'wrap', shoulder_b, (sx - 2, shY + 8), 4, 4, -1, 2)
    # head: dark iron helm with bronze brow band over a bone skull
    hxx, hyy = sx + 1 + head_dx, shY - 4 + head_dy
    c.rect('bone', hxx - 2, hyy - 1, 6, 6)
    c.rect('iron', hxx - 3, hyy - 3, 7, 4)  # helm dome
    c.rect('iron', hxx - 3, hyy + 1, 2, 4)  # cheek guard
    c.rect('bronze', hxx - 3, hyy + 0, 7, 1)  # brow band
    c.line('red', hxx - 1, hyy - 4, hxx - 5, hyy - 3, 2)  # horsehair crest
    c.px('red', hxx, hyy - 4)
    c.rect('dark', hxx + 1, hyy + 1, 3, 2)  # eye band
    c.px(eyes, hxx + 3, hyy + 1)
    c.px('dark', hxx + 2, hyy + 4)
    # shield (large bronze round shield) on the front arm
    shx, shy = sx + shield[0] + 1, shY + shield[1]
    rx, ry = 4, shield_h // 2
    c.ell('bronze', shx, shy, rx, ry)
    c.ell('dark', shx, shy, rx - 1, ry - 1)
    c.ell('bronze', shx, shy, rx - 2, ry - 3)
    c.rect('bronze', shx - 1, shy - 1, 3, 3)  # boss
    c.px('e_org', shx, shy)
    c.line('dark', shx, shy - ry + 2, shx, shy - 3, 1)
    c.line('dark', shx, shy + 3, shx, shy + ry - 2, 1)
    # shield arm (the hand is hidden behind the shield; strap visible at the edge)
    limb(c, 'wrap', (sx + 2, shY + 2), (shx - 3, shy + 1), 4, 4, -1, 2)
    return c


def shield_frames():
    out = {}
    out['idle'] = [
        draw_shield(dy=breathe(i, 4), head_dy=breathe(i, 4), cape=i % 2, sword=(-3, 6)) for i in range(4)
    ]
    walk = []
    for i in range(6):
        f, b, bob = walk_phase(i, 6, 3, 2.5)
        walk.append(draw_shield(dy=bob, front=f, back=b, cape=i % 3, lean=1 if bob else 0, sword=(-3, 6)))
    out['walk'] = walk
    out['block'] = [
        draw_shield(shield=(9, 3), shield_h=20, hip_drop=1, dy=1, lean=1, sword=(-3, 6)),
        draw_shield(shield=(10, 4), shield_h=20, hip_drop=2, dy=2, lean=2, front=(2, 0), sword=(-3, 6)),
    ]
    out['attack'] = [
        draw_shield(lean=-1, sword=(2, -3), sword_ang=0, shield=(7, 6)),  # sword drawn up
        draw_shield(lean=-2, sword=(1, -5), sword_ang=0, shield=(6, 6)),  # windup high
        draw_shield(lean=2, sword=(6, 0), sword_ang=1, shield=(10, 4), front=(2, 0)),  # thrust
        draw_shield(lean=2, sword=(7, 1), sword_ang=1, shield=(10, 4), front=(3, 0)),  # extended
        draw_shield(lean=0, sword=(2, 3), sword_ang=0, shield=(8, 5)),  # recover
    ]
    out['hurt'] = [
        draw_shield(lean=-3, head_dx=-2, shield=(6, 5), sword=(-3, 6), eyes='e_core'),
        draw_shield(lean=-2, head_dx=-1, shield=(7, 5), sword=(-3, 6)),
    ]
    death = [
        draw_shield(lean=-3, head_dx=-2, shield=(5, 6), sword=(-4, 6), eyes='e_core'),
        draw_shield(lean=-3, hip_drop=3, front=(3, 0), back=(-3, 0), shield=(5, 8), sword=(-4, 8)),
        draw_shield(lean=-4, hip_drop=6, front=(5, 0), back=(-1, 0), shield=(6, 10), sword=None, eyes='e_red'),
    ]
    out['death'] = death + shield_corpse()
    return out


def shield_corpse():
    frames = []
    G = S_G
    for step in range(3):
        c = Canvas(S_W, S_H)
        x0 = 3
        if step == 0:
            c.poly('dark', [(x0 + 4, G - 12), (x0 + 10, G - 13), (x0 + 17, G - 4), (x0 + 13, G - 1), (x0 + 8, G - 4)])
            c.rect('bone', x0 + 2, G - 12, 5, 5)
            c.rect('bronze', x0 + 1, G - 15, 7, 4)
            c.ell('bronze', x0 + 24, G - 8, 4, 8)
            c.ell('sand', x0 + 24, G - 8, 2, 6)
        elif step == 1:
            c.rect('dark', x0 + 7, G - 4, 13, 4)
            c.rect('bronze', x0 + 8, G - 5, 7, 2)
            c.rect('bone', x0 + 2, G - 5, 5, 5)
            c.rect('bronze', x0 + 1, G - 8, 7, 4)
            c.rect('wrap', x0 + 20, G - 3, 8, 3)
            c.ell('bronze', x0 + 24, G - 9, 5, 6)
            c.ell('sand', x0 + 24, G - 9, 3, 4)
            c.px('e_dsand', x0 + 24, G - 9)
        else:
            c.poly('sand', [(x0 + 3, G), (x0 + 6, G - 3), (x0 + 13, G - 4), (x0 + 22, G - 3), (x0 + 28, G)])
            c.rect('bronze', x0 + 3, G - 5, 6, 3)
            c.rect('bone', x0 + 5, G - 3, 3, 2)
            c.ell('bronze', x0 + 20, G - 6, 6, 4)
            c.ell('sand', x0 + 20, G - 6, 3, 2)
            c.line('bone', x0 + 12, G - 3, x0 + 16, G - 3, 1)
        frames.append(c)
    return frames


# =========================================================================== HOLLOW WARDEN
W_W, W_H = 72, 56
W_G = W_H - 2
W_CX = 22
WK = 1.4  # the Warden towers over Rakan


def wcanvas() -> Scaled:
    nh = round(W_H * WK)
    return Scaled(round(W_W * WK), nh, WK, 0, W_G, 0, nh - 2)


def crack_pixels(x, y, phase2: bool, t: int):
    """Ember cracks across the armour (list of (dx,dy) relative to the torso origin)."""
    base = [(0, 0), (1, 1), (1, 2), (2, 3), (2, 4), (3, 5), (6, 1), (6, 2), (5, 3), (5, 4), (4, 5)]
    more = [(-2, 4), (-3, 5), (-3, 7), (0, 7), (1, 8), (7, 6), (8, 7), (8, 8), (3, 9), (4, 10), (-1, 2), (7, 4)]
    return base + (more if phase2 else [])


def draw_warden(
    p2=False,
    lean=0,
    dy=0,
    front=(0, 0),
    back=(0, 0),
    hip_drop=0,
    sword_hand=(8, 4),  # sword hand offset from shoulder
    sword_ang=-60.0,  # degrees: 0 = pointing right, -90 = straight up, +90 = down
    sword_len=24,
    off_hand=(-5, 9),
    orb=0,  # radius of ember orb in the off hand (0 = none)
    t=0,  # animation tick (for flicker)
    head_dx=0,
    head_dy=0,
    cape=0,
    slash_arc=None,  # (start_deg, end_deg) smear drawn with e_bone
    fire=None,  # list of (dx_from_front, height) geysers
    eyes_open=True,
) -> Canvas:
    c = wcanvas()
    cx, G = W_CX, W_G
    hipY = G - 13 + hip_drop
    shY = hipY - 12 + dy
    sx = cx + lean
    armor = 'char' if p2 else 'iron'
    trim = 'bronze'
    # back leg
    limb(c, armor, (cx - 2, hipY), (cx - 2 + back[0], G - 2 - back[1]), 7.5, 7.5, 1, 4)
    c.rect('dark', cx - 3 + back[0], int(G - back[1]) - 2, 7, 3)
    # cape (tattered, burning edge in phase 2)
    c.poly(
        'red' if not p2 else 'dark',
        [(sx - 5, shY), (sx + 1, shY), (cx + 1, hipY + 5), (cx - 4 - cape, hipY + 12), (cx - 7 - cape, hipY + 7),
         (cx - 10 - cape, hipY + 11), (sx - 12, shY + 10)],
    )
    if p2:
        for k, (ex, ey) in enumerate([(-6, 10), (-9, 7), (-4, 12)]):
            c.px('e_org' if (k + t) % 2 else 'e_gold', cx + ex - cape, hipY + ey)
    # torso: plate cuirass, bronze trim
    c.poly(armor, [(sx - 6, shY), (sx + 6, shY), (cx + 5, hipY + 2), (cx - 5, hipY + 2)])
    c.rect(trim, sx - 6, shY, 13, 2)  # gorget
    c.rect(trim, cx - 5, hipY, 11, 2)  # belt
    c.rect('dark', cx - 3, hipY + 2, 7, 2)  # faulds
    # front leg
    limb(c, armor, (cx + 2, hipY), (cx + 2 + front[0], G - 2 - front[1]), 7.5, 7.5, 1, 4)
    c.rect('dark', cx + 1 + front[0], int(G - front[1]) - 2, 8, 3)
    # pauldrons
    c.rect(trim, sx - 8, shY - 1, 5, 4)
    c.rect(trim, sx + 4, shY - 1, 5, 4)
    # ember cracks on the chest/leg armour
    for k, (dx, dyy) in enumerate(crack_pixels(sx, shY, p2, t)):
        m = 'e_org'
        if p2 and (k + t) % 3 == 0:
            m = 'e_gold'
        elif (k + t) % 4 == 0:
            m = 'e_red'
        c.px(m, sx - 2 + dx, shY + 3 + dyy)
    # head: horned helm over a hollow skull; ember eyes
    hxx, hyy = sx + 1 + head_dx, shY - 6 + head_dy
    c.rect('bone', hxx - 3, hyy - 2, 7, 7)
    c.rect(armor, hxx - 4, hyy - 4, 9, 5)  # helm
    c.rect(armor, hxx - 4, hyy + 1, 3, 5)
    c.line(trim, hxx - 4, hyy - 4, hxx - 7, hyy - 8, 2)  # horns
    c.line(trim, hxx + 4, hyy - 4, hxx + 7, hyy - 8, 2)
    c.rect('dark', hxx + 1, hyy, 4, 2)
    if eyes_open:
        c.px('e_core' if p2 else 'e_org', hxx + 3, hyy)
        c.px('e_org', hxx + 4, hyy)
        c.px('e_org', hxx + 1, hyy)
    c.px('dark', hxx + 2, hyy + 4)
    c.px('dark', hxx + 4, hyy + 4)
    if p2:  # flame crest / hair of fire
        flames = [(0, 3), (2, 4), (-2, 3), (1, 5), (-1, 4)]
        for k, (fx, fh) in enumerate(flames):
            fh2 = fh + ((t + k) % 2)
            c.line('e_org', hxx + fx, hyy - 5, hxx + fx - 1 + ((t + k) % 2) * 2, hyy - 5 - fh2, 1)
            c.px('e_gold', hxx + fx, hyy - 6 - (fh2 // 2))
    # sword arm + great sword
    shoulder = (sx + 5, shY + 2)
    hnd = (shoulder[0] + sword_hand[0], shoulder[1] + sword_hand[1])
    limb(c, armor, shoulder, hnd, 6, 6, -1, 3)
    c.rect('dark', hnd[0] - 1, hnd[1] - 1, 4, 4)  # gauntlet
    a = math.radians(sword_ang)
    ex = hnd[0] + math.cos(a) * sword_len
    ey = hnd[1] + math.sin(a) * sword_len
    gx = hnd[0] + math.cos(a) * 3
    gy = hnd[1] + math.sin(a) * 3
    c.line(trim, gx - math.sin(a) * 3, gy + math.cos(a) * 3, gx + math.sin(a) * 3, gy - math.cos(a) * 3, 2)  # crossguard
    c.line('bone', hnd[0] + math.cos(a) * 4, hnd[1] + math.sin(a) * 4, ex, ey, 3)  # blade
    c.line('e_org' if not p2 else 'e_gold', hnd[0] + math.cos(a) * 6, hnd[1] + math.sin(a) * 6,
           hnd[0] + math.cos(a) * (sword_len - 3), hnd[1] + math.sin(a) * (sword_len - 3), 1)  # ember crack in blade
    if p2:
        c.line('e_org', hnd[0] + math.cos(a) * 8 - math.sin(a) * 2, hnd[1] + math.sin(a) * 8 + math.cos(a) * 2,
               ex - math.sin(a) * 2, ey + math.cos(a) * 2, 1)
    if slash_arc:
        r = sword_len + 2
        a0, a1 = slash_arc
        steps = 28
        for s in range(steps + 1):
            ang = math.radians(a0 + (a1 - a0) * s / steps)
            px_ = shoulder[0] + math.cos(ang) * r
            py_ = shoulder[1] + 2 + math.sin(ang) * r
            c.px('e_bone', px_, py_)
            c.px('e_bone', shoulder[0] + math.cos(ang) * (r - 1), shoulder[1] + 2 + math.sin(ang) * (r - 1))
            if s % 3 == 0:
                c.px('e_gold', shoulder[0] + math.cos(ang) * (r + 1), shoulder[1] + 2 + math.sin(ang) * (r + 1))
    # off hand + ember orb
    sh2 = (sx - 4, shY + 2)
    oh = (sh2[0] + off_hand[0], sh2[1] + off_hand[1])
    limb(c, armor, sh2, oh, 6, 6, -1, 3)
    c.rect('dark', oh[0] - 1, oh[1] - 1, 3, 3)
    if orb:
        c.ell('e_red', oh[0], oh[1] - orb - 1, orb + 1, orb + 1)
        c.ell('e_org', oh[0], oh[1] - orb - 1, orb, orb)
        c.ell('e_core', oh[0], oh[1] - orb - 1, max(1, orb - 2), max(1, orb - 2))
    if p2:
        # Consumed by fire: cracks down the legs and helm, embers lifting off the body.
        for k, (dx, dyy) in enumerate([(0, 3), (1, 5), (1, 7), (-3, 4), (-2, 6), (5, 4), (6, 6)]):
            c.px('e_org' if (k + t) % 2 else 'e_gold', cx + 1 + dx + (front[0] > 0), hipY + 3 + dyy)
        c.px('e_org', hxx - 2, hyy - 2)
        c.px('e_gold', hxx - 1, hyy - 1)
        c.px('e_org', hxx + 3, hyy - 3)
        for k in range(3):
            ph = (t * 2 + k * 3) % 8
            c.px('e_org' if k % 2 else 'e_gold', sx - 9 + k * 8, shY + 10 - ph * 2)
    if fire:
        fx0 = cx + 14
        for k, (dx, hgt) in enumerate(fire):
            fx = fx0 + dx
            h2 = hgt + ((t + k) % 2)
            c.poly('e_red', [(fx - 3, G), (fx + 3, G), (fx + 1, G - h2), (fx - 1, G - h2 - 1)])
            c.poly('e_org', [(fx - 2, G), (fx + 2, G), (fx + 1, G - h2 + 2), (fx, G - h2 + 1)])
            c.poly('e_gold', [(fx - 1, G), (fx + 1, G), (fx, G - (h2 * 2) // 3)])
    return c


def warden_frames(p2: bool):
    out = {}
    idle = []
    for i in range(4):
        idle.append(draw_warden(p2, dy=breathe(i, 4), head_dy=breathe(i, 4), cape=i % 2, t=i,
                                sword_hand=(7, 6), sword_ang=-70 - breathe(i, 4) * 4, off_hand=(-3, 11)))
    out['idle'] = idle
    walk = []
    for i in range(6):
        f, b, bob = walk_phase(i, 6, 4, 3)
        walk.append(draw_warden(p2, dy=bob, front=f, back=b, cape=i % 3, t=i, lean=1 if bob else 0,
                                sword_hand=(7, 6), sword_ang=-65, off_hand=(-4, 10)))
    out['walk'] = walk
    out['sword'] = [  # raise -> overhead -> slam -> follow-through -> hold -> recover
        draw_warden(p2, lean=-1, sword_hand=(4, -2), sword_ang=-110, t=0, off_hand=(-4, 9)),
        draw_warden(p2, lean=-3, sword_hand=(-1, -6), sword_ang=-150, t=1, off_hand=(-5, 7), hip_drop=0),
        draw_warden(p2, lean=3, sword_hand=(9, 3), sword_ang=-20, t=0, front=(4, 0), slash_arc=(-120, -20)),
        draw_warden(p2, lean=4, sword_hand=(10, 8), sword_ang=40, t=1, front=(5, 0), hip_drop=1, slash_arc=(-30, 50)),
        draw_warden(p2, lean=4, sword_hand=(9, 9), sword_ang=55, t=0, front=(5, 0), hip_drop=1),
        draw_warden(p2, lean=1, sword_hand=(8, 5), sword_ang=-30, t=1),
    ]
    out['ember'] = [  # crouch -> raise orb -> big orb -> slam -> geysers -> fade
        draw_warden(p2, lean=-1, hip_drop=2, sword_hand=(6, 8), sword_ang=-15, off_hand=(-2, 6), orb=0, t=0),
        draw_warden(p2, lean=-2, hip_drop=1, sword_hand=(6, 8), sword_ang=-15, off_hand=(-1, 0), orb=2, t=1),
        draw_warden(p2, lean=-2, hip_drop=0, sword_hand=(6, 8), sword_ang=-15, off_hand=(0, -4), orb=4, t=0),
        draw_warden(p2, lean=3, hip_drop=3, sword_hand=(6, 9), sword_ang=-10, off_hand=(8, 12), orb=2, t=1,
                    fire=[(0, 7)]),
        draw_warden(p2, lean=3, hip_drop=3, sword_hand=(6, 9), sword_ang=-10, off_hand=(8, 12), t=0,
                    fire=[(0, 12), (7, 9), (14, 6)]),
        draw_warden(p2, lean=2, hip_drop=2, sword_hand=(6, 9), sword_ang=-10, off_hand=(6, 11), t=1,
                    fire=[(0, 6), (7, 8), (14, 10), (21, 5)]),
    ]
    out['hurt'] = [
        draw_warden(p2, lean=-3, head_dx=-2, head_dy=-1, sword_hand=(5, 7), sword_ang=-40, off_hand=(-5, 8)),
        draw_warden(p2, lean=-2, head_dx=-1, sword_hand=(6, 7), sword_ang=-50, off_hand=(-4, 9), t=1),
    ]
    death = [
        draw_warden(p2, lean=-4, head_dx=-3, sword_hand=(4, 8), sword_ang=-20, off_hand=(-6, 6), t=0),
        draw_warden(p2, lean=-4, hip_drop=4, front=(4, 0), back=(-4, 0), sword_hand=(3, 11), sword_ang=10,
                    off_hand=(-6, 8), t=1, eyes_open=True),
        draw_warden(p2, lean=-5, hip_drop=8, front=(6, 0), back=(-2, 0), sword_hand=(2, 13), sword_ang=30,
                    off_hand=(-5, 9), t=0),
        draw_warden(p2, lean=-6, hip_drop=11, front=(7, 0), back=(0, 0), sword_hand=(0, 14), sword_ang=70,
                    off_hand=(-4, 10), t=1, eyes_open=False),
    ]
    out['death'] = death + warden_corpse(p2)
    return out


def warden_corpse(p2: bool):
    frames = []
    G = W_G
    for step in range(4):
        c = wcanvas()
        x0 = 4
        if step == 0:  # fallen backward, sword dropped
            c.poly('iron', [(x0 + 6, G - 14), (x0 + 14, G - 15), (x0 + 24, G - 5), (x0 + 18, G - 1), (x0 + 10, G - 6)])
            c.rect('bone', x0 + 2, G - 14, 7, 7)
            c.rect('iron', x0 + 1, G - 17, 9, 5)
            c.line('bronze', x0 + 1, G - 17, x0 - 1, G - 21, 2)
            c.line('bronze', x0 + 9, G - 17, x0 + 12, G - 21, 2)
            c.line('bone', x0 + 26, G - 3, x0 + 44, G - 1, 3)
            c.px('e_org', x0 + 14, G - 9)
            c.px('e_org', x0 + 16, G - 6)
        elif step == 1:
            c.rect('iron', x0 + 8, G - 6, 18, 6)
            c.rect('bronze', x0 + 8, G - 7, 18, 2)
            c.rect('bone', x0 + 2, G - 7, 7, 7)
            c.rect('iron', x0 + 1, G - 10, 9, 5)
            c.line('bronze', x0 + 1, G - 10, x0 - 1, G - 14, 2)
            c.rect('dark', x0 + 26, G - 4, 9, 4)
            c.line('bone', x0 + 14, G - 9, x0 + 38, G - 8, 3)
            for k, (px_, py_) in enumerate([(12, 4), (16, 3), (20, 5), (18, 1)]):
                c.px('e_org' if (k + step) % 2 else 'e_red', x0 + px_, G - py_)
        elif step == 2:  # armour collapsing into a heap
            c.poly('iron', [(x0 + 2, G), (x0 + 6, G - 5), (x0 + 16, G - 7), (x0 + 28, G - 5), (x0 + 34, G)])
            c.rect('bronze', x0 + 10, G - 8, 8, 3)
            c.rect('bone', x0 + 3, G - 6, 5, 5)
            c.line('bronze', x0 + 3, G - 7, x0 + 1, G - 10, 2)
            c.line('bone', x0 + 18, G - 7, x0 + 40, G - 4, 3)
            c.px('e_org', x0 + 14, G - 5)
            c.px('e_red', x0 + 22, G - 4)
        else:  # sand and ash settling: helm, sword, embers dying
            c.poly('sand', [(x0 + 2, G), (x0 + 8, G - 3), (x0 + 18, G - 4), (x0 + 30, G - 2), (x0 + 36, G)])
            c.poly('ash', [(x0 + 8, G), (x0 + 14, G - 5), (x0 + 24, G - 3), (x0 + 28, G)])
            c.rect('iron', x0 + 10, G - 7, 6, 4)
            c.line('bronze', x0 + 10, G - 7, x0 + 8, G - 10, 2)
            c.line('bone', x0 + 18, G - 4, x0 + 38, G - 3, 2)
            c.px('e_dsand', x0 + 13, G - 5)
            c.px('e_red', x0 + 22, G - 3)
        frames.append(c)
    return frames


# --------------------------------------------------------------------------- export


def export(name: str, anims: dict[str, list[Canvas]], prefix: str | None = None) -> None:
    for anim, frames in anims.items():
        img = sheet([f.render() for f in frames])
        path = OUT / name / f'{prefix or name}_{anim}.png'
        save(img, path)
        print(f'{path.relative_to(OUT.parent.parent.parent)}  {img.size}  {len(frames)} frames')


if __name__ == '__main__':
    for p2, prefix in ((False, 'warden'), (True, 'warden2')):
        a = warden_frames(p2)
        a['move'] = a.pop('walk')
        export('hollow_warden', a, prefix)
