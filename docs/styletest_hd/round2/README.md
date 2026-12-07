# HD style test, round 2 (2026-12-07)

Still an art-only test in level 1-1. Press **0** under `npm run dev`. Gameplay, physics, levels and hitboxes are unchanged.

The goal was to get much closer to the reference's look: hand-drawn cartoon, thick black line art, and everything in **one** style. All designs and the palette are our own. Nothing is copied or traced.

## What changed since round 1

1. **No pixel art left on screen.** Every texture that 1-1 shows now has an HD twin with the same frames, drawn in one ink style. That covers:
   - terrain and back walls;
   - platforms, coins, pots, crates and chests;
   - torches, braziers and lanterns;
   - banners, chains, cobwebs, roots, columns, statues, obelisks, urns, bones and rocks;
   - spikes, spike traps, fire jets, falling stones, crumbling blocks and sand pits;
   - steles, tablets, the exit door, hearts and memories;
   - Sefa and the dialogue portraits;
   - arrows and fireballs;
   - every effect: slashes, hit sparks, death poofs, collect bursts, the ash burst and particles;
   - the dark foreground shapes;
   - HUD and touch icons, the ash meter, weapon icons, and the font.

   **How:** while the test is on, each original frame keeps its size (so sprites, animations, origins and crops behave exactly as before) but points at its cell in the HD sheet (`src/styletest/reskin.ts`).
   - Sand pits get an HD twin, because Phaser caches tiled-sprite patterns.
   - Text switches to the Fredoka font (open licence, SIL OFL), rendered at 4×.
2. **Terrain line art:**
   - **Stones:** individually drawn in mixed sizes, with uneven thick black outlines, one shade tone, cracks, chips and scratches.
   - **Top lip:** every platform top gets a worn stone lip with slab joints, chips, sand drifts and small debris.
   - **Inner rock:** gets darker the further it is from open air.
   - **Variety:** 3 variants for each of the 46 edge shapes plus 20 inner variants, picked per cell by position.
   - **Back walls:** use the same stones with thinner, faded lines and no black ink, and keep the original's shading near rock.
3. **Character detail:** every rig got interior line work: cloth folds, wraps, belts and buckles, straps, rivets, dashed stitching, a quiver and patched robes. Every colour has exactly one shadow tone.
4. **Value contrast:**
   - **Backdrop:** brighter and hazier (light fog, low contrast, desaturated), with soft light shafts through the fog.
   - **Back wall:** a light, faded grey.
   - **Gameplay layer:** dark warm stone with thick ink.
   - **Foreground shapes:** stay near-black.
5. **Enemy identity:** each of the seven 1-1 enemy types has its own silhouette, props and poses.

   | Enemy | Silhouette and props | Attack | Signature pose |
   |---|---|---|---|
   | **Sand Husk** | Hunched, torn wraps flapping off the back and arms | Broken, snapped bronze blade | Overhead hack |
   | **Cursed Archer** | Hood, quiver, patched robe | Bow with the arrow nocked while aiming | Draws the bow |
   | **Shieldbearer** | Bronze helmet with a red crest, tall bronze shield with rivets and a red mark | Spear thrust from behind the shield | Crouching shield block |
   | **Tomb Bat** | Big ears, fangs, scalloped two-tone wings | Folded-wing dive | Flapping hover |
   | **Desert Jackal** | Long four-legged gallop, red collar | Lunge with open jaws | Crouched snarl |
   | **Sand Cobra** | Banded coils | Mouth-open strike | Rears back and flares its hood |
   | **Dune Scorpion** | Segmented shell, curled tail, oversized claws | Sting over its head | Tail cocked high |

6. **Lighting:**
   - **Warm glow:** a warmer, smoother glow texture around torches, braziers, lanterns and Rakan's ember arm.
   - **Darkness:** the tomb's darkness is softened to 45%, so the art reads.
   - **The bat:** redrawn as a rig with a lighter wing membrane.
7. **HUD:** new icons (arrows, sword, dash, shield, fire, pause, chests, speech bubble, heart, map), weapon icons, a hand-drawn ash meter, and the Fredoka font with a dark outline. It's readable at phone size (see `phone_after.png`).

## Screenshots (this folder)

| | Pixel art (current) | HD round 2 |
|---|---|---|
| Same spot as round 1 | `before_1.png` | `after_1.png` |
| Second spot from round 1 | `before_2.png` | `after_2.png` |
| Busy combat (Rakan's combo into a Husk, two Archers above) | `combat_before.png` | `combat_after.png` |
| Phone (iPhone 14 Pro Max landscape, touch controls) | `phone_before.png` | `phone_after.png` |

## What still differs from the reference

- **Animation.** Our characters are cutout puppets: rigid parts turned by procedural angles. The reference is drawn frame by frame, with squash and stretch, anticipation, smear frames and limbs that change shape. Next to it ours still look stiff (feet slide a little, knees don't plant). This is the biggest gap, and only hand animation closes it.
- **Line quality.** The reference's lines are brush-like: they taper and thicken, and they are heavier on the shadow side. Ours are even-width SVG strokes, only slightly wobbled on stones. Even a fake variable-width brush (outlines as filled shapes) would help a lot.
- **Character size and camera.** We kept the pixel game's view (384×216 world pixels), so Rakan is about 38 px tall in a 216 px-tall view. The reference frames its heroes much bigger and chunkier. Matching it means zooming the camera in (more of the level hidden) or redrawing everything larger, which affects how the game plays.
- **Prop size.** Props are drawn at their pixel-art size (16 px coins, 16 px pots), so they can't carry much detail.
- **Terrain still shows a grid.** Every stone fits inside a 16 px tile, so the mortar lines repeat on the tile grid. The variants hide repeated stones, not the grid. Stones that cross tiles would need a chunk renderer instead of a tileset.
- **Backdrop depth.** The reference uses several painted layers with real atmospheric depth. Ours are two simple flat layers. Inside the tomb the back wall covers most of the backdrop, so the bright fog and light shafts only show in open rooms.
- **Light and shadow.** The reference has coloured light and cast shadows. Ours is additive glow plus a dark veil. There are no ground shadows under characters, no rim light and no shadow from torches.
- **Effects.** Slashes, sparks and puffs are simple procedural shapes; the reference's are energetic hand-drawn effects. Ours are on-style but plain.
- **HUD.** The icons, font and meter are new, but the health bar, boss bar and panels are the old flat rectangles in the old layout. The reference's HUD is fully illustrated.
- **Sefa and portraits.** These are simple busts; Sefa keeps her purple robe.
- **Scope.** Only level 1-1 was converted. Other worlds, menus, the shop and the results screen are untouched.

## Performance (measured in the desktop preview, Intel UHD integrated graphics)

- **First switch to HD:** about 3–4 s while the browser rasterises 113 SVG textures and loads the font. Later restarts are instant, because the textures are cached.
- **Texture memory:** about 64 MB for this one level, up from about 15 MB in round 1. The big items are the terrain sheet (about 5 MB), the effect sheets at 2× (about 25 MB in total) and the two backdrops (10.6 MB).
  - A full game would need per-world loading and build-time PNG atlases, or effects drawn at a lower scale.
- **Frame cost:** too noisy to compare. The preview tab is throttled to 13–30 fps, and pixel and HD varied between 16 and 21 ms per frame in both modes. The extra CPU work in HD is small, because off-screen rigs are skipped and textures are swapped once, not per object.
- **Phone fill rate:** the round-1 concern still applies (16× the pixels). The phone screenshot is the wider 468-px view, which is 1872×864 at 4×.

## Bugs found and fixed while testing

- **Crash on leaving the level:** leaving or restarting 1-1 while HD was on crashed the game loop, because the HUD's camera was already gone during shutdown. It is now guarded.
- **Top lips on the wrong tiles:** the stone top lip was drawn on tiles under a ceiling instead of on open tops (an inverted flag). Fixed.
