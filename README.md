# Ashen Oath

*Rakan, last of the Oathguard, wakes in a tomb beneath the buried city of Ur-Saba.*

A 2D pixel-art action platformer for Poki / CrazyGames, built with Phaser 3.90, TypeScript (strict), Vite and Arcade Physics. This is a rebuild that puts game feel first. The previous version is tagged `v0-reference` in git, with a copy in `../ashen-oath`.

**Status: Phase 1, the vertical slice.** It has one level ("The Waking Tomb"), Rakan with the Khopesh combo, air attack and dodge roll, the Sand Husk and Cursed Archer, a checkpoint, coins, pots and a cracked-wall secret.

## Run

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server. Add `?touch` to force the touch buttons on desktop. |
| `npm run build` | Type-check, production build, then prune `dist/assets` down to the files the game actually loads. |
| `npm run lint` | ESLint plus `tsc --noEmit`. |
| `npm run gen:art` | Regenerate Rakan, the enemies, props and particles (Python + Pillow + numpy). |
| `npm run gen:level` | Regenerate `maps/tomb1.json`. **This overwrites Tiled edits.** |
| `python scripts/check-sprites.py W strips…` | Frame-by-frame pixel-art quality check (pixel-art-studio rubric). |

**Controls**

| Action | Keys |
| --- | --- |
| Move | Arrows / WASD |
| Jump | Space / Z / Up (hold to jump higher) |
| Attack | X / J (press again for the combo; in the air it's an air attack) |
| Dodge roll | C / K / Shift |
| Pause | P / Esc (the game also pauses when the tab loses focus) |
| Debug | ` (backquote) |

## Tuning the feel

**Every feel number lives in `src/config/tuning.ts`.** That covers speeds, acceleration, gravity, jump, coyote time, buffers, dodge, hit-stop, shake, camera, health and respawn.

Press **`** in-game to see the hitboxes:
- **Green:** hurtboxes.
- **Red:** active attack boxes.

The same key opens a live slider panel with toggles for damage numbers and god mode. "Copy values as JSON" lets you paste good values back into `tuning.ts`.

Attack timings, frames, damage, knockback and hitboxes are data in `src/data/weapons.json`. Enemy stats, telegraph lengths and recovery windows are in `src/data/enemies.json`.

## How the feel works

**Movement**
- Full speed in about 70 ms and a stop in about 65 ms.
- Coyote time 100 ms and jump buffer 120 ms.
- Variable jump height (release early for a short hop), with faster falls than rises.
- A small apex hang, and slightly reduced air control.

**Combat**
- **Combo:** three hits, buffered. A press at any time during a swing queues the next action.
- **Cancels:** after the hit frame you can cancel into a jump, a dodge or the next hit.
- **Finisher:** the third hit is slower and heavier. It launches enemies and breaks brittle cracked walls.
- **Air attack:** slows your fall, and hitting an enemy bounces you up.
- **Dodge roll:** 260 ms, with 220 ms of invincibility. You can jump out of its second half.
- **Hits:** every hit gets hit-stop (heavier on the finisher and on kills), shake scaled to the impact, a white flash, knockback, ember sparks and a sound hook (`src/core/Sfx.ts`).

**Fair enemies**
- No contact damage.
- Every attack has a held wind-up pose with flashes (white, then ember) before it can hurt you.
- After attacking, an enemy stands open in a recovery window.
- Your hits interrupt them.
- Archer arrows aim at you, can be dodged, jumped or cut out of the air, and have a capped angle.

**Death:** back at the checkpoint in about 0.55 s. Enemies you killed stay dead.

## World scale

Everything is 1:1 pixels on a **384×216** canvas, which scales by exact integers to 1920×1080. Tiles are 16 px, Rakan is about 31 px tall (2 tiles) and enemies are 26–30 px. Nothing is scaled at runtime.

## Structure

```
src/config/tuning.ts     every feel number + which ones get debug sliders
src/data/                assets.ts (manifest: keys, paths, frames, pivots, anims), weapons.json, enemies.json, index.ts (types, levels)
src/core/                Input (buffered actions, keyboard + touch), Feel (hit-stop, shake, flash, fx, particles),
                         Sfx (sound hooks), Debug (` overlay + sliders), depth (sizes, layers)
src/entities/            Player (state machine), Enemy (+ Husk, Archer), Props (coins, pots, stele, tablets, torches, arrows)
src/scenes/              Boot (load), Title, Game (level + combat resolution + flow), Hud (HUD, inscriptions, pause, results, touch)
src/ads/                 AdService interface + NoopAdService + services
scripts/                 art/ (rakan, enemies, props), gen-fx.py, gen-level1.py, pixlib.py, check-sprites.py, prune-dist.mjs
```

## Level design: "The Waking Tomb"

Each idea is taught, then tested, then twisted:
1. Wake up, then move and collect coins.
2. Jump the steps and the spike pit.
3. A lone Husk teaches attacking.
4. Two Husks teach the combo. A platform and a high ledge hold coins.
5. A Husk on a raised block.
6. The checkpoint.
7. An Archer teaches dodging or jumping its arrows.
8. A Husk and an Archer together.
9. A cracked wall, broken by the combo finisher, opens the secret chamber with the star.
10. The final fight, then the exit.

The story is told only through six wall inscriptions.

**Stars:** finish, all 36 coins, and the secret star.
