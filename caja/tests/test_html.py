"""El archivo de entrada local debe funcionar sin servidor."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from compilar import WEB, render


class EntradaLocal(unittest.TestCase):
    def test_index_autocontenido(self):
        html = (WEB / 'index.html').read_text(encoding='utf8')
        self.assertEqual(html, render(), 'Regenerá la entrada local con python3 caja/compilar.py')
        for marker in ('/*STYLE*/', '/*FONT*/', '<!--CAMERA-->', '/*DATA*/', '/*SCRIPT*/'):
            self.assertNotIn(marker, html)
        for asset in ('@font-face', 'const film =', 'function demo()', 'function home('):
            self.assertIn(asset, html)
