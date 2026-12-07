"""World 2 finale art (original, chunky style):
  * Sayf al-Ahd: weapon icon frame (weapon_icons.png index 3 is added by props.py) and shrine_sayf.png
  * the Great Gate (props/great_gate.png, 64x112)
  * the Stone-Helm Champion in three helm states (enemies/champion{,2,3}/champion{,2,3}_<anim>.png, 64x56 frames)
  * three World 2 memories (props/memories.png now has 6 frames: sandal, palm-rope sling, scratched note)
Run: python scripts/art/valley_finale.py
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import valley_enemies as ve  # noqa: E402,F401
from pixlib import Canvas, save, sheet, stride_cycle, set_style, style  # noqa: E402
from valley_enemies import limb  # noqa: E402
import memories  # noqa: E402

set_style('chunky')  # world props; characters and weapons below switch to the knight look

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets'
BW, BH = 64, 56
BG = BH - 1
BCX = 26


# ============================================================================ the Great Gate
def great_gate() -> Canvas:
    c = Canvas(64, 112)
    c.rect('wood', 4, 4, 56, 108)
    for x in (4, 16, 28, 40, 52):  # plank seams
        c.rect('dark', x, 6, 1, 104)
    for y in (18, 50, 82):  # iron bands
        c.rect('iron', 2, y, 60, 7)
        c.rect('steel', 2, y, 60, 1)
        for x in (8, 20, 32, 44, 56):
            c.px('bronze', x, y + 3)
    c.rect('iron', 2, 0, 60, 6)  # top beam
    c.rect('steel', 2, 0, 60, 1)
    for y in (22, 86):  # hinge plates on the left
        c.rect('iron', 0, y - 4, 10, 12)
        c.ell('bronze', 5, y + 2, 2.5, 2.5)
    # the ember seal: a ring with a closed eye (the pact's lock), glowing
    c.ell('e_red', 34, 58, 11, 11)
    c.ell('dark', 34, 58, 8, 8)
    c.ell('e_org', 34, 58, 5, 5)
    c.rect('dark', 29, 58, 11, 2)
    c.px('e_core', 34, 58)
    for k in range(6):  # ember cracks running out of the seal
        a = k * math.pi / 3 + 0.4
        c.line('e_org', 34 + math.cos(a) * 11, 58 + math.sin(a) * 11, 34 + math.cos(a) * 20, 58 + math.sin(a) * 20, 1)
    return c


# ============================================================================ Sayf al-Ahd (shrine + icon helper)
def sayf_icon() -> Canvas:
    k = Canvas(16, 16)  # twin-tipped forked blade with ember grooves
    k.line('leather', 3, 14, 6, 11, 2)
    k.rect('bronze', 4, 10, 4, 2)
    k.line('bronze', 6, 10, 12, 4, 2)
    k.line('bronze', 8, 10, 14, 7, 1)
    k.px('e_org', 9, 8)
    k.px('e_org', 11, 6)
    k.px('e_core', 13, 5)
    return k


def shrine_sayf(full: bool) -> Canvas:
    c = Canvas(24, 32)
    c.rect('sand', 4, 22, 16, 9)
    c.rect('sand', 2, 29, 20, 3)
    c.rect('leather', 4, 22, 16, 1)
    c.px('e_org', 11, 26)
    c.px('e_org', 12, 26)
    if full:
        c.ell('e_red', 12, 12, 6, 6)
        c.ell('e_org', 12, 12, 3, 3)
        c.line('leather', 8, 20, 10, 17, 2)
        c.line('bronze', 10, 17, 17, 6, 2)
        c.line('bronze', 12, 17, 19, 10, 1)
        c.px('e_core', 15, 9)
        c.px('e_org', 17, 7)
    return c


# ============================================================================ the Stone-Helm Champion
def helm(c, hx, hy, phase, eyes, mouth):
    """phase 1: a whole stone helm; 2: ember cracks; 3: split, the face of a tired man shows."""
    if phase < 3:
        c.ell('stone', hx, hy - 1, 7, 7)
        c.rect('stone', hx - 7, hy - 1, 14, 8)
        c.rect('dark', hx - 1, hy, 9, 2)  # the eye slit
        c.px(eyes, hx + 1, hy)
        c.px(eyes, hx + 5, hy)
        c.rect('stone', hx + 4, hy - 3, 2, 8)  # nose ridge
        c.line('stone', hx - 6, hy - 6, hx - 11, hy - 11, 3)  # crest
        c.rect('bronze', hx - 6, hy + 5, 12, 2)
        if phase == 2:
            for (x0, y0, x1, y1) in ((hx - 2, hy - 7, hx, hy - 1), (hx, hy - 1, hx + 3, hy + 4), (hx - 5, hy - 2, hx - 2, hy + 3), (hx + 2, hy - 6, hx + 5, hy - 2)):
                c.line('e_org', x0, y0, x1, y1, 1)
            c.px('e_core', hx, hy - 3)
            c.px('e_core', hx + 3, hy + 1)
    else:
        # the face: ash-grey, heavy brow, ember eyes, a grim mouth; two halves of the helm hang away
        c.ell('ashskin', hx, hy, 5.5, 6)
        c.rect('ashskin', hx - 3, hy + 4, 8, 4)
        c.rect('dark', hx - 1, hy - 1, 3, 2)
        c.rect('dark', hx + 4, hy - 1, 3, 2)
        c.px('e_core', hx, hy - 1)
        c.px('e_core', hx + 5, hy - 1)
        c.rect('dark', hx - 1, hy - 3, 9, 1)
        c.px('ashskin', hx + 7, hy + 1)
        c.rect('dark', hx + 1, hy + 4, 5, 2 if mouth else 1)
        c.poly('stone', [(hx - 9, hy - 7), (hx - 4, hy - 9), (hx - 4, hy + 1), (hx - 9, hy + 3)])  # left half, hanging
        c.poly('stone', [(hx + 7, hy - 8), (hx + 12, hy - 5), (hx + 11, hy + 4), (hx + 8, hy - 2)])  # right half
        c.line('e_org', hx - 4, hy - 9, hx - 4, hy + 1, 1)
        c.line('e_org', hx + 7, hy - 8, hx + 8, hy - 2, 1)
        c.line('stone', hx - 5, hy - 8, hx - 10, hy - 12, 3)


def champ(phase=1, dy=0, lean=0, front=(3, 0), back=(-3, 0), arm=(8, 3), blade=-70.0, shield=(-3, 6), hip_drop=0, crouch=0,
          eyes='e_org', mouth=False, flare=False, bash=0, glow=0):
    c = Canvas(BW, BH)
    hipY = BG - 15 + hip_drop + crouch
    shY = hipY - 14 + dy
    sx = BCX + lean
    for ft, lx in ((back, BCX - 4), (front, BCX + 4)):
        foot = (lx + ft[0], BG - 1 - ft[1])
        limb(c, 'iron', (lx, hipY), foot, 8.5, 8.5, 1, 4)
        c.rect('boot', round(foot[0]) - 2, round(foot[1]) - 1, 8, 3)
    bs = (sx - 4, shY + 3)
    bh = (bs[0] + shield[0] + bash * 9, bs[1] + shield[1])
    limb(c, 'ashskin', bs, bh, 8, 8, -1, 4)
    c.poly('ashskin', [(sx - 9, shY), (sx + 8, shY - 1), (BCX + 8, hipY + 2), (BCX - 8, hipY + 2)])
    c.poly('iron', [(sx - 8, shY + 1), (sx + 7, shY), (sx + 6, shY + 10), (sx - 7, shY + 11)])
    c.poly('cloth', [(BCX - 6, shY + 9), (BCX + 6, shY + 9), (BCX + 7, hipY + 8), (BCX - 7, hipY + 8)])
    c.rect('bronze', sx - 6, shY + 4, 12, 2)
    for k in range(3):
        c.line('e_org', sx - 5 + k * 5, shY + 6, sx - 4 + k * 5, shY + 10, 1)
    if phase >= 2:
        c.line('e_org', sx - 6, shY + 2, sx + 5, shY + 9, 1)
        c.line('e_core', sx, shY + 5, sx + 2, shY + 8, 1)
    c.rect('leather', BCX - 9, hipY - 1, 19, 3)
    hx, hy = sx + 3, shY - 8
    helm(c, hx, hy, phase, eyes, mouth)
    if flare:
        c.px('e_core', hx + 1, hy + 1)
    # the heavy sword
    fs = (sx + 5, shY + 3)
    hand = (fs[0] + arm[0], fs[1] + arm[1])
    a = math.radians(blade)
    ex, ey = hand[0] + math.cos(a) * 28, hand[1] + math.sin(a) * 28
    nx, ny = -math.sin(a), math.cos(a)
    c.line('steel', hand[0], hand[1], ex, ey, 4)
    c.line('iron', hand[0] + math.cos(a) * 3, hand[1] + math.sin(a) * 3, ex, ey, 1)
    c.line('bronze', hand[0] + nx * 4, hand[1] + ny * 4, hand[0] - nx * 4, hand[1] - ny * 4, 2)  # crossguard
    c.px('e_org', ex, ey)
    if glow or phase >= 2:
        c.line('e_org', hand[0] + math.cos(a) * 6, hand[1] + math.sin(a) * 6, ex, ey, 1)
    limb(c, 'ashskin', fs, hand, 8, 8, -1, 4)
    c.ell('iron', fs[0], fs[1] - 1, 4, 3)
    # kite shield
    sxs, sys_ = bh[0] + 2 + bash * 4, bh[1]
    c.poly('bronze', [(sxs - 6, sys_ - 9), (sxs + 6, sys_ - 9), (sxs + 6, sys_ + 3), (sxs, sys_ + 11), (sxs - 6, sys_ + 3)])
    c.rect('iron', sxs - 1, sys_ - 8, 2, 16)
    c.px('e_org', sxs, sys_)
    return c


def lying(phase, step):
    c = Canvas(BW, BH)
    y = BG - 3
    c.rect('ashskin', BCX - 12, y - (8, 5, 3)[step], 28, (9, 6, 4)[step])
    c.ell('stone', BCX + 18, y - 2, 6, 5)
    c.line('steel', BCX - 24, y, BCX - 4, y + 1, 3)
    c.ell('bronze', BCX - 14, y - 4, 7, 3)
    return c


def champion_anims(phase):
    P = dict(phase=phase)
    a = {}
    a['idle'] = [champ(**P, dy=(0, 0, 1, 1)[i], lean=1, arm=(7, 4 + (0, 0, 1, 1)[i]), blade=-82) for i in range(4)]
    a['move'] = []
    for i in range(6):
        f, b, low = stride_cycle(i, 6, 3, 2, contact=0.6)
        a['move'].append(champ(**P, dy=low, lean=2, front=f, back=b, arm=(7, 5), blade=-78))
    a['windup'] = [champ(**P, lean=-2, crouch=2, arm=(-3, -6), blade=-150, flare=True, eyes='e_core', glow=1),
                   champ(**P, lean=-3, crouch=3, arm=(-4, -9), blade=-135, flare=True, eyes='e_core', mouth=True, glow=1),
                   champ(**P, lean=-3, crouch=3, arm=(-4, -9), blade=-135, flare=True, eyes='e_core', mouth=True, glow=1)]
    a['attack'] = [champ(**P, lean=7, crouch=2, front=(6, 0), back=(-4, 0), arm=(11, 2), blade=-20, mouth=True),
                   champ(**P, lean=9, crouch=3, dy=1, front=(8, 0), back=(-5, 0), arm=(13, 8), blade=45, mouth=True),
                   champ(**P, lean=5, crouch=1, arm=(10, 9), blade=60)]
    a['chargewind'] = [champ(**P, lean=-3, crouch=3, shield=(2, 5), arm=(6, 4), blade=-95, flare=True, eyes='e_core'),
                       champ(**P, lean=-4, crouch=4, shield=(4, 5), arm=(6, 4), blade=-95, flare=True, eyes='e_core', mouth=True)]
    a['charge'] = [champ(**P, lean=9, crouch=3, front=(7, 0), back=(-4, 0), shield=(6, 4), bash=1, arm=(6, 4), blade=-95, mouth=True),
                   champ(**P, lean=10, crouch=3, front=(-4, 0), back=(7, 0), shield=(6, 4), bash=1, arm=(6, 4), blade=-95, mouth=True)]
    a['slam'] = [champ(**P, lean=-1, arm=(-3, -8), blade=-145, flare=True, eyes='e_core', glow=1),
                 champ(**P, lean=6, crouch=3, arm=(10, 6), blade=70, mouth=True, glow=1),
                 champ(**P, lean=5, crouch=3, arm=(10, 10), blade=88, mouth=True, glow=1)]
    a['cast'] = [champ(**P, lean=-1, crouch=1, arm=(0, -8), blade=-100, flare=True, eyes='e_core', glow=1),
                 champ(**P, lean=0, crouch=0, arm=(2, -11), blade=-92, flare=True, eyes='e_core', mouth=True, glow=1),
                 champ(**P, lean=0, crouch=0, arm=(2, -11), blade=-92, flare=True, eyes='e_core', mouth=True, glow=1)]
    a['hurt'] = [champ(**P, lean=-3, arm=(3, 2), blade=-110, eyes='e_core'), champ(**P, lean=-2, arm=(5, 3), blade=-100)]
    a['death'] = [champ(**P, lean=-3, arm=(3, 6), blade=-120, eyes='e_core'), champ(**P, lean=-6, hip_drop=5, dy=2, arm=(4, 8), blade=-140, eyes='e_red'),
                  champ(**P, lean=-8, hip_drop=9, dy=5, arm=(6, 10), blade=-160, eyes='e_red'), lying(phase, 0), lying(phase, 1), lying(phase, 2)]
    return a


# ============================================================================ World 2 memories
S = 20


def sandal() -> Canvas:
    c = Canvas(S, S)
    c.poly('leather', [(3, 13), (16, 13), (17, 16), (3, 16)])  # the sole
    c.rect('sand', 4, 12, 11, 1)
    c.line('leather', 6, 12, 8, 6, 2)  # straps
    c.line('leather', 11, 12, 9, 6, 2)
    c.line('leather', 7, 8, 11, 8, 1)
    c.rect('dark', 9, 14, 6, 2)  # scorched toe
    c.px('e_org', 14, 14)
    c.px('e_core', 15, 15)
    c.px('e_org', 4, 15)
    return c


def sling() -> Canvas:
    c = Canvas(S, S)
    c.line('hay', 3, 4, 3, 13, 1)  # palm-rope cords
    c.line('hay', 12, 4, 12, 13, 1)
    c.line('hay', 3, 13, 7, 16, 1)
    c.line('hay', 12, 13, 8, 16, 1)
    c.rect('leather', 5, 12, 5, 5)  # the pouch
    c.rect('dark', 6, 13, 3, 2)
    c.ell('sand', 7, 12, 2, 2)  # a pebble
    c.line('hay', 3, 4, 8, 2, 1)
    c.line('hay', 12, 4, 8, 2, 1)
    c.px('e_org', 14, 3)
    return c


def note() -> Canvas:
    c = Canvas(S, S)
    c.rect('plaster', 2, 3, 16, 14)  # a mudbrick, scratched
    c.rect('sand', 2, 3, 16, 1)
    c.rect('dark', 2, 16, 16, 1)
    for x0, y0, x1, y1 in ((4, 7, 7, 7), (9, 7, 12, 7), (13, 7, 15, 7), (4, 10, 6, 10), (8, 10, 11, 10), (4, 13, 9, 13), (11, 13, 14, 13)):
        c.line('dark', x0, y0, x1, y1, 1)  # scratched lines of letters
    c.px('e_org', 15, 5)
    return c


if __name__ == '__main__':
    for ph, pre in ((1, 'champion'), (2, 'champion2'), (3, 'champion3')):
        for anim, frames in champion_anims(ph).items():
            with style('knight'):
                save(sheet([f.render() for f in frames]), OUT / 'enemies' / pre / f'{pre}_{anim}.png')
    save(great_gate().render(), OUT / 'props' / 'great_gate.png')
    for full, name in ((True, 0), (False, 1)):
        pass
    with style('knight'):
        save(sheet([shrine_sayf(True).render(), shrine_sayf(False).render()]), OUT / 'props' / 'shrine_sayf.png')
    save(sheet([memories.toy_horse().render(), memories.practice_spear().render(), memories.carving().render(),
                sandal().render(), sling().render(), note().render()]), OUT / 'props' / 'memories.png')
    save(sheet([champ(phase=p).render() for p in (1, 2, 3)] + [great_gate().render(), sayf_icon().render(), shrine_sayf(True).render(),
                                                                  sandal().render(), sling().render(), note().render()]),
         Path(__file__).resolve().parents[2] / 'docs' / 'styletest' / 'valley_finale.png')
    print('ok')
