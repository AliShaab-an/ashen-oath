import Phaser from 'phaser';

export type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'attack' | 'dash' | 'parry' | 'swap' | 'special' | 'ability1' | 'ability2';
const ACTIONS: Action[] = ['left', 'right', 'up', 'down', 'jump', 'attack', 'dash', 'parry', 'swap', 'special', 'ability1', 'ability2'];

const KEYS: Record<Action, string[]> = {
  left: ['LEFT', 'A'],
  right: ['RIGHT', 'D'],
  up: ['UP', 'W'],
  down: ['DOWN', 'S'],
  jump: ['SPACE', 'Z', 'UP', 'W'],
  attack: ['X', 'J'],
  dash: ['C', 'K', 'SHIFT'],
  parry: ['V', 'I'],
  swap: ['Q'],
  special: ['R', 'U'],
  ability1: ['F', 'L', 'E'],
  ability2: ['G', 'O'],
};

/**
 * Keyboard + touch -> actions. Presses are timestamped (in game time) so the player code can
 * consume a press that happened up to N ms ago: that is what input buffering is.
 */
export class Input {
  private keys: Partial<Record<Action, Phaser.Input.Keyboard.Key[]>> = {};
  private touch: Record<Action, boolean> = blank();
  private prevDown: Record<Action, boolean> = blank();
  private pressedAt: Record<Action, number> = { ...blank(-1e9) };
  readonly down: Record<Action, boolean> = blank();
  /** Space / Z / the touch jump button only: UP and W also jump, but on a ladder they climb. */
  private jumpOnlyAt = -1e9;
  private jumpOnlyPrev = false;
  /** While a conversation is on screen the hero ignores every button. */
  locked = false;
  /**
   * The Great Gate (2-9). 'pull': Rakan grips the gate, only the attack button counts (it is the mash);
   * 'carry': dash, specials and parry are disabled and the attack button throws. Presses of attack are
   * counted in `presses` (the scene reads and clears them) instead of reaching the hero.
   */
  carry: 'none' | 'pull' | 'carry' = 'none';
  presses = 0;

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) return;
    for (const a of ACTIONS) {
      this.keys[a] = KEYS[a].map((k) => kb.addKey(k, true, false));
    }
  }

  /** Touch buttons call this. */
  setTouch(a: Action, on: boolean): void {
    this.touch[a] = on;
  }

  /** Call once per frame with the current game time. */
  update(now: number): void {
    for (const a of ACTIONS) {
      let isDown = !this.locked && (this.touch[a] || (this.keys[a]?.some((k) => k.isDown) ?? false));
      if (this.carry !== 'none') {
        if (a === 'attack') {
          if (isDown && !this.prevDown[a]) this.presses++;
          this.prevDown[a] = isDown;
          this.down[a] = false;
          continue;
        }
        const blocked = (a === 'jump' && this.carry === 'pull') || a === 'dash' || a === 'parry' || a === 'special' || a === 'ability1' || a === 'ability2' || a === 'swap';
        if (blocked || (this.carry === 'pull' && a !== 'up')) isDown = false;
      }
      if (isDown && !this.prevDown[a]) this.pressedAt[a] = now;
      this.prevDown[a] = isDown;
      this.down[a] = isDown;
    }
    const jo = !this.locked && (this.touch.jump || (this.keys.jump?.slice(0, 2).some((k) => k.isDown) ?? false));
    if (jo && !this.jumpOnlyPrev) this.jumpOnlyAt = now;
    this.jumpOnlyPrev = jo;
  }

  /** A fresh Space / Z / touch-jump press (not UP / W) within the window; consumed. */
  consumeJumpOnly(now: number, windowMs: number): boolean {
    if (now - this.jumpOnlyAt <= windowMs) {
      this.jumpOnlyAt = -1e9;
      return true;
    }
    return false;
  }

  /** True (once) if `a` was pressed within the last `windowMs`. */
  consume(a: Action, now: number, windowMs: number): boolean {
    if (now - this.pressedAt[a] <= windowMs) {
      this.pressedAt[a] = -1e9;
      return true;
    }
    return false;
  }

  buffered(a: Action, now: number, windowMs: number): boolean {
    return now - this.pressedAt[a] <= windowMs;
  }

  axisX(): number {
    return (this.down.right ? 1 : 0) - (this.down.left ? 1 : 0);
  }

  reset(): void {
    this.presses = 0;
    this.touch = blank();
    this.pressedAt = blank(-1e9);
  }
}

function blank(): Record<Action, boolean>;
function blank(v: number): Record<Action, number>;
function blank(v?: number): Record<Action, boolean> | Record<Action, number> {
  const o: Record<string, boolean | number> = {};
  for (const a of ACTIONS) o[a] = v === undefined ? false : v;
  return o as Record<Action, boolean> | Record<Action, number>;
}
