#!/usr/bin/env python3
"""Crop modification-part PNGs to visible alpha content, without repainting."""
from pathlib import Path
import json
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
rows = []
for path in sorted((ROOT / 'icons' / 'items').glob('mod_*.png')):
    with Image.open(path) as source:
        rgba = np.array(source.convert('RGBA'))
    height, width = rgba.shape[:2]
    ys, xs = np.where(rgba[:, :, 3] > 8)
    if not len(xs):
        raise SystemExit(f'Mod part has no visible pixels: {path}')
    x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
    cropped = rgba[y0:y1, x0:x1]
    Image.fromarray(cropped, 'RGBA').save(path, format='PNG', optimize=True)
    actual = np.array(Image.open(path).convert('RGBA'))
    if not np.array_equal(actual, cropped):
        raise SystemExit(f'Pixel content changed unexpectedly: {path}')
    rows.append({'file': path.name, 'from': [width, height], 'to': [x1-x0, y1-y0]})
print(json.dumps(rows, ensure_ascii=False))
