(() => {
'use strict';
const $=id=>document.getElementById(id), NS='http://www.w3.org/2000/svg';
const regionsInfo=[
['landing','落地區','Landing Zone',182,879],['edge','神廟邊緣',"Temple's Edge",468,948],['ruins','青翠廢墟','Overgrown Ruins',789,1007],['tunnels','紊亂隧道','Tangled Tunnels',752,378],['garden','神聖花園','Sanctum Gardens',303,427],['idols','神像殿堂','Hall of Idols',433,108],['cave','精靈洞穴','Cave of Spirits',694,10],['vapor','蒸汽密室','Chamber of Vapor',625,350],['flame','先祖之焰','Ancestral Flame',568,564],['corrupt','墮落精靈洞穴','Corrupt Spirit Chamber',904,606],['interior','神廟內部','Temple Interior',620,763]];
const passageCoords=window.connections;
const KEY='moco-campaign-map:v1', MAPID='five-pillars-screenshot-v1', W=970,H=1060;
const palette=['#ef5350','#ffb444','#e4d74b','#39d98a','#36c9dc','#6495ff','#bc72ef','#f779b3','#f7f7ff','#303541'];
let regions=[],markers=[],hidden=new Set(),history=[],mode='browse',editingId=null,movingId=null,groupOld='',selectedId=null,seq=0,toastTimer,storageOK=true;
let prefs={labelMode:'name',showPortals:true,showPassages:true,showRegions:true,dotSize:6,quickName:'',quickColor:'#ef5350'};
const camera={x:W/2,y:H/2,z:1}; let scale=1,box={w:W,h:H,left:0,top:0},ready=false;
const node=(tag,attrs={},txt)=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(txt!==undefined)e.textContent=txt;return e};
const html=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const validColor=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x);
const freshId=()=>globalThis.crypto?.randomUUID?.()||('m'+Date.now().toString(36)+'-'+(++seq)+'-'+Math.random().toString(36).slice(2,10));
function toast(t){$('toast').textContent=t;$('toast').classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.add('hidden'),2600)}
function normalize(m){if(!m||typeof m!=='object'||typeof m.x!=='number'||typeof m.y!=='number'||!Number.isFinite(m.x)||!Number.isFinite(m.y)||m.x<0||m.x>W||m.y<0||m.y>H||typeof m.name!=='string'||!validColor(m.color))throw Error('有無效的圓點資料');return {id:typeof m.id==='string'&&m.id.length<=120&&m.id?m.id:freshId(),x:+m.x.toFixed(2),y:+m.y.toFixed(2),name:m.name.trim().slice(0,80)||'未命名',color:m.color.toLowerCase(),note:typeof m.note==='string'?m.note.slice(0,2000):''}}
function load(){try{const t=localStorage.getItem(KEY);if(!t)return;const s=JSON.parse(t);if(s.mapId!==MAPID)return;if(Array.isArray(s.markers))markers=s.markers.map(normalize);if(s.prefs&&typeof s.prefs==='object')prefs={...prefs,...s.prefs};if(Array.isArray(s.hidden))hidden=new Set(s.hidden.filter(x=>typeof x==='string'));}catch(e){storageOK=false;$('storage').textContent='本地資料無法讀取，請先匯入備份。';$('storage').classList.add('storage-warning')}}
function store(){try{localStorage.setItem(KEY,JSON.stringify({mapId:MAPID,markers,prefs,hidden:[...hidden]}));storageOK=true;$('storage').textContent='已儲存';$('storage').classList.remove('storage-warning')}catch(e){storageOK=false;$('storage').textContent='無法本地儲存，請立即匯出備份。';$('storage').classList.add('storage-warning')}}
function snapshot(){history.push(JSON.stringify({markers,types:prefs.types||[],quickColor:prefs.quickColor,quickName:prefs.quickName,hidden:[...hidden]}));if(history.length>50)history.shift();$('undo').disabled=false}
function changed(){store();render()}
function undo(){if(!history.length)return;let a=JSON.parse(history.pop());markers=a.markers;prefs.types=a.types;$('quickName').value=prefs.quickName=a.quickName;setQuickColor(a.quickColor);hidden=new Set(a.hidden);$('undo').disabled=!history.length;selectedId=null;setMode('browse');changed();toast('已復原')}
function setMode(m){mode=m;$('finishMark').hidden=m==='browse';if(m!=='move')movingId=null;$('browse').setAttribute('aria-pressed',String(m==='browse'));$('add').setAttribute('aria-pressed',String(m==='add'));$('map').classList.toggle('placing',m!=='browse');$('modeNote').textContent=m==='add'?'連續標記 · '+(quick()||'未命名'):m==='move'?'點選新位置':''}
function panel(open){$('panel').classList.toggle('closed',!open);$('workspace').classList.toggle('panel-open',open);$('panelToggle').setAttribute('aria-expanded',String(open))}
function currentFit(r=$('map').getBoundingClientRect()){return Math.min(Math.max(1,r.width)/(W+40),Math.max(1,r.height)/(H+40))}
// Update input coordinates immediately. Paint at most once per animation frame during gestures.
let queuedView=false,settleView=0,paintedScale=0;
function paintView(moving){
 const bounds=[box.left,box.top,box.w,box.h].join(' ');
 $('map').setAttribute('viewBox',bounds);
 $('radarOverlay').setAttribute('viewBox',bounds);
 if(!moving||paintedScale!==scale)sizeSymbols(moving);else paintLootMap();
}
function view(moving=false){
 const rect=$('map').getBoundingClientRect();
 scale=currentFit(rect)*camera.z;
 box={w:rect.width/scale,h:rect.height/scale,left:camera.x-rect.width/scale/2,top:camera.y-rect.height/scale/2};
 if(!Number.isFinite(box.w)||box.w<=0||box.h<=0)return;
 clearTimeout(settleView);
 if(!moving){queuedView=false;paintView(false);return}
 if(!queuedView){
  queuedView=true;
  requestAnimationFrame(()=>{if(queuedView){queuedView=false;paintView(true)}});
 }
 settleView=setTimeout(()=>{queuedView=false;paintView(false)},100);
}
function world(clientX,clientY){const r=$('map').getBoundingClientRect();return {x:box.left+(clientX-r.left)/scale,y:box.top+(clientY-r.top)/scale}}
function setZoom(f,cx,cy){const r=$('map').getBoundingClientRect();cx=cx??(r.left+r.width/2);cy=cy??(r.top+r.height/2);const old=world(cx,cy);camera.z=clamp(camera.z*f,.65,24);const newScale=currentFit()*camera.z;camera.x=old.x-(cx-r.left-r.width/2)/newScale;camera.y=old.y-(cy-r.top-r.height/2)/newScale;view(true)}
function fit(){camera.x=W/2;camera.y=H/2;camera.z=1;view()}
function focus(x,y,z=5){camera.x=x;camera.y=y;camera.z=clamp(z,.65,24);view()}
function jump(id){if(sweep){if(!id||id===sweep.region.id)centerSweep();else switchSweep(id);return}if(!id){fit();return}const r=regions.find(r=>r.id===id);if(!r)return;const [x,y,X,Y]=r.bounds;const rect=$('map').getBoundingClientRect();const target=Math.min(rect.width/(X-x+100),rect.height/(Y-y+100));focus((x+X)/2,(y+Y)/2,target/currentFit())}
async function decode(){if(!window.MAP_PACKED)throw Error('缺少地圖資料');const bytes=Uint8Array.from(atob(window.MAP_PACKED),c=>c.charCodeAt(0));const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));const raw=new Uint8Array(await new Response(stream).arrayBuffer());const data=JSON.parse(new TextDecoder().decode(raw));
 const result=regionsInfo.map(([id,name,en,lx,ly])=>{
 const {path,ports}=data.find(r=>r.id===id);
 const bounds=[Infinity,Infinity,-Infinity,-Infinity];
 for(const m of path.matchAll(/([\d.]+),([\d.]+)/g)){
 const x=+m[1],y=+m[2];
 bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],y);bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],y)}
 return {id,name,en,lx,ly,path,ports,bounds}});
 if(result.reduce((a,r)=>a+r.ports.length,0)!==31)throw Error('地圖資料不完整');return result}
// The source uses two SVG units per tile. Bevel isolated tile corners
// halfway to the next grid vertex. Adjacent one-tile steps form a diagonal.
// Preserve rectangular slots, small square holes and point contacts.
function displayPath(source){
 const rings=source.split('M').slice(1).map(s=>s.slice(0,-1).split('L').map(v=>v.split(',').map(Number)));
 const seen=new Set(),contacts=new Set();
 for(const ring of rings)for(const p of ring){
  const key=p.join(',');
  if(seen.has(key))contacts.add(key);
  seen.add(key);
 }
 // Five single-tile loops touch the main boundary at one vertex.
 for(const ring of rings)for(let i=4;i<ring.length;i++){
  if(ring[i].join(',')===ring[i-4].join(',')){
   for(const p of ring.slice(i-3,i))contacts.add(p.join(','));
  }
 }
 return rings.map(ring=>{
  if(ring.length===4)return 'M'+ring.join('L')+'Z';
  const out=[];
  function add(p){
   const a=out.at(-2),b=out.at(-1);
   if(b&&p[0]===b[0]&&p[1]===b[1])return;
   if(a&&(b[0]-a[0])*(p[1]-b[1])===(b[1]-a[1])*(p[0]-b[0]))out.pop();
   out.push(p);
  }
  ring.forEach(([x,y],i)=>{
   if(contacts.has(x+','+y)){add([x,y]);return}
   const a=ring[(i+ring.length-1)%ring.length],b=ring[(i+1)%ring.length];
   const d=Math.min(Math.hypot(a[0]-x,a[1]-y),Math.hypot(b[0]-x,b[1]-y))===2?1:0.55;
   for(const [u,v] of [a,b])add([x+d*Math.sign(u-x),y+d*Math.sign(v-y)]);
  });
  return 'M'+out.join('L')+'Z';
 }).join('');
}

let activeFog=null;
function closeFog(){
 activeFog=null;$('fogCard').hidden=true;$('fogArea').replaceChildren();
}
function fogOutline(g){
 const {src,dst,key}=g.site;
 const [x,y,X,Y]=src.bounds,[a,b,A,B]=dst.bounds;
 const rings=window.fogRings[src.id][key];
 return rings.map(r=>'M'+r.map((v,i)=>i%2?b+(v-y)*(B-b)/(Y-y):a+(v-x)*(A-a)/(X-x)).join(' ')+'Z').join('');
}
function showFogOutlines(){
 const layer=$('fogOutlines');
 layer.style.display=prefs.showFogSites?'':'none';
 if(!prefs.showFogSites||layer.children.length)return;
 for(const g of $('fogSites').children){
  const d=g.site.d=fogOutline(g);
  layer.append(node('path',{d,'fill-rule':'evenodd','vector-effect':'non-scaling-stroke'}));
 }
}
function inspectFog(g){
 if(activeFog===g){closeFog();return}
 activeFog=g;
 const {src,entries}=g.site,d=g.site.d||fogOutline(g);
 $('fogArea').replaceChildren(node('path',{d,fill:'#c57eff','fill-opacity':.46,'fill-rule':'evenodd',stroke:'#ffdbff','stroke-width':2,'vector-effect':'non-scaling-stroke'}));
 $('fogArea').append(node('circle',{cx:g.dataset.x,cy:g.dataset.y,r:12*clamp(1/scale,.1,1.3),fill:'none',stroke:'#fff','stroke-width':2,'vector-effect':'non-scaling-stroke'}));
 $('fogTitle').textContent=src.name+' · 迷霧';
 const box=$('fogContent');box.replaceChildren();
 for(const [en,entry] of entries){
  const row={en,drops:window.huntData.drops.filter(d=>d[2].includes(en))};
  if(entry.special){row.special=entry.special;row.drops=[entry.special.drop]}
  const tile=html(entry.boss?'button':'div','fogEntry');
  tile.append(mobArt(row),html('span','',entry.name));
  if(entry.boss)tile.onclick=()=>details(entry.boss);
  box.append(tile);
 }
 if(!entries.size)box.append(html('span','','內容未確認'));
 $('fogCard').hidden=false;$('fogClose').onclick=closeFog;
}
function drawFogSites(){
 closeFog();
 $('fogOutlines').replaceChildren();
 const layer=$('fogSites');layer.replaceChildren();
 for(const src of native){
  const dst=regions.find(r=>r.id===src.id);
  const [x,y,X,Y]=src.bounds,[a,b,A,B]=dst.bounds;
  for(const [key,u,v] of window.fogSites[src.id]){
   const entries=new Map(),room=key.replace(/^e/,'fog');
   for(const p of bossRows)if(p.id===src.id&&p.kind===0&&p.key.startsWith(key+'b'))entries.set(p.en,{name:p.name,boss:p});
   for(const [en,zones] of Object.entries(window.huntData.rooms))if(zones[src.id]?.some(r=>r.id===room))entries.set(en,{name:localNames[en]});
   for(const special of window.huntData.specialLoot)if(special.sources.some(q=>q.zone===src.id&&q.fog===room))entries.set(special.id,{name:'考古學家',special});
   const title=[src.name,'迷霧',...Array.from(entries.values(),e=>e.name)].join(' · ');
   const g=node('g',{'data-fog':key,'data-x':a+(u-x)*(A-a)/(X-x),'data-y':b+(v-y)*(B-b)/(Y-y),tabindex:0,role:'button','aria-label':title});
   g.site={src,dst,key,entries};
   g.append(node('title',{},title),node('circle',{r:9,fill:entries.size?'#9036c4':'#442b71',stroke:entries.size?'#ffe794':'#efcaff','stroke-width':entries.size?2.5:1.5}),node('path',{d:'M-5 -3H2M-3 0H5M-5 3H3',stroke:'#f5deff','stroke-width':2,'stroke-linecap':'round'}));
   layer.append(g);
  }
 }
}
function drawMap(){drawFogSites();const routing=!!$('sweepRegion').value;const old=prefs.classic&&!routing;for(const r of regions){const d=routing?r.display:old?(prefs.hybrid?r.hybrid:r.path):prefs.grid?r.path:r.display;const path=node('path',{d,class:'terrain','data-region':r.id});$('terrain').append(path);const t=node('text',{x:r.lx,y:r.ly,class:'region-label'},r.name);t.append(node('title',{},r.en));$('regionLabels').append(t);
 const op=html('option','',r.name+' · '+r.en);op.value=r.id;$('regionJump').append(op);
 for(let j=0;j<r.ports.length;j++){const [x,y]=r.ports[j];const g=node('g',{class:'portal','data-portal':r.id+':'+j,'data-x':x,'data-y':y,tabindex:0,role:'button','aria-label':r.name+' 傳送門 '+(j+1)});g.append(node('title',{},r.name+' · 傳送門 '+(j+1)+(old||r.id==='landing'?'（推定位置）':'')));const shape=node('g',{transform:'rotate(12)'});shape.append(node('rect',{class:'portal-body',x:-6,y:-9,width:12,height:18,rx:1,fill:'#24366f',stroke:'#101c2b','stroke-width':1.4}),node('rect',{x:-3.8,y:-6.8,width:7.6,height:10.4,fill:'#f8dd4e'}),node('rect',{x:-2.4,y:-5.5,width:4.7,height:7.8,fill:'#f460b7'}),node('path',{d:'M-3 7 L0 4 L3 7Z',fill:'#73d9f2'}));g.append(shape);$('portals').append(g)}}
 if(old)for(const w of window.walls)$('terrain').append(node('path',{d:'M'+w.points.map(p=>p.join(' ')).join('L'),stroke:'#d9eaff','stroke-width':.65,fill:'none'}));
 for(const [i,[a,b]] of (old?passageCoords:window.campaign.links).entries()){
  const link=node('path',{d:'M'+a.join(' ')+'L'+b.join(' '),class:'passage'});
  if(!old&&i===0)continue;
  $('passages').append(link);
 }toggleLayers()}
function toggleLayers(){showFogOutlines();if(!prefs.showFogSites)closeFog();for(const [k,id] of [['showPortals','portals'],['showPassages','passages'],['showRegions','regionLabels'],['showFogSites','fogSites']])$(id).style.display=prefs[k]?'':'none'}
function sizeSymbols(moving=false){paintedScale=scale;const s=Math.max(scale,.0001), r=clamp(Number(prefs.dotSize)||6,3,11);layoutSites(s,r,moving);
 for(const g of $('fogSites').children)g.setAttribute('transform','translate('+g.dataset.x+' '+g.dataset.y+') scale('+clamp(1/s,.1,1.3)+')');
 for(const g of $('portals').children)g.setAttribute('transform','translate('+g.dataset.x+' '+g.dataset.y+') scale('+clamp(0.82/s,0.35,3.2)+')');
 for(const t of $('regionLabels').children){t.setAttribute('font-size',clamp(12/s,7,23));t.setAttribute('stroke-width',clamp(2/s,1,4))}
 paintLootMap();
}
function groups(){const m=new Map();for(const p of markers){if(!m.has(p.name))m.set(p.name,{name:p.name,color:p.color,n:0});m.get(p.name).n++}return [...m.values()].sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant'))}
function visible(){const q=$('search').value.trim().toLowerCase();return markers.filter(p=>!hidden.has(p.name)&&(!q||(p.name+' '+p.note).toLowerCase().includes(q)))}
function dotKey(color){const d=html('span','dotkey');d.style.background=color;return d}
function render(){drawBosses();const gs=groups(),vs=visible();$('groups').replaceChildren();drawTypes();for(const g of gs){const row=html('div','group'),cb=html('input');cb.type='checkbox';cb.checked=!hidden.has(g.name);cb.setAttribute('aria-label','顯示 '+g.name);cb.onchange=()=>{if(cb.checked)hidden.delete(g.name);else hidden.add(g.name);changed()};const n=html('button','solo',g.name);n.onclick=()=>only(g.name);const b=html('button','','編輯');b.title='批次修改 '+g.name;b.onclick=()=>{groupOld=g.name;$('groupName').value=g.name;$('groupColor').value=g.color;$('groupDialog').showModal()};row.append(cb,dotKey(g.color),n,b);$('groups').append(row)}if(!gs.length)$('groups').append(html('div','hint','尚未加入怪物標記。'));
 $('markerList').replaceChildren();$('markers').replaceChildren();
 drawSites(vs);for(let i=0;i<vs.length;i++){const p=vs[i];
 const row=html('div','listrow'),b=html('button','', (prefs.labelMode==='list'?(i+1)+'. ':'')+p.name),e=html('button','edit','編輯');b.onclick=()=>{selectedId=p.id;if(matchMedia('(max-width:720px)').matches)panel(false);focus(showPoint(p).x,showPoint(p).y,Math.max(camera.z,5));render()};e.onclick=()=>openEdit(p.id);row.append(dotKey(p.color),b,e);$('markerList').append(row)}
 if(!vs.length)$('markerList').append(html('div','hint',markers.length?'沒有符合目前篩選的標記。':'尚無標記'));$('status').textContent=ready?'':'載入地圖…';sizeSymbols();toggleLayers()}
function openEdit(id){const p=markers.find(x=>x.id===id);if(!p)return;editingId=id;shareOptions(p);selectedId=id;$('editName').value=p.name;$('editColor').value=p.color;$('editNote').value=p.note;$('editCoord').textContent='備份座標（v1）：'+p.x+', '+p.y;$('editDialog').showModal();render()}
function addAt(p){if(!ready||p.x<0||p.x>W||p.y<0||p.y>H){toast('請在地圖範圍內標記');return}snapshot();const name=$('quickName').value.trim()||'未命名';const m=normalize({id:freshId(),x:p.x,y:p.y,name,color:$('quickColor').value,note:''});markers.push(m);hidden.delete(m.name);selectedId=m.id;changed();if(!$('quickName').value.trim())openEdit(m.id);else toast('已新增 '+m.name)}
function tap(ev,target){
 if(mode==='browse'&&pickStart&&sweep){
  const p=world(ev.clientX,ev.clientY);
  if(sweep.cross){
   for(const r of native){
    const pt=roadPoint(r.id,[p.x,p.y]);
    if(pt&&Math.hypot(pt[0]-p.x,pt[1]-p.y)<=1.5){
     crossStart={id:r.id,pt};setPicking(false);paintSweep();return;
    }
   }
   return toast('請點選道路');
  }
  const grid=walkGrid(sweep.region.id);
  const i=grid.key(p.x,p.y),pt=grid.xy(i);
  if(!grid.open[i]||Math.hypot(pt[0]-p.x,pt[1]-p.y)>1.5)return toast('請點選區內道路');
  customStart=pt;setPicking(false);paintSweep();return;
 }
 if(mode==='browse'&&lootBadges.length&&!target?.closest?.('[data-id]')){
  const rect=map.getBoundingClientRect();
  const badge=hitBadge(ev.clientX-rect.left,ev.clientY-rect.top);
  if(badge){if(badge.cluster&&camera.z<24){focus(badge.cx,badge.cy,camera.z*2);return}if(badge.record)details(badge.record);else toast(lootFirst&&badge.drop&&badge.kind!=='special'?badge.drop[1]+' · '+badge.name:badge.name);return}
 }
 const fogSite=target?.closest?.('[data-fog]');
 if(mode==='browse'&&fogSite){inspectFog(fogSite);return}
 if(mode==='browse'&&screenPoints.length&&!target?.closest?.('[data-id],[data-boss],[data-portal]')){
  const p=world(ev.clientX,ev.clientY);
  const near=screenPoints.filter(t=>Math.hypot(t.cx-p.x,t.cy-p.y)<=Math.max(2.5,8/scale));
  if(near.length){toast([...new Set(near.map(t=>lootFirst&&t.drop?t.drop[1]+' · '+t.name:t.name))].join('、'));return}
 }

 if(sweep&&!sweep.cross&&$('trip').value==='1'&&mode==='browse'&&!target?.closest?.('[data-id],[data-boss],[data-portal]')){
  loopAnchor=world(ev.clientX,ev.clientY);paintSweep();return
 }
 const p=project(world(ev.clientX,ev.clientY),regions,legacy);const boss=target?.closest?.('[data-boss]');if(boss&&mode==='browse'){details(boss.record);return}const id=target?.closest?.('[data-id]')?.dataset.id,portal=target?.closest?.('[data-portal]');if(mode==='move'){const m=markers.find(q=>q.id===movingId);if(m&&p.x>=0&&p.x<=W&&p.y>=0&&p.y<=H){snapshot();m.x=+p.x.toFixed(2);m.y=+p.y.toFixed(2);setMode('browse');changed();toast('已移動標記')}else toast('請選擇地圖內的位置');return}if(id){openEdit(id);return}if(mode==='add'){addAt(p);return}if(portal){toast(portal.querySelector('title').textContent);return}if(selectedId){selectedId=null;render()}}
const pointers=new Map();let gesture=null;
const map=$('map');
map.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;map.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1)gesture={target:e.target,x:e.clientX,y:e.clientY,moved:false};else if(gesture)gesture.moved=true});
map.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const prev=pointers.get(e.pointerId),next={x:e.clientX,y:e.clientY};if(pointers.size===1){const dx=next.x-prev.x,dy=next.y-prev.y;if(gesture&&Math.hypot(next.x-gesture.x,next.y-gesture.y)>5)gesture.moved=true;if(gesture?.moved){camera.x-=dx/scale;camera.y-=dy/scale;view(true)}}else if(pointers.size===2){const other=[...pointers].find(([id])=>id!==e.pointerId)[1];const oldD=Math.hypot(prev.x-other.x,prev.y-other.y),newD=Math.hypot(next.x-other.x,next.y-other.y);if(oldD>5&&newD>5){const oldCx=(prev.x+other.x)/2,oldCy=(prev.y+other.y)/2,newCx=(next.x+other.x)/2,newCy=(next.y+other.y)/2;const p=world(oldCx,oldCy),rect=map.getBoundingClientRect();camera.z=clamp(camera.z*newD/oldD,.65,24);const s=currentFit()*camera.z;camera.x=p.x-(newCx-rect.left-rect.width/2)/s;camera.y=p.y-(newCy-rect.top-rect.height/2)/s;view(true)}if(gesture)gesture.moved=true}pointers.set(e.pointerId,next)});
function release(e,cancel=false){if(!pointers.has(e.pointerId))return;const last=pointers.size===1;const g=gesture;pointers.delete(e.pointerId);if(last){gesture=null;if(!cancel&&g&&!g.moved)tap(e,g.target)}}
map.addEventListener('pointerup',e=>release(e));map.addEventListener('pointercancel',e=>release(e,true));map.addEventListener('lostpointercapture',e=>release(e,true));
map.addEventListener('wheel',e=>{e.preventDefault();setZoom(Math.exp(-clamp(e.deltaY,-100,100)*.004),e.clientX,e.clientY)},{passive:false});
map.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const g=e.target.closest?.('[data-id],[data-portal],[data-boss],[data-fog]');if(g){e.preventDefault();if(g.dataset.id)openEdit(g.dataset.id);else if(g.record)details(g.record);else if(g.site)inspectFog(g);else toast(g.getAttribute('aria-label'))}}});
function setQuickColor(c){$('quickColor').value=c;prefs.quickColor=c;for(const b of $('palette').children)b.setAttribute('aria-pressed',String(b.dataset.color===c));store()}
function startAdd(){if(!ready)return;setMode('add');if(matchMedia('(max-width:720px)').matches)panel(false);toast('點擊地圖新增圓點')}
function bind(){bindTypes();for(const c of palette){const b=html('button','swatch');b.type='button';b.dataset.color=c;b.style.background=c;b.title=c;b.setAttribute('aria-label','選擇顏色 '+c);b.setAttribute('aria-pressed',String(c===prefs.quickColor));b.onclick=()=>setQuickColor(c);$('palette').append(b)}
 $('quickName').value=typeof prefs.quickName==='string'?prefs.quickName:'';$('quickColor').value=validColor(prefs.quickColor)?prefs.quickColor:'#ef5350';$('quickName').oninput=()=>{prefs.quickName=$('quickName').value;drawTypes();store()};$('quickName').onchange=()=>{const c=catalog().get(quick());if(c)setQuickColor(c)};$('quickColor').oninput=()=>setQuickColor($('quickColor').value);
 for(const id of ['labelMode','showPortals','showPassages','showRegions','showFogSites']){
  const e=$(id);if(e.type==='checkbox')e.checked=!!prefs[id];else e.value=prefs[id];
  e.oninput=()=>{prefs[id]=e.type==='checkbox'?e.checked:e.value;if(id==='labelMode')changed();else{store();toggleLayers()}};
 }
 $('dotSize').value=prefs.dotSize;let sizing=false;
 $('dotSize').oninput=()=>{prefs.dotSize=$('dotSize').value;if(!sizing){sizing=true;requestAnimationFrame(()=>{sizing=false;sizeSymbols()})}};
 $('dotSize').onchange=store;
 $('browse').onclick=()=>setMode('browse');$('add').onclick=()=>{if(mode==='add'){setMode('browse');return}openPane('own');startAdd()};$('quickAdd').onclick=startAdd;$('undo').onclick=undo;$('panelToggle').onclick=()=>panel($('panel').classList.contains('closed'));$('zoomIn').onclick=()=>setZoom(1.45);$('zoomOut').onclick=()=>setZoom(1/1.45);$('fit').onclick=()=>sweep?centerSweep():fit();$('regionJump').onchange=()=>{const id=$('regionJump').value;if(matchMedia('(max-width:720px)').matches)panel(false);requestAnimationFrame(()=>{jump(id);toast(id?'已定位到'+(regions.find(r=>r.id===id)?.name||id):'已回到全圖')})};$('search').oninput=render;$('allGroups').onclick=()=>{clearFilter();changed()};$('noGroups').onclick=()=>{hidden=new Set(groups().map(g=>g.name));changed()};
 $('cancelEdit').onclick=()=>$('editDialog').close();$('editForm').onsubmit=e=>{e.preventDefault();const p=markers.find(x=>x.id===editingId);if(!p)return;const n=$('editName').value.trim();if(!n)return;const dest=markers.find(m=>m.id===$('snap').value);
 if(dest&&markers.some(m=>m!==p&&same(m,dest)&&m.name===n))return alert('該位置已有相同怪物');
 snapshot();if(dest){p.x=dest.x;p.y=dest.y}p.name=n;p.color=$('editColor').value;p.note=$('editNote').value;hidden.delete(n);$('editDialog').close();changed()};$('delete').onclick=()=>{if(!markers.some(x=>x.id===editingId))return;snapshot();markers=markers.filter(x=>x.id!==editingId);selectedId=null;$('editDialog').close();changed();toast('已刪除，可復原')};$('move').onclick=()=>{const p=markers.find(x=>x.id===editingId);if(!p)return;movingId=p.id;$('editDialog').close();setMode('move');if(matchMedia('(max-width:720px)').matches)panel(false)};
 $('cancelGroup').onclick=()=>$('groupDialog').close();$('groupForm').onsubmit=e=>{e.preventDefault();const n=$('groupName').value.trim();if(!n)return;snapshot();for(const p of markers)if(p.name===groupOld){p.name=n;p.color=$('groupColor').value}prefs.types=(prefs.types||[]).filter(t=>t.name!==groupOld);saveType(n,$('groupColor').value);if(quick()===groupOld){$('quickName').value=prefs.quickName=n;setQuickColor($('groupColor').value)}hidden.delete(groupOld);hidden.delete(n);$('groupDialog').close();changed()};
 $('export').onclick=()=>{const a=html('a');const u=URL.createObjectURL(new Blob([backup()],{type:'application/json'}));a.href=u;a.download='moco-markers-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);toast('已產生備份')};
 $('copyData').onclick=async()=>{try{await navigator.clipboard.writeText(backup());toast('已複製備份文字')}catch(e){$('importText').value=backup();$('importDialog').showModal();$('importText').focus();$('importText').select();toast('請手動複製備份文字')}};
 $('import').onclick=()=>{$('importText').value='';$('importDialog').showModal()};$('chooseFile').onclick=()=>$('file').click();$('file').onchange=async()=>{const f=$('file').files[0];if(f){if(f.size>2000000){toast('備份檔案過大');return}$('importText').value=await f.text()}$('file').value=''};$('cancelImport').onclick=()=>$('importDialog').close();$('importForm').onsubmit=e=>{e.preventDefault();try{const incoming=parseBackup($('importText').value);const replace=$('importMode').value==='replace';if(replace&&!confirm('確定取代目前所有標記？'))return;snapshot();const m=new Map((replace?[]:markers).map(p=>[p.id,p]));for(const p of incoming)if(!m.has(p.id))m.set(p.id,p);markers=[...m.values()];if(replace)hidden.clear();$('importDialog').close();changed();toast('匯入完成：'+incoming.length+' 個標記')}catch(err){toast(err.message||'無法匯入備份')}};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))setMode('browse');if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)){e.preventDefault();undo()}});new ResizeObserver(()=>view()).observe(map)}
function backup(){return JSON.stringify({version:1,mapId:MAPID,markers},null,2)}
function parseBackup(t){const s=JSON.parse(t);if(s.version!==1||s.mapId!==MAPID||!Array.isArray(s.markers)||s.markers.length>10000)throw Error('備份格式或地圖版本不符');const seen=new Set();return s.markers.map(normalize).filter(p=>{if(seen.has(p.id))return false;seen.add(p.id);return true})}
// HX material colours adjusted for contrast. These are presets, never spawn records.
const presets = new Map([
 ['大紅怪','#ff5359'],['巨型噴火怪','#ff9d38'],['巨型衝擊怪','#d54b94'],
 ['巨型爆爆獸','#f28aff'],['墮落精靈','#ffe061'],['毀滅者','#c8e4ff'],
 ['粉碎怪','#55dfcb'],['雜耍怪','#9274ff'],['咀嚼者','#e9b76a'],['暴走藤蔓','#87c75d'],['跳跳龍老媽','#ed98b5'],['巨型跳跳龍','#bd8cfa'],['跳跳龍','#b6e0ff'],['爆爆獸','#f0abf1']
]);
function catalog(){
 const types=new Map((prefs.types||[]).map(t=>[t.name,t.color]));for(const [name,color] of presets)types.set(name,color);
 for(const p of markers)types.set(p.name,p.color);
 for(const t of prefs.types||[])if(t&&t.name&&validColor(t.color))types.set(t.name,t.color);
 return types;
}
function quick(){return $('quickName').value.trim()}
function clearFilter(){hidden.clear();$('search').value=''}
function only(name){
 if(!name)return toast('請先選擇種類');
 clearFilter();
 for(const g of groups())if(g.name!==name)hidden.add(g.name);
 changed();
}
function selectType(name,color){
 $('quickName').value=prefs.quickName=name;
 setQuickColor(color);hidden.delete(name);$('search').value='';changed();startAdd();
}
function drawTypes(){
 const types=catalog(),root=$('catalog');root.replaceChildren();
 $('names').replaceChildren();
 for(const [name,color] of types){
  const b=html('button');b.title=name;
  b.append(dotKey(color),html('span','',name));
  b.setAttribute('aria-pressed',String(name===quick()));
  b.onclick=()=>selectType(name,color);root.append(b);
  const o=html('option');o.value=name;$('names').append(o);
 }
 $('suggest').disabled=!presets.has(quick());
}
function saveType(name,color){
 prefs.types=(prefs.types||[]).filter(t=>t.name!==name);
 prefs.types.unshift({name,color});
}
function bindTypes(){
 $('pin').onclick=()=>{
  if(!quick())return toast('請輸入名稱');
  saveType(quick(),$('quickColor').value);changed();toast('已儲存至本機圖鑑');
 };
 $('solo').onclick=()=>only(quick());
 $('resetFilter').onclick=()=>{clearFilter();changed()};
 $('suggest').onclick=()=>{
  const name=quick(),color=presets.get(name);if(!color)return;
  const rows=markers.filter(p=>p.name===name);
  if(rows.length&&!confirm('將 '+rows.length+' 筆「'+name+'」改為推薦色？'))return;
  snapshot();for(const p of rows)p.color=color;
  saveType(name,color);setQuickColor(color);changed();
 };
 $('share').onclick=()=>{
  const p=markers.find(m=>m.id===editingId),name=$('shareType').value;
  if(!p||!name||markers.some(m=>same(m,p)&&m.name===name))return;
  snapshot();const m=normalize({id:freshId(),x:p.x,y:p.y,name,color:catalog().get(name)});
  markers.push(m);hidden.delete(name);$('search').value='';selectedId=m.id;
  $('editDialog').close();changed();toast('已共用出生點 · '+name);
 };
}
const same=(a,b)=>a.x===b.x&&a.y===b.y;
function shareOptions(p){
 const peers=markers.filter(m=>same(m,p));
 $('peers').replaceChildren();
 for(const m of peers)if(m!==p){
  const b=html('button');b.type='button';b.append(dotKey(m.color),html('span','','同點 · 編輯 '+m.name));
  b.onclick=()=>{$('editDialog').close();openEdit(m.id)};$('peers').append(b);
 }
 const sel=$('shareType');sel.replaceChildren();
 for(const [name] of catalog())if(!peers.some(m=>m.name===name))sel.add(new Option(name,name));
 if([...sel.options].some(o=>o.value===quick()))sel.value=quick();
 $('share').disabled=!sel.value;
 const dist=m=>Math.hypot(m.x-p.x,m.y-p.y);
 const snap=$('snap');snap.replaceChildren(new Option('保留原座標',''));
 for(const m of markers.filter(m=>!same(m,p)&&dist(m)<=25).sort((a,b)=>dist(a)-dist(b)))
  snap.add(new Option(m.name+' · '+m.x+', '+m.y,m.id));
 snap.parentElement.hidden=snap.options.length===1;
 snap.parentElement.style.display=snap.options.length===1?'none':'';
}
function sites(vs){
 const byPoint=new Map();
 vs.forEach((p,i)=>{
  const key=p.x+','+p.y;
  if(!byPoint.has(key))byPoint.set(key,[]);
  byPoint.get(key).push({p,i});
 });
 return [...byPoint.values()];
}
function drawSites(vs){
 for(const site of sites(vs)){
  const {p}=site.find(t=>t.p.id===selectedId)||site[0],n=site.length;
  const xy=showPoint(p);const title=site.map(t=>t.p.name).join('、');
  const g=node('g',{class:'marker'+(selectedId===p.id?' selected':''),'data-id':p.id,'data-x':xy.x,'data-y':xy.y,tabindex:0,role:'button','aria-label':title});
  g.append(node('title',{},site.map(({p})=>p.name+(p.note?' · '+p.note:'')).join('\n')),node('circle',{r:12,fill:'transparent'}));
  const disk=node('g',{class:'disk'});
  if(n===1)disk.append(node('circle',{r:1,fill:p.color}));
  else site.forEach(({p},i)=>{
   const at=j=>[Math.sin(2*Math.PI*j/n),-Math.cos(2*Math.PI*j/n)].join(' ');
   disk.append(node('path',{d:'M0 0 L'+at(i)+' A1 1 0 0 1 '+at(i+1)+' Z',fill:p.color,stroke:'#16283d','stroke-width':.08}));
  });
  disk.append(node('circle',{class:'dot',r:1,fill:'none',stroke:'#fff','stroke-width':1.2,'vector-effect':'non-scaling-stroke'}));g.append(disk);
  if(prefs.labelMode!=='dot'){
   g.prepend(node('line',{stroke:'#c7e0ff','stroke-width':1,'pointer-events':'none'}));
   const label=node('text',{class:'marker-text','font-size':12});
   const rows=prefs.labelMode==='list'?[site.map(t=>t.i+1).join('/')]:site.map(t=>t.p.name);
   for(const row of rows)label.append(node('tspan',{x:0,dy:label.children.length?15:0},row));
   g.append(label);
  }
  $('markers').append(g);
 }
}
// Layout is in screen pixels. Never move a spawn to make room for its name.
function layoutSites(s,r,moving){
 const items=[...$('markers').children,...$('bossLayer').children].map(g=>({g,x:(+g.dataset.x-box.left)*s,y:(+g.dataset.y-box.top)*s}));
 const taken=[];
 for(const {g,x,y} of items){
  g.setAttribute('transform','translate('+g.dataset.x+' '+g.dataset.y+') scale('+1/s+')');
  g.querySelector('.disk')?.setAttribute('transform','scale('+r+')');
  taken.push([x-r-2,y-r-2,x+r+2,y+r+2]);
 }
 if(moving)return;
 for(const {g,x,y} of items){
  if(x < -200||y < -160||x > box.w*s+200||y > box.h*s+160)continue;
  const t=g.querySelector('text');if(!t)continue;
  const line=g.querySelector('line'),h=t.children.length*15;
  if(!t._width)t._width=Math.max(...[...t.children].map(a=>a.getComputedTextLength()))+6;
  const w=t._width;
  let best=null,score=Infinity;
  for(let k=0;k<12;k++){
   const dy=(g.record&&lootMapIcons?16:r)+4+h/2+Math.floor(k/2)*16;
   const cy=y+(k%2?dy:-dy);
   for(const shift of [0,w/2+r+3,-w/2-r-3]){
    const cx=x+shift,a=cx-w/2,b=cy-h/2,c=a+w,d=b+h;
    const cost=taken.some(([l,u,v,z])=>a<v&&c>l&&b<z&&d>u)?1:0;
    const penalty=cost*1000+(a<0||c>box.w*s||b<0||d>box.h*s?300:0)+dy+Math.abs(shift);
    if(penalty<score){score=penalty;best=[a,b,c,d]}
   }
   if(score<=dy)break;
  }
  taken.push(best);
  const [l,u,v,z]=best,dx=(l+v)/2-x;
  t.setAttribute('transform','translate('+dx+' '+(u+12-y)+')');
  line.setAttribute('x2',dx);line.setAttribute('y2',(u>y?u:z)-y);
 }
}

// Supplement only missing one-tile holes at icon-covered sites.
// Keep the v0.4 path, coordinate system and hand-traced outlines intact.
function supplemented(r){
 const holes={landing:[3,7],edge:[1],ruins:[2,16],tunnels:[8],idols:[2],cave:[24,35]};
 const a=native.find(m=>m.id===r.id);
 let path=r.path;
 for(const i of holes[r.id]||[]){
  const ring=a.path.split('M')[i+1].slice(0,-1).split('L');
  const points=ring.map(q=>{
   const [x,y]=q.split(',').map(Number);
   const t=project({x,y},native,legacy);
   return t.x.toFixed(2)+','+t.y.toFixed(2);
  });
  path+='M'+points.join('L')+'Z';
 }
 return path;
}
function details(p){
 const group=bossRows.filter(t=>t.id===p.id&&t.zone===p.zone);
 const zone=$('zoneInfo'),links=html('div');
 zone.replaceChildren(html('strong','',p.kind===0?'迷霧':p.kind<0?'待核對':'野外'),links);
 for(const t of group){
  const b=html('button','',t.key+' ('+t.u+', '+t.v+')');b.type='button';b.disabled=t===p;
  b.onclick=()=>{
   const q=project(t,native,regions);
   $('bossDialog').close();focus(q.x,q.y,8);toast(t.name+' · '+t.key);
  };
  links.append(b);
 }

 $('bossTitle').textContent=p.name+' · '+p.en;
 $('bossLoc').textContent=p.region+' · '+p.key+' · 區域座標 ('+p.u+', '+p.v+')';





 $('bossDialog').showModal();
}

let legacy=[],native=[],bossRows=[];
const bossNames={'Overgrown Vine':'暴走藤蔓','Chaos Corrupt Spirit':'混沌墮落精靈','Mama Jumper':'跳跳龍老媽','Heavy Jumper':'巨型跳跳龍','Chaos Smasher':'混沌粉碎怪','Chaos Papa':'混沌大老爹','Big Red':'大紅怪','Heavy Boomer':'巨型爆爆獸','Heavy Scorcher':'巨型噴火怪','Heavy Charger':'巨型衝擊怪','Slayer':'毀滅者','Juggler':'雜耍怪','Smasher':'粉碎怪','Glutton':'咀嚼者','Corrupt Spirit':'墮落精靈'};
const localNames={
 Drog:'暴食魔',Slasher:'砍伐怪',Jumper:'跳跳龍',Charger:'衝擊怪',Snoutter:'長鼻子',Boomer:'爆爆獸',
 'Spirit Cage':'精靈牢籠','Spear Jumper':'長矛跳跳龍',Scorcher:'噴火怪','Angry Root':'憤怒根蔓',
 'Toxic Blossom':'劇毒花朵','Toxic Bloom':'劇毒花叢','Toxic Sapling':'毒性樹苗','Plant Bud':'植物嫩芽',Shaman:'薩滿',
 'Awakened Idol':'甦醒巨像','Frost Stomper':'冰霜破壞獸',Gardener:'園丁','Plump Spirit':'活潑精靈',
 'Hefty Spirit':'強壯精靈','Shrine Dancer':'神殿舞者',Spirit:'精靈',...bossNames
};
const aliases={Spirit:'園丁',Gardener:'精靈',Jumper:'跳跳怪','Mama Jumper':'跳跳怪媽媽','Heavy Jumper':'巨型跳跳怪','Overgrown Vine':'巨大藤蔓',Slayer:'清掃者',Boomer:'爆爆怪 爆爆鳥','Heavy Boomer':'巨型爆爆怪 巨型爆爆鳥',Drog:'幼龍 小龍',Slasher:'砍刀怪 斬擊怪','Awakened Idol':'覺醒神像 甦醒神像','Chaos Papa':'混沌爸爸',Snoutter:'長鼻怪','Angry Root':'憤怒樹根','Plant Bud':'植物花苞','Frost Stomper':'冰霜踐踏者','Plump Spirit':'胖精靈','Shrine Dancer':'神龕舞者'};
let includeFog=false,includeWild=true,includeAmbush=true;
let picked=null,catalogRows=[];
let huntKind='首領',multi=new Set(),huntPane='hunt',wholeKind=true,screenPoints=[];
const colors=window.huntData.colors;
function currentHunts(){
 if(huntPane==='own'&&!sweep)return [];
 return picked?(picked.count?[picked]:[]):catalogRows.filter(r=>multi.has(r.en)&&r.count);
}
const paneScroll={};
function openPane(key){
 paneScroll[huntPane]=$('panel').scrollTop;
 huntPane=key;
 for(const k of ['hunt','route','own','more']){
  $(k+'Pane').hidden=k!==key;
  $(k+'Tab').setAttribute('aria-pressed',String(k===key));
 }
 $('huntTab').setAttribute('aria-pressed',String(key==='hunt'||key==='route'));
 $('panel').scrollTop=key==='hunt'?paneScroll.hunt||0:0;
 if(matchMedia('(max-width:720px)').matches)panel(true);
 if(key==='own'&&pickStart)setPicking(false);
 if(key!=='own'&&mode!=='browse')setMode('browse');
 drawBosses();sizeSymbols();
}
let lootFirst=false,scope='',lootMapIcons=true;
const lootSet=new Set();
const icons='👁️ 🌀 🎭 🥥 📯 🐲 🦷 🧊 🏅 📣 💎 🪽 🦋 🥊 🔥 🔮 🏺 ⚔️ 👀 🪬 🐽 🛡️ 🗡️ 🧣 🗿 🪨 🌱 🌿 📖'.split(' ');
const quests=window.huntData.quests;
let quest=null;
// One WebP download per pinned content hash, shared by both hunt modes.
const artCache=new Map(),pendingArt=new WeakMap();
const artKey=src=>src.match(/\?v=([a-f0-9]{20})$/)?.[1]||src;
function showArt(box,img){
 box.replaceChildren(img.isConnected?img.cloneNode():img);
}
function requestArt(src,box,priority='auto'){
 const local=typeof src==='string'&&src.startsWith('data:image/webp;base64,');
 if(!src||!local&&!/^\/api\/art\/(icon|still)\//.test(src))return;
 const key=artKey(src);let entry=artCache.get(key);
 if(entry?.state==='error'&&Date.now()-entry.failed>30000){artCache.delete(key);entry=null}
 if(entry){
  if(box&&entry.state==='ready')showArt(box,entry.img);
  else if(box&&entry.state==='loading')entry.waiters.push(box);
  return;
 }
 const img=html('img');img.alt='';img.referrerPolicy='no-referrer';img.width=32;img.height=32;
 img.decoding='async';img.fetchPriority=priority;
 entry={img,state:'loading',waiters:box?[box]:[]};artCache.set(key,entry);
 img.onload=()=>{entry.state='ready';for(const b of entry.waiters)showArt(b,img);entry.waiters=[];if(mapArtNeeded.has(key))queueLootPaint()};
 img.onerror=()=>{entry.state='error';entry.failed=Date.now();entry.waiters=[]};
 img.src=local?src:'https://mocodb-api.titan.tf'+src;
}
// Start model requests for near-viewport tiles only. Cached art is attached immediately.
const artObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  if(!isIntersecting)continue;
  artObserver.unobserve(target);
  const item=pendingArt.get(target);pendingArt.delete(target);
  if(item&&target.isConnected&&$('artMode').checked)requestArt(item.src,target,item.priority);
 }
},{root:$('panel'),rootMargin:'120px 0px'}):null;
function queueArt(src,box,priority='auto'){
 if(!$('artMode').checked||!src)return;
 if(!artObserver||artCache.get(artKey(src))?.state==='ready'||artCache.get(artKey(src))?.state==='loading')requestArt(src,box,priority);
 else{pendingArt.set(box,{src,priority});artObserver.observe(box)}
}
function warmInitialArt(){
 try{if(localStorage.getItem('moco-art')==='no')return}catch{}
 // Only the first rows of the initial boss list; leave the remaining models and loot to the observer.
 for(const key of ['Heavy Scorcher','Big Red','Heavy Boomer','Slayer'])requestArt(window.huntData.modelArt[key]?.[0],null,'high');
}
function lootArt(key){return key==='Chapter of the Annals'?window.huntData.excavationArt.annalsIcon:window.huntData.art[key]}
function lootColor(drop){
 return drop?.[0]==='Chapter of the Annals'?'#f6d365':drop?.[0]==='Toxic Seed'?'#b8ef54':drop?.[2].map(n=>colors[n]).find(Boolean)||'#c5d9ec';
}
function huntColor(row){return lootFirst&&row.drops.length?lootColor(row.drops[0]):row.special?.color||colors[row.en]}
function artTile(key,drop){
 const box=html('b','tileIcon',iconFor(drop));
 queueArt(lootArt(key),box);
 return box;
}
function mobArt(row){
 const wrap=html('span','mobArt'),model=html('b','tileIcon modelIcon',row.special?.icon||(row.drops.length?'◆':'✦'));
 const data=row.special?[window.huntData.excavationArt.detectorModel,1,0,0]:window.huntData.modelArt[row.en];
 model.style.color=row.special?.color||colors[row.en];
 if(data){
  const [src,scale,x,y]=data;
  model.setAttribute('style','--model-scale:'+scale+';--model-x:'+x+'%;--model-y:'+y+'%;color:'+(row.special?.color||colors[row.en]));
  if(row.special)model.title='探測儀實機模型截圖';
  queueArt(src,model);
 }
 wrap.append(model);
 if(row.drops.length){
  const side=html('b','mobLoot');
  for(const drop of row.drops){
   const tile=html('b','tileIcon lootBadge',iconFor(drop));
   tile.title=drop[1];queueArt(lootArt(drop[0]),tile,'low');side.append(tile);
  }
  wrap.append(side);
 }
 return wrap;
}
let questPaint,questRegions;
function drawQuest(){
 const active=quest&&huntPane!=='own'?quest:null;
 if(questPaint===active&&questRegions===regions)return;
 questPaint=active;questRegions=regions;
 const layer=$('questLayer');layer.replaceChildren();
 if(!active)return;
 const src=native.find(r=>r.id===quest.zone),dst=regions.find(r=>r.id===quest.zone);
 const [x,y,X,Y]=src.bounds,[a,b,A,B]=dst.bounds,sx=(A-a)/(X-x),sy=(B-b)/(Y-y);
 const xy=([u,v])=>[a+(u-x)*sx,b+(v-y)*sy];
 const style={fill:'#ffdf87','fill-opacity':0.09,stroke:'#ffdf87','stroke-width':1.4,'stroke-dasharray':'4 2','fill-rule':'evenodd'};
 if(!quest.radius&&!quest.rings.length)return;
 const [cx,cy]=xy(quest.center||[0,0]);
 layer.append(quest.radius?node('ellipse',{...style,cx,cy,rx:sx*quest.radius,ry:sy*quest.radius}):node('path',{...style,d:quest.rings.map(r=>'M'+r.map(xy).join('L')+'Z').join('')}));
}
let beforeQuest=null;
function openQuest(q){
 if(q&&!quest)beforeQuest={scope,includeWild,includeFog,includeAmbush,lootFirst,huntKind,wholeKind,multi:new Set(multi),loot:[...lootSet],picked,query:$('huntQuery').value,cam:{...camera}};
 if(!q&&quest){
  const prev=beforeQuest;
  beforeQuest=null;quest=null;
  showStory();$('storyPanel').open=false;
  drawQuest();
  scope=$('zonePick').value=prev.scope;
  includeWild=$('wild').checked=prev.includeWild;
  includeFog=$('includeFog').checked=prev.includeFog;
  includeAmbush=$('includeAmbush').checked=prev.includeAmbush;
  catalogRows=makeCatalog();
  $('huntQuery').value=['精靈球棒','戰鬥精靈','spiritbats','fightingspirit'].includes(cleanQuery(prev.query))?'':prev.query;
  lootFirst=prev.lootFirst;
  $('byMob').setAttribute('aria-pressed',String(!lootFirst));
  $('byLoot').setAttribute('aria-pressed',String(lootFirst));
  $('huntKinds').hidden=lootFirst;
  lootSet.clear();prev.loot.forEach(v=>lootSet.add(v));
  multi=prev.multi;wholeKind=prev.wholeKind;huntKind=prev.huntKind;
  chooseHunt(prev.picked);
  Object.assign(camera,prev.cam);view();
  return;
 }
 const topBefore=$('panel').scrollTop;
 quest=q;
 if(q)$('storyPanel').open=true;
 showStory();
 if(!q){drawQuest();return}
 $('huntQuery').value='';
 $('zonePick').value=scope=q.zone;
 includeWild=$('wild').checked=true;
 includeFog=$('includeFog').checked=true;
 includeAmbush=$('includeAmbush').checked=true;
 catalogRows=makeCatalog();
 $('byMob').onclick();
 const targets=q.special?[q.special]:q.mob;
 wholeKind=false;huntKind=q.special?'挖掘':'';multi=new Set(targets);
 chooseHunt(targets.length===1?catalogRows.find(t=>t.en===targets[0])||null:null);
 drawQuest();jump(scope);
 $('panel').scrollTop=topBefore;
 $('storySteps').querySelector('.storyRow[aria-pressed=true]')?.scrollIntoView?.({block:'nearest'});
 if(matchMedia('(max-width:720px)').matches)panel(false);
}
const stories=window.huntData.stories;
const guides=[...stories,...[7,9].map(i=>({zone:quests[i].zone,name:quests[i].title,steps:[{name:quests[i].title,key:'extra'+i,q:i}]}))];
const targetOf=t=>quests[t.q]||t;
let completed=new Set();
function showStory(){
 const pick=$('storyPick'),list=$('storySteps');
 const s=guides.find(g=>g.steps.some(t=>targetOf(t)===quest));
 pick.value=s?String(guides.indexOf(s)):'';
 list.replaceChildren();
 $('storyClear').hidden=!s;


 $('storyHint').hidden=!s;
 if(!s)return;
 s.steps.forEach((t,i)=>{
  const target=targetOf(t),current=quest===target;
  const btn=html('button','storyRow');
  btn.setAttribute('aria-pressed',String(current));
  btn.append(html('b','',completed.has(t.key)?'✓':String(i+1)),html('span','',t.name),html('small','',current?'◎':'›'));
  btn.onclick=()=>openQuest(target);
  list.append(btn);
  if(!current)return;
  const card=html('div','stepCard');

  const next=s.steps.slice(i+1).find(v=>!completed.has(v.key));
  const action=html('button','',completed.has(t.key)?'↶ 取消完成':next?'完成 →':'✓ 完成');
  action.className=completed.has(t.key)?'undoStep':'';
  action.setAttribute('aria-label',completed.has(t.key)?'取消完成':next?'完成並看下一步':'標為完成');
  action.onclick=()=>{
   const undo=completed.has(t.key);
   if(undo)completed.delete(t.key);else completed.add(t.key);
   try{localStorage.setItem('moco-story-v1',JSON.stringify([...completed]))}catch{$('storyHint').textContent='進度僅保留到關閉頁面。'}
   if(!undo&&next)openQuest(targetOf(next));else showStory();
  };
  card.append(action);list.append(card);
 });
}
function bindQuest(){
 try{completed=new Set(JSON.parse(localStorage.getItem('moco-story-v1')||'[]'))}catch{}
 const pick=$('storyPick');
 guides.forEach((s,i)=>pick.add(new Option(native.find(r=>r.id===s.zone).name+' · '+s.name,String(i))));
 pick.value='';
 pick.onchange=()=>{
  const s=guides[pick.value];
  openQuest(s?targetOf(s.steps.find(t=>!completed.has(t.key))||s.steps[0]):null);
 };
 $('closeInfo').onclick=()=>chooseHunt(null);
 $('storyClear').onclick=()=>openQuest(null);
 $('artMode').checked=true;
 try{$('artMode').checked=localStorage.getItem('moco-art')!=='no'}catch{}
 $('artMode').onchange=()=>{try{localStorage.setItem('moco-art',$('artMode').checked?'yes':'no')}catch{}listHunt();showExcavationArt(picked);paintLootMap()};
 showStory();
}
function iconFor(drop){return icons[window.huntData.drops.indexOf(drop)]||'◆'}
function syncLoot(){
 multi=new Set(catalogRows.filter(r=>r.count&&r.drops.some(d=>lootSet.has(d[0]))).map(r=>r.en));
 wholeKind=false;chooseHunt(null);
}
function tileAction(btn,fn){
 btn.onclick=()=>{const top=$('panel').scrollTop;fn();$('panel').scrollTop=top};
}






let tileListKey='';









function listLoot(){
 const list=$('huntResults'),q=cleanQuery($('huntQuery').value);
 const muted=[...lootSet].filter(k=>!catalogRows.some(r=>r.count&&r.drops.some(d=>d[0]===k)));
 const key=JSON.stringify(['loot',scope,includeWild,includeFog,includeAmbush,q,$('artMode').checked,muted]);

 if(tileListKey===key){
  for(const b of list.children)b.setAttribute('aria-pressed',String(lootSet.has(b.dataset.loot)));

  return;
 }
 tileListKey=key;artObserver?.disconnect();list.replaceChildren();
 const all=makeCatalog(true);
 let count=0;
 for(const drop of window.huntData.drops){
  const [en,name,names]=drop;
  const known=all.filter(r=>names.includes(r.en));
  const sources=catalogRows.filter(r=>names.includes(r.en)&&r.count);
  const fogSources=catalogRows.filter(r=>names.includes(r.en)&&Object.keys(r.fogAreas).length);
  if(scope&&!sources.length&&!fogSources.length&&!lootSet.has(en))continue;
  if(q&&![name,en,drop[3],...known.flatMap(r=>r.terms)].some(t=>t&&cleanQuery(t).includes(q)))continue;
  const unlocatedFog=en==='Spirit Scarf'&&includeFog;
  if(!lootSet.has(en)&&!sources.length&&!fogSources.length&&!q&&!unlocatedFog&&!(includeWild&&includeFog))continue;
  count++;
  const b=html('button','huntRow'),title=html('span','',name);
  title.prepend(dotKey(lootColor(drop)));
  const tags=[];
  if(known.some(r=>r.count&&!r.fogOnly))tags.push('野外');
  if(known.some(r=>Object.keys(r.fogAreas).length||r.fogOnly||Object.values(r.spots).flat().some(p=>p[3])||bossRows.some(p=>p.en===r.en&&p.kind===0)||r.en==='Spirit'))tags.push('迷霧');
  b.dataset.loot=en;b.setAttribute('aria-pressed',String(lootSet.has(en)));
  const special=known.find(r=>r.special)?.special;
  b.append(artTile(en,drop),title,html('small','',muted.includes(en)?'已選 · 篩選隱藏':special?'挖掘':sources.length?sources.map(t=>t.name).join('、'):fogSources.length?fogSources.map(t=>t.name).join('、')+' · 待定位':'無定位資料'));
  b.title=special?special.name:tags.join(' · ')+' '+known.map(r=>r.name).join('、');

  tileAction(b,()=>{
   if(!sources.length&&!lootSet.has(en)){toast(b.title+' · 目前篩選無點位');return}
   if(lootSet.has(en))lootSet.delete(en);else lootSet.add(en);
   syncLoot();
  });
  list.append(b);
 }

}

// Retain exact SVG paths for every spawn. A non-interactive canvas overlays
// bounded, screen-sized, collision-avoiding loot badges, using the same decoded
// art cache as the sidebar. No network request or DOM node per spawn.
























let mapLootPoints=[],lootBadges=[],lootPaintQueued=false;
const mapArtNeeded=new Set(),LOOT_BADGE_GAP=35;
let layoutCache=null;
function badgeRadius(p,s){
 if(p.record)return clamp(13+8*s,16,20)+clamp(s-1,0,4);
 return p.cluster?(s<1.3?16:s<2.6?15:14):lootFirst?12:14;
}
function badgeLayout(points,s){
 // Pick representatives on the whole map. Neither the viewport nor pan enters this cache.
 const level=Math.floor(Math.log2(s)*3),base=2**(level/3);
 if(layoutCache?.points===points&&layoutCache.level===level&&layoutCache.loot===lootFirst)return layoutCache.layout;
 const overview=base<1.3,mid=base<2.6;
 const gap=(overview?59:mid?46:LOOT_BADGE_GAP)/base;
 const bucket=Math.max(gap,52/base);
 const span=(overview?104:mid?66:base<5?39:0)/base;
 const cells=new Map(),groups=new Map(),layout=[],occupied=new Map();
 for(const p of points){
  if(p.record){layout.push(p);continue}
  if(lootFirst&&!p.drop)continue;
  const type=lootFirst?p.drop[0]:p.en;
  const merge=span&&!p.record&&['normal','ambush','fog'].includes(p.kind);
  const key=merge?[type,p.zone,p.kind,Math.floor(p.cx/span),Math.floor(p.cy/span)].join('|'):p;
  if(!cells.has(key))cells.set(key,{type,items:[],x:0,y:0});
  const cell=cells.get(key);cell.items.push(p);cell.x+=p.cx;cell.y+=p.cy;
 }
 for(const {items,x,y,type} of cells.values()){
  const n=items.length,dist=p=>(p.cx-x/n)**2+(p.cy-y/n)**2;
  const anchor=items.reduce((a,b)=>dist(a)<=dist(b)?a:b);
  if(!groups.has(type))groups.set(type,[]);
  groups.get(type).push({...anchor,cluster:n>1,weight:n});
 }
 const queues=[...groups.values()].map(arr=>({arr:arr.sort((a,b)=>b.weight-a.weight||a.cy-b.cy||a.cx-b.cx),i:0}));
 function fits(p){
  const a=Math.floor(p.cx/bucket),b=Math.floor(p.cy/bucket);
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
   for(const q of occupied.get(i+','+j)||[])if((q.cx-p.cx)**2+(q.cy-p.cy)**2<Math.max(gap,(badgeRadius(p,base*1.26)+badgeRadius(q,base*1.26)+4)/base)**2)return false;
  }
  const key=a+','+b;
  if(!occupied.has(key))occupied.set(key,[]);
  occupied.get(key).push(p);return true;
 }
 for(const p of layout)fits(p);
 let more=true;
 while(more){
  more=false;
  for(const q of queues)while(q.i<q.arr.length){
   const p=q.arr[q.i++];if(!fits(p))continue;
   layout.push(p);more=true;break;
  }
 }
 layoutCache={points,level,loot:lootFirst,layout};return layout;
}
// Pixel offsets depend on zoom, never the viewport. Keep original coordinates for navigation.
let bossCache=null;
function placeRegionLabels(items,s){
 const taken=[],font=clamp(12/s,7,23)*s;
 for(const [i,t] of [...$('regionLabels').children].entries()){
  const region=regions[i],half=region.name.length*font/2+3,h=font*.65+2;
  const x=region.lx*s,y=region.ly*s-font*.35;
  const free=(a,b)=>!items.some(p=>
   (Math.abs(a-p.x)<half+p.r+3&&Math.abs(b-p.y)<h+p.r+3)||
   (p.label&&Math.abs(a-p.label.x)<half+p.label.half+3&&Math.abs(b-p.label.y)<h+10)
  )&&!taken.some(q=>Math.abs(a-q.a)<half+q.half&&Math.abs(b-q.b)<2*h);
  let pos=null;
  for(let d=0;d<=54&&!pos;d+=6){
   for(const [dx,dy] of [[0,-d],[0,d],[-d,0],[d,0],[-d,-d],[d,-d],[-d,d],[d,d]]){
    if(free(x+dx,y+dy)){pos={a:x+dx,b:y+dy,half};break}
   }
  }
  if(pos)taken.push(pos);
  t.style.visibility=pos?'':'hidden';
  t.setAttribute('transform',pos?'translate('+((pos.a-x)/s)+' '+((pos.b-y)/s)+')':'');
 }
}
function bossPlacements(layout,s){
 if(bossCache?.layout===layout&&bossCache.s===s&&bossCache.labels===prefs.bossLabels)return bossCache.items;
 const records=layout.filter(p=>p.record);
 const items=records.map(p=>({...p,x:p.cx*s,y:p.cy*s,r:records.length>40?Math.min(17+Math.max(0,s-1)*3,badgeRadius(p,s)):badgeRadius(p,s)}));
 // Separate close pairs symmetrically, including distinct spawns at the same coordinate.
 for(let k=0;k<20;k++){
  let moved=false;
  for(let i=0;i<items.length;i++)for(let j=0;j<i;j++){
   const a=items[i],b=items[j],dx=a.x-b.x,dy=a.y-b.y,min=a.r+b.r+6;
   if(dx*dx+dy*dy>=(min-.05)**2)continue;
   const d=Math.hypot(dx,dy),push=(min-d)/2;
   const u=d?dx/d:1,v=d?dy/d:0;
   a.x+=u*push;a.y+=v*push;b.x-=u*push;b.y-=v*push;moved=true;
  }
  if(!moved)break;
 }
 const labels=[];
 if(prefs.bossLabels){
  const candidates=items.map(p=>{
   const name=p.record.name||p.name||p.en,half=name.length*6+4;
   const side=half+p.r+5,dy=p.r+13;
   const choices=[[0,-dy],[0,dy],[side,0],[-side,0]];
   for(const sign of [1,-1])for(const dir of [-1,1]){
    choices.push([sign*half*.6,dir*dy],[sign*side,dir*14],[sign*side,dir*dy],[sign*half,dir*dy]);
   }
   const free=(x,y)=>!items.some(q=>Math.max(0,Math.abs(x-q.x)-half)**2+Math.max(0,Math.abs(y-q.y)-8)**2<(q.r+3)**2);
   const spots=choices.filter(([dx,dy])=>free(p.x+dx,p.y+dy));
   return {p,name,half,free,spots};
  });
  // Give tightly surrounded sites first choice.
  for(const {p,name,half,free,spots} of candidates.sort((a,b)=>a.spots.length-b.spots.length)){
   const place=(dx,dy,leader=false)=>{
    const x=p.x+dx,y=p.y+dy;
    if(labels.some(l=>Math.abs(l.x-x)<half+l.half+2&&Math.abs(l.y-y)<19))return false;
    p.label={name,x,y,half,leader};labels.push(p.label);return true;
   };
   if(spots.some(([dx,dy])=>place(dx,dy)))continue;
   search:for(let d=p.r+14;d<=p.r+(s<.6?32:95);d+=6)for(let j=0;j<32;j++){
    const dx=d*Math.sin(j*Math.PI/16),dy=d*Math.cos(j*Math.PI/16);
    if(free(p.x+dx,p.y+dy)&&place(dx,dy,true))break search;
   }
  }
 }
 placeRegionLabels(items,s);
 bossCache={layout,s,labels:prefs.bossLabels,items};
 return items;
}
function chooseLootBadges(points,left,top,s,w,h){
 const layout=badgeLayout(points,s),visible=[],ox=left*s,oy=top*s;
 const bosses=bossPlacements(layout,s);
 for(const p of bosses){
  const x=p.x-ox,y=p.y-oy,ax=(p.cx-left)*s,ay=(p.cy-top)*s;
  if((x<-180||y<-130||x>w+180||y>h+130)&&(ax<0||ay<0||ax>w||ay>h))continue;
  const label=p.label&&{...p.label,x:p.label.x-ox,y:p.label.y-oy};
  visible.push({...p,x,y,ax,ay,label});
 }
 for(const p of layout){
  if(p.record)continue;
  const x=(p.cx-left)*s,y=(p.cy-top)*s;
  if(x<-26||y<-26||x>w+26||y>h+26)continue;
  const r=p.kind==='ambush'?22:badgeRadius(p,s)+2;
  if(bosses.some(b=>((x+ox-b.x)**2+(y+oy-b.y)**2<(r+b.r+3)**2)||
   (b.label&&Math.abs(x+ox-b.label.x)<b.label.half+r&&Math.abs(y+oy-b.label.y)<9+r)))continue;
  visible.push({...p,x,y});
 }
 return visible;
}
function hitBadge(x,y){
 return lootBadges.find(b=>(b.x-x)**2+(b.y-y)**2<=(b.hit||12)**2||
  (b.label&&Math.abs(x-b.label.x)<=b.label.half&&Math.abs(y-b.label.y)<=9));
}
function queueLootPaint(){
 if(lootPaintQueued)return;lootPaintQueued=true;
 requestAnimationFrame(()=>{lootPaintQueued=false;paintLootMap()});
}
function paintLootMap(){
 const canvas=$('lootCanvas');
 const on=lootMapIcons&&mapLootPoints.length>0;
 $('huntLayer').style.setProperty?.('--dotOpacity',on?scale>=2.5?"0":String(clamp((scale-.55)/2,.18,1)):'1');
 canvas.hidden=!on;mapArtNeeded.clear();lootBadges=[];canvas.dataset.badges='0';
 if(!on){
  if(bossCache){
   for(const t of $('regionLabels').children){t.style.visibility='';t.setAttribute('transform','')}
   bossCache=null;
  }
  return;
 }
 const w=Math.round(box.w*scale),h=Math.round(box.h*scale);
 if(w<1||h<1)return;
 const dpr=Math.min(2,globalThis.devicePixelRatio||1),W=Math.round(w*dpr),H=Math.round(h*dpr);
 if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
 const ctx=canvas.getContext('2d');if(!ctx||!ctx.clearRect)return;
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 lootBadges=chooseLootBadges(mapLootPoints,box.left,box.top,scale,w,h);
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='16px system-ui,sans-serif';
 if(scale>=2.5){
  ctx.lineWidth=2;ctx.strokeStyle='#101d34';
  for(const p of screenPoints){
   const x=(p.cx-box.left)*scale,y=(p.cy-box.top)*scale;
   if(x<-9||y<-9||x>w+9||y>h+9)continue;
   ctx.fillStyle=lootFirst&&p.drop?lootColor(p.drop):colors[p.en]||'#f6d365';
   ctx.beginPath();
   if(p.kind==='ambush'){ctx.moveTo(x,y-7);ctx.lineTo(x+7,y+5);ctx.lineTo(x-7,y+5);ctx.closePath()}
   else if(p.kind==='fog')ctx.rect(x-5,y-5,10,10);
   else if(p.kind==='special'){for(let i=0;i<8;i++){const t=i*Math.PI/4,d=i%2?3:8;ctx[i?'lineTo':'moveTo'](x+d*Math.cos(t),y+d*Math.sin(t))}ctx.closePath()}
   else ctx.arc(x,y,5,0,Math.PI*2);
   ctx.fill();ctx.stroke();
  }
 }
 for(const p of lootBadges){
  if(p.label?.leader){
   ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.label.x,p.label.y);
   ctx.strokeStyle='#ecfaff';ctx.lineWidth=1;ctx.stroke();
  }
  if(!p.record||Math.hypot(p.x-p.ax,p.y-p.ay)<=p.r)continue;
  ctx.beginPath();ctx.moveTo(p.ax,p.ay);ctx.lineTo(p.x,p.y);
  ctx.strokeStyle='#102337';ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle='#ecfaff';ctx.lineWidth=1.5;ctx.stroke();
 }
 for(const p of lootBadges){
  const {x,y,drop,kind}=p,useLoot=lootFirst&&drop,c=useLoot?lootColor(drop):colors[p.en]||'#f6d365';
  const model=!useLoot&&(p.en==='Annals Excavation'?[window.huntData.excavationArt.detectorModel,1,0,0]:window.huntData.modelArt[p.en]);
  const r=p.r||badgeRadius(p,scale);
  const a=kind==='ambush'?Math.min(p.cluster?1.32:1.05,r/12):r/12;
  p.hit=kind==='ambush'?16*a:r;

  ctx.beginPath();
  if(kind==='ambush'){
   ctx.moveTo(x,y-16*a);ctx.lineTo(x+15*a,y+11*a);ctx.lineTo(x-15*a,y+11*a);ctx.closePath();
   ctx.strokeStyle='#0b172a';ctx.lineWidth=5;ctx.lineJoin='round';ctx.stroke();
  }else ctx.arc(x,y,r,0,Math.PI*2);
  ctx.fillStyle='#122237';ctx.fill();ctx.lineWidth=p.cluster||p.record?3:2;ctx.strokeStyle=c;ctx.stroke();
  const src=$('artMode').checked?(useLoot?lootArt(drop[0]):model?.[0]):null;
  let entry=src?artCache.get(artKey(src)):null;
  if(src){mapArtNeeded.add(artKey(src));if(entry?.state!=='ready')requestArt(src,null,'auto');entry=artCache.get(artKey(src))}
  if(entry?.state==='ready'&&entry.img.naturalWidth){
   const img=entry.img,k=a*(kind==='ambush'?15:20)/Math.max(img.naturalWidth,img.naturalHeight);
   const size=kind==='ambush'?18*a:2*r-2;
   const iw=img.naturalWidth*k,ih=img.naturalHeight*k;
   if(model){
    const [,zoom,dx,dy]=model,w=size*zoom;
    ctx.save();ctx.clip();ctx.drawImage(img,x-w/2+dx*size/100,y-w/2+dy*size/100+(kind==='ambush'?2:0),w,w);ctx.restore();
   }else ctx.drawImage(img,x-iw/2,y-ih/2+(kind==='ambush'?2:0),iw,ih);
  }else{ctx.fillStyle='#f0f8ff';ctx.fillText(useLoot?iconFor(drop):p.name[0],x,y+(kind==='ambush'?2:0),a*(kind==='ambush'?14:20))}
  // Tiny shape on the badge preserves source meaning: triangle=ambush,
  // square=fog, diamond=boss, star=excavation. All unbadged exact dots remain.
  if(kind!=='normal'&&kind!=='ambush'){
   const xx=x+r*.68,yy=y+r*.68;ctx.beginPath();
   if(kind==='fog'||kind==='room'||kind==='bossFog'){ctx.rect(xx-4,yy-4,8,8)}
   else if(kind==='boss'){ctx.moveTo(xx,yy-5);ctx.lineTo(xx+5,yy);ctx.lineTo(xx,yy+5);ctx.lineTo(xx-5,yy);ctx.closePath()}
   else{ctx.moveTo(xx,yy-6);ctx.lineTo(xx+2,yy-2);ctx.lineTo(xx+6,yy);ctx.lineTo(xx+2,yy+2);ctx.lineTo(xx,yy+6);ctx.lineTo(xx-2,yy+2);ctx.lineTo(xx-6,yy);ctx.lineTo(xx-2,yy-2);ctx.closePath()}
   ctx.fillStyle=c;ctx.fill();ctx.strokeStyle='#101d34';ctx.lineWidth=1;ctx.stroke();
  }
 }
 ctx.font='bold 12px system-ui,sans-serif';ctx.lineJoin='round';ctx.lineWidth=4;
 ctx.strokeStyle='#0c1c32';ctx.fillStyle='#fff';
 for(const p of lootBadges)if(p.label){
  const {name,x,y}=p.label;
  ctx.strokeText(name,x,y);ctx.fillText(name,x,y);
 }
 ctx.globalAlpha=1;canvas.dataset.badges=String(lootBadges.length);
}
let huntKey='',huntGeometryKey='';const huntGeometryCache=new Map();
function drawHunt(){
 drawQuest();
 const layer=$('huntLayer'),active=currentHunts();
 const key=[regions===native,prefs.grid,prefs.hybrid,prefs.suspect,wholeKind,huntKind,scope,lootFirst,includeAmbush,picked?.en,active.map(r=>r.en+':'+r.count+':'+Number(r.showWild)+Number(r.showFog)).join(',')].join('|');
 if(key===huntKey)return;
 huntKey=key;
 const geometryKey=[regions===native,scope,includeWild,includeFog,includeAmbush].join('|');
 if(geometryKey!==huntGeometryKey){huntGeometryKey=geometryKey;huntGeometryCache.clear()}
 screenPoints=[];mapLootPoints=[];layer.replaceChildren();
 $('huntBadge').hidden=!active.length;
 $('mapModes').hidden=!active.length;
 $('legend').hidden=!!active.length;
 $('workspace').classList.toggle('hunting',!!active.length);
 if(!active.length){return}
 $('huntBadge').textContent=quest?'結束 ×':picked?picked.name+' ×':'清空 ×';
 const layers=new Map();
 for(const row of active){
  const drop=row.drops[0];
  if(row.kind==='首領')for(const p of bossRows){
   if(p.en!==row.en||scope&&p.id!==scope||!(p.kind===1?row.showWild:p.kind===0?row.showFog:prefs.suspect))continue;
   const {x,y}=project(p,native,regions);
   mapLootPoints.push({en:row.en,cx:x,cy:y,name:p.name+(p.kind===0?'（迷霧）':''),kind:p.kind===0?'bossFog':'boss',drop,record:p});
  }
  for(const id of Object.keys({...row.spots,...row.rooms})){
   const src=native.find(r=>r.id===id),dst=regions.find(r=>r.id===id);
   const [x,y,X,Y]=src.bounds,[a,b,A,B]=dst.bounds;
   const xy=(u,v)=>[a+(u-x)*(A-a)/(X-x),b+(v-y)*(B-b)/(Y-y)];
   if(!layers.has(id)){
    const path=dst===src?(prefs.grid?dst.path:dst.display):(prefs.hybrid?dst.hybrid:dst.path);
    const clip=node('clipPath',{id:'hunt-'+id,clipPathUnits:'userSpaceOnUse'});
    clip.append(node('path',{d:path,'clip-rule':'evenodd'}));
    const cloud=node('g',{'clip-path':'url(#hunt-'+id+')'}),dots=node('g');
    layer.append(clip,cloud,dots);layers.set(id,{cloud,dots});
   }
   const {cloud,dots}=layers.get(id),fill=huntColor(row);
   // One compound path per area and species. Keep original positions for hit testing.
   const r=row.special?(picked?4:3.4):picked?2.35:1.95,cacheKey=[id,row.en,r,row.showWild,row.showFog].join('|');
   let geometry=huntGeometryCache.get(cacheKey);
   if(!geometry){
   const parts=[],points=[];
   for(const [u,v,ambush,fog] of row.spots[id]||[]){
    const [cx,cy]=xy(u,v);
    
    const x=+cx.toFixed(3),y=+cy.toFixed(3);
    if(row.special)parts.push('M'+x+','+(y-r)+'L'+(x+r*.38)+','+(y-r*.38)+'L'+(x+r)+','+y+'L'+(x+r*.38)+','+(y+r*.38)+'L'+x+','+(y+r)+'L'+(x-r*.38)+','+(y+r*.38)+'L'+(x-r)+','+y+'L'+(x-r*.38)+','+(y-r*.38)+'Z');
    else if(fog)parts.push('M'+(x-r)+','+(y-r)+'h'+2*r+'v'+2*r+'h-'+2*r+'Z');
    else if(ambush)parts.push('M'+x+','+(y-r-1)+'l'+(r+1)+','+(r*2+1)+'h-'+(r*2+2)+'Z');
    else parts.push('M'+x+','+y+'m-'+r+',0a'+r+','+r+' 0 1 1 '+2*r+',0a'+r+','+r+' 0 1 1 -'+2*r+',0Z');
    const label=row.special?.sources.find(s=>s.zone===id&&s.point[0]===u&&s.point[1]===v)?.label;


    points.push({cx,cy,drop,en:row.en,zone:id,kind:row.special?'special':fog?'fog':ambush?'ambush':'normal',name:label?row.drops[0][1]+' · '+label:row.name+(fog?'（迷霧）':ambush?'（野外伏擊）':'')});
   }
   geometry={d:parts.join(''),points};huntGeometryCache.set(cacheKey,geometry);
   }
   screenPoints.push(...geometry.points);mapLootPoints.push(...geometry.points);
   if(geometry.points.length){
    const group=node('path',{d:geometry.d,fill,stroke:'#101d34','stroke-width':.85,'data-points':geometry.points.length,...(row.special?{'data-special':row.en}:{})});
    group.append(node('title',{},row.name+' · '+row.loot));
    dots.append(group);
   }
   for(const area of row.rooms[id]||[]){
    const d=area.rings.map(r=>'M'+r.map(pt=>xy(...pt)).join('L')+'Z').join('');
    cloud.append(node('path',{d,fill,'fill-opacity':.32,stroke:fill,'stroke-width':1.8,'stroke-dasharray':'4 2','fill-rule':'evenodd'}));
    for(const pt of area.pillars){
     const [cx,cy]=xy(...pt);
     dots.append(node('circle',{cx,cy,r:3.3,fill:'none',stroke:'#ffe491','stroke-width':1.3}));
    }
    const [cx,cy]=xy(...area.center);
    mapLootPoints.push({en:row.en,cx,cy,zone:id,drop,kind:'room',name:row.name+'（迷霧區域）'});
    dots.append(node('text',{x:cx,y:cy-5,fill,stroke:'#13253d','stroke-width':1.6,'paint-order':'stroke','text-anchor':'middle','font-size':5},row.name));
   }
  }
 }

}
function showExcavationArt(row){
 const panel=$('huntArt');
 panel.replaceChildren();
 panel.hidden=!row?.special||!$('artMode').checked;
 if(panel.hidden)return;
 const art=window.huntData.excavationArt;
 for(const [src,label] of [[art.detectorModel,'探測儀實機模型'],[art.detectorIcon,'探測儀操作圖示'],[art.annalsIcon,'編年史篇章']]){
  const box=html('span','tileIcon');box.title=label;box.setAttribute('aria-label',label);box.setAttribute('role','img');
  requestArt(src,box);panel.append(box);
 }
}
function refreshHunt(){
 listHunt();drawBosses();sizeSymbols();
}
function chooseHunt(row){
 picked=row;
 $('huntSelected').hidden=!row||!!quest&&row.en===quest.mob[0];
 $('huntAreas').replaceChildren();
 refreshHunt();
 showExcavationArt(row);
 if(!row)return;
 $('huntName').textContent=row.name;

 $('huntLoot').textContent=row.drops.length?row.drops.map(d=>d[1]).join('、'):'目前無戰利品';
 const rooms=Object.keys(row.rooms).length>0;
 $('pointSwitch').hidden=!!row.special||row.kind==='首領'||!row.count||rooms;
 $('huntGuide').textContent=row.filteredDetail?'篩選隱藏':!row.count?Object.keys(row.fogAreas).map(id=>native.find(r=>r.id===id).name).join('、')||'待定位':'';





 const partner={Spirit:'Gardener',Gardener:'Spirit'}[row.en];








 if(!scope&&row.areas.length>1)for(const [id] of row.areas){
  const btn=html('button','areaJump',regions.find(r=>r.id===id).name);
  btn.append(html('span','','定位地圖 ↗'));
  btn.onclick=()=>{if(matchMedia('(max-width:720px)').matches)panel(false);requestAnimationFrame(()=>{jump(id);toast('已定位到'+regions.find(r=>r.id===id).name)})};
  $('huntAreas').append(btn);
 }
 if(partner&&!scope){
  const other=detailRow(partner);
  const link=html('button','areaJump','切換到'+other.name);
  link.onclick=()=>chooseHunt(other);
  $('huntAreas').append(link);
 }
 $('panel').scrollTop=0;
 if(sweep||scope||row.filteredDetail)return;
 if(row.areas.length===1)jump(row.areas[0][0]);else if(!row.areas.length&&Object.keys(row.fogAreas).length===1)jump(Object.keys(row.fogAreas)[0]);else fit();
}
function cleanQuery(s){return s.normalize('NFKC').toLowerCase().replace(/[\s!·-]/g,'')}
function results(){
 const q=cleanQuery($('huntQuery').value);
 const score=r=>r.terms.reduce((best,t)=>Math.min(best,t===q?0:t.startsWith(q)?1:t.includes(q)?2:3),3);
 const ranked=catalogRows.filter(r=>q?score(r)<3:(!huntKind||r.kind===huntKind)&&(r.count||Object.keys(r.fogAreas).length||!r.fogOnly&&includeWild)).sort((a,b)=>score(a)-score(b)||b.count-a.count);
 // Keep search relevance and point-count order for the first member of each group,
 // then gather the other monsters that give exactly the same drop(s).
 const groups=new Map();
 for(const row of ranked){
  const key=row.drops.map(d=>d[0]).sort().join('|')||'';
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(row);
 }
 if(!q&&groups.has('')){const none=groups.get('');groups.delete('');groups.set('',none)}
 return [...groups.values()].flat();
}
function toggleHunt(r,on){
 if(picked){multi=new Set(picked.count&&catalogRows.find(t=>t.en===picked.en)?.count?[picked.en]:[])}
 wholeKind=false;
 if(on)multi.add(r.en);else multi.delete(r.en);
 chooseHunt(null);
}
function detailRow(en){
 const current=catalogRows.find(t=>t.en===en);
 if(current?.count||Object.keys(current?.fogAreas||{}).length)return current;
 const known=makeCatalog(true).find(t=>t.en===en);
 if(!known)return current;
 if(!known.count&&!Object.keys(known.fogAreas).length)return current||known;
 return {...(current||known),count:0,spots:{},rooms:{},areas:[],fogAreas:{},showWild:false,showFog:false,filteredDetail:true};
}
function listHunt(){

 const term=cleanQuery($('huntQuery').value);
 $('batQuest').hidden=!!quest||!(picked?.en==='Hefty Spirit'||term.length>=2&&['戰鬥精靈','精靈球棒','Fighting Spirit','Spirit Bats'].some(k=>cleanQuery(k).includes(term)));
 

 if(lootFirst){$('huntCount').textContent='';listLoot();return}
 const list=$('huntResults'),rows=results(),active=currentHunts();
 const key=JSON.stringify(['mob',$('artMode').checked,scope,includeWild,includeFog,includeAmbush,rows.map(r=>[r.en,r.count,r.loot,r.fogOnly,Object.keys(r.fogAreas)])]);
 $('huntCount').textContent=rows.length?'':'無符合項目';
 for(const e of $('huntKinds').children)e.setAttribute('aria-pressed',String(!$('huntQuery').value&&e.dataset.kind===huntKind));
 if(tileListKey===key){
  const selected=new Set(active.map(r=>r.en));if(picked)selected.add(picked.en);
  for(const g of list.children)g.children[1].setAttribute('aria-pressed',String(selected.has(g.dataset.mob)));
  return;
 }
 tileListKey=key;artObserver?.disconnect();list.replaceChildren();
 for(const r of rows){
  const group=html('div','huntItem'),btn=html('button','huntRow');
  group.dataset.mob=r.en;
  const title=html('span','',r.name);
  title.prepend(dotKey(r.special?.color||colors[r.en]));
  const on=picked?.en===r.en||active.some(t=>t.en===r.en);
  btn.setAttribute('aria-pressed',String(on));
  btn.title=r.name+' · '+r.loot;
  btn.append(mobArt(r),title,html('small','',r.count?r.loot:Object.keys(r.fogAreas).length?'迷霧 · 待定位':r.fogOnly?'僅迷霧':'待定位'));
  const box=html('button','infoTile','ⓘ');
  box.setAttribute('aria-label',r.name+' 詳情與單獨定位');
  box.onclick=()=>chooseHunt(picked?.en===r.en?null:detailRow(r.en));
  btn.onclick=()=>{const current=catalogRows.find(t=>t.en===r.en)||r;if(!current.count)return box.onclick();const top=$('panel').scrollTop;toggleHunt(current,btn.getAttribute('aria-pressed')!=='true');$('panel').scrollTop=top};
  group.append(box,btn);list.append(group);
 }
}
function makeCatalog(preview=false){
 const {spots,drops}=window.huntData;
 const rows=[];
 for(const [en,name] of Object.entries(localNames)){
  const boss=!!bossNames[en],kind=boss?'首領':['Gardener','Plump Spirit','Hefty Spirit','Spirit','Shrine Dancer'].includes(en)?'友方':'小怪';
  const pairs=drops.filter(d=>d[2].includes(en));
  const counts={},visibleSpots={};
  const fogOnly=['Hefty Spirit','Shrine Dancer'].includes(en)||(boss&&!bossRows.some(p=>p.en===en&&p.kind===1));
  if(boss){
   for(const p of bossRows)if((!scope||p.id===scope)&&p.en===en&&((includeWild||preview)&&p.kind===1||(includeFog||preview)&&p.kind===0))counts[p.id]=(counts[p.id]||0)+1;
  }else for(const [id,pts] of Object.entries(spots[en]||{})){
   if(scope&&id!==scope)continue;
   const shown=pts.filter(t=>preview||(t[3]?includeFog:t[2]?includeAmbush:includeWild));
   if(shown.length){visibleSpots[id]=shown;counts[id]=shown.length}
  }
  const rooms=Object.fromEntries(Object.entries((includeFog||preview)&&window.huntData.rooms[en]||{}).filter(([id])=>!scope||id===scope));
  for(const [id,zones] of Object.entries(rooms))counts[id]=zones.length;
  const areas=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
  const fogAreas=Object.fromEntries(Object.entries((includeFog||preview)&&window.huntData.fogAreas?.[en]||{}).filter(([id])=>!scope||id===scope));
  const terms=[name,en,...(aliases[en]||'').split(' '),...pairs.flatMap(d=>[d[0],d[1],d[3]]),...[...new Set([...areas.map(([id])=>id),...Object.keys(fogAreas)])].map(id=>native.find(r=>r.id===id).name)].filter(Boolean).map(cleanQuery);
  const loot=pairs.map(d=>d[1]).join('、')||'無戰利品';
  if(scope&&!areas.length&&!Object.keys(fogAreas).length)continue;
  rows.push({name,en,kind,rooms,fogAreas,showWild:includeWild||preview,showFog:includeFog||preview,fogOnly,loot,spots:visibleSpots,areas,terms,drops:pairs,count:Object.values(counts).reduce((s,n)=>s+n,0)});
 }
 // Keep non-creature sources out of the monster registry and model lookup.
 for(const special of window.huntData.specialLoot||[]){
  const sources=special.sources.filter(s=>(!scope||scope===s.zone)&&(preview||(s.kind==='pickup'?includeWild:includeFog)));
  if(!sources.length)continue;
  const visibleSpots={},counts={};
  for(const s of sources){(visibleSpots[s.zone]??=[]).push([...s.point,false,!!s.fog]);counts[s.zone]=(counts[s.zone]||0)+1}
  const areas=Object.entries(counts);
  const terms=[special.name,special.id,...special.aliases,...special.drop.filter(t=>typeof t==='string'),...areas.map(([id])=>native.find(r=>r.id===id).name)].map(cleanQuery);
  rows.push({name:special.name,en:special.id,kind:'挖掘',special:{...special,sources},rooms:{},fogAreas:{},showWild:includeWild||preview,showFog:includeFog||preview,fogOnly:sources.every(s=>!!s.fog),loot:special.drop[1],spots:visibleSpots,areas,terms,drops:[special.drop],count:sources.length});
 }
 return rows;
}
function selectGroup(kind){
 huntKind=kind;wholeKind=true;$('huntQuery').value='';
 multi=new Set(catalogRows.filter(r=>!kind||r.kind===kind).map(r=>r.en));
 chooseHunt(null);
}
function updateHuntScope(){
 catalogRows=makeCatalog();
 if(lootFirst){syncLoot();return}
 if(wholeKind)multi=new Set(catalogRows.filter(r=>!huntKind||r.kind===huntKind).map(r=>r.en));
 chooseHunt(picked?detailRow(picked.en):null);
}
function displayKey(){return lootFirst?'loot':huntKind||'all'}
function setBadgeMode(on){
 prefs.badgeModes={...prefs.badgeModes,[displayKey()]:on};
 store();drawBosses();sizeSymbols();
}
function bindHunt(){
 bindQuest();
 catalogRows=makeCatalog();
 multi=new Set(catalogRows.filter(r=>r.kind==='首領').map(r=>r.en));
 $('wild').checked=true;$('includeFog').checked=false;$('includeAmbush').checked=true;
 for(const r of native)$('zonePick').add(new Option(r.name,r.id));
 $('zonePick').onchange=()=>{const zone=$('zonePick').value;openQuest(null);$('zonePick').value=zone;
  scope=$('zonePick').value;$('huntQuery').value='';
  if(sweep||lootFirst||!wholeKind&&!picked){updateHuntScope();jump(scope);return}
  catalogRows=makeCatalog();
  selectGroup('');
  jump(scope);
 };
 function priority(loot){
  lootFirst=loot;lootSet.clear();
  $('byMob').setAttribute('aria-pressed',String(!loot));$('byLoot').setAttribute('aria-pressed',String(loot));
  $('huntKinds').hidden=loot;
  if(loot)syncLoot();else{multi.clear();wholeKind=false;chooseHunt(null)}
 }
 $('batQuest').onclick=()=>openQuest(quests[6]);
 $('byMob').onclick=()=>priority(false);$('byLoot').onclick=()=>priority(true);
 $('wild').onchange=$('includeFog').onchange=$('includeAmbush').onchange=e=>{

  includeWild=$('wild').checked;includeFog=$('includeFog').checked;includeAmbush=$('includeAmbush').checked;
  updateHuntScope();
 };
 for(const k of ['hunt','route','own','more'])$(k+'Tab').onclick=()=>openPane(k);
 for(const kind of ['首領','小怪','友方','挖掘','']){
  const btn=html('button','',kind||'全部');btn.dataset.kind=kind;
  btn.onclick=()=>selectGroup(kind);$('huntKinds').append(btn);
 }
 $('huntAll').onclick=()=>{
  if(lootFirst){lootSet.clear();for(const b of $('huntResults').children)if(catalogRows.some(r=>r.count&&r.drops.some(d=>d[0]===b.dataset.loot)))lootSet.add(b.dataset.loot);syncLoot();return}
  multi=new Set(results().filter(r=>r.count).map(r=>r.en));wholeKind=false;chooseHunt(null);
 };

 $('lootMapToggle').onclick=()=>setBadgeMode(true);
 $('mapDots').onclick=()=>setBadgeMode(false);
 $('huntNone').onclick=$('huntBadge').onclick=()=>{if(quest)return openQuest(null);lootSet.clear();multi.clear();wholeKind=false;chooseHunt(null)};
 $('huntQuery').oninput=()=>{if(picked)chooseHunt(null);else listHunt()};
 $('huntQuery').onfocus=()=>$('huntQuery').select();
 $('huntQuery').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&!$('batQuest').hidden&&!$('huntResults').children.length)return $('batQuest').click();if(!e.isComposing&&e.key==='Enter')(lootFirst?$('huntResults').children[0]:$('huntResults').children[0]?.children[1])?.click()};
 listHunt();
}
function prepare(){
 
 
 native=legacy.map(r=>{
  const a=window.campaign.regions.find(t=>t.id===r.id);
  const {bounds:[x,y,X,Y]}=a;
  for(const [u,v,en,kind,key,bx,by,stats] of a.bosses){
   const name=bossNames[en]||en;
   bossRows.push({zone:a.zoneCodes[key],id:r.id,en,name,u,v,key,stats,kind,x:bx,y:by,region:r.name,color:colors[en]});
  }
  return {...r,...a,display:displayPath(a.path)};
 });
 for(const r of [...native,...legacy])r.shape=new Path2D(r.path);
 for(const r of legacy)r.hybrid=supplemented(r);
 if(prefs.hybrid===undefined){prefs.hybrid=true;prefs.classic=true}
 prefs.bossLabels??=true;
 $('baseMap').value=prefs.hybrid?'hybrid':prefs.classic?'old':prefs.grid?'grid':'new';
 $('baseMap').onchange=()=>{prefs.hybrid=$('baseMap').value==='hybrid';prefs.classic=prefs.hybrid||$('baseMap').value==='old';prefs.grid=$('baseMap').value==='grid';store();swapMap();render()};
 for(const k of ['suspect','bossLabels']){
  const input=$(k);
  input.checked=!!prefs[k];
  input.onchange=()=>{prefs[k]=input.checked;changed()};
 }
 swapMap();
}
const hit=document.createElement('canvas').getContext('2d');
// v1 backups always keep old coordinates. Map only for display and inverse-map new clicks.
function project(p,from,to){
 if(from===to)return p;
 let best=Infinity,idx=-1;
 for(let i=0;i<from.length;i++){
  const r=from[i],[x,y,X,Y]=r.bounds;
  const dist=Math.hypot(Math.max(0,x-p.x,p.x-X),Math.max(0,y-p.y,p.y-Y));
  if(dist>12)continue;
  if(hit.isPointInPath(r.shape,p.x,p.y,'evenodd')){idx=i;break}
  if(dist<best){best=dist;idx=i}
 }
 if(idx<0)return p;
 const [x,y,X,Y]=from[idx].bounds,[a,b,A,B]=to[idx].bounds;
 return {x:a+(p.x-x)*(A-a)/(X-x),y:b+(p.y-y)*(B-b)/(Y-y)};
}
function showPoint(p){return project(p,legacy,regions)}
function swapMap(){
 bossCache=null;
 regions=prefs.classic&&!$('sweepRegion').value?legacy:native;
 for(const id of ['terrain','regionLabels','passages','portals'])$(id).replaceChildren();
 $('regionJump').options.length=1;
 $('regionJump').value='';
 drawMap();
}
let bossPaintKey='';
function drawBosses(){
 lootMapIcons=prefs.badgeModes?.[displayKey()]!==false;
 $('lootMapToggle').setAttribute('aria-pressed',String(lootMapIcons));
 $('mapDots').setAttribute('aria-pressed',String(!lootMapIcons));
 const layer=$('bossLayer'),list=$('bossList');
 const prevPoints=mapLootPoints;
 drawHunt();
 if(sweep&&prevPoints!==mapLootPoints&&$('sweepRegion').value){
  if($('trip').value==='3')paintSweep();
  else if(sweep.cross)$('targetTrip').disabled=!mapLootPoints.length;
  else $('targetTrip').disabled=!mapLootPoints.some(p=>zoneOf(p)===sweep.region.id);
 }
 const shown=new Map(currentHunts().map(r=>[r.en,r]));
 const rows=bossRows.filter(p=>{
  const row=shown.get(p.en);
  return (!scope||p.id===scope)&&row&&(p.kind===1?row.showWild:p.kind===0?row.showFog:prefs.suspect);
 });
 $('sourceLayer').hidden=!rows.length;
 const labelsOn=prefs.bossLabels&&!lootMapIcons;
 const key=JSON.stringify([regions===native,labelsOn,lootFirst,rows.map(p=>[p.id,p.key,p.en,p.x,p.y])]);
 if(key===bossPaintKey)return;
 bossPaintKey=key;layer.replaceChildren();list.replaceChildren();
 for(const [i,p] of rows.entries()){
  const {x,y}=project(p,native,regions);
  const tag=p.kind===1?'野外':p.kind===0?'遭遇':'待核對';
  const title=p.region+' · '+p.name+' · '+tag+' ('+p.u+', '+p.v+')';
  const g=node('g',{'data-boss':i,'data-x':x,'data-y':y,tabindex:0,role:'button','aria-label':title});
  g.append(node('title',{},title),node('circle',{r:11,fill:'transparent'}),node('path',{d:p.kind===1?'M0 -8L8 0L0 8L-8 0Z':p.kind===0?'M-6 -6H6V6H-6Z':'M0 -8L8 7H-8Z',fill:lootFirst?huntColor(shown.get(p.en)):p.color,stroke:'#102337','stroke-width':1.6}));
  g.record=p;
  if(labelsOn){
   g.prepend(node('line',{stroke:'#d4edff','stroke-width':1,'pointer-events':'none'}));
   const label=node('text',{class:'marker-text','font-size':12});
   label.append(node('tspan',{x:0},p.name));g.append(label);
  }
  layer.append(g);
  const b=html('button','',title);b.onclick=()=>{if(matchMedia('(max-width:720px)').matches)panel(false);focus(x,y,8);details(p)};
  list.append(b);
 }
}

// Per-area routes are in the native map's SVG frame. Keep v1 storage unchanged.
let sweep=null,frame=0,reversed=false;
const playRates=[1,2,3,5,10];
let playRate=3;
function travelSpeed(){
 const mode=$('travelMode').value;
 return mode==='walk'?3.5:mode==='custom'?clamp(+$('walkSpeed').value||5,.1,100):5.25;
}
function setRate(rate){
 playRate=rate;
 $('playRate').textContent=rate+'×';
 $('playRate').setAttribute('aria-label','播放速度 '+rate+' 倍，按一下切換');
}
function clockText(seconds){
 const n=Math.round(seconds);
 return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
}
function initTimeline(speed){
 // Offsets use two SVG units per tile. A teleport consumes time at the same scale.
 sweep.seconds=sweep.len/(2*speed);
 $('playRate').hidden=$('playSweep').hidden=$('sweepSlider').hidden=$('sweepPosition').hidden=!sweep.len;
 $('playSweep').disabled=$('sweepSlider').disabled=!sweep.len;
 showProgress(0,0);
}
function stopSweep(){
 if(frame)cancelAnimationFrame(frame);
 frame=0;$('playSweep').textContent='播放';
}
function showProgress(f,selectedLeg){
 if(!sweep?.legs.length)return;
 const {legs,len,traveller}=sweep;
 sweep.progress=f;
 const pos=len*f;
 let active=0;
 for(let i=0;i<legs.length;i++){
  const l=legs[i],walk=clamp(pos-l.offset,0,l.d);
  if(pos>=l.offset)active=i;
  l.done.setAttribute('stroke-dasharray',walk+' '+(l.d+1));
 }
 if(selectedLeg!==undefined)active=selectedLeg;
 if(sweep.cross&&sweep.active!==active){
  const leg=legs[active];
  legs[sweep.active]?.button?.setAttribute('aria-pressed','false');
  leg.button?.setAttribute('aria-pressed','true');
  $('sweepTitle').textContent='跨區 · '+leg.title+(sweep.partial?' · 部分點位':'');
  if(sweep.follow&&legs[sweep.active]?.id!==leg.id)centerSweep(native.find(r=>r.id===leg.id));
  $('prevLeg').disabled=!legs.slice(0,active).some(l=>l.button);
  $('nextLeg').disabled=!legs.slice(active+1).some(l=>l.button);
  sweep.active=active;
 }
 const {pts,offset}=legs[active];
 let left=Math.max(0,pos-offset),[x,y]=pts[0];
 for(let i=1;i<pts.length;i++){
  const [u,v]=pts[i],d=Math.hypot(u-x,v-y);
  if(d>0&&left<=d){x+=(u-x)*left/d;y+=(v-y)*left/d;break}
  left-=d;x=u;y=v;
 }
 traveller.setAttribute('transform','translate('+x+' '+y+')');
 const waiting=pos>legs[active].offset+legs[active].d+1e-8&&legs[active+1]?.jump;
 const clock=(waiting?'傳送中 · ':'')+clockText(f*sweep.seconds)+' / '+clockText(sweep.seconds);
 if($('sweepClock').textContent!==clock){
  $('sweepClock').textContent=clock;
  $('sweepSlider').setAttribute('aria-valuetext','遊戲時間 '+clock);
 }
 $('sweepSlider').value=Math.round(1000*f);
 $('sweepPosition').textContent=sweep.cross?'':legs.length>1?'第 '+(active+1)+' / '+legs.length+' 段':Math.round(pos/2)+' / '+Math.round(len/2)+' 格';
}
function playSweep(){
 if(!sweep||!sweep.len)return;
 if(frame){stopSweep();return}
 if(sweep.progress===1)showProgress(0,0);
 let last=performance.now();
 $('playSweep').textContent='暫停';
 function tick(now){
  const elapsed=Math.max(0,now-last);
  last=Math.max(last,now);
  const f=Math.min(1,sweep.progress+elapsed*playRate/(1000*sweep.seconds));
  showProgress(f);
  if(f===1){stopSweep();return}
  frame=requestAnimationFrame(tick);
 }
 frame=requestAnimationFrame(tick);
}
function centerSweep(area){
 if(!sweep)return;
 if(!area?.bounds)sweep.follow=false;
 const [x,y,X,Y]=area?.bounds||sweep.region.bounds,rect=map.getBoundingClientRect();
 const zoom=Math.min(Math.max(100,rect.width-56)/(X-x+14),Math.max(90,rect.height-155)/(Y-y+14));
 focus((x+X)/2,(y+Y)/2+18/zoom,zoom/currentFit());
}
let loopAnchor=null;
function rotateLoop(pts){
 if(!loopAnchor||pts.length<3)return pts;
 let best=Infinity,index=0;
 for(let i=0;i<pts.length-1;i++){
  const d=Math.hypot(pts[i][0]-loopAnchor.x,pts[i][1]-loopAnchor.y);
  if(d<best){best=d;index=i}
 }
 return pts.slice(index,-1).concat(pts.slice(0,index+1));
}
// Rasterize even/odd contours at tile centres.
const walkGrids=new Map();
function walkGrid(id){
 if(walkGrids.has(id))return walkGrids.get(id);
 const r=native.find(t=>t.id===id),[l,t,R,B]=r.bounds,w=(R-l)/2+2,h=(B-t)/2+2;
 const open=new Uint8Array(w*h),cuts=Array.from({length:h},()=>[]);
 const key=(x,y)=>Math.round((y-t+1)/2)*w+Math.round((x-l+1)/2);
 const xy=i=>[l-1+2*(i%w),t-1+2*Math.floor(i/w)];
 for(const ring of r.path.split('M').slice(1)){
  const pts=ring.slice(0,-1).split('L').map(v=>v.split(',').map(Number));
  let [a,b]=pts.at(-1);
  for(const [x,y] of pts){
   for(let v=Math.min(b,y)+1;v<Math.max(b,y);v+=2)cuts[(v-t+1)/2].push(a+(v-b)*(x-a)/(y-b));
   a=x;b=y;
  }
 }
 cuts.forEach((xs,row)=>{
  xs.sort((a,b)=>a-b);
  for(let j=0;j<xs.length;j+=2)for(let col=1;col<w-1;col++){
   const x=l-1+2*col;if(x>xs[j]&&x<xs[j+1])open[row*w+col]=1;
  }
 });
 const grid={open,key,xy,w};walkGrids.set(id,grid);return grid;
}
let customStart=null,pickStart=false;
// Test every tile touched by a line between centres, including both sides of a corner.
function clearWalk({open,w},i,j){
 const dx=j%w-i%w,dy=Math.floor(j/w)-Math.floor(i/w);
 const sx=Math.sign(dx),sy=Math.sign(dy)*w,nx=Math.abs(dx),ny=Math.abs(dy);
 if(!open[i]||!open[j])return false;
 for(let x=0,y=0;x<nx||y<ny;){
  const d=(2*x+1)*ny-(2*y+1)*nx;
  if(!d&&(!open[i+sx]||!open[i+sy]))return false;
  if(d<=0){i+=sx;x++}
  if(d>=0){i+=sy;y++}
  if(!open[i])return false;
 }
 return true;
}
function nearestScan(grid,start,remaining,limit,jumps=[],penalty=0){
 const {open,w,xy}=grid,dist=new Float64Array(open.length),prev=new Int32Array(open.length);
 dist.fill(Infinity);dist[start]=0;
 // Skip rows outside the scan radius before computing squared distances.
 const radius=Math.sqrt(limit);
 function covered(x,y){
  for(let j=0;j<remaining.length;j++){
   const p=remaining[j],dy=y-p.cy;
   if(dy>=-radius&&dy<=radius&&(x-p.cx)**2+dy*dy<=limit)return true;
  }
  return false;
 }
 const heap=[[0,start]];
 prev[start]=-1;
 for(const j of jumps)if(open[j]&&dist[j]>penalty){
  dist[j]=penalty;prev[j]=-1;heap.push([penalty,j]);
 }
 while(heap.length){
  const [cost,i]=heap[0],last=heap.pop();
  if(heap.length){
   let k=0;
   while(2*k+1<heap.length){
    let c=2*k+1;
    if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;
    if(last[0]<=heap[c][0])break;
    heap[k]=heap[c];k=c;
   }
   heap[k]=last;
  }
  if(cost>dist[i])continue;
  const [x,y]=xy(i);
  if(covered(x,y)){
   const path=[i];
   while(prev[path.at(-1)]!==-1)path.push(prev[path.at(-1)]);
   // Keep each scan endpoint while skipping unnecessary bends inside this leg.
   const leg=[];
   for(let a=path.length-1;a>0;){
    let b=0;
    while(b<a-1&&!clearWalk(grid,path[a],path[b]))b++;
    leg.push(xy(path[b]));a=b;
   }
   return {i,leg,root:path.at(-1)};
  }
  for(const step of [-1,1,-w,w,-w-1,-w+1,w-1,w+1]){
   const j=i+step,diagonal=Math.abs(step)!==1&&Math.abs(step)!==w;
   const next=cost+(diagonal?Math.SQRT2:1);
   if(!open[j]||next>=dist[j]||(diagonal&&!clearWalk(grid,i,j)))continue;
   dist[j]=next;prev[j]=i;
   let k=heap.length;
   while(k){
    const p=(k-1)>>1;
    if(heap[p][0]<=next)break;
    heap[k]=heap[p];k=p;
   }
   heap[k]=[next,j];
  }
 }
 return null;
}
const zoneOf=p=>p.zone||p.record?.id;
const walkLength=pts=>pts.slice(1).reduce((d,[x,y],i)=>d+Math.hypot(x-pts[i][0],y-pts[i][1])/2,0);
const stationName=index=>String.fromCharCode(65+index);
let targetStyle=2;
const patrolCache=new Map();
function targetWalk(id,rad,style=0,cap=0,penalty=0,origin=customStart){
 const targets=mapLootPoints.filter(p=>zoneOf(p)===id);
 if(!targets.length)return null;
 // Routes depend on native coordinates, not card selection order, images or zoom.
 const cacheKey=JSON.stringify([id,rad,style,cap,penalty,origin,targets.map(p=>[p.cx,p.cy])]);
 if(patrolCache.has(cacheKey))return patrolCache.get(cacheKey);
 const grid=walkGrid(id),{open,key,xy}=grid,limit=(2*rad)**2;
 const stations=window.warps[id]?.starts||[],starts=origin?[origin]:stations;
 const jumps=stations.map(p=>key(...p));
 let best=null,bestCost=Infinity;
 // Always compare the jump heuristic against the same trip made entirely on foot.
 for(const budget of style===2&&cap&&jumps.length?[0,cap]:[0]){
  for(const [index,start] of starts.entries()){
   let here=key(...start),remaining=targets;
   if(!open[here])continue;
   const paths=[[start]];
   while(remaining.length){
    const next=nearestScan(grid,here,remaining,limit,paths.length<=budget?jumps:[],penalty);
    if(!next)break;
    if(next.root!==here)paths.push([xy(next.root)]);
    paths.at(-1).push(...next.leg);here=next.i;
    const [x,y]=xy(here);
    remaining=remaining.filter(p=>(x-p.cx)**2+(y-p.cy)**2>limit);
   }
   if(style===1&&here!==key(...start)){
    const back=nearestScan(grid,here,[{cx:start[0],cy:start[1]}],0);
    if(!back)continue;
    paths[0].push(...back.leg);
   }
   const count=targets.length-remaining.length;
   const distance=paths.reduce((d,p)=>d+walkLength(p),0),cost=distance+(paths.length-1)*penalty;
   if(!best||count>best[1]||count===best[1]&&cost<bestCost){
    best=[distance,count,targets.length,paths[0],origin?'自選':stationName(index),paths];
    bestCost=cost;
   }
  }
 }
 if(!best?.[1])return null;
 if(patrolCache.size>=64)patrolCache.delete(patrolCache.keys().next().value);
 patrolCache.set(cacheKey,best);
 return best;
}
// Keep the existing full-coverage traversal intact and connect its entrance to a road or station.
const stationLinks=new Map();
function approach(id,points,loop,origin=customStart){
 const grid=walkGrid(id),p=points[0],starts=origin?[origin]:window.warps[id]?.starts;
 if(!starts?.length)return null;
 const linkKey=id+'|'+p;
 let line=!origin&&stationLinks.get(linkKey);
 if(!line){
  const nearest=nearestScan(grid,grid.key(...p),starts.map(([cx,cy])=>({cx,cy})),0);
  if(!nearest)return null;
  line=[p,...nearest.leg].reverse();
  if(!origin)stationLinks.set(linkKey,line);
 }
 const letter=stationName(starts.findIndex(([x,y])=>x===line[0][0]&&y===line[0][1]));
 const walk=[...line.slice(0,-1),...points];
 if(loop)walk.push(...line.slice(0,-1).reverse());
 return {walk,letter,extra:walkLength(line)*(loop?2:1)};
}
// The first raw link bypasses Flame and is not confirmed. Use only displayed crossings.
const crossings=[
 ['landing','edge'],['interior','edge'],['ruins','interior'],['garden','idols'],
 ['idols','cave'],['ruins','corrupt'],['corrupt','tunnels'],['tunnels','flame'],
 ['flame','garden'],['cave','vapor']
];
let gates,firstZone='',crossStart=null;
const excludedZones=new Set();
function roadPoint(id,[x,y]){
 const g=walkGrid(id),center=g.key(x,y);
 let pt=null,min=3;
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
  const k=center+dy*g.w+dx;
  if(!g.open[k])continue;
  const [u,v]=g.xy(k),d=Math.hypot(x-u,y-v);
  if(d<min){min=d;pt=[u,v]}
 }
 return pt;
}
function connectionsFrom(start){
 if(!gates){
  gates=new Map(native.map(r=>[r.id,[]]));
  crossings.forEach(([a,b],i)=>{
   const [x,y]=window.campaign.links[i+1];
   const from=roadPoint(a,x),to=roadPoint(b,y);
   if(!from||!to)return;
   gates.get(a).push({id:b,from,to});gates.get(b).push({id:a,from:to,to:from});
  });
 }
 const paths=new Map([[start,[]]]);
 for(const [id,path] of paths)for(const exit of gates.get(id)){
  if(!paths.has(exit.id))paths.set(exit.id,[...path,exit]);
 }
 return paths;
}
function campaignPlan(ids,{targeted,style,reach,cap,penalty,rad,goal}){
 const warp=style===2,pending=new Set(ids),legs=[];
 if(!pending.size)return null;
 // Without a preferred start, begin at an end of the selected subtree.
 const maxRange=id=>{const paths=connectionsFrom(id);return Math.max(...ids.map(z=>paths.get(z)?.length||0))};
 const candidates=ids.filter(id=>window.warps[id]);
 const preferred=pending.has(firstZone)&&window.warps[firstZone]?firstZone:null;
 const first=crossStart?.id||preferred||candidates.sort((a,b)=>maxRange(b)-maxRange(a))[0]||'garden';
 let here=first,point=crossStart?.pt,partial=false;
 const add=(id,pts,jump=false,bridge=false)=>{
  const last=legs.at(-1);
  if(!jump&&!bridge&&last&&!last.bridge&&last.id===id)last.pts.push(...pts.slice(1));
  else legs.push({id,pts:[...pts],jump,bridge});
  here=id;point=pts.at(-1);
 };
 function connect(end){
  const grid=walkGrid(here),s=grid.key(...point);
  const path=nearestScan(grid,s,[{cx:end[0],cy:end[1]}],0);
  if(!path)return false;
  add(here,[point,...path.leg]);return true;
 }
 function travel(to){
  const path=connectionsFrom(here).get(to);
  if(!path)return false;
  for(const gate of path){
   if(!connect(gate.from))return false;
   add(gate.id,[gate.from,gate.to],false,true);
  }
  return true;
 }
 if(!pending.has(first)&&point)add(first,[point]);
 if(!pending.has(first)&&!point){
  // When Flame is the only destination, approach it on foot from a real station.
  const door=connectionsFrom(first).get('flame')[0].from;
  const grid=walkGrid(first),stations=window.warps[first].starts;
  const near=nearestScan(grid,grid.key(...door),stations.map(([cx,cy])=>({cx,cy})),0);
  if(!near)return null;
  point=grid.xy(near.i);
 }
 while(pending.size){
  const routes=connectionsFrom(here);
  const id=[...routes.keys()].find(z=>pending.has(z));
  if(!id)return null;
  pending.delete(id);
  const info=window.warps[id],jump=warp&&!!info&&id!==here;
  if(!jump&&id!==here&&!travel(id))return null;
  const start=jump?null:point;
  let paths;
  if(targeted){
   const plan=targetWalk(id,reach,warp?2:0,cap,penalty,start||null);
   if(!plan)return null;
   partial ||= plan[1]<plan[2];paths=plan[5];
  }else if(warp&&info&&!start){
   const cost=a=>a[0]+penalty*(a[3].length-1);
   paths=info.db[rad+'-'+goal].filter(a=>a[3].length<=cap+1).reduce((a,b)=>cost(a)<=cost(b)?a:b)[3];
  }else{
   const path=window.sweeps[id][rad+'-0-'+goal][3];
   const entry=approach(id,path,false,start||null);
   if(!entry)return null;
   paths=[entry.walk];
  }
  paths.forEach((pts,i)=>add(id,pts,jump||i>0));
 }
 if(style===1&&(!travel(first)||!connect(legs[0].pts[0])))return null;
 return {legs,partial};
}
function crossControls(zones,targeted,style){
 const ids=targeted?zones:native.map(r=>r.id);
 if(ids.length&&ids.every(id=>excludedZones.has(id)))excludedZones.clear();
 $('crossZones').replaceChildren();
 for(const r of native.filter(r=>ids.includes(r.id))){
  const b=html('button','',r.name);
  b.setAttribute('aria-pressed',String(!excludedZones.has(r.id)));
  b.onclick=()=>{
   if(excludedZones.has(r.id))excludedZones.delete(r.id);
   else if(ids.some(id=>id!==r.id&&!excludedZones.has(id)))excludedZones.add(r.id);
   else return;
   paintSweep();centerSweep();
  };
  $('crossZones').append(b);
 }
 $('warpBox').hidden=style!==2;
 $('reverseSweep').hidden=$('loopTip').hidden=true;
 $('autoStart').disabled=$('warpOption').disabled=$('startTools').hidden=false;
 $('autoStart').setAttribute('aria-pressed',String(!crossStart&&!pickStart));
 $('pickStart').setAttribute('aria-pressed',String(!!crossStart||pickStart));
 $('targetTrip').disabled=!targeted&&!zones.length;
 $('targets').hidden=targeted;$('outcome').hidden=false;
 $('targets').replaceChildren();$('stepList').replaceChildren();
 $('warpStats').textContent=$('outcome').textContent='';
 if(!targeted)for(const g of [100,98,95]){
  const b=html('button','',g===100?'全覆蓋':'≥ '+g+'%');
  b.setAttribute('aria-pressed',String(+$('targets').dataset.goal===g));
  b.onclick=()=>{$('targets').dataset.goal=g;paintSweep()};
  $('targets').append(b);
 }
 return ids.filter(id=>!excludedZones.has(id));
}
function paintCampaign(){
 const targeted=$('trip').value==='3',style=targeted?targetStyle:+$('trip').value;
 const rad=+$('radius').value,reach=targeted?rad-+$('marginTiles').value:rad;
 const speed=travelSpeed(),delay=clamp(+$('jumpTime').value,0,120);
 const cap=+$('jumpCap').value,goal=+$('targets').dataset.goal;
 reflectMode();
 const ids=crossControls([...new Set(mapLootPoints.map(zoneOf))],targeted,style);
 const plan=campaignPlan(ids,{targeted,style,rad,reach,goal,cap,penalty:delay*speed});
 const region={id:'cross',bounds:[0,0,W,H]};
 sweep={region,legs:[],len:0,rad,reach,cross:true};
 if(!plan){$('sweepTitle').textContent=ids.length?'無法連接區域':'請選擇目標或區域';return}
 $('prevLeg').hidden=$('nextLeg').hidden=plan.legs.length<2;
 const {legs}=plan,bg=$('sweepFootprint'),fg=$('sweepPath');
 const areas=new Map(),colors=['#ffe085','#8fe4ff','#ff9bc8','#c6aeff','#b3f68a'];
 let len=0,walk=0,jumps=0;
 for(const leg of legs){
  const {id,pts,jump,bridge}=leg,r=native.find(r=>r.id===id);
  if(!areas.has(id)){
   const clip=node('clipPath',{id:'clip-'+id,clipPathUnits:'userSpaceOnUse'});
   clip.append(node('path',{d:r.display,'clip-rule':'evenodd'}));
   const layer=node('g',{'clip-path':'url(#clip-'+id+')'});
   bg.append(clip);
   if(!targeted&&ids.includes(id))bg.append(node('path',{d:r.display,fill:'#dc784e','fill-rule':'evenodd'}));
   bg.append(layer);areas.set(id,{layer,r});
  }
  const {layer}=areas.get(id),[x,y]=pts[0],d=walkLength(pts)*2,path='M'+pts.join('L');
  if(jump){len+=speed*delay*2;jumps++}
  const color=bridge?'#a2ffff':colors[jumps%colors.length];
  if(!bridge)layer.append(d?node('path',{d:path,fill:'none',stroke:'#357a78','stroke-width':4*reach,'stroke-linejoin':'round','stroke-linecap':'round'}):node('circle',{cx:x,cy:y,r:2*reach,fill:'#357a78'}));
  const stroke=(c,w)=>node('path',{d:path,fill:'none',stroke:c,'stroke-width':w,'stroke-linecap':'round','stroke-linejoin':'round','vector-effect':'non-scaling-stroke'});
  const done=stroke('#85ffdb',3),line=stroke(color,3);
  if(bridge)line.setAttribute('stroke-dasharray','4 4');
  if(d)fg.append(stroke('#142637',5),line,done);
  const j=window.warps[id]?.starts.findIndex(([a,b])=>a===x&&b===y)??-1;
  const origin=bridge?'通道':j>=0?'站 '+stationName(j):leg===legs[0]?'自選起點':'移動';
  Object.assign(leg,{offset:len,d,done,title:r.name+' · '+origin});
  len+=d;walk+=d/2;
  if(bridge)continue;
  if(jump||leg===legs[0]){
   fg.append(node('circle',{cx:x,cy:y,r:3.5,fill:color,stroke:'#112434','stroke-width':1.4}),
    node('text',{x,y:y-6,fill:color,stroke:'#102337','stroke-width':2,'paint-order':'stroke','text-anchor':'middle','font-size':8,'font-weight':800},(jumps+1)+(j>=0?'·'+stationName(j):'')));
  }
  const b=html('button','',(jump||leg===legs[0]?(jumps+1)+' · ':'')+leg.title);
  b.style.color=color;
  b.onclick=()=>{
   stopSweep();showProgress(len?leg.offset/len:0,legs.indexOf(leg));
   if(matchMedia('(max-width:720px)').matches)panel(false);
   centerSweep(r);sweep.follow=true;
  };
  leg.button=b;$('stepList').append(b);
 }
 const bounds=[...areas.values()].map(a=>a.r.bounds);
 region.bounds=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...bounds.map(b=>b[i])));
 $('outcome').textContent='移動 '+walk.toFixed(1)+' 格 · 約 '+(walk/speed+delay*jumps).toFixed(1)+' 秒';
 const traveller=radarMarker(rad,reach);
 Object.assign(sweep,{legs,len,traveller,partial:plan.partial});
 initTimeline(speed);
}
function reflectMode(){
 const targeted=$('trip').value==='3',style=targeted?targetStyle:+$('trip').value;
 const press=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
 press('targetTrip',targeted);press('areaTrip',!targeted);
 ['singleTrip','loopTrip','warpOption'].forEach((id,i)=>press(id,i===style));
 ['fastScan','normalScan','safeScan'].forEach((id,i)=>press(id,i*6===+$('marginTiles').value));
 $('safety').hidden=$('marginField').hidden=!targeted;
 $('areaChooser').hidden=!!$('sweepRegion').value;
 $('closeSweep').hidden=!$('sweepRegion').value;
}
function chooseRegion(){
 reflectMode();
 const zones=new Set(mapLootPoints.map(zoneOf)),targeted=$('trip').value==='3';
 $('targetTrip').disabled=!zones.size;
 $('areaButtons').replaceChildren();
 $('crossRoute').hidden=targeted&&zones.size<2;
 for(const r of native){
  if(targeted&&!zones.has(r.id))continue;
  const b=html('button','',r.name);
  b.onclick=()=>{openPane('hunt');switchSweep(r.id)};
  $('areaButtons').append(b);
 }
}
function startPatrol(){
 if(sweep){openPane('route');return}
 const zones=new Set(mapLootPoints.map(zoneOf));
 $('trip').value=zones.size?'3':'2';
 targetStyle=2;
 const zone=scope||(zones.size===1?[...zones][0]:'');
 if(zone)switchSweep(zone);
 else{chooseRegion();openPane('route')}
}
function setPicking(on){
 pickStart=on;$('pickStart').setAttribute('aria-pressed',String(on));
 $('map').classList.toggle('placing',on||mode!=='browse');
 $('autoStart').setAttribute('aria-pressed',String(!on&&!customStart&&!$('autoStart').disabled));
 $('pickStart').textContent=on?'點地圖選起點':'自選起點';
}
function paintSweep(){
 stopSweep();
 $('playRate').hidden=$('playSweep').hidden=$('sweepSlider').hidden=$('sweepPosition').hidden=true;
 $('sweepClock').textContent='';
 const bg=$('sweepFootprint'),fg=$('sweepPath');
 bg.replaceChildren();fg.replaceChildren();$('radarOverlay').replaceChildren();
 const id=$('sweepRegion').value;
 const cross=id==='cross';
 $('prevLeg').hidden=$('nextLeg').hidden=true;
 $('zoneFilter').hidden=!cross;
 $('jumpLabel').textContent=cross?'每區額外傳送上限':'途中傳送上限';
 $('zeroJumps').textContent=cross?'區內不傳送':'不傳送';
 if(!id){sweep=null;return}
 if(cross){paintCampaign();return}
 const reg=native.find(a=>a.id===id),db=window.sweeps[id],info=window.warps[id];
 $('warpOption').disabled=!info;
 if(!info&&$('trip').value==='2')$('trip').value='0';
 const mode=+$('trip').value,warp=mode===2,targeted=mode===3,rad=+$('radius').value,goal=+$('targets').dataset.goal;
 if(!info&&targetStyle===2)targetStyle=0;
 const loop=mode===1||targeted&&targetStyle===1,jumping=warp||targeted&&targetStyle===2;
 const reach=targeted?rad-clamp(+$('marginTiles').value,0,15):rad;
 reflectMode();
 $('targetTrip').disabled=!targeted&&!mapLootPoints.some(p=>zoneOf(p)===id);
 $('warpBox').hidden=!jumping;
 $('loopTip').hidden=mode!==1;
 $('reverseSweep').hidden=warp||targeted;
 $('startTools').hidden=warp;
 if(warp)setPicking(false);
 $('autoStart').disabled=!info;
 $('autoStart').setAttribute('aria-pressed',String(!customStart&&!!info));
 $('pickStart').setAttribute('aria-pressed',String(pickStart||!!customStart));
 $('stepList').replaceChildren();$('warpStats').textContent='';
 const cap=+$('jumpCap').value,delay=clamp(+$('jumpTime').value||0,0,120),speed=travelSpeed();
 const time=a=>a[0]/speed+delay*(a[3].length-1);
 const candidates=g=>info.db[rad+'-'+g];
 const row=g=>warp?candidates(g).filter(a=>a[3].length<=cap+1).reduce((a,b)=>time(a)<=time(b)?a:b):db[rad+'-'+mode+'-'+g];
 $('targets').hidden=targeted;$('outcome').hidden=false;
 const selected=targeted?targetWalk(id,reach,targetStyle,cap,delay*speed):row(goal);
 const points=selected?.[3];
 const ordered=warp||targeted?null:reversed?[...points].reverse():points;
 const entry=ordered?approach(id,loop?rotateLoop(ordered):ordered,loop):null;
 const missingStart=!info&&!customStart;
 if(!selected||ordered&&!entry){
  $('sweepTitle').textContent=reg.name+(missingStart?' · 請自選起點':' · 無可巡點位');
  $('sweepPosition').textContent='';$('sweepSlider').value=0;
  $('targets').replaceChildren();$('outcome').textContent='';
  $('playSweep').disabled=$('sweepSlider').disabled=$('reverseSweep').disabled=true;
  sweep={region:reg,len:0,legs:[]};return;
 }
 const [,count,total]=selected,dist=selected[0]+(entry?.extra||0);
 const paths=warp?points:targeted?selected[5]:[entry.walk];
 const coverage=count===total?'100':(Math.floor(1000*count/total)/10).toFixed(1);
 $('targets').replaceChildren();
 for(const g of targeted?[]:[100,98,95]){
  const b=html('button','',g===100?'全覆蓋':'≥ '+g+'%');
  const proposal=row(g),route=reversed?[...proposal[3]].reverse():proposal[3];
  const link=warp?null:approach(id,loop?rotateLoop(route):route,loop);
  if(warp||link)b.append(html('strong','',(proposal[0]+(link?.extra||0)).toFixed(1)+' 格'));
  b.setAttribute('aria-pressed',String(goal===g));
  b.onclick=()=>{$('targets').dataset.goal=g;paintSweep()};
  $('targets').append(b);
 }
 $('outcome').textContent=(targeted?'':'覆蓋 '+coverage+'% · ')+'移動 '+dist.toFixed(1)+' 格 · 約 '+(dist/speed+delay*(paths.length-1)).toFixed(1)+' 秒';
 const origin=customStart&&!warp?'自選起點':'站 '+(targeted?selected[4]:entry?.letter);
 const title=paths.length>1?'分段傳送':!dist?'原地可掃':loop?'環線':targeted?'目標巡圖':'全區單趟';
 $('sweepTitle').textContent=[reg.name,warp?'':origin,count<total&&targeted?'部分點位':title].filter(Boolean).join(' · ');
 if(warp){
  const base=candidates(goal)[0];
  $('warpStats').textContent='比不傳送少走 '+(base[0]-dist).toFixed(1)+' 格，省 '+(time(base)-time(selected)).toFixed(1)+' 秒。全區 '+info.starts.length+' 站定點聯集覆蓋 '+(Math.floor(1000*info.union[rad]/total)/10)+'%。';
 }
 const clip=node('clipPath',{id:'routeClip',clipPathUnits:'userSpaceOnUse'});
 clip.append(node('path',{d:reg.display,'clip-rule':'evenodd'}));
 bg.append(clip,node('path',{d:reg.display,fill:targeted?'transparent':'#dc784e','fill-rule':'evenodd'}));
 const swept=node('g',{'clip-path':'url(#routeClip)'});
 bg.append(swept);
 const legs=[],colors=['#ffe085','#8fe4ff','#ff9bc8','#c6aeff','#b3f68a'];
 let len=0;
 paths.forEach((pts,i)=>{
  const [x,y]=pts[0],[u,v]=pts.at(-1),path='M'+pts.join('L'),color=colors[i];
  const d=pts.slice(1).reduce((s,[a,b],j)=>s+Math.hypot(a-pts[j][0],b-pts[j][1]),0);
  swept.append(d?node('path',{d:path,fill:'none',stroke:'#357a78','stroke-width':4*reach,'stroke-linejoin':'round','stroke-linecap':'round'}):node('circle',{cx:x,cy:y,r:2*reach,fill:'#357a78'}));
  const stroke=(c,width)=>node('path',{d:path,fill:'none',stroke:c,'stroke-width':width,'stroke-linejoin':'round','stroke-linecap':'round','vector-effect':'non-scaling-stroke'});
  const done=stroke('#85ffdb',3);
  fg.append(stroke('#142637',6),stroke(color,3),done);
  const pin=(cx,cy,fill)=>node('circle',{cx,cy,r:3,fill,stroke:'#122437','stroke-width':1.1});
  if(!loop&&d)fg.append(pin(u,v,'#ff91b7'));
  if(!jumping||customStart&&!i&&!warp)fg.append(pin(x,y,'#69caff'));
  if(i)len+=delay*speed*2;
  const offset=len;
  legs.push({pts,d,offset,done,jump:i>0});len+=d;
  if(jumping){
   const j=info.starts.findIndex(([a,b])=>a===x&&b===y);
   const button=html('button','',(i+1)+' · '+(j<0?'自選':'站 '+stationName(j))+'　'+(d?(d/2).toFixed(1)+' 格':'定點'));
   button.style.color=color;
   button.onclick=()=>{stopSweep();showProgress(len?offset/len:0,i)};
   $('stepList').append(button);
  }
 });
 if(!jumping){
  const pts=paths[0];
  for(const [pt,label,color] of [[pts[0],origin,'#8ceaff'],[pts.at(-1),dist&&!loop?'終':'','#ffadbc']]){
   if(label)fg.append(node('text',{x:pt[0],y:pt[1]-5,fill:color,stroke:'#102337','stroke-width':1.7,'paint-order':'stroke','text-anchor':'middle','font-size':6,'font-weight':800},label));
  }
 }
 if(jumping)info.starts.forEach(([x,y],j)=>{
  const nums=paths.flatMap((p,i)=>p[0][0]===x&&p[0][1]===y?[i+1]:[]);
  const label=String.fromCharCode(65+j)+(nums.length?'·'+nums.join('/'):'');
  fg.append(node('text',{x,y:y-4,fill:nums.length?colors[nums[0]-1]:'#becbd6',stroke:'#102234','stroke-width':2,'paint-order':'stroke','text-anchor':'middle','font-size':6,'font-weight':800},label),node('circle',{cx:x,cy:y,r:2.5,fill:nums.length?'#69caff':'#9baec0',stroke:'#142637'}));
 });
 $('reverseSweep').disabled=!len;
 const traveller=radarMarker(rad,reach);
 sweep={legs,len,traveller,region:reg,reach,rad};initTimeline(speed);
}
function radarMarker(rad,reach){
 const traveller=node('g');
 traveller.append(node('circle',{r:2*rad,fill:'#7beede','fill-opacity':.11,stroke:'#abfff1','stroke-width':1.7,'vector-effect':'non-scaling-stroke'}),node('circle',{r:1.5,fill:'#fff',stroke:'#16344e','stroke-width':.4}));
 if(reach<rad)traveller.append(node('circle',{class:'marginRing',r:2*reach,fill:'none',stroke:'#baffd3','stroke-dasharray':'3 2','stroke-width':.7}));
 $('radarOverlay').append(traveller);return traveller;
}
let restoreWarp=false;
function switchSweep(id){
 closeFog();
 if(sweep?.region.id==='flame'&&id&&id!=='flame'&&restoreWarp){
  if($('trip').value==='3')targetStyle=2;
  else $('trip').value='2';
 }
 restoreWarp=id==='flame'&&($('trip').value==='2'||$('trip').value==='3'&&targetStyle===2);
 if(id==='cross'){
  firstZone=sweep&&!sweep.cross?sweep.region.id:scope;
  excludedZones.clear();
  if(quest)openQuest(null);
 }
 customStart=crossStart=null;setPicking(false);
 loopAnchor=null;const was=!!sweep;
 $('sweepRegion').value=id;reversed=false;
 $('sweepSettings').hidden=$('sweepPanel').hidden=!id;
 $('quickText').textContent=id?'巡圖設定':'開始巡圖';
 $('baseMap').disabled=!!id;
 $('baseMap').value=id?'new':prefs.hybrid?'hybrid':prefs.classic?'old':prefs.grid?'grid':'new';
 $('sweepPanel').parentElement.classList.toggle('sweeping',!!id);

 if(id)setMode('browse');
 sweep=null;
 if(!!id!==was){
  swapMap();render();
 }
 if(id==='cross'&&scope){
  scope=$('zonePick').value='';updateHuntScope();
 }else if(id&&scope&&scope!==id&&!quest){
  scope=$('zonePick').value=id;
  updateHuntScope();
 }
 paintSweep();
 if(!id&&huntPane==='route')openPane('hunt');
 if(id&&id!=='cross'&&!window.warps[id]&&!customStart)setPicking(true);
 if(id&&matchMedia('(max-width:720px)').matches)panel(false);
 requestAnimationFrame(()=>id?centerSweep():fit());
}
function bindSweep(){
 $('pickStart').onclick=()=>{setPicking(!pickStart);if(pickStart)toast('點選道路作為起點');if(pickStart&&matchMedia('(max-width:720px)').matches)panel(false)};
 for(const [key,dir] of [['prevLeg',-1],['nextLeg',1]])$(key).onclick=()=>{
  if(!sweep?.cross)return;
  for(let i=sweep.active+dir;sweep.legs[i];i+=dir){
   const button=sweep.legs[i].button;
   if(button){button.onclick();break}
  }
 };
 $('crossRoute').onclick=()=>{openPane('hunt');switchSweep('cross')};
 $('autoStart').onclick=()=>{customStart=crossStart=null;firstZone='';setPicking(false);paintSweep()};
 for(const r of native)$('sweepRegion').add(new Option(r.name,r.id));
 $('targets').dataset.goal='100';
 $('sweepRegion').onchange=()=>{
  const id=$('sweepRegion').value;
  switchSweep(id);
  if(!id){if(!mapLootPoints.length)$('trip').value='2';chooseRegion();openPane('route')}
 };
 $('quickRoute').onclick=startPatrol;
 $('routeBack').onclick=()=>openPane('hunt');
 $('finishMark').onclick=()=>setMode('browse');
 $('closeSweep').onclick=$('exitSweep').onclick=()=>switchSweep('');
 $('radius').value=prefs.radar===30?'30':'32';
 $('marginTiles').value=String(clamp(Math.round(prefs.marginTiles??6),0,15));
 const applyMargin=n=>{
  prefs.marginTiles=clamp(Math.round(n),0,15);
  $('marginTiles').value=String(prefs.marginTiles);store();paintSweep();
 };
 $('marginTiles').onchange=()=>applyMargin(+$('marginTiles').value);
 ['fastScan','normalScan','safeScan'].forEach((k,i)=>$(k).onclick=()=>applyMargin(i*6));
 $('radius').onchange=()=>{prefs.radar=+$('radius').value;store();paintSweep()};
 $('trip').onchange=()=>{if(sweep)paintSweep();else chooseRegion()};
 $('targetTrip').onclick=()=>{if($('trip').value!=='3')targetStyle=+$('trip').value;$('trip').value='3';$('trip').onchange()};
 $('areaTrip').onclick=()=>{if($('trip').value==='3')$('trip').value=String(targetStyle);$('trip').onchange()};
 ['singleTrip','loopTrip','warpOption'].forEach((k,i)=>$(k).onclick=()=>{
  restoreWarp=false;
  if($('trip').value==='3')targetStyle=i;
  else $('trip').value=String(i);
  paintSweep();
 });
 $('jumpCap').onchange=paintSweep;
 $('travelMode').value=['ride','walk','custom'].includes(prefs.travelMode)?prefs.travelMode:'ride';
 $('customSpeed').hidden=$('travelMode').value!=='custom';
 $('walkSpeed').value=String(clamp(Number(prefs.customSpeed)||5,.1,100));
 $('travelMode').onchange=()=>{
  prefs.travelMode=$('travelMode').value;
  $('customSpeed').hidden=prefs.travelMode!=='custom';
  store();paintSweep();
 };
 $('walkSpeed').onchange=()=>{
  const el=$('walkSpeed');
  prefs.customSpeed=clamp(el.value===''?5:Number(el.value),.1,100);
  el.value=String(prefs.customSpeed);store();paintSweep();
 };
 $('jumpTime').onchange=()=>{
  const el=$('jumpTime');el.value=clamp(Number(el.value)||0,0,120);paintSweep();
 };
 setRate(playRates.includes(prefs.playRate)?prefs.playRate:3);
 $('playRate').onclick=()=>{
  setRate(playRates[(playRates.indexOf(playRate)+1)%playRates.length]);
  prefs.playRate=playRate;store();
 };
 $('reverseSweep').onclick=()=>{reversed=!reversed;paintSweep()};
 $('playSweep').onclick=playSweep;
 $('sweepSlider').oninput=()=>{stopSweep();showProgress(+$('sweepSlider').value/1000)};
 $('locateSweep').onclick=()=>{if(matchMedia('(max-width:720px)').matches)panel(false);requestAnimationFrame(centerSweep)};
}

async function init(){warmInitialArt();load();bind();try{legacy=await decode();prepare();bindSweep();bindHunt();ready=true;render();fit();
 if(globalThis.location?.search==='?loot=boomer'){
  $('byLoot').onclick();lootSet.add('Boomer Tail');syncLoot();
  if(matchMedia('(max-width:720px)').matches)panel(false);
 }
 if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});}catch(e){$('status').textContent='地圖載入失敗：'+e.message;$('add').disabled=true;$('quickAdd').disabled=true;console.error(e)}}
init();
})();
