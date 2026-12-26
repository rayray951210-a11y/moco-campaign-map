// Node 18+. Default: fetch both area entities. Offline: pass saved area-response JSONs.
// This tests POI-to-fog geometry, not quest scripts or buried-item spawn rules.
import {readFileSync} from 'node:fs';
const slugs=['temples-edge','hall-of-idols'];
const payloads=process.argv.length>2
 ? process.argv.slice(2).map(path=>JSON.parse(readFileSync(path,'utf8')))
 : await Promise.all(slugs.map(async slug=>{
    const res=await fetch('https://mocodb-api.titan.tf/api/entities/area/'+slug,{signal:AbortSignal.timeout(30000)});
    if(!res.ok)throw Error(slug+': HTTP '+res.status);
    return res.json();
 }));
function distance({x,y},rings){
 let inside=false,min=Infinity;
 for(const ring of rings??[])for(let i=0;i<ring.length;i+=2){
  const a=ring[i],b=ring[i+1],j=(i+2)%ring.length,c=ring[j],d=ring[j+1];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
  const dx=c-a,dy=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
  min=Math.min(min,Math.hypot(x-a-t*dx,y-b-t*dy));
 }
 return inside?0:min;
}
for(const {entity:e} of payloads){
 const m=e.data.map;
 const archaeologists=m.markers.filter(p=>p.layer==='poi'&&/archeolog|archaeolog/i.test(p.label));
 const result=archaeologists.map(p=>({
  poi:{id:p.id,xy:[p.x,p.y]},
  closestFogs:m.zones.filter(z=>z.kind==='chaosFog').map(z=>({
   id:z.id,distance:distance(p,z.rings),rule:z.rule,stats:z.stats
  })).sort((a,b)=>a.distance-b.distance).slice(0,3).map(z=>({...z,distance:+z.distance.toFixed(3)}))
 }));
 console.log(JSON.stringify({area:e.name,version:e.gameVersion,archaeologists:result,
  detectorPois:m.markers.filter(p=>p.layer==='poi'&&/detector|digging|excavat|annals/i.test(p.label))
 },null,2));
}
