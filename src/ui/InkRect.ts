import Phaser from 'phaser';

/** Ink outline and HUD colours (docs/ART_STYLE.md sections 3 and 10). */
export const INK = 0x120e14;
export const NIGHT = 0x18182a;
export const BRONZE_RIM = 0xa87830;

export interface InkRectStyle {
  /** ink outline (default on); bars inside a frame turn it off */
  ink?: boolean;
  /** inner bronze rim colour, or null for none (default bronze) */
  rim?: number | null;
  /** corner radius in world px (capped at half the height) */
  radius?: number;
  /** alpha of the outline and rim (default 1) */
  lineAlpha?: number;
}

/**
 * A rounded, inked rectangle with the Rectangle API the HUD uses (width / height setters that can be
 * tweened, setSize, setOrigin, setFillStyle), so flat HUD boxes become inked panels and bars.
 */
export class InkRect extends Phaser.GameObjects.Graphics {
  private bw: number;
  private bh: number;
  private ox = 0.5;
  private oy = 0.5;
  private fillC: number;
  private fillA: number;
  private readonly st: Required<InkRectStyle>;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    fill = NIGHT,
    alpha = 1,
    style: InkRectStyle = {},
  ) {
    super(scene, { x, y });
    this.bw = w;
    this.bh = h;
    this.fillC = fill;
    this.fillA = alpha;
    this.st = { ink: true, rim: BRONZE_RIM, radius: 3, lineAlpha: 1, ...style };
    scene.add.existing(this);
    this.redraw();
  }

  get width(): number {
    return this.bw;
  }
  set width(v: number) {
    if (v === this.bw) return;
    this.bw = v;
    this.redraw();
  }
  get height(): number {
    return this.bh;
  }
  set height(v: number) {
    if (v === this.bh) return;
    this.bh = v;
    this.redraw();
  }
  get displayWidth(): number {
    return this.bw * this.scaleX;
  }
  get displayHeight(): number {
    return this.bh * this.scaleY;
  }

  setSize(w: number, h: number): this {
    this.bw = w;
    this.bh = h;
    this.redraw();
    return this;
  }

  setOrigin(x: number, y = x): this {
    this.ox = x;
    this.oy = y;
    this.redraw();
    return this;
  }

  setFillStyle(color: number, alpha = this.fillA): this {
    this.fillC = color;
    this.fillA = alpha;
    this.redraw();
    return this;
  }

  private redraw(): void {
    if (!this.st) return; // the base constructor may touch width before our fields exist
    this.clear();
    const w = this.bw;
    const h = this.bh;
    if (w <= 0 || h <= 0) return;
    const x = -w * this.ox;
    const y = -h * this.oy;
    const r = Math.min(this.st.radius, h / 2, w / 2);
    const round = (g: this, px: number, py: number, pw: number, ph: number, pr: number): void => {
      if (pr >= 0.5) g.fillRoundedRect(px, py, pw, ph, pr);
      else g.fillRect(px, py, pw, ph);
    };
    if (this.st.ink) {
      // the outline sits outside the box (1.5 world px shows), as on every inked prop
      this.fillStyle(INK, this.st.lineAlpha * Math.max(this.fillA, 0.6));
      round(this, x - 1.5, y - 1.5, w + 3, h + 3, r + 1.5);
    }
    this.fillStyle(this.fillC, this.fillA);
    round(this, x, y, w, h, r);
    if (this.st.rim !== null && w > 3 && h > 3) {
      this.lineStyle(0.6, this.st.rim, 0.9 * this.st.lineAlpha);
      if (r >= 1.5) this.strokeRoundedRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6, r - 0.8);
      else this.strokeRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6);
    }
  }
}
