import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, TEXT_STYLE } from '../config/constants';
import { LEVELS, mapKey } from '../data';
import { ANIMS, BACKGROUND_LAYERS, IMAGES, SHEETS } from '../data/assets';
import { generateTextures } from '../systems/textures';

/**
 * Loads everything declared in data/assets.ts (plus the Tiled maps from levels.json), registers
 * animations, then generates textures for anything that still has no art.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  preload(): void {
    const barW = 160;
    const x = (GAME_WIDTH - barW) / 2;
    const y = GAME_HEIGHT / 2;
    this.add.text(GAME_WIDTH / 2, y - 16, 'Loading...', TEXT_STYLE).setOrigin(0.5);
    this.add.rectangle(x, y, barW, 6, COLORS.panel).setOrigin(0, 0.5);
    const fill = this.add.rectangle(x, y, 0, 6, COLORS.gold).setOrigin(0, 0.5);
    this.load.on('progress', (p: number) => (fill.width = barW * p));
    this.load.on('loaderror', (f: Phaser.Loader.File) =>
      console.error('[assets] failed to load', f.url),
    );

    this.load.setPath('assets/');
    for (const i of IMAGES) this.load.image(i.key, i.path);
    for (const b of BACKGROUND_LAYERS) this.load.image(b.key, b.path);
    for (const s of SHEETS) {
      this.load.spritesheet(s.key, s.path, {
        frameWidth: s.frameWidth,
        frameHeight: s.frameHeight,
      });
    }
    for (const file of new Set(LEVELS.map((l) => l.map))) {
      this.load.tilemapTiledJSON(mapKey(file), `maps/${file}`);
    }
  }

  create(): void {
    for (const a of ANIMS) {
      if (this.anims.exists(a.key)) continue;
      this.anims.create({
        key: a.key,
        frames: this.anims.generateFrameNumbers(a.sheet, { start: a.start, end: a.end }),
        frameRate: a.fps,
        repeat: a.repeat ?? -1,
      });
    }
    generateTextures(this);
    this.scene.start('MainMenu');
  }
}
