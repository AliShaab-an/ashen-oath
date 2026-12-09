"""Ashen Oath art (the final style, see docs/ART_STYLE.md): vector characters for public/assets/hd/.

Round 1 (2026-12-07): Rakan, Sand Husk, Cursed Archer as cutout rigs, a tomb tileset, two foggy layers.
Round 2 (2026-12-07): everything visible in 1-1 in ONE style. Interior line work on every character
(folds, wraps, belts, buckles, straps, stitching) with exactly one shadow tone per colour; five more
rigs (Shieldbearer, Tomb Bat, Desert Jackal, Sand Cobra, Dune Scorpion); brighter, hazier backdrops
with light shafts; and every other texture (terrain, back walls, props, decor, traps, pickups, Sefa,
portraits, effects, HUD icons) from styletest_hd_world.py.

Our own characters and palette (sand/ochre, bone, deep blue-black, ember red); nothing is copied or
traced from any reference. Character parts: SVG at 4x world scale, pivot = SVG origin (parts.json).
World sheets: same frames as the pixel textures, in a grid (sheets.json).

usage: python scripts/art/hd_chars.py   (also writes everything in hd_world.py)
"""
import json
import math
import random
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'hd'
DATA = Path(__file__).resolve().parents[2] / 'src' / 'hd'

INK = '#120E14'  # the one outline colour
SW = 13  # character outline (under the fill: 6.5 HD px = 1.6 world px show outside)
IL = 3.2  # interior line work
ST = 2.4  # stitching

# palette: sand/ochre, bone, deep blue-black, ember red (+ the bronze and skin they need); one shade each
C = {
    'ochre': ('#C08A44', '#8E5E2C'),
    'sand': ('#D2AE74', '#A88450'),
    'bone': ('#E6D8B8', '#B8A27E'),
    'navy': ('#22304E', '#151E36'),
    'night': ('#18182A', '#0E0E1C'),
    'red': ('#BE3426', '#842016'),
    'skin': ('#C98A5C', '#9A5E38'),
    'char': ('#3A2A2E', '#24181C'),
    'bronze': ('#E2AE52', '#A87830'),
    'leather': ('#5A3424', '#3A2016'),
    'wood': ('#9C6A38', '#6E4622'),
    'rust': ('#8E5A3A', '#663C24'),
    'plum': ('#4E3462', '#33204A'),
    'membrane': ('#7A5690', '#56386C'),
    'stone': ('#857462', '#5E5042'),
    'gold': ('#F2C440', '#C08A1E'),
    'steel': ('#DCE2EC', '#98A2B4'),
    'iron': ('#7A8290', '#4E5562'),
    # Rakan v2: a green turban and litham, a cream thobe (one tan shade), a brown aba, a dark sash
    'robe': ('#E8DABB', '#BDA77C'),
    'turban': ('#3E8A48', '#2A6234'),
    'aba': ('#8A6440', '#614527'),
    'sash': ('#4B3322', '#33200F'),
    'turbanhi': ('#8FD09A', '#8FD09A'),  # the turban's stitch light (swapped per armor)
    'abahi': ('#C09A70', '#C09A70'),
}
EMBER, EMBER_HI, EMBER_DK = '#FF7A2A', '#FFD25A', '#C84A1A'

_parts: dict[str, dict] = {}
_uid = [0]


def uid() -> str:
    _uid[0] += 1
    return f'k{_uid[0]}'


def shape(d: str, col: str, shade_d: str = '', details: str = '', ink: bool = True, sw: float = SW) -> str:
    """One flat-coloured shape with an outline under it, one shade tone and details (clipped)."""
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
    return (f'M{x0 + r},{y0} H{x1 - r} A{r},{r} 0 0 1 {x1},{y0 + r} V{y1 - r} A{r},{r} 0 0 1 {x1 - r},{y1} '
            f'H{x0 + r} A{r},{r} 0 0 1 {x0},{y1 - r} V{y0 + r} A{r},{r} 0 0 1 {x0 + r},{y0} Z')


def ell(cx, cy, rx, ry) -> str:
    return f'M{cx - rx},{cy} A{rx},{ry} 0 1 0 {cx + rx},{cy} A{rx},{ry} 0 1 0 {cx - rx},{cy} Z'


def part(name: str, box: tuple[float, float, float, float], body: str) -> None:
    x0, y0, w, h = box
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{x0} {y0} {w} {h}">'
           f'{body}</svg>')
    (OUT / f'{name}.svg').write_text(svg, encoding='utf-8')
    _parts[name] = {'w': w, 'h': h, 'ox': round(-x0 / w, 4), 'oy': round(-y0 / h, 4)}


def line(x0, y0, x1, y1, col, w, cap='round') -> str:
    return f'<path d="M{x0},{y0} L{x1},{y1}" stroke="{col}" stroke-width="{w}" stroke-linecap="{cap}" fill="none"/>'


def curve(d, col=INK, w=IL, dash='') -> str:
    da = f' stroke-dasharray="{dash}"' if dash else ''
    return f'<path d="{d}" stroke="{col}" stroke-width="{w}" fill="none" stroke-linecap="round" stroke-linejoin="round"{da}/>'


def stitch(d, col=None) -> str:
    return curve(d, col or '#F0E2C0', ST, '3.5 3.5')


def rivet(x, y, r=2.2, col='bronze') -> str:
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{C[col][0]}" stroke="{INK}" stroke-width="1.6"/>'


def eye(cx, cy, rx, ry, look=1.5, ember=False, shut=False) -> str:
    if shut:
        return (f'<path d="M{cx - rx},{cy - ry * 0.5} L{cx + rx * 0.2},{cy} L{cx - rx},{cy + ry * 0.5}" '
                f'stroke="{INK}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
    if ember:
        return (f'<path d="{ell(cx, cy, rx, ry)}" fill="{EMBER}" stroke="{INK}" stroke-width="3.5"/>'
                f'<path d="{ell(cx + look * 0.5, cy, rx * 0.5, ry * 0.55)}" fill="{EMBER_HI}"/>')
    return (f'<path d="{ell(cx, cy, rx, ry)}" fill="#FFFDF4" stroke="{INK}" stroke-width="3.5"/>'
            f'<path d="{ell(cx + look, cy + 0.5, rx * 0.55, ry * 0.62)}" fill="{INK}"/>'
            f'<path d="{ell(cx + look + 1.2, cy - 1.8, 1.4, 1.4)}" fill="#FFFFFF"/>')


# ============================================================================ Rakan
def rakan() -> None:
    """Rakan v2: a green turban whose tail wraps his face as a litham (only the eyes and brows show), a long
    cream thobe with side slits (the skirt is on the thighs, so leg swings stay readable), a dark brown sash,
    a short brown aba over the shoulders, dark leather boots. One tan shadow tone, thick ink outline."""
    # legs: the thobe's skirt lives on the thigh (and the top of the shin), so each leg swings its own panel
    part('r_thigh', (-18, -16, 36, 58),
         shape('M-12,-8 Q-14,12 -12,31 Q0,35 14,32 Q15,12 12,-8 Z', 'robe', 'M3,-10 H18 V40 H3 Z',
               curve('M-6,4 Q-3,14 -6,26') + curve('M2,6 Q5,16 2,28', C['robe'][1], 2.6) + curve('M-13,-2 Q-9,0 -5,-2', C['robe'][1], 2.4), sw=11))
    part('r_shin', (-18, -14, 48, 55),
         shape('M-9,4 H9 L10,20 Q15,20 18,23 L23,26 Q27,29 26,35 H-12 V28 Z', 'leather', 'M-14,29 H28 V40 H-14 Z',
               curve('M-8,10 H9') + curve('M-10,15 H10', C['leather'][1], 2.2) + curve('M10,22 Q15,24 21,28') + stitch('M-6,24 H8', '#A8704A'))
         + shape('M-13,-6 H13 L14,9 Q7,15 0,11 Q-7,16 -14,9 Z', 'robe', 'M4,-8 H18 V20 H4 Z',
                 curve('M-4,-2 Q-2,4 -4,8') + curve('M5,-2 Q7,4 5,9', C['robe'][1], 2.4) + curve('M-12,6 Q0,12 12,6', C['robe'][1], 2.4), sw=10))

    robe = 'M-17,-46 Q0,-51 17,-46 L21,-12 L24,14 Q0,19 -24,14 L-21,-12 Z'
    part('r_torso', (-34, -62, 68, 84),
         shape(robe, 'robe', 'M7,-50 H24 L28,16 H8 Z',
               curve('M-12,-34 Q-9,-24 -12,-14') + curve('M-3,-30 L-3,8', C['robe'][1], 2.4)
               + ''.join(f'<circle cx="-3" cy="{y}" r="1.7" fill="{C["robe"][1]}" stroke="{INK}" stroke-width="1.2"/>' for y in (-24, -4))
               + curve('M-20,6 Q-12,10 -4,8', C['robe'][1], 2.4) + curve('M8,2 Q14,5 20,3', C['robe'][1], 2.4))
         # the sash: a wrap round the waist, a knot at the front and two short ends
         + shape('M6,-6 L14,4 L9,12 L4,3 Z M10,-6 L20,2 L17,10 L10,2 Z', 'sash', 'M12,-4 H22 V12 H12 Z', '', sw=8)
         + shape(capsule(-22, -15, 22, -3, 3), 'sash', 'M-24,-7 H24 V0 H-24 Z', curve('M-18,-12 L-16,-4') + curve('M-4,-12 L-2,-4') + curve('M10,-12 L12,-4'), sw=9)
         + shape(ell(5, -9, 5.5, 6), 'sash', 'M3,-6 H12 V0 H3 Z', curve('M1,-12 L9,-6', INK, 2.2), sw=8)
         # the aba: a short brown mantle over the shoulders with a V opening
         + shape('M-25,-29 Q-27,-49 0,-53 Q27,-49 25,-29 L22,-21 L11,-24 L2,-31 L-9,-24 L-22,-21 Z', 'aba', 'M9,-56 H30 V-18 H9 Z',
                 curve('M-17,-44 Q-19,-34 -16,-25') + curve('M16,-44 Q19,-34 17,-26') + curve('M-22,-23 L22,-23', C['aba'][1], 2.4)
                 + stitch('M-14,-47 Q0,-51 14,-47', C['abahi'][0]), sw=10))
    # a short back-cloak (the aba hanging behind): it follows the torso with a delay
    part('r_cape', (-32, -10, 48, 82),
         shape('M-6,-2 L7,0 Q9,16 5,30 L-2,25 L-9,34 L-15,26 L-21,30 Q-20,12 -6,-2 Z', 'aba',
               'M-28,24 Q-14,34 2,26 V44 H-28 Z', curve('M-4,6 Q-6,18 -8,28') + curve('M2,8 Q1,18 -2,26') + curve('M-12,10 Q-15,20 -16,26')))
    # the loose end of the turban cloth, fluttering behind the head
    part('r_tails', (-46, -14, 54, 30),
         shape('M2,-6 Q-14,-10 -38,-3 L-31,0 L-40,7 Q-18,5 2,4 Z', 'turban', 'M-44,1 Q-20,-2 4,1 V10 H-44 Z',
               curve('M-6,-2 Q-18,-3 -30,-1') + curve('M-10,2 Q-22,3 -32,3', C['turban'][1], 2.2), sw=9))

    def head(mode: str) -> str:
        face = shape(ell(3, -29, 25, 26), 'skin', 'M-30,-14 Q4,-2 30,-10 V2 H-30 Z', '')
        # the back of the face is wrapped too: only a strip across the eyes shows
        side = shape('M-27,-47 Q-32,-24 -24,-6 L-5,-8 Q1,-22 -1,-47 Z', 'turban', 'M-4,-44 H8 V-6 H-4 Z',
                     curve('M-20,-36 Q-16,-24 -18,-12') + curve('M-10,-38 Q-6,-26 -8,-14', C['turban'][1], 2.4), sw=10)
        # the litham: the turban's tail wrapped across the nose and mouth, in diagonal folds
        lift = -2 if mode == 'shout' else 0
        litham = shape(f'M-23,-9 Q-24,-16 -6,-15 Q8,-13 19,{-15 + lift} Q25,{-16 + lift} 27,{-20 + lift} Q31,{-18 + lift} 31,-11 Q30,3 8,8 Q-16,8 -23,-9 Z', 'turban', 'M-26,-8 Q4,-2 34,-12 V12 H-26 Z',
                       curve('M-18,-9 Q6,-9 26,-17', C['turban'][1], 3) + curve('M-14,-1 Q8,-1 26,-8', C['turban'][1], 3)
                       + curve('M-4,-15 Q4,-6 -2,6', C['turban'][1], 2.6), sw=10)
        # the turban: rolled, wrapped cloth over the brow; a knot of cloth at the back
        turban = shape('M-31,-44 Q-37,-64 -3,-66 Q32,-66 34,-49 Q31,-45 14,-48 Q-8,-51 -27,-41 Z', 'turban', 'M-33,-44 Q-6,-41 10,-55 Q26,-58 36,-49 V-37 H-34 Z',
                       curve('M-24,-52 Q-6,-62 22,-58') + curve('M-28,-46 Q-8,-58 26,-50') + curve('M-16,-63 Q-10,-54 -14,-47', C['turban'][1], 2.6)
                       + stitch('M-20,-46 Q2,-52 26,-45', C['turbanhi'][0]), sw=11)
        knot = shape(ell(-27, -47, 7, 7), 'turban', 'M-34,-45 H-20 V-37 H-34 Z', curve('M-31,-50 L-24,-44', INK, 2.2), sw=8)
        if mode == 'hurt':
            eyes = eye(14, -28, 6, 6, shut=True) + eye(25, -28, 4.4, 5.6, shut=True)
            brows = line(8, -35, 17, -38, INK, 5) + line(20, -38, 28, -36, INK, 5)
        elif mode == 'shout':
            eyes = eye(13, -28, 6.8, 7.2, look=2.4) + eye(24, -28.5, 5, 6.8, look=2)
            brows = line(6, -38, 18, -33.5, INK, 6) + line(19, -33.5, 29, -37.5, INK, 5.5)
        elif mode == 'blink':
            eyes = line(8, -27, 18, -27, INK, 3.5) + line(21, -27, 28, -27, INK, 3.5)
            brows = line(7, -35, 18, -33, INK, 5.5) + line(19, -33, 28, -35.5, INK, 5)
        else:
            eyes = eye(13, -27, 6.4, 6.6) + eye(24, -27.5, 4.7, 6)
            brows = line(6, -37, 18, -33, INK, 6.5) + line(19, -33, 29, -37, INK, 6)
        return face + side + litham + turban + knot + eyes + brows

    for m in ('idle', 'blink', 'shout', 'hurt'):
        part(f'r_head_{m}', (-40, -68, 80, 80), head(m))

    def sleeve_u(wide: float) -> str:
        return f'M{-wide + 1},-6 Q0,-12 {wide - 1},-6 L{wide + 3},27 Q0,32 {-wide - 3},27 Z'
    part('r_uarm_b', (-18, -16, 36, 52),
         shape(sleeve_u(9), 'robe', 'M2,-10 H16 V34 H2 Z', curve('M-5,4 Q-3,12 -5,22') + curve('M-12,25 Q0,30 12,25', C['robe'][1], 2.4), sw=10))
    part('r_farm_b', (-18, -13, 36, 52),
         shape('M-8,-5 H8 L13,16 Q0,21 -13,16 Z', 'robe', 'M3,-7 H16 V22 H3 Z', curve('M-4,2 Q-2,8 -4,13'), sw=10)
         + shape(capsule(-6, 14, 6, 21, 3), 'skin', '', '', sw=8)
         + shape(ell(0, 26, 8, 8), 'skin', 'M-10,28 H10 V36 H-10 Z', curve('M-3,22 L-3,27') + curve('M2,22 L2,27'), sw=10))
    part('r_uarm_f', (-18, -18, 36, 54),
         shape(sleeve_u(9.5), 'robe', 'M2,-10 H16 V34 H2 Z', curve('M-5,4 Q-3,12 -5,22') + curve('M-12,25 Q0,30 12,25', C['robe'][1], 2.4), sw=10))
    part('r_farm_f', (-18, -13, 36, 54),
         shape('M-8,-5 H8 L13,16 Q0,21 -13,16 Z', 'robe', 'M3,-7 H16 V22 H3 Z', curve('M-4,2 Q-2,8 -4,13') + curve('M-12,13 Q0,18 12,13', C['robe'][1], 2.4), sw=10)
         + shape(capsule(-6, 14, 6, 21, 3), 'skin', '', '', sw=8)
         + shape(capsule(-8, 16, 8, 21, 2.5), 'leather', '', stitch('M-6,18.5 H6', '#A8704A'), sw=7)
         + shape(ell(0, 27, 9, 8.6), 'skin', 'M-12,29 H12 V38 H-12 Z', curve('M-4,23 L-4,29') + curve('M2,23 L2,29') + curve('M-7,30 Q0,33 7,30', INK, 2.2)))
    part('r_glow', (-40, -40, 80, 80),
         '<defs><radialGradient id="g"><stop offset="0" stop-color="#FFF6D0" stop-opacity="0.9"/>'
         '<stop offset="0.4" stop-color="#F2C440" stop-opacity="0.45"/><stop offset="1" stop-color="#E0A030" stop-opacity="0"/>'
         '</radialGradient></defs><circle cx="0" cy="0" r="40" fill="url(#g)"/>')
    # the Arabian sword: a straight, double-edged steel blade, a bronze cross-guard, a wrapped leather grip
    part('r_khopesh', (-22, -20, 108, 40),
         shape(capsule(-14, -4, 8, 4, 3.5), 'leather', 'M-16,1 H10 V6 H-16 Z',
               ''.join(curve(f'M{x},-4 L{x + 3},4', INK, 2.2) for x in (-10, -4, 2)), sw=9)
         + shape('M9,-6 L70,-6 L88,0 L70,6 L9,6 Z', 'steel', 'M9,0.6 L88,0.6 L70,6 L9,6 Z',
                 curve('M14,0 H72', C['steel'][1], 2.6) + curve('M60,-4.2 H74', '#FFFFFF', 1.6))
         + shape(capsule(4, -14, 11, 14, 3.2), 'bronze', 'M7.5,-16 H13 V16 H7.5 Z', rivet(7.5, -9, 1.5, 'leather') + rivet(7.5, 9, 1.5, 'leather'), sw=7)
         + shape(ell(-16, 0, 4.2, 4.6), 'bronze', 'M-14,-5 H-8 V6 H-14 Z', '', sw=6))


# ============================================================================ the children of the future (the Prologue's listeners)
def kids() -> None:
    """Heads for the young listeners: round faces, big eyes, a smile, and hair instead of a turban and litham.
    a = a girl with two braids, b = a boy with short spiky hair, c = a little one with a top-knot and a headband."""
    C.update({'hairbr': ('#7A4A2A', '#56321C'), 'hairdk': ('#3A2A22', '#241812'), 'hairbk': ('#241E2A', '#14101A'), 'ribbon': ('#D8503A', '#A8341E')})

    def head(v: str, mode: str) -> str:
        face = shape(ell(3, -28, 26, 27), 'skin', 'M-30,-12 Q4,0 30,-8 V4 H-30 Z', '')
        cheeks = f'<circle cx="8" cy="-17" r="5" fill="#E8907C" opacity="0.5"/><circle cx="27" cy="-18" r="4" fill="#E8907C" opacity="0.5"/>'
        if mode == 'blink':
            eyes = line(7, -27, 18, -27, INK, 3.6) + line(21, -27, 30, -27, INK, 3.6)
        else:
            eyes = eye(13, -27, 6, 6.8, look=1.4) + eye(25.6, -27.5, 4.6, 6.2, look=1)
        brows = line(7, -39, 18, -37.4, INK, 4.2) + line(21, -37.4, 31, -39, INK, 4.2)
        smile = curve('M13,-12 Q21,-5 29,-12', INK, 3.2)
        if v == 'a':
            hair = (shape('M-28,-34 Q-32,-68 3,-69 Q36,-68 33,-38 Q30,-48 24,-47 Q14,-52 2,-47 Q-10,-50 -20,-40 Z', 'hairbr', 'M-6,-68 H36 V-36 H-6 Z',
                          curve('M-18,-56 Q-8,-64 10,-62') + curve('M-4,-50 Q8,-58 22,-52', C['hairbr'][1], 2.4), sw=9)
                    + shape(capsule(-30, -46, -20, -8, 6), 'hairbr', 'M-24,-46 H-16 V-8 H-24 Z', curve('M-26,-34 L-22,-31') + curve('M-26,-22 L-22,-19'), sw=8)
                    + shape(ell(-26, -10, 5, 5), 'ribbon', '', '', sw=7))
        elif v == 'b':
            hair = shape('M-27,-36 Q-34,-60 -16,-66 L-12,-76 L-3,-67 L8,-78 L14,-67 L26,-72 L26,-62 Q36,-56 33,-40 Q30,-48 22,-47 Q10,-52 0,-46 Q-12,-50 -21,-40 Z', 'hairdk',
                         'M0,-72 H38 V-36 H0 Z', curve('M-14,-62 Q-4,-58 4,-62') + curve('M8,-58 Q16,-54 24,-58', C['hairdk'][1], 2.4), sw=9)
        else:
            hair = (shape(ell(2, -73, 11, 10), 'hairbk', 'M6,-80 H18 V-62 H6 Z', curve('M-4,-76 Q2,-70 8,-76'), sw=8)
                    + shape('M-27,-36 Q-31,-66 3,-68 Q36,-66 33,-38 Q29,-47 23,-46 Q10,-50 0,-45 Q-12,-48 -21,-39 Z', 'hairbk', 'M-6,-68 H36 V-36 H-6 Z',
                            curve('M-16,-58 Q-6,-64 10,-62'), sw=9)
                    + shape('M-29,-44 Q4,-54 34,-43 L33,-36 Q4,-46 -28,-36 Z', 'ribbon', 'M-28,-40 Q4,-48 34,-39 V-36 H-28 Z', '', sw=8))
        return face + cheeks + hair + eyes + brows + smile

    for v in 'abc':
        for m in ('idle', 'blink'):
            part(f'k_head_{v}_{m}', (-40, -82, 80, 94), head(v, m))


# ============================================================================ allied soldiers (docs/ART_STYLE.md: green turban + litham = Rakan only)
def allies() -> None:
    """Heads for the army that fights beside Rakan: a white, a brown and a blue turban, none with a litham (the face is
    open), each with its own beard. w = an older man, white turban and a full grey beard; n = a stocky man, brown turban,
    a short black beard; l = a lean man, blue turban, a moustache and a pointed brown beard."""
    C.update({'twhite': ('#F0EAD8', '#C8BFA6'), 'tbrown': ('#8E5E3A', '#66402A'), 'tblue': ('#4668B0', '#2F4A86'),
              'bgrey': ('#C8C4C0', '#98948F'), 'bblack': ('#2A2430', '#161018'), 'bbrown': ('#6A4428', '#4A2C18')})
    spec = {'w': ('twhite', 'bgrey'), 'n': ('tbrown', 'bblack'), 'l': ('tblue', 'bbrown')}

    def head(v: str, mode: str) -> str:
        tcol, bcol = spec[v]
        face = shape(ell(3, -29, 25, 26), 'skin', 'M-30,-14 Q4,-2 30,-10 V2 H-30 Z', '')
        side = shape('M-27,-47 Q-32,-24 -24,-6 L-5,-8 Q1,-22 -1,-47 Z', tcol, 'M-4,-44 H8 V-6 H-4 Z', curve('M-20,-36 Q-16,-24 -18,-12') + curve('M-10,-38 Q-6,-26 -8,-14', C[tcol][1], 2.4), sw=10)
        turban = shape('M-31,-44 Q-37,-64 -3,-66 Q32,-66 34,-49 Q31,-45 14,-48 Q-8,-51 -27,-41 Z', tcol, 'M-33,-44 Q-6,-41 10,-55 Q26,-58 36,-49 V-37 H-34 Z',
                       curve('M-24,-52 Q-6,-62 22,-58') + curve('M-28,-46 Q-8,-58 26,-50') + curve('M-16,-63 Q-10,-54 -14,-47', C[tcol][1], 2.6), sw=11)
        if v == 'w':
            beard = shape('M-22,-14 Q-26,12 4,20 Q32,16 30,-12 Q22,-2 4,0 Q-10,0 -22,-14 Z', bcol, 'M6,-4 H32 V22 H4 Z', curve('M-14,0 Q-10,10 -4,14') + curve('M6,2 Q10,12 16,14', C[bcol][1], 2.4), sw=9)
        elif v == 'n':
            beard = shape('M-20,-12 Q-22,6 2,10 Q28,8 28,-12 Q20,-4 4,-4 Q-8,-4 -20,-12 Z', bcol, 'M8,-6 H30 V12 H4 Z', '', sw=9)
        else:
            beard = (shape('M-4,-12 Q10,-6 24,-12 Q18,-2 10,-3 Q2,-2 -4,-12 Z', bcol, '', '', sw=8)
                     + shape('M4,-5 Q8,10 12,16 Q16,10 18,-5 Z', bcol, 'M10,-4 H20 V16 H8 Z', '', sw=8))
        if mode == 'blink':
            eyes = eye(13, -27, 5.6, 1) if False else line(8, -27, 17, -27, INK, 3.4) + line(21, -27, 28, -27, INK, 3.4)
        else:
            eyes = eye(13, -27, 5.8, 6.2) + eye(24, -27.5, 4.4, 5.6)
        brows = line(6, -36, 18, -33, INK, 6) + line(19, -33, 29, -36, INK, 5.6)
        return face + side + turban + beard + eyes + brows

    for v in spec:
        for m in ('idle', 'blink'):
            part(f'k_head_{v}_{m}', (-40, -82, 80, 94), head(v, m))


# ============================================================================ Rakan's gear (Stage 2A)
def rakan_gear() -> None:
    """Weapons (grip at (0,0), pointing +x), the block shield, the Lion's Strike burst, the Forked Strike trail."""
    # war mace: a long wrapped haft and a flanged iron head with a bronze collar and a short spike
    part('r_maul', (-24, -32, 128, 64),
         shape(capsule(-14, -4.5, 74, 4.5, 4), 'wood', 'M-16,1 H76 V7 H-16 Z',
               ''.join(curve(f'M{x},-4.5 L{x + 3},4.5', INK, 2.2) for x in (-10, -4, 2, 8)))
         + shape('M70,-12 L78,-30 L90,-12 Z M70,12 L78,30 L90,12 Z', 'iron', 'M70,12 L78,30 L90,12 Z', '', sw=8)
         + shape(capsule(62, -16, 98, 16, 7), 'iron', 'M62,5 H100 V18 H62 Z',
                 curve('M76,-9 L79,-2 L76,6', INK, 2.4) + curve('M88,2 L90,8', INK, 2.2))
         + shape('M96,-6 L112,0 L96,6 Z', 'iron', '', '', sw=7)
         + shape(capsule(63, -18, 69, 18, 2.6), 'bronze', 'M66,-20 H71 V20 H66 Z', rivet(66, 0, 1.8, 'leather'), sw=8))
    # throwing spear: a slim wooden shaft, a steel leaf head, a leather binding (no ember, no tassel)
    part('r_javelin', (-40, -16, 132, 32),
         shape(capsule(-34, -2.6, 64, 2.6, 2.6), 'wood', 'M-36,0.5 H66 V5 H-36 Z', curve('M-24,-2.6 L-21,2.6', INK, 2) + curve('M-18,-2.6 L-15,2.6', INK, 2))
         + shape('M60,-6.5 Q76,-8 92,0 Q76,8 60,6.5 L64,0 Z', 'steel', 'M60,0.4 H94 V10 H60 Z', curve('M66,0 H86', '#FFFFFF', 1.8), sw=8)
         + shape(capsule(55, -4.6, 62, 4.6, 2.2), 'leather', '', curve('M57,-4 L59,4', '#A8704A', 1.4), sw=7))
    # Sayf al-Ahd: a straight blade that forks at the tip, a crescent guard, a red-wrapped grip
    blade = 'M10,-5 L56,-5 L76,-13 L62,-1 L62,1 L76,13 L56,5 L10,5 Z'
    part('r_sayf', (-22, -24, 106, 48),
         shape(capsule(-14, -4, 8, 4, 3.5), 'red', 'M-16,1 H10 V6 H-16 Z',
               ''.join(curve(f'M{x},-4 L{x + 3},4', INK, 2.2) for x in (-10, -4, 2)), sw=9)
         + shape(blade, 'gold', 'M10,0.5 L56,0.5 L62,1 L76,13 L56,5 L10,5 Z',
                 curve('M14,-1.5 H54', C['gold'][1], 2.4) + curve('M58,-4 L72,-10', '#FFF4D0', 2.2) + curve('M58,4 L72,10', '#FFF4D0', 2.2))
         + shape('M6,-14 Q14,-8 12,0 Q14,8 6,14 L4,10 Q8,4 7,0 Q8,-4 4,-10 Z', 'bronze', 'M8,0 H16 V16 H8 Z', '', sw=7)
         + f'<circle cx="-15" cy="0" r="4" fill="#FFF0B8" stroke="{INK}" stroke-width="2.4"/>')
    # round bronze shield (worn on the back forearm, shown when blocking)
    part('r_shield', (-26, -34, 66, 68),
         shape(ell(6, 0, 27, 29), 'bronze', 'M14,-34 H40 V34 H14 Z',
               f'<path d="{ell(6, 0, 21, 23)}" fill="none" stroke="{C["bronze"][1]}" stroke-width="3"/>'
               + ''.join(rivet(6 + math.cos(a) * 24, math.sin(a) * 26, 1.8, 'leather') for a in [k * math.pi / 4 for k in range(8)])
               + f'<circle cx="6" cy="0" r="8" fill="{C["gold"][0]}" stroke="{INK}" stroke-width="2.6"/>'
               + ''.join(curve(f'M{6 + math.cos(a) * 10:.1f},{math.sin(a) * 10:.1f} L{6 + math.cos(a) * 15:.1f},{math.sin(a) * 15:.1f}', C['red'][0], 2.6) for a in [k * math.pi / 4 + 0.39 for k in range(8)])))
    # Lion's Strike: a gold-white burst of light round the fist as he gathers (inked petals, bright core)
    pts = []
    for k in range(16):
        a = k * math.pi / 8
        r = 30 if k % 2 == 0 else 14
        pts.append((math.cos(a) * r, math.sin(a) * r))
    d = 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts) + ' Z'
    part('r_blaze', (-38, -38, 76, 76),
         f'<path d="{d}" fill="#F2C440" stroke="{INK}" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke"/>'
         f'<circle cx="0" cy="0" r="11" fill="#FFF0B8"/><circle cx="0" cy="0" r="5" fill="#FFF6E0"/>')
    # Forked Strike: the twin ember trail that follows the Sayf's lunge
    def trail(y0, bend):
        return (f'M0,{y0} Q46,{y0 + bend} 96,{y0 + bend * 0.4} Q48,{y0 + bend * 0.5 + (4 if bend > 0 else -4)} 0,{y0 + (4 if bend > 0 else -4)} Z')
    part('r_fork', (-8, -32, 112, 64),
         ''.join(f'<path d="{trail(y, b)}" fill="#F2C440" stroke="{INK}" stroke-width="3" stroke-linejoin="round" paint-order="stroke" opacity="0.95"/>'
                 f'<path d="{trail(y, b * 0.7)}" fill="#FFF6E0"/>' for y, b in ((-6, -18), (6, 18))))


def armor_variants() -> dict[str, list[str]]:
    """Each armor (src/data/armors.json) recolours Rakan's parts as a palette swap. Roles (hex in the parts -> armor ramp
    [light, base, dark]): turban + litham + tail <- scarf, aba (the short cloak) <- cloak, sash <- leather (or the dark cloak
    tone), boots and grips <- leather, the thobe <- the cloak ramp lightened toward cream so the robe always reads
    against the pale back walls. Base = the ramp's middle tone, shade = its dark tone (one shade per colour)."""
    import shutil
    armors = json.loads((Path(__file__).resolve().parents[2] / 'src' / 'data' / 'armors.json').read_text(encoding='utf-8'))
    root = OUT / 'armor'
    shutil.rmtree(root, ignore_errors=True)
    out: dict[str, list[str]] = {}
    rakan_parts = [n for n in _parts if n.startswith('r_')]

    def mix(a: str, b: str, t: float) -> str:
        ca = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
        cb = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
        return '#' + ''.join(f'{round(x + (y - x) * t):02X}' for x, y in zip(ca, cb))
    armors = {**armors,
              'kid_a': {'cloak': ['#F6C2B8', '#DC8880', '#A85A5A']},
              'kid_b': {'cloak': ['#A8CCE4', '#6498C4', '#3E6A94']},
              'kid_c': {'cloak': ['#F6E096', '#DCB656', '#A8822E']},
              'ally_a': {'cloak': ['#D8C8A8', '#9A7A52', '#6A4E30'], 'leather': ['#6A5240', '#4A3A2C', '#2C2018']},
              'ally_b': {'cloak': ['#C8D0A8', '#7E8E52', '#56662F'], 'leather': ['#5A4A38', '#3C2E22', '#241A12']},
              'ally_c': {'cloak': ['#C8D0E0', '#6E80A8', '#465880'], 'leather': ['#4A4036', '#30281F', '#1C1610']}}
    for aid, a in armors.items():
        if not isinstance(a, dict) or aid == 'oathguard':
            continue
        swap = {}
        if 'cloak' in a:
            cl = a['cloak']
            swap[C['aba'][0]], swap[C['aba'][1]] = cl[1], cl[2]
            swap[C['abahi'][0]] = cl[0]
            swap[C['robe'][0]] = mix(cl[0], C['robe'][0], 0.55)
            swap[C['robe'][1]] = mix(cl[1], C['robe'][1], 0.45)
            swap[C['sash'][0]], swap[C['sash'][1]] = (a['leather'][1], a['leather'][2]) if 'leather' in a else (cl[2], mix(cl[2], '#000000', 0.35))
        if 'scarf' in a:
            sc = a['scarf']
            swap[C['turban'][0]], swap[C['turban'][1]] = sc[1], sc[2]
            swap[C['turbanhi'][0]] = sc[0]
        if 'leather' in a:
            swap[C['leather'][0]], swap[C['leather'][1]] = a['leather'][1], a['leather'][2]
        if not swap:
            continue
        changed = []
        for name in rakan_parts:
            svg = (OUT / f'{name}.svg').read_text(encoding='utf-8')
            new = svg
            for f, t in swap.items():
                new = new.replace(f'"{f}"', f'"__{t}"').replace(f'"{f.lower()}"', f'"__{t}"')
            new = new.replace('"__', '"')
            if aid == 'mail' and name in ('r_torso', 'r_uarm_b', 'r_uarm_f', 'r_thigh'):
                # the Mail Coat: a fine ring mesh over the sleeves and the body (clipped to the first shape, the robe)
                import re
                m = re.search(r'<clipPath id="([^"]+)">', new)
                if m:
                    mesh = ('<defs><pattern id="mailpat" width="4" height="4" patternUnits="userSpaceOnUse">'
                            '<path d="M0,1.6 Q1,0 2,1.6 Q3,0 4,1.6 M-2,3.6 Q-1,2 0,3.6 Q1,2 2,3.6 Q3,2 4,3.6" stroke="#120E14" stroke-width="0.7" fill="none" opacity="0.5"/>'
                            '<path d="M0,2.4 Q1,1.2 2,2.4 Q3,1.2 4,2.4" stroke="#FFFFFF" stroke-width="0.35" fill="none" opacity="0.35"/></pattern></defs>'
                            f'<g clip-path="url(#{m.group(1)})"><rect x="-80" y="-90" width="170" height="190" fill="url(#mailpat)"/></g>')
                    new = new.replace('</svg>', mesh + '</svg>')
            if new != svg:
                (root / aid).mkdir(parents=True, exist_ok=True)
                (root / aid / f'{name}.svg').write_text(new, encoding='utf-8')
                changed.append(name)
        out[aid] = changed
    return out


# ============================================================================ Sand Husk: torn wraps, a broken blade
def wraps(ys, x0, x1, tilt=3) -> str:
    return ''.join(curve(f'M{x0},{y} Q{(x0 + x1) / 2},{y + tilt + 1} {x1},{y + tilt}', INK, 2.6) for y in ys)


def husk() -> None:
    part('h_thigh', (-16, -14, 32, 48), shape(capsule(-9, -6, 9, 26, 9), 'bone', 'M2,-8 H12 V30 H2 Z', wraps((0, 8, 16), -10, 10)))
    part('h_shin', (-16, -12, 44, 44),
         shape(capsule(-8, -4, 8, 20, 8), 'bone', 'M2,-6 H12 V22 H2 Z', wraps((2, 10), -9, 9))
         + shape('M-10,14 H6 Q14,14 18,22 Q20,26 18,26 H-10 Z', 'sand', 'M-12,22 H22 V30 H-12 Z', curve('M-4,14 L-2,20') + curve('M4,15 L6,20')))
    torso = 'M-16,4 Q-24,-24 -12,-44 Q4,-58 24,-48 Q34,-38 28,-20 Q22,-4 14,4 Z'
    part('h_torso', (-40, -66, 82, 92),
         shape('M-14,-10 L-26,4 L-22,6 L-30,18 L-18,6 L-20,14 L-10,0 Z', 'bone', 'M-30,8 H-10 V20 H-30 Z', '', sw=8)  # torn strip
         + shape(torso, 'bone', 'M-30,-14 Q0,-6 32,-24 V10 H-30 Z',
                 wraps((-42, -33, -24, -15, -6), -24, 30) + '<path d="M-10,-50 Q8,-58 26,-46 Q14,-44 0,-40 Z" fill="#D2AE74"/>'
                 + f'<path d="M6,-30 Q12,-28 14,-22 Q8,-24 4,-26 Z" fill="{INK}"/>')  # a torn gap
         + shape('M-14,0 H14 L12,14 L6,10 L2,18 L-4,10 L-10,15 Z', 'rust', 'M-16,8 H16 V20 H-16 Z', curve('M-6,2 L-7,10') + curve('M4,2 L5,10'), sw=9)
         + shape('M-20,-34 L-28,-30 L-24,-26 L-32,-20 L-20,-26 Z', 'bone', '', '', sw=7))

    def head(mode: str) -> str:
        skull = shape('M-14,-4 Q-20,-22 -6,-34 Q10,-40 20,-28 Q26,-18 22,-6 Q12,2 -14,-4 Z', 'bone',
                      'M-20,-12 Q4,-4 28,-14 V6 H-20 Z', wraps((-31, -24), -16, 24, 4))
        strip = shape('M-14,-14 Q-22,-10 -28,-2 L-24,0 Q-20,-6 -12,-8 Z', 'bone', '', '', sw=7)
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
        return strip + skull + sock + pupils + jaw + brow

    for m in ('idle', 'atk', 'hurt'):
        part(f'h_head_{m}', (-34, -46, 64, 58), head(m))
    part('h_uarm', (-16, -12, 30, 46), shape(capsule(-7, -5, 7, 26, 7), 'bone', 'M2,-7 H10 V28 H2 Z', wraps((2, 10, 18), -8, 8))
         + shape('M-6,12 L-14,18 L-10,20 L-14,26 L-5,18 Z', 'bone', '', '', sw=6))
    part('h_farm', (-16, -12, 34, 52),
         shape(capsule(-6, -4, 6, 22, 6), 'bone', 'M1.5,-6 H9 V24 H1.5 Z', wraps((4, 12), -7, 7))
         + shape('M-8,20 Q0,16 8,20 L10,30 L5,27 L3,34 L-1,28 L-5,33 L-7,27 Z', 'bone', 'M-10,27 H12 V36 H-10 Z', '', sw=9))
    # a broken bronze blade: snapped off, jagged
    part('h_blade', (-14, -20, 60, 32),
         shape(capsule(-10, -3.5, 6, 3.5, 3), 'leather', '', curve('M-6,-3 L-4,3', INK, 2) + curve('M-1,-3 L1,3', INK, 2), sw=8)
         + shape('M5,-7 L34,-10 L30,-5 L38,-3 L31,0 L35,4 L5,6 Z', 'bronze', 'M5,0 L40,0 V8 H5 Z',
                 curve('M10,-4 L30,-7', '#FFF2C8', 2.5) + f'<path d="{ell(18, -1, 3, 2)}" fill="{C["rust"][0]}"/>'))


# ============================================================================ Cursed Archer: hood, bow, quiver
def archer() -> None:
    part('a_shin', (-14, -10, 40, 40),
         shape(capsule(-6, -4, 6, 18, 6), 'bone', 'M1.5,-6 H9 V20 H1.5 Z', wraps((2, 8), -7, 7, 2))
         + shape('M-8,12 H5 Q12,12 15,19 Q16,22 14,22 H-8 Z', 'leather', 'M-10,18 H18 V26 H-10 Z', stitch('M-6,15 H6', '#A8704A'), sw=9))
    robe = 'M-12,-48 Q4,-54 16,-46 L22,-4 L27,20 L18,16 L14,24 L6,17 L0,25 L-6,17 L-12,23 L-16,14 L-24,18 L-18,-6 Z'
    part('a_robe', (-40, -70, 72, 104),
         shape('M-14,-46 L-24,-60 L-16,-62 L-8,-48 Z', 'leather', '', curve('M-21,-58 L-13,-48', INK, 2), sw=8)  # quiver
         + ''.join(line(x, -66, x + 3, -58, C['bone'][0], 3) for x in (-22, -18))
         + shape(robe, 'navy', 'M6,-56 H30 V30 H8 Z',
                 curve('M-4,-8 Q-8,6 -9,18') + curve('M10,-10 Q12,4 12,14') + curve('M-8,-40 Q-6,-30 -8,-20')
                 + stitch('M-20,10 L-14,13 M18,12 L24,15', '#4A5A86')
                 + f'<path d="M-2,2 h9 v8 h-9 Z" fill="{C["navy"][1]}" stroke="{INK}" stroke-width="2"/>' + stitch('M-2,2 h9 v8 h-9 Z', '#4A5A86'))
         + shape('M-17,-14 Q4,-8 21,-14 L22,-6 Q4,0 -18,-6 Z', 'red', 'M-20,-8 H24 V0 H-20 Z', curve('M-10,-12 L-9,-5') + curve('M6,-10 L7,-4'), sw=9)
         + shape('M-18,-10 L-26,4 L-20,6 L-15,-6 Z', 'red', '', curve('M-20,-4 L-22,3', INK, 2), sw=7)
         + shape('M-14,-44 L18,-12 L15,-9 L-16,-40 Z', 'leather', '', stitch('M-12,-42 L16,-11', '#A8704A'), sw=7))

    def head(mode: str) -> str:
        hood = shape('M-20,-6 Q-26,-30 -8,-46 Q12,-54 24,-38 Q30,-26 26,-10 Q18,0 -20,-6 Z', 'navy',
                     'M-28,-26 Q-16,-20 -10,-4 H-28 Z', curve('M-12,-40 Q-18,-26 -14,-8') + curve('M2,-48 Q-4,-40 -4,-30'))
        face = shape('M4,-34 Q22,-36 23,-22 Q24,-10 14,-6 Q4,-6 2,-14 Q0,-26 4,-34 Z', 'bone', 'M2,-14 Q14,-10 26,-16 V0 H2 Z',
                     curve('M6,-30 Q12,-31 18,-30', C['bone'][1], 2))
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
    part('a_uarm', (-13, -12, 26, 44), shape(capsule(-6, -5, 6, 24, 6), 'navy', 'M1.5,-7 H9 V26 H1.5 Z', curve('M-3,8 Q0,11 -3,14')))
    part('a_farm', (-13, -11, 26, 46),
         shape(capsule(-5, -4, 5, 20, 5), 'bone', 'M1,-6 H8 V22 H1 Z', wraps((4, 11), -6, 6, 2))
         + shape(ell(0, 23, 6.5, 6.5), 'bone', 'M-8,25 H8 V32 H-8 Z', '', sw=9))

    def bow(drawn: bool) -> str:
        limb = 'M0,-6 Q12,-26 2,-52 L-4,-50 Q4,-26 -6,-6 Z'
        limb2 = 'M0,6 Q12,26 2,52 L-4,50 Q4,26 -6,6 Z'
        sx = -26 if drawn else -3
        st = f'<path d="M-1,-51 L{sx},0 L-1,51" stroke="#EDE0C4" stroke-width="2.5" fill="none"/>'
        return (st + shape(limb, 'wood', 'M2,-56 H14 V-4 H2 Z', curve('M3,-20 Q5,-30 2,-40', INK, 2.2), sw=9)
                + shape(limb2, 'wood', 'M2,4 H14 V56 H2 Z', curve('M3,20 Q5,30 2,40', INK, 2.2), sw=9)
                + shape(capsule(-6, -8, 4, 8, 3), 'leather', '', curve('M-6,-3 L4,-1', INK, 2) + curve('M-6,3 L4,5', INK, 2), sw=8))
    part('a_bow', (-34, -62, 56, 124), bow(False))
    part('a_bow_drawn', (-34, -62, 56, 124), bow(True))
    part('a_arrow', (-34, -10, 92, 20),
         line(-26, 0, 46, 0, INK, 8, 'butt') + line(-26, 0, 46, 0, C['wood'][0], 3.5, 'butt')
         + shape('M44,-6 L56,0 L44,6 Z', 'bone', '', '', sw=6)
         + shape('M-28,-6 L-18,0 L-28,6 L-24,0 Z', 'red', '', '', sw=5))


# ============================================================================ Shieldbearer: big bronze shield + helmet, spear
def shieldbearer() -> None:
    part('s_thigh', (-18, -14, 36, 48), shape(capsule(-10, -6, 10, 26, 9), 'leather', 'M3,-8 H14 V30 H3 Z', stitch('M-6,-2 V22', '#A8704A')))
    part('s_shin', (-18, -12, 48, 46),
         shape(capsule(-9, -4, 9, 20, 8), 'bronze', 'M3,-6 H13 V22 H3 Z', curve('M0,-2 V16', C['bronze'][1], 3) + rivet(-4, 4, 1.8, 'leather'))
         + shape('M-11,14 H7 Q14,14 18,22 Q20,26 18,26 H-11 Z', 'leather', 'M-12,22 H22 V30 H-12 Z', curve('M-8,22 H16')))
    part('s_torso', (-36, -64, 72, 86),
         shape('M-20,-48 Q0,-54 20,-48 L22,-8 L26,10 Q0,15 -26,10 L-22,-8 Z', 'leather', 'M8,-54 H28 V14 H8 Z',
               ''.join(curve(f'M-20,{y} Q0,{y + 3} 21,{y}') for y in (-36, -26, -16)) + stitch('M-18,-42 Q0,-46 18,-42', '#A8704A'))
         + shape(capsule(-23, -12, 23, -3, 3), 'red', 'M-24,-6 H24 V0 H-24 Z', rivet(-12, -7.5, 2) + rivet(0, -7.5, 2) + rivet(12, -7.5, 2), sw=9)
         + shape('M-24,-3 L-18,14 L-6,10 L0,16 L6,10 L18,14 L24,-3 Z', 'red', 'M-26,6 H26 V18 H-26 Z', curve('M-8,0 L-9,10') + curve('M8,0 L9,10'), sw=9)
         + shape(ell(-14, -46, 11, 8), 'bronze', 'M-26,-44 H0 V-36 H-26 Z', rivet(-14, -48, 1.8, 'leather'), sw=9))

    def head(mode: str) -> str:
        crest = shape('M-18,-46 Q0,-66 22,-50 Q8,-54 -4,-48 Q-12,-44 -18,-40 Z', 'red', 'M-20,-46 Q0,-56 24,-48 V-40 H-20 Z',
                      curve('M-10,-50 Q0,-58 12,-54', INK, 2.4), sw=9)
        helm = shape('M-20,-6 Q-24,-30 -4,-42 Q16,-46 24,-30 Q28,-18 24,-4 L14,-4 L14,-22 L8,-22 L8,-4 Z', 'bronze', 'M-26,-14 Q0,-8 30,-14 V0 H-26 Z',
                     curve('M-18,-30 Q2,-36 22,-28', C['bronze'][1], 3) + rivet(-12, -18, 2, 'leather') + rivet(-14, -8, 2, 'leather'))
        face = shape('M8,-22 H16 Q20,-14 16,-4 H8 Z', 'skin', 'M6,-10 H20 V0 H6 Z', '', sw=6)
        eyes = (f'<path d="M10,-17 L15,-15 L10,-14 Z" fill="{INK}"/>' if mode != 'hurt' else line(9, -16, 15, -16, INK, 3))
        mouth = line(10, -8, 15, -8, INK, 3) if mode != 'atk' else f'<path d="M9,-10 H16 L15,-5 H10 Z" fill="#5A1414" stroke="{INK}" stroke-width="2.4"/>'
        return crest + helm + face + eyes + mouth
    for m in ('idle', 'atk', 'hurt'):
        part(f's_head_{m}', (-34, -70, 66, 74), head(m))
    part('s_uarm', (-14, -12, 28, 46), shape(capsule(-7, -5, 7, 26, 7), 'skin', 'M2,-7 H10 V28 H2 Z', curve('M-3,8 Q0,11 -3,14')))
    part('s_farm', (-14, -11, 28, 46),
         shape(capsule(-6, -4, 6, 20, 6), 'skin', 'M1.5,-6 H9 V22 H1.5 Z')
         + shape(capsule(-7, 4, 7, 14, 3), 'bronze', '', curve('M-7,9 H7', C['bronze'][1], 2.4), sw=7)
         + shape(ell(0, 23, 7, 7), 'skin', 'M-8,25 H8 V32 H-8 Z', '', sw=9))
    # the big bronze shield: grip at (0,0), held in front of the body
    part('s_shield', (-34, -60, 60, 120),
         shape('M-14,-50 Q8,-56 18,-46 Q24,0 18,46 Q8,56 -14,50 Q-20,0 -14,-50 Z', 'bronze', 'M6,-60 H30 V60 H6 Z',
               curve('M-8,-42 Q12,-46 14,-38 Q20,0 14,38 Q12,46 -8,42', C['bronze'][1], 3)
               + ''.join(rivet(x, y, 2) for x, y in ((-10, -40), (10, -44), (-10, 40), (10, 44), (16, 0), (-14, 0)))
               + f'<path d="{ell(2, 0, 9, 11)}" fill="{C["bronze"][0]}" stroke="{INK}" stroke-width="3.5"/>'
               + curve('M-2,-28 L6,-20 L-2,-12', C['red'][0], 4) + curve('M-2,12 L6,20 L-2,28', C['red'][0], 4)))
    part('s_spear', (-20, -14, 120, 28),
         shape('M-14,-2.5 H80 V2.5 H-14 Z', 'wood', '', curve('M-10,-2 L-8,2', INK, 2) + curve('M0,-2 L2,2', INK, 2), sw=7)
         + shape('M78,-8 L100,0 L78,8 L82,0 Z', 'bronze', 'M78,0 H102 V10 H78 Z', curve('M82,0 H96', '#FFF2C8', 2), sw=7)
         + shape(capsule(72, -4, 80, 4, 2), 'red', '', '', sw=5))


# ============================================================================ Tomb Bat
def bat() -> None:
    part('b_body', (-24, -24, 50, 46),
         shape(ell(0, 0, 16, 15), 'plum', 'M-20,4 Q0,14 20,4 V20 H-20 Z',
               curve('M-10,-6 Q-6,-2 -10,2') + curve('M-4,-10 Q0,-6 -4,-2') + curve('M-8,8 Q0,11 8,8', '#5A4468', 2.6))
         + shape('M-6,12 L-8,20 L-4,18 Z M4,12 L6,20 L8,17 Z', 'night', '', '', sw=6))

    def head(mode):
        ears = shape('M-8,-6 L-12,-26 L-2,-12 Z M4,-10 L10,-28 L12,-8 Z', 'plum', 'M2,-30 H14 V-6 H2 Z', curve('M-8,-12 L-9,-20', '#C86A7A', 2.4) + curve('M8,-12 L10,-22', '#C86A7A', 2.4), sw=9)
        face = shape(ell(4, -2, 12, 10), 'plum', 'M-10,2 Q4,10 18,2 V12 H-10 Z', '')
        e = ''
        if mode == 'hurt':
            e = line(4, -4, 8, -4, EMBER_DK, 3) + line(10, -4, 14, -4, EMBER_DK, 3)
        else:
            e = f'<path d="{ell(6, -4, 3, 3.4)}" fill="{EMBER}" stroke="{INK}" stroke-width="2.4"/><path d="{ell(13, -4, 2.4, 3)}" fill="{EMBER}" stroke="{INK}" stroke-width="2.4"/>'
        mouth = (f'<path d="M4,3 Q10,6 16,3 Q14,10 9,10 Q5,8 4,3 Z" fill="#5A1414" stroke="{INK}" stroke-width="2.4"/>' if mode == 'atk' else curve('M5,4 Q10,6 15,4', INK, 2.6))
        fangs = f'<path d="M7,4 l1.6,4 l1.6,-4 Z M12,4 l1.6,4 l1.6,-4 Z" fill="#F0E2C0" stroke="{INK}" stroke-width="1.2"/>'
        return ears + face + e + mouth + fangs
    for m in ('idle', 'atk', 'hurt'):
        part(f'b_head_{m}', (-20, -34, 42, 50), head(m))
    # wing: from the shoulder (0,0) upward, scalloped membrane with finger bones
    wing = ('M0,0 L-6,-14 L-18,-40 Q-12,-38 -10,-30 Q-4,-36 2,-34 Q4,-28 8,-30 Q12,-22 14,-20 Q10,-10 6,-2 Z')
    part('b_wing', (-28, -50, 52, 58),
         shape(wing, 'membrane', 'M-4,-20 L8,-30 L20,-18 L8,4 Z',
               curve('M0,-2 L-16,-38', INK, 2.6) + curve('M2,-4 L0,-32', INK, 2.4) + curve('M4,-4 L10,-28', INK, 2.4), sw=10))


# ============================================================================ Desert Jackal
def jackal() -> None:
    part('j_body', (-56, -26, 112, 52),
         shape('M-44,-6 Q-40,-20 -10,-18 Q24,-22 40,-12 Q48,-4 42,8 Q30,16 -8,14 Q-40,16 -44,-6 Z', 'sand', 'M-50,4 Q0,14 50,2 V22 H-50 Z',
               curve('M-30,-10 Q-26,-2 -30,6') + curve('M-18,-12 Q-14,-4 -18,4') + curve('M24,-12 Q30,-4 26,6')
               + f'<path d="M-36,-14 Q-10,-24 30,-16 Q-10,-18 -36,-10 Z" fill="{C["leather"][0]}" opacity="0.6"/>')
         + shape(capsule(26, -16, 34, 10, 3), 'red', '', rivet(30, -4, 1.8), sw=7))  # a red collar

    def head(mode):
        ears = shape('M-4,-26 L0,-48 L8,-28 Z M6,-26 L14,-46 L18,-24 Z', 'sand', 'M10,-48 H22 V-24 H10 Z', curve('M1,-30 L2,-40', '#C86A5A', 2.4), sw=9)
        jaw_open = mode == 'atk'
        head = shape('M-10,-10 Q-12,-28 4,-30 Q16,-30 24,-22 L40,-18 Q44,-14 40,-10 L24,-6 Q8,0 -10,-10 Z', 'sand', 'M-14,-14 Q10,-6 44,-14 V2 H-14 Z',
                     curve('M24,-22 L28,-14', INK, 2.4))
        jaw = (shape('M18,-8 L38,-4 Q36,2 30,2 L16,-2 Z', 'sand', '', f'<path d="M20,-7 l2,4 l2,-4 Z M28,-5 l2,4 l2,-4 Z" fill="#F0E2C0"/>', sw=7) if jaw_open else '')
        nose = f'<path d="{ell(41, -15, 3, 2.6)}" fill="{INK}"/>'
        e = line(8, -20, 15, -18, INK, 3.5) if mode == 'hurt' else f'<path d="M8,-22 L16,-19 L8,-17 Z" fill="{EMBER}" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>'
        return ears + jaw + head + nose + e
    for m in ('idle', 'atk', 'hurt'):
        part(f'j_head_{m}', (-20, -54, 70, 64), head(m))
    part('j_tail', (-44, -10, 50, 26), shape('M0,-4 Q-20,-8 -38,4 Q-30,0 -36,10 Q-16,4 0,4 Z', 'sand', 'M-40,4 H4 V14 H-40 Z', curve('M-30,4 Q-26,2 -22,4', C['leather'][0], 3), sw=9))
    part('j_thigh', (-14, -10, 28, 36), shape(capsule(-7, -4, 7, 22, 6), 'sand', 'M1.5,-6 H10 V24 H1.5 Z', ''))
    part('j_shin', (-12, -8, 32, 34),
         shape(capsule(-5, -3, 5, 18, 4), 'sand', 'M1,-5 H8 V20 H1 Z', '') + shape('M-6,14 H6 Q12,14 13,20 H-6 Z', 'sand', 'M-8,18 H16 V22 H-8 Z', curve('M2,16 L3,20', INK, 2), sw=8))


# ============================================================================ Sand Cobra
def cobra() -> None:
    part('c_coil', (-40, -26, 80, 32),
         shape('M-34,0 Q-36,-14 -14,-16 Q10,-18 30,-12 Q38,-6 34,0 Z', 'ochre', 'M-40,-6 H40 V6 H-40 Z',
               curve('M-20,-14 Q-24,-6 -20,0') + curve('M-4,-16 Q-8,-8 -4,0') + curve('M14,-15 Q10,-7 14,0')
               + curve('M-30,-6 Q0,-10 30,-6', C['red'][0], 3)))
    seg = 'M-9,0 Q-10,-12 -7,-22 L7,-22 Q10,-12 9,0 Z'
    part('c_seg', (-18, -30, 36, 36), shape(seg, 'ochre', 'M2,-26 H14 V4 H2 Z', curve('M-8,-10 H8', C['red'][0], 3.2) + curve('M-5,-18 Q0,-16 5,-18', INK, 2.2)))
    part('c_belly', (-18, -30, 36, 36), shape(seg, 'sand', 'M2,-26 H14 V4 H2 Z', ''.join(curve(f'M-7,{y} H7', C['sand'][1], 2.4) for y in (-6, -12, -18))))

    def head(mode):
        flare = mode in ('flare', 'atk')
        hood = (shape('M-4,-4 Q-26,-14 -22,-34 Q-14,-46 0,-44 Q16,-46 22,-34 Q26,-14 8,-4 Z', 'ochre', 'M6,-48 H30 V0 H6 Z',
                      curve('M-12,-32 Q-4,-38 4,-36', C['red'][0], 3) + f'<path d="{ell(-10, -24, 3.4, 4)}" fill="{C["night"][0]}"/>' + f'<path d="{ell(12, -24, 3, 4)}" fill="{C["night"][0]}"/>')
                if flare else shape('M-8,-4 Q-12,-20 -6,-32 L10,-32 Q14,-20 10,-4 Z', 'ochre', 'M4,-36 H16 V0 H4 Z', curve('M-6,-18 H8', C['red'][0], 3)))
        skull = shape('M-6,-30 Q-4,-42 8,-42 Q22,-42 28,-34 Q30,-28 24,-26 L-2,-24 Z', 'ochre', 'M-6,-30 H32 V-22 H-6 Z', '')
        e = line(6, -36, 12, -35, INK, 3) if mode == 'hurt' else f'<path d="M5,-38 L13,-35 L5,-33 Z" fill="{EMBER}" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round"/>'
        if mode == 'atk':
            mouth = (f'<path d="M12,-28 L30,-30 L28,-20 L12,-24 Z" fill="#5A1414" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>'
                     f'<path d="M16,-28 l1.4,4 l1.4,-4 Z" fill="#F0E2C0"/>')
        else:
            mouth = curve('M10,-27 L26,-29', INK, 2.4)
            if mode == 'idle':
                mouth += curve('M28,-28 L33,-27 M31,-27 L35,-29 M31,-27 L35,-25', C['red'][0], 1.8)
        return hood + skull + e + mouth
    for m in ('idle', 'flare', 'atk', 'hurt'):
        part(f'c_head_{m}', (-34, -54, 74, 60), head(m))


# ============================================================================ Dune Scorpion
def scorpion() -> None:
    part('sc_body', (-46, -26, 92, 46),
         shape('M-36,4 Q-38,-12 -20,-16 Q4,-20 24,-14 Q38,-8 36,4 Q20,12 -8,12 Q-30,12 -36,4 Z', 'rust', 'M-40,2 Q0,14 40,0 V16 H-40 Z',
               ''.join(curve(f'M{x},-16 Q{x - 3},-2 {x},10') for x in (-22, -10, 2, 14)) + curve('M20,-10 Q26,-6 30,0', '#B07A54', 2.6))
         + f'<circle cx="28" cy="-6" r="2.2" fill="{INK}"/><circle cx="32" cy="-4" r="1.8" fill="{INK}"/>')
    part('sc_legs', (-44, -6, 88, 30),
         ''.join(curve(f'M{x},0 L{x + d},10 L{x + d * 1.8},20', INK, 7.5) + curve(f'M{x},0 L{x + d},10 L{x + d * 1.8},20', C['rust'][0], 4) for x, d in ((-24, -6), (-10, -3), (6, 3), (20, 6))))
    seg = 'M-8,0 Q-9,-8 -6,-16 L6,-16 Q9,-8 8,0 Z'
    part('sc_tail', (-16, -24, 32, 30), shape(seg, 'rust', 'M2,-20 H12 V4 H2 Z', curve('M-6,-8 H6', INK, 2.4)))
    part('sc_sting', (-16, -36, 40, 42),
         shape('M-8,0 Q-10,-14 0,-20 Q10,-22 12,-16 L22,-30 L16,-12 Q12,-2 8,0 Z', 'rust', 'M4,-26 H24 V4 H4 Z', '')
         + shape('M12,-18 L24,-34 L18,-14 Z', 'bone', '', '', sw=6))
    part('sc_claw', (-12, -18, 54, 32),
         shape(capsule(-6, -4, 22, 4, 4), 'rust', 'M-8,1 H24 V6 H-8 Z', '', sw=9)
         + shape('M18,-6 Q34,-16 44,-6 Q36,-8 30,-2 Q38,0 42,6 Q30,10 18,6 Z', 'rust', 'M18,1 H46 V12 H18 Z', curve('M30,-2 L22,0', INK, 2.4)))


# ============================================================================ backdrops: brighter, hazier, light shafts
BW, BH = 1536, 864


def wrap3(fn, x: float) -> str:
    return fn(x) + fn(x - BW) + fn(x + BW)


def shafts(xs, op=0.16) -> str:
    out = ''
    for x, w in xs:
        out += wrap3(lambda x, w=w: f'<path d="M{x},0 L{x + w},0 L{x + w + 260},{BH} L{x + 180},{BH} Z" fill="url(#shaft)" opacity="{op}"/>', x)
    return out


def bg_far() -> None:
    rnd = random.Random(7)
    s = ('<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">'
         '<stop offset="0" stop-color="#7E8698"/><stop offset="0.5" stop-color="#A2A6AC"/><stop offset="1" stop-color="#C4BCAA"/>'
         '</linearGradient><linearGradient id="fog" x1="0" y1="0" x2="0" y2="1">'
         '<stop offset="0" stop-color="#D8D2C4" stop-opacity="0"/><stop offset="0.55" stop-color="#D8D2C4" stop-opacity="0.45"/>'
         '<stop offset="1" stop-color="#E2DACA" stop-opacity="0.35"/></linearGradient>'
         '<linearGradient id="shaft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF6DC" stop-opacity="1"/>'
         '<stop offset="1" stop-color="#FFF6DC" stop-opacity="0"/></linearGradient></defs>'
         f'<rect width="{BW}" height="{BH}" fill="url(#sky)"/>')
    far = '#8C92A0'
    for i in range(8):
        x = i * 192 + 40
        s += wrap3(lambda x: (f'<rect x="{x}" y="120" width="56" height="{BH}" fill="{far}"/>'
                              f'<rect x="{x - 10}" y="104" width="76" height="22" fill="{far}"/>'
                              f'<path d="M{x + 56},180 Q{x + 124},90 {x + 192},180 V120 H{x + 56} Z" fill="{far}"/>'), x)
    s += f'<rect x="0" y="0" width="{BW}" height="110" fill="{far}"/>'

    def statue(x):
        c = '#959AA6'
        return (f'<path d="M{x},700 L{x + 20},420 Q{x + 60},330 {x + 110},420 L{x + 130},700 Z" fill="{c}"/>'
                f'<circle cx="{x + 65}" cy="350" r="52" fill="{c}"/>'
                f'<path d="M{x + 18},370 Q{x + 65},250 {x + 112},370 Q{x + 65},330 {x + 18},370 Z" fill="{c}"/>'
                f'<path d="M{x + 120},520 Q{x + 200},500 {x + 210},440 Q{x + 190},480 {x + 126},480 Z" fill="{c}"/>'
                f'<rect x="{x - 30}" y="690" width="190" height="200" fill="{c}"/>')
    s += wrap3(statue, 560)
    s += f'<rect width="{BW}" height="{BH}" fill="url(#fog)"/>'
    s += shafts(((180, 90), (700, 150), (1180, 70)), 0.22)
    for _ in range(70):
        x, y, r = rnd.uniform(0, BW), rnd.uniform(0, BH), rnd.uniform(1.5, 3.5)
        s += wrap3(lambda x, y=y, r=r: f'<circle cx="{x}" cy="{y}" r="{r}" fill="#FFF6DC" opacity="0.4"/>', x)
    (OUT / 'bg_far.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{BW}" height="{BH}" viewBox="0 0 {BW} {BH}">{s}</svg>', encoding='utf-8')


def bg_near() -> None:
    s = ('<defs><linearGradient id="fog2" x1="0" y1="0" x2="0" y2="1">'
         '<stop offset="0" stop-color="#B8B4AC" stop-opacity="0.1"/><stop offset="0.7" stop-color="#C4BEB2" stop-opacity="0.45"/>'
         '<stop offset="1" stop-color="#D2CABA" stop-opacity="0.7"/></linearGradient>'
         '<linearGradient id="shaft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF6DC" stop-opacity="1"/>'
         '<stop offset="1" stop-color="#FFF6DC" stop-opacity="0"/></linearGradient></defs>')
    near, trim = '#6E7484', '#7A8090'

    def pillar(x):
        return (f'<rect x="{x}" y="0" width="84" height="{BH}" fill="{near}"/>'
                f'<rect x="{x - 14}" y="70" width="112" height="26" fill="{trim}"/>'
                f'<rect x="{x - 14}" y="{BH - 120}" width="112" height="30" fill="{trim}"/>'
                + ''.join(f'<rect x="{x + 10}" y="{y}" width="64" height="6" fill="#646A7A"/>' for y in range(140, BH - 140, 90)))

    def banner(x):
        return (f'<path d="M{x},96 H{x + 70} V330 L{x + 35},300 L{x},330 Z" fill="#8E6E6A"/>'
                f'<circle cx="{x + 35}" cy="190" r="16" fill="none" stroke="#A8867C" stroke-width="6"/>')

    def chain(x):
        return ''.join(f'<rect x="{x}" y="{y}" width="10" height="22" rx="5" fill="none" stroke="#666C7C" stroke-width="5"/>'
                       for y in range(0, 300, 26))
    for x in (120, 760, 1220):
        s += wrap3(pillar, x)
    for x in (230, 1100):
        s += wrap3(banner, x)
    for x in (480, 980, 1420):
        s += wrap3(chain, x)
    s += f'<rect width="{BW}" height="{BH}" fill="url(#fog2)"/>'
    s += shafts(((420, 60), (980, 110)), 0.14)
    (OUT / 'bg_near.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{BW}" height="{BH}" viewBox="0 0 {BW} {BH}">{s}</svg>', encoding='utf-8')


if __name__ == '__main__':
    import sys
    sys.modules['hd_chars'] = sys.modules['__main__']  # one module: parts drawn elsewhere land in _parts
    import hd_desert as desert  # noqa: E402
    import hd_valley as valley  # noqa: E402
    import hd_world as world  # noqa: E402  (shares the helpers above)
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob('*.svg'):
        old.unlink()
    rakan()
    rakan_gear()
    kids()
    allies()
    husk()
    archer()
    shieldbearer()
    bat()
    jackal()
    cobra()
    scorpion()
    bg_far()
    bg_near()
    desert.bg_desert_far()
    desert.bg_desert_near()
    desert.vulture()
    valley.characters()
    valley.backdrops()
    sheets = world.world()
    DATA.mkdir(parents=True, exist_ok=True)
    (DATA / 'parts.json').write_text(json.dumps(_parts, indent=1), encoding='utf-8')
    (DATA / 'sheets.json').write_text(json.dumps(sheets, indent=1), encoding='utf-8')
    (DATA / 'armors.json').write_text(json.dumps(armor_variants(), indent=1), encoding='utf-8')
    print(len(_parts), 'parts,', len(sheets), 'sheets ->', OUT)
