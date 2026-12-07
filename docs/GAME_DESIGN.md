# Ashen Oath — Game Design

> **All art must follow [docs/ART_STYLE.md](ART_STYLE.md).** (The HD ink style; what is still to
> convert is in [ART_CONVERSION_PLAN.md](ART_CONVERSION_PLAN.md).)

> **Source of truth.** This document defines what the game is. Every phase in
> [ROADMAP.md](ROADMAP.md) follows it. If code, the roadmap, or an older note disagrees
> with this file, this file wins. Change the design here first, then update the roadmap.
>
> **Originality rule.** The inspiration is Apple Knight 2's *systems and game feel* (gear
> loop, tight combat, secrets, replay for 100%). Everything in Ashen Oath is original:
> names, art, levels, story, music and UI. Do not copy any of its assets, names or level
> layouts.
>
> **Retained decision (user request, before this doc):** jumping is a fixed-height jump
> plus a **double jump** (no hold-to-jump-higher). A hit with the air attack gives the
> double jump back.

## Core combat (Phase 1–2)
- Melee combo: 3 hits on ground, plus a separate AIR ATTACK (and a downward air strike that bounces off enemies).
- PARRY: its own button (not the attack button). Short timing window (~150ms) with a cooldown (~0.5s) so it cannot be spammed. A successful parry stuns the enemy (shows a "!" / spark), and the next hit does bonus damage.
- DEFLECT: well-timed attacks/parries knock enemy projectiles (arrows) back at enemies.
- DASH: short dash with invincibility frames, cooldown shown on the HUD.
- LEDGE HANG: grab and climb ledges.
- Health BAR (not hearts).
- Enemy AI: enemies notice the player approaching from behind after a short delay, telegraph every attack, patrol and chase — but can be lured into spike pits and traps. Traps (spikes, falling stones, sand pits, fire jets) damage enemies too.

## Levels
- Story mode: worlds with numbered levels (1-1, 1-2…). World 1 = The Sunken City (10 levels, boss on 1-10).
- Every level: exactly 2 secret areas (behind cracked walls, hidden ledges, fake walls) with treasure; several chests (gold), checkpoints, traps.
- Level-complete screen shows: chests found X/Y, secrets found X/2, time, gold earned. Level select shows completion per level so players replay for 100%.
- Only ship complete worlds — never a world without its final level.

## Loadout & progression (shop screen with tabs, like a character screen)
Tabs: ARMORS (skins) · WEAPONS · ABILITIES · COMPANIONS. Grid of items on the left, preview + stats + upgrade buttons on the right, "Equipped" label, play button.
- Two currencies: Gold (common: chests, enemies, levels) and Ember Shards (rare: secret areas, bosses, Trial mode, achievements). Both earnable only by playing — no pay-to-win.
- ARMORS (passive boosts, upgradable levels 1–5, each level increases the bonus): e.g. Oathguard (default), Sand Wanderer (+move speed), Bronze Sentinel (+armor), Ash Wraith (+ash meter gain), Djinn-Touched (+ability damage). Start with 6 armors; each is a recolor/variant of the Rakan sprite with distinct details.
- WEAPONS (each has its own stats AND a unique special ability on a cooldown): Khopesh (spinning slash), Stone Maul (ground slam shockwave, breaks cracked walls), Oath Javelins (piercing throw). Upgradable (damage, speed). Data-driven so new weapons are easy to add.
- ABILITIES (ranged/utility, equip 1–2): Ember Bolt (projectile), Sand Veil (brief shield), Ash Strike (big burst, uses ash meter).
- COMPANIONS (assist in combat, upgradable): Desert Falcon (dives at enemies), Ember Wisp (shoots small embers), Sand Scarab (collects nearby gold).
- All stats, prices, and upgrade curves live in data files (src/data/*.json) so I can balance them.

## Game modes
- Story Mode (main).
- Trial of the Sands (unlocks after world 1-5): random levels, ONE life, rewards Ember Shards; tracks best streak.

## Monetization (web portal friendly, all optional)
- Rewarded video: "Offering" (+gold on shop screen), "Rise Again" (revive at checkpoint once per level), "Double rewards" on level complete, "Open the sealed chest" (bonus chest at level end).
- Interstitials only between levels via AdService.gameplayStop/Start, never mid-level, and not after every level (frequency cap in config).
- No real-money purchases for now; keep an IAP-ready interface stub only.

## Feel checklist (verify every phase)
Tight controls, hit-stop, screen shake, enemy flash, readable telegraphs, quick respawn (<1s), constant small rewards, secrets that feel clever to find.

## Story & the journey (added 2026-12-05, user request)
- **Premise.** Long ago the Oathguard swore to guard the world's Ember Gates. In a drought, the king
  of Ur-Saba bargained with **Azhar of the Hollow Flame**, a djinn who eats names: rain fell for a
  year, then the city was buried in a single night and forgotten. **Rakan**, the last Oathguard,
  wakes in its tomb with a piece of Azhar's fire caught in his arm: the oath he never finished.
- **The guide.** **Sefa, the Lantern Keeper**, a small spirit-woman with the Last Lantern, woke him.
  She appears in levels to tell the story and point the way (she also keeps the camp: the loadout
  screen). Conversations live in `src/data/story.json`; place her with `L.npc(x, id)`.
- **The journey.** Azhar walks from world to world through the Ember Gates; Rakan follows him to
  fight the evil in each. Each world = a land Azhar bargained with, 10 levels, a boss on x-10.
  1. The Sunken City (Ur-Saba) - shipped. Boss: the Hollow Warden, Rakan's old commander (freed).
  2. The Valley of Fortresses. 3. The Crimson Plain. 4. Mirefen, the Drowned Wood. 5. The Frostforge
  Peaks. 6. The Sky Bazaar. 7. The Hollow Throne.
  Unshipped worlds show on the level select as sealed gates (names + one line), never as playable stubs.
- **Nizar (story update 2026-12-06).** Rakan has a son, **Nizar**, a young Oathguard squire he trained
  with the spear. When the king offered the Oathguard to Azhar and Rakan resisted, Azhar took Nizar and
  did NOT eat his name: he keeps it burning inside the Hollow Flame as a hostage against the oath. Nizar
  is frozen in ember, unaging, carried by Azhar from world to world. Rakan's goal is now: finish the
  oath AND bring his son back. Where it is told: `tomb1_wake` (Rakan asks for his son), `market2_memory`
  (Rakan remembers teaching him the spear), `temple1_gates` (Sefa: Azhar keeps some names burning, a
  chain on those who resist), `warden_gate` (the Warden reveals the truth and where Azhar fled).
- **Memories (World 1 collectible).** Three keepsakes of Nizar, one glowing item each, in existing
  secret areas: a worn wooden toy horse (1-1), a child's practice spear with a cloth-blunted tip (1-5), a
  carving of a warrior and a boy holding one spear (1-7). Picked up once (a 1-2 line caption), saved in
  `save.memories`, shown as "Memories X/3" on the World 1 level select. Captions live in
  `src/data/story.json` (`memories`); levels place them with `Map.secret_pocket(..., memory=id)`.
- **World 2, The Valley of Fortresses - shipped (10 levels).** An oasis valley under a night sky, a chain of mudbrick
  fortresses held by Azhar's pact-bound forces (grey, ember-eyed soldiers, raiders, hounds; never a real people).
  Levels: 2-1 The Palm Road (night approach), 2-2 The Siege Camp (defend three tents in waves), 2-3 The First Fort
  (crossfire galleries, deflect arrows), 2-4 The Cisterns (dark, shallow water), 2-5 The Tower Fort (Nizar's glimpse,
  the Gatekeeper mini-boss), 2-6 Night Raid (lamplight and noise alert patrols), 2-7 Rams and Ramparts (escort the ram),
  2-8 The Shrine of the Oath (three trial halls; earn Sayf al-Ahd), 2-9 The Great Gate (grip, pull, carry, throw, bridge),
  2-10 The Stone-Helm Champion (the only level inside the citadel).
  New enemies (`enemies.json`, same telegraphed AI): Pact Raider (hops back from a swing), Spear Guard (long thrust,
  frontal block), Wall Archer (volleys of three), Oil Pourer (burning column, glow marks it), Siege Brute (charge that
  shatters cracked stone), Ember Hound (pack call), the Gatekeeper (halberd slam, shield bash, calls two Spear Guards
  at half health) and the Stone-Helm Champion (3 phases: duel, pact, helm split).
  **Sayf al-Ahd** (`weapons.json`, 4th family): twin-tipped forked bronze sword, a faster combo with a taller hitbox, special
  **Forked Strike** (two arcs hit two foes, arrows caught by it split in two and both go home). Found at the 2-8 shrine,
  forged in the shop (Flame Sayf: burn, Wind Sayf: swift). It reuses the khopesh pose art (a tinted slash), not new Rakan frames.
  **The Great Gate (2-9):** attacks, javelins and the maul bounce off it; UP (or standing still) grips it, mashing ATTACK
  pulls until the chains burst; carrying it (slower, no dash/special, ATTACK throws) blocks arrows and oil from the
  front; thrown inside the throw zone it flattens foes, smashes the cracked barricade and lands across the trench as a
  bridge. Input is `Input.carry` ('pull' | 'carry'); the scene counts attack presses in `Input.presses`.
  **Memories (World 2):** a small sandal, ember-scorched (2-3); a sling Nizar made from a palm rope (2-6); a note scratched
  in mudbrick, "Father will come." (2-8). Shown as "Memories X/3" on the World 2 page.
  **Gear:** Valley Scout armor (stat `dash`: faster dash recharge), Palm Sprite companion (gathers gold from far away).
  Ending: the Champion falls, the ember leaves him, Azhar's laugh echoes and he flees with Nizar to the Crimson Plain.
- **PLANNED, not built - World 3, The Crimson Plain.** Rakan finds Nizar and frees his name from the
  fire. Final boss: a giant three-headed infernal red camel (no rider) that summons soldiers. In 3-9
  Rakan is badly wounded; in 3-10 the player controls **NIZAR** with a new weapon, the **Spear of Dawn**
  (long reach, a charging thrust, and the charged throw "Dawn Pierce"), who brings the beast down by
  driving the spear into its ember heart.

## Design decisions (added after the spec above, same authority)
- **D1 · Forged weapon versions are weapons in their own right (2026-12-04).** Each weapon
  family (Khopesh, Stone Maul, Oath Javelins) has a base weapon plus forged versions
  (e.g. an ember Khopesh that burns, an obsidian Maul). In the WEAPONS tab every version is
  its own grid item with its own stats and its own take on the family special (the ember
  Khopesh's spinning slash sets foes alight). Versions are bought with Gold, and the rarest
  ones also cost Ember Shards. **Upgrade levels (damage, speed) belong to the family**, so
  buying a new version never resets your progress. All of this lives in
  `src/data/weapons.json`, so adding a version is a data change only.
  *Why:* this keeps the "buy new versions of a weapon with abilities" loop players already
  have, fits "data-driven so new weapons are easy to add", and gives Ember Shards a goal.
- **D2 · The old Upgrades tab goes away.** The design has no generic upgrades tab. Health
  and ash-meter boosts become part of armor levels 1–5. Weapon damage and speed become
  weapon-family upgrades. Javelin quiver size becomes an Oath Javelins upgrade. Save
  migration refunds the gold spent on old upgrades, so nobody loses anything.
- **D3 · Falling costs a little gold; Rise Again saves it.** Dying in story mode sends Rakan back
  to the last checkpoint and drops 15% of the gold found in that run (`deathGoldLossPct` in
  economy.json). "Rise Again" (rewarded, once per level) returns him to the checkpoint without
  the loss and with a full Ash meter. In the Trial (one life) Rise Again continues the run once.
  The choice only shows when 25+ gold is at risk (or at the boss), so respawn stays instant otherwise.
- **D4 · Ash Strike is an ability.** It sits in an ability slot like Ember Bolt and Sand Veil
  (it fires from the full Ash meter instead of a cooldown). Slot 1 is free, slot 2 is bought.
  Keys: R weapon special, F slot 1, G slot 2 (touch: SPEC and the two ability buttons).
- **D5 · Secret types.** Each level's two secrets mix cracked walls (break with a finisher or
  the maul), hidden ledges (double jump / ledge grab) and fake walls (stone that Rakan walks
  through; a trickle of sand gives it away). Each secret holds a gilded chest with an Ember
  Shard (first time only) and extra gold.
- **D6 · Trial rooms.** The Trial of the Sands draws from a pool of short rooms (an Ember Arena
  with waves plus six one-idea gauntlets). Each cleared room banks its gold and pays shards at
  once, so quitting never loses rewards.
- **D8 · Knight art style for every character (2026-12-07).** All characters, enemies, bosses, NPCs,
  portraits and weapons are drawn in the style of the "FREE Knight 2D Pixel Art" pack (used only as a
  style reference, kept git-ignored in `art-src/knight/`; none of its pixels ship): Endesga-64 colours,
  no black ink (each part is ringed by its own dark tone), cool shadows, bright highlights, white swing
  smears. `scripts/pixlib.py` has a `knight` render mode (`set_style('knight')` / `with style(...)`);
  terrain, backgrounds and world props keep the chunky style. Rakan is still his own warrior,
  redesigned for the look: open steel helm with a red wrap whose tails stream back, the ember eye, red
  scarf over the mouth, steel breastplate and red tabard, navy-blue cape, the charred cursed arm under
  a steel pauldron. Armor skins remap his cape, red cloth and leather (catalog.ts RAKAN_RAMPS).
- **D7 · More detailed characters, original size (2026-12-05).** Rakan keeps his original size
  (~34 px, about 2 tiles; a 40 px version was tried and felt far too big on iPhone) but with a more
  readable design (light head-wrap, ember eye, pauldron, navy cape, red scarf, grey cursed arm; restyled in D8).
  Enemies are drawn 1.1x their first rig and the Warden 1.4x, so the boss towers over Rakan; all
  at the same native pixel scale. Sand Husks carry rusty swords; every enemy shows a health bar once
  hurt or hunting, and hits show damage numbers.
- **D8 · Touch controls (2026-12-05).** Icon buttons, sized for thumbs and kept clear of the notch
  and rounded corners. The lower-left corner is one move pad (slide between left and right); a thumb
  sliding onto another button presses it. Skill buttons only show when something is equipped,
  with their own icon and recharge sweep. Parry keeps its own button (core rule).
- **D9 · World dressing (2026-12-05).** Terrain is auto-tiled at load (lit edges, crust on top,
  darker deep rock) in three themes (tomb, desert, temple). Each level is dressed by a seeded
  scatter of ruins, statues, urns, bones, roots, chains, banners, lanterns, braziers and grass, over
  a parallax skyline of buried Ur-Saba, with light shafts and dust underground. Purely visual.
- **D10 · Hit combos (2026-12-05).** Hits within 1.6 s chain into a combo shown on the HUD; every 10
  hits pays a little gold and Ash. A small, constant reward that makes aggressive play feel good.
- **D11 · The screen always fits (2026-12-05).** The game sizes itself from the visible viewport
  (its container is pinned to the four screen edges; CSS 100vh overflows on iPhone and visualViewport left black bars), refreshes on rotation, and keeps the HUD inside the
  safe area.
- **D12 · Every phone is filled (2026-12-05).** The game is 216 px tall and 384-640 px wide: the
  width follows the screen shape live (rotation, browser bars), so there are no side bars on any
  phone (an old Galaxy A30 in Chrome is ~2.7:1, an iPhone in Safari ~2.2:1). Android goes full
  screen on the first tap when the game is opened directly (not inside a portal iframe).
- **D13 · Levels go down and up (2026-12-05).** World 1 maps are 24 tiles tall. Each level gets
  caves under the ground (a hole drops Rakan into a tunnel with a chest, coins and Tomb Bats; ledges
  climb back out; a cracked wall hides a niche with another chest) and treasure ledges up high
  reached by floating steps. Built by `extras()` in scripts/levels/lib.py; spike pits keep their
  old floor.
- **D14 · Things break and bodies stay (2026-12-05).** Chests burst into splinters when opened;
  about a third of the pots are wooden crates that splinter. Fallen foes leave their bodies on the
  ground: strike one and it is flung away (they sink into the sand after 30 s).
- **D15 · Animals of the Sunken City (2026-12-05).** Tomb Bats (fly, dive) live in the caves;
  Desert Jackals (fast, bite) and Sand Cobras (rear, spit venom that can be parried home) roam the
  surface from 1-3 on and join the Trial waves.

- **D16 · HD cartoon style test (2026-12-07, experiment, not adopted).** Key 0 in level 1-1 swaps
  Rakan, Sand Husks, Cursed Archers, the tomb tiles and the backdrop for HD vector art (4x canvas,
  cameras zoomed 4x, cutout rig that shadows the game sprites; art only, no gameplay change).
  Source: scripts/art/styletest_hd.py, src/styletest/. Findings and a full-conversion estimate:
  docs/styletest_hd/README.md. Round 2 (same day): everything visible in 1-1 in one ink style
  (hand-drawn stone terrain and faded back walls, every prop, decor piece, trap, pickup, effect,
  HUD icon, the Fredoka font, rigs for all seven 1-1 enemy types); pixel textures are re-pointed at
  HD sheets frame by frame. Report: docs/styletest_hd/round2/README.md.
- **D17 · The HD ink style is the final art style (2026-12-07).** Locked in from the D16 test: the
  game always renders at 4x with every camera zoomed 4x (world units, physics, levels and hitboxes
  unchanged), characters are cutout rigs, every texture with HD art is re-pointed at it at boot, and
  text is Fredoka. The old pixel art only remains for assets not converted yet. Rules and exact values:
  [ART_STYLE.md](ART_STYLE.md); order of the remaining work: [ART_CONVERSION_PLAN.md](ART_CONVERSION_PLAN.md).
