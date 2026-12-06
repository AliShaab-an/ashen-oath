"""1-1  The Waking Tomb (room-chunk build). Run: python scripts/levels/tomb1.py

The tomb is four stories tall (floor rows 13 / 25 / 37 / 49). The route weaves between three of them;
everything the route does not use is filled with annex rooms (auto_fill) and linked by climbable shafts.

Pacing script (about 3 minutes for a first run, 6+ for everything):
  MAIN  (row 25)   intro: wake, Sefa, walk, first jump gaps                           x   2 -  69
        teach combat: a nave with balconies, husks, a bat                              x  70 - 101
        rest: shrine (checkpoint 1)                                                    x 110 - 123
        teach parry: archer gallery (upper wooden walk or the floor below)             x 124 - 161
        twist: a long drop into the lower story                                        x 170 - 185
  LOWER (row 37)   test: trap corridor (spike plates, fire, falling stone)             x 186 - 221
        set piece: the sand hall, quicksand with scorpions and bats                    x 228 - 267
        rest: shrine (checkpoint 2)                                                    x 274 - 287
  UPPER (row 13)   climb the 24-row tower (secret B behind a false wall)               x 296 - 310
        set piece: the broken rope bridge over the chasm, bats, a moving stone         x 321 - 362
        rest: shrine (checkpoint 3)                                                    x 373 - 386
  MAIN  a drop back down, the finale arena (shieldbearer), the exit                    x 393 - 470
  Secret A: a cracked wall at the end of a room in the deepest story.
  Shortcut: from the tower top a cracked wall opens a corridor and a long drop back to shrine 2.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rooms import B_CRYPT, B_SHAFT, B_TOMB, BRICK, CRACK, ONEWAY, ROCK, Map, Route  # noqa: E402

W, H = 520, 52
FLOORS = [13, 25, 37, 49]
U, M, L, D = FLOORS


def build() -> Map:
    m = Map('tomb1', W, H, seed=11)
    r = Route(m, 2, M)

    # ------------------------------------------------------------ intro
    x = r.wake_room(22)
    m.obj('player_spawn', x + 3, M)
    m.say(x + 7, M, 'Here sleep the Oathguard. May the drought never wake them.')
    m.obj('npc', x + 11, M, talk='tomb1_wake')
    m.coins(range(x + 12, x + 21, 2), M)
    m.pot(x + 19, M)

    x = r.corridor(10)
    m.say(x + 3, M, 'Jump: {jump}. Press it again in the air for a second jump.')
    m.coins([x + 6, x + 8], M)

    x = r.pit_run(24, [(6, 3), (15, 5)])
    m.say(x + 2, M, 'The rain came. Azhar took the people as payment.')
    m.coins([x + 21, x + 22], M)

    x = r.corridor(12)
    m.say(x + 2, M, 'They flash before they strike. Meet the blow: {parry}. Then cut deep.')
    m.enemy('sand_husk', x + 8, M)
    m.pot(x + 4, M)
    m.pot(x + 11, M)

    # ------------------------------------------------------------ the nave
    x = r.hall(32)
    hx = x
    m.enemy('sand_husk', hx + 13, M)
    m.enemy('sand_husk', hx + 19, M)
    m.enemy('cursed_archer', hx + 25, M - 6)  # right balcony
    m.flyer('tomb_bat', hx + 10, M - 6)
    m.coins(range(hx + 2, hx + 7), M - 6)  # left balcony
    m.chest(hx + 27, M - 6)
    m.pot(hx + 9, M)
    m.pot(hx + 29, M)
    m.say(hx + 1, M, 'Strike from above: hold {down} and {attack} in the air.')

    x = r.corridor(8)
    m.obj('heart', x + 4, M)

    x = r.shrine(14)  # checkpoint 1
    m.say(x + 2, M, 'His fire lives in an oath that was never finished.')

    # ------------------------------------------------------------ the archer gallery
    x = r.gallery(38)
    gx = x
    m.enemy('cursed_archer', gx + 14, M - 6)
    m.enemy('cursed_archer', gx + 22, M - 6)
    m.enemy('sand_husk', gx + 30, M)
    m.enemy('sand_husk', gx + 10, M)
    m.coins(range(gx + 10, gx + 26, 2), M - 6)
    m.chest(gx + 26, M - 6)
    m.say(gx + 5, M, 'Cut an arrow, or meet it with {parry}: it flies home to the archer.')
    m.pot(gx + 34, M)
    m.pot(gx + 3, M)

    x = r.corridor(8)
    m.enemy('sand_cobra', x + 5, M)

    # ------------------------------------------------------------ a long drop to the lower story
    x = r.shaft_down(12, 16)
    sx = x
    m.say(sx + 1, M, 'Some floors are only a promise. Let go.')
    m.chest(sx + 13, M + 6)  # on the wooden ledge half way down the right wall
    m.coins([sx + 7, sx + 8, sx + 9], M + 2, lift=0)
    m.flyer('tomb_bat', sx + 8, M + 6)

    # ------------------------------------------------------------ lower story: traps
    x = r.trap_corridor(36)
    tx = x
    m.obj('spiketrap', tx + 6, L, w=3, h=1, offset=0)
    m.obj('spiketrap', tx + 12, L, w=3, h=1, offset=1200)
    m.firejet(tx + 19, L, 3, 2800, 0)
    m.obj('stone', tx + 25, L - 5)
    m.enemy('sand_husk', tx + 28, L)
    m.enemy('sand_husk', tx + 32, L)
    m.coins([tx + 7, tx + 13], L, lift=4)
    m.say(tx + 3, L, 'The floor remembers the drought. Watch it breathe.')

    x = r.corridor(6)
    m.pot(x + 3, L)

    # ------------------------------------------------------------ set piece: the sand hall
    x = r.sand_hall(40, [(7, 5), (17, 7), (30, 5)])
    sh = x
    m.enemy('dune_scorpion', sh + 12, L)
    m.enemy('dune_scorpion', sh + 27, L)
    m.enemy('sand_husk', sh + 35, L)
    m.flyer('tomb_bat', sh + 20, L - 6)
    m.flyer('tomb_bat', sh + 31, L - 6)
    m.say(sh + 3, L, 'Sand takes the careless. Cross on the old planks, or lure foes into it.')
    m.chest(sh + 20, L - 4)  # on the plank over the long pit
    m.coins([sh + 8, sh + 9, sh + 10], L - 4, lift=2)

    x = r.corridor(6)
    x = r.shrine(14)  # checkpoint 2
    m.say(x + 2, L, 'Rest. The ember remembers where you stood.')

    x = r.corridor(8)
    # ------------------------------------------------------------ the tower
    x = r.climb(24, 15)
    tw = x
    m.flyer('tomb_bat', tw + 7, L - 10)
    m.flyer('tomb_bat', tw + 7, L - 18)
    m.chest(tw + 3, L - 9)  # on the third ledge, reached from the left
    m.coins([tw + 9, tw + 10, tw + 11], L - 12, lift=1)
    m.coins([tw + 2, tw + 3, tw + 4], L - 15, lift=1)
    m.say(tw + 2, L, 'Climb. The old watchtower still stands.')
    # secret B: a false wall on the right side at the fourth ledge
    row = L - 12
    m.put(tw + 15, row - 3, 1, 3, ROCK)
    m.carve(tw + 15, row - 3, 1, 3, B_SHAFT)
    m.obj('fakewall', tw + 15, row - 3, w=1, h=3)
    m.room(tw + 16, row - 4, 9, 4, B_CRYPT)
    m.obj('secret', tw + 16, row - 4, w=9, h=4)
    m.chest(tw + 21, row, secret=True)
    m.coins([tw + 18, tw + 19], row, lift=1)
    # the shortcut: a cracked wall on the left at the top opens a corridor and a drop back to shrine 2
    sc_w = 18
    m.ledge(tw + 1, U, 3, BRICK)
    m.room(tw - sc_w - 1, U - 9, sc_w, 9, B_TOMB)
    m.put(tw - 1, U - 3, 1, 3, CRACK)
    m.carve(tw - 1 - sc_w + 2, U, 3, L - 8 - U, B_SHAFT)  # the long drop to the shrine room
    m.torch(tw - 6, U - 4)
    m.say(tw - 10, U, 'A way home for the weary. It only goes down.')

    x = r.corridor(10)
    ux = x
    m.enemy('sand_husk', ux + 6, U)
    m.coins([ux + 3, ux + 5], U)
    m.pot(ux + 8, U)

    # ------------------------------------------------------------ set piece: the rope bridge
    x = r.bridge(42, 14, gaps=((11, 2, 'gap'), (23, 4, 'crumble'), (28, 3, 'gap')))
    bx = x
    m.flyer('tomb_bat', bx + 12, U - 4)
    m.flyer('tomb_bat', bx + 25, U - 5)
    m.flyer('tomb_bat', bx + 34, U - 4)
    m.arc(bx + 10, 5, U - 5)
    m.arc(bx + 22, 6, U - 6)
    m.chest(bx + 5, U + 14)  # the bottom pocket on the left
    m.coins([bx + 6, bx + 7], U + 14, lift=1)
    m.say(bx + 2, U, 'The bridge was cut in the last siege. Mind the gaps.')

    x = r.corridor(10)
    m.enemy('cursed_archer', x + 6, U)
    x = r.shrine(14)  # checkpoint 3
    m.say(x + 2, U, 'Ur-Saba sleeps below. One more floor, last of the Oathguard.')
    x = r.corridor(6)

    # ------------------------------------------------------------ the drop and the finale
    x = r.shaft_down(12, 16)
    m.coins([x + 7, x + 8, x + 9], U + 2, lift=0)
    x = r.corridor(6, label='gate')
    m.say(x + 1, M, 'Beyond this gate, the Hall of Oaths. Mind the shield.')
    x = r.arena(34)
    ax = x
    m.enemy('shieldbearer', ax + 18, M)
    m.enemy('sand_husk', ax + 10, M)
    m.enemy('sand_husk', ax + 26, M)
    m.enemy('cursed_archer', ax + 7, M - 4)
    m.enemy('cursed_archer', ax + 27, M - 4)
    m.flyer('tomb_bat', ax + 17, M - 8)
    m.chest(ax + 17, M - 7)  # on the high central ledge
    m.coins(range(ax + 6, ax + 11), M - 4, lift=1)
    m.pot(ax + 3, M)
    m.pot(ax + 30, M)

    x = r.exit_hall(18)
    m.say(x + 4, M, 'Ur-Saba sleeps below. Climb, last of the Oathguard.')
    m.coins(range(x + 3, x + 12, 2), M)
    m.crop(r.x + 2)

    # ------------------------------------------------------------ everything else: annex rooms
    m.auto_fill(FLOORS, chests=4, reserve=((3, 205, 220),))
    m.secret_pocket(D, 200, memory='toy_horse')  # secret A also holds the first memory of Nizar
    return m


if __name__ == '__main__':
    build().save()
