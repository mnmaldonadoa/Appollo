/* Appollo · Piezas comunes de las pantallas en Preact. Reproducen el mismo HTML y clases que los
   componentes de src/ui/componentes.js (Boton, icono), así el estilo y las pruebas no cambian. */
import { h } from 'preact';

export function Icono({ nombre, clase = '' }) {
  if (!nombre) return null;
  return (
    <svg class={'ic' + (clase ? ' ' + clase : '')} aria-hidden="true" focusable="false">
      <use href={'#i-' + nombre} />
    </svg>
  );
}

/* data-accion se conserva como nombre estable del botón (pruebas y retorno del foco al cerrar una hoja);
   el clic lo maneja onClick, no ACCIONES. */
export function Boton({ texto, icono, variante, accion, clase, onClick, datos, ...resto }) {
  const v = ['primario', 'secundario', 'peligro'].includes(variante) ? variante : 'secundario';
  const extra = {};
  if (datos) for (const k of Object.keys(datos)) extra['data-' + k] = datos[k];
  return (
    <button type="button" class={'btn btn-' + v + (clase ? ' ' + clase : '')} data-accion={accion} onClick={onClick} {...extra} {...resto}>
      <Icono nombre={icono} />
      <span class="btn-texto">{texto}</span>
    </button>
  );
}

/* Cabecera común (mismo HTML que cabeceraPantalla de src/ui/componentes.js). */
export function Cabecera({ titulo, sub = '', volver = '' }) {
  return (
    <header class="pantalla-cab">
      {volver ? <button type="button" class="pantalla-volver" aria-label="Volver" data-accion="volver" data-ruta={volver}><Icono nombre="atras" /></button> : null}
      <h1>{titulo}</h1>
      {sub ? <p class="pantalla-sub">{sub}</p> : null}
    </header>
  );
}

/* HTML ya armado por las funciones de JS puro (p. ej. cabeceraPantalla). display: contents: el envoltorio
   no cambia la maqueta. */
export function Html({ html, tag = 'div' }) {
  return h(tag, { class: 'html-crudo', style: { display: 'contents' }, dangerouslySetInnerHTML: { __html: html } });
}

/* Grupo de botones excluyentes (.segmento) con aria-pressed. */
export function Segmento({ opciones, valor, onCambio, accion, atributo, etiqueta, etiquetaId }) {
  return (
    <div class="segmento" role="group" aria-label={etiquetaId ? undefined : etiqueta} aria-labelledby={etiquetaId}>
      {opciones.map(([id, t]) => (
        <button type="button" class="segmento-btn" data-accion={accion} {...{ ['data-' + atributo]: id }}
          aria-pressed={String(id === valor)} onClick={() => onCambio(id)}>{t}</button>
      ))}
    </div>
  );
}

/* Mensaje bajo un formulario: oculto sin texto; error (rojo) u ok (verde). */
export function Mensaje({ id, m, rol = 'alert' }) {
  const texto = m && m.texto;
  return (
    <p id={id} role={rol} hidden={!texto} class={texto ? (m.ok ? 'aj-ok' : 'reg-error') : undefined}>{texto || ''}</p>
  );
}

/* Registra una pantalla Preact en el enrutador actual: la vista devuelve un contenedor vacío y montar()
   carga los datos y dibuja el componente dentro de .vista-raiz. */
export function registrarVista(nombre, Componente, cargar) {
  const VISTAS = window.VISTAS || (window.VISTAS = {});
  // Los datos se cargan en el paso de la vista (el enrutador muestra siluetas si tarda más de 250 ms
  // y conserva la pantalla anterior hasta tenerlos); montar solo dibuja.
  let pendientes = null;
  const vista = async params => { pendientes = cargar ? await cargar(params) : {}; return ''; };
  vista.montar = async (raiz, params) => {
    const datos = pendientes || (cargar ? await cargar(params) : {});
    pendientes = null;
    window.AppolloUI.montar(raiz, Componente, Object.assign({ params }, datos));
  };
  VISTAS[nombre] = vista;
}
