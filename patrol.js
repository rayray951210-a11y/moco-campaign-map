// Shared by the page and its planning worker. No DOM or player data is required.
'use strict';
function createPatrol({campaign,warps,sweeps}){
const native=campaign.regions;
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
 const grid={open,key,xy,w,x0:l-1,y0:t-1};walkGrids.set(id,grid);return grid;
}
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
// A search often ends after a few tiles. Reuse buffers and stamp only visited tiles.
let searchBuffers;
function nearestScan(grid,start,remaining,limit,jumps=[],penalty=0){
 const {open,w,xy}=grid,n=open.length;
 if(!searchBuffers||searchBuffers.n<n){
  // Each expanded tile can add at most eight entries, plus the initial roots.
  const capacity=n*8+1+jumps.length;
  searchBuffers={n,run:0,seen:new Uint32Array(n),dist:new Float64Array(n),prev:new Int32Array(n),
   heapCost:new Float64Array(capacity),heapTile:new Int32Array(capacity)};
 }
 const {seen,dist,prev,heapCost,heapTile}=searchBuffers;
 if(searchBuffers.run===0xffffffff){seen.fill(0);searchBuffers.run=0}
 const run=++searchBuffers.run;
 const radius=Math.sqrt(limit);
 function covered(x,y){
  for(let j=0;j<remaining.length;j++){
   const p=remaining[j],dy=y-p.cy;
   if(dy>=-radius&&dy<=radius&&(x-p.cx)**2+dy*dy<=limit)return true;
  }
  return false;
 }
 let size=1;
 dist[start]=0;prev[start]=-1;seen[start]=run;
 heapCost[0]=0;heapTile[0]=start;
 for(const j of jumps)if(open[j]&&seen[j]!==run){
  dist[j]=penalty;prev[j]=-1;seen[j]=run;
  heapCost[size]=penalty;heapTile[size++]=j;
 }
 const steps=grid.steps??=[-1,1,-w,w,-w-1,-w+1,w-1,w+1];
 while(size){
  const cost=heapCost[0],i=heapTile[0],last=heapCost[--size],tile=heapTile[size];
  if(size){
   let k=0;
   while(2*k+1<size){
    let c=2*k+1;
    if(c+1<size&&heapCost[c+1]<heapCost[c])c++;
    if(last<=heapCost[c])break;
    heapCost[k]=heapCost[c];heapTile[k]=heapTile[c];k=c;
   }
   heapCost[k]=last;heapTile[k]=tile;
  }
  if(cost>dist[i])continue;
  if(covered(grid.x0+2*(i%w),grid.y0+2*Math.floor(i/w))){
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
  for(let dir=0;dir<8;dir++){
   const step=steps[dir],j=i+step,diagonal=dir>=4;
   const next=cost+(diagonal?Math.SQRT2:1);
   if(!open[j]||(seen[j]===run&&next>=dist[j]))continue;
   if(diagonal&&(!open[i+steps[dir%2]]||!open[i+steps[dir<6?2:3]]))continue;
   dist[j]=next;prev[j]=i;seen[j]=run;
   let k=size++;
   while(k){
    const p=(k-1)>>1;
    if(heapCost[p]<=next)break;
    heapCost[k]=heapCost[p];heapTile[k]=heapTile[p];k=p;
   }
   heapCost[k]=next;heapTile[k]=j;
  }
 }
 return null;
}
const walkLength=pts=>pts.slice(1).reduce((d,[x,y],i)=>d+Math.hypot(x-pts[i][0],y-pts[i][1])/2,0);
const stationName=index=>String.fromCharCode(65+index);
const patrolCache=new Map();
function targetWalk(targets,id,rad,style=0,cap=0,penalty=0,origin=null){
 if(!targets?.length)return null;
 // Routes depend on native coordinates, not card selection order, images or zoom.
 const cacheKey=JSON.stringify([id,rad,style,cap,penalty,origin,targets.map(p=>[p.cx,p.cy])]);
 if(patrolCache.has(cacheKey))return patrolCache.get(cacheKey);
 const grid=walkGrid(id),{open,key,xy}=grid,limit=(2*rad)**2;
 const stations=warps[id]?.starts||[],starts=origin?[origin]:stations;
 const jumps=stations.map(p=>key(...p));
 let best=null,bestCost=Infinity;
 // Always compare the jump heuristic against the same trip made entirely on foot.
 for(const budget of style===2&&cap&&jumps.length?[0,cap]:[0]){
  for(const [index,start] of starts.entries()){
   let here=key(...start),remaining=targets.slice();
   if(!open[here])continue;
   const paths=[[start]];
   while(remaining.length){
    const next=nearestScan(grid,here,remaining,limit,paths.length<=budget?jumps:[],penalty);
    if(!next)break;
    if(next.root!==here)paths.push([xy(next.root)]);
    paths.at(-1).push(...next.leg);here=next.i;
    const [x,y]=xy(here);
    let keep=0;
    for(const p of remaining)if((x-p.cx)**2+(y-p.cy)**2>limit)remaining[keep++]=p;
    remaining.length=keep;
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
function approach(id,points,loop,origin=null){
 const grid=walkGrid(id),p=points[0],starts=origin?[origin]:warps[id]?.starts;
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
let gates;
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
   const [x,y]=campaign.links[i+1];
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
function campaignPlan(ids,{targeted,style,reach,cap,penalty,rad,goal,firstZone,crossStart},zones){
 const warp=style===2,pending=new Set(ids),legs=[];
 if(!pending.size)return null;
 // Without a preferred start, begin at an end of the selected subtree.
 const maxRange=id=>{const paths=connectionsFrom(id);return Math.max(...ids.map(z=>paths.get(z)?.length||0))};
 const candidates=ids.filter(id=>warps[id]);
 const preferred=pending.has(firstZone)&&warps[firstZone]?firstZone:null;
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
  const grid=walkGrid(first),stations=warps[first].starts;
  const near=nearestScan(grid,grid.key(...door),stations.map(([cx,cy])=>({cx,cy})),0);
  if(!near)return null;
  point=grid.xy(near.i);
 }
 while(pending.size){
  const routes=connectionsFrom(here);
  const id=[...routes.keys()].find(z=>pending.has(z));
  if(!id)return null;
  pending.delete(id);
  const info=warps[id],jump=warp&&!!info&&id!==here;
  if(!jump&&id!==here&&!travel(id))return null;
  const start=jump?null:point;
  let paths;
  if(targeted){
   const plan=targetWalk(zones[id],id,reach,warp?2:0,cap,penalty,start||null);
   if(!plan)return null;
   partial ||= plan[1]<plan[2];paths=plan[5];
  }else if(warp&&info&&!start){
   const cost=a=>a[0]+penalty*(a[3].length-1);
   paths=info.db[rad+'-'+goal].filter(a=>a[3].length<=cap+1).reduce((a,b)=>cost(a)<=cost(b)?a:b)[3];
  }else{
   const path=sweeps[id][rad+'-0-'+goal][3];
   const entry=approach(id,path,false,start||null);
   if(!entry)return null;
   paths=[entry.walk];
  }
  paths.forEach((pts,i)=>add(id,pts,jump||i>0));
 }
 if(style===1&&(!travel(first)||!connect(legs[0].pts[0])))return null;
 return {legs,partial};
}

function solve({id,ids,zones,options}){
 if(ids)return campaignPlan(ids,options,zones);
 const {reach,style,cap,penalty,origin}=options;
 return targetWalk(zones[id],id,reach,style,cap,penalty,origin);
}
return {solve,walkGrid,clearWalk,roadPoint,connectionsFrom,approach,walkLength,stationName};
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 let planner;
 self.onmessage=({data})=>{
  if(data.init){planner=createPatrol(data.init);return}
  self.postMessage(planner.solve(data));
 };
}else globalThis.createPatrol=createPatrol;
