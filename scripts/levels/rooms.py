"""Room-chunk level builder (World 1 overhaul).

A level is a big grid that starts as solid rock. A `Route` walks left to right laying down
hand-designed room chunks (corridor, hall, archer gallery, tower climb, shaft down, trap corridor,
sand hall, bridge, shrine, arena ...). Each chunk carves its own room into the rock and hands the next
chunk the floor row it ended on, so routes climb and dive between three layers:

    UPPER (broken galleries, bridges)  /  MAIN  /  LOWER (crypts, sand halls)

`loft()` and `crypt()` add optional branches above / below a corridor that rejoin the main route.
`check()` runs a reachability solver with Rakan's jump / double jump / drop-through, so every chest,
checkpoint and the exit must be reachable and nothing can trap him.

Output: Tiled JSON with layers `ground` (materials below), `back` (back-wall style per cell, resolved
to a tile in finish()) and `objects`, plus an overview PNG of the whole map in docs/overview/.

Player reach used by the solver (src/config/tuning.ts): single jump 3 tiles, double jump 5,
running jump ~5.5 tiles, drops of any height (no fall damage), down + jump drops through wood.
"""
from __future__ import annotations

import json
import math
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'assets' / 'maps'
OVERVIEW = ROOT / 'docs' / 'overview'
T = 16
# ground-layer materials (1-5 are the legacy tileset, 6+ are rendered by GameScene.autotile)
EMPTY, TOP, FILL, SAND, CRACK, SHADOW, ONEWAY, ROCK, BRICK, PILLAR = range(10)
# back-wall styles
B_TOMB, B_HALL, B_CAVE, B_SHAFT, B_CRYPT = 1, 2, 3, 4, 5


class Map:
    def __init__(self, name: str, w: int, h: int, seed: int = 1):
        self.name, self.w, self.h = name, w, h
        self.g = [[ROCK] * w for _ in range(h)]
        self.back = [[0] * w for _ in range(h)]
        self.objects: list[dict] = []
        self.hazard: set[tuple[int, int]] = set()  # feet cells that hurt (spikes)
        self.support: set[tuple[int, int]] = set()  # cells acting as floor (crumble / mover rows)
        self.rnd = random.Random(seed)
        self.marks: list[tuple[str, int, int]] = []  # chunk labels for the overview
        self.reserved: set[tuple[int, int]] = set()  # annex space already used
        self.foes = ['sand_husk', 'sand_husk', 'cursed_archer', 'desert_jackal', 'sand_cobra']
        self.chest_range = (8, 14)
        self.guard_kind = 'sand_husk'
        self.fly_kind: str | None = 'tomb_bat'
        self.ladders: list[tuple[int, int, int]] = []  # (column, top floor row, bottom floor row)

    # ------------------------------------------------------------------ cells
    def line(self, c: int, r: int, mat: int) -> None:
        if 0 <= c < self.w and 0 <= r < self.h and self.g[r][c] == ROCK:
            self.g[r][c] = mat

    def is_rock(self, x: int, y: int, w: int, h: int) -> bool:
        return all(0 < c < self.w - 1 and 0 < r < self.h - 1 and self.g[r][c] in (ROCK, BRICK) for r in range(y, y + h) for c in range(x, x + w))

    def room(self, x: int, y: int, w: int, h: int, style: int = B_TOMB, line: int = BRICK) -> None:
        """Carve an open room (x, y = top-left, w x h cells) lined with masonry."""
        for r in range(y, y + h):
            for c in range(x, x + w):
                self.g[r][c] = EMPTY
                self.back[r][c] = style
        if line:
            for c in range(x - 1, x + w + 1):
                self.line(c, y - 1, line)
                self.line(c, y + h, line)
            for r in range(y, y + h):
                self.line(x - 1, r, line)
                self.line(x + w, r, line)

    def carve(self, x: int, y: int, w: int, h: int, style: int = B_SHAFT) -> None:
        """Open cells without a lining (shafts, holes)."""
        for r in range(y, y + h):
            for c in range(x, x + w):
                if 0 < c < self.w - 1 and 0 < r < self.h - 1:
                    self.g[r][c] = EMPTY
                    self.back[r][c] = style

    def put(self, x: int, y: int, w: int, h: int, mat: int) -> None:
        for r in range(y, y + h):
            for c in range(x, x + w):
                self.g[r][c] = mat

    def ledge(self, x: int, row: int, w: int, mat: int = BRICK) -> None:
        for c in range(x, x + w):
            self.g[row][c] = mat

    # ------------------------------------------------------------------ objects
    def ladder(self, x: int, top: int, bottom: int) -> None:
        """A ladder in column `x` from the floor whose surface row is `bottom` up to the floor whose surface row is
        `top` (rows count as for chests: a floor row is the first solid row, Rakan's feet stand in row-1). The
        column between must be open (wooden planks are fine). The game rectangle runs one tile above the top floor."""
        assert top < bottom
        self.ladders.append((x, top, bottom))
        self.objects.append({'type': 'ladder', 'tx': x, 'row': top - 1, 'w': 1, 'h': bottom - top + 1, 'props': {}})

    def obj(self, kind: str, x: int, row: int, w: int = 0, h: int = 0, **props) -> None:
        self.objects.append({'type': kind, 'tx': x, 'row': row, 'w': w, 'h': h, 'props': props})

    def enemy(self, kind: str, x: int, f: int) -> None:
        self.obj('enemy', x, f, enemy=kind)

    def flyer(self, kind: str, x: int, row: int) -> None:
        self.obj('enemy', x, row, enemy=kind, _fly=1)

    def bat(self, x: int, row: int) -> None:
        if self.fly_kind:
            self.flyer(self.fly_kind, x, row)

    def coin(self, x: int, f: int, lift: int = 1) -> None:
        self.obj('coin', x, f - lift)

    def coins(self, xs, f: int, lift: int = 1) -> None:
        for x in xs:
            self.coin(x, f, lift)

    def arc(self, x0: int, w: int, row: int) -> None:
        for i in range(w):
            mid = (w - 1) / 2
            self.obj('coin', x0 + i, row + round(abs(i - mid) * 0.7))

    def chest(self, x: int, f: int, secret: bool = False) -> None:
        if secret:
            self.obj('chest', x, f, secret=1)
        else:
            self.obj('chest', x, f)

    def firejet(self, x: int, f: int, height: int = 3, period: int = 3000, offset: int = 0) -> None:
        self.obj('firejet', x, f, height=height, period=period, offset=offset)

    def crop(self, w: int) -> None:
        """Cut the map to `w` columns (the route decides how long a level really is)."""
        self.g = [row[:w] for row in self.g]
        self.back = [row[:w] for row in self.back]
        for row in self.g:
            row[-1] = ROCK
        self.w = w

    def wind(self, x: int, y: int, w: int, h: int, force: int = -180, period: int = 3400, offset: int = 0) -> None:
        self.obj('wind', x, y, w=w, h=h, force=force, period=period, offset=offset)

    def gate(self, x: int, top: int, h: int, group: str) -> None:
        self.obj('gate', x, top, w=1, h=h, group=group)

    def lever(self, x: int, f: int, group: str) -> None:
        self.obj('lever', x, f, group=group)

    def stand(self, c: int, f: int) -> int:
        """The nearest column to c with solid floor and clear air (not over a pit or hole, not inside a block)."""
        for d in range(0, 12):
            for cc in (c + d, c - d):
                if 0 < cc < self.w - 1 and self.g[f][cc] in (ROCK, BRICK) and self.g[f - 1][cc] == EMPTY and self.g[f - 2][cc] == EMPTY                         and self.g[f][cc - 1] in (ROCK, BRICK) and self.g[f][cc + 1] in (ROCK, BRICK) and not any(o['tx'] == cc and o['w'] == 0 and o['row'] == f for o in self.objects):
                    return cc
        return c

    def pot(self, x: int, f: int) -> None:
        self.obj('pot', x, f)

    def torch(self, x: int, row: int) -> None:
        self.obj('torch', x, row)

    def say(self, x: int, f: int, text: str) -> None:
        self.obj('inscription', x, f, text=text)

    # ------------------------------------------------------------------ solver
    def free(self, c: int, r: int) -> bool:
        if not (0 <= c < self.w and 0 <= r < self.h):
            return False
        return self.g[r][c] in (EMPTY, ONEWAY, CRACK)

    def floor(self, c: int, r: int) -> bool:
        """Can Rakan stand with feet in cell (c, r)?"""
        if not (0 <= c < self.w and 1 <= r < self.h - 1):
            return False
        if (c, r) in self.hazard or not self.free(c, r) or not self.free(c, r - 1):
            return False
        if self.g[r][c] == ONEWAY:
            return False
        below = self.g[r + 1][c]
        return below not in (EMPTY, CRACK) or (c, r + 1) in self.support

    def reach(self, start: tuple[int, int]) -> tuple[set, dict]:
        """Forward reachability from `start` (feet cell). Returns (reached, edges)."""
        # maximum horizontal distance for a jump that rises `rise` tiles (negative = a drop)
        maxdx = {5: 3, 4: 4, 3: 5, 2: 6, 1: 7, 0: 7}
        seen = {start}
        edges: dict = {}
        stack = [start]
        while stack:
            node = stack.pop()
            c, r = node
            out = []
            # walking and small steps
            for d in (-1, 1):
                for dr in (0, -1, 1):
                    n = (c + d, r + dr)
                    if self.floor(*n) and self._body_clear(c, r, d, dr):
                        out.append(n)
            # jumps and drops
            for dc in range(-9, 10):
                for rise in range(-14, 6):
                    if dc == 0 and rise <= 0:
                        continue
                    lim = maxdx.get(rise, 9 if rise < 0 else 0)
                    if abs(dc) > lim:
                        continue
                    n = (c + dc, r - rise)
                    if not self.floor(*n):
                        continue
                    if self._arc_clear(c, r, n, rise):
                        out.append(n)
            # walking off an edge, straight drops, and dropping through wood
            for d in (-1, 0, 1):
                cc = c + d
                if d == 0 and self.g[r + 1][c] != ONEWAY:
                    continue
                if d != 0 and (self.floor(cc, r) or not (self.free(cc, r) and self.free(cc, r - 1))):
                    continue
                rr = r + (1 if d == 0 else 0)
                while rr < self.h - 2 and self.free(cc, rr) and self.free(cc, rr - 1) and not self.floor(cc, rr):
                    rr += 1
                if self.floor(cc, rr) and rr > r:
                    out.append((cc, rr))
            # ladders: from a floor beside one onto it, along its column, and off it again
            for (lc, lt, lb) in self.ladders:
                cells = [(lc, r) for r in range(lt - 1, lb)]
                if node in cells:
                    out.extend(x for x in cells if x != node)
                    for dc in range(-2, 3):
                        for dr in (-1, 0, 1):
                            t = (lc + dc, node[1] + dr)
                            if t != node and self.floor(*t):
                                out.append(t)
                elif abs(c - lc) <= 1 and lt - 1 <= r <= lb - 1 and self.floor(c, r):
                    out.append((lc, r))
            edges[node] = out
            for n in out:
                if n not in seen:
                    seen.add(n)
                    stack.append(n)
        return seen, edges

    def _body_clear(self, c: int, r: int, d: int, dr: int) -> bool:
        if dr == -1:  # step up one: head room over the start cell
            return self.free(c, r - 2)
        return True

    def _arc_clear(self, c: int, r: int, n: tuple[int, int], rise: int) -> bool:
        """Sample a jump parabola (apex just above the landing, or a bit higher for long gaps)."""
        dc = n[0] - c
        if rise >= 1:
            A = rise + 0.4
        elif rise == 0:
            A = max(1.4, min(3.4, abs(dc) * 0.45))
        else:
            A = max(1.2, min(3.0, abs(dc) * 0.4))
        k = 2 * A - rise + 2 * math.sqrt(max(0.0, A * (A - rise)))
        steps = 3 * (abs(dc) + abs(rise) + 2)
        for i in range(1, steps):
            t = i / steps
            x = c + dc * t
            y = r - (-k * t * t + (rise + k) * t)
            cx = int(round(x))
            cy = int(round(y))
            if not (self.free(cx, cy) and self.free(cx, cy - 1)):
                return False
        return True

    # ------------------------------------------------------------------ build
    def solid_ratio(self) -> float:
        n = sum(1 for r in range(self.h) for c in range(self.w) if self.g[r][c] not in (EMPTY, ONEWAY))
        return n / (self.w * self.h)

    def check(self) -> list[str]:
        def junk(o) -> bool:  # decor and pickups that ended up inside stone or over a hole are dropped
            if o['w'] or o['type'] not in ('coin', 'pot', 'torch', 'heart'):
                return False
            if self.g[o['row'] - 1][o['tx']] not in (EMPTY, ONEWAY, CRACK):
                return True
            return o['type'] in ('pot', 'heart') and self.g[o['row']][o['tx']] == EMPTY

        self.objects = [o for o in self.objects if not junk(o)]
        errs: list[str] = []
        spawn = next((o for o in self.objects if o['type'] == 'player_spawn'), None)
        if spawn is None:
            return ['no player_spawn']
        for o in self.objects:
            if o['type'] == 'spikes':
                for c in range(o['tx'], o['tx'] + o['w']):
                    self.hazard.add((c, o['row'] - 1))
        start = (spawn['tx'], spawn['row'] - 1)
        for (lc, lt, lb) in self.ladders:
            bad = [r for r in range(lt - 1, lb) if not self.free(lc, r)]
            if bad:
                errs.append(f'ladder at x={lc} rows {lt}-{lb} is blocked at row {bad[0]}')
            elif not self.floor(lc, lt - 1) and not any(self.floor(lc + d, lt - 1) for d in (-2, -1, 1, 2)):
                errs.append(f'ladder at x={lc} has no floor to step onto at its top (row {lt})')
        for o in self.objects:  # sand pit cells walk like floor
            if o['type'] == 'crumble':
                for c in range(o['tx'], o['tx'] + o['w']):
                    self.support.add((c, o['row']))
        seen, edges = self.reach(start)
        if start not in seen or not self.floor(*start):
            errs.append('spawn is not on a floor')
        need = {'chest', 'checkpoint', 'exit', 'npc', 'shrine', 'lever', 'heart', 'memory'}
        for o in self.objects:
            if o['type'] in need:
                cell = (o['tx'], o['row'] - 1)
                if cell not in seen:
                    errs.append(f"{o['type']} at x={o['tx']} row={o['row']} is not reachable")
            if o['w'] == 0 and o['type'] in ('chest', 'checkpoint', 'exit', 'npc', 'pot', 'inscription', 'enemy', 'shrine', 'lever', 'heart', 'memory') and not o['props'].get('_fly'):
                if self.g[o['row'] - 1][o['tx']] not in (EMPTY, ONEWAY, CRACK) or self.g[o['row']][o['tx']] in (EMPTY,):
                    errs.append(f"{o['type']} at x={o['tx']} row={o['row']} is buried or floating")
            elif o['w'] == 0 and o['type'] in ('coin', 'torch') and self.g[o['row'] - 1][o['tx']] not in (EMPTY, ONEWAY, CRACK):
                errs.append(f"{o['type']} at x={o['tx']} row={o['row']} is buried")
        # no softlock: from everywhere he can reach, the exit is still reachable
        exit_o = next((o for o in self.objects if o['type'] == 'exit'), None)
        if exit_o:
            goal = (exit_o['tx'], exit_o['row'] - 1)
            rev: dict = {}
            for a, outs in edges.items():
                for b in outs:
                    rev.setdefault(b, []).append(a)
            back = {goal}
            stack = [goal]
            while stack:
                n = stack.pop()
                for p in rev.get(n, []):
                    if p not in back:
                        back.add(p)
                        stack.append(p)
            stuck = [n for n in seen if n not in back]
            if stuck:
                stuck.sort()
                errs.append(f'{len(stuck)} reachable cells cannot get back to the exit, e.g. {stuck[0]}')
        secrets = [o for o in self.objects if o['type'] == 'secret']
        chests = [o for o in self.objects if o['type'] == 'chest']
        if len(secrets) != 2:
            errs.append(f'{len(secrets)} secrets (every level needs exactly 2)')
        for z in secrets:
            if not any(c['props'].get('secret') and z['tx'] <= c['tx'] < z['tx'] + z['w'] and z['row'] < c['row'] <= z['row'] + z['h'] for c in chests):
                errs.append(f"secret at x={z['tx']} has no secret chest inside")
        n_ch = sum(1 for c in chests if not c['props'].get('secret'))
        if not self.chest_range[0] <= n_ch <= self.chest_range[1]:
            errs.append(f'{n_ch} chests (want {self.chest_range[0]}-{self.chest_range[1]} plus 2 secret ones)')
        if not any(o['type'] == 'checkpoint' for o in self.objects):
            errs.append('no checkpoint')
        self.reached = seen
        return errs

    # ------------------------------------------------------------------ back wall tiles
    def _h(self, x: int, y: int) -> int:
        return ((x * 73856093) ^ (y * 19349663) ^ 0x5bd1e995) % 100

    def back_tile(self, x: int, y: int) -> int:
        """Back-wall tile (1-based column of tilesets/backwall.png) for a cell."""
        s = self.back[y][x]
        if not s or self.g[y][x] != EMPTY and self.g[y][x] != ONEWAY:
            return 0 if not s else 0
        r = self._h(x, y)
        if s in (B_CAVE, B_SHAFT):
            return 15 + r % 3  # rough rock
        up = 0
        while y - up - 1 >= 0 and self.back[y - up - 1][x] == s:
            up += 1
            if up > 12:
                break
        dn = 0
        while y + dn + 1 < self.h and self.back[y + dn + 1][x] == s:
            dn += 1
            if dn > 12:
                break
        bay = (x // 8)
        k = x % 8
        if up == 0:
            return 8  # cornice
        if dn == 0:
            return 9  # plinth
        if s == B_HALL and k == 3 and dn > 0:
            return 13  # back pillar
        if s == B_HALL and k in (5,) and up in (2, 3) and dn >= 3:
            return 12  # arched window
        if s in (B_TOMB, B_CRYPT):
            if up == 1:
                return 11  # carved frieze
            if k == 3 and dn in (1, 2) and bay % 2 == 0:
                return 10  # niche
            if k == 6 and dn >= 2 and up >= 2 and bay % 3 == 1:
                return 14  # doorway
        if r < 7:
            return 5  # cracked
        if r < 13 and dn <= 3:
            return 6  # moss
        if r < 18:
            return 7  # sand streak
        return 1 + r % 4

    def save(self) -> None:
        errs = self.check()
        if errs:
            for e in errs:
                print('  !', e)
            raise SystemExit(f'{self.name}: {len(errs)} problem(s)')
        W, H = self.w, self.h
        # spike pits: nothing to do, objects were placed by the chunk
        data = [self.g[r][c] for r in range(H) for c in range(W)]
        back = [self.back_tile(c, r) for r in range(H) for c in range(W)]
        objs = []
        for i, o in enumerate(self.objects, 1):
            props = {k: v for k, v in o['props'].items() if not k.startswith('_')}
            w, h = o['w'], o['h']
            d = {'id': i, 'name': o['type'], 'type': o['type'], 'x': o['tx'] * T + (0 if w else T // 2),
                 'y': o['row'] * T, 'width': w * T, 'height': h * T, 'rotation': 0, 'visible': True}
            if not w:
                d['point'] = True
            if props:
                d['properties'] = [{'name': k, 'type': 'int' if isinstance(v, int) else 'string', 'value': v} for k, v in props.items()]
            objs.append(d)
        tmx = {
            'compressionlevel': -1, 'height': H, 'width': W, 'infinite': False, 'orientation': 'orthogonal',
            'renderorder': 'right-down', 'tiledversion': '1.10.2', 'version': '1.10', 'type': 'map',
            'tileheight': T, 'tilewidth': T, 'nextlayerid': 4, 'nextobjectid': len(objs) + 1,
            'tilesets': [{'firstgid': 1, 'name': 'tiles', 'image': '../tilesets/ashen_desert.png', 'imagewidth': 80,
                          'imageheight': 128, 'tilewidth': T, 'tileheight': T, 'tilecount': 40, 'columns': 5, 'margin': 0, 'spacing': 0}],
            'layers': [
                {'id': 1, 'name': 'ground', 'type': 'tilelayer', 'width': W, 'height': H, 'x': 0, 'y': 0, 'opacity': 1, 'visible': True, 'data': data},
                {'id': 3, 'name': 'back', 'type': 'tilelayer', 'width': W, 'height': H, 'x': 0, 'y': 0, 'opacity': 1, 'visible': True, 'data': back},
                {'id': 2, 'name': 'objects', 'type': 'objectgroup', 'draworder': 'topdown', 'x': 0, 'y': 0, 'opacity': 1, 'visible': True, 'objects': objs},
            ],
        }
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / f'{self.name}.json').write_text(json.dumps(tmx), encoding='utf-8')
        self.overview()
        n = lambda t: sum(1 for o in self.objects if o['type'] == t)
        print(f"{self.name:8} {W}x{H} tiles  solid {self.solid_ratio() * 100:.0f}%  reachable cells {len(self.reached)}  "
              f"coins {n('coin')}  enemies {n('enemy')}  chests {n('chest')}  secrets {n('secret')}  checkpoints {n('checkpoint')}")

    def show(self, x0: int, x1: int, y0: int, y1: int) -> None:
        """ASCII dump: # rock, B brick, = wood, P pillar, C crack, . reachable feet cell."""
        ch = {0: ' ', 6: '=', 7: '#', 8: 'B', 9: 'P', 4: 'C'}
        reached = getattr(self, 'reached', set())
        for r in range(y0, y1):
            print('%2d ' % r + ''.join('.' if (c, r) in reached else ch.get(self.g[r][c], '?') for c in range(x0, min(x1, self.w))))

    # ------------------------------------------------------------------ overview PNG
    def overview(self, s: int = 5) -> Path:
        from PIL import Image, ImageDraw

        im = Image.new('RGB', (self.w * s, self.h * s), (40, 70, 110))
        px = im.load()
        col = {ROCK: (62, 46, 36), BRICK: (150, 110, 72), PILLAR: (214, 184, 130), ONEWAY: (196, 140, 64), CRACK: (210, 70, 60), TOP: (150, 110, 72), FILL: (150, 110, 72)}
        for r in range(self.h):
            for c in range(self.w):
                m = self.g[r][c]
                if m:
                    colr = col.get(m, (150, 110, 72))
                elif self.back[r][c]:
                    colr = (30, 24, 40)
                else:
                    colr = (40, 70, 110)
                for dy in range(s):
                    for dx in range(s):
                        px[c * s + dx, r * s + dy] = colr
        d = ImageDraw.Draw(im)
        marks = {'chest': ((255, 215, 60), 2), 'checkpoint': ((90, 230, 120), 3), 'exit': ((255, 255, 255), 3), 'player_spawn': ((80, 170, 255), 3),
                 'npc': ((200, 140, 255), 2), 'secret': ((255, 70, 220), 0), 'enemy': ((255, 60, 60), 1), 'inscription': ((200, 200, 200), 1),
                 'spikes': ((255, 120, 40), 0), 'spiketrap': ((255, 120, 40), 1), 'firejet': ((255, 150, 30), 1), 'lever': ((100, 255, 255), 2), 'gate': ((100, 255, 255), 0)}
        for o in self.objects:
            if o['type'] in marks:
                cc, rad = marks[o['type']]
                x0, y0 = o['tx'] * s, (o['row'] - 1) * s
                if o['w'] and not rad:
                    d.rectangle([x0, y0, x0 + o['w'] * s, y0 + max(o['h'], 1) * s - 1], outline=cc)
                else:
                    d.ellipse([x0 - rad, y0 - rad, x0 + s + rad, y0 + s + rad], fill=cc)
        for label, x, y in self.marks:
            d.text((x * s + 2, max(0, (y - 9) * s)), label, fill=(255, 255, 255))
        OVERVIEW.mkdir(parents=True, exist_ok=True)
        p = OVERVIEW / f'{self.name}.png'
        im.save(p)
        return p


    # ------------------------------------------------------------------ stories: fill + link
    links: list = []
    link_cols: set = set()

    def link(self, x: int, f_top: int, f_bot: int) -> None:
        """A climbable shaft (5 wide) from the floor row f_bot up through the band to the story whose
        floor row is f_top. Anything standing in the way is swept off first."""
        self.objects = [o for o in self.objects if not (o['type'] in ('coin', 'pot', 'torch', 'enemy') and o['w'] == 0 and x - 1 <= o['tx'] <= x + 5 and f_top - 1 <= o['row'] <= f_bot)]
        self.carve(x, f_top, 5, f_bot - f_top, B_SHAFT)
        if (x, f_top, f_bot) not in self.links:
            self.links.append((x, f_top, f_bot))
        self.link_cols.update(range(x - 1, x + 6))
        r, i = f_bot - 3, 0
        while r > f_top:
            self.ledge(x if i % 2 == 0 else x + 2, r, 3, ONEWAY)
            r -= 3
            i += 1

    def auto_fill(self, floors: list[int], h: int = 9, chests: int = 4, reserve: tuple = ()) -> None:
        """Fill every story with rooms wherever the route left solid rock, then link what the route
        cannot reach with climbable shafts until everything is connected."""
        rnd = self.rnd
        self.rooms: list[dict] = []
        self.links = []
        self.link_cols = set()
        for si, f in enumerate(floors):
            top = f - h - 1
            ok = [all(self.g[r][c] in (ROCK, BRICK) for r in range(top, f + 1)) and not self._busy(c, top, f) for c in range(self.w)]
            for rs, rx0, rx1 in reserve:  # solid ground kept free for a secret pocket
                if rs == si:
                    for c in range(rx0, rx1 + 1):
                        ok[c] = False
            c = 3
            while c < self.w - 3:
                if not ok[c]:
                    c += 1
                    continue
                e = c
                while e + 1 < self.w - 3 and ok[e + 1]:
                    e += 1
                a, b = c + 1, e - 1  # one column of wall at each end
                n = b - a + 1
                if n >= 14:
                    k = max(1, n // 22)
                    ws = [n // k + (1 if i < n % k else 0) for i in range(k)]
                    x = a
                    prev = None
                    for i, wd in enumerate(ws):
                        wd -= 1 if i < k - 1 else 0
                        rm = {'x': x, 'w': wd, 'f': f, 'story': si}
                        self.room(x, top + 1, wd, h, rnd.choice((B_TOMB, B_HALL, B_CRYPT)))
                        if prev:  # a doorway in the shared wall
                            self.carve(x - 1, f - 5, 1, 5, B_TOMB)
                        self.rooms.append(rm)
                        prev = rm
                        x += wd + 1
                c = e + 1
        # connect the empty rooms first (nothing in the way), then dress them around the shafts
        self._link_all(floors)
        kinds = ['plain', 'pillars', 'shelf', 'pits', 'sandy', 'plain', 'shelf', 'altar']
        chest_rooms = set(rnd.sample(range(len(self.rooms)), min(chests, len(self.rooms)))) if self.rooms else set()
        for i, rm in enumerate(self.rooms):
            linked = any(c in self.link_cols for c in range(rm['x'] - 1, rm['x'] + rm['w'] + 1))
            kind = 'chest' if i in chest_rooms else rnd.choice(['plain', 'pillars', 'altar', 'plain'] if linked else kinds)
            self._dress(rm, kind, h)
        for x, ft, fb in list(self.links):
            self.link(x, ft, fb)

    def secret_pocket(self, story_f: int, x_hint: int, w: int = 9, kind: str = 'crack', memory: str | None = None) -> None:
        """A hidden niche (with the secret chest) behind a cracked wall at the end of a story room."""
        cands = sorted((rm for rm in self.rooms if rm['f'] == story_f), key=lambda rm: abs(rm['x'] + rm['w'] / 2 - x_hint))
        for rm in cands:
            f = rm['f']
            for side in (1, -1):
                wall = rm['x'] + rm['w'] if side > 0 else rm['x'] - 1
                px = wall + 1 if side > 0 else wall - w
                if self.g[f - 2][wall] not in (ROCK, BRICK) or not self.is_rock(px - 1, f - 5, w + 2, 6):
                    continue
                self.room(px, f - 4, w, 4, B_CRYPT)
                if kind == 'fake':
                    self.carve(wall, f - 3, 1, 3, B_CRYPT)
                    self.obj('fakewall', wall, f - 3, w=1, h=3)
                else:
                    self.put(wall, f - 3, 1, 3, CRACK)
                self.obj('secret', px, f - 4, w=w, h=4)
                self.chest(px + (6 if side > 0 else 2), f, secret=True)
                self.coins([px + 3, px + 4] if side > 0 else [px + 5, px + 6], f, 1)
                if memory:  # a keepsake of Nizar (src/data/story.json `memories`)
                    self.obj('memory', px + (1 if side > 0 else 7), f, memory=memory)
                return
        raise SystemExit(f'{self.name}: no place for a secret pocket near x={x_hint}')

    def _busy(self, c: int, top: int, f: int) -> bool:
        return any(o['tx'] <= c < o['tx'] + max(1, o['w']) and top <= o['row'] <= f + 1 for o in self.objects if o['type'] not in ('coin', 'torch'))

    def _dress(self, rm: dict, kind: str, h: int) -> None:
        rnd, x, w, f = self.rnd, rm['x'], rm['w'], rm['f']
        for tx in range(x + 4, x + w - 2, 11):
            self.torch(tx, f - h + 3)
        lo, hi = x + 3, x + w - 4
        mid = (lo + hi) // 2
        for d in range(0, 9):  # keep the centrepiece out of the link shafts
            ok_ = [c for c in (mid + d, mid - d) if lo + 2 <= c <= hi - 2 and not any(k in self.link_cols for k in range(c - 3, c + 4))]
            if ok_:
                mid = ok_[0]
                break
        foes = self.foes
        if kind == 'pillars':
            for px in (lo + 2, hi - 3):
                self.put(px, f - 3, 2, 3, PILLAR)
            self.put(mid - 1, f - h, 2, 3, PILLAR)
            self.coins(range(lo + 4, hi - 4, 2), f, 5)
            self.bat(mid, f - 5)
        elif kind == 'shelf':
            self.ledge(lo, f - 3, 5, ONEWAY)
            self.ledge(mid - 1, f - 6, 6, ONEWAY)
            self.coins(range(mid, mid + 4), f - 6, 1)
            self.enemy(rnd.choice(foes), self.stand(hi - 2, f), f)
            self.pot(self.stand(lo + 7, f), f)
        elif kind == 'pits':
            gx = mid - 1
            self.carve(gx, f, 4, 2, B_CRYPT)
            self.obj('spikes', gx, f + 2, w=4, h=1)
            self.arc(gx - 1, 6, f - 4)
            self.enemy(self.guard_kind, self.stand(hi - 1, f), f)
        elif kind == 'sandy':
            gx = mid - 1
            self.carve(gx, f, 5, 2, B_CRYPT)
            self.obj('sandpit', gx, f, w=5, h=2)
            self.ledge(gx + 1, f - 4, 3, ONEWAY)
            self.enemy('dune_scorpion', self.stand(hi - 1, f), f)
            self.coins([gx + 1, gx + 2, gx + 3], f - 4, 1)
        elif kind == 'altar':
            self.put(mid - 2, f - 1, 5, 1, BRICK)
            self.put(mid - 1, f - 2, 3, 1, BRICK)
            self.obj('heart', mid, f - 2)
            self.pot(self.stand(lo + 1, f), f)
            self.pot(self.stand(hi - 1, f), f)
            self.bat(lo + 3, f - 6)
        elif kind == 'chest':
            self.put(mid - 2, f - 1, 5, 1, BRICK)
            self.chest(mid, f - 1)
            self.enemy(rnd.choice(foes), self.stand(lo + 1, f), f)
            self.enemy(rnd.choice(foes), self.stand(hi - 1, f), f)
            self.coins([mid - 3, mid + 3], f, 1)
        else:  # plain
            self.coins(range(lo, hi, 3), f, 1)
            self.pot(self.stand(mid, f), f)
            if rnd.random() < 0.7:
                self.enemy(rnd.choice(foes), rnd.randint(mid + 2, hi), f)
            if rnd.random() < 0.3:
                self.bat(mid, f - 6)

    def _link_all(self, floors: list[int]) -> None:
        spawn = next(o for o in self.objects if o['type'] == 'player_spawn')
        start = (spawn['tx'], spawn['row'] - 1)
        for _ in range(80):
            seen, _e = self.reach(start)
            lost = [rm for rm in self.rooms if not any((c, rm['f'] - 1) in seen for c in range(rm['x'], rm['x'] + rm['w']))]
            if not lost:
                return
            done = False
            for rm in lost:  # a doorway through the wall into a reached room on the same floor
                f = rm['f']
                for side in (-1, 1):
                    edge = rm['x'] - 1 if side < 0 else rm['x'] + rm['w']
                    for t in range(1, 4):
                        if (edge + side * t, f - 1) in seen:
                            cols = [edge + side * k for k in range(t)]
                            for c_ in cols:
                                self.carve(c_, f - 4, 1, 4, B_TOMB)
                            done = True
                            break
                    if done:
                        break
                if done:
                    break
            if done:
                continue
            for relaxed in (False, 2):
              for rm in lost:
                si = rm['story']
                for nsi in (si - 1, si + 1):
                    if not 0 <= nsi < len(floors):
                        continue
                    nf = floors[nsi]
                    f_top, f_bot = (nf, rm['f']) if nsi < si else (rm['f'], nf)
                    best = None
                    for cx in range(rm['x'] + 1, rm['x'] + rm['w'] - 6):
                        if relaxed == 2:  # force: both stories have a room here; clear the dressing out of the way
                            if not (self._roomy(cx - 1, cx + 5, rm['f']) and self._roomy(cx - 1, cx + 5, nf)):
                                continue
                        elif not (self._open_floor(cx - 1, cx + 5, rm['f']) and self._open_floor(cx - 1, cx + 5, nf)):
                            continue
                        if self._fixed(cx - 1, cx + 5, f_top - 1, f_bot, relaxed == 2):
                            continue
                        if not relaxed and not any((c, nf - 1) in seen for c in range(cx - 1, cx + 6)):
                            continue
                        score = abs(cx - (rm['x'] + rm['w'] // 2))
                        if best is None or score < best[0]:
                            best = (score, cx)
                    if best:
                        if relaxed == 2:
                            bx = best[1]
                            self.objects = [o for o in self.objects if not (o['type'] in ('heart', 'chest') and not o['props'].get('secret') and bx - 1 <= o['tx'] <= bx + 5 and min(f_top, f_bot) - 1 <= o['row'] <= max(f_top, f_bot))]
                            for ff in (rm['f'], nf):
                                for r_ in (ff - 1, ff - 2, ff - 3):
                                    for c_ in range(best[1] - 1, best[1] + 6):
                                        self.g[r_][c_] = EMPTY
                        self.link(best[1], f_top, f_bot)
                        done = True
                        break
                if done:
                    break
              if done:
                break
            if not done:
                done = self._link_any(lost, seen)
            if not done:
                raise SystemExit(f"{self.name}: no way to link the room at x={lost[0]['x']} story {lost[0]['story']}")
        raise SystemExit('too many link passes')

    def _fixed(self, c0: int, c1: int, r0: int, r1: int, force: bool = False) -> bool:
        """Would a link shaft in these columns (floor row r0+1 .. r1) wreck something that must stay put?
        Things standing on the floor that the shaft removes, areas (traps, gates, secrets) and landmarks."""
        top = r0 + 1
        for o in self.objects:
            t = o['type']
            if t in ('coin', 'pot', 'torch', 'enemy', 'cavebg') or (force and t in ('heart', 'chest') and not o['props'].get('secret')):
                continue
            ox0, ox1 = o['tx'], o['tx'] + max(0, o['w'] - 1)
            if ox1 < c0 or ox0 > c1:
                continue
            if o['w']:
                if o['row'] <= r1 and o['row'] + o['h'] >= r0:
                    return True
            elif t in ('checkpoint', 'shrine', 'exit', 'npc', 'lever') and r0 <= o['row'] <= r1:
                return True
            elif o['row'] == top or o['row'] == top - 1:  # standing on the floor the shaft opens
                return True
        return False

    def _link_any(self, lost: list[dict], seen: set) -> bool:
        """Last resort: a straight shaft from any reached floor (in any story) to the lost room's floor."""
        for rm in lost:
            f = rm['f']
            best = None
            for cx in range(rm['x'] + 1, rm['x'] + rm['w'] - 6):
                if not self._roomy(cx - 1, cx + 5, f):
                    continue
                for (c, r) in seen:
                    if c != cx + 2 or r + 1 == f:
                        continue
                    nf = r + 1
                    if not all((cc, nf - 1) in seen for cc in range(cx - 1, cx + 6)):
                        continue
                    lo, hi = min(f, nf), max(f, nf)
                    if self._fixed(cx - 1, cx + 5, lo - 1, hi, True):
                        continue
                    score = abs(nf - f) * 10 + abs(cx - (rm['x'] + rm['w'] // 2))
                    if best is None or score < best[0]:
                        best = (score, cx, nf)
            if best:
                _, cx, nf = best
                lo, hi = min(f, nf), max(f, nf)
                self.objects = [o for o in self.objects if not (o['type'] in ('heart', 'chest') and not o['props'].get('secret') and cx - 1 <= o['tx'] <= cx + 5 and lo - 1 <= o['row'] <= hi)]
                for ff in (f, nf):
                    for r_ in (ff - 1, ff - 2, ff - 3):
                        for c_ in range(cx - 1, cx + 6):
                            self.g[r_][c_] = EMPTY
                self.link(cx, lo, hi)
                return True
        return False

    def _roomy(self, c0: int, c1: int, f: int) -> bool:
        return all(self.g[f][c] in (ROCK, BRICK) and self.g[f - 8][c] == EMPTY for c in range(c0, c1 + 1))

    def _open_floor(self, c0: int, c1: int, f: int) -> bool:
        return all(self.g[r][c] == EMPTY for c in range(c0, c1 + 1) for r in (f - 1, f - 2, f - 3)) and all(self.g[f][c] in (ROCK, BRICK) for c in range(c0, c1 + 1))

# ============================================================================ route + chunk library
class Route:
    """Cursor that lays chunks side by side: `x` = next free column, `f` = the floor row there."""

    def __init__(self, m: Map, x: int, f: int):
        self.m, self.x, self.f = m, x, f

    sky = False

    def _mark(self, label: str, w: int, vertical: bool = False) -> None:
        self.m.marks.append((label, self.x, self.f - 8))
        if self.sky and not vertical:
            # open air: no roof, no back wall (the desert sky shows)
            m, x0, f = self.m, self.x, self.f
            m.carve(x0, 2, w, f - 9 - 2 + 0, 0)
            m.g[f - 10][x0:x0 + w] = [EMPTY] * w
            for r in range(2, f):
                for c in range(x0, x0 + w):
                    m.back[r][c] = 0
                    if m.g[r][c] in (BRICK,) and r < f - 1 and c in (x0 - 1, x0 + w):
                        pass

    # ---- plain rooms
    def corridor(self, w: int, h: int = 9, style: int = B_TOMB, label: str = '', torches: bool = True) -> int:
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - h, w, h, style)
        if torches:
            for tx in range(x0 + 4, x0 + w - 2, 13):
                m.torch(tx, f - h + 2)
        self._mark(label or 'corridor', w)
        self.x += w
        return x0

    def wake_room(self, w: int = 22, h: int = 9) -> int:
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - h, w, h, B_HALL)
        for tx in (x0 + 4, x0 + w - 5):
            m.torch(tx, f - h + 3)
        self._mark('wake', w)
        self.x += w
        return x0

    def pit_run(self, w: int, gaps: list[tuple[int, int]], h: int = 9, label: str = 'pits') -> int:
        """Corridor with spike pits `(offset, width)`; narrow ones have a stone stump to hop from."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - h, w, h, B_TOMB)
        for off, gw in gaps:
            gx = x0 + off
            m.carve(gx, f, gw, 3, B_CRYPT)
            for c in range(gx - 1, gx + gw + 1):
                m.line(c, f + 3, BRICK)
            m.obj('spikes', gx, f + 3, w=gw, h=1)
            m.arc(gx - 1, gw + 2, f - 4)
            if gw >= 6:
                m.put(gx + gw // 2 - 1, f, 2, 4, BRICK)  # a stump to rest on
        for tx in range(x0 + 4, x0 + w - 2, 12):
            m.torch(tx, f - h + 3)
        self._mark(label, w)
        self.x += w
        return x0

    def hall(self, w: int = 28, h: int = 9, label: str = 'hall') -> int:
        """A nave with a balcony on each side, broken pillars and hanging ones."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - h, w, h, B_HALL)
        # left balcony, reached by a stepping ledge
        m.ledge(x0 + 8, f - 3, 3)
        m.ledge(x0 + 1, f - 6, 7, ONEWAY)
        m.ledge(x0 + w - 8, f - 6, 7, ONEWAY)
        m.ledge(x0 + w - 11, f - 3, 3)
        m.put(x0 + w // 2 - 1, f - 3, 2, 3, PILLAR)  # broken pillar
        for off in (w // 2 - 5, w // 2 + 3):  # hanging pillars from the ceiling
            m.put(x0 + off, f - h, 2, 2, PILLAR)
        for tx in (x0 + 5, x0 + w - 6, x0 + w // 2):
            m.torch(tx, f - h + 4)
        self._mark(label, w)
        self.x += w
        return x0

    def gallery(self, w: int = 36, h: int = 9, label: str = 'gallery') -> int:
        """Floor path below, a wooden gallery above: both lead to the right end."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - h, w, h, B_TOMB)
        m.ledge(x0 + 3, f - 3, 4)
        m.ledge(x0 + 9, f - 6, w - 20, ONEWAY)
        for tx in range(x0 + 6, x0 + w - 4, 11):
            m.torch(tx, f - h + 3)
        self._mark(label, w)
        self.x += w
        return x0

    def trap_corridor(self, w: int, h: int = 9, label: str = 'traps') -> int:
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - h, w, h, B_TOMB)
        for tx in range(x0 + 4, x0 + w - 2, 13):
            m.torch(tx, f - h + 2)
        self._mark(label, w)
        self.x += w
        return x0

    def sand_hall(self, w: int, pits: list[tuple[int, int]], h: int = 9, label: str = 'sand') -> int:
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - h, w, h, B_CRYPT)
        for off, pw in pits:
            px = x0 + off
            m.carve(px, f, pw, 2, B_CRYPT)
            m.obj('sandpit', px, f, w=pw, h=2)
            m.ledge(px + 1, f - 4, max(1, pw - 2), ONEWAY)
        for tx in range(x0 + 5, x0 + w - 2, 12):
            m.torch(tx, f - h + 3)
        self._mark(label, w)
        self.x += w
        return x0

    def shrine(self, w: int = 14, h: int = 9) -> int:
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - h, w, h, B_HALL)
        cx = x0 + w // 2
        m.obj('checkpoint', cx, f)
        for tx in (cx - 4, cx + 4):
            m.torch(tx, f - 4)
        self._mark('shrine', w)
        self.x += w
        return x0

    def arena(self, w: int = 34, h: int = 9, label: str = 'arena') -> int:
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - h, w, h, B_HALL)
        m.ledge(x0 + 5, f - 4, 5, ONEWAY)
        m.ledge(x0 + w - 10, f - 4, 5, ONEWAY)
        m.ledge(x0 + w // 2 - 4, f - 7, 8, ONEWAY)
        for tx in (x0 + 6, x0 + w - 7, x0 + w // 2):
            m.torch(tx, f - h + 4)
        self._mark(label, w)
        self.x += w
        return x0

    # ---- vertical chunks
    def climb(self, rise: int, w: int = 15, label: str = 'climb') -> int:
        """A tower: ledges every 3 rows, alternating sides, from the floor to the exit `rise` rows up."""
        assert rise % 6 == 0
        m, x0, f = self.m, self.x, self.f
        top = f - rise
        m.room(x0, top - 9, w, rise + 9, B_SHAFT)
        n = rise // 3
        for k in range(1, n + 1):
            row = f - 3 * k
            if k == n:
                m.ledge(x0 + w - 7, row, 4, ONEWAY)  # the top ledge runs into the exit corridor
                m.ledge(x0 + w - 3, row, 3, BRICK)
            elif k % 2 == 0:
                m.ledge(x0 + w - 6, row, 5, ONEWAY if k % 3 else BRICK)
            else:
                m.ledge(x0 + 1, row, 5, ONEWAY if k % 3 else BRICK)
        for k in range(2, n, 3):
            m.torch(x0 + (3 if k % 2 else w - 4), f - 3 * k - 3)
        self._mark(label, w, vertical=True)
        self.x += w
        self.f = top
        return x0

    def shaft_down(self, depth: int = 12, w: int = 14, label: str = 'shaft down') -> int:
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - 9, 4, 9, B_TOMB)
        m.room(x0 + 4, f - 9, w - 4, depth + 9, B_SHAFT)
        # wooden ledges down the right wall (a chest alcove half way)
        m.ledge(x0 + w - 5, f + depth // 2, 4, ONEWAY)
        self._mark(label, w, vertical=True)
        self.x += w
        self.f = f + depth
        return x0

    def bridge(self, w: int = 38, depth: int = 14, gaps=((12, 2, 'gap'), (22, 4, 'crumble')), label: str = 'bridge') -> int:
        """A chasm crossed by a rope bridge. `gaps` = (offset, length, 'gap' | 'crumble'): missing planks,
        or planks that fall away after a moment. A safe pocket at each bottom corner climbs back up."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - 9, w, 9 + depth, B_CAVE, line=ROCK)
        m.put(x0, f, 5, depth, BRICK)
        m.put(x0 + w - 5, f, 5, depth, BRICK)
        m.obj('spikes', x0 + 9, f + depth, w=w - 18, h=1)
        # planks
        planks = [True] * (w - 10)
        for off, ln, kind in gaps:
            for i in range(ln):
                planks[off + i] = False
            if kind == 'crumble':
                m.obj('crumble', x0 + 5 + off, f, w=ln, h=1)
        for i, ok in enumerate(planks):
            if ok:
                m.g[f][x0 + 5 + i] = ONEWAY
        # ledges back up from the bottom pockets (the top one is 3 rows under the bridge)
        r, i = f + 3, 0
        while r < f + depth - 1:
            m.ledge(x0 + 5 + (0 if i % 2 == 0 else 2), r, 3, ONEWAY)
            m.ledge(x0 + w - 8 - (0 if i % 2 == 0 else 2), r, 3, ONEWAY)
            r += 3
            i += 1
        self._mark(label, w)
        self.x += w
        return x0

    def stalls(self, w: int, h: int = 9, label: str = 'stalls') -> int:
        """A market street: stalls with awnings (wood), collapsed ones, rubble."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - h, w, h, B_HALL)
        x = x0 + 5
        k = 0
        while x < x0 + w - 7:
            if k % 3 == 2:  # collapsed stall: a slab on rubble
                m.put(x, f - 1, 3, 1, BRICK)
                m.put(x + 1, f - 2, 1, 1, BRICK)
            else:
                m.put(x, f - 2, 3, 2, BRICK)  # counter block
                m.ledge(x - 1, f - 5, 5, ONEWAY)  # awning
            x += 9 + (k % 2) * 2
            k += 1
        self._mark(label, w)
        self.x += w
        return x0

    def temple(self, w: int = 40, h: int = 12, label: str = 'temple') -> int:
        """A symmetric hall: balconies, hanging pillars, a stepped dais in the middle, braziers."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - h, w, h, B_HALL)
        cx = x0 + w // 2
        m.put(cx - 4, f - 1, 8, 1, BRICK)
        m.put(cx - 2, f - 2, 4, 1, BRICK)
        for off in (-12, 11):
            m.put(cx + off, f - 3, 2, 3, PILLAR)
        for off in (-7, 6):
            m.put(cx + off, f - h, 2, 3, PILLAR)
        m.ledge(x0 + 1, f - 6, 6, ONEWAY)
        m.ledge(x0 + 8, f - 3, 3)
        m.ledge(x0 + w - 7, f - 6, 6, ONEWAY)
        m.ledge(x0 + w - 11, f - 3, 3)
        for tx in (x0 + 4, cx - 8, cx + 8, x0 + w - 5):
            m.torch(tx, f - h + 4)
        self._mark(label, w)
        self.x += w
        return x0

    def boss_arena(self, w: int = 60, h: int = 16, label: str = 'boss') -> int:
        """Three tiers: the floor, two wooden balconies and a high central bridge; a pit of spikes under the
        bridge ends, torches high up. Gates are placed by the level."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - h, w, h, B_HALL)
        cx = x0 + w // 2
        m.ledge(x0 + 6, f - 4, 8, ONEWAY)
        m.ledge(x0 + w - 14, f - 4, 8, ONEWAY)
        m.ledge(x0 + 17, f - 8, 7, ONEWAY)
        m.ledge(x0 + w - 24, f - 8, 7, ONEWAY)
        m.ledge(cx - 5, f - 11, 10, ONEWAY)
        for off in (-22, 20):
            m.put(cx + off, f - h, 2, 4, PILLAR)
        for tx in range(x0 + 6, x0 + w - 4, 12):
            m.torch(tx, f - h + 5)
        self._mark(label, w)
        self.x += w
        return x0

    def _stand(self, c: int, f: int) -> int:
        """The nearest column to c with solid floor and clear air (not over a pit, hole or inside a block)."""
        m = self.m
        for d in range(0, 12):
            for cc in (c + d, c - d):
                if 0 < cc < m.w - 1 and m.g[f][cc] in (ROCK, BRICK) and m.g[f - 1][cc] == EMPTY and m.g[f - 2][cc] == EMPTY                         and m.g[f][cc - 1] in (ROCK, BRICK) and m.g[f][cc + 1] in (ROCK, BRICK) and not any(o['tx'] == cc and o['w'] == 0 and o['row'] == f for o in m.objects):
                    return cc
        return c

    def pack(self, x0: int, w: int, f: int, kinds: list[str], n: int | None = None, fly: list[str] | None = None) -> None:
        """Spread enemies evenly across a span (floor foes, then flyers); never over a pit."""
        n = n or len(kinds)
        for i in range(n):
            self.m.enemy(kinds[i % len(kinds)], self._stand(x0 + 3 + (w - 6) * (i + 1) // (n + 1), f), f)
        for i, k in enumerate(fly or []):
            self.m.flyer(k, x0 + 5 + (w - 10) * (i + 1) // (len(fly) + 1), f - 5)

    def loot(self, x0: int, w: int, f: int, pots: int = 2, coin_row: int = 1) -> None:
        for i in range(pots):
            self.m.pot(self._stand(x0 + 3 + (w - 6) * (i + 1) // (pots + 1), f), f)
        self.m.coins(range(x0 + 4, x0 + w - 3, 3), f, coin_row)

    def exit_hall(self, w: int = 18, h: int = 9) -> int:
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - h, w, h, B_HALL)
        for tx in (x0 + 4, x0 + w - 5):
            m.torch(tx, f - h + 3)
        m.obj('exit', x0 + w - 4, f)
        self._mark('exit', w)
        self.x += w
        return x0

    # ---- optional branches (loops that rejoin the main route)
    def loft(self, col: int, f: int, h: int, width: int = 22, side: int = 1) -> tuple[int, int]:
        """A room above a corridor (open rows f-h .. f-1, shaft columns col..col+5): climb the wooden
        ledges, loot the loft, then drop back down through the hole at its far end.
        Returns (loft_left, loft_floor_row)."""
        m = self.m
        lf = f - h - 3  # loft floor row
        lx = col - 2 if side > 0 else col + 8 - width
        assert m.is_rock(lx - 1, lf - 7, width + 2, f - h - lf + 7), f'loft at {col} overlaps another room'
        m.room(lx, lf - 6, width, 6, B_CRYPT)
        m.carve(col, lf, 6, f - h - lf, B_SHAFT)
        r, i = f - 3, 0
        while r > lf:
            m.ledge(col + (0 if i % 2 == 0 else 3), r, 3, ONEWAY)
            r -= 3
            i += 1
        hx = lx + width - 5 if side > 0 else lx + 2
        m.carve(hx, lf, 3, f - h - lf, B_SHAFT)
        return lx, lf

    def crypt(self, col: int, f: int, width: int = 24, depth: int = 11) -> tuple[int, int]:
        """A chamber under a corridor: drop in through the hole at `col`, climb out by the ledges at the far end."""
        m = self.m
        cf = f + depth
        lx = col - 2
        assert m.is_rock(lx - 1, f + 1, width + 2, depth), f'crypt at {col} overlaps another room'
        m.room(lx, f + 5, width, depth - 5, B_CRYPT)
        m.carve(col, f, 3, 5, B_SHAFT)
        sx = lx + width - 7
        m.carve(sx, f, 5, 5, B_SHAFT)
        r, i = cf - 3, 0
        while r > f + 1:
            m.ledge(sx if i % 2 == 0 else sx + 2, r, 3, ONEWAY)
            r -= 3
            i += 1
        return lx, cf
