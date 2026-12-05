"""Tiny level-building DSL that writes Tiled JSON maps (tileset 'tiles': 1 top, 2 fill, 3 sandstone,
4 cracked/breakable, 5 shadow). Terrain is a sequence of runs (width, ground row); objects are placed
on tiles. validate() rejects objects buried in walls or floating with no ground under them.

Player reach (see src/config/tuning.ts): jump ~3.2 tiles high, running jump ~5.5 tiles long.
"""
from __future__ import annotations

import json
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'maps'
T = 16
EMPTY, TOP, FILL, SAND, CRACK, SHADOW = 0, 1, 2, 3, 4, 5
# objects a cave hole may sweep away (it brings its own treasure and bats)
MOVABLE = {'coin', 'torch', 'pot', 'enemy'}
STANDING = {'player_spawn', 'pot', 'checkpoint', 'shrine', 'lever', 'exit', 'inscription', 'heart', 'firejet', 'chest', 'npc'}


class Level:
    def __init__(self, name: str, height: int = 15, ceiling: bool = True):
        self.name = name
        self.h = height
        self.ceiling = ceiling
        self.cols: list[tuple[int | None, bool]] = []  # (ground_row, spikes)
        self.solid: dict[tuple[int, int], int] = {}
        self.carved: set[tuple[int, int]] = set()
        self.objects: list[dict] = []
        self.flying: set[int] = set()
        # spike pits keep their old floor (row 14) even in deep maps; deeper rows are solid earth
        self.pit_floor = min(14, height - 1)
        # columns where nothing may be placed on the surface (holes into caves)
        self.noplace: set[int] = set()

    # ------------------------------------------------------------------ terrain
    @property
    def x(self) -> int:
        return len(self.cols)

    def run(self, w: int, row: int | None, spikes: bool = True) -> int:
        """Ground at `row` for `w` columns. row=None: pit (spikes=True: spike floor, False: bottomless)."""
        start = self.x
        for _ in range(w):
            self.cols.append((row, spikes))
        return start

    def wall(self, w: int = 2) -> int:
        return self.run(w, 0 if not self.ceiling else 2)

    def on(self, x: int) -> int:
        row = self.cols[x][0]
        if row is None:
            raise ValueError(f'{self.name}: no ground at x={x}')
        return row

    def platform(self, x: int, row: int, w: int, mat: int = FILL) -> None:
        for i in range(w):
            self.solid[(x + i, row)] = mat

    def block(self, x: int, row: int, w: int, h: int, mat: int = FILL) -> None:
        for i in range(w):
            for j in range(h):
                self.solid[(x + i, row + j)] = mat

    def crack(self, x: int, row: int, w: int = 1, h: int = 1) -> None:
        self.block(x, row, w, h, CRACK)

    def carve(self, x: int, row: int, w: int, h: int) -> None:
        for i in range(w):
            for j in range(h):
                self.carved.add((x + i, row + j))

    # ------------------------------------------------------------------ objects
    def obj(self, kind: str, x: int, row: int | None = None, w: int = 0, h: int = 0, **props) -> None:
        if row is None:
            row = self.on(x)
        if kind == 'star':  # old secret reward: now a secret chest
            kind = 'chest'
            props['secret'] = 1
        o = {'type': kind, 'tx': x, 'row': row, 'w': w, 'h': h, 'props': props}
        self.objects.append(o)

    def enemy(self, kind: str, x: int, row: int | None = None) -> None:
        self.obj('enemy', x, row, enemy=kind)

    def flyer(self, x: int, row: int, kind: str = 'carrion_swarm') -> None:
        self.obj('enemy', x, row, enemy=kind, _fly=1)

    def coins(self, xs, row: int | None = None) -> None:
        for x in xs:
            self.obj('coin', x, (self.on(x) - 1) if row is None else row)

    def arc(self, x0: int, w: int, row: int) -> None:
        """Coins in an arch over a gap (row = the highest point)."""
        for i in range(w):
            mid = (w - 1) / 2
            self.obj('coin', x0 + i, row + round(abs(i - mid) * 0.7))

    def npc(self, x: int, talk: str, row: int | None = None) -> None:
        """Sefa, the Lantern Keeper: tells the story (src/data/story.json `talk` id)."""
        self.obj('npc', x, row, talk=talk)

    def say(self, x: int, text: str, row: int | None = None) -> None:
        self.obj('inscription', x, row, text=text)

    # ------------------------------------------------------------------ treasure + secrets
    def chest(self, x: int, row: int | None = None, secret: bool = False) -> None:
        if secret:
            self.obj('chest', x, row, secret=1)
        else:
            self.obj('chest', x, row)

    def fakewall(self, x: int, row: int, w: int, h: int) -> None:
        """Looks like solid stone, but Rakan walks straight through (it fades as he does)."""
        self.carve(x, row, w, h)
        self.obj('fakewall', x, row, w=w, h=h)

    def secret_block(self, x: int, ground_row: int, w: int = 5) -> None:
        """A floating stone room whose floor is 4 tiles above the ground (double jump or a ledge grab),
        entered through a fake wall on its left; a landing ledge sits in front. Holds a secret chest."""
        floor = ground_row - 4
        roof = floor - 4  # 3 rows inside: Rakan is ~40 px tall
        self.block(x, roof, w, 5)
        self.carve(x + 1, roof + 1, w - 2, 3)
        self.fakewall(x, roof + 1, 1, 3)
        self.platform(x - 2, floor, 2)
        self.obj('secret', x + 1, roof + 1, w=w - 2, h=3)
        self.chest(x + w - 2, floor, secret=True)

    def _free(self, c: int, r0: int, r1: int) -> bool:
        return all((c, r) not in self.solid for r in range(r0, r1 + 1))

    def auto_secret_block(self, w: int = 5) -> None:
        """Places a secret_block over a long flat stretch, away from the other secret."""
        others = [o['tx'] for o in self.objects if o['type'] == 'secret']
        best = None
        for x in range(12, self.x - w - 10):
            span = range(x - 3, x + w + 1)
            rows = {self.cols[c][0] for c in span}
            if len(rows) != 1:
                continue
            g = rows.pop()
            if g is None or g < 10:
                continue
            roof = g - 8
            if any(not self._free(c, roof - 1, g - 1) for c in span):
                continue
            if any(o['tx'] in span and o['w'] == 0 and o['row'] < g and o['type'] not in ('coin',) for o in self.objects):
                continue
            if any(abs(x - t) < 14 for t in others) or any(c in self.noplace for c in span):
                continue
            if any(o['type'] == 'arena' and o['tx'] - 4 <= x + w and x - 3 <= o['tx'] + o['w'] + 2 for o in self.objects):
                continue
            score = abs(x - self.x * 0.55)
            if best is None or score < best[0]:
                best = (score, x, g)
        if best is None:
            raise SystemExit(f'{self.name}: no room for a secret block')
        _, x, g = best
        # coins inside the room area would be buried: drop them
        self.objects = [o for o in self.objects if not (o['type'] == 'coin' and x - 2 <= o['tx'] < x + w and g - 8 <= o['row'] <= g - 4)]
        self.secret_block(x, g, w)

    def auto_chests(self, n: int = 3) -> None:
        """Treasure chests spread through the level, on flat ground, clear of other objects."""
        used = {o['tx'] for o in self.objects if o['w'] == 0}
        for f in [0.18, 0.42, 0.66, 0.88][:n]:
            want = int(self.x * f)
            for d in range(0, 40):
                placed = False
                for c in (want + d, want - d):
                    if not (3 <= c < self.x - 3):
                        continue
                    g = self.cols[c][0]
                    if g is None or any(self.cols[k][0] != g for k in (c - 1, c + 1)):
                        continue
                    if any(k in used or k in self.noplace for k in range(c - 1, c + 2)) or not self._free(c, g - 2, g - 1):
                        continue
                    self.chest(c)
                    used.add(c)
                    placed = True
                    break
                if placed:
                    break

    def extras(self, animals: int = 0) -> None:
        """World 1 rule: several chests, and a second secret (a fake-wall room) if the level has one.
        Deep maps also get caves under the ground and treasure routes up high, and the surface gets
        `animals` jackals / cobras."""
        if sum(1 for o in self.objects if o['type'] == 'secret') < 2:
            self.auto_secret_block()
        if self.h >= 20:
            for f in (0.3, 0.72):
                self.auto_underground(f) or self.auto_underground(f, 14)
            for f in (0.5, 0.85):
                self.auto_highroute(f)
        self.auto_chests(3 if self.x < 100 else 4)
        if animals:
            self.auto_animals(animals)

    # ------------------------------------------------------------------ exploration
    def _span_clear(self, x0: int, x1: int, rows: range) -> bool:
        """No objects (but coins) over columns x0..x1, and no hand-placed solids / carving in `rows`."""
        for o in self.objects:
            if o['type'] == 'coin':
                continue
            ox0, ox1 = o['tx'], o['tx'] + max(1, o['w']) - 1
            if ox1 >= x0 and ox0 <= x1:
                return False
        for c in range(x0, x1 + 1):
            if c in self.noplace:
                return False
            for r in rows:
                if (c, r) in self.solid or (c, r) in self.carved:
                    return False
        return True

    def _keep(self, x: int, row: int, w: int) -> None:
        """A platform inside a carved area (carving would erase it)."""
        for i in range(w):
            self.carved.discard((x + i, row))
        self.platform(x, row, w)

    def auto_underground(self, at: float, length: int = 20) -> bool:
        """A cave under the ground: a hole drops Rakan into a tunnel with a chest, coins and bats;
        staggered ledges at the far end climb back out; a cracked wall at the near end hides a niche
        with a second chest. The surface above may rise and fall: the tunnel runs 4 rows below its
        lowest point."""
        best = None
        for x in range(16, self.x - length - 12):
            x0, x1 = x - 6, x + length + 1
            grounds = [self.cols[c][0] for c in range(x0, x1 + 1)]
            if any(gr is None for gr in grounds):
                continue
            top = max(grounds) + 4  # tunnel ceiling row + 1 (first open row)
            floor = top + 4
            if floor > self.h - 2:
                continue
            ex = x + length - 4
            g_in = self.cols[x][0]
            g_out = self.cols[ex][0]
            if any(self.cols[c][0] != g_in for c in (x - 1, x, x + 1, x + 2)):
                continue
            if any(self.cols[c][0] != g_out for c in range(ex - 1, ex + 5)):
                continue
            ok = True
            hole = range(x - 1, x + 3)
            out = range(ex - 1, ex + 5)
            for o in self.objects:
                if o['type'] in MOVABLE:
                    continue
                ox0, ox1 = o['tx'], o['tx'] + max(1, o['w']) - 1
                if o['w']:
                    # an area (secret room, trap, gate...) blocks if it reaches underground or sits over a hole
                    deep = o['row'] + o['h'] > top - 2
                    over = any(ox0 <= c <= ox1 for c in list(hole) + list(out))
                    if ox1 >= x0 and ox0 <= x1 and (deep or over):
                        ok = False
                        break
                elif o['tx'] in hole or o['tx'] in out or (x0 <= o['tx'] <= x1 and o['row'] >= top - 1):
                    ok = False
                    break
            if not ok:
                continue
            if any(c in self.noplace for c in range(x0, x1 + 1)):
                continue
            if any((c, r) in self.solid or (c, r) in self.carved for c in range(x0, x1 + 1) for r in range(top - 1, floor + 1)):
                continue
            score = abs(x - self.x * at)
            if best is None or score < best[0]:
                best = (score, x, top, floor, g_in, g_out)
        if best is None:
            return False
        _, x, top, floor, g_in, g_out = best
        ex = x + length - 4
        # coins, pots and foes standing where the holes open are cleared away (the cave has its own)
        self.objects = [o for o in self.objects if not (o['type'] in MOVABLE and o['w'] == 0 and (x - 1 <= o['tx'] <= x + 2 or ex - 1 <= o['tx'] <= ex + 4))]
        self.carve(x, g_in, 2, top - g_in)  # the hole down
        self.carve(x, top, length, 4)  # the tunnel (4 tiles high)
        self.carve(ex, g_out, 4, top - g_out)  # the way out
        # ledges every 3 rows, alternating sides, up to the surface
        r, side = floor - 3, 0
        while r > g_out + 1:
            self._keep(ex + (2 if side else 0), r, 2)
            r -= 3
            side ^= 1
        # hidden niche behind cracked stone
        self.carve(x - 5, top + 1, 4, 3)
        self.crack(x - 1, top + 1, 1, 3)
        self.chest(x - 3, floor)
        for c in (x - 4, x - 2):
            self.obj('coin', c, floor - 1)
        # the tunnel's treasure and its guardians
        mid = x + length // 2
        self.chest(mid, floor)
        for c in range(x + 4, x + length - 6, 2):
            if c != mid:
                self.obj('coin', c, floor - 1)
        self.flyer(x + 6, top + 1, 'tomb_bat')
        self.flyer(x + length - 8, top + 1, 'tomb_bat')
        y0 = min(g_in, g_out)
        self.obj('cavebg', x - 5, y0, w=length + 5, h=floor - y0)
        self.noplace.update(range(x - 6, x + length + 2))
        return True

    def auto_highroute(self, at: float) -> bool:
        """Floating steps up to a treasure ledge high above the path."""
        best = None
        for x in range(12, self.x - 16):
            span = range(x, x + 12)
            rows = {self.cols[c][0] for c in span}
            if len(rows) != 1:
                continue
            g = rows.pop()
            if g is None or g < 11:
                continue
            top = g - 6
            if top < 5 or any(not self._free(c, top - 3, g - 1) for c in span):
                continue
            if any(o['tx'] in span and o['row'] < g - 1 for o in self.objects):
                continue
            if any(c in self.noplace for c in span):
                continue
            score = abs(x - self.x * at)
            if best is None or score < best[0]:
                best = (score, x, g)
        if best is None:
            return False
        _, x, g = best
        self.platform(x + 1, g - 3, 3)
        self.platform(x + 5, g - 6, 5)
        self.chest(x + 8, g - 6)
        for c in (x + 5, x + 6):
            self.obj('coin', c, g - 7)
        self.arc(x + 2, 3, g - 5)
        self.noplace.update(range(x + 1, x + 10))
        return True

    def auto_animals(self, n: int) -> None:
        """Jackals and cobras on open ground, away from the start and from other foes."""
        foes = [o['tx'] for o in self.objects if o['type'] == 'enemy']
        placed = 0
        kinds = ['desert_jackal', 'sand_cobra']
        for f in (0.22, 0.47, 0.63, 0.81, 0.36, 0.9)[: n * 2]:
            if placed >= n:
                break
            want = int(self.x * f)
            for d in range(0, 20):
                c = want + (d if d % 2 else -d)
                if not (12 <= c < self.x - 8) or c in self.noplace:
                    continue
                g = self.cols[c][0]
                if g is None or any(self.cols[k][0] != g for k in range(c - 2, c + 3)):
                    continue
                if any(abs(c - t) < 7 for t in foes) or not self._free(c, g - 2, g - 1):
                    continue
                if any(o['tx'] == c and o['w'] == 0 for o in self.objects):
                    continue
                self.enemy(kinds[placed % 2], c)
                foes.append(c)
                placed += 1
                break

    # ------------------------------------------------------------------ traps (hurt enemies too)
    def stone(self, x: int, row: int) -> None:
        """A stone hanging in tile row-1 (row = the first empty row under it), on a chain from the ceiling."""
        self.obj('stone', x, row)

    def sandpit(self, w: int, row: int) -> int:
        """Quicksand `w` wide: the surface is at `row`, a solid floor 2 tiles down. Sinking hurts."""
        start = self.run(w, row + 2)
        self.obj('sandpit', start, row, w=w, h=2)
        return start

    def firejet(self, x: int, height: int = 3, period: int = 3000, offset: int = 0) -> None:
        self.obj('firejet', x, None, height=height, period=period, offset=offset)

    # ------------------------------------------------------------------ build
    def grid(self) -> list[list[int]]:
        W, H = self.x, self.h
        g = [[EMPTY] * W for _ in range(H)]
        for c, (row, spikes) in enumerate(self.cols):
            if self.ceiling:
                g[0][c] = g[1][c] = FILL
            if row is None:
                if spikes:
                    for r in range(self.pit_floor, H):
                        g[r][c] = FILL
            else:
                for r in range(row, H):
                    g[r][c] = FILL
        for (c, r), m in self.solid.items():
            if 0 <= c < W and 0 <= r < H:
                g[r][c] = m
        for (c, r) in self.carved:
            if 0 <= c < W and 0 <= r < H:
                g[r][c] = EMPTY
        for r in range(H):
            for c in range(W):
                if g[r][c] == FILL:
                    above = g[r - 1][c] if r > 0 else FILL
                    if above == EMPTY:
                        g[r][c] = TOP
                    elif r < H - 1 and g[r + 1][c] == EMPTY and r > 1:
                        g[r][c] = SHADOW
        return g

    def validate(self, g: list[list[int]]) -> list[str]:
        errs = []
        W, H = self.x, self.h
        for o in self.objects:
            if o['w']:
                continue
            x, row = o['tx'], o['row']
            if not (0 <= x < W and 0 < row <= H):
                errs.append(f"{o['type']} out of bounds at {x},{row}")
                continue
            feet = g[row - 1][x]
            if feet not in (EMPTY,):
                errs.append(f"{o['type']} buried at x={x} row={row}")
            if o['type'] in STANDING or (o['type'] == 'enemy' and not o['props'].get('_fly')):
                below = g[row][x] if row < H else EMPTY
                if below == EMPTY:
                    errs.append(f"{o['type']} floating at x={x} row={row}")
        # Walls on the walking path: anything filling the body space (2 tiles above the floor)
        # must be low enough to jump onto (top at most 3 tiles up), or have gates/cracks to remove.
        gate_cols = {o['tx'] for o in self.objects if o['type'] == 'gate'}
        for c in range(1, W - 1):
            f = self.cols[c][0]
            if f is None or c in gate_cols:
                continue
            if any(g[r][c] not in (EMPTY, CRACK) for r in (f - 1, f - 2) if r >= 0):
                top = f - 1
                while top - 1 >= 0 and g[top - 1][c] not in (EMPTY,):
                    top -= 1
                if f - top > 3 and not any(g[r][c] == CRACK for r in range(top, f)):
                    errs.append(f'wall too tall to jump at x={c} ({f - top} tiles)')
        # Ground steps up more than 3 tiles with no ledge nearby to climb
        for c in range(1, W):
            a, b = self.cols[c - 1][0], self.cols[c][0]
            if a is not None and b is not None and b > 2 and a - b > 3:
                helped = any((c - 3 <= x <= c) and (b < r < a) for (x, r) in self.solid)
                if not helped:
                    errs.append(f'step up of {a - b} tiles at x={c}')
        if not any(o['type'] == 'player_spawn' for o in self.objects):
            errs.append('no player_spawn')
        story = not (self.name == 'trial' or self.name.startswith('sands'))
        if self.name != 'trial' and not any(o['type'] == 'exit' for o in self.objects):
            errs.append('no exit')
        if story:
            secrets = [o for o in self.objects if o['type'] == 'secret']
            chests = [o for o in self.objects if o['type'] == 'chest']
            if len(secrets) != 2:
                errs.append(f'{len(secrets)} secrets (every level needs exactly 2)')
            for z in secrets:
                inside = [c for c in chests if c['props'].get('secret') and z['tx'] <= c['tx'] < z['tx'] + z['w'] and z['row'] < c['row'] <= z['row'] + z['h']]
                if not inside:
                    errs.append(f"secret at x={z['tx']} has no secret chest inside")
            if sum(1 for c in chests if not c['props'].get('secret')) < 3:
                errs.append('fewer than 3 chests')
            if not any(o['type'] == 'checkpoint' for o in self.objects):
                errs.append('no checkpoint')
        return errs

    def _raise_low_rooms(self, g) -> None:
        """Secret rooms drawn 2 tiles high get a third row (Rakan is ~40 px tall) wherever the stone
        above is at least 2 tiles thick, so the roof stays closed."""
        for o in self.objects:
            if o['type'] != 'secret' or o['h'] != 2:
                continue
            r = o['row'] - 1
            cols = range(o['tx'], o['tx'] + o['w'])
            if r - 1 < 0 or any(g[r][c] == 0 or g[r - 1][c] == 0 for c in cols):
                continue
            for c in cols:
                g[r][c] = 0
            o['row'] -= 1
            o['h'] = 3

    def save(self) -> None:
        # spike pits become spike objects automatically
        c = 0
        while c < self.x:
            row, spikes = self.cols[c]
            if row is None and spikes:
                s = c
                while c < self.x and self.cols[c][0] is None and self.cols[c][1]:
                    c += 1
                self.obj('spikes', s, self.pit_floor, w=c - s, h=1)
            else:
                c += 1
        g = self.grid()
        errs = self.validate(g)
        if errs:
            raise SystemExit(f'{self.name}: ' + '; '.join(errs))
        self._raise_low_rooms(g)
        W, H = self.x, self.h
        objs = []
        for i, o in enumerate(self.objects, 1):
            props = {k: v for k, v in o['props'].items() if not k.startswith('_')}
            w, h = o['w'], o['h']
            d = {'id': i, 'name': o['type'], 'type': o['type'], 'x': o['tx'] * T + (0 if w else T // 2),
                 'y': o['row'] * T, 'width': w * T, 'height': h * T, 'rotation': 0, 'visible': True}
            if not w:
                d['point'] = True
            if props:
                d['properties'] = [{'name': k, 'type': 'int' if isinstance(v, int) else 'string', 'value': v}
                                   for k, v in props.items()]
            objs.append(d)
        tmx = {
            'compressionlevel': -1, 'height': H, 'width': W, 'infinite': False, 'orientation': 'orthogonal',
            'renderorder': 'right-down', 'tiledversion': '1.10.2', 'version': '1.10', 'type': 'map',
            'tileheight': T, 'tilewidth': T, 'nextlayerid': 3, 'nextobjectid': len(objs) + 1,
            'tilesets': [{'firstgid': 1, 'name': 'tiles', 'image': '../tilesets/ashen_desert.png',
                          'imagewidth': 80, 'imageheight': 16, 'tilewidth': T, 'tileheight': T,
                          'tilecount': 5, 'columns': 5, 'margin': 0, 'spacing': 0}],
            'layers': [
                {'id': 1, 'name': 'ground', 'type': 'tilelayer', 'width': W, 'height': H, 'x': 0, 'y': 0,
                 'opacity': 1, 'visible': True, 'data': [g[r][c] for r in range(H) for c in range(W)]},
                {'id': 2, 'name': 'objects', 'type': 'objectgroup', 'draworder': 'topdown', 'x': 0, 'y': 0,
                 'opacity': 1, 'visible': True, 'objects': objs},
            ],
        }
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / f'{self.name}.json').write_text(json.dumps(tmx), encoding='utf-8')
        n = lambda t: sum(1 for o in self.objects if o['type'] == t)
        print(f"{self.name:8} {W:3}x{H} tiles  coins {n('coin'):2}  enemies {n('enemy'):2}  chests {n('chest'):2}  "
              f"secrets {n('secret')}  checkpoints {n('checkpoint')}")
