"""Mantiene la sesión del panel mientras se cambian los filtros. No enciende luces ni inicia capturas."""
import control_usb as u
from pathlib import Path
import time
start=time.monotonic()
while time.monotonic()-start<3.5*3600:
    if Path('work/fin-sesion-dataset').exists(): break
    e=u.pedir('estado')
    c=e['camara']
    if not c['usb'] or not c['preparada']:break
    if not c['ocupada'] and not e['mascara']:
        try:u.pedir('preparar','fijo')
        except RuntimeError as exc:
            if 'ocupada' not in str(exc): raise
    time.sleep(22)
