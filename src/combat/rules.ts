/**
 * Pure combat rules: no Phaser, no scene. Enemy.ts calls these, and tests/combat.test.ts exercises them
 * directly (`npm test`). Numbers here are tuning hypotheses (docs/ROADMAP.md, Phase 1); change them in one place.
 */

/** No ordinary (non-boss) attack warns for less than this, elite follow-ups included. */
export const MIN_WARNING_MS = 320;
/** A crossbow / turret aim line stops following Rakan this long before the shot. */
export const AIM_LOCK_MS = 330;
/** A volley gap below this (a crossbow's configured 0) is replaced by PAIR_GAP_MS: shots never fire on one frame. */
export const MIN_VOLLEY_GAP_MS = 120;
/** The gap between an elite crossbow's two bolts (the same locked line, a visible beat apart). */
export const PAIR_GAP_MS = 380;
/** Spare time kept at the end of the attack phase after the last shot of a volley. */
const VOLLEY_SLACK_MS = 80;

/** A warning time scaled by `mult`, never below the readable minimum (0 stays 0: no warning needed). */
export function readableWindup(ms: number, mult = 1): number {
  return ms > 0 ? Math.max(MIN_WARNING_MS, Math.round(ms * mult)) : 0;
}

export interface VolleyPlan {
  count: number;
  gapMs: number;
  /** How long the attack phase lasts: long enough for every shot and its gap. */
  activeMs: number;
}

export function planVolley(baseShots: number, elite: boolean, configuredGapMs: number | undefined, attackMs: number): VolleyPlan {
  const count = Math.max(1, baseShots) + (elite ? 1 : 0);
  const cfg = configuredGapMs ?? 170;
  const gapMs = count > 1 ? (cfg >= MIN_VOLLEY_GAP_MS ? cfg : PAIR_GAP_MS) : 0;
  return { count, gapMs, activeMs: Math.max(attackMs, (count - 1) * gapMs + VOLLEY_SLACK_MS) };
}

export interface VolleyState {
  fired: number;
  nextAt: number;
}

/**
 * One tick of a volley. At most ONE shot per tick, and the next is scheduled from `now`
 * (not from the start), so a long frame never releases a burst of arrows at once.
 */
export function stepVolley(s: VolleyState, now: number, plan: VolleyPlan): { fire: boolean; state: VolleyState } {
  if (s.fired >= plan.count || now < s.nextAt) return { fire: false, state: s };
  return { fire: true, state: { fired: s.fired + 1, nextAt: now + plan.gapMs } };
}

/** Longest a volley may overrun its attack phase after a frame hitch, so a stuck state can never hold forever. */
export const VOLLEY_OVERRUN_MS = 1500;

/**
 * Is the attack phase of a volley over? Normally when its time is up, but never while shots are still owed:
 * after a long frame the remaining shots are fired one per tick (spaced by the gap) before the foe recovers.
 * `overrunMs` is a safety cap past the deadline.
 */
export function volleyOver(s: VolleyState, plan: VolleyPlan, now: number, endsAt: number): boolean {
  if (now < endsAt) return false;
  return s.fired >= plan.count || now >= endsAt + VOLLEY_OVERRUN_MS;
}

/** Is the aim frozen? (the last AIM_LOCK_MS of the wind-up, and everything after) */
export function aimLocked(now: number, windupEndsAt: number): boolean {
  return now >= windupEndsAt - AIM_LOCK_MS;
}

// ------------------------------------------------------------------ line of sight

/** Is the straight line between two points free of solid cover? Samples every `step` px (ends excluded). */
export function lineClear(x1: number, y1: number, x2: number, y2: number, blocks: (x: number, y: number) => boolean, step = 8): boolean {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.floor(len / step);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (blocks(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false;
  }
  return true;
}

/**
 * The x a foe steers toward. While it can see Rakan that is his real place; the moment it cannot (cover, out of
 * range, or he left its sight) it keeps to the last place it saw him, never a place it could not know.
 */
export function knownTargetX(seesNow: boolean, lastSeenX: number, playerX: number): number {
  return seesNow ? playerX : lastSeenX;
}

// ------------------------------------------------------------------ safe reinforcement spawns

/** Offsets tried (px) around a wanted spawn point, nearest first. */
export const SPAWN_OFFSETS = [0, 56, 88, 120, 160, 200];
export const SPAWN_CLEAR_OF_PLAYER = 40;

/**
 * Picks where a reinforcement appears: the wanted x if it is valid and clear of Rakan, else the nearest valid x
 * on either side (the side away from Rakan first). `valid` checks the floor, walls and hazards. If nothing is
 * valid the wanted x is returned unchanged (the designer's own placement).
 */
export function findSpawnX(wantedX: number, playerX: number | null, valid: (x: number) => boolean, offsets: readonly number[] = SPAWN_OFFSETS): number {
  const away = playerX === null || wantedX >= playerX ? 1 : -1;
  const clear = (x: number): boolean => playerX === null || Math.abs(x - playerX) >= SPAWN_CLEAR_OF_PLAYER;
  for (const o of offsets) {
    for (const side of o === 0 ? [1] : [away, -away]) {
      const x = wantedX + side * o;
      if (clear(x) && valid(x)) return x;
    }
  }
  return wantedX;
}

// ------------------------------------------------------------------ Raider evasion

export const RAIDER_DODGE_COOLDOWN_MS = 2600;
/** While this runs (from the hop) a blow whiffs; after it the raider is open: recovery is punishable. */
export const RAIDER_DODGE_ACTIVE_MS = 240;
export const RAIDER_DODGE_RECOVER_MS = 480;
/** Another raider dodging this recently blocks a second one (they do not all hop together). */
export const RAIDER_DODGE_SPACING_MS = 700;

export interface DodgeContext {
  now: number;
  nextDodgeAt: number;
  /** Walking, chasing or standing: not winding up, attacking, hurt, stunned or recovering. */
  free: boolean;
  grounded: boolean;
  hp: number;
  /** Rakan has just started a swing (the first tick of it). */
  playerSwingStarted: boolean;
  distance: number;
  /** Rakan is in front of the raider. */
  playerInFront: boolean;
  lastGroupDodgeAt: number;
  /** Floor behind the raider, so the hop does not take him off a ledge. */
  roomBehind: boolean;
}

export function shouldRaiderDodge(c: DodgeContext): boolean {
  return (
    c.free &&
    c.grounded &&
    c.roomBehind &&
    c.hp > 1 &&
    c.playerSwingStarted &&
    c.playerInFront &&
    c.distance < 54 &&
    c.now >= c.nextDodgeAt &&
    c.now - c.lastGroupDodgeAt >= RAIDER_DODGE_SPACING_MS
  );
}

/** Does a hit landing at `now` slip past a dodge that began at `dodgeAt`? Only inside the short active window. */
export function dodgeEvades(now: number, dodgeAt: number): boolean {
  return now >= dodgeAt && now < dodgeAt + RAIDER_DODGE_ACTIVE_MS;
}

// ------------------------------------------------------------------ Spear Guard

/** Inside this distance the spear shaft cannot turn a blow: closing in is the counter. */
export const SPEAR_CLOSE_RANGE = 30;
export const SPEAR_STEP_BACK_MS = 320;
export const SPEAR_STEP_BACK_COOLDOWN_MS = 2600;

/** Does the shaft turn a frontal blow struck from this distance? (A bare guard, with no other state.) */
export function spearGuards(distance: number): boolean {
  return distance >= SPEAR_CLOSE_RANGE;
}

/** A cautious step back when Rakan is inside the spear's close range, then it thrusts from distance again. */
export function spearShouldStepBack(distance: number, now: number, nextAt: number, free: boolean, roomBehind: boolean): boolean {
  return free && roomBehind && distance < SPEAR_CLOSE_RANGE + 4 && now >= nextAt;
}

// ------------------------------------------------------------------ Shield durability

/** A shield turns this many frontal blows in a row (within the window) before the guard breaks. */
export const SHIELD_MAX_BLOCKS = 3;
export const SHIELD_BLOCK_WINDOW_MS = 3000;
/** The stagger when the guard breaks: the foe is open, and the next hit is a critical (the parry stun). */
export const SHIELD_BREAK_STUN_MS = 900;

export interface ShieldState {
  blocks: number;
  /** The blocks counted so far are forgotten after this time. */
  resetAt: number;
}

/** One blocked blow: returns the new state and whether this blow broke the guard. */
export function shieldBlock(s: ShieldState, now: number): { state: ShieldState; broken: boolean } {
  const blocks = (now >= s.resetAt ? 0 : s.blocks) + 1;
  if (blocks >= SHIELD_MAX_BLOCKS) return { state: { blocks: 0, resetAt: 0 }, broken: true };
  return { state: { blocks, resetAt: now + SHIELD_BLOCK_WINDOW_MS }, broken: false };
}

// ------------------------------------------------------------------ boss move variety

/**
 * A boss never uses the same move more than `maxRun` times in a row when another valid move exists
 * (`options` are the moves that make sense at this range and phase). Pure: pass `rand` to test.
 */
export function limitRepeats<T>(choice: T, history: readonly T[], options: readonly T[], rand: () => number = Math.random, maxRun = 2): T {
  if (history.length >= maxRun && history.slice(-maxRun).every((h) => h === choice)) {
    const alt = options.filter((o) => o !== choice);
    if (alt.length) return alt[Math.floor(rand() * alt.length)]!;
  }
  return choice;
}
