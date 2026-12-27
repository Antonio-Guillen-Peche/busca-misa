// Genera docs/sw.js con la lista de archivos y una huella: cada versión estrena su caché.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const l = readdirSync('docs', { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && !/^(sw\.js|\.)/.test(e.name) && !/(cyrillic|greek|vietnamese)/.test(e.name)).map((e) => (e.parentPath + '/' + e.name).slice(5));
const h = createHash('sha256');
for (const f of l) h.update(readFileSync('docs/' + f));
writeFileSync('docs/sw.js', `const C='bm-${h.digest('hex').slice(0, 12)}',L=${JSON.stringify(['./', ...l])};
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(L)))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('bm-')&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;e.respondWith(caches.open(C).then(c=>c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
`);
writeFileSync('docs/.nojekyll', '');
