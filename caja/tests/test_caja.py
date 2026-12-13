"""Pruebas locales sin dispositivos ni llamadas al panel."""
from io import BytesIO
from pathlib import Path
from unittest import TestCase, mock
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import sensor
import servidor


class Simulador:
    """Emite la secuencia de registros y bytes del firmware DiffuserUSB."""
    def __init__(self, corrupt=False):
        self.commands = []
        self.baudrate = 115200
        fixed = b'SHIPCAM INFO ANCHO=1600 MHZ=20 SUB=17 FMT=23 LINEA_NS=227625 PRE=32 POST=64 EXP=110 G=85 AEC=0 AWB=0\n'
        payload = bytes(range(256)) * (sensor.SIZE // 256)
        checksum = sensor.fnv1a(payload)
        self.r = BytesIO(b'SHIPCAM LISTA PID=0x2145\n' + fixed*3 +
                         f'SHIPCAM MEDIDA N={sensor.SIZE} SUMA={sum(payload)}\n'.encode() +
                         f'SHIPCAM BAYER {sensor.SIZE} 1600 1200 {checksum:08X} 921600\n'.encode()
                         + (bytes(sensor.SIZE) if corrupt else payload) + b'SHIPCAM OK\n')

    def readline(self, n):
        return self.r.readline(n)

    def write(self, b):
        self.commands.append(b.strip())

    def reset_input_buffer(self):
        pass

    def read(self, n):
        return self.r.read(n)


class Tests(TestCase):
    def test_usb(self):
        sim = Simulador()
        data = sensor.capture(sim, lambda *args: None)
        self.assertEqual(data[:8], b'\x89PNG\r\n\x1a\n')
        self.assertEqual(sim.commands, [b'HOLA', b'MODO 1600 20', b'LINEAS 110 85', b'BAYER 921600', b'AUTO'])
        self.assertEqual(sim.baudrate, 115200)

    def test_usb_error(self):
        sim = Simulador(corrupt=True)
        with self.assertRaisesRegex(RuntimeError, 'incompleta'):
            sensor.capture(sim, lambda *args: None)
        self.assertEqual(sim.commands[-1], b'AUTO')

    @mock.patch('sensor.panel_request')
    def test_panel(self, http):
        name = 'bayer_20261213_120000_000000.png'
        im = sensor.png(bytes(sensor.SIZE))
        http.side_effect = [{'app':'UNO-LED8-CAM-v2'}, {'camara':{'usb': True}},
                            {'imagen':name, 'modo':'fijo', 'ancho':1600, 'alto':1200}, im]
        self.assertEqual(servidor.take_photo({'source':'panel'}), im)
        self.assertEqual(http.call_args_list, [mock.call('/id'), mock.call('/estado'),
                                               mock.call('/foto', b'fijo', timeout=90),
                                               mock.call('/tomas/'+name)])
        self.assertIsNone(servidor.current)

    @mock.patch('sensor.panel_request')
    def test_panel_ocupado(self, http):
        http.side_effect = [{'app':'UNO-LED8-CAM-v2'}, {'camara':{'usb':True, 'ocupada':True}}]
        with self.assertRaisesRegex(RuntimeError, 'ocupada'):
            servidor.take_photo({'source':'panel'})
        self.assertEqual(http.call_count, 2)
        self.assertFalse(servidor.capture_lock.locked())

    @mock.patch('sensor.panel_request')
    def test_cambio_led(self,http):
        http.side_effect = [{'app':'UNO-LED8-CAM-v2'}, {'camara':{'usb':True}}, {'cambio':True}]
        with self.assertRaisesRegex(RuntimeError, 'LED'):
            servidor.take_photo({'source':'panel'})
        self.assertEqual(http.call_count,3)

    def test_en_curso(self):
        with servidor.capture_lock:
            with self.assertRaisesRegex(RuntimeError, 'en curso'):
                servidor.take_photo({'source':'usb'})

