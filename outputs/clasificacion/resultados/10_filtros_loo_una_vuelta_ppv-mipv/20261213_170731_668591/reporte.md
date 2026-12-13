# Polarización · Un LED fuera por vez

**10/16 aciertos (62,5 %)** · Control con etiquetas mezcladas 8/16 (50 %).

TabPFN v3.5 · 10 filtros · 120 variables (PPV, MIPV_X, MIPV_Y) · 8 estimadores · Semilla 0.

En cada partición se entrenó con 14 muestras de 7 LED. Se reservaron H y V del LED restante. Los umbrales se eligieron solo con las muestras de entrenamiento.

| LED reservado | Predicción para H | P(V) para H | Predicción para V | P(V) para V | Aciertos | Control |
|---|---|---|---|---|---|---|
| 1 | V | 50,98 % | V | 51,84 % | 1/2 | 1/2 |
| 2 | H | 44,72 % | H | 46,53 % | 1/2 | 1/2 |
| 3 | H | 48,05 % | V | 53,66 % | 2/2 | 1/2 |
| 4 | V | 52,16 % | V | 62,17 % | 1/2 | 1/2 |
| 5 | H | 47,69 % | V | 51,85 % | 2/2 | 0/2 |
| 6 | V | 50,82 % | V | 55,94 % | 1/2 | 2/2 |
| 7 | H | 35,59 % | H | 37,59 % | 1/2 | 1/2 |
| 8 | V | 52,38 % | V | 56,13 % | 1/2 | 1/2 |

El modelo predice V si P(V) alcanza el 50 %. Cada par conserva una H y una V en el control. Se usó una sola mezcla, con las mismas variables y posiciones que en la prueba real.

Una sola vuelta. Los cambios de iluminación entre tandas pueden afectar el resultado. Para comprobar que se reconoce la polarización, repetí el montaje y evaluá una segunda vuelta independiente.

Tiempo total de 26.9 s en cpu.
