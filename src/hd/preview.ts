import Phaser from 'phaser';
import { BASE_ARMOR } from '../core/Loadout';
import { HD_PARTS, loadHdSkin } from './assets';
import { RAKAN_RIG } from './characters';
import { Rig, type RigCtx } from './rig';

/**
 * Rakan as a non-gameplay puppet for the menu and the shop: the same cutout rig as in the levels,
 * posed with its idle (or any state) and an armor skin. The rig never touches gameplay.
 */
export class RakanPreview {
  readonly rig: Rig;
  private clock = Math.random() * 10;
  private skin: string;
  /** hide the weapon (listeners in a cutscene carry none) */
  noWeapon = false;
  /** a child of the future: hair instead of a turban (head set `a`, `b` or `c`), a big head, no cloth tail */
  kid = '';

  /** (x, y) = where his feet stand; k = size relative to the game (1 = life size). */
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    armor = BASE_ARMOR,
    k = 1,
    public state = 'idle',
    public ctx: RigCtx = { weapon: 'khopesh' },
  ) {
    this.rig = new Rig(scene, RAKAN_RIG, HD_PARTS);
    this.rig.c.setPosition(x, y).setScale(RAKAN_RIG.scale * k);
    this.skin = armor === BASE_ARMOR ? '' : armor;
    if (this.skin) loadHdSkin(scene, armor); // skins other than the equipped one load when first shown
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    this.rig.c.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this));
  }

  get container(): Phaser.GameObjects.Container {
    return this.rig.c;
  }

  private update(_t: number, dtMs: number): void {
    if (!this.rig.c.active) return;
    this.clock += dtMs / 1000;
    this.rig.setSkin(this.skin);
    const { pose, fx } = RAKAN_RIG.pose(this.state, 0, this.clock, 1, { mode: '', carry: 'none', ...this.ctx });
    let f = this.noWeapon ? { ...fx, show: { ...fx?.show, weapon: false } } : fx;
    if (this.kid) {
      const blink = String(fx?.heads?.head ?? '').includes('blink');
      const ally = 'wnl'.includes(this.kid); // an adult of the army: its own build, a normal head
      const build: Record<string, [number, number]> = { w: [1.14, 1.02], n: [1.22, 0.96], l: [0.9, 1.04] };
      f = { ...f, heads: { ...f?.heads, head: `k_head_${this.kid}_${blink ? 'blink' : 'idle'}` }, show: { ...f?.show, tails: false }, scale: ally ? { head: [1, 1], torso: build[this.kid]! } : { head: [1.12, 1.12] } };
    }
    this.rig.apply(pose, 1 - Math.exp(-dtMs / 1000 * 26), f);
    this.rig.tint(false, null);
  }
}
