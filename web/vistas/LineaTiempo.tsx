/* Appollo · Pestaña «Línea de tiempo» de la ficha del lote (Preact). El plan del ciclo como línea por semanas con «Hoy»
   marcado: avisos de retiro y de etiqueta arriba, las hechas plegadas, lo atrasado antes de «Hoy», la rutina diaria dentro
   de «Hoy», lo que viene después (12 filas y «Ver N más»), las quitadas al final y la fuente del calendario de vacunas.
   El orden y el reparto salen de src/ficha.js (lineaTiempo). Las hojas y acciones pc-* siguen en src/vistas/planCiclo.js;
   «Marcar aplicada» usa Vacunas.aplicar y avisa con Deshacer. Lo que debe sobrevivir a un redibujo (pliegues) vive en el módulo. */
import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icono, Html, Boton as BotonBase } from '../ui/base.jsx';
import { avisar } from '../ui/Avisito';

declare function retiroVigente(tareas: any[], vacunas: any[], hoy: string): any;
declare function avisosEtiqueta(tareas: any[], hoy: string, modo: string | null): { texto: string }[];
declare function fuentesVacunasPara(g: any, modo: string): string[];
declare function fuentesDeTexto(texto: any): string[];
declare const CATALOGO: any[];
const Boton: any = BotonBase;                         // los botones de acción no llevan onClick: los atiende ACCIONES (data-accion)

const FUTURAS = 12;                                  // filas que siguen a «Hoy» antes de «Ver N más»
const abiertos = new Set<string>();                  // pliegues abiertos ('loteId|clave'): sobreviven al redibujo
const pendientes = new Set<string>();                // una operación a la vez por vacuna

const clave = (lote: any, k: string) => lote.id + '|' + k;
const refrescar = async () => { try { await App.refrescar(); } catch (e) { /* se vuelve a dibujar al navegar */ } };

/* «Marcar aplicada»: un solo registro aunque se toque dos veces; Deshacer devuelve la vacuna y borra el registro. */
const ACCIONES: Record<string, (...args: any[]) => any> = (window as any).ACCIONES || ((window as any).ACCIONES = {});
ACCIONES['dl-aplicar'] = async (el: HTMLButtonElement) => {
  const id = el.dataset.id || '';
  const k = 'vac-' + id;
  if (pendientes.has(k)) return;
  pendientes.add(k);
  el.disabled = true;
  let deshacer: (() => Promise<void>) | null = null, error = false;
  try {
    const v = await DB.obtener('vacunasPlan', id);
    if (v && !v.fechaAplicada) deshacer = await Vacunas.aplicar(v);
  } catch (e) { error = true; }
  try { await refrescar(); } finally { pendientes.delete(k); }
  if (error) avisar('No se pudo guardar. Intenta de nuevo.');
  else if (deshacer) avisar('Vacuna marcada como puesta', async () => { try { await deshacer!(); await refrescar(); } catch (e) { avisar('No se pudo deshacer'); } });
};

function Plegable({ lote, id, clase, resumen, hijos, onAbrir }: any) {
  const k = clave(lote, id);
  return (
    <details class={'dl-hechas pc-det ' + clase} data-det={id} open={abiertos.has(k)}
      onToggle={(e: Event) => { if ((e.target as HTMLDetailsElement).open) abiertos.add(k); else abiertos.delete(k); if (onAbrir) onAbrir(); }}>
      <summary>{resumen}</summary>
      {hijos}
    </details>
  );
}

function Fila({ it, lote, activo, modo, hoy }: any) {
  const est = it.estado;
  let titulo: string, detalle: string, cuerpo: any = null, acciones: any = null;
  if (it.tipo === 'tarea') {
    const t = it.dato, c = PlanCiclo.catDe(t.categoria);
    titulo = t.titulo;
    detalle = (t.origen === 'propia' ? 'Propia · ' : '') + c.nombre + ' · ' + PlanCiclo.cuandoTarea(it);
    const unicaHecha = est === 'hecha', conHecho = !unicaHecha || !!t.quimico;
    const ret = t.quimico ? PlanCiclo.textoRetiro(retiroVigente([t], [], hoy)) : [];
    const etq = t.quimico ? avisosEtiqueta([t], hoy, modo) : [];
    const cat = t.catalogoId ? CATALOGO.find((x: any) => x.id === t.catalogoId) : null, fte = cat ? fuentesDeTexto(cat.fuente) : [];
    const info = (t.detalle ? `<p class="pc-detalle">${esc(t.detalle)}</p>` : '') + (t.quimico ? PlanCiclo.quimicoHtml(t.quimico) : '') + BotonFuente(fte, 'esta tarea');
    cuerpo = (
      <>
        {t.detalle || t.quimico || fte.length ? (
          <details class="plegable pc-info"><summary>{t.quimico ? 'Producto y retiro' : 'Cómo hacerlo'}</summary><Html html={info} /></details>
        ) : null}
        {ret.length ? <p class="pc-retiro-tarea"><Icono nombre="aviso" /><span>{ret.join(' · ')}</span></p> : null}
        {etq.map((a, i) => <p key={i} class="pc-etiqueta-tarea"><Icono nombre="aviso" /><span>{a.texto}</span></p>)}
        {t.hechas && t.hechas.length ? <Html html={PlanCiclo.hechasHtml(t)} /> : null}
      </>
    );
    if (activo) {
      const id = t.id, mid = 'pc-menu-' + id;
      if (est === 'quitada') {
        acciones = <div class="pc-acciones pc-acciones-una"><Boton texto="Reactivar" icono="mas" variante="secundario" accion="pc-reactivar" datos={{ id }} /></div>;
      } else {
        acciones = (
          <>
            <div class={'pc-acciones pc-acciones-fila' + (conHecho ? '' : ' pc-acciones-una')}>
              {conHecho ? <Boton texto="Hecho" icono="sig" variante={est === 'atrasada' || est === 'hoy' ? 'primario' : 'secundario'} accion="pc-hecho" datos={{ id }} /> : null}
              <button type="button" class="btn btn-secundario pc-menu-btn pc-opc" data-accion="pc-menu" data-id={id} aria-label="Opciones" aria-expanded="false" aria-controls={mid}>
                <Icono nombre="menu" />
              </button>
            </div>
            <div class="pc-menu" id={mid} hidden>
              {!unicaHecha && est !== 'omitida' ? <Boton texto="Mover fecha" variante="secundario" accion="pc-mover" datos={{ id }} /> : null}
              <Boton texto="Editar" variante="secundario" accion="pc-editar" datos={{ id }} />
              <Boton texto="Quitar" icono="cruz" variante="secundario" accion="pc-quitar" datos={{ id }} clase="pc-quitar" />
            </div>
          </>
        );
      }
    }
  } else if (it.tipo === 'vacuna') {
    const v = it.dato;
    titulo = 'Vacuna: ' + v.nombre;
    const cuando = v.fechaAplicada ? 'aplicada el ' + PlanCiclo.ddmm(v.fechaAplicada) : est === 'atrasada' || est === 'sindato' ? 'prevista el ' + PlanCiclo.ddmm(v.fechaPrevista) : est === 'hoy' ? 'hoy' : PlanCiclo.diaTxt(v.fechaPrevista);
    detalle = (v.via ? v.via + ' · ' : '') + cuando;
    if (!v.fechaAplicada && activo) acciones = <div class="pc-acciones pc-acciones-una"><Boton texto="Marcar aplicada" icono="jeringa" variante="secundario" accion="dl-aplicar" datos={{ id: v.id }} /></div>;
  } else {
    titulo = it.titulo;
    detalle = 'Desde el ' + PlanCiclo.diaTxt(it.fecha);
  }
  const atrasada = est === 'atrasada', sinDato = est === 'sindato';
  const hecho = est === 'hecha' || est === 'omitida';
  return (
    <li class={'lt-fila pc-item pc-' + est + (it.tipo === 'vacuna' ? ' pc-vacuna' : '') + (it.tipo === 'fase' ? ' lt-fase' : '') + (it.dato && it.dato.quimico ? ' pc-quimico' : '')} data-item={it.id} tabIndex={-1}>
      <span class="lt-cuando">{atrasada ? <span class="chip chip-rojo">Atrasada</span> : sinDato ? <span class="chip chip-ambar">Sin dato</span> : it.semana === null ? '—' : 'sem. ' + formatoNumero(it.semana)}</span>
      <span class="lt-punto" aria-hidden="true">
        <span class={'lt-bola' + (hecho ? ' lt-bola-hecha' : atrasada ? ' lt-bola-atraso' : '')}>{hecho ? <Icono nombre="check" /> : null}</span>
        <span class="lt-hilo" />
      </span>
      <div class="lt-cuerpo">
        <b class="lt-titulo-fila">{titulo}</b>
        <span class="lt-detalle">{detalle}</span>
        {cuerpo}
        {acciones}
      </div>
    </li>
  );
}

export function LineaTiempo({ lote, tareas, vacunas, hoy }: { lote: any; tareas: any[]; vacunas: any[]; hoy: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [verHechas, setVerHechas] = useState(abiertos.has(clave(lote, 'hechas')));
  const [, volver] = useState(0);
  useEffect(() => { if (ref.current) PlanCiclo.montar(ref.current); });   // el foco vuelve al control tocado tras redibujar
  const activo = lote.estado === 'activo';
  const lt = lineaTiempo(lote, tareas, vacunas, hoy);
  const g = typeof GENETICAS !== 'undefined' ? GENETICAS.find((x: any) => x.id === lote.genetica) || null : null;
  const modo = g ? modoDe(g) : null;
  const ret = PlanCiclo.textoRetiro(retiroVigente(tareas, [], hoy)), etq = avisosEtiqueta(tareas, hoy, modo);
  const fila = (it: any) => <Fila key={it.id} it={it} lote={lote} activo={activo} modo={modo} hoy={hoy} />;

  const antes = lt.filas.filter((i) => i.fecha !== null && i.fecha < hoy), despues = lt.filas.filter((i) => !(i.fecha !== null && i.fecha < hoy));
  const visibles = despues.slice(0, FUTURAS), resto = despues.slice(FUTURAS);
  const hay = lt.filas.length > 0 || lt.rutina.length > 0 || lt.hechas.length > 0;
  const alternarHechas = () => {
    const k = clave(lote, 'hechas'), abre = !verHechas;
    if (abre) abiertos.add(k); else abiertos.delete(k);
    setVerHechas(abre);
  };
  const nH = lt.hechas.length;

  return (
    <div class="lt-tiempo" ref={ref}>
      {ret.length ? (
        <div class="pc-retiro" role="note">
          <Html tag="span" html={Ilustracion('san-retiro', { tamano: 'mini' })} />
          <div>{ret.map((x: string, i: number) => <p key={i}><b>{x}</b></p>)}<p>Por productos aplicados en este lote, contado desde el último día de tratamiento registrado (el día indicado incluido).</p></div>
        </div>
      ) : null}
      {etq.length ? (
        <div class="pc-etiqueta" role="note">
          <Html tag="span" html={Ilustracion('al-etiqueta', { tamano: 'mini' })} />
          <div>{etq.map((a, i) => <p key={i}><b>{a.texto}</b></p>)}<p>Este producto no trae retiro en la lista. Si la etiqueta trae días de retiro, anótalos con «Hecho» en esa tarea.</p></div>
        </div>
      ) : null}
      {!activo ? <p class="pc-solo-lectura">Lote cerrado: el plan es de solo lectura.</p> : null}
      {!hay ? <p class="pantalla-texto">Aún no hay tareas en el plan{activo ? '. Usa «Agregar tarea» para elegir del catálogo o escribir una propia.' : '.'}</p> : null}
      {nH ? (
        <button type="button" class="btn btn-secundario lt-ver-hechas" data-accion="lt-ver-hechas" aria-expanded={verHechas ? 'true' : 'false'} aria-controls="lt-hechas" onClick={alternarHechas}>
          <Icono nombre="plegar" /><span class="btn-texto">{verHechas ? 'Ocultar las tareas hechas' : `Ver ${formatoNumero(nH)} ${nH === 1 ? 'tarea hecha' : 'tareas hechas'}`}</span>
        </button>
      ) : null}
      {nH && verHechas ? <ol class="lt-linea lt-hechas" id="lt-hechas">{lt.hechas.map(fila)}</ol> : null}
      <ol class="lt-linea pc-plan">
        {antes.map(fila)}
        <li class="lt-fila lt-hoy" aria-current="date">
          <span class="lt-cuando">Hoy</span>
          <span class="lt-punto" aria-hidden="true"><span class="lt-bola lt-bola-hoy" /><span class="lt-hilo" /></span>
          <div class="lt-cuerpo">
            <b class="lt-titulo-fila">{PlanCiclo.diaTxt(hoy)}</b>
            {lt.rutina.length ? (
              <Plegable lote={lote} id="rutina" clase="plegable" resumen={<>Rutina de cada día <span class="num">({formatoNumero(lt.rutina.length)})</span></>}
                hijos={<ol class="lt-linea lt-rutina">{lt.rutina.map(fila)}</ol>} />
            ) : null}
          </div>
        </li>
        {visibles.map(fila)}
        {resto.length ? (
          <li class="lt-mas">
            <Plegable lote={lote} id="mas" clase="plegable" resumen={`Ver ${formatoNumero(resto.length)} más`} hijos={<ol class="lt-linea lt-linea-int">{resto.map(fila)}</ol>} onAbrir={() => volver((n) => n + 1)} />
          </li>
        ) : null}
      </ol>
      {lt.quitadas.length ? (
        <Plegable lote={lote} id="quitadas" clase="pc-quitadas" resumen={<>Quitadas <span class="num">({formatoNumero(lt.quitadas.length)})</span></>}
          hijos={<ol class="lt-linea lt-linea-int">{lt.quitadas.map(fila)}</ol>} />
      ) : null}
      {g && vacunas.length ? <Html html={BotonFuente(fuentesVacunasPara(g, modoDe(g)), 'el calendario de vacunas')} /> : null}
      {activo ? (
        <button type="button" class="lt-fab" data-foco="fab" data-accion="pc-agregar" data-id={lote.id}>
          <Icono nombre="mas" /><span>Agregar tarea</span>
        </button>
      ) : null}
    </div>
  );
}
