/* Appollo · «Más» (Preact): botones grandes con ilustración (Inventario, Reportes, Planificar, Ajustes) y
   Fuentes y referencias. Una palabra y un color por destino: se reconocen sin leer. */
import { h } from 'preact';
import { Html, Icono, registrarVista } from '../ui/base.jsx';

const DESTINOS = [
  ['Inventario', 'reg-alimento', '#/inventario', 'menta'],
  ['Reportes', 'man-registros', '#/reportes', 'cielo'],
  ['Planificar', 'reg-huevos', '#/plan/genetica', 'durazno'],
  ['Ajustes', null, '#/ajustes', 'lila']
];

function Mas() {
  return (
    <section class="pantalla con-escena">
      <Html html={CabeceraEscena({ titulo: 'Más', sub: 'Inventario, reportes, planificar, ajustes y fuentes' })} />
      <div class="mas-lista mas-rejilla">
        {DESTINOS.map(([t, il, r, c]) => (
          <button type="button" key={r} class={`btn btn-secundario mas-btn mas-${c}`} data-accion="ir" data-ruta={r}>
            {il ? <Html tag="span" html={Ilustracion(il, { tamano: 'mini' })} /> : <span class="mas-ic"><Icono nombre="ajustes" /></span>}
            <span class="btn-texto">{t}</span>
          </button>
        ))}
        <button type="button" class="btn btn-secundario mas-btn mas-fuentes" data-accion="ir" data-ruta="#/fuentes">
          <span class="mas-ic"><Icono nombre="libro" /></span><span class="btn-texto">Fuentes y referencias</span>
        </button>
      </div>
    </section>
  );
}

registrarVista('mas', Mas);
