"""Stage 2B: the generic desert (docs/ART_STYLE.md, docs/ART_CONVERSION_PLAN.md).

Reusable for the new World 1 ("The Years of Light": the Wells, the Hill, the Trench): no buried city,
no landmark of the old story. Decor for battle camps and oases, the lever and the gate, two hazy
backdrop layers and the Carrion Swarm (vultures).

Called from hd_world.world() (sheets) and hd_chars.py (backdrops, vulture parts).
"""
import math
import random

from hd_chars import BH, BW, C, EMBER, EMBER_DK, INK, OUT, capsule, curve, ell, line, part, shape, wrap3
from hd_world import G, SHEETS, W_IN, ln, s, sheet

# desert stone (same as the desert terrain edge tones) for rocks and boulders
C['sandstone'] = ('#B48A58', '#8A6640')

# ============================================================================ decor (40 x 80 cells)
DW, DH = 40, 80
GY = 80  # ground line


def palm(x, h, lean, rnd_seed):
    """A date palm: a curved ringed trunk, a crown of fronds, date clusters."""
    rnd = random.Random(rnd_seed)
    top = (x + lean, GY - h)
    trunk = (f'M{x - 3},{GY} Q{x - 2 + lean * 0.2},{GY - h * 0.5} {top[0] - 1.6},{top[1] + 2} '
             f'L{top[0] + 1.6},{top[1] + 2} Q{x + 2 + lean * 0.3},{GY - h * 0.5} {x + 3},{GY} Z')
    rings = ''.join(ln([(x - 2.4 + lean * (1 - (GY - y) / h) * 0.6, y), (x + 2.4 + lean * (1 - (GY - y) / h) * 0.6, y - 1.2)],
                       C['wood'][1], 0.8) for y in range(GY - 4, int(GY - h + 4), -4))
    out = s(trunk, 'wood', f'M{x},{GY} L{top[0] + 0.4},{top[1]} L{top[0] + 4},{top[1]} L{x + 4},{GY} Z', rings, sw=2.4)
    fronds = ''
    tx, ty = top
    for a, L in ((-165, 13), (-135, 15), (-100, 11), (-65, 15), (-30, 13), (-200, 11), (12, 11)):  # fronds stay inside the 40 x 80 cell (they were clipped)
        r = math.radians(a + rnd.uniform(-6, 6))
        ex, ey = tx + math.cos(r) * L, ty + math.sin(r) * L * 0.75 + 8
        mx, my = tx + math.cos(r) * L * 0.5, ty + math.sin(r) * L * 0.55 - 3
        nx, ny = -math.sin(r) * 3.2, math.cos(r) * 3.2
        d = f'M{tx},{ty} Q{mx + nx},{my + ny} {ex},{ey} Q{mx - nx},{my - ny + 1.4} {tx},{ty + 1.6} Z'
        fronds += s(d, 'moss', f'M{tx - 20},{ty + 2} H{tx + 20} V{ty + 14} H{tx - 20} Z', ln([(tx, ty + 0.6), (mx, my + 0.4), (ex, ey)], C['moss'][1], 0.7), sw=2)
    dates = s(ell(tx - 1.5, ty + 3.5, 2.2, 2.6) + ' ' + ell(tx + 2, ty + 3.8, 2, 2.4), 'clay', '', '', sw=1.6)
    return out + dates + fronds


def tent():
    """A battle-camp tent: cream canvas with a red band, a dark doorway, a pole and guy ropes."""
    return (ln([(2, GY), (8, GY - 22)], C['wood'][1], 0.8) + ln([(38, GY), (32, GY - 22)], C['wood'][1], 0.8)
            + s(f'M4,{GY} L20,{GY - 40} L36,{GY} Z', 'cream', f'M20,{GY - 40} L36,{GY} H24 Z',
                s(f'M10,{GY - 14} L30,{GY - 14} L32,{GY - 10} L8,{GY - 10} Z', 'red', '', '', sw=0.8)
                + ln([(20, GY - 40), (14, GY)], C['cream'][1], 0.8) + ln([(20, GY - 40), (27, GY)], C['cream'][1], 0.8), sw=2.6)
            + s(f'M16,{GY} L20,{GY - 18} L24,{GY} Z', 'night', '', '', sw=1.8)
            + s(f'M19,{GY - 46} H21 V{GY - 39} H19 Z', 'wood', '', '', sw=1.6)
            + s(f'M21,{GY - 46} L27,{GY - 44} L21,{GY - 42} Z', 'red', '', '', sw=1.4))


def banner_pole():
    """A war banner: a tall pole, a plain red pennant (no emblem, no writing), a crossbar."""
    return (s(f'M19,{GY} V6 H21.6 V{GY} Z', 'wood', f'M20.6,4 H23 V{GY} H20.6 Z', '', sw=2.2)
            + s('M14,8 H28 V10 H14 Z', 'wood', '', '', sw=1.8)
            + s('M15,10 H27 V40 L21,35 L15,40 Z', 'red', 'M23,10 H28 V42 H23 Z',
                ln([(15.6, 16), (26.4, 16)], C['red'][1], 1.2) + ln([(15.6, 30), (26.4, 30)], C['red'][1], 1.2), sw=2.2)
            + s(f'M16,{GY - 4} H26 V{GY} H16 Z', 'sandstone', '', '', sw=1.8))


def spear_rack():
    rack = s(f'M8,{GY} V{GY - 24} H10.4 V{GY} Z M29.6,{GY} V{GY - 24} H32 V{GY} Z', 'wood', '', '', sw=1.8) + s(f'M6,{GY - 20} H34 V{GY - 17.6} H6 Z', 'wood', '', '', sw=1.8)
    spears = ''
    for x, h in ((13, 40), (19, 44), (25, 38)):
        spears += s(f'M{x - 0.8},{GY} V{GY - h} H{x + 0.8} V{GY} Z', 'wood', '', '', sw=1.4)
        spears += s(f'M{x - 2},{GY - h} L{x},{GY - h - 7} L{x + 2},{GY - h} Z', 'bronze', f'M{x},{GY - h - 8} H{x + 3} V{GY - h} H{x} Z', '', sw=1.6)
    return spears + rack


def jars():
    return (s(f'M6,{GY} Q3,{GY - 10} 8,{GY - 14} V{GY - 17} H14 V{GY - 14} Q19,{GY - 10} 16,{GY} Z', 'clay', f'M13,{GY - 18} H20 V{GY} H13 Z',
              s(f'M4.6,{GY - 9} H17.4 V{GY - 7.4} H4.6 Z', 'cream', '', '', sw=0.8), sw=2.2)
            + s(f'M20,{GY} Q18,{GY - 7} 22,{GY - 9} V{GY - 11} H27 V{GY - 9} Q31,{GY - 7} 29,{GY} Z', 'clay', f'M25,{GY - 12} H31 V{GY} H25 Z', '', sw=2.2)
            + s(f'M29,{GY} L32,{GY - 3} L36,{GY - 1} L35,{GY} Z', 'clay', '', '', sw=1.6))


def supplies():
    crate = s(f'M20,{GY} V{GY - 13} H35 V{GY} Z', 'wood', f'M30,{GY - 14} H36 V{GY} H30 Z',
              ln([(20, GY - 13), (35, GY)], INK, W_IN) + ln([(20, GY - 6.5), (35, GY - 6.5)], C['wood'][1], 0.8), sw=2.2)
    sack = s(f'M4,{GY} Q2,{GY - 10} 8,{GY - 13} L7,{GY - 16} L13,{GY - 16} L12,{GY - 13} Q19,{GY - 10} 18,{GY} Z', 'sand', f'M12,{GY - 16} H20 V{GY} H12 Z',
             ln([(7, GY - 13), (13, GY - 13)], INK, 0.9), sw=2.2)
    sack2 = s(f'M14,{GY} Q13,{GY - 7} 18,{GY - 8} Q24,{GY - 7} 23,{GY} Z', 'sand', '', '', sw=2)
    return crate + sack + sack2


def stakes():
    out = s(f'M4,{GY - 8} L36,{GY - 12} L36,{GY - 9.6} L4,{GY - 5.6} Z', 'leather', '', '', sw=1.4)
    for x, h in ((8, 26), (16, 32), (24, 28), (32, 24)):
        out = s(f'M{x - 2.4},{GY} V{GY - h} L{x},{GY - h - 5} L{x + 2.4},{GY - h} V{GY} Z', 'wood', f'M{x},{GY - h - 6} H{x + 3} V{GY} H{x} Z', '', sw=2) + out
    return out


def rocks():
    return (s(f'M4,{GY} Q5,{GY - 9} 12,{GY - 10} Q16,{GY - 15} 22,{GY - 10} Q27,{GY - 9} 27,{GY} Z', 'sandstone', f'M18,{GY - 16} H30 V{GY} H18 Z',
              ln([(11, GY - 7), (13, GY - 4)], INK, 0.8), sw=2.4)
            + s(f'M26,{GY} Q27,{GY - 5} 31,{GY - 5} Q35,{GY - 5} 35,{GY} Z', 'sandstone', '', '', sw=2))


def grass():
    return (s(f'M10,{GY} L12,{GY - 10} L14,{GY - 1} L17,{GY - 12} L19,{GY - 1} L22,{GY - 9} L24,{GY - 1} L27,{GY - 8} L28,{GY} Z', 'sand', '', '', sw=1.8)
            + s(f'M15,{GY} L16,{GY - 7} L18,{GY} Z', 'moss', '', '', sw=1.4))


def shrub():
    twigs = ''.join(ln([(20, GY), (20 + dx, GY - h)], C['wood'][1], 1.2) for dx, h in ((-9, 12), (-4, 16), (3, 17), (9, 11)))
    return twigs + s(f'M8,{GY} Q7,{GY - 7} 12,{GY - 9} Q15,{GY - 15} 21,{GY - 12} Q27,{GY - 14} 30,{GY - 8} Q33,{GY - 4} 32,{GY} Z', 'rust',
                     f'M22,{GY - 16} H34 V{GY} H22 Z', ln([(14, GY - 5), (16, GY - 8)], INK, 0.7), sw=2)


def skull():
    return (s(f'M6,{GY} Q5,{GY - 6} 10,{GY - 7} L22,{GY - 7} Q26,{GY - 7} 27,{GY - 4} L30,{GY - 3} L30,{GY} Z', 'bone', f'M6,{GY - 2} H31 V{GY} H6 Z',
              f'<circle cx="16" cy="{GY - 4}" r="1.6" fill="{INK}"/>' + ln([(24, GY - 2), (26, GY - 2)], INK, 0.8), sw=2)
            + s(f'M30,{GY - 0.6} L37,{GY - 3} L37.6,{GY - 1.4} L31,{GY + 0.6} Z', 'bone', '', '', sw=1.6))


def brazier():
    return (f'<circle cx="20" cy="{GY - 22}" r="10" fill="{EMBER}" opacity="0.18"/>'
            + s(f'M17,{GY} L18,{GY - 12} H22 L23,{GY} Z', 'iron', '', '', sw=1.8)
            + s(f'M12,{GY - 16} H28 L25,{GY - 10} H15 Z', 'bronze', f'M23,{GY - 17} H29 V{GY - 9} H23 Z', '', sw=2.2)
            + s(f'M14,{GY - 16} Q14,{GY - 23} 17,{GY - 25} Q17,{GY - 21} 20,{GY - 21} Q21,{GY - 27} 23,{GY - 28} Q27,{GY - 22} 26,{GY - 16} Z', 'flame', '',
                f'<path d="M16.6,{GY - 16} Q17,{GY - 20} 20,{GY - 20.6} Q23,{GY - 19} 23,{GY - 16} Z" fill="#FFD25A"/>', sw=1.8)
            + s(f'M14,{GY - 1.4} H26 V{GY} H14 Z', 'iron', '', '', sw=1.4))


def lantern():
    """Hangs from a ceiling or a beam (origin at the top)."""
    return (ln([(20, 0), (20, 10)], INK, 1.6) + f'<circle cx="20" cy="16" r="8" fill="{EMBER}" opacity="0.2"/>'
            + s('M16,10 H24 L23,12 H17 Z', 'bronze', '', '', sw=1.6)
            + s(capsule(16.4, 12, 23.6, 22, 1.6), 'bronze', '', f'<path d="{capsule(17.8, 13.6, 22.2, 20.4, 1.2)}" fill="#FFD25A"/>', sw=2))


def cloth():
    """A strip of canvas and a rope hanging from a ceiling or a beam (origin at the top)."""
    return (ln([(10, 0), (12, 22), (9, 34)], C['sand'][1], 1.4)
            + s('M18,0 H30 V28 L27,25 L24,30 L21,26 L18,29 Z', 'cream', 'M26,0 H31 V30 H26 Z', s('M18,6 H30 V8.4 H18 Z', 'red', '', '', sw=0.8), sw=2))


def boulder():
    return s(f'M3,{GY} Q2,{GY - 18} 10,{GY - 24} Q18,{GY - 31} 28,{GY - 26} Q37,{GY - 20} 37,{GY} Z', 'sandstone',
             f'M24,{GY - 34} H40 V{GY} H24 Z M2,{GY - 5} H40 V{GY} H2 Z',
             ln([(12, GY - 20), (16, GY - 14), (14, GY - 9)], INK, 0.9) + ln([(26, GY - 22), (28, GY - 18)], INK, 0.8)
             + ln([(9, GY - 22), (15, GY - 25)], '#D4B07C', 1.4), sw=2.6)


def well():
    """A desert well: a round stone rim, two posts, a crossbeam with a rope and a bucket (no marks)."""
    return (s(f'M7,{GY} Q5,{GY - 12} 9,{GY - 15} H31 Q35,{GY - 12} 33,{GY} Z', 'sandstone', f'M26,{GY - 16} H36 V{GY} H26 Z',
              ln([(12, GY - 10), (12, GY - 5)], INK, 0.8) + ln([(19, GY - 12), (19, GY - 7)], INK, 0.8) + ln([(25, GY - 11), (25, GY - 6)], INK, 0.8), sw=2.4)
            + s(f'M10,{GY - 14} H30 L29,{GY - 16} H11 Z', 'night', '', '', sw=1.6)
            + s(f'M9,{GY - 14} V{GY - 40} H11.6 V{GY - 14} Z M28.4,{GY - 14} V{GY - 40} H31 V{GY - 14} Z', 'wood', '', '', sw=1.8)
            + s(f'M6,{GY - 42} H34 V{GY - 39} H6 Z', 'wood', '', '', sw=1.8)
            + ln([(20, GY - 39), (20, GY - 26)], C['sand'][1], 1.1)
            + s(f'M16.6,{GY - 26} H23.4 L22.4,{GY - 19} H17.6 Z', 'wood', f'M21,{GY - 26} H24 V{GY - 19} H21 Z', ln([(17, GY - 23), (23, GY - 23)], INK, 0.8), sw=1.8))


def dune():
    """A low soft dune with a few wind ripples."""
    return (s(f'M0,{GY} Q8,{GY - 16} 20,{GY - 17} Q32,{GY - 16} 40,{GY} Z', 'sand', f'M22,{GY - 18} H40 V{GY} H18 Z',
              ln([(8, GY - 7), (16, GY - 9)], C['sand'][1], 0.9) + ln([(20, GY - 5), (30, GY - 7)], C['sand'][1], 0.9), sw=2.2))


def bigtent():
    """A commander's tent: a round ochre canopy on a pole, a dark doorway, a plain pennant."""
    return (ln([(2, GY), (7, GY - 20)], C['wood'][1], 0.8) + ln([(38, GY), (33, GY - 20)], C['wood'][1], 0.8)
            + s(f'M3,{GY} Q4,{GY - 28} 20,{GY - 42} Q36,{GY - 28} 37,{GY} Z', 'clay', f'M20,{GY - 42} Q36,{GY - 28} 37,{GY} H24 Z',
                ln([(20, GY - 42), (12, GY)], C['clay'][1], 0.8) + ln([(20, GY - 42), (28, GY)], C['clay'][1], 0.8)
                + s(f'M7,{GY - 12} Q20,{GY - 8} 33,{GY - 12} L34,{GY - 8} Q20,{GY - 4} 6,{GY - 8} Z', 'cream', '', '', sw=0.8), sw=2.6)
            + s(f'M15,{GY} Q16,{GY - 19} 20,{GY - 21} Q24,{GY - 19} 25,{GY} Z', 'night', '', '', sw=1.8)
            + s(f'M19,{GY - 50} H21 V{GY - 41} H19 Z', 'wood', '', '', sw=1.6)
            + s(f'M21,{GY - 50} L29,{GY - 47} L21,{GY - 44} Z', 'cream', '', '', sw=1.4))


def planks():
    """Planks laid for a crossing: two boards and a spare, with a rope."""
    return (s(f'M2,{GY} V{GY - 4} H38 V{GY} Z', 'wood', f'M2,{GY - 1.6} H38 V{GY} H2 Z', ln([(10, GY - 4), (10, GY)], INK, 0.8) + ln([(26, GY - 4), (26, GY)], INK, 0.8), sw=2)
            + s(f'M5,{GY - 4} V{GY - 8} H33 V{GY - 4} Z', 'wood', f'M5,{GY - 5.6} H33 V{GY - 4} H5 Z', ln([(16, GY - 8), (16, GY - 4)], INK, 0.8), sw=2)
            + ln([(33, GY - 7), (38, GY - 3), (36, GY)], C['sand'][1], 1.1))


def cart():
    """A supply cart: a flat bed, one big wheel, sacks."""
    return (s(f'M4,{GY - 14} H34 V{GY - 10} H4 Z', 'wood', f'M4,{GY - 11.6} H34 V{GY - 10} H4 Z', '', sw=2)
            + s(f'M30,{GY - 14} L39,{GY - 18} L39.6,{GY - 16.4} L32,{GY - 12} Z', 'wood', '', '', sw=1.6)
            + s(f'M8,{GY - 14} Q7,{GY - 22} 12,{GY - 23} Q18,{GY - 24} 18,{GY - 14} Z', 'sand', f'M14,{GY - 24} H20 V{GY - 14} H14 Z', ln([(11, GY - 22), (15, GY - 22)], INK, 0.8), sw=2)
            + s(f'M18,{GY - 14} Q18,{GY - 20} 24,{GY - 20} Q29,{GY - 19} 28,{GY - 14} Z', 'sand', '', '', sw=2)
            + f'<circle cx="19" cy="{GY - 6}" r="7.4" fill="{C["wood"][0]}" stroke="{INK}" stroke-width="2.4"/><circle cx="19" cy="{GY - 6}" r="2" fill="{C["bronze"][0]}" stroke="{INK}" stroke-width="1"/>'
            + ''.join(ln([(19, GY - 6), (19 + math.cos(a) * 7, GY - 6 + math.sin(a) * 7)], INK, 0.9) for a in [k * math.pi / 3 for k in range(6)]))


DESERT_DECO = [
    lambda: palm(20, 58, 2, 1), lambda: palm(20, 42, -2, 2), tent, banner_pole, spear_rack, jars, supplies, stakes,
    rocks, grass, shrub, skull, brazier, lantern, cloth, boulder, well, dune, bigtent, planks, cart,
]


def deco_desert(i):
    return DESERT_DECO[i]()


# ============================================================================ lever and gate
def lever(i):
    """The lever (16 x 16, origin bottom centre): frame 0 up and back, frame 1 pulled forward."""
    base = s('M2,16 V11 Q2,9.6 4,9.6 H12 Q14,9.6 14,11 V16 Z', 'slate', 'M2,13.6 H14 V16 H2 Z', ln([(4, 11.6), (12, 11.6)], C['bronze'][0], 0.8), sw=2.4)
    ang = -35 if i == 0 else 35
    r = math.radians(ang)
    ex, ey = 8 + math.sin(r) * 9, 11 - math.cos(r) * 9
    nx, ny = math.cos(r) * 1.3, math.sin(r) * 1.3
    arm = s(f'M{8 - nx},{11 - ny} L{ex - nx},{ey - ny} L{ex + nx},{ey + ny} L{8 + nx},{11 + ny} Z', 'wood', '', '', sw=2)
    knob = f'<path d="{ell(ex, ey, 2.6, 2.6)}" fill="{C["red"][0] if i == 0 else EMBER}" stroke="{INK}" stroke-width="2.4" paint-order="stroke"/>'
    return arm + base + knob


def gate_tile():
    """An iron portcullis that tiles vertically (16 x 48 world px, drawn at 4x): bars and bronze bands."""
    k = 4
    body = ''
    for x in (2.4, 8, 13.6):
        body += (f'<rect x="{x - 1.6}" y="-2" width="3.2" height="52" fill="{C["iron"][0]}" stroke="{INK}" stroke-width="1.5"/>'
                 f'<rect x="{x + 0.2}" y="-2" width="1.2" height="52" fill="{C["iron"][1]}"/>')
    for y in (10, 34):
        body += (f'<rect x="-1" y="{y - 1.6}" width="18" height="3.2" fill="{C["bronze"][0]}" stroke="{INK}" stroke-width="1.5"/>'
                 f'<rect x="-1" y="{y + 0.4}" width="18" height="1.2" fill="{C["bronze"][1]}"/>'
                 + ''.join(f'<circle cx="{x}" cy="{y}" r="0.9" fill="{INK}"/>' for x in (2.4, 8, 13.6)))
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{16 * k}" height="{48 * k}" viewBox="0 0 {16 * k} {48 * k}">'
           f'<g transform="scale({k})">{body}</g></svg>')
    (OUT / 'tile_gate.svg').write_text(svg, encoding='utf-8')
    SHEETS['__gatetile'] = {'file': 'tile_gate', 'w': 16 * k, 'h': 48 * k}


def sheets():
    # HD-only: no pixel texture exists; the game makes an empty one with these frames (hdOnly)
    sheet('deco_desert', DW, DH, len(DESERT_DECO), deco_desert, cols=8)
    SHEETS['deco_desert']['hdOnly'] = True
    sheet('lever', 16, 16, 2, lever)
    gate_tile()


# ============================================================================ backdrop (no outlines)
def bg_desert_far() -> None:
    """Warm haze, a pale sun, far rocky hills and a distant oasis town with palms."""
    rnd = random.Random(31)
    s_ = ('<defs><linearGradient id="dsky" x1="0" y1="0" x2="0" y2="1">'
          '<stop offset="0" stop-color="#E2C9A0"/><stop offset="0.55" stop-color="#EEDBB8"/><stop offset="1" stop-color="#F4E6C8"/>'
          '</linearGradient><linearGradient id="dfog" x1="0" y1="0" x2="0" y2="1">'
          '<stop offset="0" stop-color="#F6EAD0" stop-opacity="0"/><stop offset="0.6" stop-color="#F6EAD0" stop-opacity="0.5"/>'
          '<stop offset="1" stop-color="#F8EED8" stop-opacity="0.65"/></linearGradient>'
          '<radialGradient id="sun"><stop offset="0" stop-color="#FFF8E4" stop-opacity="0.95"/><stop offset="0.35" stop-color="#FFF2D0" stop-opacity="0.5"/>'
          '<stop offset="1" stop-color="#FFF2D0" stop-opacity="0"/></radialGradient></defs>'
          f'<rect width="{BW}" height="{BH}" fill="url(#dsky)"/>'
          '<circle cx="1080" cy="170" r="220" fill="url(#sun)"/><circle cx="1080" cy="170" r="54" fill="#FFF8E8" opacity="0.9"/>')
    # far rocky hills: flat-topped mesas and ridges, one tone
    hills = '#D2B892'

    def mesa(x):
        return (f'<path d="M{x},560 L{x + 40},430 L{x + 70},420 L{x + 90},380 L{x + 210},372 L{x + 230},410 L{x + 300},430 L{x + 360},560 Z" fill="{hills}"/>')

    def ridge(x):
        return f'<path d="M{x},560 Q{x + 90},470 {x + 180},500 Q{x + 260},440 {x + 340},490 Q{x + 420},460 {x + 520},560 Z" fill="{hills}"/>'
    for x in (0, 760):
        s_ += wrap3(mesa, x)
    for x in (360, 1150):
        s_ += wrap3(ridge, x)
    s_ += f'<rect x="0" y="540" width="{BW}" height="{BH - 540}" fill="{hills}"/>'
    # the distant oasis town: flat roofs, a few domes, palms, a low wall
    town = '#C4A986'

    def oasis(x):
        out = f'<rect x="{x}" y="588" width="380" height="40" fill="{town}"/>'
        bx = x + 16
        for w, h in ((46, 42), (34, 62), (56, 36), (40, 54), (50, 44), (36, 70), (48, 40)):
            out += f'<rect x="{bx}" y="{588 - h}" width="{w}" height="{h + 4}" fill="{town}"/>'
            if h > 60:
                out += f'<path d="M{bx + 2},{588 - h} Q{bx + w / 2},{588 - h - 34} {bx + w - 2},{588 - h} Z" fill="{town}"/>'
            bx += w + 4
        for px in (x - 20, x + 120, x + 300, x + 400):
            out += (f'<path d="M{px},620 Q{px + 4},580 {px + 2},548 L{px + 6},548 Q{px + 8},580 {px + 6},620 Z" fill="#B8A07E"/>'
                    + ''.join(f'<path d="M{px + 4},548 Q{px + 4 + dx * 0.5},{538 + dy} {px + 4 + dx},{552 + dy} Q{px + 4 + dx * 0.5},{544 + dy} {px + 4},552 Z" fill="#B8A07E"/>'
                              for dx, dy in ((-30, 4), (-22, -8), (22, -8), (30, 4), (0, -14))))
        return out
    s_ += wrap3(oasis, 520)
    s_ += f'<rect x="0" y="618" width="{BW}" height="{BH - 618}" fill="#D9C29C"/>'
    s_ += f'<rect width="{BW}" height="{BH}" fill="url(#dfog)"/>'
    for _ in range(40):  # drifting sand motes
        x, y, r = rnd.uniform(0, BW), rnd.uniform(200, BH), rnd.uniform(1.5, 3)
        s_ += wrap3(lambda x, y=y, r=r: f'<circle cx="{x}" cy="{y}" r="{r}" fill="#FFF6E0" opacity="0.45"/>', x)
    (OUT / 'bg_desert_far.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{BW}" height="{BH}" viewBox="0 0 {BW} {BH}">{s_}</svg>', encoding='utf-8')


def bg_desert_near() -> None:
    """Rolling dunes, palm silhouettes and a battle camp (tents, banners) in the middle distance."""
    s_ = ('<defs><linearGradient id="dfog2" x1="0" y1="0" x2="0" y2="1">'
          '<stop offset="0" stop-color="#F2E2C2" stop-opacity="0.15"/><stop offset="0.7" stop-color="#F0DEBC" stop-opacity="0.35"/>'
          '<stop offset="1" stop-color="#F4E6C8" stop-opacity="0.55"/></linearGradient></defs>')
    dune, dune_sh = '#C9A574', '#BC976A'

    def dunes(x):
        return (f'<path d="M{x},700 Q{x + 160},610 {x + 330},650 Q{x + 470},600 {x + 620},640 Q{x + 700},660 {x + 768},700 V{BH} H{x} Z" fill="{dune}"/>'
                f'<path d="M{x + 330},650 Q{x + 400},640 {x + 470},700 V{BH} H{x + 330} Z" fill="{dune_sh}"/>')

    def palm_sil(x, h):
        c = '#AE8A60'
        out = f'<path d="M{x - 6},{700} Q{x - 2},{700 - h * 0.6} {x + 10},{700 - h} L{x + 18},{700 - h} Q{x + 6},{700 - h * 0.6} {x + 6},{700} Z" fill="{c}"/>'
        tx, ty = x + 14, 700 - h
        for a, L in ((-165, 70), (-135, 80), (-100, 56), (-70, 80), (-30, 72), (10, 56), (-200, 56)):
            r = math.radians(a)
            ex, ey = tx + math.cos(r) * L, ty + math.sin(r) * L * 0.7 + 24
            mx, my = tx + math.cos(r) * L * 0.5, ty + math.sin(r) * L * 0.55 - 8
            out += f'<path d="M{tx},{ty} Q{mx},{my - 6} {ex},{ey} Q{mx},{my + 8} {tx},{ty + 8} Z" fill="{c}"/>'
        return out

    def camp(x):
        c, flag = '#B89468', '#B07A5E'
        out = ''
        for dx, w, h in ((0, 120, 74), (150, 90, 56), (260, 140, 86), (430, 100, 60)):
            out += (f'<path d="M{x + dx},{676} L{x + dx + w / 2},{676 - h} L{x + dx + w},{676} Z" fill="{c}"/>'
                    f'<rect x="{x + dx + w / 2 - 3}" y="{676 - h - 26}" width="6" height="28" fill="{c}"/>')
        for bx in (x + 120, x + 400):
            out += (f'<rect x="{bx}" y="520" width="6" height="160" fill="{c}"/>'
                    f'<path d="M{bx + 6},526 H{bx + 50} L{bx + 40},546 L{bx + 50},566 H{bx + 6} Z" fill="{flag}"/>')
        return out
    s_ += wrap3(camp, 140)
    for x in (0, 768):
        s_ += wrap3(dunes, x)
    for x, h in ((80, 230), (640, 190), (720, 250), (1260, 210)):
        s_ += wrap3(lambda x, h=h: palm_sil(x, h), x)
    s_ += f'<rect width="{BW}" height="{BH}" fill="url(#dfog2)"/>'
    (OUT / 'bg_desert_near.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{BW}" height="{BH}" viewBox="0 0 {BW} {BH}">{s_}</svg>', encoding='utf-8')


# ============================================================================ Carrion Swarm (vulture)
def vulture() -> None:
    """A carrion vulture: dark brown body, a white ruff, a bald red head with a hooked bone beak,
    long fingered wings and bone talons. Ember eyes, no whites (a foe)."""
    C['vfeather'] = ('#5A4232', '#3E2C20')
    C['vhead'] = ('#C2644E', '#904234')
    part('v_body', (-34, -22, 70, 44),
         shape('M-28,-2 Q-24,-14 -4,-14 Q18,-16 26,-6 Q30,2 22,10 Q4,16 -16,12 Q-30,8 -28,-2 Z', 'vfeather', 'M-32,4 Q0,14 32,2 V20 H-32 Z',
               curve('M-14,-8 Q-10,-2 -14,4', C['vfeather'][1], 2.6) + curve('M-4,-10 Q0,-4 -4,2', C['vfeather'][1], 2.6) + curve('M6,-10 Q10,-4 6,2', C['vfeather'][1], 2.6))
         + shape('M14,-14 Q24,-18 30,-10 Q32,-2 26,2 Q22,-6 14,-8 Z', 'bone', 'M22,-4 H34 V4 H22 Z', curve('M18,-12 L20,-8', C['bone'][1], 2.2), sw=9))
    part('v_tail', (-30, -12, 34, 26),
         shape('M0,-4 L-26,-8 L-22,0 L-28,6 L-20,8 L-24,14 L0,6 Z', 'vfeather', 'M-30,4 H2 V16 H-30 Z', curve('M-4,0 L-20,0', C['vfeather'][1], 2.2), sw=10))
    part('v_leg', (-10, -4, 22, 30),
         shape(capsule(-3, -2, 3, 16, 3), 'bone', 'M0,-4 H4 V18 H0 Z', '', sw=8)
         + shape('M-6,16 L-8,24 L-4,20 L0,26 L2,20 L8,24 L4,15 Z', 'bone', '', curve('M-2,18 L-1,22', INK, 1.8), sw=7))

    def head(mode):
        neck = shape('M-6,6 Q-2,-6 4,-12 L10,-10 Q4,-2 4,8 Z', 'vhead', 'M2,-12 H12 V10 H2 Z', curve('M-2,0 Q2,-2 4,2', C['vhead'][1], 2), sw=10)
        skull_d = 'M0,-12 Q2,-24 14,-22 Q22,-20 22,-12 Q20,-6 12,-6 Q4,-6 0,-12 Z'
        sk = shape(skull_d, 'vhead', 'M0,-10 Q12,-4 24,-12 V-2 H0 Z', curve('M6,-18 Q8,-16 10,-18', C['vhead'][1], 2))
        open_ = mode == 'atk'
        beak = shape('M18,-18 L30,-16 Q36,-14 34,-8 L30,-10 L20,-10 Z', 'bone', 'M20,-13 H36 V-6 H20 Z', '', sw=8)
        jaw = shape('M20,-10 L30,-8 L22,-3 Z', 'bone', '', '', sw=7) if open_ else ''
        if mode == 'hurt':
            e = line(10, -16, 15, -15, EMBER_DK, 3)
        else:
            e = f'<path d="{ell(13, -16, 2.6, 2.6)}" fill="{EMBER}" stroke="{INK}" stroke-width="2.4"/>'
            e += curve('M9,-20 L17,-18', INK, 2.6) if open_ else ''
        return neck + jaw + sk + beak + e
    for m in ('idle', 'atk', 'hurt'):
        part(f'v_head_{m}', (-12, -28, 52, 42), head(m))
    # wing from the shoulder (0,0), pointing up: a broad arm and long fingered primaries
    # five long fingered primaries fanning out from the wing tip, like a soaring vulture's
    feathers = ''
    for k, a in enumerate((-128, -112, -97, -83, -70)):
        r = math.radians(a)
        bx, by = -6 + k * 4.5, -54
        L = 30 - abs(k - 1.5) * 3
        ex, ey = bx + math.cos(r) * L, by + math.sin(r) * L
        nx, ny = -math.sin(r) * 3, math.cos(r) * 3
        feathers += f'M{bx - nx},{by - ny} L{ex - nx * 0.4},{ey - ny * 0.4} Q{ex + math.cos(r) * 3},{ey + math.sin(r) * 3} {ex + nx * 0.4},{ey + ny * 0.4} L{bx + nx},{by + ny} Z '
    wing = 'M-5,2 Q-18,-20 -14,-56 L16,-58 Q18,-28 9,-4 Z'
    part('v_wing', (-44, -96, 76, 104),
         shape(feathers, 'vfeather', '', '', sw=8)
         + shape(wing, 'vfeather', 'M4,-60 H20 V4 H4 Z', curve('M-3,-8 Q-10,-30 -9,-52', C['vfeather'][1], 2.4) + curve('M4,-8 Q6,-32 6,-54', C['vfeather'][1], 2.4)
                 + curve('M-12,-40 Q0,-44 14,-42', C['vfeather'][1], 2.4), sw=10))
