"""Extrae 200 × 150 mediciones por foto a partir del filtro 01. Solo para regenerar la demo."""
import base64
import json
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent
data = {}
for pol in 'HV':
    data[pol] = []
    for led in range(1, 9):
        path = ROOT.parent / 'outputs' / 'Dataset' / 'fotos' / f'filtro01_pol{pol}_pos{led}.png'
        with Image.open(path) as image:
            a = np.asarray(image)
            grid = a.reshape(150, 8, 200, 8).mean(axis=(1, 3)).round().astype('uint8')
            data[pol].append(base64.b64encode(grid.tobytes()).decode())
(ROOT / 'recursos' / 'demo.json').write_text(json.dumps(data))
