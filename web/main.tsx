/* Appollo · Puente entre la app actual (JS puro) y las pantallas nuevas en Preact.
   Uso desde una vista vieja:
     VISTAS.x = async () => '<div id="x-raiz"></div>';
     VISTAS.x.montar = raiz => AppolloUI.montar(raiz.querySelector('#x-raiz'), MiPantalla, props);
   El enrutador reemplaza el HTML de la vista al cambiar de pantalla; montar() desmonta antes lo que
   hubiera en ese contenedor para no dejar efectos colgados. */
import { h, render } from 'preact';
import type { ComponentType } from 'preact';

const montados = new Set<HTMLElement>();

export function montar(raiz: HTMLElement | null, Componente: ComponentType<any>, props?: Record<string, unknown>) {
  if (!raiz) return;
  for (const r of montados) if (!r.isConnected) { render(null, r); montados.delete(r); }
  render(h(Componente, props || {}), raiz);
  montados.add(raiz);
}

export function desmontar(raiz: HTMLElement | null) {
  if (!raiz) return;
  render(null, raiz);
  montados.delete(raiz);
}

/* Componente mínimo para comprobar el puente en las pruebas (no se usa en la app). */
export function Prueba({ texto }: { texto?: string }) {
  return <p class="ui-prueba">{texto || 'Preact listo'}</p>;
}

export const version = '1';

import { pdfDesdeTexto } from './pdf.js';
import { guardarArchivo, esNativo } from './nativo.js';
export { pdfDesdeTexto, guardarArchivo, esNativo };
/* Crea un PDF a partir del texto de un reporte y lo comparte o descarga. */
export async function pdfDeTexto({ titulo, texto, nombre }: { titulo: string; texto: string; nombre?: string }) {
  return guardarArchivo({ nombre: nombre || 'appollo.pdf', contenido: pdfDesdeTexto({ titulo, texto }), tipo: 'application/pdf', titulo });
}
export { h, render };
export { avisar, cerrarAvisito } from './ui/Avisito';

/* Pantallas ya migradas (se registran en VISTAS al cargar). */
import './vistas/Ajustes.jsx';
import './vistas/Fuentes.jsx';
import './vistas/Granja.tsx';
import './vistas/Hoy.tsx';
import './vistas/Lote.tsx';
import './vistas/Lotes.jsx';
import './vistas/Registrar.tsx';
export { android } from './android.js';
