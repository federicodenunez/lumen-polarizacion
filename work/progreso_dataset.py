from html import escape
from pathlib import Path
from galeria_dataset import renderizar
def html(mapa,pasos,actual):
    n=len(mapa)
    alerta=next((a[3] for a in pasos if a[4]!=8 or not a[5]),'Serie completa')
    for k,f,p,_,cuenta,fondo,_ in pasos:
        if actual==f'F{f:02}{p}' and (cuenta or fondo):
            alerta=f'Tanda {k}/40 · Filtro {f:02} · {p} · {cuenta}/8 guardadas. Mantené la caja cerrada.'
    fila=''
    for k,f,p,_,cuenta,fondo,avisos in pasos:
        txt=f'F{f:02}{p}'
        enlaces=''.join(f'<a href="{mapa[f,p,i]}" title="Filtro {f:02} · {p} · LED {i}" target="_blank">{i}</a>' if (f,p,i) in mapa else f'<span>{i}</span>' for i in range(1,9))
        osc=f'<a href="oscuro/filtro{f:02}_pol{p}.png" target="_blank">Fondo</a>' if fondo else '<small>Fondo</small>'
        fila+=f'<section class="{"activo" if txt==actual else ""}"><b>{k:02}</b><strong>Filtro {f:02}</strong><i class="{p}">{p}</i><div>{enlaces}</div>{osc}<small>{cuenta}/8</small><em>{escape(avisos)}</em></section>'
    completo=sum(c==8 and o==1 for _,_,_,_,c,o,_ in pasos)
    pares=''.join(f'<a href="filtro{f:02}.html">Filtro {f:02}</a>' for f in range(1,21)
                  if all((f,p,i) in mapa for p in 'HV' for i in range(1,9))
                  and Path(f'sesiones/Dataset/filtro{f:02}.html').is_file())
    if pares:
        pares=f'<h2>Comparar horizontal y vertical por LED</h2><nav>{pares}<a href="pares.csv">Mediciones por par</a></nav>'
    if actual=='F01V' and pasos[0][6] and not pasos[1][5] and not pasos[1][4]:
        alerta='Antes del giro, revisá los avisos de la tanda 01. Si se repite, conservá el filtro 01 en H.'
    return f'''<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dataset · 20 filtros</title>
<style>
*{{box-sizing:border-box}}body{{background:#101113;color:#f4f4f5;font:15px/1.45 -apple-system,BlinkMacSystemFont,sans-serif;font-variant-numeric:tabular-nums;margin:0 auto;max-width:1050px;padding:36px 5%}}small,b,span,p{{color:#a8abb0;font-size:14px}}h1{{font-size:clamp(28px,5vw,42px);letter-spacing:-.04em;margin:6px 0}}progress{{display:block;width:100%;accent-color:#89e6b7;height:10px;margin:14px 0 28px}}h2{{font-size:19px;font-weight:550}}section{{border-top:1px solid #303237;display:grid;grid-template-columns:32px 84px 25px 1fr 63px 48px;align-items:center;gap:8px;padding:12px 5px}}.activo{{background:#172c26}}i,em{{font-style:normal}}i{{font-weight:600}}em{{color:#f6bd81;font-size:12px;grid-column:2/-1}}em:empty{{display:none}}.H{{color:#9acffe}}.V{{color:#bdb5ff}}section div{{display:flex;gap:5px;justify-content:center}}a{{color:#89e6b7;text-decoration:none}}a:hover{{text-decoration:underline}}div a,div span{{text-align:center;flex:1;max-width:42px;line-height:32px;border-radius:6px;background:#212327}}div a{{background:#203c31}}nav{{display:flex;gap:18px;margin:20px 0;flex-wrap:wrap}}@media(max-width:730px){{section{{grid-template-columns:28px 90px auto 60px 40px}}section div{{grid-row:2;grid-column:1/-1}}}}
</style>
<small>GC2145 · SIN LENTE ORIGINAL · 1600 × 1200</small>
<h1>{n} de 320 fotos</h1><small>{completo} de 40 tandas · 16 muestras · 20 filtros</small>
<progress value="{n}" max="320"></progress>
<h2>{escape(alerta)}</h2>
{renderizar()}
<h2>Registro de tandas</h2>
<p>Cada número abre la foto de ese LED. H indica horizontal y V vertical.</p>
<nav><a href="dataset.csv">Tabla de muestras</a><a href="registro.csv">Mediciones</a><a href="plan.csv">Orden de captura</a></nav>
{pares}
{fila}<p>El aviso de saturación indica que más del 1 % de las muestras llegó a 250 o más. La señal es baja si el percentil 99,5 de la diferencia con el fondo queda por debajo de 10.</p></html>'''
