const CACHE='sr-tool-v7.12.4-20270101';
const CORE=['./','./index.html','./invoice.html','./invoice.js','./deb-rechnung-vorlage.png','./manifest.webmanifest','./icons/icon-180.png','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const store=await caches.open(CACHE);
    await Promise.all(CORE.map(async path=>{
      const response=await fetch(path,{cache:'reload'});
      if(response.ok)await store.put(path,response);
      else if(!path.includes('icons/')&&!path.includes('manifest'))throw new Error('Datei fehlt '+path);
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith('sr-tool-v')&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
const paths=new Map(CORE.map(p=>[new URL(p,self.registration.scope).href,p]));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const u=new URL(event.request.url);
  // Druckzeit und Versionsnummern ändern den Inhalt der statischen Dateien nicht.
  const path=paths.get(u.origin+u.pathname);
  if(!path)return;
  const response=fetch(event.request,{cache:'no-store'});
  event.waitUntil(response.then(r=>{
    if(r.ok){const copy=r.clone();return caches.open(CACHE).then(c=>c.put(path,copy))}
  }).catch(()=>{}));
  event.respondWith(response.catch(async()=>{
    const store=await caches.open(CACHE);
    return await store.match(path)||Response.error();
  }));
});
