#!/usr/bin/env python3
"""Crop consumable PNGs to their real alpha content without repainting pixels.

The hand rig measures physical item size from the visible item, not arbitrary
transparent padding in the source canvas. Cropping here keeps every consumer
(cards, detail views and the puppet) on the same effective content geometry.
"""
from pathlib import Path
import json
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
results = []
for path in sorted((ROOT / 'icons' / 'consumables').glob('*.png')):
    with Image.open(path) as source:
        rgba = np.array(source.convert('RGBA'))
    original = rgba.copy()
    height, width = rgba.shape[:2]
    ys, xs = np.where(rgba[:, :, 3] > 8)
    if not len(xs):
        raise SystemExit(f'Consumable has no visible pixels: {path}')
    x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
    cropped = original[y0:y1, x0:x1]
    Image.fromarray(cropped, 'RGBA').save(path, format='PNG', optimize=True)
    # The just-written image must be pixel-identical to the source crop.
    actual = np.array(Image.open(path).convert('RGBA'))
    if not np.array_equal(actual, cropped):
        raise SystemExit(f'Pixel content changed unexpectedly: {path}')
    results.append({'file': path.name, 'from': [width, height], 'to': [x1-x0, y1-y0]})
print(json.dumps(results, ensure_ascii=False))
