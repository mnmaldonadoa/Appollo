/* Appollo · Puente a Android (resumen de Hoy para el widget y avisos de 6:00 y 14:00).
   Sin importaciones: recibe sus dependencias (así se prueba en Node con falsos). Todo pasa por esNativo():
   en el navegador o la PWA no hace ninguna llamada. Un fallo nativo nunca rompe Hoy. */
const IDS_AVISO = [601, 602, 1401, 1402];
const CLAVE_HOY = 'appollo.hoy';
const CLAVE_AVISOS = 'appollo.v2.avisos';
const CANAL = 'appollo-tareas';

export function rutaPermitida(r) { return r === '#/hoy' ? r : '#/hoy'; }

export function crearPuente({ esNativo, Preferences, LocalNotifications, guardado }) {
  let ultimoResumen = null; // JSON del resumen sin `generado`
  let firma = null;         // firma de los avisos ya programados (o 'no')

  const leerAvisos = () => { try { const v = guardado.get(CLAVE_AVISOS); return v === 'si' || v === 'no' ? v : null; } catch (e) { return null; } };
  const cancelar = () => LocalNotifications.cancel({ notifications: IDS_AVISO.map(id => ({ id })) });
  const exactoConcedido = async () => {
    try { return (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted'; } catch (e) { return false; }
  };

  async function sincronizar(resumen, avisos) {
    if (!esNativo()) return;
    try {
      const copia = Object.assign({}, resumen); delete copia.generado;
      const clave = JSON.stringify(copia);
      if (clave !== ultimoResumen) {
        await Preferences.set({ key: CLAVE_HOY, value: JSON.stringify(resumen) });
        ultimoResumen = clave;
      }
    } catch (e) { /* el widget queda con el resumen anterior */ }
    try {
      const activos = leerAvisos() === 'si';
      const lista = activos ? (avisos || []) : [];
      const nueva = activos ? JSON.stringify(lista.map(a => [a.id, new Date(a.at).toISOString(), a.cuerpo])) : 'no';
      if (nueva === firma) return;
      await cancelar();
      if (lista.length) {
        const exacto = await exactoConcedido();
        await LocalNotifications.schedule({ notifications: lista.map(a => ({
          id: a.id, title: a.titulo, body: a.cuerpo, schedule: { at: new Date(a.at), allowWhileIdle: true },
          channelId: CANAL, smallIcon: 'ic_stat_appollo', extra: { ruta: '#/hoy' }, isExactNotification: exacto
        })) });
      }
      firma = nueva;
    } catch (e) { /* los avisos se reintentan en el próximo cambio */ }
  }

  async function activarAvisos() {
    if (!esNativo()) return 'no';
    let r = 'no';
    try {
      await LocalNotifications.createChannel({ id: CANAL, name: 'Tareas del día', importance: 4 });
      const p = await LocalNotifications.requestPermissions();
      r = p && p.display === 'granted' ? 'si' : 'no';
    } catch (e) { r = 'no'; }
    try { guardado.set(CLAVE_AVISOS, r); } catch (e) { /* sin almacenamiento */ }
    firma = null;
    return r;
  }

  async function apagarAvisos() {
    if (!esNativo()) return;
    try { guardado.set(CLAVE_AVISOS, 'no'); } catch (e) { /* sin almacenamiento */ }
    try { await cancelar(); } catch (e) { /* ya no hay aviso que cancelar */ }
    firma = 'no';
  }

  async function estadoAvisos() {
    if (!esNativo()) return { nativo: false, avisos: null, exacto: false };
    return { nativo: true, avisos: leerAvisos(), exacto: await exactoConcedido() };
  }

  async function pedirHoraExacta() {
    if (!esNativo()) return false;
    try { await LocalNotifications.changeExactNotificationSetting(); return await exactoConcedido(); } catch (e) { return false; }
  }

  function escuchar(ir) {
    if (!esNativo()) return;
    try {
      const p = LocalNotifications.addListener('localNotificationActionPerformed', a => {
        try { ir(rutaPermitida(a && a.notification && a.notification.extra && a.notification.extra.ruta)); } catch (e) { /* sin ruta */ }
      });
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (e) { /* sin oyente */ }
  }

  return { sincronizar, activarAvisos, apagarAvisos, nativo: () => !!esNativo(), estadoAvisos, pedirHoraExacta, escuchar };
}
