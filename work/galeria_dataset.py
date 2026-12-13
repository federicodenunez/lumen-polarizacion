import csv,hashlib
from html import escape
from pathlib import Path

def renderizar():
    root=Path('sesiones/Dataset')
    with (root/'registro.csv').open(encoding='utf-8') as fp:
        filas=[r for r in csv.DictReader(fp) if r['led']]
    if not filas:return ''
    fotos={(int(r['filtro']),int(r['led']),r['polaridad']):r for r in filas}
    final=filas[-1]
    fmax=int(final['filtro'])
    def tarjeta(f,i,p):
        pol='Horizontal' if p=='H' else 'Vertical'
        r=fotos.get((f,i,p))
        if r:
            src=escape(r['archivo'])
            attr='src' if f==fmax else 'data-src'
            foto=(f'<a href="{src}" target="_blank" rel="noopener"><img {attr}="{src}" decoding="sync" loading="eager" '
                  f'width="1600" height="1200" alt="Filtro {f:02} · LED {i} · {pol}"></a>')
            porcentaje=f'{float(r["pct_255"]):.2f} %'.replace('.',',')
            detalle=f' · {porcentaje}<em>{escape(r["aviso"])}</em>'
        else:
            foto='<div class="pendiente">Pendiente</div>'
            detalle=''
        return f'<figure>{foto}<figcaption><i class="{p}">{pol}</i>{detalle}</figcaption></figure>'
    galeria=''
    opciones=f'<option value="ultima">Seguir la captura · Filtro {fmax:02}</option>'
    for f in range(1,fmax+1):
        cuenta=sum(k[0]==f for k in fotos)
        opciones+=f'<option value="F{f:02}">Filtro {f:02} · {cuenta}/16</option>'
        galeria+=f'<div class="fotos" id="F{f:02}"'+(' hidden' if f!=fmax else '')+'>'
        for i in range(1,9):
            galeria+=f'<article id="F{f:02}-LED{i}"><h3>LED {i}</h3>'+''.join(tarjeta(f,i,p) for p in 'HV')+'</article>'
        galeria+='</div>'
    ultimo=(f'<a id="ultimo" target="_blank" rel="noopener" href="{final["archivo"]}">Última foto · Filtro {fmax:02} · '
            f'{final["polaridad"]} · LED {final["led"]} ↗</a>')
    return (Path(__file__).with_name('visor_dataset.html').read_text().replace('{{GALERIA}}',galeria)
            .replace('{{OPCIONES}}',opciones).replace('{{ULTIMO}}',ultimo))

def publicar(contenido,escribir):
    version=hashlib.sha256(contenido.encode()).hexdigest()[:16]
    escribir('index.html',contenido.replace('{{VERSION}}',version))
    escribir('avance.js','window.versionDataset("'+version+'");\n')
