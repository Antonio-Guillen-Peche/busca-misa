import { useCallback, useEffect, useRef, useState } from 'react';
import { Hoja } from './menus/Menus.tsx';
import { Ico, Rueda } from './comun.jsx';
export const VERSION = '1.5.2';
// La versión nueva se descarga en segundo plano y se instala cuando la persona lo acepta.
export function useVersion() {
  const [e, setE] = useState('buscando'), [ve, setVe] = useState(false), reg = useRef(null), aplica = useRef(false);
  const mira = (r) => { if (r.waiting && r.active) { setE('nueva'); return true; } return false; };
  const buscar = useCallback(async () => {
    const r = reg.current;
    if (!r) { setE('fallo'); return; }
    if (mira(r)) return;
    setE('buscando');
    try { await r.update(); if (!mira(r) && !r.installing) setE('lista'); } catch { setE('fallo'); }
  }, []);
  useEffect(() => {
    if (!navigator.serviceWorker || !import.meta.env.PROD) return;
    const con = () => { if (aplica.current) location.reload(); };
    navigator.serviceWorker.addEventListener('controllerchange', con);
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((r) => {
      reg.current = r;
      const inst = () => { const s = r.installing; s?.addEventListener('statechange', () => { if (s.state === 'installed') setTimeout(() => { if (mira(r)) setVe(true); else setE('lista'); }, 80); if (s.state === 'redundant') setE('fallo'); }); };
      r.addEventListener('updatefound', inst); inst();
      if (mira(r)) setVe(true); else if (!r.installing) setE('lista');
    }).catch(() => setE('fallo'));
    return () => navigator.serviceWorker.removeEventListener('controllerchange', con);
  }, []);
  const instalar = () => { const s = reg.current?.waiting; if (!s) return buscar(); aplica.current = true; setE('aplicando'); s.postMessage('INSTALAR'); setTimeout(() => { if (aplica.current) { aplica.current = false; setE('fallo'); } }, 10000); };
  const cerrar = () => { if (!aplica.current) setVe(false); };
  return {
    abrir: () => { setVe(true); buscar(); },
    ventana: ve && <Hoja titulo="Actualizaciones" cerrar={cerrar}><div className="version" role="status"><span className="redondel">{['buscando', 'aplicando'].includes(e) ? <Rueda /> : <Ico n={e === 'fallo' ? 'ojo' : 'visto'} />}</span><strong>{{ lista: 'Tienes la última versión', buscando: 'Buscando actualizaciones…', nueva: 'Hay una versión nueva', fallo: 'No se pudo comprobar', aplicando: 'Actualizando…' }[e]}</strong><p>{e === 'nueva' ? 'La app se volverá a abrir. Tus iglesias y horarios se conservan.' : e === 'fallo' ? 'Comprueba la conexión e inténtalo otra vez.' : `Busca Misa ${VERSION}`}</p></div>{e === 'nueva' ? <button className="em-principal" onClick={instalar}>Actualizar ahora</button> : e === 'fallo' ? <button className="em-principal" onClick={buscar}>Reintentar</button> : <button className="em-principal" disabled={e === 'aplicando'} onClick={cerrar}>Cerrar</button>}</Hoja>,
  };
}
