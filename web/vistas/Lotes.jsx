/* Appollo · «Lotes» (Preact): activos y cerrados como tarjetas tocables → #/lote/:id.
   resumenLote, textoEdad y chipEstado viven en src/ui/lote-comun.js (los usan también Inicio y el detalle). */
import { h } from 'preact';
import { Boton, Cabecera, Html, registrarVista } from '../ui/base.jsx';

const orden = (a, b) => String(b.fechaLlegada || '').localeCompare(String(a.fechaLlegada || ''));

function Tarjeta({ l, registros, vacunas, hoy }) {
  const activo = l.estado === 'activo';
  const r = resumenLote(l, registros, vacunas, activo ? hoy : (l.fechaCierre || hoy));
  return (
    <button type="button" class="lote-item lote-item-il" data-accion="ir" data-ruta={'#/lote/' + encodeURIComponent(l.id)}>
      <Html tag="span" html={Ilustracion(ilustracionDe('genetica', l.genetica), { tamano: 'mini' })} />
      <span class="lote-item-texto">
        <span class="lote-cab"><b class="lote-nombre">{l.nombre || 'Lote'}</b>{activo && r.estado ? <Html tag="span" html={chipEstado(r.estado)} /> : null}</span>
        <span class="lote-gen">{r.g ? r.g.nombre : l.genetica || 'Genética desconocida'}</span>
        <span class="lote-datos"><span><b class="num">{r.vivas === null ? '—' : formatoNumero(r.vivas)}</b> aves vivas</span><span>{textoEdad(r.edad)}</span></span>
      </span>
    </button>
  );
}

function Lotes({ lotes, registros, vacunas }) {
  const hoy = hoyLocal();
  const activos = lotes.filter(l => l.estado === 'activo').sort(orden), cerrados = lotes.filter(l => l.estado !== 'activo').sort(orden);
  const nuevo = <Boton texto="Nuevo lote" icono="mas" variante="primario" accion="nuevo-lote" clase="btn-ancho btn-grande" />;
  const t = l => <Tarjeta key={l.id} l={l} registros={registros} vacunas={vacunas} hoy={hoy} />;
  if (!lotes.length) {
    return (
      <section class="pantalla pantalla-vacia">
        <div class="vacia-ilustracion" aria-hidden="true"><Html html={Ilustracion(ilustracionDe('estado', 'sin-lotes'), { tamano: 'grande' })} /></div>
        <h1>Lotes</h1>
        <p class="pantalla-texto">Aún no tienes lotes. Un lote es un grupo de aves que llegó junto.</p>
        {nuevo}
      </section>
    );
  }
  return (
    <section class="pantalla">
      <Cabecera titulo="Lotes" sub={`${formatoNumero(activos.length)} ${activos.length === 1 ? 'activo' : 'activos'}`} />
      {nuevo}
      <h2 class="seccion-titulo">Activos <span class="num">({activos.length})</span></h2>
      <div class="lotes-lista lotes-activos">{activos.length ? activos.map(t) : <p class="pantalla-texto">No hay lotes activos.</p>}</div>
      {cerrados.length > 0 && <h2 class="seccion-titulo">Cerrados <span class="num">({cerrados.length})</span></h2>}
      {cerrados.length > 0 && <div class="lotes-lista lotes-cerrados">{cerrados.map(t)}</div>}
    </section>
  );
}

registrarVista('lotes', Lotes, async () => {
  const [lotes, registros, vacunas] = await Promise.all(['lotes', 'registros', 'vacunasPlan'].map(s => DB.listar(s)));
  return { lotes, registros, vacunas };
});
