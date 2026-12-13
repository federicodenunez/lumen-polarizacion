"""Build the public experiment snapshot from verified measurements only."""
import sys, csv, json, shutil, hashlib, re, zipfile
from pathlib import Path
root=Path(__file__).resolve().parent
out=root/'public'
src=Path(sys.argv[1])
ds=src/'Dataset'
results=sorted((root/'resultados').glob('13_filtros_loo_una_vuelta_todas/*/predicciones.csv'))[-1]
def rows(p):
    with p.open() as f:return list(csv.DictReader(f))
photos=[]
for r in rows(ds/'registro.csv'):
    if not r['led'] or int(r['filtro'])>13:continue
    path=ds/r['archivo']
    assert hashlib.sha256(path.read_bytes()).hexdigest()==r['sha256']
    m=json.loads((ds/'metadatos'/(path.stem+'.json')).read_text())
    assert m['panel']['leds']==[int(r['led'])] and not m['panel']['cambio']
    item=dict(id=path.stem,f=int(r['filtro']),pol=r['polaridad'],led=int(r['led']),date=r['fecha'],mean=float(r['media']),sat=float(r['pct_255']),warning=r['aviso'],exp=m['exposicion_us_estimada']/1000)
    photos.append(item)
    if item['f']==13:shutil.copyfile(path,out/r['archivo'])
assert len(photos)==208
(out/'datos.json').write_text(json.dumps(dict(photos=photos,loo=rows(results)),separators=(',',':')))
shutil.copyfile(results,out/'predicciones.csv')
shutil.copyfile(src/'Conexion-8-LED.png',out/'plano.png')
for path in [src/'Berkeley/DiffuserUSB/DiffuserUSB.ino',src/'OchoLEDs/OchoLEDs.ino',src/'Conexion-8-LED.svg',ds/'config_usada.json']:
    shutil.copyfile(path,out/'kit'/path.name)
shutil.copyfile(root.parent/'caja/recursos/Geist.woff2',out/'Geist.woff2')
p=(src/'Panel/index.html').read_text()
(out/'base.css').write_text(p.split('<style>')[1].split('</style>')[0])
p=p.split('<script>')[0].split('<style>')[0]+'<link rel="stylesheet" href="base.css"><link rel="stylesheet" href="lumen.css">'+p.split('</style>')[1].split('<script>')[0]
(root/'panel.in').write_text(p)
