import Phaser from 'phaser';
import { services } from '../ads/services';
import { DEPTH, FONT, GAME_H, GAME_W } from '../core/depth';
import { RakanPreview } from '../hd/preview';
import { abilityLevel, armorValue } from '../core/Loadout';
import { save } from '../core/Save';
import { sfx } from '../core/Sfx';
import { ALL_LEVELS, WEAPONS, WEAPON_ORDER } from '../data';
import {
  ABILITIES,
  ABILITY_BY_ID,
  ABILITY_RULES,
  ADS,
  ARMOR_RULES,
  ARMORS,
  COMPANION_RULES,
  COMPANIONS,
  STAT_LABEL,
  VERSIONS,
  costText,
  type Cost,
} from '../data/catalog';
import { InkRect } from '../ui/InkRect';
import { levelTarget } from '../cutscene/flow';
import { Menu, panel, type ButtonSpec } from '../ui/Menu';
import { skinTextures } from '../hd/assets';
import { makeCompanionTextures } from '../entities/Props';
import { shardIcon } from './HudScene';
import { menuBackdrop } from './MenuScene';

/** The short name of a weapon version for the grid (weapons.json `short`). */
const shortName = (v: { name: string; short?: string }): string => v.short ?? v.name.split(' ')[0]!;
const abilityName = (id: string | null): string => (id ? (ABILITY_BY_ID[id]?.name ?? id) : 'empty');

type Tab = 'armors' | 'weapons' | 'abilities' | 'companions';
const TABS: { id: Tab; label: string }[] = [
  { id: 'armors', label: 'ARMORS' },
  { id: 'weapons', label: 'WEAPONS' },
  { id: 'abilities', label: 'ABILITIES' },
  { id: 'companions', label: 'COMPANIONS' },
];
const GRID_X = 8;
const GRID_W = 176;
const RIGHT_X = GRID_X + GRID_W + 8;

interface Action {
  label: string;
  cost?: Cost;
  /** Shown instead of a price (e.g. "EQUIPPED"). */
  note?: string;
  enabled: boolean;
  run: () => void;
}

interface Item {
  id: string;
  label: string;
  sub: string;
  color?: string;
  title: string;
  desc: string;
  stats: string[];
  /** Level pips: [level, max]. */
  pips?: [number, number];
  preview: () => void;
  actions: Action[];
}

/**
 * The loadout screen (a character screen): tabs ARMORS / WEAPONS / ABILITIES / COMPANIONS.
 * Grid of items on the left, preview + stats + buy / equip / upgrade on the right, a Play button.
 * Everything costs Gold and/or Ember Shards, both earned only by playing.
 */
export class ShopScene extends Phaser.Scene {
  private tab: Tab = 'armors';
  private focusId = '';
  private right: Phaser.GameObjects.GameObject[] = [];
  private actionMenu?: Menu;
  private static lastAdAt = -1e9;
  private busy = false;

  constructor() {
    super('Shop');
  }

  init(data: { tab?: Tab; focus?: string }): void {
    this.tab = data.tab ?? this.tab;
    this.focusId = data.focus ?? '';
    this.right = [];
    this.actionMenu = undefined;
    this.busy = false;
  }

  create(): void {
    menuBackdrop(this);
    makeCompanionTextures(this);
    skinTextures(this.textures); // the companion sheet is made here: point it at the HD art
    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x0e101c, 0.55).setDepth(DEPTH.bg + 1);
    this.add.text(GAME_W / 2, 10, 'LOADOUT', { ...FONT, fontSize: '12px', color: '#FF6E28' }).setOrigin(0.5);
    // purse
    this.add.sprite(GAME_W - 92, 10, 'coin', 0).play('coin_spin');
    this.add.text(GAME_W - 83, 10, `${save.data.gold}`, { ...FONT, color: '#FFC060' }).setOrigin(0, 0.5);
    shardIcon(this, GAME_W - 38, 10);
    this.add.text(GAME_W - 31, 10, `${save.data.shards}`, { ...FONT, color: '#FF9EC0' }).setOrigin(0, 0.5);
    new Menu(this, 26, 10, [{ label: '< Back', onPick: () => this.scene.start('Menu'), width: 42 }], { keyboard: false });

    const tabs: ButtonSpec[] = TABS.map((t) => ({ label: t.label, width: 86, accent: t.id === this.tab, onPick: () => this.switchTab(t.id) }));
    new Menu(this, GAME_W / 2, 27, tabs, { horizontal: true, gap: 3, keyboard: false });

    const items = this.items();
    // grid (left)
    panel(this, GRID_X + GRID_W / 2, 119, GRID_W, 150, DEPTH.hud);
    const cols = this.tab === 'weapons' ? WEAPON_ORDER.length : 2;
    const w = this.tab === 'weapons' ? 41 : 84;
    const specs: ButtonSpec[] = items.map((it) => ({
      label: it.label,
      sub: it.sub,
      width: w,
      color: it.color,
      onFocus: () => this.showItem(it),
      onPick: () => {
        const a = it.actions.find((x) => x.enabled);
        if (a) a.run();
        else sfx('click');
      },
    }));
    // weapons: the family icons sit in a header row above their column, so the grid starts lower
    const m = new Menu(this, GRID_X + GRID_W / 2, this.tab === 'weapons' ? 68 : 58, specs, { columns: cols, gap: 3 });
    const want = items.findIndex((it) => it.id === this.focusId);
    if (want >= 0) m.setFocus(want);
    else if (items[0]) this.showItem(items[0]);
    if (this.tab === 'weapons') {
      WEAPON_ORDER.forEach((wid, c) => {
        const cx = GRID_X + GRID_W / 2 + (c - (WEAPON_ORDER.length - 1) / 2) * (w + 3);
        this.add.image(cx, 52, 'weapon_icons', WEAPONS[wid]!.icon).setDepth(DEPTH.hud + 3).setAlpha(save.hasWeapon(wid) ? 1 : 0.3);
      });
    }

    // bottom row: offering (rewarded, optional) + play
    const bottom: ButtonSpec[] = [];
    const cooled = performance.now() - ShopScene.lastAdAt > ADS.offeringCooldownMs;
    if (services.platform.rewardedAvailable() && cooled) {
      bottom.push({ label: `Offering  +${ADS.offeringGold} gold`, sub: 'watch an ad', accent: true, width: 130, onPick: () => void this.offering() });
    }
    const next = Math.min(save.data.unlocked, ALL_LEVELS.length - 1);
    bottom.push({ label: 'PLAY', sub: `${ALL_LEVELS[next]!.num}  ${ALL_LEVELS[next]!.name}`, width: 140, onPick: () => this.play(next) });
    new Menu(this, GAME_W / 2, GAME_H - 13, bottom, { horizontal: true, gap: 6, keyboard: false });

    const onKey = (e: KeyboardEvent): void => {
      if (!this.sys.isActive()) return;
      const k = e.key.toLowerCase();
      const i = TABS.findIndex((t) => t.id === this.tab);
      if (k === 'q') this.switchTab(TABS[(i + TABS.length - 1) % TABS.length]!.id);
      else if (k === 'e' || k === 'tab') this.switchTab(TABS[(i + 1) % TABS.length]!.id);
      else if (k === 'escape' || k === 'backspace') this.scene.start('Menu');
      else if (k === 'u') this.actionMenu?.buttons.find((b) => /^Upgrade/.test(b.spec.label) && b.spec.enabled !== false)?.spec.onPick();
      if (k === 'tab') e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', onKey));
    if (!services.platform.isMobile()) {
      this.add.text(GRID_X + GRID_W / 2, GAME_H - 30, 'Q/E tab   Enter buy/equip   U upgrade', { ...FONT, color: '#6e6a7a' }).setOrigin(0.5);
    }
  }

  // ------------------------------------------------------------------ right panel

  private showItem(it: Item): void {
    this.focusId = it.id;
    for (const o of this.right) o.destroy();
    this.right = [];
    this.actionMenu?.destroy();
    const W = GAME_W - RIGHT_X - 8;
    const cx = RIGHT_X + W / 2;
    this.right.push(panel(this, cx, 119, W, 150, DEPTH.hud));
    const txt = (x: number, y: number, s: string, color = '#E8DEC4', size = '8px', origin = 0): Phaser.GameObjects.Text => {
      const t = this.add.text(x, y, s, { ...FONT, fontSize: size, color, wordWrap: { width: W - 60 } }).setOrigin(origin, 0).setDepth(DEPTH.hud + 3);
      this.right.push(t);
      return t;
    };
    // preview box (left part of the panel)
    this.right.push(new InkRect(this, RIGHT_X + 26, 74, 44, 52, 0x232a44, 1, { radius: 4 }).setDepth(DEPTH.hud + 2));
    it.preview();
    txt(RIGHT_X + 54, 50, it.title, '#FF6E28', '10px');
    let y = 64;
    if (it.pips) {
      const [lv, max] = it.pips;
      txt(RIGHT_X + 54, y, `Level ${'#'.repeat(lv)}${'-'.repeat(max - lv)}  ${lv}/${max}`, '#FFC060');
      y += 11;
    }
    const d = txt(RIGHT_X + 54, y, it.desc, '#B08048');
    y += d.height + 4;
    for (const s of it.stats) {
      const t = txt(RIGHT_X + 54, y, s);
      y += t.height + 1;
    }
    // actions
    // actions: one column when they fit above the panel's bottom edge, otherwise two columns
    const twoCols = it.actions.length > 1 && y + 8 + it.actions.length * 27 > 190;
    const specs: ButtonSpec[] = it.actions.map((a) => ({
      label: a.label,
      sub: a.note ?? (a.cost ? costText(a.cost) : undefined),
      width: twoCols ? Math.floor((W - 18) / 2) : Math.min(W - 12, 150),
      enabled: a.enabled,
      accent: a.enabled,
      color: a.enabled ? undefined : '#6e6a7a',
      onPick: () => (a.enabled ? a.run() : sfx('click')),
    }));
    if (specs.length) {
      const rows = twoCols ? Math.ceil(specs.length / 2) : specs.length;
      const top = Math.min(Math.max(y + 8, 192 - rows * 27), 190 - rows * 27);
      this.actionMenu = new Menu(this, cx, top + 12, specs, { gap: 3, keyboard: false, depth: DEPTH.hud + 3, columns: twoCols ? 2 : 1 });
    }
  }

  private previewRakan(armorId: string): void {
    const p = new RakanPreview(this, RIGHT_X + 25, 98, armorId, 1.0);
    p.container.setDepth(DEPTH.hud + 3);
    this.right.push(p.container);
  }

  private previewIcon(frame: number, tint: number): void {
    this.right.push(this.add.image(RIGHT_X + 26, 74, 'weapon_icons', frame).setScale(3).setTint(tint).setDepth(DEPTH.hud + 3));
  }

  /** An ability's icon (ui_icons: 7 Spear Volley, 8 War Cry, 9 Lion's Strike), large, in a soft gold glow. */
  private previewAbility(frame: number): void {
    this.previewGlow(0xffe9a8);
    this.right.push(this.add.image(RIGHT_X + 26, 74, 'ui_icons', frame).setScale(2.4).setDepth(DEPTH.hud + 4));
  }

  private previewGlow(color: number): void {
    const g = this.add.image(RIGHT_X + 26, 74, 'glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(0.6).setDepth(DEPTH.hud + 3);
    this.tweens.add({ targets: g, scale: 0.75, duration: 500, yoyo: true, repeat: -1 });
    this.right.push(g);
  }

  private previewCompanion(frame: number): void {
    const s = this.add.sprite(RIGHT_X + 26, 74, 'companions', frame).setScale(3).setDepth(DEPTH.hud + 3);
    const t = this.time.addEvent({ delay: 160, loop: true, callback: () => s.active && s.setFrame(s.frame.name === String(frame) ? frame + 1 : frame) });
    s.once(Phaser.GameObjects.Events.DESTROY, () => t.remove());
    this.right.push(s);
  }

  // ------------------------------------------------------------------ items per tab

  private items(): Item[] {
    if (this.tab === 'armors') return this.armorItems();
    if (this.tab === 'weapons') return this.weaponItems();
    if (this.tab === 'abilities') return this.abilityItems();
    return this.companionItems();
  }

  private buy(cost: Cost, then: () => void, focus: string): void {
    if (!save.pay(cost)) {
      sfx('click');
      return;
    }
    then();
    sfx('buy');
    this.refresh(focus);
  }

  private armorItems(): Item[] {
    return ARMORS.map((a) => {
      const lvl = save.data.armors[a.id] ?? 0;
      const owned = lvl > 0;
      const worn = save.data.armor === a.id;
      const max = ARMOR_RULES.maxLevel;
      const next = owned && lvl < max ? a.upgrade[lvl - 1] : undefined;
      const actions: Action[] = [];
      if (!owned) actions.push({ label: 'Buy', cost: a.cost, enabled: save.canAfford(a.cost), run: () => this.buy(a.cost, () => ((save.data.armors[a.id] = 1), (save.data.armor = a.id)), a.id) });
      else if (!worn) actions.push({ label: 'Wear', enabled: true, run: () => this.equip(() => (save.data.armor = a.id), a.id) });
      else actions.push({ label: 'EQUIPPED', enabled: false, note: 'worn now', run: () => {} });
      if (next) actions.push({ label: `Upgrade to level ${lvl + 1}`, cost: next, enabled: save.canAfford(next), run: () => this.buy(next, () => (save.data.armors[a.id] = lvl + 1), a.id) });
      const shown = Math.max(1, lvl);
      const stats = [`${STAT_LABEL[a.stat](armorValue(a.id, shown))}${lvl < max ? `  (next: ${armorValue(a.id, shown + (owned ? 1 : 0))})` : ''}`, `+${shown * ARMOR_RULES.healthPerLevel} max health (armor level)`];
      return {
        id: a.id,
        label: worn ? `* ${a.name}` : a.name,
        sub: worn ? 'EQUIPPED' : owned ? `level ${lvl}` : shortCost(a.cost),
        color: worn ? '#FFC060' : owned ? undefined : '#B8A888',
        title: a.name,
        desc: a.desc,
        stats,
        pips: owned ? [lvl, max] : undefined,
        preview: () => this.previewRakan(a.id),
        actions,
      };
    });
  }

  private weaponItems(): Item[] {
    const out: Item[] = [];
    for (let tier = 0; tier < 3; tier++) {
      for (const wid of WEAPON_ORDER) {
        const v = VERSIONS.filter((x) => x.weapon === wid)[tier]!;
        const w = WEAPONS[wid]!;
        const found = save.hasWeapon(wid);
        const owned = save.hasVersion(v.id);
        const eq = save.versionOf(wid) === v.id;
        const actions: Action[] = [];
        if (found) {
          if (!owned) actions.push({ label: 'Forge', cost: v.cost, enabled: save.canAfford(v.cost), run: () => this.buy(v.cost, () => (save.data.versions.push(v.id), (save.data.equipped[wid] = v.id)), v.id) });
          else if (!eq) actions.push({ label: 'Equip', enabled: true, run: () => this.equip(() => (save.data.equipped[wid] = v.id), v.id) });
          else actions.push({ label: 'EQUIPPED', enabled: false, note: 'in hand', run: () => {} });
          // family upgrades (shared by every version: decision D1)
          for (const k of ['damage', 'speed', 'ammo'] as const) {
            const u = w.upgrades[k];
            if (!u) continue;
            const lv = save.weaponLevel(wid, k);
            if (lv >= u.costs.length) continue;
            const cost = { gold: u.costs[lv]! };
            const name = k === 'ammo' ? 'Quiver' : k === 'damage' ? 'Damage' : 'Speed';
            actions.push({
              label: `Upgrade ${name}  ${lv}>${lv + 1}`,
              cost,
              enabled: save.canAfford(cost),
              run: () => this.buy(cost, () => ((save.data.weaponLevels[wid] ??= { damage: 0, speed: 0, ammo: 0 })[k] = lv + 1), v.id),
            });
          }
        }
        const dl = save.weaponLevel(wid, 'damage');
        const sl = save.weaponLevel(wid, 'speed');
        const stats = found
          ? [
              `Damage +${Math.round(dl * w.upgrades.damage.perLevel * 100)}%   Speed +${Math.round(sl * w.upgrades.speed.perLevel * 100)}%   (whole ${w.name.split(' ').pop()} family)`,
              ...(w.upgrades.ammo ? [`Quiver +${save.weaponLevel(wid, 'ammo')} javelins`] : []),
              `Special: ${w.special.name} (${w.special.cooldownMs / 1000}s). ${w.special.desc}`,
            ]
          : [`Not found yet: ${w.where ?? 'somewhere in World 1'}.`];
        out.push({
          id: v.id,
          label: eq ? `* ${shortName(v)}` : shortName(v),
          sub: !found ? 'locked' : eq ? 'EQUIPPED' : owned ? 'owned' : shortCost(v.cost),
          color: eq ? '#FFC060' : found ? undefined : '#6e6a7a',
          title: v.name,
          desc: v.desc,
          stats,
          preview: () => this.previewIcon(w.icon, found ? v.tint : 0x444455),
          actions,
        });
      }
    }
    return out;
  }

  private abilityItems(): Item[] {
    const items: Item[] = ABILITIES.map((a) => {
      const lvl = abilityLevel(a.id);
      const owned = lvl > 0;
      const max = ABILITY_RULES.maxLevel;
      const slot = save.data.slots.indexOf(a.id);
      const actions: Action[] = [];
      if (!owned) actions.push({ label: 'Learn', cost: a.cost, enabled: save.canAfford(a.cost), run: () => this.buy(a.cost, () => (save.data.abilities[a.id] = 1), a.id) });
      else {
        for (const s of [0, 1] as const) {
          if (s === 1 && !save.data.slot2) continue;
          if (slot === s) actions.push({ label: `Remove from slot ${s + 1}`, enabled: true, run: () => this.equip(() => (save.data.slots[s] = null), a.id) });
          else actions.push({ label: `Equip in slot ${s + 1} [${s ? 'G' : 'F'}]`, enabled: true, run: () => this.equip(() => this.slot(a.id, s), a.id) });
        }
        const next = lvl < max ? a.upgrade[lvl - 1] : undefined;
        if (next) actions.push({ label: `Upgrade to level ${lvl + 1}`, cost: next, enabled: save.canAfford(next), run: () => this.buy(next, () => (save.data.abilities[a.id] = lvl + 1), a.id) });
      }
      const stats: string[] = [];
      const L = Math.max(1, lvl);
      if (a.damage) stats.push(`Damage ${(a.damage + (a.perLevel ?? 0) * (L - 1)).toFixed(1)}`);
      if (a.durationMs) stats.push(`Shield ${((a.durationMs + (a.perLevelMs ?? 0) * (L - 1)) / 1000).toFixed(1)} s`);
      stats.push(a.usesAsh ? 'Uses the full Resolve meter' : `Cooldown ${a.cooldownMs / 1000} s`);
      stats.push(`Slot 1: ${abilityName(save.data.slots[0])}   Slot 2: ${save.data.slot2 ? abilityName(save.data.slots[1]) : 'locked'}`);
      return {
        id: a.id,
        label: slot >= 0 ? `* ${a.name}` : a.name,
        sub: slot >= 0 ? `SLOT ${slot + 1}` : owned ? `level ${lvl}` : shortCost(a.cost),
        color: slot >= 0 ? '#FFC060' : owned ? undefined : '#B8A888',
        title: a.name,
        desc: a.desc,
        stats,
        pips: owned ? [lvl, max] : undefined,
        preview: () => this.previewAbility(a.id === 'veil' ? 8 : a.id === 'bolt' ? 7 : 9),
        actions,
      };
    });
    if (!save.data.slot2) {
      const c = ABILITY_RULES.slot2Cost;
      items.push({
        id: 'slot2',
        label: 'Second slot',
        sub: shortCost(c),
        color: '#B8A888',
        title: 'Second ability slot',
        desc: 'Carry two abilities at once (second one on G / the lower button).',
        stats: [],
        preview: () => this.previewGlow(0xffc060),
        actions: [{ label: 'Unlock', cost: c, enabled: save.canAfford(c), run: () => this.buy(c, () => (save.data.slot2 = true), 'slot2') }],
      });
    }
    return items;
  }

  private slot(id: string, s: 0 | 1): void {
    const other = s === 0 ? 1 : 0;
    if (save.data.slots[other] === id) save.data.slots[other] = save.data.slots[s];
    save.data.slots[s] = id;
  }

  private companionItems(): Item[] {
    const frames: Record<string, number> = { falcon: 0, saluki: 2, fox: 6 };
    return COMPANIONS.map((c) => {
      const lvl = save.data.companions[c.id] ?? 0;
      const owned = lvl > 0;
      const along = save.data.companion === c.id;
      const max = COMPANION_RULES.maxLevel;
      const actions: Action[] = [];
      if (!owned) actions.push({ label: 'Befriend', cost: c.cost, enabled: save.canAfford(c.cost), run: () => this.buy(c.cost, () => ((save.data.companions[c.id] = 1), (save.data.companion = c.id)), c.id) });
      else if (!along) actions.push({ label: 'Take along', enabled: true, run: () => this.equip(() => (save.data.companion = c.id), c.id) });
      else actions.push({ label: 'Leave behind', enabled: true, run: () => this.equip(() => (save.data.companion = null), c.id) });
      const next = owned && lvl < max ? c.upgrade[lvl - 1] : undefined;
      if (next) actions.push({ label: `Upgrade to level ${lvl + 1}`, cost: next, enabled: save.canAfford(next), run: () => this.buy(next, () => (save.data.companions[c.id] = lvl + 1), c.id) });
      const L = Math.max(1, lvl);
      const stats: string[] = [];
      if (c.damage) stats.push(`Damage ${(c.damage + (c.perLevel ?? 0) * (L - 1)).toFixed(2)}`);
      if (c.cooldownMs) stats.push(`Every ${((c.cooldownMs + (c.perLevelMs ?? 0) * (L - 1)) / 1000).toFixed(1)} s`);
      if (c.radius) stats.push(`Gathers gold within ${c.radius + (c.perLevelRadius ?? 0) * (L - 1)} px`);
      if (c.findChance) stats.push(`${Math.round(((c.findChance ?? 0) + (c.perLevelChance ?? 0) * (L - 1)) * 100)}% chance of extra gold from foes`);
      return {
        id: c.id,
        label: along ? `* ${c.name}` : c.name,
        sub: along ? 'WITH YOU' : owned ? `level ${lvl}` : shortCost(c.cost),
        color: along ? '#FFC060' : owned ? undefined : '#B8A888',
        title: c.name,
        desc: c.desc,
        stats,
        pips: owned ? [lvl, max] : undefined,
        preview: () => this.previewCompanion(frames[c.id] ?? 0),
        actions,
      };
    });
  }

  // ------------------------------------------------------------------ flow

  private equip(fn: () => void, focus: string): void {
    fn();
    sfx('equip');
    this.refresh(focus);
  }

  private switchTab(t: Tab): void {
    if (t === this.tab) return;
    sfx('click');
    this.scene.restart({ tab: t });
  }

  private refresh(focus: string): void {
    save.save();
    this.scene.restart({ tab: this.tab, focus });
  }

  private play(i: number): void {
    this.cameras.main.fadeOut(180, 14, 16, 28);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => { const t = levelTarget({ levelIndex: i }); this.scene.start(t.scene, t.data); });
  }

  private async offering(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    let ok: boolean;
    try {
      ok = await services.ads.showRewarded();
    } finally {
      this.busy = false;
    }
    if (ok) {
      ShopScene.lastAdAt = performance.now();
      save.data.gold += ADS.offeringGold;
      sfx('buy');
    }
    this.refresh(this.focusId);
  }
}

/** Compact price for grid tiles: "400g 2s". */
function shortCost(c: Cost): string {
  const p: string[] = [];
  if (c.gold) p.push(`${c.gold}g`);
  if (c.shards) p.push(`${c.shards}s`);
  return p.join(' ') || 'free';
}
