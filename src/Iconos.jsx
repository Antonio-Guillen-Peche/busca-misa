const T = {
  cerca: <><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  mapa: <path d="m9 4-6 2.5v13L9 17l6 3 6-2.5v-13L15 7 9 4Zm0 0v13m6-10v13" />,
  guardar: <path d="M6 4h12v16l-6-4.5L6 20V4Z" />,
  lupa: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  aqui: <path d="M20.5 3.5 3.5 10.6l7.2 2.7 2.7 7.2 7.1-17Z" />,
  ajustes: <><path d="M4 7h9m5 0h2M4 17h2m5 0h9" /><circle cx="15.5" cy="7" r="2.5" /><circle cx="8.500" cy="17" r="2.500" /></>,
  tel: <path d="M5 4h4l1.500 5-2.300 1.500a12 12 0 0 0 5.300 5.300L15 13.500l5 1.500v4a1.500 1.500 0 0 1-1.600 1.500A16 16 0 0 1 3.500 5.600 1.500 1.500 0 0 1 5 4Z" />,
  ir: <path d="M12 3 21 12 12 21 3 12 12 3Zm-3 10.500V11h5.500m-2-2.500L15 11l-2.500 2.500" />,
  web: <><circle cx="12" cy="12" r="8.500" /><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17-5-5-5-12 0-17Z" /></>,
  cerrar: <path d="m6 6 12 12M18 6 6 18" />,
  bien: <path d="m5 12.500 4.500 4.500L19 7.500" />,
  ojo: <path d="M12 4 2.800 20h18.400L12 4Zm0 6v4.500m0 2.700v.1" />,
  sig: <path d="m9 5 7 7-7 7" />,
  compartir: <path d="M12 15V3.500m0 0L8 7.500m4-4 4 4M6 11H5v9.500h14V11h-1" />,
  editar: <path d="m4 20 1-4.500L16.500 4l3.500 3.500L8.500 19 4 20Z" />,
};
export default function I({ n, lleno }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="i" fill={lleno ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round">{T[n]}</svg>;
}
export const Marca = () => (
  <svg viewBox="0 0 24 24" className="simbolo" aria-hidden="true"><path fill="var(--c)" d="M12 23s8.500-7.300 8.500-13.700a8.500 8.500 0 0 0-17 0C3.500 15.700 12 23 12 23Z" /><circle cx="12" cy="6.300" r="2" fill="#f2c66d" /><path fill="#fff" d="M7.800 9.200h8.400c0 2.500-1.300 4-3.300 4.400v1.500h1.900v1.300H9.200v-1.300h1.900v-1.500c-2-.4-3.300-1.900-3.300-4.400Z" /></svg>
);
