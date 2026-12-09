import json from './difficulty.json';
import type { EnemyDef, EnemyKind } from './index';
import { readableWindup } from '../combat/rules';

export interface WorldTuning {
  hp: number;
  damage: number;
  telegraph: number;
  recover: number;
  speed: number;
  elite: number;
  eliteMax: number;
}

const WORLDS = json.worlds as Record<string, WorldTuning>;
export const ELITE = json.elite;

export type Archetype = 'veteran' | 'duelist';
export interface ArchetypeTuning {
  hp: number;
  damage: number;
  speed: number;
  telegraph: number;
  recover: number;
  coins: number;
  armor: number;
  extra: boolean;
}
export const ARCHETYPES = json.archetypes as Record<Archetype, ArchetypeTuning>;

/** Which elite a foe becomes: the heavy infantry are Armored Veterans, everyone else a Duelist. */
export function eliteArchetype(kind: EnemyKind): Archetype {
  return kind === 'shield' || kind === 'spear' || kind === 'brute' ? 'veteran' : 'duelist';
}

/** The world number of a level num ("2-3" -> 2; trial rooms count as world 1). */
export function worldOf(num: string): number {
  const n = parseInt(num, 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export function tuning(world: number): WorldTuning {
  return WORLDS[String(Math.min(7, Math.max(1, world)))]!;
}

/** Foes that can be elites: the soldiers and beasts, not bosses, swarms, turrets or bats. */
const ELIGIBLE: EnemyKind[] = ['husk', 'archer', 'shield', 'raider', 'spear', 'wallarcher', 'brute', 'hound', 'crossbow', 'pourer'];
export function canBeElite(kind: EnemyKind): boolean {
  return ELIGIBLE.includes(kind);
}

/** A foe's stats for a world (and as an elite): the base data scaled by the world's tuning. */
export function applyDifficulty(def: EnemyDef, world: number, elite: boolean): EnemyDef {
  const w = tuning(world);
  const e = elite ? ARCHETYPES[eliteArchetype(def.kind)] : { hp: 1, damage: 1, speed: 1, telegraph: 1, recover: 1, coins: 0, armor: 1 };
  const boss = def.kind === 'boss' || def.kind === 'gatekeeper' || def.kind === 'champion' || def.kind === 'duelist';
  // bosses have their own tuning (their fights are designed by hand): only their damage grows a little
  if (boss) return { ...def, damage: Math.round(def.damage * (1 + (w.damage - 1) * 0.5)) };
  return {
    ...def,
    hp: Math.max(1, Math.round(def.hp * w.hp * e.hp)),
    damage: Math.max(1, Math.round(def.damage * w.damage * e.damage)),
    chaseSpeed: def.chaseSpeed * w.speed * e.speed,
    // a warning never gets shorter than the readable minimum (combat/rules.ts): it stays fair
    windupMs: readableWindup(def.windupMs, w.telegraph * e.telegraph),
    recoverMs: Math.round(def.recoverMs * w.recover * e.recover),
    coins: def.coins + (elite ? e.coins : 0),
  };
}
