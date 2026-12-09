# Ashen Oath: art style guide

This is the permanent art style. All art in the game must follow it, and `docs/GAME_DESIGN.md` points here.

The values below are the ones the game is built with:
- `scripts/art/hd_chars.py` draws the characters and backdrops.
- `scripts/art/hd_world.py` draws terrain (one generator, a theme per world), props, effects and the HUD.
- `scripts/art/hd_desert.py` draws the generic desert: decor, lever, gate, backdrop and the Carrion Swarm.
- `scripts/art/hd_valley.py` draws World 2: the Pact's soldiers, the Gatekeeper, the Champion, the ram, the Great Gate, the shrine, the valley decor and the valley backdrops. Its rigs are in `src/hd/valley.ts`.
- `src/hd/` contains the renderer, the rigs and the texture re-skin.

If you change a value here, change it in the code too, and the other way round.

**In one sentence:** hand-drawn cartoon, thick black ink lines on everything you play with, flat colours with exactly one shadow tone, bold readable silhouettes, expressive faces, and a calm, foggy, low-contrast background so the play layer always pops.

All designs are our own. Our palette is sand/ochre, bone, deep blue-black and ember red. Never copy or trace another game's art.

Reference images are in `docs/art_reference/`.

| Do | Don't |
|---|---|
| ![](art_reference/do_level_1-1.png) Calm, faded back wall; dark inked play layer; small warm light pools | ![](art_reference/dont_busy_backwall.png) Back wall with black ink and high contrast competing with the play layer (and stone lips inside the rock) |
| ![](art_reference/do_foreground_fade.png) Shaped foreground silhouette (broken column), faded to half while Rakan is behind it | ![](art_reference/dont_pink_glow_flat_foreground.png) Flat black foreground rectangles; big pink light blotches on a cool wall |
| ![](art_reference/do_combat.png) One style for every object on screen | ![](art_reference/dont_mixed_pixel_level.png) HD characters on unconverted pixel terrain (a temporary state, see the conversion plan) |
| ![](art_reference/characters.png) Every character in the ink style, with a unique silhouette and poses | ![](art_reference/dont_old_pixel_art.png) The old pixel-art style: never add new art like this |

---

## 1. Resolution and scale

| What | Value |
|---|---|
| World view | 216 world px tall, 384–640 world px wide (fits the screen's shape; `core/depth.ts`) |
| Render scale | **4×** (`RENDER.scale`): the canvas is 1536–2560 × 864 |
| Cameras | Every camera zooms 4× from its **top-left** (`hd/render.ts`), so `scrollX` is still the left edge in world px |
| Physics, levels, hitboxes | Unchanged world units. Art never changes gameplay sizes. |
| Art units | SVG at 4× (1 world px = 4 HD px). World sheets are authored in world px inside `scale(4)` |
| Terrain tile | 16 world px = 64 HD px, with a 2 HD px gutter around each cell (smooth filtering without seams) |
| Character rig scale | 0.235 (HD part px → world px). Flyers may be larger (bat: 0.33) |
| Effects sheets | Drawn at 2× (memory). Everything else at 4× |
| Filtering | HD textures LINEAR. Unconverted pixel art stays NEAREST until it is converted |

## 2. Character heights (world px, standing)

| Character | Height | Notes |
|---|---|---|
| Rakan (hero) | ~40 | head ≈ 35% of height |
| Sand Husk | ~33 | hunched forward, head in front of the body |
| Cursed Archer | ~32 | long robe to the shins |
| Shieldbearer | ~40 including the crest | the shield covers the body from knee to chin |
| Tomb Bat | ~30 with the wings spread | the body is a 32 px ball |
| Desert Jackal | ~23 tall, ~26 long | |
| Sand Cobra | ~31 reared | |
| Dune Scorpion | ~26 with the tail up, ~22 long | |
| Bosses | ≥ 1.4× Rakan | |

Hitboxes do not change with the art: Rakan's body is 12 × 26 world px.

## 3. Lines

| Layer | Colour | Thickness |
|---|---|---|
| Characters: outline | `#120E14` (INK) | 13 HD px stroke drawn **under** the fill (`paint-order: stroke`), so 6.5 HD (≈1.6 world px) shows outside |
| Characters: interior lines (folds, seams, joints) | `#120E14` | 3.2 HD |
| Characters: stitching | `#F0E2C0`, or a lighter tone of the cloth | 2.4 HD, dashed 3.5 / 3.5 |
| Props, pickups, HUD icons: outline | `#120E14` | 3.0 world px stroke under the fill (1.5 world px shows) |
| Props: interior lines | `#120E14` | 0.9 world px |
| Terrain: outer silhouette | `#120E14` | 8 HD px band inside the tile, edges hand-wobbled ±1.6 HD |
| Terrain: each stone | `#120E14` | 4.2 HD (deep rock: 4.2 with bigger stones) |
| Back wall | `#8F8A83` (no black ink) | 1.6 HD |
| Backdrop layers | none | none |
| Foreground silhouettes | none (solid shapes) | none |
| Effects | `#120E14` | 3 HD on the 2× sheets, under the fill |

**Rule:** the closer to the play layer, the thicker and blacker the line. There are no black lines behind the play layer.

## 4. Colour

Every colour has a **base** and exactly **one shadow tone**. The light comes from the top-left, so shade sits on the lower and right sides of each shape. Do not add a second shade, gradients on gameplay objects, or highlights other than a small scratch or shine.

### Characters (`hd_chars.py`, `C`)

| Name | Base | Shade | Used for |
|---|---|---|---|
| ochre | `#C08A44` | `#8E5E2C` | tunics, sleeves, cobra |
| sand | `#D2AE74` | `#A88450` | jackal, boots, the Husk's feet |
| bone | `#E6D8B8` | `#B8A27E` | wraps, masks, bows |
| navy | `#22304E` | `#151E36` | the Archer's robe |
| night | `#18182A` | `#0E0E1C` | hair, shadowed faces |
| red | `#BE3426` | `#842016` | brow band, sashes, crests |
| skin | `#C98A5C` | `#9A5E38` | faces, hands |
| char | `#3A2A2E` | `#24181C` | (unused since Rakan v2: the cursed arm is gone) |
| robe | `#E8DABB` | `#BDA77C` | Rakan's thobe (long cream robe, one tan shade) |
| turban | `#3E8A48` | `#2A6234` | Rakan's turban, litham and the loose cloth end (stitch light `#8FD09A`) |
| aba | `#8A6440` | `#614527` | Rakan's short outer cloak (stitch light `#C09A70`) |
| sash | `#4B3322` | `#33200F` | Rakan's waist sash |
| bronze | `#E2AE52` | `#A87830` | khopesh, shield, helmet, buckles |
| gold | `#F2C440` | `#C08A1E` | Sayf al-Ahd's blade (same as the props gold) |
| stone | `#857462` | `#5E5042` | the maul's head (same as the props stone) |
| vulture feather | `#5A4232` | `#3E2C20` | Carrion Swarm body and wings |
| vulture head | `#C2644E` | `#904234` | Carrion Swarm bald head and neck |
| leather | `#5A3424` | `#3A2016` | belts, straps, grips |
| wood | `#9C6A38` | `#6E4622` | bows, spear shafts |
| rust | `#8E5A3A` | `#663C24` | the scorpion, loincloths |
| plum | `#4E3462` | `#33204A` | bat body |
| membrane | `#7A5690` | `#56386C` | bat wings |
| ember | `#FF7A2A`, hot `#FFD25A`, dark `#C84A1A` | — | cursed eye, cracks, glows (emissive: no shade) |

### World 1, the tomb (built)

| Name | Base | Shade | Used for |
|---|---|---|---|
| terrain edge stones | `#6E5440` | `#523C2C` | |
| terrain near rock | `#5E4636` | `#463226` | |
| terrain deep rock (3+ tiles from air) | `#4A382C` | `#36281E` | |
| mortar | `#20160E` | — | |
| top lip | `#BE9C6A` | `#957548` | |
| sand drift | `#D8B47A` | `#B08A52` | |
| back wall stones | `#ACA79F` | `#A39E96` | joints `#99948C`, lines `#8F8A83`, layer alpha 0.72, warm neutral (never cool: warm light on a cool wall turns pink) |
| props: gold | `#F2C440` | `#C08A1E` | |
| props: clay | `#B8643A` | `#86421E` | |
| props: stone | `#857462` | `#5E5042` | |
| props: slate | `#3A4258` | `#262C3E` | |
| props: flame | `#FF8A2A` | `#E05A18` | |
| props: cream | `#F0E2C0` | `#C8B48C` | |
| props: moss | `#5E7A3A` | `#405628` | |
| props: iron | `#5A5C66` | `#3C3E48` | |
| props: plum (secret chests, Sefa) | `#6E4080` | `#4A2A5C` | |

### World 1, the desert (built, generic: `scripts/art/hd_desert.py`)

Reusable for the new World 1 (the Wells, the Hill, the Trench): no landmark of the old story.

| Name | Base | Shade | Used for |
|---|---|---|---|
| terrain edge sandstone | `#B48A58` | `#8A6640` | also rocks and boulders (`sandstone`) |
| terrain near rock | `#A27A4C` | `#7C5A36` | |
| terrain deep rock | `#8E6A42` | `#6A4C2E` | |
| mortar | `#3E2A18` | — | |
| top lip | `#E2C690` | `#BFA06A` | |
| sand drift | `#EED29A` | `#C9A868` | |
| back wall blocks | `#C8B89A` | `#BCAC8E` | joints `#B0A084`, lines `#A49478`, alpha 0.72, no ink |
| planks | wood | | lashed with rope bands (sand) instead of nails |
| backdrop far (0.1) | sky `#E2C9A0` → `#EEDBB8` → `#F4E6C8` | | pale sun, mesas and ridges `#D2B892`, oasis town `#C4A986`, palms `#B8A07E`, fog `#F6EAD0` up to 65%; no outlines |
| backdrop near (0.3) | dunes `#C9A574` / `#BC976A` | | palm silhouettes `#AE8A60`, battle-camp tents `#B89468`, pennants `#B07A5E`; fog `#F2E2C2` 15% → 55% |

The level tint is laid over the desert backdrop at half strength (sunset levels stay warm). Desert decor (`deco_desert`, 40 × 80 cells, HD-only): date palms, tents, war banners, spear racks, jars, supplies, stakes, rocks, grass, dry shrubs, a camel skull, braziers, lanterns, hanging cloth and boulders. Only small props stand on planks.

### World 2, the Valley of Fortresses (built: `scripts/art/hd_valley.py`)

| Name | Base | Shade | Used for |
|---|---|---|---|
| terrain edge stone | `#7A6A48` | `#5A4C34` | near rock `#6C5E40` / `#51442F`, deep rock `#5C503A` / `#443A2A`, mortar `#241C10` |
| grass lip | `#7E9A46` | `#5E7432` | tufts `#92AE54` / `#6C8A3A` |
| back wall (mud brick) | `#B8A07A` | `#AC9470` | joints `#9E8A68`, lines `#94805F`, alpha 0.72 |
| indoor terrain (cisterns, citadel) | `#756548` | `#574A34` | worn stone lip `#A8996E` / `#85774F` (no grass), mortar `#1E170E` |
| indoor back wall | `#9C8A68` | `#907E5E` | darker mud brick |
| backdrop far | sky `#A8BCB0` → `#C4D0BE` → `#D8DCC8` | | ridge `#A6B4A0`, fortresses `#98A898`, a warm glow `#FFD9A0`; no outlines |
| backdrop near | hills `#8FA38A` / `#869A82` | | palm silhouettes `#7A9078`, camps `#7E967E`, fire glow `#FFC880` |
| indoor backdrop | haze `#9C927C` → `#C8BEA0` | | arches `#A49A84`, pillars `#8C8068`, banners `#9A7A62` |
| Pact skin (cursed pallor) | `#8E9CB8` | `#66748F` | Raider, Oil Pourer, Archer faces, Brute |
| armour cloth | `#46506E` | `#2E364E` | Spear Guard, Brute, Gatekeeper, Champion legs |
| helm gold-orange | `#F0A838` | `#C07418` | Spear Guard, Gatekeeper helms and shield |
| hide (hoods, leather) | `#7A4E34` | `#573523` | Raider, Archer, Pourer |
| Raider mane | `#D4562A` | `#A03A1A` | |
| hound hide | `#6A4434` | `#4A2C22` | Ember Hound, the Archer's bow |
| steel | `#9AA0B0` | `#6E7488` | the Champion's helm, sword and gauntlets |
| oil | `#2A2A3E` | `#1A1A2A` | the cauldron and the stream |

Foes keep ember eyes and no whites. The Champion's three phases are the helm whole (phase 1), cracked with ember in the cracks (2), and split open to a pallid face with one ember eye (3); the shield and sword crack and burn from phase 2. Water (`addWater`) is a translucent body that darkens with depth, a wavy ink surface line with a pale highlight, and a thin mist.

### Other worlds (targets, to confirm when each is converted)

Same rules, and the same INK and ember.

| World | Terrain | Top lip | Back wall | Backdrop |
|---|---|---|---|---|
| World 1, temple | dark slate `#4A4E62` / `#363A4C` | gilded `#C8A060` | `#9A98A6` | cool fog |

## 5. Backgrounds: fog and contrast

The value order from back to front is **bright haze → faded wall → dark inked play layer → near-black foreground**.

| Layer | Parallax | Colours | Fog and desaturation |
|---|---|---|---|
| Far hall (`bg_far`) | 0.1 | gradient `#7E8698` → `#A2A6AC` → `#C4BCAA`; silhouettes `#8C92A0`, statue `#959AA6` | fog `#D8D2C4` from 0% at the top to 45% at mid-height, 35% at the bottom; light shafts `#FFF6DC` at 22%; dust motes at 40%; no outlines, no detail |
| Near pillars (`bg_near`) | 0.3 | pillars `#6E7484`, trim `#7A8090`, banners `#8E6E6A`, chains `#666C7C` | fog `#B8B4AC` at 10% at the top, then `#C4BEB2` at 45%, then `#D2CABA` at 70% at the bottom; shafts at 14% |
| Back wall | 1 (tiles) | see the tomb palette | alpha 0.72 over the haze; big soft stones (24–40 × 40–64 HD); no ink; 12 variants; one tone, no per-tile shading |
| Light shafts in the level (`ray`) | 0.85 | `rgba(255,230,170,0.55)` texture | alpha 0.07–0.16, breathing |
| Darkness veil (underground) | screen | `#07050E` | alpha 0.45 (lights carve holes in it) |
| Foreground silhouettes | 1.15 | white shapes tinted `#08050E` | alpha 0.88, fading to **0.45 while Rakan is behind one**; shaped (broken columns, roots with rags, chains, rubble), never plain rectangles |

## 6. Lights

| Light | Values |
|---|---|
| Glow texture | warm radial `#FFE6B8` at 80% in the centre, `#FFD9A0` at 45% at 25% of the radius, `#FFC888` at 14% at 50%, 0 at 66% of the radius (small and soft) |
| Wall torch pool | tint `0xFF8A3C`, alpha 0.45, scale 1.25, flickers |
| Ember arm | the rig's own `r_glow` (additive, alpha 0.45 ± 0.15, scale 0.55) plus the game's arm glow (`0xFF6E28`, alpha 0.28–0.5) |

**Rule:** light is warm (orange or amber), small, soft and additive, and it sits on warm-neutral surfaces. No pink, no big blotches, no hard edges.

## 7. Character design: proportions and faces

- **Proportions:** chibi-leaning heroic. The hero's head is ≈35% of his height. Limbs are capsules with round joints, hands are simple mitts or fists, and boots and weapons are oversized for readability.
- **Silhouette first.** Each type needs a shape you can name at phone size:
  - a big shield (Shieldbearer);
  - a hood and bow (Archer);
  - a hunch and torn wraps (Husk);
  - wings and ears (Bat);
  - a long four-legged body (Jackal);
  - a rearing coil with a hood (Cobra);
  - claws and a curled tail (Scorpion).
- **No two types share a pose.**
- **Faces:**
  - **The hero** has white eyes (`#FFFDF4`) with an ink pupil and a white catch-light, both eyes alike (the cursed ember eye is gone). His litham covers the nose and mouth, so **expression comes from the eyes and strong brows only** (brows 6–6.5 HD, ink).
  - **Enemies** have **no eye whites**: they get ember eyes in dark sockets or hoods, which reads as "foe" instantly.
- **Expressions (separate head textures, swapped by the rig):**

  | Who | Expressions |
  |---|---|
  | Rakan | idle, blink (every 3.4 s for 0.12 s), shout (wide eyes, brows driven down: attacks, parry, dash, plunge), hurt (shut eyes, worried brows; death too) |
  | Enemies | idle, attack or aim (wind-up and attack), hurt (death too) |

- **Detail:** interior line work belongs on every character (folds, wraps, belts and buckles, straps, rivets, stitching), but never so much that it breaks the silhouette at phone size.

### Rakan (v2, 2026-12-08)

Rakan is a desert warrior of the new story. His look, all drawn in `rakan()` in `hd_chars.py`:

- **Head:** a **green turban** (`turban`) in rolled wraps with a knot of cloth at the back; its tail is wrapped across his nose and mouth as a **litham** (face cover), so only a strip with his eyes and strong brows shows. The loose end of the cloth is the `tails` part and flutters behind him.
- **Body:** a long warm cream **thobe** (`robe`, one tan shade) to mid-calf with loose sleeves. The skirt lives on the **thigh parts** (and the top of the shin), so each leg swings its own panel and the slits stay readable. A dark brown **sash** with a knot at the waist; a short brown **aba** over the shoulders, with a short back panel (`r_cape`) for contrast against pale back walls.
- **Feet and hands:** dark leather boots; skin hands with a leather bracer.
- **Removed:** the red headband and the ember arm glow (the old curse is gone). The in-game arm glow and embers now show only while the Ash meter is full.
- **Readability:** the thick ink outline, the dark aba, sash and boots, and the saturated green head carry the figure against the pale tomb wall (1-1) and the sandstone desert (1-4); checked in both. The cream robe is the lightest part and sits close in value to the pale walls: the ink outline and the dark aba over it do the separating, so keep both when changing it.
- **Armor skins** (`armors.json`, `hd/armor/<id>/`): palette swaps by role. Turban, litham and tail take the armor's `scarf` ramp; the aba takes the `cloak` ramp; the sash takes the `leather` ramp (or the dark cloak tone); boots and grips take `leather`; the thobe takes the `cloak` ramp lightened toward cream (55% light tone, 45% shade) so it always reads.
- **Menus:** the main menu and the shop show a non-gameplay puppet of the same rig (`src/hd/preview.ts`), with the equipped or previewed armor. The dialogue portrait (`portraits` frame 1) shows the new head.
- The rig structure, every pose and animation, and the hitboxes are unchanged. The `glow` bone stays in the rig but is hidden.

## 8. Animation: the cutout rig

Characters are not frame-by-frame art. Each one is a set of SVG parts (head, torso, upper and lower arms and legs, weapon, cape, tails…) on a bone chain, posed by code (`src/hd/rig.ts`, `src/hd/characters.ts`).

1. **Parts.** Draw each part pointing **down** from its joint. The joint is the SVG origin `(0,0)`, recorded in `parts.json`. Far-side limbs reuse the near-side part, tinted `0xA8A4BC`.
2. **Bones** are listed parents-first with their rest offsets in HD px. The draw order is a separate list. The far arm and leg come first, then the cape, legs, torso, head, the weapon, and the near arm last.
3. **Poses** are local angles in degrees: 0 is the part as drawn, + is clockwise (a down-pointing limb swings backward). `hipY`, `hipX` and `hipR` move or turn the whole body.
4. **Driving the rig.** A `Puppet` shadows the game sprite, which keeps all the logic, physics and hitboxes but is not drawn.
   - Animation = the sprite's texture key.
   - Phase = its frame index, mapped to 0..1 (frame-driven attacks line up with gameplay frame for frame).
   - Loops (idle, run, flap) run on the rig's own clock.
   - The rig also copies the sprite's flip, depth, alpha and tint (hit flashes are tint fills).
5. **Easing.** Each frame the rig eases toward its target by `1 − e^(−26·dt)`. On a state change it may snap (0.5–1) so hits and wind-ups read instantly.
6. **Performance.** Off-screen rigs (more than 64 px outside the view) are neither posed nor drawn.

### Required animations

| Character type | Required animations |
|---|---|
| Hero (Rakan) | idle, run, jump, fall, land, attack1, attack2, attack3, airattack, dodge, hurt, death, parry, plunge, dash, hang/climb, maul, throw, ash. Weapon variants: parry, plunge and dash for maul and javelin, plus a pose set for each weapon (khopesh, maul, javelins, Sayf) |
| Humanoid enemy | idle, move, windup, attack, hurt, death (plus block for shield types, dodge for agile types) |
| Flyer | idle (hover flap), move, windup, attack (dive), hurt, death (falls) |
| Quadruped | idle (tail and breath), move (gallop, legs out of phase), windup (crouch and snarl), attack (lunge), hurt, death |
| Serpent | idle (sway), move (slither), windup (rear back, hood flare), attack (strike), hurt, death |
| Arthropod | idle, move (scuttle), windup (tail cocked), attack (sting), hurt, death (flips) |
| Boss | everything its base type needs, plus one pose set per phase and a phase-change pose |

## 9. Effects and telegraphs

- **Telegraph:** every enemy attack has a **held wind-up pose** that is clearly different from idle (weapon raised, body coiled), lasting the full wind-up time. The face switches to its attack expression, and the sprite flashes white and then ember (`0xFF6E28`) on the last blink. Never attack straight from idle.
- **Player effects:** white `#FFF6E0` crescents with an ember `#FF7A2A` edge and an ink stroke. Hit sparks are ink-outlined rays in white and `#FFD25A`.
- **Enemy projectiles:** ember or red with an ink outline (arrows use the props palette).
- **Pickups:** a cream star sparkle ring (`#FFF6D0`, ink 1.2) with an amber ring.
- **Deaths:** cream and sand dust puffs with ink rims that fade.
- **Ash Strike:** an ember shock ring with a hot `#FFD25A` core.
- **Effect lines:** ink strokes get thinner and the effect fades over its life. Effects are flat with no gradients, except glows.

## 10. HUD and font

- **Font:** **Fredoka** (SIL OFL), weight 600, rendered at 4× (`hd/render.ts`). The default outline is ink `#120E14` at 2 world px.

  | Use | Size |
  |---|---|
  | Body text, counts, toasts | 8 world px (32 canvas px) |
  | Titles and level cards | 16 world px |
  | Never smaller than | 8 world px (phone readability) |

- **Text colours:** cream `#E8DEC4` (default), ember `#FF6E28` (titles, warnings), pink `#FF9EC0` (Ember Shards), gold `#FFC060` (crits). Speakers use their own colour.
- **Icons:** 20 × 20 world px, ink outline 3 world px stroke (1.5 shows). Symbols are cream `#F0E2C0` with shade `#C8B48C`; objects use their props colours. One idea per icon.
- **Meters:** rounded bar in `night`, a bronze rim and an ember gradient fill (`#C83A1A` → `#FFB040`).
- **Panels and bars drawn in code** (health bar, boss bar, inscriptions, dialogue, menus): use `InkRect` (`src/ui/InkRect.ts`): a rounded `night` box with a 1.5 world px ink outline and a thin bronze rim. Bars inside a frame are rounded fills with no outline. Never a flat square rectangle.
- **Menus and logo (Stage 2D):** every menu screen sits on the HD backdrop (`menuBackdrop`: `hd_bg_far` + `hd_bg_near` at 4× under a 35% `night` veil). `Menu` buttons are `InkRect`s (night fill, bronze rim; ember rim for ad buttons; focus fill `#4A2C1A`). Locked cards get an inked bronze padlock; level select shows a framed backdrop thumbnail of the world. The logo (`src/ui/Logo.ts`) is code-drawn: Fredoka 700 ember `#FF8A3C` with a bronze under-copy, ink outline, and a bronze rule with diamond ends. It needs no assets, so the boot screen uses it with an inked loading bar.
- **Enemy health bars:** an ink rim, a rounded dark trough and a flat fill with one shade line (`GameScene.drawEnemyBars`).
- **Touch buttons:** translucent dark circles with the HUD icons, kept clear of the notch (`viewport.ts` SAFE).

### Rakan's gear and outfits (Step 3B-3)
- Weapons are rig parts with the grip at the origin, pointing +x: Arabian sword (steel `#DCE2EC`/`#98A2B4`, bronze guard), war mace (iron `#7A8290`/`#4E5562`), throwing spear (steel head, wood shaft, leather binding), the forked sword (gold `#F2C440`). The hero uses **no ember colour**: his light is warm gold and white; ember `#FF7A2A` stays on enemy eyes (Shaitan's whisper).
- Outfits are palette swaps of the v2 parts (`armors.json`: cloak ramp = aba and robe tint, scarf ramp = turban, leather ramp = boots and sash). The robe must still read against the pale back walls.

## 11. Character checklist

Every new or converted character must pass all of these before it is merged:

- [ ] **Silhouette reads at phone size.** Check it at 1× world scale in the 384 × 216 view on a phone screenshot: you can name the type from its black silhouette alone.
- [ ] **Outline is correct.** INK `#120E14`; 13 HD under the fill; 3.2 HD interior lines; no black lines on background layers.
- [ ] **Palette only from this guide.** Every colour is a base and shade pair from §4, with exactly one shadow tone and light from the top-left.
- [ ] **Face follows the rules.** Hero: white eyes. Foes: ember eyes, no whites. Expressions: idle, attack and hurt (plus blink and shout for heroes).
- [ ] **All required animations for its type (§8),** including a clearly held wind-up telegraph for every attack.
- [ ] **Unique pose language.** No pose is shared with another type.
- [ ] **Smooth on mobile.** It runs at 60 fps on a mid-range phone with the level's usual enemy count; check with `?fps` in the URL. The rig is culled off-screen, and at most 16 parts are drawn at once (gear parts that are hidden until a move needs them, like Rakan's shield, blaze and fork trail, don't count).
- [ ] **Gameplay untouched.** Hitbox, timings and AI are unchanged; the rig only shadows the sprite.
- [ ] **Source checked in.** Parts are drawn in `scripts/art/hd_chars.py`, the rig and poses live in `src/hd/characters.ts`, and `npm run gen:art`, `lint` and `build` pass.

## 12. Pipeline

1. Draw in `scripts/art/hd_chars.py` (characters and backdrops) or `hd_world.py` (terrain, props, effects, HUD), then run `python scripts/art/hd_chars.py`.
2. That writes SVGs to `public/assets/hd/` and `src/hd/parts.json` and `src/hd/sheets.json`.
3. BootScene loads every HD texture. `skinTextures` re-points each pixel texture that has an HD sheet with the same frames, so no gameplay code changes.
4. A pixel texture **without** an HD sheet still shows its old pixel art. Those are tracked in `docs/ART_CONVERSION_PLAN.md`.

## Character sizes (Step 6A)

Heights are the standing pose, feet to the top of the head (weapons, plumes and horns not counted), in world px. **Rakan is 42.**
The size of a foe is set in `src/data/enemies.json`: `scale` is how much larger than its rig's own size it is drawn, and its
`body`, `hitbox`, `attackRange` and `shootY` are scaled with it. Crouch and attack poses must not drop a soldier below ~34 px.

| Group | Target | Foes (shipped height) |
| --- | --- | --- |
| Rakan | 42 | |
| Regular soldiers | 38-42 (about Rakan) | swordsman / raider 40, spearman 40, archer 42, crossbowman 42, oil pourer 42 |
| Heavy foes | 1.2-1.3 x Rakan (50-55) | shield guard ~50, siege brute 54 |
| Animals | 60-75% of Rakan (25-31), longer bodies | jackal 28, scorpion 26, cobra 29, ember hound 28, vulture 28 |
| Mini-bosses | at least 1.5 x (63+) | duel champion 69, gatekeeper 64 |
| Bosses | at least 1.6 x (67+) | Stone-Helm Champion 70, Trench Champion 73 |
| Companions | Saluki ~60% of Rakan, Fox ~45%, Falcon wingspan ~60% | Saluki 25, Fox 19, Falcon 26 wide |
| Allied soldiers | Rakan's size, different builds (0.97-1.03 x height, wider or leaner torso) | |

Companions are drawn behind the foes and behind Rakan (never over them) and fade to ~45% while they overlap either.

### Who wears what

- **Green turban + litham (a cloth across the nose and mouth) = Rakan only.** Nobody else is ever drawn with that combination.
- Allied soldiers wear a white, a brown or a blue turban with an open face (no litham), a beard of their own (full grey,
  short black, pointed brown), different clothes (`ally_a/b/c` outfits) and a different build. Heads: `k_head_w / n / l`.
- The children of the future have hair and no turban (`k_head_a / b / c`), smaller and with a larger head.
- Whispered soldiers (World 1 and 2 foes) keep their ember eyes and their own recolour; no foe has Rakan's colours.

### Foreground pieces

Anything drawn in front of the action is small, never covers Rakan or a foe, and fades to ~40% while either stands behind it
(the dark underground silhouettes and the grass tufts of the open levels).
