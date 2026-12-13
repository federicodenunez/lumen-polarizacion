# Polarización · Un LED fuera por vez

**13/16 aciertos (81,25 %)** · Control con etiquetas mezcladas 8/16 (50 %).

TabPFN v3.5 · 13 filtros · 160 variables (PPV, MPV, MIPV_X, MIPV_Y) · 8 estimadores · Semilla 0.

En cada partición se entrenó con 14 muestras de 7 LED. Se reservaron H y V del LED restante. Los umbrales se eligieron solo con las muestras de entrenamiento.

| LED reservado | Predicción para H | P(V) para H | Predicción para V | P(V) para V | Aciertos | Control |
|---|---|---|---|---|---|---|
| 1 | V | 51,42 % | V | 52,75 % | 1/2 | 1/2 |
| 2 | H | 43 % | H | 47,4 % | 1/2 | 1/2 |
| 3 | H | 36,08 % | V | 60,88 % | 2/2 | 1/2 |
| 4 | H | 49,97 % | V | 52,89 % | 2/2 | 2/2 |
| 5 | H | 48,96 % | V | 59,32 % | 2/2 | 0/2 |
| 6 | H | 49,06 % | V | 50,79 % | 2/2 | 1/2 |
| 7 | H | 42,2 % | H | 49,34 % | 1/2 | 1/2 |
| 8 | H | 46,68 % | V | 57,26 % | 2/2 | 1/2 |

El modelo predice V si P(V) alcanza el 50 %. Cada par conserva una H y una V en el control. Se usó una sola mezcla, con las mismas variables y posiciones que en la prueba real.

Una sola vuelta. Los cambios de iluminación entre tandas pueden afectar el resultado. Para comprobar que se reconoce la polarización, repetí el montaje y evaluá una segunda vuelta independiente.

Tiempo total de 31.1 s en cpu.
