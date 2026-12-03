/**
 * Weapon definition schema. Instances live in src/data/weapons.json — add a new object there
 * and the player can use it with no code changes.
 */
export interface ProjectileDef {
  /** Pixels / second. */
  speed: number;
  /** Total gravity on the projectile (0 = flies straight). */
  gravity: number;
  lifetimeMs: number;
  /** How many extra enemies it can pass through (0 = dies on first hit). */
  pierce: number;
  width: number;
  height: number;
  /** Texture key (see data/assets.ts). */
  texture: string;
  /** Rotate sprite to face velocity. */
  spin: boolean;
  /** '#rrggbb' placeholder colour (used to generate the texture). */
  color: string;
}

export interface WeaponDef {
  id: string;
  name: string;
  /** '#rrggbb' — placeholder colour for slash FX / HUD. */
  color: string;
  /** Impact effect at the hit point (fx sheets): quick slash, heavy dust, small spark. */
  hitFx: 'slash' | 'dust' | 'spark';
  kind: 'melee' | 'ranged';
  unlockedByDefault: boolean;
  /** Which hero attack animation to play (data/assets.ts HERO_ATTACKS). */
  swingAnim: 'light' | 'heavy';
  /** Alternate the hit-2 pose on consecutive swings (cosmetic combo). */
  combo: boolean;
  /** Extra enemy stun (ms) on top of the enemy's own stun - a "stagger". */
  staggerMs: number;
  /** Melee swings destroy cracked-wall tiles they touch. */
  breaksWalls: boolean;
  /** Ranged: max / starting ammo. Thrown weapons can be picked back up. */
  ammo?: number;
  /** Ranged: projectile triggers switches. */
  hitsSwitches?: boolean;
  damage: number;
  /** Attack timeline: windup -> active (hit window / projectile spawn) -> recovery. */
  windupMs: number;
  activeMs: number;
  recoveryMs: number;
  knockback: number;
  /** Freeze-frame on hit. */
  hitStopMs: number;
  shakeIntensity: number;
  shakeMs: number;
  /** Forward velocity burst applied when the swing becomes active. */
  lungeSpeed: number;
  /** Horizontal speed multiplier while attacking. */
  moveMultiplier: number;
  /** Melee only. offsetX is the gap between the player's body edge and the hitbox. */
  hitbox?: { width: number; height: number; offsetX: number; offsetY: number };
  /** Ranged only. */
  projectile?: ProjectileDef;
}
