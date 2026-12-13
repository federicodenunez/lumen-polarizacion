# Polarización · Un LED fuera por vez

**9/16 aciertos (56,25 %)** · Control con etiquetas mezcladas 6/16 (37,5 %).

TabPFN v3.5 · 8 filtros · 40 variables (PPV) · 8 estimadores · Semilla 0.

En cada partición se entrenó con 14 muestras de 7 LED. Se reservaron H y V del LED restante. Los umbrales se eligieron solo con las muestras de entrenamiento.

| LED reservado | Predicción para H | P(V) para H | Predicción para V | P(V) para V | Aciertos | Control |
|---|---|---|---|---|---|---|
| 1 | H | 49,15 % | V | 50,06 % | 2/2 | 1/2 |
| 2 | V | 51,13 % | V | 50,7 % | 1/2 | 0/2 |
| 3 | V | 50,11 % | V | 50,21 % | 1/2 | 1/2 |
| 4 | H | 49,85 % | V | 51,67 % | 2/2 | 1/2 |
| 5 | V | 50,87 % | V | 53,31 % | 1/2 | 0/2 |
| 6 | V | 51,42 % | V | 51,47 % | 1/2 | 1/2 |
| 7 | H | 47,31 % | H | 48,3 % | 1/2 | 1/2 |
| 8 | V | 54,38 % | H | 37,97 % | 0/2 | 1/2 |

El modelo predice V si P(V) alcanza el 50 %. Cada par conserva una H y una V en el control. Se usó una sola mezcla, con las mismas variables y posiciones que en la prueba real.

Una sola vuelta. Los cambios de iluminación entre tandas pueden afectar el resultado. Para comprobar que se reconoce la polarización, repetí el montaje y evaluá una segunda vuelta independiente.

Tiempo total de 22.4 s en cpu.
