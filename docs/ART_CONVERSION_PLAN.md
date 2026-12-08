# Art conversion plan

This lists every asset still in the old pixel-art style, in the order to convert it. Each item must follow `docs/ART_STYLE.md` and pass its character checklist.

**The story changed** (see `docs/GAME_DESIGN.md`): World 1 will be rebuilt as "The Years of Light" (desert battles: the Wells, the Hill, the Trench). Only assets that survive the new story are converted; the rest are listed under **Postponed – old story** at the end.

**Step 2 stages:** 2A leftovers + Rakan complete (**done**), 2B generic desert theme (**done**), 2C World 2 complete (**done**), 2D menus and screens (**done**, store covers skipped).

## How conversion works

- **World sheets:** add a sheet with the same frame grid to `scripts/art/hd_world.py`. It is picked up automatically: `skinTextures` re-points the old frames, so no gameplay code changes.
- **Characters:** draw parts in `hd_chars.py`, then add a rig to `src/hd/characters.ts` and to `RIGS` and `RIGGED` in `src/hd/HdLevel.ts`.
- **A terrain theme:** add a tileset, back wall and backdrop for it, then enable it in the `HdLevel` constructor call in `GameScene` (today it is only `terrainRow === 0 && bg === 'underground'`).

**Already converted:**
- Rakan's khopesh moves.
- Sand Husk, Cursed Archer, Shieldbearer, Tomb Bat, Desert Jackal, Sand Cobra, Dune Scorpion.
- The tomb terrain, back wall and backdrop (1-1 to 1-3, plus the underground trial rooms).
- Coins, pots, crates, chests, torches, all 20 decor pieces, spikes and spike traps, fire jets, falling stones, crumbling blocks, sand pits.
- Steles, tablets, the exit door, hearts, memories, Sefa and the five portraits.
- Arrows, fireballs, javelins, particles, all effects (slashes, sparks, poof, collect, ash).
- HUD icons, weapon icons, the ash meter, the foreground silhouettes, the light pools, and the Fredoka font everywhere.
- **Stage 2A:** the falling-stone chain (HD twin), chest and crate splinters, the four companions, the inked HUD (health bar, boss bar, finds panel, inscriptions, dialogue box, every `panel()`), inked enemy health bars; `icon_health` and `icon_star` removed.
- **Stage 2C, World 2:** valley terrain (outdoor with grass lips, indoor with stone lips) and back walls, the outdoor and indoor backdrops, the 18-piece valley decor, Pact Raider, Spear Guard, Wall Archer, Oil Pourer, Ember Hound, Siege Brute, the Gatekeeper, the Stone-Helm Champion (3 phases), the battering ram, the Great Gate, the Shrine of the Oath, inked water, inked ram and gate meters. The Nizar glimpse was removed (map object, scene code, story lines, art) instead of converted.
- **Stage 2B, the generic desert** (`scripts/art/hd_desert.py`, on in 1-4, 1-5, 1-8 and 1-9): sandstone tileset with rope-lashed planks, sun-bleached back wall, two hazy backdrop layers (mesas, an oasis town, dunes, palms, a battle camp), the desert decor sheet, the Carrion Swarm (vulture rig), the lever and the gate (HD twin). Tiled-sprite twins now match by the source texture, so the chain, sand pits and gate really draw in HD (in 2A they silently kept the pixel art).
- **Stage 2A, Rakan complete:** maul, javelin and Sayf al-Ahd parts with their own poses (held, attack, throw, parry, plunge, dash), the Forked Strike with its twin ember trail, the cast pose, the Ash Strike blazing fist, a shield part and a block pose (for the new World 1), Great Gate pull, carry and heave poses, weapon-version tints, and all six armors as palette swaps of the rig parts (`hd/armor/<id>/`, loaded for the equipped armor only).

## Order

### 1. Leftovers in the converted levels — done (2A)

| Asset | Where | Notes |
|---|---|---|
| `trap_chain` (tiled chain above falling stones) | 1-1 onward | It is a tiled sprite, so it needs an HD twin like the sand pits |
| `chip` (chest and crate splinters) | every level | Particle frame |
| `companions` (falcon, scarab and other pets) | every level when equipped | Needs a small rig, or a sheet per pet |
| `icon_health`, `icon_star` | none | Unused (no code references them): remove them from `assets.ts` |
| HUD health bar, boss bar and panels | HUD | Still flat rectangles from the pixel HUD: redraw as inked, rounded bars like the ash meter |
| Enemy health bars over heads | every level | Same treatment |

### 2. Rakan, complete — done (2A)

| Asset | Notes |
|---|---|
| Maul moves | `maul`, `parry_maul`, `plunge_maul`, `dash_maul`: the rig always draws the khopesh today. Needs a maul part and weapon-specific poses |
| Javelin moves | `throw`, `parry_jav`, `plunge_jav`, `dash_jav`, plus the held javelin |
| Sayf al-Ahd | Its own blade part, plus the Forked Strike pose |
| Ash Strike | `ash`: the blazing fist pose |
| Carry, pull and throw the Great Gate (2-9) | New poses |
| Armor skins (6 + the base Oathguard) | Each armor is a palette swap of the rig parts (cloak, scarf, leather) |
| Shield + block pose | Added for the new World 1 (no gameplay uses it yet: the rig shows it for a `block` state or `ctx.block`) |

### 3. World 1, the rest — done (2B: only the generic desert parts)

| Asset | Levels | Notes |
|---|---|---|
| Desert terrain theme (`terrain` row 1) and plank row | 1-4, 1-5, 1-8, 1-9 | Sandstone tileset, back wall, desert decor variants |
| Desert backdrop (`bg_de1`…`bg_de5`) | 1-4, 1-5, 1-8, 1-9 | GENERIC and reusable: hazy dunes, rocky hills, a distant oasis town, palm silhouettes, battle-camp tents. No buried city |
| Carrion Swarm (vultures) | 1-4 onward | Flyer rig, swarm of 3–5 |
| Lever, gate (`lever`, `gate`) | World 1 | Sheets |

### 4. World 2, the Valley of Fortresses — done (2C, complete)

The Nizar glimpse was removed from World 2 in 2C (that thread no longer exists in the new story); it was not converted.


| Asset | Levels | Notes |
|---|---|---|
| Valley terrain theme (row 3), indoor variant (theme 4) | 2-1 to 2-10 | Olive stone, grass lips, mud brick walls |
| Valley backdrop (`bg_valley_sky`, `hills`, `palms`, `near`) | 2-1 to 2-9 | Green-blue haze, fortress silhouettes |
| Valley decor (`deco_valley`: palms, reeds, well, tents, banner poles, cauldrons, carts, hay, pottery, lanterns, torch posts, crates, baskets) | World 2 | Sheet with the same 40 × 64 cells |
| Pact Raider | 2-1 onward | Humanoid rig, agile (with dodge) |
| Spear Guard | | Humanoid rig, long reach |
| Wall Archer | | Must not share poses with the Cursed Archer |
| Oil Pourer | | Humanoid rig, plus the oil pot effect |
| Ember Hound | | Quadruped rig; must not share poses with the jackal |
| Siege Brute | | Big humanoid rig: slam and bash |
| Gatekeeper (mini-boss) | 2-3 | Boss rig |
| Battering ram (`ram`), Great Gate (`great_gate`) | 2-7, 2-9 | Sheets |
| Shrine of the Oath (`shrine_sayf`) | 2-8 | Sheet |
| Water (`addWater` graphics) | 2-4 | Inked surface line and fog |
| Stone-Helm Champion, 3 phases (`champion_*`, `champion2_*`, `champion3_*`) | 2-10 | Boss rig, one pose set per phase |

### 5. Menus, shop and level select (2D, done)

| Screen | Was old; now |
|---|---|
| Main menu (`MenuScene`) | **Done:** HD Rakan puppet, the HD backdrop (`menuBackdrop`, shared by every menu screen), the code-drawn logo (`ui/Logo.ts`), inked buttons |
| Level select (`LevelSelectScene`) | **Done:** inked world nodes, inked level cards, inked padlock badges, a framed backdrop thumbnail per world |
| Shop / loadout (`ShopScene`) | **Done:** HD Rakan preview per armor in an inked box, inked cards and buttons; companion and weapon icons were already HD |
| Results (`ResultsScene`) | **Done:** inked panel and an inked stat box; chests were already converted |
| Boot / loading screen | **Done:** the HD logo and an inked loading bar (drawn in code, so it shows before any asset loads) |
| Store covers (`scripts/make-covers.py`) | Built from pixel art: rebuild from HD screenshots (skipped for now) |

### 6. Cutscene portraits and story art (postponed: see below)

| Asset | Notes |
|---|---|
| Dialogue portraits (`portraits`: Sefa, Rakan, Warden, Champion, Azhar) | Converted, but as simple busts. Redraw at final quality with expressions (neutral, angry, sad) |
| Memories and the ending art (World 1 and World 2 endings) | Check each story screen; redraw any still in pixel art |

## Postponed – old story

These belong to the old World 1 story and will be replaced when World 1 is rebuilt as "The Years of Light". **Do not convert them.**

| Asset | Where | Why |
|---|---|---|
| Hollow Warden boss, both phases (`warden_*`, `warden2_*`) | 1-10 | Old World 1 boss |
| Temple terrain theme (`terrain` row 2) | 1-6, 1-7, 1-10 | The temple is not in the new World 1 |
| Temple / underground backdrop (`bg_ug1`…`bg_ug5`) | 1-6, 1-7, 1-10 | Same |
| Ur-Saba city layers (`bg_city_far`, `bg_city_near`) | 1-4, 1-5, 1-8, 1-9 | The buried city is gone; the desert backdrop is generic instead |
| Weapon shrines (`shrine_maul`, `shrine_javelins`) | 1-3, 1-5 | Weapon unlocks move with the new story |
| Final-quality story portraits (section 6) | Cutscenes | The cast and lines change with the new story |
