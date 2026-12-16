/* =========================================================================
   APPOLLO · Resumen de Hoy y avisos de 6:00 y 14:00 (puros: sin DOM, sin almacenamiento)
   Se apoyan en tareasDeHoy y hoyLocal (hoy.js, calc.js).
   ResumenHoy{v:1, fecha, generado, sinLotes, pendientes, urgentes, total,
              protagonista:{titulo, detalle, gravedad}|null, tareas:[{titulo, corto, icono, gravedad}] (hasta 12, en orden de importancia; corto = frase breve del widget, icono = clave de escena), momentos:{manana, mediodia, tarde}, todoHecho}
   Aviso{id, at:Date, titulo, cuerpo}
   El resumen es JSON puro (sin Date): lo lee el widget de Android.
   ========================================================================= */

/* Corta a n caracteres: si no cabe, n-1 y «…». */
function _cortarResumen(s, n) {
  s = String(s == null ? '' : s);
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}


/* Frases cortas del widget: no hay sitio para el detalle de la app. Primera regla que calza gana (por el id de la labor del catálogo). */
const _CORTO_LABOR = [
  [/^lle-precalentar/, 'Precalentar el galpón'], [/^lle-lineas-agua|^agua-bebederos/, 'Limpiar bebederos'], [/^lle-cama/, 'Poner cama nueva'],
  [/^lle-alimento/, 'Alimento sobre papel'], [/^lle-buche/, 'Revisar el buche'], [/^lle-temperatura|^amb-temperatura/, 'Tomar temperatura'],
  [/^lle-tetinas/, 'Activar bebederos'], [/^lle-retiro/, 'Retirar apoyos'], [/^lle-mortalidad|^mor-meta/, 'Revisar mortalidad'],
  [/^amb-ventilacion/, 'Revisar ventilación'], [/^amb-luz/, 'Ajustar la luz'], [/^amb-circulos/, 'Abrir círculos de cría'],
  [/^amb-galpon-completo/, 'Abrir todo el galpón'], [/^amb-perchas/, 'Poner perchas'], [/^amb-no-manipular/, 'No manipular aves'],
  [/^amb-traslado/, 'Trasladar pollitas'], [/^amb-nidos/, 'Preparar nidos'], [/^amb-pastoreo/, 'Cambiar de potrero'],
  [/^ali-peso|^reg-peso-huevo/, 'Pesar'], [/^ali-ayuno/, 'Retirar el alimento'], [/^ali-acceso/, 'Revisar comederos'],
  [/^ali-/, 'Cambiar de alimento'], [/^sel-pico-vitk/, 'Vitamina K en el agua'], [/^sel-pico/, 'Despique'], [/^sel-machos/, 'Sacar machos'],
  [/^sel-emplume/, 'Revisar emplume'], [/^sel-clasificar/, 'Separar por peso'], [/^sel-diaria-carne/, 'Retirar aves enfermas'],
  [/^sel-diaria/, 'Sacar aves heridas'], [/^lim-vacio/, 'Vacío sanitario'], [/^lim-pediluvio/, 'Cambiar pediluvio'], [/^lim-visitas/, 'Control de visitas'],
  [/^lim-ropa/, 'Ropa y botas'], [/^lim-cama/, 'Revisar la cama'], [/^lim-separar/, 'No mezclar aves'],
  [/^qui-desinfeccion/, 'Desinfectar el galpón'], [/^agua-purga/, 'Purgar líneas de agua'], [/^agua-analisis/, 'Analizar el agua'],
  [/^agua-cloro/, 'Apagar el clorador'], [/^reg-diario/, 'Anotar el registro'], [/^reg-tratamientos/, 'Anotar tratamientos'],
  [/^reg-cloro-ph/, 'Medir cloro y pH'], [/^reg-heces/, 'Muestra de heces'], [/^reg-recoger-huevos/, 'Recoger huevos'], [/^reg-plano-cebos/, 'Plano de cebos'],
  [/^pla-franja/, 'Franja de grava'], [/^pla-alimento/, 'Guardar el alimento'], [/^pla-malla/, 'Poner malla'], [/^pla-estiercol/, 'Sacar el estiércol'],
  [/^pla-acaros/, 'Buscar ácaros'], [/^mor-retirar/, 'Retirar aves muertas'], [/^mor-compostera/, 'Preparar compostera'], [/^mor-alerta/, 'Avisar a Agrocalidad'],
  [/^qui-despara/, 'Desparasitar'], [/^qui-piojos/, 'Tratar piojos y ácaros'], [/^qui-acaro-rojo-vacio/, 'Tratar galpón vacío'], [/^qui-acaro-rojo/, 'Tratar ácaro rojo'],
  [/^qui-cocci-(amprolio|toltrazuril)/, 'Tratar coccidiosis'], [/^qui-cocci/, 'Prevenir coccidiosis'], [/^qui-roedores/, 'Revisar cebos'],
  [/^qui-moscas/, 'Controlar moscas'], [/^qui-larvicida/, 'Larvicida en alimento'], [/^qui-escarabajos/, 'Tratar la cama'],
];
const _MAX_CORTO = 22;   // cabe en una línea del widget (unos 190 dp de texto a 16 sp)

/* Frase breve de una tarea de Hoy para el widget (<= 22 caracteres). Mira el dato; nunca inventa un texto distinto de la tarea. */
function textoCortoWidget(t, datos) {
  const pt = t.tareaId ? (datos.planTareas || []).find(x => x.id === t.tareaId) : null;
  const cat = pt && pt.catalogoId ? _CORTO_LABOR.find(r => r[0].test(pt.catalogoId)) : null;
  if (cat) return cat[1];
  const id = String(t.id || ''), tit = String(t.titulo || '');
  if (id.indexOf('mortalidad') === 0) return 'Mortalidad alta';
  if (id.indexOf('retiro') === 0) { const m = /^No vender (.+?) hasta el (\S+)/.exec(tit); return _cortarResumen(m ? 'No vender ' + m[1] : 'Retiro: no vender', _MAX_CORTO); }
  if (id.indexOf('etiqueta') === 0) return 'Revisar la etiqueta';
  if (id.indexOf('inventario') === 0) { const n = tit.split(':')[0]; return _cortarResumen('Poco ' + n.charAt(0).toLowerCase() + n.slice(1), _MAX_CORTO); }
  if (id.indexOf('postura') === 0) return 'Postura bajó';
  if (id.indexOf('vacunas-sin-dato') === 0) return 'Vacunas sin dato';
  if (id.indexOf('vacuna') === 0 || t.vacunaId) { const m = /^Vacuna (.+?)(?: ·|:|$)/.exec(tit); return _cortarResumen('Vacuna ' + (m ? m[1] : ''), _MAX_CORTO).trim(); }
  if (id.indexOf('plan-atrasadas') === 0) return 'Tareas atrasadas';
  if (id.indexOf('elegir-plan') === 0) return 'Elegir tareas';
  if (t.tipo === 'registro') return _cortarResumen(tit, _MAX_CORTO);
  // Labor propia (sin catálogo): lo que va después de «Cada día:» o del primer «:», cortado
  const resto = tit.indexOf(': ') > 0 && tit.indexOf(': ') < 40 ? tit.slice(tit.indexOf(': ') + 2) : tit;
  return _cortarResumen(resto.charAt(0).toUpperCase() + resto.slice(1), _MAX_CORTO);
}

/* Ícono (clave de escena) de una tarea para el widget: el de la app o, si no tiene (p. ej. el despique), la libreta neutra. */
function iconoCortoWidget(t, datos) {
  const k = typeof escenaDeTareaHoy === 'function' ? escenaDeTareaHoy(t, datos) : null;
  if (k) return k;
  return String(t.id || '').indexOf('plan-atrasadas') === 0 || String(t.id || '').indexOf('elegir-plan') === 0 ? 'al-plan' : 'man-registros';
}

function resumenHoy(datos, ahora) {
  const r = { v: 1, fecha: hoyLocal(ahora), generado: ahora.toISOString(), sinLotes: false, pendientes: 0, urgentes: 0, total: 0,
    protagonista: null, tareas: [], momentos: { manana: 0, mediodia: 0, tarde: 0 }, todoHecho: false };
  if (!datos.lotes.some(l => l.estado === 'activo')) { r.sinLotes = true; return r; }
  const h = tareasDeHoy(datos, ahora);
  const cuenta = t => !t.suave && !t.avisoPlan;
  const lista = (h.protagonista ? [h.protagonista] : []);
  for (const m of h.momentos) {
    for (const t of m.tareas) lista.push(t);
    r.momentos[m.id] = m.tareas.filter(t => cuenta(t) && !t.hecha).length;
  }
  const contables = lista.filter(cuenta);
  const pend = contables.filter(t => !t.hecha);
  r.pendientes = pend.length;
  r.urgentes = pend.filter(t => t.gravedad === 'rojo').length;
  r.total = contables.length;
  r.todoHecho = h.todoHecho;
  // Lista del widget, por importancia: primero lo urgente (rojo: alertas críticas), luego lo que pide atención (ámbar) y al final el resto;
  // dentro de cada grupo se respeta el orden de Hoy (la protagonista va primero). Usa los mismos datos de tareasDeHoy.
  const rango = t => (t.gravedad === 'rojo' ? 0 : t.gravedad === 'ambar' ? 1 : 2);
  r.tareas = pend.map((t, i) => ({ t, i })).sort((a, b) => rango(a.t) - rango(b.t) || a.i - b.i).slice(0, 12)
    .map(x => ({ titulo: _cortarResumen(x.t.titulo, 60), corto: textoCortoWidget(x.t, datos), icono: iconoCortoWidget(x.t, datos), gravedad: x.t.gravedad === 'rojo' || x.t.gravedad === 'ambar' ? x.t.gravedad : null }));
  const p = h.protagonista;
  if (p && cuenta(p) && !p.hecha) r.protagonista = { titulo: _cortarResumen(p.titulo, 80), detalle: _cortarResumen(p.detalle, 80), gravedad: p.gravedad === 'rojo' || p.gravedad === 'ambar' ? p.gravedad : null };
  return r;
}

/* Las próximas cuatro horas 6:00 y 14:00 (estrictamente después de `ahora`); sin aviso si esa franja no tendría tareas pendientes. */
function avisosDeHoy(datos, ahora) {
  const out = [];
  [[6, 601, 'Tareas de hoy'], [14, 1401, 'Tareas de la tarde']].forEach(f => {
    let k = 0;
    for (let d = 0; d < 4 && k < 2; d++) {
      const at = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + d, f[0], 0, 0, 0);
      if (at.getTime() <= ahora.getTime()) continue;
      const id = f[1] + k;
      k++;
      const r = resumenHoy(datos, at);
      if (r.pendientes === 0) continue;
      const n = r.pendientes, p = r.protagonista, cola = p ? ': ' + p.titulo : '';
      const cuerpo = f[0] === 6 ? (n === 1 ? '1 tarea para hoy' : n + ' tareas para hoy') + cola : (n === 1 ? 'Queda 1 tarea' : 'Quedan ' + n + ' tareas') + cola;
      out.push({ id, at, titulo: f[2], cuerpo });
    }
  });
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}
