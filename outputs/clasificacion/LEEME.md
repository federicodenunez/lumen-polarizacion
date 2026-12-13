# Clasificar las fotos de los LED

## Prueba rápida

En esta Mac, hacé doble clic en **Clasificar fotos.command**, junto a la carpeta Dataset. En Windows usá **Clasificar fotos.cmd** con Python 3.12 de 64 bits instalado. El primer inicio en otro equipo necesita internet para instalar paquetes y descargar los pesos.

La primera vez que falten los pesos se abre [Prior Labs](https://ux.priorlabs.ai/account/licenses). Iniciá sesión y revisá la licencia de TabPFN 3.5. Si corresponde a tu uso, aceptala en el navegador y volvé a la terminal. No guardes claves en los archivos del proyecto. El modelo se ejecuta en la computadora con las fotos locales. [Prior Labs documenta el acceso y las condiciones de los pesos](https://github.com/PriorLabs/TabPFN#license).

Para trasladarlo, copiá juntos los lanzadores, la carpeta clasificacion y la carpeta Dataset. Los pesos se gestionan por separado en cada equipo. En la Mac de captura se usa el entorno aislado que está en work/venv-clasificacion, separado del panel de la cámara.

## Qué lee y qué deja afuera

El programa lee Dataset/dataset.csv. Por ejemplo, fotos/filtro07_polV_pos3.png corresponde al filtro 07, vertical y LED 3. No hay que mover archivos al terminar cada tanda. Se usan solo los filtros con las 16 fotos guardadas. Las referencias oscuras y los controles con lente quedan fuera del clasificador original.

Cada fila es una combinación de LED y polarización. El modo rápido usa 5 LED para entrenar y 3 para evaluar. Con la semilla 0 reserva los LED 5, 6 y 8. El modo LOO usa 7 y reserva uno por vez. Ambos usan 8 estimadores de TabPFN v3.5 en CPU.

## Cómo se obtienen las 160 variables

En cada partición se eligen 40 combinaciones de filtro y umbral. Con 8 filtros son 5 por filtro. Para cada combinación, una foto de entrenamiento y un cuantil al azar fijan el umbral. Cada foto del mismo filtro se mide con ese umbral. Un píxel positivo es aquel cuya intensidad supera estrictamente el valor de `umbral_8bits` de la receta.

| Medida | Cálculo sobre la misma máscara |
|---|---|
| PPV | Proporción de píxeles positivos sobre el total de la foto |
| MPV | Media de la intensidad original de los positivos, en la escala de 0 a 255 |
| MIPV X | Media de las columnas de los positivos, desde 0 hacia la derecha |
| MIPV Y | Media de las filas de los positivos, desde 0 hacia abajo |

Cada positivo tiene el mismo peso para el cálculo de X e Y. El origen es la esquina superior izquierda. Si la máscara está vacía se guardan 0 para PPV y MPV y −1 para cada coordenada. `--umbrales` y `--features` indican la cantidad de selecciones, que se multiplica por la cantidad de medidas activas. La columna `umbral` conserva la escala original de la receta en torno a −1 y 1.

## Modos

Desde la carpeta que contiene el lanzador en la Mac, ejecutá una línea por vez según el objetivo.

| Objetivo | Comando |
|---|---|
| Verificar las etiquetas, leer las fotos y generar las tablas sin pesos | `./Clasificar\ fotos.command --verificar` |
| Probar localmente una partición | `./Clasificar\ fotos.command --rapido` |
| Ocho particiones con las 160 variables | `./Clasificar\ fotos.command --loo` |
| Repetir con las 40 PPV originales | `./Clasificar\ fotos.command --loo --variables ppv` |
| Añadir solo el brillo a PPV | `./Clasificar\ fotos.command --loo --variables ppv-mpv` |
| Añadir solo las coordenadas a PPV | `./Clasificar\ fotos.command --loo --variables ppv-mipv` |
| Recorrer las 56 particiones con etiquetas reales y mezcladas | `./Clasificar\ fotos.command Dataset` |
| Evaluar otra vuelta independiente con los filtros comunes | `./Clasificar\ fotos.command Dataset --evaluar Dataset_2` |

Para ejecutar el Python directamente en otro entorno, instalá con `python -m pip install -r clasificacion/requirements.txt` y usá `python clasificacion/clasificar.py --rapido`. La lista requirements-mac-arm64-py312.txt fija las versiones instaladas en esta Mac. Para otros sistemas usá requirements.txt.

## Ocho particiones por posición

Hacé doble clic en **Clasificar por LED.command** en la Mac. En Windows podés usar `"Clasificar fotos.cmd" --loo`. El modo `--loo` entrena con siete LED y deja afuera las dos orientaciones del octavo. Cada una de las 16 muestras se evalúa una vez. Para cada partición el programa elige los umbrales solo entre los 14 ejemplos de entrenamiento. Usa la misma tabla para el control con etiquetas mezcladas dentro de cada par. Para evaluar la segunda vuelta usá `./Clasificar\ fotos.command --loo --evaluar Dataset_2`.

En este modo, mirá **reporte.md** para ver las predicciones de cada LED. **particiones.csv** resume los aciertos y **predicciones.csv** guarda las probabilidades. En **features.csv** y **tabla.csv**, la columna `led_test` identifica la posición que quedó afuera. **resumen.json** guarda la configuración y el tiempo total.

## Resultados

Cada ejecución tiene su propia carpeta fechada en clasificacion/resultados. Encontrás las fotos utilizadas, la tabla y la receta de umbrales. Cuando termina la predicción aparecen predicciones.csv, tiempos.json y reporte.md.

Con una sola vuelta, el resultado sirve para probar el programa. Los cambios de luz entre tandas pueden confundirse con la polarización. Para evaluar la hipótesis, repetí la serie en otra carpeta y usá la opción de segunda vuelta. Las 56 particiones comparten ejemplos y el control mezclado por sí solo no descarta cambios entre tandas.
