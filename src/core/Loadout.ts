import Phaser from 'phaser';
import { RAKAN } from '../data/assets';
import { RAKAN_RAMPS, SKIN_BY_ID, VARIANT_BY_ID, type VariantDef, type VariantEffect } from '../data/shop';
import { save } from './Save';

/** The equipped skin id. */
export function skin(): string {
  return save.data.skin;
}

export function hasSkin(id: string): boolean {
  return save.data.skin === id;
}

/** Equipped variant of a weapon. */
export function variant(weapon: string): VariantDef {
  return VARIANT_BY_ID[save.variantOf(weapon)] ?? VARIANT_BY_ID[weapon]!;
}

export function effectOf(weapon: string): VariantEffect {
  return variant(weapon).effect;
}

/** Rakan texture / anim key for a skin: 'rakan_idle' -> 'rakan_idle@ember'. */
export function rakanKey(base: string, skinId = skin()): string {
  return skinId === 'oathguard' || !SKIN_BY_ID[skinId] ? base : `${base}@${skinId}`;
}

const hex = (s: string): number => parseInt(s.slice(1), 16);

/**
 * Builds the recoloured Rakan sheets + anims for a skin (once). Skins are palette swaps of the
 * original art, so they cost no download: three cloth ramps are remapped pixel by pixel.
 */
export function ensureSkin(scene: Phaser.Scene, skinId = skin()): void {
  const def = SKIN_BY_ID[skinId];
  if (!def || skinId === 'oathguard') return;
  const map = new Map<number, number>();
  for (const part of ['cloak', 'scarf', 'leather'] as const) {
    const to = def[part];
    if (!to) continue;
    RAKAN_RAMPS[part].forEach((from, i) => map.set(hex(from), hex(to[i]!)));
  }
  for (const [name, [frames, fps, repeat]] of Object.entries(RAKAN.anims)) {
    const base = `${RAKAN.prefix}_${name}`;
    const key = rakanKey(base, skinId);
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
