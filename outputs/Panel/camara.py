"""Fotos de la GC2145 solicitadas por el panel local. No escribe en el Arduino."""
import json
import os
from pathlib import Path
import re
import sys
import threading
import time
from datetime import datetime

BASE = Path(__file__).resolve().parent.parent / 'Berkeley'
sys.path.insert(0, str(BASE))
import capturar

TOMAS = BASE / 'Tomas' / 'Panel'
NOMBRE = re.compile(r'(?:foto|bayer)_[0-9]{8}_[0-9]{6}_[0-9]{6}\.(?:jpg|png|json)')
MODOS = {'color':{'ancho':320}, 'bayer':{'ancho':1600},
         'fijo':{'ancho':1600, 'us':25000, 'ganancia':85}}
cerrojo = threading.Lock()
_fase = {'fase':'libre'}


class SesionFija:
    """Acceso exclusivo bajo cerrojo. Mantiene el sensor en Bayer entre disparos."""
    dev = None
    info = None
    ultima = 0

    def cerrar(self, restaurar=True):
        dev, self.dev, self.info = self.dev, None, None
        if dev is None:
            return
        try:
            if restaurar and dev.is_open and os.path.exists(capturar.PUERTO):
                capturar.recibir(dev, 'OK', 6, 'AUTO')
        except (OSError, RuntimeError, ValueError) as exc:
            print('Restauración de cámara:', exc, flush=True)
        finally:
            dev.close()

    def preparar(self):
        global _fase
        if self.info is not None:
            # Detecta un reset o una desconexión entre fotos sin repetir MODO.
            try:
                actual = capturar.leer(self.dev, 'INFO', tiempo=1)
                if all(actual[k] == self.info[k] for k in
                       ('ANCHO','MHZ','FMT','SUB','LINEA_NS','AEC','AWB','G','EXP','PRE','POST')):
                    self.ultima = time.monotonic()
                    return
            except (OSError, RuntimeError, ValueError, KeyError):
                pass
            self.cerrar(restaurar=False)
        _fase = {'fase':'preparando'}
        self.dev = capturar.abrir()
        try:
            info = capturar.configurar(self.dev, **MODOS['fijo'])
            if (info['MHZ'] != 20 or info['PRE'] != 32 or info['POST'] != 64 or
                    abs(info['EXP'] * info['LINEA_NS'] - 25000000) > info['LINEA_NS']/2):
                raise RuntimeError('No se confirmó el ajuste de 25 ms.')
            self.info = info
            self.ultima = time.monotonic()
        except BaseException:
            self.cerrar()
            raise


sesion = SesionFija()

def estado():
    usb = os.path.exists(capturar.PUERTO)
    return {'usb':usb, 'ocupada':cerrojo.locked(),
            'preparada':usb and sesion.info is not None, **_fase}


def liberar_si_inactiva():
    global _fase
    if sesion.dev is None or not cerrojo.acquire(False):
        return
    try:
        if not os.path.exists(capturar.PUERTO) or time.monotonic()-sesion.ultima > 65:
            _fase = {'fase':'liberando'}
            sesion.cerrar()
    finally:
        _fase = {'fase':'libre'}
        cerrojo.release()


def preparar(modo):
    global _fase
    if modo not in ('fijo', 'auto'):
        return 400, {'error':'Modo inválido.'}
    if not cerrojo.acquire(False):
        return 409, {'error':'Cámara ocupada.'}
    try:
        if modo == 'fijo':
            sesion.preparar()
        else:
            _fase = {'fase':'liberando'}
            sesion.cerrar()
        return 200, {'preparada':sesion.info is not None}
    except (RuntimeError, OSError, ValueError, KeyError) as exc:
        return 502, {'error':str(exc) if isinstance(exc,RuntimeError) else
                     'No pude preparar la cámara. Revisá el USB y volvé a intentar.'}
    finally:
        _fase = {'fase':'libre'}
        cerrojo.release()

def archivo(nombre):
    if not NOMBRE.fullmatch(nombre):
        return None
    ruta = TOMAS / nombre
    if ruta.is_symlink() or not ruta.is_file():
        return None
    return ruta

def recientes():
    if not TOMAS.is_dir():
        return []
    resultados = []
    for ruta in sorted(TOMAS.glob('*.json'), key=lambda p:p.stem.partition('_')[2],reverse=True):
        if not archivo(ruta.name):
            continue
        try:
            ficha = json.loads(ruta.read_text(encoding='utf-8'))['panel']
            if archivo(ficha['imagen']) and ficha['datos']==ruta.name:
                resultados.append(ficha)
                if len(resultados)==8:
                    break
        except (OSError, ValueError, TypeError, KeyError):
            continue
    return resultados

def resumen_led(e):
    if not e['conectado']:
        return None
    return [i+1 for i in range(8) if e['mascara'] & (1<<i)]

def tomar(modo, instantanea):
    global _fase
    if modo not in MODOS:
        return 400, {'error':'Elegí un modo de captura válido.'}
    if not cerrojo.acquire(blocking=False):
        return 409, {'error':'Hay otra foto en curso. Esperá a que termine.'}
    try:
        t0 = time.monotonic()
        inicio = datetime.now().astimezone().isoformat()
        if modo == 'fijo':
            sesion.preparar()
        elif sesion.dev is not None:
            _fase = {'fase':'liberando'}
            sesion.cerrar()
        _fase = {'fase':'capturando'}
        antes = instantanea()
        despues = None
        confirmada = None
        demora = None
        def al_capturar():
            global _fase
            nonlocal despues, confirmada, demora
            despues = instantanea()
            confirmada = datetime.now().astimezone().isoformat()
            demora = round((time.monotonic()-t0)*1000)
            _fase = {'fase':'descargando','confirmacion_ms':demora,'porcentaje':0}
        def progreso(recibidos, n):
            _fase['porcentaje'] = recibidos*100//n
        if modo == 'fijo':
            ruta = capturar.bayer_preparado(sesion.dev, sesion.info, us=MODOS['fijo']['us'],
                                          destino=TOMAS, al_capturar=al_capturar, progreso=progreso)
            sesion.ultima = time.monotonic()
        else:
            ruta = capturar.capturar(**MODOS[modo], destino=TOMAS)
            despues = instantanea()
        json_path = ruta.with_suffix('.json')
        meta = json.loads(json_path.read_text(encoding='utf-8'))
        cambio = antes['rev'] != despues['rev']
        ficha = {
            'imagen':ruta.name, 'datos':json_path.name, 'modo':modo, 'inicio':inicio,
            'ancho':meta['ancho'], 'alto':meta['alto'],
            'leds':None if cambio else resumen_led(antes), 'cambio':cambio,
            'leds_inicio':resumen_led(antes), 'leds_final':resumen_led(despues),
            'brillo':meta.get('media',meta.get('brillo_medio_0_255')),
            'exposicion_us':meta.get('exposicion_us_estimada'),
        }
        if confirmada:
            ficha.update(confirmacion=confirmada, confirmacion_ms=demora,
                         total_ms=round((time.monotonic()-t0)*1000))
        meta['panel'] = ficha
        tmp = json_path.with_suffix('.tmp')
        tmp.write_text(json.dumps(meta,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
        tmp.replace(json_path)
        return 200, ficha
    except (RuntimeError,OSError,ValueError,KeyError) as exc:
        sesion.cerrar(restaurar=False)
        print('Cámara:',str(exc),flush=True)
        if not os.path.exists(capturar.PUERTO):
            return 503, {'error':'Conectá la ESP32-CAM por USB y volvé a intentar.'}
        if isinstance(exc, RuntimeError):
            return 502, {'error':str(exc)}
        return 502, {'error':'No se completó la foto. Cerrá otras aplicaciones que usen la ESP32-CAM y volvé a intentar.'}
    finally:
        _fase = {'fase':'libre'}
        cerrojo.release()
