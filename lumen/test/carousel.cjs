const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({args:['--disable-gpu']});try{
const page=await browser.newPage({viewport:{width:1350,height:880}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(9000);
await page.goto((process.argv[2]||'https://lumen-polarizacion.vercel.app')+'/predecir');
await page.click('[data-case="4H"]');const label=async()=>page.textContent('#frameCaption');
await page.waitForSelector('#prevFrame');const answer=await page.textContent('.answer');assert.equal(answer,'Horizontal');
await page.click('#nextFrame');assert.equal(await label(),'LED 4 · H · Filtro 01');
await page.waitForFunction(()=>document.querySelector('.sequence img').naturalWidth>0);
await page.screenshot({path:'lumen/test/sequence.png'});
await page.keyboard.press('ArrowLeft');assert.equal(await label(),'LED 4 · H · Filtro 13');
const count=await page.evaluate(()=>{
 const images=new Set();
 for(const led of '12345678')for(const pol of 'HV'){
 document.querySelector('[data-case="'+led+pol+'"]').click();
 const answer=document.querySelector('.answer').textContent;
 for(let i=1;i<=13;i++){
 document.getElementById('nextFrame').click();
 const name='filtro'+String(i).padStart(2,'0')+'_pol'+pol+'_pos'+led+'.webp';
 const src=document.querySelector('.sequence img').src;
 if(!src.endsWith(name)||document.querySelector('.answer').textContent!==answer)throw Error(name);
 images.add(src)
 }}
 return images.size});
assert.equal(count,208);await page.setViewportSize({width:380,height:820});await page.click('#prevFrame');await page.waitForFunction(()=>document.querySelector('.sequence img').naturalWidth>0);
assert.equal(await label(),'LED 8 · V · Filtro 12');await page.screenshot({path:'lumen/test/seqMobile.png'});
await page.click('nav [data-view=captura]');assert.equal(await page.textContent('#nombreFoto'),'8');assert.equal(await page.inputValue('#filter'),'12');
console.log('Fotos',count,'Errores',errors);assert.deepEqual(errors,[])
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)})
