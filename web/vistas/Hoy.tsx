/* Appollo · «Hoy» (Preact): lo que toca hacer, por momento del día, con una tarea protagonista.
   Los datos y las reglas salen de tareasDeHoy (src/hoy.js); aquí solo se dibujan y se marcan.
   Casillas reales (input oculto + .hoy-caja); «Anotar» abre Registrar; marcar avisa con Deshacer. */
import { h } from 'preact';
import { useEffect } from 'preact/hooks';
import { Icono, Html, registrarVista } from '../ui/base.jsx';
import { avisar } from '../ui/Avisito';
import type { TareaHoy, HoyResultado } from '../tipos';

const ICONO_MOMENTO: Record<string, string> = { manana: 'manana', mediodia: 'sol', tarde: 'tarde' };
const TIPO_REGISTRAR: Record<string, string> = { huevos: 'huevos', muertes: 'mortalidad', alimento: 'alimento', peso: 'peso' };

const mayus = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* «Domingo 13 de diciembre» (es-EC, con la primera letra en mayúscula). */
function fechaLarga(d: Date) {
  const dia = mayus(d.toLocaleDateString('es-EC', { weekday: 'long' }));
  return dia + ' ' + d.toLocaleDateString('es-EC', { day: 'numeric', month: 'long' });
}

/* Primera labor de mañana (para «Listo por hoy»); null si no se puede calcular. */
function proximaDeManana(datos: any, ahora: Date): string | null {
  try {
    const sig = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1);
    const manana = hoyLocal(sig), hoy = hoyLocal(ahora);
    const activos = new Set(datos.lotes.filter((l: any) => l.estado === 'activo').map((l: any) => l.id));
    const t = (datos.planTareas || []).find((x: any) => activos.has(x.loteId) && x.estado === 'activa' && proximaFecha(x, hoy) === manana);
    return t ? t.titulo : null;
  } catch (e) { return null; }
}

async function refrescar() { try { await App.refrescar(); } catch (e) { /* la pantalla se vuelve a dibujar sola al navegar */ } }

/* Marca o desmarca una labor del plan; avisa con Deshacer y vuelve a dibujar Hoy. */
async function alternar(t: TareaHoy) {
  if (!t.tareaId) return;
  const quitar = t.hecha;
  let r: any;
  try { r = quitar ? await Plan.desmarcarHecha(t.tareaId, hoyLocal()) : await Plan.marcarHecha(t.tareaId); } catch (e) { r = { mensaje: 'No se pudo guardar' }; }
  if (typeof r !== 'function') { avisar((r && r.mensaje) || 'No se pudo guardar'); await refrescar(); return; }
  await refrescar();
  avisar(t.titulo + (quitar ? ' sin marcar' : ' hecha'), async () => { await r(); await refrescar(); });
}

function anotar(t?: TareaHoy) {
  if (t && t.loteId) App.fijarLote(t.loteId);
  Registrar.abrir(t && t.registro ? TIPO_REGISTRAR[t.registro] : undefined);
}

const ir = (ruta: string) => App.ir(ruta);

function Fila({ t }: { t: TareaHoy }) {
  const rojo = t.gravedad === 'rojo';
  const textos = (
    <span class="hoy-texto">
      <span class="hoy-titulo">{t.titulo}</span>
      {t.detalle ? <span class="hoy-detalle">{t.detalle}</span> : null}
    </span>
  );
  const conCasilla = (t.tipo === 'rutina' || t.tipo === 'plan') && !!t.tareaId;
  return (
    <li class={'hoy-fila' + (t.hecha ? ' hoy-hecha' : '') + (rojo ? ' hoy-rojo' : '')}>
      {conCasilla ? (
        <label class="hoy-tarea">
          <input type="checkbox" class="hoy-marca" checked={t.hecha} onChange={() => alternar(t)} />
          <span class="hoy-caja" aria-hidden="true"><Icono nombre="check" /></span>
          {textos}
        </label>
      ) : (
        <div class="hoy-tarea">
          {t.tipo === 'registro'
            ? <span class="hoy-caja hoy-caja-fija" aria-hidden="true"><Icono nombre="check" /></span>
            : <span class="hoy-caja hoy-caja-aviso" aria-hidden="true"><Icono nombre="aviso" /></span>}
          {textos}
          {t.hecha ? <span class="solo-lector">Hecha</span> : null}
        </div>
      )}
      {t.tipo === 'registro' && !t.hecha ? (
        <button type="button" class="hoy-pildora hoy-anotar" onClick={() => anotar(t)} aria-label={t.titulo + ': anotar'}>Anotar</button>
      ) : null}
      {t.tipo !== 'registro' && !t.hecha && t.accion ? (
        <button type="button" class="hoy-texto-btn" onClick={() => ir(t.accion!.ruta)}>{t.accion.etiqueta}</button>
      ) : null}
    </li>
  );
}

function Protagonista({ r, datos, ahora }: { r: HoyResultado; datos: any; ahora: Date }) {
  const p = r.protagonista;
  if (!p) {
    const sig = r.todoHecho ? proximaDeManana(datos, ahora) : null;
    return (
      <section class="hoy-protagonista hoy-listo" aria-label="Lo más importante ahora">
        <span class="hoy-listo-ic" aria-hidden="true"><Icono nombre="check" /></span>
        <h2 class="hoy-prota-titulo">{r.todoHecho ? 'Listo por hoy' : 'No hay tareas por ahora'}</h2>
        {sig ? <p class="hoy-prota-detalle">Mañana: {sig}</p> : null}
      </section>
    );
  }
  const rojo = p.gravedad === 'rojo';
  let principal: { texto: string; clic: () => void };
  if (p.tipo === 'registro') principal = { texto: 'Anotar', clic: () => anotar(p) };
  else if ((p.tipo === 'plan' || p.tipo === 'rutina') && p.tareaId) principal = { texto: 'Hecho', clic: () => alternar(p) };
  else principal = { texto: 'Ver qué hacer', clic: () => ir(p.accion ? p.accion.ruta : '#/lotes') };
  const extra = p.accion && principal.texto !== 'Ver qué hacer' ? p.accion : null;
  return (
    <section class={'hoy-protagonista' + (rojo ? ' hoy-prota-rojo' : '')} aria-label="Lo más importante ahora">
      <span class="hoy-prota-etiqueta">{rojo ? <Icono nombre="aviso" /> : null}{rojo ? 'Urgente' : 'Ahora'}</span>
      <h2 class="hoy-prota-titulo">{p.titulo}</h2>
      {p.detalle ? <p class="hoy-prota-detalle">{p.detalle}</p> : null}
      <div class="hoy-prota-botones">
        <button type="button" class="btn btn-primario hoy-prota-btn" onClick={principal.clic}><span class="btn-texto">{principal.texto}</span></button>
        {extra ? <button type="button" class="hoy-texto-btn" onClick={() => ir(extra.ruta)}>{extra.etiqueta}</button> : null}
      </div>
    </section>
  );
}

declare const Guia: any;

function Hoy({ datos }: { datos: any }) {
  const ahora = new Date();
  // Guía del primer uso (una sola vez): señala el botón Anotar y la tarea protagonista.
  useEffect(() => {
    if (typeof Guia === 'undefined' || Guia.vista()) return;
    const t = window.setTimeout(() => { if (/^#\/hoy/.test(location.hash) && !App.hojaAbierta()) Guia.iniciar(); }, 500);
    return () => clearTimeout(t);
  }, []);
  const nombre = (datos.granja && datos.granja.nombre) || '';
  const cab = (
    <header class="hoy-cabecera">
      <p class="hoy-fecha">{fechaLarga(ahora)}{nombre ? ' · ' + nombre : ''}</p>
      <h1>Hoy</h1>
    </header>
  );
  const activos = datos.lotes.filter((l: any) => l.estado === 'activo');
  if (!activos.length) {
    const m = momentoDelDia(ahora);
    return (
      <section class="pantalla hoy-pantalla hoy-vacia">
        {cab}
        <div class={'hoy-escena esc-' + m} aria-hidden="true"><Html html={Paisaje({ tipo: 'postura', momento: m })} /></div>
        <h2 class="hoy-prota-titulo">Todavía no tienes lotes</h2>
        <p class="pantalla-texto">Agrega el primero y aquí verás qué toca cada día.</p>
        <button type="button" class="btn btn-primario btn-ancho btn-grande" onClick={() => ir('#/nuevo-lote')}><Icono nombre="mas" /><span class="btn-texto">Agregar lote</span></button>
      </section>
    );
  }
  const r = tareasDeHoy(datos, ahora);
  return (
    <section class="pantalla hoy-pantalla">
      {cab}
      <Protagonista r={r} datos={datos} ahora={ahora} />
      {r.momentos.map(m => (
        <section class="hoy-momento" key={m.id}>
          <h2 class="hoy-momento-titulo"><Icono nombre={ICONO_MOMENTO[m.id] || 'sol'} /><span>{m.titulo}</span><span class="hoy-horas"> · {m.desde} a {m.hasta}</span></h2>
          <ul class="hoy-lista">{m.tareas.map(t => <Fila key={t.id} t={t} />)}</ul>
        </section>
      ))}
      <button type="button" class="hoy-fab" data-accion="registrar"><Icono nombre="mas" /><span>Anotar</span></button>
    </section>
  );
}

registrarVista('hoy', Hoy, async () => {
  const [lotes, registros, vacunasPlan, planTareas, inventario] = await Promise.all(['lotes', 'registros', 'vacunasPlan', 'planTareas', 'inventario'].map(s => DB.listar(s)));
  return { datos: { lotes, registros, vacunasPlan, planTareas, inventario, granja: App.estado.granja } };
});
