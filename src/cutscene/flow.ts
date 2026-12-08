import { save } from '../core/Save';

/**
 * Where a "play this level" request goes: the first time World 1 starts, the Prologue plays first
 * (shown once, saved). Menu, level select and the loadout all start levels through this.
 */
export function levelTarget(data: { levelIndex?: number; [k: string]: unknown }): { scene: string; data: object } {
  if (data.levelIndex === 0 && !save.data.cutscenes.includes('prologue')) {
    return { scene: 'Cutscene', data: { id: 'prologue', next: { scene: 'Game', data } } };
  }
  return { scene: 'Game', data };
}
