const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
let which='uno',value=0,digest=2166136261;
const sensor=new Uint8Array(1920000).fill(52);
for(const b of sensor)digest=Math.imul(digest^b,16777619)>>>0;
const port=kind=>{
 let ctrl;
 const emit=t=>ctrl.enqueue(new TextEncoder().encode(t+'\r\n'));
 return {
 open:async()=>{},close:async()=>{},setSignals:async()=>{},
 readable:new ReadableStream({start(c){ctrl=c}}),
 writable:new WritableStream({write(buf){
 const q=new TextDecoder().decode(buf).trim();
 if(kind==='uno'){
 if(q==='a')value=255;else if(q==='0')value=0;else if(q!=='?')value^=1<<(+q-1);
 emit('LED8 '+value);return
 }
 if(q==='HOLA')return emit('SHIPCAM LISTA PID=0x2145 PSRAM=1');
 if(q==='AUTO')return emit('SHIPCAM OK');
 emit('SHIPCAM INFO ANCHO=1600 FMT=23 SUB=17 LINEA_NS=227625 EXP=110 AEC=0 AWB=0 G=85');
 if(q==='BAYER 115200'){
 emit('SHIPCAM MEDIDA SUMA='+52*1920000+' N=1920000');
 emit('SHIPCAM BAYER 1920000 1600 1200 '+digest.toString(16)+' 115200');
 for(let i=0;i<sensor.length;i+=4096)ctrl.enqueue(sensor.subarray(i,i+4096))
 }
 }})
 }
};
const ctx={console,TextEncoder,TextDecoder,Uint8Array,source:'usb',setTimeout,clearTimeout,navigator:{serial:{requestPort:async()=>port(which)}},document:{createElement:()=>({getContext:()=>({createImageData:()=>({data:new Uint8Array(1920000*4)}),putImageData(im){assert.equal(im.data.at(-1),255);assert.equal(im.data.at(-2),52)}}),toBlob:fn=>fn('ok')})}};
vm.runInNewContext(fs.readFileSync('lumen/public/usb.js','utf8')+';this.api=device',ctx);
(async()=>{const usb=ctx.api;assert.equal(await usb.attach('uno'),0);for(let i=1;i<=8;i++){assert.equal(await usb.command(i),1<<(i-1));await usb.command(0)}
which='cam';await usb.attach('cam');let pct=0;const shot=await usb.shoot('fijo',x=>pct=x);assert.equal(shot.blob,'ok');assert.equal(shot.metadata.exp,25.03875);assert.equal(pct,100);await usb.close();console.log('USB simulado · 8 LED y 1.920.000 bytes con huella y exposición verificadas')})().catch(e=>{console.error(e);process.exit(1)})
