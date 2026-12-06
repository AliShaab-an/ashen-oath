"""World 1 levels 1-2 .. 1-10 (room-chunk builds; 1-1 is tomb1.py).
Run: python scripts/levels/world1_v2.py [name ...]   (no names = all)

Identities
  Tomb   (1-2, 1-3)  narrow low corridors, timed traps, vertical shafts, vaults behind cracked walls
  Market (1-4, 1-5)  open air: wide rooftops over pits, collapsed stalls, then the cellars and sand below
  Temple (1-6, 1-7)  big symmetric halls (12 tall), levers and gates, fire, carrion birds, shield guards
  Bridges (1-8)      long rope bridges, wind, crumbling planks, vertical drops and tower climbs
  King's Road (1-9)  all of it in one march, ending at the Warden's gate
  Warden (1-10)      approach, shrine, then a three-tier arena (the boss has two phases) and the way out
Every level: 2 secrets (one cracked wall, one false wall), 8-14 chests, a checkpoint every ~50 s, a pacing script.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rooms import B_HALL, B_TOMB, BRICK, ONEWAY, Map, Route  # noqa: E402

HUSK, ARCH, SHIELD, SCORP, BAT, SWARM, JACK, COBRA = 'sand_husk', 'cursed_archer', 'shieldbearer', 'dune_scorpion', 'tomb_bat', 'carrion_swarm', 'desert_jackal', 'sand_cobra'


def begin(name, w, h, floors, f, seed, sky=False, foes=None):
    m = Map(name, w, h, seed=seed)
    if foes:
        m.foes = foes
    r = Route(m, 2, f)
    r.sky = sky
    return m, r


def finish(m, r, floors, story_h, chests, pockets, reserve_w=17, memory=None):
    """Crop, fill the unused stories, add the two secrets (a cracked wall and a false wall)."""
    m.crop(r.x + 2)
    xs = []
    for (si, _kind), want in zip(pockets, (0.3, 0.68)):
        xs.append(free_gap(m, floors[si], story_h, int(m.w * want), reserve_w, avoid=xs))
    reserve = tuple((si, x, x + reserve_w) for (si, _kind), x in zip(pockets, xs))
    m.auto_fill(floors, h=story_h, chests=chests, reserve=reserve)
    for n, ((si, kind), x) in enumerate(zip(pockets, xs)):
        m.secret_pocket(floors[si], x + reserve_w // 2, kind=kind, memory=memory if n == 0 else None)
    return m


def free_gap(m, f, story_h, want, gap, avoid=()):
    """Nearest column to `want` where this story is untouched rock for the gap and 16 columns on each side
    (a room stands beside the hidden niche)."""
    top = f - story_h - 1

    def ok(c):
        return all(m.g[r][c] in (7, 8) and not m._busy(c, top, f) for r in range(top, f + 1)) if 3 <= c < m.w - 3 else False

    best = None
    for x in range(20, m.w - gap - 20):
        if any(abs(x - a) < 60 for a in avoid):
            continue
        if all(ok(c) for c in range(x - 16, x + gap + 17)):
            d = abs(x - want)
            if best is None or d < best[0]:
                best = (d, x)
    if best is None:
        raise SystemExit(f'{m.name}: no free ground for a secret in the story at row {f}')
    return best[1]


def spawn(m, x, f):
    m.obj('player_spawn', x, f)


# ============================================================================ 1-2
def tomb2() -> Map:
    """1-2 Halls of the Sleepers.
    Pacing: intro (timed plates) -> teach: spike plates in sequence -> test: plates under archers ->
    combat: a crowd (Ash Strike) -> rest: shrine -> twist: drop to the lower story -> set piece: the
    long gallery of sleepers -> rest: shrine -> climb out -> crowd arena -> exit.
    """
    F = [13, 25, 37, 49]
    U, M, L, D = F
    m, r = begin('tomb2', 560, 52, F, M, 21)
    x = r.wake_room(16)
    spawn(m, x + 3, M)
    m.say(x + 6, M, 'Each blow feeds the ember in your arm. {dash} to dash through danger.')
    r.loot(x, 16, M, 1)
    x = r.trap_corridor(34, 6, label='plates')
    m.say(x + 2, M, 'The floor remembers the drought. Watch it breathe.')
    for i, off in enumerate((7, 14, 21, 28)):
        m.obj('spiketrap', x + off, M, w=3, h=1, offset=i * 700)
    m.coins([x + 8, x + 15, x + 22, x + 29], M, 4)
    x = r.corridor(12, 6)
    r.pack(x, 12, M, [HUSK], 1)
    x = r.trap_corridor(36, 9, label='archers')
    m.obj('spiketrap', x + 6, M, w=4, h=1, offset=500)
    m.obj('spiketrap', x + 18, M, w=4, h=1, offset=1900)
    m.ledge(x + 12, M - 4, 6, ONEWAY)
    m.enemy(ARCH, x + 14, M - 4)
    m.enemy(ARCH, x + 30, M)
    m.coins([x + 7, x + 19], M, 4)
    m.chest(x + 24, M)
    x = r.corridor(8)
    x = r.arena(30, 9, 'crowd')
    m.say(x + 3, M, 'When the ash burns full, let it out.  {ash}')
    r.pack(x, 30, M, [HUSK, HUSK, HUSK, ARCH, HUSK], 5)
    r.loot(x, 30, M, 2)
    x = r.shrine(14)
    x = r.shaft_down(12, 15)
    m.say(x + 1, M, 'Below the halls, the vaults. Below the vaults, the king.')
    m.coins([x + 8, x + 9, x + 10], M + 2, 0)
    m.chest(x + 12, M + 6)
    x = r.gallery(40, 9, 'sleepers')
    m.say(x + 4, L, 'The Oathguard slept here, in rows, like seeds.')
    r.pack(x, 40, L, [HUSK, HUSK, ARCH], 3)
    m.enemy(ARCH, x + 18, L - 6)
    m.enemy(ARCH, x + 24, L - 6)
    m.chest(x + 27, L - 6)
    r.loot(x, 40, L, 2)
    x = r.corridor(8)
    x = r.shrine(14)
    x = r.corridor(8)
    x = r.climb(12, 13, 'shaft')
    x = r.trap_corridor(32, 6, label='plates 2')
    for i, off in enumerate((6, 12, 18)):
        m.obj('spiketrap', x + off, M, w=3, h=1, offset=i * 900)
    m.stone = None
    m.obj('stone', x + 24, M - 3)
    m.enemy(HUSK, x + 26, M)
    m.enemy(HUSK, x + 29, M)
    m.coins([x + 7, x + 13], M, 4)
    x = r.corridor(8, 6)
    x = r.climb(12, 13, 'shaft')
    x = r.trap_corridor(34, 9, label='fire')
    m.firejet(x + 9, U, 3, 2800, 0)
    m.firejet(x + 19, U, 3, 3200, 1000)
    m.say(x + 3, U, 'Fire sleeps in the walls. It wakes on a rhythm.')
    r.pack(x, 34, U, [HUSK, ARCH], 2)
    m.chest(x + 27, U)
    x = r.shrine(14)
    x = r.shaft_down(12, 15)
    x = r.corridor(6)
    x = r.arena(32, 9, 'final')
    r.pack(x, 32, M, [HUSK, SHIELD, HUSK, ARCH], 4, [BAT])
    r.loot(x, 32, M, 2)
    m.chest(x + 16, M - 7)
    x = r.exit_hall(16)
    m.say(x + 3, M, 'Below the halls, the vaults. Below the vaults, the king.')
    return finish(m, r, F, 9, 3, [(3, 'crack'), (0, 'fake')])


# ============================================================================ 1-3
def tomb3() -> Map:
    """1-3 The Maul Vault.
    Pacing: intro (Sefa) -> the Stone Maul shrine -> teach: smash a cracked wall -> test: shield guards ->
    rest -> twist: lever gates -> set piece: the vault gauntlet -> rest -> exit.
    """
    F = [13, 25, 37, 49]
    U, M, L, D = F
    m, r = begin('tomb3', 560, 52, F, M, 31, foes=[HUSK, SHIELD, ARCH, HUSK, JACK])
    x = r.wake_room(18)
    spawn(m, x + 3, M)
    m.obj('npc', x + 10, M, talk='tomb3_vault')
    r.loot(x, 18, M, 1)
    x = r.corridor(14)
    x = r.hall(30, 9)
    m.obj('shrine', x + 5, M, weapon='maul')
    m.say(x + 2, M, 'The Stone Maul. Heavy, slow, and it breaks what steel cannot.')
    r.pack(x, 30, M, [HUSK, SHIELD], 2)
    m.chest(x + 27, M - 6)
    r.loot(x, 30, M, 1)
    x = r.corridor(10)
    m.say(x + 2, M, 'Strike hard where the stone is weak.')
    x = r.corridor(14)
    # a cracked wall seals the way to the vault stair (the validator treats it as open)
    m.put(x + 10, M - 3, 1, 3, 4)
    m.say(x + 5, M, 'Shieldbearers take blows on the shield. Break their guard with the Maul.')
    r.pack(x, 14, M, [SHIELD], 1)
    x = r.shrine(14)
    x = r.corridor(10)
    x = r.shaft_down(12, 15)
    m.coins([x + 8, x + 9, x + 10], M + 2, 0)
    x = r.trap_corridor(30, 9, label='guards')
    r.pack(x, 30, L, [SHIELD, ARCH, SHIELD, HUSK], 4)
    for i, off in enumerate((9, 20)):
        m.obj('spiketrap', x + off, L, w=3, h=1, offset=i * 1100)
    m.chest(x + 15, L)
    x = r.corridor(8)
    # lever + gate: the lever sits on a balcony, the gate seals the vault
    x = r.hall(32, 9)
    m.lever(x + 3, L - 6, 'v1')
    m.gate(x + 31, L - 9, 9, 'v1')
    r.pack(x, 30, L, [HUSK, SHIELD, ARCH], 3, [BAT])
    r.loot(x, 32, L, 2)
    x = r.corridor(4)
    x = r.sand_hall(34, [(8, 5), (20, 6)], 9)
    m.say(x + 3, L, 'Sand takes the careless. Lure the guards into it.')
    r.pack(x, 34, L, [SCORP, SHIELD], 2)
    m.chest(x + 22, L - 4)
    x = r.shrine(14)
    x = r.corridor(6)
    x = r.climb(24, 15)
    m.coins([x + 9, x + 10], L - 12, 1)
    m.flyer(BAT, x + 7, L - 8)
    m.chest(x + 3, L - 9)
    x = r.arena(34, 9, 'vault')
    r.pack(x, 34, U, [SHIELD, HUSK, SHIELD, ARCH, HUSK], 5, [BAT])
    r.loot(x, 34, U, 2)
    m.chest(x + 17, U - 7)
    x = r.corridor(8)
    x = r.shrine(14)
    x = r.shaft_down(12, 15)
    x = r.exit_hall(16)
    m.say(x + 3, M, 'The king sealed this vault when he began to fear his own guard.')
    return finish(m, r, F, 9, 3, [(3, 'crack'), (2, 'fake')])


# ============================================================================ 1-4
def market1() -> Map:
    """1-4 Collapsed Market.
    Pacing: intro (Sefa under the open sky) -> wide rooftop gaps -> combat among collapsed stalls ->
    rest -> twist: a hatch down to the cellars -> set piece: the cellar crawl and quicksand -> climb
    out -> more rooftops -> final stall street -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('market1', 560, 56, F, S, 41, sky=True, foes=[JACK, HUSK, ARCH, COBRA, HUSK])
    x = r.corridor(20)
    spawn(m, x + 3, S)
    m.obj('npc', x + 10, S, talk='market1_bargain')
    r.loot(x, 20, S, 1)
    x = r.stalls(46)
    m.enemy(JACK, x + 10, S)
    m.enemy(HUSK, x + 21, S)
    m.enemy(JACK, x + 31, S)
    m.pot(x + 11, S)
    x = r.pit_run(38, [(6, 6), (17, 7), (29, 5)], label='rooftops')
    m.say(x + 2, S, 'The roofs held when the street fell. Jump. Jump again.')
    x = r.stalls(50)
    m.enemy(COBRA, x + 10, S)
    m.enemy(HUSK, x + 21, S)
    m.enemy(ARCH, x + 31, S)
    m.enemy(JACK, x + 42, S)
    m.chest(x + 29, S - 5 if False else S)
    x = r.shrine(14)
    x = r.shaft_down(12, 15)
    m.say(x + 1, S, 'A hatch in the street. The cellars run under the whole market.')
    x = r.trap_corridor(30, 9, label='cellar')
    r.pack(x, 30, C, [SCORP, HUSK], 2, [BAT])
    m.chest(x + 20, C)
    x = r.sand_hall(40, [(8, 6), (20, 7), (32, 4)], 9)
    r.pack(x, 40, C, [SCORP, SCORP], 2, [BAT, BAT])
    m.chest(x + 22, C - 4)
    x = r.shrine(14)
    x = r.corridor(8)
    x = r.climb(12, 13, 'ladder')
    x = r.pit_run(42, [(6, 6), (18, 7), (31, 6)], label='rooftops 2')
    m.enemy(ARCH, x + 14, S)
    x = r.stalls(52)
    m.enemy(JACK, x + 10, S)
    m.enemy(COBRA, x + 21, S)
    m.enemy(HUSK, x + 31, S)
    m.enemy(ARCH, x + 42, S)
    m.chest(x + 20, S)
    x = r.shrine(14)
    x = r.arena(36, 9, 'square')
    r.pack(x, 36, S, [HUSK, JACK, ARCH, HUSK], 4)
    x = r.exit_hall(16)
    m.say(x + 3, S, 'He ate the names. The stones are all that is left of them.')
    return finish(m, r, F, 9, 4, [(1, 'crack'), (2, 'fake')])


# ============================================================================ 1-5
def market2() -> Map:
    """1-5 Market Depths.
    Pacing: intro (Sefa, the Trial of the Sands) -> open streets -> the Oath Javelins shrine -> test:
    throw at range (archers, cobras) -> rest -> descent -> the depths: quicksand, scorpions -> rest ->
    climb to the surface -> rooftops -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('market2', 560, 56, F, S, 51, sky=True, foes=[SCORP, HUSK, ARCH, COBRA, JACK])
    x = r.corridor(18)
    spawn(m, x + 3, S)
    m.obj('npc', x + 10, S, talk='market2_trial')
    x = r.stalls(44)
    m.enemy(HUSK, x + 10, S)
    m.enemy(COBRA, x + 21, S)
    m.enemy(ARCH, x + 31, S)
    m.pot(x + 11, S)
    x = r.corridor(16)
    m.obj('shrine', x + 8, S, weapon='javelins')
    m.say(x + 4, S, 'Oath Javelins. Throw true, then walk over them to take them back.')
    m.obj('npc', x + 12, S, talk='market2_memory')  # Rakan remembers teaching Nizar to throw here
    x = r.pit_run(40, [(8, 6), (20, 6), (30, 5)], label='rooftops')
    m.enemy(ARCH, x + 37, S)
    x = r.stalls(48)
    m.enemy(COBRA, x + 10, S)
    m.enemy(ARCH, x + 21, S)
    m.enemy(COBRA, x + 31, S)
    m.enemy(HUSK, x + 42, S)
    m.chest(x + 21, S)
    x = r.shrine(14)
    x = r.shaft_down(12, 15)
    x = r.sand_hall(44, [(8, 6), (20, 7), (34, 5)], 9)
    m.say(x + 3, C, 'The depths drink what the street spills. Mind the sand.')
    r.pack(x, 44, C, [SCORP, SCORP, HUSK], 3, [BAT])
    m.chest(x + 24, C - 4)
    x = r.corridor(8)
    x = r.hall(32, 9)
    r.pack(x, 32, C, [SCORP, ARCH, SCORP], 3)
    m.chest(x + 27, C - 6)
    r.loot(x, 32, C, 2)
    x = r.shrine(14)
    x = r.climb(12, 13, 'ladder')
    x = r.stalls(46)
    m.enemy(JACK, x + 10, S)
    m.enemy(ARCH, x + 21, S)
    m.enemy(COBRA, x + 31, S)
    x = r.pit_run(36, [(6, 5), (16, 7), (28, 5)], label='rooftops 2')
    x = r.arena(36, 9, 'last stand')
    r.pack(x, 36, S, [HUSK, ARCH, JACK, COBRA, HUSK], 5)
    m.chest(x + 17, S - 7)
    x = r.exit_hall(16)
    m.say(x + 3, S, 'Past the market lies the temple of the king.')
    return finish(m, r, F, 9, 4, [(1, 'crack'), (2, 'fake')], memory='practice_spear')


# ============================================================================ 1-6
def temple1() -> Map:
    """1-6 Temple of the Drought.
    Pacing: intro (Sefa at the gates) -> the first great hall (symmetry, balconies) -> a gate and its lever ->
    fire corridors -> rest -> a vertical descent -> the second hall with a crowd -> rest -> climb ->
    the sanctum steps (mini-fight) -> exit.
    """
    F = [14, 29, 44]
    U, M, L = F
    m, r = begin('temple1', 560, 58, F, M, 61, foes=[HUSK, SHIELD, ARCH, SHIELD, HUSK])
    x = r.wake_room(20, 12)
    spawn(m, x + 3, M)
    m.obj('npc', x + 11, M, talk='temple1_gates')
    x = r.corridor(12, 12)
    x = r.temple(40, 12)
    tx = x
    m.lever(tx + 3, M - 6, 'g1')
    m.gate(tx + 39, M - 12, 12, 'g1')
    r.pack(tx, 40, M, [HUSK, SHIELD, HUSK], 3)
    m.enemy(ARCH, tx + 4, M - 6)
    m.chest(tx + 36, M - 6)
    m.say(tx + 6, M, 'A lever on the balcony opens the gate. The temple loves symmetry.')
    x = r.corridor(8, 12)
    x = r.trap_corridor(34, 12, label='fire')
    for off, per, o in ((8, 2800, 0), (16, 3200, 900), (24, 2800, 1700)):
        m.firejet(x + off, M, 3, per, o)
    r.pack(x, 34, M, [SHIELD, HUSK], 2)
    m.chest(x + 29, M)
    x = r.shrine(14, 12)
    x = r.shaft_down(15, 16)
    m.coins([x + 8, x + 9, x + 10], M + 3, 0)
    x = r.temple(44, 12)
    r.pack(x, 44, L, [HUSK, SHIELD, ARCH, SHIELD, HUSK], 5, [BAT])
    m.chest(x + 40, L - 6)
    m.say(x + 5, L, 'Here he answered the king. Feel how warm the stones still are?')
    x = r.corridor(8, 12)
    x = r.shrine(14, 12)
    x = r.climb(30, 15)
    m.chest(x + 3, L - 9)
    m.flyer(BAT, x + 8, L - 12)
    x = r.temple(40, 12)
    r.pack(x, 40, U, [SHIELD, HUSK, ARCH, SHIELD], 4)
    m.lever(x + 3, U - 6, 'g2')
    m.gate(x + 39, U - 12, 12, 'g2')
    m.chest(x + 36, U - 6)
    x = r.shrine(14, 12)
    x = r.shaft_down(15, 16)
    x = r.exit_hall(16, 12)
    m.say(x + 3, M, 'The sanctum lies beyond. Azhar left only ash.')
    return finish(m, r, F, 12, 3, [(2, 'crack'), (0, 'fake')])


# ============================================================================ 1-7
def temple2() -> Map:
    """1-7 The Sanctum.
    Pacing: the carrion birds roost here. Hall of birds -> shield guards + archers -> rest -> a gated
    vault with a lever -> long symmetric nave -> rest -> climb -> final nave -> exit.
    """
    F = [14, 29, 44]
    U, M, L = F
    m, r = begin('temple2', 560, 58, F, M, 71, foes=[SHIELD, ARCH, HUSK, SHIELD, ARCH])
    x = r.wake_room(20, 12)
    spawn(m, x + 3, M)
    m.say(x + 8, M, 'The carrion birds remember every name.')
    x = r.corridor(12, 12)
    x = r.temple(42, 12)
    r.pack(x, 42, M, [SHIELD, HUSK, ARCH], 3, [SWARM, SWARM])
    m.chest(x + 38, M - 6)
    x = r.trap_corridor(32, 12, label='fire')
    for off, per, o in ((7, 2800, 0), (14, 3000, 800), (22, 2800, 1500)):
        m.firejet(x + off, M, 3, per, o)
    r.pack(x, 32, M, [SHIELD, ARCH], 2, [SWARM])
    x = r.shrine(14, 12)
    x = r.temple(40, 12)
    m.lever(x + 3, M - 6, 'g1')
    m.gate(x + 39, M - 12, 12, 'g1')
    r.pack(x, 40, M, [SHIELD, SHIELD, ARCH, HUSK], 4, [SWARM, SWARM])
    m.chest(x + 36, M - 6)
    x = r.shaft_down(15, 16)
    x = r.sand_hall(40, [(8, 5), (20, 6), (31, 5)], 12)
    r.pack(x, 40, L, [SCORP, SHIELD, ARCH], 3, [SWARM])
    m.chest(x + 22, L - 4)
    x = r.shrine(14, 12)
    x = r.corridor(8, 12)
    x = r.climb(30, 15)
    m.chest(x + 3, L - 9)
    x = r.temple(44, 12)
    r.pack(x, 44, U, [SHIELD, ARCH, HUSK, SHIELD, ARCH], 5, [SWARM, SWARM, SWARM])
    m.chest(x + 40, U - 6)
    x = r.shrine(14, 12)
    x = r.shaft_down(15, 16)
    x = r.arena(36, 12, 'last nave')
    r.pack(x, 36, M, [SHIELD, SHIELD, ARCH, HUSK], 4, [SWARM, SWARM])
    x = r.exit_hall(16, 12)
    m.say(x + 3, M, 'Beyond the sanctum: the king\'s road, and the gate.')
    return finish(m, r, F, 12, 3, [(2, 'crack'), (0, 'fake')], memory='carving')


# ============================================================================ 1-8
def bridges() -> Map:
    """1-8 Sandstorm Bridges.
    Pacing: intro -> first bridge (wind) -> tower -> second bridge with crumbling planks -> rest ->
    the long drop -> third bridge (head wind, bats) -> climb -> final bridge (gusts + gaps) -> exit.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('bridges', 560, 56, F, S, 81, sky=True, foes=[JACK, ARCH, COBRA, HUSK, ARCH])
    x = r.corridor(18)
    spawn(m, x + 3, S)
    m.say(x + 8, S, 'The wind wants you in the abyss. Jump with it, not against it.')

    def span(w, gaps, force, period, offset, bats=2):
        f = r.f
        bx = r.bridge(w, 14, gaps=gaps)
        m.wind(bx + 8, f - 8, w - 14, 8, force, period, offset)
        for i in range(bats):
            m.flyer(BAT, bx + 14 + (w - 28) * i // max(1, bats - 1 or 1), f - 5)
        m.chest(bx + 5, f + 14)
        return bx

    span(46, ((12, 3, 'gap'), (24, 4, 'crumble'), (31, 3, 'gap')), -170, 3600, 0)
    x = r.corridor(10)
    m.enemy(ARCH, x + 6, S)
    x = r.shrine(14)
    x = r.shaft_down(12, 15)
    m.say(x + 1, S, 'Down into the gorge. The wind is stronger below.')
    x = r.corridor(8)
    span(52, ((10, 3, 'gap'), (20, 5, 'crumble'), (31, 4, 'gap'), (37, 3, 'crumble')), 190, 3000, 800)
    x = r.corridor(10)
    m.enemy(JACK, x + 5, C)
    x = r.shrine(14)
    x = r.climb(12, 13, 'tower')
    x = r.corridor(8)
    m.enemy(ARCH, x + 5, S)
    span(50, ((11, 3, 'gap'), (22, 4, 'crumble'), (33, 3, 'gap')), -210, 2800, 1300, 3)
    x = r.shrine(14)
    x = r.shaft_down(12, 15)
    x = r.corridor(8)
    span(54, ((10, 3, 'gap'), (19, 4, 'crumble'), (29, 3, 'gap'), (38, 5, 'crumble')), -230, 2600, 400, 3)
    x = r.corridor(8)
    m.enemy(ARCH, x + 5, C)
    x = r.shrine(14)
    x = r.climb(12, 13, 'tower')
    x = r.arena(34, 9, 'landing')
    r.pack(x, 34, S, [HUSK, ARCH, JACK, COBRA], 4)
    m.chest(x + 17, S - 7)
    x = r.exit_hall(16)
    return finish(m, r, F, 9, 3, [(2, 'crack'), (2, 'fake')])


# ============================================================================ 1-9
def road() -> Map:
    """1-9 The King's Road.
    Pacing: all of it in one march. Gate approach (stalls, rooftops) -> a temple hall -> a bridge ->
    cellars -> climb -> soldiers' street -> rest -> Sefa warns of the Warden -> exit to the gate.
    """
    F = [20, 32, 44]
    S, C, D = F
    m, r = begin('road', 600, 56, F, S, 91, sky=True, foes=[SHIELD, ARCH, HUSK, JACK, COBRA])
    x = r.corridor(18)
    spawn(m, x + 3, S)
    r.loot(x, 18, S, 1)
    x = r.stalls(46)
    m.enemy(SHIELD, x + 10, S)
    m.enemy(ARCH, x + 21, S)
    m.enemy(HUSK, x + 31, S)
    m.enemy(JACK, x + 40, S)
    x = r.pit_run(40, [(6, 6), (17, 7), (29, 6)], label='rooftops')
    x = r.stalls(46)
    m.enemy(SHIELD, x + 10, S)
    m.enemy(ARCH, x + 21, S)
    m.enemy(COBRA, x + 31, S)
    m.chest(x + 21, S)
    x = r.shrine(14)
    x = r.temple(40, 12)
    m.lever(x + 3, S - 6, 'g1')
    m.gate(x + 39, S - 12, 12, 'g1')
    r.pack(x, 40, S, [SHIELD, HUSK, ARCH, SHIELD], 4)
    m.chest(x + 36, S - 6)
    x = r.bridge(46, 14, gaps=((12, 3, 'gap'), (24, 4, 'crumble'), (31, 3, 'gap')))
    m.wind(x + 8, S - 8, 30, 8, -190, 3200, 0)
    m.flyer(BAT, x + 18, S - 5)
    m.chest(x + 5, S + 14)
    x = r.shrine(14)
    x = r.shaft_down(12, 15)
    x = r.sand_hall(40, [(8, 6), (20, 6), (31, 5)], 9)
    r.pack(x, 40, C, [SCORP, SHIELD, ARCH], 3, [BAT])
    m.chest(x + 22, C - 4)
    x = r.trap_corridor(30, 9, label='cellar traps')
    for i, off in enumerate((8, 16, 23)):
        m.obj('spiketrap', x + off, C, w=3, h=1, offset=i * 800)
    r.pack(x, 30, C, [HUSK, SHIELD], 2)
    x = r.shrine(14)
    x = r.climb(12, 13, 'stair')
    x = r.stalls(48)
    m.enemy(SHIELD, x + 10, S)
    m.enemy(SHIELD, x + 21, S)
    m.enemy(ARCH, x + 31, S)
    m.enemy(ARCH, x + 42, S)
    m.chest(x + 31, S)
    x = r.pit_run(36, [(6, 6), (17, 6), (27, 5)], label='last rooftops')
    x = r.shrine(14)
    x = r.arena(36, 9, 'soldiers')
    r.pack(x, 36, S, [SHIELD, SHIELD, ARCH, HUSK, SHIELD], 5, [BAT])
    m.chest(x + 18, S - 7)
    x = r.corridor(14)
    m.obj('npc', x + 7, S, talk='road_warden')
    x = r.exit_hall(16)
    return finish(m, r, F, 9, 3, [(1, 'crack'), (2, 'fake')])


# ============================================================================ 1-10
def warden() -> Map:
    """1-10 The Hollow Warden.
    Pacing: approach (a short gauntlet) -> rest: shrine -> sealed three-tier arena, the Warden's two
    phases use all three tiers -> the way out opens: Sefa and the Ember Gate.
    """
    F = [16, 36, 52]
    U, M, L = F
    m, r = begin('warden', 280, 58, F, M, 101, foes=[SHIELD, ARCH, HUSK, SHIELD, ARCH])
    m.chest_range = (3, 14)
    x = r.wake_room(18, 9)
    spawn(m, x + 3, M)
    x = r.corridor(14, 9)
    x = r.hall(30, 9)
    r.pack(x, 30, M, [HUSK, SHIELD, ARCH], 3)
    m.chest(x + 27, M - 6)
    x = r.corridor(10, 9)
    x = r.trap_corridor(30, 9, label='gauntlet')
    for i, off in enumerate((8, 16)):
        m.obj('spiketrap', x + off, M, w=3, h=1, offset=i * 1000)
    r.pack(x, 30, M, [SHIELD, ARCH], 2)
    x = r.corridor(8, 9)
    x = r.shrine(16)
    m.say(x + 3, M, 'The Warden waits at the gate. Your commander, once.')
    m.obj('npc', x + 10, M, talk='road_warden')
    x = r.corridor(12, 9)
    ax = r.arena_x = r.x
    m.gate(ax, M - 16, 16, 'arena')
    x = r.boss_arena(60, 16)
    m.gate(x + 59, M - 16, 16, 'arena')
    m.obj('arena', x, M - 16, w=60, h=16)
    m.enemy('hollow_warden', x + 40, M)
    for off, per, o in ((14, 3600, 0), (46, 3600, 1800)):
        m.firejet(x + off, M, 3, per, o)
    m.coins(range(x + 8, x + 12, 2), M - 4, 1)
    m.chest(x + 30, M - 11)
    x = r.corridor(8, 9)
    x = r.exit_hall(18, 9)
    m.obj('npc', x + 6, M, talk='warden_gate')
    return finish(m, r, F, 9, 1, [(2, 'crack'), (0, 'fake')])


ALL = {f.__name__: f for f in (tomb2, tomb3, market1, market2, temple1, temple2, bridges, road, warden)}

if __name__ == '__main__':
    names = sys.argv[1:] or list(ALL)
    for n in names:
        ALL[n]().save()
