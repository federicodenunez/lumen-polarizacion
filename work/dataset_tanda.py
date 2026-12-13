"""Ejecuta una sola tanda explícita y vuelve a dejar apagados los LED."""
import dataset_usb as ds,control_usb as usb, sys,json,time,os,signal,fcntl
from pathlib import Path
from datetime import datetime
def ejecutar(g,capturador=None):
    if g not in [ds.clave(*p) for p in ds.PLAN]:raise ValueError('Tanda inexistente')
    f,p=ds.posicion(g)
    if ds.entrada(1,'H',0).with_suffix('.json').is_file():pend=ds.sincronizar(True)
    else:pend=ds.PLAN[0]
    ds.check((f,p)==pend,f'Tanda incorrecta. Toca {pend}')
    print(f'Tanda {ds.numero(f,p)}/40. Filtro {f} · {p}',flush=True)
    e=usb.estado()
    ref=ds.leer_ref() if ds.entrada(1,'H',0).with_suffix('.json').exists() else None
    if capturador is None:
        ds.check(ds.exposicion()==110,'Usar el capturador calibrado para esta serie')
        if not e['camara']['preparada']:usb.pedir('preparar','fijo')
        capturador=usb.obtener
    try:
        for i in range(9):
            if Path('work/pausar-serie').exists():sys.exit('Pausa solicitada')
            dst=ds.entrada(f,p,i)
            if dst.with_suffix('.json').exists():
                if not i:osc=usb.leer(dst,ds.cargar(dst.with_suffix('.json')))
                continue
            ds.check(not dst.exists(),f'Toma parcial {dst}. Revisar la descarga antes de continuar.')
            src,meta,img=capturador(i)
            conf=usb.ajustes(meta,ds.exposicion())
            if ref is None:ref=conf
            ds.check(conf==ref,f'Cambiaron los registros de la cámara. {conf} vs {ref}. Foto {src}')
            met=usb.analizar(img,osc if i else None)
            extra=dict(tipo='dataset',grupo=g,posicion=i or None,pin=i+1 if i else None,
                       color=None if not i else ('rojo' if i<6 else 'amarillo'),medidas=met)
            usb.guardar(src,meta,dst,extra)
            if not i:osc=img
            print(g, i,'media',met['media'],'porcentaje al máximo',met['p255_pct'],ds.avisos(i,met),flush=True)
            ds.sincronizar()
            if not i and met['media']>40:raise RuntimeError('Revisar el fondo antes de seguir')
    finally:
        usb.apagar()
        print('LED apagados',flush=True)
    if ds.numero(f,p)%2==0:
        from pares_filtros import producir
        producir()
    ds.sincronizar(True)

if __name__=='__main__':
    with open('work/sesion_dataset.lock','a') as bloqueo:
        fcntl.flock(bloqueo,fcntl.LOCK_EX|fcntl.LOCK_NB)
        ejecutar(sys.argv[1])
