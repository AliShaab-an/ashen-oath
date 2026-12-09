import Phaser from 'phaser';
import { RAKAN } from '../data/assets';
import {
  ABILITY_BY_ID,
  ARMOR_BY_ID,
  ARMOR_RULES,
  COMPANION_BY_ID,
  RAKAN_RAMPS,
  VERSION_BY_ID,
  type AbilityDef,
  type ArmorStat,
  type CompanionDef,
  type VariantEffect,
  type VersionDef,
} from '../data/catalog';
import { WEAPONS } from '../data';
import { T } from '../config/tuning';
import { save } from './Save';

// ------------------------------------------------------------------ armor

/** The outfit that is Rakan's own look (no skin to load). */
export const BASE_ARMOR = 'wanderer';

/** The equipped armor id (it is also Rakan's look). */
export function armor(): string {
  return save.data.armor;
}

export function armorLevel(id = armor()): number {
  return save.data.armors[id] ?? 0;
}

/** Bonus of a stat from the equipped armor (HP for health, percent for the rest). */
export function armorBonus(stat: ArmorStat): number {
  const a = ARMOR_BY_ID[armor()];
  if (!a || a.stat !== stat) return 0;
  return armorValue(a.id, armorLevel(a.id));
}

/** The armor's own bonus at a level. */
export function armorValue(id: string, level: number): number {
  const a = ARMOR_BY_ID[id];
  if (!a || level <= 0) return 0;
  return a.base + a.perLevel * (level - 1);
}

/** Every armor level also adds a little max health. */
export function healthBonus(): number {
  return armorLevel() * ARMOR_RULES.healthPerLevel + armorBonus('health');
}

/** Multiplier for a percent stat: armorMult('gold') = 1.15 for +15%. */
export function armorMult(stat: ArmorStat): number {
  return 1 + armorBonus(stat) / 100;
}

// ------------------------------------------------------------------ shield and parry

/** The World 1 shield: while it is owned, holding PARRY keeps the guard up (a block). Sold at the end of World 1. */
export function hasShield(): boolean {
  return !save.data.shieldSold;
}

/** Without the shield the parry is upgraded: a wider timing window and a longer stun. */
export function parryWindowMs(): number {
  return T.parryWindowMs * (hasShield() ? 1 : 1.6);
}
export function parryStunMult(): number {
  return hasShield() ? 1 : 1.4;
}

// ------------------------------------------------------------------ weapons

/** Equipped forged version of a weapon family. */
export function version(weapon: string): VersionDef {
  return VERSION_BY_ID[save.versionOf(weapon)] ?? VERSION_BY_ID[weapon]!;
}

export function effectOf(weapon: string): VariantEffect {
  return version(weapon).effect;
}

/** Family upgrade multipliers. */
export function weaponDamageMult(weapon: string): number {
  const oath = weapon === 'sayf' && save.data.oathBlessed ? 0.2 : 0; // the Shrine of the Oath (2-8)
  return 1 + oath + save.weaponLevel(weapon, 'damage') * (WEAPONS[weapon]?.upgrades.damage.perLevel ?? 0);
}
export function weaponSpeedMult(weapon: string): number {
  return Math.max(0.5, 1 - save.weaponLevel(weapon, 'speed') * (WEAPONS[weapon]?.upgrades.speed.perLevel ?? 0));
}

// ------------------------------------------------------------------ abilities / companions

export function abilityLevel(id: string): number {
  return save.data.abilities[id] ?? 0;
}

export function slotAbility(slot: 0 | 1): AbilityDef | undefined {
  const id = save.data.slots[slot];
  return id ? ABILITY_BY_ID[id] : undefined;
}

/** Ability damage at its level, with the armor's ability bonus. */
export function abilityDamage(a: AbilityDef): number {
  const lvl = abilityLevel(a.id);
  return ((a.damage ?? 0) + (a.perLevel ?? 0) * (lvl - 1)) * armorMult('ability');
}

export function companion(): { def: CompanionDef; level: number } | null {
  const id = save.data.companion;
  const def = id ? COMPANION_BY_ID[id] : undefined;
  return def ? { def, level: save.data.companions[def.id] ?? 1 } : null;
}

// ------------------------------------------------------------------ look (armor recolours)

/** Rakan texture / anim key for an armor: 'rakan_idle' -> 'rakan_idle@veteran'. */
export function rakanKey(base: string, armorId = armor()): string {
  return armorId === BASE_ARMOR || !ARMOR_BY_ID[armorId] ? base : `${base}@${armorId}`;
}

const hex = (s: string): number => parseInt(s.slice(1), 16);

/**
 * Builds the recoloured Rakan sheets + anims for an armor (once). Armors are palette swaps of the
 * original art, so they cost no download: three cloth ramps are remapped pixel by pixel.
 */
export function ensureSkin(scene: Phaser.Scene, armorId = armor()): void {
  const def = ARMOR_BY_ID[armorId];
  if (!def || armorId === BASE_ARMOR) return;
  const map = new Map<number, number>();
  for (const part of ['cloak', 'scarf', 'leather'] as const) {
    const to = def[part];
    if (!to) continue;
    RAKAN_RAMPS[part].forEach((from, i) => map.set(hex(from), hex(to[i]!)));
  }
  for (const [name, [frames, fps, repeat]] of Object.entries(RAKAN.anims)) {
    const base = `${RAKAN.prefix}_${name}`;
    const key = rakanKey(base, armorId);
    if (!scene.textures.exists(key)) {
      const src = scene.textures.get(base).getSourceImage() as HTMLImageElement;
      const canvas = document.createElement('canvas');
      canvas.width = src.width;
      canvas.height = src.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(src, 0, 0);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        const to = map.get((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
        if (to === undefined) continue;
        d[i] = to >> 16;
        d[i + 1] = (to >> 8) & 255;
        d[i + 2] = to & 255;
      }
      ctx.putImageData(img, 0, 0);
      const tex = scene.textures.addCanvas(key, canvas);
      if (!tex) continue;
      const cols = Math.floor(canvas.width / RAKAN.fw);
      const rows = Math.floor(canvas.height / RAKAN.fh);
      let f = 0;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) tex.add(f++, 0, c * RAKAN.fw, r * RAKAN.fh, RAKAN.fw, RAKAN.fh);
    }
    if (!scene.anims.exists(key)) {
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNumbers(key, { start: 0, end: frames - 1 }),
        frameRate: fps,
        repeat: repeat ?? -1,
      });
    }
  }
}
