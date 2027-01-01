import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { seguirTemaSistema } from './tema-sistema.js';
import { PRECEPTO_ES, ahoraEn, alDia, diaSemana, distancia, elegir, fiesta, leerHoras, margen, metros, minutos, sumar } from './horarios.js';
import { cercanas, donde, juntar, lugares, osm, porNombre, una } from './fuentes.js';
import { deDiocesis, leerWebs, yaLeidas } from './envivo.js';
import { Cargando, Ico, Rueda, Simbolo } from './comun.jsx';
import { BotonAa, Fila as FilaAjuste, Grupo, Hoja, Icono } from './menus/Menus.tsx';
import { MenuCristal } from './menus/MenuCristal.tsx';
import { usePaso } from './menus/Transiciones.tsx';
import './menus/desenfoque.css';
import Mapa from './Mapa.jsx';
import { VERSION, useVersion } from './version.jsx';

const lee = (k, d) => { try { return JSON.parse(localStorage.getItem('bm:' + k)) ?? d; } catch { return d; } };
const guarda = (k, v) => { try { localStorage.setItem('bm:' + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const enMes = (iso) => `${MES[+iso.slice(5, 7) - 1]} de ${iso.slice(0, 4)}`;
const TIPOS = { mass: ['Misas', 'misa', 'Próxima misa'], confession: ['Confesiones', 'confesiones', 'Próximas confesiones'], adoration: ['Adoración', 'adoración', 'Próxima adoración'] };
const IDIOMA = { en: 'inglés', fr: 'francés', it: 'italiano', de: 'alemán', pt: 'portugués', pl: 'polaco', la: 'latín', ca: 'catalán', gl: 'gallego', eu: 'euskera', uk: 'ucraniano', ro: 'rumano', zh: 'chino', ar: 'árabe', es: 'español', tl: 'tagalo', hu: 'húngaro' };
const FUENTE = { ember: 'el directorio de horarios', osm: 'el mapa abierto', mia: 'lo que apuntaste tú', web: 'la web de la parroquia', diocesis: 'la guía de la diócesis' };
const nombreDia = (iso, hoy) => (iso === hoy ? 'Hoy' : iso === sumar(hoy, 1) ? 'Mañana' : DIAS[diaSemana(iso)]);
const largo = (iso) => `${DIAS[diaSemana(iso)]}, ${+iso.slice(8)} de ${MES[+iso.slice(5, 7) - 1]}`;
const mapaDe = (g) => `https://www.google.com/maps/dir/?api=1&destination=${g.lat},${g.lon}`;
const corta = (u) => u.replace(/^https?:\/\/(www\.)?|\/$/g, '');
const marcar = (t) => 'tel:' + t.replace(/[^\d+]/g, '');
const sueltaTel = (t) => (/^\+34\d{9}$/.test(t) ? t.slice(3).replace(/(\d{3})(\d{2})(\d{2})(\d{2})/, '$1 $2 $3 $4') : t);
const CIELO = { noche: '#12302f', claro: '#e3efe4', blanco: '#dff4f2' };
const suyo = { ES: 'es', MX: 'es', AR: 'es', CO: 'es', CL: 'es', PE: 'es', IT: 'it', FR: 'fr', PT: 'pt', BR: 'pt', US: 'en', GB: 'en', IE: 'en', DE: 'de', PL: 'pl' };

function detalles(x, pais) {
  const d = [];
  if (x.idioma && x.idioma !== suyo[pais]) d.push('en ' + (IDIOMA[x.idioma] || x.idioma));
  if (x.rito === 'latin_tridentine') d.push('rito tradicional');
  else if (x.rito && x.rito !== 'latin_novus_ordo') d.push('rito ' + ({ byzantine: 'bizantino', mozarabic: 'mozárabe', ambrosian: 'ambrosiano', maronite: 'maronita' }[x.rito] || x.rito.replace(/_/g, ' ')));
  if (x.palabra === 'always') d.push('celebración de la Palabra, no es misa');
  if (x.palabra === 'sometimes') d.push('misa o celebración de la Palabra');
  if (x.nota) d.push(x.nota);
  return d.join(' · ');
}

// ---------- Rutas ----------
const PEST = ['cerca', 'mapa', 'guardadas', 'ajustes'];
const lugarDe = () => { const [v, id] = location.hash.slice(1).split('/'); return PEST.includes(v) || v === 'buscar' || (v === 'iglesia' && id) ? { v, id: id && decodeURIComponent(id) } : { v: 'cerca' }; };
const clave = (r) => r.v + '/' + (r.id || '');
const sentido = (a, b) => { const x = a.split('/')[0], y = b.split('/')[0]; return PEST.includes(x) && PEST.includes(y) ? 'tab' : PEST.includes(y) ? 'back' : x === 'iglesia' && y === 'buscar' ? 'back' : 'forward'; };

export default function App() {
  const previo = useRef(lee('ultimo', null)).current;
  const [ruta, setRuta] = useState(lugarDe);
  const [sitio, setSitio] = useState(previo?.sitio || null);
  const [lista, setLista] = useState(previo?.lista || null);
  const [viejo, setViejo] = useState(previo?.cuando || 0);
  const [estado, setEstado] = useState('');
  const [error, setError] = useState(null);
  const [cotejo, setCotejo] = useState(previo?.cotejo || '');
  const [tipo, setTipo] = useState('mass');
  const [dia, setDia] = useState(null);
  const [orden, setOrden] = useState(() => lee('orden', 'cerca'));
  const [mias, setMias] = useState(() => lee('mias', {}));
  const [favs, setFavs] = useState(() => lee('favs', {}));
  const [vistas, setVistas] = useState({});
  const [hoja, setHoja] = useState(null);
  const [webs, setWebs] = useState(null);
  const [toast, setToast] = useState('');
  const [aj, setAj] = useState(() => { let t = 'auto'; try { t = localStorage.getItem('bm:tema') || t; } catch { /* nada */ } return { fondo: t, letra: 20, ...lee('ajustes', {}) }; });
  const [, tic] = useState(0);
  const turno = useRef(0), pasos = useRef(0), alturas = useRef({}), hueco = useRef(null);
  const ver = useVersion();

  // ---------- Navegación, con la vuelta al punto exacto de la lista ----------
  useEffect(() => {
    const f = () => setRuta((a) => { const b = lugarDe(); if (clave(a) !== clave(b)) alturas.current[clave(a)] = scrollY; return b; });
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  const k = clave(ruta), antes = useRef(k);
  useLayoutEffect(() => {
    if (antes.current === k) return;
    const s = sentido(antes.current, k);
    antes.current = k;
    scrollTo({ top: s === 'back' ? alturas.current[k] || 0 : 0, behavior: 'instant' });
  }, [k]);
  usePaso(hueco, k, sentido);
  const ir = useCallback((h) => { pasos.current++; location.hash = h; }, []);
  const volver = () => { if (pasos.current > 0) { pasos.current--; history.back(); } else location.replace('#cerca'); };
  const abrir = useCallback((g) => { setVistas((v) => ({ ...v, [g.id]: g })); ir('iglesia/' + encodeURIComponent(g.id)); }, [ir]);
  const decir = useCallback((t) => { setToast(''); requestAnimationFrame(() => setToast(t)); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2300); return () => clearTimeout(t); }, [toast]);

  // ---------- Aspecto. La franja de la hora toma el mismo color en el mismo instante ----------
  useLayoutEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)'), h = document.documentElement;
    const pon = () => {
      const f = aj.fondo === 'auto' ? (m.matches ? 'noche' : 'blanco') : aj.fondo;
      h.classList.remove('blanco', 'claro', 'noche');
      h.classList.add(f);
      h.style.setProperty('--fs', aj.letra / 20);
      h.toggleAttribute('data-em-desenfoque', !matchMedia('(prefers-reduced-transparency: reduce)').matches);
      // Safari solo repinta la franja si la etiqueta es nueva: cambiar su contenido a veces no basta.
      const v = document.querySelector('meta[name=theme-color]'), n = v.cloneNode();
      n.content = CIELO[f];
      v.replaceWith(n);
      dispatchEvent(new Event('pageshow'));
    };
    pon();
    return seguirTemaSistema(pon);
  }, [aj]);
  const ajustar = (c) => setAj((a) => { const n = { ...a, ...c }; guarda('ajustes', n); return n; });

  useEffect(() => {
    const t = setInterval(() => tic((x) => x + 1), 30000), v = () => !document.hidden && tic((x) => x + 1);
    document.addEventListener('visibilitychange', v);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); };
  }, []);

  // ---------- Búsqueda ----------
  const buscar = useCallback(async (s) => {
    const n = ++turno.current, vale = () => n === turno.current;
    setError(null); setEstado('buscando'); setWebs(null); setSitio(s); setDia(null);
    if (!s.nombre) donde(s.lat, s.lon).then((x) => vale() && x && setSitio((q) => ({ ...q, nombre: x }))).catch(() => {});
    const mapaP = osm(s.lat, s.lon, 6).catch(() => null);
    let base = null;
    try { base = await cercanas(s.lat, s.lon); } catch { /* se prueba con el mapa */ }
    if (!vale()) return;
    if (base) { setLista(base); setViejo(0); setCotejo('en marcha'); setEstado(''); }
    const m = await mapaP;
    if (!vale()) return;
    if (!base && !m) { setEstado(''); setLista((l) => (s.gps && l ? l : null)); setError(navigator.onLine === false ? 'red' : 'fuentes'); return; }
    const total = juntar(base || [], m || []), c = !base ? 'sin horarios' : !m ? 'sin mapa' : 'hecho';
    // Lo leído otros días sale ya; lo demás se lee ahora mismo, de la más cercana a la más lejana.
    const pinta = (l) => { setLista(l); setSitio((q) => { guarda('ultimo', { sitio: q, lista: l, cotejo: c, cuando: Date.now() }); return q; }); };
    let act = yaLeidas(total);
    pinta(act); setViejo(0); setCotejo(c); setEstado('');
    await leerWebs(act, s, vale, (hechas, de, id, datos) => {
      if (!vale()) return;
      setWebs(de ? { hechas, de } : null);
      if (id && datos) { act = act.map((g) => (g.id === id ? { ...g, ...datos } : g)); pinta(act); }
    }).catch(() => {});
    if (vale()) setWebs(null);
  }, []);
  const localizar = useCallback(() => {
    setError(null);
    if (!navigator.geolocation) { setError('sin gps'); return; }
    setEstado('localizando');
    navigator.geolocation.getCurrentPosition(
      (p) => { guarda('gps', true); buscar({ lat: p.coords.latitude, lon: p.coords.longitude, gps: true }); },
      (e) => { setEstado(''); if (e.code === 1) guarda('gps', false); setError(e.code === 1 ? 'permiso' : 'gps'); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }, [buscar]);
  useEffect(() => { if (lee('gps', false)) localizar(); }, [localizar]);

  // ---------- Horarios del día ----------
  const ahora = ahoraEn(lista?.find((x) => x.tz)?.tz), hoy = ahora.dia, elDia = dia && dia >= hoy ? dia : hoy;
  const dato = useCallback((g, iso, t = tipo) => elegir(g, t, iso, mias[g.id], hoy), [tipo, mias, hoy]);
  const filas = useMemo(() => (lista || []).map((g) => {
    const d = dato(g, elDia);
    return { g, d, sig: (d.horas || []).find((x) => elDia !== hoy || minutos(tipo === 'mass' ? x.h : x.fin || x.h) >= ahora.min) };
  }), [lista, dato, elDia, hoy, ahora.min, tipo]);
  const enOrden = useMemo(() => {
    const sin = (f) => !f.d.horas && f.d.fuente !== 'mia' && !f.g.ember?.texts?.some((t) => /mass/.test(t.kind));
    if (orden !== 'hora') return [...filas.filter((f) => !sin(f)), ...filas.filter(sin)];
    const con = filas.filter((f) => f.sig).sort((a, b) => a.sig.h.localeCompare(b.sig.h) || a.g.m - b.g.m);
    return [...con, ...filas.filter((f) => !f.sig)];
  }, [filas, orden]);
  // La mejor: la primera a la que da tiempo a llegar, sin mandar a la otra punta por diez minutos
  // y dando preferencia a los horarios revisados hace poco.
  const mejor = useMemo(() => {
    for (let n = 0; n < 7; n++) {
      const iso = sumar(hoy, n);
      if (iso < elDia) continue;
      let r = null;
      for (const g of lista || []) {
        const d = dato(g, iso);
        for (const x of d.horas || []) {
          if (x.palabra === 'always') continue;
          const falta = n * 1440 + minutos(x.h) - ahora.min;
          // Una misa que empezó hace unos minutos todavía vale si la iglesia está al lado.
          const empezada = tipo === 'mass' && falta < 0 && falta >= -10 && (!sitio?.gps || g.m <= 700);
          if (!empezada && (sitio?.gps ? falta < margen(g.m) : falta < 0)) continue;
          const coste = (empezada ? 15 - falta : falta) + (g.m / 1000) * 8 + (d.duda ? 20 : 0) + ({ antiguo: 60, difieren: 20, sinfecha: 20 }[d.estado] || 0);
          if (!r || coste < r.coste) r = { g, d, x, iso, falta, coste };
        }
      }
      if (r || dia) return r;
    }
    return null;
  }, [lista, dato, hoy, ahora.min, elDia, dia, sitio]);

  // Misa de la tarde (desde las 17:00) que cumple el precepto del domingo o de una fiesta del día siguiente.
  const vispera = useMemo(() => {
    if (tipo !== 'mass' || !lista?.length) return null;
    const man = sumar(elDia, 1), dom = diaSemana(man) === 0, fest = lista.some((x) => x.pais === 'ES') && PRECEPTO_ES.includes(man.slice(5));
    if ((!dom && !fest) || (fiesta(elDia) && PRECEPTO_ES.includes(elDia.slice(5)))) return null;
    let r = null;
    for (const g of lista) {
      for (const x of dato(g, elDia).horas || []) {
        if (x.palabra === 'always' || minutos(x.h) < 17 * 60) continue;
        const falta = elDia === hoy ? minutos(x.h) - ahora.min : 9999;
        if (elDia === hoy && (sitio?.gps ? falta < margen(g.m) : falta < 0)) continue;
        const coste = (elDia === hoy ? falta : minutos(x.h)) + (g.m / 1000) * 8;
        if (!r || coste < r.coste) r = { g, x, falta, coste, iso: elDia, para: fest ? 'de ' + fiesta(man) : 'del domingo' };
      }
    }
    return r && !(mejor && mejor.g.id === r.g.id && mejor.x.h === r.x.h && mejor.iso === r.iso) ? r : null;
  }, [lista, dato, tipo, elDia, hoy, ahora.min, sitio, mejor]);

  const favorita = (g) => { const ya = !!favs[g.id]; setFavs((f) => { const n = { ...f }; if (ya) delete n[g.id]; else n[g.id] = g; guarda('favs', n); return n; }); decir(ya ? 'Quitada de Guardadas' : 'Guardada'); };
  const apuntar = (g, sem) => { setMias((m) => { const n = { ...m }; if (sem) n[g.id] = { v: 2, sem, fecha: ahoraEn().dia }; else delete n[g.id]; guarda('mias', n); return n; }); decir(sem ? 'Horario guardado' : 'Horario borrado'); };
  const refrescar = useCallback((g) => {
    const pon = (x) => (x.id === g.id ? { ...x, ...g, m: x.m, osm: x.osm, web: x.web, diocesis: x.diocesis, sitioWeb: x.sitioWeb || g.sitioWeb } : x);
    setVistas((v) => (v[g.id] ? { ...v, [g.id]: pon(v[g.id]) } : { ...v, [g.id]: g }));
    setLista((l) => l?.map(pon) || l);
    setFavs((f) => { if (!f[g.id]) return f; const n = { ...f, [g.id]: pon(f[g.id]) }; guarda('favs', n); return n; });
  }, []);
  const enFicha = ruta.v === 'iglesia' ? lista?.find((x) => x.id === ruta.id) || vistas[ruta.id] || favs[ruta.id] : null;
  const compartir = async (g) => {
    const h = ahoraEn(g.tz).dia, s = Array.from({ length: 7 }, (_, n) => sumar(h, n)).map((iso) => [iso, dato(g, iso, 'mass').horas]).filter((x) => x[1]?.length);
    const t = [g.nombre, [g.calle, g.pueblo].filter(Boolean).join(', '), '', ...s.map(([iso, x]) => `${DIAS[diaSemana(iso)]} ${+iso.slice(8)}: ${x.map((y) => y.h).join(', ')}`), ''].join('\n').trim();
    try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); decir('Horario copiado'); } } catch { /* lo ha cancelado */ }
  };

  // Se dice cuántos horarios se han contrastado de verdad, sin dar a entender más.
  const conHora = (lista || []).filter((g) => g.ember?.services?.some((x) => x.kind === 'mass')), dobles = conHora.filter((g) => g.osm?.sem || g.web || g.diocesis).length;
  const contraste = dobles ? `${dobles} de ${conHora.length} horarios contrastados con otra fuente. El resto sale de un solo directorio.` : 'Los horarios salen de un solo directorio. Aquí no hay otra fuente con la que contrastarlos.';
  const espana = (lista || []).some((x) => x.pais === 'ES');
  const f = fiesta(elDia), titulo = { mapa: 'Mapa', guardadas: 'Guardadas', ajustes: 'Ajustes', buscar: 'Buscar', iglesia: 'Iglesia' }[ruta.v];
  const buscando = estado === 'localizando' ? 'Buscando dónde estás…' : 'Buscando horarios en la zona…';

  return (
    <>
      <header className="bar">
        {titulo ? <><button className="back" aria-label="Volver" onClick={volver}><Ico n="atras" /></button><span className="bt">{titulo}</span></> : <div className="marca"><Simbolo /><span>Busca <b>Misa</b></span></div>}
        <div className="acciones">
          {enFicha && <button aria-label="Compartir horario" onClick={() => compartir(enFicha)}><Ico n="compartir" /></button>}
          {!enFicha && ruta.v !== 'buscar' && <button aria-label="Buscar un lugar o una iglesia" onClick={() => ir('buscar')}><Ico n="buscar" /></button>}
          <BotonAa abierto={hoja === 'aa'} abrir={() => setHoja('aa')} />
        </div>
      </header>

      <main data-vista={ruta.v === 'cerca' ? 'inicio' : ruta.v === 'mapa' && lista ? 'plano' : ruta.v}>
        <div key={k} ref={hueco}>
          {ruta.v === 'cerca' && <>
            {!lista && !estado && !error ? <Bienvenida localizar={localizar} escribir={() => ir('buscar')} /> : <>
              <section className="donde">
                <p className="rotulo">{sitio?.gps || estado === 'localizando' ? 'Cerca de ti' : 'Buscando en'}</p>
                <div className="fila-titulo"><Titular hueco={74}>{sitio?.nombre || (sitio ? 'Tu ubicación' : '¿Dónde estás?')}</Titular><button className="ronda" aria-label="Usar mi ubicación" disabled={!!estado} onClick={localizar}>{estado ? <Rueda /> : <Ico n="aqui" lleno={!!sitio?.gps} />}</button></div>
              </section>
              {error && <Aviso error={error} hay={!!lista} reintentar={error === 'fuentes' || error === 'red' ? () => (sitio ? buscar(sitio) : localizar()) : localizar} escribir={() => ir('buscar')} />}
              {estado === 'buscando' || (estado && !lista) ? <Cargando texto={buscando} /> : lista && <>
                <Semana {...{ hoy, elDia, setDia }} />
                <div className="em-menu"><div className="em-selector" role="group" aria-label="Qué buscas">{Object.entries(TIPOS).map(([t, [x]]) => <button key={t} aria-pressed={tipo === t} onClick={() => setTipo(t)}>{x}</button>)}</div></div>
                {(webs || cotejo === 'en marcha') && <div className="envivo" role="status"><Rueda /><span><b>Buscando horarios en la zona</b><small>{webs ? `Leyendo webs de parroquias y diócesis: ${webs.hechas} de ${webs.de}` : 'Preguntando a otras fuentes'}</small></span><i style={{ width: webs ? (100 * webs.hechas) / webs.de + '%' : '4%' }} /></div>}
                <div key={tipo + elDia} className="aparece">
                  {f && <Nota>{elDia === hoy ? 'Hoy' : 'Ese día'} es {f}{espana && PRECEPTO_ES.includes(elDia.slice(5)) ? ', fiesta de precepto' : ''}. Muchas parroquias cambian el horario: confírmalo antes de ir.</Nota>}
                  {espana && PRECEPTO_ES.includes(sumar(elDia, 1).slice(5)) && <Nota>{elDia === hoy ? 'Mañana' : 'Al día siguiente'} es {fiesta(sumar(elDia, 1))}, fiesta de precepto. Las misas de la tarde {elDia === hoy ? 'de hoy' : 'de ese día'} ya cuentan para cumplirla.</Nota>}
                  {viejo > 0 && <Nota>Estás viendo tu última búsqueda, del {new Date(viejo).getDate()} de {MES[new Date(viejo).getMonth()]}.</Nota>}
                  {vispera && <Precepto {...vispera} hoy={hoy} abrir={() => abrir(vispera.g)} />}
                  {mejor ? <Mejor {...mejor} tipo={tipo} hoy={hoy} abrir={() => abrir(mejor.g)} /> : lista.length > 0 && <Nota>No consta ninguna hora de {TIPOS[tipo][1]} {elDia === hoy ? 'en los próximos días' : 'ese día'} por aquí. Abre una iglesia para llamar o ver su web.</Nota>}
                  <div className="titulo-lista"><h2>Iglesias</h2>{lista.length > 1 && <button onClick={() => { const n = orden === 'hora' ? 'cerca' : 'hora'; setOrden(n); guarda('orden', n); }}>{orden === 'hora' ? 'Ver más cercanas' : 'Ver por hora'}</button>}</div>
                  {!lista.length && <p className="gris">No consta ninguna iglesia católica a menos de 50 km de aquí.</p>}
                  <ul className="lista">{enOrden.map(({ g, d, sig }) => <Iglesia key={g.id} {...{ g, d, sig, tipo, ahora, hoy, elDia }} abrir={() => abrir(g)} fav={!!favs[g.id]} />)}</ul>
                </div>
                <p className="estado" role="status">{webs || cotejo === 'en marcha' ? 'Contrastando horarios…' : { 'sin horarios': 'El directorio de horarios no ha respondido. Vuelve a intentarlo en un rato.' }[cotejo] || contraste}</p>
                <Creditos />
              </>}
            </>}
          </>}

          {ruta.v === 'mapa' && (lista ? <Mapa sitio={sitio} filas={filas} abrir={abrir} /> : estado ? <Cargando texto={buscando} /> : <Vacio n="mapa" t="El mapa está vacío" p="Busca primero las iglesias que tienes cerca y las verás aquí con su próxima hora." b="Buscar cerca de mí" al={() => { location.hash = 'cerca'; localizar(); }} />)}
          {ruta.v === 'guardadas' && <Guardadas favs={favs} dato={dato} abrir={abrir} sitio={sitio} />}
          {ruta.v === 'buscar' && <Buscar sitio={sitio} localizar={() => { location.hash = 'cerca'; localizar(); }} elegir={(s) => { location.hash = 'cerca'; buscar(s); }} iglesia={abrir} />}
          {ruta.v === 'iglesia' && <Ficha key={ruta.id} id={ruta.id} g={enFicha} sitio={sitio} dato={dato} mio={mias[ruta.id]} fav={!!favs[ruta.id]} favorita={favorita} refrescar={refrescar} editar={() => setHoja('editar')} />}
          {ruta.v === 'ajustes' && <Ajustes letra={() => setHoja('aa')} instalar={() => setHoja('instalar')} fuentes={() => setHoja('fuentes')} actualizar={ver.abrir} />}
        </div>
      </main>

      <MenuCristal className="tabs" aria-label="Secciones" activa={ruta.v}>
        {[['cerca', 'cerca', 'Cerca'], ['mapa', 'mapa', 'Mapa'], ['guardadas', 'marca', 'Guardadas'], ['ajustes', 'rueda', 'Ajustes']].map(([v, n, t]) => { const on = ruta.v === v || (v === 'cerca' && !PEST.includes(ruta.v)); return <a key={v} href={'#' + v} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} onClick={(e) => { e.preventDefault(); if (ruta.v === v) scrollTo({ top: 0, behavior: 'smooth' }); else ir(v); }}><Ico n={n} /><span>{t}</span></a>; })}
      </MenuCristal>

      {toast && <div className="aviso" role="status">{toast}</div>}
      {hoja === 'aa' && <PanelAa aj={aj} aplicar={ajustar} cerrar={() => setHoja(null)} />}
      {hoja === 'editar' && enFicha && <Editor g={enFicha} mio={mias[enFicha.id]} guardar={(s) => { apuntar(enFicha, s); setHoja(null); }} cerrar={() => setHoja(null)} />}
      {hoja === 'instalar' && <Hoja titulo="Instalación" cerrar={() => setHoja(null)}><ol className="pasos"><li>Abre Busca Misa en Safari.</li><li>Toca Compartir y después «Añadir a pantalla de inicio».</li><li>Ábrela desde su icono. La primera vez, permite usar la ubicación.</li></ol><p className="em-nota">Sin conexión verás tu última búsqueda y las iglesias guardadas. Para buscar en otro sitio hace falta internet.</p><button className="em-principal" onClick={() => setHoja(null)}>Entendido</button></Hoja>}
      {hoja === 'fuentes' && <Hoja titulo="Cómo elige el horario" cerrar={() => setHoja(null)}><div className="explica"><p>Parte de un directorio mundial y lo contrasta con las webs de las parroquias de España, que se leen cada día. Además lee en el momento las webs más cercanas, si están en español o catalán, y las páginas de las diócesis de España que publican horarios. Algunas webs no lo permiten o no contestan.</p><p>Cada fuente vota y gana lo que más pese. Una web leída por la máquina sirve para confirmar, pero no quita un dato revisado hace poco. Si el horario está en una foto o un PDF, no lo puede leer.</p><p>Lo que apuntas tú manda siempre; después, lo revisado más recientemente. Si dos fuentes no coinciden, te enseña las dos. Si no encuentra la hora, no la inventa.</p><p>En España aplica el horario de «domingos y festivos» a las fiestas de precepto cuando la parroquia lo publica así. Las fiestas locales no las conoce.</p></div><button className="em-principal" onClick={() => setHoja(null)}>Entendido</button></Hoja>}
      {ver.ventana}
    </>
  );
}

// ---------- Piezas ----------
const Nota = ({ children }) => <p className="nota"><Ico n="ojo" /><span>{children}</span></p>;
// El titular se ajusta a su palabra más larga: nunca la parte ni se sale.
const Titular = ({ children, hueco = 0 }) => <h1 style={{ '--l': Math.max(1, ...String(children).split(/[\s-]+/).map((x) => x.length)), '--h': hueco + 'px' }}>{children}</h1>;
const Creditos = () => <p className="creditos">Mapa: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> · Lugares: <a href="https://www.geonames.org" target="_blank" rel="noreferrer">GeoNames</a></p>;
const Vacio = ({ n, t, p, b, al }) => <section className="vacio"><span className="redondel"><Ico n={n} /></span><h1>{t}</h1><p>{p}</p>{b && <button className="principal" onClick={al}><span>{b}</span><Ico n="flecha" /></button>}</section>;
const Bienvenida = ({ localizar, escribir }) => (
  <section className="bienvenida">
    <p className="rotulo">Estés donde estés</p>
    <h1>¿Dónde hay misa?</h1>
    <p className="entrada">Encuentra las iglesias católicas más cercanas y la próxima misa a la que llegas.</p>
    <button className="principal" onClick={localizar}><Ico n="aqui" /><span>Buscar cerca de mí</span><Ico n="flecha" /></button>
    <ul className="accesos">
      <li><button onClick={escribir}><Ico n="buscar" /><span><b>Buscar en otro lugar</b><small>Pueblo, ciudad, calle o iglesia</small></span><Ico n="der" /></button></li>
      <li><a href="#guardadas"><Ico n="marca" /><span><b>Guardadas</b><small>Tus iglesias de siempre</small></span><Ico n="der" /></a></li>
    </ul>
    <p className="creditos">Tu posición solo se usa para buscar.</p>
  </section>
);

function Semana({ hoy, elDia, setDia }) {
  return <div className="semana-dias" role="group" aria-label="Qué día">{Array.from({ length: 7 }, (_, n) => sumar(hoy, n)).map((iso, n) => (
    <button key={iso} aria-pressed={iso === elDia} aria-label={(n ? '' : 'Hoy, ') + largo(iso)} onClick={() => setDia(n ? iso : null)}><small>{n ? 'DLMXJVS'[diaSemana(iso)] : 'Hoy'}</small><span>{+iso.slice(8)}</span></button>))}</div>;
}

function Aviso({ error, reintentar, escribir, hay }) {
  const [t, p] = {
    permiso: ['Falta permiso de ubicación', 'En el iPhone: Ajustes, Privacidad y seguridad, Localización, Sitios web de Safari, «Al usar la app». Después, vuelve y reintenta.'],
    gps: ['No consigo localizarte', 'Suele pasar dentro de edificios. Prueba otra vez o escribe el lugar.'],
    'sin gps': ['Este dispositivo no da la ubicación', 'Escribe el pueblo o la ciudad y busco allí.'],
    red: ['No tienes conexión', 'Los horarios se buscan en internet.' + (hay ? ' Abajo tienes tu última búsqueda.' : '')],
    fuentes: ['Los horarios no responden', 'No es cosa tuya. Prueba otra vez en un momento.'],
  }[error];
  return <section className="tarjeta fallo" role="alert"><h2>{t}</h2><p>{p}</p><div className="dos"><button className="boton lleno" onClick={reintentar}>Reintentar</button><button className="boton" onClick={escribir}>Escribir lugar</button></div></section>;
}

// Crea la cita para el calendario del móvil, a la hora del lugar, con un aviso 30 minutos antes.
function alCalendario(g, iso, h) {
  const d = iso.replace(/-/g, '') + 'T' + h.replace(':', '') + '00', f = (t) => String(t || '').replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, ' ');
  const lugar = [g.calle, g.pueblo].filter(Boolean).join(', ');
  const zona = g.tz ? `;TZID=${g.tz}` : '';
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Busca Misa//ES', 'BEGIN:VEVENT', `UID:${d}-${encodeURIComponent(g.id)}@busca-misa`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART${zona}:${d}`, 'DURATION:PT45M', `SUMMARY:${f('Misa · ' + g.nombre)}`, lugar && `LOCATION:${f(lugar)}`, g.lat != null && `GEO:${g.lat};${g.lon}`, `DESCRIPTION:${f('Confirma el horario antes de ir.')}`,
    'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', `DESCRIPTION:${f('Misa en ' + g.nombre)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  a.download = 'misa.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// La víspera del domingo o de una fiesta de precepto, la primera misa de la tarde que ya cuenta para cumplirla.
function Precepto({ g, x, falta: m, hoy, iso, para, abrir }) {
  return (
    <section className="precepto">
      <button className="tarjeta" onClick={abrir}>
        <span className="rotulo">Cumple el precepto {para}</span>
        <span className="fila"><strong>{x.h}</strong><span><b>{g.nombre}</b><span className="sub">{[iso === hoy && m >= 0 ? falta(m) : null, distancia(g.m), g.pueblo].filter(Boolean).join(' · ')}</span></span></span>
      </button>
    </section>
  );
}

function falta(m) {
  if (m < 1) return 'ahora mismo';
  if (m < 60) return `en ${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return `en ${h} h${r ? ` ${r} min` : ''}`;
}
function Mejor({ g, d, x, iso, falta: m, hoy, tipo, abrir }) {
  const extra = detalles(x, g.pais);
  return (
    <section className="mejor">
      <button className="tarjeta" onClick={abrir}>
        <span className="rotulo">{m < 0 ? `Misa empezada hace ${-m} min` : `${TIPOS[tipo][2]}, ${iso === hoy ? falta(m) : nombreDia(iso, hoy).toLowerCase()}`}</span>
        <strong>{x.h}</strong>
        <b>{g.nombre}</b>
        <span className="sub">{[distancia(g.m), g.pueblo].filter(Boolean).join(' · ')}</span>
        {extra && <span className="sub">{extra}</span>}
        <Fiable d={d} />
      </button>
      <div className="continuar"><a className="principal" href={mapaDe(g)} target="_blank" rel="noreferrer"><Ico n="cerca" /><span>Cómo llegar</span><Ico n="flecha" /></a>{tipo === 'mass' && m >= 0 && <button className="ronda" aria-label="Añadir al calendario" onClick={() => alCalendario(g, iso, x.h)}><Ico n="calendario" /></button>}{g.tel && <a className="ronda" href={marcar(g.tel)} aria-label={'Llamar a ' + g.nombre}><Ico n="tel" /></a>}</div>
    </section>
  );
}
function Fiable({ d }) {
  const e = d.duda || d.estado, fecha = d.revisado ? enMes(d.revisado) : '';
  const t = d.fuente === 'mia' && !d.duda && e !== 'difieren' ? 'Apuntado por ti' : { reciente: `Revisado en ${fecha}`, coinciden: d.con?.includes('web') ? 'Coincide con la web de la parroquia' : d.con?.includes('diocesis') ? 'Coincide con la guía de la diócesis' : 'Coinciden dos fuentes', leida: d.fuente === 'web' ? 'Leído en la web de la parroquia' : 'Leído en la guía de la diócesis', difieren: 'Las fuentes no coinciden', antiguo: `Dato antiguo, de ${fecha}`, sinfecha: 'Sin fecha de revisión', fiesta: 'Es fiesta y puede cambiar', temporada: 'Confírmalo antes de ir', regla: 'Hay más horas en el detalle' }[e];
  const ok = ['reciente', 'coinciden', 'leida'].includes(e) || t === 'Apuntado por ti';
  return <span className={'fiable' + (ok ? '' : ' duda')}><Ico n={ok ? 'visto' : 'ojo'} /><span>{t}</span></span>;
}

function Iglesia({ g, d, sig, tipo, ahora, hoy, elDia, abrir, fav }) {
  const paso = (x) => elDia === hoy && minutos(tipo === 'mass' ? x.h : x.fin || x.h) < ahora.min;
  const nada = d.fuente === 'mia' ? 'Sin misa' : d.horas ? (d.duda === 'regla' ? 'Horas en el detalle' : `No consta ${TIPOS[tipo][1]} ${elDia === hoy ? 'hoy' : 'ese día'}`) : tipo === 'mass' && g.ember?.texts?.some((t) => /mass/.test(t.kind)) ? 'Horario en el detalle' : 'Horario no encontrado';
  return (
    <li><button onClick={abrir}>
      <span className="cuerpo">
        <b>{g.nombre}</b>
        <span className="sub">{fav && <Ico n="marca" lleno />}{[distancia(g.m), g.pueblo].filter(Boolean).join(' · ')}</span>
        {d.horas?.length ? <span className="horas">{d.horas.map((x, i) => <span key={i} className={paso(x) ? 'ya' : x === sig ? 'sig' : ''}>{x.h}{tipo !== 'mass' && x.fin ? ' a ' + x.fin : ''}</span>)}</span> : <span className="nada">{nada}</span>}
        {d.horas?.length > 0 && d.fuente !== 'mia' && !['reciente', 'coinciden', 'leida', 'fiesta'].includes(d.duda || d.estado) && <Fiable d={d} />}
      </span><Ico n="der" />
    </button></li>
  );
}

function Guardadas({ favs, dato, abrir, sitio }) {
  const l = Object.values(favs).map((g) => ({ ...g, m: sitio ? metros(sitio.lat, sitio.lon, g.lat, g.lon) : null })).sort((a, b) => a.m - b.m);
  if (!l.length) return <Vacio n="marca" t="Tus iglesias" p="Abre una iglesia y toca Guardar. La tendrás aquí, también sin conexión." />;
  return <><div className="cabeza"><Titular>Guardadas</Titular></div><ul className="lista">{l.map((g) => {
    const a = ahoraEn(g.tz);
    let r = null;
    for (let n = 0; n < 8 && !r; n++) { const iso = sumar(a.dia, n), x = (dato(g, iso, 'mass').horas || []).find((h) => n || minutos(h.h) >= a.min); if (x) r = { iso, x }; }
    return <li key={g.id}><button onClick={() => abrir(g)}><span className="cuerpo"><b>{g.nombre}</b><span className="sub">{[g.m != null && distancia(g.m), g.pueblo].filter(Boolean).join(' · ')}</span>{r ? <span className="horas"><span className="sig">{nombreDia(r.iso, a.dia)}, {r.x.h}</span></span> : <span className="nada">Horario no encontrado</span>}</span><Ico n="der" /></button></li>;
  })}</ul><Creditos /></>;
}

function Buscar({ sitio, localizar, elegir: el, iglesia }) {
  const [q, setQ] = useState(''), [r, setR] = useState(null), [va, setVa] = useState(false), n = useRef(0);
  const rec = lee('recientes', []);
  const ir = (s) => { guarda('recientes', [s, ...rec.filter((x) => x.nombre !== s.nombre)].slice(0, 5)); el(s); };
  const busca = async (e) => {
    e.preventDefault();
    const t = q.trim(), yo = ++n.current;
    if (t.length < 2) return;
    document.activeElement?.blur();
    setVa(true); setR(null);
    const [l, i] = await Promise.allSettled([lugares(t), porNombre(t, sitio?.lat, sitio?.lon)]);
    if (yo !== n.current) return;
    const vistos = new Set(), sitios = (l.value || []).filter((s) => { const k = (s.nombre + '|' + s.detalle).toLowerCase(); if (vistos.has(k)) return false; vistos.add(k); return true; });
    const ref = sitio || sitios[0], lejos = (g) => (ref && g.lat != null ? metros(ref.lat, ref.lon, g.lat, g.lon) : Infinity);
    const iglesias = [...(i.value || [])].sort((a, b) => lejos(a) - lejos(b));
    setR({ l: sitios, i: iglesias, mal: l.status === 'rejected' }); setVa(false);
  };
  const Op = ({ n: ic, t, s, al }) => <li><button onClick={al}><Ico n={ic} /><span><b>{t}</b>{s && <small>{s}</small>}</span><Ico n="der" /></button></li>;
  return (
    <>
      <div className="cabeza"><h1>¿Dónde busco?</h1></div>
      <div data-buscador="">
      <form onSubmit={busca} className="caja" data-buscador-campo="" role="search"><Ico n="buscar" /><input id="q" type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pueblo, ciudad, calle o iglesia" aria-label="Pueblo, ciudad, calle o iglesia" /><button disabled={va || q.trim().length < 2} aria-label="Buscar">{va ? <Rueda /> : <Ico n="flecha" />}</button></form>
      <div data-buscador-resultados="">
      {va && <Cargando texto="Buscando…" filas={3} />}
      {!r && !va && <ul className="accesos"><Op n="aqui" t="Mi ubicación" s="Las iglesias que tienes alrededor" al={localizar} />{rec.map((s) => <Op key={s.nombre + s.lat} n="cerca" t={s.nombre} s={s.detalle} al={() => ir(s)} />)}</ul>}
      {r?.l.length > 0 && <><h2 className="lh">Lugares</h2><ul className="accesos">{r.l.map((s, i) => <Op key={i} n="cerca" t={s.nombre} s={s.detalle} al={() => ir(s)} />)}</ul></>}
      {r?.i.length > 0 && <><h2 className="lh">Iglesias</h2><ul className="accesos">{r.i.map((g) => <Op key={g.id} n="marca" t={g.nombre} s={[g.pueblo, g.region].filter(Boolean).join(', ')} al={() => iglesia(g)} />)}</ul><Creditos /></>}
      {r && !r.l.length && !r.i.length && <p className="gris">{r.mal ? 'El buscador de lugares no ha contestado. Inténtalo dentro de un momento o escribe solo el nombre del pueblo o la ciudad.' : 'No encuentro ese lugar. Prueba con el nombre completo o añade el país.'}</p>}
      </div>
      </div>
    </>
  );
}

const TXT = { mass_times: 'Misas', seasonal_mass_times: 'Misas de temporada', confession: 'Confesiones', adoration: 'Adoración', info: 'Más información' };
function Ficha({ id, g, sitio, dato, mio, fav, favorita, refrescar, editar }) {
  const [mal, setMal] = useState(false);
  useEffect(() => {
    if (!id.startsWith('e:')) { if (!g) setMal(true); return; }
    let vivo = true;
    una(id, sitio?.lat, sitio?.lon).then((x) => vivo && refrescar(x)).catch(() => vivo && setMal(true));
    return () => { vivo = false; };
  }, [id]);
  if (!g) return mal ? <Vacio n="ojo" t="No la encuentro" p="Comprueba la conexión y vuelve a buscar la iglesia." /> : <Cargando texto="Abriendo la iglesia…" filas={3} />;
  const hoy = ahoraEn(g.tz).dia;
  const sem = Array.from({ length: 7 }, (_, n) => sumar(hoy, n)).map((iso) => ({ iso, m: dato(g, iso, 'mass') }));
  const alguna = sem.find((x) => x.m.horas), dif = sem.filter((x) => x.m.otras?.length);
  const lugar = [g.calle, g.pueblo, g.region].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
  const q = encodeURIComponent(`horario de misas ${g.nombre} ${g.pueblo}`);
  const Op = ({ n, t, s, ...p }) => <li>{p.href ? <a {...p} target={p.href.startsWith('tel:') ? undefined : '_blank'} rel="noreferrer"><Ico n={n} /><span><b>{t}</b>{s && <small>{s}</small>}</span><Ico n="der" /></a> : <button {...p}><Ico n={n} /><span><b>{t}</b>{s && <small>{s}</small>}</span><Ico n="der" /></button>}</li>;
  return (
    <article className="ficha">
      <div className="cabeza"><p className="rotulo">{g.m ? 'A ' + distancia(g.m) : g.pueblo}</p><Titular>{g.nombre}</Titular><p className="entrada">{lugar || 'Dirección no disponible'}</p></div>
      {g.cerrada && <Nota>Consta como cerrada temporalmente.</Nota>}
      <div className="continuar"><a className="principal" href={mapaDe(g)} target="_blank" rel="noreferrer"><Ico n="cerca" /><span>Cómo llegar</span><Ico n="flecha" /></a>{g.tel && <a className="ronda" href={marcar(g.tel)} aria-label="Llamar"><Ico n="tel" /></a>}<button className="ronda" aria-pressed={fav} aria-label={fav ? 'Quitar de Guardadas' : 'Guardar'} onClick={() => favorita(g)}><Ico n="marca" lleno={fav} /></button></div>

      <h2 className="lh">Misas de esta semana</h2>
      {alguna ? <><dl className="tabla">{sem.map(({ iso, m }) => <div key={iso}><dt>{nombreDia(iso, hoy)}<small>{+iso.slice(8)} de {MES[+iso.slice(5, 7) - 1]}</small></dt><dd>{m.horas?.length ? m.horas.map((x, i) => <span key={i}><button className="hora" aria-label={`Añadir al calendario la misa de las ${x.h}`} onClick={() => alCalendario(g, iso, x.h)}><b>{x.h}</b><Ico n="calendario" /></button>{detalles(x, g.pais) && <small>{detalles(x, g.pais)}</small>}</span>) : <i>No consta</i>}{fiesta(iso) && diaSemana(iso) !== 0 && <small className="f">Es {fiesta(iso)}: confírmalo</small>}</dd></div>)}</dl>
        <p className="pista">Toca una hora para añadirla a tu calendario.</p>
        {!dif.length && <Fiable d={{ ...alguna.m, duda: null }} />}</>
        : <p className="gris">No he encontrado el horario de esta iglesia.{g.tel ? ' Lo más seguro es llamar.' : ''}</p>}
      {dif.length > 0 && <section className="tarjeta dudas"><h3>Las fuentes no coinciden</h3><p>Arriba ves la más fiable: {[...new Set(dif[0].m.con)].map((x) => FUENTE[x]).join(' y ')}{dif[0].m.revisado ? `, de ${enMes(dif[0].m.revisado)}` : ''}. Lo leído en una web puede ser un aviso de otros días: compruébalo.</p><ul>{dif.flatMap((x) => x.m.otras.map((o) => <li key={x.iso + o.fuente}><b>{DIAS[diaSemana(x.iso)]}</b> {o.horas.map((h) => h.h).join(', ') || 'sin misa'}, según {FUENTE[o.fuente]}{o.revisado ? `, de ${enMes(o.revisado)}` : o.u ? '' : ', sin fecha'}</li>))}</ul></section>}

      {(g.ember?.texts.length > 0 || (g.osm?.crudo && !g.osm.sem)) && <><h2 className="lh">Tal como está publicado</h2><div className="desplega">{g.ember?.texts.map((t, i) => <details key={i} open={/mass/.test(t.kind)}><summary><span>{TXT[t.kind] || 'Información'}</span><Ico n="der" /></summary><p>{t.rawText}</p></details>)}{g.osm?.crudo && !g.osm.sem && <details open><summary><span>Según el mapa abierto</span><Ico n="der" /></summary><p>{g.osm.crudo}</p></details>}</div></>}

      <h2 className="lh">Para asegurarte</h2>
      <ul className="accesos">
        {g.tel && <Op n="tel" t={sueltaTel(g.tel)} s="Llamar a la parroquia" href={marcar(g.tel)} />}
        {g.web && <Op n="web" t="Horario en su web" s={corta(g.web.u)} href={g.web.u} />}
        {g.diocesis && <Op n="web" t="Guía de la diócesis" s={corta(g.diocesis.u)} href={g.diocesis.u} />}
        {g.sitioWeb && g.sitioWeb !== g.web?.u && <Op n="web" t={deDiocesis(g.sitioWeb) ? 'Página en su diócesis' : 'Página web'} s={corta(g.sitioWeb)} href={g.sitioWeb} />}
        <Op n="buscar" t="Buscar en Google" s="Horario de misas de esta iglesia" href={`https://www.google.com/search?q=${q}`} />
        <Op n="nota" t={mio ? 'Cambiar mi horario' : 'Apuntar el horario'} s={mio ? `Lo apuntaste en ${enMes(mio.fecha)}` : 'Se guarda en este móvil'} onClick={editar} />
      </ul>
      <p className="creditos">{g.osm && <>Mapa: <a href={g.osm.url} target="_blank" rel="noreferrer">OpenStreetMap</a></>}</p>
    </article>
  );
}

const CASILLAS = [[1, 'Lunes'], [2, 'Martes'], [3, 'Miércoles'], [4, 'Jueves'], [5, 'Viernes'], [6, 'Sábado'], [0, 'Domingo'], ['f', 'Festivos']];
function Editor({ g, mio, guardar, cerrar }) {
  // Cada día: sus horas, «sin misa» (no) o en blanco
  const [v, setV] = useState(() => { const s = alDia(mio)?.sem || {}; return Object.fromEntries(CASILLAS.map(([d]) => [d, { t: s[d]?.join(', ') || '', no: s[d]?.length === 0 }])); }), [mal, setMal] = useState(null);
  const pon = (d, x) => { setMal(null); setV((a) => ({ ...a, [d]: x })); };
  const envia = (e) => {
    e.preventDefault();
    const s = {};
    for (const [d, n] of CASILLAS) {
      if (v[d].no) { s[d] = []; continue; }
      const h = leerHoras(v[d].t);
      if (!h) { document.getElementById('h' + d)?.focus(); return setMal([d, `Revisa ${n.toLowerCase()}: escribe las horas así, 9:00, 19:30`]); }
      if (h.length) s[d] = h;
    }
    if (!Object.keys(s).length) return setMal([1, 'Rellena al menos un día.']);
    guardar(s);
  };
  // «Siguiente» en el teclado pasa al próximo día; en el último lo cierra.
  const sigue = (e, d) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    e.preventDefault();
    const otro = CASILLAS.slice(CASILLAS.findIndex(([x]) => x === d) + 1).find(([x]) => !v[x].no);
    if (otro) document.getElementById('h' + otro[0])?.focus(); else e.target.blur();
  };
  const repite = v[1].t.trim() || v[1].no;
  return <Hoja titulo="Apuntar el horario" cerrar={cerrar}><form className="editor" onSubmit={envia}><p className="em-nota">{g.nombre}</p>
    {CASILLAS.map(([d, n]) => <div className="dia" key={d}>
      <label htmlFor={'h' + d}>{n}</label>
      <input id={'h' + d} autoComplete="off" autoCorrect="off" enterKeyHint={d === 'f' ? 'done' : 'next'} onKeyDown={(e) => sigue(e, d)} value={v[d].no ? '' : v[d].t} disabled={v[d].no} aria-invalid={mal?.[0] === d || undefined} placeholder={v[d].no ? 'No hay misa' : '9:00, 19:30'} onChange={(e) => pon(d, { t: e.target.value, no: false })} />
      <button type="button" className="sin" aria-pressed={v[d].no} aria-label={`${n}: sin misa`} onClick={() => pon(d, { ...v[d], no: !v[d].no })}>Sin misa</button>
      {d === 1 && repite && <button type="button" className="borrar copia" onClick={() => { setMal(null); setV((a) => ({ ...a, 2: a[1], 3: a[1], 4: a[1], 5: a[1] })); }}>Repetir hasta el viernes</button>}
    </div>)}
    <p className={'em-nota' + (mal ? ' mal' : '')} role={mal ? 'alert' : undefined}>{mal?.[1] || 'Los días en blanco se completan con las demás fuentes.'}</p><button className="em-principal">Guardar</button>{mio && <button type="button" className="borrar" onClick={() => guardar(null)}>Borrar mi horario</button>}</form></Hoja>;
}

// La misma hoja «Aa» de las demás apps, con lo que aquí hace falta: letra y fondo.
function PanelAa({ aj, aplicar, cerrar }) {
  const [n, pon] = useState(aj.letra), [c, elige] = useState(aj.fondo), min = 18, max = 28;
  return (
    <Hoja titulo="Letra y fondo" cerrar={cerrar}>
      <div className="em-medida"><label htmlFor="letra">Tamaño de letra</label><output htmlFor="letra">{n}</output></div>
      <div className="em-letra"><button type="button" aria-label="Reducir letra" onClick={() => pon((v) => Math.max(min, v - 1))}>A</button><input id="letra" type="range" min={min} max={max} value={n} onChange={(e) => pon(+e.target.value)} style={{ backgroundSize: `${((n - min) / (max - min)) * 100}% 4px,100% 4px` }} /><button type="button" aria-label="Aumentar letra" onClick={() => pon((v) => Math.min(max, v + 1))}>A</button></div>
      <p className="muestra" style={{ fontSize: 17 * n / 20 }}>Domingo, misa a las 12:00</p>
      <h3>Fondo</h3>
      <div className="em-fondos" role="group" aria-label="Fondo">{[['auto', 'Auto'], ['blanco', 'Blanco'], ['claro', 'Claro'], ['noche', 'Noche']].map(([f, t]) => <button key={f} type="button" aria-pressed={c === f} onClick={() => elige(f)}><span aria-hidden="true" data-muestra={f}>{c === f ? <Icono nombre="visto" /> : 'Aa'}</span>{t}</button>)}</div>
      <button type="button" className="em-principal" onClick={() => { aplicar({ letra: n, fondo: c }); cerrar(); }}>Aplicar</button>
    </Hoja>
  );
}

function Ajustes({ letra, instalar, fuentes, actualizar }) {
  return (
    <div className="em-menu em-ajustes">
      <Grupo titulo="Aplicación"><FilaAjuste icono="libro" texto="Letra y fondo" abrir={letra} /><FilaAjuste icono="reloj" texto="Cómo elige el horario" abrir={fuentes} /><FilaAjuste icono="actualizar" texto="Buscar actualizaciones" abrir={actualizar} /><FilaAjuste icono="instalar" texto="Instalación" abrir={instalar} /></Grupo>
      <p className="em-pie">Versión {VERSION}</p>
      <p className="em-pie">Edición: Antonio Guillén Peche</p>
      <Creditos />
    </div>
  );
}
