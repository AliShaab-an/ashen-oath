import Phaser from 'phaser';
import { DEPTH, FONT, GAME_H, GAME_W } from '../core/depth';
import { save } from '../core/Save';
import { playMusic } from '../core/Sfx';
import { CUTSCENES, CUTSCENE_ORDER } from '../cutscene/data';
import { Menu, panel, type ButtonSpec } from '../ui/Menu';
import { menuBackdrop } from './MenuScene';

/**
 * Chronicles: every story cutscene the player has seen, to watch again. Unseen ones show as sealed
 * pages (title hidden) until they are met in the game.
 */
export class ChroniclesScene extends Phaser.Scene {
  constructor() {
    super('Chronicles');
  }

  create(): void {
    menuBackdrop(this);
    playMusic('menu');
    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x0e101c, 0.45).setDepth(DEPTH.bg + 1);
    this.add.text(GAME_W / 2, 18, 'CHRONICLES', { ...FONT, fontSize: '12px', color: '#FF8A3C' }).setOrigin(0.5);
    this.add.text(GAME_W / 2, 31, 'The tale as Sefa tells it. Watch the scenes you have seen.', { ...FONT, color: '#B08048' }).setOrigin(0.5);
    panel(this, GAME_W / 2, 112, GAME_W - 60, 130, DEPTH.hud);
    const info = this.add.text(GAME_W / 2, 158, '', { ...FONT, color: '#E8DEC4', align: 'center', wordWrap: { width: GAME_W - 100 } }).setOrigin(0.5).setDepth(DEPTH.hud + 3);
    const specs: ButtonSpec[] = CUTSCENE_ORDER.map((id) => {
      const def = CUTSCENES[id]!;
      const seen = save.data.cutscenes.includes(id);
      return {
        label: seen ? def.title : '? ? ?',
        sub: seen ? 'tap to watch again' : 'not seen yet',
        enabled: seen,
        width: GAME_W - 110,
        color: seen ? undefined : '#6e6a7a',
        onFocus: () => info.setText(seen ? def.blurb : 'A page of the Chronicles that has not been told yet.'),
        onPick: () => {
          this.cameras.main.fadeOut(200, 8, 6, 12);
          this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Cutscene', { id, next: { scene: 'Chronicles' } }));
        },
      };
    });
    const menu = new Menu(this, GAME_W / 2, 66, specs, { gap: 3, depth: DEPTH.hud + 2 });
    void menu;
    new Menu(this, GAME_W / 2, GAME_H - 16, [{ label: 'Back', onPick: () => this.scene.start('Menu'), width: 90 }], { keyboard: false });
  }
}
