import Phaser from 'phaser';
import PARTS from './parts.json';
import SHEETS from './sheets.json';
import { Reskin, type SheetInfo } from './reskin';
import type { PartInfo } from './rig';

/**
 * The HD art (docs/ART_STYLE.md): vector SVGs from scripts/art/hd_chars.py + hd_world.py, rasterised
 * by the browser at load. Character parts are `hd_<part>`, sheets `hd2_<key>`.
 */
export const HD_PARTS = PARTS as Record<string, PartInfo>;
export const HD_SHEETS = SHEETS as unknown as Record<string, SheetInfo & Record<string, unknown>>;
const DIR = 'hd/'; // under the loader path assets/

/** Soft textures (light shafts, the darkness mask) are drawn smoothly at 4x. */
const SOFT = ['ray', 'lightmask'];

/** Queue every HD texture on a loader (BootScene.preload). */
export function queueHdAssets(load: Phaser.Loader.LoaderPlugin): void {
  for (const [name, p] of Object.entries(HD_PARTS))
    load.svg(`hd_${name}`, `${DIR}${name}.svg`, { width: p.w, height: p.h });
  for (const name of ['bg_far', 'bg_near'])
    load.svg(`hd_${name}`, `${DIR}${name}.svg`, { width: 1536, height: 864 });
  for (const [key, info] of Object.entries(HD_SHEETS))
    load.svg(`hd2_${key}`, `${DIR}${info.file}.svg`, { width: info.w, height: info.h });
}

/** The one global re-skin: pixel textures keep their frames but draw from the HD sheets. */
export const reskin = { all: null as Reskin | null };

/**
 * Smooth filtering for the HD textures and re-point every pixel texture that has an HD sheet.
 * Safe to call again: textures generated later (chests, traps, silhouettes) are picked up, frames
 * already swapped are skipped.
 */
export function skinTextures(textures: Phaser.Textures.TextureManager): void {
  for (const key of textures.getTextureKeys()) {
    if (key.startsWith('hd_') || key.startsWith('hd2_') || SOFT.includes(key))
      textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
  const r = (reskin.all ??= new Reskin(textures));
  for (const [key, info] of Object.entries(HD_SHEETS))
    if (!key.startsWith('__')) r.sheet(key, `hd2_${key}`, info);
}
