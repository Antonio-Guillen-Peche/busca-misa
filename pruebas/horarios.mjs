import assert from 'node:assert/strict';
import * as H from '../src/horarios.js';
import { fichasOsm, juntar, deEmberAFicha, mismo, parecido } from '../src/fuentes.js';
import { repartir } from '../src/envivo.js';
const S = (kind, rrule, startTime, x = {}) => ({ kind, rrule: 'FREQ=' + rrule, startTime, ...x });
const h = (s, iso, t, p = 'ES') => { const r = H.deEmber(s, 'mass', iso, t && [{ kind: 'mass_times', rawText: t }], p); return (r.horas || []).map((x) => x.h).join() + (r.duda ? '?' + r.duda : ''); };
// Datos reales de Ember, 27 dic 2026. Cada caso se contrasta con el texto que publica la parroquia.
const casarr = [S('mass', 'WEEKLY;BYDAY=TU,TH,FR,SA', '19:30'), S('mass', 'WEEKLY;BYDAY=SU', '12:00'), S('mass', 'WEEKLY;BYDAY=WE', '10:00'), S('mass', 'WEEKLY;BYDAY=TU,TH,FR,SA;BYMONTH=8', '19:30'), S('mass', 'WEEKLY;BYDAY=WE;BYMONTH=8', '10:00'), S('mass', 'WEEKLY;BYDAY=SU;BYMONTH=8', '11:00'), S('confession', 'WEEKLY;BYDAY=SU', '13:00')];
assert.equal(h(casarr, '2026-12-27'), '12:00'); assert.equal(h(casarr, '2026-12-28'), ''); assert.equal(h(casarr, '2026-12-30'), '10:00');
assert.equal(h(casarr, '2026-08-16'), '11:00', 'en agosto no debe salir la misa de 12');
assert.equal(h(casarr, '2027-01-06', 'Domingos y Festivos 12:00 hs.'), '12:00?fiesta');
const illescas = [S('mass', 'WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA;BYMONTH=4,5,6,7,8,9', '20:00'), S('mass', 'WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA', '19:00'), S('mass', 'WEEKLY;BYDAY=SU', '11:30'), S('mass', 'WEEKLY;BYDAY=SU;BYMONTH=4,5,6,7,8,9', '13:00'), S('mass', 'WEEKLY;BYDAY=SU', '13:00')];
assert.equal(h(illescas, '2026-12-28'), '19:00'); assert.equal(h(illescas, '2026-07-06'), '20:00'); assert.equal(h(illescas, '2026-07-05'), '13:00'); assert.equal(h(illescas, '2026-12-27'), '11:30,13:00');
assert.equal(h(illescas, '2027-01-01', 'Domingos y Precepto: 11:30 - 13:00 hs.'), '11:30,13:00?fiesta');
const cruz = [S('mass', 'WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA,SU', '09:00'), S('mass', 'WEEKLY;BYDAY=SU', '12:00'), S('mass', 'MONTHLY;BYDAY=1SA', '18:00')];
assert.equal(h(cruz, '2027-01-02'), '09:00,18:00'); assert.equal(h(cruz, '2027-01-09'), '09:00');
assert.equal(h([S('mass', 'WEEKLY;BYDAY=SA', '19:00'), S('mass', 'WEEKLY;BYDAY=SU;BYMONTH=7', '11:00')], '2026-07-04'), '19:00?temporada');
assert.equal(h([S('mass', 'WEEKLY;INTERVAL=2;BYDAY=SU', '10:00')], '2026-12-27'), '?regla');
assert.equal(h([S('mass', 'MONTHLY;BYDAY=-1SU', '10:00')], '2026-12-27'), '10:00'); assert.equal(h([S('mass', 'MONTHLY;BYDAY=-1SU', '10:00')], '2026-12-20'), '');
assert.equal(h([S('mass', 'WEEKLY;BYDAY=SU', '10:00', { exdate: '20261227T100000Z' })], '2026-12-27'), '');
assert.equal(h([S('mass', 'WEEKLY;BYDAY=MO', '10:00', { rdate: '2026-12-27' })], '2026-12-27'), '10:00');
// Etiquetas del mapa
assert.deepEqual(H.leerEtiqueta('Mo-Fr 19:30; Su,PH 10:00-11:00,12:00'), { 1: ['19:30'], 2: ['19:30'], 3: ['19:30'], 4: ['19:30'], 5: ['19:30'], 0: ['10:00', '12:00'], f: ['10:00', '12:00'] });
for (const raro of ['Su 10:00 "niños"', 'Oct-Mar Su 10:00', 'domingos a las 10', 'Su[1] 10:00', 'Su 25:00', '10:00', '']) assert.equal(H.leerEtiqueta(raro), null, raro);
assert.deepEqual(H.leerHoras('9, 12:30 y 19.30'), ['09:00', '12:30', '19:30']); assert.equal(H.leerHoras('por la tarde'), null);
// Pascua y hora local
assert.deepEqual([2024, 2026, 2027, 2038].map(H.pascua), ['2024-03-31', '2026-04-05', '2027-03-28', '2038-04-25']);
assert.deepEqual(H.ahoraEn('Asia/Tokyo', new Date('2026-12-27T19:30:00Z')), { dia: '2026-12-28', min: 270 });
// Comparación de fuentes
const ig = (v, sem, rev) => ({ pais: 'ES', ember: { services: casarr, texts: [], lastVerifiedAt: v }, osm: sem && { sem, revisado: rev } });
const e = (...a) => { const r = H.elegir(ig(...a), 'mass', '2026-12-27', null, '2026-12-27'); return [r.fuente, r.estado]; };
assert.deepEqual(e('2026-08-09'), ['ember', 'reciente']); assert.deepEqual(e('2022-08-09'), ['ember', 'antiguo']);
assert.deepEqual(e('2026-08-09', { 0: ['12:00'] }), ['ember', 'coinciden']); assert.deepEqual(e('2026-08-09', { 0: ['11:00'] }), ['ember', 'difieren']);
assert.deepEqual(e('2020-01-01', { 0: ['11:00'] }, '2026-12-01'), ['osm', 'difieren']);
assert.equal(H.elegir(ig('2026-08-09'), 'mass', '2026-12-27', { fecha: '2026-12-01', sem: { 0: ['13:00'] } }, '2026-12-27').fuente, 'mia');
{ const m = { v: 2, fecha: '2026-12-01', sem: { 1: [], 2: ['19:00'], f: ['12:00'] } }, e = (iso, x = m) => H.elegir(ig('2026-08-09'), 'mass', iso, x, '2026-12-27');
  assert.deepEqual([e('2027-01-11').fuente, e('2027-01-11').horas], ['mia', []]); // lunes sin misa
  assert.deepEqual(e('2027-01-12').horas, [{ h: '19:00' }]); assert.notEqual(e('2027-01-13').fuente, 'mia'); // miércoles en blanco
  assert.deepEqual(e('2027-01-06').horas, [{ h: '12:00' }]); // Epifanía
  const v = { fecha: '2026-12-01', sem: { 1: ['08:00'], 6: [], 0: ['11:00'] } }; // apuntado con la versión anterior
  assert.deepEqual([e('2027-01-14', v).horas, e('2027-01-06', v).horas], [[{ h: '08:00' }], [{ h: '11:00' }]]); assert.notEqual(e('2027-01-16', v).fuente, 'mia'); }
assert.equal(H.elegir({ osm: { sem: null } }, 'mass', '2026-12-27', null, '2026-12-27').horas, null);
// Unión de fichas
const em = [deEmberAFicha({ id: 'x', name: 'San Pedro', longName: 'Parroquia de San Pedro', lat: 40, lng: -3, city: '28977 Casarrubuelos', services: [], url: 'https://e' }, 40, -3)];
const j = juntar(em, fichasOsm([{ type: 'way', id: 1, center: { lat: 40.0005, lon: -3 }, tags: { name: 'Iglesia de San Pedro', denomination: 'roman_catholic', phone: '1;2', service_times: 'Su 12:00' } }, { type: 'node', id: 2, lat: 40.0001, lon: -3, tags: { name: 'Santa Ana', denomination: 'catholic' } }, { type: 'node', id: 3, lat: 40, lon: -3, tags: { name: 'St Mark', denomination: 'anglican' } }], 40, -3));
assert.deepEqual(j.map((x) => [x.nombre, x.tel, !!x.osm]), [['Parroquia de San Pedro', '1', true], ['Santa Ana', '', true]]); assert.equal(j[0].pueblo, 'Casarrubuelos');
// Mapa: una sola consulta por zona y semana, y pausa si falla
{
  const { osm } = await import('../src/fuentes.js'), g = {};
  globalThis.localStorage = { getItem: (k) => g[k] ?? null, setItem: (k, v) => { g[k] = v; }, removeItem: (k) => { delete g[k]; } };
  let n = 0, bien = true;
  globalThis.fetch = async () => { n++; return bien ? { ok: true, json: async () => ({ elements: [{ type: 'node', id: 1, lat: 40, lon: -3, tags: { name: 'San Blas', denomination: 'catholic' } }] }) } : { ok: false, status: 429 }; };
  await osm(40, -3, 6, 1e12); const r = await osm(40.005, -3, 6, 1e12 + 864e5); assert.equal(n, 1); assert.ok(r[0].m > 500);
  await osm(40, -3, 6, 1e12 + 8 * 864e5); assert.equal(n, 2);
  bien = false; await assert.rejects(osm(50, 3, 6, 2e12)); assert.equal(n, 4);
  await assert.rejects(osm(50, 3, 6, 2e12 + 6e5)); assert.equal(n, 4, 'no debe insistir');
  bien = true; await osm(50, 3, 6, 2e12 + 2e6); assert.equal(n, 5);
}
// Voto entre fuentes
{
  const t = (h) => ({ u: 'https://p', t: [{ s: { 0: h } }] }), v = (x) => { const r = H.elegir({ ...ig('2026-08-09'), ...x }, 'mass', '2026-12-27', null, '2026-12-27'); return [r.horas.map((y) => y.h).join(), r.estado, r.otras.length]; };
  assert.deepEqual(v({ web: t(['12:00']) }), ['12:00', 'coinciden', 0]);
  assert.deepEqual(v({ web: t(['10:00']) }), ['12:00', 'difieren', 1], 'una web leída a máquina no pisa un dato reciente');
  assert.deepEqual(v({ web: t(['10:00']), diocesis: t(['10:00']) }), ['10:00', 'coinciden', 1]);
  assert.deepEqual(v({ web: t(['10:00']), ember: { services: casarr, texts: [], lastVerifiedAt: '2020-01-01' } }), ['10:00', 'difieren', 1]);
  assert.deepEqual(v({ ember: null, web: t(['10:00']) }), ['10:00', 'leida', 0]);
  assert.equal(H.deWeb([{ d: '07-01', h: '08-31', s: { 0: ['9'] } }], '2026-12-27'), undefined);
}
{ const P = (nombre, m = 0) => ({ id: nombre, nombre, lat: 40.47 + m / 111320, lon: -3.65 }), G = P('Santa María de Cervellón');
  assert.equal(parecido(G, P('Convento Religiosas Siervas de María', 100)), 0);
  assert.equal(parecido(P('Santa María la Real de la Almudena'), P('Catedral de Santa María la Real de la Almudena', 30)), 0);
  assert.equal(parecido(G, P('Parroquia de Santa María del Parque', 150)), 0);
  assert.ok(parecido(G, P('Parroquia Santa María de Cervellón', 120)) && parecido(P('San Antonio de las Cárcavas'), P('Parroquia San Antonio de las Cárcavas/ Valdebebas', 90)) && parecido(P('San José'), P('Parroquia San José', 100)));
  assert.equal(repartir([G], [P('Parroquia Santa María de Cervellón', 90), P('Santa María de Cervellón. Salón', 10)]).size, 1);
  assert.equal(mismo(P('Capilla de las Siervas de María'), P('Parroquia Santa María del Bosque', 120)), false); }
console.log('Pruebas: todo bien');
