const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const handlers={},saved=new Map(),base='https://example.test/map/',network=[];
const scope={URL,Response,self:{location:{href:base+'sw.js',origin:'https://example.test'},addEventListener:(name,fn)=>handlers[name]=fn,clients:{claim:async()=>{}}},caches:{open:async()=>({addAll:async files=>files.forEach(f=>saved.set(new URL(f,base).href,new Response('installed '+f))),match:async r=>saved.get(typeof r==='string'?new URL(r,base).href:r.url),put:async(r,v)=>saved.set(r.url,v)}),keys:async()=>[]},fetch:async r=>{network.push(r.url);if(!scope.online)throw Error('offline');return new Response('live '+r.url)},online:true};
vm.runInNewContext(fs.readFileSync('sw.js','utf8'),scope);
(async()=>{
 let p;handlers.install({waitUntil:x=>p=x});await p;
 function request(path,mode='cors'){let result;handlers.fetch({request:{method:'GET',url:new URL(path,base).href,mode},respondWith:x=>result=x});return result}
 const r=await request('app.js?v=0131');assert.equal(await r.text(),'installed ./app.js?v=0131');assert.equal(network.length,0);
 assert.equal(await (await request('patrol.js?v=0131')).text(),'installed ./patrol.js?v=0131');
 const nav=await request('./','navigate');assert.match(await nav.text(),/^live/);assert.equal(network.length,1);
 assert.equal(request('app.js?v=100'),undefined,'new versions must not use the old cache');
 assert.equal(request('https://mocodb-api.titan.tf/icon.webp'),undefined,'leave third-party cache to browser');
 scope.online=false;assert.match(await (await request('./','navigate')).text(),/^installed/);
 assert.equal(await (await request('hunt.js?v=0131')).text(),'installed ./hunt.js?v=0131');
 console.log('PASS versioned cache-first, online navigation and offline shell');
})().catch(e=>{console.error(e);process.exitCode=1});
