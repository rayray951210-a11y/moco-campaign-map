const assert=require('node:assert/strict');
global.window=global;require('../hunt.js');
const source=require('./garden-boomer.json'),data=require('./spawns.json');
const exact=source.markers.map(p=>[167+2*p.x,767-2*p.y,Number(p.ambush)]);
const local=huntData.spots.Boomer.garden.map(p=>[p[0],p[1],Number(!!p[2])]);
const sort=a=>a.map(JSON.stringify).sort();
assert.deepEqual(sort(local),sort(exact));
assert.equal(source.markers.filter(p=>!p.ambush).length,13);
assert.equal(source.markers.filter(p=>p.ambush).length,17);
for(const p of source.markers){
 assert(p.zone.startsWith('c01_m05_openarea_'));
 assert.equal(p.stats['zones.SpawnChancePercent'],p.ambush?10:100);
 assert.equal(p.stats['zones.MinimumBlockedSeconds'],p.ambush?60:30);
}
const fog=data.mobs.find(m=>m.name==='Boomer').sites.filter(([map,group,isFog])=>map===5&&isFog);
assert.equal(fog.reduce((n,p)=>n+p[3],0),11);
assert.equal(huntData.fogAreas.Boomer.garden,11);
assert(local.every(p=>p.length===3));
console.log('PASS: garden Boomer 13 normal + 17 ambush, exact transformed coordinates; 11 unlocated encounter configs');
const ruins=require('./ruins-boomer.json').markers;
assert.deepEqual(sort(ruins.map(p=>[641+2*p.x,1047-2*p.y,Number(p.ambush)])),sort(huntData.spots.Boomer.ruins.map(p=>[p[0],p[1],Number(!!p[2])])));
for(const [suffix,n,chance,block,count] of [['strong_Boomer',8,100,30,60],['strong_Boomer_Quest_Spiritmask',16,100,10,20],['ambush_strong_Boomer_Quest_Spiritmask',13,5,10,20]]){
 const a=ruins.filter(p=>p.zone==='c01_m03_openarea_'+suffix);
 assert.equal(a.length,n);
 for(const p of a)assert.deepEqual(['SpawnChancePercent','MinimumBlockedSeconds','NPCCountPercent','NPCSpawnFrequencySec'].map(k=>p.stats['zones.'+k]),[chance,block,count,10]);
}
console.log('PASS: 37 Ruins Boomer coordinates, ambush flags and all 3 profiles');
