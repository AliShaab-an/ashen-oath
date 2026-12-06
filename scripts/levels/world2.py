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
from rooms import B_HALL, BRICK, EMPTY, ONEWAY, ROCK, CRACK, Map, Route  # noqa: E402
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


ALL = {f.__name__: f for f in (valley1,)}

if __name__ == '__main__':
    names = sys.argv[1:] or list(ALL)
    for n in names:
        ALL[n]().save()
