// Generado por sw.mjs. No editar.
const C='busca-misa:655b9481cf74',L=["./","assets/index-CZZK-XPT.js","assets/index-DN3SM5f8.css","assets/manrope-extra-wght-normal-3zZWPSWo.woff2","assets/manrope-latin-ext-wght-normal-pZew50i2.woff2","assets/manrope-latin-wght-normal-DJf-PKTH.woff2","icono-180.png","icono-192.png","icono-512.png","manifest.webmanifest"];
addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(C);
  await c.addAll(L.map(r=>new Request(r,{cache:'reload'})));
  // La versión 1.0.0 no sabe pedir la instalación: a ella se la releva sin preguntar.
  if((await caches.keys()).some(k=>k.startsWith('bm-')))await skipWaiting();
})()));
addEventListener('message',e=>{if(e.data==='INSTALAR')e.waitUntil(skipWaiting())});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^(bm-|busca-misa:)/.test(x)&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||!u.href.startsWith(registration.scope))return;e.respondWith(caches.open(C).then(c=>c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
