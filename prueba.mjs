import { chromium } from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
http.createServer((q,r)=>{if(q.url==='/vacio'){r.writeHead(200,{'content-type':'text/html'});return r.end('<p>x')}let p=q.url.split('?')[0].replace('/busca-misa','');if(p==='/'||!p)p='/index.html';const f='docs'+p;if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f))}).listen(8123);
{const {educado,espejo}=await import('./lector/comun.mjs');const {getafe,GETAFE}=await import('./lector/diocesis.mjs');const {repartir}=await import('./src/envivo.js');const {mismoPueblo}=await import('./src/fuentes.js');
try{const G=getafe((await educado(GETAFE)).texto),E=(await espejo('ES')).filter(c=>c.lat>39.9&&c.lat<40.5&&c.lng>-4.6&&c.lng<-3),r=repartir(G,E.map(c=>({id:c.id,nombre:c.name,pueblo:c.city||''})),mismoPueblo);console.log('GETAFE webs',G.length,'emparejadas',r.size);[...r].slice(0,12).forEach(([i,f])=>console.log('  ',i,'<=',f.nombre,f.lugar,f.u))}catch(e){console.log('GETAFE',e)}}
const b=await chromium.launch({channel:'chrome'});
const M='https://guiadiocesana.archimadrid.com/mapa',J='https://r.jina.ai/';
const lugares=['Casarrubuelos:40.172:-3.831','Vigo:42.23:-8.71'];
for(const L of lugares){const [n,lat,lon]=L.split(':');console.log('=====',n);
 const c=await b.newContext({viewport:{width:390,height:844},locale:'es-ES',timezoneId:'Europe/Madrid',geolocation:{latitude:+lat,longitude:+lon},permissions:['geolocation'],serviceWorkers:'block'});const p=await c.newPage();
 const t0=Date.now();
 p.on('response',r=>/busca-misa-lector|jina/.test(r.url())&&console.log('  ',r.status(),decodeURIComponent(r.url()).slice(0,150),((Date.now()-t0)/1000).toFixed(0)+'s'));const nada=()=>{};nada('x',async r=>{const u=r.url();if(/localhost|tile/.test(u))return;const s=await r.response();console.log('  ',((Date.now()-t0)/1000).toFixed(1),s?.status(),r.method(),u.slice(0,150))});
 p.on('requestfailed',r=>console.log('  ',((Date.now()-t0)/1000).toFixed(1),'FALLA',r.failure()?.errorText,r.url().slice(0,150)));
 await p.goto('https://antonio-guillen-peche.github.io/busca-misa/');await p
.waitForTimeout(3000);
 await p.getByRole('button',{name:/Buscar cerca de mí|Usar mi ubicación/}).first().click();
 await p.waitForSelector('.mejor',{timeout:40000}).catch(()=>console.log('sin tarjeta'));
 await p.waitForTimeout(1500);await p.waitForFunction(()=>!document.querySelector('.envivo'),null,{timeout:90000}).catch(()=>console.log('sigue leyendo'));
 console.log('VERSION 1.5.0',await p.evaluate(async()=>(await (await fetch(document.querySelector('script[type=module]').src)).text()).includes('1.5.0')));console.log('TARJETA',(await p.locator('.mejor').first().innerText().catch(()=>'')).replace(/\n/g,' | '));
 console.log('ANTES',(await p.locator('[role=status]').allInnerTexts()).join(' / '));await p.waitForTimeout(6000);console.log('CUENTA',(await p.locator('[role=status]').allInnerTexts()).join(' / '));
 console.log('CON WEB',await p.evaluate(()=>{const u=JSON.parse(localStorage.getItem('bm:ultimo')||'{}');return (u.lista||[]).filter(g=>g.web||g.diocesis).map(g=>g.nombre+(g.web?' [web]':'')+(g.diocesis?' [DIO '+g.diocesis.u.slice(8,70)+' '+(g.diocesis.r||'')+' '+JSON.stringify(g.diocesis.t[0].s).slice(0,90)+']':'')).join('\n         ')}));
 if(0)console.log('WEBS',await p.evaluate(()=>{const w=JSON.parse(localStorage.getItem('bm:webs')||'{}');return Object.entries(w).map(([k,v])=>k+' web:'+(v.web?.u||v.web)+' dio:'+(v.diocesis?.u||v.diocesis)).join('\n')+'\nguia '+(JSON.parse(localStorage.getItem('bm:guia')||'{}').l?.length)}));
 await c.close();await new Promise(r=>setTimeout(r,3000));}
await b.close();process.exit(0);
