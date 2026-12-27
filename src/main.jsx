import '@fontsource-variable/manrope';
import 'leaflet/dist/leaflet.css';
import './estilos.css';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './borde-ios.js';
import { adaptarTeclado } from './Teclado.js';

history.scrollRestoration = 'manual';
adaptarTeclado();
// Safari amplía con dos dedos aunque la página pida que no. En el mapa, los dedos los atiende el propio mapa.
for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
document.addEventListener('dragstart', (e) => e.preventDefault());
document.addEventListener('touchstart', () => {}, { passive: true }); // Safari solo marca lo pulsado si alguien escucha

createRoot(document.getElementById('root')).render(<App />);
// La portada se retira cuando la letra ya está lista: así ningún texto cambia de ancho a la vista.
Promise.race([document.fonts.load('800 20px "Manrope Variable"').catch(() => {}), new Promise((r) => setTimeout(r, 900))]).then(() => requestAnimationFrame(() => {
  const m = document.getElementById('marca-inicial');
  m.classList.add('salida');
  setTimeout(() => m.remove(), 320);
}));
