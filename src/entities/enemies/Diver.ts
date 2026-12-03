import Phaser from 'phaser';
import { Enemy, type EnemyAi } from './Enemy';

/**
 * Carrion Swarm: a flying diver. Hovers (idle, gentle bob) at its spawn point; when the player
 * is under it, it telegraphs (aim), dives toward where the player was, then flies back home
 * (return) and rests (cooldown).
 */
export class Diver extends Enemy {
  private homeX = 0;
  private homeY = 0;
  private diveVx = 0;
  private diveVy = 0;

  protected get initialState(): EnemyAi {
    return 'idle';
  }

  override begin(): void {
    super.begin();
    this.homeX = this.x;
    this.homeY = this.y;
  }

  protected think(): void {
    const cfg = this.def.dive;
    if (!cfg) return;
    const player = this.gs.player;
    const now = this.gs.gameTime;
    const dx = player.x - this.x;
    const sees = !player.dead && Math.abs(dx) < this.def.sightRange && player.y > this.y - 8;

    switch (this.ai) {
      case 'idle':
        // Bob in place.
        this.setVelocity(0, Math.sin(now / 250) * 14);
        this.playAnim('idle');
        if (sees) {
          this.face(dx >= 0 ? 1 : -1);
          this.playAnim('walk');
          this.setAi('aim', cfg.windupMs);
        }
        break;
      case 'aim': {
        this.setVelocity(0, 0);
        this.face(dx >= 0 ? 1 : -1);
        if (now >= this.stateUntil) {
          // Lock the dive direction toward the player's current chest height.
          const ty = player.y - 10;
          const vec = new Phaser.Math.Vector2(player.x - this.x, ty - (this.y - 8)).normalize();
          this.diveVx = vec.x * cfg.speed;
          this.diveVy = vec.y * cfg.speed;
          this.playAnim('attack', true);
          this.setAi('dive', cfg.durationMs);
        }
        break;
      }
      case 'dive': {
        this.setVelocity(this.diveVx, this.diveVy);
        const b = this.body_;
        if (now >= this.stateUntil || b.blocked.down || b.blocked.left || b.blocked.right) {
          this.playAnim('walk');
          this.setAi('return');
        }
        break;
      }
      case 'return': {
        const vec = new Phaser.Math.Vector2(this.homeX - this.x, this.homeY - this.y);
        if (vec.length() < 4) {
          this.setVelocity(0, 0);
          this.setAi('cooldown', cfg.cooldownMs);
          this.playAnim('idle');
        } else {
          vec.normalize().scale(cfg.returnSpeed);
          this.setVelocity(vec.x, vec.y);
          this.face(vec.x >= 0 ? 1 : -1);
        }
        break;
      }
      case 'cooldown':
        this.setVelocity(0, Math.sin(now / 250) * 14);
        if (now >= this.stateUntil) this.setAi('idle');
        break;
      default:
        break;
    }
  }
}
