const api=location.protocol==='http:'&&location.hostname==='127.0.0.1';
const dialog=$('dialog'), panel=$('panel');
const clean=s=>String(s).normalize('NFC').trim().replace(/\s+/g,' ');
const canonical=s=>clean(s).toLocaleLowerCase('es');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const uid=()=>crypto.randomUUID();
let source=api?'panel':'browser', method='local', filters=1, mode='train';
let db, samples=[], stream, toastTimer, busy=false, job=0, view=0;
let batch=[], originals=[], cameraKey='', manualPort='';
const activeSamples=()=>samples.filter(s=>s.frames.length===filters);
const labels=()=>[...new Set(activeSamples().map(s=>s.label))];
const amount=(n,s,p=s+'s')=>`${n} ${n===1?s:p}`;
const clearBatch=()=>{batch=[];originals=[]};
function toast(message){
  clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,3600);
}
function error(message){$('error').textContent=message}
function stopCamera(){
  stream?.getTracks().forEach(track=>track.stop());stream=null;
}
function close(){
  releaseViewer();stopCamera();view++;dialog.close();panel.innerHTML='';
}
function modal(title,body,fixed=false){
  releaseViewer();stopCamera();view++;
  panel.innerHTML=`<div class="headrow"><h2 id="dialogTitle">${title}</h2>${fixed?'':`<button class="icon" id="close" aria-label="Cerrar">${icon('close')}</button>`}</div>${body}<div class="err" id="error" role="alert"></div>`;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  if(!fixed)$('close').onclick=close;
  return view;
}
dialog.oncancel=e=>{e.preventDefault();if($('close'))close()};
dialog.onclick=e=>{if(e.target===dialog&&$('close')){
  const rect=dialog.getBoundingClientRect();
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)close();
}};
window.addEventListener('pagehide',stopCamera);
function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('la-caja-v1',1);
    req.onupgradeneeded=()=>{for(const table of ['samples','photos'])req.result.createObjectStore(table)};
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}
function readDB(table,key){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(table),store=tx.objectStore(table);
    const req=key===undefined?store.getAll():store.get(key);
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}
async function change(rows,remove=[]){
  if(db) await new Promise((resolve,reject)=>{
    const tx=db.transaction(['samples','photos'],'readwrite');
    tx.oncomplete=resolve;tx.onabort=()=>reject(Error('No hay espacio para guardar. Exportá tus muestras y liberá espacio en el navegador.'));
    for(const id of remove)for(const store of ['samples','photos'])tx.objectStore(store).delete(id);
    for(const {sample,photos} of rows){
      tx.objectStore('samples').put(sample,sample.id);
      if(photos)tx.objectStore('photos').put(photos,sample.id);
    }
  });
  const ids=new Set([...remove,...rows.map(r=>r.sample.id)]);
  samples=[...rows.map(({sample,photos})=>db?sample:{...sample,photos:photos||sample.photos}),...samples.filter(s=>!ids.has(s.id))];
  samples.sort((a,b)=>b.time-a.time);
  home(mode);
}
async function init(){
  try{
    db=await openDB(); samples=await readDB('samples');samples.sort((a,b)=>b.time-a.time);
  }catch{
    db=null;$('privacy').textContent='Sesión temporal. Exportá tus muestras antes de cerrar.';
  }
  try{
    const opts=JSON.parse(localStorage.getItem('caja-config')||'{}');
    if(Number.isInteger(opts.filters)&&opts.filters>0&&opts.filters<=40)filters=opts.filters;
    if(['browser','serial'].includes(opts.source)||(api&&['panel','usb'].includes(opts.source)))source=opts.source;
    if(api&&opts.method==='tabpfn')method='tabpfn';
  }catch{}
  home('train');
}
function selectMode(train){
  $('train').setAttribute('aria-pressed',train);
  $('predict').setAttribute('aria-pressed',!train);
}
function home(next){
  mode=next; job++;busy=false;clearBatch();
  const train=mode==='train', known=labels(), n=known.length, plural=filters>1;
  const needsTraining=!train&&n<2;
  selectMode(train);
  $('title').textContent=train?'Enseñale a la caja':'¿Qué hay en la caja?';
  if(train){
    $('subtitle').textContent=plural?`Sacá ${filters} fotos en orden, una por filtro, y escribí el nombre del objeto.`:'Poné un objeto en la caja, sacá una foto y dale un nombre.';
  }else if(needsTraining){
    $('subtitle').textContent=n===0?'Primero guardá fotos de dos objetos con nombres distintos.':
      `La caja ya conoce «${known[0]}». Enseñale otro objeto para que pueda distinguirlos.`;
  }else{
    $('subtitle').textContent=plural?`Sacá ${filters} fotos en el mismo orden, sin etiquetarlas. La caja te dirá qué objeto reconoce.`:'Sacá o subí una foto sin etiqueta. La caja te dirá qué objeto reconoce.';
  }
  $('actions').hidden=false;$('result').hidden=true;$('progress').hidden=true;
  $('actions').toggleAttribute('data-predict',!train);
  $('photoActions').hidden=$('demo').hidden=needsTraining;
  $('startActions').hidden=!needsTraining;
  $('take').disabled=$('upload').disabled=needsTraining;
  $('take').innerHTML=icon('camera')+(train?'Sacar foto':plural?'Iniciar captura':'Sacar foto y predecir');
  $('upload').innerHTML=icon('upload')+(train?(plural?'Subir fotos':'Subir foto'):'Subir y predecir');
  $('status').textContent=train&&n===1?'Agregá otro objeto con una etiqueta distinta para poder predecir.':
    needsTraining?'También podés probar con tres objetos ilustrados.':
    !train&&n<=4?`La caja va a elegir entre ${new Intl.ListFormat('es',{type:'conjunction'}).format(known.map(s=>`«${s}»`))}.`:
    n>=2?`${amount(activeSamples().length,'muestra')} de ${amount(n,'objeto')}`:'';
  if(train&&n>=2){
    const next=document.createElement('button');next.className='link';
    next.innerHTML='Probar una predicción '+icon('arrow');next.onclick=()=>home('predict');
    $('status').append(next);
  }
  $('count').textContent=samples.length;$('count').classList.toggle('has',samples.length>0);
  $('setupText').textContent=amount(filters,'foto')+' por muestra';
  film.show(null,null,!train);
  const recent=activeSamples().slice(0,10);
  $('recent').hidden=!recent.length;
  $('recent').innerHTML=`<div class="between"><h3>Últimas muestras</h3><button id="seeAll" class="flat link">Ver todas ${icon('arrow')}</button></div><div class="thumbs">${recent.map((s,i)=>`<button class="thumb" data-item="${i}"><img src="${s.frames[0].thumb}" alt=""><span>${escapeText(s.label)}</span></button>`).join('')}</div>`;
  $('seeAll').onclick=library;
  $('recent').querySelectorAll('[data-item]').forEach(b=>b.onclick=()=>edit(recent[b.dataset.item]));
}
$('goTrain').onclick=$('train').onclick=()=>home('train');$('predict').onclick=()=>home('predict');
$('help').onclick=()=>modal('Cómo usar la caja',`
  <h3>1. Prepará la toma</h3><p>Mantené la iluminación, el encuadre y el difusor sin cambios. Podés usar la caja, cargar fotos guardadas o probar la cámara del dispositivo.</p>
  <h3>2. Entrená con ejemplos</h3><p>Sacá una foto y poné una etiqueta. Repetí con otro objeto. Como punto de partida, probá con tres tomas por etiqueta y variá un poco la posición.</p>
  <h3>3. Probá a ciegas</h3><p>En Predecir usá una foto nueva, sin nombre. La caja compara solo las etiquetas que ya conoce. Si se equivoca, podés corregirla y guardar el ejemplo.</p>
  <h3>Cómo se mide la luz</h3><p>El difusor físico forma un patrón en el sensor sin lente. Medimos la proporción, el brillo y el centro de los píxeles que superan distintos umbrales. El modo local también usa color y dos convoluciones de 3 × 3 para detectar cambios de intensidad.</p>
  <p>La animación ilustra ese recorrido. En Ajustes podés elegir la GC2145 por USB o configurar varias fotos por muestra. Con una foto común se analiza la imagen que subís. Para medir el efecto de un difusor real necesitás la caja.</p>`);
function settings(){
  modal('Ajustes',`<label for="origin">Cámara</label>
    <select id="origin"><option value="browser">Cámara de este dispositivo</option>
    <option value="serial">Caja · USB desde el navegador</option>
    ${api?'<option value="panel">Caja · Panel de captura</option><option value="usb">Caja · GC2145 por USB directo</option>':''}</select>
    <p id="sourceHint" class="note"></p>
    <label for="nFilters">Fotos por muestra</label><input type="number" id="nFilters" min="1" max="40" step="1" value="${filters}">
    <p class="note">Usá 1 para un difusor fijo. Si alternás filtros, hacé una toma por filtro, siempre en el mismo orden. Al subir varias fotos juntas se ordenan por nombre. Cada cantidad tiene su propio grupo de muestras.</p>
    <label for="engine">Clasificador</label><select id="engine"><option value="local">Similitud local</option>${api?'<option value="tabpfn">TabPFN 3.5 · requiere instalación</option>':''}</select>
    <p class="note">${api?'TabPFN usa las 160 mediciones del método original. Requiere los pesos locales.':'El análisis se hace en tu dispositivo. Podés exportar tus muestras para usarlas en otra computadora.'}</p>
    <div class="row"><button class="primary" id="apply">Guardar ajustes</button></div>`);
  $('origin').value=source;$('engine').value=method;
  $('origin').onchange=()=>{$('sourceHint').textContent={
    browser:'Vas a ver una vista previa antes de sacar la foto.',
    serial:'Para una GC2145 con DiffuserUSB, usá Chrome o Edge de escritorio con el puerto libre.',
    panel:'Usa el panel local abierto con los ajustes que elegiste. No toca la cámara hasta que confirmes la captura.',
    usb:'Necesitás DiffuserUSB, pyserial y el puerto libre. Elegí el adaptador de la cámara al capturar.'}[$('origin').value]};
  $('origin').onchange();
  $('apply').onclick=()=>{
    const n=Number($('nFilters').value);
    if(!Number.isInteger(n)||n<1||n>40)return error('Elegí entre 1 y 40 fotos.');
    filters=n;source=$('origin').value;method=$('engine').value;
    try{localStorage.setItem('caja-config',JSON.stringify({source,method,filters}))}catch{}
    close();home(mode);toast('Ajustes guardados');
  };
}
$('settings').onclick=$('setup').onclick=settings;
function preview(frames){
  return `<div class="preview">${frames.map((f,i)=>`<img src="${f.thumb}" alt="Toma ${i+1}" title="Toma ${i+1} · ${f.width} × ${f.height}">`).join('')}</div>`;
}
function askLabel(current=null,guess='',captured=false){
  const frames=current?current.frames:batch;
  modal(current?'Editar muestra':'Etiquetá la muestra',`${captured?viewerSlot:preview(frames)}
    <form id="saveForm"><label for="label">Nombre del objeto</label><input id="label" placeholder="Ej. Taza de cerámica" maxlength="60" required autocomplete="off">
    <div class="choices">${labels().map((l,i)=>`<button type="button" data-label="${i}">${escapeText(l)}</button>`).join('')}</div>
    <p class="note">${frames.some(f=>f.stats[4*255]>.05)?'Hay zonas saturadas. Revisá la iluminación antes de guardar.':frames.some(f=>f.stats[1]<3)?'La toma está muy oscura. Revisá la iluminación.':captured?'':`${amount(frames.length,'foto')} · ${frames[0].width} × ${frames[0].height} px`}</p>
    <div class="row"><button type="button" class="secondary" id="cancelSave">Cancelar</button><button type="submit" class="primary" id="save">${current?'Guardar cambios':'Guardar muestra'}</button></div></form>`);
  if(captured)viewCapture();
  const input=$('label');input.value=current?.label||guess;
  if(!captured||!matchMedia('(pointer:coarse)').matches){input.focus({preventScroll:true});input.select()}
  panel.querySelectorAll('[data-label]').forEach(b=>b.onclick=()=>{input.value=labels()[+b.dataset.label];input.focus()});
  $('cancelSave').onclick=close;
  $('saveForm').onsubmit=async e=>{
    e.preventDefault();
    let label=clean(input.value);
    if(!label)return error('Escribí un nombre para guardar la foto.');
    label=samples.find(s=>canonical(s.label)===canonical(label))?.label||label;
    const sample=current?{...current,label}:{id:uid(),label,frames,time:Date.now()};
    $('save').disabled=true;
    try{
      await change([{sample,photos:current?null:originals}]);close();home('train');
      film.show(frames[0],'Muestra guardada · '+label);
    }catch(e){error(e.message);$('save').disabled=false}
  };
}
function edit(sample){
  modal('Detalle de la muestra',`${preview(sample.frames)}<h3>${escapeText(sample.label)}</h3><p>${amount(sample.frames.length,'foto')} · ${new Date(sample.time).toLocaleString('es-AR')}</p>
    <div class="row"><button class="secondary" id="download">${icon('download')} Originales</button>
    <button class="primary" id="rename">${icon('tag')} Etiqueta</button></div>
    <div class="row"><button class="flat" id="back">${icon('back')} Muestras</button><button class="flat danger" id="remove">${icon('trash')} Eliminar</button></div>`);
  $('rename').onclick=()=>askLabel(sample);$('back').onclick=library;
  $('download').onclick=async()=>{
    const photos=await getPhotos(sample);
    photos.forEach((f,i)=>downloadFile(f,`caja-${sample.id}-${i+1}.${f.type.split('/')[1]||'png'}`));
  };
  $('remove').onclick=()=>{
    modal('¿Eliminar la muestra?',`<p>Se eliminarán la etiqueta «${escapeText(sample.label)}» y sus fotos de este navegador.</p><div class="row"><button class="secondary" id="cancel">Cancelar</button><button class="primary" id="yes">Eliminar</button></div>`);
    $('cancel').onclick=()=>edit(sample);
    $('yes').onclick=async()=>{await change([],[sample.id]);library()};
  };
}
function library(){
  modal(`Muestras (${samples.length})`,`${samples.length?'<p>Elegí una muestra para ver sus fotos o cambiar la etiqueta.</p>':'<p>Todavía no hay muestras. Sacá o subí una foto en Entrenar y guardala con un nombre.</p>'}
    <div class="row"><button id="import" class="secondary">${icon('upload')} Importar</button><button id="export" class="secondary" ${samples.length?'':'disabled'}>${icon('download')} Exportar</button></div>
    <p class="note">La copia incluye etiquetas y fotos originales.</p>
    <div id="records">${samples.map((s,i)=>`<div class="sampleRow"><img src="${s.frames[0].thumb}" alt=""><div>${escapeText(s.label)}<small>${amount(s.frames.length,'foto')} · ${new Date(s.time).toLocaleDateString('es-AR')}</small></div><button class="icon" data-edit="${i}" aria-label="Editar muestra ${i+1}">${icon('edit')}</button></div>`).join('')}</div>`);
  panel.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(samples[b.dataset.edit]));
  $('export').onclick=exportDB;
  $('import').onclick=()=>{$('restore').value='';$('restore').click()};
}
$('library').onclick=library;
const getPhotos=s=>db?readDB('photos',s.id):Promise.resolve(s.photos);
function downloadFile(data,name){
  const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function dataURL(blob){
  return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(blob)});
}
async function exportDB(){
  const rows=[];
  for(const s of samples)rows.push({id:s.id,label:s.label,time:s.time,photos:await Promise.all((await getPhotos(s)).map(dataURL))});
  downloadFile(new Blob([JSON.stringify({caja:1,rows})],{type:'application/json'}),'La-caja-real-sin-lente-muestras.json');
}
$('restore').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  modal('Importando muestras','<p>Verificando las fotos y calculando sus mediciones…</p>',true);
  try{
    const data=JSON.parse(await file.text()), rows=[], seen=new Set(samples.map(s=>s.id));
    if(data?.caja!==1||!Array.isArray(data.rows))throw Error();
    for(const {id,label,time,photos} of data.rows){
      if(!/^[a-f0-9-]{36}$/.test(id)||typeof label!=='string'||!clean(label)||label.length>60||!Array.isArray(photos)||!photos.length||photos.length>40||!Number.isFinite(time))throw Error();
      if(seen.has(id))continue;seen.add(id);
      const frames=[], blobs=[];
      for(const uri of photos){
        if(!/^data:image\/(png|webp|jpeg|bmp|avif);base64,/.test(uri))throw Error();
        const blob=await (await fetch(uri)).blob();blobs.push(blob);frames.push(await readPhoto(blob));
      }
      const prior=[...samples,...rows.map(r=>r.sample)].find(s=>canonical(s.label)===canonical(label));
      rows.push({sample:{id,label:prior?.label||clean(label),time,frames},photos:blobs});
    }
    await change(rows);close();toast(`${rows.length} muestras nuevas`);
  }catch{library();error('No pude restaurar la copia. Elegí un JSON exportado desde La caja real sin lente con fotos válidas.')}
};
// Acquisition is always initiated by a user action. No polling the camera or the panel at startup.
async function post(path,data){
  if(!api)throw Error('Abrí la app con el lanzador del paquete completo.');
  return fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-La-Caja':'1'},body:JSON.stringify(data)});
}
async function jsonResult(r){
  const body=await r.json();
  if(!r.ok)throw Error(body.error||'No se pudo completar la operación.');
  return body;
}
function pickFiles(){
  const f=$('file');f.value='';f.multiple=filters-batch.length>1;f.click();
}
$('upload').onclick=()=>{clearBatch();pickFiles()};
$('file').onchange=async e=>{
  const files=[...e.target.files].sort((a,b)=>a.name.localeCompare(b.name,'es',{numeric:true}));
  if(!files.length)return;
  if(batch.length+files.length>filters){
    modal('Elegí menos fotos',`<p>Faltan ${amount(filters-batch.length,'foto')} para completar esta muestra.</p><div class="row"><button id="again" class="primary">Volver a elegir</button></div>`);
    $('again').onclick=pickFiles;return;
  }
  modal('Leyendo fotos','<p id="loading">Midiendo el patrón de luz…</p>',true);
  try{
    for(const file of files){
      $('loading').textContent=`Foto ${batch.length+1} de ${filters} · ${file.name}`;
      batch.push(await readPhoto(file));originals.push(file);
    }
    complete();
  }catch(e){failure(e.message)}
};
function failure(message){
  modal('No se completó la toma',`<p>${escapeText(message)}</p><div class="row"><button class="secondary" id="switch">Ajustes</button><button class="primary" id="altFile">Subir foto</button></div>`);
  $('switch').onclick=settings;$('altFile').onclick=pickFiles;
}
function complete(captured=false){
  if(batch.length<filters){
    modal(`Foto ${batch.length} de ${filters}`,`${captured?viewerSlot:preview(batch)}<p>Colocá el filtro ${batch.length+1} sin mover el objeto. Mantené las mismas luces para todas las muestras.</p>
      <div class="row"><button class="secondary" id="moreFile">${icon('upload')} Subir</button><button class="primary" id="nextShot">${icon('camera')} Sacar foto</button></div>`);
    if(captured)viewCapture();
    $('moreFile').onclick=pickFiles;$('nextShot').onclick=camera;
  }else if(mode==='train')askLabel(null,'',captured);
  else if(captured)previewPrediction();
  else {close();analyze(activeSamples(),batch)}
}
async function browserCamera(){
  const ticket=modal(`${mode==='train'?'Sacar foto':'Foto para predecir'}${filters>1?` · ${batch.length+1}/${filters}`:''}`,`<video id="video" autoplay muted playsinline></video>
   <p id="info">Esperando permiso para usar la cámara…</p>
   <select id="devices" aria-label="Elegir cámara" hidden></select>
   <div class="row"><button class="secondary" id="fromFile">Subir foto</button><button class="primary" disabled id="shutter">${icon('camera')} ${mode==='predict'&&batch.length===filters-1?'Capturar y predecir':'Capturar'}</button></div>`);
  $('fromFile').onclick=()=>{close();pickFiles()};
  try{
    const video=$('video');
    const capture=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1600},height:{ideal:1200},...(cameraKey?{deviceId:{exact:cameraKey}}:{facingMode:{ideal:'environment'}})},audio:false});
    if(ticket!==view){capture.getTracks().forEach(t=>t.stop());return}
    stream=capture;video.srcObject=stream;await video.play();
    if(ticket!==view)return;
    $('info').textContent=`${video.videoWidth} × ${video.videoHeight} px · Mantené el objeto quieto.`;
    $('shutter').disabled=false;
    $('shutter').onclick=async()=>{
      const c=document.createElement('canvas');c.width=video.videoWidth;c.height=video.videoHeight;
      if(!c.width||!c.height)return error('La cámara todavía no está lista.');
      const when=new Date().toISOString();
      c.getContext('2d').drawImage(video,0,0);stopCamera();
      modal('Procesando foto','<p>Midiendo el patrón de luz…</p>',true);
      const photo=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
      if(!photo)return failure('No se pudo guardar la foto.');
      addCapture(canvasData(c),photo,{kind:'PNG',when});
    };
    const options=(await navigator.mediaDevices.enumerateDevices().catch(()=>[])).filter(d=>d.kind==='videoinput');
    if(ticket!==view||options.length<2)return;
    const select=$('devices');select.hidden=false;
    options.forEach((d,i)=>select.add(new Option(d.label||`Cámara ${i+1}`,d.deviceId)));
    select.value=stream.getVideoTracks()[0].getSettings().deviceId;
    select.onchange=()=>{cameraKey=select.value;browserCamera()};
  }catch(e){
    if(ticket===view){
      cameraKey='';stopCamera();$('info').textContent='No pude acceder a la cámara. Revisá los permisos o subí una foto desde tu dispositivo.';
      $('video').hidden=true;
    }
  }
}
async function camera(){
  if(source==='browser')return browserCamera();
  if(source==='serial')return webSerialCamera();
  const usb=source==='usb';
  const ticket=modal(`Caja · ${usb?'USB directo':'Panel de captura'}`,`<p>${usb?'Seleccioná el puerto de la GC2145, nunca el del Arduino. Cerrá otras aplicaciones que usen la cámara.':'Dejá abierto el panel de captura y esperá a que la cámara esté libre.'}</p>
    ${usb?'<label for="port">Adaptador de la cámara</label><select id="port"><option value="">Elegí el puerto USB</option></select>':''}
    <h3>${filters>1?`Filtro ${batch.length+1} de ${filters} · `:''}GC2145 · Bayer de 25 ms</h3>
    <p>La transferencia tarda unos 25 segundos. Mantené las luces y el objeto fijos hasta que termine.</p>
    <div class="row"><button class="secondary" id="changeSource">Otra cámara</button><button class="primary" id="fire" ${usb?'disabled':''}>${icon('camera')} Capturar</button></div>`);
  $('changeSource').onclick=settings;
  $('fire').onclick=async()=>{
    const port=$('port')?.value||'';manualPort=port;
    modal('Capturando la luz','<p id="captureStatus">Esperando la confirmación del sensor…</p><progress id="transfer"></progress>',true);
    const timer=setInterval(async()=>{
      try{
        const s=await jsonResult(await post('/avance',{}));
        if(!$('transfer'))return;
        $('captureStatus').textContent=s.message;
        if(s.percent>0)$('transfer').value=s.percent/100;
      }catch{}
    },800);
    try{
      const r=await post('/foto',{source,port});
      if(!r.ok)await jsonResult(r);
      const blob=await r.blob();
      const frame=await readPhoto(blob);
      if(frame.width!==1600||frame.height!==1200)throw Error('La cámara devolvió otra resolución.');
      batch.push(frame);originals.push(blob);complete();
    }catch(e){failure(e.message)}finally{clearInterval(timer)}
  };
  if(usb){
    try{
      const {ports}=await jsonResult(await post('/puertos',{}));
      if(ticket!==view)return;
      ports.forEach(name=>$('port').add(new Option(name,name)));
      if(!ports.length)return error('No hay adaptadores disponibles. Revisá el cable USB.');
      $('port').onchange=()=>$('fire').disabled=!$('port').value;
      if(ports.includes(manualPort)){$('port').value=manualPort;$('port').onchange()}
    }catch(e){if(ticket===view)error(e.message)}
  }
}
$('take').onclick=()=>{clearBatch();camera()};
$('runDemo').onclick=$('demo').onclick=demo;
function demo(){
  const ticket=modal('Elegí un objeto',`<p>Simulá una toma con una de estas ilustraciones. La prueba usa sus propios ejemplos y deja tus muestras intactas.</p>
    <div class="objects">${stills.map(({name},i)=>`<button data-object="${i}"><img alt="" src="${illustration(i)}"><span>${name}</span></button>`).join('')}</div>`);
  const options=[...panel.querySelectorAll('[data-object]')];
  for(const item of options)item.onclick=async()=>{
    const index=Number(item.dataset.object);
    options.forEach(b=>b.disabled=true);
    try{
      const {training,query}=await objectExample(index);
      if(ticket!==view)return;
      close();
      analyze(training,query,stills[index].name);
    }catch{
      if(ticket!==view)return;
      options.forEach(b=>b.disabled=false);
      error('No se pudo cargar la ilustración. Volvé a intentarlo.');
    }
  };
}
async function analyze(training,query,truth){
  selectMode(false);
  const id=++job;
  busy=true;$('status').textContent='';$('actions').hidden=$('result').hidden=$('recent').hidden=true;
  $('progress').hidden=false;$('computing').textContent='Midiendo el patrón de luz…';
  $('demo').hidden=true;
  $('title').textContent='¿Qué hay en la caja?';
  $('subtitle').textContent=truth?'La caja compara la toma simulada con dos ejemplos de cada objeto.':'Comparando la nueva muestra con tus etiquetas.';
  film.show(query[0],truth?'Toma simulada':'Foto de prueba',true);
  if(truth)film.object(stills.findIndex(s=>s.name===truth));
  const prediction=truth||method==='local'?Promise.resolve(nearest(training,query)):tabular(training,query);
  const stages=['Leyendo la muestra…','Registrando la luz filtrada…','Midiendo la intensidad…','Calculando la firma de luz…',`Comparando con ${amount(training.length,'muestra')}…`];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  film.run(true);
  const visual=(async()=>{
    for(let i=0;i<stages.length;i++){
      if(id!==job||!busy)return;
      $('computing').textContent=stages[i];
      if(query.length>1)film.update(query[Math.round(i*(query.length-1)/(stages.length-1))]);
      await wait(reduced?75:720);
    }
  })();
  try{
    const [answer]=await Promise.all([prediction,visual]);
    if(id!==job)return;
    showResult(answer,query,truth);
  }catch(e){
    if(id!==job)return;
    busy=false;film.run(false);$('progress').hidden=true;
    modal('No se pudo predecir',`<p>${escapeText(e.message)}</p><div class="row"><button class="secondary" id="exitPredict">Volver</button><button class="primary" id="tryLocal">Usar similitud local</button></div>`);
    $('exitPredict').onclick=()=>{close();home(mode)};
    $('tryLocal').onclick=()=>{close();showResult(nearest(training,query),query,truth)};
    $('close').onclick=$('exitPredict').onclick;
    $('actions').hidden=false;
  }
}
function showResult({result,uncertain,method:engine},query,truth){
  busy=false;film.run(false);$('progress').hidden=true;$('result').hidden=false;
  const first=result[0], correct=truth===first.label;
  film.output(true,uncertain?null:first.label);
  $('title').textContent=truth?'Resultado de la prueba':uncertain?'Resultado incierto':'Predicción';
  $('subtitle').textContent=truth?`Elegiste la ${truth.toLowerCase()}. ${uncertain?'La caja no pudo distinguirla con claridad.':correct?'La caja la reconoció por su patrón de luz.':'La predicción no coincidió.'}`:
    uncertain?'Hay poca evidencia para elegir. Probá con otra toma o sumá más ejemplos.':'La caja eligió la etiqueta que más se parece a la nueva muestra.';
  $('result').innerHTML=`<div class="resultTop"><div class="detail"><img src="${query[0].thumb}" alt="Foto analizada"><div><p>${uncertain?'Mejor coincidencia':'Predicción'}</p><h2>${escapeText(first.label)}</h2></div></div>
    <div class="row">${truth?`<button class="secondary" id="exitDemo">Volver</button><button class="primary" id="another">Otro objeto ${icon('arrow')}</button>`:`<button class="secondary" id="correct">${icon('tag')} Etiquetar</button><button class="primary" id="another">Otra predicción ${icon('arrow')}</button>`}</div></div>
    <div class="results">${result.slice(0,4).map(r=>`<div><div><span>${escapeText(r.label)}</span><b>${(r.score*100).toLocaleString('es-AR',{maximumFractionDigits:1})} %</b></div><i style="--score:${r.score*100}%"></i></div>`).join('')}</div>
    <p class="note">${engine}${result.length>4?` · 4 de ${result.length} etiquetas`:''}. ${engine==='Similitud relativa'?'Los porcentajes comparan las etiquetas conocidas. No indican la probabilidad de acertar.':'Los puntajes del modelo pueden ser inciertos.'}${truth?' Esta prueba usa imágenes simuladas.':''}</p>`;
  if(truth){$('exitDemo').onclick=()=>home(mode);$('another').onclick=demo}
  else{$('correct').onclick=()=>askLabel(null,first.label);$('another').onclick=()=>home('predict')}
  $('caption').textContent=(truth?'Simulación · ':'')+(uncertain?'Mejor coincidencia · ':'Predicción · ')+first.label;
  if($('result').getBoundingClientRect().bottom>innerHeight)$('result').scrollIntoView({block:'nearest',behavior:'smooth'});
}
init();
