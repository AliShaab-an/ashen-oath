import Phaser from 'phaser';
import { DEPTH, FONT } from '../core/depth';
import { sfx, unlockAudio } from '../core/Sfx';
import { BRONZE_RIM, InkRect } from './InkRect';

export interface ButtonSpec {
  label: string;
  onPick: () => void;
  enabled?: boolean;
  /** Small secondary line (price, "watch ad", ...). */
  sub?: string;
  /** Ember accent for rewarded-ad buttons. */
  accent?: boolean;
  width?: number;
  /** Called when the button gains focus (hover / keyboard). */
  onFocus?: () => void;
  /** Text colour of the label (default bone). */
  color?: string;
}

export interface Button {
  bg: InkRect;
  text: Phaser.GameObjects.Text;
  sub?: Phaser.GameObjects.Text;
  spec: ButtonSpec;
}

/**
 * Pixel buttons with mouse/touch + keyboard (arrows/WASD to move focus, Enter/Space/Z/X to pick).
 * Buttons are laid out vertically (default) or horizontally.
 */
export class Menu {
  readonly buttons: Button[] = [];
  private focus = 0;
  private keyHandler: (e: KeyboardEvent) => void;
  private alive = true;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
    specs: ButtonSpec[],
    opts: { horizontal?: boolean; columns?: number; gap?: number; depth?: number; keyboard?: boolean } = {},
  ) {
    const gap = opts.gap ?? 4;
    const depth = opts.depth ?? DEPTH.hud + 2;
    const cols = opts.columns ?? (opts.horizontal ? specs.length : 1);
    const colW = Math.max(...specs.map((sp) => sp.width ?? 120)) + gap;
    const rowH = Math.max(...specs.map((sp) => (sp.sub ? 24 : 16))) + gap;
    specs.forEach((spec, i) => {
      const w = spec.width ?? 120;
      const h = spec.sub ? 24 : 16;
      const col = i % cols;
      const row = Math.floor(i / cols);
      const n = Math.min(cols, specs.length);
      const cx = x + col * colW - ((n - 1) * colW) / 2;
      const cy = y + row * rowH;
      const bg = new InkRect(scene, cx, cy, w, h, 0x18182a, 0.94, { radius: 3, rim: spec.accent ? 0xff8a3c : BRONZE_RIM })
        .setDepth(depth)
        .setInteractive(new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h), Phaser.Geom.Rectangle.Contains);
      bg.input!.cursor = 'pointer';
      const text = scene.add
        .text(cx, spec.sub ? cy - 4 : cy, spec.label, { ...FONT, color: spec.color ?? (spec.accent ? '#FF6E28' : '#E8DEC4') })
        .setOrigin(0.5)
        .setDepth(depth + 1);
      const sub = spec.sub
        ? scene.add.text(cx, cy + 6, spec.sub, { ...FONT, color: '#B08048' }).setOrigin(0.5).setDepth(depth + 1)
        : undefined;
      const b: Button = { bg, text, sub, spec };
      bg.on('pointerover', () => {
        if (this.focus !== i) sfx('hover');
        this.setFocus(i);
      });
      bg.on('pointerup', () => this.pick(i));
      this.buttons.push(b);
    });
    this.keyHandler = (e: KeyboardEvent): void => {
      if (!this.alive || opts.keyboard === false || !this.scene.sys.isActive()) return;
      const k = e.key.toLowerCase();
      if (['arrowleft', 'a'].includes(k)) this.move(cols > 1 ? -1 : -1);
      else if (['arrowright', 'd'].includes(k)) this.move(1);
      else if (['arrowup', 'w'].includes(k)) this.move(-cols);
      else if (['arrowdown', 's'].includes(k)) this.move(cols);
      else if (['enter', ' ', 'z', 'x', 'j'].includes(k)) this.pick(this.focus);
    };
    window.addEventListener('keydown', this.keyHandler);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
    const first = this.buttons.findIndex((b) => b.spec.enabled !== false);
    this.setFocus(first < 0 ? 0 : first);
  }

  private move(d: number): void {
    const n = this.buttons.length;
    const step = Math.sign(d);
    for (let i = 1; i <= n; i++) {
      const j = (this.focus + d + step * (i - 1) + n * 8) % n;
      if (this.buttons[j]!.spec.enabled !== false) {
        this.setFocus(j);
        sfx('click');
        return;
      }
    }
  }

  setFocus(i: number): void {
    this.focus = i;
    this.buttons[i]?.spec.onFocus?.();
    this.buttons.forEach((b, j) => {
      const on = j === i;
      const enabled = b.spec.enabled !== false;
      b.bg.setFillStyle(on && enabled ? 0x4a2c1a : 0x18182a, 0.94);
      b.text.setAlpha(enabled ? 1 : 0.4);
      b.sub?.setAlpha(enabled ? 1 : 0.4);
    });
  }

  private pick(i: number): void {
    const b = this.buttons[i];
    if (!b || b.spec.enabled === false || !this.alive) return;
    unlockAudio();
    sfx('click');
    b.spec.onPick();
  }

  destroy(): void {
    if (!this.alive) return;
    this.alive = false;
    window.removeEventListener('keydown', this.keyHandler);
    for (const b of this.buttons) {
      b.bg.destroy();
      b.text.destroy();
      b.sub?.destroy();
    }
  }
}

/** Dim panel behind a menu. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, depth = DEPTH.hud + 1): InkRect {
  return new InkRect(scene, x, y, w, h, 0x18182a, 0.9, { radius: 6 }).setDepth(depth);
}
