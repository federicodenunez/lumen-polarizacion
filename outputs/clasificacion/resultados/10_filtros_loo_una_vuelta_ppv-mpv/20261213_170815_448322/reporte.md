# Polarización · Un LED fuera por vez

**11/16 aciertos (68,75 %)** · Control con etiquetas mezcladas 7/16 (43,75 %).

TabPFN v3.5 · 10 filtros · 80 variables (PPV, MPV) · 8 estimadores · Semilla 0.

En cada partición se entrenó con 14 muestras de 7 LED. Se reservaron H y V del LED restante. Los umbrales se eligieron solo con las muestras de entrenamiento.

| LED reservado | Predicción para H | P(V) para H | Predicción para V | P(V) para V | Aciertos | Control |
|---|---|---|---|---|---|---|
| 1 | V | 50,15 % | V | 50,14 % | 1/2 | 1/2 |
| 2 | H | 46,82 % | H | 46,53 % | 1/2 | 1/2 |
| 3 | V | 50,63 % | V | 51,17 % | 1/2 | 1/2 |
| 4 | H | 49,52 % | V | 50 % | 2/2 | 1/2 |
| 5 | H | 49,79 % | V | 50,27 % | 2/2 | 0/2 |
| 6 | V | 52,11 % | V | 50,21 % | 1/2 | 1/2 |
| 7 | H | 47,07 % | H | 48,23 % | 1/2 | 1/2 |
| 8 | H | 48,89 % | V | 51,13 % | 2/2 | 1/2 |

El modelo predice V si P(V) alcanza el 50 %. Cada par conserva una H y una V en el control. Se usó una sola mezcla, con las mismas variables y posiciones que en la prueba real.

Una sola vuelta. Los cambios de iluminación entre tandas pueden afectar el resultado. Para comprobar que se reconoce la polarización, repetí el montaje y evaluá una segunda vuelta independiente.

Tiempo total de 22.3 s en cpu.
