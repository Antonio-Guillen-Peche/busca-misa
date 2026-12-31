const T = {
  cerca: 'M12 21.500s7-6.200 7-11.700a7 7 0 0 0-14 0c0 5.500 7 11.700 7 11.700ZM14.500 9.800a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0',
  mapa: 'm9 4-6 2.500v13.500L9 17.500l6 2.500 6-2.500V4l-6 2.500L9 4Zm0 0v13.500m6-11V20',
  marca: 'M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z',
  rueda: 'M9 4l1-2h4l1 2 2 1 2-.7 2 2.800-.9 2 1 2 1.400.7v3l-2 .7-1 2 .3 2-3 1.700L15 20l-2 .8-.8 1.200H9l-1-2-2-1-1.600.1L2 16l1-2-1-2V9l2-.7 1-2-.2-2L7 3z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.300-4.300',
  aqui: 'M20.500 3.500 3.500 10.600l7.200 2.700 2.700 7.200 7.100-17Z',
  tel: 'M5 3.500h3.700l1.700 4.700-2.200 1.600a12.500 12.500 0 0 0 6 6l1.600-2.200 4.700 1.700V19a1.600 1.600 0 0 1-1.700 1.600C10.400 20.100 3.900 13.600 3.400 5.200A1.600 1.600 0 0 1 5 3.500Z',
  web: 'M20.500 12a8.500 8.500 0 1 1-17 0 8.500 8.500 0 0 1 17 0ZM3.500 12h17M12 3.500c4.500 5 4.500 12 0 17-4.500-5-4.500-12 0-17Z',
  visto: 'M4 13l5 5L20 6',
  ojo: 'M12 4 2.800 20h18.400L12 4Zm0 6v4.500m0 2.700v.1',
  der: 'M9 18l6-6-6-6', atras: 'M15 18l-6-6 6-6', flecha: 'M4 12h16m-7-7 7 7-7 7',
  compartir: 'M12 14.5V3.2M8.2 6.8 12 3l3.8 3.8M7.5 10.2H7A2.8 2.8 0 0 0 4.2 13v5A2.8 2.8 0 0 0 7 20.8h10a2.8 2.8 0 0 0 2.8-2.8v-5a2.8 2.8 0 0 0-2.8-2.8h-.5',
  nota: 'M13 4H4v16h16v-9M9 15l1-4L19 2l3 3-9 9z',
  calendario: 'M4.500 6.500a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-12ZM4.500 10h15M8.500 2.800v3.400m7-3.400v3.400M12 13v4.500m-2.250-2.250h4.500',
};
export const Ico = ({ n, lleno }) => <svg viewBox="0 0 24 24" className={'ico' + (lleno ? ' lleno' : '')} aria-hidden="true"><path d={T[n]} /></svg>;
export const Simbolo = () => (
  <svg viewBox="0 0 24 24" className="simbolo" aria-hidden="true"><path fill="currentColor" d="M12 23.500s8.500-7.300 8.500-13.900a8.500 8.500 0 0 0-17 0C3.500 16.200 12 23.500 12 23.500Z" /><circle cx="12" cy="6.100" r="2.100" fill="#e9ae3f" /><path className="caliz" d="M7.600 9.200h8.800c0 2.600-1.400 4.200-3.500 4.600v1.700h2v1.400H9.100v-1.400h2v-1.700c-2.100-.4-3.500-2-3.500-4.600Z" /></svg>
);
export const Rueda = () => <span className="gira" aria-hidden="true" />;
// Indicador de carga: dice qué está haciendo y reserva el sitio de la lista para que nada salte al llegar.
export const Cargando = ({ texto, filas = 4 }) => (
  <section className="cargando" role="status">
    <p><Rueda />{texto}</p>
    <div aria-hidden="true"><div className="hueso alto" />{Array.from({ length: filas }, (_, i) => <div key={i} className="hueso-fila"><i style={{ width: 68 - (i % 3) * 11 + '%' }} /><i style={{ width: 44 + (i % 2) * 12 + '%' }} /><i className="corto" /></div>)}</div>
  </section>
);
