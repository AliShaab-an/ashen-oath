import Phaser from 'phaser';
import { services } from '../ads/services';
import { DEPTH, FONT, GAME_H, GAME_W } from '../core/depth';
import { ensureSkin, rakanKey } from '../core/Loadout';
import { save } from '../core/Save';
import { playMusic, setAudioFlags } from '../core/Sfx';
import { ALL_LEVELS, LEVELS, type LevelDef } from '../data';
import { BACKGROUNDS, RAKAN } from '../data/assets';
import { Menu } from '../ui/Menu';
import { wantsTouch } from '../ui/Touch';

/** Draws the shared tomb backdrop used by every menu screen. */
export function menuBackdrop(scene: Phaser.Scene): void {
  for (const l of BACKGROUNDS.underground) {
    scene.add.tileSprite(0, 0, GAME_W, GAME_H, l.key).setOrigin(0).setDepth(DEPTH.bg).setTilePosition(0, 170);
  }
  scene.add
    .particles(0, 0, 'particles', {
      frame: [3, 5, 3],
      x: { min: 0, max: GAME_W },
      y: { min: GAME_H * 0.5, max: GAME_H + 4 },
      lifespan: { min: 2500, max: 5000 },
      speedX: { min: -6, max: 10 },
      speedY: { min: -26, max: -10 },
      alpha: { start: 0.8, end: 0 },
      frequency: 260,
    })
    .setDepth(DEPTH.fx);
}

/**
 * Title / main menu. New players are ONE click from gameplay ("Begin"); returning players
 * "Continue" straight into their next level (CrazyGames Full Launch rule: max 1 click to play).
 */
export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create(): void {
    menuBackdrop(this);
    playMusic('menu');
    this.add
      .text(GAME_W / 2, 36, 'ASHEN OATH', { ...FONT, fontSize: '24px', color: '#FF6E28', stroke: '#0E101C', strokeThickness: 4 })
      .setOrigin(0.5);
    this.add.text(GAME_W / 2, 58, 'Beneath Ur-Saba, the last of the Oathguard wakes.', { ...FONT }).setOrigin(0.5);
    ensureSkin(this);
    this.add.sprite(78, 160, rakanKey('rakan_idle')).setOrigin(RAKAN.pivotX / RAKAN.fw, RAKAN.feetY / RAKAN.fh).play(rakanKey('rakan_idle'));
    // Sefa, the Lantern Keeper, waits at his side with her lantern
    this.add.sprite(112, 158, 'sefa', 0).setOrigin(22 / 40, 47 / 48).setFlipX(true).play('sefa_idle');
    this.add.image(100, 128, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffc060).setAlpha(0.4).setScale(0.9);
    const glow = this.add.image(85, 143, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xff6e28).setAlpha(0.35).setScale(0.6);
    this.tweens.add({ targets: glow, alpha: 0.2, duration: 300, yoyo: true, repeat: -1 });

    const fresh = save.data.unlocked === 0 && !Object.values(save.data.levels).some((l) => l.done);
    const next = Math.min(save.data.unlocked, ALL_LEVELS.length - 1);
    const play = (): void => this.go('Game', { levelIndex: next });
    const build = (): void => {
      new Menu(this, GAME_W / 2 + 40, 92, [
        { label: fresh ? 'Begin' : 'Continue', sub: fresh ? undefined : `${ALL_LEVELS[next]!.num}  ${ALL_LEVELS[next]!.name}`, onPick: play, width: 150 },
        { label: 'Levels', onPick: () => this.go('LevelSelect'), width: 150 },
        { label: 'Loadout', sub: `${save.data.gold} gold  ${save.data.shards} shards`, onPick: () => this.go('Shop'), width: 150 },
        {
          label: `Sound: ${save.data.music ? 'music on' : 'music off'} / ${save.data.sfx ? 'sfx on' : 'sfx off'}`,
          onPick: () => {
            // cycle: all on -> music off -> all off -> all on
            if (save.data.music && save.data.sfx) save.data.music = false;
            else if (!save.data.music && save.data.sfx) save.data.sfx = false;
            else save.data.music = save.data.sfx = true;
            save.save();
            setAudioFlags({ music: save.data.music, sfx: save.data.sfx });
            this.scene.restart();
          },
          width: 150,
        },
      ]);
    };
    build();
    const touch = wantsTouch() || services.platform.isMobile();
    this.add
      .text(GAME_W / 2, GAME_H - 10, touch ? 'Turn your phone sideways. Buttons appear in the level.' : 'arrows move  Space jump  X attack  C dash  V parry  R special  F/G abilities', { ...FONT, color: '#6e6a7a' })
      .setOrigin(0.5);
    const pct = completion();
    if (pct > 0) this.add.text(GAME_W - 8, 8, `World 1: ${pct}%`, { ...FONT, color: '#B08048' }).setOrigin(1, 0);
    services.platform.loadingStop();
  }

  private go(scene: string, data?: object): void {
    this.cameras.main.fadeOut(180, 14, 16, 28);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(scene, data));
  }
}

/** World completion: every level cleared, every chest opened and every secret found. */
export function completion(levels: LevelDef[] = LEVELS): number {
  let got = 0;
  let total = 0;
  for (const l of levels) {
    const p = save.data.levels[l.id];
    const counts = LEVEL_COUNTS[l.id] ?? { chests: 0, secrets: 2 };
    total += 1 + counts.chests + counts.secrets;
    if (p) got += (p.done ? 1 : 0) + Math.min(p.chests.length, counts.chests) + Math.min(p.secrets.length, counts.secrets);
  }
  return total ? Math.floor((got / total) * 100) : 0;
}

/** Chest / secret counts per level, read from the loaded maps at boot (BootScene). */
export const LEVEL_COUNTS: Record<string, { chests: number; secrets: number }> = {};
