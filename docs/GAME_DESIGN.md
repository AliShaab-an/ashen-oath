# Ashen Oath — Game Design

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
