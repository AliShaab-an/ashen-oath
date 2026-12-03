import Phaser from 'phaser';
import { T } from './config/tuning';
import { GAME_H, GAME_W } from './core/depth';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { TitleScene } from './scenes/TitleScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#0E101C',
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  // 384x216 scales by whole numbers to 1920x1080 (x5).
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 4 },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: T.gravity }, debug: false, tileBias: 20 } },
  fps: { target: 60, smoothStep: true },
  scene: [BootScene, TitleScene, GameScene, HudScene],
});

if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
