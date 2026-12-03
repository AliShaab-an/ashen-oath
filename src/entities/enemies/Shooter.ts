import { Enemy, type EnemyAi } from './Enemy';
import { services } from '../../systems/services';

/**
 * Stationary ranged enemy (Cursed Archer). States: idle (watch for player) -> aim (telegraph,
 * blinks) -> fire -> cooldown -> idle. Projectile stats come from enemies.json
 * `shooter.projectile`.
 */
export class Shooter extends Enemy {
  protected get initialState(): EnemyAi {
    return 'idle';
  }

  protected think(): void {
    const cfg = this.def.shooter;
    if (!cfg) return;
    const player = this.gs.player;
    const dx = player.x - this.x;
    const inRange =
      !player.dead && Math.abs(dx) < this.def.sightRange && Math.abs(player.y - this.y) < 48;
    this.setVelocityX(0);

    switch (this.ai) {
      case 'idle':
        this.playAnim('idle');
        if (inRange) {
          this.face(this.dirToPlayer());
          this.setAi('aim', cfg.telegraphMs);
          this.playAnim('attack', true); // drawing the bow is the telegraph
        }
        break;
      case 'aim': {
        this.face(this.dirToPlayer());
        if (this.gs.gameTime >= this.stateUntil) {
          this.fire();
          this.setAi('cooldown', cfg.cooldownMs);
        }
        break;
      }
      case 'cooldown':
        if (this.gs.gameTime >= this.stateUntil) this.setAi('idle');
        break;
      default:
        break;
    }
  }

  private fire(): void {
    const p = this.def.shooter?.projectile;
    if (!p) return;
    this.gs.spawnProjectile(
      this.x + this.dir * (this.def.width / 2 + 3),
      this.y - this.def.height * 0.6,
      this.dir * p.speed,
      0,
      {
        owner: 'enemy',
        texture: `proj_enemy_${this.def.id}`,
        damage: p.damage,
        speed: p.speed,
        gravity: p.gravity,
        lifetimeMs: p.lifetimeMs,
        pierce: 0,
        knockback: 0,
        spin: false,
      },
    );
    services.audio.play('shoot');
  }
}
