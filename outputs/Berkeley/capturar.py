"""Captura local de la GC2145 por USB, con el firmware DiffuserUSB."""
import argparse
from datetime import datetime
import json
from pathlib import Path
import subprocess
import sys
import time

from PIL import Image
from serial.tools import list_ports

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE.parent))
import foto

import os
PUERTO = os.environ.get('LUMEN_CAM_PORT', '')


def abrir():
    if not PUERTO or PUERTO != foto.puerto_unico():
        raise RuntimeError('Revisá LUMEN_CAM_PORT y LUMEN_UNO_PORT.')
    dev = foto.abrir(PUERTO)
    try:
        if 'PID=0x2145' not in foto.identificar(dev):
            raise RuntimeError('No se detectó el GC2145.')
    except BaseException:
        dev.close()
        raise
    return dev


def recibir(dev, tipo, tiempo=12, orden=None):
    if orden:
        dev.write((orden+'\n').encode('ascii'))
    valor = foto.respuesta(dev, tipo, time.monotonic()+tiempo)
    if not valor:
        raise RuntimeError(f'Faltó la respuesta {tipo}. Revisá el USB y pulsá RST.')
    return valor.split()[2:]


def leer(dev, orden, tipo='INFO', tiempo=12):
    return {k:int(v) for k,v in (s.split('=') for s in recibir(dev, tipo, tiempo, orden))}


def configurar(dev, ancho, lineas=None, us=None, ganancia=85):
    info = leer(dev, f'MODO {ancho} 20')
    if info['ANCHO'] != ancho or (info['FMT'] & 31) != (6 if ancho==320 else 23):
        raise RuntimeError('El formato del sensor no coincide.')
    if us is not None:
        if ancho != 1600 or not info['LINEA_NS'] or info['SUB'] != 17:
            raise ValueError('Los microsegundos requieren 1600 × 1200 y HREF válido.')
        lineas = round(us*1000/info['LINEA_NS'])
    if lineas is not None:
        if not 1 <= lineas <= 1200 or not 16 <= ganancia <= 255:
            raise ValueError('Usá de 1 a 1200 líneas y de 16 a 255 para el registro de ganancia.')
        try:
            info = leer(dev,f'LINEAS {lineas} {ganancia}')
        except RuntimeError as exc:
            # Los registros se aplican al comenzar otro cuadro. En UXGA el
            # cuadro automático inicial puede durar más que la primera espera.
            if 'SHIPCAM ERROR AJUSTE' not in str(exc):
                raise
            time.sleep(.9)
            info = leer(dev,f'LINEAS {lineas} {ganancia}')
        if info['AEC'] or info['AWB'] or info['EXP'] != lineas or info['G'] != ganancia:
            raise RuntimeError('No se confirmó la exposición solicitada.')
    return info


def medir(dev, velocidad=None, al_capturar=None, progreso=None):
    info = leer(dev, 'MEDIR' if velocidad is None else f'BAYER {velocidad}')
    datos = leer(dev, None, 'MEDIDA')
    n = datos['N']
    meta = dict(sensor='GC2145', formato='Bayer 8', registros=info,
                fecha_lectura=datetime.now().astimezone().isoformat(), datos=datos,
                media=round(datos['SUMA']/n,4), porcentaje_255=round(100*datos['SAT']/n,5))
    if info['SUB']==17 and info['LINEA_NS']:
        meta['exposicion_us_estimada'] = info['EXP']*info['LINEA_NS']/1000
    if velocidad is None:
        return None, meta
    if al_capturar:
        # El sensor ya terminó el cuadro y el ESP32 calculó su suma.
        # La notificación debe ser local para no demorar el cambio de baudios.
        al_capturar()
    largo, ancho, alto, huella, tasa = recibir(dev,'BAYER ')
    n, w, h = int(largo), int(ancho), int(alto)
    if (w,h) not in [(1600,1200),(800,600)] or n!=w*h or n!=datos['N'] or velocidad!=int(tasa):
        raise RuntimeError('Cabecera inesperada.')
    print(f'Recibiendo {w} × {h} por USB…', flush=True)
    data = bytearray()
    try:
        dev.baudrate = velocidad
        limite = time.monotonic()+5+12*n/velocidad
        while len(data)<n and time.monotonic()<limite:
            data.extend(dev.read(min(n-len(data), 4096)))
            if progreso:
                progreso(len(data), n)
    finally:
        time.sleep(.28)
        dev.baudrate = 115200
    if len(data)!=n or foto.fnv(data)!=int(huella,16) or sum(data)!=datos['SUMA']:
        raise RuntimeError(f'Error de transferencia. Llegaron {len(data)} de {n} bytes. Probá --baud 460800.')
    meta.update(ancho=w, alto=h, fnv1a=huella, velocidad=velocidad)
    return bytes(data), meta


def guardar(data, meta, destino):
    destino.mkdir(exist_ok=True, parents=True)
    ruta = destino / datetime.now().strftime('bayer_%Y%m%d_%H%M%S_%f.png')
    with ruta.open('xb') as f:
        Image.frombytes('L',(meta['ancho'],meta['alto']),data).save(f,format='PNG')
    with Image.open(ruta) as im:
        if im.tobytes()!=data:
            raise RuntimeError('Las muestras del PNG no coinciden.')
    ruta.with_suffix('.json').write_text(json.dumps(meta, indent=2, ensure_ascii=False)+'\n')
    return ruta


def bayer_preparado(dev, info, us=None, lineas=None, baud=921600, destino=BASE/'Tomas',
                    al_capturar=None, progreso=None):
    datos, meta = medir(dev, baud, al_capturar, progreso)
    meta['us_solicitados'] = us
    meta['lineas_solicitadas'] = lineas
    actual = meta['registros']
    if meta['ancho'] != info['ANCHO'] or any(info[k]!=actual[k] for k in ('ANCHO','MHZ','FMT','SUB','AEC','AWB')):
        raise RuntimeError('Cambió el modo de captura.')
    if not info['AEC'] and any(info[k]!=actual[k] for k in ('EXP','G','PRE','POST','LINEA_NS')):
        raise RuntimeError('El ajuste cambió durante la captura.')
    ruta = guardar(datos, meta, destino)
    print(f"Bayer verificado. Media {meta['media']}/255. Saturación {meta['porcentaje_255']} %.\n{ruta}")
    return ruta


def capturar(us=None, lineas=None, ganancia=85, ancho=1600, baud=921600, destino=BASE/'Tomas'):
    with abrir() as dev:
        try:
            info = configurar(dev, ancho, lineas, us, ganancia)
            print(f"GC2145 · {ancho} · "+('automático' if info['AEC'] else
                  f"{info['EXP']} líneas · ganancia {info['G']}"), flush=True)
            if ancho==320:
                datos,meta = foto.cuadro(dev, 'GC2145', 'AUTO' if info['AEC'] else
                                          f"LINEAS {info['EXP']} {info['G']}")
                meta['registros'] = info
                return foto.guardar(datos,meta,destino)
            return bayer_preparado(dev, info, us, lineas, baud, destino)
        finally:
            recibir(dev, 'OK', 6, 'AUTO')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    g = p.add_mutually_exclusive_group()
    g.add_argument('--us', type=int, help='Microsegundos aproximados a máxima resolución')
    g.add_argument('--lineas', type=int, help='Exposición de 1 a 1200 líneas')
    p.add_argument('--ganancia', type=int, help='Registro B0 de 16 a 255, manual. Predeterminado 85')
    p.add_argument('--ancho', type=int, choices=(1600,800,320), default=1600, help='1600 o 800 Bayer. 320 JPEG')
    p.add_argument('--baud', type=int, choices=(921600,460800,230400,115200), default=921600)
    p.add_argument('--destino', type=Path, default=BASE/'Tomas')
    p.add_argument('--abrir', action='store_true', help='Abrir la foto al terminar')
    a = p.parse_args()
    if a.ganancia is not None and a.lineas is None and a.us is None:
        p.error('--ganancia requiere --lineas o --us.')
    if a.us is not None and a.ancho!=1600:
        p.error('--us solo está disponible a máxima resolución.')
    try:
        ruta=capturar(a.us, a.lineas, 85 if a.ganancia is None else a.ganancia, a.ancho, a.baud, a.destino)
        if a.abrir:
            subprocess.run(['/usr/bin/open',str(ruta)],check=True)
    except (OSError, RuntimeError, ValueError) as e:
        raise SystemExit(f'No se completó la captura. {e}')


if __name__=='__main__':
    main()
