const fs=require('node:fs'),sharp=require('sharp');
const ds=process.argv[2]+'/Dataset/fotos/',dir=__dirname+'/public/',data=JSON.parse(fs.readFileSync(dir+'datos.json'));
(async()=>{for(const p of data.photos){
 const im=sharp(ds+p.id+'.png');await im.clone().resize(640,480).webp({quality:91}).toFile(dir+'fotos/'+p.id+'.webp');
 const buf=await im.greyscale().raw().toBuffer(),g=Array(300).fill(0);if(buf.length!==1920000)throw Error("dimensiones");
 for(let k=0;k<buf.length;k++)g[Math.floor(k/128000)*20+Math.floor(k%1600/80)]+=buf[k];
 p.grid=g.map(u=>Math.round(u/64)/100);
}
fs.writeFileSync(dir+'datos.json',JSON.stringify(data));
})().catch(e=>{console.error(e);process.exitCode=1})
