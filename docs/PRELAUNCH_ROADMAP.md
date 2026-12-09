# Ashen Oath — Pre-launch Improvement Roadmap

**Purpose:** Implementation brief for the AI coding agent working on `AliShaab-an/ashen-oath`.
**Baseline:** Source review of `master`, December 9, 2026. This is a proposed roadmap, not a record of implemented or playtested features.
**Goal:** Ship a polished, compelling two-world browser action platformer on CrazyGames without expanding the campaign or compromising its inspiration, story rules or art direction.
**Suggested branch:** `pre-launch-combat-polish` (create from the latest agreed development baseline; do not overwrite existing work).

## 0. Instructions to the coding agent

1. Read `docs/GAME_DESIGN.md`, `docs/ROADMAP.md`, `docs/ART_STYLE.md`, `docs/ART_CONVERSION_PLAN.md`, the current git status and recent commits before making changes. The binding story rules and approved design decisions in `GAME_DESIGN.md` take precedence over this proposal. Some of those documents contain archived descriptions: inspect runtime code and assets to establish what is actually implemented.
2. Reconcile the current code with every finding here. If a problem has already been fixed, verify it and mark it complete rather than duplicating work. If a proposal conflicts with the approved design, record the conflict and obtain the owner's decision before implementing that proposal. Do not silently reinterpret story events.
3. Work phase by phase in small, reviewable commits. Begin with Phase 1. For each task record the current behavior, the intended behavior, changed files, tests and remaining risks. Do not implement the entire backlog as one giant change.
4. Reuse Phaser 3, TypeScript, existing state machines, the data catalogs, render rigs, sound/feel helpers and save services. Keep tuning data-driven. Do not rewrite the engine, all maps, all art or the save system. Refactor narrowly where needed (especially `Enemy.ts` and `GameScene.ts`).
5. Keep existing public/save IDs (`khopesh`, `maul`, `javelins`, `sayf`, `ash`, `bolt`, `veil`, level IDs) stable. If a visible name changes, preserve backward compatibility. Add explicit migrations for any new save fields. Test fresh, existing and migrated saves.
6. Treat numeric values in this document as starting hypotheses, not final balance. Measure current gameplay, test changes, tune on desktop and mobile, and document final values. Do not claim performance or CrazyGames compliance without a fresh build and QA evidence.
7. Run lint, type checking, build, automated checks and manual smoke tests at the end of each phase. Verify no new console errors, missing assets, softlocks or memory regressions. Maintain a living checklist in the repository. No unapproved dependencies, public telemetry, network services, ads, external accounts or monetization changes.
8. Update `GAME_DESIGN.md` first for approved design changes, then `ROADMAP.md`, then implementation and tests. Keep launch-blocking tasks separate from optional enhancements. Do not move on to later worlds before this release is stable.

## 1. Creative direction and non-negotiable rules

Ashen Oath is an original fictional action platformer inspired by the battles, character and life of Imam Ali and the history of the Prophet's family. It is not a literal historical reconstruction or an authoritative religious account. Rakan remains a fictional protagonist. This information must inform design decisions rather than turn the game into a history lesson.

The central player fantasy is a courageous, disciplined warrior facing seemingly impossible odds. Strength is expressed through skill, composure, loyalty, justice, perseverance and protection, not rage, cruelty or indiscriminate killing.

### Preserve the existing binding story rules

- Keep real names of historical people, battles, places, animals and objects out of the game narrative, following the current design. The historical references in this internal brief are for creative context only. Do not add them to the HUD, dialogue, character names or level titles.
- Never physically depict the mentor, who is inspired by the Prophet: no face, silhouette, sprite, portrait, reflection, shadow or playable representation. Use the established light, voice/narration and other characters' reactions. Light is a fictional visual storytelling device, not a depiction of divinity.
- No scripture, religious quotations, sacred phrases, or calligraphy containing quotations. Do not invent religious sayings or attribute fabricated dialogue to historical figures. Preserve Sefa as the fictional narrator.
- Shaitan is the true antagonist in the fictional story. Opponents are fictional pact-bound soldiers, commanders, beasts and spirits. Never identify enemy factions with a real religion, ethnicity, nationality or present-day community; do not use real religious symbols as enemy markings. A supernatural corruption theme must not imply any actual community is inherently evil.
- The canonical deaths of heroes belong only in the approved cutscenes, never a playable death reenactment. Keep gameplay failure noncanonical: e.g. return to checkpoint, regroup, try again. Do not add gore, blood, humiliation or celebratory cruelty. Retain the existing inked strike/dust dissolution style and no dismemberment of bosses.
- Follow `ART_STYLE.md`: current HD ink visual direction, existing rigs and original art. Maintain Rakan's established attire and character identity. Player Resolve/light: warm white/gold; antagonistic ember effects: red/orange as established. Do not give Rakan demonic transformations, cursed power upgrades, rage mode or pact-related powers.
- Preserve the approved narrative sequence, the shield gift and sale, the sword breaking and forked sword gift, the trench challenge, shrine upgrade and Great Gate event. Major story beats use short, skippable in-engine cutscenes, not new control schemes. Existing carry/throw/bridge gameplay can follow the Great Gate cutscene as specified in the design; do not reintroduce a mandatory button-mashing gate pull. Verify any remaining legacy pull code is not reachable in the approved flow.
- Do not make sacred/solemn story scenes into ad breaks, bonus multipliers, score contests or spectacle. No paid access to story-critical powers or events. Preserve accessibility and a clear non-ad progression path.
- Only complete worlds ship. Keep planned worlds sealed with accurate fictional titles; do not create playable stubs. Resolve discrepancies such as the World 4 title in the level list versus the updated design document with the owner.

### Historical inspiration map (internal only)

| Current campaign | Inspiration | Creative emphasis | Design guidance |
|---|---|---|---|
| The Wells (World 1) | Badr | Courage and composure against overwhelming odds | An outnumbered warrior, meaningful duels, earned confidence; avoid a generic body-count challenge. |
| The Hill (World 1) | Uhud | Loyalty, discipline, protecting the light | Defend the mentor's presence symbolically; respond to a broken defensive line; preserve the sword gift. |
| The Trench (World 1) | Khandaq / the Trench | Courage in accepting a challenge | A memorable champion confrontation, measured exchanges, clear stakes; maintain the existing fictional names and story beats. |
| The Valley of Fortresses (World 2) | Khaybar and traditional gate accounts | Perseverance, siege obstacles, extraordinary strength | Make the Great Gate and final champion memorable without treating religious tradition as a literal physics claim. Preserve the existing gate sequence. |

Historical reports and devotional traditions differ in details. Do not independently add factual claims, precise dialogue, religious iconography or new historical incidents. Obtain owner review for story changes. The final game should be accessible and enjoyable for a player who does not know the inspiration.

## 2. Current state and scope

The inspected runtime level list contains two worlds, ten levels each (20 total), seven Trial rooms, 21 enemy definitions and 16 AI kinds. Four internal weapon families, several abilities, outfits, companions, progression, cutscenes, HD rendering, touch controls and CrazyGames SDK integration are present. These are source-level findings; not all paths or maps have been played. The README and submission kit still describe much of the older Sunken City campaign. There is no reason to add Worlds 3–7 as part of pre-launch polish.

Priority definitions:
- **P0:** release blocker or fairness defect; fix/verify before launch.
- **P1:** high-value polish, do after P0 and before release if feasible.
- **P2:** optional enhancement, only if the core game is already stable; otherwise post-launch.

### Recommended sequence

1. Phase 1: Combat reliability and regression tests (P0).
2. Phase 2: Enemy tactics and encounter composition (P1).
3. Phase 3: Resolve, combat feedback and bosses (P1).
4. Phase 4: Early onboarding, level pacing, progression and narrative consistency (P0/P1; work on early onboarding immediately after Phase 1 if retention is a concern).
5. Phase 5: Art, audio, accessibility, performance, mobile and platform QA (P0/P1).
6. Phase 6: Release packaging, store materials and launch metrics (P0).

Do not treat every optional idea as a condition of publication. Scope is deliberately constrained to the highest-value subset.

## 3. Phase 1 — Fix combat reliability (P0)

### 3.1 Crossbow aim warning must match the actual shot

**Observed:** `Crossbowman.aimTelegraph()` in `src/entities/Enemy.ts` stores `lockX/lockY` and stops tracking the player during the last 330 ms. But the inherited `Archer.think()` fires at the player's live position. The turret already provides a useful example of using the locked coordinates. The advertised dodge window may therefore be misleading.

- Introduce a shared protected aim/shot-target hook or equivalent small refactor. Ordinary archers may retain live aiming when appropriate; crossbows fire toward the frozen target and lock their firing direction/origin coherently. Use the warning line to represent the actual shot trajectory.
- Reset target state on death, stun, respawn, interruption and new windup. Do not leave aim graphics behind.
- Define explicit behavior for the elite extra shot: a second readable warning/aim lock or a clearly telegraphed pair fired with a nonzero gap. Do not quietly retarget a locked shot.
- Test: move/jump after lock and verify the first bolt follows the frozen line; parry/deflect still works; test same-side and crossing-behind movement, interruptions, elite variants and low frame rate.

### 3.2 Line of sight, awareness and terrain

**Observed:** `Enemy.sees()` checks horizontal distance and vertical proximity, but no terrain obstruction. Existing stealth uses `sightMult()` and enemy memory/suspicion. Avoid replacing these systems.

- Add a bounded, inexpensive line-of-sight test using relevant solid collision tiles; distinguish actual cover from background decoration, one-way platforms or intended firing windows. Sample eye-to-target or muzzle-to-target positions consistently. Tune cache/check cadence (e.g. 100–150 ms) rather than raycast every enemy every frame.
- Respect lit/shadow/noise mechanics in `Night Raid`. Track last known player position and investigate or return to patrol after alert expires. Keep alert icons readable.
- For ranged attacks, prevent new windups when solid terrain blocks the intended shot; do not let delayed or already-fired projectiles ignore normal terrain collisions. Preserve intended ranged enemies on elevated battlements.
- Keep reckless basic enemies lureable into traps (a binding design feature). Intelligent enemies may hesitate at edges, but must not acquire perfect knowledge of traps.
- Test: wall-separated player, partial cover, adjacent platform, facing away, light-to-shadow transition, re-alert, loss of sight, trap lure, no stuck enemies.

### 3.3 Raider evasion should be readable and earned

**Observed:** `Raider.takeHit()` can cancel an incoming eligible hit with a 55% random dodge chance; eligible states include recovery. Its existing vault/flank behavior is useful.

- Move dodge decisions to pre-impact tactics based on player startup/spacing. Give a short animation/anticipation and a capped active dodge window with a meaningful cooldown. Make recovery punishable; no instantaneous random hit cancellation during a guaranteed punish window.
- Dodge only when free, on suitable ground, within a relevant range and not stunned, guard-broken, attacking or recovering from a committed move. Avoid every enemy reacting simultaneously. Start with limited use and tune.
- Test: repeated attacks, telegraphed heavy attack, strike behind dodge, parry/stun, wall/ledge constraints, mobile, no chain evasion or impossible interrupts.

### 3.4 Normalize telegraphs, elite volleys and enemy lifecycle

**Observed:** `applyDifficulty()` floors normal windup at 320 ms; Husk elite follow-up multiplies windup by 0.65, which can bypass that floor (208 ms at the minimum). `Archer.think()` may fire an elite second bolt on the same frame where `volleyGapMs: 0` is configured, notably Crossbowman. Volley duration may also be insufficient when extra shots are added.

- Centralize minimum readable warning for standard and elite attacks; explicit boss-specific exceptions must be justified and tested. Start with 320 ms minimum for ordinary non-boss follow-ups; adjust via playtest if necessary.
- Ensure active duration accommodates all intended volley shots and a real nonzero gap; cap catch-up behavior after long frames so shots do not spawn in an unfair burst. Define crossbow second-shot semantics as above.
- Audit enemy state reset, attack hitboxes, one-hit-per-swing semantics, stun/parry transitions, cooldown clocks, scripted boss resets, elite follow-up flags, pooled projectiles and death/respawn handling.
- Verify hitboxes align with HD rig silhouettes and weapons, not just legacy sprite geometry. Confirm parry direction and projectile reflection behavior.
- Test all enemy kinds, every difficulty multiplier, elite attack sequences, low FPS, pause/resume, ad interruptions and checkpoint reset.

**Relevant files:** `src/entities/Enemy.ts`, `src/scenes/GameScene.ts`, `src/data/enemies.json`, `src/data/difficulty.ts`, `src/data/difficulty.json`, `src/config/tuning.ts`, `src/entities/Player.ts`, `src/entities/Props.ts`.

## 4. Phase 2 — Enemy intelligence and battlefield composition (P1)

### 4.1 EncounterCoordinator (small, reusable subsystem)

The game already has Shieldbearer protection of ranged allies, Raider vaulting/flanking, and pack/alert mechanics. Extend rather than replace them. The goal is an encounter that feels like fighting an organized army, not a queue of identical targets or an unavoidable swarm.

Proposed architecture: an encounter-local coordinator (e.g. `src/core/EncounterCoordinator.ts`) owns short-lived attack permissions and role/position reservations. Eligible living enemies request a permission before entering windup. Assign it for a bounded period; release on recovery, interruption, death, deactivation, respawn or scene shutdown. Update at a bounded cadence; no expensive all-to-all checks each frame. Reuse the existing `EnemyWorld` interface and awareness/AI states. Consider deterministic seeded selection for tests.

- Roles: frontline pressure (shield/spear), flanker (raider/hound), ranged support (archer/crossbow), reserve (nearby idle enemies), heavy disruptor (brute). Roles are encounter context, not fixed global assignments.
- Initial tuning hypothesis: one committed melee attacker at a time in early tutorials; up to two in later group fights, with separated windups. Ranged support has a separate limited budget, but avoid aligning ranged impact with unavoidable melee attack windows. Distinct bespoke boss and defense encounters may override this deliberately.
- Waiting enemies continue meaningful movement: hold a line, reposition, protect ranged support, flank or retreat. Avoid all enemies freezing or circling forever. No invisible aggression changes based on player purchases or ad behavior.
- Keep spacing/avoid stacking. Use local platform-aware positions; do not walk through walls or make impossible jumps. Give weaker units imperfect coordination so the player can exploit mistakes.
- Prevent starvation, stuck tokens, infinite reservations, simultaneous collision spikes and reinforcements spawning directly on Rakan. Add debug-only inspection of roles and attack slots.

**Acceptance:** A mixed encounter (Shieldbearer, Raider, Archer and Spear Guard) produces recognizable pressure, flanking and support, with clear dodge/parry opportunities. After one enemy is removed the others adapt. One-on-one combat remains responsive. All special encounters and bosses still work.

### 4.2 Enemy-specific fighting styles

Do not add new species for launch. Each row is a proposed refinement of existing definitions; inspect what is already implemented. Prefer one distinctive move plus one clear counter over multiple new moves at once. Reuse rig poses where possible.

| Enemy | Proposed identity and behavior | Player counter / fairness |
|---|---|---|
| Sand Husk | Basic slow fighter, one predictable swing, simple chase; keep as baseline where actually used. | Learn attack, parry, dodge; remains lureable into traps. |
| Cursed Archer | Deliberate aimed shot, visible release, reload; no shots through walls. | Deflect arrows, close distance during recovery. |
| Shieldbearer | Protect ranged units as already implemented; close-range shield bash; visible guard-break/stagger window. Optional limited guard durability after testing. | Maul/guard break, parry, strike behind or punish commitment; no permanent frontal immunity. |
| Dune Scorpion | Low-profile lunge with clear crouch/stinger tell; distinct cadence from Husk. | Jump, bait lunge, punish recovery. |
| Carrion Swarm / Tomb Bat | Predictable dive lanes, short recovery, staggered attacks rather than all diving together. | Air attack, down strike if appropriate, move away from visible dive path. |
| Desert Jackal | Fast but fragile; retreat or reposition after missing, readable pounce. | Timing, spacing, parry, punish miss. |
| Sand Cobra | Visibly aimed low venom shot; keep projectile behavior distinct rather than adding poison stacking. | Jump/deflect where design permits, punish reload. |
| Pact Raider | Agile flanking, committed telegraphed feint or retreat, readable dodge (Phase 1). | Punish whiffs; no random perfect dodge. |
| Spear Guard | Currently inherits `Shield`; give its own `tactics()`/attack selection: maintain thrust distance, cautious step-back, long linear thrust, close-range vulnerability. Reduce shared shield-like behavior if playtest supports it. | Dash/parry thrust, close distance, attack from an opening. |
| Wall Archer | Vary single aimed shot and deliberate volley only if useful; reposition on sufficiently wide platforms when threatened (not on narrow turrets). | Clear gaps between arrows, reload punish, deflect. |
| Oil Pourer | Warn before pouring; an optional short-lived visible oil/burning zone shapes movement. Reuse existing oil/fire logic instead of duplicating it. | Move out of marked area, approach safely during reload. |
| Siege Brute | Heavy disruptor; refine existing charge, add/strengthen an overhead or ground shockwave only if a distinct role is needed. Wall collision can create a punish window. | Jump/evade, use slow recovery, avoid damage sponge behavior. |
| Ember Hound | Refine existing pack behavior: staggered leaps, brief retreat and another approach; no instant repeated pounces. | Separate pack, dodge readable leap, punish recovery. |
| Crossbowman | Slow aim-lock, accurate telegraph, heavy bolt, long reload. | Move after lock or deflect; Phase 1 correctness mandatory. |
| Crossbow Turret | Fixed siege threat, consistent locked line, clearly exposed reload; verify already-correct aim. | Use cover, evade or deflect, destroy from a safe angle. |
| Four campaign bosses | Distinct dueling identities; see Phase 3. | Distinct learnable patterns and generous, visible punish windows. |
| Hollow Warden | Legacy boss; verify actual references before changing. | Do not restore it into the current campaign unless explicitly approved. |

Use only fictional factions and names. No real historical identity, ethnicity, religious clothing stereotype or sacred symbol marks an enemy as hostile. Some definitions may be archive/trial-only; prioritize actual campaign foes first.

### 4.3 Elite system: quality over raw stats

Existing World 2 tuning applies increased HP, damage and speed, damage resistance and extra moves. The broader difficulty table scales later worlds too. Keep bosses hand-tuned. Avoid multiplying every stat until enemies become sponges or attacks become unreadable.

Start with at most two or three clear elite archetypes using existing visuals, not a random combination of all modifiers:

- **Armored Veteran:** visible guard/armor, deliberate attacks, a clear break/punish window. Avoid stacking armor and excessive HP.
- **Duelist / Veteran:** one readable extra strike or tactical counter, longer recovery after commitment. Preserve minimum telegraph.
- **Commander:** organizes nearby soldiers through the coordinator, limited reinforcement or attack coordination where already supported; no invisible unavoidable buffs.
- Optional later: **Pact-bound** (antagonist-only ember effect, a distinct telegraphed hazard); **Relentless** (low-health aggression without rage visuals, longer recovery). Do not add demonic player powers.

Prefer authored elite placements in important encounters or stable seeded variation for replay. Test random existing rolls across World 2. Avoid elite-heavy first encounters; one or two at a time is a starting hypothesis, not a global hard rule. Mark elites with a non-color-only icon/silhouette treatment; preserve the existing diamond if clear. Reward a modest additional amount of existing gold/shards; balance against replay exploitation.

## 5. Phase 3 — Combat depth, Resolve and boss fights (P1)

### 5.1 Preserve strong existing combat

Already present: ground combo, air attack, down strike, double jump with air-hit refresh, ledge hang, dash invulnerability, parry, projectile deflection, damage/knockback, hit-stop, camera feedback, input buffering and coyote time. Do not replace these or introduce complicated input combos. Preserve fixed-height double jump and current control scheme.

- Improve parry feedback and consistency first. Existing parry tuning starts at 150 ms and 500 ms cooldown, with stun/counter effects; actual shield-sale progression may modify it. Audit actual player logic before creating a new perfect-parry mechanic. Optional P1: a nested precise timing tier that rewards modest additional Resolve or a stronger counter; avoid making normal parries obsolete. Preserve approved shield/block and post-sale stronger parry progression.
- Optional P2 perfect dodge: if a real attack would have connected during a narrowly defined dash window, reward a brief flash or Resolve gain. Do not grant rewards for dashing near a harmless enemy. Avoid disruptive global slow motion on every dodge; if used, cap frequency and duration, and respect reduced effects.
- Optional P2 aerial combo refinement: build on current air-bounce mechanics, cap repeated launches/stun chains, keep enemies readable, prevent infinite air combos and trivial boss juggling.
- Optional P2 dignified finishing strike: reuse existing final-hit feel or non-graphic stylized finish against selected fictional elite foes; no new execution button, gore, humiliation, scoring for brutality or boss dismemberment. Prefer ordinary finishing animation polish over a new execution system. Never reenact a sacred/historical death as gameplay.
- Improve environment interactions: preserve traps hurting enemies and breakable walls/props. Consider constrained knockback into other enemies or objects if clear and performant. No large physics rewrite or uncontrolled chain damage.
- Audit player damage, knockback, hurt i-frames, input cancellation/commitment, cooldown indicators and controls at 30/60/120+ Hz. Ensure attack animations/FX match hitbox timing.

### 5.2 Resolve and Lion's Strike — signature feature

The approved design already defines Resolve (formerly Ash) and Lion's Strike, implemented in `src/core/LionStrike.ts`, `Player.ts` and `GameScene.ts`. Improve this rather than add unrelated magical powers.

- Resolve expresses determination and composure: earn it from meaningful hits, parries, holding one's ground near threats, and potentially optional protection objectives. Keep existing accumulation behavior unless balance testing supports changes. Prevent farming passive gain in safe positions or repeatedly hitting invulnerable objects.
- Visual progression (proposed, no automatic mechanical buff required): 0–49% normal; 50–99% subtle warm white/gold weapon/HUD accents (optional name **Steadfast**); 100% prominent readable ready cue. Avoid "Burning Oath", "Lion's Fury", demonic aura or ember/fire transformations for Rakan. If the mid-tier adds counterattack bonuses, require owner approval and test that hoarding Resolve does not become optimal.
- Lion's Strike: retain existing cinematic, white slash, controlled hit-stop, camera emphasis, no blood, enemies dissolve into dust, bosses take heavy damage/stagger only. Ensure final hit effects do not obscure hazards or create softlocks. Honor reduced-flash/shake options. Keep activation on existing ability button and avoid any new controls.
- Show a distinctive ready icon, a restrained sound cue and clear meter drain. Demonstrate this signature move in early onboarding when it fits the approved ability unlock rules. Do not change canonical power acquisition or force players to spend it.
- Audit legacy Ash/Ember terminology and weapon effects. Display names should follow the approved new powers (Arabian sword, War Mace, Throwing Spears, Sayf al-Ahd, Spear Volley, War Cry, Resolve, Lion's Strike). Internal IDs remain stable. Currency rename (e.g. Light Shards) and conversion of old ember-forged weapon variants are unresolved design decisions: propose them, do not automatically rename or change balance. If approved, migrate presentation consistently across shop, HUD, saves, achievements, results and submission text.

### 5.3 Optional skill recognition (P2)

Previous combat ranking idea revised for the game's inspiration. Consider a small "Discipline" or "Mastery" indicator, or post-level mastery result, rather than an on-screen kill combo meter. Proposed ranks D/C/B/A/S or neutral fictional labels; use owner-approved naming, no sacred titles. Award for precise parries, varied meaningful techniques, avoiding harm, successful defensive objectives and smart use of space. Never penalize a player for avoiding unnecessary combat, and do not score solemn story events. Small cosmetic or existing-gold bonus only if economy testing supports it. Do not add a separate currency or encourage farming. Accessibility: optional display, no penalty for assist settings. If intrusive, postpone entirely.

### 5.4 Four campaign bosses — distinct encounters

Read actual `Enemy.ts` boss classes and relevant map scripts. Existing bosses already have phase logic; preserve working content. Add distinct move telegraphs, counter windows, combat music transitions and small arena interactions with the minimum new art. Respect fixed fictional story beats and cinematics. Do not use real names in-game.

| Boss | Design identity | Recommended improvements |
|---|---|---|
| Champion of the Wells (1-3, `duel_champion`) | Early skill-testing duel | Teach discipline: one clear strike and a second phase/follow-up; avoid excessive dodges or HP. Keep punish windows long enough for beginners. Give a distinctive stance/tell for the follow-up. |
| Champion of the Trench (1-10, `trench_champion`) | Powerful physical champion | Build on existing overhead, charge, leap and slam patterns. Add clearly marked landing danger and wall/ground recovery if needed. No ember magic for this physical duel. Preserve the introductory challenge cutscene and satisfying final resolution. |
| Gatekeeper (2-5, `gatekeeper`) | Defensive fortress commander | Refine shield bash, halberd and space control; test existing half-health reinforcement behavior. Limit simultaneous pressure with the coordinator. Expose openings after a missed heavy attack or guard break. |
| Stone-Helm Champion (2-10, `stone_helm_champion`) | Pact-bound final fortress champion | Preserve existing three phases and supernatural ember identity for this fictional antagonist. Make phase transitions and ground fire/rain patterns distinct and readable; final phase should add a changed pattern, not just speed. Avoid visual noise that hides the player. |

Boss-wide improvements:
- Weighted move selection based on range, arena and previous move, not omniscient counters. Avoid the same move more than twice consecutively unless needed to prevent a softlock. Track recent history, reset on retry. Make each move teach a counter: block/parry (where applicable), evade, jump, reposition, punish.
- Phase changes at clear thresholds (e.g. existing 2/3 and 1/3 for the Stone-Helm Champion; do not impose three phases on every boss). Do not overlap transitions with unavoidable damage. End/release active hitboxes and attack reservations when appropriate. Ensure no skipping essential story calls when burst damage crosses thresholds.
- Telegraph attack type with pose, sound and marker shape, not color alone. Make ground hazards visible against dark/bright backgrounds. Tune boss HP and damage with starter and upgraded loadouts; avoid long health sponges, infinite stuns, unreachable windows or mandatory grinding.
- Fast checkpoint retry; watched cutscenes should be skippable and not forced to replay. Canonical story remains unchanged. Test phase transitions, retry from each phase, pause/ad, changing gear, scene restart, early victory and failed loadouts.
- Add a clean victory transition and meaningful reward tied to story completion; optional boss rematch only after first clear (no replay of sacred story death). Keep a noncanonical practice framing.

## 6. Phase 4 — Player onboarding, levels, rewards and narrative (P0/P1)

### 6.1 First five minutes (high priority for CrazyGames)

**Observed:** `src/cutscene/flow.ts` directs a first-time Begin to a separate prologue before GameScene. The existing prologue has a valuable narrative role, is skippable and saved as seen. Preserve it and Chronicles, but make onboarding feel immediate. Read its script and measure actual time before making changes.

Target experience (hypotheses, not current measured timings):
- 0–15 seconds after Begin: meaningful player control, ideally in the camp; teach movement and jump visually.
- 15–45 seconds: first safe combat encounter with clear impact and satisfying feedback.
- 45–90 seconds: teach defense using a controlled, readable enemy, consistent with the shield/parry availability at that point in the story.
- 90 seconds–3 minutes: demonstrate a signature move or memorable counter if already unlocked and story-appropriate.
- 3–5 minutes: a meaningful reward, discovery, or clear objective completion and reason to continue.

Keep story-first players able to enjoy Sefa's narration. Options: trim the opening to a short optional scene, use narration alongside initial movement, or move a portion of the prologue after the first playable section. Do not change chronological events or grant weapons early just to hit a timing target. If owner prefers existing story-first order, show a conspicuous skip, shorten pauses and measure conversion. All options require approval for any canonical sequencing change. Preserve one-click Begin/Continue routing and cutscene seen flags. Never fake `gameplayStart` to meet a metric.

- Teach one action at a time using actual controls (keyboard/touch-specific prompts), then combine them. Avoid a full-screen tutorial wall. Use clear objective text/icons and repeat prompts only when necessary.
- Ensure early opponents are forgiving but not tedious. Introduce threats gradually; do not combine multiple unfamiliar hazards in the first tutorial. Test with players unfamiliar with the story and mechanics, including touch-only players.
- Track time to first frame, first real control, first encounter, first death, first clear/quit and first upgrade in local QA. If analytics later approved, use only portal-supported privacy-respecting mechanisms; do not add external tracking by default.

### 6.2 World 1 and World 2 encounter pacing

Audit existing maps and scripts, especially `scripts/levels/world1_v3.py`, `world2.py`, relevant map generator helpers and current `public/assets/maps/*.json`. Do not regenerate all levels and overwrite Tiled edits; inspect which source is canonical first. Build on existing systems: camp defense, wells, hill defense, archers abandoning their post, trench, night siege, stealth, fortress ascent, water/cisterns, ram, gate, shrine, champions.

| Level group | Pacing / identity |
|---|---|
| 1-1 The Young Warrior | Fast playable tutorial, camp identity, essential controls only. |
| 1-2 / 1-3 The Road to the Wells / The Wells | Small band under pressure, first meaningful challenge, understandable duel. |
| 1-4 / 1-5 / 1-6 Hill, Archers' Post, Defending the Light | Escalating threat, loss of defensive position, protection objective. Clear danger cues and objective status; never physically depict the mentor. |
| 1-7 The Forked Blade | Showcase the approved weapon gift and its special through existing gameplay; meaningful new fighting options. |
| 1-8 / 1-9 Trench and Night Siege | Contrast defense and pressure; stagger waves and use readable nighttime lighting. |
| 1-10 Champion of the Trench | Focus on duel, not a long repetitive gauntlet immediately before it. |
| 2-1–2-3 Palm Road, Siege Camp, First Fort | Introduce World 2 soldier coordination, new range threats and fort geometry; avoid a sudden multiplicative difficulty spike. |
| 2-4 Cisterns / 2-5 Tower Fort | Navigation, traps and distinctive Gatekeeper challenge, with clear safe paths/checkpoints. |
| 2-6 Night Raid | Cover, lamps, suspicion and alternate approaches; no seeing through opaque terrain. |
| 2-7 Rams and Ramparts | Clarify escort/siege objective, avoid cheap hits from offscreen. |
| 2-8 Shrine of the Oath | Preserve approved forked sword upgrade, a calmer beat before escalation. |
| 2-9 The Great Gate | One of the game's signature moments. Keep the gate pull as the approved skippable cutscene, followed by established carry/throw/bridge gameplay. Make player goal and controls obvious; verify essential calls still happen on skip. Do not add a new gate-mashing mechanic. |
| 2-10 Stone-Helm Champion | Pay off fortress journey with a memorable final boss and satisfying two-world completion screen. |

Additional objective ideas, optional and reusable: ambush survival, protect supplies/allies, escort, infiltration without alarms, rescue fictional captives, pursuit of a fleeing hostile commander, escape a collapsing structure, duel. Most already have analogous mechanics. Use only where the approved narrative supports them, as short optional encounter variations, not new required levels. Do not force pursuit/attack of retreating noncombatants or reward needless kills. Show objective completion clearly. Preserve two secrets per level and existing treasure/checkpoint design; audit maps for exceptions. Checkpoint placement should minimize repetition of long completed sections.

### 6.3 Progression and loadout (P1)

Existing economy: gold and rare shards, weapon family upgrades/versions, five current outfit definitions, abilities, companions and achievements. Do not add a large skill tree, another currency or paid progression. Read `src/data/economy.json`, `weapons.json`, `armors.json`, `abilities.json`, `companions.json`, `catalog.ts`, `src/core/Loadout.ts`, `Save.ts` and `ShopScene.ts`.

- Measure realistic gold/shards earned from a normal first clear and a completionist clear; compare with item costs. Aim for an affordable first meaningful upgrade early in the game without repetitive grinding. Preserve story-unlocked weapons and shield progression; purchased gear must not bypass story state.
- Compare attack cadence, damage, reach, mobility, special cooldown, armor bonuses and companion effects across starter and upgraded gear. Each weapon should have a useful tradeoff: sword/duel, mace/guard break, spear/range, forked sword/signature play. Avoid mandatory upgrades, dominant builds, companion auto-kill trivializing bosses, and uncapped damage scaling. Preserve shared family upgrade levels.
- Improve shop information: equipped state, price, current/next stat, weapon special preview, clear unlock requirement, currency source, confirmation for spending if useful. Show a concrete next achievable goal after results. Do not require ads to buy the next story-critical item.
- Keep optional rewarded ads separated from solemn events; make non-ad respawn immediate and clearly visible. Audit ad reward conditions and prevent repeat farming or accidental reward grants.
- Preserve the established outfits, companion species and art. Do not introduce cursed armor, demonic familiars or enemy-aligned player powers. Treat any cosmetic expansion as P2.

### 6.4 Replayability (P1/P2)

Use existing levels and Trial of the Sands before adding content. Proposed P1: results screen with best time, chests/secrets, clear status and next unlock; Trial personal best/streak display (check whether already stored). P2: optional no-damage, no-ability, specific-weapon or time challenges, optional practice boss rematches, modest weapon mastery records/cosmetic titles. Avoid time pressure on solemn story scenes; never score canonical deaths or force a player to attack unnecessary foes. Preserve secret/chest completion and replay from level selection. No online leaderboard backend unless separately approved.

Update achievements to reflect current fiction. `src/data/achievements.json` still includes legacy references to Hollow Warden and Sunken City. Check actual achievement dispatch paths before replacing visible text; keep earned IDs/migrate safely. New objectives can include completing the two worlds, winning a duel, protecting an objective, precise defense, secrets and Trial streaks. Avoid adding impossible achievements for sealed worlds. Keep completion percentage labels accurate for both worlds and ensure old saves do not show incorrect unlocks after the campaign rewrite.

## 7. Phase 5 — Art, sound, usability, performance and QA (P0/P1)

### 7.1 Art direction and feedback (P1)

Do not undertake another art conversion. Use current HD ink style and approved visual palettes. Verify HD rigs, collision silhouettes, readable hit frames, boss scale, and mobile readability.

- Distinguish enemy silhouettes by shields, spears, bows, stance, height and motion; use icon/shape as well as color for elites and warnings. Add anticipation/impact/recovery poses to the few highest-value enemies. Existing art generators and rigs should be reused.
- Refine metallic parry sparks, white/gold Resolve feedback, projectile trails and boss phase transitions. Reserve red ember effects for antagonists. Keep hit-stop and shake restrained and purposeful; avoid flashing whole-screen effects repeatedly.
- Atmospheric polish: drifting sand, moving cloth, subtle wind, parallax and lighting where performance permits; use existing backgrounds/particles. Preserve visibility at night. Avoid art showing the mentor or using sacred text.
- Audio: recognizable cues for attack windup, lock, parry success, guard break, danger, cooldown/Resolve ready and boss phase. Balance music/SFX so cues remain audible, no startling spikes. Prefer existing procedural/original sound assets; verify rights. No religious recitations or fabricated sacred quotes. Preserve platform mute behavior and browser audio unlock.
- Accessibility: toggle/reduce screen shake, flashes, damage numbers and nonessential particles. Use non-color-only indicators, clear font sizes and high contrast. Optional hold-to-skip alternatives, key remapping, and input/touch settings if scope allows. Avoid unavoidable rapid tapping requirements; maintain approved fixed-height jump and no new controls. Persist settings safely, default to current feel unless safer/readable defaults are needed.

### 7.2 Mobile controls and responsiveness (P0/P1)

`src/ui/Touch.ts` already implements move pad and context-dependent abilities. `src/core/Input.ts` has buffered keyboard/touch input. Avoid wholesale UI replacement. Test on real Android Chrome and iOS Safari, including low-end devices and embedded iframe/portrait rotation.

- Check movement + jump + attack + dash/parry combinations; ensure multi-touch, pointer release/cancel, slide behavior, focus loss, no stuck input, pause/ad and reorientation work. Contextually hide unavailable actions as existing design does, prevent accidental overlap, use comfortable hit areas and clear cooldown overlays.
- Consider optional simplified layout or adjustable size/opacity/placement; keep separate parry/dash and story shield functions accessible. Avoid adding buttons for optional perfect dodge, mastery or finishing strikes.
- Test HUD/menus at 800×450 and common mobile ratios, browser address bar, safe areas, iframe resize, desktop ultrawide. Check `src/core/viewport.ts`, `main.ts`, `HudScene.ts`, `MenuScene.ts`, `ShopScene.ts`, `LevelSelectScene.ts`, `ResultsScene.ts`. Preserve progress and combat state on resizing; audit scene restart fallback.

### 7.3 Loading and graphics performance (P0)

**Observed:** `BootScene.preload()` queues all legacy image/sheet assets, all 20 maps, seven trial maps and HD assets. `queueHdAssets()` queues eight 1536×864 SVG backgrounds plus character parts and sheets. Eight backgrounds alone are ~40.5 MiB as uncompressed RGBA pixel buffers (not network size, and not a measured memory result). Render scale is 4×; physics target is fixed-step 120 Hz. Existing docs' 2.3 MB build measurement predates major changes and must be remeasured.

- Baseline production package, initial transfer up to genuine gameplay start, time to first visible frame/control, request count, texture upload/decode cost, GPU/JS memory, average/worst frame times on representative hardware. Record cold/warm cache, desktop, low-end mobile and long play/retry sessions.
- Prioritize loading UI/first area/common character and enemy assets. If necessary, lazy-load world-specific assets/maps and Trial assets, using a manifest and progress/error handling. Prefetch next level during safe idle or transition; avoid missing textures and long blocking between levels. Boot currently computes level chest/secret counts from loaded maps: if lazy-loading maps, generate compact level metadata so menu/completion works without all maps. Preserve dependency order for reskin, animations and save-equipped armor.
- Avoid shipping raw art sources and unused legacy assets. Existing `scripts/prune-dist.mjs` keeps all `hd/` files; check actual manifest references, lazy-load armor dependencies and dynamic paths before pruning. Validate every referenced asset, case-sensitive paths, SVG rasterization and Canvas fallback. Ensure no asset-license removal.
- Consider lower graphics quality only if measurements show a need: reduced nonessential particles, lighting or render scale with correct camera/rig math. Do not blindly change 120 Hz physics or scale constants; tune and test movement consistency across FPS/refresh rates. Limit expensive AI checks/allocations, avoid repeated `liveEnemies()` all-enemy filtering in hot loops, cull/pool where profiling supports it, clean up textures/listeners/tweens/projectiles on scene transitions.
- Targets (internal, not certification): responsive first control; aim for cold load <10 seconds on a reasonable connection, ideally initial download <20 MB, smooth 60 FPS desktop and reliable playable mobile performance (target 60, stable 30 on lower-end hardware if necessary). Measure rather than assume.

### 7.4 Production robustness and SDK (P0)

- **Debug:** `GameScene` binds backquote to live debug tuning without the reviewed production guard. Gate debug tools, exposed tuning and FPS diagnostics appropriately behind dev or a QA-only build flag. Keep them usable in development. Audit other cheat/debug flags and console logging.
- **SDK startup:** `CrazyGamesAdService.init()` loads SDK script and waits for `sdk.init()` without explicit timeout in reviewed code. Implement bounded startup/fallback with protection against late initialization changing storage midway; make failure recoverable. Test offline, script blocked, slow SDK, disabled/local environments and init rejection. Do not fake platform SDK success.
- Audit SDK lifecycle: `loadingStart/Stop`, `gameplayStart/Stop`, real playable state, pause, blur behavior, cutscene transitions, results, retries, ads, fullscreen/resize and mute settings. Reconfirm official docs at submission. Existing SDK callback timeouts (5s before start, 90s after start) need testing for late callbacks, duplicate requests, timeout/ad errors, game/input/audio state restoration. Only grant rewarded benefits on confirmed success, once. Keep UI and input correctly blocked during active/requested ads, no forced ads during active gameplay or sacred scenes, no interstitial after every level. Verify Basic Launch/Full Launch portal behavior separately.
- Saves: test SDK Data and localStorage fallback, corrupted/missing/old data, migration, reload, different sessions, blocked storage and cloud behavior where supported. Keep canonical state and save version explicit. Preserve stable IDs and existing unlock/purchase progress; investigate any stale default unlock assumptions after campaign rewrite. No destructive save reset.
- Packaging: `package.json` currently uses PowerShell `Compress-Archive`; keep it if it works locally but optionally add cross-platform reproducible ZIP packaging/CI. Ensure root `index.html`, relative paths, no source maps/debug data or unnecessary artifacts in the release ZIP.

### 7.5 Automated and manual testing (P0)

No automated test command was seen in the reviewed `package.json`. Add small tests appropriate to the existing architecture (e.g. pure TypeScript unit tests and browser smoke tests with a dev-only harness; obtain approval before adding dependencies). Extract pure aim, line-of-sight, difficulty, coordinator and save migration logic where helpful. Do not build a massive testing framework instead of fixing bugs.

Minimum coverage:
- Crossbow lock, blocked sight, elite windup floor and volley timing; coordinator reservation and cleanup; readable Raider dodge; boss move repeat and phase transitions; damage/parry/guard-break, weapon switch/unlock, shield sale and upgraded parry; Resolve full/empty and Lion's Strike.
- Checkpoints, level exit, completion counts, gold/shards, purchases, achievements and Trial streaks. No duplicated rewards from death, restart, ad callback or repeat cutscene. Old/current/fresh saves.
- Story cutscene skip at start/middle/end, essential events called exactly once, Chronicles replay cannot mutate story progression, boss retry and completion. Verify mentor never rendered, no scripture, no outdated visible names, no gore or story-breaking unlocks.
- All 20 campaign maps and seven Trial rooms: spawn and collision, exits, required triggers, two secrets where intended, chests, checkpoints, ladders/ledges, traps, waves, optional paths. Verify gate pull/carry/throw/bridge and defense objectives; no softlocks when enemy dies offscreen or falls into trap. Test full World 1→2 transition and final completion.
- Chrome/Edge desktop, iOS Safari, Android Chrome, low-end device, different refresh rates/resizes, keyboard and touch; test SDK QA environment, focus loss, tab switch, ads and audio mute. At least a few external testers who have never played it.

For each bug record reproduction, severity, expected/actual, fix and test result. Do not mark a checkbox based on code inspection alone where runtime verification is required.

## 8. Phase 6 — CrazyGames release preparation (P0)

### 8.1 Platform requirements and strategy

Verify the live official documentation before submission. As checked December 9, 2026, CrazyGames technical docs specify initial download ≤50 MB, total ≤250 MB with SDK (≤50 MB without SDK), and applicable file-count requirements; target <20 MB for mobile homepage eligibility and fast conversion. Requirements and rollout rules may change. SDK integration is optional for Basic Launch and mandatory for Full Launch. Basic Launch evaluates engagement before Full Launch; monetization is not the priority at this stage. Confirm exact current rules and actual SDK environment in QA.

Focus on four portal metrics: cover click-through, conversion to gameplay, average playtime and retention. The official Basic Launch Guide describes initial evaluation after at least seven days and at least 500 plays, and cites strong performers loading in under 10s, below 20MB and converting 80%+ of players. These are reference benchmarks, not guaranteed thresholds or forecasts for Ashen Oath. Do not game the metrics.

- Rebuild `npm run build` and package from clean working tree, run lint/typecheck/tests, inspect ZIP size, count and initial transfer. Verify assets, root HTML, relative path, CORS/SDK calls, licenses and official requirements. Confirm file count cap in current docs and whether the portal needs special video/cover dimensions.
- Test platform SDK/ads/saves in developer preview. No monetization assumptions; confirm current phase eligibility. No misleading store claims, false certification or age rating assumptions. Ensure platform policy compliance for fantasy combat, religious inspiration and general audience suitability. The repository's existing PEGI claim is not a formal rating; do not claim one unless confirmed.
- Maintain `README.md`, `submission/SUBMISSION.md`, `CREDITS.md`, and package metadata. Replace obsolete old campaign text and measured values. Check license terms for fonts, audio, generated art and third-party asset packs (including original source files excluded from package). Preserve attribution as required.

### 8.2 Store positioning and materials

Recommended direction (owner approval required): a heroic, story-driven desert action platformer with strategic combat and legendary battles, openly inspired by history and traditional stories but presented as original fiction. It should invite all players, not require them to understand religious context. Preserve existing real-name-free game narrative; owner may decide whether and where to disclose the inspiration outside the game. Do not falsely market it as an accurate historical reenactment.

Proposed short description:
> Master the blade, stand against overwhelming odds, and carry the light through twenty handcrafted desert and fortress levels in a heroic action platformer.

Possible longer direction: Rakan, a young warrior guided by a mentor's light, stands against pact-bound armies. Master swordplay, parry attacks, explore hidden paths, defend your allies, and face the champions of the desert and fortified valley. Unleash Lion's Strike through Resolve and build your own loadout as the story unfolds. Use only verified features and the owner's approved story wording in final copy.

- Regenerate current landscape, portrait and square covers according to portal specifications. Feature current Rakan/forked sword, fortress or champion silhouettes and gold-vs-ember contrast. Clear single focal point, readable at small thumbnails, no depiction of the mentor or sacred symbols/text, no gore. Use actual game style, not misleading photorealistic art.
- Record real current gameplay: responsive combo, parry/deflect, coordinated group fight, Lion's Strike, a defensive moment, a brief Great Gate or boss moment (non-spoiler where possible), then a clear reward/level result. Lead with gameplay, not a long logo/cutscene. Re-record any previous trailer showing obsolete art, weapons or maps. Match official cover/video sizes; use existing capture scripts if still valid.
- Ensure store feature list matches two worlds, 20 campaign levels and four campaign bosses if verified. Do not advertise planned worlds as playable. Show keyboard and touch controls accurately. Replace references to Hollow Warden, buried Ur-Saba, cursed blade, old armor count and Ember powers unless still genuinely relevant to a mode.
- After Basic Launch, review portal-provided metrics and feedback, then prioritize observed drop-offs and reliability before building more worlds. Do not start broad new systems without evidence.

## 9. Implementation checklist and release gates

### Phase 1 — Combat reliability (mandatory)
- [ ] Reconfirm current source findings and reproduce crossbow lock/shot issue.
- [ ] Correct crossbow aim and elite volley behavior; add tests.
- [ ] Add terrain-aware sight and fair loss-of-sight handling; preserve stealth and trap lures.
- [ ] Replace unfair random Raider hit cancellation with readable evasion.
- [ ] Normalize elite telegraphs, audit hitboxes and reset/interrupt lifecycle.
- [ ] Run regression checks and first playable QA pass.

### Phase 2 — Enemy intelligence (high value)
- [ ] Implement and test bounded encounter coordination.
- [ ] Differentiate Spear Guard and Shieldbearer, refine guard counterplay.
- [ ] Improve Raider, ranged, brute and hound tactics without replacing working systems.
- [ ] Choose only two or three elite archetypes/behaviors; test visual markers and reward balance.
- [ ] Play mixed encounters and remove unfair overlaps or stuck states.

### Phase 3 — Combat/boss polish (high value)
- [ ] Preserve approved shield/parry progression; improve precise feedback and punish windows.
- [ ] Polish Resolve and Lion's Strike with warm gold/white cues and accessible effects.
- [ ] Distinguish all four campaign bosses, refine move selection and checkpoint retries.
- [ ] Test boss phases, cutscene skips, story invariants and upgraded/starter gear.
- [ ] Defer optional perfect dodge, aerial refinements, finishing strikes or mastery until baseline quality is proven.

### Phase 4 — First-time experience and progression
- [ ] Measure first-play experience and approve improved prologue/onboarding sequence.
- [ ] Audit all maps, objectives, checkpoints, Great Gate and world transitions.
- [ ] Balance first reward, upgrades, weapon/armor tradeoffs and optional ad rewards.
- [ ] Update achievements/visible terminology and check old saves.
- [ ] Improve Trial/results/next unlock; defer optional rematches/challenges if needed.

### Phase 5 — Technical QA and accessibility
- [ ] Validate current art, sound, telegraphs, HUD and accessibility options.
- [ ] Test desktop/mobile touch, resize, audio, pause/resume and browser compatibility.
- [ ] Profile initial loading, memory and FPS; optimize based on measurements.
- [ ] Gate production debug tools; add SDK init fallback and lifecycle tests.
- [ ] Validate storage/migrations, cutscene skipping and all campaign/Trial maps.
- [ ] Run lint/typecheck/build/tests; collect independent playtester findings and fix P0 issues.

### Phase 6 — Release
- [ ] Confirm current CrazyGames requirements, QA tool results, package size/file count and initial download.
- [ ] Update docs, store copy, assets and license notices.
- [ ] Rebuild release ZIP, current covers and videos; verify artifacts actually match runtime game.
- [ ] Complete final regression and owner review of story, historical inspiration and store wording.
- [ ] Submit two complete worlds only, then use Basic Launch results to guide updates.

**Release gate:** no known crash/softlock, misleading telegraph, unrecoverable save loss, mandatory-ad progression, broken checkpoint or story-rule violation; full campaign and Trial smoke tests complete; production build and platform preview verified. If a non-blocking optional feature is unfinished, defer it rather than delaying launch indefinitely.

## 10. Explicit owner decisions (do not silently decide)

- Keep current prologue placement or approve a short playable opening before/alongside narration.
- Keep the visible Ember Shards name or rename to Light Shards (preserve save currency key and counts).
- Re-theme any remaining player ember/forged variants consistent with the current story; determine names and effects.
- Decide whether to include optional skill recognition, perfect dodge, finishing animation and boss rematches at launch.
- Resolve sealed world title inconsistencies, and confirm historical-inspiration disclosure wording in the store/credits (not in-game real names).
- Confirm exact cutscene/story changes, difficulty targets, graphics defaults and any new dependencies. No direct religious representation or quotation changes without explicit approval.

## 11. Source reference index

Repository (reviewed source on master, not a live run):
- https://github.com/AliShaab-an/ashen-oath/blob/master/docs/GAME_DESIGN.md — binding story rules, chapters and powers
- https://github.com/AliShaab-an/ashen-oath/blob/master/docs/ROADMAP.md — roadmap to review alongside this brief
- https://github.com/AliShaab-an/ashen-oath/blob/master/docs/ART_STYLE.md — art direction to review before art edits
- https://github.com/AliShaab-an/ashen-oath/blob/master/src/entities/Enemy.ts — awareness, AI, attacks and boss logic
- https://github.com/AliShaab-an/ashen-oath/blob/master/src/data/difficulty.ts — world/elite difficulty scaling
- https://github.com/AliShaab-an/ashen-oath/blob/master/src/data/enemies.json — enemy tuning
- https://github.com/AliShaab-an/ashen-oath/blob/master/src/data/index.ts — actual worlds, levels and trial rooms
- https://github.com/AliShaab-an/ashen-oath/blob/master/src/config/tuning.ts — combat/game-feel tuning
- https://github.com/AliShaab-an/ashen-oath/blob/master/src/core/LionStrike.ts — existing signature ability implementation to review
- https://github.com/AliShaab-an/ashen-oath/blob/master/src/cutscene/flow.ts — first-play routing
- https://github.com/AliShaab-an/ashen-oath/blob/master/src/scenes/BootScene.ts — initial loading
- https://github.com/AliShaab-an/ashen-oath/blob/master/src/hd/assets.ts — HD asset queue
- https://github.com/AliShaab-an/ashen-oath/blob/master/src/ads/CrazyGamesAdService.ts — SDK adapter
- https://github.com/AliShaab-an/ashen-oath/blob/master/submission/SUBMISSION.md — currently outdated submission kit

Official CrazyGames guidance (checked December 9, 2026; recheck before release):
- https://docs.crazygames.com/requirements/intro/
- https://docs.crazygames.com/requirements/technical/
- https://docs.crazygames.com/requirements/quality/
- https://docs.crazygames.com/resources/basic-launch-metrics/
- https://docs.crazygames.com/resources/getting-to-the-first-frame/
- https://docs.crazygames.com/faq/

Historical and traditional background (internal creative context only, not canonical game copy):
- https://al-islam.org/life-ali-ibn-abi-talib-baqir-sharif-al-qurashi/imam-alis-military-participations — Shi'a biographical tradition; distinguish devotional narratives from independently verified history.
- https://www.islam.museum/en/themes/battles/ — broad battle context.
- https://islamicpedia.org/miracles-karamat/mir-000240?lang=en — example of the traditional Khaybar gate narrative.

## 12. Suggested first instruction to the AI agent

> Read this entire roadmap and the current binding design/roadmap/art documents. Inspect the latest git state and confirm the proposed P0 defects against runtime source. Create `pre-launch-combat-polish` from the agreed baseline, or use the existing equivalent branch if one already exists. Implement Phase 1 only, beginning with the Crossbowman aim-lock and elite volley timing defects. Add focused regression tests. Keep existing mechanics, story rules, asset style and save IDs intact. Update the roadmap with verified changes and report the changed files, tests, results, remaining issues and next suggested task. Do not implement later phases, expand the campaign or change the canonical story without approval.
