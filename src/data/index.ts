import enemiesJson from './enemies.json';
import weaponsJson from './weapons.json';

export interface Box {
  /** x: forward from the body centre (mirrored when facing left); y: up from the feet (negative). */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AttackDef {
  anim: string;
  fx: string;
  /** Sprite frame ranges for each phase. */
  frames: { startup: number[]; active: number[]; recovery: number[] };
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  knockback: number;
  /** Upward pop given to the target. */
  launch: number;
  /** Forward step at the start of the active phase. */
  lunge: number;
  impact: 'light' | 'heavy';
  breaksWalls?: boolean;
  hitbox: Box;
}

export interface WeaponDef {
  name: string;
  combo: AttackDef[];
  air: AttackDef;
}

export interface EnemyDef {
  name: string;
  kind: 'husk' | 'archer';
  hp: number;
  body: { w: number; h: number };
  patrolSpeed: number;
  chaseSpeed: number;
  sight: number;
  attackRange: number;
  /** The telegraph: held wind-up pose + flash before the attack can hurt. */
  windupMs: number;
  attackMs: number;
  lungeSpeed: number;
  recoverMs: number;
  damage: number;
  arrowSpeed?: number;
  hitbox: Box;
  hitstunMs: number;
  knockbackResist: number;
  coins: number;
}

export const WEAPONS = weaponsJson as Record<string, WeaponDef>;
export const ENEMIES = enemiesJson as Record<string, EnemyDef>;

export function enemyDef(id: string): EnemyDef {
  const d = ENEMIES[id];
  if (!d) throw new Error(`Unknown enemy "${id}" (src/data/enemies.json)`);
  return d;
}

export const LEVELS = [{ id: 'tomb1', name: 'The Waking Tomb', map: 'tomb1.json' }];
