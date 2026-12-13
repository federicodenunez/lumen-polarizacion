"""Tomas consecutivas a través del panel local. No abre ningún puerto serie."""
import json
import time
import urllib.error
import urllib.request

from PIL import Image
import camara
from foto import fnv

URL = 'http://127.0.0.1:15888/'


def pedir(ruta):
    datos = b'fijo' if ruta == 'foto' else None
    solicitud = urllib.request.Request(URL + ruta, data=datos, headers={'X-LED': '8'})
    try:
        with urllib.request.urlopen(solicitud, timeout=90 if datos else 4) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        raise RuntimeError(json.load(e).get('error', 'El panel rechazó la solicitud.')) from e
    except urllib.error.URLError as e:
        raise RuntimeError('Revisá que Control 8 LED.command esté abierto.') from e


def verificar(ficha):
    ruta = camara.archivo(ficha['imagen'])
    datos = camara.archivo(ficha['datos'])
    if not ruta or not datos or ruta.with_suffix('.json') != datos:
        raise RuntimeError('No se encontró la toma en la carpeta del panel.')
    meta = json.loads(datos.read_text(encoding='utf-8'))
    with Image.open(ruta) as im:
        if im.size != (1600, 1200) or im.mode != 'L' or im.format != 'PNG':
            raise RuntimeError('Formato inesperado.')
        pixeles = im.tobytes()
    if (meta['panel'] != ficha or meta['us_solicitados'] != 25000
            or meta['datos']['SUMA'] != sum(pixeles)
            or int(meta['fnv1a'], 16) != fnv(pixeles)):
        raise RuntimeError('No se pudo verificar el archivo recibido.')
    return ruta.name


def serie(cantidad):
    nombres = set()
    for i in range(1, cantidad + 1):
        estado = pedir('estado')['camara']
        if not estado['usb'] or estado['ocupada']:
            raise RuntimeError('La cámara está desconectada u ocupada.')
        inicio = time.monotonic()
        print(f'{i}/{cantidad}  Capturando…', flush=True)
        ficha = pedir('foto')
        nombre = verificar(ficha)
        if nombre in nombres:
            raise RuntimeError('El panel devolvió un archivo repetido.')
        nombres.add(nombre)
        print(f'  ✓  {nombre}  ·  {time.monotonic()-inicio:.1f} s')
        if ficha['cambio']:
            print('  Cambió el estado del Arduino durante esta toma.')


def main():
    print('Serie de fotos  ·  1600 × 1200  ·  Bayer 25 ms')
    if pedir('id').get('app') != 'UNO-LED8-CAM-v2':
        raise RuntimeError('Revisá que Control 8 LED.command esté abierto.')
    print('Unos 24 segundos por archivo tras preparar la cámara. Los LED quedan como los elegiste en el panel.')
    print('Ctrl+C detiene la serie. La toma en curso puede terminar de guardarse.')
    valor = input('Cantidad de fotos (Enter para salir) > ').strip()
    if not valor:
        return
    if not valor.isdecimal() or int(valor) < 1:
        raise ValueError('Ingresá una cantidad entera mayor que cero.')
    print('Destino', camara.TOMAS)
    serie(int(valor))
    print('Serie terminada. Podés ver las últimas ocho fotos en el panel.')


if __name__ == '__main__':
    try:
        main()
    except (KeyboardInterrupt, EOFError):
        print('\nSerie cancelada.')
    except (OSError, RuntimeError, ValueError, KeyError) as e:
        raise SystemExit(f'Serie detenida. {e}')
