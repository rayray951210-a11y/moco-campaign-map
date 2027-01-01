const fs=require('fs'),assert=require('assert')
global.window=global;for(const f of ['mainline-data','mainline-story','campaign','warp','fog-sites','mainline-transfers','patrol','hunt'])require('./'+f)
const app=fs.readFileSync('app.js','utf8')
eval(app.slice(app.indexOf('function displayPath(')).split('\n}')[0]+'\n}')
for(const a of campaign.regions)a.display=displayPath(a.path)
const el={};class Elem extends require("./research/svg-path.cjs"){
 get offsetWidth(){return 238} get offsetHeight(){return this.boxHeight??120}
 constructor(){super();this.parentElement={};this.style={};this.dataset={};this.clientWidth=390;this.clientHeight=610;this.hidden=true;this.children=new Proxy({},{get:(c,i)=>typeof i==="symbol"?undefined:i==="length"?0:c[i]??=new Elem})}
 select(){} focus(){} getAttribute(k){return this[k]} setAttribute(k,v){this[k]=v} add(){} append(){} replaceChildren(){} addEventListener(){} scrollTo(){} show(){this.open=true} showModal(){this.open=true} close(){this.open=false}
 querySelector(k){
  if(k==='.here')return null
  const node=new Elem
  if(k==='.line')node.d=this.innerHTML.match(/class="line[^"]*" d="([^"]+)"/)[1]
  return node
 }
 set innerHTML(value){this.markup=value}
 get innerHTML(){return this.markup}

}
global.addEventListener=global.cancelAnimationFrame=()=>{};global.Option=Elem;global.ResizeObserver=class{observe(){}}
global.matchMedia=()=>({matches:false});const cache={};global.localStorage={getItem:k=>cache[k],setItem:(k,v)=>cache[k]=v}
global.document={createElementNS:()=>new Elem,createElement:()=>new Elem,getElementById:k=>el[k]??=new Elem};global.location={search:'?story=1&area=tunnels&fog=9'}
for(const [name,offsetTop,boxHeight] of [['Tools',6,44],['Bar',549,54],['Zoom',506,97]]){
 Object.assign(document.getElementById('ml'+name),{offsetTop,boxHeight})
}
const source=fs.readFileSync('mainline.js','utf8')
eval(source.replace(" const params=", " global.test={available,cleanProfile,legs,zone,replan,routeGeometry,clearance,boundary,areas,groups,choose,opened,save,mark,locateFog,site,hasCore,tick,screen:([x,y])=>[w/2+(x-cx)*k,h/2+(y-cy)*k]}; const params="))
setupMainline(()=>{},()=>{},{native:campaign.regions,displayPath,travelSpeed:()=>3.5,playRates:[1,3],clockText:String})
const {legs,zone,replan,routeGeometry,clearance,boundary,areas,groups,choose,mark}=test
el.mlMap.getBoundingClientRect=()=>({left:0,top:0});el.mlMap.setPointerCapture=()=>{}
const tap=(target)=>{const e={pointerId:1,clientX:60,clientY:170,target:{closest:()=>target}};el.mlMap.onpointerdown(e);el.mlMap.onpointerup(e)}
let hubs=0
global.requestAnimationFrame=()=>12
const leg=areas[3].steps[6],beforeClick=el.mlWorld.transform
tap({dataset:{i:leg.i,area:3,n:19}})
el.mlMark.onclick()
assert(el.mlPlayer.transform.startsWith('translate(846 824)'))
el.mlPlay.onclick();assert.equal(el.mlStep.value,leg.i);assert.equal(el.mlSeek.value,1000);assert.equal(el.mlWorld.transform,beforeClick)
el.mlPlay.onclick();el.mlNext.onclick();assert.equal(el.mlStep.value,leg.i+1)
assert.deepEqual(leg.plan.at(-1),areas[3].steps[7].plan[0])
mark(3,[19],false);test.locateFog(5,9)
console.log('ruins 13→14 OK')

const submit=()=>el.mlEdit.onsubmit({preventDefault(){}})
const profiles=()=>JSON.parse(cache['moco-discovery-v1'])
el.mlProgress.onclick();el.mlAddProfile.onclick();el.mlSlotName.value='Alpha';submit()
assert.equal(profiles().slots.length,2);assert.equal(profiles().active,1)
mark(3,[5],true)
el.mlRename.onclick();el.mlSlotName.value='我的進度';submit();assert(!el.mlEdit.hidden)
el.mlSlotName.value='Beta';submit();assert.equal(profiles().slots[1].name,'Beta')
el.mlUp.onclick();assert.equal(profiles().active,0);assert.deepEqual(profiles().slots[0].zones.ruins.opened,[5])
el.mlDown.onclick();assert.equal(profiles().active,1)
el.mlProfile.value=0;el.mlProfile.onchange();assert(!test.opened(3,5));el.mlProfile.value=1;el.mlProfile.onchange();assert(test.opened(3,5))
el.mlDelete.onclick();el.mlCancel.onclick();assert.equal(profiles().slots.length,2)
el.mlDelete.onclick();submit();assert.equal(profiles().slots.length,1);assert.equal(profiles().slots[0].name,'我的進度')
console.log('profile checks passed')
el.mlGuide.onclick()

const pos=()=>el.mlWorld.transform
const start=pos()
el.mlProgress.onclick();assert(!el.mlBook.hidden);el.mlGuide.onclick();assert(!el.mlPanel.hidden);assert.equal(pos(),start)
assert.equal(el.mlBudget.textContent,140)
for(let j=0;j<areas.length;j++)for(const n of groups[j].flat()){
 const old=pos(),list=el.mlSteps.innerHTML,player=el.mlPlayer.transform;
 tap({dataset:{i:test.site(j,n).i,area:j,n}})
 assert(!el.mlTip.hidden);assert.equal(el.mlName.textContent,"迷霧 "+campaignNumber(areas[j].id,n));assert.equal(pos(),old);assert.equal(el.mlSteps.innerHTML,list);assert.equal(player,el.mlPlayer.transform)
 tap(null);assert(!el.mlTip.hidden&&!el.mlPanel.hidden);assert.equal(pos(),old)
 test.locateFog(j,n);assert(!el.mlTip.hidden);assert(el.mlOverview.innerHTML.includes('svg'));assert(!el.mlPanel.hidden)
 const at=pos(),f=test.site(j,n)
 assert.equal(el.mlCoreSpot.disabled,!test.hasCore(f))
 el.mlMark.onclick()
 if(test.hasCore(f)){hubs++;assert(el.mlPlayer.transform.startsWith('translate('+f.x+' '+f.y+')'))}
 el.mlMark.onclick()
 el.mlDismiss.onclick();assert(el.mlTip.hidden);assert.equal(pos(),at)
}
console.log('checks: select, mark, undo, dismiss, hubs',hubs)
for(const t of legs){
 const start=pos()
 el.mlSteps.onclick({target:{closest:()=>({dataset:{leg:t.i}})}})
 assert.equal(pos(),start)
 assert(!el.mlPanel.hidden)
 const count=(el.mlSteps.innerHTML.match(/data-leg=/g)||[]).length
 const markup=el.mlSteps.innerHTML
 const steps=areas[t.j].steps,hunts=window.mainlineTasks[areas[t.j].id]?.hunts||{}
 assert.equal(count,steps.length+steps.filter(s=>s.fog.length&&hunts[s.n]).length)
 assert.equal((markup.match(/data-kind="hunt"/g)||[]).length,Object.keys(hunts).length)
 for(const [,kind,body] of markup.matchAll(/data-kind="(\w+)"[^>]*>(.*?)<\/button>/g)){
  assert.equal(body.includes('fogTile'),kind==='fog')
  assert.equal(body.includes('huntBadge'),kind==='hunt')
 }
const ns=[...el.mlSteps.innerHTML.matchAll(/<b>(\d+)<\/b>/g)].map(m=>+m[1])
assert.deepEqual(ns,groups[t.j][0].map(n=>campaignNumber(areas[t.j].id,n)))
el.mlProgress.onclick()
assert.deepEqual([...el.mlChecklist.innerHTML.matchAll(/<b>(\d+)<\/b>/g)].map(m=>+m[1]),groups[t.j].flat().map(n=>campaignNumber(areas[t.j].id,n)))
el.mlGuide.onclick()
}
assert.equal(hubs,146)
{
 const a=areas[3],s=a.steps
 assert.deepEqual(groups[3][0].map(n=>campaignNumber('ruins',n)),Array.from({length:14},(_,i)=>i+2))
 assert.equal(s.reduce((sum,t)=>sum+t.energy,0),155)
 assert.equal(new Set(campaignOrder.ruins).size,21)
 assert.deepEqual(s[0].fog,[]);assert.deepEqual(s[1].fog,[5])
 assert.deepEqual([13,19,22].map(n=>campaignNumber('ruins',n)),[10,13,15])
 choose(s[4].i,'focus');assert.equal(el.mlBattery.hidden,false)
 for(const n of [1,2,3])assert(el.mlPins.innerHTML.includes('電池 '+n))
 const media=global.matchMedia;global.matchMedia=()=>({matches:true})
 for(const n of [5,6,7]){
  el.mlBattery.onclick({target:{closest:()=>({dataset:{boss:s[n].i}})}})
  assert.equal(el.mlStep.value,s[n===5?4:n].i)
 }
 choose(areas[2].start,'focus');assert(el.mlBattery.hidden);global.matchMedia=media
}
assert.equal(areas.reduce((n,a)=>n+a.r.ports.length,0),31)
for(const [j,a] of areas.entries()){
 choose(a.start,'focus')
 assert.equal((el.mlPins.innerHTML.match(new RegExp('data-portal="'+j+'"','g'))||[]).length,a.r.ports.length)
 for(const pos of a.r.ports)assert(el.mlPins.innerHTML.includes('translate('+pos+') scale('))
 choose(a.steps.at(-1).i,'focus')
 if(areas[j+1])assert(el.mlPins.innerHTML.includes('→ '+areas[j+1].name),a.id)
}
choose(areas[1].steps.at(-1).i,'focus')
assert(el.mlPins.innerHTML.includes('mlLanding')&&el.mlPins.innerHTML.includes('北站')&&el.mlPins.innerHTML.includes('中央站'))
el.mlTravel.onclick()
assert(!el.mlPins.innerHTML.includes('mlLanding')&&el.mlPins.innerHTML.includes('mlPortal'))
el.mlTravel.onclick()
{
 const s=areas[3].steps
 const available=after=>test.available(s[6],{station:3,after})
 assert(!available(1));assert(available(2))
 assert.deepEqual(s[8].jumps.map(o=>o.name),['中央站'])
 assert.deepEqual(s[9].jumps.map(o=>o.name),['東側傳送門'])
 assert.deepEqual(s[9].plan[0],[862,814])
 choose(s[9].i,'focus')
 assert(el.mlPins.innerHTML.includes('data-kind="portal"'))
 assert(el.mlVia.textContent.includes('東側傳送門'))
 const toggle=mode=>el.mlStations.onclick({target:{closest:()=>({dataset:{mode:String(mode)}})}})
 toggle(3);assert.equal(zone(3).stations,0)
 toggle(1);assert.equal(zone(3).stations,1)
 assert.deepEqual(test.cleanProfile(profiles().slots[0]).zones.ruins.enabled,[1,3])
 toggle(3);assert.equal(zone(3).stations,1);assert(!s[9].jumps.length)
 toggle('auto');assert(s[9].jumps.length)
 el.mlTravel.onclick();assert(!el.mlPins.innerHTML.includes('mlLanding'));assert(!el.mlVia.textContent.includes('東側傳送門'))
 el.mlTravel.onclick()
 const idols=areas.find(a=>a.id==='idols')
 assert.equal(mainlineTransfers.idols.portals.length,4)
 assert(idols.steps.at(-1).jumps.some(o=>o.name==='東北傳送門'))
 assert.equal(areaDiscovery.idols.stations,2)
}
console.log('31 portal positions, 10 exits, landing names and walk-only OK')
for(const [area,n,no,stamp] of [['edge',11,9,'31:53'],['cave',4,6,'25:09']]){
 const j=areas.findIndex(a=>a.id===area),f=test.site(j,n)
 const {raw,point}=fogCoreEstimates[area]['e'+n]
 assert.equal(campaignNumber(area,n),no)
 assert(!f.raw(...raw)&&!f.inside(...raw))
 assert(f.raw(...point)&&f.inside(...point))
 assert.deepEqual([f.x,f.y],point)
 const t=legs[f.i]
 assert.deepEqual(t.line[t.hubs[n]],point)
 test.locateFog(j,n)
 assert(el.mlDetail.textContent.includes(stamp))
 el.mlDismiss.onclick()
}
assert.equal(legs.reduce((a,t)=>a+Object.keys(t.hubs).length,0),107)
assert.deepEqual(huntData.quests.slice(2,5).map(q=>q.mob[0]),['Slasher','Boomer','Jumper'])
assert.equal(legs.length,60)
assert.equal(legs.reduce((a,t)=>a+t.energy,0),1320)
assert.deepEqual(areas[3].steps.slice(0,3).map(t=>mainlineTasks.ruins.hunts[t.n][0]),[2,3,4])
for(const a of areas){
 for(const [n,t] of a.steps.entries()){
  if(n)assert.deepEqual(t.line[0],a.steps[n-1].line.at(-1))
  if(t.endAtHub)assert.equal(t.hubs[t.fog.at(-1)],t.line.length-1)
  const q=mainlineTasks[a.id].hunts?.[n]
  if(q){
   choose(t.i,'focus')
   const clickHunt=()=>el.mlSteps.onclick({target:{closest:()=>({dataset:{leg:t.i,kind:'hunt'}})}})
   assert.equal(el.mlHunt.innerHTML,'')
   assert(!el.mlSteps.innerHTML.includes('data-kind="hunt" data-leg="'+t.i+'" aria-pressed="true"'))
   clickHunt()
   assert(el.mlSteps.innerHTML.includes('data-kind="hunt" data-leg="'+t.i+'" aria-pressed="true"'))
   assert(t.line.some(p=>p.join()===q.slice(1,3).join()))
   if(q[0]!=null)assert(el.mlHunt.innerHTML.includes('huntZone'))
   assert(el.mlPins.innerHTML.includes(q[3]),a.id+' '+q[3])
   clickHunt()
   assert.equal(el.mlHunt.innerHTML,'')
   clickHunt()
   choose(t.i)
   assert.equal(el.mlHunt.innerHTML,'')
  }
 }
}
const garden=areas.find(a=>a.id==='garden'),vine=garden.steps[1]
choose(vine.i,'focus')
const point=vine.line.at(-1).map((p,j)=>.7*p+.3*vine.line.at(-2)[j])
assert(test.site(vine.j,5).inside(...point))
const [clientX,clientY]=test.screen(point)
const evt={clientX,clientY,pointerId:4,target:{closest:()=>({dataset:{i:vine.i}})}}
const camera=pos()
el.mlMap.onpointerdown(evt);el.mlMap.onpointerup(evt)
assert.equal(pos(),camera);assert(el.mlTip.hidden);assert(el.mlSeek.value>500)
for(const a of areas){
 choose(a.steps.at(-1).i,'focus');const view=pos()
 el.mlSeek.value=1000;el.mlSeek.oninput()
 el.mlPlay.onclick()
 for(let j=1;j<=100&&el.mlStep.value===a.steps.at(-1).i;j++)test.tick(performance.now()+j*170)
 assert.equal(pos(),view);assert.equal(el.mlStep.value,(a.steps.at(-1).i+1)%legs.length)
 el.mlPlay.onclick()
}
// Deterministically advance camera and playback on the same frame clock.
{
 const raf=requestAnimationFrame,cancel=cancelAnimationFrame,media=matchMedia
 const pending=new Map()
 let id=0
 global.requestAnimationFrame=fn=>{pending.set(++id,fn);return id}
 global.cancelAnimationFrame=id=>pending.delete(id)
 function advance(ms){
  const now=performance.now()+ms
  for(const [id,fn] of [...pending])if(pending.delete(id))fn(now)
 }
 const views=areas.map(a=>{choose(a.start,'focus');return pos()})
 assert(el.mlNextArea.disabled)
 assert.equal(el.mlFollow.textContent,'固定視角')
 el.mlArea.value=0;el.mlArea.onchange();advance(500)
 assert.equal(pos(),views[0]);assert(el.mlPrevArea.disabled)
 el.mlNextArea.onclick();advance(100)
 assert.notEqual(pos(),views[0]);assert.notEqual(pos(),views[1])
 el.mlNextArea.onclick();advance(500)
 assert.equal(pos(),views[2]);assert.equal(el.mlStep.value,areas[2].start)
 el.mlPrevArea.onclick();advance(500);assert.equal(pos(),views[1])
 el.mlFollow.onclick();assert.equal(el.mlFollow['aria-pressed'],'true')
 assert(JSON.parse(cache['moco-mainline-v1']).follow)
 for(const [j,a] of areas.entries()){
  choose(a.steps.at(-1).i,'focus')
  el.mlSeek.value=1000;el.mlSeek.oninput();el.mlPlay.onclick()
  if(j<areas.length-1)advance(10)
  const dest=(j+1)%areas.length
  assert.equal(el.mlStep.value,areas[dest].start)
  advance(110);assert.equal(el.mlSeek.value,0)
  advance(500);assert.equal(pos(),views[dest]);el.mlPlay.onclick()
  assert.equal(pending.size,0)
 }
 choose(areas[1].start,'focus')
 el.mlPlus.onclick();const zoom=pos()
 el.mlSeek.value=1000;el.mlSeek.oninput();el.mlPlay.onclick();advance(10)
 assert.equal(pos(),zoom);assert.equal(el.mlStep.value,areas[1].start+1);el.mlPlay.onclick()
 el.mlNextArea.onclick();advance(90);el.mlPlus.onclick()
 const held=pos();advance(500);assert.equal(pos(),held)
 el.mlPrevArea.onclick();advance(110);el.mlFollow.onclick()
 const stopped=pos();advance(500);assert.equal(pos(),stopped)
 assert(!JSON.parse(cache['moco-mainline-v1']).follow)
 global.matchMedia=()=>({matches:true})
 el.mlNextArea.onclick();assert.equal(pos(),views[2]);assert.equal(pending.size,0)
 // Click actual terrain, overview fog and paths, including one-leg areas.
 for(let j=0;j<areas.length;j++){
  const a=areas[j]
  tap({localName:'path',dataset:{area:String(j)}})
  assert.equal(el.mlStep.value,a.start)
  assert.equal(pos(),views[j])
  el.mlFit.onclick()
  tap({localName:'path',dataset:{i:String(a.start)}})
  assert.equal(pos(),views[j])
 }
 const cave=areas.findIndex(a=>a.id==='cave')
 el.mlFit.onclick()
 tap({localName:'path',dataset:{area:cave,n:1,i:test.site(cave,1).i}})
 assert.equal(pos(),views[cave]);assert(el.mlTip.hidden)
 tap({localName:'path',dataset:{area:cave,n:1,i:test.site(cave,1).i}})
 assert(!el.mlTip.hidden);el.mlDismiss.onclick()
 el.mlNext.onclick();el.mlSeek.value=436;el.mlSeek.oninput()
 el.mlFit.onclick();tap({localName:'g',dataset:{area:cave}})
 assert.equal(el.mlStep.value,areas[cave].start+1);assert.equal(el.mlSeek.value,436)
 el.mlPlus.onclick();el.mlOverview.onclick();assert.equal(pos(),views[cave]);assert.equal(el.mlSeek.value,436)
 const drag={clientX:34,clientY:128,pointerId:6,target:{closest:()=>({dataset:{area:1}})}}
 el.mlMap.onpointerdown(drag);el.mlMap.onpointerup({...drag,clientX:54})
 assert.equal(el.mlArea.value,cave)
 tap({localName:'path',dataset:{area:1,n:1,i:test.site(1,1).i}})
 assert.equal(el.mlStep.value,areas[1].start);assert.equal(pos(),views[1])
 // Map canvas dimensions after the header and side/bottom panel are excluded.
 for(const [width,height,top,bar,zoom] of [[1460,848,64,110,109],[971,740,64,110,109],[390,424,50,61,104],[390,752,50,103,104],[320,275,50,61,104],[640,182,54,61,0]]){
  el.mlMap.clientWidth=width;el.mlMap.clientHeight=height
  el.mlTools.offsetTop=6;el.mlTools.boxHeight=top-6
  el.mlBar.offsetTop=height-bar;el.mlZoom.offsetTop=zoom?height-zoom:6;el.mlZoom.boxHeight=zoom?zoom-7:48
  const visible=p=>{
   const [x,y]=test.screen(p)
   assert(x>=5&&x<=width-5&&y>=top+5&&y<=height-Math.max(bar,zoom)-5,[width,height,p,x,y])
  }
  for(const a of areas){
   choose(a.start,'focus')
   visible(a.r.bounds.slice(0,2));visible(a.r.bounds.slice(2))
   if(width===1460&&a.id==='cave')assert(test.screen(a.r.bounds.slice(2))[1]<height-140)
  }
  el.mlFit.onclick()
  for(const a of areas){visible(a.r.bounds.slice(0,2));visible(a.r.bounds.slice(2))}
  for(const t of legs){choose(t.i);el.mlLocate.onclick();t.plan.forEach(visible)}
 }
 el.mlMap.clientWidth=390;el.mlMap.clientHeight=610
 el.mlTools.offsetTop=6;el.mlTools.boxHeight=44;el.mlBar.offsetTop=549;el.mlZoom.offsetTop=506
 choose(areas[2].start,'focus')
 console.log('area taps, progress, 11 bounds and 60 routes at 6 sizes OK')
 global.requestAnimationFrame=raf;global.cancelAnimationFrame=cancel;global.matchMedia=media
 console.log('camera: fixed, follow, replay, rapid navigation, zoom, cancel, reduced motion OK')
}
// Story follows the exact leg. Reading, jumping and returning never mark a fog.
const recordBefore=cache['moco-discovery-v1']
el.mlStory.onclick()
for(const a of areas){
 assert.equal(mainlineStory[a.id].length,a.steps.length)
 for(const t of a.steps){
  choose(t.i)
  const [title,plot,action]=mainlineStory[a.id][t.n]
  assert.equal(el.mlSceneTitle.textContent,title)
  assert.equal(el.mlPlot.textContent,plot)
  assert.equal(el.mlAction.textContent,action)
  assert(title&&plot&&action)
 }
}
assert(el.mlMore.disabled)
el.mlBack.onclick();assert.equal(el.mlStep.value,58)
el.mlMore.onclick();assert.equal(el.mlStep.value,59)
el.mlLead.onclick();assert(el.mlChapter.hidden&&!el.mlPanel.hidden)
assert.equal(cache['moco-discovery-v1'],recordBefore)
const edge=areas[1],inside=areas[2]
for(const a of [edge,inside]){
 for(const t of a.steps)for(const n of t.fog){
  test.locateFog(t.j,n)
  assert(el.mlChallenge.textContent===mainlineChallenges[a.id][n]&&!el.mlChallenge.hidden)
  el.mlDismiss.onclick()
 }
}
assert.equal(edge.steps.reduce((s,t)=>s+t.energy,0),185)
assert.equal(inside.steps[0].energy,15)
assert(!edge.steps.at(-1).estimate)
assert.equal(edge.steps.at(-1).fog.length,0)
const exit=edge.steps.at(-1)
assert.deepEqual(exit.jumps.map(o=>o.station),[0,1])
assert(exit.plan.some(p=>p.join()==='526,692'))
assert(edge.steps[4].plan.some(p=>p.join()==='492,824'))
assert.deepEqual(inside.steps[0].plan.filter(p=>['618,840','616,819','616,794','634,782','640,784'].includes(p.join())),[[618,840],[616,819],[616,794],[634,782],[640,784]])
console.log('60 story cards, 18 fog notes, hand-ins and exit OK')
console.log('hunt markers, continuity, route hit and fixed playback camera OK')
function sample(d,visit){
 let total=0,p
 for(const c of d.matchAll(/([MLQ])([^MLQ]+)/g)){
  const pts=c[2].split(/[ ,]/).map(Number),end=pts.slice(-2)
  if(c[1]==='M'){p=end;visit(p);continue}
  const [x,y]=p,[u,v]=end,[a,b]=pts,steps=Math.ceil(20*(Math.hypot(x-a,y-b)+Math.hypot(a-u,b-v)))
  for(let n=1;n<=steps;n++){
   let t=n/steps,s=1-t,q=c[1]==='L'?[x*s+u*t,y*s+v*t]:[x*s*s+2*a*s*t+u*t*t,y*s*s+2*b*s*t+v*t*t]
   total+=Math.hypot(p[0]-q[0],p[1]-q[1]);visit(q);p=q
  }
 }
 return total
}
const check=new Map()
for(const a of areas){
 const map=clearance(a.r),clouds=Object.entries(fogRings[a.id]).map(([id,rings])=>{
 const raw=rings.map(r=>'M'+Array.from({length:r.length/2},(_,i)=>r[2*i]+','+r[2*i+1]).join('L')+'Z').join('')
 const b=boundary(raw),c=boundary(displayPath(raw));return [+id.slice(1),(x,y)=>b(x,y)||c(x,y)]
 })
 check.set(a,{map,clouds})
}
for(const pick of ['auto','walk',0,1,2,3,4,5,'all']){
 let visits=0,legsWith=0,jumps=0,total=0
 areas.forEach((a,j)=>{if(pick!=='auto')zone(j).enabled=pick==='walk'?[]:pick==='all'?[0,1,2,3,4,5]:[pick]})
 replan()
 for(const a of areas){
  let {map,clouds}=check.get(a);const pending=new Map(clouds)
  if(a.id==='tunnels')pending.delete(23)
  for(const t of a.steps){
   if(a.id==='tunnels'&&t.n===3)pending.set(23,new Map(clouds).get(23))
   jumps+=t.jumps.length;legsWith+=+!!t.jumps.length
   const path=routeGeometry(t.plan).path
   assert(!path.includes('NaN'))
   assert.deepEqual(t.plan.at(-1),t.line.at(-1))
   for(const [id,k] of Object.entries(t.hubs)){assert(path.includes("L"+t.line[k]),a.id+" "+id+" "+path)}
   if(a.id==='ruins'&&[4,5,6,7].includes(t.n)){
    const hub=t.line[t.hubs[t.fog.at(-1)]],next=a.steps[t.n+1]
    assert.deepEqual(t.plan.at(-1),hub)
    assert.deepEqual(next.line[0],hub)
    if(!next.jumps.some(o=>o.k===0))assert.deepEqual(next.plan[0],hub)
    if(t.n===6){assert.deepEqual(hub,[846,824]);assert(!path.includes('826,834'));assert(!routeGeometry(next.plan).path.includes('826,834'))}
   }
   const seen=[]
   total+=sample(path,p=>{
    if(!map(...p))throw Error('land '+a.id+' '+t.n+' '+p+' '+pick)
    for(const [id,inside] of pending)if(inside(...p)){
      pending.delete(id);seen.push(id);visits++
      const d=fogDoors[a.id][id].map(([x,y])=>Math.hypot(p[0]-x,p[1]-y))
      assert(Math.min(...d)<3.7,a.id+' '+id+' '+p+' '+d)
    }
   })
   assert.deepEqual(seen,t.fog,a.id+' '+t.n+' '+seen+' vs '+t.fog)
  }
 }
 console.log(pick,visits,jumps,legsWith,total.toFixed(1))
}

require('./routes')
let count=0
for(const [id,data] of Object.entries(sweeps))for(const s of Object.values(data)){
 if(!Array.isArray(s[3])||!Array.isArray(s[3][0]))continue
 const path=patrolCurve(id,s[3])
 assert(!path.includes('NaN'))
 for(const p of s[3])assert(path.includes('L'+p)||path.includes('M'+p))
 count++
}
console.log('checked patrol:', count)
