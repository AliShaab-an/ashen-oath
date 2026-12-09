"""Ashen Oath art (the final style, see docs/ART_STYLE.md): terrain, props, effects and HUD sheets.

Terrain and back walls (individual hand-drawn stones), props, decor, traps, pickups, Sefa and the
portraits, effects, HUD icons and the dark foreground silhouettes. Each pixel-art texture gets an HD
twin with the same frames in a grid (4x, effects 2x); the game re-points the original frames at the
HD cells while the test is on (src/styletest/HdStyleTest.ts), so no gameplay code changes.

Written by scripts/art/hd_chars.py (run that).
"""
import math
import random

from hd_chars import C, EMBER, EMBER_DK, EMBER_HI, INK, OUT, capsule, ell, shape

SHEETS: dict[str, dict] = {}
G = 2  # gutter (HD px) round every cell

W_OUT = 3.0  # outline stroke in world px (drawn under the fill: 1.5 world px show)
W_IN = 0.9  # interior line work in world px

PAL = {
    'gold': ('#F2C440', '#C08A1E'), 'clay': ('#B8643A', '#86421E'), 'plum': ('#6E4080', '#4A2A5C'),
    'stone': ('#857462', '#5E5042'), 'slate': ('#3A4258', '#262C3E'), 'flame': ('#FF8A2A', '#E05A18'),
    'cream': ('#F0E2C0', '#C8B48C'), 'moss': ('#5E7A3A', '#405628'), 'iron': ('#5A5C66', '#3C3E48'),
    'shawl': ('#3F8088', '#2C5A62'), 'dress': ('#B98258', '#8A5C3A'), 'silver': ('#E8E4E0', '#B4B0B8'),
}
C.update(PAL)


def s(d, col, shade_d='', details='', sw=W_OUT, ink=True):
    return shape(d, col, shade_d, details, ink=ink, sw=sw)


def ln(pts, col=INK, w=W_IN, close=False):
    d = 'M' + ' L'.join(f'{x:.2f},{y:.2f}' for x, y in pts) + (' Z' if close else '')
    return f'<path d="{d}" stroke="{col}" stroke-width="{w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'


def pg(pts):
    return 'M' + ' L'.join(f'{x:.2f},{y:.2f}' for x, y in pts) + ' Z'


def sheet(key, fw, fh, n, draw, k=4, cols=None, file=None):
    """A sheet of n frames (fw x fh world px each) drawn at k x into a grid with gutters."""
    cols = cols or n
    rows = (n + cols - 1) // cols
    cw, ch = fw * k + 2 * G, fh * k + 2 * G
    body = []
    for i in range(n):
        x, y = (i % cols) * cw + G, (i // cols) * ch + G
        cid = f'c{key}{i}'
        body.append(f'<clipPath id="{cid}"><rect x="0" y="0" width="{fw}" height="{fh}"/></clipPath>'
                    f'<g transform="translate({x},{y}) scale({k})"><g clip-path="url(#{cid})">{draw(i)}</g></g>')
    W, H = cols * cw, rows * ch
    name = file or f's_{key}'
    (OUT / f'{name}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
                                     + ''.join(body) + '</svg>', encoding='utf-8')
    SHEETS[key] = {'file': name, 'k': k, 'fw': fw, 'fh': fh, 'n': n, 'cols': cols, 'g': G, 'w': W, 'h': H}


# ============================================================================ terrain
T = 64
CELL = T + 2 * G
BAND = 8  # outer outline, inside the tile
MORTAR = '#20160E'
TONES = {  # stone base, shade
    'edge': ('#6E5440', '#523C2C'),
    'd1': ('#5E4636', '#463226'),
    'd2': ('#4A382C', '#36281E'),
}
CAP, CAP_SH, SAND, SAND_SH = '#BE9C6A', '#957548', '#D8B47A', '#B08A52'
SCRATCH = ('#8A6E54', '#6E5644')  # highlight scratch on edge stones, on deeper stones
DEBRIS = '#8A7058'
BACK = {'tone': ('#ACA79F', '#A39E96'), 'joint': '#99948C', 'line': '#8F8A83'}
ROPE = False  # planks lashed with rope (desert) instead of nailed

# terrain themes (docs/ART_STYLE.md section 4): the module globals above are swapped per theme
THEMES = {
    'tomb': {'suffix': '', 'files': ('terrain2', 'backwall2'), 'seed': 11,
             'TONES': dict(TONES), 'MORTAR': MORTAR, 'CAP': CAP, 'CAP_SH': CAP_SH, 'SAND': SAND, 'SAND_SH': SAND_SH,
             'SCRATCH': SCRATCH, 'DEBRIS': DEBRIS, 'BACK': BACK, 'ROPE': False},
    # generic desert (World 1, "The Years of Light"): warm sandstone, pale worn lips, deep sand drifts,
    # rope-lashed planks and a sun-bleached block wall
    'desert': {'suffix': '_desert', 'files': ('terrain_desert', 'backwall_desert'), 'seed': 23,
               'TONES': {'edge': ('#B48A58', '#8A6640'), 'd1': ('#A27A4C', '#7C5A36'), 'd2': ('#8E6A42', '#6A4C2E')},
               'MORTAR': '#3E2A18', 'CAP': '#E2C690', 'CAP_SH': '#BFA06A', 'SAND': '#EED29A', 'SAND_SH': '#C9A868',
               'SCRATCH': ('#D4B07C', '#B8925E'), 'DEBRIS': '#C49A62',
               'BACK': {'tone': ('#C8B89A', '#BCAC8E'), 'joint': '#B0A084', 'line': '#A49478'}, 'ROPE': True},
    # the Valley of Fortresses (World 2): olive stone, grass lips, mud-brick walls
    'valley': {'suffix': '_valley', 'files': ('terrain_valley', 'backwall_valley'), 'seed': 37,
               'TONES': {'edge': ('#7A6A48', '#5A4C34'), 'd1': ('#6C5E40', '#51442F'), 'd2': ('#5C503A', '#443A2A')},
               'MORTAR': '#241C10', 'CAP': '#7E9A46', 'CAP_SH': '#5E7432', 'SAND': '#92AE54', 'SAND_SH': '#6C8A3A',
               'SCRATCH': ('#9A8A64', '#7E7050'), 'DEBRIS': '#8A8A4E',
               'BACK': {'tone': ('#B8A07A', '#AC9470'), 'joint': '#9E8A68', 'line': '#94805F'}, 'ROPE': False},
    # indoors (cisterns, the citadel): the same olive stone with a worn stone lip and darker mud brick
    'valley_in': {'suffix': '_valley_in', 'files': ('terrain_valley_in', 'backwall_valley_in'), 'seed': 53,
                  'TONES': {'edge': ('#756548', '#574A34'), 'd1': ('#66583F', '#4D4130'), 'd2': ('#564B38', '#40382A')},
                  'MORTAR': '#1E170E', 'CAP': '#A8996E', 'CAP_SH': '#85774F', 'SAND': '#B8AA7C', 'SAND_SH': '#948660',
                  'SCRATCH': ('#948462', '#76694C'), 'DEBRIS': '#9A8C62',
                  'BACK': {'tone': ('#9C8A68', '#907E5E'), 'joint': '#85754F', 'line': '#7A6A4C'}, 'ROPE': False},
}


def jit(rnd, a):
    return rnd.uniform(-a, a)


def stone(rnd, x0, y0, x1, y1, tone, lw=4.2, crack=0.3, chip=0.25):
    """One hand-drawn stone: uneven corners, one shade tone, a thick ink line, cracks and chips."""
    base, sh = TONES[tone] if tone in TONES else tone
    c = 3.0
    pts = [(x0 + c + jit(rnd, 1.2), y0 + jit(rnd, 1.2)), ((x0 + x1) / 2 + jit(rnd, 3), y0 + jit(rnd, 1.4)),
           (x1 - c + jit(rnd, 1.2), y0 + jit(rnd, 1.2)), (x1 + jit(rnd, 1.2), y0 + c + jit(rnd, 1.2)),
           (x1 + jit(rnd, 1.4), (y0 + y1) / 2 + jit(rnd, 2)), (x1 + jit(rnd, 1.2), y1 - c + jit(rnd, 1.2)),
           (x1 - c + jit(rnd, 1.2), y1 + jit(rnd, 1.2)), ((x0 + x1) / 2 + jit(rnd, 3), y1 + jit(rnd, 1.4)),
           (x0 + c + jit(rnd, 1.2), y1 + jit(rnd, 1.2)), (x0 + jit(rnd, 1.2), y1 - c + jit(rnd, 1.2)),
           (x0 + jit(rnd, 1.4), (y0 + y1) / 2 + jit(rnd, 2)), (x0 + jit(rnd, 1.2), y0 + c + jit(rnd, 1.2))]
    if rnd.random() < chip:  # a chipped corner
        i = rnd.choice((0, 3, 6, 9))
        px, py = pts[i]
        pts[i] = (px + (4 if i in (0, 9) else -4), py + (4 if i in (0, 3) else -4))
    d = pg(pts)
    h = y1 - y0
    shade = f'M{x0 - 4},{y1 - max(4, h * 0.28)} H{x1 + 4} V{y1 + 4} H{x0 - 4} Z M{x1 - 4.5},{y0 - 4} H{x1 + 4} V{y1 + 4} H{x1 - 4.5} Z'
    det = ''
    if rnd.random() < crack and (x1 - x0) > 14:
        cx, cy = rnd.uniform(x0 + 5, x1 - 5), y0 + 2
        p = [(cx, cy)]
        for _ in range(3):
            cx += jit(rnd, 4)
            cy += rnd.uniform(3, 6)
            p.append((cx, min(cy, y1 - 2)))
        det += ln(p, INK, 2.4)
    if rnd.random() < 0.35:  # a little highlight scratch
        det += ln([(x0 + 4, y0 + 4), (x0 + 4 + rnd.uniform(4, 9), y0 + 4)], SCRATCH[0] if tone == 'edge' else SCRATCH[1], 2)
    return _stone_svg(d, base, sh, shade, det, lw)


_sid = [0]


def _stone_svg(d, base, sh, shade, det, lw):
    _sid[0] += 1
    k = f'st{_sid[0]}'
    return (f'<clipPath id="{k}"><path d="{d}"/></clipPath><path d="{d}" fill="{base}"/>'
            f'<g clip-path="url(#{k})"><path d="{shade}" fill="{sh}"/>{det}</g>'
            f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{lw:.1f}" stroke-linejoin="round"/>')


def masonry(rnd, x0, y0, x1, y1, tone, gap=2.6, lw=4.2, crack=0.3, big=False):
    """Rows of stones of varied sizes inside a rect (mortar shows between them). big: deep rock."""
    out = ''
    y = y0
    while y < y1 - 4:
        h = rnd.choice((32, 32, 64) if big else (21, 26, 32))
        if y1 - (y + h) < 14:
            h = y1 - y
        x = x0
        while x < x1 - 4:
            w = rnd.choice((32, 48, 64) if big else (27, 34, 42, 50))
            if x1 - (x + w) < 13:
                w = x1 - x
            out += stone(rnd, x + gap, y + gap, x + w - gap, y + h - gap, tone, lw, crack)
            x += w
        y += h
    return out


def wobble(rnd, a, b, n=4, amp=1.6):
    """Points from a to b with the inner ones jittered (endpoints fixed, so neighbours meet)."""
    (ax, ay), (bx, by) = a, b
    pts = []
    for i in range(1, n):
        f = i / n
        px, py = ax + (bx - ax) * f, ay + (by - ay) * f
        if ax == bx:
            px += jit(rnd, amp)
        else:
            py += jit(rnd, amp)
        pts.append((px, py))
    return pts


def ttile(mask, corners, rnd, tone='edge'):
    n, e, s_, w = mask & 1, mask & 2, mask & 4, mask & 8
    ext = 26
    x0, y0 = (-ext if w else 0), (-ext if n else 0)
    x1, y1 = (T + ext if e else T), (T + ext if s_ else T)
    R = 16
    rnw, rne = (R if not n and not w else 0), (R if not n and not e else 0)
    rse, rsw = (R if not s_ and not e else 0), (R if not s_ and not w else 0)
    # the outer shape, its exposed edges hand-wobbled
    d = f'M{x0 + rnw},{y0} '
    if not n:
        d += ''.join(f'L{x:.1f},{y:.1f} ' for x, y in wobble(rnd, (x0 + rnw, y0), (x1 - rne, y0)))
    d += f'L{x1 - rne},{y0} ' + (f'Q{x1},{y0} {x1},{y0 + rne} ' if rne else '')
    if not e:
        d += ''.join(f'L{x:.1f},{y:.1f} ' for x, y in wobble(rnd, (x1, y0 + rne), (x1, y1 - rse)))
    d += f'L{x1},{y1 - rse} ' + (f'Q{x1},{y1} {x1 - rse},{y1} ' if rse else '')
    if not s_:
        d += ''.join(f'L{x:.1f},{y:.1f} ' for x, y in wobble(rnd, (x1 - rse, y1), (x0 + rsw, y1)))
    d += f'L{x0 + rsw},{y1} ' + (f'Q{x0},{y1} {x0},{y1 - rsw} ' if rsw else '')
    if not w:
        d += ''.join(f'L{x:.1f},{y:.1f} ' for x, y in wobble(rnd, (x0, y1 - rsw), (x0, y0 + rnw)))
    d += f'L{x0},{y0 + rnw} ' + (f'Q{x0},{y0} {x0 + rnw},{y0} ' if rnw else '') + 'Z'
    k = f't{_sid[0]}x'
    _sid[0] += 1
    body = f'<clipPath id="{k}"><path d="{d}"/></clipPath><path d="{d}" fill="{MORTAR}"/><g clip-path="url(#{k})">'
    top = 0 if not n else -1
    body += masonry(rnd, -2 if w else 0, 30 if not n else -2, T + 2 if e else T, T + 2 if s_ else T, tone,
                    crack=0.12 if tone != 'edge' else 0.25, big=tone != 'edge')
    if top == 0:  # the worn lip on every top: slabs, chips, a crack, a sand drift, debris
        ly = 31 + jit(rnd, 1.5)
        lip = pg([(-30, -2), (T + 30, -2), (T + 30, ly + jit(rnd, 1.5)), (T * 0.66, ly + jit(rnd, 2)), (T * 0.33, ly + jit(rnd, 2)), (-30, ly)])
        body += f'<path d="{lip}" fill="{CAP}"/><path d="M-30,{ly - 6} H{T + 30} V{ly + 3} H-30 Z" fill="{CAP_SH}"/>'
        body += ln([(-30, ly), (T * 0.33, ly + jit(rnd, 1.5)), (T * 0.66, ly + jit(rnd, 1.5)), (T + 30, ly)], INK, 4.4)
        for _ in range(rnd.choice((0, 1, 1, 2))):  # slab joints
            jx = rnd.uniform(10, T - 10)
            body += ln([(jx, 6), (jx + jit(rnd, 2), ly)], INK, 3.6)
        if rnd.random() < 0.5:
            cx = rnd.uniform(8, T - 8)
            body += ln([(cx, ly), (cx + 3, ly - 6), (cx - 1, ly - 11)], INK, 2.4)
        if rnd.random() < 0.5:  # chip out of the lip edge
            cx = rnd.uniform(10, T - 14)
            body += f'<path d="{pg([(cx, ly + 1), (cx + 5, ly - 4), (cx + 10, ly + 1)])}" fill="{MORTAR}" stroke="{INK}" stroke-width="2.6" stroke-linejoin="round"/>'
    if not s_:  # undersides fall into shadow
        body += f'<path d="M-30,{T - 14} H{T + 30} V{T + 30} H-30 Z" fill="#000" opacity="0.28"/>'
    body += '</g>'
    body += f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{BAND * 2}" stroke-linejoin="round"/>'
    if top == 0:  # sand drift + debris sit on the top line
        if rnd.random() < 0.45:
            a = rnd.uniform(-6, T * 0.5)
            b = a + rnd.uniform(22, 40)
            hh = rnd.uniform(5, 8)
            body += (f'<path d="M{a},{BAND - 1} Q{(a + b) / 2},{BAND - 1 - hh * 2} {b},{BAND - 1} Z" fill="{SAND}" stroke="{INK}" '
                     f'stroke-width="3" stroke-linejoin="round"/>'
                     f'<path d="M{(a + b) / 2},{BAND - 2} Q{b - 4},{BAND - 2} {b - 1},{BAND - 1}" stroke="{SAND_SH}" stroke-width="2.5" fill="none"/>')
        for _ in range(rnd.choice((0, 1, 1, 2, 3))):
            px, rx = rnd.uniform(6, T - 6), rnd.uniform(2.5, 4.5)
            body += f'<path d="{ell(px, BAND - 2.5, rx, rx * 0.7)}" fill="{rnd.choice((CAP, DEBRIS, SAND))}" stroke="{INK}" stroke-width="2.6"/>'
    for bit, (cx, cy), need in ((1, (T, 0), n and e), (2, (T, T), s_ and e), (4, (0, T), s_ and w), (8, (0, 0), n and w)):
        if need and not (corners & bit):
            body += f'<circle cx="{cx}" cy="{cy}" r="{BAND + 3}" fill="{INK}"/>'
    return body


def plank(kind, rnd):
    x0 = -G - 6 if kind in ('mid', 'right') else 5
    x1 = T + G + 6 if kind in ('mid', 'left') else T - 5
    board = capsule(x0, 4, x1, 24, 4) if kind != 'mid' else f'M{x0},4 H{x1} V24 H{x0} Z'
    grain = ''.join(ln([(x0 + 4, y + jit(rnd, 1)), (rnd.uniform(20, 44), y + jit(rnd, 1))], C['wood'][1], 2.2) for y in (10, 16))
    grain += ln([(rnd.uniform(26, 40), 13), (x1 - 4, 13 + jit(rnd, 1))], C['wood'][1], 2.2)
    nails = ''.join(f'<circle cx="{x}" cy="9" r="2.2" fill="{INK}"/>' for x in (12, 52) if x0 < x < x1)
    if ROPE:  # lashed: two rope bands per board instead of nails
        nails = ''.join(s(f'M{x - 3},2 H{x + 3} V26 H{x - 3} Z', 'sand', f'M{x},2 H{x + 4} V26 H{x} Z',
                          ln([(x - 3, 9), (x + 3, 7)], INK, 1.6) + ln([(x - 3, 16), (x + 3, 14)], INK, 1.6) + ln([(x - 3, 23), (x + 3, 21)], INK, 1.6), sw=4)
                        for x in (12, 52) if x0 < x < x1)
    out = shape(board, 'wood', f'M{x0 - 4},18 H{x1 + 4} V30 H{x0 - 4} Z', grain + nails, sw=BAND * 2 - 2)
    if kind in ('left', 'single'):
        out = shape('M10,20 L20,20 L13,44 L7,44 Z', 'wood', 'M15,18 H24 V46 H15 Z', sw=9) + out
    if kind in ('right', 'single'):
        out = shape('M44,20 L54,20 L57,44 L51,44 Z', 'wood', 'M50,18 H60 V46 H50 Z', sw=9) + out
    return out


def backwall(rnd):
    """Back wall: big soft stones, low contrast, close to light fog (it never competes with gameplay)."""
    tone = BACK['tone']
    out = f'<rect x="-4" y="-4" width="{T + 8}" height="{T + 8}" fill="{BACK["joint"]}"/>'
    y = -rnd.choice((0, 8, 16))
    while y < T:
        h = rnd.choice((24, 32, 40))
        x = -rnd.choice((0, 14, 28, 40))
        while x < T:
            w = rnd.choice((40, 52, 64))
            out += stone(rnd, x + 1.4, y + 1.4, x + w - 1.4, y + h - 1.4, tone, lw=1.6, crack=0.04).replace(f'stroke="{INK}"', f'stroke="{BACK["line"]}"')
            x += w
        y += h
    return out


def terrain(theme='tomb'):
    th = THEMES[theme]
    g = globals()
    for k in ('TONES', 'MORTAR', 'CAP', 'CAP_SH', 'SAND', 'SAND_SH', 'SCRATCH', 'DEBRIS', 'BACK', 'ROPE'):
        g[k] = th[k]
    rnd = random.Random(th['seed'])
    tfile, bfile = th['files']
    canon = {}  # (mask, corners) -> variant ids
    cells = []

    def add(svg):
        cells.append(svg)
        return len(cells) - 1
    for m in range(16):
        for c in range(16):
            n, e, s_, w = m & 1, m & 2, m & 4, m & 8
            need = (1 if n and e else 0) | (2 if s_ and e else 0) | (4 if s_ and w else 0) | (8 if n and w else 0)
            if c & ~need:
                continue  # only corners between two solid sides matter
            if m == 15 and c == 15:
                continue
            canon[f'{m},{c}'] = [add(ttile(m, c, rnd)) for _ in range(3)]
    interior = {'d1': [add(ttile(15, 15, rnd, 'd1')) for _ in range(12)], 'd2': [add(ttile(15, 15, rnd, 'd2')) for _ in range(8)]}
    planks = {kd: add(plank(kd, rnd)) for kd in ('single', 'left', 'mid', 'right')}
    cols = 14
    rows = (len(cells) + cols - 1) // cols
    body = ''
    for i, svg in enumerate(cells):
        cx, cy = (i % cols) * CELL + G, (i // cols) * CELL + G
        k = f'tc{i}'
        body += (f'<clipPath id="{k}"><rect x="{-G}" y="{-G}" width="{CELL}" height="{CELL}"/></clipPath>'
                 f'<g transform="translate({cx},{cy})" clip-path="url(#{k})">{svg}</g>')
    W, H = cols * CELL, rows * CELL
    (OUT / f'{tfile}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{body}</svg>', encoding='utf-8')
    back = [backwall(rnd) for _ in range(12)]
    bb = ''
    for i, svg in enumerate(back):
        cx = i * CELL + G
        k = f'bc{i}'
        bb += (f'<clipPath id="{k}"><rect x="{-G}" y="{-G}" width="{CELL}" height="{CELL}"/></clipPath>'
               f'<g transform="translate({cx},{G})" clip-path="url(#{k})">{svg}</g>')
    (OUT / f'{bfile}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{12 * CELL}" height="{CELL}" viewBox="0 0 {12 * CELL} {CELL}">{bb}</svg>', encoding='utf-8')
    SHEETS['__terrain' + th['suffix']] = {'file': tfile, 'tile': T, 'margin': G, 'spacing': 2 * G, 'cols': cols, 'w': W, 'h': H,
                           'blob': canon, 'interior': interior, 'planks': planks}
    SHEETS['__backwall' + th['suffix']] = {'file': bfile, 'tile': T, 'margin': G, 'spacing': 2 * G, 'n': 12, 'w': 12 * CELL, 'h': CELL}


# ============================================================================ props and pickups
def coin(i):
    wv = (1, 0.62, 0.16, 0.62)[i]
    rx = 6 * wv
    out = s(ell(8, 8, rx, 6), 'gold', f'M{8 + rx * 0.25},0 H16 V16 H{8 + rx * 0.25} Z')
    if wv > 0.5:
        out += f'<path d="{ell(8, 8, rx * 0.62, 3.8)}" fill="none" stroke="{C["gold"][1]}" stroke-width="{W_IN}"/>'
        out += ln([(8, 5.6), (8, 10.4)], INK, W_IN * 1.1) if wv < 0.9 else (
            f'<path d="{ell(8, 8, 1.6, 1.6)}" fill="{INK}"/>' + ''.join(ln([(8 + math.cos(a) * 2.4, 8 + math.sin(a) * 2.4), (8 + math.cos(a) * 3.3, 8 + math.sin(a) * 3.3)], INK, 0.7) for a in [j * math.pi / 4 for j in range(8)]))
        out += ln([(8 - rx * 0.62, 6.5), (8 - rx * 0.4, 4.3)], '#FFF4C8', 0.9)
    return out


def pot(_):
    body = 'M6,2.5 H10 L10,4.4 Q14.6,6 14,10.6 Q13.4,14.6 8,14.7 Q2.6,14.6 2,10.6 Q1.4,6 6,4.4 Z'
    return s(body, 'clay', 'M9.6,3 L16,3 L16,16 L8,16 Q12.6,13 12.2,9 Q11.8,6 9.6,3 Z',
             s('M2.6,8.2 Q8,9.4 13.4,8.2 L13.6,10.4 Q8,11.6 2.4,10.4 Z', 'red', '', '', sw=W_IN * 1.4)
             + ln([(5.4, 4.6), (10.6, 4.6)], INK, W_IN) + ln([(4.4, 11.8), (5.6, 13), (5, 14)], INK, 0.7)
             + ln([(4, 6.6), (3.6, 7.6)], '#E6A070', 0.8))


def crate(_):
    return s(capsule(1, 1, 13, 13, 1.2), 'wood', 'M9.5,0 H14 V14 H0 V10.4 H9.5 Z',
             ln([(1.4, 4.8), (12.6, 4.8)], INK, W_IN) + ln([(1.4, 9.2), (12.6, 9.2)], INK, W_IN)
             + ln([(2.6, 2.6), (11.4, 11.4)], C['wood'][1], 1.8) + ln([(2.6, 2.6), (11.4, 11.4)], INK, 0.6)
             + ''.join(f'<circle cx="{x}" cy="{y}" r="0.6" fill="{INK}"/>' for x, y in ((2.6, 2.6), (11.4, 2.6), (2.6, 11.4), (11.4, 11.4))))


def chest(i):
    open_, secret = i in (1, 3), i >= 2
    body = 'plum' if secret else 'wood'
    trim = 'gold' if secret else 'bronze'
    out = ''
    if open_:
        out += s('M2,6.5 L3.5,0.6 H12.5 L14,6.5 Z', body, 'M10,0 H16 V8 H10 Z', ln([(3, 3.6), (13, 3.6)], INK, W_IN), sw=2.4)
        out += f'<path d="M3,6.5 H13 V8.2 H3 Z" fill="{EMBER_HI}" opacity="0.9"/>'
    out += s('M1.5,6.5 H14.5 V13.2 H1.5 Z', body, 'M10.5,6 H16 V14 H0 V11 H10.5 Z',
             ln([(1.5, 9.6), (14.5, 9.6)], INK, W_IN), sw=2.4)
    if not open_:
        out += s('M1.5,6.5 Q8,1.2 14.5,6.5 Z', body, 'M10,0 H16 V7 H10 Z', '', sw=2.4)
    out += s('M3.2,6.5 H5 V13.2 H3.2 Z M11,6.5 H12.8 V13.2 H11 Z', trim, '', '', sw=1.2)
    out += s(capsule(6.6, 7.6, 9.4, 11, 0.8), trim, '', f'<circle cx="8" cy="9.6" r="0.6" fill="{INK}"/>', sw=1.2)
    return out


def torch(i):
    fl = (0, 1, 2, 1)[i]
    plate = s(capsule(13.5, 18, 18.5, 29, 1.5), 'iron', 'M16.5,17 H20 V30 H16.5 Z', f'<circle cx="16" cy="26.5" r="0.8" fill="{INK}"/>', sw=2.4)
    arm = s('M15,16 H17 L16.8,22 H15.2 Z', 'bronze', '', '', sw=2.2)
    cup = s('M11.6,13.4 H20.4 L18.6,17.4 H13.4 Z', 'bronze', 'M17,12 H22 V18 H17 Z', ln([(12.4, 14.8), (19.6, 14.8)], INK, 0.7), sw=2.4)
    h = (9.5, 10.6, 9)[fl]
    sway = (0, 0.9, -0.8)[fl]
    flame = s(f'M12.6,13.4 Q11.6,9.6 14.4,7.4 Q14.6,{13.4 - h + 2} {16 + sway},{13.4 - h} Q18.8,8 19.4,10.4 Q20.2,12 19.4,13.4 Z', 'flame', '', '', sw=2.2)
    core = f'<path d="M14.4,13.4 Q13.8,10.6 15.4,9.6 Q16 {13.4 - h + 4.5} {16.2 + sway * 0.6},{13.4 - h + 3.2} Q18,10.6 17.8,13.4 Z" fill="{EMBER_HI}"/>'
    return plate + arm + cup + flame + core


def tablet(_):
    return s('M2,3 Q8,0.6 14,3 L14.6,15 H1.4 Z', 'stone', 'M10,0 H16 V16 H10 Z M0,12.6 H16 V16 H0 Z',
             ''.join(ln([(4, y), (12, y + 0.2)], INK, 0.7) for y in (6, 8.4, 10.8)) + ln([(3.6, 4.6), (5.6, 4)], '#A8957E', 0.7))


def stele(i):
    lit = i > 0
    glyph = EMBER if lit else '#59607A'
    out = s('M3,4 Q8,-0.4 13,4 V30.6 H3 Z', 'slate', 'M10,0 H16 V32 H10 Z', ln([(4.4, 27), (11.6, 27)], INK, W_IN))
    if lit:
        out += f'<circle cx="8" cy="15" r="{7 + i}" fill="{EMBER}" opacity="0.18"/>'
    out += ln([(8, 8), (8, 22)], glyph, 1.5) + ln([(5.6, 11), (10.4, 11)], glyph, 1.3) + f'<circle cx="8" cy="17" r="{1.8 if lit else 1.4}" fill="{EMBER_HI if lit else glyph}"/>'
    out += s('M1.6,30 H14.4 V32 H1.6 Z', 'stone', '', '', sw=1.6)
    return out


SPIKE_H = (2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 24, 23, 20, 20, 16, 12, 8)


def spikes(i):
    h = SPIKE_H[i]
    out = s('M1,29.5 H31 V32 H1 Z', 'stone', '', '', sw=1.8)
    for k_ in range(4):
        x = 4 + k_ * 8
        hh = h + (0.6 if k_ % 2 else 0)
        if h > 4:
            out += s(f'M{x - 2.2},30 L{x - 1.4},{30 - hh + 4} L{x},{30 - hh} L{x + 1.4},{30 - hh + 4} L{x + 2.2},30 Z', 'iron', f'M{x},{30 - hh} L{x + 3},{30 - hh} V31 H{x} Z',
                     ln([(x - 0.4, 30 - hh + 3), (x - 0.6, 28)], '#9AA0AE', 0.6), sw=1.8)
        else:
            out += s(f'M{x - 2.4},30 L{x},{30 - hh} L{x + 2.4},30 Z', 'iron', '', '', sw=1.6)
    return out


def crumble(i):
    out = s(capsule(0.6, 0.6, 15.4, 15.4, 1.6), 'sand', 'M0,11 H16 V16 H0 Z M11.5,0 H16 V16 H11.5 Z',
            ln([(4, 1), (6, 6), (4.6, 10), (7, 15)], INK, W_IN) + (ln([(10, 2), (8.6, 7), (12, 11), (11, 15)], INK, W_IN) + ln([(6, 6), (10.4, 7.4)], INK, 0.8) if i else ''), sw=2.4)
    return out


def trap_jet(_):
    return s(capsule(0.8, 2, 13.2, 7.6, 1.2), 'iron', 'M0,5.6 H14 V8 H0 Z', s(capsule(5, 0.6, 9, 3.4, 1), 'red', '', '', sw=1.4))


def trap_stone(_):
    return s(capsule(1, 1, 15, 13.4, 1.6), 'stone', 'M0,9.6 H16 V14 H0 Z M11.6,0 H16 V14 H11.6 Z',
             ln([(3, 5), (7, 5.4), (8, 8)], INK, W_IN) + ln([(10, 3), (12, 3.4)], '#A8957E', 0.7), sw=2.4)


def trap_sand(_):
    rnd = random.Random(5)
    out = f'<rect x="-1" y="-1" width="18" height="18" fill="{SAND}"/>'
    for _ in range(9):
        x, y = rnd.uniform(0, 16), rnd.uniform(0, 16)
        for dx in (-16, 0, 16):
            out += ln([(x + dx - 1.6, y), (x + dx + 1.6, y + 0.4)], SAND_SH, 0.7)
    out += f'<rect x="-1" y="-1" width="18" height="2.4" fill="#E6C892"/>'
    return out


def heart(_):
    return s('M6,11 Q0.4,7 1,4 Q1.6,1 4,1.2 Q5.4,1.4 6,3 Q6.6,1.4 8,1.2 Q10.4,1 11,4 Q11.6,7 6,11 Z', 'red', 'M7.6,0 H12 V12 H6 Q9.6,8.4 9.4,5 Z',
             ln([(3, 3.4), (2.6, 5)], '#FF9A80', 0.9))


def memories(i):
    if i == 0:  # the shield he was given as a boy: a small round bronze shield, worn, one rivet missing
        return (s(ell(10, 10, 8.6, 8.6), 'bronze', 'M12,0 H20 V20 H12 Z',
                  f'<path d="{ell(10, 10, 6, 6)}" fill="none" stroke="{C["bronze"][1]}" stroke-width="0.9"/>'
                  + ''.join(f'<circle cx="{10 + math.cos(a_) * 7.2:.1f}" cy="{10 + math.sin(a_) * 7.2:.1f}" r="0.55" fill="{C["leather"][1]}"/>' for a_ in [k * math.pi / 3 for k in range(6)])
                  + f'<circle cx="10" cy="10" r="2.4" fill="{C["gold"][0]}" stroke="{INK}" stroke-width="0.7"/>', sw=2.4)
                + ln([(4.6, 5), (7, 3.4)], '#FFF4D0', 0.9))
    if i == 1:  # a shard of the sword that broke on the Hill: a jagged steel sliver
        return (s('M3,17 L9,3 L11.4,5 L10.6,8.4 L13.4,9.4 L11,12.4 L12.4,17.6 Z', 'steel', 'M9,3 L11.4,5 L10.6,8.4 L13.4,9.4 L11,12.4 L12.4,17.6 L9,17.6 Z',
                  ln([(8.6, 6), (7.4, 14)], '#FFFFFF', 0.7), sw=2.2)
                + s(capsule(2, 16.4, 8, 18.6, 0.8), 'leather', '', '', sw=1.4))
    if i == 2:  # a handful of earth from the trench: a small mound of dark soil with a few pebbles and a splinter of wood
        return (s('M2,17 Q3,9 9,8 Q15,8.4 18,17 Z', 'wood', 'M11,8 H20 V18 H8 Z',
                  ln([(6, 13), (8, 12.6)], INK, 0.7) + ln([(12, 12), (14.4, 13)], INK, 0.7) + f'<circle cx="7" cy="15" r="0.9" fill="{C["stone"][0]}" stroke="{INK}" stroke-width="0.5"/>'
                  + f'<circle cx="13.4" cy="15.4" r="0.8" fill="{C["stone"][0]}" stroke="{INK}" stroke-width="0.5"/>', sw=2.2)
                + s('M14,8 L17.6,3 L18.6,4 L15.6,9 Z', 'wood', '', '', sw=1.2))
    if i == 3:  # an arrowhead from the first fort: a small flint-grey arrowhead, a splinter of shaft still bound to it
        return (s('M10,2 L16.4,14 L10,11.6 L3.6,14 Z', 'steel', 'M10,2 L16.4,14 L10,11.6 Z', ln([(10, 5), (10, 10)], '#FFFFFF', 0.7), sw=2.2)
                + s(capsule(9, 11.4, 11, 18.4, 1.0), 'wood', '', ln([(9.6, 13.6), (10.4, 16.6)], INK, 0.6), sw=1.6)
                + ln([(7.2, 15.6), (12.8, 15.6)], C['leather'][1], 1.2))
    if i == 4:  # a cup of water from the valley wells: a clay cup, water shining at its brim
        return (s('M3.6,6 H16.4 Q15.8,17 10,17.8 Q4.2,17 3.6,6 Z', 'bronze', 'M12,0 H20 V20 H12 Z', ln([(4.4, 11), (15.6, 11)], INK, 0.7) + ln([(5.4, 14), (14.6, 14)], INK, 0.6), sw=2.2)
                + f'<ellipse cx="10" cy="6.2" rx="6.4" ry="1.8" fill="#9ACBFF" stroke="{INK}" stroke-width="1"/>'
                + ln([(7, 6), (9.4, 5.6)], '#FFFFFF', 0.7)
                + s('M16,8 Q20.4,8.6 19,13 Q17.8,15 15.6,14.6', 'bronze', '', '', sw=1.6))
    # i == 5: a splinter from the Great Gate: a long jagged sliver of dark wood with an iron stud still in it
    return (s('M2.4,17.4 L7,2.6 L9.4,5 L9,9 L12.8,8 L11,12.6 L14.6,13.4 L16.4,17.8 Z', 'wood', 'M8,2.6 L9.4,5 L9,9 L12.8,8 L11,12.6 L14.6,13.4 L16.4,17.8 L8,17.8 Z',
              ln([(7, 6), (5.4, 15)], INK, 0.7) + ln([(10.2, 11), (9.4, 16)], INK, 0.6), sw=2.2)
            + f'<circle cx="8.6" cy="12" r="1.5" fill="{C["steel"][0]}" stroke="{INK}" stroke-width="0.7"/>')


def door(_):
    out = s('M2,48 V12 Q16,-1 30,12 V48 Z', 'stone', 'M24,0 H32 V48 H24 Z', ''.join(ln([(2, y), (6, y)], INK, W_IN) + ln([(26, y), (30, y)], INK, W_IN) for y in (20, 30, 40)))
    out += s('M7,48 V15 Q16,6.4 25,15 V48 Z', 'night', 'M7,40 H25 V48 H7 Z',
             ln([(16, 9), (16, 48)], INK, W_IN) + ''.join(ln([(7.6, y), (24.4, y)], C['bronze'][1], 1.4) for y in (22, 36)))
    out += f'<circle cx="21" cy="30" r="1.2" fill="{C["bronze"][0]}" stroke="{INK}" stroke-width="0.6"/>'
    out += s('M5,11.6 Q16,2.6 27,11.6 L25.6,14 Q16,6 6.4,14 Z', 'bronze', '', f'<circle cx="16" cy="6.6" r="1.4" fill="{EMBER}"/>', sw=1.8)
    return out


def sefa(i):
    """Sefa, the old chronicler of the future: a kind, wise grandmother in a teal shawl, the Lantern in her hand."""
    b = math.sin(i / 6 * math.pi * 2) * 0.7
    sw_ = math.sin(i / 6 * math.pi * 2 + 1) * 1.2
    glow = f'<circle cx="{30 + sw_}" cy="{30 + b}" r="9" fill="#FFD878" opacity="0.22"/><circle cx="{30 + sw_}" cy="{30 + b}" r="5" fill="#FFE9A8" opacity="0.25"/>'
    dress = s(f'M10,47.6 Q10,34 12.4,26 Q14,21 19,20.4 Q24,21 26,26 Q29,36 29,47.6 L25,46 L21.6,47.8 L18,46 L14.4,47.8 Z', 'dress',
              'M22,20 H32 V48 H22 Z', ln([(14, 34), (13, 46)], INK, W_IN) + ln([(19, 30), (19, 46)], C['dress'][1], 1.1), sw=2.8)
    # the shawl: over the head and shoulders, falling to the waist
    shawl = s(f'M11.6,{27 + b} Q10.4,{13 + b} 19,{10.4 + b} Q27.4,{12 + b} 27,{25 + b} Q28,{31 + b} 26.4,{35 + b} Q19,{32 + b} 12.6,{35 + b} Q11,{31 + b} 11.6,{27 + b} Z',
              'shawl', f'M21,{10 + b} H30 V{36 + b} H22 Z', ln([(15, 30 + b), (14.4, 34 + b)], INK, 0.8) + ln([(23, 29 + b), (23.6, 33 + b)], C['shawl'][1], 0.9), sw=2.6)
    hairline = s(f'M12.6,{22 + b} Q12.4,{12 + b} 19.4,{11.6 + b} Q26.4,{12 + b} 26,{22 + b} Q24.6,{17.4 + b} 19.4,{16.6 + b} Q14,{17.4 + b} 12.6,{22 + b} Z', 'silver', '', '', sw=1.4)
    face = s(f'M14.6,{20 + b} Q14.6,{15.8 + b} 19.2,{15.6 + b} Q23.8,{15.8 + b} 24,{20 + b} Q23.6,{24.6 + b} 19.2,{25 + b} Q15,{24.6 + b} 14.6,{20 + b} Z', 'skin',
             f'M20.6,{15.6 + b} H25 V{26 + b} H20.6 Z',
             ln([(16.4, 19.6 + b), (17.8, 19 + b), (19, 19.6 + b)], INK, 0.8) + ln([(20.6, 19.6 + b), (21.8, 19 + b), (23, 19.6 + b)], INK, 0.8)
             + ln([(17.6, 22.6 + b), (19.2, 23.6 + b), (21.2, 22.6 + b)], INK, 0.8)
             + ln([(15.8, 17.6 + b), (16.8, 17.8 + b)], '#B89A80', 0.5) + ln([(22.6, 17.8 + b), (23.6, 17.6 + b)], '#B89A80', 0.5)
             + f'<circle cx="16.4" cy="22" r="1.1" fill="#E8A090" opacity="0.5"/><circle cx="22.4" cy="22" r="1.1" fill="#E8A090" opacity="0.5"/>', sw=1.6)
    arm = s(f'M24,{27 + b} Q27,{29 + b} {29 + sw_ * 0.6},{30 + b} L{29 + sw_ * 0.6},{32 + b} Q25,{31 + b} 22.6,{29 + b} Z', 'shawl', '', '', sw=2)
    hand = s(ell(29.4 + sw_ * 0.6, 31 + b, 1.7, 1.7), 'skin', '', '', sw=1.4)
    lamp = (ln([(29.6 + sw_, 31 + b), (30 + sw_, 33 + b)], INK, 0.8)
            + s(capsule(28 + sw_, 33 + b, 32 + sw_, 39 + b, 1.2), 'bronze', '', f'<path d="{capsule(29 + sw_, 34.4 + b, 31 + sw_, 38 + b, 0.8)}" fill="#FFF0B0"/>', sw=1.8))
    return glow + dress + shawl + hairline + face + arm + hand + lamp


def portraits(i):
    bg = f'<rect x="0" y="0" width="48" height="48" fill="{("#3A2A48", "#2A2430", "#3A3634", "#3C3430", "#40201A")[i]}"/>'
    if i == 0:  # Sefa, the old chronicler: a kind face under a teal shawl, grey hair, a warm Lantern glow
        return (bg + f'<circle cx="38" cy="36" r="13" fill="#FFD878" opacity="0.25"/>'
                + s('M4,48 Q8,34 24,32 Q40,34 44,48 Z', 'dress', 'M30,32 H48 V48 H30 Z', '')
                + s('M7,48 Q9,28 24,10 Q39,28 41,48 Q32,40 24,42 Q16,40 7,48 Z', 'shawl', 'M30,10 H48 V48 H30 Z', ln([(13, 36), (12, 46)], C['shawl'][1], 1.2))
                + s('M13,28 Q13,14 24,13 Q35,14 35,28 Q30,20 24,20 Q18,20 13,28 Z', 'silver', '', '', sw=2)
                + s('M14.4,30 Q13.6,20 24,19.4 Q34.4,20 33.6,30 Q31,38 24,39.6 Q17,38 14.4,30 Z', 'skin', 'M27,19 H36 V40 H27 Z',
                    ln([(17, 27.4), (20.4, 26), (22.4, 27.4)], INK, 1.3) + ln([(26, 27.4), (28.6, 26), (31.4, 27.4)], INK, 1.3)
                    + ln([(20, 33.6), (24, 36), (28.4, 33.6)], INK, 1.3)
                    + ln([(16.6, 24), (19, 23.4)], '#B89A80', 0.8) + ln([(29, 23.4), (31.6, 24)], '#B89A80', 0.8)
                    + ln([(15.4, 32), (17, 33.6)], '#B89A80', 0.7)
                    + '<circle cx="18.4" cy="31" r="2" fill="#E8A090" opacity="0.45"/><circle cx="30.4" cy="31" r="2" fill="#E8A090" opacity="0.45"/>', sw=2.2))
    if i == 1:  # Rakan: a green turban and litham (only the eyes and brows show), a cream thobe, a brown aba
        return (bg + s('M2,48 Q6,35 24,33 Q42,35 46,48 Z', 'robe', 'M30,32 H48 V48 H30 Z', ln([(14, 40), (12, 48)], C['robe'][1], 1.2))
                + s('M5,48 Q8,36 17,34 L24,43 L31,34 Q40,36 43,48 Z', 'aba', 'M30,33 H48 V48 H30 Z', ln([(11, 41), (10, 48)], INK, 1))
                + s('M10,22 Q9,8 24,8 Q39,8 39,22 Q36,18 24,17 Q12,18 10,22 Z', 'turban', 'M26,6 H42 V22 H26 Z', ln([(14, 12), (30, 11)], C['turban'][1], 1) + ln([(12, 16), (34, 15)], C['turban'][1], 1))
                + s('M8,18 L2,15 L5,21 L1,25 L9,22 Z', 'turban', '', '', sw=2)
                + s('M14,24 Q24,27 36,24 L36,26 Q34,40 24,43 Q14,40 12,28 Z', 'turban', 'M26,24 H40 V44 H26 Z', ln([(15, 30), (35, 27)], C['turban'][1], 1.1) + ln([(16, 36), (34, 33)], C['turban'][1], 1.1), sw=2.6)
                + s('M14,18 Q24,16 35,18 L36,25 Q24,28 13,25 Z', 'skin', 'M24,16 H38 V30 H24 Z', '', sw=2)
                + f'<path d="{ell(20, 22.4, 3, 3.3)}" fill="#FFFDF4" stroke="{INK}" stroke-width="1.2"/><circle cx="20.8" cy="22.8" r="1.5" fill="{INK}"/>'
                + f'<path d="{ell(29.6, 22.4, 2.5, 3.1)}" fill="#FFFDF4" stroke="{INK}" stroke-width="1.2"/><circle cx="30.2" cy="22.8" r="1.3" fill="{INK}"/>'
                + ln([(16, 19.4), (23, 20.4)], INK, 2.2) + ln([(26, 20.4), (33, 19)], INK, 2.2))
    if i == 2:  # the Hollow Warden, freed
        return bg + s('M6,48 Q6,26 24,20 Q42,26 42,48 Z', 'stone', 'M30,18 H48 V48 H30 Z', ln([(14, 30), (20, 36)], INK, 1.2)) + s(capsule(14, 8, 34, 30, 6), 'stone', 'M27,6 H40 V32 H27 Z',
                                                                                                                                f'<circle cx="20" cy="19" r="2.2" fill="#9ED8FF"/><circle cx="28" cy="19" r="2.2" fill="#9ED8FF"/>' + ln([(19, 25), (29, 25)], INK, 1.4))
    if i == 3:  # the Stone-Helm Champion
        return bg + s('M4,48 Q8,30 24,28 Q40,30 44,48 Z', 'bronze', 'M30,26 H48 V48 H30 Z', '') + s('M12,30 Q11,8 24,7 Q37,8 36,30 Z', 'iron', 'M28,6 H40 V32 H28 Z',
                                                                                                  ln([(16, 20), (32, 20)], INK, 2.4) + ln([(24, 8), (24, 30)], INK, 1.2) + f'<circle cx="20" cy="20" r="1.2" fill="{EMBER}"/><circle cx="28" cy="20" r="1.2" fill="{EMBER}"/>')
    return bg + s('M6,48 Q10,22 24,14 Q38,22 42,48 Z', 'flame', 'M28,12 H48 V48 H28 Z', '') + s(ell(24, 26, 9, 10), 'night', '', f'<circle cx="20.6" cy="25" r="1.8" fill="{EMBER_HI}"/><circle cx="27.4" cy="25" r="1.8" fill="{EMBER_HI}"/>', sw=2)


def glow(_):
    """Warm, small, soft light pool (the game tints it; ADD blend)."""
    return ('<defs><radialGradient id="gl"><stop offset="0" stop-color="#FFE6B8" stop-opacity="0.8"/>'
            '<stop offset="0.25" stop-color="#FFD9A0" stop-opacity="0.45"/><stop offset="0.5" stop-color="#FFC888" stop-opacity="0.14"/>'
            '<stop offset="0.66" stop-color="#FFC080" stop-opacity="0"/></radialGradient></defs>'
            '<circle cx="32" cy="32" r="32" fill="url(#gl)"/>')


def particles(i):
    c = {0: (SAND, 1.4), 1: ('#C8A06A', 1.1), 2: ('#9A9AA4', 1.2), 3: (EMBER, 1.3), 4: (EMBER, 2.1), 5: ('#E8402A', 1.3), 6: ('#F0E2C0', 1.1), 7: ('#7A7A84', 1.3)}[i]
    col, r = c
    glow = f'<circle cx="4" cy="4" r="{r * 1.9}" fill="{col}" opacity="0.3"/>' if i in (3, 4, 5) else ''
    core = f'<circle cx="4" cy="4" r="{r * 0.5}" fill="{EMBER_HI}"/>' if i in (3, 4) else ''
    return glow + f'<circle cx="4" cy="4" r="{r}" fill="{col}"/>' + core


def arrow(_):
    return (s('M0.6,2.1 H9 V2.9 H0.6 Z', 'wood', '', '', sw=1.4) + s('M8.4,0.6 L11.8,2.5 L8.4,4.4 Z', 'iron', '', '', sw=1.2)
            + s('M0.2,0.6 L2.6,2.1 L0.2,2.1 Z M0.2,4.4 L2.6,2.9 L0.2,2.9 Z', 'red', '', '', sw=0.9))


def fireball(_):
    return (f'<circle cx="6.6" cy="6" r="5.4" fill="{EMBER}" opacity="0.3"/>'
            + s('M1,6 Q3,3.4 7,2.4 Q11.4,2.4 11.4,6 Q11.4,9.6 7,9.6 Q3,8.6 1,6 Z', 'flame', '', '', sw=1.8) + f'<path d="{ell(7.6, 6, 2.6, 2.2)}" fill="{EMBER_HI}"/>')


def javelin(_):
    return s('M1,3 H17 V4 H1 Z', 'wood', '', '', sw=1.6) + s('M16,1 L23.4,3.5 L16,6 Z', 'steel', '', ln([(17, 3.5), (22, 3.5)], '#FFFFFF', 0.5), sw=1.6) + s('M14.6,2.4 H16.4 V4.6 H14.6 Z', 'leather', '', '', sw=1)


ICONS = ['left', 'right', 'down', 'up', 'sword', 'dash', 'shield', 'fireball', 'ring', 'flame', 'pause', 'chest', 'secret', 'speech', 'heart', 'map']


def ui_icon(i):
    k = ICONS[i]
    if k in ('left', 'right', 'down', 'up'):
        p = [(3, 10), (9, 4), (9, 7.6), (16.6, 7.6), (16.6, 12.4), (9, 12.4), (9, 16)]
        ang = {'left': 0, 'right': 180, 'down': 270, 'up': 90}[k]
        return f'<g transform="rotate({ang} 10 10)">' + s(pg(p), 'cream', pg([(9, 10.4), (16.6, 10.4), (16.6, 12.4), (9, 12.4), (9, 16), (3, 10)])) + '</g>'
    if k == 'sword':
        return s('M4,16 L14.4,3.6 L16.4,3.6 L16.4,5.6 L4,16 Z', 'cream', '', ln([(6, 13.6), (15, 5)], C['cream'][1], 0.8), sw=2.6) + s('M3,12.6 L7.4,17 L6,18.4 L1.6,14 Z', 'bronze', '', '', sw=2)
    if k == 'dash':
        return s('M3,4 L9,10 L3,16 L3,12 L5,10 L3,8 Z M10,4 L16,10 L10,16 L10,12 L12,10 L10,8 Z', 'cream')
    if k == 'shield':
        return s('M10,2.4 L16.4,4.6 Q16.4,13 10,17.6 Q3.6,13 3.6,4.6 Z', 'bronze', 'M10,0 H20 V20 H10 Z', ln([(10, 4.4), (10, 15)], INK, W_IN))
    if k == 'fireball':  # Spear Volley: three spears fanned out
        def spear(x0, y0, x1, y1):
            return ln([(x0, y0), (x1, y1)], INK, 3.2) + ln([(x0, y0), (x1, y1)], C['wood'][0], 1.5) + s(f'M{x1 - 0.4},{y1 - 2.2} L{x1 + 3.6},{y1} L{x1 - 0.4},{y1 + 2.2} Z', 'steel', '', '', sw=1.1)
        return spear(2, 14, 14, 5) + spear(2, 10.6, 15, 10.6) + spear(2, 7, 14, 15.6)
    if k == 'ring':  # War Cry: sound waves leaving a shout
        arcs = ''.join(f'<path d="M{6 + d},{10 - h} Q{10 + d * 1.2},10 {6 + d},{10 + h}" fill="none" stroke="{INK}" stroke-width="3.6" stroke-linecap="round"/>' for d, h in ((0, 3), (3.4, 5.4), (6.8, 7.6)))
        arcs += ''.join(f'<path d="M{6 + d},{10 - h} Q{10 + d * 1.2},10 {6 + d},{10 + h}" fill="none" stroke="{C["cream"][0]}" stroke-width="1.7" stroke-linecap="round"/>' for d, h in ((0, 3), (3.4, 5.4), (6.8, 7.6)))
        return s(ell(4.6, 10, 2.6, 3.2), 'cream', '', '', sw=2) + arcs
    if k == 'flame':  # Lion's Strike: one white cut with a spark of light
        return (s('M2,17.6 L15.6,3.6 L17.4,5.4 L4,19 Z', 'cream', '', ln([(4.4, 16.4), (15.6, 5.2)], '#FFFFFF', 1), sw=2.4)
                + s('M15,1.4 L16,4.2 L18.8,5.2 L16,6.2 L15,9 L14,6.2 L11.2,5.2 L14,4.2 Z', 'gold', '', '', sw=1.2))
    if k == 'pause':
        return s(capsule(4.6, 3.6, 8.4, 16.4, 1), 'cream', '', '') + s(capsule(11.6, 3.6, 15.4, 16.4, 1), 'cream', '', '')
    if k in ('chest', 'secret'):
        col = 'wood' if k == 'chest' else 'plum'
        return s('M2.6,9 Q10,2 17.4,9 V16.4 H2.6 Z', col, 'M13.4,0 H20 V20 H13.4 Z', ln([(2.6, 10.4), (17.4, 10.4)], INK, W_IN)) + s(capsule(8.4, 9.4, 11.6, 13, 0.8), 'gold', '', '', sw=1.4)
    if k == 'speech':
        return s('M3,4 H17 Q18.4,4 18.4,5.4 V12.6 Q18.4,14 17,14 H9 L5,17.6 L6,14 H3 Q1.6,14 1.6,12.6 V5.4 Q1.6,4 3,4 Z', 'cream', '',
                 ''.join(f'<circle cx="{x}" cy="9" r="1.1" fill="{INK}"/>' for x in (6.4, 10, 13.6)))
    if k == 'heart':
        return s('M10,17.4 Q2,12 2.4,7 Q3,3 6.6,3 Q9,3.2 10,5.6 Q11,3.2 13.4,3 Q17,3 17.6,7 Q18,12 10,17.4 Z', 'red', 'M12.4,0 H20 V20 H10 Q15,14 15,8 Z', ln([(5, 6), (4.6, 8.6)], '#FF9A80', 1.1))
    return s('M2,5 L7,3 L13,5 L18,3 V15 L13,17 L7,15 L2,17 Z', 'sand', 'M13,4 L18,3 V15 L13,17 Z', ln([(7, 3), (7, 15)], INK, 0.7) + ln([(13, 5), (13, 17)], INK, 0.7) + ln([(4, 12), (8, 8), (11, 10), (15, 6)], C['red'][0], 1.1))


def weapon_icon(i):
    if i == 0:  # the Arabian sword: a straight double-edged blade
        return (s('M3,13.8 L6.2,10.6', 'leather', '', '', sw=2.6) + s('M6.4,9.2 L8.8,11.6 L7.8,12.6 L5.4,10.2 Z', 'bronze', '', '', sw=1.6)
                + s('M7.6,9.6 L14.6,2.6 L15.4,3.4 L14.6,4.2 L8.4,10.4 Z', 'steel', '', ln([(9, 8.6), (14, 3.8)], '#FFFFFF', 0.5), sw=2.2))
    if i == 1:  # the war mace
        return (s('M3,14.6 L10.6,7 L11.8,8.2 L4.2,15.8 Z', 'wood', '', '', sw=2)
                + s('M9.2,3.6 L11.6,1.2 L14.6,4.2 L12.2,6.6 Z M8.2,8.6 L10.6,6.2 L13.6,9.2 L11.2,11.6 Z', 'iron', '', '', sw=1.8)
                + s('M8.6,5.2 L13,5.2 L13,9 L8.6,9 Z', 'iron', 'M11,5.2 H13 V9 H11 Z', '', sw=2))
    if i == 2:  # throwing spears
        return ''.join(s(f'M{2 + o},15 L{12 + o},5 L{12.8 + o},5.8 L{2.8 + o},15.8 Z', 'wood', '', '', sw=1.6) + s(f'M{11.6 + o},4.6 L{14.6 + o},1.6 L{13 + o},6 Z', 'steel', '', '', sw=1.4) for o in (0, 2.4))
    return (s('M3,14 L6,11', 'leather', '', '', sw=2.6) + s('M5.4,11.6 L12.6,3 L14.4,1.6 L13.6,4 L6.8,12.6 Z', 'gold', '', ln([(7, 10.4), (12.6, 3.6)], '#FFF4D0', 0.7), sw=2)
            + s('M3.4,9.6 L8.4,14.6 L7.4,15.4 L2.6,10.6 Z', 'bronze', '', '', sw=1.4))


def ash_bg(_):
    return s(capsule(1, 1, 63, 9, 3.6), 'night', '', ln([(4, 3), (60, 3)], '#2E2E46', 0.8), sw=2) + f'<path d="{capsule(1, 1, 63, 9, 3.6)}" fill="none" stroke="{C["bronze"][1]}" stroke-width="0.8"/>'


def ash_fill(_):
    return (f'<defs><linearGradient id="af" x1="0" x2="1"><stop offset="0" stop-color="#E0A030"/><stop offset="1" stop-color="#FFF4D0"/></linearGradient></defs>'
            f'<rect x="0" y="0" width="60" height="6" rx="2.6" fill="url(#af)"/><rect x="1" y="0.8" width="58" height="1.4" rx="0.7" fill="#FFE6A0" opacity="0.8"/>')


# foreground silhouettes: white shapes (the game tints them near-black and fades them when Rakan is behind)
def fg_col(_):
    """A broken column: plinth, fluted shaft, snapped jagged top, a fallen drum leaning on it."""
    return ('<path d="M1,216 V204 H4 V198 H26 V204 H29 V216 Z" fill="#fff"/>'
            '<path d="M6,198 V92 L9,84 L12,90 L15,78 L18,88 L21,80 L24,94 V198 Z" fill="#fff"/>'
            '<path d="M24,150 L30,146 L30,176 L24,180 Z" fill="#fff"/>'
            '<path d="M10,104 V190 M15,98 V190 M20,100 V190" stroke="#e6e6e6" stroke-width="1.6"/>')


def fg_cloth(_):
    """Hanging roots with a torn rag caught in them."""
    roots = ''.join(f'<path d="M{x},0 Q{x + d},{L * 0.45} {x + d * 0.4},{L} L{x + d * 0.4 + 1.6},{L} Q{x + d + 3},{L * 0.45} {x + 3.4},0 Z" fill="#fff"/>'
                    for x, d, L in ((2, 4, 96), (9, -3, 128), (16, 5, 74), (23, -2, 110), (29, 3, 60)))
    twigs = ''.join(f'<path d="M{x},{y} L{x + dx},{y + 14}" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>' for x, y, dx in ((8, 40, -6), (14, 64, 6), (21, 50, -5), (24, 80, 6)))
    rag = '<path d="M6,10 H28 L26,36 L21,30 L17,44 L13,32 L8,38 Z" fill="#fff"/>'
    return roots + twigs + rag


def fg_chain(_):
    links = ''.join(f'<rect x="1.4" y="{y}" width="5.2" height="9" rx="2.6" fill="none" stroke="#fff" stroke-width="2.2"/>' for y in range(0, 104, 8))
    return links + '<path d="M4,104 V112 Q4,118 0.6,116 M4,112 Q7.4,118 7.4,114" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>'


def fg_rock(_):
    """A rubble pile: broken blocks and a fallen column drum."""
    return ('<path d="M0,46 L4,32 L16,28 L20,36 Z" fill="#fff"/>'
            '<path d="M14,46 L18,22 L34,18 L40,30 L36,46 Z" fill="#fff"/>'
            '<ellipse cx="50" cy="36" rx="12" ry="9" fill="#fff"/><rect x="44" y="27" width="22" height="18" fill="#fff"/>'
            '<path d="M58,46 L62,38 L70,40 L70,46 Z" fill="#fff"/>'
            '<path d="M28,18 L31,10 L35,16 Z" fill="#fff"/>')


# ----------------------------------------------------------------------------- decor (32x56 cells)
def deco(i):
    st = 'stone'
    if i == 0:  # broken column
        return (s('M9,56 V24 L12,20 L14,23 L17,16 L20,21 L23,19 V56 Z', st, 'M18,14 H26 V56 H18 Z', ''.join(ln([(12 + j * 4, 26), (12 + j * 4, 54)], C[st][1], 1) for j in range(3)) + ln([(13, 34), (15, 38)], INK, W_IN))
                + s('M6,50 H26 V56 H6 Z', st, 'M6,54 H26 V56 H6 Z', '', sw=2.4) + s('M24,52 L29,50 L30,56 H23 Z', st, '', '', sw=2))
    if i == 1:  # tall column
        return (s('M10,56 V10 H22 V56 Z', st, 'M18,8 H24 V56 H18 Z', ''.join(ln([(13 + j * 3, 12), (13 + j * 3, 50)], C[st][1], 1) for j in range(3)))
                + s('M6,4 H26 V10 H6 Z', st, 'M6,8 H26 V10 H6 Z', '', sw=2.4) + s('M6,50 H26 V56 H6 Z', st, 'M6,54 H26 V56 H6 Z', '', sw=2.4))
    if i == 2:  # guardian statue (our own: a seated Oathguard with a khopesh)
        return (s('M7,56 V40 Q7,30 12,26 L11,18 Q11,10 16,10 Q21,10 21,18 L20,26 Q25,30 25,40 V56 Z', st, 'M19,8 H28 V56 H19 Z',
                  ln([(12, 20), (20, 20)], INK, W_IN) + ln([(13, 40), (19, 40)], INK, W_IN) + f'<circle cx="18" cy="15" r="1" fill="{INK}"/>')
                + s('M23,30 Q29,26 28,18 Q26,24 22,26 Z', 'bronze', '', '', sw=2) + s('M4,52 H28 V56 H4 Z', st, '', '', sw=2.2))
    if i == 3:  # urns
        return (s('M5,56 Q3,50 6,46 H8 L8,44 H12 L12,46 H14 Q17,50 15,56 Z', 'clay', 'M12,42 H18 V56 H12 Z', s('M4.6,50 H15.4 V51.6 H4.6 Z', 'red', '', '', sw=0.8))
                + s('M17,56 Q15,52 18,49 L18,47 H22 L22,49 Q25,52 23,56 Z', 'clay', 'M21,46 H26 V56 H21 Z', ln([(17.6, 52), (22.4, 52)], INK, 0.7)))
    if i == 4:  # bones
        return (s('M6,55 Q8,50 13,51 Q16,48 19,51 L20,55 Z', 'bone', 'M6,54 H22 V56 H6 Z', f'<circle cx="11" cy="53" r="1" fill="{INK}"/><circle cx="14.4" cy="53" r="1" fill="{INK}"/>', sw=2.2)
                + s('M18,55.6 L27,53 L27.6,54.4 L18.6,56.6 Z', 'bone', '', '', sw=1.8))
    if i == 5:  # shrub
        return s('M6,56 Q4,48 9,46 Q10,40 15,42 Q19,38 22,43 Q28,44 26,56 Z', 'moss', 'M18,40 H30 V56 H18 Z', ln([(16, 56), (15, 48)], INK, 0.8))
    if i == 6:  # dead tree
        return s('M14,56 L15,32 L9,22 L10,20 L16,28 L16,14 L18,14 L18,26 L24,18 L25,20 L18,32 L18,56 Z', 'wood', 'M16.6,10 H26 V56 H16.6 Z', '', sw=2.4)
    if i == 7:  # rocks
        return s('M4,56 Q5,50 10,49 Q13,46 17,49 Q21,48 22,56 Z', st, 'M15,46 H24 V56 H15 Z', ln([(10, 51), (12, 53)], INK, 0.8), sw=2.4) + s('M21,56 Q22,52 26,52 Q29,53 29,56 Z', st, '', '', sw=2)
    if i == 8:  # banner (hangs from the top)
        return (s('M6,0 H26 V3 H6 Z', 'wood', '', '', sw=2) + s('M8,2 H24 V36 L16,31 L8,36 Z', 'red', 'M19,2 H26 V40 H19 Z',
                                                              f'<circle cx="16" cy="14" r="4" fill="none" stroke="{C["bronze"][0]}" stroke-width="1.4"/>' + ln([(16, 18), (16, 26)], C['bronze'][0], 1.4) + ln([(9, 30), (23, 30)], INK, 0.8)))
    if i == 9:  # roots (ceiling)
        return ''.join(s(f'M{x},0 Q{x + d},{10} {x + d * 0.4},{L} L{x + d * 0.4 + 1.6},{L} Q{x + d + 2},{10} {x + 2.6},0 Z', 'wood', '', '', sw=1.8) for x, d, L in ((8, 3, 18), (14, -2, 26), (20, 4, 14)))
    if i == 10:  # chain (ceiling)
        return ''.join(f'<rect x="14" y="{y}" width="4.4" height="7" rx="2.2" fill="none" stroke="{INK}" stroke-width="2.6"/><rect x="14" y="{y}" width="4.4" height="7" rx="2.2" fill="none" stroke="{C["iron"][0]}" stroke-width="1.1"/>' for y in range(0, 34, 5)) + s('M13,34 H19.4 L16.2,39 Z', 'iron', '', '', sw=1.8)
    if i == 11:  # cobweb (top-left corner)
        w_ = '#D8D8E0'
        return ''.join(ln([(0, 0), (math.cos(a) * 18, math.sin(a) * 18)], w_, 0.6) for a in [j * math.pi / 10 for j in range(6)]) + ''.join(
            f'<path d="M{r},0 Q{r * 0.7},{r * 0.7} 0,{r}" fill="none" stroke="{w_}" stroke-width="0.5"/>' for r in (5, 10, 15))
    if i == 12:  # brazier
        return (f'<circle cx="16" cy="42" r="9" fill="{EMBER}" opacity="0.18"/>' + s('M14.4,56 L15,48 H17 L17.6,56 Z', 'iron', '', '', sw=1.8)
                + s('M10,44 H22 L20,49 H12 Z', 'bronze', 'M18,43 H23 V50 H18 Z', '', sw=2.2)
                + s('M11,44 Q11,38 14,36 Q14,39 16,39 Q17,35 19,34 Q22,39 21,44 Z', 'flame', '', '<path d="M13.6,44 Q14,40.6 16,40 Q18.6,41 18.4,44 Z" fill="#FFD25A"/>', sw=1.8)
                + s('M12,55 H20 V56.4 H12 Z', 'iron', '', '', sw=1.4))
    if i == 13:  # grass
        return s('M6,56 L8,48 L10,55 L12,46 L14,55 L17,47 L18,55 L21,49 L22,56 Z', 'moss', '', '', sw=1.8)
    if i == 14:  # carving (wall relief)
        return s('M5,56 V22 H27 V56 Z', st, 'M22,20 H30 V56 H22 Z', ln([(9, 48), (12, 34), (16, 42), (20, 28), (23, 40)], INK, 1.2) + ln([(9, 27), (23, 27)], INK, 0.9) + f'<circle cx="16" cy="33" r="2" fill="none" stroke="{INK}" stroke-width="0.9"/>')
    if i == 15:  # fallen block
        return s('M4,56 L6,46 L24,44 L27,56 Z', st, 'M4,53 H28 V56 H4 Z M21,42 H28 V56 H21 Z', ln([(10, 47), (12, 52)], INK, 0.8) + ln([(16, 46), (17, 49)], INK, 0.8), sw=2.4)
    if i == 16:  # desert grass
        return s('M8,56 L10,46 L12,55 L15,44 L17,55 L20,47 L22,56 Z', 'sand', '', '', sw=1.8)
    if i == 17:  # shards
        return s('M6,56 L8,52 L11,55 Z M13,56 L16,50 L19,56 Z M21,56 L24,53 L26,56 Z', 'clay', '', '', sw=1.8)
    if i == 18:  # obelisk
        return s('M11,56 L13,10 L16,4 L19,10 L21,56 Z', 'slate', 'M17,4 H24 V56 H17 Z', ''.join(f'<circle cx="16" cy="{y}" r="0.9" fill="{EMBER}"/>' for y in range(16, 52, 7)))
    # 19 lantern (ceiling)
    return (ln([(16, 0), (16, 8)], INK, 1.6) + f'<circle cx="16" cy="13" r="7" fill="{EMBER}" opacity="0.2"/>'
            + s(capsule(13, 8, 19, 18, 1.4), 'bronze', '', f'<path d="{capsule(14.2, 9.6, 17.8, 16.4, 1)}" fill="#FFD25A"/>', sw=2))


# ----------------------------------------------------------------------------- effects (2x)
def crescent(cx, cy, r, a0, a1, w, col):
    pts, inner = [], []
    for j in range(21):
        a = math.radians(a0 + (a1 - a0) * j / 20)
        t = math.sin(math.pi * j / 20) ** 0.8
        pts.append((cx + math.cos(a) * (r + w * t), cy + math.sin(a) * (r + w * t)))
        inner.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    return pg(pts + inner[::-1])


def slash_fx(kind):
    P = {'slash1': (72, 58, 30, -110, 30, 11, '#FFF6E0'), 'slash2': (64, 64, 22, -40, 60, 9, '#FFF6E0'),
         'slash3': (70, 56, 34, -140, 40, 13, '#FFFFFF'), 'slash_air': (64, 60, 28, 0, 160, 11, '#FFF6E0')}[kind]
    cx, cy, r, a0, a1, w, col = P

    def draw(i):
        if i == 0 or i > 16:
            return ''
        grow = min(1, i / 5)
        fade = 1 if i < 7 else max(0, 1 - (i - 7) / 9)
        a_end = a0 + (a1 - a0) * grow
        a_start = a0 + (a1 - a0) * (0 if i < 7 else (i - 7) / 9)
        d = crescent(cx, cy, r, a_start, a_end, w * fade, col)
        return (f'<path d="{d}" fill="#F2C440" stroke="{INK}" stroke-width="3" stroke-linejoin="round" paint-order="stroke" opacity="{fade:.2f}"/>'
                f'<path d="{crescent(cx, cy, r + 1, a_start, a_end, w * fade * 0.7, col)}" fill="{col}" opacity="{fade:.2f}"/>')
    return draw


def spark_fx(i):
    if i > 12:
        return ''
    f = i / 12
    out = ''
    for j in range(7):
        a = j * math.tau / 7 + 0.3
        r0, r1 = 4 + f * 26, 10 + f * 40
        out += ln([(44 + math.cos(a) * r0, 64 + math.sin(a) * r0 * 0.6 - 6), (44 + math.cos(a) * r1, 64 + math.sin(a) * r1 * 0.6 - 6)], INK, 4.4 * (1 - f) + 1)
        out += ln([(44 + math.cos(a) * r0, 64 + math.sin(a) * r0 * 0.6 - 6), (44 + math.cos(a) * r1, 64 + math.sin(a) * r1 * 0.6 - 6)], '#FFE9A0' if j % 2 else '#FFFFFF', 2.2 * (1 - f) + 0.5)
    if i < 5:
        rr = 9 - i
        out += f'<path d="{pg([(44 + math.cos(a) * (rr if k % 2 else rr * 0.4), 58 + math.sin(a) * (rr if k % 2 else rr * 0.4)) for k, a in enumerate([m * math.pi / 4 for m in range(8)])])}" fill="#FFFFFF" stroke="{INK}" stroke-width="2"/>'
    return out


def poof_fx(i):
    if i > 40:
        return ''
    f = i / 40
    rnd = random.Random(3)
    out = ''
    for _ in range(9):
        a = rnd.uniform(0, math.tau)
        dist = rnd.uniform(4, 18) * (0.4 + f)
        r = rnd.uniform(7, 12) * (1 - f * 0.7)
        x, y = 56 + math.cos(a) * dist * 1.3, 70 + math.sin(a) * dist * 0.8 - f * 14
        out += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{C["cream"][0] if f < 0.5 else C["sand"][0]}" stroke="{INK}" stroke-width="{2.4 * (1 - f) + 0.6:.1f}" opacity="{1 - f ** 2:.2f}"/>'
        out += f'<circle cx="{x + r * 0.25:.1f}" cy="{y + r * 0.3:.1f}" r="{r * 0.55:.1f}" fill="{C["sand"][1]}" opacity="{(1 - f ** 2) * 0.8:.2f}"/>'
    return out


def collect_fx(i):
    if i > 36:
        return ''
    f = i / 36
    out = f'<circle cx="56" cy="60" r="{6 + f * 30:.1f}" fill="none" stroke="{EMBER_HI}" stroke-width="{3 * (1 - f) + 0.4:.1f}" opacity="{1 - f:.2f}"/>'
    for j in range(6):
        a = j * math.tau / 6 + f * 2
        x, y = 56 + math.cos(a) * (8 + f * 26), 60 + math.sin(a) * (8 + f * 26)
        rr = 4.6 * (1 - f)
        out += f'<path d="{pg([(x, y - rr), (x + rr * 0.3, y - rr * 0.3), (x + rr, y), (x + rr * 0.3, y + rr * 0.3), (x, y + rr), (x - rr * 0.3, y + rr * 0.3), (x - rr, y), (x - rr * 0.3, y - rr * 0.3)])}" fill="#FFF6D0" stroke="{INK}" stroke-width="1.2"/>'
    return out


def ash_fx(i):
    f = (i + 1) / 8
    r = 10 + f * 52
    return (f'<circle cx="64" cy="64" r="{r:.1f}" fill="none" stroke="{INK}" stroke-width="{12 * (1 - f) + 3:.1f}" opacity="{1 - f * 0.7:.2f}"/>'
            f'<circle cx="64" cy="64" r="{r:.1f}" fill="none" stroke="#F2C440" stroke-width="{9 * (1 - f) + 1.6:.1f}" opacity="{1 - f * 0.7:.2f}"/>'
            f'<circle cx="64" cy="64" r="{r:.1f}" fill="none" stroke="#FFF6E0" stroke-width="{3 * (1 - f) + 0.6:.1f}" opacity="{1 - f * 0.7:.2f}"/>')


def chip(_):
    """A wood splinter (chests and crates burst into these)."""
    return s('M0.4,1.6 L1.2,0.4 L3.6,0.6 L3.2,1.6 Z', 'wood', '', '', sw=0.9)


def companion(i):
    f = i % 2
    kind = ('falcon', 'wisp', 'scarab', 'sprite')[i // 2]
    if kind == 'falcon':
        wing = 'M4,4.6 L2,0.4 L6.6,3.4 Z' if f == 0 else 'M4,5.4 L2,9.6 L6.6,6.4 Z'
        return (s(wing, 'wood', '', '', sw=1.4)
                + s('M1,5.6 Q2,3.6 6,3.6 Q9,3.4 10,4.8 L11.6,5.4 L10,6 Q8,7.4 5,7.2 Q2,7 1,5.6 Z', 'wood', 'M1,6 H12 V8 H1 Z', '', sw=1.4)
                + s('M7.4,3.8 Q9.6,3.6 10,5.4 L8,5.8 Z', 'cream', '', '', sw=0.8) + f'<circle cx="8.6" cy="4.6" r="0.5" fill="{INK}"/>'
                + s('M10.4,4.8 L11.8,5.4 L10.4,5.8 Z', 'gold', '', '', sw=0.6))
    if kind == 'wisp':  # the Saluki hound (this slot was the Ember Wisp)
        d = 0.9 if f else -0.9
        legs = ''.join(ln([(x, 6), (x + dx * d, 9.2)], INK, 1.5) + ln([(x, 6), (x + dx * d, 9.2)], C['sand'][1], 0.7)
                       for x, dx in ((3.2, 1), (4.4, -1), (7.2, -1), (8.4, 1)))
        return (legs
                + ln([(2.6, 4.6), (1.4, 3.8), (1.0, 2.2)], INK, 1.5) + ln([(2.6, 4.6), (1.4, 3.8), (1.0, 2.2)], C['sand'][0], 0.8)
                + s('M2,5 Q2.4,3.4 5,3.4 Q7.4,3.2 8.6,3.8 L9.4,2.4 Q10.2,2.2 10.8,2.8 L11.8,3.8 L11,4.6 L9.6,4.8 Q9,6.2 8,6.3 H3.6 Q2.2,6.3 2,5 Z',
                    'sand', 'M2,5.2 H10 V7 H2 Z', ln([(5.4, 3.8), (5.2, 5.6)], C['sand'][1], 0.5), sw=1.2)
                + s('M9.2,2.6 Q8.8,1 9.8,0.6 Q10.4,1.8 10.2,2.8 Z', 'wood', '', '', sw=0.8)
                + ln([(8.6, 3.9), (9.4, 5.2)], INK, 1.5) + ln([(8.6, 3.9), (9.4, 5.2)], C['bronze'][0], 0.7)  # a collar
                + ln([(5.6, 5.6), (7, 6.4)], C['cream'][0], 0.8)  # a pale chest tuft
                + f'<circle cx="10.2" cy="3.4" r="0.45" fill="{INK}"/><circle cx="11.7" cy="3.8" r="0.4" fill="{INK}"/>')
    if kind == 'scarab':  # unused slot (the Sand Scarab was retired)
        return ''
    # the Desert Fox (this slot was the Palm Sprite)
    d = 0.7 if f else -0.7
    legs = ''.join(ln([(x, 6.4), (x + dx * d, 9)], INK, 1.5) + ln([(x, 6.4), (x + dx * d, 9)], C['leather'][0], 0.7) for x, dx in ((3.6, 1), (5, -1), (7.2, -1), (8.4, 1)))
    return (legs
            + s('M2.6,5 Q0.4,5.4 0.4,3 Q0.8,1.4 2.4,2.6 Q3.6,3.6 3.4,5 Z', 'rust', '', '', sw=1.1)
            + s('M0.4,3 Q0.8,1.4 1.6,2 Q1.2,3 0.4,3 Z', 'cream', '', '', sw=0.6)
            + s('M2.6,5 Q2.6,3.4 5,3.4 Q7.6,3.2 8.6,4 L9.6,2.6 Q10.2,2.4 10.6,3.2 L11.8,4.4 L10.8,5.2 L9.2,5.2 Q8.6,6.6 7.6,6.6 H4 Q2.6,6.6 2.6,5 Z',
                'rust', 'M2.6,5.4 H10 V7 H2.6 Z', f'<path d="M8.4,5 Q9.8,5.4 10.6,4.8 L10.8,5.2 L9.2,5.2 Z" fill="{C["cream"][0]}"/>', sw=1.2)
            + s('M8.6,3.4 Q8.4,1.2 9.6,0.6 Q10.2,1.8 9.8,3.2 Z', 'rust', '', '', sw=0.9)
            + f'<circle cx="10" cy="3.7" r="0.45" fill="{INK}"/><circle cx="11.7" cy="4.3" r="0.42" fill="{INK}"/>')


def chain_tile():
    """One vertical chain link per 32 HD px (a 4x8 world-px tile), seamless top to bottom."""
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="32" viewBox="0 0 16 32">'
            f'<rect x="4" y="2" width="8" height="16" rx="4" fill="none" stroke="{INK}" stroke-width="4.6"/>'
            f'<rect x="4" y="2" width="8" height="16" rx="4" fill="none" stroke="{C["iron"][0]}" stroke-width="2"/>'
            f'<path d="M8,16 V34 M8,-2 V4" stroke="{INK}" stroke-width="5"/><path d="M8,16 V34 M8,-2 V4" stroke="{C["iron"][1]}" stroke-width="2.4"/>'
            '</svg>')


def ladder_tile(wood: str, shade_extra: str = '') -> str:
    """One 16 x 16 world-px piece of a ladder (two rails, two rungs), seamless when tiled up a column.
    Ink outline, one shade tone, the theme's wood."""
    rungs = ''.join(s(f'M4.2,{y - 1.2} H11.8 V{y + 1.2} H4.2 Z', wood, f'M4.2,{y + 0.1} H11.8 V{y + 1.2} H4.2 Z', '', sw=1.5) for y in (4, 12))
    rails = ''.join(s(f'M{x0},-3 H{x0 + 2.6} V19 H{x0} Z', wood, f'M{x0 + 1.5},-3 H{x0 + 2.6} V19 H{x0 + 1.5} Z', '', sw=1.7) for x0 in (2.6, 10.8))
    knots = ''.join(f'<circle cx="{x}" cy="{y}" r="0.55" fill="{INK}"/>' for x in (3.9, 12.1) for y in (4, 12))
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><g transform="scale(4)">'
            + rungs + rails + knots + shade_extra + '</g></svg>')


LADDER_THEMES = {
    'tomb': ('rust', ''),
    'desert': ('sand', ''.join(f'<path d="M2.6,{y} H5.2 M10.8,{y} H13.4" stroke="{INK}" stroke-width="2.4"/><path d="M2.6,{y} H5.2 M10.8,{y} H13.4" stroke="{C["cream"][0]}" stroke-width="1"/>' for y in (3, 11))),
    'valley': ('wood', ''),
    'valley_in': ('leather', ''),
}


def world():
    terrain('desert')
    terrain('valley')
    terrain('valley_in')
    terrain('tomb')  # last: the props below read the tomb globals
    sheet('coin', 16, 16, 4, coin)
    sheet('pot', 16, 16, 1, pot)
    sheet('crate', 14, 14, 1, crate)
    sheet('chest', 16, 14, 4, chest)
    sheet('torch', 32, 32, 4, torch)
    sheet('tablet', 16, 16, 1, tablet)
    sheet('stele', 16, 32, 3, stele)
    sheet('spikes', 32, 32, 14, spikes, cols=7)
    sheet('crumble', 16, 16, 2, crumble)
    sheet('trap_jet', 14, 8, 1, trap_jet)
    sheet('trap_stone', 16, 14, 1, trap_stone)
    sheet('trap_sand', 16, 16, 1, trap_sand)
    (OUT / 'tile_trap_sand.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">'
                                          f'<g transform="scale(4)">{trap_sand(0)}</g></svg>', encoding='utf-8')
    SHEETS['__sandtile'] = {'file': 'tile_trap_sand', 'w': 64, 'h': 64}
    (OUT / 'tile_trap_chain.svg').write_text(chain_tile(), encoding='utf-8')
    SHEETS['__chaintile'] = {'file': 'tile_trap_chain', 'w': 16, 'h': 32}
    for name, (col, extra) in LADDER_THEMES.items():
        (OUT / f'tile_ladder_{name}.svg').write_text(ladder_tile(col, extra), encoding='utf-8')
        SHEETS[f'__ladder_{name}'] = {'file': f'tile_ladder_{name}', 'w': 64, 'h': 64}
    sheet('chip', 4, 2, 1, chip)
    sheet('companions', 12, 10, 8, companion)
    import hd_desert  # noqa: E402  (Stage 2B: desert decor, lever, gate)
    hd_desert.sheets()
    import hd_valley  # noqa: E402  (Stage 2C: ram, Great Gate, shrine, valley decor)
    hd_valley.sheets()
    sheet('heart', 12, 12, 1, heart)
    sheet('memories', 20, 20, 6, memories)
    sheet('door', 32, 48, 1, door)
    sheet('sefa', 40, 48, 6, sefa)
    sheet('portraits', 48, 48, 5, portraits)
    sheet('particles', 8, 8, 8, particles)
    sheet('glow', 64, 64, 1, glow, k=2)
    sheet('arrow', 12, 5, 1, arrow)
    sheet('fireball', 12, 12, 1, fireball)
    sheet('javelin', 24, 7, 1, javelin)
    sheet('ui_icons', 20, 20, 16, ui_icon, cols=8)
    sheet('weapon_icons', 16, 16, 4, weapon_icon)
    sheet('ash_meter_bg', 64, 10, 1, ash_bg)
    sheet('ash_meter_fill', 60, 6, 1, ash_fill)
    sheet('fg_col', 30, 216, 1, fg_col, k=2)
    sheet('fg_cloth', 34, 130, 1, fg_cloth, k=2)
    sheet('fg_chain', 8, 120, 1, fg_chain, k=2)
    sheet('fg_rock', 70, 46, 1, fg_rock, k=2)
    sheet('deco', 32, 56, 20, deco, cols=10)
    for kd in ('slash1', 'slash2', 'slash3', 'slash_air'):
        sheet(f'fx_{kd}', 136, 104, 25, slash_fx(kd), k=2, cols=5)
    sheet('fx_spark_ember', 136, 80, 16, spark_fx, k=2, cols=4)
    sheet('fx_death_poof', 112, 92, 49, poof_fx, k=2, cols=7)
    sheet('fx_collect', 112, 108, 42, collect_fx, k=2, cols=7)
    sheet('fx_ash_burst', 128, 128, 8, ash_fx, k=2, cols=4)
    return SHEETS
