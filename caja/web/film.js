// The timeline controls positions and optical waves directly, in one continuous 12-second loop.
const film = (() => {
  const accent='#ff8853', ink='#e9e6de';
  const seq = (n, fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const enclosure=`<g stroke-linejoin="round" stroke-width="1.2">
    <path d="M-65-58L1-24V63L-65 29Z" fill="url(#bezel)" stroke="#aaa79e"/>
    <path d="M1-24L65-58V29L1 63Z" fill="url(#steel)" stroke="#726f6a"/>
    <path d="M-65-58L0-92L65-58L1-24Z" fill="url(#base)" stroke="#b1ada2"/>
    <path d="M-55-58L0-86L55-58L1-30Z" fill="url(#bezel)" stroke="#211f1e"/>
    <path d="M-60-50L1-19L61-50" fill="none" stroke="#ff9457" stroke-width="2"/>
    <path d="M-65-43L1-9L65-43" fill="none" stroke="#121311" stroke-width="2.8"/>
    <g transform="matrix(.7 -.37 0 1 9 -4)">
      <rect width="69" height="54" rx="3" fill="#161616" stroke="#686661"/>
      ${seq(8,i=>`<rect x="6" y="${4+i*6}" width="57" height="3" rx="1" fill="url(#copper)" opacity="${1-.06*i}"/>`)}
    </g>
    <g transform="matrix(.65 .33 0 .72 -45 -17)" fill="#dedbd4">
      <path d="M20 1 37 10.5 20 20 3 10.5Z M3 14l15.5 8.7V39L3 30.2Z M22 22.5 37 14v4.3l-15 8.5zM22 28.7l15-8.5v4.2l-15 8.5zM22 34.8 37 26.3v4.2L22 39z"/>
    </g>
    <path d="M-60-34v1m54 27v1m-54 28v1M-6 51v1" fill="none" stroke="#b4b2aa" stroke-linecap="round" stroke-width="2"/>
  </g>`;
  const platform=`<g>
    <ellipse cy="65" rx="90" ry="45" fill="url(#deskShade)"/>
    <path d="M-82 34C-82 8 82 8 82 34V47C82 98-82 98-82 47Z" fill="url(#steel)" stroke="#1b1b19"/>
    <ellipse cy="35" rx="82" ry="40" fill="url(#base)" stroke="#a19b90" stroke-width="1.1"/>
    <ellipse cy="35" rx="74" ry="36" fill="none" stroke="#bdb3a2" stroke-opacity=".28"/>
    ${seq(64,i=>{
      const a=i*Math.PI/32,x=Math.cos(a),y=Math.sin(a),r=i%8?71:67;
      return `<path d="M${x*77} ${35+y*37} L${x*r} ${35+y*r*.485}" stroke="#e5e2da" opacity=".5" stroke-width=".75"/>`;
    })}
    <ellipse cx="9" cy="40" rx="61" ry="30" fill="url(#deskShade)"/>
    <g id="displayObject">${stills[0].art}</g></g>`;
  const pane=j=>`<g id="pane${j}">
   <g transform="matrix(.88 .49 0 1 -46 -83)" stroke-linejoin="round">
    <rect x="5" y="-5" width="102" height="118" rx="5" fill="#303133" fill-opacity=".3" stroke="#aaa9a2" stroke-width="1"/>
    <path d="M1 2L7-4M101 0L106-5M100 116L106 110" stroke="#c9c5bd" stroke-width="1"/>
    <rect width="102" height="118" rx="5" stroke="url(#silver)" stroke-width="1.6" fill="url(#glass)" fill-opacity=".87"/>
    <rect x="7" y="7" width="88" height="104" rx="2" stroke="#c3c0b3" stroke-width=".7" fill="#272728" fill-opacity=".4"/>
    ${seq(120,n=>{
      const x=n%10,y=Math.floor(n/10),q=Math.abs(Math.sin(x*12.4+y*27.33+j*42)*432.2%1);
      const warm=q>.82 && j===2;
      const color=warm?'#fca16c':['#131517','#888884','#cbc9c2','#e9e7e0'][Math.floor(q*4)];
      return `<rect x="${8+x*8.68}" y="${8+y*8.56}" width="8.2" height="8.1" fill="${color}" opacity="${.14+q*.4}"/>`
    })}
    <path d="M2 84L77 0H99L2 109ZM2 39L36 1H46L2 50Z" fill="#efefeb" opacity=".09"/>
    <path d="M5 1H96M1 6V113" stroke="#e3dfd4" stroke-width="1.1" fill="none"/>
   </g></g>`;
  const sensor=`<g transform="matrix(.88 .49 0 1 -64 -105)" stroke-linejoin="round">
   <rect x="7" y="-7" width="148" height="148" rx="6" fill="url(#steel)" stroke="#989997" stroke-width="1"/>
   <path d="M2 1l7-7m136 7 8-8m-7 153 7-7" stroke="#a19c94" stroke-width="1.1"/>
   <rect width="148" height="148" rx="6" fill="url(#bezel)" stroke="url(#silver)" stroke-width="1.6"/>
   <rect x="6" y="6" width="136" height="136" rx="1" fill="#0d0d0d" stroke="#000" stroke-width="1"/>
   <g transform="translate(7 7) scale(11.17)">
     ${seq(144,i=>`<rect class="pix" width=".92" height=".92" x="${i%12}" y="${Math.floor(i/12)}"/>`)}
     <g id="kernel"><rect width="3" height="3" stroke="#111" stroke-width=".3" fill="#ff783b" fill-opacity=".32"/><path d="M0 0H3V3H0Z" stroke="#ff985b" stroke-width=".19" fill="none"/><path d="M1 0V3M2 0V3M0 1H3M0 2H3" stroke="#ffbc81" stroke-width=".052"/></g>
   </g></g>`;
  const chart=`<g stroke="#151513" stroke-width="1.2" stroke-linejoin="round">
    <path d="M-94 12L-50-11L94 60V70Q94 73 89 76L56 94Q51 97 46 94L-91 22Q-95 20-94 12Z" fill="url(#steel)" stroke="#9a958a"/>
    <path d="M-91 9L-56-10Q-51-13-46-10L90 60Q98 64 90 68L56 86Q51 89 46 86L-91 16Q-98 12-91 9Z" fill="url(#base)" stroke="#cbc6bc"/>
    ${seq(6,i=>`<g transform="translate(${(i-2.5)*22.4} ${37+(i-2.5)*11.55})" id="bar${i}"><path/><path/><path/></g>`)}</g>`;
  const cam=$('camAsset').content.querySelector('svg').innerHTML.replace(/#[a-f0-9]{6}/gi,color=>{
    const special={'#171717':'#151513','#0060e6':'#e5824e','#66a0f0':'#9b6947','#b8d2f8':'#675347','#f5f9fe':'#292a2b','#efefef':'url(#aluminium)','#ffffff':'url(#silver)'};
    if(special[color])return special[color];
    const d=Math.max(24,Math.round(38+(parseInt(color.slice(1,3),16)-205)*2.8));
    return `rgb(${d+3},${d+2},${d})`;
  });
  const predictedTag=`<g id="predictionTag" display="none">
    <g transform="matrix(.92 .38 -.26 .95 13 -10)" stroke="#512715" stroke-width="1.3" stroke-linejoin="round">
      <path fill="#7a351e" d="M-85-34L-33-90Q-28-95-21-91L61-57Q67-54 67-48V69L54 82-84 24Z"/>
      <path fill="#ffaf82" d="M-85-34L-33-90Q-28-95-21-91L61-57Q67-54 67-48L54-35-85-21Z"/>
      <path fill="url(#copper)" d="M-98-23L-46-77Q-41-82-34-78L48-44Q54-41 54-35V76Q54 85 46 82L-92 25Q-98 22-98 16Z"/>
      <circle cx="-71" cy="-7" r="9" fill="#fff"/>
      <path id="question" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round"/>
    </g>
  </g>`;
  const parts=[platform,seq(3,pane),`<g transform="translate(-55 0) scale(1.4)">${cam}</g>`,sensor,`<g id="signature">${chart}</g>${predictedTag}`];
  const titles=['Objeto','Filtros de luz','Cámara sin lente','Patrón de luz','Firma de luz'];
  const positions=[125,390,660,928,1188];
  const shaft=(n,k)=>`<g id="wave${k}" stroke="${accent}" fill="none" stroke-linecap="round">${seq(n,j=>`<path stroke-width="${j%2?.9:1.4}"/>`)}</g>`;
  const scene=$('optics');
  scene.innerHTML=`<svg viewBox="0 0 1320 350" role="img" aria-label="Una taza refleja luz que atraviesa los filtros. El sensor de la cámara sin lente registra un patrón. Sus mediciones forman la firma.">
  <defs>

   <linearGradient id="steel"><stop stop-color="#8c8b86"/><stop offset=".09" stop-color="#484843"/><stop offset=".42" stop-color="#2d2d2a"/><stop offset=".8" stop-color="#1a1a18"/><stop offset="1" stop-color="#605d57"/></linearGradient>
   <linearGradient id="base" x2=".43" y2="1"><stop stop-color="#898882"/><stop offset=".4" stop-color="#393836"/><stop offset="1" stop-color="#55534f"/></linearGradient>
   <linearGradient id="aluminium" x2=".2" y2="1"><stop stop-color="#e9e8e4"/><stop offset=".12" stop-color="#b0afa9"/><stop offset=".6" stop-color="#646360"/><stop offset=".91" stop-color="#4d4d49"/><stop offset="1" stop-color="#94918b"/></linearGradient>
   <linearGradient id="bezel" x2="1" y2="1"><stop stop-color="#807f77"/><stop offset=".5" stop-color="#333332"/><stop offset="1" stop-color="#111111"/></linearGradient>
   <linearGradient id="silver" x2=".4" y2="1"><stop stop-color="#faf8ef"/><stop offset=".57" stop-color="#a7a59e"/><stop offset="1" stop-color="#72716e"/></linearGradient>
   <linearGradient id="copper" x2=".35" y2="1"><stop stop-color="#ffac71"/><stop offset=".42" stop-color="#eb7133"/><stop offset="1" stop-color="#a0380c"/></linearGradient>
   <linearGradient id="glass" x2=".94" y2="1"><stop stop-color="#b5b4aa"/><stop offset=".4" stop-color="#545552"/><stop offset=".7" stop-color="#161819"/><stop offset="1" stop-color="#494a48"/></linearGradient>
   <radialGradient id="shade"><stop stop-color="#000" stop-opacity=".74"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
   <radialGradient id="deskShade"><stop stop-color="#0b0806"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
   <radialGradient id="beam"><stop stop-color="#ff7935" stop-opacity=".24"/><stop offset="1" stop-color="#ff7935" stop-opacity="0"/></radialGradient>
  </defs>
  <g id="connections"><ellipse id="lightPool" cx="360" cy="151" rx="244" ry="66" fill="url(#beam)"/>${shaft(5,0)}${shaft(7,1)}
  ${[794,1049].map((x,i)=>`<g transform="translate(${x} 154)"><path d="M-26 0H26M15-11L26 0 15 11" stroke="#8a8982" stroke-width="1.4" fill="none"/><circle id="pulse${i}" r="3" fill="${accent}"/></g>`).join('')}</g>
  ${parts.map((part,i)=>`<g id="piece${i}" transform="translate(${positions[i]} 151)"><ellipse cy="100" rx="108" ry="16" fill="url(#shade)"/>${part}
   <text id="lab${i}" text-anchor="middle" y="154">${titles[i]}</text></g>`).join('')}</svg>`;
  const pix=[...scene.querySelectorAll('.pix')];
  const sample=Array.from({length:144},(_,n)=>{
    const x=n%12,y=Math.floor(n/12);
    return Math.max(0,Math.min(1,.12+Math.exp(-((x-6)**2+(y-5)**2)/18)*.74+.23*Math.sin(3*x+11*y)+.12*Math.cos(8*x-y*7)));
  });
  const normal=[.26,.49,.34,.96,.68,.38];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let bars=normal,elapsed=0,last=0,active=-1,fast=false,measured=false;
  const mobile=matchMedia('(max-width: 660px)');
  function layout(){
    const small=mobile.matches;
    scene.firstChild.setAttribute('viewBox',small?'0 0 700 590':'0 0 1320 350');
    $('lightPool').setAttribute('transform',small?'translate(40 -22) scale(.86)':'');
    const coords=[[115,108],[343,108],[574,108],[229,405],[468,405]];
    parts.forEach((_,i)=>$(`piece${i}`).setAttribute('transform',small?`translate(${coords[i]}) scale(.86)`:`translate(${positions[i]} 151)`));
    const rowLink=$('pulse0').parentElement;
    rowLink.setAttribute('transform',small?'translate(400 273)':'translate(794 154)');
    rowLink.querySelector('path').setAttribute('d',small?'M174-14V-10Q174 0 164 0H-164Q-174 0-174 10V22M-183 13L-174 22L-165 13':'M-26 0H26M15-11L26 0 15 11');
    $('pulse1').parentElement.setAttribute('transform',small?'translate(349 408) scale(.9)':'translate(1049 154)');
  }
  mobile.addEventListener('change',()=>{layout();frame(elapsed)});layout();
  function signal(photo){
    measured=!!photo;
    const data=photo?.grid||sample;
    pix.forEach((el,i)=>{
      const c=18+Math.floor(Math.pow(data[i],1.45)*227);
      el.setAttribute('fill',`rgb(${c},${Math.floor(c*.965)},${Math.floor(c*.90)})`);
    });
    bars=photo?Array.from({length:6},(_,i)=>.05+.73*photo.stats[4*(25+i*37)]):normal;
  }
  function output(predict,answer){
    $('signature').setAttribute('display',predict?'none':'inline');
    $('predictionTag').setAttribute('display',predict?'inline':'none');
    $('question').setAttribute('d',answer?'M-36 0L-13 29L22-11':'M-32-18C-34-46 18-30 18-7C18 10-6 2-6 21M-6 40v.4');
    $('lab4').textContent=predict?(answer && answer.length<=12?answer:'Predicción'):'Firma de luz';
    scene.firstChild.setAttribute('aria-label','La luz del objeto atraviesa los filtros y llega al sensor sin lente. '+
      (predict?'La caja compara el patrón con tus ejemplos y propone una etiqueta.':'Se mide el patrón para guardar la firma de luz del objeto.'));
  }
  const set=(node,k,v)=>node.setAttribute(k,v);
  const glide=x=>.5-.5*Math.cos(Math.PI*Math.max(0,Math.min(1,x)));
  function frame(ms){
    elapsed=ms;
    const t=ms/1000, k=mobile.matches?.86:1;
    const stage=Math.min(4,Math.floor(t/2.4));
    if(active!==stage){
      active=stage;
      titles.forEach((_,i)=>set($('lab'+i),'fill',i===active?accent:ink));
    }
    const burst=glide((t-1.5)/1.5)-glide((t-4)/1.3);
    for(let i=0;i<3;i++){
      const d=(1-i)*(45+burst*11);
      set($('pane'+i),'transform',`translate(${d} ${-d*.37})`);
    }
    for (let g=0;g<2;g++){
      const small=mobile.matches;
      const x0=g?(small?412:467):(small?156:176),x1=g?(small?493:570):(small?275:318);
      const center=small?108:151;
      const group=$('wave'+g);
      [...group.children].forEach((p,j)=>{
        const line=j-(group.children.length-1)/2;
        let path='';
        for(let i=0;i<=38;i++){
          const r=i/38, phase=(r*2.45-t*10/12+g*.3)*Math.PI*2;
          const offset=(g?line*(13-r*4):line*(12+r*5))+Math.sin(phase+(g?line*1.5:line*.6))*(g?5:4);
          path+=(i?'L':'M')+(x0+(x1-x0)*r).toFixed(1)+' '+(center+k*offset).toFixed(1);
        }
        set(p,'d',path);set(p,'opacity',(.55+.43*Math.sin(j*.7-t*10*Math.PI/12)**2).toFixed(2));
      });
    }
    set($('lightPool'),'opacity',.64+.32*Math.sin(Math.PI*t/3)**2);
    set($('kernel'),'transform',`translate(${4.5-4.5*Math.cos(t*Math.PI)} ${4.5-4.5*Math.cos(t*Math.PI/3)})`);
    [0,1].forEach(i=>{
      const q=((t+1.5-i*.5)%2)/2,el=$('pulse'+i);
      set(el,'cx',mobile.matches&&!i?164-q*328:-26+q*52);set(el,'opacity',Math.sin(q*Math.PI)**2);
    });
    for(let i=0;i<6;i++){
      const amp=measured?1:(.85+.15*Math.cos(t*2*Math.PI/3-i*1.3))*(1-.38*glide((t-8.5)/.6)+.38*glide((t-9.2-i*.16)/.6));
      const h=(14+bars[i]*138*amp).toFixed(1), max=bars[i]===Math.max(...bars);
      const [front,side,top]=$('bar'+i).children;
      set(front,'d',`M-17 0l17 9v-${h}l-17-9Z`);set(front,'fill',max?'url(#copper)':'url(#silver)');
      set(side,'d',`M0 9l17-9v-${h}l-17 9Z`);set(side,'fill',max?'#a04523':'#605f5c');
      set(top,'d',`M-17 -${h}l17-9 17 9-17 9Z`);set(top,'fill',max?'#ffc094':'#e2e0d8');
    }
  }
  function animate(now){
    if(!document.hidden && now-last>=32) {
      frame((elapsed+Math.min(100,now-last)*(reduced.matches ? .22 : fast ? 3.25 : 1))%12000);last=now;
    }
    requestAnimationFrame(animate);
  }
  function expand(on) {
    $('movie').classList.toggle('big',on); document.body.classList.toggle('expanded',on);
    $('expand').innerHTML=icon(on?'collapse':'expand');
    $('expand').title=on?'Salir de pantalla completa':'Pantalla completa';
    $('expand').setAttribute('aria-label',$('expand').title);
  }
  $('expand').onclick=()=>expand(!$('movie').classList.contains('big'));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')expand(false)});
  signal();frame(0);requestAnimationFrame(animate);
  return {object(index){$('displayObject').innerHTML=stills[index].art;$('lab0').textContent=titles[0]},run(on){fast=on},update:signal,output,show(photo,caption,predict=false){
    fast=false;
    $('displayObject').innerHTML=photo||predict?enclosure:stills[0].art;
    $('lab0').textContent=photo||predict?'Caja':titles[0];
    output(predict);
    signal(photo);
    $('caption').textContent=caption || '';
    if(photo)frame(0);
  }};
})();
