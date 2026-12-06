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
# emissive (no shading, no outline): glow core, orange, red
_add('e_core', '#FFE6A8', '#FFE6A8', '#FFE6A8', '#FFE6A8', True)
_add('e_org', '#FF6E28', '#FF6E28', '#FF6E28', '#FF6E28', True)
_add('e_red', '#BE281E', '#BE281E', '#BE281E', '#BE281E', True)
_add('e_gold', '#FFC060', '#FFC060', '#FFC060', '#FFC060', True)
_add('e_bone', '#E8DEC4', '#E8DEC4', '#E8DEC4', '#E8DEC4', True)
_add('e_sand', '#B08048', '#B08048', '#B08048', '#B08048', True)
_add('e_dsand', '#7C5530', '#7C5530', '#7C5530', '#7C5530', True)
_add('e_ash', '#62626E', '#62626E', '#62626E', '#62626E', True)

M = {k: v.id for k, v in _mats.items()}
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
                    up, lf, dn, rt = at(y - 1, x), at(y, x - 1), at(y + 1, x), at(y, x + 1)
                    lit = up != m or lf != m
                    dark = dn != m or rt != m
                    # Only a different *solid* neighbour counts as an edge for the lit side;
                    # open air above/left gets the highlight too (rim light).
                    if lit and not dark:
                        col = mat.hi
                    elif dark and not lit:
                        col = mat.shade
                out[y, x] = (*col, 255)
        # Hygiene: a shaded pixel with no same-colour 8-neighbour is an orphan; merge it into the
        # most common colour around it (emissive glints such as eyes/cracks are deliberate).
        for _ in range(2):
            fixes = []
            for y in range(h):
                for x in range(w):
                    m = at(y, x)
                    if not m or _by_id[m].emissive:
                        continue
                    here = tuple(out[y, x])
                    around: dict[tuple, int] = {}
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            if (dy or dx) and at(y + dy, x + dx):
                                col = tuple(out[y + dy, x + dx])
                                around[col] = around.get(col, 0) + 1
                    if around and around.get(here, 0) == 0:
                        fixes.append((y, x, max(around, key=around.get)))
            for y, x, col in fixes:
                out[y, x] = col
        if outline:
            solid = idx > 0
            for y in range(h):
                for x in range(w):
                    if solid[y, x]:
                        continue
                    best = 0
                    for dy, dx in ((1, 0), (0, 1), (0, -1), (-1, 0)):
                        n = at(y + dy, x + dx)
                        if n and not _by_id[n].emissive:
                            best = n
                            break
                    if best:
                        out[y, x] = (*_by_id[best].line, 255)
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


def mat_names() -> list[str]:
    return list(M)
