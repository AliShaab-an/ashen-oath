import Phaser from 'phaser';
import { T, TUNING_PANEL, type TuningKey } from '../config/tuning';
import { DEPTH } from './depth';

interface Boxed {
  arcade: Phaser.Physics.Arcade.Body;
  activeHitbox(): Phaser.Geom.Rectangle | null;
}

/**
 * ` (backquote) toggles: physics bodies (green = hurtboxes), active attack hitboxes (red) and a
 * slider panel bound to config/tuning.ts so game feel can be tuned live.
 */
export class Debug {
  on = false;
  private g: Phaser.GameObjects.Graphics;
  private panel: HTMLDivElement | null = null;

  constructor(private readonly scene: Phaser.Scene & { player: { godMode: boolean } }) {
    this.g = scene.add.graphics().setDepth(DEPTH.hud - 1);
  }

  toggle(): void {
    this.on = !this.on;
    this.g.clear();
    if (this.on) this.openPanel();
    else this.closePanel();
  }

  draw(player: Boxed, enemies: Boxed[]): void {
    if (!this.on) return;
    const g = this.g;
    g.clear();
    const box = (r: { x: number; y: number; width: number; height: number }, c: number, a = 1): void => {
      g.lineStyle(1, c, a).strokeRect(Math.round(r.x) + 0.5, Math.round(r.y) + 0.5, r.width - 1, r.height - 1);
    };
    for (const e of [player, ...enemies]) {
      if (!e.arcade.enable) continue;
      box(e.arcade, 0x4be37a, 0.9);
      const hb = e.activeHitbox();
      if (hb) {
        g.fillStyle(0xff3030, 0.35).fillRect(hb.x, hb.y, hb.width, hb.height);
        box(hb, 0xff3030);
      }
    }
  }

  private openPanel(): void {
    const root = document.createElement('div');
    root.style.cssText =
      'position:fixed;top:8px;right:8px;z-index:10;max-height:90vh;overflow:auto;background:rgba(14,16,28,.92);' +
      'color:#E8DEC4;font:11px monospace;padding:8px 10px;border:1px solid #B08048;border-radius:4px;width:250px';
    root.innerHTML = '<b style="color:#FF6E28">TUNING (live)</b> <span style="opacity:.6">` to close</span><br>';
    for (const [key, min, max, step] of TUNING_PANEL) root.appendChild(this.slider(key, min, max, step));
    root.appendChild(this.check('damageNumbers', 'damage numbers', () => T.damageNumbers, (v) => (T.damageNumbers = v)));
    root.appendChild(
      this.check('god', 'god mode', () => this.scene.player.godMode, (v) => (this.scene.player.godMode = v)),
    );
    const copy = document.createElement('button');
    copy.textContent = 'copy values as JSON';
    copy.style.cssText = 'margin-top:6px;width:100%';
    copy.onclick = () => void navigator.clipboard?.writeText(JSON.stringify(T, null, 2));
    root.appendChild(copy);
    // keep keyboard input for the game when the panel has focus
    root.addEventListener('keydown', (e) => e.stopPropagation());
    document.body.appendChild(root);
    this.panel = root;
  }

  private slider(key: TuningKey, min: number, max: number, step: number): HTMLElement {
    const row = document.createElement('label');
    row.style.cssText = 'display:block;margin:3px 0';
    const val = document.createElement('span');
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(T[key]);
    input.style.cssText = 'width:100%';
    const show = (): string => (val.textContent = ` ${String(T[key])}`);
    show();
    input.oninput = () => {
      (T as Record<string, number | boolean>)[key] = Number(input.value);
      show();
    };
    row.append(key, val, input);
    return row;
  }

  private check(id: string, label: string, get: () => boolean, set: (v: boolean) => void): HTMLElement {
    const row = document.createElement('label');
    row.style.cssText = 'display:block;margin:3px 0';
    const c = document.createElement('input');
    c.type = 'checkbox';
    c.id = `dbg-${id}`;
    c.checked = get();
    c.onchange = () => set(c.checked);
    row.append(c, ` ${label}`);
    return row;
  }

  private closePanel(): void {
    this.panel?.remove();
    this.panel = null;
  }

  destroy(): void {
    this.closePanel();
  }
}
