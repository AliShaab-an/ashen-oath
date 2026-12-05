import type Phaser from 'phaser';
import { GAME_W } from './depth';

/**
 * Phones: keep the whole game on screen.
 *
 * iOS Safari reports `100vh` (and sometimes `100dvh`) taller than what is really visible, so a
 * CSS-sized container made the canvas overflow and the top/bottom of the game were cut off. We size
 * the container in pixels from `visualViewport` (what the user actually sees) and refresh Phaser's
 * scale manager on every resize / rotation, including a few late retries because iOS reports the
 * final size only after the rotation animation ends.
 *
 * SAFE holds the notch / rounded-corner / home-bar insets in game pixels, so the HUD and the touch
 * buttons can stay clear of them (the picture itself still fills the screen edge to edge).
 */
export const SAFE = { l: 0, r: 0, t: 0, b: 0 };

let probe: HTMLDivElement | null = null;

function insetsCss(): { l: number; r: number; t: number; b: number } {
  if (typeof document === 'undefined') return { l: 0, r: 0, t: 0, b: 0 };
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);';
    document.body.appendChild(probe);
  }
  const cs = getComputedStyle(probe);
  return { l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0, t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0 };
}

function visibleSize(): { w: number; h: number } {
  const vv = window.visualViewport;
  const w = Math.round(vv?.width ?? window.innerWidth);
  const h = Math.round(vv?.height ?? window.innerHeight);
  return { w: Math.max(1, w), h: Math.max(1, h) };
}

/** Recompute SAFE (game px) from the CSS insets and the canvas' on-screen size. */
export function measureSafe(game: Phaser.Game): void {
  const { w, h } = visibleSize();
  const ins = insetsCss();
  const dw = game.scale.displaySize.width || w;
  const dh = game.scale.displaySize.height || h;
  const k = GAME_W / dw; // game px per CSS px
  const mx = (w - dw) / 2; // letterbox margin (CSS px)
  const my = (h - dh) / 2;
  // a minimum margin everywhere: rounded screen corners eat into the edges even without a notch
  const touch = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const min = touch ? 4 : 0;
  SAFE.l = Math.max(min, Math.round(Math.max(0, ins.l - mx) * k));
  SAFE.r = Math.max(min, Math.round(Math.max(0, ins.r - mx) * k));
  SAFE.t = Math.round(Math.max(0, ins.t - my) * k);
  SAFE.b = Math.round(Math.max(0, ins.b - my) * k);
}

export function installViewportFit(game: Phaser.Game): void {
  const el = document.getElementById('game');
  if (!el) return;
  const fit = (): void => {
    const { w, h } = visibleSize();
    const vv = window.visualViewport;
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    // iOS can leave the page scrolled after a rotation: pin the game to what is visible
    el.style.top = `${Math.round(vv?.offsetTop ?? 0)}px`;
    el.style.left = `${Math.round(vv?.offsetLeft ?? 0)}px`;
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
    game.scale.refresh();
    measureSafe(game);
  };
  const soon = (): void => {
    fit();
    for (const ms of [60, 250, 600, 1200]) window.setTimeout(fit, ms);
  };
  window.addEventListener('resize', soon);
  window.addEventListener('orientationchange', soon);
  window.visualViewport?.addEventListener('resize', fit);
  window.visualViewport?.addEventListener('scroll', fit);
  game.events.once('ready', soon);
  soon();
}
