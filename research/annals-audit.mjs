// Node 18+. Read the current API, or run against an already acquired area JSON:
// node research/annals-audit.mjs [area-response.json]
import {readFileSync} from 'node:fs';
const url='https://mocodb-api.titan.tf/api/entities/area/tangled-tunnels';
const payload=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')):await (async()=>{
 const res=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!res.ok)throw Error('HTTP '+res.status);return res.json();
})();
const e=payload.entity,m=e.data.map;
const q=m.zones.find(z=>z.kind==='questArea'&&z.label.includes('Chapters of the Annals'));
if(!q?.circle)throw Error('Annals quest circle missing or changed');
const {x,y,radius}=q.circle;
function distance(rings){
 let inside=false,min=Infinity;
 for(const ring of rings??[])for(let i=0;i<ring.length;i+=2){
  const [a,b]=[ring[i],ring[i+1]],j=(i+2)%ring.length,c=ring[j],d=ring[j+1];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
  const dx=c-a,dy=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
  min=Math.min(min,Math.hypot(x-a-t*dx,y-b-t*dy));
 }
 return inside?0:min;
}
const fog=m.zones.filter(z=>z.kind==='chaosFog').map(z=>({id:z.id,boundaryDistance:distance(z.rings),boss:z.stats.some(s=>s.label==='Boss fight'&&s.value===true)})).sort((a,b)=>a.boundaryDistance-b.boundaryDistance);
console.log(JSON.stringify({version:e.gameVersion,area:e.name,quest:{id:q.id,center:[x,y],radius,stats:q.stats},archeologists:m.markers.filter(z=>/archeolog|archaeolog/i.test(z.label)),detectorPOIs:m.markers.filter(z=>z.layer==='poi'&&/detector|digging|excavat/i.test(z.label)),intersectingFogs:fog.filter(z=>z.boundaryDistance<=radius).map(z=>({...z,boundaryDistance:+z.boundaryDistance.toFixed(3)}))},null,2));
// A geometric intersection is only a candidate for follow-up; no loot source has been identified.
