/* Appollo · Vista "Más": botones grandes con ilustración (Inventario, Reportes, Planificar, Ajustes).
   Una palabra y un color por destino: se reconocen sin leer. */
var VISTAS = window.VISTAS || (window.VISTAS = {});
VISTAS.mas = async function () {
  const destinos = [
    ['Inventario', 'reg-alimento', '#/inventario', 'menta'],
    ['Reportes', 'man-registros', '#/reportes', 'cielo'],
    ['Planificar', 'reg-huevos', '#/plan/genetica', 'durazno'],
    ['Ajustes', null, '#/ajustes', 'lila'],
  ];
  return `<section class="pantalla con-escena">${CabeceraEscena({ titulo: 'Más', sub: 'Inventario, reportes, planificar y ajustes' })}
  <div class="mas-lista mas-rejilla">${destinos.map(([t, il, r, c]) =>
    `<button type="button" class="btn btn-secundario mas-btn mas-${c}" data-accion="ir" data-ruta="${r}">${il ? Ilustracion(il, { tamano: 'mini' }) : `<span class="mas-ic">${icono('ajustes')}</span>`}<span class="btn-texto">${t}</span></button>`).join('')}</div>
</section>`;
};
