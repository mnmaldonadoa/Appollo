/* =========================================================================
   APPOLLO · Servicio Plan (plan del ciclo): operaciones sobre planTareas con Deshacer.
   Script plano: define el global Plan. Todas las operaciones son async. Fechas locales 'YYYY-MM-DD'.
   Las escrituras se encolan (una a la vez) para que dos llamadas seguidas no dupliquen filas.
   Operaciones de escritura sobre un lote cerrado -> {mensaje:'El lote está cerrado'} sin tocar nada.
   Las que se pueden deshacer devuelven una función async que restaura las filas previas.
   noPostura: crearInicial y agregarCatalogo nunca las ponen en un lote de postura (también lo filtra la vista).
   marcarHecha en un químico: la fecha es el último día de tratamiento; se puede repetir en una tarea ya hecha para
   anotar el último día real, y acepta etiquetaHuevoDias / etiquetaCarneDias (0-365, opcionales) que se guardan en la hecha.
   ========================================================================= */
const Plan = (function () {
  'use strict';
  const CERRADO = { mensaje: 'El lote está cerrado' };
  const copia = o => JSON.parse(JSON.stringify(o));
  const masDias = (f, n) => { const d = fechaADate(f); d.setDate(d.getDate() + n); return hoyLocal(d); };
  const no = mensaje => ({ mensaje });
  const cerrado = l => !l || l.estado === 'cerrado';
  const ahora = () => new Date().toISOString();

  let cola = Promise.resolve();
  const serie = fn => { const p = cola.then(fn); cola = p.catch(() => { /* la cola sigue */ }); return p; };

  /* noPostura en un lote de postura: -> mensaje de rechazo, o '' si se puede usar. */
  const bloqueo = (t, modo) => (bloqueadaEnModo(t, modo) ? motivoBloqueo(t) : '');
  const modoLote = lote => { const g = typeof GENETICAS !== 'undefined' && lote ? GENETICAS.find(x => x.id === lote.genetica) : null; return g ? modoDe(g) : null; };

  const fechaBaseDe = lote => masDias(lote.fechaLlegada, -(Number(lote.edadLlegadaDias) || 0));

  function filaCatalogo(lote, t) {
    const f = { loteId: lote.id, origen: 'catalogo', catalogoId: t.id, categoria: t.categoria, titulo: t.titulo, detalle: t.detalle || '',
      desdeDia: t.desdeDia, fechaBase: fechaBaseDe(lote), estado: 'activa', hechas: [], creado: ahora() };
    if (t.cadaDias != null) f.cadaDias = t.cadaDias;
    if (t.hastaDia != null) f.hastaDia = t.hastaDia;
    if (t.quimico) f.quimico = copia(t.quimico); // copia: el retiro sigue valiendo aunque cambie el catálogo
    return f;
  }

  /* Carga la fila y su lote; devuelve {t, lote} o {mensaje}. */
  async function cargar(tareaId) {
    const t = await DB.obtener('planTareas', tareaId);
    if (!t) return no('La tarea ya no existe');
    const lote = await DB.obtener('lotes', t.loteId);
    if (!lote) return no('El lote ya no existe');
    if (cerrado(lote)) return CERRADO;
    return { t, lote };
  }
  const restaurar = previo => async () => { await DB.guardar('planTareas', previo); };

  const listar = loteId => DB.listar('planTareas', { loteId });

  function crearInicial(lote, genetica, modo, ids) {
    return serie(async () => {
      if (cerrado(lote)) return CERRADO;
      const hoy = hoyLocal(), quiere = new Set(Array.isArray(ids) ? ids : []), edad = edadDias(lote, hoy), out = [];
      const llegadaE = Number(lote.edadLlegadaDias) || 0;
      const existentes = await listar(lote.id);
      for (const t of tareasDelCatalogo(genetica, modo)) {
        if (!quiere.has(t.id)) continue;
        if (bloqueo(t, modo)) continue; // noPostura en postura: nunca entra
        if (t.hastaDia != null && t.hastaDia < edad) continue;
        if (!sugeribleAlLlegar(t, llegadaE)) continue; // única que ya pasó antes de la llegada
        if (existentes.some(e => e.catalogoId === t.id)) continue;
        const f = filaCatalogo(lote, t);
        // Repetitiva cuya serie empezó antes de que existiera este plan (antes de la llegada o antes de hoy): la primera
        // ocurrencia es la primera de su serie en o después de max(llegada, hoy). Nunca queda una `proxima` pasada,
        // y el plan recién creado no trae atrasadas de días en que no existía (ni aves ni plan).
        if (Number(f.cadaDias) > 0) {
          const inicio = masDias(f.fechaBase, Number(f.desdeDia) || 0);
          const desde = fechaValida(lote.fechaLlegada) && lote.fechaLlegada > hoy ? lote.fechaLlegada : hoy;
          if (inicio < desde) {
            const d = Math.round((fechaADate(desde) - fechaADate(inicio)) / 86400000);
            f.proxima = masDias(inicio, Math.ceil(d / f.cadaDias) * f.cadaDias);
          }
        }
        out.push(await DB.guardar('planTareas', f));
      }
      return out;
    });
  }

  function agregarCatalogo(lote, catalogoId) {
    return serie(async () => {
      if (cerrado(lote)) return CERRADO;
      const t = CATALOGO.find(x => x.id === catalogoId);
      if (!t) return no('Esa tarea no existe en el catálogo');
      const b = bloqueo(t, modoLote(lote));
      if (b) return no(b);
      const previa = (await listar(lote.id)).find(f => f.catalogoId === catalogoId);
      if (previa) {
        if (previa.estado === 'activa') return previa;
        const f = Object.assign({}, previa, { estado: 'activa' });
        delete f.quitadaEn;
        return DB.guardar('planTareas', f);
      }
      return DB.guardar('planTareas', filaCatalogo(lote, t));
    });
  }

  function agregarPropia(lote, datos) {
    return serie(async () => {
      if (cerrado(lote)) return CERRADO;
      const v = validarTareaPropia(datos);
      if (v.mensaje) return v;
      const f = Object.assign({ loteId: lote.id, estado: 'activa', hechas: [], creado: ahora() }, v.tarea);
      return { tarea: await DB.guardar('planTareas', f) };
    });
  }

  function cambiarEstado(tareaId, quitar) {
    return serie(async () => {
      const c = await cargar(tareaId);
      if (c.mensaje) return c;
      const previo = copia(c.t), f = copia(c.t);
      if (quitar) { f.estado = 'quitada'; f.quitadaEn = ahora(); } else { f.estado = 'activa'; delete f.quitadaEn; }
      await DB.guardar('planTareas', f);
      return restaurar(previo);
    });
  }
  const quitar = id => cambiarEstado(id, true);
  const reactivar = id => cambiarEstado(id, false);

  function marcarHecha(tareaId, opciones) {
    return serie(async () => {
      const c = await cargar(tareaId);
      if (c.mensaje) return c;
      const o = opciones || {}, fecha = o.fecha === undefined || o.fecha === null || o.fecha === '' ? hoyLocal() : o.fecha;
      if (c.t.estado === 'quitada') return no('La tarea está quitada: reactívala primero');
      const datos = { tareaId: c.t.id, titulo: c.t.titulo };
      const producto = typeof o.producto === 'string' ? o.producto.trim() : '';
      if (producto) datos.producto = producto;
      // Químicos: días de retiro según la etiqueta (opcionales, 0-365); mandan sobre el catálogo en retiroVigente.
      const etiqueta = {};
      if (c.t.quimico) {
        for (const k of ['etiquetaHuevoDias', 'etiquetaCarneDias']) {
          const e = diasEtiqueta(o[k]);
          if (e.mensaje) return no(e.mensaje);
          if (e.valor !== null) { etiqueta[k] = e.valor; datos[k] = e.valor; }
        }
      }
      const v = validarRegistro('plan', datos, c.lote, [], fecha);
      if (!v.ok) return no(v.mensaje);
      const previo = copia(c.t), f = copia(c.t);
      const h = Object.assign({ fecha }, etiqueta);
      const nota = typeof o.nota === 'string' ? o.nota.trim() : '';
      if (nota) h.nota = nota;
      if (producto) h.producto = producto;
      f.hechas = (f.hechas || []).concat([h]);
      delete f.proxima; // la fecha movida ya cumplió su papel
      let reg = null;
      try {
        reg = await DB.guardar('registros', { loteId: c.t.loteId, fecha, tipo: 'plan', datos, creado: ahora() });
        await DB.guardar('planTareas', f);
      } catch (e) {
        if (reg) { try { await DB.borrar('registros', reg.id); } catch (x) { /* sigue */ } }
        throw e;
      }
      return async () => { await DB.borrar('registros', reg.id); await DB.guardar('planTareas', previo); };
    });
  }

  /* Quita la hecha del día `fecha` (casilla de «Rutina de hoy» desmarcada) y su registro de tipo plan; deshacer las devuelve. */
  function desmarcarHecha(tareaId, fecha) {
    return serie(async () => {
      const c = await cargar(tareaId);
      if (c.mensaje) return c;
      const f = copia(c.t), previo = copia(c.t);
      f.hechas = (f.hechas || []).filter(h => h.fecha !== fecha);
      if (f.hechas.length === (c.t.hechas || []).length) return no('Esa tarea no está hecha ese día');
      const regs = (await DB.listar('registros', { loteId: c.t.loteId, tipo: 'plan' }))
        .filter(r => r.fecha === fecha && r.datos && r.datos.tareaId === c.t.id).map(copia);
      await DB.guardar('planTareas', f);
      for (const r of regs) await DB.borrar('registros', r.id);
      return async () => { await DB.guardar('planTareas', previo); for (const r of regs) await DB.guardar('registros', r); };
    });
  }

  function mover(tareaId, nuevaFecha) {
    return serie(async () => {
      const c = await cargar(tareaId);
      if (c.mensaje) return c;
      if (!fechaValida(nuevaFecha)) return no('La fecha no es válida');
      if (c.t.estado === 'quitada') return no('La tarea está quitada: reactívala primero');
      const previo = copia(c.t), f = copia(c.t);
      f.fechaBase = masDias(nuevaFecha, -(Number(f.desdeDia) || 0));
      if (Number(f.cadaDias) > 0) f.proxima = nuevaFecha; // las repetitivas con hechas se rigen por `proxima`
      if (proximaFecha(f, hoyLocal()) !== nuevaFecha) return no('No se puede mover esta tarea a esa fecha');
      await DB.guardar('planTareas', f);
      return restaurar(previo);
    });
  }

  /* Cambia el título y el detalle (nota) de una tarea activa. No toca fechas, hechas ni el químico. */
  function editar(tareaId, datos) {
    return serie(async () => {
      const c = await cargar(tareaId);
      if (c.mensaje) return c;
      if (c.t.estado === 'quitada') return no('La tarea está quitada: reactívala primero');
      const o = datos || {};
      const titulo = typeof o.titulo === 'string' ? o.titulo.trim() : '';
      const detalle = typeof o.detalle === 'string' ? o.detalle.trim() : '';
      if (!titulo) return no('Escribe un título para la tarea');
      if (titulo.length > 80) return no('El título admite hasta 80 caracteres');
      if (detalle.length > 500) return no('La nota admite hasta 500 caracteres');
      const previo = copia(c.t), f = copia(c.t);
      f.titulo = titulo; f.detalle = detalle;
      await DB.guardar('planTareas', f);
      return restaurar(previo);
    });
  }

  function borrarDeLote(loteId) {
    return serie(async () => {
      for (const f of await listar(loteId)) await DB.borrar('planTareas', f.id);
    });
  }

  return { crearInicial, agregarCatalogo, agregarPropia, quitar, reactivar, marcarHecha, desmarcarHecha, mover, editar, listar, borrarDeLote };
})();
