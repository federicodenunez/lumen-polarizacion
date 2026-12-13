// Temporary review of camera captures. An upload, the library and the demo keep their usual UI.
const viewerSlot='<section id="visor" aria-label="Visor de la captura"></section>';
let disposeViewer=null;
function releaseViewer(){
  if(!disposeViewer)return;
  disposeViewer();
  disposeViewer=null;
}
function viewCapture({incoming,canvas,onInteract}={}){
  const root=$('visor');
  const streaming=!!incoming;
  const fmt=n=>n.toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const tools=(id,title,body)=>`<button type="button" id="${id}" class="icon" title="${title}" aria-label="${title}">${body}</button>`;
  root.innerHTML=`<header class="visorBar">
    <strong>${icon('scan')}Visor</strong><time id="shotTime"></time>
    <div class="visorTools">${streaming?'':tools('shotJSON','Descargar datos de la foto','{ }')+tools('shotFile','Descargar foto original',icon('download'))}
    ${tools('shotExpand','Ampliar foto',icon('expand'))}</div>
    </header>
    <div class="visorScreen"><div id="shotImage"></div><div class="reticle"></div>
     <span id="shotNotice" role="status"></span><span id="receiving" ${streaming?'':'hidden'}></span>
    </div>
    <dl id="shotStats"></dl>
    ${!streaming&&batch.length>1?`<div class="shotStrip" aria-label="Fotos de esta serie">
      ${batch.map((f,i)=>`<button type="button" aria-label="Ver toma ${i+1}" data-shot="${i}"><img src="${f.thumb}" alt=""><b>${i+1}</b></button>`).join('')}
    </div>`:''}`;
  let url, current;
  const revoke=()=>{if(url){URL.revokeObjectURL(url);url=null}};
  const picture=$('shotImage'),stamp=$('shotTime'),notice=$('shotNotice'),stats=$('shotStats');
  function enlarge(on){
    root.classList.toggle('enlarged',on);
    $('shotExpand').innerHTML=icon(on?'collapse':'expand');
    $('shotExpand').title=on?'Volver al visor':'Ampliar foto';
    $('shotExpand').setAttribute('aria-label',$('shotExpand').title);
    if(on)$('shotExpand').focus({preventScroll:true});
  }
  function handleEsc(event){
    if(event.key==='Escape'&&root.classList.contains('enlarged')){
      event.preventDefault();event.stopPropagation();enlarge(false);
    }
  }
  document.addEventListener('keydown',handleEsc,true);
  disposeViewer=()=>{document.removeEventListener('keydown',handleEsc,true);revoke()};
  root.addEventListener('click',()=>onInteract?.());
  picture.onclick=$('shotExpand').onclick=()=>enlarge(!root.classList.contains('enlarged'));
  function display(index){
    const frame=incoming||batch[index], meta=frame.capture;
    const {width,height}=frame;
    const mean=streaming?incoming.mean:frame.stats[1];
    current=index;
    if(streaming){
      picture.replaceChildren(canvas);
    }else{
      const image=new Image();
      image.alt=`Foto ${index+1} de la serie`;
      revoke();url=URL.createObjectURL(originals[index]);image.src=url;
      picture.replaceChildren(image);
    }
    const isBayer=meta?.kind==='Bayer';
    const time=meta&&new Date(meta.when);
    stamp.textContent=time?`${time.toLocaleTimeString('es-AR',{hour12:false})} · ${meta.kind}`:'Archivo';
    stamp.dateTime=meta?.when||'';
    const ready=index+1<filters?'Ya podés cambiar el filtro':'Ya podés retirar el objeto';
    notice.textContent=isBayer?`Capturada en ${fmt(meta.captureMs/1000)} s · ${ready}`:meta?'Foto capturada':'Foto cargada';
    const data=[
      filters>1?['Toma',`${index+1} de ${filters}`]:['Cámara',isBayer?'GC2145':'Dispositivo'],
      ['Resolución',`${width} × ${height}`],
      isBayer?['Exposición',`≈ ${fmt(meta.exposureMs)} ms`]:['Formato',originals[index]?.type.split('/')[1].toUpperCase()||'Imagen'],
      ['Brillo medio',`${fmt(mean)} / 255`]
    ];
    stats.replaceChildren(...data.map(([name,value])=>{
      const box=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=name;dd.textContent=value;box.append(dt,dd);return box;
    }));
    root.querySelectorAll('[data-shot]').forEach(b=>{
      const active=+b.dataset.shot===index;
      b.setAttribute('aria-pressed',active);
      if(active)b.parentElement.scrollLeft=b.offsetLeft-b.parentElement.clientWidth/2+b.clientWidth/2;
    });
  }
  if(!streaming){
    root.querySelectorAll('[data-shot]').forEach(b=>b.onclick=()=>display(+b.dataset.shot));
    $('shotFile').onclick=()=>{
      const file=originals[current];
      downloadFile(file,`toma-${current+1}-${Date.now()}.${file.type.split('/')[1]||'png'}`);
    };
    $('shotJSON').onclick=()=>{
      const f=batch[current];
      const record={toma:current+1,ancho:f.width,alto:f.height,brilloMedio:f.stats[1],formato:originals[current].type,...f.capture};
      downloadFile(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}),`toma-${current+1}.json`);
    };
  }
  display(streaming?batch.length:batch.length-1);
}

// Paint only complete rows that have arrived. Never use a partial image for classification.
function incomingBayer(measurement){
  const {width,height}=measurement;
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const pixels=ctx.createImageData(width,height);
  let rows=0;
  modal('Recibiendo la foto',viewerSlot,true);
  viewCapture({incoming:measurement,canvas});
  const counter=$('receiving');
  function draw(raw,total){
    const next=Math.min(height,Math.floor(total/width));
    if(next===rows)return;
    for(let i=rows*width;i<next*width;i++){
      pixels.data[i*4]=pixels.data[i*4+1]=pixels.data[i*4+2]=raw[i];
      pixels.data[i*4+3]=255;
    }
    ctx.putImageData(pixels,0,0,0,rows,width,next-rows);
    rows=next;
    counter.textContent=rows===height?'Verificando…':`Recibiendo · ${Math.floor(rows*100/height)} %`;
  }
  return {draw,canvas};
}
function addCapture(frame,photo,metadata){
  frame.capture=metadata;
  originals.push(photo);batch.push(frame);complete(true);
}
function previewPrediction(){
  const ticket=modal('Foto para predecir',`${viewerSlot}
    <div class="row"><button class="secondary" id="againShot">Repetir toma</button>
    <button class="primary" id="goPredict">${icon('scan')} Predecir ahora</button></div>`);
  function proceed(){
    if(view!==ticket)return;
    close();analyze(activeSamples(),batch);
  }
  const timer=setTimeout(proceed,2400);
  viewCapture({onInteract:()=>clearTimeout(timer)});
  const cleanup=disposeViewer;
  disposeViewer=()=>{clearTimeout(timer);cleanup()};
  $('goPredict').onclick=proceed;
  $('againShot').onclick=()=>{batch.pop();originals.pop();camera()};
}
