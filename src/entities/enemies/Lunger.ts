import { Enemy, type EnemyAi } from './Enemy';

/**
 * Dune Scorpion. Patrols slowly; when the player is close on its level it rears up (aim —
 * telegraph with the attack animation), then lunges forward fast, then recovers (cooldown).
 */
export class Lunger extends Enemy {
  protected get initialState(): EnemyAi {
    return 'patrol';
  }

  protected think(): void {
    const cfg = this.def.lunge;
    if (!cfg) return;
    const body = this.body_;
    const player = this.gs.player;
    const dx = player.x - this.x;
    const sees =
      !player.dead && Math.abs(dx) < this.def.sightRange && Math.abs(player.y - this.y) < 28;
    const now = this.gs.gameTime;

    switch (this.ai) {
      case 'patrol': {
        const hitWall = this.dir > 0 ? body.blocked.right : body.blocked.left;
        const ledge =
          body.blocked.down &&
          !this.gs.isSolidAt(this.x + this.dir * (this.def.width / 2 + 3), body.bottom + 4);
        if (hitWall || ledge) this.face(this.dir === 1 ? -1 : 1);
        this.setVelocityX(this.dir * this.def.speed);
        this.playAnim('walk');
        if (sees && Math.abs(dx) < this.def.sightRange * 0.8) {
          this.face(dx >= 0 ? 1 : -1);
          this.setVelocityX(0);
          this.playAnim('attack', true);
          this.setAi('aim', cfg.windupMs);
        }
        break;
      }
      case 'aim': {
        this.setVelocityX(0);
        // Quick flash so the telegraph reads even without frame-by-frame art.
        const base = (this.getData('tint') as number | undefined) ?? 0xffffff;
        this.setTint(Math.floor(now / 70) % 2 ? 0xffe066 : base);
        if (now >= this.stateUntil) {
          this.setTint(base);
          this.setVelocityX(this.dir * cfg.speed);
          this.setAi('lunge', cfg.durationMs);
        }
        break;
      }
      case 'lunge':
        this.setVelocityX(this.dir * cfg.speed);
        if (now >= this.stateUntil || (this.dir > 0 ? body.blocked.right : body.blocked.left)) {
          this.setVelocityX(0);
          this.playAnim('idle');
          this.setAi('cooldown', cfg.cooldownMs);
        }
        break;
      case 'cooldown':
        this.setVelocityX(0);
        if (now >= this.stateUntil) this.setAi('patrol');
        break;
      default:
        break;
    }
  }
}
