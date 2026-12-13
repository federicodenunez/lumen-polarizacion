# Polarización · Un LED fuera por vez

**12/16 aciertos (75 %)** · Control con etiquetas mezcladas 7/16 (43,75 %).

TabPFN v3.5 · 8 filtros · 120 variables (PPV, MIPV_X, MIPV_Y) · 8 estimadores · Semilla 0.

En cada partición se entrenó con 14 muestras de 7 LED. Se reservaron H y V del LED restante. Los umbrales se eligieron solo con las muestras de entrenamiento.

| LED reservado | Predicción para H | P(V) para H | Predicción para V | P(V) para V | Aciertos | Control |
|---|---|---|---|---|---|---|
| 1 | H | 48,36 % | V | 50,08 % | 2/2 | 1/2 |
| 2 | H | 46,53 % | H | 48,1 % | 1/2 | 1/2 |
| 3 | H | 37 % | V | 57,05 % | 2/2 | 1/2 |
| 4 | V | 52,45 % | V | 63,53 % | 1/2 | 1/2 |
| 5 | H | 43,7 % | V | 66,05 % | 2/2 | 0/2 |
| 6 | H | 46,15 % | H | 48,55 % | 1/2 | 1/2 |
| 7 | H | 36,95 % | H | 39,1 % | 1/2 | 1/2 |
| 8 | H | 47,91 % | V | 50,09 % | 2/2 | 1/2 |

El modelo predice V si P(V) alcanza el 50 %. Cada par conserva una H y una V en el control. Se usó una sola mezcla, con las mismas variables y posiciones que en la prueba real.

Una sola vuelta. Los cambios de iluminación entre tandas pueden afectar el resultado. Para comprobar que se reconoce la polarización, repetí el montaje y evaluá una segunda vuelta independiente.

Tiempo total de 26.2 s en cpu.
