# Polarización · Un LED fuera por vez

**12/16 aciertos (75 %)** · Control con etiquetas mezcladas 7/16 (43,75 %).

TabPFN v3.5 · 10 filtros · 160 variables (PPV, MPV, MIPV_X, MIPV_Y) · 8 estimadores · Semilla 0.

En cada partición se entrenó con 14 muestras de 7 LED. Se reservaron H y V del LED restante. Los umbrales se eligieron solo con las muestras de entrenamiento.

| LED reservado | Predicción para H | P(V) para H | Predicción para V | P(V) para V | Aciertos | Control |
|---|---|---|---|---|---|---|
| 1 | V | 50,78 % | V | 51,28 % | 1/2 | 1/2 |
| 2 | H | 47,22 % | H | 49,29 % | 1/2 | 1/2 |
| 3 | H | 47,99 % | V | 51,88 % | 2/2 | 1/2 |
| 4 | H | 48,88 % | V | 51,72 % | 2/2 | 1/2 |
| 5 | H | 45,8 % | V | 56,65 % | 2/2 | 0/2 |
| 6 | H | 48,58 % | V | 50,28 % | 2/2 | 1/2 |
| 7 | H | 34,12 % | H | 38,24 % | 1/2 | 1/2 |
| 8 | V | 55,2 % | V | 61,06 % | 1/2 | 1/2 |

El modelo predice V si P(V) alcanza el 50 %. Cada par conserva una H y una V en el control. Se usó una sola mezcla, con las mismas variables y posiciones que en la prueba real.

Una sola vuelta. Los cambios de iluminación entre tandas pueden afectar el resultado. Para comprobar que se reconoce la polarización, repetí el montaje y evaluá una segunda vuelta independiente.

Tiempo total de 34.8 s en cpu.
