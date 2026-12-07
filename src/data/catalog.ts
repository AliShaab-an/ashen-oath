/**
 * Typed views of the balance data (src/data/*.json). Everything the player can own: armors,
 * weapon versions, abilities, companions, plus the economy and ad settings.
 * Effects are applied in Player / GameScene through the helpers in src/core/Loadout.ts.
 */
import abilitiesJson from './abilities.json';
import adsJson from './ads.json';
import armorsJson from './armors.json';
import companionsJson from './companions.json';
import economyJson from './economy.json';
import { WEAPONS, WEAPON_ORDER } from './index';

export interface Cost {
  gold?: number;
  shards?: number;
}

export type Ramp = [hi: string, base: string, shade: string];

/** Rakan's colour ramps that armors repaint (scripts/art/rakan_knight.py): the red cloak and plume,
 * the blue shield, the gold trim. */
export const RAKAN_RAMPS: Record<'cloak' | 'scarf' | 'leather', Ramp> = {
  cloak: ['#C64524', '#8E251D', '#571C27'],
  scarf: ['#0098DC', '#0069AA', '#00396D'],
  leather: ['#FFC825', '#FFA214', '#ED7614'],
};

// ------------------------------------------------------------------ armors

export type ArmorStat = 'health' | 'speed' | 'armor' | 'ash' | 'ability' | 'gold' | 'dash';

export interface ArmorDef {
  id: string;
  name: string;
  desc: string;
  stat: ArmorStat;
  /** Bonus at level 1, and added per level after that. */
  base: number;
  perLevel: number;
  cost: Cost;
  /** Price of level 2, 3, 4, 5. */
  upgrade: Cost[];
  cloak?: Ramp;
  scarf?: Ramp;
  leather?: Ramp;
}

export const ARMOR_RULES = armorsJson._rules as { maxLevel: number; healthPerLevel: number };
export const ARMORS: ArmorDef[] = Object.entries(armorsJson)
  .filter(([k]) => !k.startsWith('_'))
  .map(([id, v]) => ({ id, ...(v as Omit<ArmorDef, 'id'>) }));
export const ARMOR_BY_ID: Record<string, ArmorDef> = Object.fromEntries(ARMORS.map((a) => [a.id, a]));

export const STAT_LABEL: Record<ArmorStat, (v: number) => string> = {
  health: (v) => `+${v} max health`,
  speed: (v) => `+${v}% run and dash speed`,
  armor: (v) => `${v}% less damage taken`,
  ash: (v) => `+${v}% Ash meter gain`,
  ability: (v) => `+${v}% ability damage`,
  gold: (v) => `+${v}% gold`,
  dash: (v) => `+${v}% faster dash recharge`,
};

// ------------------------------------------------------------------ weapon versions

export type VariantEffect = 'none' | 'burn' | 'swift' | 'quake' | 'obsidian' | 'blast' | 'storm';

export interface VersionDef {
  id: string;
  weapon: string;
  name: string;
  desc: string;
  effect: VariantEffect;
  /** Tint for the weapon icon and projectiles. */
  tint: number;
  cost: Cost;
}

export const VERSIONS: VersionDef[] = WEAPON_ORDER.flatMap((w) =>
  (WEAPONS[w]?.versions ?? []).map((v) => ({ ...v, weapon: w, tint: parseInt(v.tint.slice(1), 16) })),
);
export const VERSION_BY_ID: Record<string, VersionDef> = Object.fromEntries(VERSIONS.map((v) => [v.id, v]));

// ------------------------------------------------------------------ abilities

export interface AbilityDef {
  id: string;
  name: string;
  desc: string;
  /** Ash Strike: fired by a full Ash meter instead of a cooldown. */
  usesAsh?: boolean;
  cooldownMs: number;
  damage?: number;
  perLevel?: number;
  radius?: number;
  speed?: number;
  durationMs?: number;
  perLevelMs?: number;
  cost: Cost;
  upgrade: Cost[];
}

export const ABILITY_RULES = abilitiesJson._rules as { slots: number; slot2Cost: Cost; maxLevel: number };
export const ABILITIES: AbilityDef[] = Object.entries(abilitiesJson)
  .filter(([k]) => !k.startsWith('_'))
  .map(([id, v]) => ({ id, ...(v as Omit<AbilityDef, 'id'>) }));
export const ABILITY_BY_ID: Record<string, AbilityDef> = Object.fromEntries(ABILITIES.map((a) => [a.id, a]));

// ------------------------------------------------------------------ companions

export interface CompanionDef {
  id: string;
  name: string;
  desc: string;
  cooldownMs?: number;
  perLevelMs?: number;
  damage?: number;
  perLevel?: number;
  range?: number;
  radius?: number;
  perLevelRadius?: number;
  findChance?: number;
  perLevelChance?: number;
  cost: Cost;
  upgrade: Cost[];
}

export const COMPANION_RULES = companionsJson._rules as { maxLevel: number };
export const COMPANIONS: CompanionDef[] = Object.entries(companionsJson)
  .filter(([k]) => !k.startsWith('_'))
  .map(([id, v]) => ({ id, ...(v as Omit<CompanionDef, 'id'>) }));
export const COMPANION_BY_ID: Record<string, CompanionDef> = Object.fromEntries(COMPANIONS.map((c) => [c.id, c]));

// ------------------------------------------------------------------ economy + ads

export const ECONOMY = economyJson as {
  coinValue: number;
  potGold: [number, number];
  chestGold: [number, number];
  chestGoldPerLevel: number;
  secretChestGold: [number, number];
  secretShards: number;
  bossShards: number;
  bossReplayShards: number;
  clearBonusBase: number;
  clearBonusPerLevel: number;
  firstClearBonus: number;
  perfectBonus: number;
  deathGoldLossPct: number;
  trialRoomShards: number;
  trialStreakBonusEvery: number;
  trialUnlockLevel: number;
  achievementShards: { small: number; big: number };
};

export const ADS = adsJson as {
  offeringGold: number;
  offeringCooldownMs: number;
  interstitialMinGapMs: number;
  interstitialEveryLevels: number;
  riseAgainPerLevel: number;
  doubleRewards: boolean;
  sealedChestGold: [number, number];
  sealedChestShardChance: number;
};

/** "120 gold + 2 shards" (or "free"). */
export function costText(c: Cost): string {
  const parts: string[] = [];
  if (c.gold) parts.push(`${c.gold} gold`);
  if (c.shards) parts.push(`${c.shards} shard${c.shards > 1 ? 's' : ''}`);
  return parts.length ? parts.join(' + ') : 'free';
}
