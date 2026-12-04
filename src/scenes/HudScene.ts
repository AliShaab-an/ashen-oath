import Phaser from 'phaser';
import { services } from '../ads/services';
import { DEPTH, FONT, GAME_H, GAME_W } from '../core/depth';
import { save } from '../core/Save';
import { setAudioFlags } from '../core/Sfx';
import { TouchControls, wantsTouch } from '../ui/Touch';
import { Menu, panel } from '../ui/Menu';
import type { GameScene, HudState } from './GameScene';

const BAR_X = 6;
const BAR_Y = 6;
const BAR_H = 7;
/** Health bar length: 0.8 px per HP (100 HP = 80 px, grows with upgrades). */
const PX_PER_HP = 0.8;

/** HUD overlay: health bar, dash recharge, ash, weapon, coins, star, boss bar, cards, inscriptions, pause, death choice. */
export class HudScene extends Phaser.Scene {
  private hpFrame!: Phaser.GameObjects.Rectangle;
  private hpChip!: Phaser.GameObjects.Rectangle;
  private hpFill!: Phaser.GameObjects.Rectangle;
  private hpShine!: Phaser.GameObjects.Rectangle;
  private hpText!: Phaser.GameObjects.Text;
  private hpShown = -1;
  private hpLowPulse?: Phaser.Tweens.Tween;
  private dashPie!: Phaser.GameObjects.Graphics;
  private dashX = 0;
  private dashReady = true;
  private coinText!: Phaser.GameObjects.Text;
  private shardText!: Phaser.GameObjects.Text;
  private findText!: Phaser.GameObjects.Text;
  private skills!: Phaser.GameObjects.Graphics;
  private skillTexts: Phaser.GameObjects.Text[] = [];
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
    this.overlay = [];
    this.menu = undefined;
    this.ashPulse = undefined;
    this.hpLowPulse = undefined;
    this.hpShown = -1;
    this.dashReady = true;
    // health bar: frame, a pale "chip" that drains after the red fill (shows the damage taken), shine
    this.hpFrame = this.add.rectangle(BAR_X - 2, BAR_Y - 2, 84, BAR_H + 4, 0x0e101c, 0.9).setOrigin(0).setStrokeStyle(1, 0xb08048);
    this.hpChip = this.add.rectangle(BAR_X, BAR_Y, 80, BAR_H, 0xffe0a0).setOrigin(0);
    this.hpFill = this.add.rectangle(BAR_X, BAR_Y, 80, BAR_H, 0xbe281e).setOrigin(0);
    this.hpShine = this.add.rectangle(BAR_X, BAR_Y, 80, 2, 0xff6e28).setOrigin(0);
    this.hpText = this.add.text(0, BAR_Y + BAR_H / 2, '', { ...FONT, color: '#E8DEC4' }).setOrigin(0, 0.5);
    this.dashPie = this.add.graphics();
    // ash meter
    this.add.image(5, 22, 'ash_meter_bg').setOrigin(0);
    this.ashFill = this.add.image(7, 24, 'ash_meter_fill').setOrigin(0);
    this.ashLabel = this.add.text(73, 27, 'ASH', { ...FONT, color: '#FF6E28' }).setOrigin(0, 0.5);
    // weapon
    this.weaponIcon = this.add.image(13, 44, 'weapon_icons', 0);
    this.weaponText = this.add.text(24, 44, '', { ...FONT, color: '#E8DEC4' }).setOrigin(0, 0.5);
    // gold + shards (top right), chests / secrets found (under them)
    this.add.sprite(GAME_W - 96, 11, 'coin', 0);
    this.coinText = this.add.text(GAME_W - 87, 11, '', FONT).setOrigin(0, 0.5);
    shardIcon(this, GAME_W - 42, 11);
    this.shardText = this.add.text(GAME_W - 35, 11, '', { ...FONT, color: '#FF9EC0' }).setOrigin(0, 0.5);
    this.findText = this.add.text(GAME_W - 8, 25, '', { ...FONT, color: '#B08048' }).setOrigin(1, 0.5);
    // special + ability slots (keyboard players; touch shows them on the buttons)
    this.skills = this.add.graphics();
    this.skillTexts = [0, 1, 2].map((i) => this.add.text(20, 58 + i * 11, '', { ...FONT, color: '#E8DEC4' }).setOrigin(0, 0.5));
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
    // tap the weapon to switch weapons (touch)
    this.weaponIcon.setInteractive(new Phaser.Geom.Rectangle(-10, -10, 90, 20), Phaser.Geom.Rectangle.Contains);
    this.weaponIcon.on('pointerdown', () => game.controls.setTouch('swap', true));
    this.weaponIcon.on('pointerup', () => game.controls.setTouch('swap', false));
    this.weaponIcon.on('pointerout', () => game.controls.setTouch('swap', false));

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
    on('achievement', (a: { name: string; shards: number }) => this.showAchievement(a));
    game.emitHud(true);
  }

  private render(s: HudState): void {
    this.renderHealth(s.health, s.maxHealth);
    this.renderDash(s.dash);
    this.coinText.setText(`${s.gold}`);
    this.shardText.setText(`${s.shards}`);
    const finds: string[] = [];
    if (s.streak !== null) finds.push(`room ${s.streak + 1}`);
    if (s.wave !== null) finds.push(`wave ${s.wave}`);
    if (s.chests[1]) finds.push(`chests ${s.chests[0]}/${s.chests[1]}`);
    if (s.secrets[1]) finds.push(`secrets ${s.secrets[0]}/${s.secrets[1]}`);
    this.findText.setText(finds.join('   '));
    this.renderSkills(s);
    const pct = Phaser.Math.Clamp(s.ash / 100, 0, 1);
    this.ashFill.setCrop(0, 0, Math.round(60 * pct), 6);
    const full = pct >= 1;
    this.ashLabel.setText(full ? 'ASH  READY' : 'ASH');
    this.touch?.setCharge('parry', s.parry);
    if (full && !this.ashPulse) {
      this.ashPulse = this.tweens.add({ targets: [this.ashFill, this.ashLabel], alpha: 0.45, duration: 260, yoyo: true, repeat: -1 });
    } else if (!full && this.ashPulse) {
      this.ashPulse.stop();
      this.ashPulse = undefined;
      this.ashFill.setAlpha(1);
      this.ashLabel.setAlpha(1);
    }
    this.weaponIcon.setFrame(s.weaponIcon).setTint(s.weaponTint);
    this.weaponText.setText(`${s.weaponName}${s.ammo !== null ? `  ${s.ammo}/${s.maxAmmo}` : ''}${s.canSwap ? (this.touch ? '   (tap to switch)' : '   [Q] switch') : ''}`);
    if (s.boss) {
      this.bossBar.setVisible(true);
      this.bossName.setText(s.boss.name);
      this.bossFill.width = 200 * (s.boss.hp / s.boss.max);
    } else this.bossBar.setVisible(false);
  }

  /** Special + ability slots: a small recharge pie, the key and the name. */
  private renderSkills(s: HudState): void {
    const rows: { key: string; label: string; charge: number; action: 'special' | 'ability1' | 'ability2' }[] = [
      { key: 'R', label: s.specialName, charge: s.special, action: 'special' },
      { key: 'F', label: s.slots[0]?.label ?? '', charge: s.slots[0]?.charge ?? 0, action: 'ability1' },
      { key: 'G', label: s.slots[1]?.label ?? '', charge: s.slots[1]?.charge ?? 0, action: 'ability2' },
    ];
    const g = this.skills;
    g.clear();
    rows.forEach((r, i) => {
      const t = this.skillTexts[i]!;
      this.touch?.setSkill(r.action, r.label, r.charge);
      if (!r.label || this.touch) {
        t.setText('');
        return;
      }
      const x = 12;
      const y = 58 + i * 11;
      g.fillStyle(0x0e101c, 0.9).fillCircle(x, y, 5);
      if (r.charge >= 1) g.fillStyle(0xff6e28, 1).fillCircle(x, y, 4);
      else if (r.charge > 0) g.fillStyle(0x8a5a30, 1).slice(x, y, 4, -Math.PI / 2, -Math.PI / 2 + r.charge * Math.PI * 2, false).fillPath();
      g.lineStyle(1, r.charge >= 1 ? 0xffe0a0 : 0xb08048, 1).strokeCircle(x, y, 5);
      t.setText(`[${r.key}] ${r.label}`).setColor(r.charge >= 1 ? '#E8DEC4' : '#6e6a7a');
    });
    if (s.veil) g.lineStyle(1, 0xffe0a0, 0.8).strokeRect(2, 52, 4, 32);
  }

  private showAchievement(a: { name: string; shards: number }): void {
    const box = this.add.container(GAME_W / 2, -20).setDepth(DEPTH.hud + 5);
    const bg = this.add.rectangle(0, 0, 200, 24, 0x0e101c, 0.92).setStrokeStyle(1, 0xff9ec0);
    const t1 = this.add.text(0, -5, `ACHIEVEMENT  ${a.name}`, { ...FONT, color: '#FFC060' }).setOrigin(0.5);
    const t2 = this.add.text(0, 6, `+${a.shards} Ember Shard${a.shards > 1 ? 's' : ''}`, { ...FONT, color: '#FF9EC0' }).setOrigin(0.5);
    box.add([bg, t1, t2]);
    this.tweens.add({ targets: box, y: 52, duration: 300, ease: 'Back.out', hold: 2200, yoyo: true, onComplete: () => box.destroy() });
  }

  private renderHealth(hp: number, max: number): void {
    const w = Math.round(max * PX_PER_HP);
    this.hpFrame.width = w + 4;
    this.hpFrame.setSize(w + 4, BAR_H + 4);
    const fw = Math.max(0, Math.round(hp * PX_PER_HP));
    this.hpFill.width = fw;
    this.hpShine.width = fw;
    this.hpText.setX(BAR_X + w + 6).setText(`${Math.ceil(hp)}`);
    this.dashX = BAR_X + w + 6 + this.hpText.width + 9;
    if (this.hpShown < 0 || hp > this.hpShown) {
      // healing (or first draw): the chip follows at once
      this.tweens.killTweensOf(this.hpChip);
      this.hpChip.width = fw;
    } else if (hp < this.hpShown) {
      // damage: the chip waits, then drains down to the new value
      this.tweens.killTweensOf(this.hpChip);
      this.tweens.add({ targets: this.hpChip, width: fw, delay: 350, duration: 400, ease: 'Cubic.in' });
      this.hpFill.setFillStyle(0xffffff);
      this.time.delayedCall(70, () => this.hpFill.setFillStyle(0xbe281e));
    }
    this.hpShown = hp;
    const low = hp > 0 && hp <= max * 0.3;
    if (low && !this.hpLowPulse) {
      this.hpLowPulse = this.tweens.add({ targets: [this.hpFill, this.hpShine], alpha: 0.4, duration: 300, yoyo: true, repeat: -1 });
    } else if (!low && this.hpLowPulse) {
      this.hpLowPulse.stop();
      this.hpLowPulse = undefined;
      this.hpFill.setAlpha(1);
      this.hpShine.setAlpha(1);
    }
  }

  /** Dash recharge: a small pie next to the health bar; flashes when it is ready again. */
  private renderDash(charge: number): void {
    const g = this.dashPie;
    const x = this.dashX;
    const y = BAR_Y + BAR_H / 2;
    const r = 5;
    g.clear();
    g.fillStyle(0x0e101c, 0.9).fillCircle(x, y, r + 1);
    const ready = charge >= 1;
    if (ready) g.fillStyle(0xff6e28, 1).fillCircle(x, y, r);
    else if (charge > 0) {
      g.fillStyle(0x8a5a30, 1).slice(x, y, r, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2, false).fillPath();
    }
    g.lineStyle(1, ready ? 0xffe0a0 : 0xb08048, 1).strokeCircle(x, y, r + 1);
    // two little chevrons: ">>" = dash
    g.lineStyle(1, ready ? 0x0e101c : 0xe8dec4, ready ? 1 : 0.6);
    g.lineBetween(x - 2.5, y - 2, x - 0.5, y);
    g.lineBetween(x - 0.5, y, x - 2.5, y + 2);
    g.lineBetween(x + 0.5, y - 2, x + 2.5, y);
    g.lineBetween(x + 2.5, y, x + 0.5, y + 2);
    if (ready && !this.dashReady) {
      const ring = this.add.circle(x, y, r + 1).setStrokeStyle(1, 0xffe0a0);
      this.tweens.add({ targets: ring, scale: 2.2, alpha: 0, duration: 260, onComplete: () => ring.destroy() });
    }
    this.dashReady = ready;
    this.touch?.setCharge('dash', charge);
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
          label: game.trial ? 'End the run' : 'Return to the stele',
          sub: game.trial ? undefined : game.goldLoss() > 0 ? `lose ${game.goldLoss()} gold` : undefined,
          onPick: () => {
            this.clearOverlay();
            game.returnToStele();
          },
          width: 150,
        },
        {
          label: 'Rise Again',
          sub: game.trial ? 'watch an ad: keep the run going' : 'watch an ad: keep your gold, full Ash',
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

/** A small pink ember shard (diamond). */
export function shardIcon(scene: Phaser.Scene, x: number, y: number, depth = 0): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setDepth(depth);
  g.fillStyle(0x0e101c, 1).fillPoints([new Phaser.Geom.Point(x, y - 5), new Phaser.Geom.Point(x + 4, y), new Phaser.Geom.Point(x, y + 5), new Phaser.Geom.Point(x - 4, y)], true);
  g.fillStyle(0xff6ea8, 1).fillPoints([new Phaser.Geom.Point(x, y - 4), new Phaser.Geom.Point(x + 3, y), new Phaser.Geom.Point(x, y + 4), new Phaser.Geom.Point(x - 3, y)], true);
  g.fillStyle(0xffd0e0, 1).fillRect(x - 1, y - 2, 1, 2);
  return g;
}
