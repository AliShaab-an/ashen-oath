import Phaser from 'phaser';
import { services } from '../ads/services';
import { DEPTH, FONT, GAME_H, GAME_W } from '../core/depth';
import { save } from '../core/Save';
import { setAudioFlags } from '../core/Sfx';
import { SAFE } from '../core/viewport';
import { ICON, TouchControls, wantsTouch } from '../ui/Touch';
import { InkRect } from '../ui/InkRect';
import { Menu, panel } from '../ui/Menu';
import type { GameScene, HudState, TalkLine } from './GameScene';
import STORY from '../data/story.json';

const BAR_Y = 5;
const BAR_H = 6;
/** Health bar length: 0.8 px per HP (100 HP = 80 px, grows with upgrades). */
const PX_PER_HP = 0.8;

/** HUD overlay: health bar, dash recharge, ash, weapon, coins, star, boss bar, cards, inscriptions, pause, death choice. */
export class HudScene extends Phaser.Scene {
  private hpFrame!: InkRect;
  private hpChip!: InkRect;
  private hpFill!: InkRect;
  private hpShine!: InkRect;
  private hpText!: Phaser.GameObjects.Text;
  private hpShown = -1;
  private hpLowPulse?: Phaser.Tweens.Tween;
  private dashPie!: Phaser.GameObjects.Graphics;
  private dashX = 0;
  private dashReady = true;
  private coinText!: Phaser.GameObjects.Text;
  private shardText!: Phaser.GameObjects.Text;
  private chestText!: Phaser.GameObjects.Text;
  private secretText!: Phaser.GameObjects.Text;
  private chestIcon!: Phaser.GameObjects.Image;
  private secretIcon!: Phaser.GameObjects.Image;
  /** Left edge of the HUD (clear of the notch / rounded corners). */
  private L = 6;
  private skills!: Phaser.GameObjects.Graphics;
  private skillTexts: Phaser.GameObjects.Text[] = [];
  private ashFill!: Phaser.GameObjects.Image;
  private ashLabel!: Phaser.GameObjects.Text;
  /** Resolve tiers: a soft warm-gold halo from half full, a bright one with READY when full. */
  private ashGlow!: Phaser.GameObjects.Graphics;
  private ashTier = 0;
  private ashPulse?: Phaser.Tweens.Tween;
  private touch?: TouchControls;
  private weaponIcon!: Phaser.GameObjects.Image;
  private weaponText!: Phaser.GameObjects.Text;
  private bossBar!: Phaser.GameObjects.Container;
  private bossFill!: InkRect;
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
    const L = (this.L = SAFE.l + 6);
    const R = GAME_W - SAFE.r - 6;
    const BAR_X = L;
    // health bar: frame, a pale "chip" that drains after the red fill (shows the damage taken), shine, "hp/max"
    // inked like the ash meter: a rounded night frame with a bronze rim, rounded fills inside
    const bar = { ink: false, rim: null, radius: BAR_H / 2 };
    this.hpFrame = new InkRect(this, BAR_X - 2, BAR_Y - 2, 84, BAR_H + 4, 0x18182a, 0.92, { radius: 4 }).setOrigin(0);
    this.hpChip = new InkRect(this, BAR_X, BAR_Y, 80, BAR_H, 0xffe0a0, 1, bar).setOrigin(0);
    this.hpFill = new InkRect(this, BAR_X, BAR_Y, 80, BAR_H, 0xbe281e, 1, bar).setOrigin(0);
    this.hpShine = new InkRect(this, BAR_X + 1, BAR_Y + 0.8, 78, 1.6, 0xff8a50, 0.9, { ...bar, radius: 0.8 }).setOrigin(0);
    this.hpText = this.add.text(0, BAR_Y + BAR_H / 2, '', { ...FONT, color: '#FFFFFF', stroke: '#0E101C', strokeThickness: 2 }).setOrigin(0.5).setVisible(false);
    this.dashPie = this.add.graphics();
    // ash meter: just the bar under the health
    this.add.image(L - 1, 13, 'ash_meter_bg').setOrigin(0);
    this.ashFill = this.add.image(L + 1, 15, 'ash_meter_fill').setOrigin(0);
    this.ashGlow = this.add.graphics();
    this.ashTier = 0;
    this.ashLabel = this.add.text(L + 67, 18, 'READY', { ...FONT, color: '#FFE9A8', stroke: '#0E101C', strokeThickness: 2 }).setOrigin(0, 0.5).setVisible(false);
    // finds: small icons in a row at the top right, left of the pause button
    const e = R - 48;
    const k = e - 34;
    const sh = k - 30;
    const c = sh - 28;
    new InkRect(this, c - 9, 4, R - 20 - (c - 9), 18, 0x18182a, 0.5, { radius: 5, lineAlpha: 0.45 }).setOrigin(0);
    this.add.sprite(c, 13, 'coin', 0).setScale(0.7);
    this.coinText = this.add.text(c + 7, 13, '', FONT).setOrigin(0, 0.5);
    shardIcon(this, sh, 13);
    this.shardText = this.add.text(sh + 7, 13, '', { ...FONT, color: '#FF9EC0' }).setOrigin(0, 0.5);
    this.chestIcon = this.add.image(k, 13, 'ui_icons', ICON.chest).setScale(0.6);
    this.chestText = this.add.text(k + 7, 13, '', FONT).setOrigin(0, 0.5);
    this.secretIcon = this.add.image(e, 13, 'ui_icons', ICON.secret).setScale(0.6);
    this.secretText = this.add.text(e + 7, 13, '', { ...FONT, color: '#FF9EC0' }).setOrigin(0, 0.5);
    // weapon: a small icon (bottom right on desktop; under the ash bar on touch, tap to swap)
    const touchHud = wantsTouch() || services.platform.isMobile();
    this.weaponIcon = this.add.image(touchHud ? L + 7 : R - 8, touchHud ? 30 : GAME_H - 12, 'weapon_icons', 0);
    this.weaponText = this.add.text(0, 0, '', FONT).setVisible(false);
    // special + ability slots: recharge rings next to the weapon (the touch buttons carry their own)
    this.skills = this.add.graphics();
    this.skillTexts = [0, 1, 2].map(() => this.add.text(0, 0, '', FONT).setVisible(false));
    // boss bar
    const bw = 200;
    const bbg = new InkRect(this, 0, 0, bw + 4, 8, 0x18182a, 0.92, { radius: 4 });
    this.bossFill = new InkRect(this, -bw / 2, 0, bw, 4, 0xbe281e, 1, { ink: false, rim: null, radius: 2 }).setOrigin(0, 0.5);
    this.bossName = this.add.text(0, 10, '', { ...FONT, color: '#FF6E28', stroke: '#0E101C', strokeThickness: 3 }).setOrigin(0.5);
    this.bossBar = this.add.container(GAME_W / 2, 52, [bbg, this.bossFill, this.bossName]).setVisible(false);
    // inscription panel
    // touch: the bottom belongs to the thumbs, so inscriptions sit at the top, between the HUD panels
    const touchUi = wantsTouch() || services.platform.isMobile();
    const iw = touchUi ? GAME_W - 2 * (L + 92) : GAME_W - 40;
    const ibg = new InkRect(this, 0, 0, iw, touchUi ? 34 : 22, 0x18182a, 0.88, { radius: 5 });
    this.inscriptionText = this.add
      .text(0, 0, '', { ...FONT, color: '#E8DEC4', align: 'center', wordWrap: { width: iw - 12 } })
      .setOrigin(0.5);
    this.inscription = this.add.container(GAME_W / 2, touchUi ? 26 : GAME_H - 38, [ibg, this.inscriptionText]).setAlpha(0);
    this.toastText = this.add.text(GAME_W / 2, 40, '', { ...FONT, color: '#FF6E28', stroke: '#0E101C', strokeThickness: 3 }).setOrigin(0.5).setAlpha(0);
    // level / weapon title card
    this.cardTitle = this.add.text(0, 0, '', { ...FONT, fontSize: '16px', color: '#FF6E28', stroke: '#0E101C', strokeThickness: 4 }).setOrigin(0.5);
    this.cardSub = this.add.text(0, 16, '', { ...FONT, color: '#E8DEC4', stroke: '#0E101C', strokeThickness: 3 }).setOrigin(0.5);
    this.card = this.add.container(GAME_W / 2, 74, [this.cardTitle, this.cardSub]).setAlpha(0);

    this.add.circle(R - 8, 13, 10, 0x0e101c, 0.55).setStrokeStyle(1, 0xe8dec4, 0.45);
    const pause = this.add
      .image(R - 8, 13, 'ui_icons', ICON.pause)
      .setScale(0.7)
      .setInteractive(new Phaser.Geom.Circle(10, 10, 16), Phaser.Geom.Circle.Contains);
    pause.on('pointerup', () => game.pauseGame(false));

    this.touch = wantsTouch() || services.platform.isMobile() ? new TouchControls(this, game.controls) : undefined;
    // tap the weapon to switch weapons (touch)
    this.weaponIcon.setInteractive(new Phaser.Geom.Rectangle(-6, -6, 110, 28), Phaser.Geom.Rectangle.Contains);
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
    on('talk', (lines: TalkLine[], id: string) => this.showTalk(game, lines, id));
    on('combo', (n: number) => this.showCombo(n));
    on('ladder', (near: boolean) => this.touch?.setLadder(near));
    game.emitHud(true);
  }

  private render(s: HudState): void {
    this.renderHealth(s.health, s.maxHealth);
    this.renderDash(s.dash);
    this.coinText.setText(`${s.gold}`);
    this.shardText.setText(`${s.shards}`);
    // story: chests + secrets; Trial: the room and the wave
    const story = s.chests[1] > 0;
    this.chestIcon.setVisible(story);
    this.secretIcon.setVisible(story);
    if (story) {
      this.chestText.setText(`${s.chests[0]}/${s.chests[1]}`);
      this.secretText.setText(`${s.secrets[0]}/${s.secrets[1]}`);
    } else {
      this.chestText.setText(s.streak !== null ? `room ${s.streak + 1}` : '');
      this.secretText.setText(s.wave !== null ? `wave ${s.wave}` : '');
    }
    this.renderSkills(s);
    const pct = Phaser.Math.Clamp(s.ash / 100, 0, 1);
    this.ashFill.setCrop(0, 0, Math.round(60 * pct), 6);
    const full = pct >= 1;
    this.renderResolveTier(pct >= 1 ? 2 : pct >= 0.5 ? 1 : 0);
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
    this.weaponText.setText('');
    this.weaponSwapIcon = { frame: s.weaponIcon, tint: s.weaponTint };
    if (s.boss) {
      this.bossBar.setVisible(true);
      this.bossName.setText(s.boss.name);
      this.bossFill.width = 200 * (s.boss.hp / s.boss.max);
    } else this.bossBar.setVisible(false);
  }

  /** Special + ability slots: a small recharge pie, the key and the name. */
  private weaponSwapIcon = { frame: 0, tint: 0xffffff };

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
      this.touch?.setSkill(r.action, r.label, r.charge, r.action === 'special' ? this.weaponSwapIcon : undefined);
      if (!r.label || this.touch) {
        t.setText('');
        return;
      }
      const x = GAME_W - SAFE.r - 6 - 22 - i * 13;
      const y = GAME_H - 12;
      g.fillStyle(0x0e101c, 0.9).fillCircle(x, y, 5);
      if (r.charge >= 1) g.fillStyle(0xff6e28, 1).fillCircle(x, y, 4);
      else if (r.charge > 0) g.fillStyle(0x8a5a30, 1).slice(x, y, 4, -Math.PI / 2, -Math.PI / 2 + r.charge * Math.PI * 2, false).fillPath();
      g.lineStyle(1, r.charge >= 1 ? 0xffe0a0 : 0xb08048, 1).strokeCircle(x, y, 5);
    });
    if (s.veil) g.lineStyle(1, 0xffe0a0, 0.8).strokeCircle(GAME_W - SAFE.r - 6 - 8, GAME_H - 12, 8);
  }

  /**
   * A conversation: portrait, name, text typed out letter by letter. Tap / click anywhere, or press
   * Space / X / Enter: finish the line, then the next one. The touch buttons step aside meanwhile.
   */
  private showTalk(game: GameScene, lines: TalkLine[], id: string): void {
    const speakers = STORY.speakers as Record<string, { name: string; portrait: number; color: string }>;
    const L = SAFE.l + 6;
    const bw = GAME_W - 2 * L;
    const bh = 60;
    const box = this.add.container(GAME_W / 2, GAME_H - bh / 2 - 6).setDepth(DEPTH.hud + 6);
    const dim = this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x0e101c, 0.35).setDepth(DEPTH.hud + 5);
    const bg = new InkRect(this, 0, 0, bw, bh, 0x18182a, 0.95, { radius: 6 });
    const frame = new InkRect(this, -bw / 2 + 30, 0, 50, 50, 0x26243a, 1, { radius: 5 });
    const face = this.add.image(-bw / 2 + 30, 0, 'portraits', 0);
    const name = this.add.text(-bw / 2 + 60, -bh / 2 + 6, '', { ...FONT, color: '#C8A0FF' });
    const body = this.add.text(-bw / 2 + 60, -bh / 2 + 18, '', { ...FONT, color: '#E8DEC4', wordWrap: { width: bw - 72 }, lineSpacing: 2 });
    const more = this.add.text(bw / 2 - 8, bh / 2 - 6, 'v', { ...FONT, color: '#FF6E28' }).setOrigin(1, 1);
    this.tweens.add({ targets: more, alpha: 0.2, duration: 300, yoyo: true, repeat: -1 });
    box.add([bg, frame, face, name, body, more]);
    box.setAlpha(0);
    this.tweens.add({ targets: box, alpha: 1, duration: 160 });
    this.touch?.setEnabled(false);

    let i = -1;
    let shown = 0;
    let full = '';
    let timer: Phaser.Time.TimerEvent | undefined;
    const next = (): void => {
      if (shown < full.length) {
        // first tap: show the whole line at once
        shown = full.length;
        body.setText(full);
        timer?.remove();
        more.setVisible(true);
        return;
      }
      i++;
      if (i >= lines.length) {
        close();
        return;
      }
      const [who, text] = lines[i]!;
      const sp = speakers[who] ?? speakers.sefa!;
      // a voice with no portrait (the mentor, a soldier, Azhar's whisper): no face, and the text moves left
      const hasFace = sp.portrait >= 0;
      face.setVisible(hasFace);
      frame.setVisible(hasFace);
      const tx = hasFace ? -bw / 2 + 60 : -bw / 2 + 14;
      name.setX(tx);
      body.setX(tx).setWordWrapWidth(bw - (hasFace ? 72 : 28));
      if (hasFace) face.setFrame(sp.portrait);
      name.setText(sp.name).setColor(sp.color);
      full = text;
      shown = 0;
      body.setText('');
      more.setVisible(false);
      timer?.remove();
      timer = this.time.addEvent({
        delay: 22,
        repeat: full.length - 1,
        callback: () => {
          shown++;
          body.setText(full.slice(0, shown));
          if (shown >= full.length) more.setVisible(true);
        },
      });
    };
    const keys = ['SPACE', 'X', 'Z', 'ENTER', 'J'];
    const onKey = (e: KeyboardEvent): void => {
      if (keys.includes(e.code.replace('Key', '').replace('Space', 'SPACE').replace('Enter', 'ENTER'))) next();
    };
    const onTap = (): void => next();
    // ignore the press that may still be held from walking in
    this.time.delayedCall(250, () => {
      this.input.on('pointerdown', onTap);
      this.input.keyboard?.on('keydown', onKey);
    });
    const close = (): void => {
      timer?.remove();
      this.input.off('pointerdown', onTap);
      this.input.keyboard?.off('keydown', onKey);
      this.tweens.add({ targets: [box, dim], alpha: 0, duration: 160, onComplete: () => (box.destroy(), dim.destroy()) });
      this.touch?.setEnabled(true);
      game.endTalk(id);
    };
    next();
  }

  private comboText?: Phaser.GameObjects.Text;

  /** "7 HITS": pops on the right under the pause button, fades when the chain breaks. */
  private showCombo(n: number): void {
    if (!this.comboText || !this.comboText.active) {
      this.comboText = this.add
        .text(GAME_W - SAFE.r - 10, 34, '', { ...FONT, fontSize: '12px', color: '#FFC060', stroke: '#0E101C', strokeThickness: 3 })
        .setOrigin(1, 0.5)
        .setDepth(DEPTH.hud + 3);
    }
    const t = this.comboText;
    this.tweens.killTweensOf(t);
    t.setText(`${n} HITS`).setAlpha(1).setScale(1.35).setColor(n >= 20 ? '#FF6EA8' : n >= 10 ? '#FF6E28' : '#FFC060');
    this.tweens.add({ targets: t, scale: 1, duration: 140, ease: 'Back.out' });
    this.tweens.add({ targets: t, alpha: 0, delay: 1400, duration: 300 });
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
    this.hpText.setX(this.L + w / 2).setText(`${Math.ceil(hp)}/${Math.round(max)}`);
    this.dashX = this.L + w + 10;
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

  /** Resolve is warm white and gold (never ember red: that is the enemy's colour). Shape and a word, not just colour. */
  private renderResolveTier(tier: number): void {
    if (tier === this.ashTier) return;
    this.ashTier = tier;
    const g = this.ashGlow;
    g.clear();
    if (tier > 0) {
      const a = tier === 2 ? 0.9 : 0.4;
      g.lineStyle(tier === 2 ? 2 : 1.4, 0xffe9a8, a).strokeRoundedRect(this.L - 2, 12, 66, 12, 4);
    }
    this.ashLabel.setVisible(tier === 2);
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
          sub: game.trial ? 'watch an ad: keep the run going' : 'watch an ad: keep your gold, full Resolve',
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
