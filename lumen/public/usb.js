// Web Serial. DiffuserUSB uses 115200 for both commands and data here.
const device=(()=>{
 const encoder=new TextEncoder(),decoder=new TextDecoder();
 let led=null,cam=null,prepared=null;
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 async function open(port){
  await port.open({baudRate:115200,bufferSize:65536});
  let read,write,waiting=new Uint8Array();
  async function close(){
   if(read){await read.cancel().catch(()=>{});read.releaseLock()}
   write?.releaseLock();await port.close().catch(()=>{})
  }
  async function chunk(ms){
   let timer;
   try{
    const v=await Promise.race([read.read(),new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('El equipo no respondió. Volvé a conectar el puerto correcto.')),ms))]);
    if(v.done)throw Error('Se desconectó el dispositivo.');
    return v.value;
   }finally{clearTimeout(timer)}
  }
  async function line(prefix,cmd='',timeout=10000){
   if(cmd)await write.write(encoder.encode(cmd));
   const end=Date.now()+timeout;let text='';
   while(Date.now()<end){
    if(!waiting.length)waiting=await chunk(Math.max(1,end-Date.now()));
    const k=waiting.indexOf(10);
    text+=decoder.decode(k<0?waiting:waiting.subarray(0,k));
    waiting=k<0?new Uint8Array():waiting.subarray(k+1);
    if(text.length>1500)throw Error('No se reconoció el protocolo del equipo.');
    if(k<0)continue;
    const value=text.trim();text='';
    if(value.startsWith('SHIPCAM ERROR'))throw Error(value);
    if(value.startsWith(prefix))return value.slice(prefix.length).trim().split(/\s+/);
   }
   throw Error('Verificá que elegiste el puerto correcto.');
  }
  async function data(n,hash,progress){
   if(!Number.isInteger(n)||n<1||n>1920000)throw Error('Longitud inesperada.');
   const result=new Uint8Array(n);let used=0,prev=-1;
   while(used<n){
    if(!waiting.length)waiting=await chunk(8500);
    const len=Math.min(n-used,waiting.length);result.set(waiting.subarray(0,len),used);
    waiting=waiting.subarray(len);used+=len;
    const pct=Math.floor(used*100/n);if(pct!==prev)progress(pct);prev=pct
   }
   let check=2166136261;for(const v of result)check=Math.imul(check^v,16777619)>>>0;
   if(check!==parseInt(hash,16))throw Error('Falló el control de la transferencia. Repetí la foto.');
   await sleep(300);return result;
  }
  try{
   await port.setSignals({dataTerminalReady:false,requestToSend:false});
   read=port.readable.getReader();write=port.writable.getWriter();await sleep(1500);
   return {line,data,close,port}
  }catch(e){await close();throw e}
 }
 async function attach(which){
  if(!navigator.serial)throw Error('Para conectar por USB usá Chrome o Edge en una computadora.');
  const port=await navigator.serial.requestPort();
  if(port===led?.port||port===cam?.port)throw Error('Elegí el otro adaptador USB.');
  let io;try{io=await open(port)}catch{throw Error('Puerto ocupado. Cerrá el panel local y el monitor serie o usá el enlace local.')}
  try{
   if(which==='uno'){
    await io.line('LED8 ','?',4000);led=io;
    return await command(0)
   }else{
    const words=await io.line('SHIPCAM LISTA ','\nHOLA\n',6000);
    if(!words.includes('PID=0x2145'))throw Error('Hace falta la GC2145 con DiffuserUSB.');
    cam=io;prepared=null;
   }
  }catch(e){if(io===led)led=null;await io.close();throw e}
 }
 async function bridge(path,method='GET',value=''){
  const r=await fetch('http://127.0.0.1:17428/'+path,{method,headers:{'X-Lumen':'panel-v1'},body:value||undefined,cache:'no-store',signal:AbortSignal.timeout(path==='foto'?95000:5000)});
  if(!r.ok)throw Error('El panel local no pudo completar la operación. Comprobá la conexión y volvé a intentarlo.');
  return r
 }
 async function command(n){
  if(source==='bridge')return (await (await bridge('accion','POST',String(n))).json()).mascara;
  if(!led)throw Error('Conectá el Arduino UNO.');
  async function ask(v){const [m]=await led.line('LED8 ',String(v),3000);if(!/^\d+$/.test(m)||+m>255)throw Error('Respuesta inesperada del UNO.');return +m}
  await ask(n);return await ask('?')
 }
 const pairs=a=>Object.fromEntries(a.map(s=>{const [name,value]=s.split('=');return [name,+value]}));
 async function shoot(mode,progress){
  if(source==='bridge'){
   const response=await bridge('foto','POST',mode);
   const m=JSON.parse(response.headers.get('X-Foto'));
   return {blob:await response.blob(),metadata:m}
  }
  if(!cam)throw Error('Conectá la ESP32-CAM.');
  const line=(kind,cmd)=>cam.line('SHIPCAM '+kind,cmd?cmd+'\n':'',15000);
  const info=async cmd=>pairs(await line('INFO ',cmd));
  if(mode==='color'){
   prepared=null;await line('OK','AUTO');
   const [n,w,h,hash]=await line('JPEG ','FOTO');
   if(+w!==320||+h!==240)throw Error('Formato inesperado.');
   return {blob:new Blob([await cam.data(+n,hash,progress)],{type:'image/jpeg'}),metadata:{}}
  }
  if(prepared!==mode||mode!=='fijo'){
   prepared=null;
   const r=await info('MODO 1600 20');
   if(r.ANCHO!==1600||r.SUB!==17||(r.FMT&31)!==23)throw Error('No se confirmó Bayer.');
   if(mode==='fijo'){
    try{await info('LINEAS 110 85')}catch(e){if(!e.message.includes('AJUSTE'))throw e;await sleep(900);await info('LINEAS 110 85')}
   }
   prepared=mode
  }
  const r=await info('BAYER 115200'),m=pairs(await line('MEDIDA '));
  const [n,w,h,hash,rate]=await line('BAYER ');
  if(+rate!==115200||+w!==1600||+h!==1200||+n!==1920000||+n!==m.N)throw Error('Tamaño de sensor incorrecto.');
  const bytes=await cam.data(+n,hash,progress);
  let sum=0;for(const v of bytes)sum+=v;
  if(sum!==m.SUMA||r.ANCHO!==1600||(r.FMT&31)!==23)throw Error('La foto no pasó la verificación.');
  if(mode==='fijo'&&(r.AEC!==0||r.AWB!==0||r.G!==85||r.EXP!==110||r.LINEA_NS!==227625))throw Error('Revisá la exposición y la ganancia.');
  const c=document.createElement('canvas');c.width=+w;c.height=+h;
  const ctx=c.getContext('2d'),im=ctx.createImageData(+w,+h);
  for(let i=0,j=0;i<bytes.length;i++,j+=4){im.data[j]=im.data[j+1]=im.data[j+2]=bytes[i];im.data[j+3]=255}
  ctx.putImageData(im,0,0);
  return {blob:await new Promise(res=>c.toBlob(res,'image/png')),metadata:{exp:r.EXP*r.LINEA_NS/1e6,registros:r,fnv1a:hash}}
 }
 async function close(){
  if(led||source==='bridge')await command(0).catch(()=>{});
  if(cam){await cam.line('SHIPCAM OK','AUTO\n',5000).catch(()=>{});await cam.close()}
  if(led)await led.close();
  cam=led=prepared=null;
 }
 return {attach,command,close,shoot,bridge}
})();
