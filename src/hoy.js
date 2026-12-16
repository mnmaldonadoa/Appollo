/* =========================================================================
   APPOLLO · Tareas de hoy (puras: sin DOM, sin almacenamiento)
   Junta alertas, rutina, labores del plan y registros del día por momento del día.
   TareaHoy{id, tipo:'alerta'|'rutina'|'plan'|'registro', loteId, titulo, detalle, hecha,
            gravedad:'rojo'|'ambar'|'info'|null, accion:{etiqueta, ruta}|null, tareaId?, registro?}
   ========================================================================= */

const MOMENTOS_HOY = [
  { id: 'manana', titulo: 'Mañana', desde: '5:00', hasta: '11:00' },
  { id: 'mediodia', titulo: 'Mediodía', desde: '11:00', hasta: '14:00' },
  { id: 'tarde', titulo: 'Tarde', desde: '14:00', hasta: '19:00' }
];

/* Momento según la hora LOCAL: 5:00-10:59 mañana, 11:00-13:59 mediodía, 14:00-18:59 tarde, el resto noche. */
function momentoDeHora(ahora) {
  const h = ahora.getHours();
  return h >= 5 && h < 11 ? 'manana' : h >= 11 && h < 14 ? 'mediodia' : h >= 14 && h < 19 ? 'tarde' : 'noche';
}

/* Momento de una labor: el suyo si es válido; si no, por categoría (registros y mortalidad, por la tarde). */
function momentoDeTarea(t) {
  const ids = ['manana', 'mediodia', 'tarde'];
  if (t && ids.includes(t.momento)) return t.momento;
  const cat = t && t.categoria;
  return cat === 'registros' || cat === 'mortalidad' ? 'tarde' : 'manana';
}

/* ¿La tarea del plan es el pesaje del lote? (ej. «ali-peso-carne»; «ali-peso-postura» no entra: el lote de carne no la lleva). */
const _esPeso = t => String(t.catalogoId || '').indexOf('ali-peso') === 0;

/* Hora local (0-23) del registro según su último sello: `editado` (Sumar/Reemplazar) o, si no hay, `creado` (ISO); null si no hay o no es válido. */
function _horaDeRegistro(r) {
  const sello = r && (r.editado || r.creado);
  const d = sello ? new Date(sello) : null;
  return d && !isNaN(d.getTime()) ? d.getHours() : null;
}

/* Registros del día de un lote: Recoger huevos (postura; mañana y tarde), Anotar muertes y alimento (tarde), Pesar aves (carne, día de peso). */
function _registrosDeHoy(datos, hoy, tareasPeso) {
  const out = [], regs = datos.registros || [];
  for (const l of datos.lotes) {
    if (l.estado !== 'activo') continue;
    const g = GENETICAS.find(x => x.id === l.genetica);
    const modo = g ? modoDe(g) : 'huevos'; // genética desconocida: se tratan como postura (lo más común en granja chica)
    const hoyL = tipo => regs.filter(r => r.loteId === l.id && r.fecha === hoy && r.tipo === tipo);
    const mk = (id, momento, titulo, registro, hecha) => ({ momento, tarea: { id: id + '-' + l.id, tipo: 'registro', loteId: l.id,
      titulo, detalle: l.nombre, hecha, gravedad: null, accion: null, registro } });
    if (modo === 'huevos') {
      const hu = hoyL('huevos');
      // Registrar guarda un solo registro por lote/día/tipo: una segunda entrada lo edita, así que la tarde se ve por la hora del último sello.
      const tardia = hu.some(r => { const h = _horaDeRegistro(r); return h !== null && h >= 14; });
      out.push(mk('reg-huevos-manana', 'manana', 'Recoger huevos', 'huevos', hu.length > 0));
      out.push(mk('reg-huevos-tarde', 'tarde', 'Recoger huevos', 'huevos', tardia));
    }
    out.push(mk('reg-muertes', 'tarde', 'Anotar muertes', 'muertes', hoyL('mortalidad').length > 0));
    out.push(mk('reg-alimento', 'tarde', 'Anotar alimento', 'alimento', hoyL('alimento').length > 0));
    if (modo === 'carne' && tareasPeso.some(t => t.loteId === l.id)) {
      out.push(mk('reg-peso', 'manana', 'Pesar aves', 'peso', hoyL('peso').length > 0));
    }
  }
  return out;
}

/* -> { protagonista, momentos:[{id, titulo, desde, hasta, tareas}], todoHecho } */
function tareasDeHoy(datos, ahora) {
  const hoy = hoyLocal(ahora);
  const activos = new Map(datos.lotes.filter(l => l.estado === 'activo').map(l => [l.id, l]));
  const plan = new Map((datos.planTareas || []).map(t => [t.id, t]));
  const items = []; // {momento, tarea}
  const vistas = new Set(); // tareaId ya puestas: una labor sale una sola vez

  // Pesaje de hoy (lotes de carne): sale como registro, no como rutina.
  const tareasPeso = (datos.planTareas || []).filter(t => activos.has(t.loteId) && t.estado === 'activa' && _esPeso(t) && estadoTarea(t, hoy) === 'hoy'
    && (() => { const g = GENETICAS.find(x => x.id === (activos.get(t.loteId) || {}).genetica); return g && modoDe(g) === 'carne'; })());

  // Alertas (sin las informativas). Con tareaId son labores del plan; las demás van a Mañana.
  for (const a of generarAlertas(datos, ahora)) {
    if (a.gravedad === 'info' || (a.loteId && !activos.has(a.loteId))) continue;
    const t = a.tareaId ? plan.get(a.tareaId) : null;
    if (a.tareaId) { if (vistas.has(a.tareaId)) continue; vistas.add(a.tareaId); }
    items.push({ momento: t ? momentoDeTarea(t) : 'manana', tarea: { id: a.id, tipo: t ? 'plan' : 'alerta', loteId: a.loteId || '',
      titulo: t ? t.titulo : (a.loteId ? a.texto.split(' · ' + activos.get(a.loteId).nombre).join('') : a.texto), detalle: a.loteId ? activos.get(a.loteId).nombre : '', hecha: false, gravedad: a.gravedad, accion: a.accion || null,
      ...(a.tareaId ? { tareaId: a.tareaId } : {}), ...(t && t.quimico ? { quimico: true } : {}),
      ...(a.tipo === 'vacuna' && String(a.id).indexOf('vacuna-') === 0 ? { vacunaId: String(a.id).slice(7) } : {}),
      ...(a.tipo === 'retiro' ? { retiro: true } : {}),
      // Guía «Ver qué hacer» (src/recomendaciones.js): solo las alertas que no son una labor del plan.
      ...(!t && typeof claveRecomendacion === 'function' && claveRecomendacion(a) ? { guia: claveRecomendacion(a), alertaTipo: a.tipo, ...(Number.isFinite(a.medida) ? { medida: a.medida } : {}) } : {}) } });
  }
  // Rutina del día (con casillas).
  for (const r of rutinaDeHoy(datos, hoy)) {
    if (vistas.has(r.tareaId) || tareasPeso.some(t => t.id === r.tareaId)) continue;
    vistas.add(r.tareaId);
    items.push({ momento: momentoDeTarea(plan.get(r.tareaId)), tarea: { id: 'rutina-' + r.tareaId, tipo: 'rutina', loteId: r.loteId,
      titulo: r.titulo, detalle: (activos.get(r.loteId) || {}).nombre || '', hecha: r.hecha, gravedad: null, accion: null, tareaId: r.tareaId,
      ...((plan.get(r.tareaId) || {}).quimico ? { quimico: true } : {}) } });
  }
  // Labores del plan (no rutina) hechas hoy y que ya no salen como alerta: van tachadas, nunca de protagonista.
  for (const t of datos.planTareas || []) {
    if (vistas.has(t.id) || !activos.has(t.loteId) || t.estado !== 'activa' || !(t.hechas || []).some(h => h.fecha === hoy)) continue;
    vistas.add(t.id);
    const l = activos.get(t.loteId);
    items.push({ momento: momentoDeTarea(t), tarea: { id: 'plan-hecha-' + t.id, tipo: 'plan', loteId: t.loteId, titulo: t.titulo, detalle: l.nombre,
      hecha: true, gravedad: null, accion: { etiqueta: 'Ver plan', ruta: '#/lote/' + l.id + '/tiempo' }, tareaId: t.id, ...(t.quimico ? { quimico: true } : {}) } });
  }
  // Registros del día.
  for (const x of _registrosDeHoy(datos, hoy, tareasPeso)) items.push(x);
  // Respaldo: aviso suave (informativo) que no tiene otro sitio desde que no hay pantalla de Alertas. Nunca es protagonista.
  for (const a of alertaRespaldo(datos, hoy)) {
    items.push({ momento: 'manana', tarea: { id: a.id, tipo: 'alerta', loteId: '', titulo: a.texto, detalle: '', hecha: false, gravedad: 'info',
      accion: a.accion, suave: true } });
  }
  // Lote activo sin ninguna labor del plan: aviso para elegirlas después de los registros, para no ser protagonista (a menos que ya lo haya descartado con «Ahora no»).
  const descartados = new Set(datos.planAvisados || []);
  for (const l of activos.values()) {
    if ((datos.planTareas || []).some(t => t.loteId === l.id) || descartados.has(l.id)) continue;
    items.push({ momento: 'manana', tarea: { id: 'elegir-plan-' + l.id, tipo: 'alerta', loteId: l.id, titulo: 'Elegir las tareas del ciclo', detalle: l.nombre,
      hecha: false, gravedad: 'ambar', accion: { etiqueta: 'Elegir', ruta: '#/lote/' + l.id + '/tiempo' }, avisoPlan: true } });
  }

  const momentos = MOMENTOS_HOY.map(m => ({ id: m.id, titulo: m.titulo, desde: m.desde, hasta: m.hasta,
    tareas: items.filter(x => x.momento === m.id).map(x => { const t = Object.assign({}, x.tarea); delete t.retiro; return t; }) })).filter(m => m.tareas.length);

  const todas = momentos.reduce((a, m) => a.concat(m.tareas), []);
  // Protagonista: la primera alerta roja o de retiro; si no, la primera pendiente del momento actual (de noche, Mañana);
  // si ahí no queda nada, la primera pendiente de los momentos anteriores (lo atrasado) y luego de los siguientes.
  // «Elegir las tareas del ciclo» nunca es protagonista.
  const urgente = items.find(x => x.tarea.tipo === 'alerta' && (x.tarea.gravedad === 'rojo' || x.tarea.retiro));
  let protagonista = null;
  if (urgente) protagonista = todas.find(t => t.id === urgente.tarea.id) || null;
  else {
    const ahoraId = momentoDeHora(ahora), actual = MOMENTOS_HOY.findIndex(m => m.id === (ahoraId === 'noche' ? 'manana' : ahoraId));
    const orden = MOMENTOS_HOY.map((m, i) => i).sort((x, y) => (x === actual ? -1 : y === actual ? 1 : (x < actual) === (y < actual) ? x - y : x < actual ? -1 : 1));
    for (const i of orden) {
      const m = momentos.find(x => x.id === MOMENTOS_HOY[i].id);
      protagonista = (m && m.tareas.find(t => !t.hecha && !t.avisoPlan && !t.suave)) || null;
      if (protagonista) break;
    }
  }
  // El protagonista se muestra arriba: no se repite como fila de su momento.
  const lista = protagonista ? momentos.map(m => Object.assign({}, m, { tareas: m.tareas.filter(t => t.id !== protagonista.id) })).filter(m => m.tareas.length) : momentos;
  return { protagonista, momentos: lista, todoHecho: todas.length > 0 && todas.every(t => t.hecha || t.suave) };
}
