// Display numbers are per area. Do not renumber original coordinates, keys or saves.
window.campaignOrder=Object.fromEntries(window.mainlineRoutes.map(a=>[a.id,
 a.displayOrder||[...a.steps.flatMap(t=>t.fog),...Object.keys(a.optionalCost||{}).map(Number)]
]));
window.campaignNumber=(id,key)=>window.campaignOrder[id]?.indexOf(Number(key))+1||key;
// Shared inline vector artwork, including the station flag and the freestanding portal.
window.campaignArt=(()=>{
 const portal='<g transform="rotate(12)"><path class="portal-body" d="M-7 -11H8L7 9H-7Z" fill="#32569b" stroke="#151c42" stroke-width="2"/><path d="M-6 -9H6V-7H-6Z" fill="#83cafa"/><path d="M-5 -8H5V4H-5Z" fill="#ffea62"/><path d="M-3 -6H3V2H-3Z" fill="#fc419f"/><path d="M-2 -5H2L-2 1Z" fill="#ff8bc6"/><path d="M-4 8L0 4L4 8Z" fill="#73f9ff"/></g>';
 const flag='<path d="M-9 9L-6 -10L5 -7L4 -4L11 -1L8 5L-4 2L-5 10Z" fill="#fff" stroke="#49205c" stroke-width="4" stroke-linejoin="round"/><path d="M-9 9L-6 -10L5 -7L4 -4L11 -1L8 5L-4 2L-5 10Z" fill="#fff" stroke="#c36aeb" stroke-width="1.7"/><path d="M-3 -6L2 -5L1 -2L-4 -3Z" fill="#8d38b1"/>';
 const core='<path d="M-9 6L0 2L9 6V10L0 13L-9 10Z" fill="#54379b" stroke="#191631" stroke-width="2"/><path d="M-7 6L0 4L7 6L0 9Z" fill="#ff86f7"/><path d="M0 -12L8 -3L5 4L0 8L-6 3L-8 -4Z" fill="#4fd8ff" stroke="#261548" stroke-width="2"/><path d="M0 -10L-2 -2L-6 -4Z M-2 -2L0 6L-6 -4Z" fill="#fff"/><path fill="#5369c6" d="M-2 -2L6 -3L0 6Z"/><path fill="#9cffff" d="M0 -10L6 -3L-2 -2Z"/>';
 const arrival='<circle r="12" fill="#14294d" stroke="#85ffff" stroke-width="2"/><path d="M-8 -4L0 0L8 -4V2L0 8L-8 2Z" fill="#64ffec" stroke="#e7ffff" stroke-width="1.4"/>';
 const station=portal+'<g transform="translate(-8 -6) scale(.68)">'+flag+'</g>';
 const svg=icon=>'<svg viewBox="-17 -16 32 32" width="26" height="26" aria-hidden="true">'+icon+'</svg>';
 return {portal,station,flag,core,arrival,svg};
})();
window.independentPortal=(id,index)=>window.mainlineTransfers[id]?.portals?.find(v=>v.port===index);
// Native campaign geometry and movement speeds are shared with patrol.
window.setupMainline=function(enter,leave,shared){
 'use strict';
 const {native,displayPath,travelSpeed,playRates,clockText}=shared;
 const $=k=>document.getElementById('ml'+k);
 const root=document.getElementById('mainline'),tab=document.getElementById('mainlineTab');
 const map=$('Map'),areas=window.mainlineRoutes,legs=[],fog=[],key='moco-mainline-v1';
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
 // Widen each bend until terrain or an unopened fog blocks it.
 // Locked interaction points and sharp reversals remain exact.
 const owner=new WeakMap();
 // Only the just-entered fog can contain the current vertex.
 // Earlier corridors still check this fog until reaching its yellow gate.
 function atUnlockedFog(f,t,p){
  return f.i===t.i&&f.inside(...p)&&f.raw(...p);
 }
 function radiusFor(points,p,x,y,u,v,l,m){
  let r=Math.min(18,.495*l,.495*m);
  const safe=Math.min(r,1.28/Math.hypot(x-u,y-v));
  const t=owner.get(points);
  if(!t||r<=safe)return safe;
  const a=areas[t.j],ok=a.clear??=clearance(a.r);
  const nearby=t.patrol?[]:fog.filter(f=>{
   if(f.j!==t.j||f.i>=0&&f.i<t.i||atUnlockedFog(f,t,p)||a.id==='tunnels'&&f.n===23&&t.n!==3)return false;
   const [L,T,R,B]=f.box;
   return p[0]+r>=L&&p[0]-r<=R&&p[1]+r>=T&&p[1]-r<=B;
  });
  for(;r>safe;r*=.84){
   let clear=true;
   const steps=Math.ceil(18*r);
   for(let n=0;n<=steps;n++){
    const b=n/steps,c=(1-b)**2*r,d=b*b*r;
    const X=p[0]-c*x+d*u,Y=p[1]-c*y+d*v;
    if([-.12,.12].some(dx=>[-.12,.12].some(dy=>!ok(X+dx,Y+dy)||nearby.some(f=>f.inside(X+dx,Y+dy)||f.raw(X+dx,Y+dy))))){clear=false;break}
   }
   if(clear)return r;
  }
  return safe;
 }
 // A required stop cannot be cut across. Join two quadratic pairs with
 // a shared tangent through it, retaining the L marker used by landAt.
 function throughStop(points,p,x,y,u,v,l,m){
  const t=owner.get(points),norm=Math.hypot(x+u,y+v);
  if(!t||norm<.09||norm>1.9998)return '';
  const a=areas[t.j],ok=a.clear??=clearance(a.r);
  const tx=(x+u)/norm,ty=(y+v)/norm;
  // Curve through a door only if both halves stay on their own side.
  const gate=t.patrol?null:t.fog.map(n=>[n,window.fogDoors[a.id]?.[n]?.[0]])
    .find(([,g])=>g&&distance(g,p)<2.5);
  const normal=gate&&({N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]})[gate[1][2]];
  const nearby=t.patrol?[]:fog.filter(f=>{
   if(f.j!==t.j||f.i>=0&&f.i<t.i||atUnlockedFog(f,t,p)||a.id==='tunnels'&&f.n===23&&t.n!==3)return false;
   const [L,T,R,B]=f.box;
   return p[0]+13>=L&&p[0]-13<=R&&p[1]+13>=T&&p[1]-13<=B;
  });
  function safe([X,Y],outward){
   if(normal){
    const side=(X-p[0])*normal[0]+(Y-p[1])*normal[1];
    if((outward?side:-side)<-1e-6)return false;
   }
   for(const dx of [-.12,.12])for(const dy of [-.12,.12]){
    if(!ok(X+dx,Y+dy)||nearby.some(f=>f.n!==gate?.[0]&&(f.inside(X+dx,Y+dy)||f.raw(X+dx,Y+dy))))return false;
   }
   return true;
  }
  for(let r=Math.min(t.patrol?6:13,.49*l,.49*m);r>=.36;r*=.8){
   const at=(dx,dy,s)=>[p[0]+dx*r*s,p[1]+dy*r*s];
   const start=at(x,y,-1),end=at(u,v,1);
   const controls=[at(x,y,-.55),at(tx,ty,-.42),at(tx,ty,.42),at(u,v,.55)];
   const ends=[toward(controls[0],controls[1],.5),p,toward(controls[2],controls[3],.5),end];
   let from=start,d='L'+start,clear=true;
   for(let i=0;i<4&&clear;i++){
    const ctrl=controls[i],to=ends[i],count=Math.ceil(14*r);
    for(let k=0;k<=count;k++){
     const s=k/count;
     if(!safe(toward(toward(from,ctrl,s),toward(ctrl,to,s),s),i<2)){clear=false;break}
    }
    d+='Q'+ctrl+' '+to+(i===1?'L'+p:'');
    from=to;
   }
   if(clear)return d;
  }
  return '';
 }
 const curves=new WeakMap(),stops=new WeakMap();
 function routeGeometry(points){
  if(curves.has(points))return curves.get(points);
  const fixed=stops.get(points),parts=[];
  let start='M'+points[0],d='',sub=start;
  function append(cmd){d+=cmd;sub+=cmd}
  for(let i=1;i<points.length-1;i++){
   const p=points[i],q=points[i-1],r=points[i+1];
   const l=distance(p,q),m=distance(p,r);
   if(!l||!m){append('L'+p);continue}
   const x=(p[0]-q[0])/l,y=(p[1]-q[1])/l;
   const u=(r[0]-p[0])/m,v=(r[1]-p[1])/m;
   const dot=x*u+y*v;
   if(fixed.has(i)||dot<-.75){
    const arc=throughStop(points,p,x,y,u,v,l,m);
    if(arc){append(arc);continue}
    append('L'+p);
    // SVG paints a self-overlapping stroke only once. Separate passes
    // at reversals for compositing, keeping one continuous motion path.
    if(dot<0){parts.push(sub);sub='M'+p}
    continue;
   }
   const radius=radiusFor(points,p,x,y,u,v,l,m);
   append('L'+toward(p,q,radius/l)+'Q'+p+' '+toward(p,r,radius/m));
  }
  append('L'+points.at(-1));parts.push(sub);
  const value={path:start+d,parts};
  curves.set(points,value);return value;
 }
 // The search planner measures coverage on its original polylines.
 // Interpolate each waypoint without altering the planner or cutting corners.
 window.patrolCurve=(id,points)=>{
  const j=areas.findIndex(a=>a.id===id);
  if(j<0||points.length<3)return 'M'+points.join('L');
  if(!curves.has(points)){
   owner.set(points,{j,patrol:true});
   stops.set(points,new Set(points.map((p,i)=>i)));
  }
  return routeGeometry(points).path;
 };
 function rounded(points){return routeGeometry(points).path}
 let huntSelection=-1,curr=0,fast=true,rate=3,frame=0,progress=0,built=false,track,len=0;
 let view='world',k=1,cx=487,cy=528,w=0,h=0,base=.5,focusArea=-1;
 let last=0,flight=0;
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
 // The first Ruins task now has three separate hand-ins.
 if(!saved.ruinsV3&&areas[saved.area]?.id==='ruins'&&saved.index>0)saved.index+=2;
 // Before v0.15.4 the garden had five legs. Preserve the selected task.
 if(!saved.gardenV2&&areas[saved.area]?.id==='garden')saved.index=[0,1,3,4,6][saved.index]??0;
 // Preserve the last two saved Cave tasks after splitting the return trip.
 if(!saved.caveV2&&areas[saved.area]?.id==='cave'&&saved.index===6)saved.index=7;
 areas.forEach((a,j)=>{
  a.r=native.find(t=>t.id===a.id);
  a.start=legs.length;
  $('Area').add(new Option(a.name,j));
  const group=document.createElement('optgroup');group.label=a.name;
  a.steps.forEach((t,n)=>{
   const i=legs.length;
   Object.assign(t,{i,n,j,energy:Object.values(t.cost||{}).reduce((a,b)=>a+b,0)});
   if(saved.area===j&&saved.index===n)curr=i;
   const segment=window.mainlineTransfers[a.id].steps[n];
   Object.assign(t,{line:segment.line,lineStops:segment.locks,hubs:segment.hubs});
   owner.set(t.line,t);stops.set(t.line,new Set(t.lineStops));

   legs.push(t);
   group.append(new Option((n+1)+' · '+label(t),i));
  });
  $('Step').append(group);
 });
 fast=saved.fast!==false;
 let follow=saved.follow===true;
 if(playRates.includes(saved.rate))rate=saved.rate;
 function persist(){
  const {j:area,n:index}=legs[curr];
  try{localStorage.setItem(key,JSON.stringify({area,index,fast,rate,follow,gardenV2:true,caveV2:true,ruinsV3:true}))}catch{}
 }
 // Progress is independent of the route cursor, old exploration quests and map pins.
 const book=$('Book'),saveKey='moco-discovery-v1',types={stations:'站點',quests:'主線任務',helpful:'支線任務'};
 const groups=areas.map(a=>[a.steps.flatMap(s=>s.fog),Object.keys(a.optionalCost||{}).map(Number)]);
 const prices=areas.map(a=>Object.assign({},a.optionalCost,...a.steps.map(t=>t.cost)));
 const ids=groups.map(g=>g.flat());
 const number=(j,n)=>window.campaignNumber(areas[j].id,n);
 // Translate only location references. Keep quest amounts, energy and ratios intact.
 function localHint(a,text){
  const refs={
   edge:['11、12','11 → 12 → 13','10、16、24','進 13','去 15','完 16','從 4'],
   ruins:['7 號','13、19、22','23 號','19 號'],
   tunnels:['23 號','2 至 5','8 號','進 10','進 24、14','進 24','進 14','出現 23','24、14'],
   garden:['進 5','4 左','4 西','8、9','進 10','進 16','進 20','進 26','5、10、16、20','24 → 25 → 26'],
   idols:['過 17','18、19','前往 21','12、21','清除 1','7 號','進 9','前往 22','17、18','至 19'],
   cave:['穿過 2','3、4','在 11','進 13','清除 12','1 號','清除 16','18 → 21','進 1','清除 20','略過 20'],
   vapor:['進 1','進 3','進 2']
  }[a.id];
  if(!refs||!text)return text;
  return text.replace(new RegExp(refs.join('|'),'g'),phrase=>phrase.replace(/\d+/g,n=>window.campaignNumber(a.id,n)));
 }
 const limits=areas.map(a=>window.areaDiscovery[a.id]);
 function cleanProfile(p){
  if(!p||typeof p.name!=='string'||!p.zones||typeof p.zones!=='object')throw Error('Invalid profile');
  const zones={};
  areas.forEach((a,j)=>{
   const z=p.zones[a.id],v=zones[a.id]={};
   if(!Array.isArray(z?.opened))throw Error('Invalid area');
   if(Array.isArray(z.enabled))v.enabled=Array.from({length:window.mainlineTransfers[a.id].names.length},(_,k)=>k).filter(k=>z.enabled.includes(k));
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
  if(!book.hidden)renderBook();else if(!chapter.hidden)renderChapter();else renderGuide();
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

  const t=areas[j].steps.find(s=>s.fog.includes(n));
  if(!t&&(legs[curr].j!==j||areas[j].id==='tunnels'&&legs[curr].n===3))choose(areas[j].start,'focus');
  focusDoor(t,n,j);
 }
 function updateActions(){
  const {j,n}=selected,ok=opened(j,n);
  $('Mark').textContent=ok?'取消標記':'標為已清除';
  $('Mark').title=ok?'取消標記':'標為已清除';
  pressed($('Mark'),ok);
  placeTip();
 }
 $('Mark').onclick=()=>{
  if(!selected)return;
  const {j,n}=selected,on=!opened(j,n);
  mark(j,[n],on);
  const f=site(j,n);
  if(on&&hasCore(f))landAt(f)
  else {preview=null;position()}
 };
 function renderBook(){
  const j=bookArea,a=areas[j],z=zone(j),p=score(j),next=firstMissing(j);
  const active=document.activeElement?.dataset?.key;
  $('Profile').replaceChildren(...db.slots.map((s,i)=>new Option(s.name,i)));
  $('Profile').value=db.active;
  $('Up').disabled=db.active===0;
  $('Down').disabled=db.active>=db.slots.length-1;
  $('Percent').textContent=p.pct+'%';
  $('Meter').max=p.total;$('Meter').value=p.current;
  $('Count').textContent=p.current+' / '+p.total+' 項';
  $('Go').textContent=next==null?'已全部清除':'定位 '+number(j,next)+' 號';
  $('Go').disabled=next==null;
  $('Remain').innerHTML='<span>主線 <b class="energy">'+left(j,groups[j][0])+'</b></span><span>全部迷霧 <b class="energy">'+left(j,ids[j])+'</b></span>';
  const all=ids.reduce((s,ns,i)=>s+left(i,ns),0);
  $('Totals').textContent='已清除迷霧 '+areas.reduce((s,a,i)=>s+zone(i).opened.length,0)+' / '+fog.length+'　主線 '+unspent(legs)+'　全部迷霧 '+all;
  $('Checklist').innerHTML=groups[j].map((ns,g)=>{
   if(!ns.length)return '';
   const todo=pending(j,ns),list=$('Only').checked?todo:ns;
   const buttons=list.map(n=>'<button data-key="n'+n+'" data-fog="'+n+'" aria-pressed="'+opened(j,n)+'" aria-label="迷霧 '+number(j,n)+'，能量 '+prices[j][n]+'"><b>'+number(j,n)+'</b><small class="energy">'+(opened(j,n)?'已清除':prices[j][n])+'</small></button>').join('');
   return '<section><div class="bookRow"><span>'+['主線','支線'][g]+'　'+(ns.length-todo.length)+' / '+ns.length+'</span><button data-key="g'+g+'" data-group="'+g+'">'+(todo.length?'全選':'取消全選')+'</button></div><div class="fogChecks">'+buttons+'</div></section>';
  }).join('');
  $('Counters').innerHTML=Object.entries(types).map(([f,title])=>{
   const cap=limits[j][f];if(!cap)return '';
   const btn=d=>'<button data-key="'+f+d+'" data-field="'+f+'" data-delta="'+d+'" aria-label="'+title+(d>0?'增加':'減少')+'" '+(z[f]+d<0||z[f]+d>cap?'disabled':'')+'>'+(d>0?'＋':'−')+'</button>';
   return '<div class="bookRow"><b>'+title+'</b>'+btn(-1)+'<span>'+z[f]+' / '+cap+'</span>'+btn(1)+'</div>';
  }).join('');
  $('SaveState').textContent=volatile?'僅暫存，請匯出備份。':'';
  if(active)book.querySelector('[data-key="'+active+'"]')?.focus({preventScroll:true});
 }
 $('Go').onclick=()=>locateFog(bookArea,firstMissing(bookArea));
 $('Only').onchange=renderBook;
 $('Checklist').onclick=e=>{
  const btn=e.target.closest('button');if(!btn)return;
  const j=bookArea,n=Number(btn.dataset.fog);
  if(n){mark(j,[n],!opened(j,n));return}
  const ns=groups[j][+btn.dataset.group],on=!!pending(j,ns).length;
  if(confirm(areas[j].name+' · '+['主線','支線'][btn.dataset.group]+'，'+(on?'整組標為已清除？':'取消這組所有勾選？')))mark(j,ns,on);
 };
 $('Counters').onclick=e=>{
  const {field,delta}=e.target.dataset;if(!field)return;
  const z=zone(bookArea);z[field]=clamp(z[field]+Number(delta),0,limits[bookArea][field]);if(field==='stations')delete z.enabled;save();if(field==='stations')refreshPaths();
 };
 let editMode='',draft=null;
 function cancelSlot(){
  $('Edit').hidden=true;$('AccountTools').hidden=false;$('Error').textContent='';
  $('AddProfile').disabled=false;editMode='';draft=null;
 }
 function unusedName(prefix){
  let i=2,name=prefix;
  while(db.slots.some(p=>p.name===name))name=prefix.slice(0,18)+' '+i++;
  return name;
 }
 function editSlot(mode,copy=null){
  editMode=mode;draft=copy;
  const remove=mode==='delete',field=$('SlotName');
  $('Edit').hidden=false;$('AccountTools').hidden=true;$('AddProfile').disabled=true;
  $('Error').textContent='';field.hidden=remove;
  $('Question').hidden=!remove;
  $('Question').textContent=remove?'刪除「'+account().name+'」的進度？':'';
  $('Apply').textContent=remove?'確認刪除':mode==='new'?'新增':mode==='import'?'匯入':'儲存';
  $('Apply').className=remove?'danger':'primary';
  if(!remove){
   field.value=mode==='rename'?account().name:copy?unusedName(copy.name.slice(0,19)+' 副本'):unusedName('存檔 '+(db.slots.length+1));
   field.focus({preventScroll:true});field.select();
  }
 }
 function switchSlot(){
  cancelSlot();dismiss();save();refreshPaths();
 }
 $('Profile').onchange=()=>{db.active=+$('Profile').value;switchSlot()};
 $('AddProfile').onclick=()=>editSlot('new');
 $('Rename').onclick=()=>editSlot('rename');
 $('Delete').onclick=()=>editSlot('delete');
 $('Cancel').onclick=cancelSlot;
 $('Edit').onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();cancelSlot()}};
 $('Edit').onsubmit=e=>{
  e.preventDefault();if(!editMode)return;
  const name=$('SlotName').value.trim().slice(0,24);
  if(editMode==='delete'){
   db.slots.splice(db.active,1);
   if(!db.slots.length)db.slots.push(fresh('我的進度'));
   db.active=Math.min(db.active,db.slots.length-1);
  }else{
   const taken=db.slots.some((p,i)=>p.name===name&&(editMode!=='rename'||i!==db.active));
   if(!name||taken){$('Error').textContent=taken?'存檔名稱重複':'請輸入存檔名稱';return}
   if(editMode==='rename'){account().name=name;cancelSlot();save();return}
   const slot=draft||fresh(name);slot.name=name;
   db.active=db.slots.push(slot)-1;
  }
  switchSlot();
 };
 function moveSlot(delta){
  const i=db.active,k=i+delta;
  if(k<0||k>=db.slots.length)return;
  [db.slots[i],db.slots[k]]=[db.slots[k],db.slots[i]];db.active=k;save();
 }
 $('Up').onclick=()=>moveSlot(-1);$('Down').onclick=()=>moveSlot(1);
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
   editSlot('import',cleanProfile(obj.profile));
  }catch{$('Error').textContent='請選擇戰役進度匯出的 JSON 檔。'}
 };
 window.addEventListener('storage',e=>{
  if(e.key===saveKey&&e.newValue){try{cancelSlot();db=loadBook(e.newValue);refreshProgress();refreshPaths()}catch{}}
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
    const polygon=rings.map(r=>'M'+Array.from({length:r.length/2},(_,i)=>r[2*i]+','+r[2*i+1]).join('L')+'Z').join('');
    const shape=displayPath(polygon);
    const i=t?.i??-1;
    const xs=rings.flat().filter((_,k)=>!(k%2)),ys=rings.flat().filter((_,k)=>k%2);
    fog.push({i,j,n,x,y,shape,raw:boundary(polygon),inside:boundary(shape),box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]});
    clouds+='<path d="'+shape+'" data-i="'+i+'" data-n="'+n+'" data-area="'+j+'"/>';
   }
  }
  for(const [a,b] of window.campaign.links.slice(1))land+='<path class="mlLink" d="M'+a+'L'+b+'"/>';
  $('Land').innerHTML=land;$('Fog').innerHTML=clouds;
  built=true;replan();roads();
 }
 // A jump starts a new SVG subpath. No connector, time or distance is added.
 const transfers=window.mainlineTransfers,art=window.campaignArt;
 function available(t,o){
  const custom=zone(t.j).enabled;
  if(custom)return custom.includes(o.station);
  const a=areas[t.j],data=transfers[a.id],port=data.portals?.[o.station-limits[t.j].stations];
  if(port){
   // A gate alone does not unlock the portal. Wait for the nexus of this fog.
   return a.steps.some(step=>step.n<t.n&&step.fog.includes(port.fog))||
    t.fog.slice(0,o.after).includes(port.fog);
  }
  const rule=data.unlock[o.station];
  // Do not assume first-visit stations have opened before entering an area.
  // A player's explicit station selection always takes priority, even at spawn.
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
    if(pts.length>1){chunks.push(pts);owner.set(pts,t);stops.set(pts,fixed)}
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
  if(built){pause();roads();progress=0;preview=null;update()}
  else if(!panel.hidden)renderGuide();
 }
 // Gates come from reviewed yellow bars or recorded portal entries. A path crossing fog,
 // the fog's badge or an objective icon never creates an entrance.
 const gates=(a,n)=>window.fogDoors[a.id]?.[n]||[];
 const guesses=(a,n)=>window.fogCandidates[a.id]?.[n]||[];
 const markers=(a,n)=>gates(a,n).length?gates(a,n):guesses(a,n);
 const side={N:'北',E:'東',S:'南',W:'西'};
 function approach(a,n,m=0){
  const list=gates(a,n),note=localHint(a,window.mainlineGuide[a.id].doors?.[n]);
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
  stopFlight();measure();view='free';
  k=Math.min(Math.max(5,k),Math.max(12,base*22));
  [cx,cy]=p;cy-=Math.min(24,h*.08)/k;camera();
 }
 function focusDoor(t,n,j=t?.j??legs[curr].j){
  if(t)choose(t.i,'focus');
  info(t?.i??-1,j,n);
  const f=site(j,n);
  selected.anchor=opened(j,n)&&hasCore(f)?[f.x,f.y]:markers(areas[j],n)[0]||[f.x,f.y];
  focusSpot(selected.anchor);
  if(opened(j,n)&&hasCore(f))landAt(f);
 }
 const panel=$('Panel');
 let preview=null,shown=-1,markedCore=null;
 const site=(j,n)=>fog.find(f=>f.j===j&&f.n===n);
 const hasCore=f=>!!f&&f.inside(f.x,f.y);
 function dismiss(){
  selected=null;$('Tip').hidden=true;
 }
 const chapter=$('Chapter');
 function renderChapter(){
  const t=legs[curr],a=areas[t.j];
  const [title,plot,action,reward]=window.mainlineStory[a.id][t.n];
  $('SceneNo').textContent=a.name+'　'+(t.n+1)+' / '+a.steps.length;
  $('SceneTitle').textContent=title;
  $('Plot').textContent=plot;
  $('Action').textContent=action;
  $('Gifts').replaceChildren(...(reward?reward.split('｜'):[]).map(value=>{
   const badge=document.createElement('span');badge.textContent=value;return badge;
  }));
  $('Back').disabled=curr===0;
  $('More').disabled=curr===legs.length-1;
  chapter.scrollTop=0;
 }
 function readStep(delta){
  selectLeg(curr+delta);
 }
 $('Back').onclick=()=>readStep(-1);
 $('More').onclick=()=>readStep(1);
 $('Lead').onclick=()=>{showPane(false);$('Locate').onclick()};
 $('Story').onclick=()=>{pause();dismiss();pins();showPane(false,true)};
 function showPane(progressMode,reading=false){
  if(!progressMode&&!book.hidden)cancelSlot();
  book.hidden=!progressMode;panel.hidden=progressMode||reading;chapter.hidden=!reading;
  pressed($('Story'),reading);
  pressed($('Guide'),!progressMode&&!reading);pressed($('Progress'),progressMode);
  bookArea=legs[curr].j;
  if(progressMode)renderBook();else if(reading)renderChapter();else renderGuide();
 }
 $('Guide').onclick=()=>showPane(false);
 $('Progress').onclick=()=>showPane(true);
 $('Fold').onclick=()=>{
  const collapsed=root.classList.toggle('folded');
  $('Fold').textContent=collapsed?'展開':'收合';
  $('Fold').setAttribute('aria-expanded',String(!collapsed));
 };
 // One card per area, with every route visible. Only the active leg has red ink.
 function overview(a){
  const [x,y,X,Y]=a.r.bounds,pad=9;
  const shapes=fog.filter(f=>f.j===a.steps[0].j&&!(a.id==='tunnels'&&(f.n===23?legs[curr].n!==3:legs[curr].n===3&&[2,3,4,5].includes(f.n))));
  const land='<path fill="#53699d" stroke="#899ed9" fill-rule="evenodd" d="'+a.r.display+'"/>';
  const clouds=shapes.map(f=>'<path d="'+f.shape+'" fill="'+(opened(f.j,f.n)?'#388c87':f.i===curr?'#c490ff':'#8066ba')+'" fill-rule="evenodd"/>').join('');
  const all=a.steps.map(t=>rounded(line(t))).join('');
  const active=rounded(line(legs[curr]));
  const traces='<g fill="none"><path d="'+all+'" stroke="#192044" stroke-width="3.4"/><path d="'+all+'" stroke="#e8ebff" stroke-width="1.6"/><path d="'+active+'" stroke="#ff475d" stroke-width="3"/></g>';
  const portalsMini=a.r.ports.map(([x,y],index)=>'<g transform="translate('+x+' '+y+') scale(.63)">'+(window.independentPortal(a.id,index)?art.portal:art.station)+'</g>').join('');
  const ports=jumps(legs[curr]).map(o=>'<circle cx="'+o.path[0][0]+'" cy="'+o.path[0][1]+'" r="2.6" fill="#252350" stroke="#80ffff" stroke-width="1.6"/>').join('');
  return '<svg class="mlMini" aria-hidden="true" viewBox="'+[x-pad,y-pad,X-x+2*pad,Y-y+2*pad].join(' ')+'">'+land+clouds+traces+portalsMini+ports+'</svg>';
 }
 function groupTiles(t,kind){
  const via=jumps(t).map(o=>o.name).join('、');
  const short={edge:['往東'],ruins:['交付面具','交付面具','交付電池','北側出口'],tunnels:['回報','交槍頭'],garden:['劇毒種子'],idols:['往東北'],cave:['交寶珠','西北站','中央站','往南']};
  const a=areas[t.j],k=a.steps.filter(s=>s.i<t.i&&!s.fog.length).length;
  const badge=kind==='hunt'?hunt(t)[3]:'';
  const action=short[a.id]?.[k]||'任務';
  const title=label(t)+(via?' · '+via:'');
  const tiles=kind!=='fog'?'':t.fog.map(n=>{
   const done=opened(t.j,n),num=number(t.j,n);
   return '<span data-fog-id="'+n+'" class="fogTile'+(done?' opened':'')+'"><b>'+num+'</b><small class="energy">'+(done?'已清除':prices[t.j][n])+'</small></span>';
  }).join('');
  const active=kind==='hunt'?huntSelection===t.i:t.i===curr&&huntSelection!==t.i;
  return '<button class="fogGroup'+(badge?' huntGroup':tiles?'':' checkpoint')+'" data-kind="'+kind+'" data-leg="' +t.i+'" aria-pressed="'+active+'" title="'+title+'" aria-label="'+title+(tiles?'，迷霧 '+t.fog.map(n=>number(t.j,n)).join('、')+'，能量 '+left(t.j,t.fog):'')+'">'+tiles+(badge?'<span class="huntBadge">'+badge+'</span>':tiles?'':action)+'</button>';
 }
 function renderGuide(){
  const t=legs[curr],j=t.j,a=areas[j],z=zone(j),data=transfers[a.id];
  const ns=groups[j][0],todo=pending(j,ns),next=todo[0];
  $('Budget').textContent=left(j,ns);
  $('OverviewTitle').textContent=a.name;
  $('Overview').innerHTML=overview(a);
  $('CountFog').textContent='主線迷霧　'+(ns.length-todo.length)+' / '+ns.length;
  $('GoNext').disabled=next==null;
  $('GoNext').textContent=next==null?'已全部清除':'定位 '+number(j,next)+' 號';
  $('GoNext').onclick=()=>locateFog(j,next);
  const section=(kind,name,steps)=>steps.length?
   '<div class="mlSection '+kind+'" role="group" aria-label="'+name+'"><strong>'+name+'</strong>'+
   steps.map(step=>groupTiles(step,kind)).join('')+'</div>':'';
  $('Steps').innerHTML=section('fog','主線迷霧',a.steps.filter(s=>s.fog.length))+
   section('hunt','狩獵任務',a.steps.filter(hunt))+
   section('travel','交付與移動',a.steps.filter(s=>!s.fog.length&&!hunt(s)));
  const batteries=tasks(t).batteries;
  $('Battery').hidden=!batteries;
  if(batteries){
   $('Battery').innerHTML='<strong>巨型爆爆獸 · 電池順序</strong><div>'+batteries.map(([n,where],i)=>{
    const leg=a.steps.find(s=>s.fog.includes(n));
    const active=leg===t||(i===0&&t.n===4);
    return '<button data-boss="'+leg.i+'" aria-pressed="'+active+'"><span>'+(opened(j,n)?'✓':i+1)+'</span>'+where+' '+number(j,n)+'</button>';
   }).join('')+'</div>';
  }
  $('Objective').textContent=window.mainlineStory[a.id][t.n][2];
  $('GroupCost').textContent=t.fog.length?left(j,t.fog):'';
  const via=jumps(t).map(o=>{
   const prev=o.k?t.line[t.lineStops[o.k-1]]:null;
   const task=prev&&tasks(t).via?.[prev.join()];
   const when=task?(task==='露娜'?'找露娜':task)+'後':o.after?number(j,t.fog[o.after-1])+' 號後':'';
   return when+'傳送至'+o.name+(a.id==='idols'&&o.station>=limits[j].stations?'（解鎖時機推估）':'');
  });
  const h=huntSelection===t.i&&hunt(t);
  const context=h?[h[0]===4?'狩獵位置供參考':h[0]===10?'已有電池可直接交付':'狩獵參考路線']:[];
  $('Via').textContent=context.concat([...new Set(via)]).join(' · ');
  if(!$('PortalKey').innerHTML)$('PortalKey').innerHTML=[
   [art.station,'mo.co 站點','傳送、重生、武器箱及治療站'],
   [art.portal,'獨立傳送門','僅供傳送，不會恢復生命值或在此重生'],
   [art.arrival,'傳送落點','路線選用的目的地']
  ].map(([icon,title,detail])=>'<div>'+art.svg(icon)+'<span><b>'+title+'</b>　'+detail+'</span></div>').join('');
  $('StationBox').hidden=!data.names.length;
  $('Mode').textContent=!fast?'步行':z.enabled?'自訂 '+z.enabled.length+'/'+data.names.length:'依主線進度';
  const cap=limits[j].stations;
  const dest=(name,k)=>{
   const p=data.portals?.[k-cap];
   const hint=p?(a.id==='idols'?'預估 ':'')+number(j,p.fog)+' 號後':'';
   return '<button data-mode="'+k+'" aria-pressed="'+(fast&&!!z.enabled?.includes(k))+'">'+art.svg(p?art.portal:art.flag)+'<span>'+name+(hint?'<small>'+hint+'</small>':'')+'</span></button>';
  };
  $('Stations').innerHTML='<button data-mode="walk" aria-pressed="'+!fast+'">僅步行</button><button data-mode="auto" aria-pressed="'+(fast&&!z.enabled)+'">依主線進度</button>'+
    '<strong>mo.co 站點</strong>'+data.names.slice(0,cap).map(dest).join('')+
    (data.portals?'<strong>獨立傳送門</strong>'+data.names.slice(cap).map((name,i)=>dest(name,i+cap)).join(''):'');
  $('Advice').textContent=localHint(a,window.mainlineGuide[a.id].tip);
  $('Hints').innerHTML=a.steps.filter(s=>s.hint).map(s=>'<p>'+(s.n+1)+' · '+localHint(a,s.hint)+'</p>').join('');
  if(shown!==j){shown=j;$('Scroll').scrollTop=0}
 }
 $('Battery').onclick=e=>{
  const btn=e.target.closest('[data-boss]');
  if(!btn)return;
  pause();
  const target=legs[+btn.dataset.boss];
  // Include the southern approach on the first visit.
  const prev=legs[target.i-1];
  const approach=target.n===5&&pending(target.j,prev.fog).length;
  choose(approach?prev.i:target.i,'glide');
 };
 $('Steps').onclick=e=>{
  const b=e.target.closest('[data-leg]');
  if(!b)return;
  const id=+b.dataset.leg,isHunt=b.dataset.kind==='hunt';
  pause();
  const tile=e.target.closest('[data-fog-id]')?.dataset.fogId;
  if(tile){locateFog(legs[id].j,+tile);return}
  if(isHunt&&id===curr){
   huntSelection=huntSelection===id?-1:id;
   $('Hunt').innerHTML=huntLayer(legs[curr]);pins();renderGuide();
  }else choose(id,'stay',isHunt);
  $('Steps').querySelector('[data-kind="'+b.dataset.kind+'"][data-leg="'+id+'"]')?.focus({preventScroll:true});
 };
 $('Stations').onclick=e=>{
  const mode=e.target.closest('[data-mode]')?.dataset.mode;
  if(!mode)return;
  const z=zone(legs[curr].j);
  fast=mode!=='walk';
  if(mode==='auto')delete z.enabled;
  else if(fast){
   const ids=new Set(z.enabled);
   if(ids.has(+mode))ids.delete(+mode);else ids.add(+mode);
   z.enabled=[...ids];if(+mode<limits[legs[curr].j].stations)z.stations=z.enabled.filter(k=>k<limits[legs[curr].j].stations).length;
  }
  persist();save();refreshPaths();
 };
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
  $('Area').value=t.j;$('Step').value=curr;
  for(const [id,delta] of [['PrevArea',-1],['NextArea',1]]){
   const dest=areas[t.j+delta];
   $(id).disabled=!dest;$(id).title=dest?dest.name:'';
  }
  pressed($('Follow'),follow);
  $('Follow').textContent=follow?'自動跟隨':'固定視角';
  $('Follow').title=follow?'切換區域時自動移動視角，點選可固定視角':'播放時固定視角，點選可自動跟隨區域';
  $('Prev').disabled=curr===0;$('Next').disabled=curr===legs.length-1;
  $('Cost').hidden=!t.fog.length;
  $('Cost').textContent=left(t.j,t.fog);
  $('Progress').title=account().name+' · '+zone(t.j).opened.length+'/'+ids[t.j].length;
  $('Progress').textContent=volatile?'暫存':'進度';
  $('Travel').textContent=fast?'允許傳送':'僅步行';
  $('Travel').title='切換傳送與步行';
  $('Fit').textContent=view==='world'?'本區':'全圖';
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
  $('Hunt').innerHTML=huntLayer(t);
  $('Active').innerHTML=stroke(t)+'<path data-i="'+t.i+'" class="target" d="'+rounded(line(t))+'"/>';

  track=$('Active').querySelector('.line');len=track.getTotalLength();
  sync();pins();position();persist();
  bookArea=t.j;
  if(!book.hidden)renderBook();else if(!chapter.hidden)renderChapter();else renderGuide();
 }
 function landAt(f){
  // Each locked stop is emitted as an L command. Seek to it even when a jump follows.
  const tag='L'+[f.x,f.y];
  const d=track.getAttribute('d')||'';
  const pos=d.search(new RegExp(tag+'(?=[LMQ]|$)'));
  if(f.i===curr&&legs[curr].hubs[f.n]===legs[curr].line.length-1){
   progress=1;
  }else if(f.i===curr&&pos>=0&&len){
   const part=document.createElementNS('http://www.w3.org/2000/svg','path');
   part.setAttribute('d',d.slice(0,pos+tag.length));
   progress=clamp(part.getTotalLength()/len,0,1);
  }
  markedCore=f;preview=[f.x,f.y];position();
 }
 // Anchor the small card to the clicked map point. Never pan in response to inspection.
 function placeTip(){
  if(!selected||$('Tip').hidden)return;
  const tip=$('Tip'),[x,y]=selected.anchor;
  const px=(x-cx)*k+w/2,py=(y-cy)*k+h/2;
  tip.style.visibility=px<0||py<0||px>w||py>h?'hidden':'visible';
  const W=tip.offsetWidth,H=tip.offsetHeight;
  let l=px+22,top=py-H/2;
  if(l+W>w-8){
   if(px>W+30)l=px-22-W;
   else{l=px-W/2;top=py>H+25?py-H-20:py+20}
  }
  const bar=$('Bar'),barTop=h-bar.offsetHeight-16;
  if(top+H>barTop&&barTop>H+6&&l+W>(w-bar.offsetWidth)/2-6&&l<(w+bar.offsetWidth)/2+6)
   top=barTop-H;
  tip.style.left=clamp(l,6,Math.max(6,w-W-6))+'px';
  tip.style.top=clamp(top,6,Math.max(6,h-H-6))+'px';
 }
 function info(i,j,n,m=0,anchor){
  const a=areas[j],f=site(j,n);
  if(!f)return;
  const door=markers(a,n)[m]||markers(a,n)[0];
  selected={j,n,anchor:anchor||door||[f.x,f.y]};
  $('Tip').hidden=false;
  $('Name').textContent='迷霧 '+number(j,n);
  $('Price').textContent=prices[j][n]??'？';
  $('Detail').textContent=[a.name,i>=0?'主線':'支線',approach(a,n,m).replace(/（.*$/,'')].join(' · ');
  const enemies=[...new Set(bosses(a,n).map(bossName))];
  const challenge=window.mainlineChallenges[a.id]?.[n];
  if(enemies.length&&!challenge)$('Detail').textContent+=' · '+enemies.join('、');
  $('Challenge').hidden=!challenge;
  $('Challenge').textContent=challenge||'';
  $('DoorSpot').disabled=!door;
  $('DoorSpot').title='定位入口';
  $('DoorSpot').onclick=()=>{if(door){selected.anchor=door;focusSpot(door)}};
  const estimate=window.fogCoreEstimates?.[a.id]?.['e'+n];
  if(estimate&&f.x===estimate.point[0]&&f.y===estimate.point[1])$('Detail').textContent+=' · HX '+estimate.hx+' 畫面推估位置';
  if(!hasCore(f))$('Detail').textContent+=' · 樞紐位置待確認';
  $('CoreSpot').disabled=!hasCore(f);
  $('CoreSpot').textContent=hasCore(f)?'推估樞紐':'樞紐待確認';
  $('CoreSpot').title=hasCore(f)?'定位推估樞紐':'樞紐待確認';
  $('CoreSpot').onclick=()=>{if(hasCore(f)){selected.anchor=[f.x,f.y];focusSpot(selected.anchor)}};
  updateActions();pins();placeTip();
 }
 $('Dismiss').onclick=()=>{dismiss();pins()};
 function pin(p,markup){
  return '<g transform="translate('+p+') scale('+(1/k)+')">'+markup+'</g>';
 }
 const tasks=t=>window.mainlineTasks[areas[t.j].id];
 const hunt=t=>tasks(t).hunts?.[t.n];
 function bosses(a,n){
  return a.r.bosses.filter(b=>b[3]===0&&b[4].startsWith('e'+n+'b'));
 }
 const bossName=b=>shared.bossNames?.[b[2]]||b[2];
 // A hunting zone gives a search area. It is not a spawn or a new gate.
 function huntLayer(t){
  if(huntSelection!==t.i)return '';
  const h=hunt(t),q=h&&window.huntData.quests[h[0]];
  if(!q)return '';
  const shape=q.rings.length?q.rings.map(r=>'<path d="M'+r.join('L')+'Z"/>').join(''):
   '<circle cx="'+q.center[0]+'" cy="'+q.center[1]+'" r="'+q.radius+'"/>';
  return '<g class="huntZone">'+shape+'</g>';
 }
 function objectives(t,used){
  const a=areas[t.j],data=tasks(t),hunting=huntSelection===t.i&&hunt(t),end=t.line.at(-1);
  const points=[],boxes=[],seen=new Set();
  function add(pos,name,kind='quest'){
   if(!name||seen.has(name)||Math.abs(pos[0]-cx)*k>w/2||Math.abs(pos[1]-cy)*k>h/2)return;
   points.push({pos,name,kind});seen.add(name);
  }
  if(hunting)add(hunting.slice(1,3),hunting[3],'hunt');
  for(const o of jumps(t))add(o.path[0],o.name,'station');
  const next=t.n===a.steps.length-1&&areas[t.j+1];
  const endName=data.ends[t.n];
  add(end,next?((endName&&!/^(往|.*出口$)/.test(endName)?endName+' ':'')+'→ '+next.name):endName);
  const batteries=t.n>=3&&t.n<=8?data.batteries:null;
  batteries?.forEach(([n],i)=>{
   const boss=bosses(a,n).find(b=>b[2]==='Heavy Boomer');
   if(boss)add(boss.slice(5,7),'電池 '+(i+1),t.fog.includes(n)?'currentCell':'cell');
  });
  for(const n of t.fog){
   const at=t.hubs[n];
   if(at!=null)add(t.line[at],data.sites?.[n]);
   for(const b of bosses(a,n))if(!batteries||b[2]!=='Heavy Boomer')add(b.slice(5,7),bossName(b),'monster');
  }
  for(const i of t.lineStops)add(t.line[i],data.via?.[t.line[i].join()]);
  const prev=a.steps[t.n-1];
  if(prev&&!jumps(t).some(o=>o.k===0)&&!data.ends[t.n]&&!hunting)add(t.line[0],data.ends[t.n-1]);
  let out='';
  for(const {pos,name,kind} of points){
   const width=16+[...name].reduce((s,c)=>s+(c.charCodeAt(0)>255?14:8),0);
   const [x,y]=pos,X=(x-cx)*k+w/2,Y=(y-cy)*k+h/2;
   const shade={quest:'#ffe292',hunt:'#8affdf',monster:'#ffb28d',station:'#80fff9',cell:'#ffd5a3',currentCell:'#ffde45'}[kind];
   const label={quest:'任務位置推估',hunt:'狩獵參考點',monster:'挑戰內首領',station:'傳送落點',cell:'巨型爆爆獸',currentCell:'巨型爆爆獸'}[kind];
   const core=t.fog.some(n=>t.hubs[n]!=null&&distance(pos,t.line[t.hubs[n]])*k<9);
   if(!core&&kind!=='station')out+=pin(pos,'<circle r="5" fill="'+shade+'" stroke="#211634" stroke-width="2"/>');
   let best=null,score=Infinity;
   for(const r of [28,48,70,92]){
    for(const side of [[0,-1],[0,1],[1,0],[-1,0],[1,-1],[-1,-1],[1,1],[-1,1]]){
     const dx=side[0]*(r+width/2-10),dy=side[1]*r;
     const u=X+dx,v=Y+dy;
     if(u<width/2+4||u>w-width/2-4||v<16||v>h-16||boxes.some(([a,b,c])=>Math.abs(u-a)<(c+width)/2+5&&Math.abs(v-b)<29))continue;
     const hits=used.filter(([a,b])=>Math.abs((a-x)*k-dx)<width/2+12&&Math.abs((b-y)*k-dy)<25).length;
     const cost=Math.hypot(dx,dy)+hits*160;
     if(cost<score){score=cost;best=[dx,dy]}
    }
    if(score<100)break;
   }
   if(!best)continue;
   const [dx,dy]=best;boxes.push([X+dx,Y+dy,width]);
   out+=pin(pos,'<path d="M0 0L'+dx+' '+dy+'" stroke="'+shade+'" stroke-width="1.6"/>'+
    '<g transform="translate('+dx+' '+dy+')"><title>'+label+' · '+name+'</title>'+
    '<rect x="'+(-width/2)+'" y="-12" width="'+width+'" height="24" rx="8" stroke="'+shade+'" fill="'+(kind==='currentCell'?'#ffde45':'#19162ef5')+'"/>'+
    '<text y="5" font-size="14" fill="'+(kind==='currentCell'?'#29182f':shade)+'">'+name+'</text></g>');
  }
  return '<g pointer-events="none">'+out+'</g>';
 }
 // A station flag is reserved for a full mo.co station. Positions are map estimates.
 const portals=areas.flatMap((a,j)=>a.r.ports.map((pos,index)=>({j,pos,solo:!!window.independentPortal(a.id,index)})));
 function portalPins(t,zoomed,used){
  let out='';
  for(const {j,pos,solo} of portals){
   const [x,y]=pos;
   if(Math.abs(x-cx)*k>w/2+14||Math.abs(y-cy)*k>h/2+14)continue;
   const big=zoomed&&j===t.j;
   const size=big?1:zoomed ? .72 : .46;
   // Keep the door at its recorded coordinates. Raise its sign if a landing coincides.
   const lift=big&&jumps(t).some(o=>distance(pos,o.path[0])*k<20);
   if(used)used.push(pos);
   if(lift)used.push([x,y-22/k]);
   out+=pin(pos,'<g class="mlPortal" data-portal="'+j+'" data-kind="'+(solo?'portal':'station')+'" pointer-events="none"><title>'+(solo?'獨立傳送門':'mo.co 站點傳送門')+'</title>'+
    (lift?'<path d="M0 0V-22" stroke="#ffb5e5" stroke-width="1.6"/>':'')+
    '<g transform="translate(0 '+(lift?-22:0)+') scale('+size+')">'+
    (solo?art.portal:art.station)+'</g></g>');
  }
  return out;
 }
 function areaNamesVisible(){
  return view==='world'||(view==='free'&&k<.9);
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
  const zoomed=!areaNamesVisible();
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
   markup+=portalPins(t,true,used);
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
    if(hasCore(f)&&inView([x,y])&&(k>=2.1||on||selected?.j===j&&selected.n===n&&!$('Tip').hidden)){
     used.push([x,y]);
     markup+=pin([x,y],'<g data-area="'+j+'" data-i="'+i+'" data-n="'+n+'"><title>推估樞紐 '+number(j,n)+'</title>'+art.core+'</g>');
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
    markup+=pin(pos,'<g data-i="'+i+'" data-area="'+j+'" data-n="'+n+'"><circle r="12" fill="transparent"/><circle r="'+rad+'" fill="'+(done?'#135846':on?'#f2defe':'#4e3674')+'" stroke="'+(done?'#7df3c1':on?'#fff':'#d5bbff')+'" stroke-width="1.3"/><text y="4" font-size="'+(on?13:11)+'" fill="'+(done?'#dcfff2':on?'#38194e':'#f4eaff')+'">'+number(j,n)+'</text>'+(done?'<path d="M4 -9l2.5 2.5L11 -12" fill="none" stroke="#84ffcf" stroke-width="2.5"/>':'')+'</g>');
   }
   markup+=objectives(t,used);
  }else{
   markup+=portalPins(t,false);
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
   markup+=pin(pos,'<g data-area="'+j+'" data-i="'+i+'" data-n="'+n+'" data-door="'+m+'" class="door" '+(zoomed?'':'pointer-events="none" ')+'transform="rotate('+rot+')"><title>迷霧 '+number(j,n)+' · '+approach(areas[j],n,m)+'</title><rect x="'+(-length/2-2)+'" y="-9" width="'+(length+4)+'" height="18" fill="transparent"/><rect x="'+(-length/2)+'" y="'+(-width/2)+'" width="'+length+'" height="'+width+'" rx="1" fill="'+(guess?'#14354d':on?'#fff361':'#ffda43')+'" stroke="'+(guess?'#9adfee':'#39260b')+'" '+(guess&&zoomed?'stroke-dasharray="3 1.7" ':'')+'stroke-width="'+(zoomed?1.4:.8)+'"/></g>');
  }
  for(const o of jumps(t))markup+=pin(o.path[0],'<g class="mlLanding" pointer-events="none">'+art.arrival+'</g>');
  $('Pins').innerHTML=markup;
 }
 function transform(){
  placeTip();
  $('World').setAttribute('transform','translate('+(w/2-k*cx)+' '+(h/2-k*cy)+') scale('+k+')');
 }
 function camera(){
  transform();pins();position();sync();
 }
 // Keep the entire destination clear of the controls, including the two-row player.
 const worldBounds=[25,0,950,1040];
 let safeWidth,safeHeight,offsetY;
 function frameScale([x,y,X,Y]){
  return Math.min(safeWidth/Math.max(1,X-x),safeHeight/Math.max(1,Y-y));
 }
 function measure(){
  w=map.clientWidth;h=map.clientHeight;
  const tools=$('Tools'),bar=$('Bar'),zoom=$('Zoom');
  let top=tools.offsetTop+tools.offsetHeight,bottom=bar.offsetTop;
  if(zoom.offsetTop<top)top=Math.max(top,zoom.offsetTop+zoom.offsetHeight);
  else bottom=Math.min(bottom,zoom.offsetTop);
  const span=Math.max(40,bottom-top);
  const gap=clamp(Math.min(w*.055,span*.065),Math.min(14,span*.14),52);
  safeWidth=Math.max(1,w-2*gap);safeHeight=span-2*gap;
  offsetY=(h-top-bottom)/2;
  base=frameScale(worldBounds);
 }
 // Camera motion is independent of the route and its SVG distance.
 function stopFlight(){
  if(!flight)return;
  cancelAnimationFrame(flight);flight=0;view='free';
 }
 function fit(j,smooth=false){
  stopFlight();
  measure();focusArea=j;
  const full=j<0;
  const bounds=full?worldBounds:areas[j].r.bounds;
  const [x,y,X,Y]=bounds;
  view=full?'world':'area';
  const scale=full?base:Math.min(4.25,frameScale(bounds));
  const tx=(x+X)/2,ty=(y+Y)/2+offsetY/scale;
  const sx=cx,sy=cy,sk=k;
  const travel=Math.hypot(tx-sx,ty-sy)*Math.min(k,scale)/Math.max(w,h,1);
  function finish(){flight=0;k=scale;cx=tx;cy=ty;camera()}
  if(!smooth||root.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches||
     (travel<.001&&Math.abs(k-scale)<.001)){finish();return}
  const start=performance.now(),duration=270+Math.min(150,travel*120);
  const zoomOut=Math.min(.52,travel*.24);
  function move(now){
   const t=clamp((now-start)/duration,0,1);
   if(t>=1){finish();return}
   const u=t*t*(3-2*t);
   cx=sx+(tx-sx)*u;cy=sy+(ty-sy)*u;
   k=sk*Math.pow(scale/sk,u)*(1-4*u*(1-u)*zoomOut);
   transform();position();
   // Rebuild visible labels less frequently than the SVG transform.
   if(now-lastPins>80){pins();lastPins=now}
   flight=requestAnimationFrame(move);
  }
  sync();flight=requestAnimationFrame(move);
 }
 function anchoredZoom(f,x=w/2,y=h/2){
  stopFlight();
  const next=clamp(k*f,base*.75,Math.max(12,base*22));
  cx+=(x-w/2)*(1/k-1/next);cy+=(y-h/2)*(1/k-1/next);
  k=next;view='free';camera();
 }
 function position(){
  const path=track;
  if(!path)return;
  const along=progress*len;
  const p=preview&&!frame?{x:preview[0],y:preview[1]}:path.getPointAtLength(along),q=path.getPointAtLength(along+1),r=path.getPointAtLength(Math.max(0,along-1));

  $('Player').setAttribute('transform','translate('+p.x+' '+p.y+') scale('+(1/k)+') rotate('+(Math.atan2(q.y-r.y,q.x-r.x)*180/Math.PI)+')');
  $('Seek').value=Math.round(1000*progress);
  const seconds=len/(2*travelSpeed());
  $('Time').textContent=clockText(progress*seconds)+' / '+clockText(seconds);
 }
 function pause(){
  cancelAnimationFrame(frame);frame=0;$('Play').setAttribute('aria-label','播放');
 }
 function choose(i,mode='keep',showHunt=false){
  huntSelection=showHunt?i:-1;
  dismiss();preview=null;
  curr=clamp(i,0,legs.length-1);
  progress=0;$('Tip').hidden=true;
  const t=legs[curr];
  if(mode==='focus')fit(t.j);
  update();
  if(mode==='glide')fit(t.j,true);
 }
 function tick(now){
  if(root.hidden){pause();return}
  const dt=Math.min(.15,(now-last)/1000);last=now;
  if(flight){frame=requestAnimationFrame(tick);return}
  const step=dt*2*travelSpeed()*rate;
  // Portals and jumps are instant. Never interpolate across an off-map gap.
  if(progress>=1){
   if(curr===legs.length-1){pause();return}
   choose(curr+1,follow&&legs[curr].j!==legs[curr+1].j&&!fingers.size?'glide':'keep');
  }else progress=Math.min(1,progress+step/Math.max(.1,len));
  position();frame=requestAnimationFrame(tick);
 }
 $('Play').onclick=()=>{
  if(frame){pause();return}
  // Inspecting a fog keeps the current leg. Resume a marked mainline hub
  // only on explicit playback. Follow acts on area changes only.
  const before=legs[curr].j;
  if(preview&&markedCore?.i>=0&&markedCore.i!==curr&&opened(markedCore.j,markedCore.n)){
   const f=markedCore;
   choose(f.i,'stay');landAt(f);
  }
  if(curr===legs.length-1&&progress===1)choose(0);
  if(follow&&legs[curr].j!==before&&!fingers.size)fit(legs[curr].j,true);
  preview=null;dismiss();last=performance.now();
  $('Play').setAttribute('aria-label','暫停');frame=requestAnimationFrame(tick);
 };
 $('Seek').oninput=()=>{pause();preview=null;progress=+$('Seek').value/1000;position()};
 $('Rate').onclick=()=>{rate=playRates[(playRates.indexOf(rate)+1)%playRates.length];sync();persist()};
 $('Travel').onclick=()=>{pause();fast=!fast;roads();choose(curr,'keep',huntSelection===curr)};
 function selectLeg(i){
  if(!legs[i])return;
  pause();choose(i,legs[i].j!==legs[curr].j?'glide':'keep');
 }
 function selectArea(j){
  if(!areas[j])return;
  pause();choose(areas[j].start,'glide');
 }
 function visitArea(j){
  if(j!==legs[curr].j){selectArea(j);return}
  // Returning from the overview or a manual pan keeps the current leg and time.
  dismiss();fit(j,true);
 }
 $('Overview').onclick=()=>visitArea(legs[curr].j);
 $('Follow').onclick=()=>{
  follow=!follow;
  if(follow)fit(legs[curr].j,true);
  else{stopFlight();camera()}
  persist();
 };
 $('Step').onchange=()=>selectLeg(+$('Step').value);
 $('Area').onchange=()=>selectArea(+$('Area').value);
 $('PrevArea').onclick=()=>selectArea(legs[curr].j-1);
 $('NextArea').onclick=()=>selectArea(legs[curr].j+1);
 $('Prev').onclick=()=>selectLeg(curr-1);
 $('Next').onclick=()=>selectLeg(curr+1);
 $('Fit').onclick=()=>{dismiss();fit(view==='world'?legs[curr].j:-1,true)};
 $('Locate').onclick=()=>{
  dismiss();stopFlight();measure();
  const ps=line(legs[curr]),xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]);
  const x=Math.min(...xs),X=Math.max(...xs),y=Math.min(...ys),Y=Math.max(...ys);
  view='free';k=Math.min(5.5,frameScale([x,y,X,Y])*.93);
  cx=(x+X)/2;cy=(y+Y)/2+offsetY/k;camera();
 };
 $('Plus').onclick=()=>anchoredZoom(1.45);
 $('Minus').onclick=()=>anchoredZoom(1/1.45);
 const fingers=new Map();
 let tap=null,panFrame=0,lastPins=0;
 function local(e){const b=map.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
 map.onwheel=e=>{e.preventDefault();anchoredZoom(Math.exp(-e.deltaY*.002),...local(e))};
 map.onpointerdown=e=>{
  if(e.button>0)return;
  if(flight){stopFlight();pins();sync()}
  const p=local(e);fingers.set(e.pointerId,p);
  tap=fingers.size===1?{p,el:e.target.closest('[data-i],[data-area]'),overview:areaNamesVisible()}:null;
  map.setPointerCapture(e.pointerId);
 };
 map.onpointermove=e=>{
  const prev=fingers.get(e.pointerId);if(!prev)return;
  const p=local(e);
  if(tap&&distance(tap.p,p)<5)return;
  fingers.set(e.pointerId,p);
  tap=null;view='free';
  if(fingers.size===2){
   const other=[...fingers.values()].find(q=>q!==p);
   anchoredZoom(distance(p,other)/Math.max(1,distance(prev,other)),...other);
  }else{
   cx-=(p[0]-prev[0])/k;cy-=(p[1]-prev[1])/k;
   if(!panFrame)panFrame=requestAnimationFrame(now=>{panFrame=0;transform();if(now-lastPins>90){pins();lastPins=now}});
  }
 };
 map.onlostpointercapture=map.onpointercancel=e=>{fingers.delete(e.pointerId);tap=null};
 // Seek on the rendered subpaths. Never draw or measure a straight line across a teleport.
 function seekRoad(anchor){
  if(!track||!len)return;
  const samples=Math.min(1800,Math.max(12,Math.ceil(len*k/5)));
  let nearest=Infinity,along=0;
  function probe(d){
   const p=track.getPointAtLength(d),gap=Math.hypot(p.x-anchor[0],p.y-anchor[1]);
   if(gap<nearest){nearest=gap;along=d}
  }
  for(let n=0;n<=samples;n++)probe(n*len/samples);
  for(let r=len/samples;r*k>.15;r/=2){
   const d=along;probe(Math.max(0,d-r/2));probe(Math.min(len,d+r/2));
  }
  progress=along/len;position();
 }
 map.onpointerup=e=>{
  fingers.delete(e.pointerId);
  const hit=tap;tap=null;
  if(!hit||distance(hit.p,local(e))>=5){pins();return}
  const [sx,sy]=hit.p,anchor=[cx+(sx-w/2)/k,cy+(sy-h/2)/k];
  const el=hit.el;
  if(!el)return;
  let i=Number(el.dataset.i),j=legs[i]?.j??Number(el.dataset.area),n=Number(el.dataset.n);
  // At overview scale even a tiny area's route or fog is a useful tap target.
  // In detail, keep pin inspection separate from the surrounding terrain.
  if(!areas[j])return;
  if(hit.overview||(!n&&!Number.isInteger(i))||(n&&el.localName==='path'&&j!==legs[curr].j)){
   visitArea(j);
  }else if(n){
   pause();
   if(huntSelection>=0){huntSelection=-1;$('Hunt').innerHTML='';if(!panel.hidden)renderGuide()}
   // Inspection is independent of the selected leg, player and sidebar.
   info(i,j,n,Number(el.dataset.door)||0,anchor);
  }else if(Number.isInteger(i)){
   pause();choose(i,j===legs[curr].j?'stay':'glide');seekRoad(anchor);
  }
 };
 function show(){
  huntSelection=-1;enter();root.hidden=false;pressed(tab,true);
  const initial=!built;build();measure();if(initial)fit(legs[curr].j);else camera();update();showPane(!book.hidden,!chapter.hidden);
 }
 tab.onclick=()=>{if(root.hidden)show();else if(root.classList.contains('folded'))$('Fold').click()};
 root.addEventListener('close',()=>{pause();stopFlight();dismiss()});
 new ResizeObserver(()=>{
  if(root.hidden)return;
  if(view==='free'){measure();camera()}else fit(focusArea);
 }).observe(map);
 $('Player').innerHTML='<circle r="13" fill="#72baff" opacity=".26"/><circle r="8" fill="#a7dbff" stroke="#102537" stroke-width="2"/><path d="M-3 -4L5 0L-3 4Z" fill="#16334a"/>';
 const params=new URLSearchParams(location.search);
 if(params.get('story')==='1'){
  show();
  const a=areas.find(a=>a.id===params.get('area')),n=a&&params.has('no')?window.campaignOrder[a.id][+params.get('no')-1]:Number(params.get('fog'));
  const read=params.get('view')==='story';
  const step=Number(params.get('step'));
  const t=a?.steps.find(t=>t.fog.includes(n));
  if(t)focusDoor(t,n);
  else if(a){
   choose(a.steps[step-1]?.i??a.start,'focus');
   if(fog.some(f=>f.j===legs[curr].j&&f.n===n))focusDoor(null,n,legs[curr].j);
  }
  if(read)$('Story').onclick();
 }
};
