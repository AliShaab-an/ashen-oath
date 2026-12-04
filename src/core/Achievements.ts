import type Phaser from 'phaser';
import achievementsJson from '../data/achievements.json';
import { save } from './Save';
import { sfx } from './Sfx';

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  shards: number;
}

/** Achievements pay Ember Shards once (src/data/achievements.json). */
export const ACHIEVEMENTS: AchievementDef[] = Object.entries(achievementsJson).map(([id, v]) => ({ id, ...v }));

/** Grants an achievement (once): shards + a toast on the scene's HUD. Returns true if new. */
export function achieve(scene: Phaser.Scene, id: string): boolean {
  if (save.data.achievements.includes(id)) return false;
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  if (!def) return false;
  save.data.achievements.push(id);
  save.data.shards += def.shards;
  save.save();
  sfx('secret');
  scene.events.emit('achievement', def);
  return true;
}
