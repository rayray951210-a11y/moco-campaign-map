const fs=require('fs'),assert=require('assert');
global.window=global;require('./routes.js');require('./warp.js');require('./hunt.js');global.requestAnimationFrame=f=>{f();return 1};global.cancelAnimationFrame=()=>{};require('./map-data.js');require('./campaign.js');require('./patrol.js');
require('./fog-sites.js');
// Load the production display numbering and exercise the smooth patrol paths.
require('./mainline-data.js');require('./mainline-story.js');
require('./mainline.js');
require('./mainline-transfers.js');global.location={search:''};global.addEventListener=()=>{};
class Elem extends require("./research/svg-path.cjs"){
 closest(tag){if(tag==="label")return this.label??=new Elem}
 close(){this.open=false} show(){this.open=true} showModal(){this.open=true}
 constructor(){super();this.children=[];this.dataset={};this.classList={add(){},remove(){},toggle(){},contains(){return false}};this.style={};this.value='';this.options=this.children}
 append(...a){this.children.push(...a)}add(a){this.append(a)}prepend(a){this.children.unshift(a)}
 replaceChildren(...a){this.children.splice(0,Infinity,...a)}
 setAttribute(k,v){this[k]=v;if(k.startsWith('data-'))this.dataset[k.slice(5)]=v}
 getAttribute(k){return this[k]}
 querySelector(t){return this.children.find(e=>e.class===t.slice(1)||e.tag===t)}
 cloneNode(){return Object.assign(new Elem(),{src:this.src,alt:this.alt,width:this.width,height:this.height})}
 addEventListener(){}getComputedTextLength(){return 36}
 getBoundingClientRect(){return {width:1100,height:800,left:0,top:0}}
 getContext(){const noop=()=>{};return {clip:noop,save:noop,restore:noop,clearRect:noop,setTransform:noop,beginPath:noop,arc:noop,fill:noop,stroke:noop,strokeText:noop,fillText:noop,drawImage:noop,moveTo:noop,lineTo:noop,closePath:noop,rect:noop,isPointInPath:(p,x,y)=>p.r.reduce((z,r)=>r.reduce((a,[u,v],i)=>{let [l,b]=r[(i+1)%r.length];return a^((v>y)!=(b>y)&&x<(l-u)*(y-v)/(b-v)+u)},z),0)}}
}
global.Path2D=class{constructor(s){this.r=s.split('M').slice(1).map(t=>t.slice(0,-1).split('L').map(a=>a.split(',').map(Number)))}}
const els={};for(const m of fs.readFileSync('index.html','utf8').matchAll(/id="([^"]+)"/g))els[m[1]]=new Elem();
els.mainline.hidden=true;
global.document={createElementNS:(ns,tag)=>Object.assign(new Elem(),{tag}),createElement:()=>new Elem(),getElementById:k=>els[k],addEventListener(){}};
global.Option=Elem;global.ResizeObserver=class{observe(){}};
global.IntersectionObserver=class{
 constructor(cb){this.cb=cb;this.targets=new Set()}
 observe(el){this.targets.add(el)}unobserve(el){this.targets.delete(el)}disconnect(){this.targets.clear()}
 enter(el){assert(this.targets.has(el));el.isConnected=true;this.cb([{target:el,isIntersecting:true}])}
};
global.localStorage={getItem(){},setItem(){}};global.matchMedia=()=>({matches:false});
const {Worker:Thread}=require('node:worker_threads');
const idle=[];
if(process.argv.includes('--performance')){
global.requestIdleCallback=fn=>idle.push(fn);
global.Worker=class {
 constructor(url){
  assert(fs.readFileSync('sw.js','utf8').includes(url));
  this.worker=new Thread(`
   const {parentPort}=require('node:worker_threads');
   global.WorkerGlobalScope=class {};
   global.self=new WorkerGlobalScope();
   self.postMessage=data=>parentPort.postMessage(data);
   require('./patrol.js');
   parentPort.on('message',data=>self.onmessage({data}));
  `,{eval:true});
  this.worker.on('error',e=>{throw e});
  this.worker.on('message',data=>this.onmessage({data}));
 }
 terminate(){this.worker.terminate()}
 postMessage(data){this.worker.postMessage(data)}
};
}
let src=fs.readFileSync('app.js','utf8');
eval(src.replace('init();\n})();',`init().then(()=>{
 assert(ready);
 if(process.argv.includes('--performance'))return checkPerformance();
 async function checkPerformance(){
const waitJob=async()=>{
 while(runningJob)await new Promise(resolve=>routeWorker.worker.once('message',resolve));
};

 $('sweepPanel').parentElement=new Elem();
 $('radius').value='32';$('jumpTime').value='3';$('jumpCap').value='4';
 try{
  $('quickRoute').onclick();$('crossRoute').onclick();
  while(idle.length){idle.shift()();await waitJob()}
  assert.equal(routeResults.size,2);
  const points=()=>sweep.legs.map(l=>[l.id,l.jump,l.pts]);
  const initial=new Map();
  for(const kind of ['小怪','']){
   const start=performance.now();selectGroup(kind);
   console.log(kind||'全部','cached selection ms',(performance.now()-start).toFixed(2));
   assert(!runningJob&&sweep.legs.length,'preset must match actual selection');
   initial.set(kind,points());
   const idList=[...new Set(mapLootPoints.map(zoneOf))];
   const plan=planner.solve({ids:idList,zones:targetZones(mapLootPoints),options:crossOptions()});
   assert.deepStrictEqual(points(),plan.legs.map(l=>[l.id,l.jump,l.pts]));
   console.log(mapLootPoints.length,sweep.legs.length,sweep.seconds);
  }
  const before=sweep,painted=lootBadges,viewBox=map.getAttribute('viewBox');
  const badge=lootBadges.find(p=>p.label);
  assert(badge);
  for(let i=0;i<12;i++){camera.x+=2/scale;view(true,true)}
  assert.equal(map.getAttribute('viewBox'),viewBox);assert.strictEqual(lootBadges,painted);
  assert(Math.abs(panX+24)<1e-6);assert.equal(hitBadge(badge.x-24,badge.y)?.record,badge.record);
  paintLootMap();assert.equal(hitBadge(badge.label.x-24,badge.label.y)?.record,badge.record);
  camera.y+=120/scale;view(true,true);
  assert.notEqual(map.getAttribute('viewBox'),viewBox);assert.equal(panY,0);
  assert.equal(map.getAttribute('viewBox'),$('radarOverlay').getAttribute('viewBox'));
  view();assert.strictEqual(sweep,before);
  const brush=$('lootCanvas').getContext('2d');
  let redraws=0;brush.clearRect=()=>redraws++;$('lootCanvas').getContext=()=>brush;
  for(let i=0;i<100;i++){camera.x+=3/scale;view(true,true)}
  view();assert(redraws>1&&redraws<=6);
  console.log('300 px pan and settle, canvas repaints',redraws);
  routeResults.clear();
  $('safeScan').onclick();assert(runningJob);assert(!sweep.legs.length);
  selectGroup('小怪');$('normalScan').onclick();assert(nextJob);
  await waitJob();assert.deepStrictEqual(points(),initial.get('小怪'));
  $('safeScan').onclick();assert(runningJob);
  $('exitSweep').onclick();await waitJob();assert.equal(sweep,null);
  $('quickRoute').onclick();$('crossRoute').onclick();await waitJob();
  $('sweepRegion').value='garden';$('sweepRegion').onchange();await waitJob();
  assert(sweep.legs.length&&!sweep.cross);
  assert(!workerFailed);
  routeResults.clear();selectGroup('');assert(runningJob);
  routeWorker.onerror();await Promise.resolve();assert(workerFailed&&sweep.legs.length);
  console.log('PASS worker, stale jobs, exit, fallback, pan, rebase and hit testing');
 }finally{routeWorker?.terminate()}
}

 assert.equal($('bossLayer').children.length,29);assert(!lootFirst&&lootBadges.length&&lootBadges.every(p=>p.en));assert(!els.rates&&!els.boomerStats);
 const checkOverview=(n,s=1020/1100)=>{
  const old=lootBadges;
  const a=lootBadges=chooseLootBadges(mapLootPoints,-300,-20,s,1620,1020);
  assert.equal(a.length,n);assert.equal(new Set(a.map(p=>p.record)).size,n);
  for(const p of a){
   assert.equal(p.label?.name,p.record.name,p.name);
   assert.equal(hitBadge(p.x,p.y)?.record,p.record);
   assert.equal(hitBadge(p.label.x,p.label.y)?.record,p.record);
   for(const q of a)if(p!==q){
    assert(Math.hypot(p.x-q.x,p.y-q.y)>p.r+q.r);
    assert(Math.abs(p.label.x-q.label.x)>p.label.half+q.label.half||Math.abs(p.label.y-q.label.y)>=19);
   }
  }
  lootBadges=old;
 };
 checkOverview(29);checkOverview(29,.8);
 prefs.bossLabels=false;paintLootMap();assert(lootBadges.every(p=>!p.label));
 prefs.bossLabels=true;paintLootMap();
 console.log('Boss icons, labels, separation and hit targets OK');
 assert.equal(colors.Spirit,colors.Gardener);assert.equal(new Set(Object.values(colors)).size,36);
 for(const r of catalogRows.filter(r=>!r.special)){
  assert(colors[r.en]);
  const [url,scale,x,y]=window.huntData.modelArt[r.en];
  assert(url.includes('/'+r.en.toLowerCase().replaceAll(' ','-')+'/1x.webp?v='));
  assert(scale>=1&&scale<=2.1&&Number.isFinite(x)&&Number.isFinite(y));
 }
 assert.equal(Object.keys(window.huntData.modelArt).length,37);
 const snapshotHunt=backup(),allRows=[...catalogRows];
 const findRow=en=>catalogRows.find(r=>r.en===en);
 const fog=on=>{$('includeFog').checked=on;$('includeFog').onchange()};
 const query=(q,num)=>{$('huntQuery').value=q;$('huntQuery').oninput();assert.equal($('huntResults').children.length,num,q)};
 assert(!includeFog);assert.equal(findRow('Drog').count,692);assert.equal(findRow('Slasher').count,156);
 for(const line of ['暴食魔 暴食魔鱗片','爆爆獸 爆爆獸尾巴','衝擊怪 衝擊怪號角','跳跳龍 跳跳龍翅膀','薩滿 薩滿寶珠','噴火怪 噴火怪尖牙','雜耍怪 雜耍怪珠寶','大紅怪 紅拳','粉碎怪 粉碎怪手鐲','巨型爆爆獸 巨型爆爆獸眼球','巨型噴火怪 憤怒牙齒','強壯精靈 精靈圖騰','神殿舞者 神殿遺物','活潑精靈 士兵面具','砍伐怪 砍伐怪之劍','長矛跳跳龍 槍頭','冰霜破壞獸 冰霜號角','甦醒巨像 雕像碎片','跳跳龍老媽 大型翅膀','毀滅者 毀滅者眼球','咀嚼者 金色徽章','劇毒花朵 劇毒種子','劇毒花叢 劇毒種子','毒性樹苗 劇毒種子','植物嫩芽 嫩芽外殼','憤怒根蔓 無戰利品','暴走藤蔓 藤蔓嫩芽','巨型衝擊怪 巨型號角','墮落精靈 殘破面具','精靈 精靈圍巾','長鼻子 長鼻子眉毛','精靈牢籠 無戰利品','混沌大老爹 無戰利品','混沌墮落精靈 無戰利品','混沌粉碎怪 無戰利品']){
  const [name,loot]=line.split(' ');assert.equal(catalogRows.find(r=>r.name===name).loot,loot,name);
 }
 for(const en of ['Hefty Spirit','Plump Spirit','Shrine Dancer','Spirit'])assert.equal(findRow(en).kind,'友方');
 const paths=()=>$('huntLayer').children.filter((t,i)=>i%3===2).flatMap(g=>g.children).filter(t=>t.dataset.points);
 const pointCount=()=>paths().reduce((s,p)=>s+p.d.split('M').length-1,0);
 query('精靈圍巾',2);$('huntAll').onclick();assert.equal(screenPoints.length,29);
 chooseHunt(findRow('Spirit'));assert.deepEqual(picked.spots.ruins,[[832,750],[824,734],[916,718],[890,716]]);
 $('huntAreas').children.at(-1).onclick();assert.equal(picked.en,'Gardener');assert.equal(picked.count,25);
 selectGroup('');assert.equal(screenPoints.length,2208);assert.equal(pointCount(),2208);assert.equal(screenPoints.filter(p=>!p.name.startsWith('編年史篇章 · ')).length,2207);
 for(const s of [.6,1.5,4,12,24]){const boss={record:{},kind:"boss",cx:1,cy:1,en:"Boss",drop:["A"]},mob={kind:"normal",cx:1,cy:1,en:"Mob",drop:["B"]};assert(badgeRadius(boss,s)>badgeRadius({...mob,cluster:true},s));assert.deepEqual(badgeLayout([mob,boss],s).map(p=>p.kind),["boss"])}
 const wide=badgeLayout(mapLootPoints,.8),detail=badgeLayout(mapLootPoints,4);
 assert(wide.some(p=>p.cluster));assert(detail.length>wide.length);
 const overlap=(left,top)=>chooseLootBadges(mapLootPoints,left,top,1,600,500).filter(p=>p.cx>300&&p.cx<580&&p.cy>200&&p.cy<480).map(p=>[p.cx,p.cy,p.en,p.kind]);
 const stable=overlap(0,0),cached=layoutCache;assert(stable.length);
 for(let dx=0;dx<=280;dx+=7){assert.deepEqual(overlap(dx,dx/2),stable);assert.strictEqual(layoutCache,cached)}
 assert(chooseLootBadges([{cx:0,cy:5,en:'Drog',kind:'normal'}],5,0,1,100,100).length);
 console.log('Pan stable, overview/detail',wide.length,detail.length);
 const grouped=results();
 for(const drop of window.huntData.drops){
  const indices=grouped.map((r,i)=>r.drops.includes(drop)?i:-1).filter(i=>i>=0);
  if(indices.length)assert.equal(indices.at(-1)-indices[0]+1,indices.length,'shared loot adjacency '+drop[0]);
 }
 const rowsNoLoot=grouped.filter(r=>!r.drops.length);
 assert.deepEqual(grouped.slice(-rowsNoLoot.length),rowsNoLoot);
 assert(paths().length<60);const firstPath=paths()[0];drawHunt();assert.strictEqual(paths()[0],firstPath);
 console.log('all',screenPoints.length,'batched paths',paths().length);
 const raf=global.requestAnimationFrame;let frames=[];global.requestAnimationFrame=f=>frames.push(f);
 for(let i=0;i<20;i++){camera.x++;view(true)}
 assert.equal(frames.length,1);frames[0]();global.requestAnimationFrame=raf;fit();
 $('huntKinds').children[1].onclick();
 assert.equal(currentHunts().length,16);assert.equal(screenPoints.length,2077);assert.equal($('bossLayer').children.length,0);
 const flip=(i,on)=>{const el=$('huntResults').children[i].children[1];el.onclick();assert.strictEqual($('huntResults').children[i].children[1],el,'selection must not rebuild tile')};
 flip(0,false);assert.equal(currentHunts().length,15);
 $('huntNone').onclick();assert.equal(screenPoints.length,0);flip(0,true);flip(1,true);assert.equal(currentHunts().length,2);
 $('huntKinds').children[2].onclick();fog(true);assert.equal(currentHunts().filter(r=>r.fogOnly).length,2);
 $('wild').checked=false;$('wild').onchange();assert.equal(currentHunts().length,2);
 $('wild').checked=true;$('wild').onchange();fog(false);selectGroup('首領');
 query('紅拳',1);$('huntResults').children[0].children[0].onclick();assert.equal(picked.count,5);assert.equal($('bossLayer').children.length,5);
 fog(true);assert.equal(picked.count,10);assert.equal(findRow('Drog').count,693);assert.equal(findRow('Slasher').count,157);
 fog(false);assert.equal(picked.count,5);
 query('劇毒種子',3);$('huntResults').children[0].children[0].onclick();const initial=picked.en;
 $('huntResults').children[1].children[0].onclick();assert.notEqual(picked.en,initial);
 query('精靈圖騰',1);$('huntResults').children[0].children[0].onclick();assert(picked.fogOnly);assert(picked.filteredDetail);assert.equal(picked.count,0);assert.equal(screenPoints.length,0);fog(true);assert.equal(picked.count,2);
 assert.deepEqual(picked.rooms.tunnels.map(z=>z.id),['fog9','fog11']);
 query('神殿遺物',1);$('huntResults').children[0].children[0].onclick();
 assert.equal(picked.count,2);assert.deepEqual(picked.rooms.landing[0].pillars,[[324,918]]);assert.equal(picked.rooms.vapor[0].pillars.length,1);fog(false);assert(picked.filteredDetail);assert.equal(picked.count,0);
 query('毒性樹苗',1);$('huntResults').children[0].children[0].onclick();assert.equal(picked.count,0);
 assert(!includeFog);query('藤蔓嫩芽',1);$('huntResults').children[0].children[0].onclick();
 assert(picked.filteredDetail);assert.equal(picked.count,0);assert.equal($('bossLayer').children.length,0);fog(true);assert(picked.count>0);assert.equal($('bossLayer').children.length,picked.count);fog(false);
 query('紅拳',1);$('huntResults').children[0].children[0].onclick();assert.equal(picked.count,5);
 fog(false);query('巨型翅膀',2);query('Toxic Seed',3);query('跳跳龍',4);query('暴走藤蔓',1);query('shaman orb',1);
 $('huntResults').children[0].children[0].onclick();assert.equal(picked.en,'Shaman');assert.equal(picked.count,31);
 assert.equal($('huntAreas').children.length,3);
 assert.equal(screenPoints.length,31);assert.equal(pointCount(),31);
 for(const on of [true,false]){fog(on);for(const r of catalogRows){
  chooseHunt(r);assert.equal($('huntAreas').children.length,new Set([...r.areas.map(([id])=>id),...Object.keys(r.fogAreas)]).size+Number(['Spirit','Gardener'].includes(r.en)));
  if(r.kind==='首領')assert.equal($('bossLayer').children.length,r.count);
  else if(!Object.keys(r.rooms).length){assert.equal(screenPoints.length,r.count);assert.equal(pointCount(),r.count)}
 }
 }
 for(const z of native){
  $('zonePick').value=z.id;$('zonePick').onchange();
  for(const on of [true,false]){
   fog(on);assert(currentHunts().every(t=>t.areas.every(a=>a[0]===z.id)));
   assert($('bossLayer').children.every(g=>g.record.id===z.id));
   assert.equal($('bossLayer').children.length,bossRows.filter(t=>t.id===z.id&&(t.kind===1||on&&t.kind===0)).length);
  }
 }
 console.log('11 regions OK');
 assert.deepEqual(window.huntData.rooms['Hefty Spirit'].tunnels.map(a=>[a.allies,a.targets]),[[3,18],[1,1]]);
 assert.equal(stories.flatMap(s=>s.steps).length,27);
 assert($('artMode').checked);
 for(const [i,s] of guides.entries()){
  $('storyPick').value=String(i);$('storyPick').onchange();
  assert.equal(quest,targetOf(s.steps[0]));
  for(const [j,t] of s.steps.entries()){
   $('storySteps').children.filter(el=>el.className==='storyRow')[j].onclick();
   assert.equal(quest,targetOf(t));assert.equal(scope,s.zone);
   assert.equal($('questLayer').children.length,Number(t.q!=null||!!t.rings.length));
   const done=()=>$('storySteps').children.find(el=>el.className==='stepCard').children[0].onclick();
   done();assert(completed.has(t.key));
   if(s.steps[j+1])assert.equal(quest,targetOf(s.steps[j+1]));
   openQuest(targetOf(t));done();assert(!completed.has(t.key));
  }
 }
 $('storyClear').onclick();assert.equal(quest,null);
 const priorCam={...camera};
 $('byLoot').onclick();fog(true);$('huntResults').children[0].onclick();
 const beforeLoot=[...lootSet],beforeN=$('huntResults').children.length;
 openQuest(quests[0]);openQuest(quests[2]);$('storyPanel').open=false;
 assert(!$('storyClear').hidden);$('storyClear').onclick();
 assert(lootFirst);assert.deepEqual([...lootSet],beforeLoot);assert.equal($('huntResults').children.length,beforeN);assert.deepEqual(camera,priorCam);
 $('byMob').onclick();selectGroup('首領');
 assert.equal(quests.length,12);
 assert.equal(quests.filter(q=>q.radius).length,7);
 assert.equal(window.huntData.drops.filter(d=>window.huntData.art[d[0]]).length,28);
 $('artMode').checked=true;
 const artRow=en=>allRows.find(r=>r.en===en);
 artCache.clear();artObserver.disconnect();const originalCreate=document.createElement;let testImg,requests=0;
 document.createElement=tag=>tag==='img'?(requests++,testImg=new Elem()):originalCreate(tag);
 const slasher=mobArt(artRow('Slasher')),model=slasher.children[0],loot=slasher.children[1].children[0];
 assert.equal(requests,0,'offscreen model and loot must not request');
 artObserver.enter(model);assert(testImg.src.includes('/still/monster/slasher/1x.webp'));testImg.onload();assert.equal(model.children[0],testImg);
 artObserver.enter(loot);assert(testImg.src.includes('/icon/material/slasher-blade/96.webp'));testImg.onload();assert.equal(loot.children[0],testImg);
 const beforeLootMode=requests;const dropTile=artTile('Slasher Blade',artRow('Slasher').drops[0]);assert.equal(dropTile.children.length,1);assert.equal(requests,beforeLootMode);
 for(const en of ['Chaos Corrupt Spirit','Chaos Smasher','Chaos Papa']){
  const tile=mobArt(artRow(en));assert.equal(tile.children.length,1,'no invented loot');const slot=tile.children[0];
  assert.equal(slot.textContent,'✦');artObserver.enter(slot);assert(testImg.src.includes('/api/art/still/boss/chaos-'));testImg.onload();assert.equal(slot.children[0],testImg);
 }
 const beforeRequests=requests;
 const first=mobArt(artRow('Toxic Bloom')).children[0],second=mobArt(artRow('Toxic Blossom')).children[0];
 artObserver.enter(first);artObserver.enter(second);assert.equal(requests,beforeRequests+1);
 assert(testImg.src.includes('/1x.webp?v='));testImg.onload();assert.equal(second.children.length,1);
 const third=mobArt(artRow('Toxic Bloom')).children[0];assert.equal(third.children.length,1);assert.equal(requests,beforeRequests+1);
 const missing=mobArt(artRow('Drog')).children[0];artObserver.enter(missing);testImg.onerror();assert.equal(missing.children.length,0);assert(missing.textContent);
 $('artMode').checked=false;const noArt=mobArt(artRow('Juggler')).children[0];assert.equal(noArt.children.length,0);assert(!artObserver.targets.has(noArt));assert.equal(requests,beforeRequests+2);
 // Excavation art is genuinely local WebP from player captures, not a monster model.
 const ea=window.huntData.excavationArt;
 assert.equal(Object.keys(ea).length,3);
 let artBytes=0;
 for(const url of Object.values(ea)){
  assert(url.startsWith('data:image/webp;base64,'));
  const bytes=Buffer.from(url.split(',')[1],'base64');
  assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');artBytes+=bytes.length;
 }
 assert(artBytes<15000);
 $('artMode').checked=true;
 const annalsRow=artRow('Annals Excavation'),artStart=requests,annalsCard=mobArt(annalsRow);
 const detector=annalsCard.children[0],chapter=annalsCard.children[1].children[0];
 artObserver.enter(detector);assert.equal(testImg.src,ea.detectorModel);testImg.onload();
 artObserver.enter(chapter);assert.equal(testImg.src,ea.annalsIcon);testImg.onload();
 const annalsLoot=artTile('Chapter of the Annals',annalsRow.drops[0]);
 assert.equal(annalsLoot.children[0].src,ea.annalsIcon);assert.equal(requests,artStart+2);
 showExcavationArt(annalsRow);assert(!$('huntArt').hidden);assert.equal($('huntArt').children.length,3);
 assert.equal(testImg.src,ea.detectorIcon);testImg.onload();assert.equal(requests,artStart+3);
 $('artMode').checked=false;showExcavationArt(annalsRow);assert($('huntArt').hidden);assert.equal($('huntArt').children.length,0);
 assert.deepEqual(warps.ruins.starts.at(-1),[862,814]);assert.equal(warps.idols.starts.length,6);assert.equal(destinationLabel('ruins',3),'東側傳送門');
 const noLocal=mobArt(annalsRow);assert.equal(noLocal.children[0].textContent,'探');assert.equal(noLocal.children[0].children.length,0);
 assert(!artObserver.targets.has(noLocal.children[0]));assert.equal(requests,artStart+3);
 console.log('Excavation local WebP, both card modes, detail art, art toggle and shared cache OK');
 document.createElement=originalCreate;
 // A returning camera/layer selection must not throw or rebuild unchanged data.
 $('regionJump').value='garden';$('regionJump').onchange();$('regionJump').value='';$('regionJump').onchange();assert.equal(camera.z,1);
 const bossNodes=[...$('bossLayer').children];drawBosses();assert.deepEqual($('bossLayer').children,bossNodes);
 setMode('move');openPane('hunt');assert.equal(mode,'browse');
 console.log('37 models, grouped loot, lazy model/loot requests, hash cache, layer reuse, full map jump OK');

 for(const q of quests){openQuest(q);assert.equal($('questLayer').children.length,1);assert(!JSON.stringify($('questLayer').children).includes('NaN'));assert.equal(scope,q.zone)}
 openQuest(null);assert.equal($('questLayer').children.length,0);
 query('精靈球棒',0);assert(!$('batQuest').hidden);$('batQuest').onclick();
 assert.equal(scope,'tunnels');assert.equal(picked.en,'Slasher');
 $('zonePick').value='garden';$('zonePick').onchange();assert.equal(new Set(currentHunts().map(t=>t.kind)).size,3);assert(currentHunts().every(t=>t.areas.every(a=>a[0]==='garden')));
 $('huntNone').onclick();
 $('includeAmbush').checked=false;fog(true);$('wild').checked=false;$('wild').onchange();selectGroup('小怪');
 assert.equal(results().length,6);assert.equal(currentHunts().length,0);assert.equal(findRow('Toxic Bloom').fogAreas.garden,13);
 const bloom=$('huntResults').children.find(g=>g.dataset.mob==='Toxic Bloom');bloom.children[1].onclick();
 assert.equal(picked.en,'Toxic Bloom');assert.equal(picked.count,0);assert.equal(screenPoints.length,0);assert.equal(currentHunts().length,0);assert($('huntBadge').hidden);assert($('huntGuide').textContent.includes('神聖花園'));
 $('byLoot').onclick();const seed=$('huntResults').children.find(b=>b.dataset.loot==='Toxic Seed');assert(seed);seed.onclick();assert.equal(screenPoints.length,0);
 $('byMob').onclick();$('includeAmbush').checked=true;$('wild').checked=true;$('wild').onchange();fog(false);selectGroup('');
 $('huntNone').onclick();query('劇毒種子',2);const cam=JSON.stringify(camera);flip(0,true);flip(1,true);assert.equal(currentHunts().length,2);assert.equal($('huntQuery').value,'劇毒種子');assert.equal(JSON.stringify(camera),cam);
 $('zonePick').value='';$('zonePick').onchange();selectGroup('首領');
 $('byLoot').onclick();fog(true);assert.equal($('huntResults').children.length,29);
 for(let i=0;i<29;i++){const tile=$('huntResults').children[i];tile.onclick();assert.strictEqual($('huntResults').children[i],tile,'loot tile replaced');assert(lootSet.size);assert.equal(pointCount(),screenPoints.length);assert(!JSON.stringify($('huntLayer').children).includes('NaN'))}
 query('劇毒種子',1);$('huntAll').onclick();assert.deepEqual([...lootSet],['Toxic Seed']);assert.equal(currentHunts().length,2);
 // Annals is a non-creature loot source; its only wild point is the fixed detector.
 query('編年史篇章',1);$('huntNone').onclick();$('huntResults').children[0].onclick();
 assert.deepEqual([...lootSet],['Chapter of the Annals']);
 assert.equal(currentHunts().length,1);assert.equal(currentHunts()[0].kind,'挖掘');
 assert.equal(currentHunts()[0].count,3);assert.equal(screenPoints.length,3);
 assert(screenPoints.every(p=>p.name.startsWith('編年史篇章 · ')));
 assert.equal(screenPoints.filter(p=>p.name.includes('探測儀取得點')).length,1);
 assert.equal(screenPoints.filter(p=>p.name.includes('考古學家')).length,2);
 assert.equal(window.huntData.specialLoot[0].capacity,30);
 assert.equal(window.huntData.modelArt['Annals Excavation'],undefined);
 fog(false);assert.equal(screenPoints.length,1);assert.equal(pointCount(),1);
 assert.deepEqual(currentHunts()[0].spots.tunnels,[[818,510,false,false]]);
 fog(true);$('wild').checked=false;$('wild').onchange();
 assert.equal(screenPoints.length,2);
 assert.deepEqual(currentHunts()[0].spots.edge,[[487,807,false,true]]);
 assert.deepEqual(currentHunts()[0].spots.idols,[[490,380,false,true]]);
 assert(!currentHunts()[0].spots.tunnels);
 $('wild').checked=true;$('wild').onchange();fog(false);
 $('byMob').onclick();selectGroup('挖掘');
 assert.equal(results().length,1);assert.equal(screenPoints.length,1);
 $('artMode').checked=true;$('artMode').onchange();
 const detectorTile=$('huntResults').children[0];
 detectorTile.children[0].onclick();assert(picked.special);assert(!$('huntArt').hidden);assert(!$('huntLoot').textContent.includes('30'));
 
 assert.equal(screenPoints.length,1);
 for(const map of ['old','hybrid','grid','new']){
  $('baseMap').value=map;$('baseMap').onchange();
  const pt=project({x:818,y:510},native,regions);
  assert(Math.abs(screenPoints[0].cx-pt.x)<1e-8&&Math.abs(screenPoints[0].cy-pt.y)<1e-8);
 }
 $('baseMap').value='hybrid';$('baseMap').onchange();
 openQuest(quests[7]);assert.equal(picked.en,'Annals Excavation');assert.equal(scope,'tunnels');
 assert.equal($('questLayer').children.length,1);assert.equal(screenPoints.length,1);
 openQuest(null);assert.equal(scope,'');assert.equal($('questLayer').children.length,0);
 $('byLoot').onclick();$('zonePick').value='garden';$('zonePick').onchange();query('編年史',0);
 $('zonePick').value='tunnels';$('zonePick').onchange();query('編年史',1);$('huntResults').children[0].onclick();
 assert.equal(screenPoints.length,1);
 $('zonePick').value='idols';$('zonePick').onchange();fog(true);query('編年史',1);assert.equal(lootSet.size,1);assert.equal(screenPoints.length,1);
 assert(screenPoints[0].name.includes('fog23'));
 $('zonePick').value='';$('zonePick').onchange();$('huntNone').onclick();
 console.log('Annals sources, cap, wild/fog filters, scope, map projections, quest restore OK');
 // Reproduce the four selected drops in the player's garden screenshot.
 fog(false);$('zonePick').value='garden';$('zonePick').onchange();
 const selectDrop=k=>$('huntResults').children.find(b=>b.dataset.loot===k).onclick();
 for(const k of ['Boomer Tail','Broken Mask','Bud Husk','Toxic Seed'])selectDrop(k);

 assert.equal(lootSet.size,4);assert.equal(currentHunts().length,5);assert.equal(new Set(currentHunts().map(huntColor)).size,4);
 assert.equal($('huntBadge').textContent,'清空選取');
 const boomer=()=>screenPoints.filter(p=>p.drop?.[0]==='Boomer Tail');
 assert.equal(boomer().length,30);assert.equal(boomer().filter(p=>p.kind==='ambush').length,17);
 assert.equal(new Set(currentHunts().filter(r=>r.drops[0]?.[0]==='Toxic Seed').map(huntColor)).size,1);
 assert.equal(mapLootPoints.filter(p=>p.kind==='boss').length,3);
 assert.equal(new Set(chooseLootBadges(mapLootPoints,box.left,box.top,scale,1100,800).map(p=>p.drop[0])).size,4);
 assert(lootBadges.length>0);
 for(const [i,p] of lootBadges.entries())for(const q of lootBadges.slice(i+1))assert(Math.hypot(q.x-p.x,q.y-p.y)>=LOOT_BADGE_GAP-1e-8);
 const beforeToggle=screenPoints.length;$('mapDots').onclick();
 assert($('lootCanvas').hidden);assert.equal(lootBadges.length,0);assert.equal(screenPoints.length,beforeToggle);
 $('lootMapToggle').onclick();assert(!$('lootCanvas').hidden);
 const gardenCam={...camera};$('includeAmbush').checked=false;$('includeAmbush').onchange();
 assert.equal(boomer().length,13);assert(boomer().every(p=>p.kind==='normal'));assert.deepEqual(camera,gardenCam);
 fog(true);assert.equal(boomer().length,13);assert.equal(findRow('Boomer').fogAreas.garden,11);
 $('wild').checked=false;$('wild').onchange();assert.equal(boomer().length,0);assert(!$('includeAmbush').disabled);
 assert.equal(lootSet.size,4);fog(false);assert.equal(screenPoints.length,0);assert.equal(lootSet.size,4);
 $('includeAmbush').checked=true;$('includeAmbush').onchange();assert.equal(boomer().length,17);
 assert(screenPoints.every(p=>p.kind==='ambush'));assert.equal(lootSet.size,4);
 assert.equal($('huntCount').textContent,'');assert.equal($('huntResults').children.length>=4,true);
 selectDrop('Broken Mask');assert.equal(lootSet.size,3);
 $('wild').checked=true;$('wild').onchange();assert.equal(boomer().length,30);assert.equal(lootSet.size,3);
 selectDrop('Broken Mask');assert.equal(lootSet.size,4);assert.deepEqual(camera,gardenCam);
 $('wild').checked=true;$('wild').onchange();$('includeAmbush').checked=true;$('includeAmbush').onchange();fog(false);
 $('zonePick').value='';$('zonePick').onchange();$('huntNone').onclick();
 console.log('Garden loot badges, 4 shared colors, collision spacing, dot view, independent ambush/fog filters OK');
 console.log('loot points OK');fog(false);$('byMob').onclick();selectGroup('首領');
 $('routeTab').onclick();assert(currentHunts().length);assert(!$('routePane').hidden);assert.equal(backup(),snapshotHunt);
 $('huntTab').onclick();query('',catalogRows.filter(r=>r.kind==='首領'&&!r.fogOnly).length);console.log('hunt OK',catalogRows.length);
 const data0=backup();$('sweepPanel').parentElement=new Elem();$('radius').value='32';$('trip').value='0';
 assert.equal($('fogSites').children.length,146);
 assert.equal($('marginTiles').value,'6');
 $('quickRoute').onclick();
 assert.equal(huntPane,'route');assert($('areaButtons').children.length>1);
 $('targetTrip').onclick();assert.equal($('trip').value,'3');
 $('areaButtons').children.find(b=>b.textContent==='神聖花園').onclick();
 assert.equal(huntPane,'hunt');assert.equal(sweep.region.id,'garden');
 assert.equal(sweep.reach,26);assert.equal(sweep.rad,32);
 $('quickRoute').onclick();assert.equal(huntPane,'route');
 $('safeScan').onclick();assert.equal(sweep.reach,20);
 $('loopTrip').onclick();assert.deepEqual(sweep.legs[0].pts[0],sweep.legs[0].pts.at(-1));
 assert.equal(travelSpeed(),5.25);assert.equal(playRate,3);
 assert.equal(sweep.seconds,sweep.len/10.5);assert(sweep.seconds>0);
 assert(!$('playRate').hidden);assert($('customSpeed').hidden);
 {const rideSeconds=sweep.seconds;
 $('travelMode').value='walk';$('travelMode').onchange();
 assert(Math.abs(sweep.seconds-rideSeconds*1.5)<1e-6);
 assert.equal($('sweepClock').textContent,'0:00 / '+clockText(sweep.seconds));
 const clockRoute=sweep,raf=global.requestAnimationFrame;
 let advance;
 global.requestAnimationFrame=fn=>{advance=fn;return 7};
 $('playSweep').onclick();
 const now=performance.now();
 advance(now+100);const elapsed=sweep.progress*sweep.seconds;
 assert(elapsed>=.299&&elapsed<.5);
 for(const [i,rate] of [5,10,1,2,3].entries()){
  const pos=sweep.progress;
  $('playRate').onclick();assert.equal(playRate,rate);
  assert.equal(sweep,clockRoute);assert.equal(sweep.progress,pos);
  advance(now+200+i*100);
  assert(Math.abs((sweep.progress-pos)*sweep.seconds-rate*.1)<1e-6);
 }
 $('playSweep').onclick();assert(!frame);
 const paused=sweep.progress;playSweep();assert.equal(sweep.progress,paused);
 advance(performance.now()+sweep.seconds*1000);assert.equal(sweep.progress,1);assert(!frame);
 playSweep();assert.equal(sweep.progress,0);stopSweep();global.requestAnimationFrame=raf;
 $('sweepSlider').value='250';$('sweepSlider').oninput();assert.equal(sweep.progress,.25);
 $('travelMode').value='custom';$('travelMode').onchange();
 assert(!$('customSpeed').hidden);
 $('walkSpeed').value='4.25';$('walkSpeed').onchange();assert.equal(sweep.seconds,sweep.len/8.5);
 console.log('Playback rates, clock, pause, replay, seek and movement presets OK');}
 $('walkSpeed').value='5';$('jumpTime').value='0';$('jumpCap').value='2';
 $('warpOption').onclick();assert(sweep.legs.length<=3);
 const checkRoute=(id,paths)=>{
  const grid=walkGrid(id);
  for(const line of paths){
   for(let i=1;i<line.length;i++)assert(clearWalk(grid,grid.key(...line[i-1]),grid.key(...line[i])));
  }
 };
 for(const id of ['garden','tunnels','ruins']){
  switchSweep(id);
  const base=targetWalk(id,20);
  const trip=targetWalk(id,20,2,2,0);
  assert(trip[5].length<=3&&trip[0]<=base[0]+1e-6);
  assert.equal(trip[1],trip[2]);checkRoute(id,trip[5]);
  for(const p of mapLootPoints.filter(t=>zoneOf(t)===id))assert(trip[5].flat().some(([x,y])=>Math.hypot(x-p.cx,y-p.cy)<=40));
  assert.deepEqual(targetWalk(id,20,2,0,0)[5],base[5]);
  console.log('Patrol',id,trip[5].length,'legs',trip[0],base[0]);
 }
 $('singleTrip').onclick();$('normalScan').onclick();
 $('areaTrip').onclick();assert.equal($('trip').value,'0');
 $('loopTrip').onclick();assert.deepEqual(sweep.legs[0].pts[0],sweep.legs[0].pts.at(-1));
 customStart=warps.ruins.starts[1];paintSweep();assert.deepEqual(sweep.legs[0].pts[0],customStart);
 $('routeBack').onclick();$('exitSweep').onclick();assert(!sweep);
 const desktop=global.matchMedia;global.matchMedia=()=>({matches:true});
 panel(true);
 $('huntTab').onclick();assert.equal($('panelToggle')['aria-expanded'],'true');
 $('huntNone').onclick();$('quickRoute').onclick();assert.equal($('trip').value,'2');
 $('areaButtons').children[0].onclick();assert.equal($('panelToggle')['aria-expanded'],'true');
 $('routeTab').onclick();assert.equal($('panelToggle')['aria-expanded'],'true');
 $('closeSweep').onclick();assert.equal(huntPane,'hunt');
 global.matchMedia=desktop;selectGroup('首領');
 $('walkSpeed').value='5';$('jumpTime').value='3';$('jumpCap').value='4';
 function checkCampaign(loop=false){
  assert(sweep.cross&&sweep.legs.length);
  const legs=sweep.legs;
  const seconds=legs.reduce((t,l,k)=>t+walkLength(l.pts)/travelSpeed()+(l.jump&&legs[k-1]?.id!==l.id?+$('jumpTime').value:0),0);
  assert(Math.abs(sweep.seconds-seconds)<1e-6);
  for(const [i,l] of legs.entries()){
   if(l.bridge){
    assert(!l.jump);
    const from=legs[i-1].id;
    assert(connectionsFrom(from).get(l.id).length===1);
    assert.deepEqual(l.pts,[connectionsFrom(from).get(l.id)[0].from,connectionsFrom(from).get(l.id)[0].to]);
   }else if($('trip').value==='3')checkRoute(l.id,[l.pts]);
   if(!i||l.jump)assert(warps[l.id]?.starts.some(p=>p.join()===l.pts[0].join())||(!i&&crossStart));
   else assert.deepEqual(legs[i-1].pts.at(-1),l.pts[0]);
   assert(Number.isFinite(l.offset+l.d));assert(!loop||!l.jump);
   if(l.button){l.button.onclick();assert($('sweepTitle').textContent.includes(l.title))}
  }
  if(loop)assert.deepEqual(legs.at(-1).pts.at(-1),legs[0].pts[0]);
  const view=JSON.stringify(camera);showProgress(0);showProgress(.5);showProgress(1);assert.equal(JSON.stringify(camera),view);
  assert(!JSON.stringify($('sweepPath').children).includes('NaN'));
  console.log('Campaign',legs.map(l=>(l.bridge?'→':l.jump?'⚡':' ')+l.id).join(''));
 }
 multi=new Set(['Heavy Boomer']);wholeKind=false;chooseHunt(null);
 $('quickRoute').onclick();assert(!$('crossRoute').hidden);
 $('crossRoute').onclick();assert.equal(targetStyle,2);
 checkCampaign();assert.deepEqual(new Set(sweep.legs.map(l=>l.id)),new Set(['ruins','tunnels','cave']));
 assert(sweep.legs.some(l=>l.jump));
 showProgress(0);$('nextLeg').onclick();assert.equal(sweep.active,1);
 $('prevLeg').onclick();assert.equal(sweep.active,0);
 crossStart={id:'ruins',pt:warps.ruins.starts[2]};paintSweep();checkCampaign();
 assert.deepEqual(sweep.legs[0].pts[0],crossStart.pt);
 $('autoStart').onclick();
 $('jumpCap').value='0';$('jumpCap').onchange();
 assert.equal(sweep.legs.filter(l=>l.jump).length,2);
 $('jumpCap').value='4';$('jumpCap').onchange();
 for(const p of mapLootPoints)assert(sweep.legs.some(l=>l.id===zoneOf(p)&&l.pts.some(([x,y])=>Math.hypot(x-p.cx,y-p.cy)<=2*sweep.reach)));
 $('singleTrip').onclick();checkCampaign();assert(!sweep.legs.some(l=>l.jump));assert(sweep.legs.some(l=>l.id==='corrupt'));
 $('loopTrip').onclick();checkCampaign(true);
 $('warpOption').onclick();$('crossZones').children[0].onclick();assert.equal(new Set(sweep.legs.map(l=>l.id)).size,2);
 $('crossZones').children[0].onclick();checkCampaign();
 $('huntNone').onclick();assert.equal(sweep.legs.length,0);
 selectGroup('首領');checkCampaign();
 $('areaTrip').onclick();assert.equal($('trip').value,'2');checkCampaign();
 assert.equal(new Set(sweep.legs.map(l=>l.id)).size,11);
 for(const id of Object.keys(warps))assert.equal(connectionsFrom(id).size,11);
 for(const rad of [30,32])for(const goal of [95,98,100])for(const style of [0,1,2]){
  const plan=campaignPlan(native.map(r=>r.id),{rad,goal,cap:4,penalty:15,style,targeted:false});
  assert(plan);assert.equal(new Set(plan.legs.map(l=>l.id)).size,11);
  assert(plan.legs.every(l=>!l.jump||style===2&&l.id!=='flame'));
 }
 console.log('18 full campaign settings OK');
 $('singleTrip').onclick();checkCampaign();$('loopTrip').onclick();checkCampaign(true);
 $('warpOption').onclick();$('exitSweep').onclick();
 $('quickRoute').onclick();$('areaButtons').children.find(b=>b.textContent==='青翠廢墟').onclick();
 assert.equal(targetStyle,2);$('sweepRegion').value='cross';$('sweepRegion').onchange();
 assert.equal(sweep.legs[0].id,'ruins');checkCampaign();
 $('exitSweep').onclick();selectGroup('首領');
 targetStyle=0;$('marginTiles').value='0';
 $('trip').value='3';switchSweep('garden');
 prefs.showFogSites=true;toggleLayers();
 assert.equal($('fogOutlines').children.length,146);
 const outlines=[...$('fogOutlines').children];
 let knownFog=0;
 for(const g of $('fogSites').children){
  inspectFog(g);assert(!$('fogCard').hidden);assert(!$('fogArea').children[0].d.includes('NaN'));
  assert.equal($('fogArea').children[0].d,outlines[$('fogSites').children.indexOf(g)].d);
  if(g.site.entries.size)knownFog++;
 }
 closeFog();assert.equal($('fogOutlines').style.display,'');
 inspectFog($('fogSites').children[0]);prefs.showFogSites=false;toggleLayers();
 assert($('fogCard').hidden);assert.equal($('fogArea').children.length,0);assert.equal($('fogOutlines').style.display,'none');
 prefs.showFogSites=true;toggleLayers();assert.deepEqual($('fogOutlines').children,outlines);
 prefs.showFogSites=false;toggleLayers();console.log('fog profiles',knownFog);
 const corner={w:4,open:new Uint8Array(16).fill(1)};
 assert(clearWalk(corner,5,10));corner.open[6]=0;
 assert(!clearWalk(corner,5,10)&&!clearWalk(corner,10,5));
 assert(!clearWalk(corner,4,7));
 multi=new Set(['Juggler','Smasher']);wholeKind=false;chooseHunt(null);switchSweep('edge');
 const [walkLen,hits,totalHits,path,origin]=targetWalk('edge',32);
 console.log('Edge',walkLen,hits,totalHits,path,origin);
 assert(walkLen<60&&hits===2&&hits===totalHits&&origin==='A');
 assert(path.some(([x,y],i)=>i&&x!==path[i-1][0]&&y!==path[i-1][1]));
 const terrain=walkGrid('edge');
 for(let i=1;i<path.length;i++)assert(clearWalk(terrain,terrain.key(...path[i-1]),terrain.key(...path[i])));
 for(const en of ['Slayer','Heavy Boomer']){
  multi=new Set([en]);wholeKind=false;chooseHunt(null);switchSweep('ruins');
  const [dist,n,total,pts,station]=targetWalk('ruins',32);
  console.log('Ruins',en,dist,n,total,station,pts[0],pts.at(-1));
  assert.deepEqual(pts[0],warps.ruins.starts[station.charCodeAt(0)-65]);assert.equal(n,total);
  customStart=warps.ruins.starts[0];paintSweep();assert.deepEqual(sweep.legs[0].pts[0],customStart);
  switchSweep('ruins');
 }
 multi=new Set(['Boomer']);wholeKind=false;chooseHunt(null);
 for(const id of ['garden','ruins','tunnels']){
  switchSweep(id);
  const [dist,count,total,pts]=targetWalk(id,32);
  const grid=walkGrid(id);assert(warps[id].starts.some(p=>p.join()===pts[0].join()));assert(pts.every(([x,y],i)=>grid.open[grid.key(x,y)]&&(!i||clearWalk(grid,grid.key(...pts[i-1]),grid.key(x,y)))));
  console.log('Boomer',id,dist,count,total,window.sweeps[id]['32-0-100'][0]);
  assert.equal(mapLootPoints.filter(p=>p.zone===id&&pts.some(([x,y])=>Math.hypot(x-p.cx,y-p.cy)<=64)).length,count);
  assert(Math.abs(sweep.len/2-dist)<1e-6);showProgress(.5);
 }
 $('huntNone').onclick();assert.equal(sweep.legs.length,0);
 selectGroup('首領');assert(sweep.legs.length);$('trip').value='0';switchSweep('');
$('routeTab').onclick();switchSweep('garden');showProgress(.4);
 const patrol=sweep,progress=$('sweepSlider').value;
 $('huntTab').onclick();selectGroup('小怪');$('mapDots').onclick();
 assert(!lootMapIcons&&screenPoints.length);selectGroup('首領');assert(lootMapIcons&&lootBadges.length);
 selectGroup('小怪');assert(!lootMapIcons);$('lootMapToggle').onclick();
 $('routeTab').onclick();assert.equal(sweep,patrol);assert.equal($('sweepSlider').value,progress);
 assert(screenPoints.length);assert.equal($('radarOverlay').children[0],sweep.traveller);
 switchSweep('');$('huntTab').onclick();selectGroup('首領');
for(const id of Object.keys(window.sweeps)){switchSweep(id);assert(regions===native);for(const key of Object.keys(window.sweeps[id])){const [rr,ll,gg]=key.split('-');$('trip').value=ll;$('radius').value=rr;$('targets').dataset.goal=gg;paintSweep();if(warps[id]){assert(sweep.legs.length,id+key);assert(warps[id].starts.some(p=>p.join()===sweep.legs[0].pts[0].join()));if(ll==='1')assert.deepEqual(sweep.legs[0].pts.at(-1),sweep.legs[0].pts[0])}else assert(pickStart);showProgress(.5);showProgress(1);assert(!JSON.stringify($('sweepPath').children).includes('NaN'));}}
for(const id of Object.keys(window.warps)){
 switchSweep(id);$('trip').value='2';$('walkSpeed').value='5';
 for(const radius of [30,32])for(const goal of [95,98,100])for(const delay of [0,3,120])for(let cap=0;cap<=4;cap++){
 $('radius').value=radius;$('targets').dataset.goal=goal;$('jumpTime').value=delay;$('jumpCap').value=cap;
 paintSweep();assert(sweep.legs.length<=cap+1);assert.equal($('sweepFootprint').children[1].d,sweep.region.display);
 const costs=warps[id].db[radius+'-'+goal].filter(a=>a[3].length<=cap+1).map(a=>a[0]/5);
 assert(Math.abs(Math.min(...costs)-sweep.legs.reduce((s,l)=>s+l.d/10,0))<.00001);
 assert(Math.abs(Math.min(...costs)-sweep.seconds)<.00001);
 assert.equal($('playRate').hidden,sweep.seconds===0);
 for(let n=1;n<sweep.legs.length;n++)assert.equal(sweep.legs[n].offset,sweep.legs[n-1].offset+sweep.legs[n-1].d);
 for(const b of $('stepList').children)b.onclick();
 showProgress(1);assert(!JSON.stringify($('sweepPath').children).includes('NaN'));
 if((id==='landing'||id==='garden')&&goal===100&&cap===4&&delay===3)console.log($('sweepTitle').textContent,$('warpStats').textContent);
 }}
 switchSweep('flame');assert.equal($('trip').value,'0');console.log('900 warp OK');switchSweep('');assert(regions===legacy);assert.equal(backup(),data0);console.log('132 OK');assert.equal($('portals').children.length,31);assert.equal($('passages').children.length,10);
 assert(prefs.hybrid);assert.equal(legacy.reduce((n,r)=>n+r.hybrid.split('M').length-r.path.split('M').length,0),9);assert.equal($('passages').children.length,10);$('baseMap').value='new';$('baseMap').onchange();const smoothPath=$('terrain').children[0].d;$('baseMap').value='grid';$('baseMap').onchange();assert.notEqual($('terrain').children[0].d,smoothPath);$('baseMap').value='new';$('baseMap').onchange();assert.equal($('terrain').children[0].d,smoothPath);const test=n=>assert.equal($('bossLayer').children.length,n);
 selectGroup('首領');test(29);fog(true);test(67);checkOverview(67);prefs.suspect=true;render();test(68);$('mapDots').onclick();assert(!lootMapIcons);$('bossDialog').showModal=()=>{};for(const g of $('bossLayer').children){assert(g.querySelector('text'));details(g.record);assert(g.record.zone);assert.equal($('zoneInfo').children[1].children.length,bossRows.filter(t=>t.zone===g.record.zone&&t.id===g.record.id).length);assert(!els.bossStats)}
 $('lootMapToggle').onclick();assert(lootMapIcons);prefs.suspect=false;fog(false);chooseHunt(findRow('Big Red'));test(5);
 let max=0,n=0;
 for(const r of native)for(const [u,v,name,k,id,x,y] of r.bosses)if(k===1){
 const p=project({x,y},native,legacy),q=showPoint(p);
 max=Math.max(max,Math.hypot(q.x-x,q.y-y));n++;
 markers.push(normalize({...p,name,color:'#ff1234'}))}
 render();const data=backup();prefs.classic=true;swapMap();render();assert.equal($('passages').children.length,10);assert.equal(backup(),data);prefs.classic=false;swapMap();render();assert.equal(backup(),data);assert.equal(parseBackup(data).length,n);
 console.log('PASS',n,max,$('status').textContent)
})})();`))
