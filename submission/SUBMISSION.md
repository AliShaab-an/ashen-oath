# Ashen Oath: CrazyGames submission kit

## Files

| File | Use |
| --- | --- |
| `ashen-oath-crazygames.zip` | Upload this. Rebuild it with `npm run package`. It contains `index.html` at the root and uses relative paths only. |
| `covers/cover_1920x1080.png` | Landscape cover (16:9) |
| `covers/cover_800x1200.png` | Portrait cover (2:3) |
| `covers/cover_800x800.png` | Square cover (1:1) |

Regenerate the covers with `npm run gen:covers`.

| `videos/ashen-oath-landscape-1920x1080.mp4` | Preview video, landscape 16:9 (16 s, no audio, opens on the cover) |
| `videos/ashen-oath-portrait-720x1080.mp4` | Preview video, portrait 2:3 (16 s, follows Rakan) |

The videos show a parry and critical counter, an arrow deflected home to its archer, the down strike, the Spinning Slash special, a fake-wall secret with its gilded chest and Ash Strike. They are captured frame-perfect from the real game (`scripts/video/capture.js` + `frame-server.mjs` + `make-videos.py`). If CrazyGames asks for a 1080-*wide* portrait video, re-encode with `ffmpeg -i ashen-oath-portrait-720x1080.mp4 -vf scale=1080:1620:flags=neighbor out.mp4`.

## Store text

**Title:** Ashen Oath

**Short description:** A dark pixel-art action platformer. Wake beneath a buried desert city, master a cursed blade, and break an ancient bargain with fire.

**Description:**

> Rakan, last of the Oathguard, wakes in a tomb beneath the buried city of Ur-Saba. To end a drought, the king made a pact with Azhar, the Ember Djinn. The djinn took the people as payment and buried the city in sand. The unfinished oath still burns in Rakan's arm.
>
> Cut through ten handcrafted levels of tombs, collapsed markets, drought temples and storm-swept bridges.
> - **Combat:** chain a 3-hit khopesh combo, parry blows to stun foes, knock arrows back at archers, dash through danger and plunge onto enemies from above.
> - **Weapons:** smash guards and cracked walls with the Stone Maul, and throw Oath Javelins (then pick them back up).
> - **Loadout:** six armors to level up, forged weapon versions with their own special moves, abilities (Ember Bolt, Sand Veil, Ash Strike) and companions (falcon, wisp, scarab).
> - **Secrets:** every level hides two secret areas and several chests. Find them all for 100%.
> - **Trial of the Sands:** random rooms, one life, Ember Shards for every room you clear.
> - **Forge and dress:** buy forged weapons with new powers (Ember Khopesh, Quake Maul, Storm Javelins...) and six outfits for Rakan, each with its own gift.
> - **Boss:** face the Hollow Warden, your old commander, bound in fire.

**Controls:**

| Action | Keys / touch |
| --- | --- |
| Move | Arrow keys or WASD |
| Jump | Space, Z or Up (press again in the air to double jump) |
| Attack / throw | X or J (press again for the combo) |
| Down strike | Hold Down and press X in the air |
| Dash | C, K or Shift (also in the air) |
| Parry | V or I |
| Switch weapon | Q |
| Weapon special | R or U |
| Abilities | F and G (Ash Strike needs a full meter) |
| Pause | P or Esc |
| Mobile | On-screen buttons |

**Suggested tags:** platformer, action, pixel, adventure, sword, boss, fantasy, desert, 2D, retro. Pick from CrazyGames' own tag list at submission.

**Age:** PEGI 12 compliant. Stylised fantasy combat, enemies crumble into sand, no blood.

**Progress save:** turn on the "Progress Save" toggle in the submission form. The game saves through the SDK Data module.

## Requirements checklist (docs.crazygames.com)

| Requirement | Status |
| --- | --- |
| HTML5 SDK v3, initialized before use | ✅ `src/ads/CrazyGamesAdService.ts` (dynamic script load + `SDK.init()`) |
| `gameplayStart` on level start / resume / revive / next level | ✅ |
| `gameplayStop` on pause, death screen, results, menus; **not** on focus change | ✅ (blur pauses the game but does not call `gameplayStop`) |
| `loadingStart` / `loadingStop` | ✅ (boot to main menu) |
| `happytime` used sparingly | ✅ only when picking up a new weapon and when beating the boss |
| Midgame ads only at natural breaks | ✅ only on "Next level" in the results screen. The SDK caps them at 1 per 3 min. |
| Audio muted only while an ad plays; input blocked during ads | ✅ via the `adStarted` / `adFinished` / `adError` callbacks |
| Rewarded: no reward on `adError`; never during gameplay; not on every death | ✅ "Rise Again" (once per level, only far from the checkpoint or at the boss), "Offering" (once per result), "Blessing of the Oath" (level map) |
| A non-ad path always exists | ✅ "Return to the stele" respawn is instant. Rewards are optional extras. |
| Honour the platform `muteAudio` setting | ✅ It overrides in-game settings. In-game music/sfx toggles too. |
| Progress save via the Data module (localStorage fallback) | ✅ `src/core/Save.ts` |
| Max 1 click to gameplay | ✅ Main menu "Begin" / "Continue" starts the next level |
| No custom fullscreen button, external links, external login or IAP | ✅ |
| Mobile controls from system info, not touch detection | ✅ SDK `device.type` (`?touch` forces them for testing) |
| `user-select: none`; iOS audio resumed in touch handlers | ✅ |
| Physics consistent at 60 / 144 / 165 Hz | ✅ fixed-step Arcade physics |
| Readable at 800×450; English | ✅ 384×216 base, integer-scaled |
| Size: initial download ≤ 20 MB (mobile homepage); ≤ 1500 files | ✅ about 2.3 MB, 113 files |
| Relative paths only | ✅ `base: './'` |

## Before you submit
1. Play every level on desktop Chrome, on Edge, and on a phone (Safari plus Android Chrome).
2. Open the build in the CrazyGames SDK QA tool or a developer preview, and check that the ad events fire.
3. Record the two videos.
4. Confirm the licence notes in `CREDITS.md`, including the cover-font note.
