import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Rueda } from './comun.jsx';
export default function Mapa({ sitio, filas, abrir }) {
  const caja = useRef(null), capa = useRef(null), ab = useRef(abrir), [va, setVa] = useState(true);
  ab.current = abrir;
  useEffect(() => {
    const k = L.map(caja.current, { zoomControl: false }).setView([sitio.lat, sitio.lon], 13);
    const t = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · Horarios: <a href="https://ember.dpgu.me/app/">Ember</a>' }).addTo(k);
    t.on('loading', () => setVa(true)).on('load', () => setVa(false));
    k.attributionControl.setPrefix(false);
    capa.current = L.layerGroup().addTo(k);
    const cerca = filas.slice(0, 8).map((f) => [f.g.lat, f.g.lon]);
    if (cerca.length) k.fitBounds([[sitio.lat, sitio.lon], ...cerca], { paddingTopLeft: [44, 100], paddingBottomRight: [44, 140], maxZoom: 15, animate: false });
    const o = new ResizeObserver(() => k.invalidateSize());
    o.observe(caja.current);
    return () => { o.disconnect(); k.remove(); };
  }, [sitio.lat, sitio.lon]);
  useEffect(() => {
    capa.current.clearLayers();
    L.marker([sitio.lat, sitio.lon], { icon: L.divIcon({ className: 'yo', iconSize: [20, 20] }), interactive: false, keyboard: false }).addTo(capa.current);
    for (const { g, sig } of filas) {
      const e = document.createElement('span');
      e.textContent = sig?.h || '';
      L.marker([g.lat, g.lon], { icon: L.divIcon({ className: 'chincheta' + (sig ? '' : ' sin'), html: e, iconSize: sig ? [58, 32] : [24, 24] }), title: g.nombre, alt: g.nombre, zIndexOffset: sig ? 500 : 0 }).on('click', () => ab.current(g)).addTo(capa.current);
    }
  }, [filas, sitio]);
  return <div className="marco-mapa"><div className="plano-mapa" ref={caja} />{va && <span className="va" role="status" aria-label="Cargando el mapa"><Rueda /></span>}</div>;
}
