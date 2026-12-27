import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ahoraEn, diaSemana, distancia, elegir, fiesta, leerHoras, margen, metros, minutos, sumar } from './horarios.js';
import { cercanas, donde, juntar, lugares, osm, porNombre } from './fuentes.js';
import I, { Marca } from './Iconos.jsx';
import Mapa from './Mapa.jsx';

export const VERSION = '1.0.0';
const lee = (k, d) => { try { return JSON.parse(localStorage.getItem('bm:' + k)) ?? d; } catch { return d; } };
const guarda = (k, v) => { try { localStorage.setItem('bm:' + k, JSON.stringify(v)); return true; } catch { return false; } };
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const enMes = (iso) => `${MES[+iso.slice(5, 7) - 1]} de ${iso.slice(0, 4)}`;
const TIPOS = { mass: ['Misas', 'misa'], confession: ['Confesiones', 'confesiones'], adoration: ['Adoración', 'adoración'] };
const IDIOMA = { en: 'inglés', fr: 'francés', it: 'italiano', de: 'alemán', pt: 'portugués', pl: 'polaco', la: 'latín', ca: 'catalán', gl: 'gallego', eu: 'euskera', uk: 'ucraniano', ro: 'rumano', zh: 'chino', ar: 'árabe', es: 'español', tl: 'tagalo', hu: 'húngaro' };
const FUENTE = { ember: 'Ember', osm: 'OpenStreetMap', mia: 'Apuntado por ti' };
const nombreDia = (iso, hoy) => (iso === hoy ? 'Hoy' : iso === sumar(hoy, 1) ? 'Mañana' : DIAS[diaSemana(iso)]);
const largo = (iso) => `${DIAS[diaSemana(iso)].toLowerCase()} ${+iso.slice(8)} de ${MES[+iso.slice(5, 7) - 1]}`;

function detalles(x, pais) {
  const d = [];
  const suyo = { ES: 'es', MX: 'es', AR: 'es', CO: 'es', CL: 'es', PE: 'es', IT: 'it', FR: 'fr', PT: 'pt', BR: 'pt', US: 'en', GB: 'en', IE: 'en', DE: 'de', PL: 'pl' }[pais];
  if (x.idioma && x.idioma !== suyo) d.push('en ' + (IDIOMA[x.idioma] || x.idioma));
  if (x.rito === 'latin_tridentine') d.push('rito tradicional');
  else if (x.rito && x.rito !== 'latin_novus_ordo') d.push('rito ' + ({ byzantine: 'bizantino', mozarabic: 'mozárabe', ambrosian: 'ambrosiano', maronite: 'maronita' }[x.rito] || x.rito.replace(/_/g, ' ')));
  if (x.palabra === 'always') d.push('celebración de la Palabra, no es misa');
  if (x.palabra === 'sometimes') d.push('misa o celebración de la Palabra');
  if (x.nota) d.push(x.nota);
  return d.join(' · ');
}

export default function App() {
  const previo = useRef(lee('ultimo', null)).current;
  const [pest, setPest] = useState('cerca');
  const [sitio, setSitio] = useState(previo?.sitio || null);
  const [lista, setLista] = useState(previo?.lista || null);
  const [estado, setEstado] = useState('');
  const [error, setError] = useState(null);
  const [cotejo, setCotejo] = useState(previo?.cotejo || '');
  const [tipo, setTipo] = useState('mass');
  const [dia, setDia] = useState(null);
  const [orden, setOrden] = useState(lee('orden', 'cerca'));
  const [mias, setMias] = useState(lee('mias', {}));
  const [favs, setFavs] = useState(lee('favs', {}));
  const [abierta, setAbierta] = useState(null);
  const [hoja, setHoja] = useState(null);
  const [tema, setTema] = useState(() => document.documentElement.dataset.tema || 'auto');
  const [, tic] = useState(0);
  const turno = useRef(0);

  useEffect(() => {
    const t = setInterval(() => tic((x) => x + 1), 30000);
    const v = () => !document.hidden && tic((x) => x + 1);
    document.addEventListener('visibilitychange', v);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.tema = tema;
    try { localStorage.setItem('bm:tema', tema); } catch { /* sin almacenamiento */ }
    const pon = () => { document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--f').trim(); };
    pon();
    const m = matchMedia('(prefers-color-scheme: dark)');
    m.addEventListener('change', pon);
    return () => m.removeEventListener('change', pon);
  }, [tema]);

  const buscar = useCallback(async (s) => {
    const n = ++turno.current;
    const vale = () => n === turno.current;
    setError(null); setEstado('buscando'); setSitio(s); setDia(null); setPest((p) => (p === 'guardadas' ? 'cerca' : p));
    if (!s.nombre) donde(s.lat, s.lon).then((x) => vale() && x && setSitio((q) => ({ ...q, nombre: x }))).catch(() => {});
    const mapaP = osm(s.lat, s.lon, 6).catch(() => null);
    let base = null;
    try { base = await cercanas(s.lat, s.lon); } catch { /* se prueba con el mapa */ }
    if (!vale()) return;
    if (base) { setLista(base); setCotejo('en marcha'); setEstado(''); }
    const m = await mapaP;
    if (!vale()) return;
    if (!base && !m) { setLista(null); setEstado(''); setError(navigator.onLine === false ? 'red' : 'fuentes'); return; }
    const total = juntar(base || [], m || []);
    const c = !base ? 'sin ember' : !m ? 'sin mapa' : 'hecho';
    setLista(total); setCotejo(c); setEstado('');
    setSitio((q) => { guarda('ultimo', { sitio: q, lista: total, cotejo: c, cuando: Date.now() }); return q; });
  }, []);

  const localizar = useCallback(() => {
    setHoja(null); setError(null);
    if (!navigator.geolocation) { setError('sin gps'); return; }
    setEstado('localizando');
    navigator.geolocation.getCurrentPosition(
      (p) => { guarda('gps', true); buscar({ lat: p.coords.latitude, lon: p.coords.longitude, gps: true }); },
      (e) => { setEstado(''); if (e.code === 1) guarda('gps', false); setError(e.code === 1 ? 'permiso' : 'gps'); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }, [buscar]);
  useEffect(() => { if (lee('gps', false)) localizar(); }, [localizar]);

  const tz = lista?.find((x) => x.tz)?.tz;
  const ahora = ahoraEn(tz);
  const hoy = ahora.dia;
  const elDia = dia && dia >= hoy ? dia : hoy;
  const dato = useCallback((g, iso, t = tipo) => elegir(g, t, iso, mias[g.id], hoy), [tipo, mias, hoy]);

  const filas = useMemo(() => (lista || []).map((g) => {
    const d = dato(g, elDia);
    const quedan = (d.horas || []).filter((x) => elDia !== hoy || minutos(tipo === 'mass' ? x.h : x.fin || x.h) >= ahora.min);
    return { g, d, sig: quedan[0] };
  }), [lista, dato, elDia, hoy, ahora.min, tipo]);
  const vistas = useMemo(() => {
    const con = filas.filter((f) => f.sig), sin = filas.filter((f) => !f.sig);
    if (orden === 'hora') con.sort((a, b) => a.sig.h.localeCompare(b.sig.h) || a.g.m - b.g.m);
    return orden === 'hora' ? [...con, ...sin] : filas;
  }, [filas, orden]);

  // La mejor misa: la primera a la que da tiempo a llegar, sin mandar a la otra punta por diez minutos.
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
          if (sitio?.gps ? falta < margen(g.m) : falta < 0) continue;
          const coste = falta + (g.m / 1000) * 8 + (d.duda ? 20 : 0);
          if (!r || coste < r.coste) r = { g, d, x, iso, falta, coste };
        }
      }
      if (r || dia) return r;
    }
    return null;
  }, [lista, dato, hoy, ahora.min, elDia, dia, sitio]);

  const favorita = (g) => setFavs((f) => { const n = { ...f }; if (n[g.id]) delete n[g.id]; else n[g.id] = g; guarda('favs', n); return n; });
  const apuntar = (g, sem) => setMias((m) => { const n = { ...m }; if (sem) n[g.id] = { sem, fecha: ahoraEn().dia }; else delete n[g.id]; guarda('mias', n); return n; });
  const f = fiesta(elDia);
  const lejos = lista?.length && lista[0].m > 15000;

  return (
    <>
      <header>
        <div className="marca"><Marca /><b>Busca <span>Misa</span></b></div>
        <button className="redondo" aria-label="Ajustes" onClick={() => setHoja('ajustes')}><I n="ajustes" /></button>
      </header>

      <main className={pest}>
        {pest !== 'guardadas' && (
          <div className="buscador">
            <button className="campo" onClick={() => setHoja('buscar')}>
              <I n="lupa" /><span>{sitio ? <><small>{sitio.gps ? 'Cerca de ti' : 'Buscando en'}</small>{sitio.nombre || 'Tu ubicación'}</> : 'Pueblo, ciudad o iglesia'}</span>
            </button>
            <button className="aqui" aria-label="Usar mi ubicación" onClick={localizar} disabled={estado === 'localizando'}><I n="aqui" lleno={!!sitio?.gps} /></button>
          </div>
        )}

        {error && <Aviso error={error} reintentar={error === 'fuentes' || error === 'red' ? () => (sitio ? buscar(sitio) : localizar()) : localizar} escribir={() => setHoja('buscar')} hay={!!lista} />}

        {pest === 'cerca' && <>
          {!lista && !estado && !error && (
            <section className="bienvenida">
              <div className="dibujo"><Marca /></div>
              <h1>¿Dónde hay misa?</h1>
              <p>Te digo las iglesias católicas más cercanas y la próxima misa, estés donde estés.</p>
              <button className="grande" onClick={localizar}><I n="aqui" lleno />Buscar cerca de mí</button>
              <button className="plano" onClick={() => setHoja('buscar')}>Escribir un lugar</button>
              <small>Tu posición solo se usa para buscar. No se guarda en ningún servidor nuestro.</small>
            </section>
          )}
          {estado && <Esperando texto={estado === 'localizando' ? 'Buscando dónde estás…' : 'Buscando iglesias…'} lleno={!!lista} />}

          {lista && estado !== 'buscando' && <>
            <div className="tipos" role="group" aria-label="Qué buscas">{Object.entries(TIPOS).map(([k, [t]]) => <button key={k} aria-pressed={tipo === k} onClick={() => setTipo(k)}>{t}</button>)}</div>
            <div className="dias" role="group" aria-label="Qué día">{Array.from({ length: 8 }, (_, n) => sumar(hoy, n)).map((iso, n) => (
              <button key={iso} aria-pressed={iso === elDia} aria-label={largo(iso)} onClick={() => setDia(n ? iso : null)}><small>{n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : DIAS[diaSemana(iso)].slice(0, 3)}</small>{+iso.slice(8)}</button>))}</div>

            {f && <p className="nota"><I n="ojo" />{nombreDia(elDia, hoy)} es {f}. Muchas parroquias cambian el horario: confírmalo antes de ir.</p>}
            {mejor && <Mejor {...mejor} tipo={tipo} hoy={hoy} abrir={() => setAbierta(mejor.g)} />}
            {lista.length > 0 && !mejor && <p className="nota"><I n="ojo" />No consta ninguna hora de {TIPOS[tipo][1]} {elDia === hoy ? 'en los próximos días' : 'ese día'} en las iglesias de esta zona. Abre una para llamar o mirar su web.</p>}

            <div className="titulo"><h2>Iglesias</h2><div className="orden" role="group" aria-label="Ordenar">{[['cerca', 'Más cerca'], ['hora', 'Antes']].map(([k, t]) => <button key={k} aria-pressed={orden === k} onClick={() => { setOrden(k); guarda('orden', k); }}>{t}</button>)}</div></div>
            {lejos && <p className="gris">No hay ninguna a menos de {distancia(lista[0].m)}.</p>}
            {!lista.length && <p className="gris">No consta ninguna iglesia católica a menos de 50 km de aquí.</p>}
            <ul className="lista">{vistas.map(({ g, d, sig }) => <Fila key={g.id} {...{ g, d, sig, tipo, ahora, hoy, elDia }} abrir={() => setAbierta(g)} fav={!!favs[g.id]} />)}</ul>
            <p className="pie">{cotejo === 'en marcha' ? 'Comparando con otras fuentes…' : cotejo === 'sin mapa' ? 'Hoy solo ha respondido Ember; no se ha podido comparar.' : cotejo === 'sin ember' ? 'Ember no ha respondido: faltan la mayoría de los horarios.' : 'Se han comparado todas las fuentes disponibles.'}<br />Horarios de <a href="https://ember.dpgu.me/app/" target="_blank" rel="noreferrer">Ember</a> · Mapa de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></p>
          </>}
        </>}

        {pest === 'mapa' && (lista ? <Mapa sitio={sitio} filas={filas} abrir={setAbierta} oscuro={tema === 'noche' || (tema === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)} /> : <Vacio n="mapa" t="Aquí verás el mapa" p="Busca primero cerca de ti o escribe un lugar." b="Buscar cerca de mí" al={localizar} />)}

        {pest === 'guardadas' && <Guardadas favs={favs} dato={dato} abrir={setAbierta} sitio={sitio} ir={() => setPest('cerca')} />}
      </main>

      <nav aria-label="Secciones">{[['cerca', 'Cerca'], ['mapa', 'Mapa'], ['guardar', 'Guardadas']].map(([k, t]) => { const v = k === 'guardar' ? 'guardadas' : k; return <button key={k} aria-current={pest === v ? 'page' : undefined} onClick={() => { setPest(v); scrollTo(0, 0); }}><I n={k} lleno={false} />{t}</button>; })}</nav>

      {abierta && <Ficha g={lista?.find((x) => x.id === abierta.id) || abierta} dato={dato} mio={mias[abierta.id]} apuntar={apuntar} fav={!!favs[abierta.id]} favorita={favorita} cerrar={() => setAbierta(null)} />}
      {hoja === 'buscar' && <Buscar sitio={sitio} cerrar={() => setHoja(null)} localizar={localizar} elegir={(s) => { setHoja(null); buscar(s); }} iglesia={(g) => { setHoja(null); setAbierta(g); }} />}
      {hoja === 'ajustes' && <Ajustes {...{ tema, setTema }} cerrar={() => setHoja(null)} />}
    </>
  );
}

const Esperando = ({ texto, lleno }) => <div className={'esperando' + (lleno ? ' breve' : '')} role="status"><div className="onda"><Marca /></div><p>{texto}</p></div>;
const Vacio = ({ n, t, p, b, al }) => <section className="vacio"><I n={n} /><h1>{t}</h1><p>{p}</p><button className="grande" onClick={al}>{b}</button></section>;

function Aviso({ error, reintentar, escribir, hay }) {
  const [t, p] = {
    permiso: ['No tengo permiso para ver dónde estás', 'En el iPhone: Ajustes → Privacidad y seguridad → Localización → Sitios web de Safari → «Al usar la app». Luego vuelve y toca Reintentar. También puedes escribir el lugar.'],
    gps: ['No consigo localizarte', 'Suele pasar dentro de edificios. Prueba otra vez o escribe el lugar.'],
    'sin gps': ['Este dispositivo no da la ubicación', 'Escribe el pueblo o la ciudad y busco allí.'],
    red: ['No tienes conexión', 'Los horarios se buscan en internet.' + (hay ? ' Abajo tienes la última búsqueda.' : '')],
    fuentes: ['Los servidores de horarios no responden', 'No es cosa tuya. Prueba otra vez en un momento.'],
  }[error];
  return <section className="aviso" role="alert"><b>{t}</b><p>{p}</p><div><button onClick={reintentar}>Reintentar</button><button className="plano" onClick={escribir}>Escribir un lugar</button></div></section>;
}

function falta(m) {
  if (m < 1) return 'ahora mismo';
  if (m < 60) return `en ${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return `en ${h} h${r ? ` ${r} min` : ''}`;
}
function Mejor({ g, d, x, iso, falta: m, hoy, tipo, abrir }) {
  return (
    <button className="mejor" onClick={abrir}>
      <span className="et">{tipo === 'mass' ? 'Próxima misa' : tipo === 'confession' ? 'Próximas confesiones' : 'Próxima adoración'} · {iso === hoy ? falta(m) : nombreDia(iso, hoy).toLowerCase()}</span>
      <strong>{x.h}</strong>
      <span className="ig">{g.nombre}</span>
      <span className="lug">{[g.pueblo, distancia(g.m), detalles(x, g.pais)].filter(Boolean).join(' · ')}</span>
      <Fiable d={d} />
    </button>
  );
}
function Fiable({ d }) {
  const e = d.duda === 'fiesta' ? 'fiesta' : d.duda || d.estado;
  const t = { reciente: `Revisado en ${d.revisado ? enMes(d.revisado) : ''}`, coinciden: `Coinciden ${d.fuente === 'mia' ? 'tu nota y otra fuente' : '2 fuentes'}`, difieren: 'Las fuentes no coinciden', antiguo: `Dato antiguo, de ${d.revisado ? enMes(d.revisado) : ''}`, sinfecha: 'Sin fecha de revisión', fiesta: 'Es fiesta: puede cambiar', temporada: 'Confírmalo: horario de temporada incompleto', regla: 'Hay más horas: mira el detalle' }[d.fuente === 'mia' && e === 'reciente' ? 'mia' : e] || 'Apuntado por ti';
  const ok = ['reciente', 'coinciden'].includes(e);
  return <span className={'fiable ' + (ok ? 'ok' : 'duda')}><I n={ok ? 'bien' : 'ojo'} />{t}</span>;
}

function Fila({ g, d, sig, tipo, ahora, hoy, elDia, abrir, fav }) {
  const paso = (x) => elDia === hoy && minutos(tipo === 'mass' ? x.h : x.fin || x.h) < ahora.min;
  return (
    <li><button onClick={abrir}>
      <span className="cab"><b>{g.nombre}</b><span>{distancia(g.m)}</span></span>
      <span className="lug">{fav && <I n="guardar" lleno />}{[g.pueblo, g.calle].filter(Boolean).join(' · ') || 'Dirección sin publicar'}</span>
      {d.horas?.length ? <span className="horas">{d.horas.map((x, i) => <span key={i} className={paso(x) ? 'ya' : x === sig ? 'sig' : ''}>{x.h}{tipo !== 'mass' && x.fin ? '–' + x.fin : ''}</span>)}</span>
        : <span className="nada">{d.horas ? (d.duda === 'regla' ? 'Mira el detalle' : `No consta ${TIPOS[tipo][1]} ${elDia === hoy ? 'hoy' : 'ese día'}`) : g.ember?.texts?.some((t) => /mass/.test(t.kind)) && tipo === 'mass' ? 'Mira el horario en el detalle' : 'Horario sin publicar'}</span>}
      {d.horas?.length > 0 && !['reciente', 'coinciden'].includes(d.duda || d.estado) && d.fuente !== 'mia' && <Fiable d={d} />}
    </button></li>
  );
}

function Guardadas({ favs, dato, abrir, sitio, ir }) {
  const l = Object.values(favs).map((g) => ({ ...g, m: sitio ? metros(sitio.lat, sitio.lon, g.lat, g.lon) : null }));
  if (!l.length) return <Vacio n="guardar" t="Tus iglesias" p="Abre una iglesia y toca Guardar. La tendrás aquí, también sin conexión." b="Ver las cercanas" al={ir} />;
  return <><h1 className="gr">Tus iglesias</h1><ul className="lista">{l.map((g) => {
    const a = ahoraEn(g.tz);
    let r = null;
    for (let n = 0; n < 8 && !r; n++) { const iso = sumar(a.dia, n), x = (dato(g, iso, 'mass').horas || []).find((h) => n || minutos(h.h) >= a.min); if (x) r = { iso, x }; }
    return <li key={g.id}><button onClick={() => abrir(g)}><span className="cab"><b>{g.nombre}</b>{g.m != null && <span>{distancia(g.m)}</span>}</span><span className="lug">{g.pueblo}</span>{r ? <span className="horas"><span className="sig">{nombreDia(r.iso, a.dia)} {r.x.h}</span></span> : <span className="nada">Horario sin publicar</span>}</button></li>;
  })}</ul></>;
}

function Hoja({ titulo, cerrar, children, clase = '' }) {
  const r = useRef(null), y = useRef(null), fin = useRef(cerrar);
  fin.current = cerrar;
  useEffect(() => {
    const d = r.current;
    d.showModal();
    document.body.classList.add('quieto');
    return () => { d.close(); document.body.classList.remove('quieto'); };
  }, []);
  return (
    <dialog ref={r} className={'hoja ' + clase} aria-label={titulo} onCancel={(e) => { e.preventDefault(); fin.current(); }} onClick={(e) => e.target === r.current && fin.current()}>
      <div className="dentro">
        <div className="asa" onTouchStart={(e) => { y.current = e.touches[0].clientY; }} onTouchEnd={(e) => { if (e.changedTouches[0].clientY - y.current > 50) fin.current(); }}><h2>{titulo}</h2><button className="redondo" aria-label="Cerrar" onClick={cerrar}><I n="cerrar" /></button></div>
        {children}
      </div>
    </dialog>
  );
}

function Buscar({ sitio, cerrar, localizar, elegir: el, iglesia }) {
  const [q, setQ] = useState(''), [r, setR] = useState(null), [va, setVa] = useState(false);
  const rec = lee('recientes', []);
  const ir = (s) => { guarda('recientes', [s, ...rec.filter((x) => x.nombre !== s.nombre)].slice(0, 5)); el(s); };
  const busca = async (e) => {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setVa(true);
    const [l, i] = await Promise.allSettled([lugares(q.trim()), porNombre(q.trim(), sitio?.lat, sitio?.lon)]);
    setR({ l: l.value || [], i: i.value || [], mal: l.status === 'rejected' && i.status === 'rejected' }); setVa(false);
  };
  return (
    <Hoja titulo="Buscar" cerrar={cerrar}>
      <form onSubmit={busca} className="fb"><input id="q" type="search" enterKeyHint="search" autoFocus autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Roma, Cuenca, calle Alcalá…" aria-label="Pueblo, ciudad, calle o iglesia" /><button className="grande" disabled={va}>{va ? 'Buscando…' : 'Buscar'}</button></form>
      <ul className="op">
        {!r && <li><button onClick={localizar}><I n="aqui" lleno /><span><b>Mi ubicación</b></span></button></li>}
        {!r && rec.map((s) => <li key={s.nombre + s.lat}><button onClick={() => ir(s)}><I n="cerca" /><span><b>{s.nombre}</b><small>{s.detalle}</small></span></button></li>)}
        {r?.l.length > 0 && <li className="sep">Lugares</li>}
        {r?.l.map((s) => <li key={s.lat + '' + s.lon}><button onClick={() => ir(s)}><I n="cerca" /><span><b>{s.nombre}</b><small>{s.detalle}</small></span></button></li>)}
        {r?.i.length > 0 && <li className="sep">Iglesias</li>}
        {r?.i.map((g) => <li key={g.id}><button onClick={() => iglesia(g)}><Marca /><span><b>{g.nombre}</b><small>{[g.pueblo, g.region].filter(Boolean).join(', ')}</small></span></button></li>)}
        {r && !r.l.length && !r.i.length && <li className="gris">{r.mal ? 'No he podido buscar. Comprueba la conexión e inténtalo otra vez.' : 'No encuentro ese lugar. Prueba con el nombre completo o añade el país.'}</li>}
      </ul>
    </Hoja>
  );
}

const TXT = { mass_times: 'Misas', seasonal_mass_times: 'Misas de temporada', confession: 'Confesiones', adoration: 'Adoración', info: 'Más información' };
function Ficha({ g, dato, mio, apuntar, fav, favorita, cerrar }) {
  const [edita, setEdita] = useState(false), [copiado, setCopiado] = useState(false);
  const hoy = ahoraEn(g.tz).dia;
  const sem = Array.from({ length: 7 }, (_, n) => sumar(hoy, n)).map((iso) => ({ iso, m: dato(g, iso, 'mass') }));
  const alguna = sem.find((x) => x.m.horas);
  const dif = sem.filter((x) => x.m.otras?.length);
  const lugar = [g.calle, g.pueblo, g.region].filter(Boolean).join(', ');
  const q = encodeURIComponent(`horario de misas ${g.nombre} ${g.pueblo}`);
  const pregunta = encodeURIComponent(`Busca en internet el horario de misas actual de «${g.nombre}»${lugar ? `, ${lugar}` : ''}. Compara la web de la parroquia, la de la diócesis y los directorios. Dime cuál es la fuente más fiable y su fecha, con enlaces. Si no lo encuentras, dilo: no inventes ninguna hora.`);
  const compartir = async () => {
    const t = `${g.nombre}\n${lugar}\n${sem.filter((x) => x.m.horas?.length).map((x) => `${DIAS[diaSemana(x.iso)]} ${+x.iso.slice(8)}: ${x.m.horas.map((h) => h.h).join(', ')}`).join('\n')}${g.ember ? `\nHorarios de Ember: ${g.ember.url}` : ''}`;
    try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); setCopiado(true); } } catch { /* la persona lo ha cancelado */ }
  };
  return (
    <Hoja titulo={g.nombre} cerrar={cerrar} clase="ficha">
      <p className="dir">{lugar || 'Dirección sin publicar'}{g.m ? ` · ${distancia(g.m)}` : ''}</p>
      {g.cerrada === 'temporarily_closed' && <p className="nota"><I n="ojo" />Consta como cerrada temporalmente.</p>}
      <div className="acc">
        <a href={`https://www.google.com/maps/dir/?api=1&destination=${g.lat},${g.lon}`} target="_blank" rel="noreferrer"><I n="ir" />Cómo llegar</a>
        {g.tel ? <a href={'tel:' + g.tel.replace(/[^\d+]/g, '')}><I n="tel" />Llamar</a> : <a href={`https://www.google.com/search?q=${encodeURIComponent(`teléfono ${g.nombre} ${g.pueblo}`)}`} target="_blank" rel="noreferrer"><I n="tel" />Buscar teléfono</a>}
        <button aria-pressed={fav} onClick={() => favorita(g)}><I n="guardar" lleno={fav} />{fav ? 'Guardada' : 'Guardar'}</button>
        <button onClick={compartir}><I n="compartir" />{copiado ? 'Copiado' : 'Compartir'}</button>
      </div>

      <h3>Misas de esta semana</h3>
      {alguna ? <><dl className="semana">{sem.map(({ iso, m }) => <div key={iso}><dt>{nombreDia(iso, hoy)}<small>{+iso.slice(8)} {MES[+iso.slice(5, 7) - 1].slice(0, 3)}</small></dt><dd>{m.horas?.length ? m.horas.map((x, i) => <span key={i}><b>{x.h}</b>{detalles(x, g.pais) && <small>{detalles(x, g.pais)}</small>}</span>) : <i>no consta</i>}{fiesta(iso) && diaSemana(iso) !== 0 && <small className="f">Fiesta: {fiesta(iso)}. Confírmalo.</small>}</dd></div>)}</dl>
        <Fiable d={{ ...alguna.m, duda: null, estado: dif.length ? 'difieren' : alguna.m.estado }} /></>
        : <p className="gris">Ninguna fuente publica el horario de esta iglesia en un formato claro.{g.tel ? ' Lo más seguro es llamar.' : ''}</p>}

      {dif.length > 0 && <div className="comp"><b>Las fuentes no dicen lo mismo</b><p>Te enseño la más fiable: {FUENTE[dif[0].m.fuente]}{dif[0].m.revisado ? `, de ${enMes(dif[0].m.revisado)}` : ''}.</p><ul>{dif.flatMap((x) => x.m.otras.map((o) => <li key={x.iso + o.fuente}>{DIAS[diaSemana(x.iso)]}, según {FUENTE[o.fuente]}{o.revisado ? ` (${enMes(o.revisado)})` : ' (sin fecha)'}: {o.horas.map((h) => h.h).join(', ') || 'no hay'}</li>))}</ul></div>}

      {g.ember?.texts.length > 0 && <><h3>Tal como está publicado</h3>{g.ember.texts.map((t, i) => <details key={i} open={/mass/.test(t.kind)}><summary>{TXT[t.kind] || 'Información'}</summary><p>{t.rawText}</p></details>)}</>}
      {g.osm?.crudo && !g.osm.sem && <details open><summary>Según OpenStreetMap</summary><p>{g.osm.crudo}</p></details>}

      <h3>Asegúrate</h3>
      <ul className="op">
        {g.web && <li><a href={g.web} target="_blank" rel="noreferrer"><I n="web" /><span><b>Web indicada para la parroquia</b><small>{g.web.replace(/^https?:\/\/(www\.)?|\/$/g, '')}</small></span></a></li>}
        {g.tel && <li><a href={'tel:' + g.tel.replace(/[^\d+]/g, '')}><I n="tel" /><span><b>{g.tel}</b><small>Preguntar a la parroquia</small></span></a></li>}
        <li><a href={`https://claude.ai/new?q=${pregunta}`} target="_blank" rel="noreferrer"><I n="lupa" /><span><b>Que lo investigue Claude</b><small>Compara la parroquia, la diócesis y los directorios</small></span></a></li>
        <li><a href={`https://www.google.com/search?q=${q}`} target="_blank" rel="noreferrer"><I n="lupa" /><span><b>Buscar en Google</b></span></a></li>
        <li><button onClick={() => setEdita(!edita)}><I n="editar" /><span><b>{mio ? 'Cambiar tu horario' : 'Apuntar el horario correcto'}</b><small>{mio ? `Lo apuntaste en ${enMes(mio.fecha)}` : 'Se guarda en este móvil y manda sobre los demás'}</small></span></button></li>
      </ul>
      {edita && <Editor mio={mio} guardar={(s) => { apuntar(g, s); setEdita(false); }} />}
      <p className="pie">{g.ember && <>Horarios de Ember · <a href={g.ember.url} target="_blank" rel="noreferrer">Ver o corregir esta iglesia en Ember</a><br /></>}{g.osm && <a href={g.osm.url} target="_blank" rel="noreferrer">Ficha en OpenStreetMap</a>}</p>
    </Hoja>
  );
}

function Editor({ mio, guardar }) {
  const [v, setV] = useState([1, 6, 0].map((d) => mio?.sem[d]?.join(', ') || '')), [mal, setMal] = useState('');
  const envia = (e) => {
    e.preventDefault();
    const h = v.map(leerHoras);
    if (h.some((x) => !x)) { setMal('Escribe las horas así: 9:00, 19:30'); return; }
    if (!h.some((x) => x.length)) { setMal('Pon al menos una hora.'); return; }
    guardar({ 1: h[0], 6: h[1], 0: h[2] });
  };
  return <form className="editor" onSubmit={envia}>{['Lunes a viernes', 'Sábados', 'Domingos y festivos'].map((t, i) => <label key={t} htmlFor={'h' + i}>{t}<input id={'h' + i} inputMode="text" autoComplete="off" value={v[i]} placeholder="9:00, 19:30" onChange={(e) => setV(v.map((x, j) => (j === i ? e.target.value : x)))} /></label>)}<small>Si dejas uno en blanco, para esos días uso las demás fuentes.</small>{mal && <p role="alert">{mal}</p>}<button className="grande">Guardar horario</button>{mio && <button type="button" className="plano" onClick={() => guardar(null)}>Borrar el mío</button>}</form>;
}

function Ajustes({ tema, setTema, cerrar }) {
  const [act, setAct] = useState('');
  const actualizar = async () => {
    setAct('Comprobando…');
    try {
      const r = await navigator.serviceWorker?.getRegistration();
      if (!r) { setAct('Ya tienes la última versión.'); return; }
      let nueva = false;
      r.addEventListener('updatefound', () => { nueva = true; });
      await r.update();
      if (nueva || r.installing || r.waiting) { setAct('Hay versión nueva. Abriéndola…'); setTimeout(() => location.reload(), 2500); } else setAct('Ya tienes la última versión.');
    } catch { setAct('No he podido comprobarlo. Mira la conexión.'); }
  };
  return (
    <Hoja titulo="Ajustes" cerrar={cerrar}>
      <h3>Aspecto</h3>
      <div className="temas" role="group" aria-label="Aspecto">{[['auto', 'Auto'], ['blanco', 'Blanco'], ['claro', 'Claro'], ['noche', 'Noche']].map(([k, t]) => <button key={k} aria-pressed={tema === k} onClick={() => setTema(k)}><i className={k} />{t}</button>)}</div>
      <h3>Cómo elige el horario</h3>
      <p className="txt">Para cada iglesia compara Ember, OpenStreetMap y lo que tú hayas apuntado. Lo tuyo manda siempre; después, lo revisado más recientemente. Si no coinciden, te lo dice y te enseña las dos versiones. Si nadie publica la hora, no la inventa.</p>
      <p className="txt">En España, si la parroquia publica horario de «domingos y festivos», lo aplica a las fiestas de precepto. Las fiestas locales no las conoce.</p>
      <h3>Versión {VERSION}</h3>
      <button className="grande suave" onClick={actualizar}>Buscar actualizaciones</button>{act && <p className="txt" role="status">{act}</p>}
      <p className="pie">Edición: Antonio Guillén Peche<br />Horarios de <a href="https://ember.dpgu.me/app/" target="_blank" rel="noreferrer">Ember</a> · © colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></p>
    </Hoja>
  );
}
