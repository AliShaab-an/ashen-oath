import Phaser from 'phaser';
import { services } from '../ads/services';
import { DEPTH, FONT, GAME_H, GAME_W, RENDER } from '../core/depth';
import { save } from '../core/Save';
import { playMusic, sfx } from '../core/Sfx';
import { ALL_LEVELS, LEVELS, WORLDS } from '../data';
import { ECONOMY } from '../data/catalog';
import { MEMORY_COUNT, WORLD_MEMORIES } from '../entities/Props';
import { BRONZE_RIM, INK, InkRect } from '../ui/InkRect';
import { Menu } from '../ui/Menu';
import { levelTarget } from '../cutscene/flow';
import { shardIcon } from './HudScene';
import { LEVEL_COUNTS, completion, menuBackdrop } from './MenuScene';
import type { TrialRun } from './GameScene';

/**
 * World 1 map: levels 1-1 to 1-10, each with its completion (cleared, chests X/Y, secrets X/2),
 * the Trial of the Sands (unlocks after 1-5) and the optional "Oath Blessing" rewarded ad.
 */
export class LevelSelectScene extends Phaser.Scene {
  private blessing = false;
  private info!: Phaser.GameObjects.Text;
  /** Index into WORLDS of the page shown (the world of the furthest level reached by default). */
  private world = 0;

  constructor() {
    super('LevelSelect');
  }

  init(data: { world?: number; blessing?: boolean }): void {
    this.blessing = data.blessing ?? this.blessing;
    this.world = data.world ?? (save.data.unlocked >= LEVELS.length ? 1 : 0);
  }

  create(): void {
    menuBackdrop(this);
    playMusic('menu');
    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x0e101c, 0.4).setDepth(DEPTH.bg + 1);
    this.journey();
    const W = WORLDS[this.world]!;
    this.add.text(GAME_W / 2, 27, `WORLD ${W.num}  -  ${W.name.toUpperCase()}`, { ...FONT, fontSize: W.name.length > 16 ? '8px' : '10px', color: '#FF6E28' }).setOrigin(0.5);
    this.add.text(8, 26, `${completion(W.levels)}% complete`, { ...FONT, color: '#B08048' }).setOrigin(0, 0.5);
    const got = (WORLD_MEMORIES[this.world] ?? []).filter((m) => save.data.memories.includes(m)).length;
    this.add.text(GAME_W / 2, 118, `Memories ${got}/${MEMORY_COUNT}`, { ...FONT, color: got >= MEMORY_COUNT ? '#FFC060' : '#8E78B8' }).setOrigin(0.5);
    this.add.sprite(GAME_W - 92, 26, 'coin', 0);
    this.add.text(GAME_W - 83, 26, `${save.data.gold}`, { ...FONT, color: '#FFC060' }).setOrigin(0, 0.5);
    shardIcon(this, GAME_W - 38, 26);
    this.add.text(GAME_W - 31, 26, `${save.data.shards}`, { ...FONT, color: '#FF9EC0' }).setOrigin(0, 0.5);
    this.thumb(GAME_W / 2 - 138, 160);
    this.info = this.add.text(GAME_W / 2 + 28, 160, '', { ...FONT, color: '#E8DEC4', align: 'center', wordWrap: { width: 250 } }).setOrigin(0.5);
    this.build();
  }

  /**
   * The road ahead: one node per world, linked by a dotted path. World 1 burns bright; the
   * others are sealed Ember Gates (tap one to read where Azhar went).
   */
  private journey(): void {
    const g = this.add.graphics();
    const y = 10;
    const step = 34;
    const x0 = GAME_W / 2 - (step * (WORLDS.length - 1)) / 2;
    for (let i = 0; i < WORLDS.length - 1; i++) {
      for (let x = x0 + i * step + 9; x < x0 + (i + 1) * step - 8; x += 4) g.fillStyle(0xa87830, i === 0 && save.data.levels.warden?.done ? 1 : 0.4).fillRect(x, y, 2, 1);
    }
    WORLDS.forEach((w, i) => {
      const x = x0 + i * step;
      const open = !w.sealed;
      const here = i === this.world;
      const c = this.add.graphics({ x, y });
      c.fillStyle(INK, 1).fillCircle(0, 0, 8.6);
      c.fillStyle(open ? 0xbe281e : 0x1c1a2c, 1).fillCircle(0, 0, 7);
      c.lineStyle(0.7, open ? 0xffc060 : BRONZE_RIM, open ? 1 : 0.7).strokeCircle(0, 0, 6.2);
      c.setDepth(DEPTH.hud);
      this.add.text(x, y, open ? String(w.num) : '?', { ...FONT, color: open ? '#FFE6A8' : '#8a8498' }).setOrigin(0.5).setDepth(DEPTH.hud + 1);
      if (open) this.tweens.add({ targets: c, scale: 1.1, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      c.setInteractive(new Phaser.Geom.Circle(0, 0, 12), Phaser.Geom.Circle.Contains);
      c.on('pointerup', () => {
        if (open && !here && (i === 0 || save.data.unlocked >= LEVELS.length)) {
          this.scene.restart({ world: i, blessing: this.blessing });
          return;
        }
        this.info.setText(
          open
            ? `World ${w.num}  ${w.name}
${w.blurb}`
            : `World ${w.num}  ${w.name}
${w.blurb}  The Ember Gate is sealed: coming in a future update.`,
        );
      });
    });
  }

  /** An inked thumbnail of this world's backdrop (the same layers the levels use). */
  private thumb(x: number, y: number): void {
    const keys: [string, string][] = [['hd_bg_far', 'hd_bg_near'], ['hd_bg_valley_far', 'hd_bg_valley_near']];
    const [far, near] = keys[Math.min(this.world, keys.length - 1)]!;
    const w = 64;
    const h = 36;
    new InkRect(this, x, y, w + 3, h + 3, 0x18182a, 1, { radius: 3 }).setDepth(DEPTH.hud);
    for (const [k, d] of [[far, 1], [near, 2]] as [string, number][]) {
      if (!this.textures.exists(k)) continue;
      this.add.tileSprite(x - w / 2, y - h / 2, w, h, k).setOrigin(0).setDepth(DEPTH.hud + d).setTileScale(1 / RENDER.scale).setTilePosition(200, 560);
    }
  }

  private build(): void {
    const lv = WORLDS[this.world]!.levels;
    const base = WORLDS.slice(0, this.world).reduce((n, w) => n + w.levels.length, 0);
    const specs = lv.map((l, j) => {
      const i = base + j;
      const p = save.data.levels[l.id];
      const n = LEVEL_COUNTS[l.id] ?? { chests: 0, secrets: 2 };
      const locked = i > save.data.unlocked;
      const chests = Math.min(p?.chests.length ?? 0, n.chests);
      const secrets = Math.min(p?.secrets.length ?? 0, n.secrets);
      const full = !!p?.done && chests >= n.chests && secrets >= n.secrets;
      const best = p?.bestTime ? `  best ${Math.floor(p.bestTime / 60000)}:${String(Math.floor(p.bestTime / 1000) % 60).padStart(2, '0')}` : '';
      return {
        label: locked ? `${l.num}  ???` : `${l.num}${full ? ' *' : p?.done ? ' +' : ''}`,
        sub: locked ? 'locked' : `${chests}/${n.chests} c  ${secrets}/${n.secrets} s`,
        enabled: !locked,
        width: 70,
        color: full ? '#FFC060' : undefined,
        onFocus: () =>
          this.info.setText(
            locked
              ? `${l.num}  ???\nClear ${ALL_LEVELS[i - 1]?.num ?? ''} to open it.`
              : `${l.num}  ${l.name}${l.id === 'champion' || l.id === 'valley10' ? '  (boss)' : l.id === 'wells' ? '  (duel)' : ''}\n${p?.done ? 'cleared' : 'not cleared'}   chests ${chests}/${n.chests}   secrets ${secrets}/${n.secrets}${best}`,
          ),
        onPick: () => this.start(i),
      };
    });
    const menu = new Menu(this, GAME_W / 2, 50, specs, { columns: 5, gap: 4 });
    menu.buttons.forEach((b, j) => {
      if (specs[j]!.enabled) return;
      const g = this.add.graphics({ x: b.bg.x - 26, y: b.bg.y }).setDepth(DEPTH.hud + 3).setAlpha(0.85);
      g.lineStyle(2.6, INK, 1).strokeRoundedRect(-3, -6, 6, 6, 2.4); // the shackle's outline, then its bronze core
      g.lineStyle(1, BRONZE_RIM, 1).strokeRoundedRect(-3, -6, 6, 6, 2.4);
      g.fillStyle(INK, 1).fillRoundedRect(-5.2, -2.6, 10.4, 8.6, 1.6);
      g.fillStyle(BRONZE_RIM, 1).fillRoundedRect(-4, -1.4, 8, 6.2, 1.2);
      g.fillStyle(INK, 1).fillRect(-0.6, 0.6, 1.2, 2.2);
    });
    this.add.text(GAME_W / 2, 132, '+ cleared     * 100%: every chest and both secrets', { ...FONT, color: '#6e6a7a' }).setOrigin(0.5);

    const unlockAt = ECONOMY.trialUnlockLevel;
    const trialOpen = !!save.data.levels[LEVELS[unlockAt - 1]!.id]?.done;
    const row = [
      { label: 'Back', onPick: () => this.scene.start('Menu'), width: 84 },
      {
        label: 'Trial of the Sands',
        sub: trialOpen ? `one life - best streak ${save.data.bestStreak}` : `clear 1-${unlockAt} first`,
        enabled: trialOpen,
        width: 120,
        onPick: () => this.startTrial(),
      },
      ...(services.platform.rewardedAvailable()
        ? [
            {
              label: this.blessing ? 'Blessing active' : 'Oath Blessing',
              sub: this.blessing ? 'next run: full Resolve' : 'ad: start with full Resolve',
              accent: true,
              enabled: !this.blessing,
              width: 120,
              onPick: () => void this.bless(),
            },
          ]
        : []),
    ];
    new Menu(this, GAME_W / 2, GAME_H - 16, row, { horizontal: true, gap: 4, keyboard: false });
  }

  private async bless(): Promise<void> {
    let ok: boolean;
    try {
      ok = await services.ads.showRewarded();
    } catch {
      ok = false;
    }
    if (ok) {
      this.blessing = true;
      sfx('ashReady');
    }
    this.scene.restart();
  }

  private startTrial(): void {
    const blessing = this.blessing;
    this.blessing = false;
    const run: TrialRun = { streak: 0, gold: 0, shards: 0, revived: false };
    this.cameras.main.fadeOut(180, 14, 16, 28);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game', { trial: run, blessing }));
  }

  private start(i: number): void {
    const blessing = this.blessing;
    this.blessing = false;
    this.cameras.main.fadeOut(180, 14, 16, 28);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => { const t = levelTarget({ levelIndex: i, blessing }); this.scene.start(t.scene, t.data); });
  }
}
