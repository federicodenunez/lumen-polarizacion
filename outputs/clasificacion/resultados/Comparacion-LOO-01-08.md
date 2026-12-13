# Polarización con los filtros 01 a 08

**El clasificador pasó de 9 a 12 aciertos sobre 16 muestras.** Al incorporar la posición media de los píxeles positivos alcanzó el 75 %. Agregar brillo medio mantuvo ese total, aunque cambió qué muestras acertó.

| Variables del modelo | Cantidad | Aciertos | Acierto individual | Control mezclado | Pares ordenados |
|---|---:|---:|---:|---:|---:|
| [PPV](08_filtros_loo_una_vuelta_ppv/20261213_165141_896131/reporte.md) | 40 | 9/16 | 56,25 % | 6/16 | 6/8 |
| [PPV + MPV](08_filtros_loo_una_vuelta_ppv-mpv/20261213_165204_765924/reporte.md) | 80 | 9/16 | 56,25 % | 9/16 | 5/8 |
| [PPV + MIPV X e Y](08_filtros_loo_una_vuelta_ppv-mipv/20261213_165227_135633/reporte.md) | 120 | 12/16 | 75 % | 7/16 | 8/8 |
| [PPV + MPV + MIPV X e Y](08_filtros_loo_una_vuelta_todas/20261213_165116_371279/reporte.md) | 160 | 12/16 | 75 % | 8/16 | 8/8 |

El control usa una misma mezcla de las etiquetas dentro de cada par en las ocho particiones y en las cuatro configuraciones. Una sola mezcla sirve de referencia y no estima la significación estadística.

## Qué pasó en cada posición con las 160 variables

| LED reservado | P(V) en H | P(V) en V | Diferencia en puntos porcentuales | Aciertos individuales |
|---|---:|---:|---:|---:|
| 1 | 48,53 % | 49,9 % | +1,37 | 1/2 |
| 2 | 48,22 % | 50,29 % | +2,07 | 2/2 |
| 3 | 38,67 % | 53,52 % | +14,85 | 2/2 |
| 4 | 48,64 % | 57,39 % | +8,75 | 2/2 |
| 5 | 51,77 % | 65,74 % | +13,98 | 1/2 |
| 6 | 49,45 % | 50,36 % | +0,92 | 2/2 |
| 7 | 42,46 % | 46,12 % | +3,66 | 1/2 |
| 8 | 56,11 % | 63,1 % | +6,99 | 1/2 |

### Dos preguntas distintas

**Muestra individual.** Se predice V si el puntaje P(V) llega al 50 %. Se acertaron 6 de 8 horizontales y 6 de 8 verticales. En el LED 1, por ejemplo, las dos quedaron por debajo del 50 % y el modelo respondió H en ambas.

**Comparación exploratoria por pares.** Si se sabe que hay exactamente una H y una V por LED, se puede asignar V a la de mayor P(V). Las ocho parejas quedaron ordenadas correctamente. Esta comparación surgió al revisar los resultados y supone tener ambas muestras. En el LED 6 el margen fue de apenas 0,92 puntos porcentuales.

## Cómo se hizo la prueba

Se usaron 128 fotos reales de una vuelta. Cada una de las 16 muestras combina las ocho fotos de un LED en una orientación. TabPFN v3.5 usó 8 estimadores y semilla 0. En cada partición se reservaron las dos orientaciones de un LED y se eligieron los 40 umbrales con las 14 muestras restantes. Las cuatro configuraciones comparten las mismas selecciones.

PPV es la fracción de píxeles por encima del umbral. MPV es la intensidad media original entre esos píxeles. MIPV X e Y son el promedio de sus columnas y filas desde cero, sin ponderar por intensidad. Cuando ningún píxel supera el umbral se registra 0 para PPV y MPV y −1 para cada coordenada. Esto ocurrió en 212 de las 5120 máscaras calculadas a lo largo de las ocho particiones.

**Límite.** Todos los LED de una misma orientación y filtro comparten tanda. Un cambio de iluminación o de montaje entre tandas podría explicar parte del resultado. La próxima prueba es repetir la captura con una segunda vuelta independiente y evaluar en ella sin ajustar la regla de decisión.
