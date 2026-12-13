"""Enlace opcional entre el navegador de esta máquina y Control 8 LED v2."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import Request, urlopen
import json, re, time, threading
ORIGIN = "https://lumen-polarizacion.vercel.app"
HOST = "127.0.0.1:17428"
LOCK = threading.Lock()

def panel(path, data=None):
    req = Request("http://127.0.0.1:15888/"+path, data=data,headers={"X-LED":"8"})
    with urlopen(req, timeout=88) as resp:
        return resp.read()

class Link(BaseHTTPRequestHandler):
    def valid(self):
        return self.headers.get("Host")==HOST and self.headers.get("Origin")==ORIGIN
    def reply(self, data=b"{}", status=200, media="application/json", info=None):
        self.send_response(status)
        self.send_header("Access-Control-Allow-Origin", ORIGIN)
        self.send_header("Access-Control-Allow-Headers","X-Lumen, Content-Type")
        self.send_header("Access-Control-Allow-Methods","POST, GET, OPTIONS")
        self.send_header("Access-Control-Allow-Private-Network","true")
        self.send_header("Access-Control-Expose-Headers","X-Foto")
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Type",media)
        self.send_header("Content-Length",str(len(data)))
        if info:
            self.send_header("X-Foto",json.dumps(info))
        self.end_headers()
        self.wfile.write(data)
    def do_OPTIONS(self):
        if not self.valid(): return self.send_error(403)
        self.reply()
    def dispatch(self):
        if not self.valid() or self.headers.get('X-Lumen')!='panel-v1':
            return self.send_error(403)
        if self.command=='GET' and self.path=='/estado':
            return self.reply(panel("estado"))
        if self.command!='POST' or not re.fullmatch(r'[1-8]',self.headers.get("Content-Length","")):
            return self.send_error(400)
        body=self.rfile.read(int(self.headers["Content-Length"]))
        if not LOCK.acquire(False):return self.reply(status=409)
        try:
            if self.path=='/accion' and body in tuple(x.encode() for x in "012345678a"):
                return self.reply(panel("accion",body))
            if self.path!='/foto' or body not in (b'fijo',b'bayer',b'color'):
                return self.send_error(400)
            shot=json.loads(panel("foto",body))
            filename=shot["imagen"]
            if shot["cambio"] or not re.fullmatch(r'(foto|bayer)_\d{8}_\d{6}_\d{6}\.(png|jpg)',filename):
                return self.reply(status=409)
            photo=panel("tomas/"+filename)
            info=dict(leds=shot["leds"],exp=(shot.get("exposicion_us") or 0)/1000,name=filename)
            self.reply(photo,media="image/png" if filename.endswith('.png') else "image/jpeg",info=info)
        finally:
            LOCK.release()
    def do_GET(self):
        try:self.dispatch()
        except (OSError,ValueError,KeyError):self.reply(status=502)
    do_POST=do_GET

if __name__=='__main__':
    if json.loads(panel("id")).get('app')!="UNO-LED8-CAM-v2":
        raise SystemExit("Abrí primero el panel Control 8 LED v2.")
    with ThreadingHTTPServer(('127.0.0.1',17428),Link) as s:
        print("Conector disponible en esta computadora. Abrí", ORIGIN, "y elegí Conectar equipo → Usar el panel local. Ctrl+C para salir.",flush=True)
        try:s.serve_forever()
        except KeyboardInterrupt:pass
