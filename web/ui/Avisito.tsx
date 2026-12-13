/* Appollo · Aviso con Deshacer. Un único <div role="status" class="avisito"> fijo encima de la barra.
   Dura 5 s; un aviso nuevo reemplaza al anterior (el anterior queda hecho); al cambiar de ruta se cierra
   sin llamar a deshacer. Un contenedor propio en document.body, montado una sola vez. */
import { h, render } from 'preact';

export const DURACION_MS = 5000;

type Deshacer = () => Promise<void> | void;
interface Estado { texto: string; deshacer?: Deshacer; ms: number; n: number }

let contenedor: HTMLElement | null = null;
let actual: Estado | null = null;
let temporizador = 0;
let contador = 0;

function Avisito({ texto, deshacer, onDeshacer }: { texto: string; deshacer?: Deshacer; onDeshacer: () => void }) {
  return (
    <div class="avisito" role="status">
      <span class="avisito-texto">{texto}</span>
      {deshacer ? (
        <button type="button" class="avisito-btn" onClick={onDeshacer}>
          <svg class="ic" aria-hidden="true" focusable="false"><use href="#i-deshacer" /></svg>Deshacer
        </button>
      ) : null}
    </div>
  );
}

function pintar() {
  if (!contenedor) {
    contenedor = document.createElement('div');
    contenedor.className = 'avisito-raiz';
    document.body.appendChild(contenedor);
    window.addEventListener('hashchange', () => cerrar());
  }
  const a = actual;
  render(a ? <Avisito key={a.n} texto={a.texto} deshacer={a.deshacer} onDeshacer={() => usarDeshacer(a)} /> : null, contenedor);
}

function cerrar() {
  clearTimeout(temporizador);
  actual = null;
  if (contenedor) pintar();
}

async function usarDeshacer(a: Estado) {
  if (actual !== a) return;
  cerrar();
  try { await a.deshacer?.(); } catch (e) { avisar('No se pudo deshacer'); }
}

/* `ms` solo existe para las pruebas; por defecto son 5 s. */
export function avisar(texto: string, deshacer?: Deshacer, opciones?: { ms?: number }): void {
  clearTimeout(temporizador);
  const ms = opciones && opciones.ms ? opciones.ms : DURACION_MS;
  actual = { texto, deshacer, ms, n: ++contador };
  pintar();
  temporizador = window.setTimeout(cerrar, ms);
}
