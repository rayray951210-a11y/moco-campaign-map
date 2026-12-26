// Node 18+. Default is offline. --live prints a fresh comparison without writing files.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=JSON.parse(readFileSync(new URL('./spawns.json',import.meta.url)));
const live=process.argv.includes('--live');
const get=async path=>{
 const r=await fetch('https://mocodb-api.titan.tf/api/entities/'+path,{signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error(path+' HTTP '+r.status);
 return (await r.json()).entity;
};
if(live){
 const campaign=await get('campaign/campaign-1');
 assert.deepEqual(campaign.data.areas.map(t=>t.area.key).sort(),[...db.areas].sort(),'Campaign changed, check area mapping');
 for(const m of db.mobs){
  const a=await get(m.path);
  assert.equal(a.key,m.key,m.path);
  const rows=a.data.spawns.filter(s=>db.areas.includes(s.area.key)).map(s=>[db.areas.indexOf(s.area.key)+1,s.zone,s.encounter,s.placements,!!s.randomEvent]);
  if(JSON.stringify([...rows].sort())!==JSON.stringify([...m.sites].sort()))console.error('Changed',m.zh,a.gameVersion,JSON.stringify(rows));
  m.sites=rows;m.version=a.gameVersion;
 }
}
assert.equal(new Set(db.areas).size,11);
assert.equal(new Set(db.mobs.map(m=>m.key)).size,37);
assert.equal(db.labels.length,db.areas.length);
for(const m of db.mobs)for(const [i,z,e,n,r] of m.sites){
 assert(db.labels[i-1]&&z&&typeof e==='boolean'&&Number.isInteger(n)&&n>=0&&typeof r==='boolean',m.path);
}
const sum=(m,flag)=>db.labels.map((label,j)=>{
 const rows=m.sites.filter(([i,,e])=>i===j+1&&e===flag);
 return rows.length?label+' '+rows.reduce((n,s)=>n+s[3],0):'';
}).filter(Boolean).join('、')||'—';
console.log('|種類|非遭遇配置|遭遇配置|\n|---|---|---|');
for(const m of db.mobs)console.log('|['+m.zh+'](https://mocodb-api.titan.tf/api/entities/'+m.path+')|'+sum(m,false)+'|'+sum(m,true)+'|');
console.error([...new Set(db.mobs.map(m=>m.version))],db.mobs.length,'entities',db.mobs.flatMap(m=>m.sites).length,'records');
