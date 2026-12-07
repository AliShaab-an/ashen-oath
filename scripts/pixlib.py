"""Tiny procedural pixel-art toolkit shared by gen-characters.py and gen-fx.py.

Workflow: draw shapes into an index buffer (each pixel = a material id, painter's algorithm),
then render(): per-material 4-colour ramps with a single top-left light (highlight on top/left
edges, shade on bottom/right edges) and a 1px "selective outline" in the darkest colour of the
neighbouring material. Emissive materials (ember glow) skip shading and outline.

Game palette (from the art brief):
  sand #B08048  bone #E8DEC4  blue-black #0E101C  ember red #BE281E  ember orange #FF6E28
Ramps below extend those anchors with hue-shifted highlights/shadows (shadows cooler, lights warmer).
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


def hx(s: str) -> tuple[int, int, int]:
    s = s.lstrip('#')
    return int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16)


@dataclass
class Mat:
    id: int
    hi: tuple
    base: tuple
    shade: tuple
    line: tuple
    emissive: bool = False


_mats: dict[str, Mat] = {}


def _add(name: str, hi: str, base: str, shade: str, line: str, emissive=False) -> None:
    _mats[name] = Mat(len(_mats) + 1, hx(hi), hx(base), hx(shade), hx(line), emissive)


# name,    highlight, base,      shade,     outline
_add('sand', '#D4A868', '#B08048', '#7C5530', '#3A2418')
_add('bone', '#F6EEDB', '#E8DEC4', '#B8A888', '#5A4636')
_add('dark', '#3A4066', '#222642', '#161A30', '#0E101C')
_add('red', '#E04A34', '#BE281E', '#82180F', '#3A0A0A')
_add('bronze', '#F0C060', '#C98A30', '#8A5A20', '#3A220C')
_add('leather', '#8A5A38', '#64402A', '#442A1C', '#24120C')
_add('wrap', '#EEDDAA', '#D9C48A', '#A08A5A', '#4A3A24')  # linen bandages
_add('iron', '#7C86A4', '#4C5472', '#2E3450', '#0E101C')  # dark plate
_add('char', '#5C4A48', '#3A2E32', '#241C22', '#0C080C')  # burnt armour (Warden phase 2)
_add('skin', '#E0A878', '#C08860', '#8A5838', '#3A2018')
_add('arm', '#5A4448', '#3A2C30', '#241A1E', '#0A0608')  # Rakan's cursed arm (charred)
_add('ash', '#8C8C98', '#62626E', '#40404C', '#1C1C26')  # ash / burnt
_add('cloak', '#5E7FA6', '#3D5A80', '#2A4060', '#101828')  # Rakan's Oathguard cape (readable navy)
_add('boot', '#5A3A28', '#3E281C', '#2A1A12', '#120A06')
_add('steel', '#E6ECF4', '#B4BECE', '#7A869C', '#262C3C')  # bright blades / spear heads
_add('rust', '#B4684A', '#8A4A34', '#5C2E22', '#26120C')  # old iron on the dead
_add('bandage', '#E2D2A4', '#C4B07E', '#8E7C54', '#3E3222')  # mummy wraps (a touch darker than linen)
_add('gem', '#8EF0FF', '#38B8E0', '#1E6E9A', '#0A2A40')
_add('robe', '#8A6CB8', '#5E4690', '#3E2C66', '#1A1030')  # the Lantern Keeper
_add('moss', '#9CC860', '#6E9A3C', '#4A6C28', '#1C2A10')
_add('hair', '#7A4A30', '#4E2E22', '#2E1A14', '#140A08')  # Rakan's dark umber hair and brows
# World 2 (the Valley of Fortresses): palms, cloth, plaster, hay, the pact-bound's grey skin, oil
_add('leaf', '#A6EA62', '#52A63C', '#2A6A2C', '#0C2A10')
_add('wood', '#B88050', '#7E5230', '#4A2C18', '#1C0E08')
_add('plaster', '#F6E6C2', '#DEC6A0', '#A88A60', '#3A2A1A')
_add('stone', '#C6C2C8', '#908C98', '#5E5A68', '#1E1C26')  # the champion's helm
_add('cloth', '#FF8E5C', '#D0482E', '#8A2418', '#2E0A08')  # plain banner / wrap cloth (no symbols)
_add('date', '#FFB05A', '#E27A28', '#9A4A18', '#3A1A08')
_add('hay', '#FFE890', '#E6C45A', '#A8862E', '#4A3810')
_add('plume', '#FF9A60', '#D8482C', '#8A2418', '#2E0A08')
_add('ashskin', '#CFC2B4', '#A39488', '#6E6058', '#201814')
_add('hide', '#7A5C5A', '#4E3C3C', '#2C2022', '#0C0808')
_add('oil', '#FFB05A', '#E27A28', '#9A4A18', '#3A1A08')
# emissive (no shading, no outline): glow core, orange, red
_add('e_core', '#FFE6A8', '#FFE6A8', '#FFE6A8', '#FFE6A8', True)
_add('e_org', '#FF6E28', '#FF6E28', '#FF6E28', '#FF6E28', True)
_add('e_red', '#BE281E', '#BE281E', '#BE281E', '#BE281E', True)
_add('e_gold', '#FFC060', '#FFC060', '#FFC060', '#FFC060', True)
_add('e_bone', '#E8DEC4', '#E8DEC4', '#E8DEC4', '#E8DEC4', True)
_add('e_sand', '#B08048', '#B08048', '#B08048', '#B08048', True)
_add('e_dsand', '#7C5530', '#7C5530', '#7C5530', '#7C5530', True)
_add('e_ash', '#62626E', '#62626E', '#62626E', '#62626E', True)
_add('e_white', '#FFFFFF', '#FFFFFF', '#FFFFFF', '#FFFFFF', True)  # knight-style swing smears
_add('e_ice', '#C7CFDD', '#C7CFDD', '#C7CFDD', '#C7CFDD', True)

# ---- Ashen Oath style (chunky): same palette family, more punch in the accents. Rakan's cloak /
# scarf / leather ramps are mirrored in src/data/catalog.ts RAKAN_RAMPS (armour recolours).
_STYLE = {  # hi, base, shade
    'sand': ('#F0BC6C', '#CC8E40', '#8C5428'),
    'bone': ('#FFF6DE', '#EADCB8', '#B09670'),
    'dark': ('#3E4A80', '#262C54', '#161A34'),
    'red': ('#FF6A44', '#D8301E', '#8E1612'),
    'bronze': ('#FFD670', '#E29A2E', '#9C5818'),
    'leather': ('#A2683E', '#744426', '#472616'),
    'wrap': ('#F6E6B0', '#DCC488', '#A08654'),
    'iron': ('#8492BC', '#525C86', '#30365A'),
    'skin': ('#F0B47C', '#C88458', '#8A5032'),
    'arm': ('#64484C', '#3C2A30', '#22161C'),
    'cloak': ('#5C9AE8', '#3366B8', '#1E3C7A'),
    'boot': ('#6A4430', '#46281A', '#2A160E'),
    'steel': ('#FFFFFF', '#C2D0E8', '#6E7EA0'),
    'rust': ('#CC7048', '#9A4A2C', '#5E2A1A'),
    'bandage': ('#EEDCA8', '#CCB27A', '#8E7448'),
}
for _n, (_h, _b, _s) in _STYLE.items():
    _mats[_n].hi, _mats[_n].base, _mats[_n].shade = hx(_h), hx(_b), hx(_s)
INK = (20, 12, 18)  # the one outline colour, darker than every pixel inside

# Rakan's cloak (cape), red (scarf, tabard, helm wrap) and leather (belt) knight tones are mirrored
# in src/data/catalog.ts RAKAN_RAMPS (armor recolours): keep them unique among his colours.
# ---- Knight style (2026-12-07): the look of the "FREE Knight 2D Pixel Art" pack, used for every
# character, enemy, boss, NPC and weapon (terrain and backgrounds keep the chunky style above).
# Endesga-64 colours; each material has 4 tones (line, shade, base, hi). No black ink: the silhouette
# is ringed by the material's own dark "line" tone and parts are split by that same tone, shadows lean
# cool, highlights are bright. Switch with set_style('knight') or `with style('knight'):`.
_KNIGHT = {  # line, shade, base, hi
    'sand': ('#4A2A1C', '#8C6440', '#C49A60', '#E6C88A'),  # khaki, not skin
    'bone': ('#3E3A40', '#A0989A', '#DCD6CC', '#FFFFFF'),  # ivory bone
    'dark': ('#0E071B', '#1A1932', '#2A2F4E', '#424C6E'),
    'red': ('#571C27', '#8E251D', '#C64524', '#E07438'),
    'bronze': ('#7A3A24', '#ED7614', '#FFA214', '#FFC825'),
    'leather': ('#391F21', '#5D2C28', '#8A4836', '#A0603A'),
    'wrap': ('#4A3A2A', '#A8987A', '#DCD0B0', '#F6F0DC'),
    'iron': ('#1A1932', '#2A2F4E', '#424C6E', '#657392'),
    'char': ('#0E071B', '#1B1B1B', '#3D3D3D', '#5D5D5D'),
    'skin': ('#4E2622', '#BF6F4A', '#E69C69', '#F6CA9F'),
    'arm': ('#0E071B', '#1C121C', '#391F21', '#4C2A2E'),  # charred
    'ash': ('#272727', '#5D5D5D', '#858585', '#B4B4B4'),
    'cloak': ('#03193F', '#00396D', '#0069AA', '#0098DC'),
    'boot': ('#1C121C', '#391F21', '#5D2C28', '#8A4836'),
    'steel': ('#424C6E', '#92A1B9', '#C7CFDD', '#FFFFFF'),
    'rust': ('#391F21', '#5D2C28', '#8A4836', '#E07438'),
    'bandage': ('#3E3428', '#8E8270', '#C8BC9C', '#ECE4CC'),  # grey linen
    'gem': ('#0C2E44', '#0069AA', '#0098DC', '#94FDFF'),
    'robe': ('#3B1443', '#622461', '#93388F', '#CA52C9'),
    'moss': ('#134C4C', '#1E6F50', '#33984B', '#5AC54F'),
    'hair': ('#0E071B', '#1C121C', '#391F21', '#4A2620'),
    'leaf': ('#134C4C', '#33984B', '#5AC54F', '#99E65F'),
    'wood': ('#391F21', '#5D2C28', '#8A4836', '#BF6F4A'),
    'plaster': ('#5D2C28', '#E69C69', '#F6CA9F', '#F9E6CF'),
    'stone': ('#2A2F4E', '#5D5D5D', '#858585', '#B4B4B4'),
    'cloth': ('#571C27', '#8E251D', '#C64524', '#E07438'),
    'date': ('#5D2C28', '#C64524', '#ED7614', '#FFA214'),
    'hay': ('#8A4836', '#EDAB50', '#FFC825', '#FFEB57'),
    'plume': ('#571C27', '#891E2B', '#C42430', '#EA323C'),
    'ashskin': ('#2A2F4E', '#657392', '#92A1B9', '#C7CFDD'),
    'hide': ('#1C121C', '#391F21', '#5D2C28', '#8A4836'),
    'oil': ('#5D2C28', '#C64524', '#ED7614', '#FFA214'),
}
_KNIGHT_EMISSIVE = {
    'e_core': '#FFEB57', 'e_org': '#FF5000', 'e_red': '#EA323C', 'e_gold': '#FFC825',
    'e_bone': '#F9E6CF', 'e_sand': '#BF6F4A', 'e_dsand': '#8A4836', 'e_ash': '#858585',
}
STYLE = 'chunky'


def set_style(name: str) -> None:
    """'chunky' (terrain, backgrounds, world props) or 'knight' (characters and weapons)."""
    global STYLE
    STYLE = name


class style:
    def __init__(self, name: str):
        self.name = name

    def __enter__(self):
        self.prev = STYLE
        set_style(self.name)

    def __exit__(self, *a):
        set_style(self.prev)


def _tones(mat):
    """(line, shade, base, hi) of a material in the current style."""
    name = _name_by_id.get(mat.id) or next(k for k, v in _mats.items() if v.id == mat.id)
    if STYLE == 'knight':
        if mat.emissive:
            c = hx(_KNIGHT_EMISSIVE.get(name, '#%02X%02X%02X' % mat.base))
            return c, c, c, c
        t = _KNIGHT.get(name)
        if t:
            return tuple(hx(v) for v in t)
    return mat.line, mat.shade, mat.base, mat.hi


M = {k: v.id for k, v in _mats.items()}
_name_by_id = {v.id: k for k, v in _mats.items()}
_by_id = {v.id: v for v in _mats.values()}


class Canvas:
    def __init__(self, w: int, h: int):
        self.w, self.h = w, h
        self.idx = np.zeros((h, w), dtype=np.int16)

    # ----- drawing primitives (all take a material name) -----
    def _stamp(self, mat: str, draw_fn) -> None:
        im = Image.new('L', (self.w, self.h), 0)
        draw_fn(ImageDraw.Draw(im))
        self.idx[np.array(im) > 0] = M[mat]

    def px(self, mat: str, x: int, y: int) -> None:
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.w and 0 <= y < self.h:
            self.idx[y, x] = M[mat]

    def rect(self, mat: str, x: int, y: int, w: int, h: int) -> None:
        self._stamp(mat, lambda d: d.rectangle([x, y, x + w - 1, y + h - 1], fill=255))

    def line(self, mat: str, x0, y0, x1, y1, t: int = 1) -> None:
        t = t + 1 if t <= 2 and not _by_id[M[mat]].emissive else t  # chunky: thin strokes get 1 px thicker
        x0, y0, x1, y1 = (int(round(v)) for v in (x0, y0, x1, y1))

        def f(d: ImageDraw.ImageDraw) -> None:
            n = max(abs(x1 - x0), abs(y1 - y0), 1)
            for i in range(n + 1):
                x = round(x0 + (x1 - x0) * i / n)
                y = round(y0 + (y1 - y0) * i / n)
                d.rectangle([x, y, x + t - 1, y + t - 1], fill=255)

        self._stamp(mat, f)

    def poly(self, mat: str, pts) -> None:
        pts = [(int(round(x)), int(round(y))) for x, y in pts]
        self._stamp(mat, lambda d: d.polygon(pts, fill=255))

    def ell(self, mat: str, cx, cy, rx, ry) -> None:
        self._stamp(
            mat, lambda d: d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
        )

    def clear_where(self, fn) -> None:
        for y in range(self.h):
            for x in range(self.w):
                if self.idx[y, x] and fn(x, y, self.idx[y, x]):
                    self.idx[y, x] = 0

    # ----- rendering -----
    def render(self, outline: bool = True, shade: bool = True) -> Image.Image:
        if STYLE == 'knight':
            return self._render_knight(outline, shade)
        return self._render_chunky(outline, shade)

    def _render_knight(self, outline: bool, shade: bool) -> Image.Image:
        """Knight style: light from the top-left; 1 px highlight on top/left edges, a shade on the
        bottom/right edges (2 px on wide parts), a part sitting under another is split by a 1 px line in
        its own dark tone, and the silhouette is ringed by each neighbour's dark line tone (no black ink)."""
        h, w = self.h, self.w
        idx = self.idx
        out = np.zeros((h, w, 4), dtype=np.uint8)

        def at(y: int, x: int) -> int:
            return int(idx[y, x]) if 0 <= x < w and 0 <= y < h else 0

        tones = {m: _tones(_by_id[m]) for m in (int(v) for v in np.unique(idx)) if m}
        for y in range(h):
            for x in range(w):
                m = at(y, x)
                if not m:
                    continue
                mat = _by_id[m]
                line, sh, base, hi = tones[m]
                col = base
                if shade and not mat.emissive:
                    up, lf = at(y - 1, x), at(y, x - 1)
                    dn1, dn2, rt1, rt2 = at(y + 1, x), at(y + 2, x), at(y, x + 1), at(y, x + 2)
                    wide = at(y, x - 3) == m and at(y - 3, x) == m
                    if dn1 != m or rt1 != m or (wide and (dn2 != m or rt2 != m)):
                        col = sh
                    if (up != m or lf != m) and dn1 == m and rt1 == m:
                        col = hi
                    if up and up != m and not _by_id[up].emissive and dn1 == m and lf == m and rt1 == m:
                        col = line
                out[y, x] = (*col, 255)
        if outline:
            for y in range(h):
                for x in range(w):
                    if idx[y, x]:
                        continue
                    for dy, dx in ((1, 0), (0, -1), (0, 1), (-1, 0)):
                        n = at(y + dy, x + dx)
                        if n and not _by_id[n].emissive:
                            out[y, x] = (*tones[n][0], 255)
                            break
        return Image.fromarray(out, 'RGBA')

    def _render_chunky(self, outline: bool, shade: bool) -> Image.Image:
        """Chunky cel shading: 1 px light on top/left edges, a 2 px shadow band on bottom/right
        edges, a dark seam where a wide part sits on another, and one uniform ink outline
        (4-neighbour) around the whole silhouette. Emissive pixels (eyes, embers) stay flat."""
        h, w = self.h, self.w
        idx = self.idx
        out = np.zeros((h, w, 4), dtype=np.uint8)

        def at(y: int, x: int) -> int:
            return int(idx[y, x]) if 0 <= x < w and 0 <= y < h else 0

        for y in range(h):
            for x in range(w):
                m = at(y, x)
                if not m:
                    continue
                mat = _by_id[m]
                col = mat.base
                if shade and not mat.emissive:
                    up, lf = at(y - 1, x), at(y, x - 1)
                    dn1, dn2, rt1 = at(y + 1, x), at(y + 2, x), at(y, x + 1)
                    if dn1 != m or dn2 != m or rt1 != m:
                        col = mat.shade
                    if (up != m or lf != m) and dn1 == m and rt1 == m:
                        col = mat.hi
                    if up and up != m and not _by_id[up].emissive and dn1 == m and lf == m and rt1 == m:
                        col = tuple(int(c * 0.6) for c in mat.shade)
                out[y, x] = (*col, 255)
        if outline:
            for y in range(h):
                for x in range(w):
                    if idx[y, x]:
                        continue
                    for dy, dx in ((1, 0), (0, 1), (0, -1), (-1, 0)):
                        n = at(y + dy, x + dx)
                        if n and not _by_id[n].emissive:
                            out[y, x] = (*INK, 255)
                            break
        return Image.fromarray(out, 'RGBA')


class Scaled(Canvas):
    """A Canvas that takes coordinates in an old, smaller rig and draws them k times bigger,
    anchored so old point (ax, ay) lands on new point (bx, by). Pixels and rects cover their whole
    scaled footprint (no gaps); lines get thicker; the renderer's shading / outline work at the
    new size, so the art gains real detail instead of being blown up."""

    def __init__(self, w: int, h: int, k: float, ax: float, ay: float, bx: float, by: float):
        super().__init__(w, h)
        self.k, self.ax, self.ay, self.bx, self.by = k, ax, ay, bx, by

    def X(self, x):
        return self.bx + (x - self.ax) * self.k

    def Y(self, y):
        return self.by + (y - self.ay) * self.k

    def px(self, mat, x, y):
        x0, y0 = math.floor(self.X(round(x))), math.floor(self.Y(round(y)))
        x1, y1 = math.floor(self.X(round(x) + 1)), math.floor(self.Y(round(y) + 1))
        Canvas.rect(self, mat, x0, y0, max(1, x1 - x0), max(1, y1 - y0))

    def rect(self, mat, x, y, w, h):
        x0, y0 = math.floor(self.X(x)), math.floor(self.Y(y))
        x1, y1 = math.floor(self.X(x + w)), math.floor(self.Y(y + h))
        Canvas.rect(self, mat, x0, y0, max(1, x1 - x0), max(1, y1 - y0))

    def line(self, mat, x0, y0, x1, y1, t=1):
        Canvas.line(self, mat, self.X(x0), self.Y(y0), self.X(x1), self.Y(y1), max(1, round(t * self.k)))

    def poly(self, mat, pts):
        Canvas.poly(self, mat, [(self.X(x), self.Y(y)) for x, y in pts])

    def ell(self, mat, cx, cy, rx, ry):
        Canvas.ell(self, mat, self.X(cx), self.Y(cy), rx * self.k, ry * self.k)

    # native-resolution helpers for added detail (new-canvas coordinates)
    def npx(self, mat, x, y):
        Canvas.px(self, mat, x, y)

    def nline(self, mat, x0, y0, x1, y1, t=1):
        Canvas.line(self, mat, x0, y0, x1, y1, t)


def sheet(frames: list[Image.Image]) -> Image.Image:
    w, h = frames[0].size
    s = Image.new('RGBA', (w * len(frames), h), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        s.paste(f, (i * w, 0))
    return s


def save(img: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)


def two_bone(hx_, hy, tx, ty, l1, l2, bend: int = 1):
    """2-bone IK: returns the joint (knee/elbow) between root (hx_,hy) and target (tx,ty).
    bend = +1 puts the joint to the right of the root->target line (facing right = forward)."""
    dx, dy = tx - hx_, ty - hy
    d = math.hypot(dx, dy)
    d = min(max(d, abs(l1 - l2) + 0.01), l1 + l2 - 0.01)
    a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
    hh = math.sqrt(max(l1 * l1 - a * a, 0))
    base = math.atan2(dy, dx)
    px_ = hx_ + math.cos(base) * a
    py_ = hy + math.sin(base) * a
    nx, ny = -math.sin(base) * bend, math.cos(base) * bend
    # joint offset perpendicular; flip so +bend is "forward" (+x) for downward chains
    jx, jy = px_ + nx * hh * -1, py_ + ny * hh * -1
    return jx, jy


def stride_cycle(i: int, n: int, stride: float, lift: float, contact: float = 0.5):
    """Leg cycle for walks and runs. Returns (front_foot, back_foot, bob): feet as (dx, lift) from
    the hip. A planted foot slides back along the ground for `contact` of the cycle, then lifts with
    a heel kick behind and swings forward high (knee up) to land in front. bob = 1 when the body
    sits low (both feet down)."""

    def foot(p: float):
        p %= 1.0
        if p < contact:
            return (stride - 2 * stride * (p / contact), 0.0)
        q = (p - contact) / (1 - contact)
        x = -stride + 2 * stride * (0.5 - 0.5 * math.cos(math.pi * q))
        y = lift * math.sin(math.pi * q) + (lift * 0.5 * math.sin(2 * math.pi * q) if q < 0.5 else 0.0)
        return (x, y)

    p = i / n
    bob = 1 if (p % 0.5) < 0.12 or (p % 0.5) > 0.42 else 0
    return foot(p), foot(p + 0.5), bob


def mat_names() -> list[str]:
    return list(M)
