import Phaser from 'phaser';
import { T } from './config/tuning';
import { GAME_H, GAME_W, RENDER } from './core/depth';
import { save } from './core/Save';
import { installViewportFit } from './core/viewport';
import { installHdRendering, loadFont } from './hd/render';
import { CutsceneUI } from './cutscene/CutsceneUI';
import { BootScene } from './scenes/BootScene';
import { ChroniclesScene } from './scenes/ChroniclesScene';
import { CutsceneScene } from './scenes/CutsceneScene';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { LevelSelectScene } from './scenes/LevelSelectScene';
import { MenuScene } from './scenes/MenuScene';
import { ResultsScene } from './scenes/ResultsScene';
import { ShopScene } from './scenes/ShopScene';

installHdRendering();

function start(): void {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    // the HD art renders at 4x; every camera zooms 4x so the world stays 384-640 x 216 (src/hd/render.ts)
    width: GAME_W * RENDER.scale,
    height: GAME_H * RENDER.scale,
    backgroundColor: '#0E101C',
    pixelArt: true,
    roundPixels: true,
    antialias: false,
    // 384x216 scales by whole numbers to 1920x1080 (x5). No custom fullscreen button: the portal provides it.
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { activePointers: 4 },
    // Fixed-step arcade physics keeps movement identical at 60 / 144 / 165 Hz.
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: T.gravity },
        debug: false,
        tileBias: 20,
        fixedStep: true,
        fps: 120,
      },
    },
    fps: { target: 60, smoothStep: true },
    scene: [BootScene, MenuScene, LevelSelectScene, ShopScene, GameScene, HudScene, ResultsScene, CutsceneScene, CutsceneUI, ChroniclesScene],
  });

  installViewportFit(game);
  // a new screen shape (rotation, browser bars): lay the open screens out again at the new width
  game.events.on('gamewidth', () => {
    for (const sc of game.scene.getScenes(true)) {
      const any = sc as Phaser.Scene & { onGameWidth?: () => void };
      if (any.onGameWidth) any.onGameWidth();
      else sc.scene.restart();
    }
  });

  if (import.meta.env.DEV) Object.assign(window, { __game: game, __save: save });
  // ?fps in the URL: a small frame-rate readout (to check the 4x HD rendering on a real phone)
  if (new URLSearchParams(location.search).has('fps')) {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;left:4px;bottom:4px;z-index:20;font:12px monospace;color:#fff;background:rgba(0,0,0,.6);padding:2px 6px;pointer-events:none';
    document.body.appendChild(el);
    let frames = 0;
    let worst = 0;
    let last = performance.now();
    let t0 = last;
    const tick = (): void => {
      const now = performance.now();
      worst = Math.max(worst, now - last);
      last = now;
      frames++;
      if (now - t0 >= 1000) {
        el.textContent = `${Math.round((frames * 1000) / (now - t0))} fps  worst ${Math.round(worst)} ms  ${game.canvas.width}x${game.canvas.height}`;
        frames = 0;
        worst = 0;
        t0 = now;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

// the HUD font first, so no text is drawn in a fallback font
void loadFont().then(start);
