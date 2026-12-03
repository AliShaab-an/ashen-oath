"""Runs the pixel-art-studio quality checks on 1:1 sprite strips, frame by frame.

The bundled quality_check.py auto-detects "upscaled" images, which misfires on small 1:1 strips
(transparent padding looks like uniform blocks and 32px-high strips crash it). This wrapper calls
its individual checks directly on the raw pixels instead.

Usage: python scripts/check-sprites.py FRAME_W strip.png [strip2.png ...]
"""
import importlib.util
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SKILL = Path(__file__).resolve().parent.parent / '.claude' / 'skills' / 'pixel-art-studio' / 'scripts'
spec = importlib.util.spec_from_file_location('quality_check', SKILL / 'quality_check.py')
qc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(qc)

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pixlib  # noqa: E402

LINES = {tuple(m.line) for m in pixlib._mats.values()}


def strip_outline(a):
    """Removes the 1px selective outline (line colours touching transparency). The bundled pillow
    check reads any dark outline as 'dark border, light centre', contradicting the skill's own
    rule that outlines are darker than the darkest object pixel; checked on the inner shape."""
    b = a.copy()
    h, w = a.shape[:2]
    for y in range(h):
        for x in range(w):
            if a[y, x, 3] and tuple(a[y, x, :3]) in LINES:
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = y + dy, x + dx
                    if not (0 <= ny < h and 0 <= nx < w) or a[ny, nx, 3] == 0:
                        b[y, x, 3] = 0
                        break
    return b


fw = int(sys.argv[1])
worst = 100
for path in sys.argv[2:]:
    arr = np.array(Image.open(path).convert('RGBA'))
    n = arr.shape[1] // fw
    scores, issues, warns = [], set(), set()
    for i in range(n):
        frame = arr[:, i * fw:(i + 1) * fw]
        findings = {
            'palette': qc.check_palette(frame),
            'orphans': qc.check_orphan_pixels(frame),
            'doublies': qc.check_doublies(frame),
            'pillow_shading': qc.check_pillow_shading(strip_outline(frame)),
            'hue_rotation': qc.check_hue_rotation(frame),
            'anti_aa_slop': qc.check_anti_aa_slop(frame),
            'silhouette': qc.check_silhouette_readability(frame),
        }
        s = qc.score_findings(findings)
        scores.append(s['score'])
        issues.update(s['issues'])
        warns.update(s['warnings'])
    worst = min(worst, min(scores))
    print(f"{Path(path).name:30} frames={n:2} score min={min(scores):3} avg={sum(scores)/n:5.1f}")
    for t in sorted(issues):
        print('    ISSUE:', t)
    for t in sorted(warns):
        print('    warn: ', t)
print('worst frame score:', worst)
