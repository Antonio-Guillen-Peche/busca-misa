// Páginas de diócesis que reúnen a todas sus parroquias
import { lineas } from './comun.mjs';
import { leer } from './leer.mjs';
export const TOLEDO = 'https://www.architoledo.org/vicarias/', GETAFE = 'https://www.diocesisgetafe.es/parroquias/';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// Horario de una parroquia de Toledo. Solo el templo parroquial; si algo es de otro lugar, no se usa.
export function horarioToledo(b) {
  const i = b.findIndex((x) => /^horarios de misas/i.test(x));
  if (i < 0) return null;
  const fin = b.findIndex((x, k) => k > i && /^(otros templos|\(?actualizado)/i.test(x)), l = b.slice(i + 1, fin < 0 ? undefined : fin);
  if (l.some((x) => !/^horario de/i.test(x) && /\((?!excepto|menos|salvo)[^)]*\p{L}/iu.test(x))) return null;
  // Cada temporada por separado: las vísperas de domingo son el sábado, salvo que el sábado tenga las suyas
  const partes = [];
  for (const x of l) { if (/^horario de/i.test(x) || !partes.length) partes.push([]); partes[partes.length - 1].push(x); }
  const sal = [];
  for (const p of partes) {
    const sab = p.some((x) => /s[áa]bado/i.test(x));
    for (let x of p) {
      if (/cambio de hora/i.test(x)) x = x.replace(/\([^)]*cambio de hora[^)]*\)/i, /verano/i.test(x) ? '(del 1 de abril al 24 de octubre)' : '(del 1 de noviembre al 24 de marzo)');
      x = x.replace(/d[ií]as laborales/i, 'Laborables');
      if (!sab) x = x.replace(/v[ií]speras( de (domingos?|festivos)( y festivos)?)?/i, 'sábados');
      sal.push(x);
    }
  }
  return leer(['Horarios de misas:', ...sal]);
}
export function toledo(html) {
  const L = lineas(html), ix = L.map((x, i) => (/^Localidad:/.test(x) ? i : -1)).filter((i) => i > 1);
  return ix.map((i, k) => {
    const b = L.slice(i - 2, (ix[k + 1] ?? L.length + 2) - 2), t = horarioToledo(b), r = /actualizado en (\p{L}+) de (\d{4})/iu.exec(b.join(' ')), m = r ? MESES.indexOf(r[1].toLowerCase()) : -1;
    return { nombre: b[0], lugar: L[i].replace(/^Localidad:\s*/, ''), u: TOLEDO, t, r: m < 0 ? null : `${r[2]}-${String(m + 1).padStart(2, '0')}-15` };
  }).filter((x) => x.t);
}
// Getafe no publica horarios, pero sí la web propia de cada parroquia
export function getafe(html) {
  const L = lineas(html), p = L.map((x, i) => (/^P[áa]rroco/i.test(x) ? i : -1)).filter((i) => i > 0), r = [];
  let lugar = '';
  const pueblos = new Set(L.slice(0, p[0] - 1));
  p.forEach((i, k) => {
    for (let j = (p[k - 1] ?? 0) + 1; j < i - 1; j++) if (pueblos.has(L[j]) && L[j].length < 40) lugar = L[j];
    const u = L.slice(i, (p[k + 1] ?? L.length + 1) - 1).find((x) => /^https?:\/\/\S+$/.test(x));
    if (u && lugar) r.push({ nombre: L[i - 1], lugar, u });
  });
  return r;
}
