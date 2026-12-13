"""Acceso explícito al panel o a una GC2145 con DiffuserUSB. No maneja los LED."""
import os
import json
import re
import struct
import time
import zlib
from http.client import HTTPConnection, HTTPException

PANEL_PORT = 15888
WIDTH, HEIGHT = 1600, 1200
SIZE = WIDTH * HEIGHT
RATE = 921600


def panel_request(path, body=None, timeout=4):
    con = HTTPConnection("127.0.0.1", PANEL_PORT, timeout=timeout)
    try:
        con.request('GET' if body is None else 'POST', path, body, {'X-LED': '8'})
        response = con.getresponse()
        data = response.read(8 * 1024 * 1024)
        if response.status != 200:
            raise RuntimeError(json.loads(data).get('error', 'El panel rechazó la toma.'))
        return data if path.startswith('/tomas/') else json.loads(data)
    except (HTTPException, OSError, ValueError) as exc:
        raise RuntimeError('Revisá que Control 8 LED esté abierto y disponible en el puerto 15888.') from exc
    finally:
        con.close()


def progress():
    cam = panel_request('/estado', timeout=1)['camara']
    return {'message': {'preparando': 'Preparando el sensor…', 'capturando': 'Capturando la luz…',
                        'descargando': 'Foto capturada. Recibiendo los datos…'}.get(cam.get('fase'), 'Verificando la foto…'),
            'percent': cam.get('porcentaje', 0)}


def from_panel():
    if panel_request('/id').get('app') != 'UNO-LED8-CAM-v2':
        raise RuntimeError('El panel no es compatible. Abrí Control 8 LED v2.')
    cam = panel_request('/estado')['camara']
    if cam.get('ocupada') or not cam.get('usb'):
        raise RuntimeError('La cámara está ocupada o desconectada. Esperá a que esté libre.')
    record = panel_request('/foto', b'fijo', timeout=90)
    name = record.get('imagen', '')
    if record.get('cambio'):
        raise RuntimeError('Cambiaron los LED durante la toma. Repetí la captura con luz fija.')
    if (record.get('modo') != 'fijo' or (record.get('ancho'), record.get('alto')) != (WIDTH, HEIGHT)
            or not re.fullmatch(r'bayer_\d{8}_\d{6}_\d{6}\.png', name)):
        raise RuntimeError('El panel devolvió una toma inesperada.')
    data = panel_request('/tomas/' + name)
    if not data.startswith(b'\x89PNG\r\n\x1a\n') or data[16:26] != struct.pack('>IIBB', WIDTH, HEIGHT, 8, 0):
        raise RuntimeError('Se esperaba un PNG de 1600 × 1200 con un solo canal.')
    return data


def ports():
    try:
        from serial.tools.list_ports import comports
    except ImportError as exc:
        raise RuntimeError('Para USB directo, instalá pyserial con el paso USB del LEEME. También podés usar el panel.') from exc
    # The original Arduino shares the same FTDI chip. Never auto-open a port.
    return sorted(p.device for p in comports() if p.vid is not None
                  and p.device != os.environ.get('LUMEN_UNO_PORT') and not p.device.startswith('/dev/tty.'))


def png(raw):
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
    scanlines = b''.join(b'\x00' + raw[i:i + WIDTH] for i in range(0, len(raw), WIDTH))
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', WIDTH, HEIGHT, 8, 0, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(scanlines, 3)) + chunk(b'IEND', b''))


def fnv1a(data):
    value = 2166136261
    for b in data:
        value = ((value ^ b) * 16777619) & 0xffffffff
    return value


def receive(dev, kind, cmd=None, timeout=12):
    if cmd:
        dev.write((cmd + '\n').encode('ascii'))
    limit = time.monotonic() + timeout
    while time.monotonic() < limit:
        line = dev.readline(180).decode('ascii', 'replace').strip()
        if line.startswith('SHIPCAM ERROR'):
            raise RuntimeError('La cámara informó ' + line)
        if line.split()[:2] == ['SHIPCAM', kind]:
            return line.split()[2:]
    raise TimeoutError('No llegó la respuesta ' + kind + ' de DiffuserUSB.')


def fields(parts):
    return {k: int(v) for k, v in (item.split('=') for item in parts)}


def capture(dev, notify):
    dev.reset_input_buffer()
    for _ in range(5):
        try:
            identity = receive(dev, 'LISTA', '\nHOLA', .85)
            if 'PID=0x2145' not in identity:
                raise RuntimeError('El sensor conectado no es una GC2145.')
            break
        except TimeoutError:
            continue
    else:
        raise RuntimeError('No se detectó DiffuserUSB en el puerto seleccionado.')
    try:
        info = fields(receive(dev, 'INFO', 'MODO 1600 20'))
        if (info['ANCHO'] != WIDTH or info['SUB'] != 17 or info['FMT'] & 31 != 23
                or info['MHZ'] != 20 or info['LINEA_NS'] <= 0):
            raise RuntimeError('Modo de cámara incompatible.')
        lines = round(25000000 / info['LINEA_NS'])
        if not 1 <= lines <= 1200:
            raise RuntimeError('No se pudo fijar la exposición.')
        for attempt in range(2):
            try:
                fixed = fields(receive(dev, 'INFO', f'LINEAS {lines} 85'))
                break
            except RuntimeError as exc:
                if 'ERROR AJUSTE' not in str(exc) or attempt:
                    raise
                time.sleep(.9)
        expected = dict(ANCHO=WIDTH, SUB=17, FMT=info['FMT'], MHZ=20, LINEA_NS=info['LINEA_NS'],
                        AEC=0, AWB=0, EXP=lines, G=85, PRE=32, POST=64)
        if any(fixed.get(k) != v for k, v in expected.items()):
            raise RuntimeError('No se confirmó Bayer a 25 ms con ganancia 85.')
        notify('Capturando la luz…', 0)
        actual = fields(receive(dev, 'INFO', f'BAYER {RATE}'))
        stats = fields(receive(dev, 'MEDIDA'))
        n, w, h, checksum, rate = receive(dev, 'BAYER')
        if (int(n), int(w), int(h), int(rate), stats['N']) != (SIZE, WIDTH, HEIGHT, RATE, SIZE):
            raise RuntimeError('Dimensiones o velocidad inesperadas.')
        buf = bytearray()
        try:
            dev.baudrate = RATE
            limit = time.monotonic() + 5 + 12 * SIZE / RATE
            while len(buf) < SIZE and time.monotonic() < limit:
                buf.extend(dev.read(min(4096, SIZE - len(buf))))
                notify('Foto capturada. Recibiendo los datos…', len(buf)*100//SIZE)
        finally:
            time.sleep(.28)
            dev.baudrate = 115200
        if len(buf) != SIZE or sum(buf) != stats['SUMA'] or fnv1a(buf) != int(checksum, 16):
            raise RuntimeError('La transferencia quedó incompleta. Revisá el cable y repetí la toma.')
        if any(actual.get(k) != v for k, v in expected.items()):
            raise RuntimeError('Cambió el ajuste del sensor durante la captura.')
        return png(bytes(buf))
    finally:
        receive(dev, 'OK', 'AUTO', 6)


def from_usb(port, notify):
    if port not in ports():
        raise RuntimeError('Elegí un adaptador USB de cámara disponible.')
    import serial
    dev = serial.Serial(baudrate=115200, timeout=.25, write_timeout=2, exclusive=True)
    dev.dtr = dev.rts = False
    dev.port = port
    with dev:
        return capture(dev, notify)

