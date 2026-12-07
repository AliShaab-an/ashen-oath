# HD cartoon style test (2026-12-07)

An art-only experiment. Gameplay, physics, levels and hitboxes are unchanged.

**How to try it:** run `npm run dev`, open level 1-1 (The Waking Tomb) and press **0**. Press 0 again to switch back. The toggle only exists in dev builds: `prune-dist` keeps the test art out of the portal build.

The test borrows the *readability* of hand-drawn cartoon platformers: thick black outlines on every gameplay object, flat colours with one shade, bold silhouettes, expressive faces, and foggy, low-contrast backgrounds. It uses our own characters and palette (sand/ochre, bone, deep blue-black, ember red). No art was copied or traced.

## What is in it

- **Rakan** (ember arm glowing, red brow band, khopesh), the **Sand Husk** and the **Cursed Archer**:
  - Each is drawn as SVG parts: head, torso, upper/lower arms and legs, weapon, cape, brow-band tails.
  - The parts are animated by a small cutout rig (`src/styletest/rig.ts`).
  - Poses are in `src/styletest/characters.ts`. Rakan has idle, run, jump, fall, land, the three-hit combo, air attack, dodge roll, hurt, death, parry, plunge, dash and hang. The two enemies have idle, move, wind-up, attack, hurt and death.
  - Faces swap between expressions: Rakan has idle, blink, shout and hurt; the enemies have idle, attack/aim and hurt.
- **A tomb tileset:**
  - 256 autotile variants (4 sides × 4 corners) with a 10 HD px black outline on exposed edges, rounded outer corners and closed inner corners.
  - A pale sandstone lip on every top.
  - One-way wooden ledges.
- **Two foggy background layers**: a far hall with a seated guardian statue, and a near layer of pillars, banners and chains. Both are desaturated, low-contrast and have no outlines, so the play layer pops.
- **Art source:** `scripts/art/styletest_hd.py` writes all of it to `public/assets/styletest_hd/` as SVG plus `parts.json` (each part's size and pivot). The art loads only when the test is first switched on.

## How it works

- **Rendering:** when the test is on, the canvas renders at 4× (1536×864 at 16:9) and the game and HUD cameras zoom 4× from the top-left. World units, physics, the room-chunk builder and all level data stay the same.
  - Phaser's camera bounds and `worldView` assume a centred camera, so the test clamps the camera by hand and fixes `worldView` (used for tile culling) after each pre-render.
- **Characters:** each game sprite still exists and runs all the logic, but is not drawn. A `Puppet` reads its animation key and frame index (frame index = phase), flip, depth, alpha and tint (hit flashes and corpse tint), and poses the rig to match. The rig eases toward the target pose, so the frame-driven attacks animate smoothly.
- **Kept as pixel art (shown at 4×):** props, pickups, torches, traps, FX, the HUD, and the other enemies (bats, jackals, scorpions, cobras, Shieldbearer).
- **Hidden while on:** the pixel ground layer, back wall, decor clutter and old backdrop. The dark lighting veil is softened to 60%.
- **Touch input** divides pointer positions by the render scale, so the on-screen buttons still work at 4×.

## Before / after (same spot, same moment)

| Pixel art (current) | HD test |
|---|---|
| ![before 1](before_1.png) | ![after 1](after_1.png) |
| ![before 2](before_2.png) | ![after 2](after_2.png) |

`compare_1.png` and `compare_2.png` stack each pair. `gallery.png` shows every pose of the three rigs.

## Honest assessment

### Better

- **Silhouettes read instantly.** Rakan, the Husk and the Archer stand out from the tomb at a glance, even mid-fight with two Husks overlapping him. In the pixel version the Husk melts into the brick wall.
- **The foggy backdrop makes the play layer pop.** Platforms are the only warm, outlined shapes in front of a cool grey haze, so you can tell where to stand without reading the art.
- **Faces carry the mood.** Rakan's shout on attacks, the Husk's open jaw on its wind-up and the Archer's narrowed eyes while aiming are visible at play size. The pixel sprites cannot show this.
- **Swings read as arcs.** The rig eases between poses, so there is no 4-frame snapping, and the white smear shows the reach of each cut.
- **Variants are cheap.** Every colour is a constant in one Python file, and a new pose is a line of angles.

### Worse

- **Mixed art looks wrong.** The untouched pixel props, coins, torches, HUD and the other five enemies look blocky and out of place next to clean vector art. A real switch has to convert everything at once.
- **Rooms lose their walls.** Hiding the pixel back wall opens every cave room onto the fog, so the tomb reads as one big hall. It needs an HD back-wall set.
- **Stiffer than drawn animation.** A cutout rig with procedural angles looks puppet-like: the knees don't plant, the feet slide a little and there is no squash or stretch.
- **Generic shapes.** The art is clean and readable, but it is programmer art drawn from code. It has less character than the current pixel sprites, which have years of genre conventions behind them. A real illustrator would raise this a lot.
- **Lost charm.** The pixel version has more detail per square inch (cracks, moss, torch-lit bricks). The HD tiles are deliberately simpler.

### Performance

The only measurement is from the desktop preview browser: Intel UHD integrated graphics through ANGLE/D3D11, with the tab throttled to roughly 30 fps. It is noisy.

| Mode | CPU per frame (average) | CPU per frame (95th percentile) |
|---|---|---|
| Pixel | 11–16 ms | 14–24 ms |
| HD | 15–17 ms | 21–23 ms |

- **CPU:** HD costs a few ms per frame at most. Off-screen rigs are skipped, and about 33 rigs exist in 1-1.
- **GPU fill:** the canvas has 16× the pixels (2.2 MP at 16:9, up to 3.5 MP on wide phones). The backdrop, tiles and lighting veil are each about a full screen, so roughly 10 MP are filled per frame.
  - Recent iPhones (A14 and newer) should hold 60 fps.
  - Older or low-end Android phones probably will not at 4×. A real version should render at 3× or match the device's pixel ratio.
- **Memory:** this slice adds about 15.5 MB of textures (tileset 5 MB, two backdrops 5.3 MB each). A whole game in HD would need per-world loading.
- **Load time:** the browser rasterises the SVGs when the test is switched on, which takes about 1 s on desktop and will be slower on phones. A shipping version should render PNG atlases at build time.
- **Not tested on a phone.** These mobile numbers are estimates, not measurements.

## Estimate: converting all of World 1 and World 2

One "session" here means a working session the size of this test (3 rigs, 1 tileset, 2 backdrops).

| Work | Scope | Sessions |
|---|---|---|
| Rakan, complete | 4 weapons including the Sayf, about 25 states (carry/throw gate, ash strike, climb…), 8 armor colourways | 1.5–2 |
| Enemies | 14 more (World 1: Shieldbearer, scorpion, vultures, bat, jackal, cobra; World 2: raider, spear guard, wall archer, oil pourer, siege brute, ember hound) | 5–6 |
| Bosses | Hollow Warden, Gatekeeper, Stone-Helm Champion (3 phases) | 3 |
| NPCs | Sefa, 5 dialogue portraits, the Nizar glimpse, memories | 1 |
| Props and traps | About 21 sheets: pots, chests, doors, gates, levers, shrines, spikes, fire jets, crumble, sand pits, falling stones, ram, Great Gate, coins, hearts | 2 |
| Tilesets | 4 World 1 terrain themes, the Valley, back walls, the decor pool | 2–3 |
| Backdrops | Desert, underground (started), valley, city layers | 1–2 |
| FX | 16 sheets plus particles | 1 |
| HUD, menus, shop | Everything else (font, icons, panels) at the new resolution | 1–2 |
| Engine | 4× (or device-pixel-ratio) rendering everywhere, build-time atlases, per-world loading, phone performance pass | 1–2 |
| **Total** | | **about 19–24 sessions** |

That is roughly five to eight times the work that went into this test. Quality is capped by procedural vector art, so hiring an illustrator for key characters is worth considering if this direction is chosen.
