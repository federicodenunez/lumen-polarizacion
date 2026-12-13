"""Construye un HTML autocontenido y la distribución sin incluir datos personales."""
import base64
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'web'
ASSETS = ROOT / 'recursos'
OUT = ROOT.parent / 'outputs'


def render():
    html = (WEB / 'plantilla.html.in').read_text(encoding='utf8')
    for token,value in {
        '/*STYLE*/': '\n'.join((WEB / name).read_text(encoding='utf8') for name in ('style.css', 'visor.css')),
        '/*FONT*/': base64.b64encode((ASSETS / 'Geist.woff2').read_bytes()).decode(),
        '<!--CAMERA-->': (ASSETS / 'camara.svg').read_text(),
        '/*SCRIPT*/': '\n'.join((WEB / f'{name}.js').read_text(encoding='utf8') for name in ('icons','objects','film','model','visor','serial','app')),
    }.items():
        if html.count(token) != 1:
            raise ValueError(f'Se esperaba un único marcador {token} en la plantilla.')
        html = html.replace(token,value)
    return html


if __name__ == '__main__':
    # Ambas rutas se abren directamente con file://, sin servidor ni recursos externos.
    html = render().encode('utf8')
    OUT.mkdir(exist_ok=True)
    (WEB / 'index.html').write_bytes(html)
    standalone = OUT / 'La Caja.html'
    standalone.write_bytes(html)
    with ZipFile(OUT / 'La Caja.zip','w',compression=ZIP_DEFLATED) as z:
        z.write(standalone, 'La Caja/La Caja.html')
        for name in ['Iniciar.command','Iniciar.cmd','servidor.py','sensor.py','modelo.py','LEEME.md','requirements-modelo.txt','preparar_modelo.py']:
            z.write(ROOT/name,'La Caja/'+name)

