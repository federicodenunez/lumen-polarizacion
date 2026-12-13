# Lumen · Hackeamos una cámara

¿Se puede distinguir la orientación de una lámina polarizadora sin formar una imagen enfocada? Le quitamos el lente a una cámara, fijamos ocho LED dentro de una caja opaca y registramos cómo cambia el patrón de luz con trece filtros. Acá están los programas de las dos placas, los archivos originales y las instrucciones para repetir la prueba.

**[Abrir el panel](https://lumen-polarizacion.vercel.app/)** · [Predicción](https://lumen-polarizacion.vercel.app/predecir) · [Guía visual](https://lumen-polarizacion.vercel.app/guia) · [Slides animadas](https://lumen-polarizacion.vercel.app/slides) · [Kit de montaje](https://lumen-polarizacion.vercel.app/montaje.zip)

| LED 3 · Filtro 13 · Horizontal | LED 3 · Filtro 13 · Vertical |
|---|---|
| [![Patrón H](lumen/public/fotos/filtro13_polH_pos3.webp)](outputs/Dataset/fotos/filtro13_polH_pos3.png) | [![Patrón V](lumen/public/fotos/filtro13_polV_pos3.webp)](outputs/Dataset/fotos/filtro13_polV_pos3.png) |

Las dos vistas abren los PNG Bayer originales. La orientación de la lámina es el único cambio previsto entre las dos tomas.

## 1. Probar sin hardware

En el panel elegí un filtro, H o V y un LED. Pulsá **Predecir**. Las flechas debajo de la imagen o las teclas ← y → recorren las fotos del LED elegido sin cambiar la orientación. Podés recorrer los aciertos y errores de la serie de laboratorio, subir una foto o usar la cámara del dispositivo. En **Guía visual** girá la lámina para comparar el brillo. En **Slides** avanzá con clic o →, retrocedé con ← y usá F para pantalla completa.

Para correr el sitio en tu computadora necesitás Git y Python 3.12. Ejecutá los comandos desde una terminal. La descarga completa incluye cerca de 300 MB de datos.

```bash
git clone --depth 1 https://github.com/federicodenunez/lumen-polarizacion.git
cd lumen-polarizacion
python3 lumen/serve.py
```

Abrí [el panel local](http://127.0.0.1:8080/) o [las slides locales](http://127.0.0.1:8080/slides). El sitio estático ya está armado. Para desplegar otra copia en Vercel elegí `lumen/public` como raíz, conservá `vercel.json` y omití la compilación. El servidor de demostración se cierra con Ctrl+C.

**Dos formas de predecir**

- **Foto nueva.** El navegador compara el brillo de 20 × 15 zonas con tomas de referencia del mismo filtro. Elegí el filtro que usaste o subí una serie de archivos `filtro01.png` a `filtro13.png` del mismo LED y orientación. La similitud es exploratoria y depende del montaje. Las fotos nuevas se guardan en ese navegador. Descargalas para conservarlas.
- **Serie real.** El panel muestra la evaluación ya calculada de TabPFN 3.5 para el conjunto de 13 filtros. Una muestra reúne una foto por filtro de un mismo LED y orientación. Hay 16 muestras, aunque haya 208 fotos. La estimación del LED que aparece al lado se calcula aparte por similitud.

## 2. Construir la cámara

| Parte | Preparación |
|---|---|
| ESP32-CAM AI Thinker con PSRAM, base USB y **GC2145** | Usá el sensor sin el lente original. El programa comprueba el identificador 0x2145. Una OV2640 necesita otro controlador. |
| Arduino UNO, protoboard y cables | El UNO enciende los LED y la ESP32-CAM registra el patrón. Conectá cada placa a su propio USB de datos. |
| 5 LED rojos, 3 amarillos y 8 resistencias de 220 Ω | Un LED y una resistencia por salida. Con las placas desconectadas, seguí el [plano de cableado](outputs/Conexion-8-LED.png). |
| Una lámina polarizadora, filtros intercambiables y una caja opaca | Prepará soportes rígidos y marcá las orientaciones H y V separadas por 90°. |

1. **Iluminación.** Ordená los LED del 1 al 8 en una fila. Conectá D2 al LED 1, D3 al 2 y así hasta D9 al 8. Intercalá la resistencia individual entre cada salida y su ánodo. Llevá los cátodos al retorno común GND. Los primeros cinco LED son rojos.
2. **Óptica.** Con la cámara desconectada, retirale el objetivo si tiene un soporte roscado desmontable. Evitá tocar el sensor. Fijá la placa frente a los LED. La luz atraviesa la lámina común a toda la fila y el filtro numerado antes de llegar al sensor. Armá el soporte para que al girar la lámina o reemplazar el filtro no se desplace la cámara.
3. **Repetibilidad.** Dejá la caja cerrada durante cada tanda. Medí y anotá la distancia entre los LED y el sensor, el material y la posición de cada filtro. El registro original conserva los números de filtro, pero no sus materiales ni las distancias exactas. Usá la misma geometría en todas tus rondas y generá referencias propias si modificás el montaje.

## 3. Preparar las placas

El [kit](lumen/public/kit/LEEME.md) contiene el plano y las instrucciones para compilar desde el ZIP. Si clonaste este repositorio, usá las rutas de abajo desde la raíz. En nuestro montaje se usó Arduino CLI con el núcleo AVR del UNO y Arduino-ESP32 3.3.12. Usamos dos opciones de enlace para leer Bayer de 8 bits con el controlador de la GC2145.

```bash
arduino-cli board list
arduino-cli compile -b arduino:avr:uno outputs/OchoLEDs
arduino-cli compile -b esp32:esp32:esp32cam \
  --build-property 'compiler.c.elf.extra_flags=-Wl,--wrap=ll_cam_set_sample_mode,--wrap=esp32_camera_gc2145_init' \
  outputs/Berkeley/DiffuserUSB
```

La carga reemplaza el firmware. Identificá los puertos conectando las placas de a una y respaldá cualquier programa que necesites conservar. Si ya tienen [OchoLEDs](outputs/OchoLEDs/OchoLEDs.ino) y [DiffuserUSB](outputs/Berkeley/DiffuserUSB/DiffuserUSB.ino), pasá al punto siguiente. En macOS y Linux reemplazá ambos ejemplos por tus puertos reales.

```bash
export LUMEN_UNO_PORT=/dev/cu.usbserial-UNO
export LUMEN_CAM_PORT=/dev/cu.usbserial-CAMARA

arduino-cli compile --upload -p "$LUMEN_UNO_PORT" -b arduino:avr:uno outputs/OchoLEDs
arduino-cli compile --upload -p "$LUMEN_CAM_PORT" -b esp32:esp32:esp32cam \
  --build-property 'compiler.c.elf.extra_flags=-Wl,--wrap=ll_cam_set_sample_mode,--wrap=esp32_camera_gc2145_init' \
  outputs/Berkeley/DiffuserUSB
```

## 4. Sacar fotos nuevas

**Opción A · USB directo en el navegador.** Cerrá el monitor serie y las aplicaciones que estén usando los puertos. En Chrome o Edge de escritorio abrí el panel, pulsá **Conectar equipo** y autorizá por separado el UNO y la cámara. La transferencia Bayer a 115200 baudios tarda unos tres minutos por foto. Usá **Bayer 25 ms**, **Sacar foto** y después **Predecir**.

**Opción B · Panel rápido en macOS o Linux.** Usamos este flujo para registrar el experimento. La transferencia a 921600 baudios tardó unos 24 segundos por foto. Definí las dos variables de puerto del punto anterior en esta misma terminal.

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-captura.txt
python -m serial.tools.list_ports -v
python outputs/Panel/panel.py
```

Se abre [Control 8 LED](http://127.0.0.1:15888/) en la computadora conectada. Para usarlo desde el panel publicado, en una segunda terminal ejecutá `python3 lumen/public/kit/conector.py`. En [Vercel](https://lumen-polarizacion.vercel.app/), elegí **Conectar equipo → Usar el panel local** y autorizá el acceso local. El conector admite el origen publicado y escucha solo en 127.0.0.1. Cerralo con Ctrl+C al terminar. Si publicás otro dominio, revisá la constante `ORIGIN` de tu copia antes de usar el conector.

### Una tanda por orientación

1. Seleccioná **Bayer 25 ms** y mantené los parámetros de la [configuración de referencia](outputs/Dataset/config_usada.json). Se usaron 1600 × 1200, 110 líneas de exposición (≈ 25,04 ms), ganancia 85, exposición y balance de blancos automáticos desactivados.
2. Con todas las luces apagadas, tomá una referencia oscura. Encendé solo el LED 1, capturá, apagalo y repetí hasta el 8. Esperá la descarga y la verificación de cada toma antes de tocar el equipo.
3. Girá solamente la lámina 90° y repetí las nueve tomas. Para los filtros impares el orden es H y después V. Para los pares es V y después H. Cambiá de filtro conservando la última orientación.
4. Controlá los registros de color al reconectar. La tanda se detiene si cambian respecto de la referencia. El programa avisa de saturación si más del 1 % de los píxeles alcanza 250 sobre 255. Las fotos con aviso se conservan.

Para automatizar las nueve capturas con la opción B, dejá abierto Control 8 LED y ejecutá **una línea por vez** en otra terminal, después de cada cambio físico. Esta versión guarda la serie nueva en `sesiones/Dataset` para mantener intacto el conjunto publicado.

```bash
source .venv/bin/activate
python work/dataset_tanda.py F01H  # Filtro 01, lámina horizontal
python work/dataset_tanda.py F01V  # Girá solo la lámina
python work/dataset_tanda.py F02V  # Cambiá solo el filtro
python work/dataset_tanda.py F02H  # Girá solo la lámina
```

Seguí el orden de `sesiones/Dataset/estado.json`. Si se interrumpe una descarga, mantené el montaje y repetí la orden de la misma tanda. Los archivos ya verificados se omiten. El programa usa el bloqueo POSIX de Python para impedir capturas simultáneas.

## 5. Repetir la evaluación

Los [208 PNG](outputs/Dataset/fotos) están acompañados por [26 fondos](outputs/Dataset/oscuro), [metadatos](outputs/Dataset/metadatos), [registro SHA-256](outputs/Dataset/registro.csv) y [104 pares H/V](outputs/Dataset/pares.csv). El plan original admitía 20 filtros. Cerramos la serie publicada al completar el 13. El clasificador toma solo las columnas completas y deja los fondos fuera del entrenamiento.

Usá el entorno de Python 3.12 del punto anterior o crealo con `python3.12 -m venv .venv`.

```bash
source .venv/bin/activate
python work/comprobar_dataset.py
python -m pip install -r outputs/clasificacion/requirements.txt
python outputs/clasificacion/clasificar.py outputs/Dataset --verificar
python outputs/clasificacion/clasificar.py outputs/Dataset --loo
```

La verificación funciona sin los pesos del modelo. La primera ejecución de `--loo` requiere descargar los pesos oficiales de TabPFN 3.5 por separado y revisar el acceso con [Prior Labs](https://ux.priorlabs.ai/account/licenses). La carpeta de [resultados originales](lumen/resultados/13_filtros_loo_una_vuelta_todas/20261213_175125_243031/) incluye las tablas, probabilidades de la clase V en el CSV de predicciones, umbrales y métricas de cada partición.

Elegimos 40 pares de filtro y umbral usando solo las fotos de entrenamiento. Para cada par medimos la proporción y el brillo medio de los píxeles positivos, más las coordenadas medias X e Y. Son **160 variables**. Dejamos un LED afuera con sus dos orientaciones y entrenamos con los otros siete. Repetimos para cada posición.

| Evaluación de 13 filtros | Aciertos | Porcentaje |
|---|---:|---:|
| Etiquetas reales | 13/16 | 81,25 % |
| Control con una mezcla de etiquetas por par | 8/16 | 50 % |

La presentación original muestra 83 %. La cifra reproducible de esta corrida es **81,25 %** según el [informe por LED](lumen/resultados/13_filtros_loo_una_vuelta_todas/20261213_175125_243031/reporte.md). Una sola ronda no permite separar la polarización de cambios de iluminación o montaje. Para probar una segunda ronda independiente con los mismos filtros y posiciones, usá `python outputs/clasificacion/clasificar.py outputs/Dataset --loo --evaluar sesiones/Dataset`.

## 6. Explorar y probar el código

- [Panel web y presentación](lumen/public) · HTML, CSS y JavaScript. Los recursos se sirven desde la raíz del sitio.
- [Protocolo de cámara](outputs/Berkeley/capturar.py) y [panel USB](outputs/Panel) · código de la adquisición.
- [Clasificador](outputs/clasificacion) · funciones de medición, evaluación y pruebas. Los informes previos de 8 y 10 filtros se conservan junto al código.
- [La Caja](caja) · prototipo alternativo para etiquetar objetos y reconocerlos por similitud. Corré `python3 caja/compilar.py` y después `python3 caja/servidor.py`.

Para probar captura simulada y variables sin conectar hardware, usá Python con las dependencias anteriores y Node.js 22 o posterior.

```bash
python -m unittest discover -s caja/tests
python -m unittest discover -s outputs/clasificacion
node caja/tests/serial.cjs
node lumen/test/serial.cjs
```
