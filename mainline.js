// Native campaign geometry and movement speeds are shared with patrol.
window.setupMainline=function(enter,leave,shared){
 'use strict';
 const {native,displayPath,travelSpeed,playRates,clockText}=shared;
 const $=k=>document.getElementById('ml'+k);
 const root=document.getElementById('mainline'),tab=document.getElementById('mainlineTab');
 const map=$('Map'),areas=window.mainlineRoutes,legs=[],fog=[],key='moco-mainline-v1';
 const sum=a=>a.reduce((v,t)=>v+t.energy,0);
 const missing=a=>a.reduce((n,t)=>n+t.fog.filter(id=>t.cost?.[id]==null).length,0);
 function energy(a,short=false){
  const gaps=missing(a),value=sum(a);
  if(!gaps)return '⚡'+value;
  if(short)return value?'⚡'+value+'＋？':'⚡？';
  return (value?'已知⚡'+value+' · ':'')+'缺 '+gaps+' 處';
 }
 const pressed=(e,b)=>e.setAttribute('aria-pressed',String(b));
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const label=t=>t.title+(t.estimate?'（推估）':'');
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const toward=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
 // Index terrain edges by row. Test both the original grid and the bevelled
 // outline, since the two differ slightly at the corners of narrow passages.
 function boundary(path){
  const rows=[];
  for(const ring of path.split('M').slice(1)){
   const pts=ring.slice(0,-1).split('L').map(s=>s.split(',').map(Number));
   let [x,y]=pts.at(-1);
   for(const [u,v] of pts){
    if(y!==v){
     const edge=[x,y,u,v];
     for(let j=Math.floor(Math.min(y,v));j<=Math.floor(Math.max(y,v));j++)(rows[j]??=[]).push(edge);
    }
    x=u;y=v;
   }
  }
  return (x,y)=>{
   let inside=false;
   for(const [a,b,c,d] of rows[Math.floor(y)]||[]){
    if((b>y)!==(d>y)&&x<a+(y-b)*(c-a)/(d-b))inside=!inside;
   }
   return inside;
  };
 }
 function clearance(r){
  const raw=boundary(r.path),smooth=boundary(r.display);
  return (x,y)=>raw(x,y)&&smooth(x,y);
 }
 // Sample with a small safety margin. Only run when a route is first drawn.
 function fits(test,a,p,b){
  const steps=Math.ceil((distance(a,p)+distance(p,b))*2.5);
  for(let j=0;j<=steps;j++){
   const t=j/steps,u=1-t;
   const x=u*u*a[0]+2*t*u*p[0]+t*t*b[0],y=u*u*a[1]+2*t*u*p[1]+t*t*b[1];
   if(!test(x-.23,y)||!test(x+.23,y)||!test(x,y-.23)||!test(x,y+.23))return false;
  }
  return true;
 }
 const curves=new WeakMap(),tests=new WeakMap();
 function rounded(points,region){
  if(curves.has(points))return curves.get(points);
  if(!tests.has(region))tests.set(region,clearance(region));
  const test=tests.get(region),a=[];
  // Straight grid steps need not limit how far a bend can extend.
  for(const p of points){
   if(a.length&&distance(p,a.at(-1))<.001)continue;
   while(a.length>=2){
    const q=a.at(-2),b=a.at(-1);
    const u=b[0]-q[0],v=b[1]-q[1],x=p[0]-b[0],y=p[1]-b[1];
    const offset=Math.abs(u*y-v*x)/distance(p,q);
    if(u*x+v*y<=0||offset>1)break;
    if(offset>0&&!fits(test,q,toward(q,p,.5),p))break;
    a.pop();
   }
   a.push(p);
  }
  let s='M'+a[0];
  for(let i=1;i<a.length-1;i++){
   const p=a[i],q=a[i-1],r=a[i+1],l=distance(p,q),m=distance(p,r);
   // Share each straight segment between its bends. Keep sharp U-turns at
   // their original destinations and tighten the curve near a wall.
   let radius=Math.min(17,l*(i===1 ? .85 : .49),m*(i===a.length-2 ? .85 : .49),distance(q,r)*.42);
   let before,after;
   do{
    before=toward(p,q,radius/l);after=toward(p,r,radius/m);
    if(fits(test,before,p,after))break;
    radius*=.78;
   }while(radius>.25);
   s+='L'+before+'Q'+p+' '+after;
  }
  s+='L'+a.at(-1);
  curves.set(points,s);
  return s;
 }
 let curr=0,fast=true,rate=3,frame=0,progress=0,built=false,track,len=0;
 let view='world',k=1,cx=487,cy=528,w=0,h=0,base=.5,focusArea=-1;
 let last=0,hold=0,bridge=null,manual=false;
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
 // Before v0.15.4 the garden had five legs. Preserve the selected task.
 if(!saved.gardenV2&&areas[saved.area]?.id==='garden')saved.index=[0,1,3,4,6][saved.index]??0;
 // Preserve the last two saved Cave tasks after splitting the return trip.
 if(!saved.caveV2&&areas[saved.area]?.id==='cave'&&saved.index===6)saved.index=7;
 areas.forEach((a,j)=>{
  a.r=native.find(t=>t.id===a.id);
  a.start=legs.length;
  $('Area').add(new Option((j+1)+'　'+a.name,j));
  const group=document.createElement('optgroup');group.label=a.name;
  a.steps.forEach((t,n)=>{
   const i=legs.length;
   Object.assign(t,{i,n,j,energy:Object.values(t.cost||{}).reduce((a,b)=>a+b,0)});
   if(saved.area===j&&saved.index===n)curr=i;
   legs.push(t);
   group.append(new Option((n+1)+' · '+label(t),i));
  });
  $('Step').append(group);
 });
 fast=saved.fast!==false;
 if(playRates.includes(saved.rate))rate=saved.rate;
 function persist(){
  const {j:area,n:index}=legs[curr];
  try{localStorage.setItem(key,JSON.stringify({area,index,fast,rate,gardenV2:true,caveV2:true}))}catch{}
 }
 function build(){
  if(built)return;
  let land='',clouds='';
  for(const [j,a] of areas.entries()){
   land+='<path class="terrain" d="'+a.r.display+'" data-area="'+j+'"/>';
   const sites=window.fogSites[a.id];
   for(const [id,x,y] of sites){
    const n=+id.slice(1),t=a.steps.find(t=>t.fog.includes(n));
    const rings=window.fogRings[a.id][id];
    const shape=displayPath(rings.map(r=>'M'+Array.from({length:r.length/2},(_,i)=>r[2*i]+','+r[2*i+1]).join('L')+'Z').join(''));
    const i=t?.i??-1;
    const xs=rings.flat().filter((_,k)=>!(k%2)),ys=rings.flat().filter((_,k)=>k%2);
    fog.push({i,j,n,x,y,inside:boundary(shape),box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]});
    clouds+='<path d="'+shape+'" data-i="'+i+'" data-n="'+n+'" data-area="'+j+'"/>';
   }
  }
  for(const [a,b] of window.campaign.links.slice(1))land+='<path class="mlLink" d="M'+a+'L'+b+'"/>';
  $('Land').innerHTML=land;$('Fog').innerHTML=clouds;
  built=true;roads();
 }
 function line(t){return fast&&t.via?t.via:t.line}
 // Gates come from reviewed yellow bars or recorded portal entries. A path crossing fog,
 // the fog's badge or an objective icon never creates an entrance.
 const gates=(a,n)=>window.fogDoors[a.id]?.[n]||[];
 const guesses=(a,n)=>window.fogCandidates[a.id]?.[n]||[];
 const markers=(a,n)=>gates(a,n).length?gates(a,n):guesses(a,n);
 const side={N:'北',E:'東',S:'南',W:'西'};
 function approach(a,n,m=0){
  const list=gates(a,n),note=window.mainlineGuide[a.id].doors?.[n];
  if(!list.length)return [guesses(a,n).length?side[guesses(a,n)[0][2]]+'側推測入口，門位待確認':'門位待確認',note].filter(Boolean).join(' · ');
  const names=list.map(([x,y,d])=>side[d]);
  let name=names[m]+'側';
  if(names.length>1&&names.every(s=>s===names[0])){
   const k='東西'.includes(names[0])?1:0;
   name+=list[m][k]<list[1-m][k]?(k?'偏北':'偏西'):(k?'偏南':'偏東');
  }
  return name+'黃門'+(list.length>1?'（已標 '+list.length+' 道）':'');
 }
 function focusDoor(t,n,j=t?.j??legs[curr].j){
  if(t)choose(t.i,'focus');
  const a=areas[j],door=markers(a,n)[0];
  // Candidates are shown with an outline and a warning in the detail card.
  if(door){
   view='free';manual=true;k=Math.min(Math.max(5,k),Math.max(12,base*22));
   [cx,cy]=door;
  }else{
   const r=window.fogRings[a.id]['e'+n].flat();
   const xs=r.filter((_,i)=>!(i%2)),ys=r.filter((_,i)=>i%2);
   const x=Math.min(...xs),X=Math.max(...xs),y=Math.min(...ys),Y=Math.max(...ys);
   view='free';manual=true;k=clamp(Math.min((w-80)/(X-x),(h-180)/(Y-y)),k,5);
   cx=(x+X)/2;cy=(y+Y)/2+14/k;
  }
  camera();info(t?.i??-1,j,n);
 }
 const panel=$('Panel');
 panel.onkeydown=e=>{if(e.key==='Escape')e.stopPropagation()};
 $('Close').onclick=()=>panel.close();
 $('Guide').onclick=()=>{
  pause();
  const t=legs[curr],a=areas[t.j],g=window.mainlineGuide[a.id];
  $('Title').textContent=a.name+' · 主線攻略';
  $('Advice').textContent=g.tip;
  const sites=window.fogSites[a.id],known=sites.map(([id])=>gates(a,+id.slice(1)).length).filter(Boolean);
  $('Coverage').textContent='本區 '+sites.length+' 片迷霧 · 錄影對位 '+known.length+' 片'+(known.length?'（'+known.reduce((x,y)=>x+y,0)+' 道門）':'')+(known.length<sites.length?' · 推測 '+(sites.length-known.length)+' 片':'');
  $('Budget').textContent='本段起至本區結束 '+energy(a.steps.slice(t.n))+'　至全程結束 '+energy(legs.slice(curr));
  $('Steps').innerHTML=a.steps.map(s=>{
   const via=s.via?(fast?'↪ '+s.station:'可傳至'+s.station):'';
   const doors=s.fog.map(n=>'<button class="'+(gates(a,n).length?'known':'guessDoor')+'" data-door="'+n+'" data-leg="'+s.i+'" title="'+approach(a,n)+'" aria-label="定位迷霧 '+n+'，'+approach(a,n)+'">'+n+'</button>').join('<span>›</span>');
   return '<section'+(s===t?' class="here"':'')+'><button class="jump" data-leg="'+s.i+'"'+(s===t?' aria-current="step"':'')+'><b>'+(s.n+1)+'　'+label(s)+'</b><span>'+(s.fog.length?energy([s]):'')+'</span></button>'+
    (doors?'<div class="doors">'+doors+'</div>':'')+
    (via||s.hint?'<p>'+[via,s.hint].filter(Boolean).join(' · ')+'</p>':'')+'</section>';
  }).join('');
  const extra=fog.filter(f=>f.j===t.j&&f.i<0);
  if(extra.length){
   const costs=extra.map(({n})=>a.optionalCost?.[n]);
   const total=costs.every(Number.isFinite)?' · 共 ⚡'+costs.reduce((x,y)=>x+y,0):'';
   const buttons=extra.map(({n})=>'<button class="'+(gates(a,n).length?'known':'guessDoor')+'" data-leg="-1" data-door="'+n+'" aria-label="定位迷霧 '+n+'，'+approach(a,n)+'">'+n+'</button>');
   $('Steps').innerHTML+='<section><b>其他迷霧'+total+'</b><div class="doors">'+buttons.join('')+'</div></section>';
  }
  const counts=window.areaDiscovery[a.id];
  if(counts){
   const {stations,quests,helpful}=counts;
   const goals=['迷霧 '+sites.length,stations&&'站點 '+stations,quests&&'任務 '+quests,helpful&&'支線 '+helpful].filter(Boolean);
   $('Steps').innerHTML+='<section><b>區域探索 100%</b><p>'+goals.join(' · ')+'</p></section>';
  }
  panel.showModal();panel.scrollTop=0;
 };
 $('Steps').onclick=e=>{
  const b=e.target.closest('[data-leg]');if(!b)return;
  panel.close();
  const i=+b.dataset.leg;
  if(b.dataset.door)focusDoor(legs[i],+b.dataset.door);
  else{choose(i,'focus');info(i,legs[i].j)}
 };
 function stroke(t){
  const path=rounded(line(t),areas[t.j].r),extra=t.estimate?' guess':'';
  return '<path class="shadow'+extra+'" d="'+path+'"/><path class="line'+extra+'" d="'+path+'"/>';
 }
 function roads(){
  $('Roads').innerHTML=legs.map(t=>'<g>'+stroke(t)+'<path data-i="'+t.i+'" class="target" d="'+rounded(line(t),areas[t.j].r)+'"/></g>').join('');
 }
 function sync(){
  const t=legs[curr],a=areas[t.j],transfer=fast&&t.via;
  $('Area').value=t.j;$('Step').value=curr;
  $('Prev').disabled=curr===0;$('Next').disabled=curr===legs.length-1;
  $('Cost').textContent=t.fog.length?energy([t],true):'';
  $('Cost').title='本段 '+energy([t]);
  $('Sum').textContent=view==='world'?'全程 '+energy(legs):'本區 '+energy(a.steps);
  $('Sum').title='只計建議路線首次開霧，不扣任務贈送與自然回復';
  $('Travel').textContent=transfer?'↪ '+t.station:fast?'可傳送':'步行';
  $('Travel').title=transfer?'已解鎖可傳送到'+t.station+'，點此改步行':'切換已開站傳送或全程步行';
  pressed($('Travel'),fast);pressed($('Fit'),view==='world');
  $('Rate').textContent=rate+'×';
  $('Time').textContent=clockText(progress*len/(2*travelSpeed()))+' / '+clockText(len/(2*travelSpeed()));
 }
 function update(){
  const t=legs[curr];
  fog.forEach(({i,j,n},f)=>{
   const e=$('Fog').children[f];
   // The new escort fog replaces the initial southern fog only during the escort.
   const escort=areas[j].id==='tunnels'&&t.j===j&&t.n===3;
   e.style.display=areas[j].id==='tunnels'&&(n===23?!escort:escort&&[2,3,4,5].includes(n))?'none':'';
   e.setAttribute('class',i<0?'optional':i===curr?'current':i<curr?'past':'');
  });
  $('Active').innerHTML=stroke(t);

  track=$('Active').querySelector('.line');len=track.getTotalLength();
  sync();pins();position();persist();
 }
 function tip(title,detail){
  $('Name').textContent=title;$('Detail').textContent=detail;$('Tip').hidden=false;
 }
 function info(i,j,n,m=0){
  const a=areas[j],t=legs[i];
  if(n){
   const v=t?.cost?.[n]??a.optionalCost?.[n];
   tip(a.name+' · 迷霧 '+n+'　'+(v==null?'體力待確認':'⚡'+v),[approach(a,n,m),gates(a,n).length?'在門口查看體力、換武器或進入挑戰':'',t?.fog.length>1?t.fog.map(id=>id===n?'【'+id+'】':id).join(' → '):'',t?label(t):a.id==='cave'&&n===20?'HX 在 1 號前另開此霧，能否略過待驗證':a.id==='edge'&&n===22?'HX 往東側出口時經過，是否必開待確認':'未列入建議路線'].filter(Boolean).join(' · '));
  }else if(t){
   const fogOrder=t.fog.join(' → '),warp=fast&&t.via?'傳送至'+t.station:'';
   tip(label(t),[warp,fogOrder,t.fog.length?energy([t]):'',t.hint].filter(Boolean).join('　')||a.name);
  }
 }
 $('Dismiss').onclick=()=>$('Tip').hidden=true;
 function pin(p,markup){
  return '<g transform="translate('+p+') scale('+(1/k)+')">'+markup+'</g>';
 }
 function pins(){
  const t=legs[curr],start=line(t)[0],end=line(t).at(-1);
  let markup='';
  if(track&&len*k>60){
   for(let d=48/k;d<len-20/k;d+=88/k){
    const p=track.getPointAtLength(d),q=track.getPointAtLength(d+1);
    const angle=Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI;
    markup+=pin([p.x,p.y],'<g transform="rotate('+angle+')" fill="none" pointer-events="none"><path d="M-3 -4L2 0L-3 4" stroke="#132336" stroke-width="5"/><path d="M-3 -4L2 0L-3 4" stroke="#fff4c7" stroke-width="2.5"/></g>');
   }
  }
  const zoomed=view!=='world'&&(k>=.9||view==='area');
  const doors=[];
  const escort=areas[t.j].id==='tunnels'&&t.n===3;
  for(const {i,j,n} of fog){
   if(areas[j].id==='tunnels'&&[2,3,4,5,23].includes(n)&&(n===23)!==escort)continue;
   markers(areas[j],n).forEach(([x,y,d,source],m)=>{
    if(Math.abs(x-cx)*k>w/2+28||Math.abs(y-cy)*k>h/2+28)return;
    doors.push({i,j,n,m,pos:[x,y],d,guess:source==='?'});
   });
  }
  if(zoomed){
   const used=[start,end,...doors.map(g=>g.pos)];
   for(const f of [...fog].sort((a,b)=>Number(b.i===curr)-Number(a.i===curr))){
    const {i,j,n,x,y}=f;
    const inView=([u,v])=>Math.abs(u-cx)*k<=w/2-12&&Math.abs(v-cy)*k<=h/2-12;
    // Keep a number beside an on-screen gate if zoom has moved its anchor off screen.
    let anchor=inView([x,y])?[x,y]:doors.find(g=>g.j===j&&g.n===n&&inView(g.pos))?.pos;
    if(!anchor){
     // A large fog can fill the screen even when its gate and original number are outside.
     const [l,u,r,b]=f.box;
     const left=Math.max(l,cx-(w/2-16)/k),right=Math.min(r,cx+(w/2-16)/k);
     const top=Math.max(u,cy-(h/2-16)/k),bottom=Math.min(b,cy+(h/2-16)/k);
     if(right-left<14/k||bottom-top<14/k)continue;
     let best=Infinity;
     for(let X=left+5/k;X<right;X+=3)for(let Y=top+5/k;Y<bottom;Y+=3){
      const dist=Math.hypot(X-x,Y-y);
      if(dist<best&&f.inside(X,Y)){best=dist;anchor=[X,Y]}
     }
     if(!anchor)continue;
    }
    if(areas[j].id==='tunnels'&&(n===23)!==(t.j===j&&t.n===3)&&[2,3,4,5,23].includes(n))continue;
    const on=i===curr,rad=on?10:8.5;
    // Keep the original anchor. If a stop covers it, offset just the badge.
    const original=anchor;
    let pos=original;
    const gapAt=q=>Math.min(...used.map(p=>distance(p,q)*k),...doors.map(({pos,d})=>{
     const dx=Math.abs(pos[0]-q[0])*k,dy=Math.abs(pos[1]-q[1])*k;
     const [along,across]='EW'.includes(d)?[dy,dx]:[dx,dy];
     return Math.hypot(Math.max(0,along-Math.min(17,2.9*k)),across)+3;
    }));
    const available=q=>inView(q)&&gapAt(q)>=20;
    if(!available(pos)){
     let best=-Infinity;
     outer:for(const r of [22,31,42,54,68]){
      for(let b=0;b<16;b++){
       const angle=b*Math.PI/8;
       const q=[anchor[0]+r*Math.cos(angle)/k,anchor[1]+r*Math.sin(angle)/k];
       if(!inView(q))continue;
       const gap=gapAt(q);
       if(gap>best){best=gap;pos=q}
       if(gap>=20)break outer;
      }
     }
     markup+='<path d="M'+original+'L'+pos+'" stroke="#e1cbfd" stroke-width="1.5" pointer-events="none"/>';
    }
    used.push(pos);
    markup+=pin(pos,'<g data-i="'+i+'" data-area="'+j+'" data-n="'+n+'"><circle r="12" fill="transparent"/><circle r="'+rad+'" fill="'+(on?'#f2defe':'#4e3674')+'" stroke="'+(on?'#fff':'#d5bbff')+'" stroke-width="1.3"/><text y="4" font-size="'+(on?13:11)+'" fill="'+(on?'#38194e':'#f4eaff')+'">'+n+'</text></g>');
   }
  }else{
   const used=[];
   for(const [j,a] of [...areas.entries()].sort(([a],[b])=>Number(b===t.j)-Number(a===t.j))){
    const r=a.r;
    let px=r.lx,py=r.ly;
    if(k<.58&&a.steps.length===1&&j!==t.j)continue;
    if(j===5)py=383;
    if(j===7)py=396;
    if(j===10)py=360;
    if(j===4)px=973;
    const width=a.name.length*12+14;
    const open=y=>!used.some(([u,v,b])=>Math.abs(u-px)*k<(b+width)/2&&Math.abs(v-y)*k<23);
    const dy=[0,-16,16,-28,28,-40,40].find(d=>open(py+d/k)&&!doors.some(({pos:[x,y]})=>Math.abs(x-px)*k<width/2+5&&Math.abs((y-py)*k-d)<16));
    if(dy!==undefined)py+=dy/k;
    else if(!open(py))continue;
    used.push([px,py,width]);
    markup+=pin([px,py],'<g data-area="'+j+'"><rect x="'+(-width/2)+'" y="-11" rx="7" width="'+width+'" height="22" fill="'+(j===t.j?'#254e85':'#102339e8')+'" stroke="'+(j===t.j?'#95cfff':'#476584')+'"/><text y="4" fill="#ecffff" font-size="12">'+a.name+'</text></g>');
   }
  }
  for(const {i,j,n,m,pos,d,guess} of doors){
   const on=i===curr;
   const length=zoomed?clamp(5.8*k,on?14:10,34):clamp(7*k,5,9);
   const width=zoomed?clamp(1.9*k,on?6:4,10):clamp(3*k,2.6,4);
   const rot=d==='E'||d==='W'?90:0;
   markup+=pin(pos,'<g data-area="'+j+'" data-i="'+i+'" data-n="'+n+'" data-door="'+m+'" class="door" '+(zoomed?'':'pointer-events="none" ')+'transform="rotate('+rot+')"><title>迷霧 '+n+' · '+approach(areas[j],n,m)+'</title><rect x="'+(-length/2-2)+'" y="-9" width="'+(length+4)+'" height="18" fill="transparent"/><rect x="'+(-length/2)+'" y="'+(-width/2)+'" width="'+length+'" height="'+width+'" rx="1" fill="'+(guess?'#14354d':on?'#fff361':'#ffda43')+'" stroke="'+(guess?'#9adfee':'#39260b')+'" '+(guess&&zoomed?'stroke-dasharray="3 1.7" ':'')+'stroke-width="'+(zoomed?1.4:.8)+'"/></g>');
  }
  if(fast&&t.via)markup+=pin(start,'<circle r="10" fill="#113355" stroke="#82c9ff" stroke-width="2.5" pointer-events="none"/>');
  markup+=pin(end,'<path pointer-events="none" d="M0 -7L7 0L0 7L-7 0Z" fill="#ff8eab" stroke="#271c32" stroke-width="2"/>');
  $('Pins').innerHTML=markup;
 }
 function transform(){
  $('World').setAttribute('transform','translate('+(w/2-k*cx)+' '+(h/2-k*cy)+') scale('+k+')');
 }
 function camera(){
  transform();pins();position();sync();
 }
 function measure(){
  w=map.clientWidth;h=map.clientHeight;
  base=Math.max(.08,Math.min((w-38)/925,(h-105)/1050));
 }
 function fit(j){
  measure();focusArea=j;
  const full=j<0;
  const [x,y,X,Y]=full?[25,0,950,1040]:areas[j].r.bounds;
  view=full?'world':'area';
  k=full?base:clamp(Math.min((w-58)/(X-x),(h-120)/(Y-y)),base,5);
  cx=(x+X)/2;cy=(y+Y)/2-23/k;
  if(w>h&&h<455){
   k=Math.min(k,Math.max(.1,(w-340)/(X-x)));
   cx=(x+X)/2-Math.min(w*.17,128)/k;cy=(y+Y)/2;
  }
  camera();
 }
 function anchoredZoom(f,x=w/2,y=h/2){
  const next=clamp(k*f,base*.75,Math.max(12,base*22));
  cx+=(x-w/2)*(1/k-1/next);cy+=(y-h/2)*(1/k-1/next);
  k=next;manual=true;view='free';camera();
 }
 function position(){
  const path=bridge||track;
  if(!path)return;
  const along=bridge?bridge.covered:progress*len;
  const p=path.getPointAtLength(along),q=path.getPointAtLength(along+1),r=path.getPointAtLength(Math.max(0,along-1));
  if(frame&&!manual&&view==='free'&&(Math.abs(p.x-cx)*k>w*.42||Math.abs(p.y-cy)*k>h*.35)){
   cx=p.x;cy=p.y;transform();pins();
  }
  $('Player').setAttribute('transform','translate('+p.x+' '+p.y+') scale('+(1/k)+') rotate('+(Math.atan2(q.y-r.y,q.x-r.x)*180/Math.PI)+')');
  $('Seek').value=Math.round(1000*progress);
  const seconds=len/(2*travelSpeed());
  $('Time').textContent=clockText(progress*seconds)+' / '+clockText(seconds);
 }
 function pause(){
  cancelAnimationFrame(frame);frame=0;$('Play').textContent='播放';
 }
 function choose(i,mode='keep'){
  const prev=legs[curr];curr=clamp(i,0,legs.length-1);
  progress=0;bridge=null;hold=0;$('Tip').hidden=true;
  const t=legs[curr];
  if(mode==='focus')manual=false;
  if(mode==='focus'||(mode!=='stay'&&view!=='world'&&(!manual||!frame)&&prev.j!==t.j))fit(t.j);
  update();
 }
 function tick(now){
  if(root.hidden){pause();return}
  const dt=Math.min(.15,(now-last)/1000);last=now;
  const step=dt*2*travelSpeed()*rate;
  if(hold>0){
   hold-=dt;
   if(hold<=0)$('Tip').hidden=true;
  }else if(bridge){
   bridge.covered=Math.min(bridge.lengthOnMap,bridge.covered+step);
   if(bridge.covered>=bridge.lengthOnMap)choose(curr+1);
  }else if(progress>=1){
   if(curr===legs.length-1){pause();return}
   const t=legs[curr],next=legs[curr+1];
   if(t.j!==next.j){
    bridge=document.createElementNS('http://www.w3.org/2000/svg','path');
    bridge.setAttribute('d','M'+line(t).at(-1)+'L'+line(next)[0]);
    bridge.lengthOnMap=bridge.getTotalLength();bridge.covered=0;
   }else{
    choose(curr+1);
    if(fast&&next.via){hold=.9;tip('↪ 傳送至'+next.station,next.title)}
   }
  }else progress=Math.min(1,progress+step/Math.max(.1,len));
  position();frame=requestAnimationFrame(tick);
 }
 $('Play').onclick=()=>{
  if(frame){pause();return}
  if(curr===legs.length-1&&progress===1)choose(0);
  $('Tip').hidden=true;manual=false;last=performance.now();
  $('Play').textContent='暫停';frame=requestAnimationFrame(tick);
 };
 $('Seek').oninput=()=>{pause();bridge=null;hold=0;progress=+$('Seek').value/1000;position()};
 $('Rate').onclick=()=>{rate=playRates[(playRates.indexOf(rate)+1)%playRates.length];sync();persist()};
 $('Travel').onclick=()=>{pause();fast=!fast;roads();choose(curr)};
 $('Step').onchange=()=>{pause();choose(+$('Step').value,'focus')};
 $('Area').onchange=()=>{pause();choose(areas[+$('Area').value].start,'focus')};
 $('Prev').onclick=()=>{pause();choose(curr-1,'focus')};
 $('Next').onclick=()=>{pause();choose(curr+1,'focus')};
 $('Fit').onclick=()=>{manual=false;$('Tip').hidden=true;fit(-1)};
 $('Locate').onclick=()=>{manual=false;fit(legs[curr].j)};
 $('Plus').onclick=()=>anchoredZoom(1.45);
 $('Minus').onclick=()=>anchoredZoom(1/1.45);
 const fingers=new Map();
 let tap=null,panFrame=0,lastPins=0;
 function local(e){const b=map.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
 map.onwheel=e=>{e.preventDefault();anchoredZoom(Math.exp(-e.deltaY*.002),...local(e))};
 map.onpointerdown=e=>{
  if(e.button>0)return;
  const p=local(e);fingers.set(e.pointerId,p);
  tap=fingers.size===1?{p,el:e.target.closest('[data-i],[data-area]')}:null;
  map.setPointerCapture(e.pointerId);
 };
 map.onpointermove=e=>{
  const prev=fingers.get(e.pointerId);if(!prev)return;
  const p=local(e);
  if(tap&&distance(tap.p,p)<5)return;
  fingers.set(e.pointerId,p);
  tap=null;manual=true;
  if(fingers.size===2){
   const other=[...fingers.values()].find(q=>q!==p);
   anchoredZoom(distance(p,other)/Math.max(1,distance(prev,other)),...other);
  }else{
   cx-=(p[0]-prev[0])/k;cy-=(p[1]-prev[1])/k;
   if(!panFrame)panFrame=requestAnimationFrame(now=>{panFrame=0;transform();if(now-lastPins>90){pins();lastPins=now}});
  }
 };
 map.onlostpointercapture=map.onpointercancel=e=>{fingers.delete(e.pointerId);tap=null};
 map.onpointerup=e=>{
  fingers.delete(e.pointerId);
  const el=tap?.el;tap=null;
  if(!el){$('Tip').hidden=true;pins();return}
  pause();
  const i=Number(el.dataset.i),j=legs[i]?.j??Number(el.dataset.area),n=Number(el.dataset.n);
  if(!Number.isInteger(i)){
   if(view==='area'&&legs[curr].j===j){$('Tip').hidden=true;return}
   if(legs[curr].j===j)fit(j);else choose(areas[j].start,'focus');
   return;
  }
  if(i>=0)choose(i,view==='world'?'focus':'stay');
  else if(view==='world'){
   if(legs[curr].j!==j)choose(areas[j].start,'focus');else fit(j);
  }
  info(i,j,n,Number(el.dataset.door)||0);
 };
 function show(){
  enter();root.hidden=false;pressed(tab,true);
  build();measure();fit(-1);update();
 }
 tab.onclick=()=>root.hidden?show():leave();
 root.addEventListener('close',()=>{if(panel.open)panel.close();pause();$('Tip').hidden=true;bridge=null});
 new ResizeObserver(()=>{
  if(root.hidden)return;
  if(view==='free'){measure();camera()}else fit(focusArea);
 }).observe(map);
 $('Player').innerHTML='<circle r="13" fill="#72baff" opacity=".26"/><circle r="8" fill="#a7dbff" stroke="#102537" stroke-width="2"/><path d="M-3 -4L5 0L-3 4Z" fill="#16334a"/>';
 const params=new URLSearchParams(location.search);
 if(params.get('story')==='1'){
  show();
  const a=areas.find(a=>a.id===params.get('area')),n=Number(params.get('fog'));
  const t=a?.steps.find(t=>t.fog.includes(n));
  if(t)focusDoor(t,n);
  else if(a){
   choose(a.start,'focus');
   if(fog.some(f=>f.j===legs[curr].j&&f.n===n))focusDoor(null,n,legs[curr].j);
  }
 }
};
