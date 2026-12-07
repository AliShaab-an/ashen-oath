import Phaser from 'phaser';

/**
 * HD style test, round 2: re-skins pixel textures without touching the objects that use them.
 *
 * Every frame of a pixel texture keeps its size (cutWidth/cutHeight, so sprites, origins, physics
 * and animations are unchanged) but is pointed at a cell of an HD sheet with the same frames drawn
 * at k x: the frame's source (= GL texture) and UVs are swapped, and crops are re-mapped. Turning it
 * off restores the original source and UVs.
 */
export interface SheetInfo {
  file: string;
  k: number;
  fw: number;
  fh: number;
  n: number;
  cols: number;
  g: number;
  w: number;
  h: number;
  /** no pixel texture exists: the game makes an empty one with these frames */
  hdOnly?: boolean;
}

type Frame = Omit<Phaser.Textures.Frame, 'setCropUVs'> &
  Phaser.Textures.Frame & { setCropUVs: CropFn };
type CropFn = (
  crop: Record<string, number>,
  x: number,
  y: number,
  w: number,
  h: number,
  fx: boolean,
  fy: boolean,
) => object;
interface Saved {
  frame: Frame;
  source: Phaser.Textures.TextureSource;
}
interface Cell {
  x: number;
  y: number;
  k: number;
  W: number;
  H: number;
}

const CROP = Phaser.Textures.Frame.prototype.setCropUVs as unknown as (
  this: Frame,
  crop: Record<string, number>,
  x: number,
  y: number,
  w: number,
  h: number,
  fx: boolean,
  fy: boolean,
) => object;

export class Reskin {
  private saved: Saved[] = [];
  private cells = new Map<Phaser.Textures.Frame, Cell>();

  constructor(private readonly textures: Phaser.Textures.TextureManager) {}

  /** Point every frame of `key` at its cell in the HD sheet `hdKey` (frame i -> cell i). */
  sheet(key: string, hdKey: string, info: SheetInfo): void {
    if (!this.textures.exists(key) || !this.textures.exists(hdKey)) return;
    const tex = this.textures.get(key);
    const names = tex.getFrameNames();
    for (const name of names.length ? names : ['__BASE']) {
      const i = name === '__BASE' ? 0 : Number(name);
      if (!Number.isFinite(i) || i >= info.n) continue;
      const cw = info.fw * info.k + 2 * info.g;
      const ch = info.fh * info.k + 2 * info.g;
      this.frame(
        tex.get(name),
        hdKey,
        info.g + (i % info.cols) * cw,
        info.g + Math.floor(i / info.cols) * ch,
        info.fw * info.k,
        info.fh * info.k,
      );
    }
  }

  /** Point one frame at a rect of an HD texture. */
  frame(f: Phaser.Textures.Frame, hdKey: string, x: number, y: number, w: number, h: number): void {
    const src = this.textures.get(hdKey).source[0]!;
    const frame = f as Frame;
    if (this.cells.has(frame)) return;
    this.saved.push({ frame, source: frame.source });
    frame.source = src;
    frame.setUVs(w, h, x / src.width, y / src.height, (x + w) / src.width, (y + h) / src.height);
    const cell: Cell = { x, y, k: w / frame.cutWidth, W: src.width, H: src.height };
    this.cells.set(frame, cell);
    // crops (spike pits cut at the edge, the HUD ash meter) are measured in the old frame: re-map them
    (frame as { setCropUVs: CropFn }).setCropUVs = function (
      this: Frame,
      crop: Record<string, number>,
      cx: number,
      cy: number,
      cw: number,
      chh: number,
      fx: boolean,
      fy: boolean,
    ): object {
      const r = CROP.call(this, crop, cx, cy, cw, chh, fx, fy);
      const lx = fx ? this.cutWidth - crop.x! - crop.width! : crop.x!;
      const ly = fy ? this.cutHeight - crop.y! - crop.height! : crop.y!;
      crop.u0 = (cell.x + lx * cell.k) / cell.W;
      crop.v0 = (cell.y + ly * cell.k) / cell.H;
      crop.u1 = (cell.x + (lx + crop.width!) * cell.k) / cell.W;
      crop.v1 = (cell.y + (ly + crop.height!) * cell.k) / cell.H;
      return r;
    };
  }

  has(f: Phaser.Textures.Frame): boolean {
    return this.cells.has(f);
  }

  /** Back to the pixel art. */
  restore(): void {
    for (const { frame, source } of this.saved) {
      frame.source = source;
      delete (frame as Partial<Frame>).setCropUVs;
      frame.updateUVs();
    }
    this.saved = [];
    this.cells.clear();
  }
}

/** Re-crop objects whose frame was swapped (their crop UVs were computed for the old texture). */
export function refreshCrops(list: Phaser.GameObjects.GameObject[]): void {
  for (const o of list) {
    const s = o as Phaser.GameObjects.Image & {
      _crop?: Record<string, number>;
      isCropped: boolean;
    };
    if (s.isCropped && s._crop && s.frame)
      s.frame.updateCropUVs(s._crop as never, s.flipX, s.flipY);
  }
}

/** Every Text in a display list, containers included. */
export function texts(
  list: Phaser.GameObjects.GameObject[],
  out: Phaser.GameObjects.Text[] = [],
): Phaser.GameObjects.Text[] {
  for (const o of list) {
    if (o instanceof Phaser.GameObjects.Text) out.push(o);
    else if (o instanceof Phaser.GameObjects.Container) texts(o.list, out);
  }
  return out;
}
