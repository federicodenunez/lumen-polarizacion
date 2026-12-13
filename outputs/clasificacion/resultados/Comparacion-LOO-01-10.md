# Polarización con los filtros 01 a 10

**Con las 160 variables, TabPFN mantuvo 12 de 16 aciertos (75 %) y los 8 pares ordenados correctamente.** Con 10 filtros acertó las dos orientaciones de los LED 3, 4, 5 y 6. Con 8 filtros lo había hecho en los LED 2, 3, 4 y 6.

| Variables del modelo | Cantidad | 8 filtros | 10 filtros | Acierto con 10 | Control con 10 | Pares con 10 |
|---|---:|---:|---:|---:|---:|---:|
| [PPV](10_filtros_loo_una_vuelta_ppv/20261213_170758_738596/reporte.md) | 40 | 9/16 | 11/16 | 68,75 % | 10/16 | 7/8 |
| [PPV + MPV](10_filtros_loo_una_vuelta_ppv-mpv/20261213_170815_448322/reporte.md) | 80 | 9/16 | 11/16 | 68,75 % | 7/16 | 5/8 |
| [PPV + MIPV X e Y](10_filtros_loo_una_vuelta_ppv-mipv/20261213_170731_668591/reporte.md) | 120 | 12/16 | 10/16 | 62,5 % | 8/16 | 8/8 |
| [PPV + MPV + MIPV X e Y](10_filtros_loo_una_vuelta_todas/20261213_170656_576376/reporte.md) | 160 | 12/16 | 12/16 | 75 % | 7/16 | 8/8 |

El control usa una misma mezcla de las etiquetas dentro de cada par en las ocho particiones y en las cuatro configuraciones. Una sola mezcla sirve de referencia y no estima la significación estadística.

## Qué pasó en cada posición con las 160 variables

| LED reservado | P(V) en H | P(V) en V | Diferencia en puntos porcentuales | Aciertos individuales |
|---|---:|---:|---:|---:|
| 1 | 50,78 % | 51,28 % | +0,50 | 1/2 |
| 2 | 47,22 % | 49,29 % | +2,06 | 1/2 |
| 3 | 47,99 % | 51,88 % | +3,89 | 2/2 |
| 4 | 48,88 % | 51,72 % | +2,84 | 2/2 |
| 5 | 45,8 % | 56,65 % | +10,85 | 2/2 |
| 6 | 48,58 % | 50,28 % | +1,70 | 2/2 |
| 7 | 34,12 % | 38,24 % | +4,12 | 1/2 |
| 8 | 55,2 % | 61,06 % | +5,86 | 1/2 |

### Dos preguntas distintas

**Muestra individual.** Se predice V si el puntaje P(V) llega al 50 %. Se acertaron 6 de 8 horizontales y 6 de 8 verticales. Para el LED 1 ambas superaron el 50 % y el modelo predijo V dos veces. Para el LED 2 ambas quedaron por debajo y predijo H dos veces.

**Comparación exploratoria por pares.** Si se sabe que hay exactamente una H y una V por LED, se puede asignar V a la de mayor P(V). Las ocho parejas quedaron ordenadas correctamente. Esta comparación surgió al revisar los resultados y supone tener ambas muestras. En el LED 1 el margen fue de apenas 0,50 puntos porcentuales.

## Cómo se hizo la prueba

Se usaron 160 fotos reales de una vuelta. Cada una de las 16 muestras combina las diez fotos de un LED en una orientación. TabPFN v3.5 usó 8 estimadores y semilla 0. En cada partición se reservaron las dos orientaciones de un LED y se eligieron los 40 umbrales con las 14 muestras restantes. Las cuatro configuraciones de 10 filtros comparten las mismas selecciones. Se conservaron las 40 selecciones por partición, lo que cambia el reparto de 5 por filtro a 4 y genera nuevos umbrales. La comparación con 8 filtros incluye este cambio además de las fotos nuevas.

PPV es la fracción de píxeles por encima del umbral. MPV es la intensidad media original entre esos píxeles. MIPV X e Y son el promedio de sus columnas y filas desde cero, sin ponderar por intensidad. Cuando ningún píxel supera el umbral se registra 0 para PPV y MPV y −1 para cada coordenada. Esto ocurrió en 228 de las 5120 máscaras calculadas a lo largo de las ocho particiones.

**Control de calidad.** Las 160 fotos son únicas y coinciden con el registro de captura. Se mantuvieron las 46 con aviso de saturación (23 H y 23 V), incluidas 11 de los filtros nuevos. Los umbrales se verificaron contra los LED de entrenamiento y se contrastaron las cuatro medidas con 80 máscaras calculadas directamente sobre las fotos.

**Límite.** Todos los LED de una misma orientación y filtro comparten tanda. Un cambio de iluminación o de montaje entre tandas podría explicar parte del resultado. La próxima prueba es repetir la captura con una segunda vuelta independiente y evaluar en ella sin ajustar la regla de decisión.
