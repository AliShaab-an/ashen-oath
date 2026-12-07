"""HD cartoon style test (2026-12-07): vector art for public/assets/styletest_hd/.

A readability test, not final art. Inspired by how clearly cartoon platformers read (thick
consistent black outlines on every gameplay object, flat colours with one shade, bold silhouettes,
expressive faces, foggy low-contrast backgrounds). Our own characters and palette only.

Everything is written as SVG at 4x world scale (1 world px = 4 HD px); the browser rasterises it
when the test is switched on (key 0 in level 1-1). Characters are split into parts for the cutout rig
in src/styletest/rig.ts; each part's pivot is the SVG origin (0,0), listed in parts.json.

usage: python scripts/art/styletest_hd.py
"""
import json
import math
import random
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'styletest_hd'

INK = '#120E14'  # the one outline colour
SW = 12  # outline stroke width (drawn under the fill, so 6 HD px = 1.5 world px show outside)

# palette: sand/ochre, bone, deep blue-black, ember red (+ the bronze and skin they need)
C = {
    'ochre': ('#C8924A', '#9A6632'),
    'sand': ('#D9B47A', '#B48A52'),
    'bone': ('#EDE0C4', '#C4B08C'),
    'navy': ('#25314E', '#18203A'),
    'night': ('#1A1A2C', '#101020'),
    'red': ('#C8382A', '#8E2418'),
    'skin': ('#C98A5C', '#9E623A'),
    'char': ('#3E2C30', '#2A1C20'),
    'bronze': ('#E8B860', '#B0803A'),
    'leather': ('#5A3424', '#3E2218'),
    'wood': ('#A8743E', '#7A5028'),
    'rust': ('#8E5A3A', '#6A3E26'),
}
EMBER, EMBER_HI, EMBER_DK = '#FF7A2A', '#FFD25A', '#C84A1A'

_parts: dict[str, dict] = {}
_uid = [0]


def uid() -> str:
    _uid[0] += 1
    return f'k{_uid[0]}'


def shape(d: str, col: str, shade_d: str = '', details: str = '', ink: bool = True, sw: float = SW) -> str:
    """One flat-coloured shape with an outline under it, an optional one-tone shade and details,
    both clipped to the shape."""
    base, sh = C[col] if col in C else (col, col)
    k = uid()
    stroke = f' stroke="{INK}" stroke-width="{sw}" stroke-linejoin="round" paint-order="stroke"' if ink else ''
    inner = ''
    if shade_d:
        inner += f'<path d="{shade_d}" fill="{sh}"/>'
    inner += details
    out = f'<path d="{d}" fill="{base}"{stroke}/>'
    if inner:
        out += f'<clipPath id="{k}"><path d="{d}"/></clipPath><g clip-path="url(#{k})">{inner}</g>'
    return out


def capsule(x0, y0, x1, y1, r) -> str:
    """Rounded rect path."""
    return (f'M{x0 + r},{y0} H{x1 - r} A{r},{r} 0 0 1 {x1},{y0 + r} V{y1 - r} A{r},{r} 0 0 1 {x1 - r},{y1} '
            f'H{x0 + r} A{r},{r} 0 0 1 {x0},{y1 - r} V{y0 + r} A{r},{r} 0 0 1 {x0 + r},{y0} Z')


def ell(cx, cy, rx, ry) -> str:
    return f'M{cx - rx},{cy} A{rx},{ry} 0 1 0 {cx + rx},{cy} A{rx},{ry} 0 1 0 {cx - rx},{cy} Z'


def part(name: str, box: tuple[float, float, float, float], body: str) -> None:
    """box = (x0, y0, w, h) in part space; the pivot is (0,0)."""
    x0, y0, w, h = box
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{x0} {y0} {w} {h}">'
           f'{body}</svg>')
    (OUT / f'{name}.svg').write_text(svg, encoding='utf-8')
    _parts[name] = {'w': w, 'h': h, 'ox': round(-x0 / w, 4), 'oy': round(-y0 / h, 4)}


def line(x0, y0, x1, y1, col, w, cap='round') -> str:
    return f'<path d="M{x0},{y0} L{x1},{y1}" stroke="{col}" stroke-width="{w}" stroke-linecap="{cap}" fill="none"/>'


def poly(d_pts, col, **kw) -> str:
    d = 'M' + ' L'.join(f'{x},{y}' for x, y in d_pts) + ' Z'
    return shape(d, col, **kw)


# ============================================================================ Rakan
def eye(cx, cy, rx, ry, look=1.5, ember=False, shut=False) -> str:
    if shut:  # squeezed shut: a hard dark chevron
        return (f'<path d="M{cx - rx},{cy - ry * 0.5} L{cx + rx * 0.2},{cy} L{cx - rx},{cy + ry * 0.5}" '
                f'stroke="{INK}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
    if ember:  # the cursed eye: ember with a hot core, no white
        return (f'<path d="{ell(cx, cy, rx, ry)}" fill="{EMBER}" stroke="{INK}" stroke-width="3.5"/>'
                f'<path d="{ell(cx + look * 0.5, cy, rx * 0.5, ry * 0.55)}" fill="{EMBER_HI}"/>')
    return (f'<path d="{ell(cx, cy, rx, ry)}" fill="#FFFDF4" stroke="{INK}" stroke-width="3.5"/>'
            f'<path d="{ell(cx + look, cy + 0.5, rx * 0.55, ry * 0.62)}" fill="{INK}"/>'
            f'<path d="{ell(cx + look + 1.2, cy - 1.8, 1.4, 1.4)}" fill="#FFFFFF"/>')


def rakan() -> None:
    # legs (front and back share the parts; the rig darkens the back ones)
    part('r_thigh', (-18, -16, 36, 58), shape(capsule(-10, -8, 10, 34, 10), 'navy', 'M3,-10 H14 V40 H3 Z'))
    boot = 'M-11,15 H7 Q12,15 14,20 L21,24 Q25,27 24,34 H-11 Z'
    part('r_shin', (-18, -14, 48, 55),
         shape(capsule(-9, -6, 9, 24, 9), 'navy', 'M3,-8 H12 V26 H3 Z')
         + shape(boot, 'leather', 'M-14,29 H28 V40 H-14 Z')
         + shape(capsule(-10, 9, 10, 16, 3), 'bone', 'M-12,13.5 H12 V18 H-12 Z', sw=8))

    # torso: ochre tunic, navy sash belt with a bronze buckle, navy scarf at the neck
    tunic = 'M-17,-46 Q0,-51 17,-46 L20,-12 L25,10 Q0,15 -25,10 L-20,-12 Z'
    part('r_torso', (-34, -62, 68, 84),
         shape(tunic, 'ochre', 'M7,-50 H22 L26,12 H8 Z',
               details=line(-2, -2, -4, 12, C['ochre'][1], 3) + line(12, -2, 14, 12, C['ochre'][1], 3))
         + shape(capsule(-21, -14, 21, -4, 3), 'navy', 'M-24,-7 H24 V0 H-24 Z', sw=9)
         + shape(ell(6, -9, 5, 5), 'bronze', 'M6,-16 H12 V0 H6 Z', sw=6)
         + shape('M-16,-45 Q2,-56 18,-45 Q16,-37 1,-38 Q-12,-37 -16,-45 Z', 'navy', 'M4,-56 H22 V-34 H4 Z', sw=10))

    # cape: navy, hanging from the back of the shoulders, a ragged hem
    part('r_cape', (-32, -10, 48, 82),
         shape('M-6,-2 L7,0 Q7,30 0,58 L-7,50 L-13,61 L-19,51 L-24,57 Q-22,22 -6,-2 Z', 'navy',
               'M-30,30 Q-14,40 2,30 V70 H-30 Z'))

    # red brow band tails (flutter on their own bone)
    part('r_tails', (-46, -14, 54, 30),
         shape('M2,-6 Q-14,-10 -38,-4 Q-30,0 -40,6 Q-18,4 2,4 Z', 'red', 'M-44,1 Q-20,-2 4,1 V10 H-44 Z', sw=9))

    # head: three expressions + a blink. Facing right, three-quarter view.
    def head(mode: str) -> str:
        face = shape(ell(3, -29, 25, 26), 'skin', 'M-30,-14 Q4,-2 30,-10 V2 H-30 Z')
        hair = shape('M-24,-26 Q-27,-50 -2,-55 Q20,-56 27,-42 Q8,-50 -8,-40 Q-12,-28 -16,-15 Q-24,-18 -24,-26 Z',
                     'night', 'M-30,-30 Q-16,-26 -12,-14 H-30 Z', sw=10)
        ear = shape(ell(-6, -24, 5, 7), 'skin', 'M-12,-21 H2 V-15 H-12 Z', sw=7)
        band = shape('M-24,-40 Q2,-52 28,-40 L27,-33 Q2,-44 -23,-32 Z', 'red', 'M-26,-36 Q2,-46 30,-35 V-30 H-26 Z',
                     sw=9)
        knot = shape(ell(-23, -36, 6, 6), 'red', 'M-30,-34 H-16 V-28 H-30 Z', sw=7)
        nose = f'<path d="M27,-27 Q32,-21 26,-18" stroke="{INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
        if mode == 'hurt':
            eyes = eye(14, -26, 6, 7, shut=True) + eye(25, -26, 4.4, 6.5, shut=True)
            brows = line(8, -37, 17, -34, INK, 4.5) + line(20, -34, 27, -37, INK, 4.5)
            mouth = (f'<path d="M12,-13 Q16,-17 20,-13 Q24,-17 27,-14" stroke="{INK}" stroke-width="3.5" '
                     f'fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
        elif mode == 'shout':
            eyes = eye(13, -26, 6, 6, look=2.4) + eye(24, -26.5, 4.4, 5.4, look=2, ember=True)
            brows = line(7, -36, 18, -31.5, INK, 5.5) + line(19, -31.5, 28, -35, INK, 5)
            mouth = (f'<path d="M12,-16 Q20,-19 26,-15 Q24,-6 17,-6 Q12,-8 12,-16 Z" fill="#5A1414" stroke="{INK}" '
                     f'stroke-width="3.5" stroke-linejoin="round"/><path d="M13.5,-15 H25" stroke="#FFFDF4" stroke-width="2.5"/>')
        else:
            shut = mode == 'blink'
            eyes = (eye(13, -26, 6, 7.5, shut=shut) if not shut else line(8, -25, 18, -25, INK, 3.5)) + (
                eye(24, -26.5, 4.4, 6.8, ember=True) if not shut else line(21, -25, 27, -25, EMBER_DK, 3.5))
            brows = line(7, -36, 18, -33, INK, 5) + line(19, -33, 28, -36, INK, 4.5)
            mouth = line(15, -13, 23, -14, INK, 3.5)
        return face + ear + hair + band + knot + nose + eyes + brows + mouth

    for m in ('idle', 'blink', 'shout', 'hurt'):
        part(f'r_head_{m}', (-36, -64, 72, 72), head(m))

    # arms: the back arm (sleeve + bare hand), the front arm is the cursed one (charred, ember cracks)
    part('r_uarm_b', (-16, -14, 32, 50), shape(capsule(-8, -6, 8, 28, 8), 'ochre', 'M2,-8 H12 V30 H2 Z'))
    part('r_farm_b', (-16, -13, 32, 50),
         shape(capsule(-7, -5, 7, 22, 7), 'skin', 'M2,-7 H10 V24 H2 Z')
         + shape(ell(0, 26, 8, 8), 'skin', 'M-10,28 H10 V36 H-10 Z', sw=10))
    cracks = (f'<path d="M-3,2 L2,8 L-2,14 L3,20" stroke="{EMBER}" stroke-width="3" fill="none" '
              f'stroke-linecap="round" stroke-linejoin="round"/>')
    part('r_uarm_f', (-18, -18, 36, 54),
         shape(capsule(-8, -6, 8, 28, 8), 'char', 'M2,-8 H12 V30 H2 Z', details=cracks)
         + shape('M-10,4 Q-10,-8 0,-8 Q10,-8 10,4 Q0,1 -10,4 Z', 'ochre', 'M-12,0 H12 V8 H-12 Z', sw=9))
    part('r_farm_f', (-18, -13, 36, 54),
         shape(capsule(-8, -5, 8, 22, 8), 'char', 'M2,-7 H12 V24 H2 Z',
               details=f'<path d="M-2,-2 L2,5 L-3,11" stroke="{EMBER}" stroke-width="3" fill="none" stroke-linecap="round"/>')
         + shape(capsule(-9, 11, 9, 18, 3), 'bronze', 'M-11,15 H11 V20 H-11 Z', sw=8)
         + shape(ell(0, 27, 9.5, 9), 'char', 'M-12,29 H12 V38 H-12 Z',
                 details=f'<path d="M-5,22 L0,27 L5,23" stroke="{EMBER_HI}" stroke-width="2.5" fill="none" stroke-linecap="round"/>'))
    # soft ember glow (no outline, drawn additive over the cursed arm)
    part('r_glow', (-40, -40, 80, 80),
         '<defs><radialGradient id="g"><stop offset="0" stop-color="#FFB040" stop-opacity="0.9"/>'
         '<stop offset="0.4" stop-color="#FF6A20" stop-opacity="0.45"/><stop offset="1" stop-color="#FF4A10" stop-opacity="0"/>'
         '</radialGradient></defs><circle cx="0" cy="0" r="40" fill="url(#g)"/>')

    # khopesh: grip at (0,0), blade forward (+x) with the hooked crescent
    part('r_khopesh', (-22, -40, 92, 56),
         shape(capsule(-14, -4, 9, 4, 4), 'leather', 'M-16,1 H11 V6 H-16 Z', sw=9)
         + shape('M8,-4 L28,-4 Q52,-6 62,-30 Q60,-4 34,6 L8,5 Z', 'bronze', 'M10,1 L36,2 Q56,-6 64,-30 V10 H10 Z',
                 details=f'<path d="M30,-4 Q50,-7 60,-26" stroke="#FFF2C8" stroke-width="3" fill="none" stroke-linecap="round"/>')
         + shape(capsule(5, -8, 11, 8, 3), 'bronze', 'M8,-10 H14 V10 H8 Z', sw=7))

    # swing smear: a white crescent with an ember edge (no outline), pivot at the swing centre
    def arc(r0, r1, a0, a1):
        p = []
        for i in range(25):
            a = math.radians(a0 + (a1 - a0) * i / 24)
            w = math.sin(math.pi * i / 24) ** 0.7
            p.append((math.cos(a) * (r0 + (r1 - r0) * w), math.sin(a) * (r0 + (r1 - r0) * w)))
        for i in range(24, -1, -1):
            a = math.radians(a0 + (a1 - a0) * i / 24)
            p.append((math.cos(a) * r0, math.sin(a) * r0))
        return 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in p) + ' Z'

    part('r_smear', (-90, -90, 180, 180),
         f'<path d="{arc(52, 84, -80, 70)}" fill="{EMBER}" opacity="0.85"/>'
         f'<path d="{arc(52, 78, -76, 66)}" fill="#FFF6E0"/>')


# ============================================================================ Sand Husk
def husk() -> None:
    wrap = lambda ys, x0, x1: ''.join(line(x0, y, x1, y + 3, C['bone'][1], 2.5) for y in ys)  # noqa: E731
    part('h_thigh', (-16, -14, 32, 48), shape(capsule(-9, -6, 9, 26, 9), 'bone', 'M2,-8 H12 V30 H2 Z',
                                               details=wrap((2, 12), -10, 10)))
    part('h_shin', (-16, -12, 44, 44),
         shape(capsule(-8, -4, 8, 20, 8), 'bone', 'M2,-6 H12 V22 H2 Z', details=wrap((4,), -9, 9))
         + shape('M-10,14 H6 Q14,14 18,22 Q20,26 18,26 H-10 Z', 'sand', 'M-12,22 H22 V30 H-12 Z'))
    # hunched torso: a big wrapped back leaning forward, sand caked on the shoulders, a frayed loincloth
    torso = 'M-16,4 Q-24,-24 -12,-44 Q4,-58 24,-48 Q34,-38 28,-20 Q22,-4 14,4 Z'
    part('h_torso', (-34, -66, 76, 86),
         shape(torso, 'bone', 'M-30,-14 Q0,-6 32,-24 V10 H-30 Z',
               details=wrap((-40, -30, -20, -10), -24, 30) + '<path d="M-10,-50 Q8,-58 26,-46 Q14,-44 0,-40 Z" fill="#D9B47A"/>')
         + shape('M-14,0 H14 L12,14 L6,10 L2,16 L-4,10 L-10,15 Z', 'rust', 'M-16,8 H16 V18 H-16 Z', sw=9))

    def head(mode: str) -> str:
        skull = shape('M-14,-4 Q-20,-22 -6,-34 Q10,-40 20,-28 Q26,-18 22,-6 Q12,2 -14,-4 Z', 'bone',
                      'M-20,-12 Q4,-4 28,-14 V6 H-20 Z', details=wrap((-30, -22), -16, 24))
        sock = (f'<path d="{ell(6, -18, 5, 5.5)}" fill="{INK}"/><path d="{ell(16, -18, 4, 5)}" fill="{INK}"/>')
        if mode == 'hurt':
            pupils = line(3, -18, 9, -18, EMBER_DK, 3) + line(13.5, -18, 18.5, -18, EMBER_DK, 3)
            jaw = shape('M2,-8 Q12,-6 20,-9 L19,-2 Q10,0 3,-2 Z', INK, ink=False)
        elif mode == 'atk':
            pupils = (f'<path d="{ell(7.5, -18, 3, 3)}" fill="{EMBER}"/><path d="{ell(17, -18, 2.4, 2.8)}" fill="{EMBER}"/>'
                      f'<path d="{ell(8, -18.5, 1.3, 1.3)}" fill="{EMBER_HI}"/>')
            jaw = (f'<path d="M1,-9 Q12,-7 22,-10 L20,6 Q10,9 3,4 Z" fill="#3A1414" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'
                   + ''.join(f'<path d="M{x},-8.5 l2,4 l2,-4 Z" fill="#EDE0C4"/>' for x in (4, 9, 14)))
        else:
            pupils = (f'<path d="{ell(7, -18, 2.6, 2.6)}" fill="{EMBER}"/><path d="{ell(16.5, -18, 2.2, 2.6)}" fill="{EMBER}"/>')
            jaw = line(4, -6, 19, -8, INK, 3.5) + ''.join(line(x, -8.5, x, -4.5, INK, 2) for x in (8, 12, 16))
        brow = line(1, -26, 11, -22, INK, 4.5) + line(13, -22, 21, -25, INK, 4)
        return skull + sock + pupils + jaw + brow

    for m in ('idle', 'atk', 'hurt'):
        part(f'h_head_{m}', (-28, -46, 58, 58), head(m))
    part('h_uarm', (-14, -12, 28, 46), shape(capsule(-7, -5, 7, 26, 7), 'bone', 'M2,-7 H10 V28 H2 Z', details=wrap((4, 14), -8, 8)))
    part('h_farm', (-16, -12, 34, 52),
         shape(capsule(-6, -4, 6, 22, 6), 'bone', 'M1.5,-6 H9 V24 H1.5 Z', details=wrap((6,), -7, 7))
         + shape('M-8,20 Q0,16 8,20 L10,30 L5,27 L3,34 L-1,28 L-5,33 L-7,27 Z', 'bone', 'M-10,27 H12 V36 H-10 Z', sw=9))
    # a notched bronze blade, grip at (0,0), blade forward
    part('h_blade', (-14, -22, 74, 36),
         shape(capsule(-10, -3.5, 6, 3.5, 3), 'leather', '', sw=8)
         + shape('M5,-7 L46,-11 Q58,-9 60,-2 L48,1 L44,-3 L38,3 L5,6 Z', 'bronze', 'M5,0 L60,-2 V8 H5 Z',
                 details=line(10, -5, 46, -9, '#FFF2C8', 2.5) + f'<path d="{ell(30, -2, 3, 2)}" fill="{C["rust"][0]}"/>'))


# ============================================================================ Cursed Archer
def archer() -> None:
    part('a_shin', (-14, -10, 40, 40),
         shape(capsule(-6, -4, 6, 18, 6), 'bone', 'M1.5,-6 H9 V20 H1.5 Z')
         + shape('M-8,12 H5 Q12,12 15,19 Q16,22 14,22 H-8 Z', 'leather', 'M-10,18 H18 V26 H-10 Z', sw=9))
    # long ragged robe from the shoulders to the shins, a red sash
    robe = 'M-12,-48 Q4,-54 16,-46 L22,-4 L27,20 L18,16 L14,24 L6,17 L0,25 L-6,17 L-12,23 L-16,14 L-24,18 L-18,-6 Z'
    part('a_robe', (-34, -64, 66, 98),
         shape(robe, 'navy', 'M6,-56 H30 V30 H8 Z',
               details=line(-4, -8, -8, 18, C['navy'][1], 3) + line(10, -10, 12, 14, '#33406A', 3))
         + shape('M-17,-14 Q4,-8 21,-14 L22,-6 Q4,0 -18,-6 Z', 'red', 'M-20,-8 H24 V0 H-20 Z', sw=9)
         + shape('M-18,-10 L-26,4 L-20,6 L-15,-6 Z', 'red', '', sw=7))

    def head(mode: str) -> str:
        hood = shape('M-20,-6 Q-26,-30 -8,-46 Q12,-54 24,-38 Q30,-26 26,-10 Q18,0 -20,-6 Z', 'navy',
                     'M-28,-26 Q-16,-20 -10,-4 H-28 Z')
        face = shape('M4,-34 Q22,-36 23,-22 Q24,-10 14,-6 Q4,-6 2,-14 Q0,-26 4,-34 Z', 'bone', 'M2,-14 Q14,-10 26,-16 V0 H2 Z')
        if mode == 'hurt':
            eyes = line(8, -24, 13, -24, EMBER_DK, 3.5) + line(16, -24, 20, -24, EMBER_DK, 3.5)
            mouth = line(9, -12, 18, -13, INK, 3.5)
        elif mode == 'aim':
            eyes = (f'<path d="M7,-26 L14,-24 L7,-22 Z" fill="{EMBER}" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/>'
                    f'<path d="M16,-24.5 L21,-24 L16,-22 Z" fill="{EMBER}" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/>')
            mouth = line(9, -12, 18, -11, INK, 3.5)
        else:
            eyes = (f'<path d="{ell(10, -24, 3.2, 3.6)}" fill="{EMBER}" stroke="{INK}" stroke-width="2.5"/>'
                    f'<path d="{ell(18.5, -24, 2.6, 3.2)}" fill="{EMBER}" stroke="{INK}" stroke-width="2.5"/>'
                    f'<path d="{ell(10.6, -24.6, 1.2, 1.2)}" fill="{EMBER_HI}"/>')
            mouth = line(9, -12, 18, -12, INK, 3.5) + line(12, -13.5, 12, -10, INK, 2) + line(15, -13.5, 15, -10, INK, 2)
        brow = line(5, -31, 14, -28, INK, 4.5)
        return hood + face + eyes + mouth + brow

    for m in ('idle', 'aim', 'hurt'):
        part(f'a_head_{m}', (-34, -60, 66, 66), head(m))
    part('a_uarm', (-13, -12, 26, 44), shape(capsule(-6, -5, 6, 24, 6), 'navy', 'M1.5,-7 H9 V26 H1.5 Z'))
    part('a_farm', (-13, -11, 26, 46),
         shape(capsule(-5, -4, 5, 20, 5), 'bone', 'M1,-6 H8 V22 H1 Z')
         + shape(ell(0, 23, 6.5, 6.5), 'bone', 'M-8,25 H8 V32 H-8 Z', sw=9))

    # bow: grip at (0,0), limbs up and down (the arm holds it out in front), string on the back
    def bow(drawn: bool) -> str:
        limb = 'M0,-6 Q12,-26 2,-52 L-4,-50 Q4,-26 -6,-6 Z'
        limb2 = 'M0,6 Q12,26 2,52 L-4,50 Q4,26 -6,6 Z'
        sx = -26 if drawn else -3
        s = f'<path d="M-1,-51 L{sx},0 L-1,51" stroke="#EDE0C4" stroke-width="2.5" fill="none"/>'
        return (s + shape(limb, 'wood', 'M2,-56 H14 V-4 H2 Z', sw=9) + shape(limb2, 'wood', 'M2,4 H14 V56 H2 Z', sw=9)
                + shape(capsule(-6, -8, 4, 8, 3), 'leather', '', sw=8))

    part('a_bow', (-34, -62, 56, 124), bow(False))
    part('a_bow_drawn', (-34, -62, 56, 124), bow(True))
    # the arrow (shown nocked while aiming): from the string forward
    part('a_arrow', (-34, -10, 92, 20),
         line(-26, 0, 46, 0, INK, 8, 'butt') + line(-26, 0, 46, 0, C['wood'][0], 3.5, 'butt')
         + shape('M44,-6 L56,0 L44,6 Z', 'bone', '', sw=6)
         + shape('M-28,-6 L-18,0 L-28,6 L-24,0 Z', 'red', '', sw=5))


# ============================================================================ tomb tileset
T = 64  # tile size (HD px)
G = 2  # gutter per side (bleed for linear filtering)
CELL = T + 2 * G
BAND = 10  # outline band width inside a tile
STONE, STONE_SH, CAP, CAP_SH = '#7E5C3E', '#664830', '#D9BE8C', '#B79A68'


def tile(mask: int, corners: int) -> str:
    """mask bits: 1 N, 2 E, 4 S, 8 W solid; corners bits: 1 NE, 2 SE, 4 SW, 8 NW solid."""
    n, e, s, w = (mask & 1, mask & 2, mask & 4, mask & 8)
    ext = 24  # solid sides extend past the tile so their outline is clipped away
    x0, y0 = (-ext if w else 0), (-ext if n else 0)
    x1, y1 = (T + ext if e else T), (T + ext if s else T)
    R = 14
    rnw = R if (not n and not w) else 0
    rne = R if (not n and not e) else 0
    rse = R if (not s and not e) else 0
    rsw = R if (not s and not w) else 0
    d = (f'M{x0 + rnw},{y0} H{x1 - rne} ' + (f'A{rne},{rne} 0 0 1 {x1},{y0 + rne} ' if rne else '')
         + f'V{y1 - rse} ' + (f'A{rse},{rse} 0 0 1 {x1 - rse},{y1} ' if rse else '')
         + f'H{x0 + rsw} ' + (f'A{rsw},{rsw} 0 0 1 {x0},{y1 - rsw} ' if rsw else '')
         + f'V{y0 + rnw} ' + (f'A{rnw},{rnw} 0 0 1 {x0 + rnw},{y0} ' if rnw else '') + 'Z')
    k = uid()
    body = f'<clipPath id="{k}"><path d="{d}"/></clipPath><path d="{d}" fill="{STONE}"/><g clip-path="url(#{k})">'
    # bricks: 32x16, staggered; seams in the shade colour (the pattern repeats every tile)
    for row in range(-1, 5):
        y = row * 16
        body += f'<rect x="-4" y="{y + 13}" width="{T + 8}" height="3" fill="{STONE_SH}"/>'
        off = 0 if row % 2 == 0 else 16
        for bx in range(-32 + off, T + 32, 32):
            body += f'<rect x="{bx}" y="{y}" width="3" height="16" fill="{STONE_SH}"/>'
    if not n:  # a pale sandstone lip on every top
        body += f'<rect x="-30" y="0" width="{T + 60}" height="20" fill="{CAP}"/><rect x="-30" y="15" width="{T + 60}" height="5" fill="{CAP_SH}"/>'
    if not s:  # undersides fall into shadow
        body += f'<rect x="-30" y="{T - 16}" width="{T + 60}" height="16" fill="{STONE_SH}"/>'
    body += '</g>'
    body += f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{BAND * 2}"/>'
    # inner corners: diagonal open, both sides solid -> close the outline with a rounded notch
    for bit, (cx, cy), need in ((1, (T, 0), n and e), (2, (T, T), s and e), (4, (0, T), s and w), (8, (0, 0), n and w)):
        if need and not (corners & bit):
            body += f'<circle cx="{cx}" cy="{cy}" r="{BAND + 2}" fill="{INK}"/>'
    return body


def plank(kind: str) -> str:
    """One-way wooden ledge: kind in single/left/mid/right."""
    lo = 0 if kind in ('mid', 'right') else 6
    hi = T if kind in ('mid', 'left') else T - 6
    x0 = -G - 4 if kind in ('mid', 'right') else lo
    x1 = T + G + 4 if kind in ('mid', 'left') else hi
    d = f'M{x0},4 H{x1} V22 H{x0} Z' if kind == 'mid' else capsule(x0, 4, x1, 22, 4)
    out = shape(d, 'wood', f'M{x0 - 4},15 H{x1 + 4} V30 H{x0 - 4} Z',
                details=''.join(f'<circle cx="{x}" cy="11" r="2.2" fill="{C["wood"][1]}"/>' for x in (12, 52)), sw=BAND * 2 - 4)
    if kind in ('left', 'single'):
        out += shape('M12,20 L22,20 L14,40 L8,40 Z', 'wood', '', sw=8)
    if kind in ('right', 'single'):
        out += shape('M42,20 L52,20 L56,40 L50,40 Z', 'wood', '', sw=8)
    return out


def tileset() -> None:
    cols, rows = 16, 17
    body = ''
    for i in range(256):
        cx, cy = (i % cols) * CELL + G, (i // cols) * CELL + G
        k = uid()
        body += (f'<clipPath id="{k}"><rect x="{-G}" y="{-G}" width="{CELL}" height="{CELL}"/></clipPath>'
                 f'<g transform="translate({cx},{cy})" clip-path="url(#{k})">{tile(i & 15, i >> 4)}</g>')
    for j, kind in enumerate(('single', 'left', 'mid', 'right')):
        cx, cy = j * CELL + G, 16 * CELL + G
        k = uid()
        body += (f'<clipPath id="{k}"><rect x="{-G}" y="{-G}" width="{CELL}" height="{CELL}"/></clipPath>'
                 f'<g transform="translate({cx},{cy})" clip-path="url(#{k})">{plank(kind)}</g>')
    W, H = cols * CELL, rows * CELL
    (OUT / 'tiles_tomb.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{body}</svg>', encoding='utf-8')
    _parts['tiles_tomb'] = {'w': W, 'h': H, 'tile': T, 'margin': G, 'spacing': 2 * G, 'cols': cols, 'plankRow': 16}


# ============================================================================ foggy backgrounds
BW, BH = 1536, 864


def wrap3(fn, x: float) -> str:
    """Draw an element at x and its copies one picture to the left and right (seamless repeat)."""
    return fn(x) + fn(x - BW) + fn(x + BW)


def bg_far() -> None:
    rnd = random.Random(7)
    s = ('<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">'
         '<stop offset="0" stop-color="#1B2033"/><stop offset="0.55" stop-color="#2E3346"/><stop offset="1" stop-color="#4A4A52"/>'
         '</linearGradient><linearGradient id="fog" x1="0" y1="0" x2="0" y2="1">'
         '<stop offset="0" stop-color="#8C8A88" stop-opacity="0"/><stop offset="0.6" stop-color="#8C8A88" stop-opacity="0.35"/>'
         '<stop offset="1" stop-color="#8C8A88" stop-opacity="0.15"/></linearGradient></defs>'
         f'<rect width="{BW}" height="{BH}" fill="url(#sky)"/>')
    # a far hall: tall columns carrying arches, flat and pale-blue (no outlines, low contrast)
    far = '#3A4056'
    for i in range(8):
        x = i * 192 + 40
        s += wrap3(lambda x: (f'<rect x="{x}" y="120" width="56" height="{BH}" fill="{far}"/>'
                              f'<rect x="{x - 10}" y="104" width="76" height="22" fill="{far}"/>'
                              f'<path d="M{x + 56},180 Q{x + 124},90 {x + 192},180 V120 H{x + 56} Z" fill="{far}"/>'), x)
    s += f'<rect x="0" y="0" width="{BW}" height="110" fill="{far}"/>'
    # a seated guardian statue in the haze (our own design: a hooded Oathguard with a khopesh)
    def statue(x):
        c = '#454A60'
        return (f'<path d="M{x},700 L{x + 20},420 Q{x + 60},330 {x + 110},420 L{x + 130},700 Z" fill="{c}"/>'
                f'<circle cx="{x + 65}" cy="350" r="52" fill="{c}"/>'
                f'<path d="M{x + 18},370 Q{x + 65},250 {x + 112},370 Q{x + 65},330 {x + 18},370 Z" fill="{c}"/>'
                f'<path d="M{x + 120},520 Q{x + 200},500 {x + 210},440 Q{x + 190},480 {x + 126},480 Z" fill="{c}"/>'
                f'<rect x="{x - 30}" y="690" width="190" height="200" fill="{c}"/>')
    s += wrap3(statue, 560)
    # dust motes and a soft light shaft
    s += '<path d="M700,0 L860,0 L1180,864 L900,864 Z" fill="#C8B490" opacity="0.07"/>'
    for _ in range(60):
        x, y, r = rnd.uniform(0, BW), rnd.uniform(0, BH), rnd.uniform(1.5, 3.5)
        s += wrap3(lambda x, y=y, r=r: f'<circle cx="{x}" cy="{y}" r="{r}" fill="#B8AC94" opacity="0.25"/>', x)
    s += f'<rect width="{BW}" height="{BH}" fill="url(#fog)"/>'
    (OUT / 'bg_far.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{BW}" height="{BH}" viewBox="0 0 {BW} {BH}">{s}</svg>', encoding='utf-8')


def bg_near() -> None:
    s = ('<defs><linearGradient id="fog2" x1="0" y1="0" x2="0" y2="1">'
         '<stop offset="0" stop-color="#6E6C70" stop-opacity="0"/><stop offset="0.7" stop-color="#7A7674" stop-opacity="0.35"/>'
         '<stop offset="1" stop-color="#8A847C" stop-opacity="0.6"/></linearGradient></defs>')
    near, trim = '#2A2E40', '#34384C'

    def pillar(x):
        return (f'<rect x="{x}" y="0" width="84" height="{BH}" fill="{near}"/>'
                f'<rect x="{x - 14}" y="70" width="112" height="26" fill="{trim}"/>'
                f'<rect x="{x - 14}" y="{BH - 120}" width="112" height="30" fill="{trim}"/>'
                + ''.join(f'<rect x="{x + 10}" y="{y}" width="64" height="6" fill="#262A3A"/>' for y in range(140, BH - 140, 90)))

    def banner(x):  # a faded ember-red cloth with the oath sign
        return (f'<path d="M{x},96 H{x + 70} V330 L{x + 35},300 L{x},330 Z" fill="#5A3434"/>'
                f'<circle cx="{x + 35}" cy="190" r="16" fill="none" stroke="#7A4A40" stroke-width="6"/>')

    def chain(x):
        return ''.join(f'<rect x="{x}" y="{y}" width="10" height="22" rx="5" fill="none" stroke="#2E3244" stroke-width="5"/>'
                       for y in range(0, 300, 26))
    for x in (120, 760, 1220):
        s += wrap3(pillar, x)
    for x in (230, 1100):
        s += wrap3(banner, x)
    for x in (480, 980, 1420):
        s += wrap3(chain, x)
    s += f'<rect width="{BW}" height="{BH}" fill="url(#fog2)"/>'
    (OUT / 'bg_near.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{BW}" height="{BH}" viewBox="0 0 {BW} {BH}">{s}</svg>', encoding='utf-8')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    rakan()
    husk()
    archer()
    tileset()
    bg_far()
    bg_near()
    (OUT / 'parts.json').write_text(json.dumps(_parts, indent=1), encoding='utf-8')
    print(len(_parts), 'parts ->', OUT)
