/**
 * EVERY game-feel number lives here. Tweak freely; press ` (backquote) in-game to edit the
 * values marked in TUNING_PANEL live (changes last until reload; copy good values back here).
 *
 * Units: px, px/s, px/s², ms. World scale: 1 px = 1 game pixel; tiles are 16 px; Rakan ~31 px.
 */
export const T = {
  // ---------------------------------------------------------------- movement
  runSpeed: 132,
  /** Ground acceleration (0 -> full speed in runSpeed/groundAccel s ≈ 80 ms). */
  groundAccel: 1650,
  /** Ground braking when no input / reversing (≈ 60 ms to stop). No ice-skating. */
  groundDecel: 2300,
  airAccel: 1100,
  airDecel: 650,

  // ---------------------------------------------------------------- jumping
  /** Rise gravity. Peak height = jumpVelocity² / (2 * gravity) ≈ 54 px (3.4 tiles). */
  gravity: 1000,
  jumpVelocity: 330,
  /** Gravity multiplier while falling: faster fall than rise. */
  fallGravityMult: 1.7,
  /** Gravity multiplier while rising with jump released: variable jump height. */
  lowJumpGravityMult: 2.8,
  /** Near the apex (|vy| < this) gravity is halved: a tiny hang for air control. */
  apexHangSpeed: 40,
  maxFallSpeed: 390,
  coyoteMs: 100,
  jumpBufferMs: 120,

  // ---------------------------------------------------------------- dodge roll
  dodgeSpeed: 240,
  dodgeMs: 260,
  /** Invincible from the start of the roll for this long. */
  dodgeIframesMs: 220,
  dodgeCooldownMs: 320,

  // ---------------------------------------------------------------- attacks (khopesh)
  /** Inputs pressed this long before an attack can start are kept (buffer). */
  attackBufferMs: 160,
  /** After a combo hit ends, the next hit must start within this window. */
  comboWindowMs: 300,
  /** Air attack: vertical speed is capped while slashing (a little hang). */
  airAttackMaxFall: 90,
  /** Hitting an enemy with the air attack pops Rakan up a little (pogo-lite). */
  airAttackBounce: 170,

  // ---------------------------------------------------------------- feel / juice
  hitStopLight: 45,
  hitStopHeavy: 85,
  hitStopKill: 70,
  hitStopHurt: 90,
  shakeLight: 0.0035,
  shakeHeavy: 0.009,
  shakeHurt: 0.008,
  flashMs: 70,
  damageNumbers: false,
  /** Camera look-ahead in the facing direction. */
  cameraLead: 26,
  cameraLerp: 0.14,

  // ---------------------------------------------------------------- player health
  maxHealth: 5,
  hurtIframesMs: 900,
  hurtStunMs: 260,
  hurtKnockbackX: 150,
  hurtKnockbackY: 170,
  /** Falling into spikes: damage, then back to the last safe ground. */
  spikeDamage: 1,
  /** Death -> respawn at the checkpoint (must stay under 1 s). */
  respawnMs: 650,

  // ---------------------------------------------------------------- enemies (shared)
  enemyFlashBeforeAttack: true,
};

export type TuningKey = keyof typeof T;

/** Values exposed as sliders in the ` debug panel: [key, min, max, step]. */
export const TUNING_PANEL: [TuningKey, number, number, number][] = [
  ['runSpeed', 60, 240, 2],
  ['groundAccel', 300, 4000, 50],
  ['groundDecel', 300, 5000, 50],
  ['airAccel', 200, 3000, 50],
  ['gravity', 400, 2000, 20],
  ['jumpVelocity', 150, 500, 5],
  ['fallGravityMult', 1, 3, 0.05],
  ['lowJumpGravityMult', 1, 5, 0.1],
  ['maxFallSpeed', 200, 700, 10],
  ['coyoteMs', 0, 250, 5],
  ['jumpBufferMs', 0, 300, 5],
  ['dodgeSpeed', 100, 400, 5],
  ['dodgeMs', 100, 500, 10],
  ['dodgeIframesMs', 0, 500, 10],
  ['comboWindowMs', 50, 600, 10],
  ['hitStopLight', 0, 150, 5],
  ['hitStopHeavy', 0, 200, 5],
  ['shakeLight', 0, 0.02, 0.0005],
  ['shakeHeavy', 0, 0.03, 0.0005],
  ['cameraLead', 0, 80, 2],
];
