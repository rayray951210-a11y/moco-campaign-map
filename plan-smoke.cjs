const fs=require('fs'),assert=require('assert');
global.window=global;require('./routes.js');require('./warp.js');require('./hunt.js');global.requestAnimationFrame=f=>{f();return 1};global.cancelAnimationFrame=()=>{};require('./map-data.js');require('./campaign.js');
class Elem{
 constructor(){this.children=[];this.dataset={};this.classList={add(){},remove(){},toggle(){},contains(){return false}};this.style={};this.value='';this.options=this.children}
 append(...a){this.children.push(...a)}add(a){this.append(a)}prepend(a){this.children.unshift(a)}
 replaceChildren(...a){this.children.splice(0,Infinity,...a)}
 setAttribute(k,v){this[k]=v;if(k.startsWith('data-'))this.dataset[k.slice(5)]=v}
 getAttribute(k){return this[k]}
 querySelector(t){return this.children.find(e=>e.class===t.slice(1)||e.tag===t)}
 addEventListener(){}getComputedTextLength(){return 36}
 getBoundingClientRect(){return {width:1100,height:800,left:0,top:0}}
 getContext(){return {isPointInPath:(p,x,y)=>p.r.reduce((z,r)=>r.reduce((a,[u,v],i)=>{let [l,b]=r[(i+1)%r.length];return a^((v>y)!=(b>y)&&x<(l-u)*(y-v)/(b-v)+u)},z),0)}}
}
global.Path2D=class{constructor(s){this.r=s.split('M').slice(1).map(t=>t.slice(0,-1).split('L').map(a=>a.split(',').map(Number)))}}
const els={};for(const m of fs.readFileSync('index.html','utf8').matchAll(/id="([^"]+)"/g))els[m[1]]=new Elem();
global.document={createElementNS:(ns,tag)=>Object.assign(new Elem(),{tag}),createElement:()=>new Elem(),getElementById:k=>els[k],addEventListener(){}};
global.Option=Elem;global.ResizeObserver=class{observe(){}};
global.localStorage={getItem(){},setItem(){}};global.matchMedia=()=>({matches:false});
let src=fs.readFileSync('app.js','utf8');
eval(src.replace('init();\n})();',`init().then(()=>{
 assert(ready);
 const snapshotHunt=backup();
 const query=(q,num)=>{$('huntQuery').value=q;$('huntQuery').oninput();assert.equal($('huntResults').children.length,num,q)};
 query('巨型翅膀',2);query('Toxic Seed',2);query('跳跳龍',4);query('暴走藤蔓',1);query('shaman orb',1);
 $('huntResults').children[0].onclick();assert.equal(picked.en,'Shaman');assert.equal(picked.count,31);
 assert.equal($('huntAreas').children.length,3);
 $('exactOnly').checked=true;$('exactOnly').onchange();assert.equal($('huntLayer').children[1].children.length,0);
 $('exactOnly').checked=false;
 for(const r of catalogRows){
  chooseHunt(r);assert.equal($('huntAreas').children.length,r.areas.length);
  if(r.kind==='首領')assert.equal($('bossLayer').children.length,r.count);
  else assert.equal($('huntLayer').children.filter((t,i)=>i%3===2).reduce((s,t)=>s+t.children.length,0),r.count);
 }
 $('routeTab').onclick();assert(!picked);assert(!$('routePane').hidden);assert.equal(backup(),snapshotHunt);
 $('huntTab').onclick();query('',catalogRows.length);console.log('hunt OK',catalogRows.length);
 const data0=backup();$('sweepPanel').parentElement=new Elem();$('radius').value='32';$('trip').value='0';
for(const id of Object.keys(window.sweeps)){switchSweep(id);assert(regions===native);for(const key of Object.keys(window.sweeps[id])){const [rr,ll,gg]=key.split('-');$('trip').value=ll;$('radius').value=rr;$('targets').dataset.goal=gg;paintSweep();showProgress(.5);showProgress(1);assert(!JSON.stringify($('sweepPath').children).includes('NaN'));}}
for(const id of Object.keys(window.warps)){
 switchSweep(id);$('trip').value='2';$('walkSpeed').value='5';
 for(const radius of [30,32])for(const goal of [95,98,100])for(const delay of [0,3,120])for(let cap=0;cap<=4;cap++){
 $('radius').value=radius;$('targets').dataset.goal=goal;$('jumpTime').value=delay;$('jumpCap').value=cap;
 paintSweep();assert(sweep.legs.length<=cap+1);assert.equal($('sweepFootprint').children[1].d,sweep.region.display);
 const costs=warps[id].db[radius+'-'+goal].filter(a=>a[3].length<=cap+1).map(a=>a[0]/5+delay*(a[3].length-1));
 assert(Math.abs(Math.min(...costs)-sweep.legs.reduce((s,l)=>s+l.d/10,0)-delay*(sweep.legs.length-1))<.00001);
 for(const b of $('stepList').children)b.onclick();
 showProgress(1);assert(!JSON.stringify($('sweepPath').children).includes('NaN'));
 if((id==='landing'||id==='garden')&&goal===100&&cap===4&&delay===3)console.log($('sweepTitle').textContent,$('warpStats').textContent);
 }}
 switchSweep('flame');assert.equal($('trip').value,'0');console.log('900 warp OK');switchSweep('');assert(regions===legacy);assert.equal(backup(),data0);console.log('132 OK');assert.equal($('portals').children.length,31);assert.equal($('passages').children.length,10);
 assert(prefs.hybrid);assert.equal(legacy.reduce((n,r)=>n+r.hybrid.split('M').length-r.path.split('M').length,0),9);assert.equal($('passages').children.length,10);$('baseMap').value='new';$('baseMap').onchange();const smoothPath=$('terrain').children[0].d;$('baseMap').value='grid';$('baseMap').onchange();assert.notEqual($('terrain').children[0].d,smoothPath);$('baseMap').value='new';$('baseMap').onchange();assert.equal($('terrain').children[0].d,smoothPath);const test=n=>assert.equal($('bossLayer').children.length,n);
 test(0);prefs.wild=true;render();test(29);prefs.events=true;render();test(67);prefs.suspect=true;render();test(68);$('bossDialog').showModal=()=>{};for(const g of $('bossLayer').children){assert(g.querySelector('text'));details(g.record);assert(g.record.zone);assert.equal($('zoneInfo').children[2].children.length,bossRows.filter(t=>t.zone===g.record.zone&&t.id===g.record.id).length);assert.equal($('bossStats').children.length,20)}
 prefs.events=prefs.suspect=false;prefs.bossName='大紅怪';render();test(5);
 let max=0,n=0;
 for(const r of native)for(const [u,v,name,k,id,x,y] of r.bosses)if(k===1){
 const p=project({x,y},native,legacy),q=showPoint(p);
 max=Math.max(max,Math.hypot(q.x-x,q.y-y));n++;
 markers.push(normalize({...p,name,color:'#ff1234'}))}
 render();const data=backup();prefs.classic=true;swapMap();render();assert.equal($('passages').children.length,10);assert.equal(backup(),data);prefs.classic=false;swapMap();render();assert.equal(backup(),data);assert.equal(parseBackup(data).length,n);
 console.log('PASS',n,max,$('status').textContent)
})})();`))
