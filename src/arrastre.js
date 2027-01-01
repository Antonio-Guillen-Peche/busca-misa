// Con el teclado abierto, el iPhone mueve la ventana entera en vez de la lista y parece atascada.
// Como en las apps del sistema: al arrastrar, el buscador suelta el teclado y la lista se desplaza.
const esBuscador = e => e?.matches?.('input,textarea') &&
  (e.type === 'search' || e.enterKeyHint === 'search' || !!e.closest('[role=search]'));
let inicio = null;
addEventListener('touchstart', e => {
  const campo = document.activeElement, t = e.touches[0];
  inicio = e.touches.length === 1 && esBuscador(campo) ? { x: t.clientX, y: t.clientY, a: e.timeStamp, dentro: e.target === campo } : null;
}, { capture: true, passive: true });
addEventListener('touchmove', e => {
  if (!inicio) return;
  const t = e.touches[0], dx = Math.abs(t.clientX - inicio.x), dy = Math.abs(t.clientY - inicio.y);
  if (Math.max(dx, dy) < 9) return;
  // Dentro del campo, un gesto lento o de lado mueve el cursor.
  const cerrar = dy > dx && !(inicio.dentro && e.timeStamp - inicio.a > 350);
  inicio = null;
  if (cerrar && esBuscador(document.activeElement)) document.activeElement.blur();
}, { capture: true, passive: true });
