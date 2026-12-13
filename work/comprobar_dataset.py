from pathlib import Path
import hashlib, csv, json, re
root=Path('outputs/Dataset')
def tabla(nombre):
    with (root/nombre).open() as f:return list(csv.DictReader(f))
datos=tabla('dataset.csv')
orden=tabla('plan.csv')
archivos=tabla('registro.csv')
assert len(orden)==40 and len(datos)==16 and len(datos[0])==23
assert len({(r['posicion'],r['polaridad']) for r in datos})==16
assert {(r['posicion'],r['polaridad']) for r in datos}=={(str(i),p) for i in range(1,9) for p in 'HV'}
assert [(int(r['filtro']),r['polaridad']) for r in orden]==[(f,p) for f in range(1,21) for p in ('HV' if f%2 else 'VH')]
frames=set()
for row in datos:
    for f in range(1,21):
        file=row[f'filtro_{f:02}']
        if file:
            assert file==f"fotos/filtro{f:02}_pol{row['polaridad']}_pos{row['posicion']}.png"
            assert (root/file).is_file()
            frames.add(file)
assert frames=={row['archivo'] for row in archivos if row['led']}
pagina=(root/'index.html').read_text()
links=re.findall(r'href="([^"]+)"',pagina)
assert all((root/link).is_file() for link in links)
galeria=re.findall(r'<img (?:data-)?src="([^"]+)"',pagina)
assert len(galeria)==len(frames) and set(galeria)==frames
assert all((root/file).is_file() for file in galeria)
revision=re.search(r"const version='(\w+)'", pagina)[1]
assert revision in (root/'avance.js').read_text()
print(len(galeria),'fotos incluidas en el HTML',revision)
assert len(archivos)==len(set(row['archivo'] for row in archivos))
for row in archivos:
    assert (root/row['referencia']).exists()
    assert hashlib.sha256((root/row['archivo']).read_bytes()).hexdigest()==row['sha256']
print(len(frames),'fotos verificadas;',len(archivos)-len(frames),'fondos; 16 muestras, 20 columnas de filtros. Orden correcto.')
print('Avisos',[(a['grupo'],a['led'],a['aviso'],a['pct_255']) for a in archivos if a['aviso']][-10:])
