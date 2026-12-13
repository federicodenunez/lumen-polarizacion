const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({args:['--disable-gpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});try{
const p=await b.newPage({viewport:{width:1390,height:895}}),issues=[];
p.setDefaultTimeout(8500);p.on('pageerror',e=>{issues.push(e.message);console.log(e.message)});
p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
const url=process.argv[2]||'https://lumen-polarizacion.vercel.app';
const snap=async n=>p.screenshot({path:'lumen/test/'+n+'.png',fullPage:true});
let res=await p.goto(url,{waitUntil:'load'});console.log(res.status(),await p.title(),p.url());
await p.waitForSelector('#predict:enabled');await p.waitForFunction(()=>document.querySelector('#imagen').naturalWidth>0);
await snap('home');await p.click('#predict');await p.waitForSelector('.answer');console.log('predicted',await p.textContent('.answer'),p.url());await snap('prediction');
await p.click('nav [data-view=guia]');await p.click('[data-g=V]');await snap('guide');await p.click('nav [data-view=captura]');
await p.selectOption('#filter','7');await p.click('[data-pol=H]');await p.click('[aria-label="LED 4"]');console.log(await p.textContent('#nombreFoto'),await p.textContent('#horaFoto'));
await p.setInputFiles('#file','lumen/public/fotos/filtro13_polV_pos3.png');await p.waitForFunction(()=>document.querySelector('#myCount').textContent==='1');
await p.click('#predict');console.log('upload',await p.textContent('.answer'),await p.textContent('.result h2'));
await p.click('nav [data-view=captura]');await p.click('#foto');await p.click('#webcam');await p.click('#snap');await p.waitForFunction(()=>document.querySelector('#myCount').textContent==='2');
await p.click('#samples');await p.setViewportSize({width:390,height:844});await p.waitForTimeout(250);await snap('mobile');
for(const v of ['captura','predecir','guia']){
 await p.click('nav [data-view='+v+']');
 for(const width of [320,390,768,910,1200]){await p.setViewportSize({width,height:800});const real=await p.evaluate(()=>document.documentElement.scrollWidth);if(real>width)console.log('overflow',v,width,real)}
}
await p.click('nav a[href="/slides"]');await p.waitForSelector('#s0.on');console.log('slides',p.url(),await p.title(),issues);assert.deepEqual(issues,[])
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
