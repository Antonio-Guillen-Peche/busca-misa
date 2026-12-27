// Lectura en el momento de las webs cercanas. El navegador no puede abrir otras webs por sí mismo,
// así que se piden a un lector público gratuito (r.jina.ai: 20 páginas por minuto sin clave).
// Solo recibe la dirección de la web, nunca la posición de la persona.
import { enlaces, lineas } from '../lector/comun.mjs';
import { NO_VALE, leer, paraDia } from '../lector/leer.mjs';
import { metros } from './horarios.js';
import { mismo } from './fuentes.js';

const LECTOR = 'https://r.jina.ai/', DIA = 864e5, TOPE = 16, CERCA = 9;
const DATOS = ['https://raw.githubusercontent.com/Antonio-Guillen-Peche/busca-misa/datos/datos/es/', 'https://cdn.jsdelivr.net/gh/Antonio-Guillen-Peche/busca-misa@datos/datos/es/'];
// Webs de diócesis, redes y directorios: ahí no está el horario propio de la parroquia
const FUERA = /(^|\.)(archi?|dioces|bisbat|arquebisbat|arzobispad|obispad|iglesia(en|de)|esglesia|elizagipuzkoa|declausura)|misas\.org|horariosdemisa|masstimes|facebook|instagram|twitter|(^|\.)x\.com|youtu|wikipedia|google\.(com|es)$|goo\.gl|whatsapp/i;
const GUIA = 'https://guiadiocesana.archimadrid.com';
const lee = (k) => { try { return JSON.parse(localStorage.getItem('bm:' + k)) || {}; } catch { return {}; } };
const pon = (k, v) => { try { localStorage.setItem('bm:' + k, JSON.stringify(v)); } catch { /* sin sitio */ } };
const anota = (id, v) => { const m = lee('webs'); m[id] = { ...m[id], ...v }; const e = Object.entries(m); pon('webs', Object.fromEntries(e.length > 400 ? e.sort((a, b) => (b[1].t || 0) - (a[1].t || 0)).slice(0, 300) : e)); };

const usos = [];
let formato = true;
// El lector público rechaza a algunas redes (401 o 403): entonces no se insiste durante un rato
let cerrado = 0;
async function pagina(url, seg = 22) {
  if (Date.now() - cerrado < 6e5) throw new Error('cupo');
  const ya = Date.now();
  while (usos.length && ya - usos[0] > 60000) usos.shift();
  if (usos.length >= 19) throw new Error('cupo');
  usos.push(ya);
  const c = new AbortController(), t = setTimeout(() => c.abort(), seg * 1000);
  try {
    let r;
    try { r = await fetch(LECTOR + url, { signal: c.signal, headers: formato ? { 'x-return-format': 'html' } : {} }); } catch (e) {
      if (!formato || c.signal.aborted) throw e;
      formato = false; usos.push(ya);
      r = await fetch(LECTOR + url, { signal: c.signal });
    }
    if (r.status === 429) { for (let i = usos.length; i < 19; i++) usos.push(ya); throw new Error('cupo'); }
    if (r.status === 401 || r.status === 403) { cerrado = Date.now(); throw new Error('cupo'); }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return deTexto(await r.text(), url);
  } finally { clearTimeout(t); }
}
export function deTexto(t, url) {
  if (/<(html|body|div|p)\b/i.test(t.slice(0, 5000))) return { l: lineas(t), e: enlaces(t, url), t };
  const e = [...t.matchAll(/(?<!!)\[([^\]]*)\]\((https?:[^)\s]+)/g)].map((m) => ({ t: m[1], u: m[2] }));
  return { l: t.split('\n').map((x) => x.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_#>|`\\]+/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean), e, t };
}
const claro = (u) => { try { return decodeURIComponent(u); } catch { return u; } };
export function dedicadas(e, url) {
  const o = new URL(url).host.replace(/^www\./, '');
  return [...new Set(e.filter((x) => { try { const y = new URL(x.u); return y.host.replace(/^www\./, '') === o && !/\.(pdf|jpe?g|png|docx?)$/i.test(y.pathname) && x.t.length < 60 && /misas|horari|cultos|eucarist|misses/i.test(x.t + ' ' + y.pathname) && !NO_VALE.test(claro(x.u) + ' ' + x.t); } catch { return false; } }).map((x) => x.u.split('#')[0]))].filter((u) => u.replace(/\/$/, '') !== url.replace(/\/$/, ''));
}
async function leerParroquia(url) {
  const p = await pagina(url), en = [];
  if (!NO_VALE.test(claro(url))) { const z = leer(p.l); if (z) en.push({ u: url, t: z }); }
  for (const o of dedicadas(p.e, url).slice(0, 1)) try { const z = leer((await pagina(o)).l); if (z) en.unshift({ u: o, t: z }); } catch (e) { if (e.message === 'cupo') throw e; }
  // Si la portada y la página de horarios se contradicen, no nos fiamos de ninguna
  const d = (x) => JSON.stringify(paraDia(x.t, new Date().toISOString().slice(0, 10))?.[0] || x.t);
  return en.length && new Set(en.map(d)).size === 1 ? en[0] : null;
}
async function guiaMadrid() {
  const g = lee('guia');
  if (g.l && Date.now() - g.t < 30 * DIA) return g.l;
  const { t } = await pagina(GUIA + '/mapa', 30), txt = t.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const l = [...txt.matchAll(/"nombre":("(?:[^"\\]|\\.)*"),"direccion":(?:null|"(?:[^"\\]|\\.)*"),"url":("(?:[^"\\]|\\.)*"),"lat":(-?[\d.]+),"lng":(-?[\d.]+)/g)].map((m) => ({ nombre: JSON.parse(m[1]), u: JSON.parse(m[2]), lat: +m[3], lon: +m[4] }));
  if (l.length) pon('guia', { t: Date.now(), l });
  return l;
}
export const fichaMadrid = (html) => { const L = lineas(html), a = L.findIndex((x) => /^Horarios$/.test(x)); return leer(a < 0 ? L : L.slice(a + 1)); };

// Lo que guardó el lector para una zona de un grado: dos sitios donde pedirlo y, si fallan, la última copia
async function zona(k) {
  const m = lee('zonas');
  if (m[k] && Date.now() - m[k].t < DIA / 2) return m[k].z;
  for (const d of DATOS) try {
    const r = await fetch(d + k + '.json', { signal: AbortSignal.timeout(9000) });
    if (!r.ok) continue;
    const z = await r.json(), n = lee('zonas');
    n[k] = { t: Date.now(), z };
    pon('zonas', Object.fromEntries(Object.entries(n).sort((a, b) => b[1].t - a[1].t).slice(0, 6)));
    return z;
  } catch { /* se prueba el siguiente */ }
  return m[k]?.z || {};
}

// Lo ya leído hace menos de una semana aparece sin esperar
export function yaLeidas(l) {
  const m = lee('webs');
  return l.map((g) => { const x = m[g.id]; return x && Date.now() - x.t < 7 * DIA ? { ...g, web: x.web || null, diocesis: x.diocesis || null } : g; });
}
export async function leerWebs(l, sitio, vale, avisa) {
  const m = lee('webs'), cerca = l.filter((g) => g.id.startsWith('e:')).slice(0, 40), frescas = (g, k) => m[g.id]?.[k + 'T'] && Date.now() - m[g.id][k + 'T'] < DIA;
  // Horarios que nuestro lector sacó de las webs de las parroquias (se renuevan cada día): salen al instante
  const saben = {};
  if (cerca.some((g) => g.pais === 'ES')) {
    avisa(0, 1);
    const z = new Set(l.map((g) => `${Math.floor(g.lat)}_${Math.floor(g.lon)}`));
    await Promise.all([...z].slice(0, 6).map(async (k) => Object.assign(saben, await zona(k))));
  }
  if (!vale()) return;
  for (const g of l) { const s = saben[g.id.slice(2)]; if (s?.t && g.id.startsWith('e:')) avisa(0, 1, g.id, { web: { u: s.u, t: s.t, f: s.f } }); }
  const usosWeb = {}, host = (g) => { try { return new URL(g.sitioWeb).host.replace(/^www\./, ''); } catch { return ''; } };
  for (const g of l) if (g.sitioWeb) usosWeb[g.sitioWeb] = (usosWeb[g.sitioWeb] || 0) + 1;
  const tareas = [];
  let coste = 0;
  const enMadrid = sitio.lat > 40.3 && sitio.lat < 41.2 && sitio.lon > -4.6 && sitio.lon < -3.2;
  let guia = [];
  if (enMadrid) { avisa(0, 1); try { guia = await guiaMadrid(); } catch { /* se sigue sin ella */ } coste++; }
  if (!vale()) return;
  for (const g of cerca) {
    if (tareas.length >= CERCA * 2 || coste >= TOPE || g.m > 25000) break;
    const d = guia.find((x) => metros(x.lat, x.lon, g.lat, g.lon) < 250 && mismo(x, g));
    if (d && !frescas(g, 'diocesis')) { coste++; tareas.push(async () => { const t = fichaMadrid((await pagina(d.u)).t); return ['diocesis', t && { u: d.u, t }]; }); tareas[tareas.length - 1].g = g; }
    const s = saben[g.id.slice(2)], h = host(g), propia = h && (!FUERA.test(h) || (/\.archimadrid\.es$/.test(h) && !/^guiadiocesana/.test(h))) && usosWeb[g.sitioWeb] === 1;
    if (!s && propia && !frescas(g, 'web')) { coste += 2; const f = async () => ['web', await leerParroquia(g.sitioWeb)]; f.g = g; tareas.push(f); }
  }
  let hechas = 0, cupo = false;
  const de = tareas.length;
  if (!de) { avisa(0, 0); return; }
  avisa(0, de);
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (tareas.length && vale() && !cupo) {
      const f = tareas.shift(), id = f.g.id;
      let datos = null;
      try { const [k, v] = await f(); datos = { [k]: v }; anota(id, { [k]: v, [k + 'T']: Date.now(), t: Date.now() }); } catch (e) { if (e.message === 'cupo') cupo = true; }
      avisa(++hechas, de, id, datos);
    }
  }));
}
