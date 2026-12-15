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
    window.addEventListener('resize', medir);
  }
  const a = actual;
  document.body.classList.toggle('con-avisito', !!a); // la casilla flotante de Hoy se sube mientras hay aviso
  render(a ? <Avisito key={a.n} texto={a.texto} deshacer={a.deshacer} onDeshacer={() => usarDeshacer(a)} /> : null, contenedor);
  medir();
}

/* Alto del aviso visible (puede ser de dos líneas) en --alto-avisito: la casilla flotante de Hoy sube lo justo. */
function medir() {
  const el = contenedor && contenedor.firstElementChild as HTMLElement | null;
  const alto = actual && el ? Math.ceil(el.getBoundingClientRect().height) : 0;
  document.documentElement.style.setProperty('--alto-avisito', alto + 'px');
}

/* Cierra el aviso sin deshacer nada (la hoja o el toast de la app toman su lugar). */
export function cerrarAvisito(): void { cerrar(); }

function cerrar() {
  clearTimeout(temporizador);
  actual = null;
  if (contenedor) pintar();
}

async function usarDeshacer(a: Estado) {
  if (actual !== a) return;
  cerrar();
  try {
    await a.deshacer?.();
    // Confirma el deshacer; si la propia devolución ya mostró otro aviso (p. ej. «No se pudo deshacer»), no lo pisa.
    if (actual === null) avisar('Se deshizo el cambio');   // sin Deshacer: no hay ciclo
  } catch (e) { avisar('No se pudo deshacer'); }
}

/* `ms` solo existe para las pruebas; por defecto son 5 s. */
export function avisar(texto: string, deshacer?: Deshacer, opciones?: { ms?: number }): void {
  clearTimeout(temporizador);
  // Solo un aviso con Deshacer a la vez: el toast de la app se oculta.
  if (typeof App !== 'undefined' && App.ocultarToast) App.ocultarToast();
  const ms = opciones && opciones.ms ? opciones.ms : DURACION_MS;
  actual = { texto, deshacer, ms, n: ++contador };
  pintar();
  temporizador = window.setTimeout(cerrar, ms);
}
