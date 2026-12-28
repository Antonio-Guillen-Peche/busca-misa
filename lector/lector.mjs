// Recorre las webs propias de las parroquias y guarda su horario por zonas en datos/es/.
// No lee las webs de las diócesis: sus avisos legales piden autorización.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { educado, enlaces, espejo, lineas } from './comun.mjs';
import { NO_VALE, leer, paraDia } from './leer.mjs';
import { GETAFE, getafe } from './diocesis.mjs';
import { mismoPueblo } from '../src/fuentes.js';
import { repartir } from '../src/envivo.js';
import { deEmber, diaSemana, sumar } from '../src/horarios.js';
const FUERA = /(^|\.)(archi?|dioces|bisbat|arquebisbat|arzobispad|obispad|iglesia(en|de)|iglesianavarra|esglesia|elizagipuzkoa|bizkeliza|mondonedoferrol|declausura|siguenza-|conferenciaepiscopal)|misas\.org|horariosdemisa|masstimes|facebook|instagram|twitter|x\.com|youtu|wikipedia|wikimedia|google\.(com|es)$|goo\.gl|linktr|whatsapp|artmedieval|tripadvisor|turismo|ayuntamiento|calahorra\.es|monasteriodelescorial/i;
const propia = (h) => /\.archimadrid\.es$/.test(h) && !/^(www|guiadiocesana)\./.test(h);
const web = (c) => c.links?.find((x) => x.kind === 'website')?.url;
const sinCodificar = (u) => { try { return decodeURIComponent(u); } catch { return u; } };
const hoy = new Date().toISOString().slice(0, 10), fin = Date.now() + 75 * 6e4;
const ES = (await espejo('ES')).filter((c) => c.status !== 'closed');
const insiste = async (u) => { for (let i = 0; ; i++) try { return await educado(u, { seg: 40 }); } catch (e) { if (i > 3 || e.message === 'robots') throw e; await new Promise((r) => setTimeout(r, 8000)); } };
// Parroquias de Getafe sin web en el directorio: la dirección sale de la lista de su diócesis
try {
  const suyas = ES.filter((c) => c.lat > 39.9 && c.lat < 40.5 && c.lng > -4.6 && c.lng < -3), id = new Map(suyas.map((c) => [c.id, c]));
  const r = repartir(getafe((await insiste(GETAFE)).texto), suyas.map((c) => ({ id: c.id, nombre: c.name, pueblo: c.city || '' })), mismoPueblo);
  let k = 0;
  for (const [i, f] of r) { const c = id.get(i); if (!web(c) || FUERA.test(new URL(web(c)).host)) { c.links = [{ kind: 'website', url: f.u }]; k++; } }
  console.log('Getafe: webs añadidas', k);
} catch (e) { console.log('Getafe', e.message); }
const todas = ES.filter(web), usos = {}, l = [];
for (const c of todas) try {
  const u = new URL(web(c)), h = u.host.replace(/^www\./, '');
  if (!/^https?:$/.test(u.protocol) || (FUERA.test(h) && !propia(h) && h !== 'sites.google.com')) continue;
  c.u = u.href; c.h = h; (usos[h] ||= []).push(c); l.push(c);
} catch { /* dirección mala */ }
const n = { iglesias: todas.length, propias: l.length, visitadas: 0, fallo: 0, robots: 0, sinHorario: 0, leidas: 0, igualDom: 0, distintoDom: 0, sinCotejo: 0 }, res = {}, dif = [], caidas = new Set();
async function una(c) {
  const sola = usos[c.h].length === 1;
  if (!sola && usos[c.h].filter((x) => x.u === c.u).length > 1) return;
  let p;
  try { p = await educado(c.u); n.visitadas++; } catch (e) { if (e.message === 'robots') n.robots++; else { n.fallo++; caidas.add(c.id); } return; }
  let r = null, u = p.url;
  if (new URL(p.url).host.replace(/^www\./, '') !== c.h && FUERA.test(new URL(p.url).host)) return;
  // Primero la página dedicada al horario; la portada, si no la hay. En webs compartidas, solo la suya.
  const otras = sola ? [...new Set(enlaces(p.texto, p.url).filter((x) => { const y = new URL(x.u); return y.origin === new URL(p.url).origin && !NO_VALE.test(sinCodificar(x.u) + ' ' + x.t) && !/\.(pdf|jpe?g|png|docx?)$/i.test(y.pathname) && /misas|horari|cultos|eucarist|misses/i.test(x.t + ' ' + y.pathname) && x.t.length < 60; }).map((x) => x.u))].slice(0, 3) : [];
  const leidas = [];
  for (const o of otras) try { const q = await educado(o), z = leer(lineas(q.texto)); if (z) leidas.push([z, q.url]); } catch { /* sigue */ }
  const z = leer(lineas(p.texto)); if (z) leidas.push([z, p.url]);
  if (!leidas.length) { n.sinHorario++; return; }
  // Si dos páginas de la misma web se contradicen, no nos vale ninguna
  const dom = (x) => paraDia(x, '2027-01-17')?.[0]?.join() || JSON.stringify(x);
  if (new Set(leidas.map((x) => dom(x[0]))).size > 1) { n.sinHorario++; return; }
  [r, u] = leidas[0];
  n.leidas++;
  res[c.id] = { c, v: { u, f: hoy, t: r } };
  let ok = 0, ko = 0;
  for (let k = 0, iso = '2027-01-11'; k < 7; k++, iso = sumar(iso, 1)) {
    const a = paraDia(r, iso)?.[diaSemana(iso)], b = deEmber(c.services, 'mass', iso, c.texts, 'ES').horas;
    if (!a || !b) continue;
    if (a.join() === b.map((x) => x.h).join()) ok++; else ko++;
    if (diaSemana(iso) === 0) { if (a.join() === b.map((x) => x.h).join()) n.igualDom++; else { n.distintoDom++; dif.push(`${c.name} (${c.city}) web ${a} | dir ${b.map((x) => x.h)} | ${c.lastVerifiedAt} | ${u}`); } }
  }
  if (!ok && !ko) n.sinCotejo++;
}
const cola = [...l].sort(() => Math.random() - 0.5);
await Promise.all(Array.from({ length: 60 }, async () => { while (cola.length && Date.now() < fin) await una(cola.pop()).catch(() => { n.fallo++; }); }));
rmSync('datos', { recursive: true, force: true }); mkdirSync('datos/es', { recursive: true });
const zonas = {};
for (const [id, { c, v }] of Object.entries(res)) (zonas[`${Math.floor(c.lat)}_${Math.floor(c.lng)}`] ||= {})[id] = v;
// Las webs que hoy no contestan conservan lo leído hace menos de 45 días
n.conservadas = 0;
if (existsSync('previo/datos/es')) for (const a of readdirSync('previo/datos/es')) for (const [id, v] of Object.entries(JSON.parse(readFileSync('previo/datos/es/' + a, 'utf8')))) if (caidas.has(id) && !res[id] && Date.parse(hoy) - Date.parse(v.f) < 45 * 864e5) { (zonas[a.replace('.json', '')] ||= {})[id] = v; n.conservadas++; }
for (const [k, v] of Object.entries(zonas)) writeFileSync(`datos/es/${k}.json`, JSON.stringify(v));
writeFileSync('datos/resumen.json', JSON.stringify({ fecha: hoy, ...n, zonas: Object.keys(zonas).length }, null, 1));
writeFileSync('datos/diferencias.txt', dif.sort().join('\n'));
console.log(n);
// Si algo va muy mal, mejor conservar los datos anteriores que publicar un vacío
process.exit(n.leidas < 50 ? 1 : 0);
