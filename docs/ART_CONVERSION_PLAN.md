# Art conversion plan

This lists every asset still in the old pixel-art style, in the order to convert it. **Nothing on this list has been converted yet.** Each item must follow `docs/ART_STYLE.md` and pass its character checklist.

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

## Order

### 1. Leftovers in the converted levels (small and quick)

| Asset | Where | Notes |
|---|---|---|
| `trap_chain` (tiled chain above falling stones) | 1-1 onward | It is a tiled sprite, so it needs an HD twin like the sand pits |
| `chip` (chest and crate splinters) | every level | Particle frame |
| `companions` (falcon, scarab and other pets) | every level when equipped | Needs a small rig, or a sheet per pet |
| `icon_health`, `icon_star` | none | Unused (no code references them): remove them from `assets.ts` |
| HUD health bar, boss bar and panels | HUD | Still flat rectangles from the pixel HUD: redraw as inked, rounded bars like the ash meter |
| Enemy health bars over heads | every level | Same treatment |

### 2. Rakan, complete (he is on screen all the time)

| Asset | Notes |
|---|---|
| Maul moves | `maul`, `parry_maul`, `plunge_maul`, `dash_maul`: the rig always draws the khopesh today. Needs a maul part and weapon-specific poses |
| Javelin moves | `throw`, `parry_jav`, `plunge_jav`, `dash_jav`, plus the held javelin |
| Sayf al-Ahd | Its own blade part, plus the Forked Strike pose |
| Ash Strike | `ash`: the blazing fist pose |
| Carry, pull and throw the Great Gate (2-9) | New poses |
| Armor skins (8) | The rig ignores the armor colours today. Each armor becomes a palette swap of the rig parts (cloak, scarf, leather) |

### 3. World 1, the rest

| Asset | Levels | Notes |
|---|---|---|
| Desert terrain theme (`terrain` row 1) and plank row | 1-4, 1-5, 1-8, 1-9 | Sandstone tileset, back wall, desert decor variants |
| Desert backdrop (`bg_de1`…`bg_de5`) and the city layers (`bg_city_far`, `bg_city_near`) | 1-4, 1-5, 1-8, 1-9 | Two or three hazy layers with the buried skyline of Ur-Saba |
| Temple terrain theme (row 2) | 1-6, 1-7, 1-10 | Dark slate with gilded lips |
| Underground backdrop for the temple (`bg_ug1`…`bg_ug5`) | 1-6, 1-7, 1-10 | |
| Carrion Swarm (vultures) | 1-4 onward | Flyer rig, swarm of 3–5 |
| Weapon shrines (`shrine_maul`, `shrine_javelins`) | 1-3, 1-5 | Sheet, 2 frames |
| Lever, gate (`lever`, `gate`) | World 1 | Sheets |
| Hollow Warden boss, both phases (`warden_*`, `warden2_*`) | 1-10 | Boss rig (≥ 1.4× Rakan), plus its sword and ember attacks |

### 4. World 2, the Valley of Fortresses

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
| Nizar glimpse (`nizar_glimpse`) | World 2 | Sheet, ember silhouette |
| Water (`addWater` graphics) | 2-4 | Inked surface line and fog |
| Stone-Helm Champion, 3 phases (`champion_*`, `champion2_*`, `champion3_*`) | 2-10 | Boss rig, one pose set per phase |

### 5. Menus, shop and level select

| Screen | What is still old |
|---|---|
| Main menu (`MenuScene`) | Pixel Rakan sprite and the pixel underground backdrop. Use the HD rig (a non-gameplay puppet) and the HD backdrop |
| Level select (`LevelSelectScene`) | Level cards, panels and lock badges are flat vector rectangles (not pixel art, but not inked): redraw as inked panels with a level thumbnail per world |
| Shop / loadout (`ShopScene`) | Pixel Rakan preview per armor (convert after the armor skins in step 2); companion icons (`companions`). Weapon icons are converted |
| Results (`ResultsScene`) | Chests are converted; panels and stats boxes are flat rectangles: redraw inked |
| Boot / loading screen | Title and bar: redo with the HD logo |
| Store covers (`scripts/make-covers.py`) | Built from pixel art: rebuild from HD screenshots |

### 6. Cutscene portraits and story art

| Asset | Notes |
|---|---|
| Dialogue portraits (`portraits`: Sefa, Rakan, Warden, Champion, Azhar) | Converted, but as simple busts. Redraw at final quality with expressions (neutral, angry, sad) |
| Memories and the ending art (World 1 and World 2 endings) | Check each story screen; redraw any still in pixel art |
