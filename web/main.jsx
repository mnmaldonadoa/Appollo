/* Appollo · Puente entre la app actual (JS puro) y las pantallas nuevas en Preact.
   Uso desde una vista vieja:
     VISTAS.x = async () => '<div id="x-raiz"></div>';
     VISTAS.x.montar = raiz => AppolloUI.montar(raiz.querySelector('#x-raiz'), MiPantalla, props);
   El enrutador reemplaza el HTML de la vista al cambiar de pantalla; montar() desmonta antes lo que
   hubiera en ese contenedor para no dejar efectos colgados. */
import { h, render } from 'preact';

const montados = new Set();

export function montar(raiz, Componente, props) {
  if (!raiz) return;
  for (const r of montados) if (!r.isConnected) { render(null, r); montados.delete(r); }
  render(h(Componente, props || {}), raiz);
  montados.add(raiz);
}

export function desmontar(raiz) {
  if (!raiz) return;
  render(null, raiz);
  montados.delete(raiz);
}

/* Componente mínimo para comprobar el puente en las pruebas (no se usa en la app). */
export function Prueba({ texto }) {
  return <p class="ui-prueba">{texto || 'Preact listo'}</p>;
}

export const version = '1';
export { h, render };

/* Pantallas ya migradas (se registran en VISTAS al cargar). */
import './vistas/Ajustes.jsx';
import './vistas/Fuentes.jsx';
