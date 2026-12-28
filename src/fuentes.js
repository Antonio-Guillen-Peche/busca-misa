import { leerEtiqueta, metros } from './horarios.js';

export const EMBER = 'https://ember-mass-times.dpgu.workers.dev';
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];

async function pedir(url, op = {}, seg = 20) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), seg * 1000);
  try {
    const r = await fetch(url, { ...op, signal: c.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
const enlace = (u) => (/^https?:\/\//i.test(u || '') ? u : /^[\w-]+(\.[\w-]+)+/.test(u || '') ? 'https://' + u : '');

export function deEmberAFicha(c, lat, lon) {
  const w = (c.links || []).find((l) => l.kind === 'website');
  return {
    id: 'e:' + c.id, nombre: c.longName || c.name, lat: c.lat, lon: c.lng, m: metros(lat, lon, c.lat, c.lng),
    calle: c.address || '', pueblo: (c.city || '').replace(/^\d{4,6}\s+/, ''), region: c.region || '', pais: c.countryCode || '',
    tz: c.timezone, tel: c.phoneE164 || '', sitioWeb: enlace(w?.url), cerrada: c.status === 'closed' || c.status === 'temporarily_closed' ? c.status : '',
    ember: { url: c.url, services: c.services || [], texts: c.texts || [], lastVerifiedAt: c.lastVerifiedAt || null }, osm: null,
  };
}

// Amplía el radio hasta tener dónde elegir: vale igual en una ciudad que en el campo.
export async function cercanas(lat, lon) {
  let l = [];
  for (const km of [10, 50]) {
    const q = new URLSearchParams({ lat: lat.toFixed(4), lng: lon.toFixed(4), radiusKm: km, limit: 60 });
    l = (await pedir(`${EMBER}/churches/near?${q}`)).churches || [];
    if (l.length >= 6) break;
  }
  return l.filter((c) => c.status !== 'closed').map((c) => deEmberAFicha(c, lat, lon)).sort((a, b) => a.m - b.m);
}
export const porNombre = async (q, lat, lon) => {
  const p = new URLSearchParams({ q, limit: 6 });
  if (lat != null) p.set('near', `${lat.toFixed(4)},${lon.toFixed(4)}`);
  return ((await pedir(`${EMBER}/churches?${p}`)).churches || []).map((c) => deEmberAFicha(c, lat ?? c.lat, lon ?? c.lng));
};

// ---------- OpenStreetMap ----------
const OTRAS = /evang[eé]li|protestant|baptist|bautista|adventis|testigos|jehov|mormon|latter.day|ortodox|orthodox|metodis|methodist|pentecost|anglican|episcopal church|luther|presbyter|reformed|reformada|quaker|salvation army|asambleas? de dios|assembl(y|ies) of god/i;
export function fichasOsm(elementos, lat, lon) {
  const l = [];
  for (const e of elementos) {
    const t = e.tags || {}, la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon, conf = (t.denomination || '').toLowerCase();
    const nombre = t['name:es'] || t.name || '';
    if (la == null || !nombre || !/catholic/.test(conf) || /old_catholic|polish_national/.test(conf) || OTRAS.test(nombre)) continue;
    l.push({
      id: 'o:' + e.type[0] + e.id, nombre, lat: la, lon: lo, m: metros(lat, lon, la, lo),
      calle: [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', '), pueblo: t['addr:city'] || '', region: '', pais: '', tz: '',
      tel: (t.phone || t['contact:phone'] || '').split(';')[0].trim(), sitioWeb: enlace(t.website || t['contact:website']), cerrada: '', ember: null,
      osm: { url: `https://www.openstreetmap.org/${e.type}/${e.id}`, crudo: t.service_times || '', sem: leerEtiqueta(t.service_times), revisado: (t['check_date:service_times'] || '').slice(0, 10) || null },
    });
  }
  return l.sort((a, b) => a.m - b.m);
}
// El servidor del mapa es gratuito y bloquea a quien repite: cada zona se recuerda una semana
// y, si no contesta, no se vuelve a preguntar en media hora.
const CADA = 7 * 864e5, PAUSA = 18e5;
const almacen = { lee() { try { return JSON.parse(localStorage.getItem('bm:mapa')) || {}; } catch { return {}; } }, pon(x) { try { localStorage.setItem('bm:mapa', JSON.stringify(x)); } catch { try { localStorage.removeItem('bm:mapa'); } catch { /* sin almacenamiento */ } } } };
export async function osm(lat, lon, km, ahora = Date.now()) {
  const m = almacen.lee(), zonas = m.zonas || [];
  const z = zonas.find((x) => ahora - x.t < CADA && metros(lat, lon, x.lat, x.lon) < 1500);
  if (z) return z.l.map((x) => ({ ...x, m: metros(lat, lon, x.lat, x.lon) })).sort((a, b) => a.m - b.m);
  if (ahora - (m.fallo || 0) < PAUSA) throw new Error('en pausa');
  const q = `[out:json][timeout:18];nwr["amenity"="place_of_worship"]["denomination"~"catholic"](around:${km * 1000},${lat.toFixed(4)},${lon.toFixed(4)});out center tags 300;`;
  let fallo;
  for (const s of OVERPASS)
    try {
      const j = await pedir(s, { method: 'POST', body: new URLSearchParams({ data: q }) });
      if (/error|timed out/i.test(j.remark || '')) throw new Error(j.remark);
      const l = fichasOsm(j.elements, lat, lon);
      almacen.pon({ zonas: [{ lat, lon, t: ahora, l }, ...zonas.filter((x) => ahora - x.t < CADA)].slice(0, 6) });
      return l;
    } catch (e) { fallo = e; }
  almacen.pon({ ...m, fallo: ahora });
  throw fallo;
}
const VACIAS = new Set('iglesia parroquia parroquial ermita capilla santuario basilica catedral convento monasterio church parish catholic saint chiesa parrocchia eglise paroisse san santa santo sta sto de del la el los las of the y di nuestra senora ntra sra ns nª sª apostol apostoles martir protomartir obispo templo parroquial'.split(' '));
const palabras = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((x) => x && !VACIAS.has(x));
// Un convento o una capilla no es la parroquia de al lado aunque compartan nombre
const CLASE = /\b(conven|monast|capilla|oratori|catedral|cripta|colegi|residen|hospital|clinica|ermita|hermandad|cofradia|sierv|religios|hermanas|misioner|carmelit|clarisas|universi|tanatori|cementeri)/g;
const clase = (s) => [...new Set(s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(CLASE) || [])].sort().join();
const COMUN = new Set(['maria', 'jesus', 'cristo', 'virgen', 'senor', 'madrid', 'jose', 'juan', 'pedro']);
export function mismo(a, b) {
  const d = metros(a.lat, a.lon, b.lat, b.lon);
  if (d > 250 || (d > 40 && clase(a.nombre) !== clase(b.nombre))) return false;
  const p = palabras(a.nombre), q = palabras(b.nombre);
  return p.some((x) => q.includes(x)) || (d < 40 && (!p.length || !q.length));
}
// Para la guía diocesana se exige más: 0 = no es la misma parroquia; cuanto mayor, más se parecen
export function parecido(a, b) {
  const d = metros(a.lat, a.lon, b.lat, b.lon), p = [...new Set(palabras(a.nombre))], q = [...new Set(palabras(b.nombre))];
  if (d > 250 || clase(a.nombre) !== clase(b.nombre)) return 0;
  const c = p.filter((x) => q.includes(x)), m = c.length / Math.min(p.length, q.length || 1);
  if (!c.length || m < 0.6 || (d > 80 && Math.min(p.length, q.length) !== c.length && c.every((x) => COMUN.has(x)))) return 0;
  if (d > 80 && c.every((x) => COMUN.has(x)) && p.length !== q.length) return 0;
  return c.length / new Set([...p, ...q]).size + (1 - d / 250) / 10;
}
// Cuando la ficha no trae posición: mismo pueblo y mismo nombre
const lugares1 = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^\d{4,6}\s+/, '').split(/\s+y\s+|,|\//).map((x) => x.trim()).filter(Boolean);
export function mismoPueblo(f, g) {
  const a = lugares1(f.lugar), b = lugares1(g.pueblo || '');
  if (!b.some((x) => a.includes(x)) || clase(f.nombre) !== clase(g.nombre)) return 0;
  const p = [...new Set(palabras(f.nombre))], q = [...new Set(palabras(g.nombre))].filter((x) => !b.includes(x)), c = p.filter((x) => q.includes(x)), m = Math.min(p.length, q.length);
  return m && c.length === m ? c.length / new Set([...p, ...q]).size : 0;
}
export function juntar(ember, mapa) {
  const r = ember.map((x) => ({ ...x }));
  for (const o of mapa) {
    const g = r.find((x) => mismo(x, o));
    if (!g) r.push(o);
    else {
      for (const k of ['calle', 'pueblo', 'tel', 'sitioWeb']) g[k] ||= o[k];
      if (!g.osm || (!g.osm.crudo && o.osm.crudo)) g.osm = o.osm;
    }
  }
  return r.sort((a, b) => a.m - b.m).slice(0, 80);
}

// ---------- Lugares ----------
const nom = (j) => { const a = j.address || {}; return a.city || a.town || a.village || a.municipality || a.hamlet || a.suburb || a.county || j.name || ''; };
const lugaresOsm = async (q) => (await pedir('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ q, format: 'jsonv2', limit: 5, addressdetails: 1, 'accept-language': 'es' }), {}, 12)).map((x) => ({ lat: +x.lat, lon: +x.lon, nombre: x.name || nom(x), detalle: x.display_name }));
// Si el buscador de OpenStreetMap no contesta, se pregunta a GeoNames (por Open-Meteo): solo tiene pueblos y ciudades, y busca por el nombre a secas.
const llano = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const lugaresGeo = async (q) => {
  const [n, ...resto] = q.split(',').map((x) => x.trim()).filter(Boolean);
  const l = ((await pedir('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name: n, count: 10, language: 'es', format: 'json' }), {}, 10)).results || [])
    .map((x) => ({ lat: x.latitude, lon: x.longitude, nombre: x.name, detalle: [...new Set([x.admin2, x.admin1, x.country].filter(Boolean))].join(', ') }))
    .filter((x) => resto.every((r) => llano(x.detalle).includes(llano(r))));
  if (!l.length) throw new Error('sin respuesta');
  return l.slice(0, 5);
};
export const lugares = (q) => lugaresOsm(q).catch(() => lugaresGeo(q));
export const donde = async (lat, lon) => nom(await pedir('https://nominatim.openstreetmap.org/reverse?' + new URLSearchParams({ lat: lat.toFixed(3), lon: lon.toFixed(3), format: 'jsonv2', zoom: 14, 'accept-language': 'es' }), {}, 10));
// Al abrir una iglesia se vuelve a pedir, para tener las últimas correcciones.
export const una = async (id, lat, lon) => { const c = await pedir(`${EMBER}/churches/${encodeURIComponent(id.slice(2))}`, {}, 12); return deEmberAFicha(c, lat ?? c.lat, lon ?? c.lng); };
