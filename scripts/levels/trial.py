"""Trial of the Sands: short rooms picked at random, one life (src/data/index.ts TRIAL_ROOMS).

- trial   : the Ember Arena. Waves rise from four spawn stones (`spawner`); the exit opens when
            the waves are cleared. No pits, no spikes: the waves are the danger.
- sands1-6: compact gauntlets, each built around one idea (traps that hurt foes too, archers,
            quicksand, fire jets, a shield wall, falling stones). Reach the door to clear the room.
"""
from lib import Level


def trial():
    L = Level('trial')
    L.wall()  # 0-1
    L.run(38, 12)  # 2-39
    L.wall()  # 40-41
    L.obj('player_spawn', 21)
    L.platform(7, 9, 5)
    L.platform(30, 9, 5)
    L.platform(17, 6, 8)
    for x in (5, 13, 29, 37):
        L.obj('spawner', x)
    for x in (4, 14, 27, 38):
        L.obj('torch', x, 7)
    L.obj('exit', 21, 6)  # on the high ledge: opens when the arena is clear
    L.save()


def sands1():
    """Spike lane: lure the husks over the spikes."""
    L = Level('sands1')
    L.wall()
    L.run(10, 12)  # 2-11
    L.obj('player_spawn', 4)
    L.obj('torch', 8, 7)
    L.run(4, None)  # 12-15
    L.run(10, 12)  # 16-25
    L.enemy('sand_husk', 22)
    L.obj('spiketrap', 18, 12, w=3, h=1, offset=0)
    L.run(3, None)  # 26-28
    L.run(12, 12)  # 29-40
    L.enemy('sand_husk', 34)
    L.enemy('dune_scorpion', 38)
    L.obj('pot', 31)
    L.run(6, 12)  # 41-46
    L.obj('exit', 44)
    L.wall()
    L.save()


def sands2():
    """Archer gallery: deflect the arrows home."""
    L = Level('sands2')
    L.wall()
    L.run(12, 12)  # 2-13
    L.obj('player_spawn', 4)
    L.platform(10, 9, 3)
    L.enemy('cursed_archer', 11, 9)
    L.run(10, 12)  # 14-23
    L.platform(18, 8, 4)
    L.enemy('cursed_archer', 20, 8)
    L.enemy('sand_husk', 16)
    L.run(4, None)  # 24-27
    L.run(14, 10)  # 28-41
    L.enemy('cursed_archer', 38)
    L.enemy('shieldbearer', 33)
    L.obj('torch', 31, 6)
    L.run(6, 10)  # 42-47
    L.obj('exit', 45)
    L.wall()
    L.save()


def sands3():
    """Quicksand crossing: jump the pits, or lead the scorpions in."""
    L = Level('sands3')
    L.wall()
    L.run(10, 12)  # 2-11
    L.obj('player_spawn', 4)
    L.sandpit(4, 12)  # 12-15
    L.run(6, 12)  # 16-21
    L.enemy('dune_scorpion', 19)
    L.sandpit(5, 12)  # 22-26
    L.run(8, 12)  # 27-34
    L.enemy('dune_scorpion', 32)
    L.platform(28, 9, 3)
    L.sandpit(4, 12)  # 35-38
    L.run(10, 12)  # 39-48
    L.enemy('sand_husk', 44)
    L.obj('exit', 47)
    L.wall()
    L.save()


def sands4():
    """Fire hall: time the jets, burn the foes."""
    L = Level('sands4')
    L.wall()
    L.run(46, 12)  # 2-47
    L.obj('player_spawn', 4)
    for i, x in enumerate((11, 17, 23, 29, 35)):
        L.firejet(x, height=4, period=2600, offset=i * 520)
    L.enemy('sand_husk', 20)
    L.enemy('sand_husk', 32)
    L.flyer(26, 5)
    L.platform(14, 8, 2)
    L.platform(26, 8, 2)
    L.obj('torch', 8, 7)
    L.obj('torch', 40, 7)
    L.obj('exit', 44)
    L.wall()
    L.save()


def sands5():
    """Shield wall: parry, or break them with the maul."""
    L = Level('sands5')
    L.wall()
    L.run(12, 12)  # 2-13
    L.obj('player_spawn', 4)
    L.run(14, 12)  # 14-27
    L.enemy('shieldbearer', 20)
    L.enemy('shieldbearer', 25)
    L.obj('pot', 15)
    L.run(3, None)  # 28-30
    L.run(14, 12)  # 31-44
    L.enemy('shieldbearer', 36)
    L.enemy('cursed_archer', 42)
    L.obj('spiketrap', 33, 12, w=2, h=1, offset=800)
    L.run(6, 12)  # 45-50
    L.obj('exit', 48)
    L.wall()
    L.save()


def sands6():
    """Collapsing hall: stones fall on whoever walks below."""
    L = Level('sands6')
    L.wall()
    L.run(44, 12)  # 2-45
    L.obj('player_spawn', 4)
    for x in (12, 18, 24, 30, 36):
        L.stone(x, 6)
    L.enemy('sand_husk', 21)
    L.enemy('dune_scorpion', 33)
    L.flyer(28, 4)
    L.obj('torch', 9, 7)
    L.obj('exit', 42)
    L.wall()
    L.save()


if __name__ == '__main__':
    for f in (trial, sands1, sands2, sands3, sands4, sands5, sands6):
        f()
