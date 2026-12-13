# La caja real sin lente

## Probala en un minuto

1. Abrí **La Caja.html** o el enlace de la app. **Probar demo** identifica qué LED se encendió con datos reales, sin conectar la cámara.
2. En **Entrenar**, elegí **Sacar foto** o **Subir foto**, escribí una etiqueta y guardala. Repetí con al menos dos objetos diferentes. Como punto de partida, usá tres tomas de cada uno.
3. En **Predecir**, elegí **Sacar foto y predecir** o **Subir y predecir**. La caja compara la toma nueva con los objetos que le enseñaste. Si todavía faltan ejemplos, podés probar la demo con fotos de LED. Si se equivoca, pulsá **Etiquetar** para corregirla y sumarla al entrenamiento.

Dejá fijos el encuadre, el difusor, los LED y la exposición. Si usás varios filtros, elegí en **Ajustes** cuántas fotos forman una muestra (hasta 40). Seguí siempre el mismo orden. Los archivos de una carga múltiple se ordenan por nombre y número. La app separa las muestras por cantidad de fotos. Evitá mezclar montajes o filtros diferentes con la misma cantidad.

### Formas de captura

- **Cámara del dispositivo** usa la cámara integrada o una webcam. El navegador solicita acceso al iniciar la vista previa.
- **Caja · USB desde el navegador** funciona con la GC2145 en una ESP32-CAM con el firmware DiffuserUSB de este montaje. En Chrome o Edge de escritorio, elegí esa fuente en **Ajustes** y seleccioná el adaptador de la cámara al capturar. Dejá el puerto libre. La transferencia a 115200 baudios tarda unos 3 minutos.
- **Caja · Panel de 8 LED** requiere la app local y el panel Control 8 LED v2 abierto en 127.0.0.1, puerto 15888. Elegí las luces en ese panel. La app solicita una foto Bayer fija y comprueba si hubo cambios de LED al capturar. El panel también conserva su copia habitual de cada foto. Esta es la opción más cómoda para el montaje original.
- **Caja · GC2145 por USB directo** usa el mismo firmware y el servidor local con pyserial. Cerrá las aplicaciones que usen la cámara y seleccioná su adaptador USB. Las dos opciones locales transfieren a 921600 baudios, unos 25 segundos por foto.

La app nunca cambia los LED ni carga firmware. No abras el adaptador del Arduino. La captura de la caja usa 1600 × 1200, Bayer de 8 bits, exposición de unos 25 ms y ganancia 85. No uses más de una aplicación para controlar la cámara a la vez. La conexión física se solicita únicamente desde la pantalla de captura.

## Aplicación local para el panel y TabPFN

Descomprimí el ZIP completo. Con Python 3.12 instalado, abrí **Iniciar.command** en Mac o **Iniciar.cmd** en Windows. También podés ejecutar `python3 servidor.py` desde la carpeta. Abrí http://127.0.0.1:17423/ y dejá la terminal abierta. Para cerrar el servidor pulsá Ctrl+C. El modo de panel y el clasificador de similitud no requieren instalar paquetes.

Para **USB directo** sin panel, prepará una vez el entorno dentro de esta carpeta.

Mac o Linux

```sh
python3 -m venv .venv
.venv/bin/python -m pip install pyserial==3.5
```

Windows

```bat
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install pyserial==3.5
```

Para **TabPFN 3.5** opcional, usá el entorno anterior. Hace falta internet para instalar paquetes y obtener los pesos por separado. Revisá la licencia de Prior Labs si se solicita. En Windows reemplazá `.venv/bin/python` por `.venv\Scripts\python.exe`.

```sh
.venv/bin/python -m pip install -r requirements-modelo.txt
.venv/bin/python preparar_modelo.py
```

Reiniciá el lanzador. En Linux ejecutá `.venv/bin/python servidor.py`. Elegí TabPFN en Ajustes. Usá la misma resolución para todas las fotos.

## Qué calcula y qué conserva

**Similitud local** compara los patrones de luz y color con los ejemplos de cada etiqueta. Usa 40 umbrales por foto, una grilla de 12 × 12 celdas y convoluciones Sobel de 3 × 3. La barra azul resume la señal ilustrada. El gráfico de porcentajes compara las etiquetas conocidas. Una puntuación alta puede corresponder a un objeto nuevo que se parece a uno conocido. Los avisos de incertidumbre son heurísticos.

**TabPFN** recibe solo mediciones y clases numéricas en el servidor de tu computadora. Reproduce la receta de 40 pares de filtro y umbral elegidos con ejemplos de entrenamiento. Calcula PPV, MPV y las coordenadas MIPV X e Y para formar 160 variables. Solo se usa si lo elegís en el servidor local.

**Demo** usa 16 capturas del filtro 01 reducidas a promedios de bloques de 8 × 8 píxeles. Entrena la similitud con las posiciones de los ocho LED en polarización H y predice la posición con otra foto en V. No evalúa polarización ni garantiza el acierto con otros objetos. La animación se repite sola. En Entrenar vos elegís la etiqueta. En Predecir la etiqueta con el signo de pregunta muestra dónde aparece la respuesta. Con una toma, el mapa y la firma se calculan con esa toma.

**Muestras** permite editar, borrar, exportar e importar. Las fotos se guardan en IndexedDB del navegador. El HTML, el servidor local y la web publicada usan almacenes distintos. Para pasar datos entre ellos exportá una copia JSON e importala en el otro. Guardala en privado porque incluye fotos originales. Borrar los datos del sitio o salir de una ventana privada puede borrar el entrenamiento. Si el navegador no admite almacenamiento, la app indica que la sesión es temporal.

Se verificaron las rutas de captura con simuladores. Antes de una presentación, probá una toma física cuando la cámara esté libre y comprobá el resultado con objetos que hayas etiquetado.

