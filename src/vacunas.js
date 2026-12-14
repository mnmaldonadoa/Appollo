/* =========================================================================
   APPOLLO · Vacunas: marcar aplicada una vacuna del plan (Hoy, Alertas y la ficha del lote).
   Script plano: define el global Vacunas. aplicar() crea el registro `vacuna` y devuelve el deshacer.
   ========================================================================= */
const Vacunas = (function () {
  'use strict';
  const copia = o => JSON.parse(JSON.stringify(o));
  async function aplicar(v) {
    const previo = copia(v), hoy = hoyLocal();
    const nuevo = await DB.guardar('registros', { loteId: v.loteId, fecha: hoy, tipo: 'vacuna',
      datos: { nombre: v.nombre, via: v.via || '', planId: v.id }, creado: new Date().toISOString() });
    await DB.guardar('vacunasPlan', Object.assign({}, v, { fechaAplicada: hoy }));
    return async () => { await DB.borrar('registros', nuevo.id); await DB.guardar('vacunasPlan', previo); };
  }
  return { aplicar };
})();
