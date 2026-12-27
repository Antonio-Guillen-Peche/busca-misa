// Genera docs/sw.js con la lista de archivos y una huella: cada versión estrena su caché.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const l = readdirSync('docs', { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && !/^(sw\.js|\.|index\.html)/.test(e.name) && !/(cyrillic|greek|vietnamese|marker|layers)/.test(e.name)).map((e) => (e.parentPath + '/' + e.name).slice(5)).sort();
const h = createHash('sha256').update(readFileSync('docs/index.html'));
for (const f of l) h.update(f).update(readFileSync('docs/' + f));
writeFileSync('docs/sw.js', `// Generado por sw.mjs. No editar.
const C='busca-misa:${h.digest('hex').slice(0, 12)}',L=${JSON.stringify(['./', ...l])};
addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(C);
  await c.addAll(L.map(r=>new Request(r,{cache:'reload'})));
  // La versión 1.0.0 no sabe pedir la instalación: a ella se la releva sin preguntar.
  if((await caches.keys()).some(k=>k.startsWith('bm-')))await skipWaiting();
})()));
addEventListener('message',e=>{if(e.data==='INSTALAR')e.waitUntil(skipWaiting())});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^(bm-|busca-misa:)/.test(x)&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||!u.href.startsWith(registration.scope))return;e.respondWith(caches.open(C).then(c=>c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
`);
writeFileSync('docs/.nojekyll', '');
