# Ashen Oath — Roadmap

Every phase follows [GAME_DESIGN.md](GAME_DESIGN.md), which is the source of truth. A phase is
done only when its features work on desktop **and** iPhone (touch), the build has no errors,
and the **feel checklist** passes:

> tight controls · hit-stop · screen shake · enemy flash · readable telegraphs ·
> quick respawn (<1s) · constant small rewards · secrets that feel clever to find

Originality: systems and feel are inspired by Apple Knight 2. All names, art, levels and story
are our own. Copy none of its assets, names or level layouts.

---

## Phase 0: current build (done)

What exists today and how it compares with the design:

| Area | Today | Design gap |
|---|---|---|
| Melee | 3-hit ground combo, air attack that bounces on a hit | Needs a dedicated **downward** air strike |
| Parry | None (roll/dodge only) | Own button, ~150ms window, ~0.5s cooldown, stun "!", bonus hit |
| Deflect | None | Hits and parries send arrows back |
| Dash | Roll with i-frames | Becomes a dash with a cooldown shown on the HUD |
| Jump | Fixed height plus double jump (**kept**, user's choice) | none |
| Ledge hang | None | Grab and climb |
| Health | Hearts | Health **bar** |
| Enemy AI | Distance-only sight, telegraphs, patrol/chase | Delayed notice from behind; lure-able into traps |
| Traps | Spikes (player only) | Spikes, falling stones, sand pits, fire jets; they hurt enemies too |
| Levels | 11 named levels plus the Warden boss | Sunken City 1-1…1-10, boss on 1-10, exactly 2 secrets each, chests |
| Results | Time, deaths, coins, gold | Chests X/Y, secrets X/2, time, gold; completion % on level select |
| Shop | Weapons (variants) / Skins / Upgrades tabs | ARMORS / WEAPONS / ABILITIES / COMPANIONS, grid + preview + stats + play |
| Armors | 6 skins with perks, no levels | Levels 1–5; renamed to match the design |
| Weapons | Khopesh, Maul, Javelins plus 9 forged variants | Per-weapon special on a cooldown; damage/speed upgrades |
| Abilities | Ash meter attack only | Ember Bolt, Sand Veil, Ash Strike (1–2 slots) |
| Companions | None | Desert Falcon, Ember Wisp, Sand Scarab |
| Currency | Gold | Gold + **Ember Shards** |
| Data | Weapons/enemies in JSON; shop data in `shop.ts` | All stats, prices and curves in `src/data/*.json` |
| Modes | Story + Trial of Embers (endless waves) | Trial of the Sands (random levels, 1 life, shards, best streak, unlocks after 1-5) |
| Ads | Rewarded gold (shop), revive, double gold; interstitials | Offering, Rise Again at checkpoint, double rewards, sealed chest; frequency cap in config; IAP stub |

---

## Phase 1: core combat (done 2026-12-04)

- **Parry** on its own button (keyboard key, gamepad button, touch button).
  - About 150ms active window, about 0.5s cooldown, a whiff/ready cue.
  - On success: hit-stop, spark, "!" over the enemy, enemy stunned; the next hit does bonus damage.
- **Deflect**: a parry, or a well-timed attack, sends arrows back as player projectiles that hurt enemies.
- **Down air strike** (down + attack in the air): a plunge that bounces off enemies and refreshes the double jump.
- **Dash** replaces the roll: short, with i-frames, cooldown shown on the HUD and the touch button.
- **Health bar** replaces hearts (HUD, pickups, upgrades and armor bonuses become HP values).
- Keep the fixed jump plus double jump.
- Feel pass: tune hit-stop and shake for the parry, and check telegraph readability.

## Phase 2: movement, AI, traps (done 2026-12-04)

- **Ledge hang and climb**: auto-grab when falling past a ledge corner; jump or up to climb, down to drop.
- **Enemy awareness**:
  - Facing check: a player behind an enemy is noticed only after a short delay, shown with a "?" then "!".
  - Every attack stays telegraphed.
- **Lure-able AI**: chasers do not refuse hazards, so they can be led into pits and traps.
- **Traps that hurt everyone**: spikes, falling stones, sand pits (slow sink), fire jets (timed).
- Level DSL and validator support for the new traps.

## Phase 3: data and currency (done 2026-12-04)

- Move every stat, price and upgrade curve into `src/data/*.json`:
  - `armors.json`, `weapons.json`, `abilities.json`, `companions.json`, `economy.json`, `ads.json`.
  - Feel tuning (jump, gravity) stays in `tuning.ts`.
- **Ember Shards** as a second currency: secret areas, bosses, Trial mode, achievements.
- Save v3 with migration from v2:
  - Keep gold, owned skins (as armors) and owned forged versions (as weapons, per decision D1).
  - Refund gold spent on the old Upgrades tab (decision D2).
- Forged versions become entries in `weapons.json`, each with stats and a special variant. Upgrade levels are stored per weapon family.

## Phase 4: loadout screen (done 2026-12-04)

- Tabs: ARMORS · WEAPONS · ABILITIES · COMPANIONS.
  - Item grid on the left; preview, stats and upgrade buttons on the right.
  - "Equipped" label and a Play button.
  - The layout works on the 384–468px wide view and with touch.
- **Armors**: 6 total, upgradable to level 1–5, each a distinct Rakan recolor/variant.
  - Oathguard, Sand Wanderer, Bronze Sentinel, Ash Wraith, Djinn-Touched, plus one more.
- **Weapons**: every forged version is its own grid item (D1). Damage and speed upgrades are shared across a family. Each family has a special on a cooldown, flavored per version:
  - Khopesh: spinning slash.
  - Stone Maul: ground-slam shockwave that breaks cracked walls.
  - Oath Javelins: piercing throw.
- Offering (rewarded +gold) stays on this screen.

## Phase 5: abilities and companions (done 2026-12-04)

- **Abilities**, 1–2 slots:
  - Ember Bolt: projectile.
  - Sand Veil: brief shield.
  - Ash Strike: big burst that uses the ash meter.
- **Companions**, upgradable, with new pixel art:
  - Desert Falcon: dives at enemies.
  - Ember Wisp: shoots small embers.
  - Sand Scarab: collects nearby gold.
- Touch buttons for ability slots.

## Phase 6: World 1, The Sunken City (done 2026-12-04)

- Rebuild and extend to levels **1-1 … 1-10**, with the boss on 1-10. Reuse the current maps where they fit.
- Every level has:
  - Exactly **2 secret areas** (cracked walls, hidden ledges, fake walls) with treasure and shards.
  - Several chests, checkpoints and traps.
- Validator enforces: 2 secrets, at least 1 chest, a checkpoint, an exit.
- **Results**: chests X/Y, secrets X/2, time, gold earned.
- **Level select**: completion per level (chests, secrets).
- Ship World 1 only when all 10 levels are done.

## Phase 7: Trial of the Sands (done 2026-12-04)

- Unlocks after 1-5. Random levels (from a room pool), **one life**, rewards Ember Shards, tracks best streak.
- Replaces Trial of Embers. The current wave arena can become one of its rooms.

## Phase 8: monetization (all optional) (done 2026-12-04)

- Rewarded ads:
  - **Offering**: +gold on the shop screen.
  - **Rise Again**: revive at the checkpoint, once per level.
  - **Double rewards** on level complete.
  - **Open the sealed chest**: bonus chest at level end.
- Interstitials only between levels through `AdService.gameplayStop/Start`, with a frequency cap in `ads.json`.
- IAP-ready interface stub, with no real-money purchases.

## Phase 9: release (done 2026-12-04)

- Full feel-checklist pass on desktop and iPhone.
- Performance check.
- Re-record trailer and gameplay videos, update covers, update `submission/SUBMISSION.md`, rebuild the zip.

## Phase 10: presentation and story pass (done 2026-12-05)

From the first iPhone play-test:
- Fix the cut-off screen on iPhone; keep the HUD and buttons inside the safe area (D11).
- Easier touch controls with icons and a slide-friendly move pad (D8); a new HUD panel.
- Bigger, more detailed Rakan and enemies; enemies with weapons and health bars (D7).
- A more detailed world: auto-tiled terrain, decorations, buried-city skyline, light shafts (D9).
- Story: Sefa the Lantern Keeper, Azhar and the Ember Gates; the world journey on the level
  select; the World 1 ending points to the Valley of Fortresses (Mirefen moved to World 4).
- Hit combos (D10).

## Phase 10b: exploration and fit pass (done 2026-12-05)

From the second play-test (iPhone 17 and Galaxy A30):
- Fill every phone screen, live (D12).
- Caves under the ground and treasure ledges up high in World 1 (D13).
- Shattering chests and crates; bodies that stay and can be knocked around (D14).
- New animals: Tomb Bat, Desert Jackal, Sand Cobra (D15).

## Phase 10c: level overhaul, World 1 (done: 1-1 .. 1-10 rebuilt)

From the third play-test: levels were short (~21 s), 50-60% solid, one strip, flat terrain.
- **Room-chunk builder** `scripts/levels/rooms.py` replaces ground "runs": hand-designed chunks (wake room,
  pit run, nave, archer gallery, tower climb, shaft down, trap corridor, sand hall, bridge, shrine, arena,
  exit) laid along a route; `auto_fill` fills every other story with annex rooms and links them with climbable shafts.
- **Validator**: a reachability solver (jump, double jump, drops, one-way planks): every chest, checkpoint and
  the exit must be reachable, and nothing reachable may be a dead end. Also 2 secrets, 8-14 chests.
- **1-1 The Waking Tomb**: 469x52 tiles, 4 stories (floors 13/25/37/49), 35% solid, 3 checkpoints, 11 chests +
  2 secrets, a 24-row tower, rope bridge, a long drop, a shortcut from the tower top back to shrine 2. Pacing script
  at the top of `scripts/levels/tomb1.py`; overview in `docs/overview/tomb1.png`.
- **Art**: terrain.png rebuilt (masonry / packed rock / pillars with capitals and bases, wooden planks, deeper = darker);
  `backwall.png` back-wall tiles (cornice, plinth, niches, frieze, windows, pillars, doorways, rough rock).
- **Engine**: back-wall layer, one-way planks (down drops through), darkness with light pools around Rakan and
  torches, foreground silhouettes (parallax 1.15), camera with look-ahead, vertical dead zone, up/down peek and
  fall look-ahead; backdrop clamped so no band shows at any map height; compact HUD.
- **1-2 .. 1-10** (after sign-off on 1-1), `scripts/levels/world1_v2.py`, each with its own identity and a pacing
  script in its docstring: Tomb 1-2/1-3 (narrow corridors, timed plates, shafts, maul vault with cracked walls and a
  lever gate), Market 1-4/1-5 (open sky, wide rooftops over pits, collapsed stalls, cellars with quicksand, the
  javelin shrine), Temple 1-6/1-7 (12-tall symmetric halls, levers and gates, fire, carrion birds, shield guards),
  Bridges 1-8 (long rope bridges, wind, crumbling planks, drops and towers), King's Road 1-9 (all of it, ends at the
  Warden's gate), Warden 1-10 (approach, shrine, sealed three-tier 60x16 arena with fire jets and balconies, exit).
  All pass the reachability solver; 8-14 chests (Warden 5), 2 secrets (cracked wall + false wall), 1-4 checkpoints.
  Maps are 228-544 tiles wide, 37-54% solid (open-air levels and tall temple halls sit above the 35% of 1-1).
- **Not done**: moving stone platforms; Warden phase 2 only changes the boss, the arena itself does not change.
- `npm run gen:levels` rebuilds everything (about 2 minutes); overview PNGs are in `docs/overview/`.

## Phase 10d: art style (done)

- The chunky style from the style test is now the game's style everywhere: one uniform dark outline
  around every character, 2 px shadow bands, thicker limbs, more saturated accents (pixlib.py); chunky
  bricks / stones with ink edges and a bright crust for all three terrain themes (terrain_chunky.py);
  darker blue-black back walls; bolder skyline; darker tombs. The F9 style toggle is gone.
- Faces: Rakan has a real face (eyes, ember eye, brows, nose, mouth) with expressions (calm, fierce
  when attacking, pain when hurt); husks, archers and shieldbearers have sockets with ember pupils,
  noses and teeth.
- Movement: a shared stride cycle (pixlib.stride_cycle): the planted foot slides back, the free one
  kicks up and swings through with the knee high. Rakan's run and every walking enemy use it.

## Phase 10e: story update, World 1 (done 2026-12-06)

- Rakan's son **Nizar** (kept burning inside the Hollow Flame by Azhar) joins the story: new and changed
  lines in `tomb1_wake`, `market2_memory` (new, 1-5), `temple1_gates`, `warden_gate`.
- **Memories**: 3 glowing keepsakes in existing secret areas (1-1, 1-5, 1-7), saved in `save.memories`,
  "Memories X/3" on the level select. Chunky-style icons in `scripts/art/memories.py`.
- World list is now 7 worlds: 2 Valley of Fortresses, 3 Crimson Plain, 4 Mirefen, 5 Frostforge Peaks,
  6 Sky Bazaar, 7 Hollow Throne (all sealed). The World 1 ending points to the Valley of Fortresses.

## Phase 11: World 2, The Valley of Fortresses (done)

- An oasis valley with a chain of fortresses held by pact-bound forces: new tileset theme (oasis stone,
  palms, fortress walls), backdrop and decorations; new enemies at the current scale, each with a
  weapon and a telegraph.
- 10 levels (2-1 ... 2-10), each with 2 secrets, chests, checkpoints.
- 2-8: Rakan earns **Sayf al-Ahd**, a twin-tipped (forked) bronze sword with the "Forked Strike" special.
- 2-9, the Great Gate: Rakan tears the unbreakable gate from its hinges, carries it as a shield against
  arrows, throws it, and it lands as a bridge over the trench.
- 2-10: boss inside the citadel (only 2-10 is inside it): the **Stone-Helm Champion**, boast intro,
  3 phases, the helm cracks and then breaks, no gore.
- Sefa's conversations for World 2; Nizar's trail continues. Ship it only when all 10 levels are done.

### Phase 11 progress (built in 4 stages)

- **Stage 1 (done):** valley terrain/back-wall theme (row 3, extras row 12), 4-layer parallax backdrop, `deco_valley.png`, six
  new enemies (Pact Raider, Spear Guard, Wall Archer, Oil Pourer, Siege Brute, Ember Hound) in `enemies.json` + `Enemy.ts`,
  night lighting, oasis music/ambience, World 2 page on the level select (`ALL_LEVELS`), level **2-1 The Palm Road**
  (`scripts/levels/world2.py`).
- **Stage 2 (done):** 2-2 Siege Camp (tent defence in waves), 2-3 First Fort (crossfire galleries), 2-4 Cisterns (dark, shallow water),
  2-5 Tower Fort (Nizar's glimpse, the Gatekeeper mini-boss), 2-6 Night Raid (lamplight and noise alert patrols; plank runs
  bypass them), 2-7 Rams and Ramparts (escort the battering ram). Art: `scripts/art/valley_stage2.py`.
- **Stage 3 (done):** 2-8 trial halls and the Sayf al-Ahd shrine, Forked Strike; 2-9 the Great Gate (grip, pull, carry, throw,
  bridge; `Input.carry`).
- **Stage 4 (done):** 2-10 the Stone-Helm Champion (boast, 3 phases, ending talk with Azhar), World 2 memories, Valley
  Scout armor, Palm Sprite companion, level select page, World 2 complete screen. World 3 (the Crimson Plain) is next.

## Phase 12: World 3, The Crimson Plain (planned)

- Rakan finds Nizar and frees his name from the fire.
- Final boss: a giant three-headed infernal red camel (no rider) that summons soldiers.
- 3-9: Rakan is badly wounded. 3-10: the player controls **NIZAR** with a new weapon, the **Spear of
  Dawn** (long reach, a charging thrust, the charged throw "Dawn Pierce"); he brings the beast down by
  driving the spear into its ember heart.
- Ship it only when all 10 levels are done.

(Worlds 4-7, Mirefen, the Frostforge Peaks, the Sky Bazaar and the Hollow Throne, stay unplanned.)

