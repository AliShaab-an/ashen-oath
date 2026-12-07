/**
 * The view is always 216 px tall; the width follows the screen shape (384 = 16:9 up to 640 = 3:1,
 * which covers phones in full screen and phones in a browser with its address bar showing) so every
 * phone is filled edge to edge instead of letterboxed. On touch devices the long side is used, so a
 * phone opened in portrait is ready when it is turned sideways. GAME_W is a live binding: it changes
 * when the screen shape changes (see core/viewport.ts), and open scenes are laid out again.
 */
export function pickWidth(): number {
  if (typeof window === 'undefined') return 384;
  const el = typeof document !== 'undefined' ? document.getElementById('game') : null;
  const r = el?.getBoundingClientRect();
  const w = r?.width || window.innerWidth || 384;
  const h = r?.height || window.innerHeight || 216;
  const touch = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const aspect = touch ? Math.max(w, h) / Math.min(w, h) : w / h;
  return Math.max(384, Math.min(640, Math.round((216 * aspect) / 2) * 2));
}
export let GAME_W = pickWidth();
export function setGameWidth(w: number): void {
  GAME_W = w;
}
export const GAME_H = 216;
/** Canvas pixels per world pixel: the HD art renders at 4x (docs/ART_STYLE.md, src/hd/render.ts). */
export const RENDER = { scale: 4 } as const;
export const TILE = 16;

export const DEPTH = {
  bg: -100,
  deco: -5,
  tiles: 0,
  props: 5,
  enemies: 10,
  player: 20,
  projectiles: 25,
  fx: 30,
  glow: 35,
  hud: 100,
};

export const FONT = {
  fontFamily: 'monospace',
  fontSize: '8px',
  color: '#E8DEC4',
};
