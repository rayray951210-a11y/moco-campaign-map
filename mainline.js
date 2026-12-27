// Main quest view. All coordinates are in the same space as campaign.js.
window.setupMainline=function(enter,leave){
 'use strict';
 const $=key=>document.getElementById('ml'+key);
 const root=document.getElementById('mainline'),tab=document.getElementById('mainlineTab');
 const routes=window.mainlineRoutes,map=$('Map'),storeKey='moco-mainline-v1';
 const cost=s=>Object.values(s.cost||{}).reduce((a,b)=>a+b,0);
 const label=s=>s.title+(s.estimate?'（推估）':'');
 let area=0,index=0,fast=true,all=false,zoom=1,dx=0,dy=0;
 try{
  const state=JSON.parse(localStorage.getItem(storeKey)||'{}');
  if(Number.isInteger(state.area)&&Number.isInteger(state.index)&&routes[state.area]?.steps[state.index]){
   area=state.area;index=state.index;fast=state.fast!==false;
  }
 }catch{}
 routes.forEach((d,i)=>$('Area').add(new Option((i+1)+'　'+d.name,i)));
 const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));
 function show(){
  enter();root.hidden=false;pressed(tab,true);render();
 }
 tab.onclick=()=>root.hidden?show():leave();
 $('Area').onchange=()=>{area=+$('Area').value;index=0;reset();render()};
 function select(i){
  if(!routes[area].steps[i])return;
  if(i!==index||all)reset();
  index=i;all=false;render();
 }
 $('Step').onchange=()=>select(+$('Step').value);
 $('All').onclick=()=>{all=!all;reset();render()};
 $('Fast').onclick=()=>{fast=true;render()};
 $('Walk').onclick=()=>{fast=false;render()};
 function move(delta){
  if(all){select(delta>0?0:routes[area].steps.length-1);return}
  if(routes[area].steps[index+delta])return select(index+delta);
  if(!routes[area+delta])return;
  area+=delta;reset();select(delta>0?0:routes[area].steps.length-1);
 }
 $('Prev').onclick=()=>move(-1);
 $('Next').onclick=()=>move(1);
 function render(){
  const d=routes[area],steps=d.steps,s=steps[index],last=index===steps.length-1;
  $('Area').value=area;
  $('List').replaceChildren();$('Step').replaceChildren(new Option('全段','-1'));
  for(const [i,t] of steps.entries()){
   const c=cost(t),btn=document.createElement('button');
   btn.innerHTML='<b>'+(i+1)+'</b><span>'+label(t)+'</span><span class="mlCost">'+(c?'⚡'+c:'')+'</span>'+
    (t.fog.length?'<small>'+t.fog.join(' → ')+'</small>':'');
   pressed(btn,!all&&i===index);btn.onclick=()=>select(i);$('List').append(btn);
   $('Step').add(new Option((i+1)+'/'+steps.length+'　'+label(t),i));
  }
  $('Step').value=all?-1:index;
  $('Step').options[0].disabled=true;
  if(!all)$('List').children[index].scrollIntoView({block:'nearest'});
  pressed($('All'),all);
  $('Sequence').textContent=all?'全段':s.fog.join(' → ');
  $('Total').innerHTML=(all||!cost(s)?'':'<span class="mlCost">本段 ⚡'+cost(s)+'</span>　')+'本區 ⚡'+steps.reduce((sum,t)=>sum+cost(t),0);
  $('Total').title='開霧能量，僅計已標示消耗';
  $('Travel').hidden=all?!steps.some(t=>t.via):!s.via;
  $('Fast').textContent=all?'已開站傳送':(s.station||'')+'已開可傳送';
  pressed($('Fast'),fast);pressed($('Walk'),!fast);
  $('WarpKey').hidden=$('Travel').hidden||!fast;
  $('Prev').disabled=!all&&!area&&!index;
  $('Next').disabled=!all&&area===routes.length-1&&last;
  $('Prev').textContent=all?'最後一段':!index&&area?'上一區':'上一段';
  $('Next').textContent=all?'第一段':last?(area===routes.length-1?'終點':'下一區'):'下一段';
  try{localStorage.setItem(storeKey,JSON.stringify({area,index,fast}))}catch{}
  draw();
 }
 const point=p=>p.join(',');
 function draw(){
  if(root.hidden)return;
  const d=routes[area],r=window.campaign.regions.find(t=>t.id===d.id);
  const [x,y,X,Y]=r.bounds,w=map.clientWidth,h=map.clientHeight;
  if(w<1||h<1)return;
  const k=Math.max(.05,Math.min((w-42)/(X-x),(h-78)/(Y-y)))*zoom;
  const u=1/k,tx=w/2+dx-(X+x)*k/2,ty=(h-34)/2+dy-(Y+y)*k/2;
  const tasks=all?d.steps:[d.steps[index]];
  const lines=tasks.map(t=>fast&&t.via?t.via:t.line);
  const start=lines[0][0],end=lines.at(-1).at(-1);
  const size=Math.min(11,Math.max(7.5,k*5));
  let terrain='',pins='',roads='',marks='';
  const pin=(p,inside)=>'<g transform="translate('+point(p)+') scale('+u+')">'+inside+'</g>';
  const dot=(p,fill,rad)=>pin(p,'<circle r="'+rad+'" fill="'+fill+'" stroke="#0b2133" stroke-width="2"/>');
  const reserved=[start,end,...lines.filter((_,i)=>fast&&tasks[i].via).map(l=>l[0])];
  for(const [i,t] of d.steps.entries()){
   if(d.id==='tunnels'&&!all&&((i===3&&index<3)||(i===0&&index===3)))continue;
   const active=all||index===i;
   for(const n of t.fog){
    const rings=window.fogRings[d.id]['e'+n];
    const shape=rings.map(a=>'M'+a.join(' ')+'Z').join('');
    const [,cx,cy]=window.fogSites[d.id].find(a=>a[0]==='e'+n);
    const hue=active?(t.cost?.[n]?'#ffd470':'#69e4d7'):'#91aec4';
    terrain+='<path d="'+shape+'" fill-rule="evenodd" fill="'+hue+'" opacity="'+(active ? .63 : .15)+'" stroke="'+hue+'" stroke-width="'+u+'"/>';
    // Keep markers off the start, finish, and station rings.
    let p=[cx,cy];
    for(const [a,b] of [[0,0],[0,-1],[1,0],[-1,0],[0,1],[1,-1],[-1,1],[1,1],[-1,-1],[0,-2],[2,0]]){
     const test=[cx+a*(size+11)*u,cy+b*(size+11)*u];
     if(reserved.every(q=>Math.hypot(q[0]-test[0],q[1]-test[1])*k>size*2)){
      p=test;break;
     }
    }
    reserved.push(p);
    const radius=active?size:size*.82;
    pins+=pin(p,'<g data-step="'+i+'" opacity="'+(active?1:.77)+'"><title>'+n+' · '+t.title+(t.cost?.[n]?' ⚡'+t.cost[n]:'')+'</title><circle r="'+radius+'" fill="'+hue+'" stroke="#132637" stroke-width="1.5"/><text y=".34em" text-anchor="middle" font-size="'+(radius*1.27)+'" font-weight="700" fill="#102436">'+n+'</text></g>');
   }
  }
  for(const [i,line] of lines.entries()){
   const path='M'+line.map(point).join('L');
   for(const [stroke,width] of [['#081e30',5.6],['#fff2bc',2.9]])
    roads+='<path d="'+path+'" fill="none" stroke="'+stroke+'" stroke-width="'+width*u+'" '+(tasks[i].estimate?'stroke-dasharray="'+7*u+' '+4*u+'"':'')+'/>';
   if(!all){
    let length=0;
    for(let j=1;j<line.length;j++){
     const [a,b]=line[j-1],[c,e]=line[j],len=Math.hypot(c-a,e-b)*k;
     if(len>20&&length+len/2>34){
      const mid=[(a+c)/2,(e+b)/2];
      roads+=pin(mid,'<path transform="rotate('+Math.atan2(e-b,c-a)*180/Math.PI+')" d="M-3 -4L3 0L-3 4" fill="none" stroke="#102132" stroke-width="5"/><path transform="rotate('+Math.atan2(e-b,c-a)*180/Math.PI+')" d="M-3 -4L3 0L-3 4" fill="none" stroke="#fff2bc" stroke-width="2.5"/>');
      length=-len/2;
     }
     length+=len;
    }
   }
   if(fast&&tasks[i].via)marks+=pin(line[0],'<circle r="9" fill="#103355" stroke="#79efff" stroke-width="2.5"/><circle r="4" fill="#79efff"/>');
  }
  if(!fast||!tasks[0].via)marks+=dot(start,'white',5.5);
  if(point(start)===point(end))marks+=pin(end,'<circle r="8" fill="none" stroke="#ff8da6" stroke-width="2"/>');
  else marks+=pin(end,'<path d="M0 -8L8 0L0 8L-8 0Z" stroke="#0c2436" stroke-width="2" fill="#ff8da6"/>');
  map.innerHTML='<g id="mlWorld" transform="translate('+tx+' '+ty+') scale('+k+')" stroke-linecap="round" stroke-linejoin="round"><path d="'+r.path+'" fill-rule="evenodd" fill="#285963" stroke="#68919e" stroke-width="'+u+'"/>'+terrain+roads+pins+marks+'</g>';
 }
 function reset(){zoom=1;dx=dy=0}
 $('Fit').onclick=()=>{reset();draw()};
 function scale(f,x=0,y=0){
  const z=Math.max(1,Math.min(7,zoom*f));
  dx=x+(dx-x)*z/zoom;dy=y+(dy-y)*z/zoom;zoom=z;
  if(z===1)reset();
  draw();
 }
 $('Plus').onclick=()=>scale(1.4);$('Minus').onclick=()=>scale(1/1.4);
 function local(e){
  const b=map.getBoundingClientRect();
  return [e.clientX-b.left-b.width/2,e.clientY-b.top-(b.height-34)/2];
 }
 map.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.002),...local(e))};
 const fingers=new Map();
 let tap=null;
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 map.onpointerdown=e=>{
  const p=local(e);fingers.set(e.pointerId,p);map.setPointerCapture(e.pointerId);
  tap=fingers.size===1?{p,i:e.target.closest('[data-step]')?.dataset.step}:null;
 };
 map.onpointermove=e=>{
  const old=fingers.get(e.pointerId);if(!old)return;
  const p=local(e);fingers.set(e.pointerId,p);
  if(tap&&dist(tap.p,p)>5)tap=null;
  if(fingers.size===2){
   const other=[...fingers.values()].find(q=>q!==p);
   scale(dist(p,other)/Math.max(1,dist(old,other)),...other);
  }else if(zoom>1){
   dx+=p[0]-old[0];dy+=p[1]-old[1];draw();
  }
 };
 map.onlostpointercapture=map.onpointercancel=e=>{fingers.delete(e.pointerId);tap=null};
 map.onpointerup=e=>{
  fingers.delete(e.pointerId);
  if(tap?.i!=null)select(+tap.i);
  tap=null;
 };
 new ResizeObserver(draw).observe(map);
 if(new URLSearchParams(location.search).get('story')==='1')show();
};
