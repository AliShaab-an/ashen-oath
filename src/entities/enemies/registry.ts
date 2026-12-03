import type { GameScene } from '../../scenes/GameScene';
import type { EnemyDef } from '../../data/types';
import { Diver } from './Diver';
import type { Enemy } from './Enemy';
import { Lunger } from './Lunger';
import { Patroller } from './Patroller';
import { Shielder } from './Shielder';
import { Shooter } from './Shooter';
import { Warden } from './Warden';

type EnemyCtor = new (gs: GameScene, x: number, y: number, def: EnemyDef) => Enemy;

/**
 * Maps `behavior` strings in enemies.json to classes. To add a new AI, create a subclass of
 * Enemy and register it here, then reference its key from enemies.json.
 */
const BEHAVIORS: Record<string, EnemyCtor> = {
  patroller: Patroller,
  shooter: Shooter,
  lunger: Lunger,
  diver: Diver,
  shielder: Shielder,
  warden: Warden,
};

export function createEnemy(gs: GameScene, x: number, y: number, def: EnemyDef): Enemy {
  const Ctor = BEHAVIORS[def.behavior];
  if (!Ctor) throw new Error(`Unknown enemy behavior "${def.behavior}" for enemy "${def.id}"`);
  const enemy = new Ctor(gs, x, y, def);
  enemy.begin();
  return enemy;
}
