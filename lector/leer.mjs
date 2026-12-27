// Lee un horario de misas escrito en una web. Norma: si algo no queda claro, no devuelve nada.
const sinTilde = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’`´]/g, "'");
const CAT = [[/\bdilluns\b/g, 'lunes'], [/\bdimarts\b/g, 'martes'], [/\bdimecres\b/g, 'miercoles'], [/\bdijous\b/g, 'jueves'], [/\bdivendres\b/g, 'viernes'], [/\bdissabtes?\b/g, 'sabado'], [/\bdiumenges?\b/g, 'domingo'], [/\bfestius\b/g, 'festivos'], [/\bvigilies\b/g, 'visperas'], [/\bfeiners\b/g, 'laborables'], [/\bmiss(a|es)\b/g, 'misas'], [/\bhoraris?\b/g, 'horario'], [/\bhivern\b/g, 'invierno'], [/\bestiu\b/g, 'verano'], [/\bi\b/g, 'y'], [/\bde la tarda\b/g, 'de la tarde'], [/\bgener\b/g, 'enero'], [/\bfebrer\b/g, 'febrero'], [/\bmarc\b/g, 'marzo'], [/\bmaig\b/g, 'mayo'], [/\bjuny\b/g, 'junio'], [/\bjuliol\b/g, 'julio'], [/\bagost\b/g, 'agosto'], [/\bsetembre\b/g, 'septiembre'], [/\boctubre\b/g, 'octubre'], [/\bnovembre\b/g, 'noviembre'], [/\bdesembre\b/g, 'diciembre'], [/\bsetiembre\b/g, 'septiembre']];
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], M = `(${MES.join('|')})`, dos = (n) => String(n).padStart(2, '0'), FIN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const D = { lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabados: 6, sabado: 6, domingos: 0, domingo: 0 }, ORD = [1, 2, 3, 4, 5, 6, 0];
const EMPIEZA = /\b(horarios?( de| del)?( las| la)?( santas?)?( misas?| cultos?| eucaristias?| celebraciones)|(santas? )?misas?\b|eucaristias?\b)/;
const OTRA = /confesi|despacho|adoraci|exposici|rosario|catequesi|carita|bauti|bode?a|secretar|apertura|abiert|laudes|atencion|oficina|novena|triduo|semana santa|navidad|contacto|telefono|hora santa|santisimo|oracion|visita|funeral|difunt|vigilia pascual|reunion|cerrad|ensayo|coro\b|liturgia de las horas|vispera[s]? cantad|via crucis|laud/;
export function temporada(t) {
  let m = new RegExp(`(?:del?|desde el|des del)?\\s*(\\d{1,2})[ºo]?\\s+(?:de\\s+|d')?${M}(?:\\s+de\\s+\\d{4})?\\s+(?:al?|hasta el|fins al)\\s+(\\d{1,2})\\s+(?:de\\s+|d')?${M}`).exec(t);
  if (m) return { d: dos(MES.indexOf(m[2]) + 1) + '-' + dos(m[1]), h: dos(MES.indexOf(m[4]) + 1) + '-' + dos(m[3]) };
  m = new RegExp(`\\b(?:de|desde)\\s+${M}\\s+(?:a|hasta)\\s+${M}`).exec(t) || new RegExp(`\\b${M}\\s*(?:y|-|a)\\s*${M}\\b`).exec(t);
  if (m) return { d: dos(MES.indexOf(m[1]) + 1) + '-01', h: dos(MES.indexOf(m[2]) + 1) + '-' + FIN[MES.indexOf(m[2])] };
  m = new RegExp(`\\b(?:en|durante|mes de)\\s+${M}\\b`).exec(t);
  if (m) { const i = MES.indexOf(m[1]); return { d: dos(i + 1) + '-01', h: dos(i + 1) + '-' + FIN[i] }; }
  // Sin fechas, «verano» e «invierno» solo son seguros en su centro
  if (/\bverano\b/.test(t) && !/invierno/.test(t)) return { d: '07-01', h: '08-31' };
  if (/\binvierno\b/.test(t) && !/verano/.test(t)) return { d: '11-01', h: '04-30' };
  return null;
}
const RE_DIA = /\b(lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|festivos|precepto|visperas(?:\s+de\s+(?:los\s+)?(?:domingos?|festivos|precepto|fiestas?)(?:\s+y\s+(?:de\s+)?(?:festivos|precepto|fiestas?))?)?|diario|laborables|entre semana|todos los dias)\b/g;
const RE_HORA = /(?<![\d/.:-])(\d{1,2})(?:\s?[:.h']\s?([0-5]\d))(?![\d/])\s*(?:h(?:oras|rs|s)?\b\.?)?(\s*(?:de la|del|por la)\s+(?:manana|mati|tarde|noche|vespre|mediodia|medio dia|migdia))?|(?:a las?|a les)\s+(\d{1,2})(?![\d:.h'])(\s*(?:de la|del|por la)\s+(?:manana|tarde|noche|vespre|mediodia))?|(?<![\d/.:-])(\d{1,2})\s?h(?:oras|rs|s)?\b/g;
function hora(m) {
  let h = +(m[1] ?? m[4] ?? m[6]); const mi = m[2] || '00', c = m[3] || m[5] || '';
  if (/tarde|noche|vespre/.test(c) && h < 12) h += 12;
  if (h < 6 || h > 23) return null;
  return dos(h) + ':' + mi;
}
// Trocea una línea en [días, horas]
function trozos(l) {
  const t = [...l.matchAll(RE_DIA)].map((m) => ({ i: m.index, f: m.index + m[0].length, dia: m[0] })), hs = [...l.matchAll(RE_HORA)].map((m) => ({ i: m.index, f: m.index + m[0].length, hora: hora(m) }));
  const g = [];
  for (const x of [...t, ...hs].sort((a, b) => a.i - b.i)) {
    const u = g[g.length - 1];
    if (x.dia) {
      const entre = u && !u.h.length ? l.slice(u.fin, x.i) : null;
      const d = x.dia === 'diario' || x.dia === 'laborables' || x.dia === 'entre semana' ? [1, 2, 3, 4, 5] : x.dia === 'todos los dias' ? [...ORD] : x.dia === 'festivos' || x.dia === 'precepto' ? ['f'] : x.dia.startsWith('visperas') ? ['v'] : [D[x.dia]];
      if (entre !== null && /^\s*(a|al|-|–|hasta)\s*(el\s*|los\s*)?$/.test(entre) && typeof u.ult === 'number' && typeof d[0] === 'number' && d.length === 1) {
        for (let k = ORD.indexOf(u.ult); ; k = (k + 1) % 7) { u.d.add(ORD[k]); if (ORD[k] === d[0]) break; }
        u.ult = d[0]; u.fin = x.f;
      } else if (entre !== null && /^[\s,yeo/&.+-]*(los|las|dias?|de|del|en)?[\s]*(los|las|dias?|de|del)?\s*$/.test(entre)) { d.forEach((y) => u.d.add(y)); u.ult = d[d.length - 1]; u.fin = x.f; }
      else g.push({ d: new Set(d), h: [], ult: d[d.length - 1], fin: x.f });
    } else if (u) {
      const antes = l.slice(u.fin, x.i);
      // «de 10:00 a 11:00» es un intervalo, no dos misas
      if (u.h.length && /^\s*(a|-|–|hasta)\s*(las?\s*)?$/.test(antes) && /\bde\s*(las?\s*)?$/.test(l.slice(0, u.ini))) u.mal = true;
      u.h.push(x.hora); u.ini = x.i; u.fin = x.f;
    } else g.push({ d: new Set(), h: [x.hora], fin: x.f, ini: x.i });
  }
  return g;
}
export function leer(lineas) {
  const tem = new Map(); let dentro = 0, t = null, dias = null, choque = false;
  const pon = (ds, hs) => {
    const k = t ? t.d + '>' + t.h : '', s = tem.get(k) || tem.set(k, { ...(t || {}), s: {} }).get(k).s && tem.get(k);
    for (const d of ds) {
      if (d === 'v') continue;
      const n = [...new Set(hs)].sort(), a = s.s[d];
      if (a && a.join() !== n.join()) choque = true; else s.s[d] = n;
    }
  };
  // Días en una línea y horas en las siguientes: se guardan al terminar el grupo, y así una contradicción se detecta
  const cierra = () => { if (dias?.h.length) pon(dias.d, dias.h); dias = null; };
  let n = 0, nTemp = -9;
  for (const cruda of lineas) {
    n++;
    let l = sinTilde(cruda);
    for (const [a, b] of CAT) l = l.replace(a, b);
    if (l.length > 280) { cierra(); dentro = 0; continue; }
    const titulo = EMPIEZA.test(l), tt = temporada(l);
    // La temporada puede ir encima del título: «Horario de invierno (…)» y debajo «Misas»
    if (tt && l.length < 120 && !titulo) { cierra(); t = tt; nTemp = n; }
    const otra = OTRA.test(l);
    if (otra && !(titulo && /^\W*(horarios?|misas?)/.test(l) && !/confesi|adoraci|despacho|rosario/.test(l))) { cierra(); dentro = 0; continue; }
    if (/\b(dia|el)\s+\d{1,2}\s+de\b|\b20\d\d\b.*\bmisas?\b.*\bpor\b/.test(l) && !/\bal?\s+\d{1,2}\s+de\b/.test(l)) { cierra(); continue; }
    const g = trozos(l.replace(new RegExp(`(del?\\s+)?\\d{1,2}[ºo]?\\s+(de\\s+)?${M}(\\s+de\\s+\\d{4})?`, 'g'), ' '));
    if (titulo) { cierra(); dentro = 26; if (tt) { t = tt; nTemp = n; } else if (!g.length && n - nTemp > 4) t = null; }
    if (!dentro) continue;
    if (/\bhorario (habitual|normal|ordinario)|resto del ano/.test(l)) { cierra(); t = null; }
    dentro--;
    for (const x of g) {
      if (x.mal || x.h.includes(null)) return null;
      if (/primer|segundo|tercer|ultimo|alterno|quincenal|excepto|salvo|menos/.test(l) && x.d.size) { if (x.h.length) return null; dias = null; continue; }
      if (x.d.size) { cierra(); if (x.h.length) pon(x.d, x.h); else dias = { d: x.d, h: [] }; }
      else if (x.h.length && dias) dias.h.push(...x.h);
    }
  }
  cierra();
  if (choque) return null;
  const r = [...tem.values()].filter((x) => x.s[0]?.length);
  if (!r.length || r.some((x) => Object.values(x.s).some((h) => h.length > 10))) return null;
  return r;
}
const enPlazo = (x, md) => !x.d || (x.d <= x.h ? md >= x.d && md <= x.h : md >= x.d || md <= x.h);
export const paraDia = (r, iso) => { const md = iso.slice(5), c = (r || []).filter((x) => enPlazo(x, md)), y = c.find((x) => x.d) || c[0]; return y?.s; };

// Páginas que hablan de horarios de unos días concretos o de otra cosa
export const NO_VALE = /navidad|nadal|semana-?_?santa|setmana-?santa|adoracion|tarifa|visita-?cultural|\/20\d\d\/|20\d\d-20\d\d|\/event\//i;
