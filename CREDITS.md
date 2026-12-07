# Credits

## Shipped in the game

| Asset | Used for | Author | Link | License |
| --- | --- | --- | --- | --- |
| **Cave and Desert Tileset (1.0)** — `public/assets/tiles/foozle/` | Brick tiles (via `tilesets/ashen_desert.png`), underground and desert parallax backgrounds, wall torches, spikes | Baldur (commissioned by Foozle, distributed by Foozle) | https://www.foozle.io / https://foozlecc.itch.io/ | CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) — attribution not required |
| **pixelfx** effects library — sheets in `public/assets/fx/fx_slash*.png`, `fx_spark_ember.png`, `fx_death_poof.png`, `fx_collect.png` | Khopesh slash arcs, hit sparks, death poof, coin collect burst (rendered from `melee/sword-slash`, `impacts/hit-spark`, `spawn/poof`, `pickups/collect-burst`, recoloured to the game palette) | Patch and Hugo Duprez (Sprite Fusion) | https://github.com/patch-gg/pixelfx | MIT — Copyright (c) 2026 Patch; Copyright (c) 2026 Hugo Duprez |
| **`public/assets/hd/`** (the HD ink art: characters, terrain, props, effects, HUD) | The game's art style (`docs/ART_STYLE.md`) | Original assets made for this game (`scripts/art/hd_chars.py`, `hd_world.py`) | — | Original — owned by the project author |
| **Fredoka** font — `public/assets/hd/fonts/Fredoka.ttf` | All in-game text | The Fredoka Project Authors | https://github.com/google/fonts/tree/main/ofl/fredoka | SIL Open Font License 1.1 (`public/assets/hd/fonts/OFL.txt`) |
| **`public/assets/hero/rakan/`** | Rakan, the hero (all animations) | Original assets made for this game (`scripts/art/rakan.py`) | — | Original — owned by the project author |
| **`public/assets/enemies/`** (`sand_husk`, `cursed_archer`, `shieldbearer`, `dune_scorpion`, `carrion_swarm`, `hollow_warden`) | All enemies and the boss (both phases) | Original assets made for this game (`scripts/art/enemies.py`, `enemies2.py`, `warden.py`) | — | Original — owned by the project author |
| **`public/assets/props/`** | Pot, Oath stele (checkpoint), inscription tablet, tomb door, weapon shrines, lever, gate, crumbling block, heart, weapon icons | Original assets made for this game (`scripts/art/props.py`) | — | Original — owned by the project author |
| **`public/assets/fx/fx_particles.png`, `proj_arrow.png`, `proj_fireball.png`, `fx_ash_burst.png`** | Particles (sand, ash, embers), arrows, boss fireballs, Ash Strike burst | Original assets made for this game (`scripts/gen-fx.py`) | — | Original — owned by the project author |
| **`public/assets/ashen/`** | Coin, heart, star icons; cracked-wall and sandstone tiles | Original assets made for this game | — | Original — owned by the project author |

All original art is drawn procedurally (shared toolkit `scripts/pixlib.py`) in the game palette:
sand #B08048, bone #E8DEC4, blue-black #0E101C, ember red #BE281E, ember orange #FF6E28, plus
hue-shifted ramps. Re-run `npm run gen:art` to regenerate.

**Derived:** `public/assets/tilesets/ashen_desert.png` — Foozle base tiles + the `ashen/` sandstone
and cracked-wall tiles (`scripts/prep-assets.py`).

**Music and sound:** all synthesized in code at runtime (`src/core/Sfx.ts`, procedural Hijaz-mode soundtrack). No audio files, no third-party audio.

**Store covers** (`submission/covers/`, not shipped in the game): made from the game's own art by `scripts/make-covers.py`.
The title lettering uses the *Constantia Bold* font installed with Windows (Microsoft). Microsoft's font licence generally allows
using system fonts to make static images, but confirm it for your case or swap `FONT` in the script for an open-licence font
(e.g. Cinzel, OFL) before publishing.

## In the repo but NOT shipped (reference only; pruned from `dist/` at build)

| Pack | Author | Notes |
| --- | --- | --- |
| Warrior — `public/assets/hero/*.png` | fixels | Previous hero, replaced by the original Rakan. License/link never confirmed. |
| Mummy — `public/assets/enemies/mummy/` | raincstudios | Previous Sand Husk. License/link never confirmed. |
| Free desert enemies — `public/assets/enemies/craftpix/` | CraftPix | Old scorpion / vulture art, replaced by original sprites. https://craftpix.net/file-licenses/ |

> If any of these come back into the game, confirm their licenses first (web portals, ads).
