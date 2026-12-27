# Busca Misa

PWA que busca las misas, confesiones y adoración más cercanas en cualquier parte del mundo.

- `src/horarios.js`: motor. Elige temporada, trata fiestas y compara las fuentes.
- `src/fuentes.js`: Ember (horarios), OpenStreetMap (iglesias y contraste) y Nominatim (lugares).
- `npm test`: pruebas del motor.
- `npm run build`: genera `docs/`, que es lo que se publica. Al cambiar algo, subir `VERSION` en `src/version.jsx`.

Horarios de [Ember](https://ember.dpgu.me/app/): citarlos es obligatorio. Mapa: © colaboradores de OpenStreetMap (ODbL). Edición: Antonio Guillén Peche.
