import Phaser from 'phaser';
import { DEPTH, FONT, GAME_H, GAME_W } from '../core/depth';
import { InkRect } from '../ui/InkRect';
import { SAFE } from '../core/viewport';
import STORY from '../data/story.json';

/**
 * The cutscene overlay: letterbox bars, fades, the caption line, the dialogue box with a portrait
 * and the Skip control. It is its own scene so the same UI sits over a level (GameScene) or over the
 * stand-alone stage (CutsceneScene). The Director talks to it through these methods.
 */
const BAR = 22;
/** Hold a skip button this long (ms) to skip. */
export const SKIP_HOLD_MS = 500;

interface Speaker {
  name: string;
  portrait: number;
  color: string;
}

export class CutsceneUI extends Phaser.Scene {
  private top!: Phaser.GameObjects.Rectangle;
  private bottom!: Phaser.GameObjects.Rectangle;
  private fadeRect!: Phaser.GameObjects.Rectangle;
  private caption!: Phaser.GameObjects.Text;
  private box!: Phaser.GameObjects.Container;
  private face!: Phaser.GameObjects.Image;
  private frame!: InkRect;
  private nameText!: Phaser.GameObjects.Text;
  private body!: Phaser.GameObjects.Text;
  private more!: Phaser.GameObjects.Text;
  private skipG!: Phaser.GameObjects.Graphics;
  private skipLabel!: Phaser.GameObjects.Text;
  private skipHint!: Phaser.GameObjects.Text;
  private skipTouch = false;
  private holdMs = 0;
  private onSkip: (() => void) | null = null;
  private typing?: Phaser.Time.TimerEvent;
  private full = '';
  private shown = 0;
  private resolve: (() => void) | null = null;
  private autoAt = 0;
  private keys: Phaser.Input.Keyboard.Key[] = [];
  /** true once create() has run (a scene started with launch() is built a frame later) */
  ready = false;

  constructor() {
    super('CutsceneUI');
  }

  create(): void {
    const d = DEPTH.hud + 30;
    this.top = this.add.rectangle(0, -BAR, GAME_W, BAR, 0x08060c, 1).setOrigin(0).setDepth(d);
    this.bottom = this.add.rectangle(0, GAME_H, GAME_W, BAR, 0x08060c, 1).setOrigin(0).setDepth(d);
    this.fadeRect = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0).setOrigin(0).setDepth(d + 5);
    this.caption = this.add
      .text(GAME_W / 2, GAME_H - BAR / 2, '', { ...FONT, fontSize: '8px', color: '#E8DEC4', align: 'center', wordWrap: { width: GAME_W - 40 } })
      .setOrigin(0.5)
      .setDepth(d + 1)
      .setAlpha(0);

    const bw = GAME_W - 2 * (SAFE.l + 6);
    const bh = 54;
    this.box = this.add.container(GAME_W / 2, GAME_H - BAR - bh / 2 - 4).setDepth(d + 2).setAlpha(0);
    const bg = new InkRect(this, 0, 0, bw, bh, 0x18182a, 0.95, { radius: 6 });
    this.frame = new InkRect(this, -bw / 2 + 28, 0, 44, 44, 0x26243a, 1, { radius: 5 });
    this.face = this.add.image(-bw / 2 + 28, 0, 'portraits', 0).setScale(0.9);
    this.nameText = this.add.text(-bw / 2 + 56, -bh / 2 + 5, '', { ...FONT, color: '#C8A0FF' });
    this.body = this.add.text(-bw / 2 + 56, -bh / 2 + 16, '', { ...FONT, color: '#E8DEC4', wordWrap: { width: bw - 68 }, lineSpacing: 2 });
    this.more = this.add.text(bw / 2 - 8, bh / 2 - 5, 'v', { ...FONT, color: '#FF8A3C' }).setOrigin(1, 1);
    this.tweens.add({ targets: this.more, alpha: 0.2, duration: 300, yoyo: true, repeat: -1 });
    this.box.add([bg, this.frame, this.face, this.nameText, this.body, this.more]);

    // the Skip control: hold SKIP (touch / mouse), or hold X / Space / Z / Enter / J
    this.skipG = this.add.graphics().setDepth(d + 3);
    this.skipLabel = this.add
      .text(GAME_W - SAFE.r - 34, 10, 'SKIP', { ...FONT, fontSize: '9px', color: '#FFF6DC' })
      .setOrigin(0.5)
      .setDepth(d + 4);
    // a quiet hint under the button: what a tap does and what a hold does
    this.skipHint = this.add
      .text(GAME_W - SAFE.r - 34, 27, 'hold to skip', { ...FONT, fontSize: '6px', color: '#C9BFA4' })
      .setOrigin(0.5)
      .setDepth(d + 4)
      .setAlpha(0.85);
    const zone = this.add.zone(GAME_W - SAFE.r - 34, 10, 64, 26).setInteractive().setDepth(d + 5);
    zone.on('pointerdown', () => (this.skipTouch = true));
    zone.on('pointerup', () => (this.skipTouch = false));
    zone.on('pointerout', () => (this.skipTouch = false));
    const kb = this.input.keyboard;
    this.keys = kb ? ['X', 'J', 'SPACE', 'Z', 'ENTER'].map((k) => kb.addKey(k, false, false)) : [];
    // a tap anywhere else (or a quick key press) moves the conversation on
    this.input.on('pointerdown', (_p: Phaser.Input.Pointer, over: unknown[]) => {
      if (!over.includes(zone)) this.advance();
    });
    kb?.on('keydown', (e: KeyboardEvent) => {
      if (['Space', 'Enter', 'KeyX', 'KeyZ', 'KeyJ'].includes(e.code)) this.advance();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.ready = false;
      kb?.removeAllListeners('keydown');
      for (const k of this.keys) kb?.removeKey(k, true);
    });
    this.ready = true;
    this.events.emit('ready');
  }

  /** The Director sets this: called once when the player holds Skip long enough. */
  setSkipHandler(fn: (() => void) | null): void {
    this.onSkip = fn;
    this.holdMs = 0;
  }

  override update(_t: number, delta: number): void {
    const held = this.skipTouch || this.keys.some((k) => k.isDown);
    this.holdMs = held ? this.holdMs + delta : Math.max(0, this.holdMs - delta * 2);
    const p = Math.min(1, this.holdMs / SKIP_HOLD_MS);
    const g = this.skipG;
    g.clear();
    const cx = GAME_W - SAFE.r - 34;
    const w = 64;
    g.fillStyle(0x120e14, 0.95).fillRoundedRect(cx - w / 2 - 1.5, 10 - 12 - 1.5, w + 3, 27, 6);
    g.fillStyle(0x18182a, 0.92).fillRoundedRect(cx - w / 2, 10 - 12, w, 24, 5);
    if (p > 0) g.fillStyle(0xf2c440, 0.9).fillRoundedRect(cx - w / 2 + 1, 10 - 11, (w - 2) * p, 22, 4);
    g.lineStyle(1.2, 0xf2c440, 0.95).strokeRoundedRect(cx - w / 2 + 0.8, 10 - 11.2, w - 1.6, 22.4, 4.2);
    this.skipLabel.setColor(p > 0.4 ? '#18182a' : '#FFF6DC');
    this.skipHint.setText(p > 0 ? 'keep holding' : 'hold to skip');
    if (p >= 1 && this.onSkip) {
      const fn = this.onSkip;
      this.onSkip = null;
      fn();
    }
    // lines advance by themselves after a reading time
    if (this.resolve && this.shown >= this.full.length && this.autoAt > 0 && this.time.now >= this.autoAt) this.advance(true);
  }

  // ------------------------------------------------------------------ bars, fade, caption

  bars(on: boolean, ms = 500): void {
    this.tweens.add({ targets: this.top, y: on ? 0 : -BAR, duration: ms, ease: 'Sine.inOut' });
    this.tweens.add({ targets: this.bottom, y: on ? GAME_H - BAR : GAME_H, duration: ms, ease: 'Sine.inOut' });
  }

  fade(to: 'black' | 'clear', ms: number, color = 0x000000): void {
    this.fadeRect.setFillStyle(color, this.fadeRect.alpha);
    this.tweens.add({ targets: this.fadeRect, alpha: to === 'black' ? 1 : 0, duration: ms });
  }

  /** A line of narration on the lower bar. */
  say(text: string, ms: number): void {
    this.caption.setText(text);
    this.tweens.killTweensOf(this.caption);
    this.tweens.add({ targets: this.caption, alpha: 1, duration: 260, hold: Math.max(0, ms - 520), yoyo: true });
  }

  // ------------------------------------------------------------------ dialogue

  /** Shows one line with a portrait; resolves when it is read (auto after a reading time, or a tap). */
  line(who: string, text: string): Promise<void> {
    const speakers = STORY.speakers as Record<string, Speaker>;
    const sp = speakers[who] ?? speakers.sefa!;
    this.nameText.setText(sp.name).setColor(sp.color);
    const hasFace = sp.portrait >= 0;
    this.face.setVisible(hasFace);
    this.frame.setVisible(hasFace);
    if (hasFace) this.face.setFrame(sp.portrait);
    const left = hasFace ? 56 : 12;
    const bw = GAME_W - 2 * (SAFE.l + 6);
    this.nameText.setX(-bw / 2 + left);
    this.body.setX(-bw / 2 + left).setWordWrapWidth(bw - left - 12);
    this.full = text;
    this.shown = 0;
    this.body.setText('');
    this.more.setVisible(false);
    this.autoAt = 0;
    this.tweens.add({ targets: this.box, alpha: 1, duration: 160 });
    this.typing?.remove();
    this.typing = this.time.addEvent({
      delay: 16,
      repeat: text.length - 1,
      callback: () => {
        this.shown++;
        this.body.setText(this.full.slice(0, this.shown));
        if (this.shown >= this.full.length) this.lineDone();
      },
    });
    return new Promise((res) => (this.resolve = res));
  }

  private lineDone(): void {
    this.more.setVisible(true);
    // reading time: about 45 ms a character, at least 1.1 s (a tap or key moves on at once)
    this.autoAt = this.time.now + Math.max(1100, this.full.length * 45);
  }

  /** Tap / key: finish the line, or go to the next. */
  private advance(auto = false): void {
    if (!this.resolve) return;
    if (this.shown < this.full.length && !auto) {
      this.shown = this.full.length;
      this.body.setText(this.full);
      this.typing?.remove();
      this.lineDone();
      this.autoAt = this.time.now + 250;
      return;
    }
    const r = this.resolve;
    this.resolve = null;
    r();
  }

  hideLine(): void {
    this.typing?.remove();
    this.resolve = null;
    this.tweens.add({ targets: this.box, alpha: 0, duration: 160 });
  }

  /** Back to a clean state (a cutscene ended or was skipped). */
  clear(): void {
    this.typing?.remove();
    this.resolve = null;
    this.onSkip = null;
    this.tweens.killTweensOf([this.top, this.bottom, this.fadeRect, this.caption, this.box]);
    this.box.setAlpha(0);
    this.caption.setAlpha(0);
  }
}
