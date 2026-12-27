import { useEffect, useRef } from 'react';
import L from 'leaflet';
export default function Mapa({ sitio, filas, abrir, oscuro }) {
  const caja = useRef(null), m = useRef(null), capa = useRef(null), ab = useRef(abrir);
  ab.current = abrir;
  useEffect(() => {
    const k = L.map(caja.current, { zoomControl: false }).setView([sitio.lat, sitio.lon], 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap · Horarios de Ember' }).addTo(k);
    k.attributionControl.setPrefix(false);
    capa.current = L.layerGroup().addTo(k);
    m.current = k;
    const cerca = filas.slice(0, 8).map((f) => [f.g.lat, f.g.lon]);
    if (cerca.length) k.fitBounds([[sitio.lat, sitio.lon], ...cerca], { padding: [50, 50], maxZoom: 15 });
    return () => k.remove();
  }, [sitio.lat, sitio.lon]); // eslint-disable-line
  useEffect(() => {
    capa.current.clearLayers();
    L.marker([sitio.lat, sitio.lon], { icon: L.divIcon({ className: 'yo', iconSize: [20, 20] }), interactive: false }).addTo(capa.current);
    for (const { g, sig } of filas) {
      const e = document.createElement('span');
      e.textContent = sig?.h || '·';
      L.marker([g.lat, g.lon], { icon: L.divIcon({ className: 'chincheta' + (sig ? '' : ' sin'), html: e, iconSize: sig ? [56, 30] : [22, 22] }), title: g.nombre, alt: g.nombre, zIndexOffset: sig ? 500 : 0 }).on('click', () => ab.current(g)).addTo(capa.current);
    }
  }, [filas, sitio]);
  return <div className={'mapa' + (oscuro ? ' osc' : '')} ref={caja} />;
}
