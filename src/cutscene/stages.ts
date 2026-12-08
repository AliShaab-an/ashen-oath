import Phaser from 'phaser';
import { DEPTH, GAME_H, GAME_W, RENDER } from '../core/depth';
import { INK } from '../ui/InkRect';
import { SpriteActor, type Actor } from './actors';

/**
 * Stage presets for stand-alone cutscenes (the Prologue and Chronicles replays): a backdrop in the HD
 * ink style, a ground strip, and the props the script refers to by name. Everything is world-space
 * (a 384..640 x 216 view); the camera is driven by the Director.
 */
export interface Stage {
  /** y of the ground the actors stand on */
  floorY: number;
  /** named props the script can refer to (`ref`) */
  props: Record<string, Actor>;
  /** world x range the stage is built over */
  w: number;
}

const tint = (a: number, b: number, k: number): number => {
  const c = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(a), Phaser.Display.Color.ValueToColor(b), 100, k * 100);
  return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
};

function backdrop(scene: Phaser.Scene, far: string, near: string, color: number): void {
  const w = GAME_W * 2;
  for (const [key, d] of [[far, 0], [near, 1]] as [string, number][]) {
    if (!scene.textures.exists(key)) continue;
    scene.add.tileSprite(-GAME_W / 2, 0, w, GAME_H, key).setOrigin(0).setDepth(DEPTH.bg + d).setTileScale(1 / RENDER.scale).setTint(color);
  }
}

/** An inked ground strip with a few stones. */
function ground(scene: Phaser.Scene, floorY: number, fill: number, edge: number): void {
  const g = scene.add.graphics().setDepth(DEPTH.tiles);
  const x0 = -GAME_W;
  const w = GAME_W * 3;
  g.fillStyle(INK, 1).fillRect(x0, floorY - 1.5, w, 200);
  g.fillStyle(fill, 1).fillRect(x0, floorY, w, 200);
  g.fillStyle(edge, 1).fillRect(x0, floorY, w, 3);
  g.fillStyle(0x000000, 0.18).fillRect(x0, floorY + 3, w, 4);
  for (let i = 0; i < 26; i++) {
    const x = x0 + ((i * 97) % w);
    const y = floorY + 10 + ((i * 53) % 26);
    g.fillStyle(INK, 1).fillEllipse(x, y, 14, 7);
    g.fillStyle(tint(fill, 0xffffff, 0.12), 1).fillEllipse(x, y - 0.6, 11, 4.6);
  }
}

function stars(scene: Phaser.Scene, n: number): void {
  const g = scene.add.graphics().setDepth(DEPTH.bg - 1);
  g.fillStyle(0x0c1024, 1).fillRect(-GAME_W, -80, GAME_W * 3, GAME_H + 160);
  for (let i = 0; i < n; i++) {
    const x = -GAME_W + ((i * 211) % (GAME_W * 3));
    const y = -40 + ((i * 67) % 150);
    g.fillStyle(0xfff4d0, 0.35 + ((i * 13) % 6) / 10).fillRect(x, y, 1.2, 1.2);
  }
}

/** The camp: night, a fire in the middle of the dunes. */
function camp(scene: Phaser.Scene): Stage {
  const floorY = 128;
  const fx = GAME_W / 2;
  stars(scene, 120);
  backdrop(scene, 'hd_bg_desert_far', 'hd_bg_desert_near', 0x3a4a86);
  ground(scene, floorY, 0x6a5a58, 0x8a7662);
  // a veil to push the backdrop into the night
  scene.add.rectangle(-GAME_W, 0, GAME_W * 3, GAME_H, 0x0a0e22, 0.35).setOrigin(0).setDepth(DEPTH.bg + 5);
  // the fire: logs, a flame that flickers, a warm glow, rising embers of the fire
  // a campfire: crossed logs under the flame of the torch sheet (its pole is cropped away)
  const logs = scene.add.graphics().setDepth(DEPTH.player - 1);
  for (const a of [-0.35, 0.35]) {
    logs.save();
    logs.translateCanvas(fx, floorY - 3);
    logs.rotateCanvas(a);
    logs.fillStyle(INK, 1).fillRoundedRect(-17, -4.6, 34, 9.2, 4.2);
    logs.fillStyle(0x7a4a28, 1).fillRoundedRect(-15.6, -3.2, 31.2, 6.4, 3);
    logs.fillStyle(0x4a2a16, 1).fillRect(-15, 0.4, 30, 2.4);
    logs.restore();
  }
  const fire = scene.add.sprite(fx, floorY + 6, 'torch', 0).setOrigin(0.5, 1).setScale(1.5).setCrop(0, 0, 32, 17).setDepth(DEPTH.player - 1);
  scene.time.addEvent({ delay: 120, loop: true, callback: () => fire.setFrame(Math.floor(Math.random() * 4)) });
  const glow = scene.add.image(fx, floorY - 14, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xff9a40).setScale(2.4).setAlpha(0.55).setDepth(DEPTH.glow);
  scene.tweens.add({ targets: glow, alpha: 0.4, scale: 2.1, duration: 330, yoyo: true, repeat: -1 });
  scene.add
    .particles(fx, floorY - 10, 'particles', {
      frame: [3, 5],
      lifespan: { min: 1400, max: 2600 },
      speedY: { min: -34, max: -16 },
      speedX: { min: -8, max: 8 },
      alpha: { start: 0.9, end: 0 },
      frequency: 140,
    })
    .setDepth(DEPTH.fx);
  const anchor = new SpriteActor(scene, 'fire', { kind: 'sprite' }, fire);
  return { floorY, props: { fire: anchor }, w: GAME_W };
}

/** The valley at dusk, with the Great Gate. */
function gate(scene: Phaser.Scene): Stage {
  const floorY = 128;
  scene.add.rectangle(-GAME_W, 0, GAME_W * 3, GAME_H, 0x7a86b8, 1).setOrigin(0).setDepth(DEPTH.bg - 1);
  backdrop(scene, 'hd_bg_valley_far', 'hd_bg_valley_near', 0xd8a890);
  ground(scene, floorY, 0x8a7a58, 0x6e8a4a);
  const img = scene.add.image(GAME_W / 2 + 120, floorY, 'great_gate').setOrigin(0.5, 1).setDepth(DEPTH.props + 1);
  return { floorY, props: { gate: new SpriteActor(scene, 'gate', { kind: 'sprite' }, img) }, w: GAME_W };
}

export const STAGES: Record<string, (scene: Phaser.Scene) => Stage> = { camp, gate };
