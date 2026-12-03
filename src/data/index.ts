import weaponsJson from './weapons.json';
import enemiesJson from './enemies.json';
import levelsJson from './levels.json';
import type { WeaponDef } from '../weapons/types';
import type { EnemyDef, LevelDef } from './types';

/** Typed views over the JSON content files. */
export const WEAPONS = weaponsJson as unknown as WeaponDef[];
export const ENEMIES = enemiesJson as unknown as EnemyDef[];
export const LEVELS = levelsJson as unknown as LevelDef[];

export const getWeapon = (id: string): WeaponDef => {
  const w = WEAPONS.find((x) => x.id === id);
  if (!w) throw new Error(`Unknown weapon "${id}" (check src/data/weapons.json)`);
  return w;
};

export const getEnemy = (id: string): EnemyDef => {
  const e = ENEMIES.find((x) => x.id === id);
  if (!e) throw new Error(`Unknown enemy "${id}" (check src/data/enemies.json)`);
  return e;
};

export const getLevel = (id: string): LevelDef => {
  const l = LEVELS.find((x) => x.id === id);
  if (!l) throw new Error(`Unknown level "${id}" (check src/data/levels.json)`);
  return l;
};

export const nextLevel = (id: string): LevelDef | undefined => {
  const i = LEVELS.findIndex((x) => x.id === id);
  return i >= 0 ? LEVELS[i + 1] : undefined;
};

/** Phaser cache key for a level's Tiled map file. */
export const mapKey = (file: string): string => `map:${file}`;
/** '#rrggbb' -> 0xrrggbb */
export const hexColor = (s: string): number => parseInt(s.replace('#', ''), 16);
