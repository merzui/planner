const CACHE='planner-v13';
const FILES=['./','index.html','styles.css','app.js','items.js','extra.js','about.js','map.js','fx.js','ny.js','leaflet.js','leaflet.css','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('planner-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
// Сначала сеть (чтобы обновления приходили сами), без сети — кэш
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.location.origin))return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{
    if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}
    return r;
  }).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
