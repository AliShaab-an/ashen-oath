"""Stage 2C: World 2, the Valley of Fortresses (docs/ART_STYLE.md, docs/ART_CONVERSION_PLAN.md).

The Pact's soldiers (Raider, Spear Guard, Wall Archer, Oil Pourer, Ember Hound, Siege Brute), the
Gatekeeper and the Stone-Helm Champion (three phases) as cutout parts; the valley decor sheet, the
ram, the Great Gate and the Shrine of the Oath; the valley backdrops (outdoor and indoor).
Terrain themes live in hd_world.py (THEMES).

Pact palette: grey-blue skin (a cursed pallor), gold helms with red crests, slate armour, brown hides;
foes have ember eyes and no whites.
"""
import math
import random

from hd_chars import BH, BW, C, EMBER, EMBER_DK, EMBER_HI, INK, OUT, capsule, curve, ell, line, part, rivet, shape, stitch, wrap3, wraps
from hd_world import SHEETS, W_IN, ln, s, sheet

C.update({
    'ash': ('#8E9CB8', '#66748F'),  # the Pact's pallor
    'slate2': ('#46506E', '#2E364E'),  # armour cloth
    'helm': ('#F0A838', '#C07418'),  # gold-orange helms
    'hide': ('#7A4E34', '#573523'),  # hoods and leather
    'hair': ('#D4562A', '#A03A1A'),  # the Raider's red mane
    'hound': ('#6A4434', '#4A2C22'),
    'steel': ('#9AA0B0', '#6E7488'),  # the Champion's helm
    'oil': ('#2A2A3E', '#1A1A2A'),
})
HOT = '#FF7A2A'


# ---------------------------------------------------------------------------- shared pieces
def legs(p, cloth, boot, trim=''):
    part(f'{p}_thigh', (-16, -14, 32, 48),
         shape(capsule(-9, -6, 9, 26, 9), cloth, 'M2,-8 H12 V30 H2 Z', curve('M-4,6 Q0,10 -3,16') + curve('M-2,18 Q2,21 -1,26') + trim))
    part(f'{p}_shin', (-16, -12, 44, 44),
         shape(capsule(-8, -4, 8, 20, 8), cloth, 'M2,-6 H12 V22 H2 Z', curve('M-4,4 Q-1,7 -3,11'))
         + shape('M-10,14 H6 Q14,14 18,22 Q20,26 18,26 H-10 Z', boot, 'M-12,22 H22 V30 H-12 Z', curve('M-4,14 L-2,20') + curve('M4,15 L6,20'))
         + shape(capsule(-10, 11, 9, 16, 2), 'leather', '', rivet(3, 13.5, 1.6), sw=7))


def arms(p, sleeve, skin='ash', gauntlet=None, claw=False):
    part(f'{p}_uarm', (-16, -12, 30, 46),
         shape(capsule(-7, -5, 7, 26, 7), sleeve, 'M2,-7 H10 V28 H2 Z', curve('M-3,8 Q0,11 -3,15')))
    hand = ''
    if claw:  # long, thin, hooked fingers
        hand = ''.join(shape(f'M{x},20 Q{x + 2},30 {x + dx},{38 + k}', skin, '', '', sw=6) for k, (x, dx) in enumerate(((-4, 6), (0, 8), (4, 6))))
        hand += shape('M-8,16 Q0,13 8,16 L9,26 Q0,29 -8,26 Z', skin, 'M2,18 H10 V30 H2 Z', '', sw=9)
    else:
        hand = shape('M-8,19 Q0,15 8,19 L10,29 Q0,33 -9,29 Z', gauntlet or skin, 'M2,21 H11 V34 H2 Z', '', sw=9)
    part(f'{p}_farm', (-16, -12, 34, 56),
         shape(capsule(-6, -4, 6, 22, 6), gauntlet or skin, 'M1.5,-6 H9 V24 H1.5 Z', curve('M-4,6 Q0,9 -4,12'))
         + hand)


def eyes(mode, x1=7, x2=17, y=-18, big=0):
    if mode == 'hurt':
        return line(x1 - 3, y, x1 + 3, y, EMBER_DK, 3) + line(x2 - 3, y, x2 + 3, y, EMBER_DK, 3)
    a = 3 + big
    return (f'<path d="{ell(x1, y, a, a)}" fill="{EMBER}" stroke="{INK}" stroke-width="2.4"/>'
            f'<path d="{ell(x2, y, a - 0.6, a)}" fill="{EMBER}" stroke="{INK}" stroke-width="2.4"/>'
            f'<path d="{ell(x1 + 0.6, y - 0.6, 1.2, 1.2)}" fill="{EMBER_HI}"/>')


def mouth(mode, x0=6, x1=19, y=-9, fangs=True):
    if mode == 'atk':
        return (f'<path d="M{x0},{y - 2} Q{(x0 + x1) / 2},{y - 4} {x1},{y - 2} L{x1 - 1},{y + 6} Q{(x0 + x1) / 2},{y + 9} {x0 + 1},{y + 5} Z" '
                f'fill="#3A1414" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
                + (''.join(f'<path d="M{x},{y - 1.5} l1.8,3.6 l1.8,-3.6 Z" fill="#EDE0C4"/>' for x in (x0 + 2, x0 + 6, x0 + 10)) if fangs else ''))
    if mode == 'hurt':
        return line(x0 + 2, y, x1 - 2, y - 1, INK, 3.5)
    return line(x0, y, x1, y - 1, INK, 3.2)


# ---------------------------------------------------------------------------- Pact Raider (agile, claws)
def raider():
    legs('pr', 'hide', 'leather')
    arms('pr', 'ash', claw=True)
    part('pr_torso', (-40, -66, 80, 92),
         shape('M-16,-44 Q0,-52 20,-44 Q26,-22 18,-4 L20,12 L12,6 L8,14 L0,6 L-8,14 L-12,6 L-20,12 L-16,-6 Q-24,-26 -16,-44 Z', 'hide', 'M8,-48 H28 V16 H8 Z',
               curve('M-6,-38 Q-2,-26 -6,-14') + curve('M6,-34 Q10,-24 6,-12') + stitch('M-14,-4 Q0,2 16,-4', '#B88A62'))
         + shape('M-14,-40 L-8,-44 L20,-8 L14,-4 Z', 'leather', '', stitch('M-10,-40 L16,-6', '#A8704A'), sw=7)
         + shape(capsule(-18, -4, 18, 6, 3), 'red', 'M-20,2 H20 V8 H-20 Z', stitch('M-16,-1 H16', '#E8A090'), sw=9)
         + shape('M-14,-46 Q2,-56 18,-46 Q14,-38 0,-38 Q-10,-38 -14,-46 Z', 'ash', 'M4,-56 H22 V-34 H4 Z', '', sw=10))

    def head(mode):
        hair = shape('M-18,-22 Q-34,-26 -40,-12 Q-28,-16 -22,-8 Q-34,-4 -36,6 Q-20,0 -14,-4 Q-10,-26 8,-34 Q22,-36 26,-22 Q14,-28 4,-24 Q-6,-20 -8,-8 Z',
                     'hair', 'M-40,-6 Q-10,0 20,-30 V8 H-40 Z', curve('M-28,-16 Q-18,-14 -10,-18') + curve('M-30,-2 Q-20,-2 -12,-8'), sw=10)
        face = shape('M-6,-8 Q-10,-26 6,-32 Q22,-34 26,-20 Q26,-8 16,-3 Q4,0 -6,-8 Z', 'ash', 'M-8,-10 Q10,-4 28,-12 V4 H-8 Z',
                     curve('M10,-28 L14,-24', C['ash'][1], 2.2))
        return hair + face + eyes(mode, 9, 19, -18) + mouth(mode, 8, 21, -8) + line(5, -25, 12, -22, INK, 4) + line(15, -22, 23, -25, INK, 4)
    for m in ('idle', 'atk', 'hurt'):
        part(f'pr_head_{m}', (-44, -50, 76, 56), head(m))


# ---------------------------------------------------------------------------- Spear Guard (long reach)
def spear_guard():
    legs('sg', 'slate2', 'leather')
    arms('sg', 'slate2', gauntlet='iron')
    part('sg_torso', (-40, -66, 82, 92),
         shape('M-14,2 H14 L16,22 L8,17 L0,24 L-8,17 L-16,22 Z', 'red', 'M-16,10 H18 V26 H-16 Z', curve('M-6,4 L-7,16') + curve('M5,4 L6,16'), sw=9)
         + shape('M-18,-46 Q0,-52 18,-46 L22,-8 L24,6 Q0,12 -24,6 L-22,-8 Z', 'iron', 'M8,-50 H28 V10 H8 Z',
                 curve('M-12,-40 Q-8,-28 -12,-16') + curve('M0,-44 L0,-6') + curve('M12,-40 Q14,-28 12,-16')
                 + ''.join(rivet(x, y, 1.8, 'bronze') for x, y in ((-12, -38), (12, -38), (-14, -10), (14, -10))))
         + shape(capsule(-24, -12, 24, -2, 3), 'leather', 'M-26,-6 H26 V2 H-26 Z', rivet(0, -7, 2.4, 'helm'), sw=9)
         + shape('M-20,-48 Q-30,-52 -26,-40 L-18,-44 Z M20,-48 Q30,-52 26,-40 L18,-44 Z', 'iron', '', '', sw=8))

    def head(mode):
        crest = shape('M-6,-46 Q-14,-60 0,-70 Q8,-62 4,-50 Z', 'red', 'M2,-72 H12 V-44 H2 Z', curve('M-4,-54 Q-6,-62 0,-66'), sw=9)
        helm = shape('M-16,-4 Q-22,-34 -2,-46 Q20,-50 28,-30 L26,-4 Q10,2 -16,-4 Z', 'helm', 'M-18,-12 Q8,-4 30,-14 V4 H-18 Z',
                     curve('M-8,-40 Q-14,-26 -12,-8') + curve('M6,-44 Q2,-28 4,-6') + curve('M-18,-8 H28', C['helm'][1], 2.6))
        slit = shape('M2,-26 H27 V-14 H2 Z', 'night', '', '', sw=7)
        cheek = shape('M2,-14 L20,-14 L18,-2 Q8,2 2,-4 Z', 'iron', '', '', sw=7)
        e = (line(8, -20, 14, -20, EMBER_DK, 3) + line(19, -20, 24, -20, EMBER_DK, 3)) if mode == 'hurt' else (
            f'<path d="{ell(10, -20, 2.8, 2.6 + (1 if mode == "atk" else 0))}" fill="{EMBER}"/><path d="{ell(20, -20, 2.4, 2.4 + (1 if mode == "atk" else 0))}" fill="{EMBER}"/>')
        return crest + helm + slit + e + cheek
    for m in ('idle', 'atk', 'hurt'):
        part(f'sg_head_{m}', (-30, -76, 62, 82), head(m))
    # the spear: ash shaft, a bronze leaf head, a red tassel; the grip is at (0,0), the point far forward
    part('sg_spear', (-64, -12, 292, 24),
         shape(capsule(-60, -3.5, 170, 3.5, 3.5), 'wood', 'M-62,0.5 H172 V6 H-62 Z', curve('M-30,-3.5 L-27,3.5') + curve('M-22,-3.5 L-19,3.5') + curve('M90,-3.5 L93,3.5'), sw=9)
         + shape('M164,-9 Q196,-10 226,0 Q196,10 164,9 L172,0 Z', 'bronze', 'M166,0 H230 V12 H166 Z', curve('M174,0 H214', '#FFF2C8', 2.4), sw=9)
         + shape('M150,-5 L162,-5 L160,12 L154,9 L150,14 Z', 'red', '', '', sw=6)
         + shape(capsule(158, -6, 166, 6, 2), 'bronze', '', '', sw=7))


# ---------------------------------------------------------------------------- Wall Archer (volleys from the parapet)
def wall_archer():
    legs('wa', 'hide', 'leather')
    arms('wa', 'hide', gauntlet='hide')
    part('wa_torso', (-40, -66, 82, 92),
         shape('M-14,-46 Q0,-52 16,-46 L24,-6 L30,16 L20,12 L14,22 L6,14 L0,24 L-8,14 L-14,22 L-20,12 L-26,18 L-20,-6 Z', 'hide', 'M8,-52 H34 V26 H8 Z',
               curve('M-6,-8 Q-9,6 -10,18') + curve('M8,-10 Q10,4 10,16') + curve('M-10,-40 Q-8,-30 -10,-20')
               + stitch('M-22,8 L-14,11 M20,10 L28,14', '#B88A62'))
         + shape('M-16,-44 L18,-8 L14,-4 L-18,-38 Z', 'leather', '', stitch('M-14,-42 L16,-7', '#A8704A'), sw=7)
         + shape(capsule(-18, -12, 22, -2, 3), 'red', 'M-20,-6 H24 V2 H-20 Z', stitch('M-16,-7 H18', '#E8A090'), sw=9)
         + shape('M-20,-48 L-34,-58 L-26,-62 L-14,-50 Z', 'leather', '', ''.join(line(x, -64, x + 3, -56, C['bone'][0], 3) for x in (-32, -28)), sw=8))  # quiver

    def head(mode):
        hood = shape('M-20,-6 Q-26,-30 -8,-46 Q12,-54 24,-38 Q30,-26 26,-10 Q18,0 -20,-6 Z', 'hide', 'M-28,-26 Q-16,-20 -10,-4 H-28 Z',
                     curve('M-12,-40 Q-18,-26 -14,-8') + curve('M2,-48 Q-4,-40 -4,-30'))
        face = shape('M4,-34 Q22,-36 23,-22 Q24,-10 14,-6 Q4,-6 2,-14 Q0,-26 4,-34 Z', 'ash', 'M2,-14 Q14,-10 26,-16 V0 H2 Z', '')
        return hood + face + eyes(mode, 11, 19, -23) + mouth(mode, 9, 18, -12, False) + line(5, -31, 14, -28, INK, 4)
    for m in ('idle', 'aim', 'hurt'):
        part(f'wa_head_{m}', (-34, -60, 66, 66), head(m if m != 'aim' else 'atk'))

    def bow(drawn):
        limb = 'M0,-6 Q16,-28 4,-50 L-2,-48 Q8,-28 -6,-6 Z'
        limb2 = 'M0,6 Q16,28 4,50 L-2,48 Q8,28 -6,6 Z'
        sx = -24 if drawn else -2
        st = f'<path d="M0,-49 L{sx},0 L0,49" stroke="#EDE0C4" stroke-width="2.5" fill="none"/>'
        out = (st + shape(limb, 'hound', 'M2,-54 H18 V-4 H2 Z', curve('M5,-20 Q8,-30 4,-40', INK, 2.2), sw=9)
               + shape(limb2, 'hound', 'M2,4 H18 V54 H2 Z', curve('M5,20 Q8,30 4,40', INK, 2.2), sw=9)
               + shape(capsule(-6, -8, 4, 8, 3), 'leather', '', curve('M-6,-3 L4,-1', INK, 2) + curve('M-6,3 L4,5', INK, 2), sw=8))
        if drawn:  # the nocked arrow
            out += (line(sx, 0, 70, 0, INK, 8, 'butt') + line(sx, 0, 70, 0, C['wood'][0], 3.5, 'butt')
                    + shape('M68,-6 L82,0 L68,6 Z', 'bone', '', '', sw=6) + shape(f'M{sx - 2},-6 L{sx + 8},0 L{sx - 2},6 L{sx + 2},0 Z', 'red', '', '', sw=5))
        return out
    part('wa_bow', (-34, -62, 56, 124), bow(False))
    part('wa_bow_drawn', (-34, -62, 118, 124), bow(True))

    def crossbow(bolt: bool = True) -> str:
        """A crossbow pointing +x: a wooden stock, iron prod (the bow arms) with a drawn string, a steel-tipped bolt."""
        prod = shape('M30,-27 Q50,0 30,27 L25,24 Q41,0 25,-24 Z', 'iron', 'M30,0 H52 V30 H30 Z', '', sw=7)
        stock = shape(capsule(-16, -5, 34, 5, 4), 'wood', 'M-18,1 H36 V7 H-18 Z', rivet(8, 0, 1.8, 'iron') + curve('M-8,-5 L-6,5', INK, 2), sw=8)
        string = line(28, -25, 28, 25, INK, 3.4) + line(28, -25, 28, 25, C['cream'][0], 1.4)
        shot = (line(2, 0, 44, 0, INK, 6.4, 'butt') + line(2, 0, 44, 0, C['wood'][1], 3, 'butt')
                + shape('M42,-6 L56,0 L42,6 Z', 'steel', '', '', sw=6)) if bolt else ''
        return prod + stock + shot + string
    part('wa_crossbow', (-34, -40, 100, 80), crossbow())
    # the wall turret: a stone bracket with a crossbow mounted on it; the pivot is the middle of its foot
    bracket = (shape('M-18,0 V-22 H14 V0 Z', 'stone', 'M2,-22 H14 V0 H2 Z', curve('M-14,-12 H10', INK, 2) + curve('M-4,-22 V-12', INK, 2), sw=8)
               + shape(capsule(-6, -30, 8, -22, 3), 'iron', '', rivet(1, -26, 1.6, 'steel'), sw=7))
    part('wa_turret', (-30, -64, 100, 70), bracket + f'<g transform="translate(2,-34)">{crossbow()}</g>')


# ---------------------------------------------------------------------------- Oil Pourer (cauldron)
def oil_pourer():
    legs('op', 'hide', 'leather')
    arms('op', 'ash', gauntlet='leather')
    part('op_torso', (-40, -66, 82, 92),
         shape('M-16,-46 Q0,-52 18,-46 L22,-8 L24,10 Q0,16 -24,10 L-22,-8 Z', 'ash', 'M8,-50 H28 V12 H8 Z', curve('M-8,-40 Q-4,-30 -8,-20'))
         + shape('M-14,-42 H14 L20,-6 L22,22 L14,18 L8,26 L0,19 L-8,26 L-14,18 L-22,22 L-20,-6 Z', 'hide', 'M8,-44 H26 V28 H8 Z',
                 curve('M-6,-30 L-7,10') + curve('M6,-30 L7,10') + stitch('M-18,-6 H18', '#B88A62')
                 + shape('M-8,-20 H10 V-6 H-8 Z', 'leather', '', stitch('M-6,-18 H8 V-8 H-6 Z', '#A8704A'), sw=5))
         + shape(capsule(-20, -12, 22, -2, 3), 'leather', 'M-22,-6 H24 V2 H-22 Z', rivet(1, -7, 2.4), sw=9)
         + shape('M-12,-48 Q2,-58 16,-48 Q14,-40 2,-40 Q-8,-40 -12,-48 Z', 'hide', 'M4,-58 H20 V-36 H4 Z', '', sw=10))

    def head(mode):
        cap = shape('M-18,-12 Q-22,-38 0,-46 Q24,-46 28,-24 Q22,-26 14,-26 Q0,-30 -10,-24 Q-14,-18 -14,-10 Z', 'hide', 'M-22,-14 Q6,-8 30,-22 V-6 H-22 Z',
                    curve('M-8,-40 Q-12,-30 -10,-18') + stitch('M-14,-26 Q4,-34 26,-26', '#B88A62'))
        face = shape('M-6,-10 Q-8,-28 6,-30 Q22,-30 25,-18 Q26,-6 16,-2 Q4,0 -6,-10 Z', 'ash', 'M-6,-12 Q12,-6 28,-14 V4 H-6 Z', '')
        goggles = (shape(capsule(2, -26, 25, -16, 4), 'leather', '', '', sw=7))
        return cap + face + goggles + eyes(mode, 9, 19, -21, 0) + mouth(mode, 8, 20, -8, False)
    for m in ('idle', 'atk', 'hurt'):
        part(f'op_head_{m}', (-30, -56, 64, 62), head(m))
    # the cauldron: dark iron, a rim of oil, two handles; the lip is on the right (+x)
    part('op_pot', (-40, -44, 92, 86),
         shape('M-34,-6 Q-38,26 -6,34 Q30,34 38,-4 Q36,-14 24,-14 L-24,-14 Q-34,-14 -34,-6 Z', 'oil', 'M-40,12 Q0,22 42,8 V40 H-40 Z',
               curve('M-24,-2 Q-22,12 -14,22', '#4A4A68', 2.8) + ''.join(rivet(x, 0, 2, 'iron') for x in (-22, 0, 22)))
         + shape(capsule(-30, -20, 34, -8, 5), 'iron', 'M-32,-12 H36 V-6 H-32 Z', curve('M-16,-16 H-6', '#8A8C96', 2.4), sw=9)
         + shape(ell(2, -14, 30, 5), '#4A3A22', '', f'<path d="{ell(-6, -14.5, 10, 1.8)}" fill="#8A6A32"/>', sw=0)
         + shape('M30,-16 Q42,-14 44,-6 Q40,-12 28,-8 Z', 'iron', '', '', sw=7)
         + shape(capsule(-40, -6, -30, 6, 3), 'iron', '', '', sw=7))
    # the stream of burning oil poured from the lip (hangs straight down in world space: the rig rotates it back)
    part('op_stream', (-12, -4, 24, 180),
         shape('M-4,0 Q-6,60 -3,140 Q0,160 4,140 Q6,60 4,0 Z', '#2A2A3E', '', curve('M-1,8 Q-2,60 0,120', '#6A4A2A', 2.4), sw=9)
         + shape('M-6,150 Q0,176 6,150 Q2,142 0,134 Q-2,142 -6,150 Z', 'flame', '', f'<path d="M-2,150 Q0,160 2,150 Q0,146 -2,150 Z" fill="{EMBER_HI}"/>', sw=7))


# ---------------------------------------------------------------------------- Ember Hound (quadruped)
def ember_hound():
    part('eh_body', (-62, -34, 126, 66),
         shape('M-50,-4 Q-46,-26 -12,-26 Q28,-32 50,-14 Q56,-2 48,12 Q32,20 -10,18 Q-46,22 -52,2 Z', 'hound', 'M-58,6 Q0,18 58,4 V30 H-58 Z',
               ''.join(curve(f'M{x},-14 Q{x + 6},-4 {x + 1},8', HOT, 2.8) for x in (-30, -12, 8, 28)) + curve('M-40,-10 Q-34,-2 -38,6', HOT, 2.2))
         + shape('M-40,-24 L-34,-40 L-28,-26 L-20,-44 L-12,-28 L-4,-44 L4,-28 L12,-40 L16,-26 L26,-34 L28,-20 Z', 'night', 'M-44,-30 H34 V-18 H-44 Z', '', sw=9)  # a mane of spines
         + shape(capsule(32, -18, 44, 12, 4), 'leather', '', rivet(38, -2, 1.8), sw=7))

    def head(mode):
        ears = shape('M-6,-28 L-2,-52 L8,-30 Z M8,-30 L18,-50 L22,-26 Z', 'hound', 'M12,-52 H26 V-24 H12 Z', curve('M0,-34 L1,-46', HOT, 2.4), sw=9)
        skull = shape('M-12,-10 Q-14,-30 4,-32 Q18,-32 26,-24 L44,-20 Q50,-16 46,-10 L28,-6 Q8,0 -12,-10 Z', 'hound', 'M-16,-14 Q10,-6 50,-14 V4 H-16 Z',
                      curve('M26,-24 L30,-14', INK, 2.4) + curve('M2,-26 Q4,-20 2,-14', HOT, 2.2))
        jaw = ''
        if mode == 'atk':
            jaw = (f'<path d="M20,-9 L46,-6 Q44,6 34,8 L20,2 Z" fill="#3A1414" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
                   + ''.join(f'<path d="M{x},-8 l2.2,5 l2.2,-5 Z" fill="#EDE0C4"/>' for x in (26, 34, 42))
                   + f'<path d="M30,0 Q38,4 44,0 Q40,8 34,6 Z" fill="{EMBER}"/>')
        nose = f'<path d="{ell(46, -16, 3.4, 3)}" fill="{INK}"/>'
        e = line(8, -22, 16, -20, INK, 3.5) if mode == 'hurt' else f'<path d="M8,-26 L18,-22 L8,-19 Z" fill="{EMBER}" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>'
        return ears + jaw + skull + nose + e
    for m in ('idle', 'atk', 'hurt'):
        part(f'eh_head_{m}', (-20, -58, 76, 70), head(m))
    part('eh_tail', (-50, -14, 56, 34),
         shape('M0,-5 Q-24,-12 -44,2 Q-34,2 -42,12 Q-16,6 0,5 Z', 'hound', 'M-46,6 H4 V18 H-46 Z', curve('M-34,2 Q-24,0 -14,2', HOT, 2.6), sw=9))
    part('eh_thigh', (-16, -12, 32, 40), shape(capsule(-8, -5, 8, 22, 7), 'hound', 'M1.5,-7 H12 V24 H1.5 Z', curve('M-3,6 Q1,9 -2,14', HOT, 2.2)))
    part('eh_shin', (-14, -10, 36, 38),
         shape(capsule(-6, -3, 6, 18, 5), 'hound', 'M1,-5 H10 V20 H1 Z', '') + shape('M-7,14 H7 Q14,14 15,21 H-7 Z', 'hound', 'M-9,19 H18 V24 H-9 Z', curve('M3,16 L4,21', INK, 2), sw=8)
         + ''.join(f'<path d="M{x},18 l1.6,5 l1.6,-5 Z" fill="#EDE0C4" stroke="{INK}" stroke-width="1"/>' for x in (6, 10)))


# ---------------------------------------------------------------------------- Siege Brute (horned, tablet armour, club)
def siege_brute():
    legs('sb', 'slate2', 'iron')
    arms('sb', 'ash', gauntlet='iron')
    part('sb_torso', (-48, -70, 98, 100),
         shape('M-18,2 H18 L22,26 L12,20 L0,28 L-12,20 L-22,26 Z', 'hide', 'M-22,10 H24 V30 H-22 Z', curve('M-8,6 L-9,20') + curve('M7,6 L8,20'), sw=9)
         + shape('M-14,-40 Q0,-50 18,-40 L28,-30 Q34,-14 24,10 Q0,18 -26,10 Q-32,-14 -26,-30 Z', 'ash', 'M12,-44 H36 V14 H12 Z', curve('M-16,-30 Q-18,-14 -14,0'), sw=11)
         + shape('M-20,-38 H18 V0 H-20 Z', 'slate2', 'M8,-40 H22 V2 H8 Z',  # the tablet breastplate with its glyph
                 f'<path d="M-12,-30 H10 M-12,-18 H10 M-12,-6 H10 M-1,-30 V-6" stroke="{HOT}" stroke-width="3" fill="none" stroke-linecap="round"/>'
                 + ''.join(rivet(x, y, 1.8, 'iron') for x, y in ((-17, -35), (15, -35), (-17, -3), (15, -3))), sw=9)
         + shape(capsule(-24, -6, 26, 6, 3), 'leather', 'M-26,0 H28 V8 H-26 Z', rivet(1, 0, 2.6, 'helm'), sw=9)
         + shape('M-30,-42 Q-44,-54 -30,-64 Q-22,-52 -18,-44 Z', 'iron', 'M-34,-52 H-22 V-42 H-34 Z', '', sw=9)  # pauldrons
         + shape('M16,-42 Q30,-52 34,-62 Q38,-48 26,-38 Z', 'iron', '', '', sw=9))

    def head(mode):
        horn = shape('M-12,-38 Q-30,-46 -34,-70 Q-20,-62 -8,-46 Z M16,-40 Q34,-46 36,-70 Q22,-62 12,-48 Z', 'bone', 'M-34,-56 H-20 V-40 H-34 Z M24,-60 H38 V-44 H24 Z', '', sw=9)
        helm = shape('M-18,-2 Q-24,-34 -2,-46 Q20,-48 28,-30 L28,-2 Q8,4 -18,-2 Z', 'iron', 'M-20,-10 Q8,-2 30,-12 V6 H-20 Z',
                     curve('M-8,-40 Q-14,-26 -12,-6') + curve('M6,-42 Q2,-26 4,-4') + curve('M-18,-10 H28', C['iron'][1], 2.6))
        face = shape('M0,-26 H28 V-6 Q16,2 4,-4 Z', 'ash', 'M0,-12 Q14,-8 28,-14 V0 H0 Z', '')
        e = eyes(mode, 11, 21, -19)
        return horn + helm + face + e + mouth(mode, 8, 24, -9) + line(5, -27, 14, -24, INK, 4.5) + line(16, -24, 27, -27, INK, 4.5)
    for m in ('idle', 'atk', 'hurt'):
        part(f'sb_head_{m}', (-40, -76, 80, 84), head(m))
    # the club: a wrapped beam studded with iron spikes; grip at the origin
    part('sb_club', (-30, -24, 220, 48),
         shape(capsule(-26, -6, 150, 6, 5), 'wood', 'M-28,1 H152 V9 H-28 Z', ''.join(curve(f'M{x},-6 L{x + 4},6', INK, 2.4) for x in (-16, -8, 0, 8)), sw=10)
         + shape(capsule(80, -18, 188, 18, 8), 'wood', 'M82,6 H190 V22 H82 Z', curve('M100,-12 L106,12') + curve('M130,-14 L136,14'), sw=11)
         + ''.join(shape(f'M{x - 5},-17 L{x},-30 L{x + 5},-17 Z', 'iron', 'M0,0', '', sw=6) for x in (96, 122, 148, 174))
         + ''.join(shape(f'M{x - 5},17 L{x},30 L{x + 5},17 Z', 'iron', '', '', sw=6) for x in (108, 134, 160))
         + shape(capsule(76, -20, 86, 20, 3), 'iron', '', '', sw=8) + shape(capsule(150, -20, 160, 20, 3), 'iron', '', '', sw=8))


# ---------------------------------------------------------------------------- Gatekeeper (halberd and a great shield)
def gatekeeper():
    legs('gk', 'slate2', 'iron')
    arms('gk', 'slate2', gauntlet='iron')
    part('gk_torso', (-48, -70, 98, 100),
         shape('M-18,0 H18 L22,28 L12,22 L0,30 L-12,22 L-22,28 Z', 'red', 'M-22,10 H24 V32 H-22 Z', curve('M-8,6 L-9,22') + curve('M7,6 L8,22') + curve('M-18,0 H20', C['red'][1], 2.6), sw=9)
         + shape('M-14,-42 Q0,-50 18,-42 L28,-30 Q34,-14 24,8 Q0,16 -26,8 Q-32,-14 -26,-30 Z', 'iron', 'M12,-46 H36 V12 H12 Z',
                 curve('M-10,-34 Q-12,-18 -8,-4') + curve('M2,-40 L2,2') + ''.join(rivet(x, y, 1.8, 'helm') for x, y in ((-16, -34), (18, -34), (-18, 0), (20, 0))), sw=11)
         + shape(capsule(-24, -8, 26, 4, 3), 'leather', 'M-26,-2 H28 V6 H-26 Z', rivet(1, -2, 2.8, 'helm'), sw=9)
         + shape('M-30,-40 Q-44,-52 -30,-62 Q-22,-50 -18,-42 Z', 'helm', 'M-34,-50 H-22 V-40 H-34 Z', '', sw=9)
         + shape('M16,-42 Q30,-52 34,-62 Q38,-48 26,-38 Z', 'helm', '', '', sw=9))

    def head(mode):
        crest = shape('M-8,-48 Q-18,-66 2,-78 Q12,-68 6,-52 Z', 'red', 'M4,-80 H16 V-46 H4 Z', curve('M-6,-56 Q-8,-68 0,-72'), sw=9)
        helm = shape('M-18,-2 Q-24,-34 -2,-48 Q22,-52 30,-30 L28,-2 Q8,4 -18,-2 Z', 'helm', 'M-20,-10 Q8,-2 32,-12 V6 H-20 Z',
                     curve('M-8,-42 Q-14,-28 -12,-6') + curve('M6,-46 Q2,-28 4,-4') + curve('M-18,-8 H30', C['helm'][1], 2.6))
        slit = shape('M2,-28 H29 V-14 H2 Z', 'night', '', '', sw=7)
        cheek = shape('M2,-14 L22,-14 L20,-2 Q10,3 2,-4 Z', 'iron', '', '', sw=7)
        e = (line(9, -21, 15, -21, EMBER_DK, 3) + line(20, -21, 26, -21, EMBER_DK, 3)) if mode == 'hurt' else (
            f'<path d="{ell(11, -21, 3, 2.8 + (1 if mode == "atk" else 0))}" fill="{EMBER}"/><path d="{ell(22, -21, 2.6, 2.6 + (1 if mode == "atk" else 0))}" fill="{EMBER}"/>')
        return crest + helm + slit + e + cheek
    for m in ('idle', 'atk', 'hurt'):
        part(f'gk_head_{m}', (-30, -84, 66, 90), head(m))
    # a great round shield with an ember ring (worn on the back arm, held out front when he bashes)
    part('gk_shield', (-34, -50, 70, 100),
         shape(capsule(-26, -46, 26, 46, 24), 'helm', 'M10,-50 H30 V50 H10 Z', curve('M-6,-38 L-6,38') + curve('M-14,-34 Q-16,0 -14,34')
               + f'<path d="{ell(0, 0, 16, 26)}" fill="none" stroke="{HOT}" stroke-width="4"/>'
               + f'<path d="{ell(0, 0, 8, 14)}" fill="{C["red"][0]}" stroke="{INK}" stroke-width="3"/>'
               + ''.join(rivet(0, y, 2, 'iron') for y in (-38, 38)), sw=12))
    # the halberd: a long shaft, an axe blade and a spike
    part('gk_halberd', (-70, -44, 300, 90),
         shape(capsule(-66, -4, 210, 4, 4), 'wood', 'M-68,1 H212 V8 H-68 Z', curve('M-20,-4 L-17,4') + curve('M-10,-4 L-7,4'), sw=10)
         + shape('M168,-4 Q180,-40 218,-40 Q232,-30 224,-12 Q206,-6 192,-4 Z', 'iron', 'M172,-12 H232 V0 H172 Z', curve('M186,-12 Q204,-30 218,-30', '#C8CAD4', 2.6), sw=11)
         + shape('M208,-4 L240,0 L208,4 Z', 'iron', '', '', sw=7)
         + shape(capsule(160, -8, 172, 8, 3), 'helm', '', '', sw=8)
         + shape('M150,-5 L162,-5 L160,16 L154,12 L150,18 Z', 'red', '', '', sw=6))


# ---------------------------------------------------------------------------- Stone-Helm Champion (3 phases)
def champion():
    legs('ch', 'slate2', 'iron')
    arms('ch', 'slate2', gauntlet='steel')
    part('ch_torso', (-48, -70, 98, 100),
         shape('M-18,0 H18 L22,28 L12,22 L0,30 L-12,22 L-22,28 Z', 'red', 'M-22,10 H24 V32 H-22 Z', curve('M-8,6 L-9,22') + curve('M7,6 L8,22'), sw=9)
         + shape('M-14,-42 Q0,-50 18,-42 L28,-30 Q34,-14 24,8 Q0,16 -26,8 Q-32,-14 -26,-30 Z', 'steel', 'M12,-46 H36 V12 H12 Z',
                 curve('M-10,-34 Q-12,-18 -8,-4') + curve('M2,-40 L2,2') + f'<path d="M-14,-24 L-2,-10 M6,-30 L14,-14" stroke="{HOT}" stroke-width="2.8" fill="none" stroke-linecap="round" opacity="0.9"/>', sw=11)
         + shape(capsule(-24, -8, 26, 4, 3), 'leather', 'M-26,-2 H28 V6 H-26 Z', rivet(1, -2, 2.8, 'steel'), sw=9)
         + shape('M-30,-40 Q-44,-52 -30,-62 Q-22,-50 -18,-42 Z', 'steel', '', '', sw=9)
         + shape('M16,-42 Q30,-52 34,-62 Q38,-48 26,-38 Z', 'steel', '', '', sw=9))

    def head(phase, mode):
        """phase 1: the helm whole, a single horn; 2: cracked, embers in the cracks; 3: split open, the pallid face and an ember eye show."""
        horn = ('' if phase == 3 else shape('M-10,-40 Q-28,-48 -30,-72 Q-18,-64 -6,-46 Z', 'bone', 'M-30,-58 H-18 V-42 H-30 Z', '', sw=9))
        if phase == 3:
            horn = shape('M-10,-40 Q-22,-44 -24,-56 Q-14,-52 -6,-46 Z', 'bone', '', '', sw=8)  # snapped
        helm = shape('M-18,-2 Q-24,-34 -2,-48 Q22,-52 30,-30 L28,-2 Q8,4 -18,-2 Z', 'steel', 'M-20,-10 Q8,-2 32,-12 V6 H-20 Z',
                     curve('M-8,-42 Q-14,-28 -12,-6') + curve('M6,-46 Q2,-28 4,-4') + curve('M-18,-8 H30', C['steel'][1], 2.6))
        face = ''
        if phase == 3:  # the right half of the helm has fallen away
            helm = shape('M-18,-2 Q-24,-34 -2,-48 Q10,-50 14,-44 L8,-34 L14,-24 L6,-12 L12,-2 Q0,2 -18,-2 Z', 'steel', 'M-20,-10 Q0,-2 14,-8 V6 H-20 Z',
                         curve('M-8,-42 Q-14,-28 -12,-6'))
            face = shape('M8,-34 Q22,-36 30,-26 Q32,-10 22,-2 Q12,0 6,-6 Z', 'ash', 'M6,-12 Q18,-6 32,-14 V2 H6 Z', '', sw=8)
        slit = '' if phase == 3 else shape('M2,-28 H29 V-14 H2 Z', 'night', '', '', sw=7)
        cracks = ''
        if phase >= 2:
            cracks = ''.join(curve(d, HOT, 3) for d in ('M-6,-44 L-2,-32 L-8,-22 L-4,-10', 'M12,-48 L14,-36 L8,-28', 'M24,-34 L20,-24 L26,-14'))
        a = 1 if mode == 'atk' else 0
        if mode == 'hurt':
            e = line(9, -21, 15, -21, EMBER_DK, 3) + line(20, -21, 26, -21, EMBER_DK, 3)
        elif phase == 3:
            e = f'<path d="{ell(19, -22, 4 + a, 4 + a)}" fill="{EMBER}" stroke="{INK}" stroke-width="2.6"/><path d="{ell(19.8, -22.6, 1.6, 1.6)}" fill="{EMBER_HI}"/>' + line(10, -26, 28, -24, INK, 4)
        else:
            e = f'<path d="{ell(11, -21, 3, 2.8 + a)}" fill="{EMBER}"/><path d="{ell(22, -21, 2.6, 2.6 + a)}" fill="{EMBER}"/>'
        cheek = shape('M2,-14 L22,-14 L20,-2 Q10,3 2,-4 Z', 'steel', '', '', sw=7) if phase < 3 else ''
        m = ''
        if phase == 3:
            m = mouth(mode, 12, 26, -8) if mode != 'idle' else line(12, -8, 25, -9, INK, 3.2)
        return horn + helm + face + slit + cracks + e + cheek + m
    for ph in (1, 2, 3):
        for m in ('idle', 'atk', 'hurt'):
            part(f'ch_head{ph}_{m}', (-34, -78, 70, 84), head(ph, m))
    # the tower shield (cracked and burning in the later phases) and the sword
    def shield(cracked):
        d = capsule(-24, -44, 24, 44, 12)
        det = curve('M-8,-34 L-8,34') + curve('M-16,-30 Q-18,0 -16,30') + f'<path d="{ell(0, 0, 14, 22)}" fill="none" stroke="{HOT}" stroke-width="4"/>'
        if cracked:
            det += ''.join(curve(c_, HOT, 3.2) for c_ in ('M-12,-40 L-4,-24 L-14,-12 L-6,2', 'M10,-38 L6,-22 L14,-8', 'M-2,10 L8,22 L2,38'))
        return shape(d, 'helm', 'M10,-48 H30 V48 H10 Z', det + ''.join(rivet(0, y, 2, 'iron') for y in (-36, 36)), sw=12)
    part('ch_shield', (-32, -50, 66, 100), shield(False))
    part('ch_shield_cracked', (-32, -50, 66, 100), shield(True))
    part('ch_sword', (-30, -22, 182, 44),
         shape(capsule(-26, -4, 12, 4, 3.5), 'leather', 'M-28,1 H14 V7 H-28 Z', curve('M-18,-4 L-15,4') + curve('M-8,-4 L-5,4') + rivet(-28, 0, 3, 'steel'), sw=9)
         + shape('M10,-5 L120,-7 Q146,0 150,0 Q146,0 120,7 L10,5 Z', 'steel', 'M10,0.5 L146,0.5 L120,7 L10,5 Z',
                 curve('M18,-1 H110', '#D8DCE8', 2.4) + curve('M40,3 H110', C['steel'][1], 2.2), sw=9)
         + shape(capsule(8, -17, 18, 17, 3), 'iron', '', '', sw=8))
    part('ch_sword_ember', (-30, -22, 182, 44),
         shape(capsule(-26, -4, 12, 4, 3.5), 'leather', 'M-28,1 H14 V7 H-28 Z', curve('M-18,-4 L-15,4') + curve('M-8,-4 L-5,4') + rivet(-28, 0, 3, 'steel'), sw=9)
         + shape('M10,-5 L120,-7 Q146,0 150,0 Q146,0 120,7 L10,5 Z', 'steel', 'M10,0.5 L146,0.5 L120,7 L10,5 Z',
                 curve('M18,-1 H110', '#D8DCE8', 2.4) + curve('M30,0 L56,-2 L80,1 L110,-2 L136,1', HOT, 3), sw=9)
         + shape(capsule(8, -17, 18, 17, 3), 'iron', '', '', sw=8))


# ---------------------------------------------------------------------------- props: ram, Great Gate, Shrine of the Oath
def ram(i):
    """The battering ram (80 x 44, frame 1 = pulled back): a roofed cart, a log with an iron head. Origin: feet (bottom centre)."""
    back = 4 if i == 1 else 0
    wheel = lambda cx: (s(f'M{cx - 7},44 A7,7 0 1 1 {cx + 7},44 Z', 'wood', '', '', sw=2.4)
                        + f'<circle cx="{cx}" cy="37" r="7" fill="{C["wood"][0]}" stroke="{INK}" stroke-width="2.6"/><circle cx="{cx}" cy="37" r="2.4" fill="{C["iron"][0]}" stroke="{INK}" stroke-width="1.2"/>'
                        + ''.join(ln([(cx, 37), (cx + math.cos(a) * 6.4, 37 + math.sin(a) * 6.4)], C['wood'][1], 0.9) for a in [k * math.pi / 3 for k in range(6)]))
    log = (s(capsule(14 - back, 25, 74 - back, 33, 4), 'wood', f'M12,31 H76 V36 H12 Z', ''.join(ln([(x, 25), (x + 2, 33)], INK, 0.9) for x in (24, 34, 44, 54)), sw=2.6)
           + s(f'M70,22 H80 Q81,29 80,36 H70 Z', 'iron', 'M76,20 H82 V38 H76 Z', ''.join(rivet(75, y, 0.9, 'bronze') for y in (26, 32)), sw=2.6))
    roof = s('M8,10 L40,0 L72,10 L68,16 L12,16 Z', 'wood', 'M40,0 L74,10 L68,16 L40,10 Z', ln([(16, 12), (40, 4), (64, 12)], C['wood'][1], 0.9)
            + ''.join(ln([(x, 8), (x - 2, 16)], INK, 0.8) for x in (22, 32, 46, 58)), sw=2.6)
    frame = s('M12,16 H16 V37 H12 Z M64,16 H68 V37 H64 Z', 'wood', '', '', sw=2.2)
    chains = ''.join(ln([(x, 16), (x - back, 26)], C['iron'][0], 1.4) for x in (28, 54))
    return frame + chains + log + roof + wheel(22) + wheel(58)


def great_gate(_):
    """The Great Gate (64 x 112): iron-banded planks with an ember sun seal; a heavy lintel. Origin: bottom centre."""
    planks = ''.join(s(f'M{x},6 H{x + 9.6} V112 H{x} Z', 'wood', f'M{x + 6},6 H{x + 10} V112 H{x + 6} Z', ln([(x + 3, 30), (x + 4, 60)], C['wood'][1], 0.8) + ln([(x + 5, 80), (x + 4, 100)], C['wood'][1], 0.8), sw=2) for x in (8, 17.6, 27.2, 36.8, 46.4))
    bands = ''.join(s(f'M4,{y} H60 V{y + 8} H4 Z', 'slate', f'M4,{y + 5} H60 V{y + 8} H4 Z', ''.join(rivet(x, y + 4, 1.1, 'iron') for x in (10, 22, 34, 46, 56)), sw=2.4) for y in (22, 52, 90))
    seal = (f'<circle cx="32" cy="56" r="15" fill="{EMBER}" opacity="0.25"/>'
            + ''.join(ln([(32 + math.cos(a) * 12, 56 + math.sin(a) * 12), (32 + math.cos(a) * 19, 56 + math.sin(a) * 19)], EMBER, 1.6) for a in [k * math.pi / 6 for k in range(12)])
            + f'<circle cx="32" cy="56" r="11" fill="{C["red"][0]}" stroke="{INK}" stroke-width="2.6"/><circle cx="32" cy="56" r="6.4" fill="{C["slate"][1]}" stroke="{INK}" stroke-width="1.6"/>'
            + f'<path d="M26,56 H38" stroke="{EMBER}" stroke-width="2.4" stroke-linecap="round"/>')
    lintel = s('M0,0 H64 V10 H0 Z', 'slate', 'M0,6 H64 V10 H0 Z', ''.join(rivet(x, 5, 1.2, 'iron') for x in (6, 22, 42, 58)), sw=2.6)
    hinges = ''.join(s(f'M0,{y} H9 V{y + 10} H0 Z', 'bronze', '', rivet(4, y + 5, 1.2, 'iron'), sw=2.2) for y in (32, 70))
    return planks + bands + seal + lintel + hinges


def shrine(i):
    """The Shrine of the Oath (24 x 32, frame 1 = sword taken): a stone altar with a crescent niche and the Sayf. Origin: bottom centre."""
    altar = (s('M2,32 V26 H22 V32 Z', 'stone', 'M2,29 H22 V32 H2 Z', '', sw=2.4) + s('M5,26 V14 H19 V26 Z', 'stone', 'M15,12 H21 V26 H15 Z',
             ln([(8, 18), (16, 18)], INK, 0.8) + f'<path d="M8,22 Q12,18 16,22" stroke="{EMBER}" stroke-width="1" fill="none"/>', sw=2.4)
             + s('M3,14 H21 V10 H3 Z', 'stone', 'M3,12 H21 V14 H3 Z', '', sw=2.4))
    if i == 1:
        return altar + f'<circle cx="12" cy="6" r="3" fill="{EMBER}" opacity="0.0"/>'
    sword = (s('M11,10 L12.2,-6 L13.4,10 Z', 'gold', 'M12.2,-6 L13.4,10 L12.2,10 Z', '', sw=1.6)
             + s(capsule(9, 9, 16, 11.4, 1.1), 'bronze', '', '', sw=1.4) + s(capsule(11, 11, 13.4, 16, 1), 'red', '', '', sw=1.2))
    return f'<circle cx="12" cy="2" r="9" fill="{EMBER}" opacity="0.22"/>' + sword + altar


# ---------------------------------------------------------------------------- valley decor (18 frames, 40 x 64)
def deco_valley(i):
    import hd_desert as D
    g = D.GY
    D.GY = 64  # the valley cells are 64 high
    try:
        out = _valley_piece(i, D)
    finally:
        D.GY = g
    return out


def _valley_piece(i, D):
    GY = 64
    if i == 0:
        return D.palm(20, 56, 3, 11)
    if i == 1:
        return D.palm(20, 44, -3, 12)
    if i == 2:  # reeds
        return ''.join(s(f'M{x},{GY} Q{x + dx},{GY - h * 0.6} {x + dx * 1.4},{GY - h} Q{x + dx * 0.5 + 1.4},{GY - h * 0.5} {x + 2},{GY} Z', 'moss', '', '', sw=1.8)
                       for x, dx, h in ((8, -2, 16), (13, 1, 22), (18, -1, 19), (23, 2, 24), (28, 3, 15), (32, -1, 13))) + ''.join(
            s(capsule(x - 1.4, GY - h - 6, x + 1.4, GY - h + 2, 1.4), 'rust', '', '', sw=1.4) for x, h in ((13, 22), (23, 24)))
    if i == 3:  # well
        return (s(f'M8,{GY} V{GY - 16} H32 V{GY} Z', 'sand', f'M26,{GY - 18} H34 V{GY} H26 Z', ''.join(ln([(x, GY - 14), (x + 1, GY - 2)], C['sand'][1], 0.8) for x in (14, 20)), sw=2.4)
                + s(f'M10,{GY - 16} V{GY - 40} H13 V{GY - 16} Z M27,{GY - 16} V{GY - 40} H30 V{GY - 16} Z', 'wood', '', '', sw=2)
                + s(f'M7,{GY - 40} L20,{GY - 50} L33,{GY - 40} Z', 'clay', f'M20,{GY - 50} L34,{GY - 40} H20 Z', '', sw=2.4)
                + ln([(20, GY - 40), (20, GY - 26)], INK, 1.2) + s(capsule(17, GY - 27, 23, GY - 20, 2), 'wood', '', '', sw=1.6))
    if i == 4:  # tent (red canvas)
        return (ln([(2, GY), (8, GY - 20)], C['wood'][1], 0.8) + ln([(38, GY), (32, GY - 20)], C['wood'][1], 0.8)
                + s(f'M4,{GY} L20,{GY - 38} L36,{GY} Z', 'red', f'M20,{GY - 38} L36,{GY} H24 Z', s(f'M10,{GY - 14} L30,{GY - 14} L32,{GY - 10} L8,{GY - 10} Z', 'cream', '', '', sw=0.8)
                      + ln([(20, GY - 38), (14, GY)], C['red'][1], 0.8) + ln([(20, GY - 38), (27, GY)], C['red'][1], 0.8), sw=2.6)
                + s(f'M16,{GY} L20,{GY - 16} L24,{GY} Z', 'night', '', '', sw=1.8)
                + s(f'M19,{GY - 44} H21 V{GY - 37} H19 Z', 'wood', '', '', sw=1.6) + s(f'M21,{GY - 44} L27,{GY - 42} L21,{GY - 40} Z', 'helm', '', '', sw=1.4))
    if i == 5:
        return D.banner_pole()
    if i == 6:  # cauldron on a tripod
        return (''.join(ln([(20 + dx, GY - 18), (20 + dx * 1.6, GY)], C['iron'][1], 1.6) for dx in (-8, 0, 8))
                + s(f'M8,{GY - 20} Q6,{GY - 40} 20,{GY - 40} Q34,{GY - 40} 32,{GY - 20} Q26,{GY - 14} 20,{GY - 14} Q14,{GY - 14} 8,{GY - 20} Z', 'oil', f'M24,{GY - 42} H36 V{GY - 12} H24 Z', '', sw=2.4)
                + s(capsule(7, GY - 44, 33, GY - 38, 3), 'iron', '', '', sw=2) + f'<path d="{ell(20, GY - 41, 12, 2.4)}" fill="#6A4A22"/>')
    if i == 7:  # supply cart
        return (s(f'M6,{GY - 14} H34 V{GY - 8} H6 Z', 'wood', f'M6,{GY - 10} H34 V{GY - 8} H6 Z', '', sw=2.2)
                + s(f'M8,{GY - 14} Q8,{GY - 24} 20,{GY - 24} Q32,{GY - 24} 32,{GY - 14} Z', 'sand', 'M24,0 H36 V64 H24 Z', ln([(16, GY - 22), (15, GY - 14)], INK, 0.8), sw=2.2)
                + f'<circle cx="14" cy="{GY - 6}" r="6" fill="{C["wood"][0]}" stroke="{INK}" stroke-width="2.4"/><circle cx="14" cy="{GY - 6}" r="1.8" fill="{C["iron"][0]}"/>'
                + ln([(34, GY - 11), (38, GY - 8)], C['wood'][1], 2))
    if i == 8:  # hay
        return s(f'M4,{GY} Q2,{GY - 14} 12,{GY - 20} Q20,{GY - 26} 28,{GY - 20} Q38,{GY - 14} 36,{GY} Z', 'gold', f'M22,{GY - 28} H38 V{GY} H22 Z',
                 ''.join(ln([(x, GY - 6 - k * 4), (x + 8, GY - 8 - k * 4)], C['gold'][1], 0.9) for k, x in enumerate((8, 12, 10))), sw=2.4)
    if i == 9:  # pottery
        return D.jars()
    if i == 10:  # ladder
        return (s(f'M12,{GY} V{GY - 52} H15 V{GY} Z M25,{GY} V{GY - 52} H28 V{GY} Z', 'wood', '', '', sw=2)
                + ''.join(s(f'M14,{y} H26 V{y + 2.6} H14 Z', 'wood', '', '', sw=1.6) for y in range(GY - 8, GY - 52, -8)))
    if i == 11:  # lantern (hangs)
        return D.lantern()
    if i == 12:  # a barred door in a sandstone frame
        return (s(f'M8,{GY} V{GY - 40} Q8,{GY - 48} 20,{GY - 48} Q32,{GY - 48} 32,{GY - 40} V{GY} Z', 'sandstone', f'M26,{GY - 48} H34 V{GY} H26 Z', '', sw=2.4)
                + s(f'M12,{GY} V{GY - 38} Q12,{GY - 43} 20,{GY - 43} Q28,{GY - 43} 28,{GY - 38} V{GY} Z', 'wood', f'M23,{GY - 44} H30 V{GY} H23 Z',
                    ''.join(ln([(x, GY - 42), (x, GY)], C['wood'][1], 0.8) for x in (16, 20, 24)) + ''.join(s(f'M12,{y} H28 V{y + 3} H12 Z', 'iron', '', '', sw=1) for y in (GY - 30, GY - 14)), sw=1.8))
    if i == 13:  # torch post
        return (s(f'M19,{GY} V{GY - 34} H21.6 V{GY} Z', 'wood', '', '', sw=2) + s(f'M15,{GY - 34} H26 L24,{GY - 28} H17 Z', 'bronze', f'M23,{GY - 35} H27 V{GY - 27} H23 Z', '', sw=2)
                + f'<circle cx="20" cy="{GY - 44}" r="10" fill="{EMBER}" opacity="0.18"/>'
                + s(f'M16,{GY - 34} Q15,{GY - 42} 18,{GY - 46} Q18,{GY - 42} 20.4,{GY - 42} Q21,{GY - 48} 23,{GY - 50} Q27,{GY - 42} 25,{GY - 34} Z', 'flame', '',
                    f'<path d="M18.4,{GY - 34} Q19,{GY - 40} 20.6,{GY - 40} Q23,{GY - 39} 23,{GY - 34} Z" fill="#FFD25A"/>', sw=1.8))
    if i == 14:  # crates
        c = lambda x, y, w: s(f'M{x},{y} H{x + w} V{y + w} H{x} Z', 'wood', f'M{x + w - 4},{y} H{x + w + 1} V{y + w} H{x + w - 4} Z',
                              ln([(x, y), (x + w, y + w)], INK, 0.9) + ln([(x, y + w / 2), (x + w, y + w / 2)], C['wood'][1], 0.8), sw=2.2)
        return c(4, GY - 16, 16) + c(20, GY - 14, 14) + c(9, GY - 31, 14)
    if i == 15:  # fence of sharpened stakes
        return D.stakes()
    if i == 16:  # basket of fruit
        return (s(f'M8,{GY - 12} Q8,{GY} 20,{GY} Q32,{GY} 32,{GY - 12} Z', 'wood', f'M24,{GY - 14} H34 V{GY} H24 Z', ''.join(ln([(x, GY - 12), (x + 1, GY - 1)], C['wood'][1], 0.8) for x in (13, 19, 25)), sw=2.4)
                + ''.join(f'<circle cx="{x}" cy="{GY - 14}" r="3.6" fill="{col}" stroke="{INK}" stroke-width="1.6"/>' for x, col in ((13, C['clay'][0]), (20, C['red'][0]), (27, C['gold'][0]))))
    # 17 jug on a plank
    return (s(f'M12,{GY - 2} Q8,{GY - 14} 14,{GY - 20} L14,{GY - 24} H22 V{GY - 20} Q28,{GY - 14} 24,{GY - 2} Z', 'clay', f'M21,{GY - 24} H30 V{GY} H21 Z', s(f'M10,{GY - 12} H26 V{GY - 10} H10 Z', 'cream', '', '', sw=0.8), sw=2.4)
            + s(f'M4,{GY} H36 V{GY - 2.6} H4 Z', 'wood', '', '', sw=1.8))


def sheets():
    sheet('ram', 80, 44, 2, ram)
    sheet('great_gate', 64, 112, 1, great_gate)
    sheet('shrine_sayf', 24, 32, 2, shrine)
    sheet('deco_valley', 40, 64, 18, deco_valley, cols=18)


# ---------------------------------------------------------------------------- backdrops (no outlines)
def bg_valley_far() -> None:
    """Green-blue haze, a far ridge and the fortresses on it: towers, walls and the Ember Gate's glow."""
    rnd = random.Random(41)
    s_ = ('<defs><linearGradient id="vsky" x1="0" y1="0" x2="0" y2="1">'
          '<stop offset="0" stop-color="#A8BCB0"/><stop offset="0.55" stop-color="#C4D0BE"/><stop offset="1" stop-color="#D8DCC8"/></linearGradient>'
          '<linearGradient id="vfog" x1="0" y1="0" x2="0" y2="1">'
          '<stop offset="0" stop-color="#DCE4D2" stop-opacity="0"/><stop offset="0.6" stop-color="#DCE4D2" stop-opacity="0.5"/><stop offset="1" stop-color="#E4E8D6" stop-opacity="0.65"/></linearGradient>'
          '<radialGradient id="vglow"><stop offset="0" stop-color="#FFD9A0" stop-opacity="0.55"/><stop offset="1" stop-color="#FFD9A0" stop-opacity="0"/></radialGradient></defs>'
          f'<rect width="{BW}" height="{BH}" fill="url(#vsky)"/>'
          '<ellipse cx="400" cy="520" rx="300" ry="160" fill="url(#vglow)"/>')
    hill = '#A6B4A0'

    def ridge(x):
        return f'<path d="M{x},600 Q{x + 120},470 {x + 260},520 Q{x + 400},430 {x + 540},500 Q{x + 640},470 {x + 768},600 Z" fill="{hill}"/>'
    for x in (0, 768):
        s_ += wrap3(ridge, x)
    fort = '#98A898'

    def fortress(x, big):
        w, h = (220, 130) if big else (150, 90)
        out = f'<rect x="{x}" y="{560 - h}" width="{w}" height="{h + 60}" fill="{fort}"/>'
        for k in range(int(w // 26)):  # crenellations
            out += f'<rect x="{x + 4 + k * 26}" y="{560 - h - 12}" width="14" height="14" fill="{fort}"/>'
        for tx in (x - 18, x + w - 24):  # corner towers
            out += f'<rect x="{tx}" y="{560 - h - 46}" width="42" height="{h + 90}" fill="{fort}"/><path d="M{tx - 4},{560 - h - 46} L{tx + 21},{560 - h - 78} L{tx + 46},{560 - h - 46} Z" fill="{fort}"/>'
        out += f'<rect x="{x + w / 2 - 16}" y="{560 - 56}" width="32" height="70" fill="#8E9E8E"/>'
        return out
    for x, big in ((140, True), (700, False), (1180, True)):
        s_ += wrap3(lambda x, big=big: fortress(x, big), x)
    s_ += f'<rect x="0" y="590" width="{BW}" height="{BH - 590}" fill="#B2C0A6"/>'
    s_ += f'<rect width="{BW}" height="{BH}" fill="url(#vfog)"/>'
    for _ in range(40):
        x, y, r = rnd.uniform(0, BW), rnd.uniform(160, BH), rnd.uniform(1.4, 2.8)
        s_ += wrap3(lambda x, y=y, r=r: f'<circle cx="{x}" cy="{y}" r="{r}" fill="#F4F6E6" opacity="0.45"/>', x)
    (OUT / 'bg_valley_far.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{BW}" height="{BH}" viewBox="0 0 {BW} {BH}">{s_}</svg>', encoding='utf-8')


def bg_valley_near() -> None:
    """Rolling green hills, palm groves and the glow of far camp fires."""
    s_ = ('<defs><linearGradient id="vfog2" x1="0" y1="0" x2="0" y2="1">'
          '<stop offset="0" stop-color="#D4DCCA" stop-opacity="0.12"/><stop offset="0.7" stop-color="#D4DCCA" stop-opacity="0.35"/><stop offset="1" stop-color="#DCE2CE" stop-opacity="0.55"/></linearGradient></defs>')
    hill, hill2 = '#8FA38A', '#869A82'

    def hills(x):
        return (f'<path d="M{x},700 Q{x + 150},610 {x + 320},650 Q{x + 470},600 {x + 620},640 Q{x + 700},660 {x + 768},700 V{BH} H{x} Z" fill="{hill}"/>'
                f'<path d="M{x + 320},650 Q{x + 400},640 {x + 470},700 V{BH} H{x + 320} Z" fill="{hill2}"/>')

    def palm_sil(x, h):
        c = '#7A9078'
        out = f'<path d="M{x - 6},700 Q{x - 2},{700 - h * 0.6} {x + 10},{700 - h} L{x + 18},{700 - h} Q{x + 6},{700 - h * 0.6} {x + 6},700 Z" fill="{c}"/>'
        tx, ty = x + 14, 700 - h
        for a, L in ((-165, 70), (-135, 80), (-100, 56), (-70, 80), (-30, 72), (10, 56), (-200, 56)):
            r = math.radians(a)
            ex, ey = tx + math.cos(r) * L, ty + math.sin(r) * L * 0.7 + 24
            mx, my = tx + math.cos(r) * L * 0.5, ty + math.sin(r) * L * 0.55 - 8
            out += f'<path d="M{tx},{ty} Q{mx},{my - 6} {ex},{ey} Q{mx},{my + 8} {tx},{ty + 8} Z" fill="{c}"/>'
        return out

    def camp(x):  # a row of pennants and the fires of a camp
        c = '#7E967E'
        out = ''
        for dx, w, h in ((0, 110, 60), (140, 90, 48), (250, 120, 66)):
            out += f'<path d="M{x + dx},676 L{x + dx + w / 2},{676 - h} L{x + dx + w},676 Z" fill="{c}"/>'
        for fx in (x + 60, x + 200, x + 330):
            out += f'<ellipse cx="{fx}" cy="676" rx="22" ry="9" fill="#FFC880" opacity="0.5"/>'
        return out
    s_ += wrap3(camp, 760)
    for x in (0, 768):
        s_ += wrap3(hills, x)
    for x, h in ((100, 220), (500, 190), (1000, 250), (1330, 200)):
        s_ += wrap3(lambda x, h=h: palm_sil(x, h), x)
    s_ += f'<rect width="{BW}" height="{BH}" fill="url(#vfog2)"/>'
    (OUT / 'bg_valley_near.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{BW}" height="{BH}" viewBox="0 0 {BW} {BH}">{s_}</svg>', encoding='utf-8')


def bg_valley_in_far() -> None:
    """The fortress interior: a warm haze, a long vaulted hall of mud-brick arches in the distance."""
    s_ = ('<defs><linearGradient id="isky" x1="0" y1="0" x2="0" y2="1">'
          '<stop offset="0" stop-color="#9C927C"/><stop offset="0.5" stop-color="#B2A88C"/><stop offset="1" stop-color="#C8BEA0"/></linearGradient>'
          '<linearGradient id="ifog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D8CEB0" stop-opacity="0"/><stop offset="0.55" stop-color="#D8CEB0" stop-opacity="0.45"/><stop offset="1" stop-color="#E0D6B8" stop-opacity="0.35"/></linearGradient>'
          '<linearGradient id="shaft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF6DC" stop-opacity="1"/><stop offset="1" stop-color="#FFF6DC" stop-opacity="0"/></linearGradient></defs>'
          f'<rect width="{BW}" height="{BH}" fill="url(#isky)"/>')
    far = '#A49A84'

    def arch(x):
        return (f'<rect x="{x}" y="150" width="64" height="{BH}" fill="{far}"/><rect x="{x + 224}" y="150" width="64" height="{BH}" fill="{far}"/>'
                f'<path d="M{x + 64},470 Q{x + 64},330 {x + 144},300 Q{x + 224},330 {x + 224},470 V{BH} H{x + 64} Z" fill="#B0A68E"/>'
                f'<path d="M{x},150 H{x + 288} V230 Q{x + 144},180 {x} 230 Z" fill="{far}"/>')
    for i in range(6):
        s_ += wrap3(arch, i * 256 + 20)
    s_ += f'<rect width="{BW}" height="{BH}" fill="url(#ifog)"/>'
    for x, w in ((200, 90), (760, 140), (1240, 80)):
        s_ += wrap3(lambda x, w=w: f'<path d="M{x},0 L{x + w},0 L{x + w + 260},{BH} L{x + 180},{BH} Z" fill="url(#shaft)" opacity="0.2"/>', x)
    (OUT / 'bg_valley_in_far.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{BW}" height="{BH}" viewBox="0 0 {BW} {BH}">{s_}</svg>', encoding='utf-8')


def bg_valley_in_near() -> None:
    """Mud-brick pillars, hanging pennants and chains, in warm fog."""
    s_ = ('<defs><linearGradient id="ifog2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C8BE9E" stop-opacity="0.1"/><stop offset="0.7" stop-color="#CFC5A6" stop-opacity="0.45"/><stop offset="1" stop-color="#D8CEB0" stop-opacity="0.7"/></linearGradient></defs>')
    near, trim = '#8C8068', '#988C72'

    def pillar(x):
        return (f'<rect x="{x}" y="0" width="84" height="{BH}" fill="{near}"/><rect x="{x - 14}" y="70" width="112" height="26" fill="{trim}"/>'
                f'<rect x="{x - 14}" y="{BH - 120}" width="112" height="30" fill="{trim}"/>'
                + ''.join(f'<rect x="{x + 10}" y="{y}" width="64" height="6" fill="#7C705A"/>' for y in range(140, BH - 140, 90)))

    def banner(x):
        return (f'<path d="M{x},96 H{x + 70} V330 L{x + 35},300 L{x},330 Z" fill="#9A7A62"/><circle cx="{x + 35}" cy="190" r="16" fill="none" stroke="#B4927A" stroke-width="6"/>')
    for x in (120, 760, 1220):
        s_ += wrap3(pillar, x)
    for x in (260, 1100):
        s_ += wrap3(banner, x)
    s_ += f'<rect width="{BW}" height="{BH}" fill="url(#ifog2)"/>'
    (OUT / 'bg_valley_in_near.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{BW}" height="{BH}" viewBox="0 0 {BW} {BH}">{s_}</svg>', encoding='utf-8')


def characters():
    raider()
    spear_guard()
    wall_archer()
    oil_pourer()
    ember_hound()
    siege_brute()
    gatekeeper()
    champion()


def backdrops():
    bg_valley_far()
    bg_valley_near()
    bg_valley_in_far()
    bg_valley_in_near()
