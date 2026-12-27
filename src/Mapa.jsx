import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Rueda } from './comun.jsx';
const PIN = '<svg viewBox="0 0 32 42" aria-hidden="true"><path d="M16 40.500S30 28.400 30 16A14 14 0 0 0 2 16c0 12.400 14 24.500 14 24.500Z"/><circle cx="16" cy="16" r="5.200"/></svg>';
export default function Mapa({ sitio, filas, abrir }) {
  const caja = useRef(null), capa = useRef(null), mapa = useRef(null), ab = useRef(abrir), [va, setVa] = useState(true), [zoom, setZoom] = useState(13);
  ab.current = abrir;
  // Cada nombre busca hueco: debajo, a la derecha, a la izquierda o encima. Si no cabe, sale al acercar el mapa.
  const despeja = () => requestAnimationFrame(() => {
    if (!caja.current) return;
    const p = [...caja.current.querySelectorAll('.pin')].sort((a, b) => a.dataset.n - b.dataset.n).map((x) => {
      const c = x.querySelector('svg').getBoundingClientRect(), t = x.querySelector('span');
      return { x, q: { l: c.left + 3, r: c.right - 3, t: c.top + 2, b: c.bottom }, w: t.offsetWidth, h: t.offsetHeight };
    });
    const z = caja.current.parentNode.querySelector('.zoom').getBoundingClientRect();
    const ocupado = [{ l: z.left, r: z.right, t: z.top, b: z.bottom }, ...p.map((o) => ({ de: o, ...o.q }))];
    for (const o of p) {
      const { l, r, t, b } = o.q, m = (l + r) / 2, y = (t + b) / 2 - 4;
      const sitios = { abajo: [m - o.w / 2, b + 1], der: [r + 5, y - o.h / 2], izq: [l - 5 - o.w, y - o.h / 2], arriba: [m - o.w / 2, t - 3 - o.h] };
      const lado = Object.keys(sitios).find((k) => { const [x, z] = sitios[k]; return !ocupado.some((q) => q.de !== o && x < q.r + 3 && x + o.w + 3 > q.l && z < q.b + 1 && z + o.h + 1 > q.t); });
      o.x.dataset.lado = lado || 'no';
      if (lado) { const [x, z] = sitios[lado]; ocupado.push({ de: null, l: x, r: x + o.w, t: z, b: z + o.h }); }
    }
  });
  useEffect(() => {
    const k = L.map(caja.current, { zoomControl: false, minZoom: 3, maxZoom: 19 }).setView([sitio.lat, sitio.lon], 13);
    mapa.current = k;
    const t = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, minZoom: 3, attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · Horarios: <a href="https://ember.dpgu.me/app/">Ember</a>' }).addTo(k);
    t.on('loading', () => setVa(true)).on('load', () => setVa(false));
    k.attributionControl.setPrefix(false);
    capa.current = L.layerGroup().addTo(k);
    const cerca = filas.slice(0, 6).map((f) => [f.g.lat, f.g.lon]);
    if (cerca.length) k.fitBounds([[sitio.lat, sitio.lon], ...cerca], { paddingTopLeft: [56, 60], paddingBottomRight: [56, 170], maxZoom: 16, animate: false });
    setZoom(k.getZoom());
    k.on('zoomend moveend', despeja).on('zoomend', () => setZoom(k.getZoom()));
    const o = new ResizeObserver(() => { k.invalidateSize(); despeja(); });
    o.observe(caja.current);
    return () => { o.disconnect(); k.remove(); };
  }, [sitio.lat, sitio.lon]);
  useEffect(() => {
    capa.current.clearLayers();
    L.marker([sitio.lat, sitio.lon], { icon: L.divIcon({ className: 'yo', iconSize: [20, 20] }), interactive: false, keyboard: false }).addTo(capa.current);
    filas.forEach(({ g, sig }, n) => {
      const e = document.createElement('div'), s = document.createElement('span'), b = document.createElement('b');
      e.className = 'pin'; e.dataset.n = n; e.innerHTML = PIN;
      s.textContent = g.nombre;
      if (sig) { b.textContent = sig.h; s.append(b); }
      e.append(s);
      L.marker([g.lat, g.lon], { icon: L.divIcon({ className: 'sitio', html: e, iconSize: [32, 42], iconAnchor: [16, 41] }), title: g.nombre, alt: g.nombre + (sig ? ', ' + sig.h : ''), zIndexOffset: 500 - n }).on('click', () => ab.current(g)).addTo(capa.current);
    });
    despeja();
  }, [filas, sitio]);
  return <div className="marco-mapa"><div className="plano-mapa" ref={caja} />
    <div className="zoom" role="group" aria-label="Tamaño del mapa">
      <button onClick={() => mapa.current.zoomIn()} disabled={zoom >= 19} aria-label="Acercar el mapa"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>
      <button onClick={() => mapa.current.zoomOut()} disabled={zoom <= 3} aria-label="Alejar el mapa"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg></button>
    </div>{va && <span className="va" role="status" aria-label="Cargando el mapa"><Rueda /></span>}</div>;
}
