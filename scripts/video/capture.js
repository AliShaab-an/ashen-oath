// Scripted, frame-perfect gameplay capture for the preview videos.
// Paste into the dev page console (window size 16:9 so the game is 384x216) while
// `node scripts/video/frame-server.mjs <dir>` runs; then `python scripts/video/make-videos.py <dir>`.
// Sets window.__cap = { done, frames, error }.
(async () => {
  const g = window.__game;
  const S = window.__save;
  window.__cap = { done: false, frames: 0, error: '' };
  try {
    S.data.weapons = ['khopesh', 'maul', 'javelins'];
    S.data.versions = ['khopesh', 'maul', 'javelins', 'khopesh_ember'];
    S.data.equipped = { khopesh: 'khopesh_ember' };
    S.data.companions = { wisp: 2 };
    S.data.companion = 'wisp';
    S.data.armors = { oathguard: 1, wraith: 2 };
    S.data.armor = 'wraith';
    g.loop.sleep();
    // tweens normally run on the wall clock: give them the same fixed step as the game
    for (const sc of g.scene.scenes) sc.sys.tweens.getDelta = () => 16.667;
    let t = performance.now();
    let fi = 0;
    const meta = [];
    const gs = () => g.scene.getScene('Game');
    const step = (n) => {
      for (let k = 0; k < n; k++) {
        t += 16.667;
        g.step(t, 16.667);
      }
    };
    const frame = async () => {
      step(2);
      const s = gs();
      const p = s && s.sys.isActive() ? s.player : null;
      meta.push(p ? { px: p.x - s.cameras.main.scrollX } : null);
      await fetch('http://localhost:5197/frame?i=' + fi, { method: 'POST', body: g.canvas.toDataURL('image/png') });
      fi++;
      window.__cap.frames = fi;
    };
    const hold = (acts, on) => acts.forEach((a) => gs().controls.setTouch(a, on));
    const frames = async (n, acts = []) => {
      hold(acts, true);
      for (let i = 0; i < n; i++) await frame();
      hold(acts, false);
    };
    const until = async (cond, max, acts = []) => {
      hold(acts, true);
      for (let i = 0; i < max && !cond(); i++) await frame();
      hold(acts, false);
    };
    const tap = async (a, n = 2) => frames(n, [a]);
    const start = (i) => {
      for (const sc of g.scene.getScenes(true)) g.scene.stop(sc.scene.key);
      g.scene.start('Game', { levelIndex: i });
      step(30);
      gs().player.godMode = true;
    };
    const P = () => gs().player;
    const place = (x, y) => {
      P().arcade.reset(x, y);
      gs().cameras.main.centerOn(x, y);
      step(12);
    };

    // A. wake up and run
    start(0);
    await frames(40, ['right']);
    await frames(6, ['right', 'jump']);
    await frames(30, ['right']);

    // B. parry a husk, then the critical counter
    const husk = gs().enemies.find((e) => e.def.kind === 'husk');
    place(husk.x - 70, husk.y);
    await until(() => Math.abs(husk.x - P().x) < 34, 60, ['right']);
    await until(() => husk.ai === 'windup' && husk.until - gs().now < 110, 90);
    await tap('parry', 3);
    await frames(10);
    for (let i = 0; i < 3; i++) await frames(6, ['attack']);
    await frames(24);

    // C. deflect an arrow home to its archer
    const archer = gs().enemies.find((e) => e.def.kind === 'archer');
    place(archer.x - 90, archer.y + 32);
    P().facing = 1;
    await until(() => gs().arrows.getChildren().some((a) => a.active && !a.reflected && Math.abs(a.x - P().x) < 30), 120);
    await tap('parry', 3);
    await until(() => !archer.alive, 50);
    await frames(20);

    // D. down strike bounce
    const h2 = gs().enemies.find((e) => e.def.kind === 'husk' && e.alive && e !== husk && Math.abs(e.x - 73 * 16) < 40) ?? gs().enemies.find((e) => e.def.kind === 'husk' && e.alive);
    place(h2.x - 6, h2.y - 80);
    await frames(4);
    await frames(10, ['down', 'attack']);
    await frames(8, ['right']);
    await frames(16);

    // E. Spinning Slash in a crowd, then a dash
    const group = gs().enemies.filter((e) => e.def.kind === 'husk' && e.alive).sort((a, b) => b.x - a.x);
    const target = group[0] ?? h2;
    place(target.x - 28, target.y);
    await frames(8);
    await tap('special', 3);
    await frames(26);
    await tap('dash', 2);
    await frames(10);
    await frames(12, ['attack']);
    await frames(16);

    // F. a secret: double jump to a ledge, walk through a fake wall, open the gilded chest
    const z = gs().secretZones[1];
    place(z.rect.x - 60, z.rect.bottom + 64);
    await frames(3, ['jump']);
    await frames(7, ['right']);
    await frames(3, ['right', 'jump']);
    await frames(8, ['right']);
    if (!P().grounded || P().y > z.rect.bottom + 4) place(z.rect.x - 24, z.rect.bottom);
    await until(() => z.found && gs().chests.some((c) => c.opened && c.secret), 70, ['right']);
    await frames(40);

    // G. Ash Strike
    const crowd = gs().enemies.find((e) => e.alive && e.def.kind !== 'boss');
    if (crowd) place(crowd.x - 30, crowd.y);
    gs().ash = 100;
    await frames(6);
    await tap('ability1', 3);
    await frames(45);

    await fetch('http://localhost:5197/meta', { method: 'POST', body: JSON.stringify(meta) });
    g.loop.wake();
  } catch (e) {
    window.__cap.error = String(e && e.stack ? e.stack : e);
  }
  window.__cap.done = true;
})();
