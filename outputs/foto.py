"""Captura local de un JPEG desde CamaraUSB.ino, sin conexión de red."""
import argparse
import datetime
import io
import json
from pathlib import Path
import subprocess
import time
import serial
from serial.tools import list_ports
from PIL import Image, ImageStat

BASE = Path(__file__).resolve().parent

import os

def puerto_unico():
    cam = os.environ.get("LUMEN_CAM_PORT")
    if not cam or cam == os.environ.get("LUMEN_UNO_PORT"):
        raise RuntimeError("Configurá LUMEN_CAM_PORT con el dispositivo USB de la cámara, distinto al del Arduino.")
    if not any(p.device == cam for p in list_ports.comports()):
        raise RuntimeError("No está conectado el puerto de LUMEN_CAM_PORT.")
    return cam

def abrir(puerto):
    if puerto != puerto_unico():
        raise RuntimeError('Ese puerto corresponde al Arduino UNO de la matriz.')
    dev = serial.Serial(baudrate=115200, timeout=.25, write_timeout=2, exclusive=True)
    dev.dtr = dev.rts = False
    dev.port = puerto
    dev.open()
    return dev

def respuesta(dev, prefijo, limite):
    while time.monotonic()<limite:
        linea = dev.readline(180).decode('ascii', 'replace').strip()
        if linea.startswith('SHIPCAM ERROR'):
            ayuda = {'INIT 0x106':'El controlador no admite la cámara o el formato seleccionado.',
                     'INIT 0x105':'No se detectó el sensor. Desconectá el USB antes de revisar el flex.',
                     'MANUAL':'Este sensor no ofrece todos los ajustes manuales.',
                     'AJUSTE':'El controlador rechazó algún ajuste. Reiniciá con RST para volver a automático.'}
            raise RuntimeError(linea + '. ' + ayuda.get(linea[14:],''))
        if linea.startswith('SHIPCAM '+prefijo):
            return linea
    return None

def identificar(dev):
    dev.reset_input_buffer()
    for _ in range(5):
        dev.write(b'\nHOLA\n')
        r = respuesta(dev, 'LISTA ', time.monotonic()+.85)
        if r:
            return r
    raise RuntimeError('No respondió CamaraUSB. Verificá que se haya cargado el programa, soltá IO0 y pulsá RST una vez.')

def fnv(data):
    v = 2166136261
    for b in data:
        v = ((v ^ b) * 16777619) & 0xffffffff
    return v

def preparar(dev, modo='AUTO'):
    ident = identificar(dev)
    print(ident, flush=True)
    if modo!='AUTO' and 'PID=0x2145' in ident:
        raise RuntimeError('El controlador GC2145 de Espressif no implementa exposición ni ganancia manuales.')
    dev.write((modo+'\n').encode('ascii'))
    if not respuesta(dev, 'OK', time.monotonic()+3):
        raise RuntimeError('La cámara no confirmó el ajuste.')
    time.sleep(.45)
    return ident

def cuadro(dev, ident, modo='AUTO', informar=False):
    dev.write(b'FOTO\n')
    cabecera = respuesta(dev, 'JPEG ', time.monotonic()+16)
    if not cabecera:
        raise RuntimeError('No llegó la cabecera del JPEG. Probá RST y volvé a intentar.')
    _, _, n, w, h, hash_hex = cabecera.split()
    n, w, h = int(n), int(w), int(h)
    if not 100 < n < 1500000 or (w,h) not in [(800,600), (320,240)]:
        raise RuntimeError('Tamaño de cuadro inesperado.')
    if informar:
        print(f'Recibiendo {w} × {h} por USB…', flush=True)
    data = bytearray()
    limite = time.monotonic() + 4 + n / 9000
    while len(data)<n and time.monotonic()<limite:
        data.extend(dev.read(min(4096,n-len(data))))
    if len(data)!=n or fnv(data)!=int(hash_hex,16):
        raise RuntimeError('Error de transferencia. Volvé a probar con un cable corto de datos.')
    if not data.startswith(b'\xff\xd8') or not data.endswith(b'\xff\xd9'):
        raise RuntimeError('JPEG incompleto. Repetí la captura.')
    with Image.open(io.BytesIO(data)) as im:
        im.load()
        if im.format!='JPEG' or im.size != (w,h):
            raise RuntimeError('La imagen no coincide con la cabecera.')
        gris = im.convert('L')
        brillo = round(ImageStat.Stat(gris).mean[0],2)
        recorte = round(100*sum(gris.histogram()[250:])/(w*h),2)
    fecha = datetime.datetime.now().astimezone()
    meta = dict(fecha_recepcion=fecha.isoformat(), sensor=ident, ajuste_solicitado=modo,
                ancho=w, alto=h, bytes=n, fnv1a=hash_hex, brillo_medio_0_255=brillo,
                porcentaje_gris_250_255=recorte)
    return bytes(data),meta

def guardar(data,meta,destino=BASE/'Fotos'):
    fecha=datetime.datetime.fromisoformat(meta['fecha_recepcion'])
    destino.mkdir(exist_ok=True,parents=True)
    archivo = destino / fecha.strftime('foto_%Y%m%d_%H%M%S_%f.jpg')
    with archivo.open('xb') as f:
        f.write(data)
    archivo.with_suffix('.json').write_text(json.dumps(meta,indent=2)+'\n')
    print(f"JPEG verificado. Brillo medio {meta['brillo_medio_0_255']}/255.\n{archivo}",flush=True)
    return archivo

def captura(dev, modo='AUTO', destino=BASE/'Fotos'):
    ident=preparar(dev,modo)
    return guardar(*cuadro(dev,ident,modo,True),destino)

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--puerto')
    p.add_argument('--abrir',action='store_true')
    p.add_argument('--identificar',action='store_true')
    p.add_argument('--fijo',type=int,nargs=2,metavar=('EXPOSICIÓN','GANANCIA'))
    a = p.parse_args()
    if a.fijo and not (1<=a.fijo[0]<=1200 and 0<=a.fijo[1]<=30):
        p.error('Exposición de 1 a 1200 y ganancia de 0 a 30.')
    try:
        with abrir(a.puerto or puerto_unico()) as dev:
            if a.identificar:
                print(identificar(dev))
                return
            archivo=captura(dev, 'FIJO %d %d'%tuple(a.fijo) if a.fijo else 'AUTO')
        if a.abrir:
            subprocess.run(['/usr/bin/open',str(archivo)], check=True)
    except (OSError,RuntimeError,ValueError) as e:
        raise SystemExit(f'No se pudo completar la captura. {e}')

if __name__ == '__main__':
    main()
