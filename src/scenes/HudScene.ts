import Phaser from 'phaser';
import { services } from '../ads/services';
import { DEPTH, FONT, GAME_H, GAME_W } from '../core/depth';
import { save } from '../core/Save';
import { setAudioFlags } from '../core/Sfx';
import { TouchControls, wantsTouch } from '../ui/Touch';
import { Menu, panel } from '../ui/Menu';
import type { GameScene, HudState } from './GameScene';

/** HUD overlay: health, ash, weapon, coins, star, boss bar, cards, inscriptions, pause, death choice. */
export class HudScene extends Phaser.Scene {
  private hearts: Phaser.GameObjects.Image[] = [];
  private coinText!: Phaser.GameObjects.Text;
  private star!: Phaser.GameObjects.Image;
  private ashFill!: Phaser.GameObjects.Image;
  private ashLabel!: Phaser.GameObjects.Text;
  private ashPulse?: Phaser.Tweens.Tween;
  private touch?: TouchControls;
  private weaponIcon!: Phaser.GameObjects.Image;
  private weaponText!: Phaser.GameObjects.Text;
  private bossBar!: Phaser.GameObjects.Container;
  private bossFill!: Phaser.GameObjects.Rectangle;
  private bossName!: Phaser.GameObjects.Text;
  private inscription!: Phaser.GameObjects.Container;
  private inscriptionText!: Phaser.GameObjects.Text;
  private toastText!: Phaser.GameObjects.Text;
  private card!: Phaser.GameObjects.Container;
  private cardTitle!: Phaser.GameObjects.Text;
  private cardSub!: Phaser.GameObjects.Text;
  private overlay: Phaser.GameObjects.GameObject[] = [];
  private menu?: Menu;

  constructor() {
    super('Hud');
  }

  create(): void {
    const game = this.scene.get('Game') as GameScene;
    this.hearts = [];
    this.overlay = [];
    this.menu = undefined;
    this.ashPulse = undefined;
    for (let i = 0; i < 8; i++) this.hearts.push(this.add.image(11 + i * 14, 11, 'icon_health').setVisible(false));
    // ash meter
    this.add.image(5, 22, 'ash_meter_bg').setOrigin(0);
    this.ashFill = this.add.image(7, 24, 'ash_meter_fill').setOrigin(0);
    this.ashLabel = this.add.text(73, 27, 'ASH', { ...FONT, color: '#FF6E28' }).setOrigin(0, 0.5);
    // weapon
    this.weaponIcon = this.add.image(13, 44, 'weapon_icons', 0);
    this.weaponText = this.add.text(24, 44, '', { ...FONT, color: '#E8DEC4' }).setOrigin(0, 0.5);
    // coins + star
    this.add.sprite(GAME_W - 86, 11, 'coin', 0);
    this.coinText = this.add.text(GAME_W - 76, 11, '', FONT).setOrigin(0, 0.5);
    this.star = this.add.image(GAME_W - 12, 26, 'icon_star').setTint(0x333344).setAlpha(0.6);
    // boss bar
    const bw = 200;
    const bbg = this.add.rectangle(0, 0, bw + 4, 8, 0x0e101c, 0.9).setStrokeStyle(1, 0xb08048);
    this.bossFill = this.add.rectangle(-bw / 2, 0, bw, 4, 0xbe281e).setOrigin(0, 0.5);
    this.bossName = this.add.text(0, -10, '', { ...FONT, color: '#FF6E28', stroke: '#0E101C', strokeThickness: 3 }).setOrigin(0.5);
    this.bossBar = this.add.container(GAME_W / 2, GAME_H - 14, [bbg, this.bossFill, this.bossName]).setVisible(false);
    // inscription panel
    const ibg = this.add.rectangle(0, 0, GAME_W - 40, 22, 0x0e101c, 0.85).setStrokeStyle(1, 0xb08048);
    this.inscriptionText = this.add
      .text(0, 0, '', { ...FONT, color: '#E8DEC4', align: 'center', wordWrap: { width: GAME_W - 56 } })
      .setOrigin(0.5);
    this.inscription = this.add.container(GAME_W / 2, GAME_H - 38, [ibg, this.inscriptionText]).setAlpha(0);
    this.toastText = this.add.text(GAME_W / 2, 40, '', { ...FONT, color: '#FF6E28', stroke: '#0E101C', strokeThickness: 3 }).setOrigin(0.5).setAlpha(0);
    // level / weapon title card
    this.cardTitle = this.add.text(0, 0, '', { ...FONT, fontSize: '16px', color: '#FF6E28', stroke: '#0E101C', strokeThickness: 4 }).setOrigin(0.5);
    this.cardSub = this.add.text(0, 16, '', { ...FONT, color: '#E8DEC4', stroke: '#0E101C', strokeThickness: 3 }).setOrigin(0.5);
    this.card = this.add.container(GAME_W / 2, 74, [this.cardTitle, this.cardSub]).setAlpha(0);

    const pause = this.add
      .text(GAME_W / 2, 10, 'II', { ...FONT, fontSize: '10px', color: '#B08048' })
      .setOrigin(0.5)
      .setPadding(10, 3, 10, 3)
      .setInteractive({ useHandCursor: true });
    pause.on('pointerup', () => game.pauseGame(false));

    this.touch = wantsTouch() || services.platform.isMobile() ? new TouchControls(this, game.controls) : undefined;

    const on = <A extends unknown[]>(ev: string, fn: (...a: A) => void): void => {
      game.events.on(ev, fn);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => game.events.off(ev, fn));
    };
    on('hud', (s: HudState) => this.render(s));
    on('inscription', (t: string | null) => this.showInscription(t));
    on('toast', (t: string) => this.toast(t));
    on('card', (title: string, sub: string) => this.showCard(title, sub));
    on('paused', (p: boolean, fromBlur: boolean) => (p ? this.showPause(game, fromBlur) : this.clearOverlay()));
    on('death-choice', () => this.showDeathChoice(game));
    game.emitHud(true);
  }

  private render(s: HudState): void {
    this.hearts.forEach((h, i) => {
      h.setVisible(i < s.maxHealth);
      if (i < s.health) h.clearTint().setAlpha(1);
      else h.setTint(0x222233).setAlpha(0.6);
    });
    this.coinText.setText(s.wave !== null ? `wave ${s.wave}  (${s.gold})` : `${s.coins}/${s.totalCoins}  (${s.gold})`);
    if (s.star) this.star.clearTint().setAlpha(1);
    const pct = Phaser.Math.Clamp(s.ash / 100, 0, 1);
    this.ashFill.setCrop(0, 0, Math.round(60 * pct), 6);
    const full = pct >= 1;
    this.ashLabel.setText(full ? (this.touch ? 'ASH  READY' : 'ASH  [F]') : 'ASH');
    this.touch?.setAshReady(full);
    if (full && !this.ashPulse) {
      this.ashPulse = this.tweens.add({ targets: [this.ashFill, this.ashLabel], alpha: 0.45, duration: 260, yoyo: true, repeat: -1 });
    } else if (!full && this.ashPulse) {
      this.ashPulse.stop();
      this.ashPulse = undefined;
      this.ashFill.setAlpha(1);
      this.ashLabel.setAlpha(1);
    }
    this.weaponIcon.setFrame(s.weaponIcon).setTint(s.weaponTint);
    this.weaponText.setText(`${s.weaponName}${s.ammo !== null ? `  ${s.ammo}/${s.maxAmmo}` : ''}${s.canSwap && !this.touch ? '   [Q] swap' : ''}`);
    if (s.boss) {
      this.bossBar.setVisible(true);
      this.bossName.setText(s.boss.name);
      this.bossFill.width = 200 * (s.boss.hp / s.boss.max);
    } else this.bossBar.setVisible(false);
  }

  private showInscription(t: string | null): void {
    this.tweens.killTweensOf(this.inscription);
    if (t) this.inscriptionText.setText(t);
    this.tweens.add({ targets: this.inscription, alpha: t ? 1 : 0, duration: t ? 220 : 300 });
  }

  private toast(t: string): void {
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setText(t).setAlpha(1);
    this.tweens.add({ targets: this.toastText, alpha: 0, delay: 1500, duration: 500 });
  }

  private showCard(title: string, sub: string): void {
    this.tweens.killTweensOf(this.card);
    this.cardTitle.setText(title);
    this.cardSub.setText(sub);
    this.card.setAlpha(0);
    this.tweens.add({ targets: this.card, alpha: 1, duration: 300, hold: 2200, yoyo: true });
  }

  private clearOverlay(): void {
    this.menu?.destroy();
    this.menu = undefined;
    for (const o of this.overlay) o.destroy();
    this.overlay = [];
  }

  private title(text: string, y: number): void {
    this.overlay.push(
      this.add.text(GAME_W / 2, y, text, { ...FONT, fontSize: '14px', color: '#FF6E28' }).setOrigin(0.5).setDepth(DEPTH.hud + 2),
    );
  }

  private showPause(game: GameScene, fromBlur: boolean): void {
    this.clearOverlay();
    this.overlay.push(this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x0e101c, 0.7).setDepth(DEPTH.hud));
    this.overlay.push(panel(this, GAME_W / 2, GAME_H / 2 + 4, 160, 132));
    this.title('PAUSED', GAME_H / 2 - 50);
    const resume = (): void => {
      this.clearOverlay();
      game.resumeGame(fromBlur);
    };
    const build = (): void => {
      this.menu?.destroy();
      this.menu = new Menu(this, GAME_W / 2, GAME_H / 2 - 28, [
        { label: 'Resume', onPick: resume },
        { label: `Music: ${save.data.music ? 'on' : 'off'}`, onPick: () => toggle('music') },
        { label: `Sound: ${save.data.sfx ? 'on' : 'off'}`, onPick: () => toggle('sfx') },
        { label: 'Leave level', onPick: () => game.quitToMap() },
      ]);
    };
    const toggle = (k: 'music' | 'sfx'): void => {
      save.data[k] = !save.data[k];
      save.save();
      setAudioFlags({ music: save.data.music, sfx: save.data.sfx });
      build();
    };
    build();
    this.time.delayedCall(80, () => {
      const k = this.input.keyboard;
      const onKey = (): void => {
        k?.off('keydown-P', onKey);
        k?.off('keydown-ESC', onKey);
        if (this.menu) resume();
      };
      k?.once('keydown-P', onKey);
      k?.once('keydown-ESC', onKey);
    });
  }

  private showDeathChoice(game: GameScene): void {
    this.clearOverlay();
    this.overlay.push(this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x0e101c, 0.55).setDepth(DEPTH.hud));
    this.title('YOU FELL', GAME_H / 2 - 40);
    this.menu = new Menu(
      this,
      GAME_W / 2,
      GAME_H / 2 - 10,
      [
        {
          label: game.trial ? 'End the trial' : 'Return to the stele',
          onPick: () => {
            this.clearOverlay();
            game.returnToStele();
          },
          width: 150,
        },
        {
          label: 'Rise Again',
          sub: 'watch an ad: revive here, full health',
          accent: true,
          width: 190,
          onPick: () => {
            this.clearOverlay();
            void game.riseAgain();
          },
        },
      ],
      { gap: 6 },
    );
  }
}
