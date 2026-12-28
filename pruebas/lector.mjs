import assert from 'node:assert/strict';
import { leer, paraDia } from '../lector/leer.mjs';
import { reglas, lineas } from '../lector/comun.mjs';
const l = (t) => leer(t.trim().split('\n').map((x) => x.trim())), dia = (t, iso) => paraDia(l(t), iso);
// Textos reales de webs parroquiales, 27 dic 2026
const madrid = `Horario de Misas de la Parroquia
Horario de Invierno
Diario: 11:00 y 20:00
Domingos: 10:30 – 12:00 (Familias) – 13:30 – 20:00
Horario de verano
Diario: 20:00
Domingos: 11:30 y 20:00
Confesiones
Media hora antes de la Misa en la Capilla del Perdón
Jueves de 19 a 20`;
assert.deepEqual(dia(madrid, '2026-12-27')[0], ['10:30', '12:00', '13:30', '20:00']); assert.deepEqual(dia(madrid, '2026-07-15'), { 1: ['20:00'], 2: ['20:00'], 3: ['20:00'], 4: ['20:00'], 5: ['20:00'], 0: ['11:30', '20:00'] }); assert.equal(dia(madrid, '2026-06-01'), undefined);
const vila = `HORARIO DE CULTOS
CELEBRACIÓN DE LA SANTA MISA:
DE LUNES A VIERNES A LAS 10 DE LA MAÑANA.
SÁBADOS Y VÍSPERAS DE FESTIVOS A LAS 19.30 DE LA TARDE.
DOMINGOS Y FESTIVOS A LAS 12.15 DEL MEDIODÍA.
SANTO ROSARIO:TODOS LOS DÍAS A LAS 7 DE LA TARDE.`;
assert.deepEqual(dia(vila, '2026-12-27'), { 1: ['10:00'], 2: ['10:00'], 3: ['10:00'], 4: ['10:00'], 5: ['10:00'], 6: ['19:30'], 0: ['12:15'], f: ['12:15'] });
assert.deepEqual(l('Horario de misas\nDe mayo a noviembre: Domingos y festivos a las 12:30h'), [{ d: '05-01', h: '11-30', s: { 0: ['12:30'], f: ['12:30'] } }]);
assert.deepEqual(dia('Horario Misas:\nDomingos y festivos: 10:00', '2026-12-27')[0], ['10:00']);
assert.deepEqual(dia('Misas\nLunes a viernes\n9:00\n19:30\nSábados\n19:30\nDomingos\n10:00\n12:00', '2026-12-27'), { 1: ['09:00', '19:30'], 2: ['09:00', '19:30'], 3: ['09:00', '19:30'], 4: ['09:00', '19:30'], 5: ['09:00', '19:30'], 6: ['19:30'], 0: ['10:00', '12:00'] });
assert.deepEqual(dia('Horaris de misses\nDissabtes: 20 h\nDiumenges i festius: 10:30h i 12 h', '2026-12-27')[0], ['10:30', '12:00']);
assert.deepEqual(dia('Misas\nMartes, jueves y viernes: 19:00\nDomingo: 12:00', '2026-12-27')[4], ['19:00']);
// Lo dudoso no se acepta
for (const no of ['Horario de misas\nDomingos: 10:00\nCapilla del Carmen\nDomingos: 12:00', 'Horario de misas\nPrimer domingo de mes: 10:00', 'Despacho\nLunes: 19:30\nDomingos: 12:00', 'El día 15 de enero misa a las 12:00', 'Misa\nDomingos: de 10:00 a 11:00', 'Horario de misas\nLunes a viernes: 19:00', 'Consulta el horario de misas en la puerta', 'Misas\nDomingos a las 5'])
  assert.equal(l(no), null, no);
const f = reglas('User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\n\nUser-agent: Otro\nDisallow: /');
assert.deepEqual([f('/'), f('/wp-admin/x'), f('/wp-admin/admin-ajax.php'), reglas('User-agent: *\nDisallow: /')('/x')], [true, false, true, false]);
assert.deepEqual(lineas('<p>Misa&nbsp;a las <b>12:00</b></p><td>Domingo</td><td>10:00</td>'), ['Misa a las 12:00', 'Domingo 10:00']);
const { deTexto, dedicadas, fichaMadrid } = await import('../src/envivo.js');
const md = deTexto('Title: x\n\n**Horario de Misas de la Parroquia**\n\n**Horario de Invierno**\n\n**Diario:** 11:00 y 20:00\n**Domingos:** 10:30 – 12:00 (Familias) – 13:30 – 20:00\n[Horario de misas](https://p.es/misas) [Navidad misas](https://p.es/navidad-misas) [Hoja](https://otra.es/misas)', 'https://p.es/');
assert.deepEqual(paraDia(leer(md.l), '2026-12-27')[0], ['10:30', '12:00', '13:30', '20:00']); assert.deepEqual(dedicadas(md.e, 'https://p.es/'), ['https://p.es/misas']);
const fm = fichaMadrid('<h2>Horarios</h2><p>Horario de invierno (del 15 de septiembre al 14 de junio)</p><button><span>Misas</span></button><div><span>Diario</span> <span>09:00</span><span> · </span><span>11:00</span></div><div><span>Domingos</span> <span>12:00</span></div><button>Confesiones</button><div>Diario 18:00</div><p>Horario de verano (del 15 de junio al 14 de septiembre)</p><button>Misas</button><div>Domingos 11:00</div>');
assert.deepEqual([paraDia(fm, '2026-12-27')[0], paraDia(fm, '2026-07-05')[0], paraDia(fm, '2026-12-28')[1]], [['12:00'], ['11:00'], ['09:00', '11:00']]);
{ const { horarioToledo, toledo, getafe } = await import('../lector/diocesis.mjs');
  const b = ['La Purísima Concepción', 'Dirección: C/ Iglesia, s/n', 'Localidad: Aldea en Cabo', 'Horarios de misas:', 'Horario de invierno (Se rige por el cambio de hora):', 'Laborables y vísperas: 18:00h', 'Domingos: 12:30h.', 'Horario de verano (Se rige por el cambio de hora):', 'Laborables y vísperas: 19:00h', 'Domingos: 12:30h.', 'Otros templos: Capilla: 9:00h', '(actualizado en julio de 2025)'];
  const t = horarioToledo(b);
  assert.deepEqual([t.length, t[0].s[1], t[0].s[6], t[0].s[0], t[1].s[3], t[1].d], [2, ['18:00'], ['18:00'], ['12:30'], ['19:00'], '04-01']);
  assert.equal(toledo(b.map((x) => `<p>${x}</p>`).join(''))[0].r, '2025-07-15');
  assert.equal(horarioToledo(['Horarios de misas:', 'Horario de invierno:', 'Domingos: 09:00h, 10:15h y (Arisgotas) 12:00h.']), null);
  assert.deepEqual(getafe(['Pinto', 'Parla', 'x', 'Pinto', 'San José', 'Párroco: F', '91', 'https://a.es', 'Santo Domingo', 'Párroco: C', 'Pza.'].map((x) => `<p>${x}</p>`).join('')), [{ nombre: 'San José', lugar: 'Pinto', u: 'https://a.es' }]); }
console.log('Lector: todo bien');
