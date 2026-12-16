/* Appollo · «Hoy» (Preact): lo que toca hacer, por momento del día, con una tarea protagonista.
   Los datos y las reglas salen de tareasDeHoy (src/hoy.js); aquí solo se dibujan y se marcan.
   Casillas reales (input oculto + .hoy-caja); «Anotar» abre Registrar (#/registrar/<lote>/<tipo>); marcar avisa con Deshacer. */
import { h } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Icono, Html, registrarVista } from '../ui/base.jsx';
import { avisar } from '../ui/Avisito';
import { Mascota } from '../ui/Mascota';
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

/* Una acción a la vez por labor o vacuna: un doble toque no la anota dos veces. */
const pendientes = new Set<string>();

/* Tras redibujar, el foco vuelve a la fila que se tocó (o a otra de la lista) y, si ya no está, al título. */
function devolverFoco(ids: string[]) {
  const poner = () => {
    const a = document.activeElement;
    if (a && a !== document.body && document.querySelector('#view')!.contains(a)) return true;
    for (const id of ids) {
      const el = document.querySelector<HTMLElement>('#view [data-foco="' + id.replace(/["\\]/g, '\\$&') + '"]');
      if (el && !(el as HTMLInputElement).disabled) { try { el.focus({ preventScroll: true }); } catch (e) { continue; } if (document.activeElement === el) return true; }
    }
    const h1 = document.querySelector<HTMLElement>('#view h1');
    if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
    return false;
  };
  if (a0()) return;
  poner();
  window.setTimeout(poner, 120); // si la pantalla se dibuja un poco después
  function a0() { return App.hojaAbierta && App.hojaAbierta(); }
}

/* Marca o desmarca una labor del plan; avisa con Deshacer y vuelve a dibujar Hoy. */
async function alternar(t: TareaHoy, el?: HTMLInputElement | HTMLButtonElement | null, foco: string[] = []) {
  if (!t.tareaId || pendientes.has(t.tareaId)) return;
  const quitar = t.hecha;
  if (t.quimico && !quitar) { // un químico pide el último día de tratamiento y el retiro: abre su hoja
    if (el && (el as HTMLInputElement).type === 'checkbox') (el as HTMLInputElement).checked = false;
    try { await PlanCiclo.abrirHecho(t.tareaId); } catch (e) { avisar('No se pudo abrir'); }
    return;
  }
  pendientes.add(t.tareaId);
  if (el) el.disabled = true;
  let r: any;
  try { r = quitar ? await Plan.desmarcarHecha(t.tareaId, hoyLocal()) : await Plan.marcarHecha(t.tareaId); } catch (e) { r = { mensaje: 'No se pudo guardar' }; }
  try {
    if (el) el.disabled = false;
    await refrescar();
    devolverFoco(foco.concat(['f-' + t.id]));
  } finally { pendientes.delete(t.tareaId); }
  if (typeof r !== 'function') { avisar((r && r.mensaje) || 'No se pudo guardar'); return; }
  avisar(t.titulo + (quitar ? ' sin marcar' : ' hecha'), () => deshacer(r, foco.concat(['f-' + t.id])));
}

async function deshacer(f: () => Promise<any>, foco: string[] = []) {
  try { await f(); await refrescar(); devolverFoco(foco); } catch (e) { avisar('No se pudo deshacer'); }
}

/* «Ya la puse»: marca la vacuna del plan como aplicada hoy (con Deshacer). */
async function yaLaPuse(t: TareaHoy, el?: HTMLButtonElement | null, foco: string[] = []) {
  const clave = 'v-' + t.vacunaId;
  if (!t.vacunaId || pendientes.has(clave)) return;
  pendientes.add(clave);
  if (el) el.disabled = true;
  let revertir: any = null, error = false;
  try {
    const v = await DB.obtener('vacunasPlan', t.vacunaId);
    if (v && !v.fechaAplicada) revertir = await Vacunas.aplicar(v);
  } catch (e) { error = true; }
  try {
    if (el) el.disabled = false;
    await refrescar();
    devolverFoco(foco.concat(['f-' + t.id]));
  } finally { pendientes.delete(clave); }
  if (error) avisar('No se pudo guardar');
  else if (typeof revertir === 'function') avisar('Vacuna marcada como puesta', () => deshacer(revertir, foco.concat(['f-' + t.id])));
}

/* «Ahora no» del aviso de elegir tareas: queda marcado (la misma clave que usaba Inicio). */
function ahoraNo(t: TareaHoy) {
  try { localStorage.setItem('appollo.v2.planAvisado:' + t.loteId, '1'); } catch (e) { /* sin almacenamiento */ }
  refrescar().then(() => devolverFoco([]));
}

/* «Anotar» abre la pantalla Registrar en el paso de esa tarea: #/registrar/<lote>/<tipo> (sin tarea: el asistente completo). */
function anotar(t?: TareaHoy) {
  if (t && t.loteId) App.fijarLote(t.loteId);
  const tipo = t && t.registro ? TIPO_REGISTRAR[t.registro] : '';
  App.ir(t && t.loteId && tipo ? '#/registrar/' + encodeURIComponent(t.loteId) + '/' + tipo : '#/registrar');
}

const ir = (ruta: string) => App.ir(ruta);

/* Escena que acompaña a una tarea (null: ninguna a propósito, p. ej. el despique). Solo mira el dato; no cambia nada. */
const ALERTA_ESCENA: Record<string, string> = { mortalidad: 'al-mortalidad', retiro: 'al-retiro', etiqueta: 'al-etiqueta', inventario: 'al-inventario',
  postura: 'al-postura', respaldo: 'al-respaldo', 'sin-registro': 'al-sin-registro', vacuna: 'al-vacuna', fase: 'al-fase' };
function escenaDe(t: TareaHoy, datos: any): string | null {
  if (t.tipo === 'registro' && t.registro) return ilustracionDe('registro', t.registro === 'muertes' ? 'mortalidad' : t.registro);
  if (t.vacunaId) return 'san-vacuna';
  if (t.tareaId) {
    const pt = (datos.planTareas || []).find((x: any) => x.id === t.tareaId);
    if (pt && tieneIlustracion('tarea', pt.catalogoId || '', pt.categoria)) return ilustracionDe('tarea', pt.catalogoId || '', pt.categoria);
    return null;
  }
  if (t.tipo === 'alerta') {
    const clave = Object.keys(ALERTA_ESCENA).find(k => t.id === k || t.id.indexOf(k + '-') === 0 || (k === 'etiqueta' && t.id.indexOf('etiqueta-') === 0));
    return clave ? ALERTA_ESCENA[clave] : null;
  }
  return null;
}
const miniDe = (k: string | null) => k ? <span class="hoy-il" aria-hidden="true"><Html tag="span" html={Ilustracion(k, { tamano: 'mini', decorativa: true })} /></span> : null;

function Fila({ t, datos }: { t: TareaHoy; datos: any }) {
  const rojo = t.gravedad === 'rojo';
  const textos = (
    <span class="hoy-texto">
      <span class="hoy-titulo">{t.titulo}</span>
      {t.detalle ? <span class="hoy-detalle">{t.detalle}</span> : null}
    </span>
  );
  const il = miniDe(escenaDe(t, datos));
  const conCasilla = (t.tipo === 'rutina' || t.tipo === 'plan') && !!t.tareaId;
  return (
    <li class={'hoy-fila' + (t.hecha ? ' hoy-hecha' : '') + (rojo ? ' hoy-rojo' : '')}>
      {conCasilla ? (
        <label class="hoy-tarea">
          <input type="checkbox" class="hoy-marca" data-foco={'f-' + t.id} checked={t.hecha} onChange={(e) => alternar(t, e.currentTarget)} />
          <span class="hoy-caja" aria-hidden="true"><Icono nombre="check" /></span>
          {il}
          {textos}
        </label>
      ) : (
        <div class="hoy-tarea">
          {t.tipo === 'registro'
            ? <span class="hoy-caja hoy-caja-fija" aria-hidden="true"><Icono nombre="check" /></span>
            : <span class="hoy-caja hoy-caja-aviso" aria-hidden="true"><Icono nombre="aviso" /></span>}
          {il}
          {textos}
          {t.hecha ? <span class="solo-lector">Hecha</span> : null}
        </div>
      )}
      {t.tipo === 'registro' && !t.hecha ? (
        <button type="button" class="hoy-pildora hoy-anotar" data-foco={'a-' + t.id} onClick={() => anotar(t)} aria-label={t.titulo + ': anotar'}>Anotar</button>
      ) : null}
      {t.vacunaId && !t.hecha ? (
        <button type="button" class="hoy-pildora" data-foco={'f-' + t.id} onClick={(e) => yaLaPuse(t, e.currentTarget)} aria-label={'Ya la puse: ' + t.titulo}>Ya la puse</button>
      ) : null}
      {t.tipo !== 'registro' && !t.hecha && t.accion ? (
        <button type="button" class="hoy-texto-btn" onClick={() => ir(t.accion!.ruta)}>{t.accion.etiqueta}</button>
      ) : null}
      {t.avisoPlan ? <button type="button" class="hoy-texto-btn" onClick={() => ahoraNo(t)}>Ahora no</button> : null}
    </li>
  );
}

function Protagonista({ r, datos, ahora }: { r: HoyResultado; datos: any; ahora: Date }) {
  const p = r.protagonista;
  if (!p) {
    const sig = r.todoHecho ? proximaDeManana(datos, ahora) : null;
    return (
      <section class="hoy-protagonista hoy-listo" aria-label="Lo más importante ahora">
        <span class="hoy-listo-ic" aria-hidden="true"><Mascota estado={r.todoHecho ? 'descanso' : 'normal'} tamano={96} /></span>
        <h2 class="hoy-prota-titulo">{r.todoHecho ? 'Listo por hoy' : 'Nada urgente por ahora'}</h2>
        {sig ? <p class="hoy-prota-detalle">Mañana: {sig}</p> : null}
      </section>
    );
  }
  const rojo = p.gravedad === 'rojo';
  let principal: { texto: string; clic: () => void };
  const fp = 'prota-' + p.id;
  if (p.tipo === 'registro') principal = { texto: 'Anotar', clic: () => anotar(p) };
  else if (p.vacunaId) principal = { texto: 'Ya la puse', clic: () => yaLaPuse(p, document.querySelector<HTMLButtonElement>('[data-foco="' + fp + '"]'), [fp]) };
  else if ((p.tipo === 'plan' || p.tipo === 'rutina') && p.tareaId) principal = { texto: 'Hecho', clic: () => alternar(p, document.querySelector<HTMLButtonElement>('[data-foco="' + fp + '"]'), [fp]) };
  else principal = { texto: 'Ver qué hacer', clic: () => ir(p.accion ? p.accion.ruta : '#/lotes') };
  const extra = p.accion && principal.texto !== 'Ver qué hacer' ? p.accion : null;
  const k = escenaDe(p, datos);
  return (
    <section class={'hoy-protagonista' + (rojo ? ' hoy-prota-rojo' : '') + (k ? ' hoy-con-il' : '')} aria-label="Lo más importante ahora">
      {k ? <span class="hoy-prota-il" aria-hidden="true"><Html tag="span" html={Ilustracion(k, { tamano: 'media', decorativa: true })} /></span> : null}
      <span class="hoy-prota-etiqueta">{rojo ? <Icono nombre="aviso" /> : null}{rojo ? 'Urgente' : 'Ahora'}</span>
      <h2 class="hoy-prota-titulo">{p.titulo}</h2>
      {p.detalle ? <p class="hoy-prota-detalle">{p.detalle}</p> : null}
      <div class="hoy-prota-botones">
        <button type="button" class="btn btn-primario hoy-prota-btn" data-foco={fp} onClick={principal.clic}><span class="btn-texto">{principal.texto}</span></button>
        {extra ? <button type="button" class="hoy-texto-btn" onClick={() => ir(extra.ruta)}>{extra.etiqueta}</button> : null}
      </div>
    </section>
  );
}

/* Oferta de avisos (solo en la app instalada, con lotes activos y sin respuesta guardada): «Avisarme» pide el permiso de Android. */
const avisosSinRespuesta = () => { try { const v = localStorage.getItem('appollo.v2.avisos'); return v !== 'si' && v !== 'no'; } catch (e) { return false; } };

function OfertaAvisos() {
  const [ocupada, setOcupada] = useState(false);
  const [vista, setVista] = useState(true);
  if (!vista) return null;
  const cerrar = () => { setVista(false); window.setTimeout(() => { devolverFoco(['fab']); }, 60); App.actualizarAlertas(); };
  async function avisarme() {
    if (ocupada) return;
    setOcupada(true);
    let r: string = 'no';
    try { r = await AppolloUI.android.activarAvisos(); } catch (e) { r = 'no'; }
    avisar(r === 'si' ? 'Avisos encendidos' : 'Android no dio permiso. Puedes cambiarlo en los ajustes del teléfono.');
    cerrar();
  }
  function ahoraNoAvisos() {
    try { localStorage.setItem('appollo.v2.avisos', 'no'); } catch (e) { /* sin almacenamiento */ }
    cerrar();
  }
  return (
    <section class="hoy-oferta-avisos" aria-labelledby="hoy-oferta-titulo">
      <h2 id="hoy-oferta-titulo" class="hoy-oferta-titulo">Avisos de tareas</h2>
      <p class="hoy-oferta-texto">Te aviso a las 6:00 y a las 14:00 si quedan tareas.</p>
      <div class="hoy-oferta-botones">
        <button type="button" class="btn btn-primario hoy-oferta-btn" data-accion="avisos-si" data-foco="avisos-si" disabled={ocupada} onClick={avisarme}><span class="btn-texto">Avisarme</span></button>
        <button type="button" class="hoy-texto-btn" data-accion="avisos-no" onClick={ahoraNoAvisos}>Ahora no</button>
      </div>
    </section>
  );
}

declare const Guia: any;
declare const PlanCiclo: any;

function Hoy({ datos }: { datos: any }) {
  const ahora = new Date();
  const hayLotes = datos.lotes.some((l: any) => l.estado === 'activo');
  // Guía del primer uso (una sola vez, solo con lotes): señala el botón Anotar y la tarea protagonista.
  useEffect(() => {
    if (!hayLotes || typeof Guia === 'undefined' || Guia.vista()) return;
    const t = window.setTimeout(() => { if (/^#\/hoy/.test(location.hash) && !App.hojaAbierta()) Guia.iniciar(); }, 500);
    return () => clearTimeout(t);
  }, [hayLotes]);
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
    // Un lote cerrado deja registros: el aviso de respaldo sigue valiendo aunque no haya lotes activos.
    const respaldo: TareaHoy[] = (() => {
      try {
        return alertaRespaldo({ registros: datos.registros || [], lotes: datos.lotes }, hoyLocal(ahora)).map((a: any) => ({ id: a.id, tipo: 'alerta', loteId: '', titulo: a.texto, detalle: '', hecha: false, gravedad: 'info', accion: a.accion, suave: true } as any));
      } catch (e) { return []; }
    })();
    return (
      <section class="pantalla hoy-pantalla hoy-vacia">
        {cab}
        <div class={'hoy-escena esc-' + m} aria-hidden="true"><Html html={Paisaje({ tipo: 'postura', momento: m })} /></div>
        <h2 class="hoy-prota-titulo">{datos.lotes.length ? 'No tienes lotes activos' : 'Todavía no tienes lotes'}</h2>
        <p class="pantalla-texto">{datos.lotes.length ? 'Agrega un lote nuevo y aquí verás qué toca cada día.' : 'Agrega el primero y aquí verás qué toca cada día.'}</p>
        <button type="button" class="btn btn-primario btn-ancho btn-grande" onClick={() => ir('#/nuevo-lote')}><Icono nombre="mas" /><span class="btn-texto">Agregar lote</span></button>
        {respaldo.length ? <ul class="hoy-lista hoy-respaldo">{respaldo.map(t => <Fila key={t.id} t={t} datos={datos} />)}</ul> : null}
      </section>
    );
  }
  const r = tareasDeHoy(datos, ahora);
  return (
    <section class="pantalla hoy-pantalla">
      {cab}
      <Protagonista r={r} datos={datos} ahora={ahora} />
      {typeof AppolloUI !== 'undefined' && AppolloUI.android && AppolloUI.android.nativo() && avisosSinRespuesta() ? <OfertaAvisos /> : null}
      {r.momentos.map(m => (
        <section class="hoy-momento" key={m.id}>
          <h2 class="hoy-momento-titulo"><Icono nombre={ICONO_MOMENTO[m.id] || 'sol'} /><span>{m.titulo}</span><span class="hoy-horas"> · {m.desde} a {m.hasta}</span></h2>
          <ul class="hoy-lista">{m.tareas.map(t => <Fila key={t.id} t={t} datos={datos} />)}</ul>
        </section>
      ))}
      <button type="button" class="hoy-fab" data-foco="fab" data-accion="registrar"><Icono nombre="mas" /><span>Anotar</span></button>
    </section>
  );
}

registrarVista('hoy', Hoy, async () => {
  const [lotes, registros, vacunasPlan, planTareas, inventario] = await Promise.all(['lotes', 'registros', 'vacunasPlan', 'planTareas', 'inventario'].map(s => DB.listar(s)));
  const planAvisados = lotes.filter((l: any) => { try { return localStorage.getItem('appollo.v2.planAvisado:' + l.id) === '1'; } catch (e) { return false; } }).map((l: any) => l.id);
  return { datos: { lotes, registros, vacunasPlan, planTareas, inventario, planAvisados, granja: App.estado.granja } };
});
