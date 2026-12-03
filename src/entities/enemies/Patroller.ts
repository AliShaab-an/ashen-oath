import { Enemy, type EnemyAi } from './Enemy';

/**
 * Ground patroller (Sand Husk, Shieldbearer, Hollow Warden placeholders).
 * States: patrol (walk, turn at walls/ledges) -> chase (faster, when the player is in sight on
 * a similar height) -> hurt -> dead.
 */
export class Patroller extends Enemy {
  protected get initialState(): EnemyAi {
    return 'patrol';
  }

  protected think(): void {
    const body = this.body_;
    const player = this.gs.player;
    const dx = player.x - this.x;
    const dy = Math.abs(player.y - this.y);
    const sees = !player.dead && Math.abs(dx) < this.def.sightRange && dy < 32;

    if (this.ai === 'patrol' && sees) this.setAi('chase');
    else if (this.ai === 'chase' && (!sees || Math.abs(dx) > this.def.sightRange * 1.4)) {
      this.setAi('patrol');
    }

    if (this.ai === 'chase') this.face(dx >= 0 ? 1 : -1);

    // Turn around at walls and ledges (only meaningful when standing on something).
    const grounded = body.blocked.down;
    const hitWall = this.dir > 0 ? body.blocked.right : body.blocked.left;
    const aheadX = this.x + this.dir * (this.def.width / 2 + 3);
    const ledge = grounded && !this.gs.isSolidAt(aheadX, body.bottom + 4);
    if (hitWall || ledge) {
      if (this.ai === 'chase') {
        // Don't run off cliffs while chasing: just stop at the edge.
        this.setVelocityX(0);
        this.playAnim('idle');
        return;
      }
      this.face(this.dir === 1 ? -1 : 1);
    }

    const speed = this.ai === 'chase' ? this.def.chaseSpeed : this.def.speed;
    this.setVelocityX(this.dir * speed);
    this.playAnim('walk');
  }
}
