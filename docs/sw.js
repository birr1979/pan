// PAN service worker: the site works like an app and visited pages open offline.
const V='pan-1b7198c2ef',scope=self.registration.scope,CORE=['','style.css','site.js','logo.png','offline/'].map(p=>scope+p);
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const keep=(r,res)=>{if(res.ok&&res.type==='basic'){const c=res.clone();caches.open(V).then(x=>x.put(r,c))}return res};
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||!r.url.startsWith(scope))return;
  if(/\/admin(\.json|\/)/.test(u.pathname)||/\.(mp4|mov|pptx|pdf|zip)$/i.test(u.pathname))return; // always live; big files are not stored
  if(r.mode==='navigate'||/\.(json|js|css)$/.test(u.pathname)){ // newest first, stored copy when offline
    e.respondWith(fetch(r).then(res=>keep(r,res)).catch(()=>caches.match(r).then(m=>m||(r.mode==='navigate'?caches.match(scope+'offline/'):Response.error()))));return}
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>keep(r,res)))); // photos: stored copy first
});
