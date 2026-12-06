import Phaser from 'phaser';

/**
 * ART STYLE TEST (debug, F9 in a level): swaps the pixels of a few textures for the chunky style-test
 * versions in assets/styletest/ (scripts/art/styletest.py) and back. The files have the same size as
 * the shipped ones, so sprites, animations and the tilemap keep working; only the GPU texture data is
 * replaced. Gameplay, levels and scale are untouched.
 */
const KEYS = [
  'rakan_idle',
  'rakan_run',
  'rakan_attack1',
  'sand_husk_idle',
  'sand_husk_move',
  'sand_husk_attack',
  'cursed_archer_idle',
  'cursed_archer_move',
  'cursed_archer_attack',
  'terrain',
  'backwall',
  'bg_city_near',
] as const;

const originals = new Map<string, CanvasImageSource>();
const alternates = new Map<string, HTMLImageElement>();
let on = false;
let loading: Promise<void> | null = null;

/** Style test is showing. */
export function styleTestOn(): boolean {
  return on;
}

function loadAlternates(): Promise<void> {
  loading ??= Promise.all(
    KEYS.map(
      (k) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            alternates.set(k, img);
            resolve();
          };
          img.onerror = () => {
            console.warn('[styletest] missing', k);
            resolve();
          };
          img.src = `assets/styletest/${k}.png`;
        }),
    ),
  ).then(() => undefined);
  return loading;
}

/** Upload `src` into the texture `key` (same size). */
function upload(game: Phaser.Game, key: string, src: CanvasImageSource): void {
  const tex = game.textures.get(key);
  const source = tex?.source[0];
  if (!source) return;
  const w = source.width;
  const h = source.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(src, 0, 0);
  const r = game.renderer;
  if (r instanceof Phaser.Renderer.WebGL.WebGLRenderer && source.glTexture) r.canvasToTexture(canvas, source.glTexture, true);
  source.image = canvas;
}

/** Toggle between the shipped art and the style test. Returns the new state. */
export async function toggleStyleTest(game: Phaser.Game): Promise<boolean> {
  await loadAlternates();
  on = !on;
  for (const base of KEYS) {
    // armour skins are runtime recolours named "<key>@<skin>": they show the plain style-test art
    const keys = [base, ...game.textures.getTextureKeys().filter((t) => t.startsWith(`${base}@`))];
    for (const k of keys) {
      const tex = game.textures.get(k);
      if (!tex?.source[0]) continue;
      if (!originals.has(k)) originals.set(k, tex.source[0].image as CanvasImageSource);
      const src = on ? alternates.get(base) : originals.get(k);
      if (src) upload(game, k, src);
    }
  }
  return on;
}
