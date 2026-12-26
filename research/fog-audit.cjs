// Reproduce region-only encounter evidence; works offline, no game files.
const assert = require('node:assert/strict');
const db = require('./spawns.json');
global.window = {};
require('../campaign.js');
require('../hunt.js');
const ids = ['landing','edge','ruins','tunnels','garden','idols','interior','corrupt','flame','vapor','cave'];
const monsters = db.mobs.filter(m => m.path.startsWith('monster/'));
const encounters = monsters.flatMap(m => m.sites.filter(s => s[2]).map(s => ({name:m.name,site:s})));
const fogAreas = Object.fromEntries(monsters.map(m => [m.name,Object.fromEntries(ids.map((id,i) => [id,m.sites.filter(s => s[0]===i+1&&s[2]).reduce((n,s)=>n+s[3],0)]).filter(([,n])=>n>0))]));
assert.deepEqual(window.huntData.fogAreas,fogAreas);
console.log('|區域|遭遇配置小怪（配置筆數）|\n|---|---|');
ids.forEach((id,i) => console.log('|'+db.labels[i]+'|'+(monsters.filter(m=>fogAreas[m.name][id]).map(m=>m.zh+' '+fogAreas[m.name][id]).join('、')||'—')+'|'));
console.log('Encounter monsters:', monsters.filter(m=>Object.keys(fogAreas[m.name]).length).length, '/', monsters.length, 'rows:', encounters.length, 'placements:', encounters.reduce((n,{site})=>n+site[3],0));
const zoneGroups = new Map();
for(const m of db.mobs)for(const [i,z,e,n] of m.sites)if(e){
 const key=i+'|'+z;
 const entries=zoneGroups.get(key)||[];
 entries.push({name:m.name,n});
 zoneGroups.set(key,entries);
}
console.log('Cross-entity encounter zones:',JSON.stringify([...zoneGroups].filter(([,list])=>list.length>1)));
const bossGroups = new Map();
let mixed=0, fogPins=0;
for(const r of window.campaign.regions)for(const b of r.bosses){
 const zone=r.zoneCodes[b[4]], i=ids.indexOf(r.id)+1;
 if(b[3]===0){
  fogPins++;
  if(zoneGroups.get(i+'|'+zone)?.some(m=>monsters.some(n=>n.name===m.name)))mixed++;
 }
 if(b[3]!==1)continue;
 const k=r.id+'|'+zone, g=bossGroups.get(k)||[];
 g.push(b);bossGroups.set(k,g);
}
console.log('Fog boss pins:',fogPins,'matching small-monster encounter zones:',mixed);
console.log('|區域|怪物|同 zone 點數|NPCCountPercent|點數×設定/100（僅假設）|\n|---|---|---:|---:|---:|');
for(const [k,b] of bossGroups){
 assert(b.every(t=>t[7][4]===b[0][7][4]));
 const p=b[0][7][4];
 console.log('|'+db.labels[ids.indexOf(k.split('|')[0])]+'|'+b[0][2]+'|'+b.length+'|'+p+'|'+(b.length*p/100).toFixed(2)+'|');
}
console.log('Wild boss groups:',bossGroups.size,'pins:',[...bossGroups.values()].flat().length,'frequencies:',[...new Set([...bossGroups.values()].flat().map(b=>b[7][2]))],'block:',[...new Set([...bossGroups.values()].flat().map(b=>b[7][3]))]);
