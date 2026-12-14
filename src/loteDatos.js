/* =========================================================================
   APPOLLO · LoteDatos: escrituras del lote (cerrar / reabrir / borrar) fuera de la vista.
   Script plano: define el global LoteDatos.
   ========================================================================= */
const LoteDatos = (function () {
  'use strict';
  const copia = o => JSON.parse(JSON.stringify(o));

  /* Cierra (cerrar=true) o reabre el lote. Devuelve el deshacer, que restaura el lote y el lote activo. */
  async function cambiarEstado(id, cerrar) {
    const l = await DB.obtener('lotes', id);
    if (!l) throw new Error('El lote no existe');
    const previo = copia(l), nuevo = copia(l);
    if (cerrar) { nuevo.estado = 'cerrado'; nuevo.fechaCierre = hoyLocal(); } else { nuevo.estado = 'activo'; delete nuevo.fechaCierre; }
    const eraActivo = App.estado.loteActivoId === id;
    await DB.guardar('lotes', nuevo);
    if (cerrar && eraActivo) App.fijarLote(null);
    if (cerrar && typeof Celebrar !== 'undefined') Celebrar.revisar('cierre', nuevo);
    return async () => {
      await DB.guardar('lotes', previo);
      if (cerrar && eraActivo) App.fijarLote(id);
    };
  }

  /* Cuántos registros, vacunas y labores del plan tiene el lote (para la confirmación de borrar). */
  async function conteo(id) {
    const [regs, vacs, tareas] = await Promise.all([DB.listar('registros', { loteId: id }), DB.listar('vacunasPlan', { loteId: id }), Plan.listar(id)]);
    return { registros: regs.length, vacunas: vacs.length, tareas: tareas.length };
  }

  /* Borra el lote y todo lo suyo. No se puede deshacer (por eso la vista pide confirmación). */
  async function borrar(id) {
    const [regs, vacs] = await Promise.all([DB.listar('registros', { loteId: id }), DB.listar('vacunasPlan', { loteId: id })]);
    for (const r of regs) await DB.borrar('registros', r.id);
    for (const v of vacs) await DB.borrar('vacunasPlan', v.id);
    await Plan.borrarDeLote(id);
    await DB.borrar('lotes', id);
    if (App.estado.loteActivoId === id) App.fijarLote(null);
  }

  return { cambiarEstado, conteo, borrar };
})();
