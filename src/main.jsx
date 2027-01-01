import '@fontsource-variable/manrope';
import 'leaflet/dist/leaflet.css';
import './estilos.css';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './borde-ios.js';
import './buscador.css';
import './buscador.js';
import './desplazamiento.js';
import { adaptarTeclado } from './Teclado.js';

history.scrollRestoration = 'manual';
adaptarTeclado();
// Safari amplía con dos dedos aunque la página pida que no. En el mapa, los dedos los atiende el propio mapa.
for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
document.addEventListener('dragstart', (e) => e.preventDefault());
document.addEventListener('touchstart', () => {}, { passive: true }); // Safari solo marca lo pulsado si alguien escucha

createRoot(document.getElementById('root')).render(<App />);
// La portada la retira index.html, igual que en las demás apps: espera a la letra y a la cabecera, y se ve al menos 800 ms.

