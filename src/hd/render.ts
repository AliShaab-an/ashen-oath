import Phaser from 'phaser';
import { RENDER } from '../core/depth';

/**
 * The HD ink style (docs/ART_STYLE.md) renders the canvas at RENDER.scale (4) times the world size.
 * Every camera zooms by the same factor from its top-left corner, so world units, physics, level
 * data, hitboxes and the meaning of camera.scrollX stay exactly what they were at 384x216.
 * Text defaults to the Fredoka font, rendered at 4x with a thin ink outline.
 */
export const HD_FONT = 'Fredoka';
const INK = '#120E14';

/** Load the HUD font before the first text is drawn (gives up after 2.5 s: system fallback). */
export function loadFont(): Promise<void> {
  if (typeof FontFace === 'undefined') return Promise.resolve();
  const face = new FontFace(HD_FONT, 'url(assets/hd/fonts/Fredoka.ttf)', { weight: '300 700' });
  const load = face
    .load()
    .then((f) => {
      document.fonts.add(f);
    })
    .catch(() => undefined);
  return Promise.race([load, new Promise<void>((r) => setTimeout(r, 2500))]);
}

let installed = false;

/** Patch Phaser once: zoomed top-left cameras, a correct worldView for them, HD text defaults. */
export function installHdRendering(): void {
  if (installed) return;
  installed = true;
  const CM = Phaser.Cameras.Scene2D.CameraManager.prototype as unknown as {
    add: (...a: unknown[]) => Phaser.Cameras.Scene2D.Camera;
  };
  const add = CM.add;
  CM.add = function (this: unknown, ...a: unknown[]) {
    return add.apply(this, a).setOrigin(0, 0).setZoom(RENDER.scale);
  };
  // Phaser computes worldView (tile culling) as if the zoom origin were centred: fix it for top-left
  const Cam = Phaser.Cameras.Scene2D.Camera.prototype as unknown as { preRender: () => void };
  const pre = Cam.preRender;
  Cam.preRender = function (this: Phaser.Cameras.Scene2D.Camera) {
    pre.call(this);
    if (this.originX === 0 && this.originY === 0)
      this.worldView.setTo(
        this.scrollX,
        this.scrollY,
        this.width / this.zoom,
        this.height / this.zoom,
      );
  };
  // new Text objects: Fredoka, semi-bold, rendered at 4x, a thin ink outline unless they set one
  const TS = Phaser.GameObjects.TextStyle.prototype as unknown as {
    setStyle: (s: Record<string, unknown>, u?: boolean, d?: boolean) => unknown;
  };
  const setStyle = TS.setStyle;
  TS.setStyle = function (
    this: unknown,
    style: Record<string, unknown>,
    updateText?: boolean,
    setDefaults?: boolean,
  ) {
    if (!setDefaults) return setStyle.call(this, style, updateText, setDefaults);
    const st = { ...(style ?? {}) };
    if (!st.fontFamily || /monospace/i.test(String(st.fontFamily))) st.fontFamily = HD_FONT;
    if (!st.fontStyle) st.fontStyle = '600';
    if (!st.resolution) st.resolution = RENDER.scale;
    if (!st.strokeThickness) {
      st.stroke = INK;
      st.strokeThickness = 2;
    }
    return setStyle.call(this, st, updateText, setDefaults);
  };
}
