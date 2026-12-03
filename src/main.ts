import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config/constants';
import { BootScene } from './scenes/BootScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { LevelCompleteScene } from './scenes/LevelCompleteScene';
import { LevelSelectScene } from './scenes/LevelSelectScene';
import { MainMenuScene } from './scenes/MainMenuScene';
import { PauseScene } from './scenes/PauseScene';
import { PreloadScene } from './scenes/PreloadScene';
import { UIScene } from './scenes/UIScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#000000',
  // Pixel-art: nearest-neighbour sampling, no antialiasing, whole-pixel sprite positions.
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  scale: {
    // Scale the 384x216 canvas to fit the window, centered (letterboxed). 384x216 is an exact
    // divisor of 1920x1080, so common desktop sizes get clean integer scaling.
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: { activePointers: 4 },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 900 }, debug: false },
  },
  scene: [
    BootScene,
    PreloadScene,
    MainMenuScene,
    LevelSelectScene,
    GameScene,
    UIScene,
    PauseScene,
    GameOverScene,
    LevelCompleteScene,
  ],
});

// Dev-only handle for console debugging (stripped from production builds).
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
