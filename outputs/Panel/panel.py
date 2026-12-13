"""Panel local para un solo UNO ya identificado. No instala ni carga firmware."""
import json, os, platform, queue, re, subprocess, sys, threading, time, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import urlopen
import serial
import camara
from serial.tools import list_ports

BASE = Path(__file__).resolve().parent
UNO = os.environ.get('LUMEN_UNO_PORT', '')
HOST = '127.0.0.1'
PUERTO = 15888
URL = f'http://{HOST}:{PUERTO}'
PATRON = re.compile(rb'LED8 ([0-9]{1,3})')
ORDEN = re.compile(r'[0-8a]')
bandeja = queue.Queue(maxsize=70)
candado = threading.Lock()
salir = threading.Event()
estado = dict(rev=0, conectado=False, aviso='Buscando el UNO', mascara=0)

def instantanea():
    with candado:
        return dict(estado)

def actualizar(**cambios):
    with candado:
        if any(estado.get(k)!=v for k,v in cambios.items()):
            estado.update(cambios)
            estado['rev']+=1

def descubrir():
    if not UNO or UNO == camara.capturar.PUERTO:
        return None
    return next((p.device for p in list_ports.comports() if p.device==UNO),None)

def leer(s,limite,esperar=None):
    while not salir.is_set() and time.monotonic()<limite:
        m=PATRON.fullmatch(s.readline(64).strip())
        if m and int(m.group(1))<=255:
            mascara=int(m.group(1))
            actualizar(conectado=True,aviso='UNO conectado',mascara=mascara)
            if esperar is None or mascara == esperar:
                return True
    return False

def confirmar(s,orden):
    actual=instantanea()['mascara']
    if orden=='?': esperado=None
    elif orden=='0': esperado=0
    elif orden=='a': esperado=255
    else: esperado=actual ^ (1 << (int(orden)-1))
    s.write(orden.encode())
    if not leer(s,time.monotonic()+0.9,esperado):
        raise TimeoutError('No llegó la confirmación del UNO')

def rechazar():
    while True:
        try:
            _,buzon=bandeja.get_nowait()
        except queue.Empty:
            break
        buzon.put(False)

def atender_serie():
    while not salir.is_set():
        try:
            dispositivo=descubrir()
            if not dispositivo:
                actualizar(conectado=False,aviso='Conectá el UNO por USB',mascara=0)
                rechazar()
                salir.wait(1)
                continue
            actualizar(conectado=False,aviso='Verificando el UNO',mascara=0)
            puerto = serial.Serial(baudrate=115200,timeout=0.07,write_timeout=0.7,exclusive=True)
            puerto.dtr = puerto.rts = False
            puerto.port = dispositivo
            with puerto as s:
                # La apertura puede reiniciar el UNO. Un mensaje válido confirma el firmware.
                s.write(b'?')
                if not leer(s,time.monotonic()+2.5):
                    s.write(b'?')
                    if not leer(s,time.monotonic()+1):
                        raise TimeoutError('Sin identificación')
                anterior=time.monotonic()
                while not salir.is_set():
                    if s.in_waiting:
                        leer(s,time.monotonic()+0.08)
                        anterior=time.monotonic()
                    try:
                        orden,buzon=bandeja.get(timeout=0.025)
                    except queue.Empty:
                        if time.monotonic()-anterior > 1.1:
                            confirmar(s,'?')
                            anterior=time.monotonic()
                        continue
                    try:
                        confirmar(s,orden)
                        buzon.put(True)
                        anterior=time.monotonic()
                    except Exception:
                        buzon.put(False)
                        raise
        except (OSError,serial.SerialException,ValueError) as exc:
            print('USB',str(exc),flush=True)
            actualizar(conectado=False,aviso='Revisá el USB y cerrá el monitor serie',mascara=0)
            rechazar()
            salir.wait(1.2)

class Peticion(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def valido(self):
        return self.headers.get('Host')==f'{HOST}:{PUERTO}' and self.headers.get('Origin',URL)==URL
    def responder(self,datos,tipo='application/json',codigo=200):
        if not isinstance(datos,bytes):
            datos=json.dumps(datos,ensure_ascii=False).encode('utf-8')
        self.send_response(codigo)
        self.send_header('Content-Type',tipo if tipo.startswith('image/') else tipo+'; charset=utf-8')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('Content-Length',str(len(datos)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        try: self.wfile.write(datos)
        except (ConnectionError,OSError): pass
    def do_GET(self):
        if not self.valido(): return self.responder({},codigo=403)
        if self.path=='/': return self.responder((BASE/'index.html').read_bytes(),'text/html')
        if self.path=='/plano.svg': return self.responder((BASE.parent/'Conexion-8-LED.svg').read_bytes(),'image/svg+xml')
        if self.path=='/estado': return self.responder({**instantanea(), 'camara':camara.estado()})
        if self.path=='/fotos': return self.responder(camara.recientes())
        if self.path.startswith('/tomas/'):
            ruta=camara.archivo(self.path[len('/tomas/'):])
            if ruta is None: return self.responder({},codigo=404)
            tipo={'.png':'image/png','.jpg':'image/jpeg','.json':'application/json'}[ruta.suffix]
            return self.responder(ruta.read_bytes(),tipo)

        if self.path=='/id': return self.responder({'app':'UNO-LED8-CAM-v2','preparar':True})
        self.responder({},codigo=404)
    def do_POST(self):
        if not self.valido() or self.headers.get('X-LED')!='8' or self.path not in ('/accion','/foto','/preparar'):
            return self.responder({},codigo=403)
        tam=self.headers.get('Content-Length','0')
        if not tam.isdigit() or not 1<=int(tam)<=5: return self.responder({},codigo=400)
        orden=self.rfile.read(int(tam)).decode('ascii',errors='replace')
        if self.path=='/preparar':
            codigo,datos=camara.preparar(orden)
            return self.responder(datos,codigo=codigo)
        if self.path=='/foto':
            codigo,datos=camara.tomar(orden,instantanea)
            return self.responder(datos,codigo=codigo)
        if not ORDEN.fullmatch(orden): return self.responder({},codigo=400)
        if not instantanea()['conectado']: return self.responder(instantanea(),codigo=503)
        buzon=queue.Queue()
        try:
            bandeja.put_nowait((orden,buzon))
            ok=buzon.get(timeout=2.6)
        except (queue.Empty,queue.Full):
            ok=False
        self.responder(instantanea(),codigo=200 if ok else 503)

def abrir():
    if '--sin-abrir' not in sys.argv:
        if platform.system()=='Darwin':subprocess.Popen(['open',URL])
        else:webbrowser.open(URL)

def cuidar_camara():
    while not salir.wait(2):
        camara.liberar_si_inactiva()

def main():
    if not UNO or not camara.capturar.PUERTO or UNO == camara.capturar.PUERTO:
        sys.exit('Indicá puertos distintos en LUMEN_UNO_PORT y LUMEN_CAM_PORT antes de abrir el panel.')

    try:
        servidor=ThreadingHTTPServer((HOST,PUERTO),Peticion)
    except OSError:
        try:
            with urlopen(URL+'/id',timeout=1) as res:
                if json.load(res).get('app')=='UNO-LED8-CAM-v2':
                    abrir()
                    return
        except Exception:pass
        sys.exit('El puerto local 15888 está ocupado.')
    print('Control de los 8 LED en '+URL+'\nDejá abierta esta ventana. Ctrl+C cierra el panel y libera el USB.',flush=True)
    hilo=threading.Thread(target=atender_serie,daemon=True)
    hilo.start()
    threading.Thread(target=cuidar_camara,daemon=True).start()
    abrir()
    try:servidor.serve_forever()
    except KeyboardInterrupt:pass
    finally:
        servidor.server_close()
        with camara.cerrojo:
            camara.sesion.cerrar()
        salir.set()
        hilo.join(1)

if __name__=='__main__': main()
