export interface EnemyProjectileDef {
  speed: number;
  gravity: number;
  lifetimeMs: number;
  damage: number;
  width: number;
  height: number;
  color: string;
}

/** Enemy schema (src/data/enemies.json). `behavior` selects the class in entities/enemies/registry. */
export interface EnemyDef {
  id: string;
  name: string;
  behavior: string;
  /** Key into ENEMY_ART (data/assets.ts). */
  art: string;
  /** Optional '#rrggbb' tint - used for placeholder variants that reuse another enemy's art. */
  tint?: string;
  /** Sprite scale (bosses). Default 1. */
  scale?: number;
  flying?: boolean;
  /** Ash meter gained on defeat. */
  ashValue: number;
  lunge?: { windupMs: number; speed: number; durationMs: number; cooldownMs: number };
  dive?: {
    windupMs: number;
    speed: number;
    durationMs: number;
    returnSpeed: number;
    cooldownMs: number;
  };
  width: number;
  height: number;
  hp: number;
  contactDamage: number;
  speed: number;
  chaseSpeed: number;
  sightRange: number;
  stunMs: number;
  /** 0 = full knockback, 1 = immune. */
  knockbackResist: number;
  /** Coins awarded on death. */
  coinDrop: number;
  shooter?: { telegraphMs: number; cooldownMs: number; projectile: EnemyProjectileDef };
}

/** Level schema (src/data/levels.json). Order in the array = progression order. */
export interface LevelDef {
  id: string;
  name: string;
  /** Tiled JSON file name inside public/assets/maps/. */
  map: string;
}
