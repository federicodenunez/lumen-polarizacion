// One cumulative histogram per channel of statistics. Index u represents intensity >= u.
// The stored coordinates are in original pixels, as in the offline classifier.
function measure(raw, width, height) {
  const counts=new Float64Array(256), xs=new Float64Array(256), ys=new Float64Array(256);
  const spatial=Array(144).fill(0), cells=Array(144).fill(0);
  const colors=Array(48).fill(0);
  let r=0,g=0,b=0;
  const n=width*height;
  for(let y=0,p=0;y<height;y++) {
    const row=Math.floor(12*y/height)*12;
    for(let x=0;x<width;x++,p+=4){
      const a=raw[p],c=raw[p+1],d=raw[p+2],v=(77*a+150*c+29*d+128)>>8;
      counts[v]++; xs[v]+=x; ys[v]+=y;
      const i=row+Math.floor(x*12/width);
      spatial[i]+=v;cells[i]++;
      colors[a>>4]++;colors[16+(c>>4)]++;colors[32+(d>>4)]++;
      r+=a;g+=c;b+=d;
    }
  }
  const stats=Array(257*4);
  let sum=0,area=0,sx=0,sy=0;
  for(let u=256;u>=0;u--){
    if(u<256){area+=counts[u];sum+=counts[u]*u;sx+=xs[u];sy+=ys[u]}
    stats[u*4]=area/n;stats[u*4+1]=area?sum/area:0;
    stats[u*4+2]=area?sx/area:-1;stats[u*4+3]=area?sy/area:-1;
  }
  const grid=spatial.map((v,i)=>v/Math.max(cells[i],1)/255);
  // Two 3 × 3 Sobel convolutions on the pooled light map.
  const edges=[];
  for(let y=1;y<=10;y++)for(let x=1;x<=10;x++){
    const i=y*12+x;
    const dx=grid[i-11]+2*grid[i+1]+grid[i+13]-grid[i-13]-2*grid[i-1]-grid[i+11];
    const dy=grid[i+11]+2*grid[i+12]+grid[i+13]-grid[i-13]-2*grid[i-12]-grid[i-11];
    edges.push(dx/4,dy/4);
  }
  return {stats,grid,edges,width,height,hist:colors.map(v=>v/n),rgb:[r,g,b].map(v=>v/n/255)};
}
function canvasData(canvas){
  const {width,height}=canvas;
  const pixels=canvas.getContext('2d').getImageData(0,0,width,height).data;
  const thumb=document.createElement('canvas');
  thumb.width=232;thumb.height=Math.max(1,Math.min(500,Math.round(height*232/width)));
  thumb.getContext('2d').drawImage(canvas,0,0,thumb.width,thumb.height);
  return {...measure(pixels,width,height),thumb:thumb.toDataURL('image/jpeg',.88)};
}
async function readPhoto(blob){
  if(!(blob instanceof Blob)||blob.size>35*1024*1024)throw Error('Cada foto debe ocupar menos de 35 MB.');
  const img=new Image(),url=URL.createObjectURL(blob);
  try{
    img.src=url; await img.decode();
    const c=document.createElement('canvas');
    c.width=img.naturalWidth;c.height=img.naturalHeight;
    if(!c.width||!c.height||c.width*c.height>32000000||Math.max(c.width,c.height)>16384)throw Error('Usá una foto de hasta 32 megapíxeles.');
    const ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0);
    return canvasData(c);
  }catch(e){throw Error(e.name==='Error'?e.message:'No pude leer la foto. Probá con un PNG o un JPG.')}
  finally{URL.revokeObjectURL(url)}
}
function distance(a,b) {
  // Normalize geometry per frame and ignore empty centroids.
  let optical=0, hist=0;
  for(let k=0;k<40;k++){
    const j=Math.round(255*(k+.5)/40)*4, s=a.stats, t=b.stats;
    const weight=Math.sqrt(s[j]*t[j]);
    optical+=(s[j]-t[j])**2+weight*(((s[j+1]-t[j+1])/255)**2+
      (s[j+2]/a.width-t[j+2]/b.width)**2+(s[j+3]/a.height-t[j+3]/b.height)**2);
  }
  for(let j=0;j<a.hist.length;j++)hist+=(Math.sqrt(a.hist[j])-Math.sqrt(b.hist[j]))**2;
  const mse=key=>a[key].reduce((acc,v,i)=>acc+(v-b[key][i])**2,0)/a[key].length;
  return Math.sqrt(.35*optical/40+.28*mse('grid')+.12*mse('edges')+.20*mse('rgb')+.05*hist/6);
}
function nearest(samples, query) {
  const groups=new Map();
  for(const sample of samples){
    const d=query.reduce((acc,f,i)=>acc+distance(f,sample.frames[i]),0)/query.length;
    if(!groups.has(sample.label))groups.set(sample.label,[]);
    groups.get(sample.label).push(d);
  }
  const rankings=[...groups].map(([label,ds])=>{
    ds.sort((a,b)=>a-b);
    const d=.8*ds[0]+.2*ds.slice(0,3).reduce((a,b)=>a+b,0)/Math.min(3,ds.length);
    return {label,d,closest:ds[0]};
  }).sort((a,b)=>a.d-b.d);
  // Relative weights, not calibrated probabilities.
  const weights=rankings.map(item=>1/Math.pow(item.d+.012,3));
  const total=weights.reduce((a,b)=>a+b,0);
  const result=rankings.map((r,i)=>({...r,score:weights[i]/total}));
  return {result,uncertain:result[0].closest>.21||result[0].score-result[1].score<.12,method:'Similitud relativa'};
}
async function tabular(samples,query){
  const labels=[...new Set(samples.map(m=>m.label))];
  const response=await post('/modelo',{
    classes:samples.map(m=>labels.indexOf(m.label)),
    data:[...samples.map(m=>m.frames),query].map(fs=>fs.map(f=>f.stats))
  });
  const {scores}=await jsonResult(response);
  const result=labels.map((label,i)=>({label,score:scores[i]})).sort((a,b)=>b.score-a.score);
  return {result,uncertain:result[0].score-result[1].score<.12,method:'TabPFN 3.5'};
}
