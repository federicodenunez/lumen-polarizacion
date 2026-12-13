# Lumen · Hackeamos una cámara

¿Puede una cámara sin lente distinguir la orientación de una lámina polarizadora a partir de la luz que llega al sensor? Probamos ocho LED, dos orientaciones y trece filtros en una caja oscura.

[Panel de captura y predicción](https://lumen-polarizacion.vercel.app/) · [Presentación animada](https://lumen-polarizacion.vercel.app/slides) · [Resultados por LED](lumen/resultados/13_filtros_loo_una_vuelta_todas/20261213_175125_243031/reporte.md)

## Resultado

El ensayo con TabPFN 3.5 acertó **13 de 16 muestras (81,25 %)**. Con etiquetas mezcladas acertó **8 de 16 (50 %)**. Cada muestra reúne las 13 fotos de la misma posición y orientación. Dejamos afuera un LED por vez con sus dos orientaciones. Son ocho particiones y una sola ronda. Falta validar con otra ronda independiente para separar la polarización de posibles cambios de luz o montaje.

## Qué medimos

Las [208 fotos originales](outputs/Dataset/fotos) son PNG de 1600 × 1200 con una muestra Bayer de ocho bits por píxel. Incluimos [26 referencias oscuras](outputs/Dataset/oscuro), [metadatos](outputs/Dataset/metadatos), [registro con SHA-256](outputs/Dataset/registro.csv) y [104 pares H/V](outputs/Dataset/pares.csv). El plan admitía 20 filtros. La serie publicada termina en el 13.

Para comprobar los archivos desde la raíz del repositorio, ejecutá lo siguiente con Python 3.12.

```bash
python3 work/comprobar_dataset.py
```

## Armado

Conectá los LED 1 a 8 a D2–D9 del UNO, con una resistencia individual de 220 Ω por LED. Los cinco primeros son rojos y los tres restantes amarillos. Usá el [plano](outputs/Conexion-8-LED.png), el [firmware del Arduino](outputs/OchoLEDs/OchoLEDs.ino) y el [de la cámara](outputs/Berkeley/DiffuserUSB/DiffuserUSB.ino).

Frente a la fila va una sola lámina polarizadora que se gira 90°. Fijá el sensor GC2145 sin lente original y el filtro intercambiable dentro de una caja opaca. En cada tanda capturá primero el fondo con todo apagado y después una foto por LED. Mantené fijos exposición, ganancia y montaje. En los filtros impares capturá H y después V. En los pares hacelo al revés.

## Evaluación local

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r outputs/clasificacion/requirements.txt
python outputs/clasificacion/clasificar.py outputs/Dataset --verificar
python outputs/clasificacion/clasificar.py outputs/Dataset --loo
```

Los pesos de TabPFN se descargan por separado y requieren acceso de [Prior Labs](https://ux.priorlabs.ai/account/licenses). La verificación de fotos y variables funciona sin descargar los pesos.
