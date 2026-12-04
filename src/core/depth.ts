/**
 * The view is always 216 px tall; the width follows the screen shape (384 = 16:9 up to 468 =
 * ~19.5:9 phones) so wide phones are filled edge to edge instead of letterboxed. On touch devices
 * the long side is used, so a phone opened in portrait is ready when it is turned sideways.
 */
function pickWidth(): number {
  if (typeof window === 'undefined') return 384;
  const w = window.innerWidth || 384;
  const h = window.innerHeight || 216;
  const touch = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const aspect = touch ? Math.max(w, h) / Math.min(w, h) : w / h;
  return Math.max(384, Math.min(468, Math.round((216 * aspect) / 2) * 2));
}
export const GAME_W = pickWidth();
export const GAME_H = 216;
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
