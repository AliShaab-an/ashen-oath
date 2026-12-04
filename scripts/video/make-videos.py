"""Assembles the CrazyGames preview videos from captured 384x216 frames.

  landscape: 1920x1080 (16:9), frames upscaled x5 nearest-neighbour (crisp pixels)
  portrait : 720x1080 (2:3), a 144x216 window following Rakan, upscaled x5
Both open on the static cover (as CrazyGames asks), 30 fps, no audio, H.264.

Usage: python scripts/video/make-videos.py <framesDir>
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
frames_dir = Path(sys.argv[1])
OUT = ROOT / 'submission' / 'videos'
OUT.mkdir(parents=True, exist_ok=True)
COVERS = ROOT / 'submission' / 'covers'
FPS = 30
COVER_FRAMES = 15  # 0.5 s

meta = json.loads((frames_dir / 'meta.json').read_text())
frames = sorted(frames_dir.glob('f*.png'))
n = min(len(frames), len(meta))

# smooth the follow position for the portrait crop (no jitter, no jumps mid-clip)
xs = [m['px'] if m else 192 for m in meta[:n]]
smooth = []
for i in range(n):
    win = xs[max(0, i - 6): i + 7]
    smooth.append(sum(win) / len(win))


def encode(src: Path, name: str) -> None:
    out = OUT / name
    subprocess.run([
        'ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', str(src / '%05d.png'),
        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'slow', '-an', str(out),
    ], check=True)
    print(out, f'{out.stat().st_size / 1e6:.1f} MB')


with tempfile.TemporaryDirectory() as tmp:
    land, port = Path(tmp, 'land'), Path(tmp, 'port')
    land.mkdir()
    port.mkdir()
    cl = Image.open(COVERS / 'cover_1920x1080.png').convert('RGB')
    cp = Image.open(COVERS / 'cover_800x1200.png').convert('RGB').resize((720, 1080), Image.LANCZOS)
    k = 0
    for _ in range(COVER_FRAMES):
        cl.save(land / f'{k:05d}.png')
        cp.save(port / f'{k:05d}.png')
        k += 1
    for i in range(n):
        im = Image.open(frames[i]).convert('RGB')
        im.resize((1920, 1080), Image.NEAREST).save(land / f'{k:05d}.png')
        x0 = int(round(min(max(smooth[i] - 72, 0), 384 - 144)))
        im.crop((x0, 0, x0 + 144, 216)).resize((720, 1080), Image.NEAREST).save(port / f'{k:05d}.png')
        k += 1
    encode(land, 'ashen-oath-landscape-1920x1080.mp4')
    encode(port, 'ashen-oath-portrait-720x1080.mp4')
print(f'{k} frames = {k / FPS:.1f} s')
