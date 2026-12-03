import Phaser from 'phaser';
import { ENEMIES, hexColor } from '../data';

/**
 * Generates textures for things that still have NO real art (placeholders). Real art lives in
 * data/assets.ts; a texture here is skipped if that key was already loaded, so dropping in a
 * real file under the same key just works.
 *
 * Still placeholder: enemy projectiles (proj_enemy_<id>), checkpoint_off/on, chest_closed/open,
 * exit, switch_off/on.
 */
type Draw = (g: Phaser.GameObjects.Graphics) => void;

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: Draw): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

export function generateTextures(scene: Phaser.Scene): void {
  for (const e of ENEMIES) {
    if (!e.shooter) continue;
    const p = e.shooter.projectile;
    make(scene, `proj_enemy_${e.id}`, p.width, p.height, (g) => {
      g.fillStyle(hexColor(p.color)).fillRect(0, 0, p.width, p.height);
      g.fillStyle(0xffd23f).fillRect(1, 1, p.width - 2, p.height - 2);
    });
  }

  const flag = (key: string, color: number): void =>
    make(scene, key, 10, 24, (g) => {
      g.fillStyle(0x8892a6).fillRect(1, 0, 2, 24);
      g.fillStyle(color).fillRect(3, 1, 7, 6);
    });
  flag('checkpoint_off', 0xd64545);
  flag('checkpoint_on', 0x4be37a);

  make(scene, 'chest_closed', 16, 14, (g) => {
    g.fillStyle(0x8a5a2b).fillRect(0, 0, 16, 14);
    g.fillStyle(0x5e3b18).fillRect(0, 6, 16, 2);
    g.fillStyle(0xffd23f).fillRect(7, 5, 2, 4);
  });
  make(scene, 'chest_open', 16, 14, (g) => {
    g.fillStyle(0x8a5a2b).fillRect(0, 7, 16, 7);
    g.fillStyle(0xffd23f).fillRect(2, 5, 12, 3);
    g.fillStyle(0x5e3b18).fillRect(0, 0, 16, 3);
  });

  make(scene, 'exit', 16, 32, (g) => {
    g.fillStyle(0x6c5ce7).fillRect(0, 0, 16, 32);
    g.fillStyle(0xb8b0ff).fillRect(3, 3, 10, 29);
    g.fillStyle(0xffffff).fillRect(6, 8, 4, 4);
  });

  const lever = (key: string, color: number, tilt: number): void =>
    make(scene, key, 12, 14, (g) => {
      g.fillStyle(0x59506b).fillRect(0, 10, 12, 4);
      g.fillStyle(0xcfc6e8).fillRect(5 + tilt, 2, 2, 9);
      g.fillStyle(color).fillRect(4 + tilt, 0, 4, 4);
    });
  lever('switch_off', 0xd64545, -2);
  lever('switch_on', 0x4be37a, 2);
}
