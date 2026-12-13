"""Muestra los dos originales de cada LED sin retocarlos."""
import csv
from pathlib import Path
import dataset_usb as s
def producir():
    with (s.ROOT/'registro.csv').open() as h:
        data={(int(d['filtro']),d['polaridad'],int(d['led'])):d for d in csv.DictReader(h) if d['led']}
    filas=[]
    for f in range(1,21):
        if not all((f,p,i) in data for p in 'HV' for i in range(1,9)): continue
        cards=''
        for i in range(1,9):
            a,b=[data[f,p,i] for p in 'HV']
            dh,dv=[float(z['senal']) for z in (a,b)]
            delta=dv-dh
            obs=' · '.join(p+' '+r['aviso'].lower() for p,r in zip('HV',[a,b]) if r['aviso'])
            filas.append([f,i,a['archivo'],b['archivo'],dh,dv,round(delta,5),a['pct_255'],b['pct_255'],obs])
            def panel(t):
                src=t['archivo']
                nombre='Horizontal' if t['polaridad']=='H' else 'Vertical'
                return f"""<figure><a target="_blank" href="{src}"><img src="{src}" alt="LED {i} {nombre}"></a><figcaption><b>{nombre}</b> · señal {float(t['senal']):.2f} · {float(t['pct_255']):.2f} % al máximo</figcaption></figure>"""
            cards+=f'<div><h2>LED {i} <span>{obs}</span></h2>{panel(a)}{panel(b)}</div>'
        s.texto(f'filtro{f:02}.html',f"""<!doctype html><html lang="es-AR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Filtro {f:02} · H y V</title>
        <style>body{{background:#101113;color:#f4f4f5;max-width:1100px;margin:auto;padding:4vw;font:16px/1.4 -apple-system,BlinkMacSystemFont,sans-serif}}div{{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:30px 0}}h1,h2{{letter-spacing:-.035em}}h2{{grid-column:1/-1;font-size:21px;margin:0}}span{{color:#ffca82;font:13px system-ui;margin-left:7px}}a,b{{color:#89e6b7;text-decoration:none}}figure{{margin:0}}figcaption,p{{color:#b2b5bc;font-size:14px}}img{{width:100%;aspect-ratio:4/3;border-radius:10px}}</style>
        <a href="index.html">← Ver todas las tandas</a><h1>Filtro {f:02} · Horizontal y vertical</h1><p>Señal media descontando la referencia de cada tanda, en niveles de 8 bits. El porcentaje al máximo indica cuántas muestras alcanzaron 255. Abrí la foto para ver el original Bayer.</p>{cards}</html>""")
    if filas:
        s.tabla('pares.csv',['filtro','led','archivo_H','archivo_V','senal_H','senal_V','diferencia_V_menos_H','pct_255_H','pct_255_V','avisos'],filas)
    print(len(filas),'pares disponibles')
if __name__=='__main__':producir()
