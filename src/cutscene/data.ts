import json from '../data/cutscenes.json';
import type { CutsceneDef } from './Director';

/** Every cutscene by id (the `_doc` key is dropped). */
export const CUTSCENES: Record<string, CutsceneDef> = Object.fromEntries(Object.entries(json).filter(([k]) => !k.startsWith('_'))) as unknown as Record<string, CutsceneDef>;

/** Chronicles order. */
export const CUTSCENE_ORDER = ['prologue', 'shield_gift', 'duel', 'archers_leave', 'sword_breaks', 'sandstorm', 'champion_leap', 'shield_sale', 'gate_pull', 'interlude'];
