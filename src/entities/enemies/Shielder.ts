import { Patroller } from './Patroller';
import { services } from '../../systems/services';

/**
 * Shieldbearer: patrols/chases like a Patroller, but blocks light hits from the front
 * (shield up, no damage) and answers with a sword thrust when the player gets close.
 * Heavy hits (staggerMs >= GUARD_BREAK_MS, e.g. Stone Maul / Ash Strike) break through the
 * guard, and so does attacking from behind.
 */
const GUARD_BREAK_MS = 300;
const ATTACK_MS = 560;
const STRIKE_AT_MS = 360;

export class Shielder extends Patroller {
  private strikeAt = 0;
  private struck = false;

  override takeDamage(damage: number, fromX: number, knockback: number, staggerMs = 0): boolean {
    const inFront = (fromX - this.x) * this.dir > 0;
    if (inFront && staggerMs < GUARD_BREAK_MS && this.ai !== 'hurt' && this.ai !== 'dead') {
      this.playAnim('block', true);
      this.setVelocityX(-this.dir * 40);
      this.gs.juice.hitFx('spark', this.x + this.dir * 10, this.y - 12, this.dir);
      services.audio.play('click');
      return false;
    }
    return super.takeDamage(damage, fromX, knockback, staggerMs);
  }

  protected override think(): void {
    const now = this.gs.gameTime;
    const player = this.gs.player;
    if (this.ai === 'aim') {
      this.setVelocityX(0);
      if (!this.struck && now >= this.strikeAt) {
        this.struck = true;
        const dx = (player.x - this.x) * this.dir;
        if (!player.dead && dx > -6 && dx < 30 && Math.abs(player.y - this.y) < 26) {
          player.takeDamage(this.def.contactDamage, this.x);
        }
      }
      if (now >= this.stateUntil) this.setAi('cooldown', 600);
      return;
    }
    if (this.ai === 'cooldown') {
      this.setVelocityX(0);
      if (now >= this.stateUntil) this.setAi('chase');
      return;
    }
    const dx = player.x - this.x;
    if (this.ai === 'chase' && !player.dead && Math.abs(dx) < 28 && Math.abs(player.y - this.y) < 26) {
      this.face(dx >= 0 ? 1 : -1);
      this.setAi('aim', ATTACK_MS);
      this.strikeAt = now + STRIKE_AT_MS;
      this.struck = false;
      this.setVelocityX(0);
      this.playAnim('attack', true);
      return;
    }
    super.think();
  }
}
