"""World 1 levels 2-10 (level 1 is scripts/gen-level1.py). Run: python scripts/levels/world1.py

Each level: teach one new idea -> test it -> twist it. 1-3 minutes, generous checkpoints, a secret
(cracked wall or hidden ledge) with the star, ~30 coins + pots.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lib import Level  # noqa: E402
import tomb1 as new_tomb1  # noqa: E402  (1-1 is built from room chunks: scripts/levels/tomb1.py)
import world1_v2  # noqa: E402  (1-2 .. 1-10: room chunks too)

TOP_ROW = 12


def tomb1():
    """1-1 The Waking Tomb: move, jump, attack, parry, down strike; a cracked wall and a fake wall."""
    L = Level('tomb1', height=24)
    L.wall()
    L.run(23, 12)  # 2-24 wake up
    L.run(3, 11)  # 25-27 steps
    L.run(4, 10)  # 28-31
    L.run(3, None)  # 32-34 spike pit
    L.run(16, 10)  # 35-50 first husk
    L.run(20, 12)  # 51-70 two husks, platform coins, high ledge
    L.run(4, 10)  # 71-74 husk on a raised block
    L.run(6, 10)  # 75-80 checkpoint
    L.run(4, None)  # 81-84 pit
    L.run(11, 10)  # 85-95
    L.run(5, 8)  # 96-100 archer plinth
    L.run(4, 10)  # 101-104
    L.run(18, 12)  # 105-122 husk + archer
    L.run(5, 12)  # 123-127
    L.run(13, 8)  # 128-140 block with a secret chamber
    L.run(4, None)  # 141-144 pit
    L.run(16, 10)  # 145-160 final fight
    L.run(9, 10)  # 161-169
    L.wall()
    for px, row, w in ((56, 9, 4), (62, 6, 3), (118, 9, 5), (125, 10, 2), (153, 8, 2), (157, 6, 4)):
        L.platform(px, row, w)
    L.carve(129, 10, 6, 2)
    L.crack(128, 9, 1, 3)
    L.obj('player_spawn', 4)
    L.say(7, 'Here sleep the Oathguard. May the drought never wake them.')
    L.npc(11, 'tomb1_wake')
    L.coins([11, 13, 15, 17, 19, 21])
    L.obj('torch', 5, 7)
    L.obj('torch', 16, 7)
    L.obj('torch', 30, 6)
    L.coins([26, 29])
    L.obj('coin', 32, 8)
    L.obj('coin', 33, 7)
    L.obj('coin', 34, 8)
    L.say(37, 'The rain came. Azhar took the people as payment.')
    L.obj('pot', 40)
    L.say(42, 'They flash before they strike. Meet the blow: {parry}. Then cut deep.')
    L.enemy('sand_husk', 45)
    L.obj('pot', 49)
    L.obj('torch', 47, 6)
    L.enemy('sand_husk', 60)
    L.enemy('sand_husk', 67)
    L.coins([56, 57, 58, 59], row=8)
    L.coins([62, 63, 64], row=5)
    L.obj('pot', 53)
    L.obj('torch', 64, 8)
    L.say(70, 'Strike from above: hold {down} and {attack} in the air.')
    L.enemy('sand_husk', 73)
    L.obj('checkpoint', 77)
    L.say(79, 'His fire lives in an oath that was never finished.')
    for tx, row in ((81, 7), (82, 6), (83, 6), (84, 7)):
        L.obj('coin', tx, row)
    L.coins([87, 89, 91])
    L.obj('torch', 90, 6)
    L.say(88, 'Cut an arrow, or meet it with {parry}: it flies home to the archer.')
    L.enemy('cursed_archer', 98)
    L.obj('pot', 102)
    L.obj('pot', 107)
    L.enemy('sand_husk', 112)
    L.enemy('cursed_archer', 120, 9)
    L.obj('torch', 110, 7)
    L.say(123, 'Strike hard where the stone is weak.')
    L.obj('secret', 129, 10, w=6, h=2)
    L.chest(133, 12, secret=True)
    L.coins([130, 131, 132], row=11)
    L.say(134, "The king's name was cut from every wall. The city remembers.", row=12)
    for tx, row in ((141, 6), (142, 5), (143, 5), (144, 6)):
        L.obj('coin', tx, row)
    L.enemy('sand_husk', 150)
    L.enemy('sand_husk', 155)
    L.enemy('cursed_archer', 159, 6)
    L.obj('pot', 147)
    L.obj('torch', 152, 6)
    L.say(163, 'Ur-Saba sleeps below. Climb, last of the Oathguard.')
    L.obj('exit', 167)
    L.say(74, 'Some walls are only sand and memory. Walk into them.')
    L.extras()
    L.save()


def tomb2():
    """Halls of the Sleepers: timed spike traps, first Ash Strike, a hollow wall."""
    L = Level('tomb2', height=24)
    L.wall()
    L.run(20, 12)  # 2-21
    L.obj('player_spawn', 4)
    L.say(7, 'Each blow feeds the ember in your arm. {dash} to dash through danger.')
    L.obj('torch', 6, 7)
    L.obj('torch', 16, 7)
    L.coins(range(10, 21, 2))
    L.run(18, 12)  # 22-39 spike trap lesson
    L.say(23, 'The floor remembers the drought. Watch it breathe.')
    L.obj('spiketrap', 26, 12, w=3, h=1, offset=0)
    L.obj('spiketrap', 32, 12, w=3, h=1, offset=1200)
    L.coins([27, 33], row=10)
    L.coins([37, 38])
    L.run(16, 12)  # 40-55 two husks
    L.obj('pot', 42)
    L.enemy('sand_husk', 47)
    L.enemy('sand_husk', 53)
    L.stone(50, 7)  # lure the husks under it
    L.platform(44, 9, 4)
    L.coins(range(44, 48), row=8)
    L.run(3, None)  # 56-58
    L.arc(56, 3, 7)
    L.run(14, 10)  # 59-72 archer on the far side
    L.obj('checkpoint', 61)
    L.coins([63, 65, 67])
    L.enemy('cursed_archer', 71)
    L.obj('torch', 66, 6)
    L.run(22, 12)  # 73-94 Ash Strike lesson: a crowd
    L.say(76, 'When the ash burns full, let it out.  {ash}')
    L.enemy('sand_husk', 83)
    L.enemy('sand_husk', 87)
    L.enemy('sand_husk', 91)
    L.obj('pot', 79)
    L.obj('pot', 93)
    L.obj('torch', 85, 7)
    L.run(16, 12)  # 95-110 traps under an archer
    L.obj('spiketrap', 97, 12, w=4, h=1, offset=500)
    L.obj('spiketrap', 104, 12, w=4, h=1, offset=1900)
    L.platform(100, 9, 5)
    L.enemy('cursed_archer', 102, 9)
    L.coins([98, 105], row=10)
    L.run(3, 12)  # 111-113
    L.say(112, 'A hollow sound behind the stone.')
    L.run(14, 9)  # 114-127 block with a secret chamber
    L.crack(114, 10, 1, 2)
    L.carve(115, 10, 6, 2)
    L.obj('secret', 115, 10, w=6, h=2)
    L.obj('star', 119, 12)
    L.coins([116, 117, 118], row=11)
    L.say(120, 'The Oathguard slept here, in rows, like seeds.', row=12)
    L.coins([123, 125])
    L.run(16, 9)  # 128-143
    L.enemy('sand_husk', 132)
    L.enemy('sand_husk', 136)
    L.enemy('cursed_archer', 142)
    L.obj('pot', 129)
    L.run(10, 9)  # 144-153
    L.say(146, 'Below the halls, the vaults. Below the vaults, the king.')
    L.obj('exit', 150)
    L.wall()
    L.extras()
    L.save()


def tomb3():
    """The Maul Vault: get the Stone Maul, smash walls, crack Shieldbearers."""
    L = Level('tomb3', height=24)
    L.wall()
    L.run(18, 12)  # 2-19
    L.obj('player_spawn', 4)
    L.say(8, 'The vault of the Oathguard. Their weapons wait for hands.')
    L.npc(12, 'tomb3_vault')
    L.obj('shrine', 14, weapon='maul')
    L.obj('torch', 11, 7)
    L.obj('torch', 17, 7)
    L.run(10, 12)  # 20-29 first wall to smash
    L.crack(24, 9, 1, 3)
    L.say(21, 'Swing the maul. Stone remembers who broke it.')
    L.coins([26, 27, 28])
    L.run(16, 12)  # 30-45 shieldbearer lesson
    L.say(31, 'Their shields stop a blade. Not a maul.')
    L.enemy('shieldbearer', 40)
    L.obj('pot', 34)
    L.obj('pot', 44)
    L.obj('torch', 38, 7)
    L.run(3, None)  # 46-48
    L.arc(46, 3, 8)
    L.run(14, 11)  # 49-62
    L.obj('checkpoint', 51)
    L.enemy('sand_husk', 56)
    L.enemy('sand_husk', 60)
    L.platform(54, 8, 4)
    L.coins(range(54, 58), row=7)
    L.run(12, 11)  # 63-74 shield + archer
    L.crack(64, 8, 1, 3)
    L.enemy('shieldbearer', 70)
    L.platform(72, 8, 3)
    L.enemy('cursed_archer', 73, 8)
    L.coins([66, 68])
    L.run(4, None)  # 75-78
    L.arc(75, 4, 7)
    L.run(18, 12)  # 79-96
    L.obj('pot', 81)
    L.enemy('shieldbearer', 88)
    L.enemy('sand_husk', 93)
    L.say(84, 'The king sealed the vault. The king feared his own guard.')
    L.run(4, 12)  # 97-100
    L.run(16, 8)  # 101-116 high block, secret under it
    L.platform(97, 9, 2)
    L.crack(101, 10, 1, 2)
    L.carve(102, 10, 7, 2)
    L.obj('secret', 102, 10, w=7, h=2)
    L.obj('star', 107, 12)
    L.coins([103, 104, 105], row=11)
    L.coins([110, 112, 114])
    L.enemy('sand_husk', 113)
    L.run(3, 10)  # 117-119
    L.run(18, 12)  # 120-137 finale: two shields
    L.obj('checkpoint', 121)
    L.enemy('shieldbearer', 128)
    L.enemy('shieldbearer', 134)
    L.obj('pot', 124)
    L.obj('pot', 131)
    L.coins([125, 127, 129])
    L.run(10, 12)  # 138-147
    L.crack(139, 9, 1, 3)
    L.obj('exit', 145)
    L.say(142, 'Up, into the buried city.')
    L.wall()
    L.extras(animals=1)
    L.save()


def market1():
    """Collapsed Market (outdoors): Dune Scorpions and crumbling ground."""
    L = Level('market1', height=24, ceiling=False)
    L.wall()
    L.run(18, 12)  # 2-19
    L.obj('player_spawn', 4)
    L.say(8, 'Ur-Saba\'s market. Buried in a single night.')
    L.npc(12, 'market1_bargain')
    L.coins(range(10, 19, 2))
    L.obj('pot', 15)
    L.obj('pot', 17)
    L.run(6, 12)  # 20-25
    L.say(21, 'The scorpions raise their tails before they strike.')
    L.sandpit(4, 12)  # 26-29 quicksand: jump over, or lure the scorpion in
    L.run(6, 12)  # 30-35 first scorpion
    L.enemy('dune_scorpion', 32)
    L.obj('pot', 34)
    L.run(5, None)  # 36-40 crumbling bridge
    L.obj('crumble', 36, 11, w=5, h=1)
    L.coins(range(36, 41), row=10)
    L.run(14, 12)  # 41-54
    L.obj('checkpoint', 43)
    L.enemy('dune_scorpion', 49)
    L.enemy('dune_scorpion', 53)
    L.platform(46, 9, 3)
    L.coins([46, 47, 48], row=8)
    L.run(12, 10)  # 55-66 rooftops
    L.enemy('cursed_archer', 64)
    L.obj('pot', 57)
    L.coins([58, 60])
    L.run(6, None)  # 67-72 crumble hop
    L.obj('crumble', 68, 10, w=2, h=1)
    L.obj('crumble', 71, 9, w=1, h=1)
    L.arc(67, 6, 6)
    L.run(16, 9)  # 73-88
    L.enemy('sand_husk', 78)
    L.enemy('dune_scorpion', 84)
    L.obj('pot', 75)
    L.say(80, 'They sold water here, once. Then they sold names.')
    L.run(4, 11)  # 89-92
    L.run(18, 12)  # 93-110
    L.obj('checkpoint', 95)
    L.enemy('dune_scorpion', 101)
    L.enemy('shieldbearer', 106)
    L.enemy('dune_scorpion', 109)
    L.coins([98, 100, 102])
    # hidden ledge secret: high platforms going back left
    L.platform(103, 9, 2)
    L.platform(99, 6, 2)
    L.platform(94, 3, 3)
    L.obj('star', 95, 3)
    L.obj('secret', 94, 1, w=3, h=2)
    L.coins([96], row=2)
    L.run(4, None)  # 111-114
    L.arc(111, 4, 8)
    L.run(16, 12)  # 115-130
    L.enemy('dune_scorpion', 120)
    L.enemy('cursed_archer', 129)
    L.obj('pot', 117)
    L.obj('pot', 125)
    L.run(10, 12)  # 131-140
    L.say(133, 'The temple stands beyond. Where the bargain was made.')
    L.obj('exit', 138)
    L.wall()
    L.extras(animals=2)
    L.save()


def market2():
    """Market Depths: the Oath Javelins, levers and gates, sniping archers."""
    L = Level('market2', height=24, ceiling=False)
    L.wall()
    L.run(16, 12)  # 2-17
    L.obj('player_spawn', 4)
    L.obj('shrine', 10, weapon='javelins')
    L.say(13, 'Throw true. Walk over a fallen javelin to take it back.')
    L.npc(9, 'market2_trial')
    L.run(4, None)  # 18-21 lever across a pit
    L.run(12, 12)  # 22-33
    L.obj('gate', 28, 8, w=1, h=4, group='g1')
    L.platform(31, 9, 1)  # floating ledge: walk under it once the gate is open
    L.obj('lever', 31, 9, group='g1')
    L.say(24, 'A lever beyond the gate. Jump, and throw while you are in the air.')
    L.arc(18, 4, 8)
    L.run(14, 12)  # 34-47
    L.obj('checkpoint', 35)
    L.enemy('cursed_archer', 45)
    L.enemy('dune_scorpion', 41)
    L.coins([37, 39, 43])
    L.run(4, None)  # 48-51
    L.run(14, 9)  # 52-65 archer nest above
    L.arc(48, 4, 6)
    L.enemy('shieldbearer', 58)
    L.platform(62, 6, 3)
    L.enemy('cursed_archer', 63, 6)
    L.obj('pot', 54)
    L.say(56, 'A shield turns a javelin. Strike its back, or break it.')
    L.run(16, 12)  # 66-81 gate puzzle: lever high on a column
    L.obj('gate', 79, 8, w=1, h=4, group='g2')
    L.platform(72, 9, 1)
    L.obj('lever', 72, 9, group='g2')
    L.enemy('dune_scorpion', 70)
    L.coins([68, 75, 77])
    L.run(14, 12)  # 82-95
    L.obj('checkpoint', 83)
    L.enemy('sand_husk', 88)
    L.enemy('sand_husk', 92)
    L.obj('pot', 86)
    # secret vault behind a gate whose lever hides on a far ledge
    L.run(12, 9)  # 96-107
    L.carve(96, 10, 8, 2)
    L.obj('gate', 96, 10, w=1, h=2, group='vault')
    L.obj('secret', 97, 10, w=7, h=2)
    L.obj('star', 102, 12)
    L.coins([99, 100, 101], row=11)
    L.coins([104, 106])
    L.run(3, None)  # 108-110
    L.run(14, 9)  # 111-124
    L.obj('lever', 123, 9, group='vault')
    L.say(115, 'Something clicks far behind you, if you are clever.')
    L.enemy('shieldbearer', 117)
    L.enemy('cursed_archer', 121)
    L.arc(108, 3, 6)
    L.run(14, 12)  # 125-138
    L.enemy('dune_scorpion', 130)
    L.enemy('dune_scorpion', 135)
    L.obj('pot', 127)
    L.obj('pot', 133)
    L.run(8, 12)  # 139-146
    L.obj('exit', 144)
    L.wall()
    L.extras(animals=2)
    L.save()


def temple1():
    """Temple of the Drought: Carrion Swarms, vertical climbs, traps."""
    L = Level('temple1', height=24)
    L.wall()
    L.run(16, 12)  # 2-17
    L.obj('player_spawn', 4)
    L.say(8, 'Here the king knelt, and Azhar answered.')
    L.npc(12, 'temple1_gates')
    L.obj('torch', 6, 7)
    L.obj('torch', 14, 7)
    L.coins(range(9, 17, 2))
    L.run(16, 12)  # 18-33 first swarm
    L.say(19, 'The carrion birds screech before they dive.')
    L.flyer(28, 6)
    L.obj('pot', 22)
    L.obj('pot', 31)
    L.run(10, 10)  # 34-43 climb
    L.platform(40, 7, 3)
    L.coins([40, 41, 42], row=6)
    L.run(12, 7)  # 44-55
    L.obj('checkpoint', 45)
    L.flyer(52, 3)
    L.enemy('sand_husk', 53)
    L.run(4, None)  # 56-59
    L.arc(56, 4, 4)
    L.run(16, 9)  # 60-75 traps + swarm
    L.obj('spiketrap', 63, 9, w=3, h=1, offset=0)
    L.obj('spiketrap', 69, 9, w=3, h=1, offset=1500)
    L.firejet(66, height=3, period=2800)
    L.flyer(70, 4)
    L.coins([66, 67, 73])
    L.run(14, 12)  # 76-89
    L.enemy('cursed_archer', 88)
    L.enemy('sand_husk', 82)
    L.firejet(85, height=3, period=3200, offset=1000)
    L.obj('pot', 78)
    L.say(80, 'Rain fell for a year. Then the people were gone.')
    L.run(14, 12)  # 90-103 secret above
    L.obj('checkpoint', 91)
    L.platform(95, 9, 2)
    L.platform(98, 6, 2)
    L.block(101, 2, 5, 2)  # ceiling alcove
    L.crack(100, 4, 1, 2)
    L.carve(101, 4, 5, 2)
    L.platform(101, 6, 5)
    L.obj('secret', 101, 4, w=5, h=2)
    L.obj('star', 104, 6)
    L.coins([102, 103], row=5)
    L.flyer(97, 4)
    L.run(16, 12)  # 104-119 finale
    L.flyer(110, 6)
    L.flyer(116, 5)
    L.enemy('sand_husk', 113)
    L.enemy('dune_scorpion', 117)
    L.obj('pot', 106)
    L.run(10, 12)  # 120-129
    L.obj('exit', 127)
    L.say(123, 'Deeper still, the sanctum.')
    L.wall()
    L.extras(animals=2)
    L.save()


def temple2():
    """The Sanctum: everything so far, mixed; crumbling floors over spikes."""
    L = Level('temple2', height=24)
    L.wall()
    L.run(14, 12)  # 2-15
    L.obj('player_spawn', 4)
    L.say(8, 'The carrion birds remember every name.')
    L.obj('torch', 10, 7)
    L.coins([10, 12, 14])
    L.run(14, 12)  # 16-29
    L.enemy('shieldbearer', 22)
    L.flyer(26, 6)
    L.obj('pot', 18)
    L.run(6, None)  # 30-35 crumbles over spikes
    L.obj('crumble', 30, 11, w=2, h=1)
    L.obj('crumble', 33, 10, w=2, h=1)
    L.arc(30, 6, 7)
    L.run(14, 11)  # 36-49
    L.obj('checkpoint', 37)
    L.enemy('cursed_archer', 48)
    L.enemy('sand_husk', 43)
    L.obj('spiketrap', 40, 11, w=2, h=1, offset=800)
    L.run(16, 12)  # 50-65 gate + lever over spikes
    L.obj('gate', 63, 8, w=1, h=4, group='s1')
    L.platform(56, 8, 2)
    L.obj('lever', 57, 8, group='s1')
    L.enemy('dune_scorpion', 54)
    L.flyer(60, 5)
    L.coins([52, 58, 61])
    L.run(16, 12)  # 66-81
    L.enemy('shieldbearer', 72)
    L.enemy('shieldbearer', 78)
    L.obj('pot', 68)
    L.obj('pot', 80)
    L.say(70, 'Two shields: break one, the other turns. Use the ash.')
    L.run(4, None)  # 82-85
    L.arc(82, 4, 8)
    L.run(14, 10)  # 86-99
    L.obj('checkpoint', 87)
    L.flyer(93, 4)
    L.flyer(98, 3)
    L.coins([90, 92, 94])
    L.run(12, 12)  # 100-111 secret under the floor
    L.block(105, 9, 6, 3)
    L.crack(105, 10, 1, 2)
    L.carve(106, 10, 4, 2)
    L.obj('secret', 106, 10, w=4, h=2)
    L.obj('star', 108, 12)
    L.enemy('sand_husk', 102)
    L.say(103, 'This wall sounds hollow. Something glints within.')
    L.run(16, 12)  # 112-127 finale
    L.enemy('cursed_archer', 126)
    L.enemy('shieldbearer', 118)
    L.flyer(122, 5)
    L.enemy('dune_scorpion', 124)
    L.obj('pot', 114)
    L.coins([115, 117, 121])
    L.run(10, 12)  # 128-137
    L.obj('exit', 135)
    L.wall()
    L.extras(animals=2)
    L.save()


def bridges():
    """Sandstorm Bridges (outdoors): bottomless gaps, crumbling bridges, gusts of wind."""
    L = Level('bridges', height=24, ceiling=False)
    L.wall()
    L.run(16, 10)  # 2-17
    L.obj('player_spawn', 4)
    L.say(8, 'The wind wants you in the abyss. Lean into it.')
    L.coins([10, 12, 14])
    L.run(5, None, spikes=False)  # 18-22 first gap, wind
    L.obj('crumble', 19, 10, w=3, h=1)
    L.obj('wind', 16, 3, w=10, h=8, force=-170, period=3600, offset=0)
    L.coins([19, 20, 21], row=9)
    L.run(12, 10)  # 23-34
    L.obj('checkpoint', 24)
    L.flyer(31, 5)
    L.obj('pot', 28)
    L.run(4, None, spikes=False)  # 35-38
    L.arc(35, 4, 6)
    L.obj('wind', 33, 3, w=8, h=8, force=-200, period=3200, offset=900)
    L.run(10, 10)  # 39-48
    L.enemy('dune_scorpion', 45)
    L.run(8, None, spikes=False)  # 49-56 long bridge of crumbles
    L.obj('crumble', 49, 10, w=8, h=1)
    L.obj('wind', 48, 3, w=10, h=8, force=-150, period=4000, offset=400)
    L.coins(range(50, 56, 2), row=9)
    L.run(12, 10)  # 57-68
    L.obj('checkpoint', 58)
    L.enemy('shieldbearer', 64)
    L.flyer(66, 5)
    L.run(4, None, spikes=False)  # 69-72
    L.arc(69, 4, 6)
    L.run(10, 8)  # 73-82 high step
    L.platform(70, 9, 1)
    L.enemy('cursed_archer', 81)
    L.coins([75, 77])
    # secret: a lone pillar out in the storm
    L.platform(86, 5, 2)
    L.obj('star', 87, 5)
    L.obj('secret', 86, 3, w=2, h=2)
    L.run(6, None, spikes=False)  # 83-88
    L.obj('crumble', 84, 8, w=1, h=1)
    L.run(14, 10)  # 89-102
    L.obj('wind', 82, 2, w=10, h=8, force=170, period=3000, offset=0)
    L.enemy('dune_scorpion', 94)
    L.flyer(99, 5)
    L.obj('pot', 91)
    L.say(92, 'Ur-Saba\'s bridges carried caravans. Now they carry ash.')
    L.run(5, None, spikes=False)  # 103-107
    L.obj('crumble', 104, 10, w=3, h=1)
    L.obj('wind', 102, 3, w=8, h=8, force=-210, period=2800, offset=1300)
    L.run(14, 10)  # 108-121
    L.obj('checkpoint', 109)
    L.flyer(115, 4)
    L.flyer(119, 6)
    L.enemy('sand_husk', 117)
    L.coins([111, 113])
    L.run(10, 10)  # 122-131
    L.obj('exit', 129)
    L.wall()
    L.extras(animals=2)
    L.save()


def road():
    """The King's Road (outdoors): the gauntlet, every enemy, three checkpoints."""
    L = Level('road', height=24, ceiling=False)
    L.wall()
    L.run(14, 12)  # 2-15
    L.obj('player_spawn', 4)
    L.say(8, 'The King\'s Road. Every soldier of Ur-Saba still stands on it.')
    L.coins([10, 12, 14])
    L.run(18, 12)  # 16-33
    L.enemy('sand_husk', 22)
    L.enemy('sand_husk', 26)
    L.enemy('cursed_archer', 32)
    L.obj('pot', 18)
    L.obj('pot', 29)
    L.run(4, None)  # 34-37
    L.arc(34, 4, 8)
    L.run(16, 12)  # 38-53
    L.obj('checkpoint', 39)
    L.enemy('shieldbearer', 46)
    L.enemy('dune_scorpion', 51)
    L.flyer(49, 6)
    L.obj('spiketrap', 42, 12, w=2, h=1, offset=0)
    L.run(14, 10)  # 54-67
    L.enemy('cursed_archer', 66)
    L.enemy('shieldbearer', 61)
    L.coins([56, 58, 60])
    L.run(5, None)  # 68-72
    L.obj('crumble', 69, 10, w=3, h=1)
    L.run(16, 12)  # 73-88
    L.obj('checkpoint', 74)
    L.flyer(80, 5)
    L.flyer(85, 4)
    L.enemy('dune_scorpion', 82)
    L.enemy('dune_scorpion', 87)
    L.obj('pot', 77)
    L.say(78, 'He gave them to the fire so the fields would drink.')
    L.run(16, 12)  # 89-104 secret: wall at the roadside
    L.crack(97, 10, 1, 2)
    L.block(97, 9, 6, 1)
    L.block(102, 10, 1, 2)
    L.obj('secret', 98, 10, w=4, h=2)
    L.obj('star', 100, 12)
    L.coins([99, 101], row=11)
    L.enemy('shieldbearer', 93)
    L.enemy('sand_husk', 104)
    L.run(4, None)  # 105-108
    L.arc(105, 4, 8)
    L.run(18, 12)  # 109-126 final gauntlet
    L.obj('checkpoint', 110)
    L.enemy('shieldbearer', 116)
    L.enemy('shieldbearer', 120)
    L.enemy('cursed_archer', 125)
    L.flyer(118, 5)
    L.obj('pot', 113)
    L.obj('pot', 123)
    L.say(114, 'One more gate. One more oath.')
    L.npc(117, 'road_warden')
    L.run(12, 12)  # 127-138
    L.coins([128, 130, 132, 134])
    L.obj('exit', 136)
    L.wall()
    L.extras(animals=3)
    L.save()


def warden():
    """The Hollow Warden: approach, checkpoint, sealed arena, the duel."""
    L = Level('warden', height=24)
    L.wall()
    L.run(14, 12)  # 2-15
    L.run(12, 9)  # 16-27 raised hall with a cracked chamber
    L.crack(16, 10, 1, 2)
    L.carve(17, 10, 5, 2)
    L.obj('secret', 17, 10, w=5, h=2)
    L.chest(20, 12, secret=True)
    L.secret_block(8, 12)  # a fake-wall room over the approach
    L.obj('player_spawn', 4)
    L.say(9, 'Commander of the Oathguard. Bound to Azhar. Set him free.')
    L.obj('torch', 7, 7)
    L.obj('torch', 18, 7)
    L.obj('pot', 13)
    L.obj('pot', 15)
    L.obj('checkpoint', 22)
    L.coins([11, 12, 16, 17])
    L.run(36, 12)  # 28-63 arena
    L.obj('gate', 28, 8, w=1, h=4, group='arena')
    L.obj('gate', 62, 8, w=1, h=4, group='arena')
    L.obj('arena', 30, 6, w=30, h=6)
    L.enemy('hollow_warden', 50)
    L.obj('torch', 34, 6)
    L.obj('torch', 45, 6)
    L.obj('torch', 56, 6)
    L.run(8, 12)  # 64-71
    L.obj('exit', 68)
    L.npc(65, 'warden_gate')
    L.wall()
    L.extras()
    L.save()


if __name__ == '__main__':
    # the old run-based builders above are kept for reference only; World 1 is built from room chunks now
    # World 1 is being rebuilt as 'The Years of Light' (world1_v3.py); the tomb levels (tomb1 / tomb2 / tomb3) are archived
    # in archive/maps and no longer generated. The rest of the old levels stay until Stage 5B / 5C replace them.
    import world1_v3  # noqa: E402
    for name in world1_v3.ALL:
        world1_v3.ALL[name]().save()
    for name in world1_v2.ALL:
        if name not in ('tomb2', 'tomb3'):
            world1_v2.ALL[name]().save()
