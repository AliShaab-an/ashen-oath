// Post-build step: Vite copies ALL of public/ into dist/, including raw art packs
// (aseprite files, previews, unused sprites). Keep only the files the game actually loads:
// every "*.png" path mentioned in src/data/assets.ts, plus maps/*.json referenced by levels.json.
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist/assets');
const src = fs.readFileSync('src/data/assets.ts', 'utf8');
const keep = new Set();
// Direct string literals + the template-literal prefixes used in assets.ts
const prefixes = {};
for (const m of src.matchAll(/const (\w+) = '([^']*)';/g)) prefixes[m[1]] = m[2];
for (const m of src.matchAll(/`\$\{(\w+)\}([^`]*\.png)`/g)) keep.add((prefixes[m[1]] ?? '') + m[2]);
for (const m of src.matchAll(/'([^']+\.png)'/g)) keep.add(m[1]);
const levels = JSON.parse(fs.readFileSync('src/data/levels.json', 'utf8'));
for (const l of levels) keep.add(`maps/${l.map}`);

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
      if (keep.has(rel)) kept++;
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
