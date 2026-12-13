from pathlib import Path
import zipfile,shutil
root=Path(__file__).resolve().parent
out=root/'public'
s=(root/'panel.in').read_text().replace('<title>Panel de captura</title>','<title>Lumen · Cámara sin lente</title>')
def replace(a,b):
 global s
 assert a in s,a
 s=s.replace(a,b,1)
replace('<h1>Panel de captura</h1>','<h1>Panel de captura</h1>')
s=s[:s.index('  <div class="grupo dispositivos">')]+'''  <nav><button data-view="captura">Captura</button><button data-view="predecir">Predicción</button><button data-view="guia">Guía visual</button><a href="/slides">Slides</a></nav>
  <div class="grupo dispositivos">
   <button id="connect" class="accion"><span class="estado" id="usb"></span><span id="connText">Conectar equipo</span></button>
'''+s[s.index('   <button class="icono" id="teclas"'):]
replace('<p id="conexion" role="status"></p>','''<p id="conexion" role="status"></p><div id="captura">''')
replace('Sin lectura','Serie real')
replace('id="sensor">GC2145','id="sensor">GC2145')
replace('<div class="modos"', '''<div class="modos"''')
replace('   <button class="accion" id="foto"', '''   <div class="take"><button class="accion" id="upload"><svg viewBox="0 0 24 24"><path d="M12 16V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/></svg>Subir fotos</button>
   <button class="accion" id="foto"''')
replace('   <p id="estadoFoto"', '''   </div><p id="estadoFoto"''')
replace('   <div class="pie-foto" id="sinFoto">Sin foto seleccionada</div>', '''   <div class="under"><div class="choices"><select id="filter" aria-label="Filtro"></select><div id="axis"><button data-pol="H">H</button><button data-pol="V">V</button></div></div><button id="predict" class="accion mint"><svg viewBox="0 0 24 24"><path d="M2 12h4l3-9 5 18 3-9h5"/></svg>Predecir</button></div>''')
replace('<h2 id="tituloRecientes">Capturas recientes</h2>', '''<div class="grupo tabs"><button id="samples" aria-pressed="true">Serie real <small>208</small></button><button id="mine" aria-pressed="false">Mis fotos <small id="myCount">0</small></button></div>''')
replace('</main>', ''' </div>
 <section id="predecir" hidden></section>
 <section id="guia" hidden>'''+(root/'guia.html').read_text()+'''</section>
 <footer class="fila"><span>Lumen &nbsp; / &nbsp; Cámara sin lente</span><button data-view="guia">Cómo repetir el experimento ↗</button></footer>
</main>
<input type="file" accept="image/png,image/jpeg,image/webp" id="file" multiple hidden>
<dialog id="modal"></dialog>''')
replace('id="tituloRecientes"', 'id="tituloRecientes"') if 'id="tituloRecientes"' in s else None
replace('aria-labelledby="tituloRecientes"','aria-label="Fotos"')
replace('<kbd>?</kbd>','<kbd>?</kbd>')
replace('<dt>Prender o apagar un LED</dt>','<dt>Seleccionar LED</dt>')
s=s[:s.index('<svg id="logo"')]+ '<img class="brandcam" src="/camara.svg" alt="">' +s[s.index('</svg>',s.index('<svg id="logo"'))+6:]
s=s.replace('id="tituloCamara"', 'id="tituloCamara"').replace('Prender todos','Prender todos')
s+='''<script src="usb.js"></script><script src="app.js"></script></body></html>'''
(out/'index.html').write_text(s)
with zipfile.ZipFile(out/'montaje.zip','w',zipfile.ZIP_DEFLATED) as z:
 for p in sorted((out/'kit').glob('*')):
  z.write(p,(p.stem+'/' if p.suffix=='.ino' else '')+p.name)
 for name in ('clasificar.py','preparar_modelo.py'):
  z.write(root/name,'clasificacion/'+name)
 z.write(out/'predicciones.csv','resultados/predicciones.csv')
 for p in sorted((root/'resultados').glob('13_filtros_loo_una_vuelta_todas/*'))[-1].glob('*'):
  if p.name in ['tabla.csv','particiones.csv','resumen.json','features.csv','reporte.md']:z.write(p,'resultados/'+p.name)
