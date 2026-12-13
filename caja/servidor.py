"""Aplicación solo para 127.0.0.1. El inicio no consulta sensores ni abre puertos USB."""
import argparse
import json
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sensor

BASE = Path(__file__).resolve().parent
PAGE = BASE / 'La Caja.html'
if not PAGE.exists():
    PAGE = BASE.parent / 'outputs' / 'La Caja.html'
ADDRESS = ('127.0.0.1', 17423)
capture_lock = threading.Lock()
inference_lock = threading.Lock()
current = None
status = {}


def update(message, percent=0):
    global status
    status = {'message': message, 'percent': percent}


def take_photo(payload):
    global current
    if not capture_lock.acquire(blocking=False):
        raise RuntimeError('Hay otra toma en curso. Esperá a que termine.')
    try:
        update('Preparando el sensor…')
        current = payload.get('source')
        if current == 'panel':
            return sensor.from_panel()
        if current == 'usb':
            return sensor.from_usb(payload.get('port'), update)
        raise ValueError('Origen de captura inválido.')
    finally:
        current = None
        capture_lock.release()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def allowed(self):
        host = '127.0.0.1:' + str(self.server.server_port)
        return (self.headers.get('Host') == host and
                self.headers.get('Origin', 'http://' + host) == 'http://' + host)

    def reply(self, data, code=200, mime='application/json'):
        if not isinstance(data, bytes):
            data = json.dumps(data, ensure_ascii=False, allow_nan=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
        self.send_header('Content-Security-Policy', "default-src 'self'; script-src 'unsafe-inline'; "
                         "style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src data:; "
                         "connect-src 'self' data:; media-src blob:; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        try:
            self.wfile.write(data)
        except ConnectionError:
            pass

    def do_GET(self):
        if not self.allowed():
            return self.reply({}, 403)
        if self.path == '/':
            return self.reply(PAGE.read_bytes(), mime='text/html; charset=utf-8')
        if self.path == '/id':
            return self.reply({'app': 'la-caja-v1'})
        self.reply({}, 404)

    def do_POST(self):
        if (not self.allowed() or self.headers.get('X-La-Caja') != '1' or
                self.headers.get_content_type() != 'application/json'):
            return self.reply({}, 403)
        try:
            n = int(self.headers.get('Content-Length', '0'))
            if not 0 < n <= (64000000 if self.path == '/modelo' else 2048):
                return self.reply({'error': 'La solicitud es demasiado grande. Probá con similitud local.'}, 413)
            payload = json.loads(self.rfile.read(n))
            if not isinstance(payload, dict):
                return self.reply({}, 400)
            if self.path == '/puertos':
                return self.reply({'ports': sensor.ports()})
            if self.path == '/avance':
                return self.reply(sensor.progress() if current == 'panel' else status)
            if self.path == '/foto':
                return self.reply(take_photo(payload), mime='image/png')
            if self.path == '/modelo':
                if not inference_lock.acquire(blocking=False):
                    raise RuntimeError('Hay otra predicción en curso. Esperá unos segundos.')
                try:
                    from modelo import predict
                    return self.reply(predict(payload))
                finally:
                    inference_lock.release()
            self.reply({}, 404)
        except (RuntimeError, TimeoutError) as exc:
            self.reply({'error': str(exc)}, 409)
        except OSError:
            self.reply({'error': 'No se pudo acceder al USB. Revisá el adaptador y cerrá otros programas de captura.'}, 503)
        except (KeyError, TypeError, ValueError, OverflowError):
            self.reply({'error': 'Los datos recibidos tienen un formato inesperado.'}, 400)
        except Exception as exc:
            print(type(exc).__name__, str(exc), flush=True)
            self.reply({'error': 'No se completó la operación. Revisá la consola del lanzador.'}, 500)


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--sin-abrir', action='store_true')
    options = args.parse_args()
    url = f'http://{ADDRESS[0]}:{ADDRESS[1]}/'
    if not PAGE.exists():
        raise SystemExit('Falta La Caja.html. Extraé el ZIP completo antes de iniciar.')
    try:
        server = ThreadingHTTPServer(ADDRESS, Handler)
    except OSError:
        raise SystemExit('El puerto 17423 está ocupado. Si ya iniciaste La caja real sin lente, volvé a ' + url)
    print('La caja real sin lente · ' + url + '\nDejá esta ventana abierta. Ctrl+C para cerrar.', flush=True)
    if not options.sin_abrir:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()

