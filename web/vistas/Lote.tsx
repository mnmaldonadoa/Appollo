/* Appollo · Ficha del lote (Preact): cabecera, pestañas Resumen / Línea de tiempo / Registros.
   Reemplaza a la vista vieja del detalle (JS sin Preact). Resumen: la cifra de la semana, la curva real contra el estándar (por semana) y la
   tabla «Tu lote / Estándar». Registros: historial con Corregir → Borrar + Deshacer. Cerrar y Reabrir avisan con Deshacer;
   Borrar lote conserva su hoja de confirmación (no se puede deshacer). Línea de tiempo: LineaTiempo.tsx (con su propio botón «Agregar tarea» en lugar de Anotar).
   Los cálculos salen de src/ficha.js; las escrituras, de LoteDatos, RegistroDia y Vacunas. Cada refresco vuelve a montar
   la pantalla, así que lo que debe sobrevivir (Corregir, páginas, foco) vive en el módulo. */
import { h } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icono, Html, registrarVista } from '../ui/base.jsx';
import { avisar } from '../ui/Avisito';
import { LineaTiempo } from './LineaTiempo';

type Pestana = 'resumen' | 'tiempo' | 'registros';
const PESTANAS: [Pestana, string][] = [['resumen', 'Resumen'], ['tiempo', 'Línea de tiempo'], ['registros', 'Registros']];
const PAGINA = 10;
const limites = new Map<string, number>();       // registros visibles por lote
const corrigiendo = new Set<string>();           // lotes con Borrar a la vista
const pendientes = new Set<string>();            // una operación a la vez por registro, vacuna o lote
let focoPendiente: string | null = null;         // data-foco que recibe el foco al volver a dibujar

const TIPO: Record<string, [string, string]> = {
  mortalidad: ['Mortalidad', 'cruz'], alimento: ['Alimento', 'saco'], huevos: ['Huevos', 'huevo'], peso: ['Peso', 'balanza'],
  vacuna: ['Vacuna', 'jeringa'], sanidad: ['Sanidad', 'termo'], plan: ['Tarea', 'hoja'], venta: ['Venta', 'grafico']
};

const fechaTxt = (f: any) => (typeof f === 'string' && f.length >= 10 ? f.slice(8, 10) + '/' + f.slice(5, 7) + '/' + f.slice(0, 4) : '—');
const num = (x: any) => (Number.isFinite(Number(x)) ? formatoNumero(Number(x)) : '—');
const dec = (x: number, d = 1) => formatoNumero(Math.round(x * Math.pow(10, d)) / Math.pow(10, d), d);
const copia = (o: any) => JSON.parse(JSON.stringify(o));

export function pestanaDe(partes: string[] | undefined): Pestana {
  const p = partes && partes[1];
  return p === 'plan' || p === 'tiempo' ? 'tiempo' : p === 'registros' ? 'registros' : 'resumen';
}

/* Cambiar de pestaña no suma historial: se reemplaza la entrada conservando history.state ({ap}). */
export function cambiarPestana(loteId: string, p: Pestana) {
  const ruta = '#/lote/' + encodeURIComponent(loteId) + (p === 'resumen' ? '' : '/' + p);
  if (location.hash === ruta) return;
  focoPendiente = 'tab-' + p;
  try { history.replaceState(history.state, '', ruta); } catch (e) { /* sin historial */ }
  App.refrescar();
}

function valorReg(r: any): string {
  const d = r.datos || {};
  switch (r.tipo) {
    case 'mortalidad': if (Number(d.cantidad) === 0) return 'Sin muertes'; return `${num(d.cantidad)} ${Number(d.cantidad) === 1 ? 'ave' : 'aves'}${d.causa ? ' · ' + d.causa : ''}`;
    case 'alimento': {
      const e = d.entrada, nom = e && (UNIDADES_ALIMENTO.find((x: any) => x[0] === e.unidad) || [])[1];
      return nom ? `${num(e.valor)} ${nom} (${num(Math.round(Number(d.kg) * 10) / 10)} kg)` : `${num(d.kg)} kg`;
    }
    case 'huevos': return `${num(d.cantidad)} huevos${Number(d.rotos) > 0 ? ' · ' + num(d.rotos) + ' rotos' : ''}`;
    case 'peso': return `${formatoPeso(d.gramos)} por ave${Number(d.muestra) > 1 ? ` (promedio de ${num(d.muestra)})` : ''}`;
    case 'vacuna': return d.nombre || 'Vacuna';
    case 'plan': return d.titulo || 'Tarea del plan';
    case 'venta': {
      const u: any = ({ huevos: ['huevo', 'huevos'], cubetas: ['cubeta', 'cubetas'], aves: ['ave', 'aves'] } as any)[d.unidad || d.que] || ['', ''];
      return `${num(d.cantidad)} ${Number(d.cantidad) === 1 ? u[0] : u[1]} · $${formatoNumero(Number(d.total) || 0, 2)}`;
    }
    case 'sanidad': return [d.enfermedad, d.tratamiento].filter(Boolean).join(' · ') + (Number(d.retiroDias) > 0 ? ` · retiro ${num(d.retiroDias)} días` : '');
  }
  return '';
}

/* ------------------------------ Foco ------------------------------ */
/* Tras volver a dibujar, el foco vuelve al control tocado (data-foco) y, si ya no está, al título; nunca a <body>. */
function devolverFoco() {
  const id = focoPendiente;
  if (!id) return;
  const poner = () => {
    const a = document.activeElement, vista = document.querySelector('#view');
    if (App.hojaAbierta()) return true;
    if (a && a !== document.body && a !== vista && vista && vista.contains(a)) return true;
    const el = document.querySelector<HTMLElement>('#view [data-foco="' + id.replace(/["\\]/g, '\\$&') + '"]');
    if (el && !(el as HTMLButtonElement).disabled) { try { el.focus({ preventScroll: true }); } catch (e) { /* sin foco */ } if (document.activeElement === el) return true; }
    const h1 = document.querySelector<HTMLElement>('#view h1');
    if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
    return false;
  };
  poner();
  window.setTimeout(() => { poner(); if (focoPendiente === id) focoPendiente = null; }, 120);
}

async function refrescar() { try { await App.refrescar(); } catch (e) { /* se vuelve a dibujar al navegar */ } }

/* ------------------------------ Acciones ------------------------------ */
async function cambiarEstado(id: string, cerrar: boolean) {
  const clave = 'estado-' + id;
  if (pendientes.has(clave)) return;
  pendientes.add(clave);
  let deshacer: (() => Promise<void>) | null = null;
  try { deshacer = await LoteDatos.cambiarEstado(id, cerrar); }
  catch (e) { pendientes.delete(clave); avisar('No se pudo guardar. Intenta de nuevo.'); return; }
  focoPendiente = 'opciones';
  try { await refrescar(); } finally { pendientes.delete(clave); }
  avisar(cerrar ? 'Lote cerrado' : 'Lote reabierto', async () => {
    try { await deshacer!(); await refrescar(); } catch (e) { avisar('No se pudo deshacer'); }
  });
}

async function borrarRegistro(id: string) {
  const clave = 'reg-' + id;
  if (pendientes.has(clave)) return;
  pendientes.add(clave);
  let r: any;
  try { r = await RegistroDia.borrar(id); } catch (e) { r = { mensaje: 'No se pudo guardar. Intenta de nuevo.' }; }
  focoPendiente = 'corregir';
  try { await refrescar(); } finally { pendientes.delete(clave); }
  if (typeof r !== 'function') { avisar((r && r.mensaje) || 'No se pudo guardar'); return; }
  avisar('Registro borrado', async () => {
    try { await r(); await refrescar(); } catch (e) { avisar('No se pudo deshacer'); }
  });
}

/* Hoja de confirmación de Borrar lote: conserva el texto de siempre con el conteo de lo que se borra. */
async function pedirBorrarLote(l: any, abridor: HTMLElement | null) {
  let c = { registros: 0, vacunas: 0, tareas: 0 };
  try { c = await LoteDatos.conteo(l.id); } catch (e) { /* se muestra con ceros */ }
  if (abridor) { try { abridor.focus({ preventScroll: true }); } catch (e) { /* sin foco */ } }
  App.abrirHoja({
    titulo: '¿Borrar este lote?',
    contenido: `<p><b>${esc(l.nombre || 'Lote')}</b>: se borran también sus ${formatoNumero(c.registros)} registros, ${formatoNumero(c.vacunas)} vacunas y ${formatoNumero(c.tareas)} ${c.tareas === 1 ? 'tarea' : 'tareas'} del plan del ciclo. No se puede deshacer.</p>
    <div class="reg-pregunta-botones"><button type="button" class="btn btn-secundario" data-accion="cerrar-hoja"><span class="btn-texto">Cancelar</span></button>
    <button type="button" class="btn btn-peligro" data-accion="lt-borrar-lote-si" data-id="${esc(l.id)}"><span class="btn-texto">Sí, borrar lote</span></button></div>`
  });
}

const ACCIONES: Record<string, (...args: any[]) => any> = (window as any).ACCIONES || ((window as any).ACCIONES = {});
ACCIONES['lt-borrar-lote-si'] = async (el: HTMLButtonElement) => {
  const id = el.dataset.id || '';
  if (pendientes.has('lote-' + id)) return;
  pendientes.add('lote-' + id);
  el.disabled = true;
  try { await LoteDatos.borrar(id); }
  catch (e) { pendientes.delete('lote-' + id); el.disabled = false; avisar('No se pudo borrar. Intenta de nuevo.'); return; }
  pendientes.delete('lote-' + id);
  App.actualizarAlertas();
  // El aviso se pone ya en Lotes: cambiar de ruta cierra cualquier aviso anterior.
  window.addEventListener('hashchange', () => window.setTimeout(() => avisar('Lote borrado'), 0), { once: true });
  App.reemplazar('#/lotes');
};

/* Restaura en el Planificador la proyección que el lote guardó en la v1 (mismo estado que usa el Planificador). */
async function abrirEnPlanificador(id: string) {
  const l = await DB.obtener('lotes', id);
  if (!l || !l.planV1 || typeof PlanEstado === 'undefined') return;
  const P = PlanEstado;
  Object.assign(P.S, P.BASE, { filtro: P.S.filtro }, copia(l.planV1));
  if (!Array.isArray(P.S.sel)) P.S.sel = [];
  P.guardar();
  App.ir(P.loteValido() ? '#/plan/proyeccion' : '#/plan/genetica');
}

function volver() {
  if (App.puedeVolver()) history.back(); else App.reemplazar('#/lotes');
}

/* ------------------------------ Resumen ------------------------------ */
function fmtCifra(unidad: string, v: number): string {
  return unidad === '%' ? dec(v) + ' %' : unidad === 'g' ? formatoNumero(Math.round(v)) + ' g' : dec(v);
}
function fmtEsperado(unidad: string, v: number): string {
  return unidad === '%' ? dec(v) + ' %' : unidad === 'g' ? formatoNumero(Math.round(v)) + ' g' : dec(v) + ' huevos';
}

function Cifra({ c, activo }: { c: any; activo: boolean }) {
  let linea: any;
  const semana = activo ? 'esta semana' : 'la última semana';   // el lote cerrado se mira hasta su fecha de cierre
  const etiqueta = activo ? c.etiqueta : c.etiquetaCerrado;
  if (c.valor === null) linea = <span class="lt-dif-texto">Aún no hay datos de {semana}</span>;
  else if (c.diferencia === null) linea = <span class="lt-dif-texto">Sin estándar para comparar</span>;
  else if (Math.abs(c.diferencia) < 0.5) linea = <span class="lt-dif-texto">Igual a lo esperado</span>;
  else {
    const abajo = c.diferencia < 0, palabra = c.unidad === '%' ? 'puntos' : c.unidad === 'g' ? 'g' : 'huevos';
    const cuanto = c.unidad === 'g' ? formatoNumero(Math.round(Math.abs(c.diferencia))) : dec(Math.abs(c.diferencia));
    linea = <span class={'lt-dif-texto' + (abajo ? ' lt-dif-baja' : ' lt-dif-sube')}><Icono nombre={abajo ? 'baja' : 'tendencia'} />{cuanto} {palabra} {abajo ? 'bajo' : 'sobre'} lo esperado ({fmtEsperado(c.unidad, c.esperado)})</span>;
  }
  return (
    <section class="lt-cifra-bloque" aria-label="Cifra de la semana">
      <p class="lt-cifra-etiqueta">{etiqueta}</p>
      <p class="lt-cifra num">{c.valor === null ? '—' : fmtCifra(c.unidad, c.valor)}</p>
      <p class="lt-dif">{linea}</p>
    </section>
  );
}

function celda(id: string, unidad: string, v: number | null): string {
  if (v === null || v === undefined) return '—';
  if (id === 'conversion') return formatoNumero(Math.round(v * 100) / 100);
  if (id === 'peso') return v >= 1000 ? formatoNumero(Math.round(v / 10) / 100) + ' kg' : formatoNumero(Math.round(v)) + ' g';
  if (id === 'alimento') return formatoNumero(Math.round(v)) + ' g/día';
  if (unidad === '%') return formatoNumero(Math.round(v * 10) / 10) + ' %';
  return formatoNumero(Math.round(v)) + ' ' + unidad;
}

function Resumen({ lote, registros, res, hasta, activo, alt }: any) {
  const c = cifraProtagonista(lote, registros, hasta, alt);
  const serie = serieSemanal(lote, registros, hasta, alt);
  const filas = tablaLote(lote, registros, hasta, alt);
  const modo = modoFicha(lote);
  const gen = res.g ? res.g.nombre : lote.genetica || 'genética desconocida';
  const que = modo === 'carne' ? 'Peso' : modo === 'traspatio' ? 'Huevos' : 'Postura';
  const sems = serie.etiquetas.map((e: string) => e.replace('sem. ', ''));
  const aria = sems.length
    ? `${que} semanal de ${lote.nombre || 'Lote'} contra el estándar de ${gen}, semanas ${sems[0]} a ${sems[sems.length - 1]}`
    : `${que} semanal de ${lote.nombre || 'Lote'}: aún no hay datos para graficar`;
  // El Grafico trae su propio role=img: aquí la figura de la ficha lleva la etiqueta y el interior queda como dibujo.
  const g = Grafico({ serieReal: serie.real, serieEstandar: serie.estandar, etiquetas: serie.etiquetas, leyendaReal: 'Tu lote', leyendaEstandar: 'Estándar' })
    .replace(/ role="img" aria-label="[^"]*"/, '');
  const partes = [
    activo ? null : 'Lote cerrado' + (lote.fechaCierre ? ' el ' + fechaTxt(lote.fechaCierre) : ''),
    res.edad === null || res.edad === undefined ? null : formatoNumero(res.edad) + (res.edad === 1 ? ' día' : ' días'),
    'llegó el ' + fechaTxt(lote.fechaLlegada),
    Number(lote.avesInicio) > 0 ? 'de ' + formatoNumero(Number(lote.avesInicio)) + ' iniciales' : null,
    lote.galpon || null
  ].filter(Boolean);
  return (
    <div class="lt-resumen">
      <Cifra c={c} activo={activo} />
      <div class="lt-curva">
        <figure class="lt-grafica" role="img" aria-label={aria}><Html html={g} /></figure>
        {res.g ? <Html html={BotonFuente(FUENTES_GENETICA[res.g.id], 'la curva de ' + res.g.nombre)} /> : null}
      </div>
      <table class="lt-tabla">
        <thead><tr><th scope="col">Indicador</th><th scope="col">Tu lote</th><th scope="col">Estándar</th></tr></thead>
        <tbody>{filas.map((f: any) => (
          <tr key={f.id}><th scope="row">{f.indicador}</th><td class="num lt-tu">{celda(f.id, f.unidad, f.tuLote)}</td><td class="num lt-std">{celda(f.id, f.unidad, f.estandar)}</td></tr>
        ))}</tbody>
      </table>
      <p class="lt-info">{partes.join(' · ')}</p>
      {lote.resumen ? <p class="lt-nota">{lote.resumen}</p> : null}
    </div>
  );
}

/* ------------------------------ Decisiones ------------------------------ */
/* Lo que se decidió en «Ver qué hacer» (lote.decisiones): lo último primero; se ve en Registros aunque aún no haya registros. */
function Decisiones({ lote }: any) {
  const ds: any[] = Array.isArray(lote.decisiones) ? lote.decisiones.slice().reverse() : [];
  if (!ds.length) return null;
  const hoy = hoyLocal();
  return (
    <section class="lt-decisiones" aria-labelledby="lt-dec-titulo">
      <h2 class="seccion-titulo" id="lt-dec-titulo">Decisiones sobre alertas <span class="num">({formatoNumero(ds.length)})</span></h2>
      <ul class="lt-registros">
        {ds.slice(0, 5).map((d: any) => (
          <li class="lt-reg lt-dec" key={d.id}>
            <span class="lt-dec-ic" aria-hidden="true"><Icono nombre="check" /></span>
            <div class="lt-reg-texto"><b>{d.texto}</b>
              <span>{fechaTxt(d.fecha)} · {d.asunto}{typeof d.hasta === 'string' && d.hasta > d.fecha ? (hoy <= d.hasta ? ' · oculta hasta el ' + fechaTxt(d.hasta) : ' · ya venció') : ''}</span></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------ Registros ------------------------------ */
function Registros({ lote, registros, activo }: any) {
  const orden = registros.slice().sort((a: any, b: any) => (b.fecha + (b.creado || '')).localeCompare(a.fecha + (a.creado || '')));
  const lim = limites.get(lote.id) || PAGINA;
  const corrige = corrigiendo.has(lote.id);
  if (!orden.length) {
    return (
      <div class="lt-vacio">
        <Html tag="div" html={Ilustracion(ilustracionDe('estado', 'sin-registros'), { tamano: 'grande' })} />
        <p class="pantalla-texto">{activo ? 'Aún no hay registros. Usa Anotar.' : 'Aún no hay registros.'}</p>
      </div>
    );
  }
  const alternar = () => { if (corrigiendo.has(lote.id)) corrigiendo.delete(lote.id); else corrigiendo.add(lote.id); focoPendiente = 'corregir'; refrescar(); };
  const mas = () => { limites.set(lote.id, lim + PAGINA); focoPendiente = 'mas'; refrescar(); };
  return (
    <div class="lt-regs">
      <div class="lt-regs-cab">
        <h2 class="seccion-titulo">Registros <span class="num">({formatoNumero(orden.length)})</span></h2>
        {activo ? (
          <button type="button" class="btn btn-secundario lt-corregir" data-accion="lt-corregir" data-foco="corregir" aria-pressed={corrige ? 'true' : 'false'} onClick={alternar}>
            <span class="btn-texto">{corrige ? 'Listo' : 'Corregir'}</span>
          </button>
        ) : null}
      </div>
      <ul class="lt-registros">
        {orden.slice(0, lim).map((r: any) => {
          const t = TIPO[r.tipo] || [r.tipo, 'hoja'];
          const borrar = (corrige || !activo) && !(r.tipo === 'plan' && !activo);
          return (
            <li class="lt-reg" key={r.id}>
              <Html tag="span" html={Ilustracion(ilustracionDe('registro', r.tipo), { tamano: 'mini' })} />
              <div class="lt-reg-texto"><b>{r.tipo === 'plan' ? t[0] + ': ' + valorReg(r) : t[0] + ' · ' + valorReg(r)}</b><span>{fechaTxt(r.fecha)}</span></div>
              {borrar ? <button type="button" class="btn btn-secundario lt-borrar" data-accion="lt-borrar" data-foco={'b-' + r.id} onClick={() => borrarRegistro(r.id)}><span class="btn-texto">Borrar</span></button> : null}
            </li>
          );
        })}
      </ul>
      {orden.length > lim ? (
        <button type="button" class="btn btn-secundario btn-ancho" data-accion="lt-mas" data-foco="mas" onClick={mas}><span class="btn-texto">Ver más ({formatoNumero(orden.length - lim)})</span></button>
      ) : null}
    </div>
  );
}

/* ------------------------------ Pantalla ------------------------------ */
function Menu({ lote, activo, abierto, cerrar, abridor }: any) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!abierto) return;
    const primero = ref.current && ref.current.querySelector<HTMLElement>('button');
    if (primero) primero.focus({ preventScroll: true });
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); cerrar(true); return; }
      // Tab no se queda en el menú: lo cierra y el foco sigue desde el botón «Más opciones».
      if (e.key === 'Tab') { cerrar(true); return; }
      const items = ref.current ? Array.prototype.slice.call(ref.current.querySelectorAll('[role="menuitem"]')) as HTMLElement[] : [];
      if (!items.length || ['ArrowDown', 'ArrowUp', 'Home', 'End'].indexOf(e.key) < 0) return;
      e.preventDefault();
      const i = items.indexOf(document.activeElement as HTMLElement);
      const n = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1
        : e.key === 'ArrowDown' ? (i + 1) % items.length : (i <= 0 ? items.length - 1 : i - 1);
      items[n].focus({ preventScroll: true });
    };
    const fuera = (e: Event) => { const t = e.target as Element; if (ref.current && !ref.current.contains(t) && !(abridor.current && abridor.current.contains(t))) cerrar(false); };
    document.addEventListener('keydown', tecla);
    document.addEventListener('click', fuera, true);
    return () => { document.removeEventListener('keydown', tecla); document.removeEventListener('click', fuera, true); };
  }, [abierto]);
  if (!abierto) return null;
  const item = (texto: string, clic: () => void, clase = '') => <button type="button" role="menuitem" class={'lt-menu-item' + clase} onClick={clic}>{texto}</button>;
  return (
    <div class="lt-menu" role="menu" aria-label="Opciones del lote" ref={ref}>
      {activo ? item('Cerrar lote', () => { cerrar(true); cambiarEstado(lote.id, true); }) : item('Reabrir lote', () => { cerrar(true); cambiarEstado(lote.id, false); })}
      {lote.planV1 ? item('Abrir en Planificador', () => { cerrar(false); abrirEnPlanificador(lote.id); }) : null}
      {item('Borrar lote', () => { cerrar(true); pedirBorrarLote(lote, abridor.current); }, ' lt-menu-peligro')}
    </div>
  );
}

function Lote({ params, lote, registros, vacunas, tareas }: any) {
  useEffect(() => { devolverFoco(); });
  const [menu, setMenu] = useState(false);
  const abridor = useRef<HTMLButtonElement>(null);
  if (!lote) {
    return (
      <section class="pantalla pantalla-vacia">
        <div class="vacia-ilustracion" aria-hidden="true"><Html html={Ilustracion(ilustracionDe('estado', 'sin-registros'), { tamano: 'grande' })} /></div>
        <h1>Este lote no existe</h1>
        <p class="pantalla-texto">Quizá fue borrado o el enlace está mal.</p>
        <button type="button" class="btn btn-primario btn-ancho" onClick={() => App.ir('#/lotes')}><Icono nombre="lotes" /><span class="btn-texto">Ver mis lotes</span></button>
      </section>
    );
  }
  const pestana = pestanaDe(params && params.partes);
  const hoy = hoyLocal(), activo = lote.estado === 'activo';
  const hasta = activo ? hoy : (fechaValida(lote.fechaCierre) ? lote.fechaCierre : hoy);
  const g = App.estado.granja;
  const alt = lote.altitud !== null && lote.altitud !== undefined && lote.altitud !== '' ? lote.altitud : g && g.altitud;
  const res = resumenLote(lote, registros, vacunas, hasta);
  const semana = res.edad === null || res.edad === undefined ? null : Math.floor(res.edad / 7) + 1;
  const ciclo = semanasCiclo(lote);
  const sub = [res.g ? res.g.nombre : lote.genetica || 'Genética desconocida', semana === null ? null : 'sem. ' + formatoNumero(semana) + (ciclo && semana <= ciclo ? ' de ' + formatoNumero(ciclo) : ''),
    res.vivas === null ? null : formatoNumero(res.vivas) + (res.vivas === 1 ? ' ave' : ' aves')].filter(Boolean).join(' · ');
  const cerrarMenu = (foco: boolean) => { setMenu(false); if (foco && abridor.current) abridor.current.focus({ preventScroll: true }); };
  const teclaTab = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    cambiarPestana(lote.id, PESTANAS[(i + d + PESTANAS.length) % PESTANAS.length][0]);
  };
  return (
    <section class="pantalla lt-pantalla">
      <header class="lt-cab">
        <button type="button" class="lt-icono" aria-label="Volver" data-accion="lt-volver" onClick={volver}><Icono nombre="atras" /></button>
        <div class="lt-titulo">
          <h1>{lote.nombre || 'Lote'}</h1>
          <p class="lt-sub">{sub}</p>
          {activo && res.estado ? <Html tag="span" html={chipEstado(res.estado)} /> : null}
        </div>
        <button type="button" class="lt-icono" aria-label="Más opciones" aria-haspopup="menu" aria-expanded={menu ? 'true' : 'false'} data-accion="lt-opciones" data-foco="opciones" ref={abridor}
          onClick={() => setMenu(!menu)}><Icono nombre="opciones" /></button>
        <Menu lote={lote} activo={activo} abierto={menu} cerrar={cerrarMenu} abridor={abridor} />
      </header>
      <div class="lt-tabs" role="tablist" aria-label="Secciones del lote">
        {PESTANAS.map(([k, t], i) => (
          <button type="button" role="tab" class="lt-tab" id={'lt-tab-' + k} data-accion="lt-tab" data-id={k} data-foco={'tab-' + k} aria-selected={pestana === k ? 'true' : 'false'}
            aria-controls="lt-panel" tabIndex={pestana === k ? 0 : -1} onClick={() => cambiarPestana(lote.id, k)} onKeyDown={(e) => teclaTab(e as KeyboardEvent, i)}>{t}</button>
        ))}
      </div>
      <div class="lt-panel" id="lt-panel" role="tabpanel" aria-labelledby={'lt-tab-' + pestana}>
        {pestana === 'resumen' ? <Resumen lote={lote} registros={registros} res={res} hasta={hasta} activo={activo} alt={alt} /> : null}
        {pestana === 'tiempo' ? <LineaTiempo lote={lote} vacunas={vacunas} tareas={tareas} hoy={hoy} /> : null}
        {pestana === 'registros' ? <div class="lt-regs-todo"><Decisiones lote={lote} /><Registros lote={lote} registros={registros} activo={activo} /></div> : null}
      </div>
      {activo && pestana !== 'tiempo' ? (
        <button type="button" class="lt-fab" data-foco="fab" data-accion="registrar-lote" onClick={() => { App.fijarLote(lote.id); App.ir('#/registrar/' + encodeURIComponent(lote.id)); }}>
          <Icono nombre="anotar" /><span>Anotar</span>
        </button>
      ) : null}
    </section>
  );
}

registrarVista('detalleLote', Lote, async (params: any) => {
  const lote = await DB.obtener('lotes', params.id);
  if (!lote) return { lote: null, registros: [], vacunas: [], tareas: [] };
  const [registros, vacunas, tareas] = await Promise.all([DB.listar('registros', { loteId: lote.id }), DB.listar('vacunasPlan', { loteId: lote.id }), Plan.listar(lote.id)]);
  return { lote, registros, vacunas, tareas };
});
