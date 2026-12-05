import Phaser from 'phaser';
import { T } from './config/tuning';
import { GAME_H, GAME_W } from './core/depth';
import { save } from './core/Save';
import { installViewportFit } from './core/viewport';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { LevelSelectScene } from './scenes/LevelSelectScene';
import { MenuScene } from './scenes/MenuScene';
import { ResultsScene } from './scenes/ResultsScene';
import { ShopScene } from './scenes/ShopScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#0E101C',
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  // 384x216 scales by whole numbers to 1920x1080 (x5). No custom fullscreen button: the portal provides it.
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 4 },
  // Fixed-step arcade physics keeps movement identical at 60 / 144 / 165 Hz.
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: T.gravity }, debug: false, tileBias: 20, fixedStep: true, fps: 120 } },
  fps: { target: 60, smoothStep: true },
  scene: [BootScene, MenuScene, LevelSelectScene, ShopScene, GameScene, HudScene, ResultsScene],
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
