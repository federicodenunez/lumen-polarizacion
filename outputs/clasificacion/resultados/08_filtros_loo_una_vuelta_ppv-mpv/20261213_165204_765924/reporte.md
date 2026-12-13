# Polarización · Un LED fuera por vez

**9/16 aciertos (56,25 %)** · Control con etiquetas mezcladas 9/16 (56,25 %).

TabPFN v3.5 · 8 filtros · 80 variables (PPV, MPV) · 8 estimadores · Semilla 0.

En cada partición se entrenó con 14 muestras de 7 LED. Se reservaron H y V del LED restante. Los umbrales se eligieron solo con las muestras de entrenamiento.

| LED reservado | Predicción para H | P(V) para H | Predicción para V | P(V) para V | Aciertos | Control |
|---|---|---|---|---|---|---|
| 1 | H | 49,69 % | H | 49,92 % | 1/2 | 1/2 |
| 2 | H | 47,65 % | H | 48,22 % | 1/2 | 1/2 |
| 3 | H | 49,42 % | V | 50,28 % | 2/2 | 1/2 |
| 4 | V | 51,08 % | V | 51,32 % | 1/2 | 1/2 |
| 5 | V | 52,45 % | V | 52,19 % | 1/2 | 1/2 |
| 6 | V | 50,97 % | V | 50,92 % | 1/2 | 2/2 |
| 7 | H | 48,45 % | H | 47,11 % | 1/2 | 1/2 |
| 8 | H | 48,73 % | H | 49,62 % | 1/2 | 1/2 |

El modelo predice V si P(V) alcanza el 50 %. Cada par conserva una H y una V en el control. Se usó una sola mezcla, con las mismas variables y posiciones que en la prueba real.

Una sola vuelta. Los cambios de iluminación entre tandas pueden afectar el resultado. Para comprobar que se reconoce la polarización, repetí el montaje y evaluá una segunda vuelta independiente.

Tiempo total de 22.3 s en cpu.
