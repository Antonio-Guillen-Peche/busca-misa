// Al salir de la app, iOS la fotografía en claro y en oscuro para el selector.
// Ese cambio llega como si fuera del sistema: con «Auto», los botones pasaban a
// Noche y volvían, y al regresar se veía la transición. Aquí solo cuenta el tema
// que queda fijo con la app a la vista.
const ESPERA = 120

/** @param {(oscuro: boolean) => void} aplicar @returns {() => void} */
export function seguirTemaSistema(aplicar) {
  const consulta = matchMedia('(prefers-color-scheme: dark)')
  let aplicado = consulta.matches
  let espera = 0
  function revisar() {
    clearTimeout(espera)
    if (document.hidden) return
    espera = setTimeout(() => {
      if (document.hidden || consulta.matches === aplicado) return
      aplicado = consulta.matches
      sinTransiciones(() => aplicar(aplicado))
    }, ESPERA)
  }
  consulta.addEventListener('change', revisar)
  document.addEventListener('visibilitychange', revisar)
  return () => {
    clearTimeout(espera)
    consulta.removeEventListener('change', revisar)
    document.removeEventListener('visibilitychange', revisar)
  }
}

// Cambiar el fondo entero de una vez, sin que cada botón llegue por su cuenta.
/** @param {() => void} cambio */
function sinTransiciones(cambio) {
  const estilo = document.createElement('style')
  estilo.textContent = '*,*::before,*::after{transition:none!important}'
  document.head.append(estilo)
  cambio()
  // React puede pintar el cambio un instante después.
  setTimeout(() => estilo.remove(), 200)
}
