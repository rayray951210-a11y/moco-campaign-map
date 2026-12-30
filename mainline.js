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
 // Turns in the visibility graph have 0.42 map units of clearance.
 // Keep the display curve within 0.32 of the polyline. A quadratic
 // deviates from the two half-segments by at most |a - 2p + b| / 4.
 // Never shave a corner off a quest, turn-around or first entry.
 const curves=new WeakMap(),stops=new WeakMap();
 function routeGeometry(points){
  if(curves.has(points))return curves.get(points);
  const fixed=stops.get(points),parts=[];
  let start='M'+points[0],d='',sub=start;
  function append(cmd){d+=cmd;sub+=cmd}
  for(let i=1;i<points.length-1;i++){
   const p=points[i],q=points[i-1],r=points[i+1];
   const l=distance(p,q),m=distance(p,r);
   const x=(p[0]-q[0])/l,y=(p[1]-q[1])/l;
   const u=(r[0]-p[0])/m,v=(r[1]-p[1])/m;
   const dot=x*u+y*v;
   if(fixed.has(i)||dot<-.75){
    append('L'+p);
    // SVG paints a self-overlapping stroke only once. Separate passes
    // at reversals for compositing, keeping one continuous motion path.
    if(dot<0){parts.push(sub);sub='M'+p}
    continue;
   }
   const radius=Math.min(14,.49*l,.49*m,1.28/Math.hypot(x-u,y-v));
   append('L'+toward(p,q,radius/l)+'Q'+p+' '+toward(p,r,radius/m));
  }
  append('L'+points.at(-1));parts.push(sub);
  const value={path:start+d,parts};
  curves.set(points,value);return value;
 }
 function rounded(points){return routeGeometry(points).path}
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
   const segment=window.mainlineTransfers[a.id].steps[n];
   Object.assign(t,{line:segment.line,lineStops:segment.locks,hubs:segment.hubs});
   stops.set(t.line,new Set(t.lineStops));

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
 // Progress is independent of the route cursor, old exploration quests and map pins.
 const book=$('Book'),saveKey='moco-discovery-v1',types={stations:'站點',quests:'主線任務',helpful:'支線任務'};
 const groups=areas.map(a=>[a.steps.flatMap(s=>s.fog),Object.keys(a.optionalCost||{}).map(Number)]);
 const prices=areas.map(a=>Object.assign({},a.optionalCost,...a.steps.map(t=>t.cost)));
 const ids=groups.map(g=>g.flat());
 const limits=areas.map(a=>window.areaDiscovery[a.id]);
 function cleanProfile(p){
  if(!p||typeof p.name!=='string'||!p.zones||typeof p.zones!=='object')throw Error('Invalid profile');
  const zones={};
  areas.forEach((a,j)=>{
   const z=p.zones[a.id],v=zones[a.id]={};
   if(!Array.isArray(z?.opened))throw Error('Invalid area');
   if(Array.isArray(z.enabled))v.enabled=Array.from({length:limits[j].stations},(_,k)=>k).filter(k=>z.enabled.includes(k));
   v.opened=ids[j].filter(n=>z.opened.includes(n));
   for(const key in types)v[key]=Number.isInteger(z[key])?clamp(z[key],0,limits[j][key]):0;
  });
  return {name:p.name.trim().slice(0,24)||'我的進度',zones};
 }
 function fresh(name){
  return cleanProfile({name,zones:Object.fromEntries(areas.map(a=>[a.id,{opened:[]}]))});
 }
 function loadBook(raw){
  const data=JSON.parse(raw);
  if(!Array.isArray(data?.slots)||!data.slots.length)throw Error('Invalid slots');
  return {slots:data.slots.map(cleanProfile),active:Number.isInteger(data.active)?clamp(data.active,0,data.slots.length-1):0};
 }
 let db={slots:[fresh('我的進度')],active:0},bookArea=0,selected=null,volatile=false;
 try{const raw=localStorage.getItem(saveKey);if(raw)db=loadBook(raw)}catch{volatile=true}
 const account=()=>db.slots[db.active];
 const zone=j=>account().zones[areas[j].id];
 const opened=(j,n)=>zone(j).opened.includes(n);
 const pending=(j,ns)=>ns.filter(n=>!opened(j,n));
 const left=(j,ns)=>pending(j,ns).reduce((s,n)=>s+prices[j][n],0);
 const unspent=steps=>steps.reduce((s,t)=>s+left(t.j,t.fog),0);
 function score(j){
  let current=zone(j).opened.length,total=ids[j].length;
  for(const field in types){current+=zone(j)[field];total+=limits[j][field]}
  return {current,total,pct:Math.round(current*100/total)};
 }
 function save(){
  try{localStorage.setItem(saveKey,JSON.stringify(db));volatile=false}catch{volatile=true}
  refreshProgress();
 }
 function refreshProgress(){
  if(built){
   fog.forEach(({j,n},f)=>$('Fog').children[f].setAttribute('data-cleared',String(opened(j,n))));
   pins();sync();
   if(selected&&!$('Tip').hidden)updateActions();
  }
  if(book.open)renderBook();if(panel.open)renderGuide();
 }
 function mark(j,ns,state){
  const v=zone(j),set=new Set(v.opened);
  for(const n of ns)if(state)set.add(n);else set.delete(n);
  v.opened=ids[j].filter(n=>set.has(n));save();
 }
 function firstMissing(j,after){
  const list=ids[j],i=list.indexOf(after);
  return [...list.slice(i+1),...list.slice(0,i+1)].find(n=>!opened(j,n)&&n!==after);
 }
 function locateFog(j,n){
  if(n==null)return;
  pause();
  if(book.open)book.close();
  if(panel.open)panel.close();
  const t=areas[j].steps.find(s=>s.fog.includes(n));
  if(!t&&(legs[curr].j!==j||areas[j].id==='tunnels'&&legs[curr].n===3))choose(areas[j].start,'focus');
  focusDoor(t,n,j);
 }
 function updateActions(){
  const {j,n}=selected,ok=opened(j,n),next=firstMissing(j,n);
  $('Mark').textContent=ok?'✓ 已開':'標為已開';
  pressed($('Mark'),ok);
  $('Mark').title=ok?'取消已開標記':'記錄這片迷霧';
  $('Other').hidden=next==null;
  $('Other').textContent='下一片 '+(next??'')+' ›';
  showOrder(j,n);
  $('MarkState').textContent=volatile?'僅暫存':(db.slots.length>1?account().name+' · ':'')+zone(j).opened.length+'/'+ids[j].length;
 }
 $('Mark').onclick=()=>{
  if(!selected)return;
  const {j,n}=selected,on=!opened(j,n);
  mark(j,[n],on);
  const f=site(j,n);
  if(on&&hasCore(f)){focusSpot([f.x,f.y]);landAt(f)}
  else {preview=null;position()}
 };
 $('Other').onclick=()=>{if(selected)locateFog(selected.j,firstMissing(selected.j,selected.n))};
 function renderBook(){
  const j=bookArea,a=areas[j],z=zone(j),p=score(j),next=firstMissing(j);
  const active=document.activeElement?.dataset?.key;
  $('Profile').replaceChildren(...db.slots.map((s,i)=>new Option(s.name,i)));
  $('Profile').value=db.active;
  $('Region').replaceChildren(...areas.map((a,i)=>new Option(a.name,i)));
  $('Region').value=j;
  $('Percent').textContent=p.pct+'%';
  $('Meter').max=p.total;$('Meter').value=p.current;
  $('Count').textContent=p.current+' / '+p.total+' 項';
  $('Go').textContent=next==null?'已全開':'定位 '+next+' 號';
  $('Go').disabled=next==null;
  $('Remain').innerHTML='<span>主線 <b>⚡'+left(j,groups[j][0])+'</b></span><span>全開 <b>⚡'+left(j,ids[j])+'</b></span>';
  const all=ids.reduce((s,ns,i)=>s+left(i,ns),0);
  $('Totals').textContent='全戰役已開 '+areas.reduce((s,a,i)=>s+zone(i).opened.length,0)+' / '+fog.length+'　剩餘主線 ⚡'+unspent(legs)+'　全開 ⚡'+all;
  $('Checklist').innerHTML=groups[j].map((ns,g)=>{
   if(!ns.length)return '';
   const todo=pending(j,ns),list=$('Only').checked?todo:ns;
   const buttons=list.map(n=>'<button data-key="n'+n+'" data-fog="'+n+'" aria-pressed="'+opened(j,n)+'" aria-label="迷霧 '+n+'，體力 '+prices[j][n]+'"><b>'+n+'</b><small>'+(opened(j,n)?'✓':'⚡'+prices[j][n])+'</small></button>').join('');
   return '<section><div class="bookRow"><span>'+['主線','其他'][g]+'　'+(ns.length-todo.length)+' / '+ns.length+'</span><button data-key="g'+g+'" data-group="'+g+'">'+(todo.length?'全選':'取消全選')+'</button></div><div class="fogChecks">'+buttons+'</div></section>';
  }).join('');
  $('Counters').innerHTML=Object.entries(types).map(([f,title])=>{
   const cap=limits[j][f];if(!cap)return '';
   const btn=d=>'<button data-key="'+f+d+'" data-field="'+f+'" data-delta="'+d+'" aria-label="'+title+(d>0?'增加':'減少')+'" '+(z[f]+d<0||z[f]+d>cap?'disabled':'')+'>'+(d>0?'＋':'−')+'</button>';
   return '<div class="bookRow"><b>'+title+'</b>'+btn(-1)+'<span>'+z[f]+' / '+cap+'</span>'+btn(1)+'</div>';
  }).join('');
  $('SaveState').textContent=volatile?'僅暫存，請匯出備份。':'';
  if(active)book.querySelector('[data-key="'+active+'"]')?.focus({preventScroll:true});
 }
 $('Progress').onclick=()=>{
  if(book.open){closeDock();return}
  pause();bookArea=selected&&!$('Tip').hidden?selected.j:legs[curr].j;
  closeDock();renderBook();book.show();book.scrollTop=0;
 };
 $('BookClose').onclick=()=>book.close();
 book.onkeydown=e=>{if(e.key==='Escape')e.stopPropagation()};
 $('Go').onclick=()=>locateFog(bookArea,firstMissing(bookArea));
 $('Only').onchange=renderBook;
 $('Region').onchange=()=>{bookArea=+$('Region').value;renderBook()};
 $('Checklist').onclick=e=>{
  const btn=e.target.closest('button');if(!btn)return;
  const j=bookArea,n=Number(btn.dataset.fog);
  if(n){mark(j,[n],!opened(j,n));return}
  const ns=groups[j][+btn.dataset.group],on=!!pending(j,ns).length;
  if(confirm(areas[j].name+' · '+['主線','其他'][btn.dataset.group]+'，'+(on?'整組標為已開？':'取消這組所有勾選？')))mark(j,ns,on);
 };
 $('Counters').onclick=e=>{
  const {field,delta}=e.target.dataset;if(!field)return;
  const z=zone(bookArea);z[field]=clamp(z[field]+Number(delta),0,limits[bookArea][field]);if(field==='stations')delete z.enabled;save();if(field==='stations')refreshPaths();
 };
 function nameSlot(initial,skip=-1){
  const name=prompt('存檔名稱',initial)?.trim().slice(0,24);
  if(!name)return;
  if(db.slots.some((a,i)=>i!==skip&&a.name===name))return alert('已有同名存檔，請換個名稱。');
  return name;
 }
 $('Profile').onchange=()=>{db.active=+$('Profile').value;save();refreshPaths()};
 $('AddProfile').onclick=()=>{
  const name=nameSlot('存檔 '+(db.slots.length+1));if(!name)return;
  db.active=db.slots.push(fresh(name))-1;save();refreshPaths();
 };
 $('Rename').onclick=()=>{const name=nameSlot(account().name,db.active);if(name){account().name=name;save()}};
 $('Delete').onclick=()=>{
  if(!confirm('刪除「'+account().name+'」的全部探索進度？此操作無法復原。'))return;
  db.slots.splice(db.active,1);if(!db.slots.length)db.slots.push(fresh('我的進度'));
  db.active=0;save();refreshPaths();
 };
 $('Backup').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({format:saveKey,profile:account()})],{type:'application/json'}));
  a.download='mo.co-'+account().name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 };
 $('Restore').onclick=()=>$('File').click();
 $('File').onchange=async()=>{
  const file=$('File').files[0];$('File').value='';if(!file)return;
  try{
   if(file.size>100000)throw Error();
   const obj=JSON.parse(await file.text());if(obj.format!==saveKey)throw Error();
   const slot=cleanProfile(obj.profile),name=nameSlot(slot.name.slice(0,20)+' 副本');if(!name)return;
   slot.name=name;db.active=db.slots.push(slot)-1;save();refreshPaths();
  }catch{alert('無法讀取，請選擇戰役進度匯出的 JSON 檔。')}
 };
 window.addEventListener('storage',e=>{
  if(e.key===saveKey&&e.newValue){try{db=loadBook(e.newValue);refreshProgress();refreshPaths()}catch{}}
 });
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
    fog.push({i,j,n,x,y,shape,inside:boundary(shape),box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]});
    clouds+='<path d="'+shape+'" data-i="'+i+'" data-n="'+n+'" data-area="'+j+'"/>';
   }
  }
  for(const [a,b] of window.campaign.links.slice(1))land+='<path class="mlLink" d="M'+a+'L'+b+'"/>';
  $('Land').innerHTML=land;$('Fog').innerHTML=clouds;
  built=true;replan();roads();
 }
 // A jump starts a new SVG subpath. No connector, time or distance is added.
 const transfers=window.mainlineTransfers;
 function available(t,o){
  const custom=zone(t.j).enabled;
  if(custom)return custom.includes(o.station);
  const rule=transfers[areas[t.j].id].unlock[o.station];
  if(!rule||(!t.n&&!o.k))return false;
  const [step,count=0]=Array.isArray(rule)?rule:[rule];
  return t.n+1>step||t.n+1===step&&o.k>=count;
 }
 function replan(){
  for(const t of legs){
   const data=transfers[areas[t.j].id],choices=new Map();
   for(const o of data.steps[t.n].options){
    if(available(t,o)&&o.gain>(choices.get(o.k)?.gain||0))choices.set(o.k,o);
   }
   t.jumps=[];t.plan=t.line;
   if(!choices.size)continue;
   const locks=[0,...t.lineStops||[],t.line.length-1],chunks=[];
   let pts=[t.line[0]],fixed=new Set();
   function finish(){
    if(pts.length>1){chunks.push(pts);stops.set(pts,fixed)}
    pts=[];fixed=new Set();
   }
   for(let k=0;k<locks.length-1;k++){
    const o=choices.get(k);
    if(o){
     finish();
     pts.push(...o.path);
     t.jumps.push({...o,name:data.names[o.station]});
    }else pts.push(...t.line.slice(locks[k]+1,locks[k+1]+1));
    fixed.add(pts.length-1);
   }
   finish();
   if(!chunks.length)continue;
   t.plan=chunks.flat();
   const runs=chunks.map(routeGeometry);
   curves.set(t.plan,{path:runs.map(r=>r.path).join(''),parts:runs.flatMap(r=>r.parts)});
  }
 }
 function line(t){return fast?t.plan:t.line}
 function jumps(t){return fast?t.jumps:[]}
 function refreshPaths(){
  replan();
  if(built){pause();roads();progress=0;bridge=null;preview=null;update()}
  if(panel.open)renderGuide();
 }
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
 function focusSpot(p){
  measure();view='free';manual=true;
  k=Math.min(Math.max(5,k),Math.max(12,base*22));
  [cx,cy]=p;cy-=Math.min(24,h*.08)/k;camera();
 }
 function focusDoor(t,n,j=t?.j??legs[curr].j){
  if(t)choose(t.i,'focus');
  info(t?.i??-1,j,n);
  const f=site(j,n);
  focusSpot(opened(j,n)&&hasCore(f)?[f.x,f.y]:markers(areas[j],n)[0]||[f.x,f.y]);
  if(opened(j,n)&&hasCore(f))landAt(f);
 }
 const panel=$('Panel');
 let page=0,preview=null,swipeTimer;
 const site=(j,n)=>fog.find(f=>f.j===j&&f.n===n);
 const hasCore=f=>!!f&&f.inside(f.x,f.y);
 function closeDock(){
  clearTimeout(swipeTimer);
  if(panel.open)panel.close();
  if(book.open)book.close();
  $('Tip').hidden=true;selected=null;
 }
 root.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&(panel.open||book.open||!$('Tip').hidden)){e.stopPropagation();closeDock()}
 },true);
 panel.onkeydown=e=>{if(e.key==='Escape')e.stopPropagation()};
 $('Close').onclick=closeDock;
 let guideArea=0,extras=false;
 const chip=(j,n)=>{
  const done=opened(j,n),price=prices[j][n],where=approach(areas[j],n);
  return '<button class="gateChip'+(done?' done':'')+'" data-door="'+n+'" data-zone="'+j+'" title="'+where+'" aria-label="定位迷霧 '+n+'，體力 '+price+(done?'，已開':'')+'"><b>'+n+'</b><small>'+(done?'✓':'⚡'+price)+'</small></button>';
 };
 function sequence(t){
  const items=[];
  for(let i=0;i<=t.fog.length;i++){
   const counts=new Map();
   for(const o of jumps(t))if(o.after===i)counts.set(o.name,(counts.get(o.name)||0)+1);
   for(const [name,count] of counts)items.push('<span class="travelChip" title="傳送至'+name+'">↯ '+name+(count>1?' ×'+count:'')+'</span>');
   if(i<t.fog.length)items.push(chip(t.j,t.fog[i]));
  }
  return items.join('<i aria-hidden="true">›</i>');
 }
 function renderGuide(){
  const j=guideArea,a=areas[j],z=zone(j),data=transfers[a.id].names.length?transfers[a.id]:null;
  if(!groups[j][1].length)extras=false;
  const ns=groups[j][+extras],next=pending(j,ns)[0];
  $('RegionPick').value=j;
  pressed($('Main'),!extras);pressed($('Extra'),extras);
  $('Extra').hidden=!groups[j][1].length;
  $('Budget').textContent='⚡'+left(j,ns);
  $('GoNext').disabled=next==null;
  $('GoNext').textContent=next==null?'✓ 全開':'下一片 '+next+' ›';
  $('GoNext').onclick=()=>{panel.close();locateFog(j,next)};
  const deck=$('Steps');
  deck.className=extras?'extraDeck':'';
  deck.innerHTML=extras?'<div class="flow extra">'+ns.map(n=>chip(j,n)).join('')+'</div>':
   a.steps.map(t=>{
    const order=sequence(t),cost=left(j,t.fog);
    return '<section class="mlQuest"><button class="mlScene" data-leg="'+t.i+'" aria-label="查看路線 '+label(t)+'">'+art(t)+
     '<span class="mlOrdinal">'+String(t.n+1).padStart(2,'0')+'</span><span class="mlTarget">⌖</span></button>'+
     '<div class="mlCaption"><button class="mlQuestName" data-leg="'+t.i+'">'+label(t)+'</button>'+
     (t.fog.length?'<b class="mlPrice">'+(cost?'⚡'+cost:'✓')+'</b>':'')+'</div>'+
     (order?'<div class="flow">'+order+'</div>':'')+
     '<button data-leg="'+t.i+'" class="mlOpenRoute">查看路線　→</button></section>';
   }).join('');
  $('Pages').innerHTML=a.steps.map((s,i)=>'<button data-page="'+i+'" aria-label="第 '+(i+1)+' 張"></button>').join('');
  $('Pages').parentElement.hidden=extras;
  setPage(page);
  $('StationBox').hidden=!data;
  $('Mode').textContent=!fast?'步行':z.enabled?'手動 '+z.enabled.length+'/'+data.names.length:'自動';
  $('Stations').innerHTML=data?'<button data-mode="walk" aria-pressed="'+!fast+'">步行</button><button data-mode="auto" aria-pressed="'+(fast&&!z.enabled)+'">自動</button>'+
   data.names.map((name,k)=>'<button data-mode="'+k+'" aria-pressed="'+(fast&&!!z.enabled?.includes(k))+'">'+name+'</button>').join('')+'<div class="mlNote">自動依主線推估。手動時只用選取的站。</div>':'';
  $('Advice').textContent=window.mainlineGuide[a.id].tip;
  $('Hints').innerHTML=a.steps.filter(t=>t.hint).map(t=>'<p>'+(t.n+1)+' · '+t.hint+'</p>').join('');
 }
 $('RegionPick').replaceChildren(...areas.map((a,j)=>new Option(a.name,j)));
 $('RegionPick').onchange=()=>{guideArea=+$('RegionPick').value;page=0;renderGuide();panel.scrollTop=0};
 $('Main').onclick=()=>{extras=false;renderGuide();panel.scrollTop=0};
 $('Extra').onclick=()=>{extras=true;renderGuide();panel.scrollTop=0};
 function openGuide(j,n,other=false){
  pause();closeDock();guideArea=j;page=n;extras=other;
  $('StationBox').open=$('Tips').open=false;
  panel.show();panel.scrollTop=0;renderGuide();
 }
 $('Guide').onclick=()=>{
  if(panel.open){closeDock();return}
  const t=legs[curr];openGuide(t.j,t.n,selected&&!$('Tip').hidden&&selected.j===t.j&&site(selected.j,selected.n).i<0);
 };
 $('Stations').onclick=e=>{
  const mode=e.target.closest('[data-mode]')?.dataset.mode;
  if(!mode)return;
  const z=zone(guideArea);
  fast=mode!=='walk';
  if(mode==='auto')delete z.enabled;
  else if(fast){
   const ids=new Set(z.enabled);
   if(ids.has(+mode))ids.delete(+mode);else ids.add(+mode);
   z.enabled=[...ids];z.stations=ids.size;
  }
  persist();save();refreshPaths();
 };
 function navigate(e){
  const btn=e.target.closest('button');if(!btn)return;
  if(panel.open)panel.close();
  if(btn.dataset.door)locateFog(+btn.dataset.zone,+btn.dataset.door);
  else if(btn.dataset.leg) {pause();choose(+btn.dataset.leg,'focus')}
 }
 $('Steps').onclick=$('Order').onclick=$('Flow').onclick=navigate;
 // Draw a small self-contained map for each card, using the same terrain and path.
 function art(t,f){
  const j=f?.j??t.j,a=areas[j];
  const nodes=f?[[f.box[0],f.box[1]],[f.box[2],f.box[3]]]:line(t);
  const xs=nodes.map(p=>p[0]),ys=nodes.map(p=>p[1]);
  const x=Math.min(...xs),y=Math.min(...ys),X=Math.max(...xs),Y=Math.max(...ys);
  const W=Math.max(X-x+22,(Y-y+18)*1.85,68),H=W/1.85,u=W/340;
  const shapes=fog.filter(v=>v.j===j&&(f?v===f:v.i===t.i));
  const outline=shapes.map(v=>'<path d="'+v.shape+'" fill="'+(opened(j,v.n)?'#189786':'#9564ea')+'" fill-rule="evenodd" stroke="#e4c4ff"/>').join('');
  const gates=shapes.flatMap(v=>markers(a,v.n)).map(([x,y,d])=>'<rect x="-8" y="-3" width="16" height="6" rx="1" transform="translate('+x+' '+y+') scale('+u+') rotate('+('NS'.includes(d)?0:90)+')" fill="#ffe660" stroke="#36203d" stroke-width="1.6"/>').join('');
  const path=t?rounded(line(t)):'';
  const red=path?'<g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'" stroke="#fff0f1" stroke-width="5"/><path d="'+path+'" stroke="#f93854" stroke-width="3"/></g>':'';
  const marks=shapes.filter(hasCore).map(v=>'<g transform="translate('+v.x+' '+v.y+') scale('+(f?2.2*u:u)+')"><path d="M0 -10L7 -2 0 11 -7 -2Z" fill="#1eeaff" stroke="#362063" stroke-width="1.8"/><path d="M0 -9L0 8 -6 -2Z" fill="#fff"/><path d="M-6 -2L0 -9 6 -2Z" fill="#a4ffff"/></g>').join('');
  const ports=t?jumps(t).map(o=>'<circle cx="'+o.path[0][0]+'" cy="'+o.path[0][1]+'" r="'+u*5+'" stroke="#abffff" stroke-width="2" fill="#1194af"/>').join(''):'';
  return '<svg class="mlMini" aria-hidden="true" viewBox="'+[(X+x-W)/2,(Y+y-H)/2,W,H].join(' ')+'"><path d="'+a.r.display+'" fill="#426893" stroke="#759bc1" fill-rule="evenodd"/>'+outline+red+ports+gates+marks+'</svg>';
 }
 const rail=$('Steps');
 function setPage(index,behavior='instant',fromScroll=false){
  page=clamp(index,0,areas[guideArea].steps.length-1);
  if(extras)return;
  $('BackCard').disabled=!page;
  $('ForwardCard').disabled=page===areas[guideArea].steps.length-1;
  Array.from($('Pages').children).forEach((b,i)=>pressed(b,i===page));
  const card=rail.children[page];
  if(!fromScroll&&card&&rail.clientWidth)rail.scrollTo({left:card.offsetLeft-(rail.clientWidth-card.offsetWidth)/2,behavior});
 }
 function movePage(i){setPage(i,matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth')}
 $('BackCard').onclick=()=>movePage(page-1);
 $('ForwardCard').onclick=()=>movePage(page+1);
 $('Pages').onclick=e=>{if(e.target.dataset.page!=null)movePage(+e.target.dataset.page)};
 rail.onkeydown=e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();movePage(page+(e.key==='ArrowLeft'?-1:1))}
 };
 rail.onscroll=()=>{
  clearTimeout(swipeTimer);
  swipeTimer=setTimeout(()=>{
   if(!panel.open||extras)return;
   const mid=rail.scrollLeft+rail.clientWidth/2;
   const index=Array.from(rail.children).findIndex(c=>Math.abs(c.offsetLeft+c.offsetWidth/2-mid)<=c.offsetWidth/2);
   if(index>=0)setPage(index,'instant',true);
  },100);
 };
 new ResizeObserver(()=>{if(panel.open&&!extras)setPage(page)}).observe(rail);

 function pathTag(kind,t,path){
  return '<path class="'+kind+(t.estimate?' guess':'')+'" d="'+path+'"/>';
 }
 function passes(t){
  return routeGeometry(line(t)).parts.map(d=>pathTag('pass',t,d)).join('');
 }
 function stroke(t){
  const d=rounded(line(t));
  return pathTag('shadow',t,d)+pathTag('line',t,d)+passes(t);
 }
 let baseLegs=[],highlighted=-1;
 function roads(){
  // One casing under all routes so subsequent passes never erase ink.
  const edges=legs.map(t=>pathTag('edge',t,rounded(line(t)))).join('');
  const paths=legs.map(t=>'<g>'+passes(t)+'</g>').join('');
  const targets=legs.map(t=>'<path data-i="'+t.i+'" class="target" d="'+rounded(line(t))+'"/>').join('');
  $('Roads').innerHTML='<g class="edges">'+edges+'</g><g>'+paths+'</g>'+targets;
  baseLegs=$('Roads').children[1].children;
  highlighted=-1;
 }
 function sync(){
  const t=legs[curr],a=areas[t.j],transfer=jumps(t);
  const flow=sequence(t);if($('Flow').markup!==flow){$('Flow').innerHTML=flow;$('Flow').markup=flow;$('Flow').hidden=!flow}
  $('Area').value=t.j;$('Step').value=curr;
  $('Prev').disabled=curr===0;$('Next').disabled=curr===legs.length-1;
  $('Cost').textContent=t.fog.length?(left(t.j,t.fog)?'⚡'+left(t.j,t.fog):'✓'):'';
  $('Cost').title='本段 '+energy([t]);
  $('Sum').textContent=(view==='world'?'全程':'本區')+'剩 ⚡'+unspent(view==='world'?legs:a.steps);
  $('Progress').title=account().name+' · '+a.name+'已開 '+zone(t.j).opened.length+'/'+ids[t.j].length;
  $('Progress').textContent=volatile?'暫存':'進度';
  $('Sum').title='只計建議路線首次開霧，不扣任務贈送與自然回復';
  $('Travel').textContent=fast?'↯ 傳送':'步行';
  $('Travel').title=transfer.length?'傳送至'+transfer.map(o=>o.name).join('、')+'，點此改步行':'切換已開站傳送或全程步行';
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
   e.setAttribute('data-cleared',String(opened(j,n)));
   e.setAttribute('class',i<0?'optional':i===curr?'current':i<curr?'past':'');
  });
  // Do not count the active route as an extra traversal.
  if(highlighted>=0)baseLegs[highlighted].style.display='';
  baseLegs[curr].style.display='none';highlighted=curr;
  $('Active').innerHTML=stroke(t);

  track=$('Active').querySelector('.line');len=track.getTotalLength();
  sync();pins();position();persist();
 }
 // A fog card owns its actions. No map-space text overlay.
 function showOrder(j,n){
  const f=site(j,n),t=legs[f.i];
  const ns=t?t.fog:groups[j][1];
  $('Order').innerHTML=t?sequence(t):ns.map(id=>chip(j,id)).join('');
  $('Order').querySelector('[data-door="'+n+'"]')?.setAttribute('aria-current','step');
  $('Artwork').innerHTML=art(t,f);
  $('Kind').textContent=(t?'主線 · '+(t.n+1):'其他')+(opened(j,n)?'　✓ 已開':'');
 }
 function landAt(f){
  // Each locked stop is emitted as an L command. Seek to it even when a jump follows.
  const tag='L'+[f.x,f.y];
  const d=track.getAttribute('d')||'';
  const pos=d.search(new RegExp(tag+'(?=[LMQ]|$)'));
  if(f.i===curr&&pos>=0&&len){
   const part=document.createElementNS('http://www.w3.org/2000/svg','path');
   part.setAttribute('d',d.slice(0,pos+tag.length));
   progress=clamp(part.getTotalLength()/len,0,1);
  }
  preview=[f.x,f.y];position();
 }
 function info(i,j,n,m=0){
  const a=areas[j],t=legs[i];
  if(!n){if(t)openGuide(j,t.n);return}
  closeDock();
  const f=site(j,n),door=markers(a,n)[m]||markers(a,n)[0];
  selected={j,n};$('Tip').hidden=false;$('Tip').scrollTop=0;
  $('District').textContent=a.name;
  $('Name').textContent='迷霧 '+n;
  $('Price').textContent='⚡'+(prices[j][n]??'？');
  $('Detail').textContent=t?label(t):(a.id==='cave'&&n===20||a.id==='edge'&&n===22)?'是否必開待確認':'其他迷霧';
  $('DoorSpot').textContent=approach(a,n,m).replace(/（.*$/,'');
  $('DoorSpot').disabled=!door;
  $('DoorSpot').onclick=()=>{if(door)focusSpot(door)};
  $('CoreSpot').disabled=!hasCore(f);
  $('CoreSpot').textContent=hasCore(f)?'推估樞紐':'樞紐待確認';
  $('CoreSpot').onclick=()=>{if(hasCore(f))focusSpot([f.x,f.y])};
  $('AllCards').onclick=()=>openGuide(j,t?.n||0,!t);
  updateActions();pins();
 }
 $('Dismiss').onclick=()=>{closeDock();pins()};
 function pin(p,markup){
  return '<g transform="translate('+p+') scale('+(1/k)+')">'+markup+'</g>';
 }
 function pins(){
  const t=legs[curr],start=line(t)[0],end=line(t).at(-1);
  let markup='';
  if(track&&len*k>60){
   const arrows=[];
   for(let d=48/k;d<len-20/k;d+=88/k){
    const p=track.getPointAtLength(d),q=track.getPointAtLength(d+1);
    if(arrows.some(a=>Math.hypot(a.x-p.x,a.y-p.y)*k<17))continue;
    arrows.push(p);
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
   const used=[start,end,...jumps(t).map(o=>o.path[0]),...doors.map(g=>g.pos)];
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
    if(hasCore(f)&&inView([x,y])&&(on||selected?.j===j&&selected.n===n&&!$('Tip').hidden)){
     used.push([x,y]);
     markup+=pin([x,y],'<g data-area="'+j+'" data-i="'+i+'" data-n="'+n+'"><title>推估樞紐 '+n+'</title><path d="M0 -10L7 -2 0 10 -7 -2Z" fill="#6bf7ff" stroke="#282059" stroke-width="2.3"/><path d="M0 -8L0 6 -5 -2Z" fill="white"/></g>');
    }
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
    const done=opened(j,n);
    markup+=pin(pos,'<g data-i="'+i+'" data-area="'+j+'" data-n="'+n+'"><circle r="12" fill="transparent"/><circle r="'+rad+'" fill="'+(done?'#135846':on?'#f2defe':'#4e3674')+'" stroke="'+(done?'#7df3c1':on?'#fff':'#d5bbff')+'" stroke-width="1.3"/><text y="4" font-size="'+(on?13:11)+'" fill="'+(done?'#dcfff2':on?'#38194e':'#f4eaff')+'">'+n+'</text>'+(done?'<path d="M4 -9l2.5 2.5L11 -12" fill="none" stroke="#84ffcf" stroke-width="2.5"/>':'')+'</g>');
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
  for(const o of jumps(t))markup+=pin(o.path[0],'<g pointer-events="none"><circle r="10" fill="#113355" stroke="#66f6f3" stroke-width="2"/><path d="M3 -6L-4 1H2L-3 7" fill="none" stroke="#80fffc" stroke-width="2.3"/></g>');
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
  const p=preview&&!frame?{x:preview[0],y:preview[1]}:path.getPointAtLength(along),q=path.getPointAtLength(along+1),r=path.getPointAtLength(Math.max(0,along-1));
  if(frame&&!manual&&view==='free'&&(Math.abs(p.x-cx)*k>w*.42||Math.abs(p.y-cy)*k>h*.35)){
   cx=p.x;cy=p.y;transform();pins();
  }
  $('Player').setAttribute('transform','translate('+p.x+' '+p.y+') scale('+(1/k)+') rotate('+(Math.atan2(q.y-r.y,q.x-r.x)*180/Math.PI)+')');
  $('Seek').value=Math.round(1000*progress);
  const seconds=len/(2*travelSpeed());
  $('Time').textContent=clockText(progress*seconds)+' / '+clockText(seconds);
 }
 function pause(){
  cancelAnimationFrame(frame);frame=0;$('Play').textContent='▶';$('Play').setAttribute('aria-label','播放');
 }
 function choose(i,mode='keep'){
  closeDock();preview=null;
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
    bridge.setAttribute('d','M'+line(t).at(-1)+'L'+next.line[0]);
    bridge.lengthOnMap=bridge.getTotalLength();bridge.covered=0;
   }else{
    choose(curr+1);
    
   }
  }else progress=Math.min(1,progress+step/Math.max(.1,len));
  position();frame=requestAnimationFrame(tick);
 }
 $('Play').onclick=()=>{
  if(frame){pause();return}
  if(curr===legs.length-1&&progress===1)choose(0);
  preview=null;closeDock();manual=false;last=performance.now();
  $('Play').textContent='Ⅱ';$('Play').setAttribute('aria-label','暫停');frame=requestAnimationFrame(tick);
 };
 $('Seek').oninput=()=>{pause();preview=null;bridge=null;hold=0;progress=+$('Seek').value/1000;position()};
 $('Rate').onclick=()=>{rate=playRates[(playRates.indexOf(rate)+1)%playRates.length];sync();persist()};
 $('Travel').onclick=()=>{pause();fast=!fast;roads();choose(curr)};
 $('Step').onchange=()=>{pause();choose(+$('Step').value,'focus')};
 $('Area').onchange=()=>{pause();choose(areas[+$('Area').value].start,'focus')};
 $('Prev').onclick=()=>{pause();choose(curr-1,'focus')};
 $('Next').onclick=()=>{pause();choose(curr+1,'focus')};
 $('Fit').onclick=()=>{manual=false;$('Tip').hidden=true;fit(view==='world'?legs[curr].j:-1)};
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
  if(!el){closeDock();pins();return}
  pause();
  const i=Number(el.dataset.i),j=legs[i]?.j??Number(el.dataset.area),n=Number(el.dataset.n);
  if(!Number.isInteger(i)){
   if(view==='area'&&legs[curr].j===j){closeDock();pins();return}
   if(legs[curr].j===j)fit(j);else choose(areas[j].start,'focus');
   return;
  }
  if(i>=0)choose(i,view==='world'?'focus':'stay');
  else if(view!=='world'&&legs[curr].j!==j)choose(areas[j].start,'stay');
  else if(view==='world'){
   if(legs[curr].j!==j)choose(areas[j].start,'focus');else fit(j);
  }
  info(i,j,n,Number(el.dataset.door)||0);
  if(n){
   const f=site(j,n),door=markers(areas[j],n)[Number(el.dataset.door)||0];
   measure();
   if(el.dataset.door!=null&&door)focusSpot(door);
   else if(f){cx=f.x;cy=f.y;view='free';manual=true;camera();if(opened(j,n)&&hasCore(f))landAt(f)}
  }
 };
 function show(){
  enter();root.hidden=false;pressed(tab,true);
  build();measure();fit(legs[curr].j);update();
 }
 tab.onclick=()=>root.hidden?show():leave();
 root.addEventListener('close',()=>{if(panel.open)panel.close();if(book.open)book.close();pause();$('Tip').hidden=true;bridge=null});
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
