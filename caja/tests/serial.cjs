// Offline protocol test. No physical serial devices.
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const ctx={TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout,wait:async()=>{}};
vm.createContext(ctx);
vm.runInContext(readFileSync(join(__dirname,'../web/serial.js'),'utf8'),ctx);

async function check(corrupt) {
  const fixed='SHIPCAM INFO ANCHO=1600 MHZ=20 FMT=23 LINEA_NS=227625 EXP=110 G=85 PRE=32 POST=64 AEC=0 AWB=0 SUB=17\r\n';
  const payload=Buffer.alloc(1600*1200);
  let hash=2166136261,sum=0;
  for(let i=0;i<payload.length;i++){
    payload[i]=i%256;
    hash= Math.imul(hash^payload[i],16777619)>>>0;
    sum+=payload[i];
  }
  if(corrupt)payload[1400]=0;
  const head=['SHIPCAM LISTA PID=0x2145\r\n',fixed,fixed,fixed+
    'SHIPCAM MEDIDA N=1920000 SUMA='+sum+'\r\nSHIPCAM BAYER 1920000 1600 1200 '+hash.toString(16)+' 115200\r\n'];
  const messages=[];
  for(const str of head){
    messages.push(Buffer.from(str.slice(0,9)),Buffer.from(str.slice(9)));
  }
  messages[messages.length-1]=Buffer.concat([messages.at(-1),payload.subarray(0,41)]);
  for(let i=41;i<payload.length;i+=4096)messages.push(payload.subarray(i,i+4096));
  messages.push(Buffer.from('SHIPCAM OK\r\n'));
  const calls=[];
  const port={
    open:async({baudRate})=>assert.equal(baudRate,115200),
    setSignals:async()=>{},close:async()=>calls.push('close'),
    readable:{getReader:()=>({read:async()=>({value:messages.shift(),done:false}),cancel:async()=>{},releaseLock:()=>{}})},
    writable:{getWriter:()=>({write:async b=>calls.push(Buffer.from(b).toString().trim()),releaseLock:()=>{}})}
  };
  const result=ctx.readDiffuser(port,()=>{});
  if(corrupt)await assert.rejects(result,/verificar/);
  else assert(Buffer.from(await result).equals(payload));
  assert.deepEqual(calls,['HOLA','MODO 1600 20','LINEAS 110 85','BAYER 115200','AUTO','close']);
}
(async()=>{await check(false);await check(true);console.log('Web Serial: 1 920 000 bytes, fragmentación, checksum y cierre OK')})()
