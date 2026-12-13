# Lumen · Cámara sin lente

[Panel](https://lumen-polarizacion.vercel.app/) · [Guía visual](https://lumen-polarizacion.vercel.app/guia) · [Repositorio y fotos](https://github.com/federicodenunez/lumen-polarizacion)

## Repetir el montaje

1. Con las placas desconectadas, seguí Conexion-8-LED.svg. Usá un Arduino UNO, cinco LED rojos y tres amarillos. Cada LED lleva su propia resistencia de 220 Ω. Asigná las posiciones 1 a 8 a los pines D2 a D9 y conectá los cátodos a GND.
2. Fijá una sola lámina polarizadora delante de la fila. Marcá la posición H y girá 90° para V. Usá una caja opaca y una ESP32-CAM AI Thinker con un GC2145 sin lente. Fijá el sensor y el soporte para intercambiar los filtros sin mover la cámara. La distancia y la composición exacta de cada filtro se deben documentar para la nueva ronda. Usá los mismos filtros para comparar series.
3. Usá placas preparadas con los dos programas del kit. Si empezás de cero, compilá desde el directorio descomprimido con Arduino CLI, el core AVR de Arduino y Arduino-ESP32 3.3.12. El firmware GC2145 requiere ambas opciones de enlace. Identificá cada puerto y respaldá tu firmware antes de cargar nada. La carga reemplaza el programa de la placa elegida.

```sh
arduino-cli compile -b arduino:avr:uno OchoLEDs
arduino-cli compile -b esp32:esp32:esp32cam --build-property 'compiler.c.elf.extra_flags=-Wl,--wrap=ll_cam_set_sample_mode,--wrap=esp32_camera_gc2145_init' DiffuserUSB
arduino-cli board list
```

Usá los puertos reales en lugar de PUERTO_UNO y PUERTO_CAMARA, y repetí la compilación con carga para cada placa.

```sh
arduino-cli compile --upload -p PUERTO_UNO -b arduino:avr:uno OchoLEDs
arduino-cli compile --upload -p PUERTO_CAMARA -b esp32:esp32:esp32cam --build-property 'compiler.c.elf.extra_flags=-Wl,--wrap=ll_cam_set_sample_mode,--wrap=esp32_camera_gc2145_init' DiffuserUSB
```

## Captura

- En Chrome o Edge de escritorio cerrá el monitor serie y las demás aplicaciones que tienen los puertos abiertos. Elegí Conectar equipo en el panel web. Autorizá primero el UNO y luego la cámara. Con Web Serial usamos 115200 baudios, cerca de tres minutos por foto Bayer completa.
- Si ya usás Control 8 LED v2 en 127.0.0.1:15888, mantenelo abierto, ejecutá `python3 conector.py` y elegí Conectar equipo → Usar el panel local. Permití el acceso local en el navegador. El conector solo escucha en la propia computadora y admite el origen del panel publicado. Cerralo con Ctrl+C. El panel local tarda unos 24 segundos por foto.
- Usá Bayer 25 ms y ganancia 85. Apagá las luces, guardá una referencia oscura y encendé solo un LED por vez. Descargá las imágenes y las fichas. Compará la configuración con config_usada.json. Repetí para ambos ejes, H y luego V para filtros impares, V y luego H para pares. Mantené fijos los registros y el orden. Las tomas nuevas quedan en el navegador o en el panel local.
- En Predicción, las fotos nuevas se comparan por similitud de brillo en 20 × 15 zonas contra el filtro elegido. Para una serie usá nombres filtro01.png a filtro13.png con el mismo LED y orientación. Los resultados de TabPFN de la serie original se calcularon previamente con los 13 filtros.

## Evaluación reproducible

Descargá la carpeta outputs/Dataset del repositorio o completá una carpeta Dataset con dataset.csv, config_usada.json y los PNG originales en fotos siguiendo los nombres exactos del CSV. Usá Python 3.12 en un entorno virtual. La prueba completa requiere los pesos oficiales de TabPFN 3.5 y revisar la licencia de Prior Labs. Los parámetros y predicciones de la prueba original están en resultados.

```sh
python3 -m pip install -r requirements.txt
python3 clasificacion/clasificar.py Dataset --verificar
python3 clasificacion/clasificar.py Dataset --loo
```

