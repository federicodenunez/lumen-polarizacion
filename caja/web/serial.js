// Web Serial keeps a constant rate. DiffuserUSB supports 115200 throughout the transfer.
// No device discovery on page load, no Arduino commands and no browser extensions.
async function readDiffuser(port, report, onFrame) {
  let reader, writer, pending=new Uint8Array(), configured=false, sending=false;
  const encoder=new TextEncoder(), decoder=new TextDecoder();
  async function chunk(timeout){
    let alarm;
    try{
      const data=await Promise.race([reader.read(),new Promise((_,reject)=>{
        alarm=setTimeout(()=>reject(Error('Se interrumpió la transferencia. Revisá el adaptador de la GC2145.')),timeout);
      })]);
      if(data.done)throw Error('La cámara se desconectó.');
      return data.value;
    }finally{clearTimeout(alarm)}
  }
  async function response(kind,command,timeout=15000){
    if(command)await writer.write(encoder.encode(command+'\n'));
    const deadline=Date.now()+timeout;
    let text='';
    while(Date.now()<deadline){
      if(!pending.length)pending=await chunk(Math.max(1,deadline-Date.now()));
      const end=pending.indexOf(10);
      text+=decoder.decode(end===-1?pending:pending.subarray(0,end));
      pending=end===-1?new Uint8Array():pending.subarray(end+1);
      if(text.length>1024)throw Error('Respuesta inesperada. Verificá el puerto de la cámara.');
      if(end===-1)continue;
      const parts=text.trim().split(/\s+/);
      if(parts[0]==='SHIPCAM'&&parts[1]==='ERROR')throw Error('DiffuserUSB informó '+parts.slice(2).join(' '));
      if(parts[0]==='SHIPCAM'&&parts[1]===kind)return parts.slice(2);
      text='';
    }
    throw Error('No respondió la GC2145.');
  }
  const values=parts=>Object.fromEntries(parts.map(p=>{const [k,v]=p.split('=');return [k,+v]}));
  const info=async cmd=>values(await response('INFO',cmd));
  await port.open({baudRate:115200,bufferSize:65536});
  try {
    await port.setSignals({dataTerminalReady:false,requestToSend:false});
    reader=port.readable.getReader();writer=port.writable.getWriter();
    await wait(1400);
    const id=await response('LISTA','\nHOLA',4500);
    if(!id.includes('PID=0x2145'))throw Error('El puerto seleccionado no corresponde a una GC2145.');
    configured=true;
    const initial=await info('MODO 1600 20');
    const lines=Math.round(25000000/initial.LINEA_NS);
    if(initial.ANCHO!==1600||(initial.FMT&31)!==23||initial.SUB!==17||initial.MHZ!==20||!(lines>=1&&lines<=1200))throw Error('El sensor no confirmó el formato Bayer.');
    function validate(m){
      const required={ANCHO:1600,FMT:initial.FMT,EXP:lines,G:85,PRE:32,POST:64,AEC:0,AWB:0,SUB:17,MHZ:20,LINEA_NS:initial.LINEA_NS};
      if(Object.keys(required).some(k=>m[k]!==required[k]))throw Error('El sensor no confirmó los ajustes de captura.');
    }
    let fixed;
    try{fixed=await info(`LINEAS ${lines} 85`)}
    catch(e){if(!e.message.includes('AJUSTE'))throw e;await wait(900);fixed=await info(`LINEAS ${lines} 85`)}
    validate(fixed);
    report('Capturando la luz…',0);
    const started=Date.now();
    sending=true;
    const frame=await info('BAYER 115200'), measurement=values(await response('MEDIDA'));
    const confirmed=Date.now();
    const [size,w,h,hash,rate]=await response('BAYER');
    const n=1600*1200;
    if(+size!==n||+w!==1600||+h!==1200||+rate!==115200||measurement.N!==n)throw Error('Se recibió una cabecera inesperada.');
    validate(frame);
    const capture={kind:'Bayer',when:new Date(confirmed).toISOString(),
      exposureMs:frame.EXP*frame.LINEA_NS/1e6,captureMs:confirmed-started};
    const raw=new Uint8Array(n);
    const paint=onFrame?.({width:1600,height:1200,mean:measurement.SUMA/n,capture});
    let total=0,prev=-1;
    while(total<n){
      const bytes=pending.length?pending:await chunk(8000);
      pending=new Uint8Array();
      raw.set(bytes.subarray(0,n-total),total);total+=bytes.length;
      const pct=Math.min(100,Math.floor(total*100/n));
      if(paint)paint(raw,total);
      else if(pct!==prev)report(`Foto capturada. Recibiendo datos · ${pct} %`,pct);
      prev=pct;
    }
    await wait(300);sending=false;
    let sum=0,digest=2166136261;
    for(const value of raw){sum+=value;digest=Math.imul(digest^value,16777619)>>>0}
    if(sum!==measurement.SUMA||digest!==parseInt(hash,16))throw Error('No se pudo verificar la toma. Repetí la captura.');
    return raw;
  }finally{
    try{if(configured&&!sending)await response('OK','AUTO',8000)}
    finally{
      if(reader){await reader.cancel().catch(()=>{});reader.releaseLock()}
      writer?.releaseLock();await port.close().catch(()=>{});
    }
  }
}
function webSerialCamera(){
  const compatible='serial' in navigator;
  modal('Caja · GC2145 por USB',compatible?`
    <p>Usá la ESP32-CAM con DiffuserUSB y dejá fija la iluminación. Cerrá otros programas que usen la cámara. Elegí el puerto de la cámara y evitá el del Arduino.</p>
    <h3>${filters>1?`Filtro ${batch.length+1} de ${filters} · `:''}Bayer de 25 ms</h3>
    <p>La descarga directa lleva unos 3 minutos. Dejá la pestaña abierta hasta que termine.</p>
    <div class="row"><button class="secondary" id="changeSource">Otra cámara</button><button class="primary" id="connect">Elegir puerto</button></div>`:
    '<p>Para conectar la GC2145 por USB, abrí el enlace en Chrome o Edge de escritorio. También podés subir una foto o usar la cámara del dispositivo.</p><div class="row"><button class="secondary" id="changeSource">Otra cámara</button></div>');
  $('changeSource').onclick=settings;
  if(!compatible)return;
  $('connect').onclick=async()=>{
    try{
      const port=await navigator.serial.requestPort();
      modal('Captura por USB','<p id="captureStatus">Verificando la GC2145…</p><progress id="transfer"></progress>',true);
      let capture, c;
      await readDiffuser(port,(msg,pct)=>{$('captureStatus').textContent=msg;$('transfer').value=pct/100},frame=>{
        capture=frame.capture;
        const live=incomingBayer(frame);
        c=live.canvas;
        return live.draw;
      });
      const blob=await new Promise(res=>c.toBlob(res,'image/png'));
      if(!blob)throw Error('No se pudo generar la foto.');
      addCapture(canvasData(c),blob,capture);
    }catch(e){
      if(e.name==='NotFoundError'&&$('connect'))return;
      failure(e.name==='Error'?e.message:'No se pudo abrir el puerto. Revisá el adaptador y cerrá otros programas de captura.');
    }
  };
}
