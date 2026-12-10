"""World 1, The Years of Light (room-chunk builds on the open desert). Run: python scripts/levels/world1_v3.py [name ...]

Step 5 rebuild (docs/GAME_DESIGN.md): the first war. A desert battle: dunes, wells, camps with tents and plain banners,
the army's soldiers whispered by Shaitan (ember eyes) and desert animals. No tomb, no temple, no Ur-Saba.

  5B  hill    1-4 The March to the Hill   hills, ladders, climbing
      archers 1-5 The Archers' Post     our archers leave the post; the enemy comes from behind
      light   1-6 Defending the Light   hold the mentor's light; the sword breaks, the forked sword
      forked  1-7 The Forked Blade      drive the enemy back; Forked Strike
  5A  camp1  1-1 The Young Warrior         camp at dawn: the shield (cutscene), move / sword / block / ladders
      march  1-2 The Road to the Wells     desert march: the first soldiers and animals
      wells  1-3 The Wells                 the duel of champions (cutscene + mini-boss), then the battle around the wells
Every level: 2 secrets (one cracked wall, one false wall), 8-14 chests, a checkpoint every ~50 s, a pacing script.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rooms import B_CRYPT, B_HALL, BRICK, ONEWAY, ROCK, Map  # noqa: E402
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

    def trench_planks(self, w: int, gaps, label: str = 'the trench line') -> int:
        """A stake trench crossed on planks. gaps = (offset, width[, broken]); a broken crossing has no plank in the
        middle two columns (a jump over the stakes)."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - 9, w, 9, B_HALL)
        for g in gaps:
            off, gw = g[0], g[1]
            broken = len(g) > 2 and g[2]
            gx = x0 + off
            m.carve(gx, f, gw, 4, B_CRYPT)
            for c in range(gx - 1, gx + gw + 1):
                m.line(c, f + 4, BRICK)
            m.obj('spikes', gx, f + 4, w=gw, h=1)
            if broken:
                half = (gw - 2) // 2
                m.ledge(gx, f, half, ONEWAY)
                m.ledge(gx + gw - half, f, half, ONEWAY)
            else:
                m.ledge(gx, f, gw, ONEWAY)
        self._mark(label, w)
        self.x += w
        return x0

    def cliff(self, w: int = 34, rise: int = 7, label: str = 'the cliff') -> int:
        """A tall rock shelf with a ladder at its left end (the only way up); a step halves the drop on the right."""
        m, x0, f = self.m, self.x, self.f
        m.room(x0, f - 9, w, 9, B_HALL)
        top = f - rise
        m.put(x0 + 11, top, w - 19, rise, BRICK)
        m.put(x0 + w - 8, f - rise // 2, 3, rise // 2, BRICK)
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
    x = r.shrine(14)  # an early checkpoint: the first blows are taught, and a mistake costs only a minute
    x = r.road(32, label='the first shield')
    m.say(r._stand(x + 3, S), S, 'Raise the shield with {parry}. A blow met by the shield is turned aside.')
    # one kind of foe at a time: two soldiers to practise the shield on; the spear guard is met later, alone
    m.enemy(SWORD, r._stand(x + 15, S), S)
    m.enemy(SWORD, r._stand(x + 26, S), S)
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
    return fin(m, r, F, 4, [(1, 'crack'), (2, 'fake')], memory='boy_shield')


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
    m.enemy(CHAMP, r._stand(x + 37, S), S)
    props(m, S, [(x + 18, 'well'), (x + 26, 'palm'), (x + 31, 'well'), (x + 10, 'banner'), (x + 46, 'banner')])
    m.coins([x + 14, x + 16, x + 20], S, 1)
    x = r.road(16, label='the way opens')
    m.chest(r._stand(x + 8, S), S)
    x = r.shrine(14)  # after the duel: a retry of the battle does not replay the champion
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



# ============================================================================ 1-4
def hill() -> Map:
    """1-4 The March to the Hill.
    Pacing: the column leaves the wells -> a dry wadi -> the first rock shelf (ladder, an archer up top) -> rest ->
    scorpion flats -> a long climb: two cliffs with ladders and a rocky hill between -> rest -> the camp on the slope
    (soldiers, animals) -> the last climb, the crest of the Hill -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('hill', 560, 56, F, S, 114, foes=[SWORD, SPEAR, ARCH, JACK, SCORP])
    x = r.road(24, label='leaving the wells')
    spawn(m, x + 4, S)
    props(m, S, [(x + 8, 'banner'), (x + 14, 'well'), (x + 20, 'palm')])
    r.loot(x, 24, S, 1)
    x = r.road(40, label='the foothills')
    m.say(r._stand(x + 3, S), S, 'The army set out for the Hill, the high ground between the wells and the river.')
    m.enemy(SWORD, r._stand(x + 16, S), S)
    m.enemy(JACK, r._stand(x + 28, S), S)
    props(m, S, [(x + 6, 'rocks'), (x + 34, 'boulder')])
    m.chest(r._stand(x + 22, S), S)
    x = r.pit_run(40, [(9, 5), (22, 6), (33, 4)], label='a dry wadi')
    m.enemy(COBRA, r._stand(x + 15, S), S)
    props(m, S, [(x + 1, 'skull')])
    x = r.shrine(14)  # a rest before the climbs
    x = r.cliff(34, 6, label='the first rock shelf')
    m.say(r._stand(x + 2, S), S, 'The way up is a ladder. UP to climb, {jump} to leap off. An archer waits above.')
    m.enemy(ARCH, x + 22, S - 6)
    m.chest(x + 17, S - 6)
    m.coins([x + 14, x + 15, x + 16, x + 24, x + 25], S - 6, 1)
    props(m, S, [(x + 30, 'palmSmall')])
    x = r.road(26, label='the shelf road')
    m.enemy(SPEAR, r._stand(x + 14, S), S)
    r.loot(x, 26, S, 1)
    x = r.shrine(14)
    x = r.road(44, label='scorpion flats')
    m.enemy(SCORP, r._stand(x + 12, S), S)
    m.enemy(SCORP, r._stand(x + 22, S), S)
    m.enemy(SWORD, r._stand(x + 34, S), S)
    props(m, S, [(x + 6, 'dune'), (x + 40, 'shrub')])
    m.chest(r._stand(x + 20, S), S)
    x = r.hill(44, 4, label='the rocky hill')
    m.enemy(ARCH, r._stand(x + 22, S - 4), S - 4)
    m.coins([x + 16, x + 17, x + 18, x + 26, x + 27], S - 4, 1)
    props(m, S, [(x + 40, 'rocks')])
    x = r.shrine(14)  # a rest between the two cliffs
    x = r.cliff(36, 7, label='the high cliff')
    m.enemy(SWORD, x + 20, S - 7)
    m.enemy(ARCH, x + 24, S - 7)
    m.chest(x + 16, S - 7)
    props(m, S, [(x + 4, 'banner')])
    x = r.road(24, label='the cliff foot')
    m.pot(x + 10, S)
    x = r.shrine(14)
    x = r.stalls(46, label='the camp on the slope')
    m.say(r._stand(x + 3, S), S, 'A camp the army took from the enemy in the night. Some of them came back for it.')
    m.enemy(SWORD, r._stand(x + 14, S), S)
    m.enemy(SPEAR, r._stand(x + 26, S), S)
    m.enemy(JACK, r._stand(x + 34, S), S)
    m.enemy(SWORD, r._stand(x + 42, S), S)
    props(m, S, [(x + 6, 'tent'), (x + 40, 'bigtent')])
    m.chest(r._stand(x + 22, S), S)
    x = r.hill(48, 5, label='the crest')
    m.enemy(SPEAR, r._stand(x + 24, S - 5), S - 5)
    m.chest(x + 20, S - 5)
    props(m, S, [(x + 30, 'banner')])
    x = r.arena(36, 9, 'the foot of the Hill')
    r.pack(x, 36, S, [SWORD, ARCH, SPEAR, SWORD], 4)
    m.chest(x + 17, S - 7)
    x = r.exit_hall(16)
    m.say(r._stand(x + 3, S), S, 'The Hill. Whoever holds it holds the valley. Hold it, and wait for what comes.')
    return fin(m, r, F, 5, [(1, 'crack'), (2, 'fake')])


# ============================================================================ 1-5
def archers() -> Map:
    """1-5 The Archers' Post.
    Pacing: the road to the post under fire (archers on the rocks) -> ladders up the post -> rest -> the post itself:
    CUTSCENE, our archers lose heart and leave -> the enemy comes out of the dunes BEHIND Rakan (ambush) -> a fighting
    retreat along the ridge -> rest -> the ridge fort -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('archers', 520, 56, F, S, 115, foes=[SWORD, SPEAR, ARCH, JACK, SWORD])
    x = r.road(24, label='the ridge road')
    spawn(m, x + 4, S)
    props(m, S, [(x + 8, 'banner'), (x + 15, 'spears'), (x + 20, 'palm')])
    r.loot(x, 24, S, 1)
    x = r.hill(44, 3, label='under fire')
    m.say(r._stand(x + 2, S), S, 'The enemy archers hold the rocks. Keep the shield up, or close the distance.')
    m.enemy(ARCH, r._stand(x + 18, S - 3), S - 3)
    m.enemy(ARCH, r._stand(x + 28, S - 3), S - 3)
    m.enemy(SWORD, r._stand(x + 38, S), S)
    props(m, S, [(x + 40, 'boulder')])
    m.chest(r._stand(x + 22, S - 3), S - 3)
    x = r.road(30, label='the slope')
    m.enemy(SPEAR, r._stand(x + 14, S), S)
    m.enemy(JACK, r._stand(x + 22, S), S)
    props(m, S, [(x + 6, 'rocks'), (x + 26, 'shrub')])
    x = r.shrine(14)
    x = r.cliff(36, 6, label='up to the post')
    m.enemy(ARCH, x + 21, S - 6)
    m.enemy(SWORD, x + 25, S - 6)
    m.chest(x + 16, S - 6)
    x = r.road(22, label='the post')
    m.obj('cutscene', x + 4, S, w=6, h=6, id='archers_leave')
    props(m, S, [(x + 6, 'banner'), (x + 11, 'supplies'), (x + 15, 'spears'), (x + 19, 'brazier')])
    # the soldiers who come from behind arrive at these points, far to the left of the post
    for off in (-96, -88, -80, -72):
        m.obj('ambush', x + off, S)
    x = r.road(40, label='the retreat')
    m.say(r._stand(x + 3, S), S, 'Fall back along the ridge. They are fast, and they are everywhere.')
    m.enemy(SWORD, r._stand(x + 16, S), S)
    m.enemy(SPEAR, r._stand(x + 28, S), S)
    props(m, S, [(x + 6, 'dune'), (x + 34, 'palm')])
    m.chest(r._stand(x + 22, S), S)
    x = r.pit_run(38, [(8, 5), (20, 6), (30, 4)], label='the ridge cuts')
    m.enemy(JACK, r._stand(x + 14, S), S)
    x = r.shrine(14)
    x = r.hill(48, 4, label='the ridge fort')
    m.enemy(ARCH, r._stand(x + 22, S - 4), S - 4)
    m.enemy(SPEAR, r._stand(x + 30, S - 4), S - 4)
    m.chest(x + 20, S - 4)
    props(m, S, [(x + 6, 'rocks'), (x + 42, 'banner')])
    x = r.arena(36, 9, 'the last stand on the ridge')
    r.pack(x, 36, S, [SWORD, SPEAR, ARCH, JACK, SWORD], 5)
    m.chest(x + 17, S - 7)
    x = r.exit_hall(16)
    m.say(r._stand(x + 3, S), S, 'Without the post, the Hill is blind. They will come for the light next.')
    return fin(m, r, F, 5, [(1, 'crack'), (2, 'fake')])


# ============================================================================ 1-6
def light() -> Map:
    """1-6 Defending the Light.
    Pacing: the climb to the crest -> rest -> HOLD THE LIGHT: a sealed yard, the mentor's light in the middle, four waves
    from both sides (they go for the light first) -> CUTSCENE: the Arabian sword breaks and the forked sword is given ->
    exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('light', 360, 56, F, S, 116, foes=[SWORD, SPEAR, ARCH, JACK, SWORD])
    x = r.road(24, label='the crest road')
    spawn(m, x + 4, S)
    props(m, S, [(x + 9, 'banner'), (x + 15, 'rocks'), (x + 20, 'palmSmall')])
    r.loot(x, 24, S, 1)
    x = r.hill(44, 3, label='the last climb')
    m.say(r._stand(x + 2, S), S, 'On the crest the light is waiting. The enemy knows it, and is coming for it.')
    m.enemy(SWORD, r._stand(x + 15, S - 3), S - 3)
    m.enemy(ARCH, r._stand(x + 26, S - 3), S - 3)
    m.enemy(SPEAR, r._stand(x + 21, S - 3), S - 3)
    m.chest(r._stand(x + 22, S - 3), S - 3)
    x = r.stalls(46, label='the fallen camp')
    m.say(r._stand(x + 3, S), S, 'The camp below the crest was taken and retaken twice. Nothing in it is friendly now.')
    m.enemy(SWORD, r._stand(x + 14, S), S)
    m.enemy(SHIELD, r._stand(x + 24, S), S)
    m.enemy(SPEAR, r._stand(x + 34, S), S)
    m.enemy(JACK, r._stand(x + 42, S), S)
    props(m, S, [(x + 6, 'tent'), (x + 40, 'supplies')])
    m.chest(r._stand(x + 20, S), S)
    x = r.shrine(14)  # a rest after the fallen camp
    x = r.pit_run(38, [(8, 5), (20, 6), (30, 4)], label='the dry bed')
    m.enemy(SWORD, r._stand(x + 14, S), S)
    m.enemy(ARCH, r._stand(x + 26, S), S)
    x = r.road(26, label='the supply line')
    r.loot(x, 26, S, 2)
    m.chest(r._stand(x + 14, S), S)
    m.chest(r._stand(x + 22, S), S)
    x = r.shrine(14)
    m.chest(r._stand(x + 12, S), S)
    m.say(r._stand(x + 3, S), S, 'Stand by the light and hold. If the light flickers, the Hill is lost.')
    x = r.road(8, label='gate lane')
    # the yard: a camp-style defence around the light
    ax = r.x
    w = 64
    m.room(ax, S - 9, w, 9, B_HALL)
    m.ledge(ax + 10, S - 4, 7, ONEWAY)
    m.ledge(ax + w - 17, S - 4, 7, ONEWAY)
    m.ledge(ax + w // 2 - 4, S - 7, 8, ONEWAY)
    m.obj('light', ax + w // 2, S)
    props(m, S, [(ax + w // 2 - 6, 'brazier'), (ax + w // 2 + 6, 'brazier'), (ax + 6, 'banner'), (ax + w - 7, 'banner')])
    m.obj('defend', ax + 5, S - 9, w=w - 10, h=9, waves=4, cut='sword_breaks')
    m.obj('raidspawn', ax + 4, S)
    m.obj('raidspawn', ax + w - 5, S)
    m.gate(ax + 2, S - 9, 9, 'camp')
    m.gate(ax + w - 3, S - 9, 9, 'camp')
    r._mark('the light', w)
    r.x += w
    x = r.shrine(14)
    m.chest(x + 4, S)
    x = r.exit_hall(18)
    m.say(r._stand(x + 3, S), S, 'The light held. The blade did not. He did not notice, until later, how much lighter it was.')
    return fin(m, r, F, 6, [(1, 'crack'), (2, 'fake')], memory='sword_shard')


# ============================================================================ 1-7
def forked() -> Map:
    """1-7 The Forked Blade.
    Pacing: the crest at dawn -> teach: the forked blade (twin arcs: soldiers on both sides of a lane, a shield wall) ->
    teach: Forked Strike (the special: a lunge and both arcs at once) -> rest -> drive the enemy back, field by field
    (banners advance) -> rest -> the last wall -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('forked', 560, 56, F, S, 127, foes=[SWORD, SPEAR, SHIELD, ARCH, JACK])
    x = r.road(24, label='the crest at dawn')
    spawn(m, x + 4, S)
    props(m, S, [(x + 9, 'banner'), (x + 15, 'jars'), (x + 20, 'palm')])
    r.loot(x, 24, S, 1)
    x = r.road(40, label='the first foes')
    m.say(r._stand(x + 3, S), S, 'The forked blade cuts a wider arc than a single edge. Swing {attack}: it reaches what the old sword missed.')
    m.enemy(SWORD, r._stand(x + 18, S), S)
    m.enemy(SWORD, r._stand(x + 30, S), S)
    props(m, S, [(x + 6, 'rocks'), (x + 36, 'shrub')])
    m.pot(x + 12, S)
    x = r.arena(36, 9, 'the lane')
    m.say(r._stand(x + 3, S), S, 'Forked Strike: press {special}. A short lunge, then both arcs at once. It breaks a shield wall.')
    m.enemy(SHIELD, r._stand(x + 22, S), S)
    m.enemy(SHIELD, r._stand(x + 27, S), S)
    m.enemy(SPEAR, r._stand(x + 10, S), S)
    m.chest(x + 17, S - 7)
    x = r.road(26, label='the advance')
    r.loot(x, 26, S, 1)
    m.enemy(JACK, r._stand(x + 14, S), S)
    x = r.shrine(14)
    x = r.hill(48, 3, label='the first field')
    m.say(r._stand(x + 2, S), S, 'Drive them back. Each field you take, the banners move up with you.')
    m.enemy(SWORD, r._stand(x + 16, S - 3), S - 3)
    m.enemy(SPEAR, r._stand(x + 30, S - 3), S - 3)
    m.enemy(ARCH, r._stand(x + 24, S - 3), S - 3)
    props(m, S, [(x + 44, 'banner')])
    m.chest(r._stand(x + 20, S - 3), S - 3)
    x = r.pit_run(40, [(8, 5), (21, 6), (32, 4)], label='the dry bed')
    m.enemy(SWORD, r._stand(x + 14, S), S)
    m.enemy(SHIELD, r._stand(x + 26, S), S)
    x = r.stalls(46, label='the second field')
    m.enemy(SWORD, r._stand(x + 12, S), S)
    m.enemy(SHIELD, r._stand(x + 24, S), S)
    m.enemy(ARCH, r._stand(x + 35, S), S)
    m.enemy(SPEAR, r._stand(x + 42, S), S)
    props(m, S, [(x + 6, 'tent'), (x + 40, 'supplies')])
    m.chest(r._stand(x + 22, S), S)
    x = r.shrine(14)
    x = r.cliff(34, 6, label='the old wall')
    m.enemy(SPEAR, x + 20, S - 6)
    m.enemy(SWORD, x + 24, S - 6)
    m.chest(x + 16, S - 6)
    x = r.road(36, label='the third field')
    r.pack(x, 36, S, [SWORD, SHIELD, SPEAR, JACK], 4)
    props(m, S, [(x + 6, 'palm'), (x + 12, 'well'), (x + 30, 'banner')])
    m.chest(r._stand(x + 22, S), S)
    x = r.arena(36, 9, 'the last wall')
    r.pack(x, 36, S, [SHIELD, SWORD, SHIELD, ARCH, SPEAR], 5)
    m.chest(x + 17, S - 7)
    x = r.exit_hall(16)
    m.say(r._stand(x + 3, S), S, 'The enemy fell back from the Hill. They did not leave. They dug in.')
    return fin(m, r, F, 5, [(1, 'crack'), (2, 'fake')])



# ============================================================================ 1-8
def trench() -> Map:
    """1-8 The Trench.
    Pacing: the line is dug -> soldiers in the diggings -> the first crossing (planks over a stake trench, crossbowmen on
    the far bank) -> rest -> DEFEND the trench line (five waves, supply tents) -> rest -> the second crossing (two
    crossbowmen, planks with a gap to jump) -> the last diggings -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('trench', 600, 56, F, S, 118, foes=[SWORD, SPEAR, SHIELD, ARCH, JACK])
    x = r.road(24, label='the line is dug')
    spawn(m, x + 4, S)
    props(m, S, [(x + 8, 'stakes'), (x + 13, 'planks'), (x + 18, 'supplies'), (x + 21, 'banner')])
    r.loot(x, 24, S, 1)
    x = r.road(40, label='the diggings')
    m.say(r._stand(x + 3, S), S, 'Both armies dug in. A trench, stakes, and planks laid over it for those brave enough to cross.')
    m.enemy(SWORD, r._stand(x + 16, S), S)
    m.enemy(SPEAR, r._stand(x + 28, S), S)
    props(m, S, [(x + 6, 'stakes'), (x + 34, 'cart')])
    m.chest(r._stand(x + 22, S), S)
    x = r.trench_planks(50, [(10, 7), (28, 8)], label='the first crossing')
    m.say(r._stand(x + 2, S), S, 'Cross on the planks. Crossbowmen on the far bank take their time, but their bolts hit hard. Use the shield.')
    m.enemy(CROSS, r._stand(x + 42, S - 3), S - 3)
    m.ledge(x + 38, S - 3, 8, ONEWAY)
    m.enemy(SWORD, r._stand(x + 20, S), S)
    props(m, S, [(x + 1, 'stakes')])
    m.chest(r._stand(x + 19, S), S)
    x = r.road(24, label='the far bank')
    r.loot(x, 24, S, 1)
    m.enemy(SHIELD, r._stand(x + 14, S), S)
    x = r.shrine(14)
    x = r.road(8, label='gate lane')
    ax = r.x
    w = 64
    m.room(ax, S - 9, w, 9, B_HALL)
    m.ledge(ax + 10, S - 4, 7, ONEWAY)
    m.ledge(ax + w - 17, S - 4, 7, ONEWAY)
    m.ledge(ax + w // 2 - 4, S - 7, 8, ONEWAY)
    m.ledge(ax + 21, S - 4, 5, ONEWAY)
    m.ledge(ax + w - 26, S - 4, 5, ONEWAY)
    for dx in (-13, 0, 13):
        m.obj('tent', ax + w // 2 + dx, S)
    props(m, S, [(ax + 6, 'stakes'), (ax + w - 8, 'stakes'), (ax + 24, 'banner'), (ax + 40, 'banner')])
    m.obj('defend', ax + 5, S - 9, w=w - 10, h=9, waves=5)
    m.obj('raidspawn', ax + 4, S)
    m.obj('raidspawn', ax + w - 5, S)
    m.gate(ax + 2, S - 9, 9, 'camp')
    m.gate(ax + w - 3, S - 9, 9, 'camp')
    m.chest(ax + w // 2 + 3, S - 7)
    r._mark('defend the trench line', w)
    r.x += w
    x = r.shrine(14)
    x = r.road(30, label='behind the line')
    m.enemy(SPEAR, r._stand(x + 14, S), S)
    r.loot(x, 30, S, 1)
    m.chest(r._stand(x + 24, S), S)
    x = r.trench_planks(56, [(10, 6), (26, 8, True), (42, 6)], label='the second crossing')
    m.enemy(CROSS, r._stand(x + 22, S - 3), S - 3)
    m.ledge(x + 18, S - 3, 8, ONEWAY)
    m.enemy(CROSS, r._stand(x + 52, S - 3), S - 3)
    m.ledge(x + 48, S - 3, 6, ONEWAY)
    m.enemy(SWORD, r._stand(x + 18, S), S)
    m.chest(r._stand(x + 34, S), S)
    x = r.arena(36, 9, 'the last diggings')
    r.pack(x, 36, S, [SWORD, SHIELD, SPEAR, ARCH, SWORD], 5)
    m.chest(x + 17, S - 7)
    x = r.exit_hall(16)
    m.say(r._stand(x + 3, S), S, 'The line held. The night after, they came with torches.')
    return fin(m, r, F, 5, [(1, 'crack'), (2, 'fake')], memory='trench_earth')


# ============================================================================ 1-9
def siege() -> Map:
    """1-9 The Night Siege.
    Pacing: dusk on the line (lamps, soldiers) -> gusts that push Rakan along the open ground -> the burning camp ->
    a crossing in the wind -> rest -> the last yard: three waves; when the last wave is out, the sandstorm CUTSCENE
    scatters the attackers -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('siege', 560, 56, F, S, 129, foes=[SWORD, SPEAR, SHIELD, ARCH, JACK])
    x = r.road(24, label='dusk on the line')
    spawn(m, x + 4, S)
    m.lamp(x + 8, S - 3)
    m.lamp(x + 18, S - 3)
    props(m, S, [(x + 10, 'banner'), (x + 14, 'brazier'), (x + 21, 'stakes')])
    r.loot(x, 24, S, 1)
    x = r.road(40, label='the dark road')
    m.say(r._stand(x + 3, S), S, 'Night. The wind rises off the dunes. It pushes in gusts: lean into it, or let it carry you.')
    m.wind(x + 6, S - 8, 30, 8, -150, 3600, 0)
    m.enemy(SWORD, r._stand(x + 18, S), S)
    m.enemy(JACK, r._stand(x + 28, S), S)
    m.lamp(x + 24, S - 3)
    m.chest(r._stand(x + 22, S), S)
    x = r.hill(44, 3, label='the windy ridge')
    m.wind(x + 4, S - 8, 36, 8, 170, 3200, 600)
    m.enemy(ARCH, r._stand(x + 20, S - 3), S - 3)
    m.enemy(SPEAR, r._stand(x + 26, S - 3), S - 3)
    props(m, S, [(x + 40, 'boulder')])
    x = r.stalls(46, label='the burning camp')
    m.say(r._stand(x + 3, S), S, 'Their torches reached the camp first. Hold the shield up and keep moving.')
    m.enemy(SWORD, r._stand(x + 14, S), S)
    m.enemy(SHIELD, r._stand(x + 24, S), S)
    m.enemy(SPEAR, r._stand(x + 34, S), S)
    m.lamp(x + 10, S - 3)
    m.lamp(x + 36, S - 3)
    props(m, S, [(x + 6, 'tent'), (x + 42, 'tent')])
    m.chest(r._stand(x + 20, S), S)
    x = r.shrine(14)
    x = r.trench_planks(52, [(10, 6), (28, 8)], label='the crossing in the wind')
    m.wind(x + 4, S - 8, 44, 8, -200, 2800, 900)
    m.enemy(CROSS, r._stand(x + 44, S - 3), S - 3)
    m.ledge(x + 40, S - 3, 8, ONEWAY)
    m.enemy(SWORD, r._stand(x + 20, S), S)
    m.chest(r._stand(x + 19, S), S)
    x = r.road(30, label='the dark bank')
    m.enemy(SPEAR, r._stand(x + 14, S), S)
    m.enemy(JACK, r._stand(x + 22, S), S)
    r.loot(x, 30, S, 1)
    x = r.shrine(14)
    x = r.road(8, label='gate lane')
    ax = r.x
    w = 64
    m.room(ax, S - 9, w, 9, B_HALL)
    m.ledge(ax + 10, S - 4, 7, ONEWAY)
    m.ledge(ax + w - 17, S - 4, 7, ONEWAY)
    m.ledge(ax + w // 2 - 4, S - 7, 8, ONEWAY)
    m.ledge(ax + 21, S - 4, 5, ONEWAY)
    m.ledge(ax + w - 26, S - 4, 5, ONEWAY)
    for dx in (-13, 0, 13):
        m.obj('tent', ax + w // 2 + dx, S)
    m.lamp(ax + 14, S - 3)
    m.lamp(ax + w - 14, S - 3)
    m.obj('defend', ax + 5, S - 9, w=w - 10, h=9, waves=3, cutMid='sandstorm')
    m.obj('raidspawn', ax + 4, S)
    m.obj('raidspawn', ax + w - 5, S)
    m.gate(ax + 2, S - 9, 9, 'camp')
    m.gate(ax + w - 3, S - 9, 9, 'camp')
    m.chest(ax + w // 2 + 3, S - 7)
    r._mark('the last yard', w)
    r.x += w
    x = r.shrine(14)
    m.chest(x + 4, S)
    x = r.exit_hall(18)
    m.say(r._stand(x + 3, S), S, 'By morning the dunes had taken the attackers. Then the enemy sent the one man they were proudest of.')
    return fin(m, r, F, 6, [(1, 'crack'), (2, 'fake')])


# ============================================================================ 1-10
def champion() -> Map:
    """1-10 The Champion of the Trench.
    Pacing: the last camp -> soldiers -> rest -> the trench line (planks, crossbowmen) -> rest -> THE ARENA: a trench
    across the middle (planked over). CUTSCENE: a giant champion leaps the trench and challenges the army; only Rakan
    answers. BOSS (3 phases): blow and charge, then leaps, then both faster -> the ending cutscene (the shield is sold).
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('champion', 520, 56, F, S, 120, foes=[SWORD, SPEAR, SHIELD, ARCH, SWORD])
    x = r.road(24, label='the last camp')
    spawn(m, x + 4, S)
    props(m, S, [(x + 8, 'bigtent'), (x + 15, 'banner'), (x + 20, 'brazier')])
    r.loot(x, 24, S, 1)
    x = r.stalls(46, label='the tents')
    m.say(r._stand(x + 3, S), S, 'The enemy had one more thing to throw at the hill, and it was not a soldier.')
    m.enemy(SWORD, r._stand(x + 14, S), S)
    m.enemy(SHIELD, r._stand(x + 26, S), S)
    m.enemy(SPEAR, r._stand(x + 38, S), S)
    props(m, S, [(x + 6, 'tent'), (x + 42, 'supplies')])
    m.chest(r._stand(x + 20, S), S)
    x = r.shrine(14)
    x = r.trench_planks(54, [(10, 6), (28, 7), (42, 6)], label='the trench line')
    m.enemy(CROSS, r._stand(x + 22, S - 3), S - 3)
    m.ledge(x + 18, S - 3, 8, ONEWAY)
    m.enemy(SWORD, r._stand(x + 18, S), S)
    m.enemy(SPEAR, r._stand(x + 36, S), S)
    m.chest(r._stand(x + 19, S), S)
    x = r.road(30, label='the last bank')
    m.enemy(SHIELD, r._stand(x + 14, S), S)
    r.loot(x, 30, S, 2)
    x = r.shrine(14)
    m.say(r._stand(x + 3, S), S, 'Parry his blow and he is open. After a charge into the wall he is open too. The forked blade cuts what the shield cannot.')
    x = r.road(10, label='gate lane')
    ax = r.x
    w = 72
    r.arena(w, 9, 'the arena of the trench')
    m.gate(ax + 1, S - 9, 9, 'arena')
    m.gate(ax + w - 2, S - 9, 9, 'arena')
    m.obj('arena', ax, S - 9, w=w, h=9)  # also keeps the linking shafts out of the fight
    # a trench across the middle, planked over so it never costs a fall; stakes in the dark below
    gx = ax + 31
    m.carve(gx, S, 10, 4, B_CRYPT)
    for c in range(gx - 1, gx + 11):
        m.line(c, S + 4, BRICK)
    m.obj('spikes', gx, S + 4, w=10, h=1)
    m.ledge(gx, S, 10, ONEWAY)
    m.obj('cutscene', ax + 12, S, w=6, h=6, id='champion_leap')
    champ_x = r._stand(ax + 56, S)
    props(m, S, [(ax + 6, 'stakes'), (ax + 14, 'banner'), (ax + 28, 'stakes'), (ax + 42, 'stakes'), (ax + 62, 'banner')])
    m.coins([ax + 20, ax + 22, ax + 24], S, 1)
    x = r.road(18, label='after the duel')
    m.chest(r._stand(x + 9, S), S)
    x = r.exit_hall(16)
    out = fin(m, r, F, 5, [(1, 'crack'), (2, 'fake')])
    out.enemy('trench_champion', champ_x, S)  # after the fill: the linking shafts clear nearby foes
    return out


ALL = {f.__name__: f for f in (camp1, march, wells, hill, archers, light, forked, trench, siege, champion)}

if __name__ == '__main__':
    names = sys.argv[1:] or list(ALL)
    for n in names:
        ALL[n]().save()
