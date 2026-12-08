import Phaser from 'phaser';
import { queueHdAssets, skinTextures } from '../hd/assets';
import { initServices, services } from '../ads/services';
import { GAME_H, GAME_W } from '../core/depth';
import { save } from '../core/Save';
import { setAudioFlags, unlockAudio } from '../core/Sfx';
import { ALL_LEVELS, TRIAL_ROOMS } from '../data';
import { LEVEL_COUNTS } from './MenuScene';
import { InkRect, NIGHT as INK_NIGHT } from '../ui/InkRect';
import { drawLogo } from '../ui/Logo';
import { ANIMS, BACKGROUNDS, IMAGES, SHEETS } from '../data/assets';

/**
 * Boot: init the portal SDK (CrazyGames v3), load the save (SDK Data module or localStorage),
 * load every asset + map, register anims, wire audio to platform mute and ad playback.
 */
export class BootScene extends Phaser.Scene {
  private ready: Promise<void> = Promise.resolve();

  constructor() {
    super('Boot');
  }

  preload(): void {
    this.ready = initServices().then(() => {
      services.platform.loadingStart();
      save.load();
    });
    this.cameras.main.setBackgroundColor(0x18182a);
    drawLogo(this, GAME_W / 2, GAME_H / 2 - 22, 1);
    // an inked loading bar: night trough, ember fill
    new InkRect(this, GAME_W / 2, GAME_H / 2 + 14, 124, 7, INK_NIGHT, 1, { radius: 3.5 });
    const bar = new InkRect(this, GAME_W / 2 - 60, GAME_H / 2 + 14, 0, 4, 0xff8a3c, 1, { ink: false, rim: null, radius: 2 }).setOrigin(0, 0.5);
    this.load.on('progress', (p: number) => (bar.width = 120 * p));
    this.load.on('loaderror', (f: Phaser.Loader.File) => console.error('[assets] failed', f.url));
    this.load.setPath('assets/');
    for (const i of IMAGES) this.load.image(i.key, i.path);
    for (const set of Object.values(BACKGROUNDS)) for (const b of set) this.load.image(b.key, b.path);
    for (const s of SHEETS) this.load.spritesheet(s.key, s.path, { frameWidth: s.fw, frameHeight: s.fh });
    for (const l of [...ALL_LEVELS, ...TRIAL_ROOMS]) this.load.tilemapTiledJSON(l.id, `maps/${l.map}`);
    queueHdAssets(this.load, save.data.armor);
  }

  create(): void {
    // chest / secret counts per level, for the completion %
    for (const l of ALL_LEVELS) {
      const objs = (this.cache.tilemap.get(l.id)?.data?.layers ?? []).flatMap((ly: { objects?: { type: string }[] }) => ly.objects ?? []);
      LEVEL_COUNTS[l.id] = {
        chests: objs.filter((o: { type: string }) => o.type === 'chest' || o.type === 'star').length,
        secrets: objs.filter((o: { type: string }) => o.type === 'secret').length,
      };
    }
    for (const a of ANIMS) {
      if (this.anims.exists(a.key)) continue;
      this.anims.create({
        key: a.key,
        frames: this.anims.generateFrameNumbers(a.sheet, { start: 0, end: a.frames - 1 }),
        frameRate: a.fps,
        repeat: a.repeat ?? -1,
      });
    }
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
    skinTextures(this.textures); // pixel textures that have HD art now draw it (src/hd)
    // iOS / Safari: resume audio inside the first touch, click or key
    const unlock = (): void => unlockAudio();
    window.addEventListener('touchend', unlock, { passive: true });
    window.addEventListener('pointerup', unlock);
    window.addEventListener('keydown', unlock);

    void this.ready.then(() => {
      const p = services.platform;
      setAudioFlags({ music: save.data.music, sfx: save.data.sfx, platformMuted: p.platformMuted() });
      p.onPlatformMute((m) => setAudioFlags({ platformMuted: m }));
      // Mute only while an ad really plays, and freeze the level under it. Only scenes the ad
      // itself paused are resumed afterwards (a level the player paused stays paused).
      let pausedByAd: Phaser.Scene[] = [];
      p.onAd((playing) => {
        setAudioFlags({ ad: playing });
        if (playing) {
          pausedByAd = this.scene.manager.getScenes(true).filter((s) => s.scene.key === 'Game');
          for (const s of pausedByAd) s.scene.pause();
        } else {
          for (const s of pausedByAd) if (s.scene.isPaused()) s.scene.resume();
          pausedByAd = [];
        }
      });
      this.scene.start('Menu');
    });
  }
}
