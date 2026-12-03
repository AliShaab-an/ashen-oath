# Ashen Oath — 2D pixel-art action platformer (Phaser 3 + TypeScript + Vite)

*Rakan, last of the Oathguard, cursed by the king's pact with Azhar, the Ember Djinn.*
Story/characters are still being written; content is data-driven so it can change without touching engine code.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server at http://localhost:5173 (add `?touch=1` to preview touch controls on desktop) |
| `npm run build` | Type-check + production build into `dist/`, then **prunes `dist/assets`** to only the files the game loads (raw art packs, `.aseprite` files etc. are dropped) |
| `npm run preview` | Serve the production build |
| `npm run lint` | ESLint + `tsc --noEmit` |
| `npm run format` | Prettier |
| `npm run prep:assets` | (Python + Pillow) rebuilds derived art: `tilesets/ashen_desert.png`, `enemies/mummy/sand_husk_walk.png` |
| `python scripts/gen-characters.py` / `gen-fx.py` | Regenerate the original enemy sprite sheets (`public/assets/enemies/`) and effect sheets (`public/assets/fx/`) |
| `python scripts/audit-sheets.py` | Checks every sheet's frame size / anim range / bottom padding against `assets.ts` |
| `python scripts/check-sprites.py FRAME_W strips...` | Frame-by-frame pixel-art quality check (orphans, doublies, ...) |
| `npm run gen:assets` | Regenerates the sample map `maps/level1.json` (**overwrites** it — don't run after editing in Tiled) |

Controls: Arrows/WASD move · Space/Up/W jump (hold = higher, double jump) · J/X attack · K/C/Q switch weapon · **L/E Ash Strike** (when the ash meter is full) · P/Esc pause.

## Gameplay content

- **Weapons** (`src/data/weapons.json`): **Khopesh** (fast, 2-hit cosmetic combo, start weapon) · **Stone Maul** (slow, heavy, staggers enemies, *breaks cracked-wall tiles*) · **Oath Javelins** (thrown, 4 ammo, thrown javelins lie on the ground and can be picked up, *hit switches*). In the sample level the Maul and Javelins come from chests.
- **Ash meter**: filled by defeating enemies (`ashValue` in enemies.json). When full, press L/E for **Ash Strike** (64px-radius burst: damage, stagger, clears enemy shots).
- **Enemies** (`src/data/enemies.json`): Sand Husk (patroller), Dune Scorpion (telegraphed lunge), Carrion Swarm (flying diver), Cursed Archer, Shieldbearer, Hollow Warden (boss data only) — Cursed Archer, Shieldbearer (blocks light hits from the front; Maul / Ash Strike break the guard) and Hollow Warden (boss: sword + ember slam, phase 2 below half HP) all have original art. The Warden is not placed in the sample map yet.
- **Ads** (all go through `AdService`; the stub grants rewards): **Rise Again** (Game Over, revive once per run) · **Offering** (Level Complete, doubles gold) · **Blessing of the Oath** (Level Select, next level starts with a full ash meter).

## Structure

```
src/
  main.ts            Phaser config: 384x216 base, FIT + centered, pixelArt, roundPixels
  config/            constants.ts — feel tuning, ash/Ash Strike numbers, depths, colours
  data/
    assets.ts        ALL asset keys, file paths, frame sizes, animation defs, actor pivots
    weapons.json, enemies.json, levels.json (+ typed accessors in index.ts)
  weapons/           WeaponDef schema
  entities/          Player, Projectile, Pickups (Coin/Checkpoint/Chest/Exit/Switch/Gate/JavelinPickup)
  entities/enemies/  Enemy base, Patroller, Shooter, Lunger, Diver, registry (behavior -> class)
  scenes/            Boot, Preload, MainMenu, LevelSelect, Game, UI (HUD), Pause, GameOver, LevelComplete
  systems/           InputSystem (keyboard+touch), SaveSystem, AudioManager (synth SFX),
                     Juice (hit-stop/shake/flash/embers), textures (remaining placeholders), services
  ads/               AdService interface + NoopAdService
  ui/                Button helpers, TouchControls
public/assets/       Art packs (raw), ashen/ (original), tilesets/ + derived files, maps/*.json (Tiled)
scripts/             prep-assets.py, generate-assets.mjs, prune-dist.mjs
```

## Art & scale

Everything is drawn at **1:1 (no sprite scaling)** on a 384×216 canvas (24×13.5 tiles of 16px). The hero is ~21px tall, enemies 22–25px, so proportions come straight from the packs. The canvas is scaled up by the browser (FIT, nearest-neighbour; 384×216 divides evenly into 1920×1080).

**Swapping art:** edit `src/data/assets.ts` only — paths, frame sizes (`SHEETS`), animation frame ranges (`ANIMS`), pivots (`HERO_ART`, `ENEMY_ART`, `HERO_ATTACKS`). Actors are positioned by their **feet** (origin bottom); `pivotX` is the horizontal body centre inside the frame. The physics bodies are separate from the art size (`HERO_ART.bodyWidth/Height`, `width/height` in enemies.json).

Still generated placeholders (`systems/textures.ts`): checkpoint, chest, level exit, switch lever. Drop a real image with the same key into `IMAGES` and the placeholder is skipped.

## Add a weapon
Add an object to `src/data/weapons.json` (fields documented in `weapons/types.ts`).
- Melee: `kind: "melee"` + `hitbox`; timeline = `windupMs` → `activeMs` → `recoveryMs`. `swingAnim` picks the hero animation (`light`/`heavy`, defined in `HERO_ATTACKS`); the colour draws a swing arc. `staggerMs` extends enemy stun; `breaksWalls: true` lets it destroy cracked-wall tiles.
- Ranged: `kind: "ranged"` + `projectile` (texture key from `assets.ts`) + `ammo`; `hitsSwitches: true` lets shots trigger switches. Thrown shots drop a pickup.
- `unlockedByDefault`, otherwise give it via a Tiled chest (`weapon` property = id).

## Add an enemy
1. Add an entry to `src/data/enemies.json`: `behavior` (`patroller`, `shooter`, `lunger`, `diver`), `art` (key of `ENEMY_ART`), optional `tint`/`scale`, stats, `ashValue`, and the behaviour block (`lunge` / `dive` / `shooter`).
2. New art? add its sheets/anims to `assets.ts` (`<prefix>_idle|walk|attack|hurt|death`; use `_l`/`_r` suffixes if you have separate left/right frames) and an `ENEMY_ART` entry.
3. Place it in Tiled: object type `enemy`, property `enemy` = id (flying enemies: place them in mid-air).

New AI: subclass `Enemy`, register in `entities/enemies/registry.ts`.

## Add a Tiled level
1. Orthogonal 16×16 map, embedded tileset named **`tiles`** using `public/assets/tilesets/ashen_desert.png` (ids: 1 brick top, 2 brick fill, 3 sandstone, 4 **cracked wall**, 5 brick shadow). Save as JSON in `public/assets/maps/`.
2. Layers: `ground` (solid tiles; tile 4 is breakable by the Stone Maul), optional `secret_cover` (decorative tiles hiding a secret; fades when entered), and object layer `objects` with types:
   `player_spawn`, `coin`, `checkpoint`, `chest` (`weapon` string, `coins` int), `exit`, `secret` (zone rectangle), `enemy` (`enemy` = id), `switch` (`group` string), `gate` (rectangle + `group`; opens when a switch with the same group is hit by a javelin).
   Ground objects sit with their bottom edge on the floor.
3. Optional map property `background` (colour behind the parallax).
4. Register in `src/data/levels.json`.

Stars: finish · collect every `coin` · enter the `secret` zone.

## Ads (Poki / CrazyGames)
Implement `AdService` and replace `new NoopAdService()` in `systems/services.ts`. `gameplayStart/Stop` are called on play/pause/death/complete; audio is muted during ads.

## Save data
`localStorage` key `firstgame.save.v1` (try/catch; falls back to memory). Unknown weapon ids from older saves are dropped on load.

See `CREDITS.md` for asset licenses (two entries still need confirming).
