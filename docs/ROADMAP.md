# Ashen Oath — Roadmap

Every phase follows [GAME_DESIGN.md](GAME_DESIGN.md), which is the source of truth. A phase is
done only when its features work on desktop **and** iPhone (touch), the build has no errors,
and the **feel checklist** passes:

> tight controls · hit-stop · screen shake · enemy flash · readable telegraphs ·
> quick respawn (<1s) · constant small rewards · secrets that feel clever to find

> **Story rewritten 2026-12-08 (Step 3A).** The story, rules and powers are in GAME_DESIGN.md; the plan for
> applying them is at the bottom of this file ("The new story: plan"). Phases below are history.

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
  2-5 Tower Fort (the Gatekeeper mini-boss), 2-6 Night Raid (lamplight and noise alert patrols; plank runs
  bypass them), 2-7 Rams and Ramparts (escort the battering ram). Art: `scripts/art/valley_stage2.py`.
- **Stage 3 (done):** 2-8 trial halls and the Sayf al-Ahd shrine, Forked Strike; 2-9 the Great Gate (grip, pull, carry, throw,
  bridge; `Input.carry`).
- **Stage 4 (done):** 2-10 the Stone-Helm Champion (boast, 3 phases, ending talk with Azhar), World 2 memories, Valley
  Scout armor, Palm Sprite companion, level select page, World 2 complete screen. World 3 (the Crimson Plain) is next.

## The new story: plan (Step 3A, written 2026-12-08; nothing below is built yet)

The story and powers were rewritten in [GAME_DESIGN.md](GAME_DESIGN.md) ("Story rules", "Story & the
journey"). The old story is kept in its "Archived story" section. Phases 0-11 above are history and
describe what is **built**; where they mention Ur-Saba, Azhar's curse, Nizar as a hostage or the Hollow
Warden, the design now says otherwise and the next steps change the build to match. The old "Phase 12"
(World 3 with the hostage Nizar) is replaced by the plan here.

### Planned features (the list to follow)
**Keep:** ladders, death animations for every enemy, a difficulty curve with elite enemies, the
**Crossbowman** enemy and wall **crossbow turrets** (enemies only), and the in-engine **skippable
cutscene system with a Chronicles menu**.
**Drop:** the player pushing or riding the battering ram, and the player using a ballista (story
moments get no new mechanics).

### Steps
| Step | Content | State |
|---|---|---|
| 3A | Story and powers in the docs (this) | done |
| 3B-1 | New powers, data side: outfits, companions, weapon and ability names, Resolve, Spear Volley, War Cry, shield block, save migration | **done 2026-12-08** (below) |
| 3B-2 | Lion's Strike: slow motion, camera push-in, white slash, cut and crumble | **done 2026-12-08** (below) |
| 3B-3 | New art: Arabian sword, mace and spear rig parts, outfit palettes, ability and weapon icons, hound and fox | **done 2026-12-08** (below) |
| 4A | Cutscene system + Chronicles (Prologue, 2-9 gate pull) | **done 2026-12-08** (below) |
| 4B | Ladders (tiles, climb state, builder and validator support, World 2 placement) | **done 2026-12-08** (below) |
| 4C | Combat feel: death animations, difficulty curve and elites, Crossbowman and turrets, 3B leftovers | **done 2026-12-08** (below) |
| 5A | World 1 rebuilt: Sefa and the children redrawn, desert battle theme, 1-1 to 1-3 (shield gift, duel of champions) | **done 2026-12-08** |
| 5B | 1-4 to 1-7 (the Hill, the Archers' Post ambush, Defending the Light, sword breaks and the forked sword) | **done 2026-12-08** |
| 5C | 1-8 to 1-10 (Trench, Night Siege and sandstorm, the Trench Champion boss, the shield is sold), memories, names | **done 2026-12-08** |
| 5 | Rebuild World 1 as The Years of Light (Wells, Hill, Trench) with its cutscenes | planned |
| later | World 2 text pass and the 2-9 gate-pull cutscene; Interlude; Worlds 3-7 | planned |

### Step 4A (done): the cutscene system
- **Data:** `src/data/cutscenes.json` (ops: bars, fade, caption, line, cam, camRelease, spawn, destroy, show, face, pose, place, move, walk, slow, shake, flash, sound, burst, call, end; `essential` steps still run when skipped). **Director** (`src/cutscene/Director.ts`) sequences them on a real-time clock; dialogue lines hold the clock. **Actors** (`actors.ts`): rig puppets (the hero and young listeners, any outfit), sprites, and the **light actor** (the mentor: a warm glow with slow shafts, never a figure; his voice is a line with no portrait or a caption). **UI** (`CutsceneUI`): letterbox bars, fades, caption, dialogue box with portrait, Skip.
- **Two hosts, one Director:** `CutsceneScene` (a stand-alone stage: `camp`, `gate`; used by the Prologue and every Chronicles replay) and `GameScene` (a cutscene inside a level, driving the real hero and props through `LevelHost`: camera override with zoom, slow motion, scripted walk via `Player.scriptAxis`, HUD hidden, controls locked, hero invulnerable).
- **Rules:** skippable by holding X / J / Space / Z / Enter or the SKIP button (0.65 s hold); seen ids are saved (`save.data.cutscenes`); seen cutscenes do not play again in a level (only their `essential` changes happen); replay from **Chronicles** (a new main-menu button, a list of seen scenes). `services.ads.gameplayStop()` while one plays, `gameplayStart()` after.
- **Prologue, The Chronicler** (about 40 s): night camp, Sefa with the Lantern and three young listeners (rig puppets in other outfits), the mentor's light swelling above the fire as she speaks of him. Plays before World 1 the first time (Menu, Level select and Loadout start levels through `cutscene/flow.ts`).
- **2-9 gate pull** (about 17 s): the ram rushes the gate and shatters (sand and splinters), Rakan answers, grips the gate (the existing pull pose), slow motion, the camera pushes in, the gate shakes, the hinges burst, flash, it tears free (`tearGate` = state change only), then the existing carry / throw / bridge section. The old playable grip-and-mash (`Input.carry = 'pull'` meter, `presses` counting while pulling, the UP / stand-still prompt) is gone; `carry` stays only for the pose and the carry state.
- Not in 4A: a Chronicles entry for cutscenes of unseen levels is shown as sealed; the mentor's voice line style (no portrait) is ready but only the Prologue uses it.

### Step 4C (done): combat feel, difficulty, new foes
- **Deaths** (`Enemy.die`, `DEATH_STYLES`): knocked back the way the killing blow came from (harder blows fling further), then a collapse that suits the foe: stiff topple (husks), knees give (archers, crossbowmen), sink behind the shield (shield and spear guards), spun round (raiders), tumble (pourers, turrets), a slow heavy fall with a shake (brutes), flip onto the back (hounds and beasts), spiral (swarms). The weapon, shield, helm or crossbow **flies off** as a copy of its part (`HdLevel.debris`, the original is hidden), the body **crumbles into sand and dust** in stepped fades, and **no body is left** (the old corpse that could be knocked about is gone). Bosses fall longer (1.5 s) in **slow motion** (0.22x for 1.7 s), with shake and sand bursts. The **last foe of a fight** (3+ kills in 4.5 s and no alerted foe near) falls in 0.3x slow motion for a third of a second. Coins still burst from every foe.
- **Difficulty per world** (`src/data/difficulty.json`, `difficulty.ts`): hp, damage, telegraph (wind-up; never under 0.32 s), recover (the opening after an attack), chase speed, elite chance and the elite cap per level, for worlds 1-7. World 1 is the baseline with no elites; World 2 is 20% tougher, 15% harder-hitting, warnings 8% shorter, recoveries 12% shorter, speed +6%, elites 20% (max 5 a level). Bosses keep their hand-made fights (only damage grows a little). Applied in `createEnemy` from the level's world number.
- **Elites** (World 2 on; seeded, so the same foes each visit): +70% hp, +20% damage, +20% speed, shorter warnings, armored (take 25% less), a steel-blue cast and an **inked gold diamond** over the head, 2 extra coins, and **one extra move**: melee foes swing a second time right after the first (a shorter but visible warning), archers and crossbowmen fire one more shot.
- **Cooperation:** **shield and spear guards protect shooters**: near an archer, a shield steps in front of him on Rakan's side and holds the line until Rakan comes close. **Raiders flank**: when an ally pins Rakan from the other side, a raider vaults over him to strike from behind (5 s cooldown).
- **Crossbowman** (`crossbowman`, `Crossbowman`): slower than an archer (1.15 s draw, a 2.1 s reload), one heavy bolt flying straight (235 px/s, 24 damage, drawn larger), parryable. A **red aim line** follows Rakan while he draws and freezes a third of a second before the shot. **Wall crossbow turret** (`wall_turret`): fixed to a wall, 4 hp (it can be broken), the same telegraph, a long reload. Both reuse the wall archer's sprite frames; the rigs are `CROSSBOW_RIG` and `TURRET_RIG` (new parts `wa_crossbow`, `wa_turret`). Placed in 2-3 (both crossfire galleries: two turrets each and a crossbowman) and 2-5 (a crossbowman on floor two).
- **3B leftovers:** the hero's slash smears and hit sparks are gold and white (no ember); the touch buttons' ring is gold and the ability icons are right; the Saluki gets a collar and a chest tuft; the **Mail Coat** has a fine ring mesh over the body and sleeves; Rakan's contrast against the pale fog and the pale desert was checked (the heavy ink outline keeps him readable in 2-3 and 1-4), so no extra rim was needed.
- Not done: World 2's other castle levels (2-7, 2-9) have no turrets yet; turrets and crossbowmen have no elite art beyond the tint; the cooperation is simple (screening and vaulting), not a full squad AI.

### Step 4B (done): ladders
- **Map data:** a `ladder` object (a rectangle one tile wide; the Tiled objects layer). **Art:** an ink-style tile per theme (`tile_ladder_<tomb|desert|valley|valley_in>.svg`, two rails and rungs; desert has rope lashings), tiled up the column by `GameScene` (`hd2___ladder_<theme>`).
- **Climb state** (`Player` mode `ladder`): UP next to a ladder (below its top floor) grabs it, DOWN while standing on its top climbs down onto it; UP climbs (62 px/s), DOWN slides fast (120 px/s, with dust); Space / Z / touch-jump jumps off (with a direction); no attacking, dashing or parrying on a ladder; at the top the hero steps onto the floor, at the bottom he lands (or steps off sideways). Collisions are off while on the ladder, so it passes through wooden planks. `Input.consumeJumpOnly` tells a real jump from UP / W (which also jump). A climbing pose for Rakan's rig (`ladderPose`: hands and feet alternate with the distance climbed).
- **Touch:** an UP button above DOWN, shown only while a ladder is in reach (`ladder` event from the level to the HUD). The ability buttons now pick the right icons for Spear Volley and War Cry, and their rings are gold.
- **Builder and validator** (`scripts/levels/rooms.py`): `Map.ladder(x, top, bottom)` (floor rows, like chests); the reachability solver treats a ladder as vertical edges (floor beside it to its cells and along the column, and off it again) and checks that the column is open and has a floor to step onto at the top.
- **World 2:** ladders up to the archer and pourer ledges in 2-3 (the cellar), 2-4 (two in the deep channels) and 2-5 (two on floor two): a second way up that skips the stairs of the ledge. World 1 gets ladders in its rebuild.

### Step 3B-1 (done): what changed
- **Internal ids stayed** (so saves, rig parts, anims and levels keep working): weapon families `khopesh` (Arabian sword), `maul` (War Mace), `javelins` (Throwing Spears), `sayf` (forked sword); abilities `ash` (Lion's Strike), `bolt` (Spear Volley), `veil` (War Cry); the HUD/Save field `ash` is the Resolve meter. Only names, text, stats and art change. Version ids (`khopesh_ember`...) also stay; the forged versions are renamed and re-tinted gold (Gilded Sword, Radiant Sword, Bright Spears...).
- **Outfits** (`armors.json`): `wanderer` (Wanderer's Thobe, the free starter and Rakan's own look), `mail`, `veteran`, `nightrider`, `trader`. Old saves map: oathguard to wanderer, sentinel to mail, wraith and djinn to veteran, scout to nightrider, sunguard to trader (levels kept at the highest). The skins are still the old palettes until 3B-3.
- **Companions:** falcon kept; `saluki` (a ground hound that leaps at foes) and `fox` (gathers gold; replaces the Palm Sprite and the Sand Scarab). Old saves: wisp to saluki, scarab and sprite to fox. Art: new frames in the companion sheet.
- **Resolve** replaces Ash in the data, the HUD (gold/white bar) and the texts; it fills from hits and kills, perfect parries, combos and **now also while holding your ground** (still on the floor with a foe within 90 px; `resolveStandPerSec`). Outfit stat `ash` is now `resolve`.
- **Spear Volley** (three spears, no ammo, not picked up) and **War Cry** (staggers every foe in 70 px, bosses for half as long, knocks arrows away; no longer a shield) replace Ember Bolt and Sand Veil.
- **Shield** (`save.shieldSold`): until sold, holding PARRY after the timing window keeps a block up (frontal hits do no damage). It is sold at the end of World 1 (a placeholder: completing 1-10 sets the flag; the real cutscene comes with Step 4/5); then the parry window is 1.6x wider and its stun 1.4x longer. Saves that already finished World 1 start with it sold.
- Not yet done in 3B: new weapon art and poses, outfit palettes, icons (the Spear Volley and War Cry buttons still show the old icons), the ember glow on the hero's weapons.

### Step 3B-2 (done): Lion's Strike
- `src/core/LionStrike.ts` owns the presentation: **gather** (slow motion 0.5x, camera push-in 1.16x about Rakan, a soft dark veil), the **cut** at the hit frame (slow 0.1x for ~0.4 s real time, a tapered white ink-edged blade across the screen at Rakan's height, a flash), then **recover** (back to normal speed over ~0.3 s). Total about 1.3 s; Rakan is invulnerable throughout (his `ash` state).
- Who is cut (`GameScene.ashStrike`): every non-boss foe on screen within 56 px of Rakan's height. The foe's picture (its rig container, or its sprite) is captured into a render texture and replaced by two halves that part along a bright inked seam and **crumble into sand** (about 0.6 s later); **across** for regular foes, **down the middle** (vertical cut) for tall or armored ones (body 34+ px tall, shield, spear, brute). The foe dies normally (coins, Resolve, kill counters) but leaves no corpse (`Enemy.cutDown`). **Bosses** and mini-bosses are not cut: 2.5x ability damage and a 0.9 s stagger. Arrows and fireballs on the line are cut; pots break.
- The slow motion scales the scene clock (`now`, physics, tweens, animations); the HUD is not slowed. The push-in is a camera zoom about Rakan whose scroll offset is removed and re-applied each frame, so the follow camera is unaffected.
- The fist burst in the gather pose (`r_blaze`) and the burst ring sheet are gold and white (no ember).
- Checked on desktop: regular foes cut across (Pact Raider, Ember Hound), a boss (the Gatekeeper took 10 damage and staggered), timing returns to normal. The vertical cut is implemented but its screenshot was not captured.

### Step 3B-3 (done): art
- Rig parts (same names, same grips and poses): `r_khopesh` is now the **Arabian sword** (straight double-edged steel blade, bronze cross-guard, wrapped grip); `r_maul` the **war mace** (flanged iron head, bronze collar, spike); `r_javelin` the **throwing spear** (steel leaf head, leather binding, no tassel; the flying spear sheet matches). The forked sword and the shield boss lost their ember (gold and white), as did the Forked Strike trail and the glow part. New palette entries `steel` and `iron`.
- **Outfits** (palette swaps of the v2 parts, `armors.json`): Wanderer's Thobe = the base look; Mail Coat = slate-grey cloak, dark leather; Veteran's Cloak = olive-brown field cloak; Night Rider's Robe = indigo cloak and turban; Trader's Cloak = gold cloak, cream turban, wine boots. Mail and Veteran keep the green turban.
- **Icons**: the four weapon icons, and the ability icons used by the shop and the touch buttons: Spear Volley (three spears), War Cry (sound waves), Lion's Strike (a white cut and a spark). The shop shows the ability icon large.
- Still to do later: the hero's slash smear (`slash1..3`) and the touch-button ring colour are unchanged; the Saluki and the Fox are first-pass sprites; the Mail Coat is only recoloured (no visible mail texture).

### Step 3B impact list: the new powers in Worlds 1-2
Goal: Arabian sword, forked sword, War Mace, Throwing Spears, Shield (W1), Lion's Strike, Resolve, Spear
Volley, War Cry, five outfits, Saluki and Fox. Work list by area (a file named once is not repeated
under every item):

**Data (`src/data/`)**
- `weapons.json`: `khopesh` becomes the Arabian sword (new stats and a basic special); `maul` becomes
  the War Mace; `javelins` becomes Throwing Spears (ammo, pick-up, no ember); `sayf` becomes the forked
  sword (no longer "found at 2-8": granted at the Hill, 2-8 gives an upgrade). Forged versions
  (`flame`, `wind`, ember versions) are re-themed (no fire).
- `abilities.json`: `ash` becomes Lion's Strike (Resolve), `bolt` becomes Spear Volley, `veil` becomes War
  Cry; add the shield/parry upgrade flag.
- `armors.json` (+ `src/hd/armors.json`): replace the seven armors with the five outfits; keep each
  skin's palette swap entries.
- `companions.json`: remove `wisp` and `sprite`, add Saluki and Fox (keep `falcon`; decide `scarab`).
- `index.ts` (WORLDS blurbs, level intros), `story.json`, `catalog.ts` (RAKAN_RAMPS, economy text),
  `assets.ts` (icon frames), `achievements.json` and `core/Achievements.ts` (names that mention ember,
  ash, djinn).

**Code**
- `entities/Player.ts`: weapon moves (Arabian sword combo and special, mace, spears with ammo and
  pick-up), Lion's Strike (replacing the Ash Strike branch), War Cry and Spear Volley (replacing
  Veil and Bolt), the W1 shield block and the sold-shield parry upgrade (wider window, stronger stun).
- `scenes/GameScene.ts`: Lion's Strike presentation (slow motion, camera push-in, white slash line),
  the enemy cut and crumble effect, Resolve gain rules (hits, perfect parries, standing your ground),
  Resolve glow tint on Rakan, ability and weapon wiring, the shield state.
- `entities/Enemy.ts`: a way to be cut (horizontal for regular, vertical for tall/armored), bosses
  take heavy damage and a stagger instead; crumble-to-sand death for all (also removes gore-like
  fx); eye ember glow (Shaitan's whisper) stays or is added on every soldier.
- `entities/Companion.ts`, `entities/Props.ts`: Saluki attack AI, Fox gold pickup (reuse the gold
  collector logic of the Scarab / Sprite), remove Wisp and Sprite.
- `core/Save.ts` and `core/Loadout.ts`: **save migration**: armors (oathguard, wanderer -> Wanderer's
  Thobe; sentinel, sunguard -> Mail Coat; wraith, djinn -> Veteran's Cloak; scout -> Night Rider's
  Robe; Trader's Cloak is new), companions (wisp -> Saluki; sprite, scarab -> Fox; falcon unchanged),
  weapons (khopesh -> Arabian sword, maul -> War Mace, javelins -> Throwing Spears, sayf keeps its
  level), abilities (ash -> Lion's Strike, bolt -> Spear Volley, veil -> War Cry), equipped ids, and
  upgrade levels (kept per family); the Ash meter value becomes Resolve.
- `config/tuning.ts`, `core/Feel.ts`, `core/Sfx.ts`: renamed tunables, new sounds (slash line, War Cry),
  Ash-themed audio becomes gold/white.
- `scenes/HudScene.ts`, `ui/Touch.ts`: the Ash bar becomes the Resolve meter (gold/white, inked); the
  ability button icons and labels; the shield state indicator.
- `scenes/ShopScene.ts`: tabs, item lists and previews for the new weapons, outfits, companions; the
  "Ember Shards" name if renamed; the shield shown as "sold" after World 1.
- Scenes that print Ash / ember / Oathguard text: `MenuScene.ts` (subtitle), `ResultsScene.ts` (world
  complete lines), `LevelSelectScene.ts` (blurbs).

**Art (all per ART_STYLE.md)**
- Rakan rig (`scripts/art/hd_chars.py`, `src/hd/characters.ts`, `parts.json`): a new **Arabian sword**
  part with hold, attack, parry and dash poses (replaces the `khopesh` part and its attack/parry poses);
  the broken sword is a cutscene prop; the forked sword keeps its part; **War Mace** part and slam
  poses (replace `maul`); **Throwing Spear** part (replaces `javelin`, no ember tint); the shield part
  and block pose already exist (built for the new World 1).
- Five outfit skins (`hd/armor/<id>/`, `armors.json`) as palette/part swaps of the v2 rig parts.
- Lion's Strike effects: the white slash line, the cut edge (an inked edge on the two halves), sand and
  dust crumble; a Resolve glow replacing the ember arm glow (the ember glow is already removed).
- Icons (`hd_world.py`, `ui.py`): weapon icons, ability icons, the Resolve meter icon, companion icons
  (Saluki, Fox), outfit icons. Companion rigs or sprites for the Saluki and the Fox.
- Remove ember from the heroes: weapons and abilities that glow ember become gold/white. Enemy eyes
  keep the ember glow.

**Verification:** old saves open and map correctly; every weapon works in 1-1 and in a desert level; Lion's
Strike on regular, tall and boss enemies; no blood visible anywhere; the HUD fits every phone width.

### Step 5 impact list: rebuilding World 1 as The Years of Light
World 1 has 10 levels today (1-1 .. 1-10). Proposed shape: **The Wells 1-1..1-4, The Hill 1-5..1-7, The
Trench 1-8..1-10** (to confirm). What can be reused:

| Current level | Setting | Verdict | Goes to |
|---|---|---|---|
| 1-4 Collapsed Market | Open sky, rooftops over pits, desert theme (HD done) | **Reuse** as a layout (re-dress: well, tents, dunes) | The Wells |
| 1-5 Market Depths | Open desert with cellars, quicksand | **Reuse** (remove the old javelin shrine) | The Wells |
| 1-8 Sandstorm Bridges | Desert, long rope bridges, wind | **Reuse** (the bridge/wind set pieces) | The Wells (late) or the Hill approach |
| 1-9 The King's Road | Open desert run, many soldiers | **Reuse** as a long march and outnumbered fight | The Wells finale / the Trench approach |
| 1-1 Waking Tomb, 1-2 Halls of the Sleepers, 1-3 Maul Vault, 1-6 Temple of the Drought, 1-7 The Sanctum | Underground tomb and temple (old-story art, postponed, never converted to HD) | **Rebuild** (the settings are wrong for the new story). Their room-chunk code (`scripts/levels/rooms.py`, validator) is reused | The Hill (needs a slope with an archer ridge: new), the Trench |
| 1-10 The Hollow Warden | Sealed three-tier arena with fire jets | **Rebuild** as the Trench duel arena (the three-tier arena shape is reusable, the fire jets and the Warden go) | The Trench |

Needed that does not exist yet: a hill/slope tileset use of the HD desert theme, an archers' ridge with
abandoning archers (scripted, no new mechanic), a **trench** (a wide gap the champion leaps in a
cutscene), the giant champion boss (the Stone-Helm Champion rig is the nearest base; a new look is
needed), Sefa's new talks, the mentor's light (an off-screen light source and a voice caption, never a
figure), and the cutscenes: the sword breaks and the forked sword gift (the Hill), the champion's leap
and challenge (the Trench), selling the shield (end). The old tomb back walls and the Hollow Warden
stay under "Postponed - old story" in ART_CONVERSION_PLAN.md until deleted.

### World 2 impact list: text, the shrine and the gate
World 2 keeps its levels, layouts, enemies and art. The Valley's story changes from "Azhar fled with
Nizar" to "Shaitan's pact-bound forces hold the fortresses on the road, and Rakan fights on after the
Hill".

**Text that must change**
- `story.json` talks: `valley1_arrival`, `valley3_fort`, `valley5_climb`, `valley8_shrine`,
  `valley8_taken` (Nizar taken: remove), `valley9_gate`, `valley10_boast`, `valley10_end` (Azhar flees with
  Nizar: becomes Azhar's whisper and a retreat), plus the memories `scorched_sandal`, `palm_sling`,
  `mud_note` (Nizar is no longer a hostage: remove the keepsakes and the "Memories X/3" page counter,
  or re-theme them as relics of the Years of Light) and the barks that mention the lantern's old role.
- `data/index.ts`: the intro line of each level 2-1 .. 2-10 (Ember Gate, the boy, Azhar), the WORLDS
  blurb of World 2 ("Where Azhar fled with the boy. The gates never open.") and of the sealed worlds
  3-7 (names change: The Crimson Plain, The Thirsting River, The Inheritors, The Hollow Throne).
- `scenes/ResultsScene.ts`: "World 2 complete. Azhar fled to the Crimson Plain." and the
  "Nizar burns on" lines; `scenes/MenuScene.ts` subtitle ("Beneath Ur-Saba, the last of the Oathguard
  wakes."); `LevelSelectScene.ts` text.
- 2-8 The Shrine of the Oath: three trial halls stay, but the reward becomes an **upgrade of the forked
  sword** (it already owns it from the Hill); the shop's forged versions follow the re-theme.
- 2-10 Stone-Helm Champion: the boast and the ending lines (no Nizar, no hostage; the Champion falls and
  the whisper in his eyes goes out). The Champion's name stays.

**2-9, the gate pull becomes a cutscene, then the existing carry / throw / bridge**
1. When Rakan reaches the gate zone, a skippable cutscene plays: the battering ram (the 2-7 ram art)
   shatters on the gate, Rakan grips it, the hinges burst, in slow motion.
2. Control returns with Rakan already carrying the gate: the existing `carry` state (slower, no dash or
   special, ATTACK throws, blocks arrows and oil from the front), the throw zone and the bridge are
   unchanged.
3. Remove the **grip and mash** step: the `'pull'` state of `Input.carry`, `Input.presses` and the
   UP / mash-ATTACK prompt and meter ("ram and gate meters" in the HUD) in `GameScene.ts`, `Player.ts`
   and the touch HUD. Gate attacks, javelin/maul bounces stay as they are until the pull.
4. The cutscene reuses the cutscene system (Step 4). Until it exists the pull stays as built.

(Also removed from the plan: the player pushing or riding the ram in 2-7; the ram stays an escort
object only, as built.)

### Step 6B (done): World 2 story pass
The levels stay as built; only the story changed.
- **Text:** every World 2 talk in `story.json` is rewritten (Sefa narrates as the chronicler, the level intros
  are short "Sefa: ..." captions, allied soldiers speak in 2-2 and 2-7, the mentor is a portraitless voice line in
  2-8). The old threads are gone: Nizar's trail, "Father will come", Azhar as master of the valley. Azhar is only
  Shaitan's jinn lieutenant: a portraitless whisper (a shadow with ember eyes) to the warlord and the Stone-Helm
  Champion in 2-10. Speakers without a portrait no longer show Sefa's face in the talk box.
- **2-8 The Shrine of the Oath** now renews the oath: the forked sword (already owned from 1-6) gets +20% damage
  (`save.data.oathBlessed`, `weaponDamageMult`). Saves that got past 1-6 are migrated on load: the forked sword is
  owned and equipped, the Arabian sword stays broken.
- **2-10:** new Stone-Helm boast (two original lines), a defeat line and Rakan's one-line answer; no hostage.
- **Memories** replace the Nizar keepsakes (same three slots): `arrowhead_fort` (2-3), `water_cup` (2-6),
  `gate_splinter` (2-9; moved from 2-8). New HD art for the three keepsakes.
- **Interlude, "The Light Fades"** (cutscene `interlude`, Chronicles): after the 2-10 results data is saved, the camp
  at night, the light dims slowly, the allies bow, Sefa narrates; no figure for the mentor. Then the World 2
  complete screen, then "World 3, The Crimson Plain: coming soon" on the level select.

## Phase 12 (old): World 3, The Crimson Plain: replaced

Replaced by the new plan: World 3 follows the Interlude. Nizar fights beside Rakan; the boss is Shaitan's
riderless three-headed red camel, finished by Nizar's Spear of Dawn in a cutscene; Rakan falls at dawn in
a cutscene and Nizar is poisoned in a later one. World 4 (The Thirsting River, Sayyid), Worlds 5-6 (The
Inheritors) and World 7 (The Hollow Throne, Shaitan) are planned in GAME_DESIGN.md and will be broken
into phases when their step is specified. Ship each world only when all its levels are done.

## Pre-launch polish (branch `pre-launch-combat-polish`)

Brief: `docs/PRELAUNCH_ROADMAP.md` (proposal, not canon; GAME_DESIGN.md wins on conflict). No story, campaign or
save-ID changes. Tests: `npm test` (pure rules in `src/combat/rules.ts`, tests in `tests/`, Node's built-in runner,
no new dependency).

### Phase 1: Combat reliability

Status of each finding (verified against the code, then fixed):

- [x] **3.1 Crossbow aim vs shot.** Confirmed: `Archer.think()` fired at Rakan's live position. Now the crossbow
  freezes aim 330 ms before the shot; the bolt leaves the same muzzle along the same line (the aim line and the shot
  share `muzzle()`), the facing is frozen too, the line stays until the last bolt has left, and the lock is cleared
  on a new wind-up, stun, hit-stagger, respawn and when the volley ends. The Turret already locked correctly; it now
  also freezes its facing and uses the shared lock rule. Elite crossbow: two bolts along the SAME locked line,
  380 ms apart (was: both on one frame). Browser check: moved 40 px after the lock; the bolt kept the locked
  velocity, the second bolt came 427 ms later.
- [x] **3.2 Line of sight.** Confirmed: `sees()` ignored terrain. Now a cached (120 ms) eye-to-Rakan line test against
  real cover (`GameScene.blocksSight`: solid stone only, not one-way planks or false walls). Bosses and sight>=1000
  foes are exempt. Archers and turrets do not start a draw without a line; melee foes do not start a swing through
  cover. A foe that loses sight walks to where it last saw Rakan and waits until its alert expires. Reckless chasing
  into traps is unchanged; stealth (`sightMult`, suspicion, memory) is unchanged.
- [x] **3.3 Raider evasion.** Confirmed: a 55% random hit cancel, also during recovery. Now the hop starts when Rakan
  BEGINS a swing, only when free, grounded, in front, within 54 px, with floor behind, not on its last hit point,
  with a 2.6 s cooldown and a 0.7 s gap between raiders. Only the first 240 ms of the hop evades; the 480 ms
  recovery is a clean, punishable hit. No separate anticipation frame yet (the hop begins at the swing's start).
- [x] **3.4 Telegraph floor and volley.** Confirmed: the elite follow-up used 0.65 x windup (208 ms at minimum).
  `readableWindup()` now floors every non-boss warning, follow-ups included, at 320 ms (`applyDifficulty` uses it
  too). Volleys: at most one shot per tick, scheduled from `now` (no burst after a hitch); the attack phase is long
  enough for every shot; a configured gap of 0 becomes 380 ms.
- [ ] **Audit still open:** hitbox vs HD silhouette alignment, parry direction, boss scripted resets, every enemy
  kind at every difficulty and at low FPS, pause/resume. Needs play-testing; not claimed done.

Tests: 8 pure-rule tests pass. Lint, type check pass. Not yet done: full-campaign playthrough, phone testing.

### Phase 2: Enemy intelligence

- [x] **4.1 Attack coordinator** (`src/combat/coordinator.ts`, 7 tests). Foes ask before a wind-up: melee budget 1 in
  World 1, 2 from World 2; ranged budget 2 (Husk-family and Archer-family foes; turrets, bosses and the 2-2 camp raid
  are exempt). Oldest waiter first, grants at least 320 ms apart, leases end on death, stun, hit-stagger, respawn,
  700 ms without starting a wind-up, or 2.6 s outright, so nothing starves or sticks. Foes waiting for a turn hold the
  line near Rakan and step back if they crowd him. Browser check with four Sand Husks on Rakan: never more than
  1 attacker at once in 1-4, never more than 2 in 2-3. Not yet done: roles (flanker, reserve), reinforcement spawn
  safety, a debug overlay (the counts are readable via `__game.scene.getScene('Game').coordinator`), and a mixed-group
  play-test.
- [~] **4.2 Enemy-specific styles.** Spear Guard done: no longer shelters archers like the Shieldbearer; keeps its long
  thrust, takes a cautious 320 ms step back when Rakan closes inside 34 px (2.6 s cooldown, only with floor behind),
  and its shaft only turns a frontal blow from 30 px or more, so closing in is the counter (rules in
  `combat/rules.ts`, 1 test; browser check: step-back, thrust, step-back again). Shield durability done (Shieldbearer and Spear Guard): three frontal blocks within 3 s break the guard into a 0.9 s stagger with the critical mark (no permanent frontal immunity; browser check: block, block, break). Ember Hound done: after a pounce it backs off (still open to a counter), circles at leaping distance for about a second and a half, and pack mates hold their pounce 450 ms when one launches (browser check: pounces came about 1 s apart, one hound at a time). Not started: Shieldbearer close-range bash,
  Wall Archer, Oil Pourer zone, Brute shockwave, Scorpion/Jackal/Bat tweaks.
- [~] **Phase 2 leftovers (code in, NOT yet run in the browser: the preview tab was hidden and the game loop froze; lint and the 17
  unit tests pass).** Bats dive in turn through the melee budget; the Desert Jackal uses the Hound's back-off and pack
  order; the Siege Brute is dazed (900 ms stun, critical mark) when its charge hits a wall; the Wall Archer takes a 300 ms
  step back (2.6 s cooldown) when Rakan is within 46 px, only on ledges with 42 px of floor behind it; reinforcements
  (`spawnEnemy`) are moved 56 px out of Rakan's reach when they would appear within 40 px, if there is floor there; the
  debug view (`` ` ``) shows a yellow box on foes holding an attack permission and the slot counts in the panel.
  Deliberately skipped: Oil Pourer lingering zone and Brute shockwave (optional, need new hazard art/logic), Scorpion
  (its numbers already differ from the Husk; no change without play-testing), Wall Archer volley variants, roles
  (flanker/reserve) beyond the existing Raider flank and Shield cover. Mixed-group play-test still to do.
- [x] **4.3 Elite archetypes** (`difficulty.json` `archetypes`, chosen by foe kind, not random; the roll that decides WHICH
  foes are elite is unchanged). Armored Veteran (shield, spear, brute): HP x1.35 (was 1.7), takes 40% less damage,
  same speed, 10% longer recovery, no extra move, gold SQUARE marker, steel-blue cast. Duelist (everyone else): HP
  x1.25, no armor, speed x1.1, one extra strike or shot, 20% longer recovery, gold DIAMOND marker, pale-gold cast.
  Commander / Pact-bound / Relentless left for later (optional in the brief). Browser check: Shieldbearer is a
  Veteran (no extra move), Husk, Crossbowman and Raider are Duelists. Values are starting hypotheses: tune in play.

### DEFERRED from Phase 2 (owner: do these later, do not drop them)

- [ ] Browser-verify the Phase 2 leftovers (bat turns, Jackal back-off, Brute wall daze, Wall Archer step-back, safe reinforcement spawns, debug slot view). Needs a visible preview tab.
- [ ] Mixed-group play-test (Shieldbearer, Raider, Archer, Spear Guard): pressure, flanking, support; remove an enemy and watch the others adapt; one-on-one still responsive; bosses and special encounters unchanged.
- [ ] Oil Pourer: warn before pouring plus an optional short-lived burning zone (reuse existing oil/fire logic).
- [ ] Siege Brute: overhead / ground shockwave, only if a distinct role is needed.
- [ ] Shieldbearer close-range shield bash (needs a pose; respect the 320 ms warning floor).
- [ ] Dune Scorpion: crouch tell and cadence tuning after play-testing.
- [ ] Wall Archer: single-shot vs volley variety.
- [ ] Roles beyond the existing Raider flank and Shield cover (flanker, reserve, commander) and any Commander / Pact-bound / Relentless elites.
- [ ] Phase 1 audit leftovers: hitbox vs HD silhouettes, parry direction, boss scripted resets, all enemy kinds at all difficulties and low FPS, pause/resume.

### Phase 3: Combat depth, Resolve and bosses

Audit first (what already exists, so nothing is rebuilt): Resolve (code name `ash`) already fills from hits, kills, parries, combos
and holding ground (`standGround`); a "LION'S STRIKE READY" toast, `ashReady` sound, a pulsing full bar, the Lion's Strike
cinematic with no blood, the parry (150 ms window, 1.6x without the shield, stun, critical mark), projectile deflection and
hit-stop/shake all exist. The meter art is already gold/white.

- [x] **Resolve tiers (HUD).** A soft warm-gold halo around the bar from 50%, a bright halo and a gold READY word at 100%
  (shape and text, not colour alone); the old ember-orange label colour is gone. No mechanical buff added.
- [x] **Parry spark is Rakan's colours.** The parry burst now uses a new warm white/gold `glint` particle instead of orange
  embers (ember red/orange stays the enemy's). Not yet seen in the browser (hidden preview tab): lint and tests pass.
- [ ] Accessibility toggles for shake, flashes and damage numbers do not exist yet (Phase 5); Resolve/Lion's Strike effects
  must honour them when they do.
- [ ] Optional nested perfect-parry tier, perfect dodge, finishing strike, skill ranks: deferred (optional in the brief).
- [~] **Boss audit, step 1.** Read: Champion (Stone-Helm 2-10 and Trench 1-10) picked moves with a plain random roll and could
  repeat one move indefinitely; now a short history (`limitRepeats`, 1 test) stops a third repeat in a row when another move
  fits the range and phase, and clears on retry. Phase thresholds (2/3 and 1/3) already work: transforms end the active
  hitbox (it only exists in the attack state) and a burst that crosses two thresholds enters phase 2 then phase 3 on the
  next hit. The Gatekeeper's bash/slam is chosen by range, so no repeat problem. NOT yet checked in the browser (hidden
  preview tab). Still to audit: Gatekeeper half-health reinforcement with the coordinator, Duel Champion (1-3) tells and
  punish windows, retry from each phase, telegraph by pose/sound/marker (not colour alone), arena fire/rain readability.
- [x] **Browser verification pass (preview tab visible):** mixed group (Shieldbearer, Raider, Archer, Spear Guard) in 2-3: never more
  than 2 melee attackers at once, no console errors. Jackal runs as a Hound (idle, chase, windup, attack, recover), bat and
  Brute spawn and run 9 s with no errors, the Brute was seen stunned. Champion move choice over 228 picks in all three
  phases: no move more than twice in a row; when the only valid move would repeat a third time (too far for anything else)
  the champion walks in for 0.6 s first (12 such pauses). Not yet individually watched: Wall Archer step-back, Brute wall
  daze cause, safe reinforcement spawn, Resolve HUD halo and parry glint by eye.
- [x] **Boss audit, step 2.** Gatekeeper (2-5): bug found and fixed. The two Spear Guards he calls at half health were never
  removed when the player died and retried, so every retry stacked two more. They are now tracked and removed on reset
  (`Enemy.vanish`: no kill, no loot). Browser check in 2-5: summon +2, reset back to the base count, summon again +2.
  Duel Champion (1-3): read, no change needed: phase 2 windup floors at 320 ms (follow-up 324 ms), recovery 1 s leaves a
  clear punish window, retry clears phase 2. Both bosses telegraph with a distinct pose and sound plus the blink, so not
  colour alone. Boss HP/damage tuning with starter vs upgraded gear and the 2-10 fire/rain readability still need play-testing.
- [ ] Phase 3 remaining: Stone-Helm fire/rain readability by eye, boss tuning vs gear, accessibility toggles (Phase 5), the optional extras.

### Review fixes after Phases 1-3 (done)

- Raider group-dodge memory moved from a static to the per-level coordinator (cleared with it); a new level starts clean.
- Attack leases: a committed holder keeps its slot up to 8 s (was 2.6 s, which could free the slot mid-swing and exceed the budget); idle holders still drop after 700 ms.
- Volleys: the attack phase only ends once every owed shot has left (`volleyOver`, capped at +1.5 s), so a frame hitch cannot cut a volley short.
- Reinforcement spawns (`findSpawnX` + `validSpawnX`): floor, walls, ceiling, spikes and Rakan are checked; nearest valid spot on either side (away from Rakan first); designed spot kept if none.
- Awareness: `seenNow` + `knownTargetX`; a foe that cannot see Rakan (cover OR out of range) steers by `lastSeenX`; bosses and arena foes still always see.
- Tests added (23 total). Browser: reinforcement near Rakan moved 125 px away; airborne request found no floor and kept its place. Manual still needed: a hitch-throttled run of an archer volley, and a camp-defence/Gatekeeper wave in play.

### Phase 4: First-time experience, pacing, progression (audit first; owner decisions marked)

- [x] **Achievement text** (ids unchanged, so earned flags and old saves are safe): `warden` is now "The Champion Falls" (Defeat a
  champion or a fortress boss; it is already granted by the 1-3 and 2-x champion kills), `allsecrets` "Keeper of Hidden
  Places" (still 20 secrets of World 1, which is what the code counts), `kills200` "Sand and Dust". No achievement for a sealed
  world exists. Left: the legacy speaker name "The Hollow Warden" in story.json / enemies.json (archived, unreachable in the
  campaign; not shown).
- [x] **First-play path measured from data:** Begin routes to the Prologue once (`cutscene/flow.ts`, seen flag saved, hold-to-skip
  exists). Its timed part is 6.6 s of captions and a slow camera push, plus 7 dialogue lines (5 Sefa, 2 child) the player
  advances at their own pace, then 1-1. Not changed: moving or trimming it changes the story sequence.
  **OWNER DECISION NEEDED:** (a) keep the prologue first (current, story-first; option: shorten pauses and make the skip button
  more visible), or (b) start 1-1 immediately and play the prologue after the first section or from Chronicles only.
- [x] **1-1 audit (camp1.json, 5824 px, 28 foes, 10 chests, 2 secrets, 2 checkpoints):** there are floor prompts for move, jump,
  strike and shield, good. But the first encounter after the shield prompt (x about 2584-2792) puts 2 raiders, a scorpion, a
  spear guard and a wall archer within about 200 px, before the first checkpoint (x 2968): that is several unfamiliar foes at
  once for a first level, against the brief (introduce threats gradually). Proposed (needs your OK, and the map's canonical
  generator source checked first, `scripts/levels/world1_v3.py`): replace the spear guard, archer and scorpion there with
  jackals/raiders, move them later in the level, add a checkpoint earlier.
- [ ] Economy measurement (gold and shards from a first clear vs item costs), weapon/armor tradeoffs, shop information, next-goal
  after results, ad reward conditions, Trial personal best display: not started.
- [ ] Pacing audit of the other 19 levels (2-1 to 2-3 difficulty spike, 2-6 night raid sight, 2-9 gate flow): not started.

### Phase 4: owner decisions applied (2026-12-10)

Approved: keep the Prologue and its story; shorten waits; clearer skip; 1-1 teaches foes one at a time; earlier checkpoints; economy and pacing audits.

- Prologue: timed waits cut (the first line now at 1.8 s, was 3.2 s; end at 4.1 s, was 6.6 s). Story text and order untouched.
- Cutscene UI: SKIP button bigger, gold outline, "hold to skip" hint (hold time 500 ms, was 650); typing 16 ms/char (was 24); reading time 45 ms/char, min 1.1 s (was 55 / 1.4 s); a tap or key finishes a line, a second one moves on.
- 1-1 (`world1_v3.py`, the canonical generator; maps are regenerated, never hand-edited): the first shield lesson now uses two raiders (the spear guard is met later, in the tents); a shrine checkpoint was added after the strike lesson (3 checkpoints, was 2).
- Checkpoints added where the gap was over ~160 tiles: 1-3 (218, now one after the duel), 1-4 (two: before the climbs and between the cliffs), 1-6 (181, after the fallen camp). Left as set pieces: 2-7 ram road + courtyard (sealed escort), 2-9 gate trials (a shrine after each trial already).
- Economy audit (data only, no numbers changed): full-clear income about 570-1100 gold a level (17.7k over 20 levels; about 10.6k at 60% collection) and 50 shards at most from play; the whole shop costs well over that, so no player buys everything and builds are real choices. First purchases (Gilded Sword 300, Mail Coat 400) arrive after levels 1-2. Death costs 15% of carried gold.
- Foe introduction (first level each kind appears): raider, spear guard, archer, jackal, scorpion in 1-1 (the lower stories hold extras; the main route now meets raider, then spear guard, then archer); cobra 1-2; shieldbearer 1-3; crossbowman 1-8; ember hound, oil pourer, brute 2-1; turret 2-3; gatekeeper 2-5.
- Foe density per 100 tiles: 7.5-12.6; highest 1-7 (12.6) and 1-9/2-8 (11). Not changed; watch in playtests.
- Manual checks still needed: watch the Prologue end to end (hidden preview tab froze the loop), play 1-1 start to finish for the new checkpoint feel, play 1-3's battle after the duel.
- Not done yet in Phase 4: weapon/armor tradeoff review, shop information text, next-goal line on the results screen, ad reward conditions, Trial personal best.
