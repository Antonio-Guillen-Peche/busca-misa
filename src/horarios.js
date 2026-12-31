// Motor de horarios. Regla de la casa: lo que no se entiende del todo no se calcula; se enseña el texto de la fuente.
const COD = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const dos = (n) => String(n).padStart(2, '0');
export const minutos = (h) => +h.slice(0, 2) * 60 + +h.slice(3, 5);
export const sumar = (iso, n) => {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const diaSemana = (iso) => new Date(iso + 'T12:00:00Z').getUTCDay();
const ultimo = (iso) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7), 0)).getUTCDate();

export function ahoraEn(tz, f = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz || undefined, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(f).map((x) => [x.type, x.value]));
  return { dia: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
}

// ---------- Fiestas ----------
export function pascua(a) {
  const g = a % 19, c = Math.floor(a / 100);
  const h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30;
  const i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11));
  const j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7;
  const l = i - j, m = 3 + Math.floor((l + 40) / 44);
  return `${a}-${dos(m)}-${dos(l + 28 - 31 * Math.floor(m / 4))}`;
}
const FIJAS = { '01-01': 'Santa María, Madre de Dios', '01-06': 'Epifanía del Señor', '08-15': 'la Asunción', '11-01': 'Todos los Santos', '12-08': 'la Inmaculada', '12-24': 'Nochebuena', '12-25': 'Navidad', '12-31': 'fin de año' };
export const PRECEPTO_ES = ['01-01', '01-06', '08-15', '11-01', '12-08', '12-25'];
export function fiesta(iso) {
  if (FIJAS[iso.slice(5)]) return FIJAS[iso.slice(5)];
  const p = pascua(+iso.slice(0, 4));
  for (const [n, t] of [[-46, 'Miércoles de Ceniza'], [-3, 'Jueves Santo'], [-2, 'Viernes Santo'], [-1, 'Sábado Santo'], [0, 'Domingo de Resurrección'], [39, 'la Ascensión'], [60, 'Corpus Christi']])
    if (sumar(p, n) === iso) return t;
  return null;
}

// ---------- Reglas de Ember (iCalendar) ----------
export function leerRegla(r) {
  const o = Object.fromEntries((r || '').replace(/^RRULE:/, '').split(';').filter(Boolean).map((x) => x.split('=')));
  for (const k of Object.keys(o)) if (!['FREQ', 'BYDAY', 'BYMONTH', 'BYMONTHDAY', 'INTERVAL', 'UNTIL', 'WKST'].includes(k)) return null;
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(o.FREQ) || (o.INTERVAL && o.INTERVAL !== '1')) return null;
  const dias = o.BYDAY ? o.BYDAY.split(',').map((d) => /^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(d)) : null;
  if (dias?.some((d) => !d) || (!dias && !o.BYMONTHDAY && o.FREQ !== 'DAILY')) return null;
  // «el primer lunes» dentro de un año entero es otra cosa: solo se admite por meses
  if (dias?.some((d) => d[1]) && !(o.FREQ === 'MONTHLY' || (o.FREQ === 'YEARLY' && o.BYMONTH))) return null;
  if (o.FREQ === 'YEARLY' && !o.BYMONTH) return null;
  return { dias: dias?.map((d) => ({ n: d[1] ? +d[1] : 0, d: COD.indexOf(d[2]) })), meses: o.BYMONTH?.split(',').map(Number), num: o.BYMONTHDAY?.split(',').map(Number), hasta: o.UNTIL?.slice(0, 8) };
}
const fechas = (t) => (t || '').match(/\d{4}-?\d{2}-?\d{2}/g)?.map((x) => x.replace(/-/g, '')) || [];
export function toca(s, iso, mirarMes = true) {
  const plano = iso.replace(/-/g, '');
  if (fechas(s.exdate).includes(plano)) return false;
  if (fechas(s.rdate).includes(plano)) return true;
  const r = leerRegla(s.rrule);
  if (!r) return false;
  if (r.hasta && plano > r.hasta) return false;
  if (mirarMes && r.meses && !r.meses.includes(+iso.slice(5, 7))) return false;
  const n = +iso.slice(8), fin = ultimo(iso);
  if (r.num && !r.num.some((x) => (x > 0 ? x === n : fin + 1 + x === n))) return false;
  if (r.dias) {
    const w = diaSemana(iso);
    if (!r.dias.some((x) => x.d === w && (!x.n || (x.n > 0 ? Math.ceil(n / 7) === x.n : Math.ceil((fin - n + 1) / 7) === -x.n)))) return false;
  }
  return true;
}

// Ember guarda «19:00 todo el año» junto a «20:00 en verano». Si la iglesia tiene horario propio
// para ese mes, manda ese y el general se aparta; si no, saldrían misas que no existen.
export function deEmber(servicios, tipo, iso, textos, pais) {
  const s = (servicios || []).filter((x) => x.kind === tipo && x.startTime);
  if (!s.length) return { horas: null };
  const mes = +iso.slice(5, 7);
  const deMes = s.filter((x) => leerRegla(x.rrule)?.meses?.includes(mes));
  const general = s.filter((x) => !leerRegla(x.rrule)?.meses);
  let dia = iso, duda = s.some((x) => !leerRegla(x.rrule)) ? 'regla' : null;
  const f = fiesta(iso);
  if (f && diaSemana(iso) !== 0) {
    duda = 'fiesta';
    const txt = (textos || []).filter((t) => /mass/.test(t.kind)).map((t) => t.rawText).join('\n');
    if (tipo === 'mass' && pais === 'ES' && PRECEPTO_ES.includes(iso.slice(5)) && /doming\w*\s*(,|y|e|\/|-)\s*(d[ií]as\s+)?(de\s+)?(festiv|precepto|fiesta)/i.test(txt)) dia = null;
  }
  const busca = (l) => (dia ? l.filter((x) => toca(x, dia)) : l.filter((x) => leerRegla(x.rrule)?.dias?.some((d) => d.d === 0 && !d.n)));
  let r = busca(deMes);
  if (deMes.length && !r.length) {
    // El horario de temporada calla sobre este día de la semana: ¿no hay misa o no lo dice?
    r = busca(general);
    if (r.length) duda ||= 'temporada';
  } else if (!deMes.length) r = busca(general);
  const vistas = new Map();
  for (const x of r) {
    const k = x.startTime.slice(0, 5) + (x.language || '') + (x.rite || '') + (x.locationNote || '');
    if (!vistas.has(k)) vistas.set(k, { h: x.startTime.slice(0, 5), fin: x.endTime?.slice(0, 5), idioma: x.language, rito: x.rite, nota: [x.note, x.locationNote].filter(Boolean).join(' · '), palabra: x.heldAsWordCelebration });
  }
  return { horas: [...vistas.values()].sort((a, b) => a.h.localeCompare(b.h)), duda };
}

// ---------- OpenStreetMap: etiqueta service_times ----------
const DOSM = { mo: 1, tu: 2, we: 3, th: 4, fr: 5, sa: 6, su: 0, ph: 'f' }, ORDEN = [1, 2, 3, 4, 5, 6, 0];
const hora = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t); return !m || +m[1] > 23 || +m[2] > 59 ? null : dos(m[1]) + ':' + m[2]; };
const unir = (a, b) => [...new Set([...(a || []), ...b])].sort();
export function leerEtiqueta(texto) {
  if (!texto) return null;
  const sem = {};
  for (let regla of texto.split(';')) {
    regla = regla.trim().replace(/\s+/g, ' ');
    if (!regla) continue;
    const m = /^((?:(?:mo|tu|we|th|fr|sa|su|ph)(?:\s?-\s?(?:mo|tu|we|th|fr|sa|su))?(?:\s?,\s?)?)+)\s?:?\s(.+)$/i.exec(regla);
    if (!m) return null;
    const dias = [];
    for (const p of m[1].toLowerCase().replace(/\s/g, '').split(',').filter(Boolean)) {
      const [a, b] = p.split('-');
      if (b === undefined) { dias.push(DOSM[a]); continue; }
      let i = ORDEN.indexOf(DOSM[a]);
      if (i < 0) return null;
      for (let n = 0; n < 7; n++, i = (i + 1) % 7) { dias.push(ORDEN[i]); if (ORDEN[i] === DOSM[b]) break; }
    }
    if (/^(off|closed)$/i.test(m[2])) { for (const d of dias) sem[d] = []; continue; }
    const horas = m[2].split(',').map((t) => hora(t.trim().split(/\s?-\s?/)[0]));
    if (horas.some((h) => !h)) return null;
    for (const d of dias) sem[d] = unir(sem[d], horas);
  }
  return Object.keys(sem).length ? sem : null;
}
// Lo que escribe la persona: «9, 12:30 y 19.30»
export function leerHoras(texto) {
  const h = (texto || '').split(/[,;\s]+|\by\b/i).filter(Boolean).map((t) => hora(/^\d{1,2}$/.test(t) ? t + ':00' : t.replace(/[.h]/i, ':').replace(/:$/, ':00')));
  return h.some((x) => !x) ? null : unir([], h);
}

// ---------- Comparar fuentes y elegir ----------
const meses = (desde, hoy) => (Date.parse(hoy) - Date.parse(desde)) / 2629800000;
const enPlazo = (x, md) => !x.d || (x.d <= x.h ? md >= x.d && md <= x.h : md >= x.d || md <= x.h);
// Horas de ese día en lo leído de una web: [{ d, h, s }]. undefined = la web no dice nada de ese día.
export function deWeb(t, iso, pais) {
  const c = (t || []).filter((x) => enPlazo(x, iso.slice(5))), s = (c.find((x) => x.d) || c[0])?.s, w = diaSemana(iso);
  if (!s) return undefined;
  return w && pais === 'ES' && PRECEPTO_ES.includes(iso.slice(5)) ? s.f || s[0] : s[w];
}
// Cada fuente vota con su peso y las que dicen lo mismo suman. Lo apuntado por la persona manda siempre.
// Una web leída por la máquina pesa poco: puede ser un aviso de Navidad o el horario de otro templo.
// Lo apuntado: { 1..6, 0, f }. Lista vacía = ese día no hay misa; sin poner = no se sabe.
// Antes solo había tres casillas (1 = lunes a viernes, 6, 0 = domingos y festivos) y vacío era «no se sabe».
export function alDia(mio) {
  if (!mio || mio.v) return mio;
  const s = {}, p = (d, h) => { if (h?.length) s[d] = h; };
  for (const d of [1, 2, 3, 4, 5]) p(d, mio.sem[1]);
  p(6, mio.sem[6]); p(0, mio.sem[0]); p('f', mio.sem[0]);
  return { ...mio, v: 2, sem: s };
}
export function elegir(ig, tipo, iso, mio, hoy) {
  const w = diaSemana(iso), op = [], f = fiesta(iso) && w ? 'fiesta' : null;
  const pon = (fuente, revisado, horas, duda, peso, u) => op.push({ fuente, revisado, horas, duda, peso, u });
  if (tipo === 'mass' && mio) {
    const t = alDia(mio).sem[f ? 'f' : w];
    if (t) pon('mia', mio.fecha, t.map((h) => ({ h })), null, 1000);
  }
  if (ig.ember) {
    const e = deEmber(ig.ember.services, tipo, iso, ig.ember.texts, ig.pais), v = ig.ember.lastVerifiedAt?.slice(0, 10);
    if (e.horas) pon('ember', v, e.horas, e.duda, v ? 50 - Math.min(40, Math.max(0, meses(v, hoy))) : 20);
  }
  if (tipo === 'mass') {
    if (ig.osm?.sem) {
      const s = ig.osm.sem, t = f && s.f ? s.f : s[w], v = ig.osm.revisado;
      if (t) pon('osm', v, t.map((h) => ({ h })), f && !s.f ? 'fiesta' : null, v ? 27 - Math.min(20, Math.max(0, meses(v, hoy))) : 8);
    }
    for (const [k, peso] of [['diocesis', 55], ['web', 30]]) {
      const t = deWeb(ig[k]?.t, iso, ig.pais);
      // Con fecha pesa según su edad; leída por la máquina en una ficha cualquiera (g), como una web
      const r = ig[k]?.r;
      if (t) pon(k, r || null, t.map((h) => ({ h })), f, r ? 52 - Math.min(40, Math.max(0, meses(r, hoy))) : ig[k].g ? 30 : peso, ig[k].u);
    }
  }
  if (!op.length) return { horas: null, otras: [] };
  const grupos = new Map();
  for (const o of op) { const k = o.horas.map((x) => x.h).join(); (grupos.get(k) || grupos.set(k, []).get(k)).push(o); }
  const orden = [...grupos.values()].map((g) => g.sort((x, y) => y.peso - x.peso)).sort((x, y) => y.reduce((n, o) => n + o.peso, 0) - x.reduce((n, o) => n + o.peso, 0));
  const g = orden[0], otras = orden.slice(1).flat(), jefe = g.find((x) => x.fuente === 'ember') || g[0];
  const edad = jefe.revisado ? meses(jefe.revisado, hoy) : null;
  const estado = g.length > 1 ? 'coinciden' : otras.length ? 'difieren' : jefe.u ? 'leida' : edad === null ? 'sinfecha' : edad > 18 ? 'antiguo' : 'reciente';
  return { ...jefe, fuente: g[0].fuente === 'mia' ? 'mia' : jefe.fuente, estado, con: g.map((x) => x.fuente), otras };
}

// ---------- Distancias ----------
export function metros(a, b, c, d) {
  const r = Math.PI / 180, x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(x));
}
export const distancia = (m) => (m < 950 ? Math.max(10, Math.round(m / 10) * 10) + ' m' : (m / 1000).toFixed(m < 9950 ? 1 : 0).replace('.', ',') + ' km');
// Margen mínimo prudente para llegar; no es una ruta, solo evita proponer lo imposible
export const margen = (m) => (m < 1200 ? m / 70 : 6 + m / 500);
