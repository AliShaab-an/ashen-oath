import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../core/depth';
import { LEVELS } from '../data';
import { ANIMS, BACKGROUND, IMAGES, SHEETS } from '../data/assets';

/** Loads everything in data/assets.ts + the level maps, registers anims, makes the glow texture. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    const bar = this.add.rectangle(GAME_W / 2 - 60, GAME_H / 2, 0, 3, 0xff6e28).setOrigin(0, 0.5);
    this.add.rectangle(GAME_W / 2, GAME_H / 2, 122, 5).setStrokeStyle(1, 0xb08048);
    this.load.on('progress', (p: number) => (bar.width = 120 * p));
    this.load.on('loaderror', (f: Phaser.Loader.File) => console.error('[assets] failed', f.url));
    this.load.setPath('assets/');
    for (const i of IMAGES) this.load.image(i.key, i.path);
    for (const b of BACKGROUND) this.load.image(b.key, b.path);
    for (const s of SHEETS) this.load.spritesheet(s.key, s.path, { frameWidth: s.fw, frameHeight: s.fh });
    for (const l of LEVELS) this.load.tilemapTiledJSON(l.id, `maps/${l.map}`);
  }

  create(): void {
    for (const a of ANIMS) {
      if (this.anims.exists(a.key)) continue;
      this.anims.create({
        key: a.key,
        frames: this.anims.generateFrameNumbers(a.sheet, { start: 0, end: a.frames - 1 }),
        frameRate: a.fps,
        repeat: a.repeat ?? -1,
      });
    }
    // soft radial glow (additive light for torches and the cursed arm)
    if (!this.textures.exists('glow')) {
      const c = this.textures.createCanvas('glow', 64, 64);
      if (c) {
        const ctx = c.getContext();
        const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(255,255,255,0.9)');
        g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
        c.refresh();
      }
    }
    this.scene.start('Title');
  }
}
