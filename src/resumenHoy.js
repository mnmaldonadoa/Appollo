/* =========================================================================
   APPOLLO · Resumen de Hoy y avisos de 6:00 y 14:00 (puros: sin DOM, sin almacenamiento)
   Se apoyan en tareasDeHoy y hoyLocal (hoy.js, calc.js).
   ResumenHoy{v:1, fecha, generado, sinLotes, pendientes, urgentes, total,
              protagonista:{titulo, detalle, gravedad}|null, tareas:[{titulo, gravedad}] (hasta 5, en orden de importancia), momentos:{manana, mediodia, tarde}, todoHecho}
   Aviso{id, at:Date, titulo, cuerpo}
   El resumen es JSON puro (sin Date): lo lee el widget de Android.
   ========================================================================= */

/* Corta a n caracteres: si no cabe, n-1 y «…». */
function _cortarResumen(s, n) {
  s = String(s == null ? '' : s);
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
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
  r.tareas = pend.map((t, i) => ({ t, i })).sort((a, b) => rango(a.t) - rango(b.t) || a.i - b.i).slice(0, 5)
    .map(x => ({ titulo: _cortarResumen(x.t.titulo, 60), gravedad: x.t.gravedad === 'rojo' || x.t.gravedad === 'ambar' ? x.t.gravedad : null }));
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
