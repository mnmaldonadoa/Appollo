/* =========================================================================
   APPOLLO · RegistroDia: guardado de los 4 registros diarios (huevos, mortalidad, alimento, peso).
   Script plano: define el global RegistroDia. Lo usan la hoja vieja de Registrar y la pantalla nueva.
   guardar() escribe (nuevo / sumar / reemplazar) y devuelve una función async que revierte exacto.
   Alimento descuenta del inventario con Inventario.descontarAlimento(kg) y guarda los kg realmente
   aplicados en datos.descontadoKg para que deshacer devuelva lo mismo (aunque el stock se recortara a 0).
   Vacuna, sanidad y venta NO pasan por aquí (se escriben en vistas/registrar.js).
   ========================================================================= */
const RegistroDia = (function () {
  'use strict';
  const TIPOS = ['huevos', 'mortalidad', 'alimento', 'peso'];
  const redondear = (x, d) => { const f = Math.pow(10, d); return Math.round(x * f) / f; };
  const copia = o => JSON.parse(JSON.stringify(o));

  /* Registro del lote, tipo y día dados (el más antiguo si hubiera varios), o null. */
  function existente(registros, loteId, tipo, fecha) {
    const l = (registros || []).filter(r => r && r.loteId === loteId && r.tipo === tipo && r.fecha === fecha)
      .sort((a, b) => String(a.creado || '').localeCompare(String(b.creado || '')));
    return l[0] || null;
  }

  function sumar(tipo, a, b) {
    const n = k => Number(a && a[k]) || 0, m = k => Number(b && b[k]) || 0;
    if (tipo === 'alimento') return { kg: redondear(n('kg') + m('kg'), 3) }; // la unidad de entrada ya no aplica a la suma
    if (tipo === 'huevos') return { cantidad: n('cantidad') + m('cantidad'), rotos: n('rotos') + m('rotos') };
    const d = { cantidad: n('cantidad') + m('cantidad') }, causa = (b && b.causa) || (a && a.causa);
    if (causa) d.causa = causa;
    return d;
  }

  /* Aplica kg al inventario vinculado; devuelve los kg realmente aplicados (0 si no hay ítem o falla). */
  async function inventario(kg) {
    if (!(Number.isFinite(kg) && kg !== 0)) return 0;
    if (typeof Inventario !== 'undefined' && Inventario && typeof Inventario.descontarAlimento === 'function') {
      try { const r = await Inventario.descontarAlimento(kg); return Number(r && r.aplicadoKg) || 0; } catch (e) { /* el registro vale aunque falle el inventario */ }
    }
    return 0;
  }
  const descontado = r => Number(r && r.datos && r.datos.descontadoKg) || 0;
  const conDescontado = (datos, kg) => { const d = Object.assign({}, datos); if (kg) d.descontadoKg = kg; else delete d.descontadoKg; return d; };

  async function guardar(p) {
    const { lote, tipo, datos, modo } = p || {};
    if (!TIPOS.includes(tipo)) throw new Error('Tipo de registro no válido: ' + tipo);
    if (!lote || lote.id === undefined || lote.id === null) throw new Error('Falta el lote');
    if (!datos || typeof datos !== 'object') throw new Error('Faltan los datos');
    const hoy = hoyLocal(), ahora = new Date().toISOString(), ali = tipo === 'alimento';
    if (modo === 'sumar' || modo === 'reemplazar') {
      if (!p.existente) throw new Error('Falta el registro existente');
      const previo = copia(p.existente), prevDesc = descontado(previo);
      const final = modo === 'sumar' ? sumar(tipo, previo.datos, datos) : datos;
      const guardarReg = d => DB.guardar('registros', Object.assign({}, previo, { datos: d, editado: ahora }));
      await guardarReg(final);
      let neto = 0;
      if (ali) {
        if (modo === 'sumar') neto = await inventario((Number(final.kg) || 0) - (Number(previo.datos && previo.datos.kg) || 0));
        else { await inventario(-prevDesc); neto = await inventario(Number(final.kg) || 0) - prevDesc; }
        const nuevoDesc = prevDesc + neto;
        if (nuevoDesc !== descontado({ datos: final }) || (nuevoDesc && !final.descontadoKg)) await guardarReg(conDescontado(final, nuevoDesc));
      }
      return async () => { await DB.guardar('registros', previo); if (ali) await inventario(-neto); };
    }
    if (modo !== 'nuevo') throw new Error('Modo no válido: ' + modo);
    const nuevo = await DB.guardar('registros', { loteId: lote.id, fecha: hoy, tipo, datos, creado: ahora });
    let desc = 0;
    if (ali) {
      desc = await inventario(Number(datos.kg) || 0);
      if (desc) await DB.guardar('registros', Object.assign({}, nuevo, { datos: conDescontado(datos, desc) }));
    }
    return async () => {
      await DB.borrar('registros', nuevo.id);
      if (desc) await inventario(-desc);
    };
  }

  /* Guarda en orden; si uno falla deshace los ya guardados (al revés) y relanza. El deshacer devuelto revierte todos. */
  async function guardarVarios(lista) {
    const undos = [];
    const todos = async () => { for (let i = undos.length - 1; i >= 0; i--) await undos[i](); };
    try { for (const it of lista || []) undos.push(await guardar(it)); }
    catch (e) { await todos(); throw e; }
    return todos;
  }

  /* Borra un registro del historial y devuelve la función que lo restaura todo, o {mensaje} si no se puede.
     Alimento: devuelve al inventario lo descontado. Vacuna con planId: la vacuna vuelve a pendiente.
     Labor del plan: la tarea deja de constar como hecha ese día (y no se borra en un lote cerrado). */
  async function borrar(id) {
    const r = await DB.obtener('registros', id);
    if (!r) return { mensaje: 'Ese registro ya no está' };
    if (r.tipo === 'plan') {
      const lr = await DB.obtener('lotes', r.loteId);
      if (!lr || lr.estado !== 'activo') return { mensaje: 'El lote está cerrado' };
    }
    const previo = copia(r), kg = r.tipo === 'alimento' ? descontado(r) : 0;
    const plan = r.tipo === 'vacuna' && r.datos && r.datos.planId ? await DB.obtener('vacunasPlan', r.datos.planId) : null;
    const planPrevio = plan ? copia(plan) : null;
    const tarea = r.tipo === 'plan' && r.datos && r.datos.tareaId ? await DB.obtener('planTareas', r.datos.tareaId) : null;
    const tareaPrevia = tarea ? copia(tarea) : null;
    await DB.borrar('registros', r.id);
    if (tarea) {
      const t = copia(tarea), i = (t.hechas || []).findIndex(h => h.fecha === r.fecha);
      if (i >= 0) t.hechas.splice(i, 1);
      await DB.guardar('planTareas', t);
    }
    if (plan) { const p = copia(plan); delete p.fechaAplicada; await DB.guardar('vacunasPlan', p); }
    await inventario(-kg);
    return async () => {
      await DB.guardar('registros', previo);
      if (planPrevio) await DB.guardar('vacunasPlan', planPrevio);
      if (tareaPrevia) await DB.guardar('planTareas', tareaPrevia);
      const ap = await inventario(kg);
      if (kg && ap !== kg) await DB.guardar('registros', Object.assign({}, previo, { datos: conDescontado(previo.datos, ap) }));
    };
  }

  return { existente, sumar, guardar, guardarVarios, borrar };
})();
