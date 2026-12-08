import type { Input } from '../core/Input';
import type { Player } from '../entities/Player';
import type { Actor } from './actors';

/** The real hero as a cutscene actor: it walks through Player.scriptAxis and shows the gate poses through Input.carry. */
export class PlayerActor implements Actor {
  readonly id = 'rakan';
  readonly selfWalk = true;
  constructor(
    private readonly p: Player,
    private readonly controls: Input,
  ) {}
  get x(): number {
    return this.p.x;
  }
  set x(v: number) {
    this.p.arcade.reset(v, this.p.y);
  }
  get y(): number {
    return this.p.y;
  }
  set y(v: number) {
    this.p.arcade.reset(this.p.x, v);
  }
  face(dir: 1 | -1): void {
    this.p.facing = dir;
  }
  pose(name: string): void {
    this.controls.carry = name === 'pull' || name === 'carry' ? name : 'none';
  }
  show(v: boolean): void {
    this.p.setVisible(v);
  }
  walking(on: boolean, dir: 1 | -1): void {
    this.p.scriptAxis = on ? dir : null;
  }
  update(): void {}
  destroy(): void {}
}
