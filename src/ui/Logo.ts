import Phaser from 'phaser';
import { DEPTH, FONT } from '../core/depth';
import { BRONZE_RIM, INK } from './InkRect';

/**
 * The ASHEN OATH logo, drawn in code so it exists before any asset has loaded (boot screen) and stays
 * crisp at 4x: ember lettering with a thick ink outline and a bronze offset, a bronze rule with
 * diamond ends underneath (docs/ART_STYLE.md, "Menus and logo").
 */
export function drawLogo(scene: Phaser.Scene, x: number, y: number, k = 1, depth = DEPTH.hud + 2): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y).setDepth(depth);
  const size = `${Math.round(26 * k)}px`;
  const base = { ...FONT, fontSize: size, fontStyle: '700', letterSpacing: 2 * k } as Phaser.Types.GameObjects.Text.TextStyle;
  // bronze under-copy gives the letters a thick, carved edge
  const under = scene.add
    .text(0, 1.6 * k, 'ASHEN OATH', { ...base, color: '#A87830', stroke: '#120E14', strokeThickness: 5 * k })
    .setOrigin(0.5);
  const top = scene.add
    .text(0, 0, 'ASHEN OATH', { ...base, color: '#FF8A3C', stroke: '#120E14', strokeThickness: 4 * k })
    .setOrigin(0.5);
  // a soft light on the upper half of the letters
  const shine = scene.add
    .text(0, -0.8 * k, 'ASHEN OATH', { ...base, color: '#FFC77A', stroke: '#120E14', strokeThickness: 0 })
    .setOrigin(0.5)
    .setAlpha(0.35);
  const g = scene.add.graphics();
  const w = top.width * 0.5;
  const ry = 15 * k;
  g.fillStyle(INK, 1).fillRect(-w - 1.5, ry - 1.5, w * 2 + 3, 3 * k + 1.5);
  g.fillStyle(BRONZE_RIM, 1).fillRect(-w, ry - 0.2, w * 2, 3 * k - 1.2);
  for (const sx of [-1, 1]) {
    const cx = sx * (w + 3 * k);
    const cy = ry + 1.2 * k;
    const r = 3.4 * k;
    g.fillStyle(INK, 1).fillPoints([new Phaser.Math.Vector2(cx, cy - r - 1.4), new Phaser.Math.Vector2(cx + r + 1.4, cy), new Phaser.Math.Vector2(cx, cy + r + 1.4), new Phaser.Math.Vector2(cx - r - 1.4, cy)], true);
    g.fillStyle(0xff8a3c, 1).fillPoints([new Phaser.Math.Vector2(cx, cy - r), new Phaser.Math.Vector2(cx + r, cy), new Phaser.Math.Vector2(cx, cy + r), new Phaser.Math.Vector2(cx - r, cy)], true);
  }
  c.add([under, top, shine, g]);
  return c;
}
