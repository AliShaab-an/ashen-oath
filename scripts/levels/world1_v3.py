"""World 1, The Years of Light (room-chunk builds on the open desert). Run: python scripts/levels/world1_v3.py [name ...]

Step 5 rebuild (docs/GAME_DESIGN.md): the first war. A desert battle: dunes, wells, camps with tents and plain banners,
the army's soldiers whispered by Shaitan (ember eyes) and desert animals. No tomb, no temple, no Ur-Saba.

  5A  camp1  1-1 The Young Warrior         camp at dawn: the shield (cutscene), move / sword / block / ladders
      march  1-2 The Road to the Wells     desert march: the first soldiers and animals
      wells  1-3 The Wells                 the duel of champions (cutscene + mini-boss), then the battle around the wells
Every level: 2 secrets (one cracked wall, one false wall), 8-14 chests, a checkpoint every ~50 s, a pacing script.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rooms import B_HALL, BRICK, ONEWAY, ROCK, Map  # noqa: E402
from world1_v2 import finish, spawn  # noqa: E402
from world2 import ValleyMap, ValleyRoute  # noqa: E402

# the whispered soldiers (recoloured in the game from World 2's roster) and the desert animals
SWORD, SPEAR, ARCH, SHIELD, CROSS = 'pact_raider', 'spear_guard', 'wall_archer', 'shieldbearer', 'crossbowman'
JACK, SCORP, COBRA = 'desert_jackal', 'dune_scorpion', 'sand_cobra'
CHAMP = 'duel_champion'
W1_FOES = [SWORD, SPEAR, ARCH, SWORD, JACK]


class DesertRoute(ValleyRoute):
    """World 1 chunks on top of the shared ones: open sky, sand roads, camp and hill pieces."""

    def watch_post(self, w: int = 34, label: str = 'watch post') -> int:
        """A rock shelf five rows high with a ladder at its left end (no other way up): a chest and a view."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - 9, w, 9, B_HALL)
        top = f - 5
        m.put(x0 + 11, top, w - 19, 5, BRICK)
        m.ladder(x0 + 9, top, f)
        self._mark(label, w)
        self.x += w
        return x0

    def hill(self, w: int = 40, rise: int = 4, label: str = 'hill') -> int:
        """A rocky hill: steps up on the left, a crest, steps down on the right (ledges to hop between)."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - 9, w, 9, B_HALL)
        for k in range(1, rise + 1):
            m.put(x0 + 3 + 3 * (k - 1), f - k, 3, k, BRICK)
            m.put(x0 + w - 3 - 3 * k, f - k, 3, k, BRICK)
        m.put(x0 + 3 + 3 * rise, f - rise, w - 6 - 6 * rise, rise, BRICK)
        self._mark(label, w)
        self.x += w
        return x0


def props(m, f, items):
    """Hand-placed camp pieces: (column, what) with what from DESERT_PROPS (src/scenes/Decor.ts)."""
    for c, what in items:
        m.obj('prop', c, f, what=what)


def begin(name, w, h, floors, f, seed, foes=None):
    m = ValleyMap(name, w, h, seed=seed)
    m.foes = foes or W1_FOES
    m.guard_kind = SPEAR
    m.fly_kind = None
    return m, DesertRoute(m, 2, f)


def fin(m, r, F, chests, pockets, memory=None):
    m.finish_sky(F)
    return finish(m, r, F, 9, chests, pockets, memory=memory)


# ============================================================================ 1-1
def camp1() -> Map:
    """1-1 The Young Warrior.
    Pacing: dawn in the camp -> CUTSCENE: the light gives Rakan the shield -> teach: walk and jump (the dry wadi) ->
    teach: the Arabian sword (one soldier, then two) -> teach: the shield (block, parry the thrust) -> rest ->
    teach: ladders (the watch post) -> test: the camp street -> rest -> the last skirmish -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('camp1', 420, 56, F, S, 111)
    x = r.road(30, label='the camp at dawn')
    spawn(m, x + 4, S)
    m.obj('cutscene', x + 4, S, w=4, h=4, id='shield_gift', auto=1)
    props(m, S, [(x + 10, 'bigtent'), (x + 17, 'banner'), (x + 22, 'tent'), (x + 27, 'brazier')])
    r.loot(x, 30, S, 1)
    x = r.road(34, label='training ground')
    m.say(r._stand(x + 3, S), S, 'Walk with the arrow keys or the stick. Jump with {jump}; hold it for a higher jump.')
    props(m, S, [(x + 8, 'spears'), (x + 14, 'jars'), (x + 27, 'palm')])
    m.coins([x + 12, x + 13, x + 14, x + 20, x + 21], S, 3)
    x = r.pit_run(36, [(8, 5), (21, 5)], label='the dry wadi')
    m.say(r._stand(x + 2, S), S, 'A dry wadi. Run and jump: you can hop it twice with {jump}.')
    props(m, S, [(x + 1, 'rocks'), (x + 33, 'shrub')])
    x = r.stalls(44, label='camp street')
    m.say(r._stand(x + 3, S), S, 'Strike with {attack}. Three blows in a row make a combo.')
    m.enemy(SWORD, r._stand(x + 24, S), S)
    props(m, S, [(x + 7, 'supplies'), (x + 38, 'tent')])
    m.pot(x + 9, S)
    x = r.road(32, label='the first shield')
    m.say(r._stand(x + 3, S), S, 'Raise the shield with {parry}. A blow met by the shield is turned aside.')
    m.enemy(SWORD, r._stand(x + 15, S), S)
    m.enemy(SPEAR, r._stand(x + 26, S), S)
    props(m, S, [(x + 6, 'banner'), (x + 29, 'jars')])
    m.chest(r._stand(x + 22, S), S)
    x = r.shrine(14)
    x = r.watch_post(34, label='the watch post')
    m.say(r._stand(x + 2, S), S, 'A ladder. Stand beside it and press UP to climb; press {jump} to leap off.')
    m.chest(x + 20, S - 5)
    m.coins([x + 15, x + 16, x + 17, x + 24, x + 25], S - 5, 1)
    m.enemy(ARCH, x + 23, S - 5)
    props(m, S, [(x + 2, 'palm')])
    x = r.road(24, label='the way out of camp')
    r.loot(x, 24, S, 1)
    x = r.stalls(46, label='the tents')
    m.enemy(SWORD, r._stand(x + 14, S), S)
    m.enemy(SPEAR, r._stand(x + 26, S), S)
    m.enemy(SWORD, r._stand(x + 38, S), S)
    m.chest(r._stand(x + 32, S), S)
    props(m, S, [(x + 6, 'tent'), (x + 41, 'banner')])
    x = r.shrine(14)
    x = r.arena(36, 9, 'the last skirmish')
    r.pack(x, 36, S, [SWORD, SPEAR, SWORD], 3)
    m.chest(x + 17, S - 7)
    props(m, S, [(x + 4, 'rocks')])
    x = r.exit_hall(16)
    m.say(r._stand(x + 3, S), S, 'The sun is up. The march begins.')
    return fin(m, r, F, 4, [(1, 'crack'), (2, 'fake')])


# ============================================================================ 1-2
def march() -> Map:
    """1-2 The Road to the Wells.
    Pacing: the column sets out -> jackals on the road -> the dry wadi -> a ruined camp (soldiers and an archer) ->
    rest -> the rocky hill (climb, archer on the crest) -> a cart of throwing spears (shrine) -> scorpion flats and a
    cobra -> rest -> an oasis crossing -> the last skirmish -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('march', 520, 56, F, S, 112, foes=[SWORD, SPEAR, ARCH, JACK, COBRA])
    x = r.road(24, label='the column sets out')
    spawn(m, x + 4, S)
    props(m, S, [(x + 9, 'banner'), (x + 15, 'cart'), (x + 20, 'palm')])
    r.loot(x, 24, S, 1)
    x = r.road(40, label='the open road')
    m.say(r._stand(x + 3, S), S, 'The road to the wells. Two days of sand, and soldiers waiting at the end.')
    m.enemy(JACK, r._stand(x + 18, S), S)
    m.enemy(JACK, r._stand(x + 28, S), S)
    props(m, S, [(x + 8, 'dune'), (x + 34, 'shrub')])
    m.pot(x + 12, S)
    x = r.pit_run(40, [(9, 5), (22, 6), (33, 4)], label='the dry wadi')
    m.enemy(COBRA, r._stand(x + 15, S), S)
    props(m, S, [(x + 1, 'rocks'), (x + 38, 'skull')])
    x = r.stalls(48, label='a ruined camp')
    m.say(r._stand(x + 3, S), S, 'A camp the war passed through. Not everyone who left it was a friend.')
    m.enemy(SWORD, r._stand(x + 16, S), S)
    m.enemy(ARCH, r._stand(x + 30, S), S)
    m.enemy(SWORD, r._stand(x + 40, S), S)
    props(m, S, [(x + 6, 'tent'), (x + 44, 'supplies')])
    m.chest(r._stand(x + 22, S), S)
    x = r.shrine(14)
    x = r.hill(44, 4, label='the rocky hill')
    m.say(r._stand(x + 1, S), S, 'Up the hill. An archer waits on the crest: shield up, or come at him from the side.')
    m.enemy(ARCH, x + 24, S - 4)
    m.chest(x + 20, S - 4)
    m.coins([x + 16, x + 17, x + 18, x + 26, x + 27], S - 4, 1)
    props(m, S, [(x + 40, 'boulder')])
    x = r.road(26, label='the supply cart')
    m.obj('shrine', x + 12, S, weapon='javelins')
    m.say(r._stand(x + 5, S), S, 'Throwing spears from the supply cart. Throw them, then walk over them to take them back.')
    props(m, S, [(x + 5, 'cart'), (x + 20, 'spears'), (x + 23, 'palm')])
    x = r.road(44, label='the scorpion flats')
    m.enemy(SCORP, r._stand(x + 12, S), S)
    m.enemy(SCORP, r._stand(x + 22, S), S)
    m.enemy(COBRA, r._stand(x + 34, S), S)
    props(m, S, [(x + 6, 'dune'), (x + 40, 'rocks')])
    m.chest(r._stand(x + 18, S), S)
    x = r.shrine(14)
    x = r.pit_run(38, [(8, 5), (20, 6), (31, 4)], label='the wadi crossing')
    m.enemy(JACK, r._stand(x + 14, S), S)
    props(m, S, [(x + 35, 'palm'), (x + 36, 'palmSmall')])
    x = r.road(40, label='the oasis')
    m.enemy(SWORD, r._stand(x + 14, S), S)
    m.enemy(SPEAR, r._stand(x + 28, S), S)
    props(m, S, [(x + 4, 'palm'), (x + 8, 'palmSmall'), (x + 34, 'palm'), (x + 20, 'jars')])
    m.chest(r._stand(x + 22, S), S)
    x = r.shrine(14)
    x = r.arena(36, 9, 'the last skirmish')
    r.pack(x, 36, S, [SWORD, ARCH, SPEAR, JACK], 4)
    m.chest(x + 17, S - 7)
    x = r.exit_hall(16)
    m.say(r._stand(x + 3, S), S, 'Beyond the dunes: the wells, and the enemy camp around them.')
    return fin(m, r, F, 4, [(1, 'crack'), (2, 'fake')])


# ============================================================================ 1-3
def wells() -> Map:
    """1-3 The Wells.
    Pacing: the last dunes -> the allied camp -> rest -> the field of the wells: CUTSCENE (champions step out) and the
    MINI-BOSS, the duel of champions in a sealed field (two phases) -> the way opens -> the battle around the wells
    (soldiers among the wells, archers on the rocks) -> rest -> a shield wall -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('wells', 560, 56, F, S, 113)
    x = r.road(24, label='the last dunes')
    spawn(m, x + 4, S)
    props(m, S, [(x + 9, 'dune'), (x + 16, 'palm'), (x + 20, 'palmSmall')])
    r.loot(x, 24, S, 1)
    x = r.road(40, label='outposts')
    m.say(r._stand(x + 3, S), S, 'Two armies, and the only water for a hundred miles between them.')
    m.enemy(SWORD, r._stand(x + 18, S), S)
    m.enemy(ARCH, r._stand(x + 30, S), S)
    m.enemy(JACK, r._stand(x + 36, S), S)
    props(m, S, [(x + 6, 'tent'), (x + 12, 'banner')])
    m.chest(r._stand(x + 24, S), S)
    x = r.hill(40, 3, label='the ridge')
    m.enemy(SPEAR, r._stand(x + 22, S), S - 3)
    m.coins([x + 15, x + 16, x + 17, x + 26, x + 27], S - 3, 1)
    props(m, S, [(x + 36, 'rocks')])
    x = r.shrine(14)
    x = r.road(26, label='the war mace')
    m.obj('shrine', x + 12, S, weapon='maul')
    m.say(r._stand(x + 4, S), S, 'A war mace left at the foot of the ridge. It staggers what it hits and breaks cracked stone.')
    props(m, S, [(x + 4, 'spears'), (x + 21, 'supplies')])
    x = r.road(18, label='to the wells')
    m.say(r._stand(x + 3, S), S, 'The champions are stepping out. This is a fight for one man.')
    props(m, S, [(x + 8, 'well'), (x + 14, 'palm')])
    # --- the duel: a sealed field, the champion waits at the far end
    x = r.arena(52, 9, 'the field of the wells')
    m.gate(x + 1, S - 9, 9, 'arena')
    m.gate(x + 50, S - 9, 9, 'arena')
    m.obj('cutscene', x + 22, S, w=6, h=6, id='duel')
    m.enemy(CHAMP, r._stand(x + 42, S), S)
    props(m, S, [(x + 18, 'well'), (x + 26, 'palm'), (x + 31, 'well'), (x + 10, 'banner'), (x + 46, 'banner')])
    m.coins([x + 14, x + 16, x + 20], S, 1)
    x = r.road(16, label='the way opens')
    m.chest(r._stand(x + 8, S), S)
    # --- the battle around the wells
    x = r.hill(52, 3, label='the battle: the western wells')
    props(m, S, [(x + 24, 'well'), (x + 36, 'palm')])
    m.enemy(ARCH, r._stand(x + 18, S - 3), S - 3)
    m.enemy(ARCH, r._stand(x + 34, S - 3), S - 3)
    r.pack(x + 12, 28, S - 3, [SWORD, SPEAR, JACK], 3)
    m.enemy(JACK, r._stand(x + 6, S), S)
    m.chest(x + 24, S - 3)
    x = r.road(40, label='among the wells')
    r.pack(x, 40, S, [SWORD, SPEAR, SWORD, ARCH], 4)
    props(m, S, [(x + 8, 'well'), (x + 20, 'palm'), (x + 31, 'well'), (x + 35, 'tent')])
    m.chest(r._stand(x + 20, S), S)
    x = r.shrine(14)
    x = r.arena(36, 9, 'a shield wall')
    m.say(r._stand(x + 3, S), S, 'Soldiers with shields hold the last well. Break the line, or turn their blows aside.')
    r.pack(x, 36, S, [SHIELD, SPEAR, SHIELD, ARCH], 5)
    m.chest(x + 17, S - 7)
    x = r.exit_hall(16)
    m.say(r._stand(x + 3, S), S, 'The wells are ours. Behind them, a hill, and more of them than anyone counted.')
    return fin(m, r, F, 5, [(1, 'crack'), (2, 'fake')], memory=None)


ALL = {f.__name__: f for f in (camp1, march, wells)}

if __name__ == '__main__':
    names = sys.argv[1:] or list(ALL)
    for n in names:
        ALL[n]().save()
