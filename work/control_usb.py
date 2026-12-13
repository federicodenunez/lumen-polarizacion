"""Lectura y validación de controles por el panel local, una posición a la vez."""
from pathlib import Path
import urllib.request, urllib.error, time, json, sys, hashlib, re
from datetime import datetime
import numpy as np
from PIL import Image
sys.path.insert(0, 'outputs')
import foto
URL='http://127.0.0.1:15888'
PANEL=Path('outputs/Berkeley/Tomas/Panel')

def pedir(ruta,orden=None):
    req=urllib.request.Request(URL+'/'+ruta, data=orden.encode() if orden else None, headers={'X-LED':'8'})
    try:
        with urllib.request.urlopen(req,timeout=90 if ruta=='foto' else 24) as resp:return json.load(resp)
    except urllib.error.HTTPError as e:
        raise RuntimeError(json.load(e).get("error", str(e))) from e

def estado():
    e=pedir('estado')
    for _ in range(30):
        if not e['camara']['ocupada'] or e['camara']['fase'] in ('capturando','descargando'): break
        time.sleep(.1)
        e=pedir('estado')
    if not e['conectado'] or not e['camara']['usb']:raise RuntimeError('Falta un dispositivo')
    if e['camara']['ocupada']:raise RuntimeError('El panel está ocupado')
    return e

def luz(i):
    if not 0<=i<=8: raise ValueError('Posición inválida')
    if pedir('accion','0')['mascara']!=0: raise RuntimeError('No se confirmó el apagado')
    mask=1<<(i-1) if i else 0
    if i and pedir('accion',str(i))['mascara']!=mask: raise RuntimeError('No se confirmó el LED')
    time.sleep(.25)
    e=estado()
    if mask!=e['mascara']:raise RuntimeError('Cambió la luz')
    return e

def apagar():
    if pedir('accion','0')['mascara']!=0:raise RuntimeError('No se pudo apagar')

def leer(ruta,meta):
    with Image.open(ruta) as im:
        im.load()
        if (im.mode,im.size,im.format)!=('L',(1600,1200),'PNG'):raise ValueError('Formato inesperado')
        pix=im.tobytes()
        a=np.asarray(im).copy()
    if foto.fnv(pix)!=int(meta['fnv1a'],16) or int(a.sum())!=meta['datos']['SUMA'] or a.size!=meta['datos']['N']:
        raise ValueError('Falló la suma de control')
    return a

def ajustes(meta, lineas=110):
    r=meta['registros']
    if (r['ANCHO'],r['MHZ'],r['FMT']&31,r['SUB'],r['AEC'],r['AWB'],r['G'],r['PRE'],r['POST'])!=(1600,20,23,17,0,0,85,32,64):
        raise ValueError('Revisar los registros de cámara')
    if r['EXP']!=lineas or r['LINEA_NS']!=227625:raise ValueError('Exposición distinta')
    return {k:r[k] for k in 'ANCHO MHZ FMT SUB EXP G PRE POST AEC AWB R V B'.split()}

def analizar(a,osc):
    datos=dict(media=round(float(a.mean()),5),max=int(a.max()),p250_pct=round(float((a>=250).mean()*100),5),p255_pct=round(float((a==255).mean()*100),5))
    if osc is not None:
        diff=a.astype(np.int16)-osc
        promedios=diff.reshape(60,20,80,20).mean(axis=(1,3))
        y,x=np.unravel_index(np.argmax(promedios), promedios.shape)
        datos.update(senal=round(float(diff.mean()),5),p995=round(float(np.percentile(diff,99.5)),3),
                    pico_bloque=round(float(promedios[y,x]),3),pico_xy=[int(x)*20+10,int(y)*20+10])
    return datos

def obtener(i):
    e=luz(i)
    print(datetime.now().strftime('%H:%M:%S'), 'LED',i,'· inicio',flush=True)
    ficha=pedir('foto','fijo')
    if ficha['cambio'] or ficha['leds']!=([i] if i else []) or ficha['modo']!='fijo':
        raise RuntimeError('Cambió el LED durante la toma')
    ruta=PANEL/ficha['imagen']
    meta=json.loads(ruta.with_suffix('.json').read_text())
    if meta['panel']!=ficha:raise RuntimeError('Control y toma no coinciden')
    a=leer(ruta, meta)
    if estado()['rev']!=e['rev']:raise RuntimeError('Hubo intervención externa durante la descarga, revisar')
    return ruta,meta,a

def guardar(ruta,meta,destino,extra):
    destino.parent.mkdir(exist_ok=True,parents=True)
    with destino.open('xb') as out:out.write(ruta.read_bytes())
    extra.update(sha256=hashlib.sha256(destino.read_bytes()).hexdigest())
    with destino.with_suffix('.json').open('x') as out:json.dump({**meta,'control':extra},out,ensure_ascii=False,indent=2)
