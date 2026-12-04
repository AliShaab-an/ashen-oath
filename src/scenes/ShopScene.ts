import Phaser from 'phaser';
import { services } from '../ads/services';
import { DEPTH, FONT, GAME_H, GAME_W } from '../core/depth';
import { ensureSkin, rakanKey } from '../core/Loadout';
import { save } from '../core/Save';
import { sfx } from '../core/Sfx';
import { UPGRADES, WEAPONS, WEAPON_ORDER } from '../data';
import { SKINS, VARIANTS, type SkinDef, type VariantDef } from '../data/shop';
import { Menu, panel, type ButtonSpec } from '../ui/Menu';
import { menuBackdrop } from './MenuScene';

type Tab = 'weapons' | 'skins' | 'upgrades';
const TABS: { id: Tab; label: string }[] = [
  { id: 'weapons', label: 'Weapons' },
  { id: 'skins', label: 'Skins' },
  { id: 'upgrades', label: 'Upgrades' },
];
const WHERE: Record<string, string> = { maul: 'The Maul Vault (level 3)', javelins: 'Market Depths (level 5)' };
const AD_GOLD = 40;
const AD_COOLDOWN_MS = 120000;

/**
 * The Oathkeeper's Cache. Three tabs:
 *  - Weapons: forged versions of each weapon you own, each with its own ability (buy, then equip).
 *  - Skins: Rakan outfits, each with a passive ability.
 *  - Upgrades: permanent stat boosts.
 * Plus an optional rewarded ad for a little gold (never required).
 */
export class ShopScene extends Phaser.Scene {
  private tab: Tab = 'weapons';
  private focusId = '';
  private descTitle!: Phaser.GameObjects.Text;
  private descText!: Phaser.GameObjects.Text;
  private preview?: Phaser.GameObjects.Sprite;
  private static lastAdAt = -1e9;
  private busy = false;

  constructor() {
    super('Shop');
  }

  init(data: { tab?: Tab; focus?: string }): void {
    this.tab = data.tab ?? this.tab;
    this.focusId = data.focus ?? '';
    this.preview = undefined;
    this.busy = false;
  }

  create(): void {
    menuBackdrop(this);
    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x0e101c, 0.45).setDepth(DEPTH.bg + 1);
    this.add.text(GAME_W / 2, 11, "THE OATHKEEPER'S CACHE", { ...FONT, fontSize: '12px', color: '#FF6E28' }).setOrigin(0.5);
    this.add.sprite(GAME_W - 14, 11, 'coin', 0).play('coin_spin');
    this.add.text(GAME_W - 24, 11, `${save.data.gold}`, { ...FONT, color: '#FFC060' }).setOrigin(1, 0.5);

    // header row: back, tabs, free gold
    new Menu(this, 28, 11, [{ label: '< Back', onPick: () => this.leave(), width: 46 }], { keyboard: false });
    const tabs: ButtonSpec[] = TABS.map((t) => ({
      label: t.label,
      width: 74,
      accent: t.id === this.tab,
      onPick: () => this.switchTab(t.id),
    }));
    new Menu(this, GAME_W / 2, 31, tabs, { horizontal: true, gap: 4, keyboard: false });
    this.add.text(GAME_W / 2, 43, 'Q / E  switch tab', { ...FONT, color: '#6e6a7a' }).setOrigin(0.5).setVisible(!services.platform.isMobile());

    const cooled = performance.now() - ShopScene.lastAdAt > AD_COOLDOWN_MS;
    if (services.platform.rewardedAvailable() && cooled) {
      new Menu(this, GAME_W - 40, 31, [{ label: `+${AD_GOLD} gold`, sub: 'watch an ad', accent: true, width: 66, onPick: () => void this.freeGold() }], {
        keyboard: false,
      });
    }

    // description box
    panel(this, GAME_W / 2, GAME_H - 17, GAME_W - 16, 28, DEPTH.hud);
    this.descTitle = this.add.text(14, GAME_H - 29, '', { ...FONT, color: '#FF6E28' }).setDepth(DEPTH.hud + 1);
    this.descText = this.add
      .text(14, GAME_H - 19, '', { ...FONT, color: '#E8DEC4', wordWrap: { width: GAME_W - 28 } })
      .setDepth(DEPTH.hud + 1);

    if (this.tab === 'weapons') this.buildWeapons();
    else if (this.tab === 'skins') this.buildSkins();
    else this.buildUpgrades();

    const onKey = (e: KeyboardEvent): void => {
      if (!this.sys.isActive()) return;
      const k = e.key.toLowerCase();
      const i = TABS.findIndex((t) => t.id === this.tab);
      if (k === 'q') this.switchTab(TABS[(i + TABS.length - 1) % TABS.length]!.id);
      else if (k === 'e' || k === 'tab') this.switchTab(TABS[(i + 1) % TABS.length]!.id);
      else if (k === 'escape' || k === 'backspace') this.leave();
      if (k === 'tab') e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', onKey));
  }

  private describe(title: string, text: string): void {
    this.descTitle.setText(title);
    this.descText.setText(text);
  }

  private switchTab(t: Tab): void {
    if (t === this.tab) return;
    sfx('click');
    this.scene.restart({ tab: t });
  }

  private leave(): void {
    this.scene.start('Menu');
  }

  private refresh(focus: string): void {
    save.save();
    this.scene.restart({ tab: this.tab, focus });
  }

  /** Builds the grid and restores focus to the item just bought / equipped. */
  private grid(x: number, y: number, specs: (ButtonSpec & { id: string })[], columns: number, defaultId = ''): Menu {
    const m = new Menu(this, x, y, specs, { columns, gap: 3 });
    const want = this.focusId || defaultId;
    const i = specs.findIndex((s) => s.id === want);
    if (i >= 0) m.setFocus(i);
    return m;
  }

  // ------------------------------------------------------------------ weapons

  private buildWeapons(): void {
    const specs: (ButtonSpec & { id: string })[] = [];
    // rows = tier (base, forged I, forged II), columns = weapon
    for (let tier = 0; tier < 3; tier++) {
      for (const w of WEAPON_ORDER) {
        const v = VARIANTS.filter((x) => x.weapon === w)[tier]!;
        specs.push(this.variantSpec(v));
      }
    }
    const colW = 122;
    const m = this.grid(GAME_W / 2, 74, specs, 3);
    WEAPON_ORDER.forEach((w, c) => {
      const cx = GAME_W / 2 + (c - 1) * (colW + 3);
      const owned = save.hasWeapon(w);
      this.add.image(cx - 30, 56, 'weapon_icons', WEAPONS[w]!.icon).setAlpha(owned ? 1 : 0.35);
      this.add.text(cx - 20, 56, owned ? WEAPONS[w]!.name : 'not found yet', { ...FONT, color: owned ? '#B08048' : '#6e6a7a' }).setOrigin(0, 0.5);
    });
    for (const b of m.buttons) {
      const v = VARIANTS.find((x) => x.name === b.spec.label.replace(/^\* /, ''));
      if (!v) continue;
      this.add
        .image(b.bg.x - b.bg.width / 2 + 9, b.bg.y - 4, 'weapon_icons', WEAPONS[v.weapon]!.icon)
        .setTint(v.tint)
        .setDepth(DEPTH.hud + 4)
        .setAlpha(save.hasWeapon(v.weapon) ? 1 : 0.3);
    }
  }

  private variantSpec(v: VariantDef): ButtonSpec & { id: string } {
    const hasWeapon = save.hasWeapon(v.weapon);
    const owned = save.hasVariant(v.id);
    const equipped = save.variantOf(v.weapon) === v.id;
    const afford = save.data.gold >= v.cost;
    let sub: string;
    if (!hasWeapon) sub = 'locked';
    else if (equipped) sub = 'EQUIPPED';
    else if (owned) sub = 'owned - equip';
    else sub = `${v.cost} gold`;
    return {
      id: v.id,
      label: equipped ? `* ${v.name}` : v.name,
      sub,
      width: 122,
      color: equipped ? '#FFC060' : undefined,
      enabled: hasWeapon && (owned || afford),
      onFocus: () =>
        this.describe(
          v.name,
          hasWeapon ? v.desc : `Find the ${WEAPONS[v.weapon]!.name} in ${WHERE[v.weapon] ?? 'World 1'} first.`,
        ),
      onPick: () => {
        if (equipped) return;
        if (!owned) {
          save.data.gold -= v.cost;
          save.data.variants.push(v.id);
          sfx('buy');
        } else sfx('equip');
        save.data.equipped[v.weapon] = v.id;
        this.refresh(v.id);
      },
    };
  }

  // ------------------------------------------------------------------ skins

  private buildSkins(): void {
    // big preview of Rakan wearing the focused skin
    this.add.ellipse(70, 166, 70, 10, 0x000000, 0.35);
    const glow = this.add.image(76, 130, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xff6e28).setAlpha(0.25).setScale(1.2);
    this.tweens.add({ targets: glow, alpha: 0.12, duration: 600, yoyo: true, repeat: -1 });
    ensureSkin(this, save.data.skin);
    this.preview = this.add.sprite(70, 166, rakanKey('rakan_idle', save.data.skin)).setOrigin(26 / 64, 47 / 48).setScale(2);
    this.preview.play(rakanKey('rakan_idle', save.data.skin));
    const specs = SKINS.map((s) => this.skinSpec(s));
    this.grid(GAME_W / 2 + 62, 62, specs, 2, save.data.skin);
  }

  private showSkin(id: string): void {
    if (!this.preview) return;
    ensureSkin(this, id);
    this.preview.play(rakanKey('rakan_idle', id));
  }

  private skinSpec(s: SkinDef): ButtonSpec & { id: string } {
    const owned = save.hasSkin(s.id);
    const equipped = save.data.skin === s.id;
    let sub: string;
    if (equipped) sub = 'WEARING';
    else if (owned) sub = 'owned - wear';
    else sub = `${s.cost} gold`;
    return {
      id: s.id,
      label: equipped ? `* ${s.name}` : s.name,
      sub,
      width: 128,
      color: equipped ? '#FFC060' : undefined,
      enabled: owned || save.data.gold >= s.cost,
      onFocus: () => {
        this.describe(s.name, s.desc);
        this.showSkin(s.id);
      },
      onPick: () => {
        if (equipped) return;
        if (!owned) {
          save.data.gold -= s.cost;
          save.data.skins.push(s.id);
          sfx('buy');
        } else sfx('equip');
        save.data.skin = s.id;
        this.refresh(s.id);
      },
    };
  }

  // ------------------------------------------------------------------ upgrades

  private buildUpgrades(): void {
    const specs = UPGRADES.map((u) => {
      const lvl = save.upgrade(u.id);
      const maxed = lvl >= u.costs.length;
      const cost = u.costs[lvl] ?? 0;
      const needs = u.needs && !save.hasWeapon(u.needs);
      const pips = '#'.repeat(lvl) + '-'.repeat(u.costs.length - lvl);
      return {
        id: u.id,
        label: `${u.name}  [${pips}]`,
        sub: needs ? 'find the weapon first' : maxed ? 'mastered' : `${cost} gold`,
        enabled: !maxed && !needs && save.data.gold >= cost,
        width: 176,
        onFocus: () => this.describe(u.name, u.desc),
        onPick: () => {
          save.data.gold -= cost;
          save.data.upgrades[u.id] = lvl + 1;
          sfx('buy');
          this.refresh(u.id);
        },
      };
    });
    this.grid(GAME_W / 2, 62, specs, 2);
  }

  // ------------------------------------------------------------------ rewarded

  private async freeGold(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const ok = await services.ads.showRewarded();
    this.busy = false;
    if (ok) {
      ShopScene.lastAdAt = performance.now();
      save.data.gold += AD_GOLD;
      sfx('buy');
    }
    this.refresh(this.focusId);
  }
}
