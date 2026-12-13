"""Ejecutar con python -m unittest discover -s clasificacion desde la carpeta de los lanzadores."""
import unittest

import numpy as np

from clasificar import GRUPOS, coordenadas, estadisticas, features


class PruebaVariables(unittest.TestCase):
    def test_mascara_directa(self):
        # Los ejes, el conteo de empates y los casos de máscara llena y vacía son observables.
        for im in (np.array([[0, 5, 5, 70], [255, 6, 8, 0]], dtype=np.uint8),
                   np.zeros((1, 3), dtype=np.uint8),
                   np.random.default_rng(4).integers(0, 256, size=(17, 25), dtype=np.uint8)):
            tabla = estadisticas(im, coordenadas(im.shape))
            esperada = []
            for u in range(257):
                mask = im > u - 0.5
                y, x = np.nonzero(mask)
                esperada.append([mask.mean(), im[mask].mean(), x.mean(), y.mean()] if x.size
                                else [0, 0, -1, -1])
            np.testing.assert_allclose(tabla, esperada, atol=1e-12, rtol=0)

    def test_separacion_y_receta(self):
        rng = np.random.default_rng(12)
        imgs = rng.integers(0, 256, size=(16, 8, 4, 7), dtype=np.uint8)
        xy = coordenadas((4, 7))
        valores = np.array([[estadisticas(im, xy) for im in fila] for fila in imgs])
        train = np.array([i for i in range(16) if i not in (0, 8)])
        def extraer(datos, modo):
            return features(datos, train, 40, np.random.default_rng(0), GRUPOS[modo])

        completo, receta = extraer(valores, "todas")
        self.assertEqual(completo.shape, (16, 160))
        self.assertTrue(all(r["ref"] in train for r in receta))
        np.testing.assert_array_equal(np.bincount([r["filtro"] for r in receta[:40]]), [5] * 8)
        for modo in GRUPOS:
            X, rec = extraer(valores, modo)
            indices = [i for i, r in enumerate(receta) if r["tipo"] in GRUPOS[modo]]
            self.assertEqual(rec, [receta[i] for i in indices])
            np.testing.assert_array_equal(X, completo[:, indices])
        valores[[0, 8]] = 0
        nuevo, nueva_receta = extraer(valores, "todas")
        self.assertEqual(nueva_receta, receta)
        np.testing.assert_array_equal(nuevo[train], completo[train])


if __name__ == "__main__":
    unittest.main()
