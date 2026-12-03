import Phaser from 'phaser';

export type Action = 'left' | 'right' | 'jump' | 'attack' | 'switch' | 'special';

export interface InputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  /** True only on the frame the button went down. */
  jumpPressed: boolean;
  attackPressed: boolean;
  switchPressed: boolean;
  /** Ash Strike. */
  specialPressed: boolean;
}

const KEYS: Record<Action, number[]> = {
  left: [Phaser.Input.Keyboard.KeyCodes.LEFT, Phaser.Input.Keyboard.KeyCodes.A],
  right: [Phaser.Input.Keyboard.KeyCodes.RIGHT, Phaser.Input.Keyboard.KeyCodes.D],
  jump: [
    Phaser.Input.Keyboard.KeyCodes.SPACE,
    Phaser.Input.Keyboard.KeyCodes.UP,
    Phaser.Input.Keyboard.KeyCodes.W,
  ],
  attack: [Phaser.Input.Keyboard.KeyCodes.J, Phaser.Input.Keyboard.KeyCodes.X],
  switch: [
    Phaser.Input.Keyboard.KeyCodes.K,
    Phaser.Input.Keyboard.KeyCodes.C,
    Phaser.Input.Keyboard.KeyCodes.Q,
  ],
  special: [Phaser.Input.Keyboard.KeyCodes.L, Phaser.Input.Keyboard.KeyCodes.E],
};

const ACTIONS = Object.keys(KEYS) as Action[];

/**
 * Unifies keyboard and on-screen touch buttons into one polled state.
 * Touch buttons call setTouch(); GameScene calls update() once per frame.
 */
export class InputSystem {
  readonly state: InputState = {
    left: false,
    right: false,
    jumpHeld: false,
    jumpPressed: false,
    attackPressed: false,
    switchPressed: false,
    specialPressed: false,
  };

  private readonly keys = {} as Record<Action, Phaser.Input.Keyboard.Key[]>;
  private readonly touch: Record<Action, boolean> = {
    left: false,
    right: false,
    jump: false,
    attack: false,
    switch: false,
    special: false,
  };
  private readonly prev: Record<Action, boolean> = {
    left: false,
    right: false,
    jump: false,
    attack: false,
    switch: false,
    special: false,
  };

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    for (const a of ACTIONS) this.keys[a] = kb ? KEYS[a].map((code) => kb.addKey(code)) : [];
  }

  setTouch(action: Action, down: boolean): void {
    this.touch[action] = down;
  }

  /** Release everything (call when pausing so buttons can't stay "stuck"). */
  reset(): void {
    for (const a of ACTIONS) {
      this.touch[a] = false;
      this.prev[a] = false;
    }
  }

  update(): void {
    const held = {} as Record<Action, boolean>;
    for (const a of ACTIONS) held[a] = this.touch[a] || this.keys[a].some((k) => k.isDown);
    const s = this.state;
    s.left = held.left;
    s.right = held.right;
    s.jumpHeld = held.jump;
    s.jumpPressed = held.jump && !this.prev.jump;
    s.attackPressed = held.attack && !this.prev.attack;
    s.switchPressed = held.switch && !this.prev.switch;
    s.specialPressed = held.special && !this.prev.special;
    for (const a of ACTIONS) this.prev[a] = held[a];
  }
}
