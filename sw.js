const CACHE='planner-v4';
const FILES=['./','index.html','styles.css','app.js','items.js','sched.js','reminders.js','extra.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
// Сначала сеть (чтобы обновления приходили сами), без сети — кэш
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.location.origin))return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{
    if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}
    return r;
  }).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});

importScripts('sched.js');
const readData=()=>new Promise(ok=>{
  const r=indexedDB.open('planner',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('kv');
  r.onsuccess=()=>{const g=r.result.transaction('kv').objectStore('kv').get('data');g.onsuccess=()=>ok(g.result);g.onerror=()=>ok()};
  r.onerror=()=>ok();
});
self.addEventListener('push',e=>e.waitUntil((async()=>{
  const now=Date.now(),data=await readData();
  const list=(data?.reminders||[]).filter(r=>schedule(r,now-600000,2).some(t=>t<=now+60000));
  const show=(title,body,tag)=>self.registration.showNotification(title,{body,tag,icon:'icon-192.png'});
  if(!list.length)return show('Планировщик','Откройте приложение','planner');
  await Promise.all(list.map(r=>show(r.title,'Напоминание',r.id)));
})()));
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window'}).then(c=>c[0]?c[0].focus():self.clients.openWindow('./')));
});
