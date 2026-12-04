"""Trial of Embers: a sealed arena for the endless wave mode (gold farming, high scores).

Flat floor with three ledges so archers and divers can be dodged; enemies rise from four spawn
stones (`spawner` objects). No pits, no spikes: the waves are the danger.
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
    L.save()


if __name__ == '__main__':
    trial()
