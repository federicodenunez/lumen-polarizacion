# Polarización · Un LED fuera por vez

**11/16 aciertos (68,75 %)** · Control con etiquetas mezcladas 10/16 (62,5 %).

TabPFN v3.5 · 10 filtros · 40 variables (PPV) · 8 estimadores · Semilla 0.

En cada partición se entrenó con 14 muestras de 7 LED. Se reservaron H y V del LED restante. Los umbrales se eligieron solo con las muestras de entrenamiento.

| LED reservado | Predicción para H | P(V) para H | Predicción para V | P(V) para V | Aciertos | Control |
|---|---|---|---|---|---|---|
| 1 | V | 50,91 % | V | 50,89 % | 1/2 | 0/2 |
| 2 | V | 50,55 % | V | 51,28 % | 1/2 | 1/2 |
| 3 | H | 49,46 % | V | 50,09 % | 2/2 | 2/2 |
| 4 | H | 49,51 % | V | 50,13 % | 2/2 | 2/2 |
| 5 | H | 49,96 % | H | 49,97 % | 1/2 | 1/2 |
| 6 | V | 50,77 % | V | 50,93 % | 1/2 | 2/2 |
| 7 | H | 36,34 % | H | 41,03 % | 1/2 | 1/2 |
| 8 | H | 49,08 % | V | 51,49 % | 2/2 | 1/2 |

El modelo predice V si P(V) alcanza el 50 %. Cada par conserva una H y una V en el control. Se usó una sola mezcla, con las mismas variables y posiciones que en la prueba real.

Una sola vuelta. Los cambios de iluminación entre tandas pueden afectar el resultado. Para comprobar que se reconoce la polarización, repetí el montaje y evaluá una segunda vuelta independiente.

Tiempo total de 16.1 s en cpu.
