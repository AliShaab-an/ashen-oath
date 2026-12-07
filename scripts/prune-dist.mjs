// Post-build step: Vite copies ALL of public/ into dist/, including raw art packs
// (aseprite files, previews, unused sprites). Keep only the files the game actually loads.
// src/data/assets.ts builds some paths in code, so instead of parsing it we compile it with the
// TypeScript compiler and read the real IMAGES / BACKGROUND / SHEETS lists.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const dist = path.resolve('dist/assets');
const js = ts.transpileModule(fs.readFileSync('src/data/assets.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText;
const manifest = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const keep = new Set();
for (const list of [manifest.IMAGES, ...Object.values(manifest.BACKGROUNDS), manifest.SHEETS]) for (const a of list) keep.add(a.path);
// level maps: `map: 'xxx.json'` entries in src/data/index.ts
for (const m of fs.readFileSync('src/data/index.ts', 'utf8').matchAll(/map: '([^']+\.json)'/g)) keep.add(`maps/${m[1]}`);

let removed = 0;
let kept = 0;
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      walk(full);
      if (fs.readdirSync(full).length === 0) fs.rmdirSync(full);
    } else {
      const rel = path.relative(dist, full).split(path.sep).join('/');
      // the HD art (docs/ART_STYLE.md) is listed in src/hd/*.json, not in assets.ts: keep it all
      if (keep.has(rel) || rel.startsWith('hd/')) kept++;
      else {
        fs.rmSync(full);
        removed++;
      }
    }
  }
};
walk(dist);
const missing = [...keep].filter((k) => !fs.existsSync(path.join(dist, k)));
if (missing.length) {
  console.error('prune-dist: referenced assets missing:\n  ' + missing.join('\n  '));
  process.exit(1);
}
console.log(`prune-dist: kept ${kept} asset files, removed ${removed} unused`);
