/* Appollo · «Granja» (Preact): lista de filas con ícono, título y una línea de ayuda.
   Inventario, Reportes, Planificar, Fuentes y Ajustes. Sin ilustraciones: se llega, se toca y se va. */
import { h } from 'preact';
import { Cabecera, Icono, registrarVista } from '../ui/base.jsx';

const DESTINOS: Array<[string, string, string, string]> = [
  ['Inventario', 'saco', '#/inventario', 'Alimento y medicinas que te quedan'],
  ['Reportes', 'grafico', '#/reportes', 'Cómo van tus lotes, en números'],
  ['Planificar', 'calendario', '#/plan/genetica', 'Calcula el próximo lote antes de comprarlo'],
  ['Fuentes y referencias', 'libro', '#/fuentes', 'De dónde salen las cifras de la app'],
  ['Ajustes', 'ajustes', '#/ajustes', 'Tu granja, respaldo y apariencia']
];

function Granja() {
  const nombre = App.estado && App.estado.granja && App.estado.granja.nombre;
  return (
    <section class="pantalla granja-pantalla">
      <Cabecera titulo="Granja" sub={nombre || ""} />
      <ul class="granja-lista">
        {DESTINOS.map(([titulo, icono, ruta, ayuda]) => (
          <li key={ruta}>
            <button type="button" class="granja-fila" data-accion="ir" data-ruta={ruta}>
              <span class="granja-ic"><Icono nombre={icono} /></span>
              <span class="granja-textos">
                <span class="granja-titulo">{titulo}</span>
                <span class="granja-ayuda">{ayuda}</span>
              </span>
              <Icono nombre="sig" clase="granja-ir" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

registrarVista('granja', Granja);
