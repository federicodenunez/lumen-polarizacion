# Polarización · Un LED fuera por vez

**12/16 aciertos (75 %)** · Control con etiquetas mezcladas 8/16 (50 %).

TabPFN v3.5 · 8 filtros · 160 variables (PPV, MPV, MIPV_X, MIPV_Y) · 8 estimadores · Semilla 0.

En cada partición se entrenó con 14 muestras de 7 LED. Se reservaron H y V del LED restante. Los umbrales se eligieron solo con las muestras de entrenamiento.

| LED reservado | Predicción para H | P(V) para H | Predicción para V | P(V) para V | Aciertos | Control |
|---|---|---|---|---|---|---|
| 1 | H | 48,53 % | H | 49,9 % | 1/2 | 1/2 |
| 2 | H | 48,22 % | V | 50,29 % | 2/2 | 1/2 |
| 3 | H | 38,67 % | V | 53,52 % | 2/2 | 2/2 |
| 4 | H | 48,64 % | V | 57,39 % | 2/2 | 1/2 |
| 5 | V | 51,77 % | V | 65,74 % | 1/2 | 0/2 |
| 6 | H | 49,45 % | V | 50,36 % | 2/2 | 1/2 |
| 7 | H | 42,46 % | H | 46,12 % | 1/2 | 1/2 |
| 8 | V | 56,11 % | V | 63,1 % | 1/2 | 1/2 |

El modelo predice V si P(V) alcanza el 50 %. Cada par conserva una H y una V en el control. Se usó una sola mezcla, con las mismas variables y posiciones que en la prueba real.

Una sola vuelta. Los cambios de iluminación entre tandas pueden afectar el resultado. Para comprobar que se reconoce la polarización, repetí el montaje y evaluá una segunda vuelta independiente.

Tiempo total de 53.9 s en cpu.
