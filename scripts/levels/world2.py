"""World 2, The Valley of Fortresses (room-chunk builds, same builder as World 1).
Run: python scripts/levels/world2.py [name ...]   (no names = all)

Identity: an oasis valley under a night sky, mudbrick fortresses on the hills. Open air (Route.sky), grass roads,
irrigation trenches with stakes, ramparts you climb and cross, wall archers and oil pourers on the walls,
and the cisterns (the dark annex stories) underneath. Only 2-10 is inside the citadel.

  2-1  The Palm Road      night approach; teaches every new enemy, one at a time
Every level: 2 secrets (one cracked wall, one false wall), 8-14 chests, a checkpoint every ~50 s, a pacing script.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rooms import B_CRYPT, B_HALL, BRICK, EMPTY, ONEWAY, ROCK, CRACK, Map, Route  # noqa: E402
from world1_v2 import finish, spawn  # noqa: E402

RAIDER, SPEAR, WARCH, POUR, BRUTE, HOUND = 'pact_raider', 'spear_guard', 'wall_archer', 'oil_pourer', 'siege_brute', 'ember_hound'
VALLEY_FOES = [RAIDER, SPEAR, HOUND, WARCH, RAIDER]


class ValleyRoute(Route):
    """World 2 chunks on top of the shared ones."""

    sky = True

    def road(self, w: int, h: int = 9, label: str = 'road') -> int:
        """An open grass road: a few low mounds to hop, wooden carts (one-way planks) to climb onto."""
        x0 = self.corridor(w, h, B_HALL, label=label, torches=False)
        m, f = self.m, self.f
        for off in range(7, w - 6, 11):
            m.put(x0 + off, f - 1, 3, 1, ROCK)
            m.put(x0 + off + 1, f - 2, 1, 1, ROCK)
        return x0

    def rampart(self, w: int = 36, label: str = 'rampart') -> int:
        """A fortress wall across the road: climb the stair on the left, cross the wall walk (a cover block
        in the middle), step down on the right. A scaffold above the far stair holds a second perch."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - 9, w, 9, B_HALL)
        for k in range(1, 5):  # the stair up
            m.put(x0 + 2 + 2 * (k - 1), f - k, 2, k, BRICK)
        wall = w - 20
        m.put(x0 + 10, f - 4, wall, 4, BRICK)  # the wall: a thick block, walk on its top
        for k in range(1, 4):  # the stair down
            m.put(x0 + 10 + wall + 2 * (k - 1), f - 4 + k, 2, 4 - k, BRICK)
        m.put(x0 + 10 + wall // 2, f - 6, 2, 2, BRICK)  # a cover block on the wall walk
        m.ledge(x0 + 10 + wall - 6, f - 8, 6, ONEWAY)  # a scaffold above the far end
        for tx in (x0 + 11, x0 + 10 + wall - 2):
            m.lamp(tx, f - 3)
        self._mark(label, w)
        self.x += w
        return x0

    def trench(self, w: int, gaps, label: str = 'trench') -> int:
        """A grass road crossed by stake trenches (a gap with sharpened stakes at the bottom)."""
        return self.pit_run(w, gaps, 9, label)

    # ---- stage 2 chunks
    def camp(self, w: int = 64, waves: int = 4, label: str = 'camp') -> int:
        """The siege camp: three tents in the middle, a plank above each flank, gates that close at both ends while
        the raiders come in waves from the dark (the 'defend' zone, 'raidspawn' points and the 'camp' gates)."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - 9, w, 9, B_HALL)
        m.ledge(x0 + 10, f - 4, 7, ONEWAY)
        m.ledge(x0 + w - 17, f - 4, 7, ONEWAY)
        m.ledge(x0 + w // 2 - 4, f - 7, 8, ONEWAY)
        m.ledge(x0 + 21, f - 4, 5, ONEWAY)
        m.ledge(x0 + w - 26, f - 4, 5, ONEWAY)
        for dx in (-13, 0, 13):
            m.obj('tent', x0 + w // 2 + dx, f)
        m.obj('defend', x0 + 5, f - 9, w=w - 10, h=9, waves=waves)
        m.obj('raidspawn', x0 + 4, f)
        m.obj('raidspawn', x0 + w - 5, f)
        m.gate(x0 + 2, f - 9, 9, 'camp')
        m.gate(x0 + w - 3, f - 9, 9, 'camp')
        self._mark(label, w)
        self.x += w
        return x0

    def crossfire(self, w: int = 70, label: str = 'crossfire') -> int:
        """A gallery road: scaffolds at both ends and a balcony in the middle hold archers; cover pillars on the
        road. Arrows can be deflected back at the walls."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - 9, w, 9, B_HALL)
        for sx, step in ((x0 + 2, x0 + 11), (x0 + w - 10, x0 + w - 14)):
            m.ledge(sx, f - 5, 8, ONEWAY)
            m.ledge(step, f - 3, 3, ONEWAY)
        m.ledge(x0 + w // 2 - 5, f - 7, 10, ONEWAY)
        for dx in (w // 4, w // 2 - 1, 3 * w // 4 - 2):
            m.put(x0 + dx, f - 3, 2, 3, BRICK)  # cover
        self._mark(label, w)
        self.x += w
        return x0

    def channel(self, w: int, gaps, h: int = 9, label: str = 'channel') -> int:
        """An enclosed hall crossed by shallow water channels (decor water, wade through; no spikes)."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - h, w, h, B_CRYPT)
        for off, gw in gaps:
            gx = x0 + off
            m.carve(gx, f, gw, 2, B_CRYPT)
            for c in range(gx - 1, gx + gw + 1):
                m.line(c, f + 2, BRICK)
            m.obj('water', gx, f, w=gw, h=2)
            m.arc(gx - 1, gw + 2, f - 4)
        for tx in range(x0 + 4, x0 + w - 2, 12):
            m.torch(tx, f - h + 3)
        self._mark(label, w)
        self.x += w
        return x0

    def ramroad(self, w: int = 140, label: str = 'ram road') -> int:
        """A long flat road with a battlement walk above it (one-way planks, stepped up every 26 columns)
        for the archers and oil pourers that burn the ram."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - 9, w, 9, B_HALL)
        for sx in range(x0 + 6, x0 + w - 12, 26):
            m.ledge(sx, f - 3, 3, ONEWAY)
        for sx in range(x0 + 8, x0 + w - 12, 22):
            m.ledge(sx, f - 6, 14, ONEWAY)
        self._mark(label, w)
        self.x += w
        return x0

    def lamp_road(self, w: int, label: str = 'lit road') -> int:
        """A road lined with lamp posts (lamplight shows Rakan to the guards). Stepped planks lead up to a plank run
        high above the road, out of the guards' sight, that bypasses the lit stretch."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - 9, w, 9, B_HALL)
        m.ledge(x0 + 1, f - 3, 3, ONEWAY)
        m.ledge(x0 + 5, f - 6, 3, ONEWAY)
        m.ledge(x0 + 9, f - 8, w - 18, ONEWAY)
        m.ledge(x0 + w - 8, f - 6, 3, ONEWAY)
        m.ledge(x0 + w - 4, f - 3, 3, ONEWAY)
        for px in range(x0 + 14, x0 + w - 10, 15):
            m.put(px, f - 3, 1, 3, BRICK)
            m.lamp(px, f - 3)
        self._mark(label, w)
        self.x += w
        return x0


class ValleyMap(Map):
    def lamp(self, x: int, row: int) -> None:
        """A wall torch that stays even under the open sky."""
        self.obj('torch', x, row, _keep=1)

    def finish_sky(self, floors) -> None:
        """Wall torches floating in open air go; the road becomes grass (rock with a green crust)."""
        self.objects = [o for o in self.objects if not (o['type'] == 'torch' and not o['props'].get('_keep') and self.back[o['row']][o['tx']] == 0)]
        for fr in floors:
            for c in range(self.w):
                if self.g[fr][c] == BRICK and self.g[fr - 1][c] == EMPTY and self.back[fr - 1][c] == 0:
                    self.g[fr][c] = ROCK


def begin(name, w, h, floors, f, seed, foes=None):
    m = ValleyMap(name, w, h, seed=seed)
    m.foes = foes or VALLEY_FOES
    m.guard_kind = SPEAR
    m.fly_kind = None
    return m, ValleyRoute(m, 2, f)


# ============================================================================ 2-1
def valley1() -> Map:
    """2-1 The Palm Road.
    Pacing: intro (Sefa at the gate, the valley) -> teach: the Pact Raider (one, then two; it hops back from
    a swing, counter it) -> stake trench -> teach: the Ember Hound pack (fight with a wall at your back) ->
    rest: shrine -> teach: Wall Archers on the first rampart (cover, deflect the arrows), an Oil Pourer on the
    wall walk (the glow marks where it lands) -> test: Spear Guards in the camp (parry, go round, jump) ->
    rest -> twist: down the cistern hatch -> set piece: the cistern crawl (a pourer above, guards below) ->
    climb out -> second rampart -> final: a Siege Brute (let it charge, step aside; its charge shatters
    cracked stone) -> rest -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('valley1', 600, 56, F, S, 61)
    x = r.road(22)
    spawn(m, x + 3, S)
    m.obj('npc', x + 11, S, talk='valley1_arrival')
    m.say(r._stand(x + 17, S), S, 'The valley road. Fortresses on every hill, and every gate shut.')
    r.loot(x, 22, S, 1)
    # --- the camp road: the Pact Raider
    x = r.stalls(46, label='camp road')
    m.enemy(RAIDER, r._stand(x + 14, S), S)
    m.say(r._stand(x + 5, S), S, 'Pact Raiders are quick. When one hops back from your blade, strike as it lands.')
    m.enemy(RAIDER, r._stand(x + 32, S), S)
    m.pot(x + 9, S)
    m.chest(x + 23, S)
    m.coins([x + 12, x + 13, x + 14], S, 3)
    x = r.trench(40, [(8, 5), (20, 6), (32, 4)], label='stake trench')
    m.enemy(RAIDER, r._stand(x + 14, S), S)
    m.say(r._stand(x + 2, S), S, 'The besiegers dug these and the pact kept them. Jump the stakes.')
    # --- hounds
    x = r.road(42, label='hound road')
    m.say(r._stand(x + 3, S), S, 'Ember Hounds run in packs. Put a wall at your back and cut them down one at a time.')
    r.pack(x, 42, S, [HOUND], 3)
    m.chest(x + 36, S)
    x = r.shrine(14)
    # --- the first rampart: archers and the oil pourer
    x = r.rampart(38, label='first rampart')
    m.say(r._stand(x + 1, S), S, 'Wall Archers shoot in threes. Duck behind the block, or swing and send the arrows home. {parry}')
    m.enemy(WARCH, r._stand(x + 10 + 18 - 3, S - 4), S - 4)
    m.enemy(POUR, r._stand(x + 10 + 18 - 8, S - 4), S - 4)
    m.chest(x + 10 + 18 - 3, S - 8)
    m.coins([x + 14, x + 15, x + 16], S - 4, 1)
    x = r.road(30, label='camp')
    m.pot(x + 8, S)
    m.enemy(RAIDER, r._stand(x + 14, S), S)
    m.enemy(WARCH, r._stand(x + 24, S), S)
    # --- spear guards
    x = r.arena(40, 9, 'spear yard')
    m.say(r._stand(x + 3, S), S, 'Spear Guards thrust long and turn a frontal blow. Parry the thrust, or leap and strike from above. {parry}')
    r.pack(x, 40, S, [SPEAR, RAIDER, SPEAR], 3)
    r.loot(x, 40, S, 2)
    m.chest(x + 34, S)
    x = r.shrine(14)
    # --- the cistern hatch
    x = r.shaft_down(12, 15)
    m.say(r._stand(x + 1, S), S, 'A hatch under the wall: the cisterns that water the fortress.')
    r.sky = False  # the cistern is a real underground hall
    x = r.trap_corridor(40, 9, label='cistern')
    m.ledge(x + 14, C - 4, 6, ONEWAY)
    m.enemy(POUR, x + 16, C - 4)
    m.say(r._stand(x + 3, C), C, 'Oil pours from the grates above. Wait for the glow, then run.')
    r.pack(x, 40, C, [SPEAR, RAIDER], 2)
    m.chest(x + 30, C)
    x = r.corridor(10, 9, torches=True)
    x = r.shrine(14)
    x = r.climb(12, 13, 'ladder')
    r.sky = True
    # --- the second rampart and the Siege Brute
    x = r.rampart(36, label='second rampart')
    m.enemy(WARCH, r._stand(x + 10 + 16 - 3, S - 4), S - 4)
    m.enemy(HOUND, r._stand(x + 4, S), S)
    m.enemy(HOUND, r._stand(x + 8, S), S)
    m.coins([x + 15, x + 16], S - 4, 1)
    x = r.road(16, label='approach')
    r.loot(x, 16, S, 1)
    x = r.arena(46, 9, 'brute yard')
    m.say(r._stand(x + 3, S), S, 'Siege Brutes charge in a line. Step aside as it comes. Its charge shatters cracked stone: stand behind the little hut.')
    m.enemy(BRUTE, r._stand(x + 26, S), S)
    m.enemy(RAIDER, r._stand(x + 14, S), S)
    # a little hut: its left wall is cracked stone, the brute's charge opens it (a chest inside)
    m.put(x + 39, S - 4, 5, 1, BRICK)
    m.put(x + 39, S - 3, 1, 3, CRACK)
    m.put(x + 43, S - 3, 1, 3, BRICK)
    m.chest(x + 41, S)
    m.chest(x + 6, S)
    x = r.shrine(14)
    x = r.exit_hall(18)
    m.say(r._stand(x + 3, S), S, 'Nizar is in these walls somewhere. Hold on, boy.')
    m.finish_sky(F)
    return finish(m, r, F, 9, 4, [(1, 'crack'), (2, 'fake')])


# ============================================================================ 2-2
def valley2() -> Map:
    """2-2 The Siege Camp.
    Pacing: intro (the camp's ruin) -> teach: raiders in the stalls -> stake trench -> spear guards on the burnt
    road -> rest: shrine -> SET PIECE: defend the camp (4 waves of raiders who burn the tents first; the gates
    close until the last wave falls) -> rest -> rampart (archers) -> overrun yard -> twist: down the cistern
    hatch (water channels) -> climb out -> last yard -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('valley2', 600, 56, F, S, 72)
    x = r.road(20)
    spawn(m, x + 3, S)
    m.say(r._stand(x + 9, S), S, 'The besiegers made camp here. The pact came for them in the night.')
    r.loot(x, 20, S, 1)
    x = r.stalls(44, label='abandoned stalls')
    m.enemy(RAIDER, r._stand(x + 12, S), S)
    m.enemy(RAIDER, r._stand(x + 24, S), S)
    m.enemy(HOUND, r._stand(x + 35, S), S)
    m.pot(x + 9, S)
    m.chest(x + 20, S)
    x = r.trench(36, [(7, 5), (19, 6), (29, 4)], label='stake trench')
    m.enemy(RAIDER, r._stand(x + 14, S), S)
    x = r.road(34, label='burnt road')
    m.enemy(SPEAR, r._stand(x + 12, S), S)
    m.enemy(SPEAR, r._stand(x + 24, S), S)
    r.loot(x, 34, S, 2)
    m.chest(x + 30, S)
    x = r.shrine(14)
    x = r.corridor(10, 9, B_HALL, label='gate lane', torches=False)
    m.say(r._stand(x + 3, S), S, 'The last camp still stands. Raiders will burn the tents first: hold them back, and the camp holds.')
    x = r.camp(64, 4)
    m.chest(x + 32, S - 7)
    x = r.shrine(14)
    x = r.rampart(36, label='the rampart')
    m.enemy(WARCH, r._stand(x + 10 + 16 - 3, S - 4), S - 4)
    m.enemy(HOUND, r._stand(x + 4, S), S)
    m.chest(x + 10 + 16 - 3, S - 8)
    x = r.road(24, label='overrun road')
    r.loot(x, 24, S, 1)
    x = r.arena(40, 9, 'overrun yard')
    r.pack(x, 40, S, [SPEAR, RAIDER, HOUND, RAIDER], 4)
    m.chest(x + 36, S)
    x = r.shrine(14)
    x = r.shaft_down(12, 15)
    m.say(r._stand(x + 1, S), S, 'The cistern hatch. Cold water runs under the camp.')
    r.sky = False
    x = r.channel(46, [(9, 4), (24, 5), (36, 4)], label='water channels')
    m.ledge(x + 14, C - 4, 6, ONEWAY)
    m.enemy(POUR, x + 16, C - 4)
    r.pack(x, 46, C, [RAIDER, SPEAR], 2)
    m.chest(x + 42, C)
    x = r.corridor(10, 9)
    x = r.shrine(14)
    x = r.climb(12, 13, 'ladder')
    r.sky = True
    x = r.road(24, label='the last road')
    m.enemy(WARCH, r._stand(x + 18, S), S)
    x = r.arena(40, 9, 'last yard')
    r.pack(x, 40, S, [SPEAR, HOUND, RAIDER], 3)
    x = r.exit_hall(18)
    m.say(r._stand(x + 3, S), S, 'The fort ahead has not burned. Its archers are waiting.')
    m.finish_sky(F)
    return finish(m, r, F, 9, 4, [(1, 'crack'), (2, 'fake')])


# ============================================================================ 2-3
def valley3() -> Map:
    """2-3 The First Fort.
    Pacing: intro (Sefa: use cover, deflect) -> camp road -> FIRST crossfire gallery (archers on three planks,
    cover pillars, deflect the arrows) -> rest -> rampart with a pourer -> SECOND crossfire (guards below,
    a pourer on the balcony) -> rest -> down the hatch: fort cellar -> climb -> tower stairs -> yard with a
    Siege Brute -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('valley3', 600, 56, F, S, 73)
    x = r.road(22)
    spawn(m, x + 3, S)
    m.obj('npc', x + 11, S, talk='valley3_fort')
    r.loot(x, 22, S, 1)
    x = r.stalls(40, label='fort road')
    m.enemy(RAIDER, r._stand(x + 12, S), S)
    m.enemy(SPEAR, r._stand(x + 26, S), S)
    m.pot(x + 8, S)
    m.chest(x + 33, S)
    x = r.crossfire(72, label='first crossfire')
    m.say(r._stand(x + 3, S), S, 'Duck behind the pillars. Time a swing and the arrow flies back to the wall. {parry}')
    m.enemy(WARCH, x + 5, S - 5)
    m.enemy(WARCH, x + 72 - 7, S - 5)
    m.enemy(WARCH, x + 36, S - 7)
    m.chest(x + 38, S - 7)
    m.coins([x + 20, x + 21, x + 36, x + 37], S, 2)
    x = r.shrine(14)
    x = r.rampart(38, label='the long rampart')
    m.enemy(WARCH, r._stand(x + 10 + 18 - 3, S - 4), S - 4)
    m.enemy(POUR, r._stand(x + 10 + 18 - 9, S - 4), S - 4)
    m.chest(x + 10 + 18 - 3, S - 8)
    x = r.road(26, label='inner court')
    m.enemy(HOUND, r._stand(x + 10, S), S)
    m.enemy(HOUND, r._stand(x + 15, S), S)
    r.loot(x, 26, S, 2)
    x = r.crossfire(64, label='second crossfire')
    m.enemy(WARCH, x + 5, S - 5)
    m.enemy(WARCH, x + 64 - 7, S - 5)
    m.enemy(POUR, x + 32, S - 7)
    r.pack(x, 64, S, [SPEAR, RAIDER], 2)
    m.chest(x + 44, S)
    x = r.shrine(14)
    x = r.shaft_down(12, 15)
    m.say(r._stand(x + 1, S), S, 'The fort cellar. Its grates look over the courtyard.')
    r.sky = False
    x = r.trap_corridor(40, 9, label='cellar')
    m.ledge(x + 12, C - 4, 6, ONEWAY)
    m.enemy(WARCH, x + 14, C - 4)
    r.pack(x, 40, C, [SPEAR, RAIDER, HOUND], 3)
    m.chest(x + 34, C)
    x = r.corridor(10, 9)
    x = r.shrine(14)
    x = r.climb(12, 13, 'tower stair')
    r.sky = True
    x = r.road(20, label='tower road')
    m.enemy(WARCH, r._stand(x + 14, S), S)
    x = r.arena(46, 9, 'brute yard')
    m.enemy(BRUTE, r._stand(x + 28, S), S)
    m.enemy(RAIDER, r._stand(x + 12, S), S)
    m.put(x + 39, S - 4, 5, 1, BRICK)
    m.put(x + 39, S - 3, 1, 3, CRACK)
    m.put(x + 43, S - 3, 1, 3, BRICK)
    m.chest(x + 41, S)
    x = r.shrine(14)
    x = r.exit_hall(18)
    m.say(r._stand(x + 3, S), S, 'Past the fort stands the tower. Climb it.')
    m.finish_sky(F)
    return finish(m, r, F, 9, 4, [(1, 'crack'), (2, 'fake')])


# ============================================================================ 2-4
def valley4() -> Map:
    """2-4 The Cisterns.
    Underground and dark (the night veil is heavy; torches are the only light). Pacing: hatch hall -> shallow
    water channels (raiders) -> balcony hall (guards) -> rest -> deeper: channels under a pourer ledge ->
    cistern hall -> rest -> the lowest level: archers' gallery, brute vault -> rest -> climb back up in two
    stages -> exit. Two secrets, one of them a false wall behind the water.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('valley4', 600, 56, F, S, 74)
    r.sky = False
    x = r.wake_room(22)
    spawn(m, x + 3, S)
    m.say(r._stand(x + 9, S), S, 'Dark below the fort. Torches show the way, and show you.')
    r.loot(x, 22, S, 1)
    x = r.channel(42, [(10, 4), (24, 5)], label='first channels')
    m.enemy(RAIDER, r._stand(x + 17, S), S)
    m.enemy(RAIDER, r._stand(x + 34, S), S)
    m.chest(x + 38, S)
    x = r.hall(32, 9)
    r.pack(x, 32, S, [SPEAR, WARCH], 2)
    m.chest(x + 27, S - 6)
    x = r.shrine(14)
    x = r.shaft_down(12, 15)
    x = r.channel(52, [(9, 4), (22, 6), (38, 4)], label='deep channels')
    m.ledge(x + 14, C - 4, 6, ONEWAY)
    m.enemy(POUR, x + 16, C - 4)
    m.ledge(x + 30, C - 4, 6, ONEWAY)
    m.enemy(WARCH, x + 32, C - 4)
    r.pack(x, 52, C, [HOUND, RAIDER], 2)
    m.chest(x + 48, C)
    x = r.trap_corridor(36, 9, label='cistern hall')
    r.pack(x, 36, C, [SPEAR, SPEAR, RAIDER], 3)
    m.chest(x + 30, C)
    x = r.shrine(14)
    x = r.shaft_down(12, 15)
    x = r.gallery(40, 9, 'archers gallery')
    m.enemy(WARCH, x + 18, D - 6)
    m.enemy(WARCH, x + 26, D - 6)
    r.pack(x, 40, D, [HOUND, SPEAR], 2)
    m.chest(x + 34, D)
    x = r.channel(46, [(10, 5), (26, 5)], label='low channels')
    r.pack(x, 46, D, [RAIDER, HOUND, SPEAR], 3)
    x = r.arena(44, 9, 'brute vault')
    m.enemy(BRUTE, r._stand(x + 26, D), D)
    m.enemy(RAIDER, r._stand(x + 12, D), D)
    m.chest(x + 38, D)
    x = r.shrine(14)
    x = r.corridor(8, 9)
    x = r.climb(12, 13, 'ladder')
    x = r.corridor(12, 9)
    r.pack(x, 12, C, [RAIDER], 1)
    x = r.climb(12, 13, 'ladder 2')
    x = r.corridor(10, 9)
    x = r.exit_hall(18)
    m.say(r._stand(x + 3, S), S, 'Daylight is far off. The tower waits above the cisterns.')
    return finish(m, r, F, 9, 5, [(1, 'crack'), (2, 'fake')])


# ============================================================================ 2-5
def valley5() -> Map:
    """2-5 The Tower Fort.
    A tall level: the road at the foot of the fort, then the tower, three floors up by ladder shafts, and the roof.
    Pacing: intro (Sefa on the Gatekeeper) -> rampart -> tower door -> floor 1 (guards) -> shrine -> floor 2
    (archers, pourer) with NIZAR'S GLIMPSE -> shrine -> floor 3 -> roof arena: THE GATEKEEPER (mini-boss, halberd and
    shield; at half health he calls two Spear Guards) -> shrine -> exit.
    """
    F = [20, 32, 44, 56]
    S, U, C, D = F
    m, r = begin('valley5', 560, 68, F, D, 75)
    x = r.road(22)
    spawn(m, x + 3, D)
    m.obj('npc', x + 11, D, talk='valley5_climb')
    r.loot(x, 22, D, 1)
    x = r.stalls(40, label='fort foot')
    m.enemy(RAIDER, r._stand(x + 12, D), D)
    m.enemy(SPEAR, r._stand(x + 26, D), D)
    m.chest(x + 33, D)
    x = r.rampart(38, label='the wall')
    m.enemy(WARCH, r._stand(x + 10 + 18 - 3, D - 4), D - 4)
    m.enemy(POUR, r._stand(x + 10 + 18 - 9, D - 4), D - 4)
    m.chest(x + 10 + 18 - 3, D - 8)
    x = r.shrine(14)
    r.sky = False
    x = r.corridor(12, 9, label='tower door')
    r.pack(x, 12, D, [SPEAR], 1)
    x = r.climb(12, 15, 'tower stair 1')
    x = r.hall(32, 9, 'floor one')
    r.pack(x, 32, C, [SPEAR, RAIDER, WARCH], 3)
    m.chest(x + 27, C - 6)
    x = r.shrine(14)
    x = r.climb(12, 15, 'tower stair 2')
    x = r.trap_corridor(46, 9, label='floor two')
    m.ledge(x + 10, U - 4, 6, ONEWAY)
    m.enemy(WARCH, x + 12, U - 4)
    m.ledge(x + 30, U - 4, 6, ONEWAY)
    m.enemy(POUR, x + 32, U - 4)
    r.pack(x, 46, U, [SPEAR, HOUND], 2)
    m.obj('glimpse', x + 44, U - 1, talk='valley5_glimpse')
    m.chest(x + 38, U)
    x = r.shrine(14)
    x = r.climb(12, 15, 'tower stair 3')
    x = r.corridor(12, 9, label='roof door')
    r.pack(x, 12, S, [RAIDER], 1)
    r.sky = True
    x = r.road(14, label='roof walk')
    m.chest(x + 6, S)
    ax = r.x
    m.gate(ax, S - 9, 9, 'arena')
    x = r.arena(52, 9, 'the Gatekeeper')
    m.gate(x + 51, S - 9, 9, 'arena')
    m.obj('arena', x, S - 9, w=52, h=9)
    m.enemy('gatekeeper', x + 38, S)
    m.chest(x + 6, S - 4)
    x = r.shrine(14)
    x = r.exit_hall(18)
    m.say(r._stand(x + 3, S), S, 'The way on lies beyond the tower. The boy is somewhere in these walls.')
    m.finish_sky([D, S])
    return finish(m, r, F, 9, 4, [(1, 'crack'), (2, 'fake')])


# ============================================================================ 2-6
def valley6() -> Map:
    """2-6 Night Raid.
    Night, heavy dark; patrols see far only where Rakan stands in lamplight or makes noise (attacking, dashing).
    The lit roads are lined with guards; a plank run high above (out of their sight) bypasses each. Pacing: intro
    -> first lit road -> stake trench in the dark (hounds) -> rest -> second lit road + rampart -> down the
    hatch: dark channels -> climb -> third lit road -> yard with a brute -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('valley6', 600, 56, F, S, 76)
    x = r.road(20)
    spawn(m, x + 3, S)
    m.say(r._stand(x + 9, S), S, 'Guards see far in lamplight and where you fight. In the dark they see little. Keep to the dark, or go over their heads.')
    r.loot(x, 20, S, 1)
    x = r.lamp_road(58, label='first lit road')
    r.pack(x, 58, S, [RAIDER, SPEAR, RAIDER], 3)
    m.chest(x + 30, S - 8)
    m.chest(x + 12, S)
    x = r.trench(40, [(8, 5), (20, 6), (32, 4)], label='dark trench')
    m.enemy(HOUND, r._stand(x + 14, S), S)
    m.enemy(HOUND, r._stand(x + 26, S), S)
    x = r.shrine(14)
    x = r.lamp_road(64, label='second lit road')
    r.pack(x, 64, S, [SPEAR, RAIDER, WARCH, SPEAR], 4)
    m.chest(x + 40, S - 8)
    x = r.rampart(38, label='torch wall')
    m.enemy(WARCH, r._stand(x + 10 + 18 - 3, S - 4), S - 4)
    m.enemy(POUR, r._stand(x + 10 + 18 - 9, S - 4), S - 4)
    m.chest(x + 10 + 18 - 3, S - 8)
    x = r.road(18, label='shadow')
    r.loot(x, 18, S, 1)
    x = r.shrine(14)
    x = r.shaft_down(12, 15)
    r.sky = False
    x = r.channel(46, [(9, 4), (24, 5), (36, 4)], label='black channels')
    r.pack(x, 46, C, [RAIDER, HOUND, SPEAR], 3)
    m.chest(x + 42, C)
    x = r.corridor(10, 9)
    x = r.shrine(14)
    x = r.climb(12, 13, 'ladder')
    r.sky = True
    x = r.lamp_road(56, label='third lit road')
    r.pack(x, 56, S, [SPEAR, RAIDER, SPEAR], 3)
    m.chest(x + 30, S - 8)
    x = r.arena(44, 9, 'yard of braziers')
    m.enemy(BRUTE, r._stand(x + 26, S), S)
    m.enemy(HOUND, r._stand(x + 12, S), S)
    m.enemy(HOUND, r._stand(x + 16, S), S)
    m.lamp(x + 6, S - 4)
    m.lamp(x + 36, S - 4)
    x = r.shrine(14)
    x = r.exit_hall(18)
    m.say(r._stand(x + 3, S), S, 'The raid is done. The great gate is near.')
    m.finish_sky(F)
    return finish(m, r, F, 9, 4, [(1, 'crack'), (2, 'fake')])


# ============================================================================ 2-7
def valley7() -> Map:
    """2-7 Rams and Ramparts.
    Dawn. Pacing: intro -> stalls (guards) -> rest -> the ram waits at the start of a long flat road: escort it
    to the gate (it advances while Rakan is beside it and nothing blocks it; wall archers and oil pourers on the
    battlement above burn it, so climb the stepped planks and silence them) -> the gate breaks -> courtyard
    arena (brute) -> rest -> cistern hatch -> climb -> rampart -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('valley7', 600, 56, F, S, 77)
    x = r.road(20)
    spawn(m, x + 3, S)
    m.say(r._stand(x + 9, S), S, 'The fort gate stands shut at the end of the road. The besiegers left a ram.')
    r.loot(x, 20, S, 1)
    x = r.stalls(40, label='broken stalls')
    m.enemy(SPEAR, r._stand(x + 14, S), S)
    m.enemy(RAIDER, r._stand(x + 28, S), S)
    m.chest(x + 33, S)
    x = r.shrine(14)
    x = r.road(16, label='the ram waits')
    ram_at = x + 8
    m.say(r._stand(x + 3, S), S, 'Stay beside the ram: it moves as you do. Clear the road before it, and silence the walls that burn it.')
    gx = r.x + 150
    m.obj('ram', ram_at, S, to=gx - 3)
    x = r.ramroad(150)
    base = [(12, SPEAR), (34, RAIDER), (50, SPEAR), (74, RAIDER), (96, SPEAR), (118, HOUND), (130, RAIDER)]
    for off, k in base:
        m.enemy(k, r._stand(x + off, S), S)
    # battlement: pourers and archers on the planks (one pourer in range of the ram at a time)
    for off, k in ((20, POUR), (30, WARCH), (52, WARCH), (64, POUR), (82, WARCH), (96, WARCH), (108, POUR), (128, WARCH)):
        px = x + off
        m.enemy(k, px, S - 6) if m.g[S - 6][px] == ONEWAY else None
    m.chest(x + 56, S - 6)
    m.coins(range(x + 8, x + 140, 6), S, 1)
    m.gate(x + 150, S - 9, 9, 'ram')
    x = r.arena(40, 9, 'the courtyard')
    m.enemy(BRUTE, r._stand(x + 26, S), S)
    r.pack(x, 40, S, [SPEAR, RAIDER, HOUND], 3)
    m.chest(x + 34, S)
    x = r.shrine(14)
    x = r.shaft_down(12, 15)
    r.sky = False
    x = r.channel(44, [(9, 4), (22, 5), (34, 4)], label='cistern')
    m.ledge(x + 14, C - 4, 6, ONEWAY)
    m.enemy(POUR, x + 16, C - 4)
    r.pack(x, 44, C, [SPEAR, RAIDER], 2)
    m.chest(x + 40, C)
    x = r.corridor(10, 9)
    x = r.shrine(14)
    x = r.climb(12, 13, 'ladder')
    r.sky = True
    x = r.rampart(36, label='the last rampart')
    m.enemy(WARCH, r._stand(x + 10 + 16 - 3, S - 4), S - 4)
    m.enemy(POUR, r._stand(x + 10 + 16 - 9, S - 4), S - 4)
    m.chest(x + 10 + 16 - 3, S - 8)
    x = r.road(22, label='the open road')
    r.loot(x, 22, S, 1)
    x = r.exit_hall(18)
    m.say(r._stand(x + 3, S), S, 'The shrine of the oath is near. Whatever is kept there, take it.')
    m.finish_sky(F)
    return finish(m, r, F, 9, 4, [(1, 'crack'), (2, 'fake')])


ALL = {f.__name__: f for f in (valley1, valley2, valley3, valley4, valley5, valley6, valley7)}

if __name__ == '__main__':
    names = sys.argv[1:] or list(ALL)
    for n in names:
        ALL[n]().save()
