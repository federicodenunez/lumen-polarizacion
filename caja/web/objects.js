// These are independent vector drawings. Both the animated scene and the optical example
// use the same shapes. No captured frames are bundled in the public page.
const stills=[
  {name:'Taza',art:`<defs>
  <linearGradient id="clay">
   <stop stop-color="#a93913"/><stop offset=".055" stop-color="#da521c"/><stop offset=".19" stop-color="#ff9560"/>
   <stop offset=".32" stop-color="#f9824b"/><stop offset=".53" stop-color="#e3632e"/><stop offset=".78" stop-color="#9b3818"/>
   <stop offset=".94" stop-color="#652412"/><stop offset="1" stop-color="#b95223"/>
  </linearGradient>
  <linearGradient id="clayInside" x2=".95" y2=".18"><stop stop-color="#431405"/><stop offset=".38" stop-color="#762707"/><stop offset=".82" stop-color="#d05920"/><stop offset="1" stop-color="#fa7339"/></linearGradient>
  <linearGradient id="rim" x2=".65" y2=".9"><stop stop-color="#ffe7c7"/><stop offset=".24" stop-color="#f88a50"/><stop offset=".73" stop-color="#f57738"/><stop offset="1" stop-color="#ffc191"/></linearGradient>
  <linearGradient id="handle" x1=".9" x2=".22" y2="1"><stop stop-color="#8d2806"/><stop offset=".32" stop-color="#ff9261"/><stop offset=".67" stop-color="#e2622c"/><stop offset="1" stop-color="#68210e"/></linearGradient>
  <linearGradient id="glaze" x2="0" y2="1"><stop stop-color="#521000" stop-opacity="0"/><stop offset=".7" stop-color="#470d01" stop-opacity=".12"/><stop offset=".97" stop-color="#541400" stop-opacity=".65"/><stop offset="1" stop-color="#ff9756" stop-opacity=".55"/></linearGradient>
  </defs>
  <g transform="translate(8 -1)" stroke-linejoin="round">
   <ellipse cx="0" cy="36" rx="44" ry="21" fill="#462114"/>
   <path d="M-43-27C-89-57-97 5-45 15" fill="none" stroke="#61200b" stroke-width="19"/>
   <path d="M-44-31C-91-59-100 5-45 12" fill="none" stroke="url(#handle)" stroke-width="15"/>
   <path d="M-51-40C-73-50-86-36-85-20" fill="none" stroke="#ffdabe" stroke-opacity=".8" stroke-width="1.4"/>
   <path d="M-55-57Q-55-2-51 29C-48 65 48 65 51 29Q55-2 55-57Z" fill="url(#clay)"/>
   <path d="M-55-57Q-55-2-51 29C-48 65 48 65 51 29Q55-2 55-57Z" fill="url(#glaze)"/>
   <path d="M-45-38Q-45 8-40 26L-36 32Q-40-10-39-35Z" fill="#ffcf98" opacity=".33"/>
   <path d="M-47-38L-46-13" stroke="#ffd6a1" opacity=".7" stroke-width="1.25"/>
   <ellipse cy="-57" rx="55" ry="26" fill="url(#rim)" stroke="#ffbd89" stroke-width=".75"/>
   <ellipse cy="-57" rx="49" ry="21.3" fill="url(#clayInside)"/>
   <path d="M-47-63Q-32-84 19-76" fill="none" stroke="#ffcc9e" stroke-width="1.2"/>
   <path d="M-51-49Q-40-32-5-32" fill="none" stroke="#ffdbb2" stroke-width="1.3"/>
  </g>`},
  {name:'Botella',art:`<defs>
    <linearGradient id="metal"><stop stop-color="#706e6a"/><stop offset=".13" stop-color="#f8f5ec"/><stop offset=".27" stop-color="#c3c0b8"/><stop offset=".61" stop-color="#817f7a"/><stop offset=".88" stop-color="#474541"/><stop offset="1" stop-color="#908d86"/></linearGradient>
    <linearGradient id="stopper"><stop stop-color="#202020"/><stop offset=".35" stop-color="#636363"/><stop offset=".95" stop-color="#222"/></linearGradient>
  </defs>
  <path d="M-19-70V-52C-19-38-36-36-36-15V36C-36 63 36 63 36 36V-15C36-36 19-38 19-52V-70Z" fill="url(#metal)" stroke="#dbd3c7" stroke-width=".7"/>
  <path d="M-36 21C-36 44 36 44 36 21V-5C36 18-36 18-36-5Z" fill="#383633" opacity=".93"/>
  <path d="M-36 18C-36 41 36 41 36 18" fill="none" stroke="#b6a688" stroke-width="1"/>
  <path d="M-21-90V-70C-21-55 21-55 21-70V-90Z" fill="url(#stopper)" stroke="#9c9b97" stroke-width="1"/>
  <ellipse cy="-90" rx="21" ry="10" fill="#686865" stroke="#bdb8af"/>
  <path d="M-34-25Q-27-13 6-15" fill="none" stroke="white" stroke-opacity=".48" stroke-width="2"/>`},
  {name:'Pelota',art:`<defs>
    <radialGradient id="felt" cx=".28" cy=".2" r=".79"><stop stop-color="#f2edb9"/><stop offset=".33" stop-color="#c9c480"/><stop offset=".71" stop-color="#949454"/><stop offset=".96" stop-color="#484c2c"/><stop offset="1" stop-color="#777450"/></radialGradient>
    <clipPath id="seams"><circle cy="-12" r="61"/></clipPath>
  </defs>
  <circle cy="-12" r="61" fill="url(#felt)" stroke="#c6c58c"/>
  <g clip-path="url(#seams)" fill="none" stroke="#f8f2d0" stroke-width="4.4">
    <path d="M-66-2C-20 20-6-18-11-38S-9-90 12-76"/>
    <path d="M-16 59C22 54 2-25 66-16" opacity=".65"/>
  </g>`}
];
function drawing(index){
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-115 -118 230 208">${stills[index].art}</svg>`;
}
function illustration(index){
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(drawing(index));
}
async function objectExample(index){
  const images=await Promise.all(stills.map(async(_,i)=>{
    const img=new Image();img.src=illustration(i);await img.decode();return img;
  }));
  function render(img,variant){
    const c=document.createElement('canvas');c.width=240;c.height=180;
    const ctx=c.getContext('2d');
    ctx.fillStyle='#151514';ctx.fillRect(0,0,c.width,c.height);
    ctx.translate(120+variant*4,90+variant*2);ctx.rotate(.075*variant);
    // Superpose offset, softened impressions as an illustration of diffusion.
    ctx.globalCompositeOperation='lighter';
    ctx.filter='blur(3px)';
    for(const [x,y,weight] of [[0,0,.43],[-13,-4,.19],[10,12,.15],[-6,12,.1],[21,-4,.13]]){
      ctx.globalAlpha=weight;
      ctx.drawImage(img,x-96,y-80,192,174);
    }
    return canvasData(c);
  }
  const training=images.flatMap((img,i)=>[-1,1].map(v=>({label:stills[i].name,frames:[render(img,v)]})));
  const query=[render(images[index],.25)];
  return {training,query};
}
