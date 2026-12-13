"""Sirve el panel estático y las mismas direcciones cortas que en Vercel."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

PUBLIC = Path(__file__).resolve().parent/'public'
class Panel(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args, directory=str(PUBLIC), **kwargs)
    def send_head(self):
        route=urlsplit(self.path).path
        if route in ('/guia','/predecir','/slides'):
            self.path='/slides.html' if route=='/slides' else '/index.html'
        if any(x.startswith('.') for x in Path(self.translate_path(self.path)).relative_to(PUBLIC).parts):
            return self.send_error(404)
        return super().send_head()
    def list_directory(self,path):
        return self.send_error(404)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1', 8080), Panel) as server:
        print('Lumen en http://127.0.0.1:8080/ · Ctrl+C para cerrar', flush=True)
        try: server.serve_forever()
        except KeyboardInterrupt: pass
