"""Sesión guiada, una combinación confirmada por ejecución. Los PNG originales del panel son inmutables."""
from pathlib import Path
import os, sys, json, csv, io, hashlib, itertools, argparse, time, fcntl, contextlib, shutil, zipfile
import control_usb as usb
ROOT=Path('sesiones/Dataset')
TEMP=Path('sesiones/tomas_dataset')
def exposicion():
    archivo=TEMP/'lineas.txt'
    return int(archivo.read_text()) if archivo.exists() else 110
PLAN=[(f,p) for f in range(1,21) for p in ('HV' if f%2 else 'VH')]
def clave(f,p):return f'F{f:02}{p}'
def nombre(f,p,i):
    return Path('fotos' if i else 'oscuro')/(f'filtro{f:02}_pol{p}'+(f'_pos{i}' if i else '')+'.png')
def ficha(f,p,i):return Path('metadatos')/nombre(f,p,i).with_suffix('.json').name
def entrada(f,p,i):
    return TEMP/clave(f,p)/(f'pos{i}.png' if i else 'oscuro.png')
def nueva_ruta(f,p,i):return ROOT/nombre(f,p,i)
def posicion(g):
    return next((t for t in PLAN if clave(*t)==g),None)
def numero(f,p):return PLAN.index((f,p))+1
def accion(f,p):
    n=numero(f,p)
    if n==1: return 'Colocar filtro 01 y lámina horizontal'
    if n%2==0:return f'Girar solo la lámina a {"horizontal" if p=="H" else "vertical"}. Conservar el filtro {f:02}'
    return f'Cambiar solo el filtro al {f:02}. Mantener {p}'
def texto(dest,t):
    dst=ROOT/dest
    dst.parent.mkdir(parents=True,exist_ok=True)
    tmp=dst.with_suffix(dst.suffix+'.tmp')
    tmp.write_text(t,encoding='utf-8')
    tmp.replace(dst)
def tabla(dest,cab,datos):
    h=io.StringIO(newline='')
    w=csv.writer(h)
    w.writerow(cab)
    w.writerows(datos)
    texto(dest,h.getvalue())
def check(ok,msg):
    if not ok: raise ValueError(msg)
def validacion(m,f,p,i,ref):
    u=m['panel'];c=m['control']
    check((c['grupo'],c['tipo'],c['posicion'],c['pin'])==(clave(f,p),'dataset',i or None,i+1 if i else None),'Etiqueta incorrecta')
    check(u['modo']=='fijo' and not u['cambio'] and u['leds']==u['leds_inicio']==u['leds_final']==([i] if i else []),'LED incorrecto')
    check(m['sensor']=='GC2145' and (m['ancho'],m['alto'])==(1600,1200) and m['formato']=='Bayer 8','Sensor o formato incorrecto')
    check(usb.ajustes(m,exposicion())==ref and m['registros']['LINEA_NS']==227625,'Revisar ajuste manual de cámara')
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def cargar(path):return json.loads(path.read_text(encoding='utf-8'))
def guardar_nuevo(dest,datos):
    dest.parent.mkdir(parents=True,exist_ok=True)
    if dest.exists():
        check(dest.read_bytes()==datos, f'Ya existe otra toma en {dest}')
        return
    temp=dest.with_suffix(dest.suffix+'.nueva')
    temp.write_bytes(datos)
    temp.replace(dest)
def config(ref):
    return dict(polaridades=['H','V'],posiciones=[[i,-1] for i in range(2,10)],cantidad_filtros=20,camara='ESP32-CAM GC2145 USB',canal='Bayer 8',resolucion=[1600,1200],exposicion_us_estimada=exposicion()*227.625,ganancia=85,lente_original=False,registros=ref,orden='Impares H V / pares V H')
def leer_ref():
    ref=usb.ajustes(cargar(entrada(1,'H',0).with_suffix('.json')),exposicion())
    cfg=ROOT/'config_usada.json'
    if not cfg.exists(): texto('config_usada.json',json.dumps(config(ref),ensure_ascii=False,indent=2)+'\n')
    check(cargar(cfg)==config(ref),'Cambió la configuración inicial')
    return ref
def importar(f,p,i,ref,verificar=True):
    path=entrada(f,p,i)
    m=cargar(path.with_suffix('.json'))
    validacion(m,f,p,i,ref)
    c=m['control']
    if verificar:
        check(sha(path)==c['sha256'],'SHA inválido')
        usb.leer(path,m)
    c.update(filtro=f,polaridad=p,tanda=numero(f,p),muestra=(i if p=='H' else i+8) if i else None,
             archivo=nombre(f,p,i).as_posix(),referencia=nombre(f,p,0).as_posix(),lente_original=False)
    guardar_nuevo(nueva_ruta(f,p,i),path.read_bytes())
    guardar_nuevo(ROOT/ficha(f,p,i),(json.dumps(m,indent=2,ensure_ascii=False)+'\n').encode())
def avisos(i,d):
    if not i: return ['Fondo alto'] if d['media']>40 else []
    return (['Baja señal'] if d['p995']<10 else [])+(['Saturación'] if d['p250_pct']>1 else [])
def sincronizar(verificar=False):
    ref=leer_ref()
    lista={};usadas=set();lista_tomas=[];pasos=[];pendiente=None
    for f,p in PLAN:
        g=clave(f,p);cuenta=0;alertas=[];osc=False
        for i in range(9):
            dat=ROOT/ficha(f,p,i)
            if not dat.exists() and entrada(f,p,i).with_suffix('.json').exists():
                importar(f,p,i,ref)
            if not dat.exists():continue
            m=cargar(dat); c=m['control']; a=m['panel']
            validacion(m,f,p,i,ref)
            check(a['imagen'] not in usadas,'Se repitió una captura')
            usadas.add(a['imagen'])
            path=nueva_ruta(f,p,i)
            check(path.is_file() and path.stat().st_size>0 and c['archivo']==nombre(f,p,i).as_posix(),'Falta el archivo de imagen')
            if verificar:
                check(sha(path)==c['sha256'],f'Archivo alterado {path}')
                check((c['filtro'],c['polaridad'],c['tanda'])==(f,p,numero(f,p)),'Inconsistencia en las etiquetas')
            d=c['medidas']
            avis=avisos(i,d)
            if avis:alertas.append(f'{i} '+', '.join(avis))
            if i:
                cuenta+=1
                lista[(f,p,i)]=c['archivo']
            else:osc=True
            lista_tomas.append([numero(f,p),g,c['muestra'],f,p,i or '',c['pin'],c['color'],c['archivo'],c['referencia'],
                                a['confirmacion'],d['media'],d.get('senal'),d.get('p995'),d['p250_pct'],d['p255_pct'],
                                ', '.join(avis),c['sha256']])
        if cuenta!=8 or not osc:
            if pendiente is None: pendiente=(f,p)
        pasos.append([numero(f,p),f,p,accion(f,p),cuenta,int(osc),' · '.join(alertas)])
    tabla('dataset.csv',['muestra','posicion','polaridad']+[f'filtro_{f:02}' for f in range(1,21)],
          [[i+(8 if p=='V' else 0),i,p]+[lista.get((f,p,i),'') for f in range(1,21)] for p in 'HV' for i in range(1,9)])
    tabla('registro.csv','tanda grupo muestra filtro polaridad led pin color archivo referencia fecha media senal p995 pct_250 pct_255 aviso sha256'.split(),lista_tomas)
    tabla('plan.csv',['tanda','filtro','polaridad','cambio','fotos','oscuro','avisos'],pasos)
    actual=clave(*pendiente) if pendiente else 'FINAL'
    from progreso_dataset import html
    from galeria_dataset import publicar
    publicar(html(lista,pasos,actual),texto)
    texto('estado.json',json.dumps(dict(fotos=len(lista),referencias=len(usadas)-len(lista),siguiente=actual,
             indicacion=accion(*pendiente) if pendiente else 'Serie completa',tandas=pasos),indent=1,ensure_ascii=False))
    print(len(lista),'de 320 fotos,',len(usadas)-len(lista),'referencias. Siguiente',actual,flush=True)
    return pendiente
if __name__=='__main__' and len(sys.argv)==1:sincronizar(True)
