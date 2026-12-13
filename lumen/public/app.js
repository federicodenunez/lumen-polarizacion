'use strict';
const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)],num=(v,n=2)=>Number(v).toFixed(n).replace('.',','),pad=i=>String(i).padStart(2,'0');
const tick=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let photos=[],loo=[],mine=[],current,filter=13,axis='V',mask=0,busy=false,testing=false,stream=null,db,metaUrl,view='captura',source='archivo',camera=false,uno=false,series=[],pendingPrediction=false;
const lights=()=>Array.from({length:8},(_,i)=>i+1).filter(i=>mask&(1<<(i-1)));
const gallery=()=>current.own?mine:photos.filter(p=>p.pol===axis&&p.f===filter);
const url=p=>p.own?p.url:'/fotos/'+p.id+'.webp';
const full=p=>!p.own&&p.f===13?'/fotos/'+p.id+'.png':url(p);
const label=p=>p.own?p.name:'F'+pad(p.f)+' · '+p.pol+' · LED '+p.led;
const formatAxis=p=>p==='H'?'Horizontal':'Vertical';
function notice(text,error=false){$('estadoFoto').textContent=text;$('estadoFoto').className='aviso'+(error?' error':'')}
function fail(e){if(e.name==='NotFoundError'||e.name==='AbortError')return;
 const message=e.name==='NotAllowedError'?'Falta permiso para usar el dispositivo. Revisá los permisos del sitio.':e.message;
 if($('modal').open){$('dialogError').textContent=message}else{notice(message,true);$('conexion').textContent=message}}
function modal(title,html){
 $('modal').innerHTML='<div class="fila"><h2>'+title+'</h2><button class="icono" aria-label="Cerrar" id="closeModal">✕</button></div>'+html+'<p id="dialogError" role="alert" style="color:#ba3922"></p>';
 $('closeModal').onclick=()=>$('modal').close();if(!$('modal').open)$('modal').showModal();
}
$('modal').onclose=()=>{stream?.getTracks().forEach(t=>t.stop());stream=null};
function route(v,write=true){
 if(!current)return;
 if(testing||busy){notice('Esperá a que termine la operación.');return}
 view=v;
 for(const k of ['captura','predecir','guia'])$(k).hidden=k!==v;
 all('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.view===v?'page':'false'));
 if(write)history.pushState(null,'',v==='captura'?'/':'/'+v);
 if(v==='predecir')analysis();
 $('conexion').textContent='';window.scrollTo(0,0)
}
function pathView(){return ({'/predecir':'predecir','/guia':'guia'})[location.pathname]||'captura'}
window.onpopstate=()=>route(pathView(),false);
document.addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b)route(b.dataset.view)});
function status(){
 $('usb').className='estado'+(camera||uno?' ok':'');
 $('connText').textContent=source==='bridge'?'Panel local':uno&&camera?'Equipo USB':uno?'UNO conectado':camera?'Cámara USB':'Conectar equipo';
 $('count').textContent=uno?lights().length+' de 8 encendidos':'Explorar LED · serie real';
 $('count').className=uno&&mask?'encendido':'';
 all('.luz').forEach((b,i)=>{b.setAttribute('aria-pressed',uno?!!(mask&(1<<i)):!current?.own&&current?.led===i+1);
 b.disabled=busy||testing;b.title=uno?'Alternar LED '+(i+1):'Ver toma del LED '+(i+1)});
 $('cero').disabled=$('todos').disabled=$('probar').disabled=busy;
 $('cero').disabled=$('todos').disabled=busy||testing;
 $('textoPrueba').textContent=testing?'Detener':'Probar 1 → 8';
 $('probar').classList.toggle('activo',testing);
 for(const id of ['foto','upload','predict','filter','connect'])$(id).disabled=busy||testing;
 all('input[name=modo],#axis button').forEach(x=>x.disabled=busy||testing);
 $('textoFoto').textContent=busy?'Capturando…':'Sacar foto';
 $('visor').setAttribute('aria-busy',busy);$('foto').classList.toggle('ocupada',busy);
 $('sensor').textContent=source==='bridge'?'GC2145 · Panel':camera?'GC2145 · USB':'GC2145';
}
function select(p){
 if(!p)return;
 current=p;filter=p.f;if(p.pol)axis=p.pol;if(!p.own)notice('');
 $('filter').value=filter;
 all('[data-pol]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pol===(p.own?p.pol:axis)));
 $('imagen').src=url(p);$('imagen').alt=label(p);
 $('espera').hidden=true;
 for(const k of ['horaFoto','ampliar','datosFoto','herramientas','galeria'])$(k).hidden=false;
 $('horaFoto').textContent=p.own?'Mi foto · F'+pad(p.f):'Filtro '+pad(p.f)+' · '+formatAxis(p.pol);
 $('nombreFoto').textContent=p.own?(p.leds?.join(', ')||(p.leds?'Apagados':'—')):p.led;
 $('tamanoFoto').textContent=(p.w||1600)+' × '+(p.h||1200);
 $('exposicion').textContent=p.exp?num(p.exp)+' ms':'Auto';
 $('brillo').textContent=num(p.mean)+' / 255';
 $('ampliar').href=$('original').href=$('descarga').href=full(p);
 $('descarga').download=p.own?p.name:p.id+(p.f===13?'.png':'.webp');
 $('descarga').title=!p.own&&p.f!==13?'Descargar vista WebP · 640 × 480':'Descargar original';
 $('ampliar').title=$('original').title=!p.own&&p.f!==13?'Ampliar vista WebP':'Abrir foto original';
 if(metaUrl)URL.revokeObjectURL(metaUrl);
 const {blob,url:_,grid,...info}=p;metaUrl=URL.createObjectURL(new Blob([JSON.stringify(info,null,2)],{type:'application/json'}));$('ficha').href=metaUrl;
 const list=gallery(),at=list.indexOf(p);
 $('samples').setAttribute('aria-pressed',!p.own);$('mine').setAttribute('aria-pressed',!!p.own);$('myCount').textContent=mine.length;
 $('posicion').textContent=(at+1)+' / '+list.length;
 const start=Math.floor(at/4)*4;
 $('miniaturas').innerHTML=list.slice(start,start+4).map((q,k)=>'<button class="mini" data-i="'+(start+k)+'" aria-pressed="'+(p===q)+'"><img alt="" src="'+url(q)+'"><div class="fila"><time>'+(q.own?'Foto '+(list.length-start-k):'LED '+q.led+' · '+q.pol)+'</time><span class="tipo">Filtro '+pad(q.f)+' · '+(q.own?'Local':'Bayer')+'</span><div class="puntos">'+Array.from({length:8},(_,j)=>'<i class="'+((q.leds||[q.led]).includes(j+1)?(j<5?'rojo':'amarillo'):'')+'"></i>').join('')+'</div></div></button>').join('');
 all('.mini').forEach(b=>b.onclick=()=>{if(!busy&&!testing)select(list[+b.dataset.i])});
 status();
}
function sample(i=current?.led||3){select(photos.find(q=>q.f===filter&&q.pol===axis&&q.led===i))}
function move(d){if(busy||testing||!current)return;const l=gallery();select(l[(l.indexOf(current)+d+l.length)%l.length])}
$('anterior').onclick=()=>move(-1);$('siguiente').onclick=()=>move(1);
$('samples').onclick=()=>{if(!busy&&!testing)sample()};
$('mine').onclick=()=>{if(busy||testing)return;if(mine.length)select(mine[0]);else upload()};
$('filter').innerHTML=Array.from({length:13},(_,i)=>'<option value="'+(i+1)+'">Filtro '+pad(i+1)+'</option>').join('');
$('filter').onchange=()=>{filter=+$('filter').value;if(current.own){current.f=filter;save(current);select(current)}else sample()};
all('[data-pol]').forEach(b=>b.onclick=()=>{axis=b.dataset.pol;if(current.own){current.pol=axis;save(current);select(current)}else sample()});
$('predict').onclick=()=>route('predecir');
$('teclas').onclick=()=>$('ayuda').showModal();$('cerrar').onclick=()=>$('ayuda').close();
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||document.querySelector('dialog[open]')||e.target.matches('input,select')||view!=='captura')return;
 if(/^[1-8]$/.test(e.key))all('.luz')[+e.key-1].click();
 else if(e.key==='0')$('cero').click();else if(e.key.toLowerCase()==='c')$('foto').click();
 else if(e.key==='?')$('teclas').click();else if(e.key==='ArrowRight')move(1);else if(e.key==='ArrowLeft')move(-1)
});
async function change(n){
 if(!uno){if(Number.isInteger(n)&&n>0)sample(n);else equipment();return}
 mask=await device.command(n);status()
}
$('lamparas').innerHTML=Array.from({length:8},(_,i)=>'<button class="luz" aria-label="LED '+(i+1)+'"><i></i><b>'+(i+1)+'</b></button>').join('');
let commands=Promise.resolve();
function send(n){commands=commands.then(()=>change(n)).catch(fail)}
all('.luz').forEach((b,i)=>b.onclick=()=>send(i+1));$('cero').onclick=()=>send(0);$('todos').onclick=()=>send('a');
$('probar').onclick=async()=>{
 if(testing){testing=false;return}
 testing=true;status();
 try{await commands;for(let i=1;i<=8&&testing;i++){if(uno)await change(0);await change(i);await tick(630)}}
 catch(e){fail(e)}finally{if(uno)await change(0).catch(fail);testing=false;status()}
};
async function loadDB(){
 return new Promise((ok,err)=>{
 const req=indexedDB.open('lumen-tomas',1);req.onupgradeneeded=()=>req.result.createObjectStore('fotos',{keyPath:'id'});
 req.onerror=err;req.onsuccess=()=>{db=req.result;const q=db.transaction('fotos').objectStore('fotos').getAll();q.onerror=err;q.onsuccess=()=>{
 mine=q.result.sort((a,b)=>b.date.localeCompare(a.date)).map(p=>({...p,url:URL.createObjectURL(p.blob)}));ok()}}
 })
}
function save(p){const {url,...photo}=p;
 if(!db)return;
 const req=db.transaction('fotos','readwrite').objectStore('fotos').put(photo);
 req.onerror=()=>notice('Sin espacio. Descargá la foto antes de cerrar la pestaña.',true)
}
async function add(blob,metadata={}){
 if(!blob.size||blob.size>32e6)throw Error('Elegí una imagen de hasta 32 MB.');
 const img=await createImageBitmap(blob);
 const w=img.width,h=img.height;
 if(w*h>24000000||w<20||h<15){img.close();throw Error('La imagen debe medir al menos 20 × 15 y hasta 24 megapíxeles.')}
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);img.close();
 const a=ctx.getImageData(0,0,w,h).data, grid=Array(300).fill(0),counts=Array(300).fill(0);
 let sum=0,sat=0,hi=0;
 for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
 const v=(77*a[k]+150*a[k+1]+29*a[k+2]+128)>>8,i=Math.floor(y*15/h)*20+Math.floor(x*20/w);
 grid[i]+=v;counts[i]++;sum+=v;sat+=v===255;hi+=v>=250
 }
 const id=crypto.randomUUID(),p={id,blob,own:true,grid:grid.map((x,i)=>x/counts[i]),mean:sum/(w*h),w,h,name:blob.name||'lumen-'+id+'.png',date:new Date().toISOString(),url:URL.createObjectURL(blob),f:filter,pol:null,exp:null,sat:sat*100/(w*h),warning:hi>0.01*w*h?'Saturación':'',...metadata};
 mine.unshift(p);save(p);select(p);return p
}
function upload(predict=false){pendingPrediction=predict;$('file').value='';$('file').click()}
$('upload').onclick=()=>upload();
$('file').onchange=async()=>{
 const files=[...$('file').files].sort((a,b)=>a.name.localeCompare(b.name,'es',{numeric:true}));
 if(!files.length)return;
 if(files.length>13){modal('Hasta 13 filtros','<p>Elegí una foto por filtro del mismo LED y orientación.</p>');return}
 busy=true;status();series=[];
 try{
 for(const [i,f] of files.entries()){
 const match=f.name.match(/(?:filtro|filter|^f)[ _-]?(\d{1,2})/i);
 const n=match?+match[1]:files.length>1?i+1:filter;
 if(n<1||n>13)throw Error('Usá filtros del 01 al 13.');
 series.push(await add(f,{f:n}));
 }
 notice('Guardado en este navegador. Revisá el filtro antes de predecir.');
 }catch(e){modal('Revisá el archivo','<p>'+esc(e.message)+'</p>');series=[]}
 finally{busy=false;status();if(series.length&&(pendingPrediction||view==='predecir'))route('predecir',view!=='predecir')}
};
function similar(grid,ref){
 let a=0,b=0,d=0;
 for(let i=0;i<300;i++){a+=grid[i]**2;b+=ref[i]**2;d+=(grid[i]-ref[i])**2}
 return Math.sqrt(d/Math.max(a+b,1))
}
function score(frames){
 const train=photos.filter(r=>frames[0].own||r.pol!==frames[0].pol);
 const ranked=[];
 for(let led=1;led<=8;led++)for(const pol of 'HV'){
 let total=0,count=0;
 for(const f of frames){
 const ref=train.find(p=>p.f===f.f&&p.led===led&&p.pol===pol);
 if(ref){total+=similar(f.grid,ref.grid);count++}
 }
 if(count===frames.length)ranked.push({led,pol,d:total/count})
 }
 ranked.sort((a,b)=>a.d-b.d);
 const unique=ranked.filter((r,i)=>ranked.findIndex(x=>x.led===r.led)===i);
 const sum=unique.reduce((acc,r)=>acc+1/(.03+r.d)**2,0);
 unique.forEach(r=>r.weight=(1/(.03+r.d)**2)/sum);
 return {best:ranked[0],unique,ranked}
}
function analysis(){
 const p=current,own=p.own,multi=own&&series.includes(p)&&series.length>1&&new Set(series.map(r=>r.f)).size===series.length;
 const frames=multi?series:[p],{best,unique,ranked}=score(frames);
 const fold=loo.find(q=>+q.led_test===p.led&&q.polaridad===p.pol);
 const diff=own?ranked.find(r=>r.pol!==best.pol).d-best.d:0;
 const far=best.d>.32||p.mean<3,unclear=far||diff<.012;
 const verdict=own?(far?'Sin coincidencia':formatAxis(best.pol)):formatAxis(fold.prediccion);
 const pv=own?null:+fold.prob_V*100;
 const mode=own?'Similitud local':'TabPFN 3.5 · Resultado de la serie';
 const strip=own?[...frames]:photos.filter(q=>q.led===p.led&&q.pol===p.pol);
 strip.sort((a,b)=>a.f-b.f);
 const index=strip.indexOf(p);
 const caption=[own?(p.leds?.length?'LED '+p.leds.join(', '):'Mi foto'):'LED '+p.led,p.pol,'Filtro '+pad(p.f)].filter(Boolean).join(' · ');
 const ordered=[...unique].sort((a,b)=>a.led-b.led);
 $('predecir').innerHTML=`
 <div class="lead"><div><h2>Predicción de polarización</h2></div>
 <div class="grupo"><button class="accion wide" data-view="captura">Volver al visor</button><button class="accion mint" id="newPred">Subir y predecir</button></div></div>
 <div class="analysis"><figure class="sequence">
 <div class="frame"><img alt="${esc(caption)}" src="${url(p)}"></div>
 <figcaption>
 <button class="step-photo" id="prevFrame" aria-label="Filtro anterior" title="Filtro anterior (←)" ${strip.length<2?'hidden':''}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>
 <span aria-live="polite" id="frameCaption">${esc(caption)}</span>
 <button class="step-photo" id="nextFrame" aria-label="Filtro siguiente" title="Filtro siguiente (→)" ${strip.length<2?'hidden':''}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button>
 </figcaption></figure>
 <div class="result caja"><div class="fila"><span class="tag">${mode.toUpperCase()}</span></div>
 <div class="answer">${verdict}</div>
 ${own?`<p class="desc">${far?'La imagen está muy lejos de los patrones del banco. Revisá el filtro, la exposición y el encuadre.':(unclear?'Hay poca separación entre orientaciones. ':'')+'Es la orientación de la referencia más parecida. Esta estimación local usa una grilla de 20 × 15 zonas de brillo y no está validada en otro montaje.'}</p>`:`<div class="fila"><span>H &nbsp; ${num(100-pv)} %</span><span>V &nbsp; ${num(pv)} %</span></div><div class="bar"><i style="width:${100-pv}%"></i></div><div class="${fold.prediccion===p.pol?'good':'bad'}">${fold.prediccion===p.pol?'Acierto':'Error'} · Lámina real ${formatAxis(p.pol).toLowerCase()}${Math.abs(pv-50)<3?' · Cerca del umbral':''}</div>`}
 <div class="rule"></div><div class="fila"><h2>${far?'Patrón fuera de rango':'LED estimado · '+best.led}</h2><span class="sensor">Similitud local</span></div>
 <div class="scale">${ordered.map(q=>`<div class="${q===best?'best':''}" style="height:${Math.max(3,100*q.weight/best.weight)}%"><span>${q.led}</span></div>`).join('')}</div>
 <p class="explain">Las barras comparan la luz de la foto visible con la de cada LED.</p>
 <p class="bad saturation">${p.warning?'Saturación · '+num(p.sat)+' % de píxeles al máximo.':''}</p>
 </div></div>
 <div class="fila"><h2>Prueba por posición</h2><a class="link" href="/predicciones.csv" download>Descargar CSV ↓</a></div>
 <p class="desc" style="margin:9px 0 16px">Cada botón muestra la predicción de TabPFN al dejar ese LED fuera del entrenamiento.</p>
 ${['H','V'].map(k=>'<div class="grid-results">'+loo.filter(r=>r.polaridad===k).map(r=>`<button data-case="${r.led_test}${r.polaridad}" class="${r===fold?'selected':''}">LED ${r.led_test} · ${k}<span class="${r.polaridad===r.prediccion?'good':'bad'}">${r.prediccion} ${r.polaridad===r.prediccion?'✓':'×'}</span></button>`).join('')+'</div>').join('')}
 <div class="two"><div><div class="number good">13 / 16 · 81,25 %</div>Con etiquetas reales</div><div><div class="number">8 / 16 · 50 %</div>Control con etiquetas mezcladas</div></div>
 <p class="desc" style="margin-top:18px">TabPFN estima la orientación a partir de la serie completa de cada LED. Usamos 40 umbrales y 160 variables. Falta repetir el ensayo de forma independiente para distinguir el efecto de la polarización de otros cambios de luz.</p>
 `;
 $('newPred').onclick=()=>upload(true);
 for(const [direction,key] of [[-1,'prevFrame'],[1,'nextFrame']]){
   if(strip.length<2)break;
   const other=strip[(index+direction+strip.length)%strip.length];
   const preload=new Image();preload.src=url(other);
   $(key).onclick=()=>{
     if(busy)return;
     select(other);analysis();$(key).focus({preventScroll:true})
   }
 }
 all('[data-case]').forEach(b=>b.onclick=()=>{axis=b.dataset.case[1];sample(+b.dataset.case[0]);analysis();window.scrollTo(0,0)});
}
window.addEventListener('keydown',e=>{
 if(view!=='predecir'||e.altKey||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]'))return;
 const key=({ArrowLeft:'prevFrame',ArrowRight:'nextFrame'})[e.key];
 if(key&&$(key)&&!$(key).hidden){e.preventDefault();$(key).click()}
});
function guide(a){
 $('lines').setAttribute('patternTransform',a==='V'?'rotate(90)':'rotate(0)');
 $('optical').setAttribute('href','/fotos/filtro13_pol'+a+'_pos3.webp');
 $('gcaption').textContent='Lámina '+formatAxis(a).toLowerCase()+' · Brillo medio '+(a==='V'?'91,68':'79,12')+' / 255 · Probá girar la lámina.';
 all('[data-g]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.g===a))
}
$('sources').innerHTML=Array.from({length:8},(_,i)=>'<circle cx="3" cy="'+(1+i*20)+'" r="7" fill="'+(i===2?'url(#bulb)':i<5?'#af4242':'#daa235')+'"/>').join('');
all('[data-g]').forEach(b=>b.onclick=()=>guide(b.dataset.g));
guide('H');

function equipment(){
 const option=(id,title,copy)=>'<button class="opt" id="'+id+'"><span>'+title+'<small>'+copy+'</small></span> →</button>';
 modal('Conectar equipo','<p>Para el montaje original usá el panel local o elegí los adaptadores USB en Chrome o Edge de escritorio.</p>'+
 (!camera&&!uno?option('bridgeBtn','Usar el panel local','Con el conector de Lumen · 24 s por toma'):'')+
 (!uno?option('uBtn','Arduino UNO','Luces · OchoLEDs · D2 a D9'):'')+
 (!camera?option('cBtn','ESP32-CAM','GC2145 · DiffuserUSB · 3 min por Bayer'):'')+
 (camera||uno?option('disconnect','Desconectar','Apagar las luces y liberar puertos'):'')+
 option('webcam','Cámara del dispositivo','También funciona en el celular')+
 '<p><a class="link" href="/montaje.zip" download>Descargar kit de conexión ↓</a></p>');
 if($('bridgeBtn'))$('bridgeBtn').onclick=async()=>{
 try{const d=await(await device.bridge('estado')).json();if(!d.conectado||!d.camara.usb)throw Error('Sin equipo');
 source='bridge';mask=d.mascara;camera=uno=true;$('modal').close();status();notice('Panel local conectado.')}
 catch{$('dialogError').textContent='Abrí el panel de 8 LED y ejecutá conector.py del kit en la misma computadora.'}};
 for(const id of ['uBtn','cBtn'])if($(id))$(id).onclick=async()=>{
 try{const m=await device.attach(id==='uBtn'?'uno':'cam');if(id==='uBtn'){uno=true;mask=m}else camera=true;source='usb';status();$('modal').close();notice('USB conectado.')}
 catch(e){fail(e)}};
 if($('disconnect'))$('disconnect').onclick=async()=>{await device.close();source='archivo';camera=uno=false;mask=0;$('modal').close();status();notice('Equipo desconectado.')};
 $('webcam').onclick=webcam
}
async function webcam(){
 modal('Cámara del dispositivo','<video autoplay muted playsinline id="video"></video><p>Para comparar con las referencias, apuntá al mismo patrón de luz y usá el mismo filtro.</p><div class="row"><button id="snap" class="accion mint" disabled>Sacar foto</button></div>');
 const v=$('video');
 try{
 const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
 if(!$('modal').open||v!==$('video')){s.getTracks().forEach(t=>t.stop());return}
 stream=s;v.srcObject=s;await v.play();$('snap').disabled=false;
 $('snap').onclick=async()=>{
 const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);
 const blob=await new Promise(ok=>c.toBlob(ok));$('modal').close();series=[];
 try{await add(blob,{leds:uno?lights():null});notice('Foto del dispositivo guardada. Pulsá Predecir.')}catch(e){fail(e)}
 };
 }catch(e){fail(e)}
}
$('connect').onclick=equipment;
$('foto').onclick=async()=>{
 if(!camera){equipment();return}
 busy=true;status();$('etapa').textContent='Mantené el montaje quieto.';notice('Capturando…');
 try{
 await commands;
 const mode=document.querySelector('input[name=modo]:checked').value;
 const {blob,metadata}=await device.shoot(mode,pct=>{$('etapa').textContent='Descargando · '+pct+' %'});
 series=[];
 await add(blob,{...metadata,mode,leds:metadata.leds||(uno?lights():null),pol:axis});
 notice('Foto guardada. Ya podés predecir.');
 }catch(e){fail(e)}finally{busy=false;status()}
};
async function init(){
 const r=await fetch('/datos.json');if(!r.ok)throw Error('No se pudo abrir la serie.');
 ({photos,loo}=await r.json());
 await loadDB().catch(()=>notice('Las fotos nuevas solo estarán disponibles en esta sesión.'));
 sample(3);route(pathView(),false);
}
init().catch(e=>{$('conexion').textContent=e.message})
