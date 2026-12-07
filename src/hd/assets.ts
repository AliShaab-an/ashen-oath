import Phaser from 'phaser';
import PARTS from './parts.json';
import SHEETS from './sheets.json';
import ARMORS from './armors.json';
import { Reskin, type SheetInfo } from './reskin';
import type { PartInfo } from './rig';

/**
 * The HD art (docs/ART_STYLE.md): vector SVGs from scripts/art/hd_chars.py + hd_world.py, rasterised
 * by the browser at load. Character parts are `hd_<part>`, sheets `hd2_<key>`.
 */
export const HD_PARTS = PARTS as Record<string, PartInfo>;
export const HD_SHEETS = SHEETS as unknown as Record<string, SheetInfo & Record<string, unknown>>;
/** Rakan's armors: which parts each recolours (`hd_<part>@<armor>` from hd/armor/<armor>/<part>.svg) */
export const HD_ARMORS = ARMORS as Record<string, string[]>;
const DIR = 'hd/'; // under the loader path assets/

/** Soft textures (light shafts, the darkness mask) are drawn smoothly at 4x. */
const SOFT = ['ray', 'lightmask'];

/** Queue an armor's recoloured Rakan parts (missing ones only). Returns whether any were queued. */
export function queueHdSkin(load: Phaser.Loader.LoaderPlugin, armor: string): boolean {
  let any = false;
  for (const name of HD_ARMORS[armor] ?? []) {
    const key = `hd_${name}@${armor}`;
    const p = HD_PARTS[name];
    if (!p || load.textureManager.exists(key)) continue;
    // a scene's own loader has no 'assets/' path (only BootScene sets it)
    const base = load.path ? '' : 'assets/';
    load.svg(key, `${base}${DIR}armor/${armor}/${name}.svg`, { width: p.w, height: p.h });
    any = true;
  }
  return any;
}

/** Load an armor's parts now (shop, level start); rigs draw the base colours until they arrive. */
export function loadHdSkin(scene: Phaser.Scene, armor: string): void {
  if (!queueHdSkin(scene.load, armor)) return;
  scene.load.once(Phaser.Loader.Events.COMPLETE, () => skinTextures(scene.textures));
  if (!scene.load.isLoading()) scene.load.start();
}

/** Queue every HD texture on a loader (BootScene.preload); `armor` = the equipped armor. */
export function queueHdAssets(load: Phaser.Loader.LoaderPlugin, armor?: string): void {
  if (armor) queueHdSkin(load, armor);
  for (const [name, p] of Object.entries(HD_PARTS))
    load.svg(`hd_${name}`, `${DIR}${name}.svg`, { width: p.w, height: p.h });
  for (const name of ['bg_far', 'bg_near', 'bg_desert_far', 'bg_desert_near', 'bg_valley_far', 'bg_valley_near', 'bg_valley_in_far', 'bg_valley_in_near'])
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
  for (const [key, info] of Object.entries(HD_SHEETS)) {
    if (key.startsWith('__')) continue;
    if (info.hdOnly && !textures.exists(key) && textures.exists(`hd2_${key}`))
      makeFrames(textures, key, info);
    r.sheet(key, `hd2_${key}`, info);
  }
}

/**
 * HD-only sheets (art that never had a pixel version, like the desert decor): an empty texture
 * with the sheet's frames at world size, so game code uses it like any sheet and the re-skin draws it.
 */
function makeFrames(textures: Phaser.Textures.TextureManager, key: string, info: SheetInfo): void {
  const rows = Math.ceil(info.n / info.cols);
  const tex = textures.createCanvas(key, info.fw * info.cols, info.fh * rows);
  if (!tex) return;
  for (let i = 0; i < info.n; i++)
    tex.add(i, 0, (i % info.cols) * info.fw, Math.floor(i / info.cols) * info.fh, info.fw, info.fh);
}
