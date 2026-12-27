const CACHE='moco-map-v0.14.0';
const FILES=['./','./index.html','./map-data.js?v=0140','./fog-sites.js?v=0140','./campaign.js?v=0140','./hunt.js?v=0140','./warp.js?v=0140','./routes.js?v=0140','./patrol.js?v=0140','./mainline.css?v=0140','./mainline-data.js?v=0140','./mainline.js?v=0140','./app.js?v=0140'];
const SCRIPTS=new Set(FILES.filter(p=>p.includes('?v=')).map(p=>new URL(p,self.location.href).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('moco-map-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 // Only fully versioned scripts are cache-first. A new HTML version still comes from the network.
 if(SCRIPTS.has(e.request.url)){
  e.respondWith(caches.open(CACHE).then(async c=>{
   const saved=await c.match(e.request);if(saved)return saved;
   const r=await fetch(e.request);if(r.ok)await c.put(e.request,r.clone()).catch(()=>{});return r;
  }));return;
 }
 // Offline uses the complete installed shell, not a mix of HTML and scripts from different versions.
 if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(async()=>await (await caches.open(CACHE)).match('./index.html')||new Response('Offline',{status:503})));
});
