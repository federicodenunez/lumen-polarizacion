const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({args:['--disable-gpu']});try{
const p=await b.newPage({viewport:{width:1280,height:720}}),issues=[];
p.on('pageerror',e=>issues.push(e.message));
const url=process.argv[2]||'https://lumen-polarizacion.vercel.app';
for(const path of ['/slides']){
const res=await p.goto(url+path,{waitUntil:'load'});console.log(path,res.status(),await p.title());
assert.equal(await p.title(),'Hackeamos una cámara');
assert.equal(await p.locator('section.on').getAttribute('id'),'s0');
}
await p.mouse.click(100,220);await p.keyboard.press('ArrowRight');await p.waitForTimeout(200);
const frame=()=>p.evaluate(()=>[location.hash,document.querySelector('section.on').id, getComputedStyle(document.querySelector('#s2 .lente')).opacity,document.getAnimations().length]);
const start=await frame();await p.waitForTimeout(2050);const end=await frame();console.log(start,end);assert.notEqual(start[2],end[2]);
await p.screenshot({path:'lumen/test/slide.png'});
await p.keyboard.press('ArrowRight');await p.waitForTimeout(500);assert.equal(await p.locator('#pct').textContent(),'51');
await p.keyboard.press('ArrowRight');await p.waitForTimeout(1150);assert.equal(await p.locator('#pct').textContent(),'83');
console.log('step',p.url(),await p.evaluate(()=>[...document.images].map(i=>i.naturalWidth)),issues);
assert.deepEqual(issues,[]);await p.keyboard.press('ArrowLeft');assert.equal(await p.locator('#pct').textContent(),'51')
} finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
