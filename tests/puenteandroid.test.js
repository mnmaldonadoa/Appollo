/* web/puenteAndroid.js con plugins falsos: en el navegador no llama a nada; en el APK escribe el resumen solo si cambió,
   programa avisos (inexactos si no hay permiso de hora exacta), cancela cuando no hay tareas y nunca lanza. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

module.exports = (async () => {
  const tmp = path.join(os.tmpdir(), 'appollo-puente-' + process.pid + '.mjs');
  fs.copyFileSync(path.join(__dirname, '..', 'web', 'puenteAndroid.js'), tmp);
  const m = await import(pathToFileURL(tmp).href);
  fs.unlinkSync(tmp);

  function falsos({ nativo = true, avisos = null, exacto = 'denied', permiso = 'granted', falla = false } = {}) {
    const llamadas = [];
    const reg = (n, r) => async o => { llamadas.push([n, o]); if (falla && n === 'Preferences.set') throw new Error('x'); return r; };
    const mem = new Map(); if (avisos) mem.set('appollo.v2.avisos', avisos);
    const oyentes = [];
    const p = m.crearPuente({
      esNativo: () => nativo,
      Preferences: { set: reg('Preferences.set', {}) },
      LocalNotifications: {
        schedule: reg('schedule', {}), cancel: reg('cancel', {}), createChannel: reg('createChannel', {}),
        requestPermissions: reg('requestPermissions', { display: permiso }),
        checkPermissions: reg('checkPermissions', { display: permiso }),
        checkExactNotificationSetting: reg('checkExact', { exact_alarm: exacto }),
        changeExactNotificationSetting: reg('changeExact', { exact_alarm: 'granted' }),
        addListener: (e, cb) => { llamadas.push(['addListener', e]); oyentes.push(cb); return Promise.resolve({ remove() {} }); }
      },
      guardado: { get: k => (mem.has(k) ? mem.get(k) : null), set: (k, v) => { mem.set(k, v); } }
    });
    return { p, llamadas, mem, oyentes, de: n => llamadas.filter(l => l[0] === n) };
  }
  const res = (extra) => Object.assign({ v: 1, fecha: '2026-12-14', generado: '2026-12-14T10:00:00Z', pendientes: 3, urgentes: 0, total: 5 }, extra);
  const aviso = (id, h, cuerpo) => ({ id, at: new Date(2026, 11, 15, h, 0, 0), titulo: 'Tareas de hoy', cuerpo: cuerpo || '3 tareas para hoy' });

  // Navegador: ninguna llamada
  { const f = falsos({ nativo: false, avisos: 'si' });
    await f.p.sincronizar(res(), [aviso(601, 6)]);
    assert.strictEqual(await f.p.activarAvisos(), 'no');
    await f.p.apagarAvisos(); f.p.escuchar(() => {}); await f.p.estadoAvisos(); await f.p.pedirHoraExacta();
    assert.strictEqual(f.llamadas.length, 0, 'sin Capacitor no hay llamadas');
    assert.strictEqual(f.p.nativo(), false); }

  // Nativo, avisos sin valor: escribe el resumen, ni un aviso
  { const f = falsos();
    await f.p.sincronizar(res(), [aviso(601, 6)]);
    const sets = f.de('Preferences.set');
    assert.strictEqual(sets.length, 1);
    assert.strictEqual(sets[0][1].key, 'appollo.hoy');
    assert.strictEqual(JSON.parse(sets[0][1].value).fecha, '2026-12-14');
    assert.strictEqual(f.de('schedule').length, 0, 'sin avisos activados no se programa');
    await f.p.sincronizar(res({ generado: 'otro' }), [aviso(601, 6)]);
    assert.strictEqual(f.de('Preferences.set').length, 1, 'mismo resumen salvo generado: sin segundo set');
    await f.p.sincronizar(res({ pendientes: 2 }), []);
    assert.strictEqual(f.de('Preferences.set').length, 2, 'cambia: se escribe');
    await f.p.sincronizar(res({ fecha: '2026-12-15' }), []);
    assert.strictEqual(f.de('Preferences.set').length, 3, 'cambia la fecha: se escribe');
    assert.strictEqual(f.de('cancel').length, 1, 'cancela una sola vez por cambio de estado'); }

  // Avisos activos, hora exacta negada
  { const f = falsos({ avisos: 'si' });
    const lista = [aviso(601, 6), aviso(1401, 14, 'Quedan 3 tareas')];
    await f.p.sincronizar(res(), lista);
    assert.deepStrictEqual(f.de('cancel')[0][1].notifications.map(n => n.id), [601, 602, 1401, 1402]);
    const s = f.de('schedule'); assert.strictEqual(s.length, 1);
    const n = s[0][1].notifications;
    assert.strictEqual(n.length, 2);
    n.forEach(x => {
      assert.strictEqual(x.isExactNotification, false);
      assert.strictEqual(x.channelId, 'appollo-tareas');
      assert.strictEqual(x.smallIcon, 'ic_stat_appollo');
      assert.strictEqual(x.extra.ruta, '#/hoy');
      assert.strictEqual(x.schedule.allowWhileIdle, true);
    });
    assert.strictEqual(n[0].title, 'Tareas de hoy'); assert.strictEqual(n[0].body, '3 tareas para hoy');
    assert.strictEqual(f.de('changeExact').length, 0, 'nunca abre la pantalla de alarmas por su cuenta');
    await f.p.sincronizar(res({ generado: 'z' }), lista);
    assert.strictEqual(f.de('schedule').length, 1, 'misma firma: no se reprograma');
    await f.p.sincronizar(res(), []);
    assert.strictEqual(f.de('schedule').length, 1, 'lista vacía: solo cancela');
    assert.strictEqual(f.de('cancel').length, 2); }

  // Permiso de Android retirado: no se programa, se cancela y nunca se pide
  { const f = falsos({ avisos: 'si', permiso: 'denied' });
    await f.p.sincronizar(res(), [aviso(601, 6)]);
    assert.strictEqual(f.de('schedule').length, 0, 'sin permiso no se programa');
    assert.strictEqual(f.de('cancel').length, 1, 'se cancelan los ids');
    assert.strictEqual(f.de('requestPermissions').length, 0, 'sincronizar nunca pide el permiso');
    assert.deepStrictEqual(await f.p.estadoAvisos(), { nativo: true, avisos: 'no', sinPermiso: true, exacto: false });
    assert.strictEqual(f.mem.get('appollo.v2.avisos'), 'si', 'la elección guardada no se toca'); }

  // Canal antes de programar; hora exacta concedida después reprograma exacto
  { const f = falsos({ avisos: 'si', exacto: 'denied' });
    await f.p.sincronizar(res(), [aviso(601, 6)]);
    const orden = f.llamadas.map(l => l[0]);
    assert.ok(orden.indexOf('createChannel') >= 0 && orden.indexOf('createChannel') < orden.indexOf('schedule'), 'createChannel antes de schedule');
    assert.strictEqual(f.de('schedule')[0][1].notifications[0].isExactNotification, false);
    const g = falsos({ avisos: 'si', exacto: 'granted' });
    await g.p.sincronizar(res(), [aviso(601, 6)]);
    assert.strictEqual(g.de('schedule')[0][1].notifications[0].isExactNotification, true); }
  { let ex = 'denied'; const f = falsos({ avisos: 'si' });
    const lista = [aviso(601, 6)];
    // mismo puente: tras conceder la hora exacta, la siguiente sincronización reprograma
    const mem = new Map([['appollo.v2.avisos', 'si']]); const ll = [];
    const p = m.crearPuente({ esNativo: () => true, Preferences: { set: async () => ({}) },
      LocalNotifications: { schedule: async o => { ll.push(o); }, cancel: async () => {}, createChannel: async () => {},
        checkPermissions: async () => ({ display: 'granted' }), checkExactNotificationSetting: async () => ({ exact_alarm: ex }),
        changeExactNotificationSetting: async () => { ex = 'granted'; }, addListener: () => Promise.resolve() },
      guardado: { get: k => mem.get(k) || null, set: (k, v) => mem.set(k, v) } });
    await p.sincronizar(res(), lista);
    assert.strictEqual(ll[0].notifications[0].isExactNotification, false);
    await p.sincronizar(res(), lista);
    assert.strictEqual(ll.length, 1, 'sin cambios no se reprograma');
    assert.strictEqual(await p.pedirHoraExacta(), true);
    await p.sincronizar(res(), lista);
    assert.strictEqual(ll.length, 2, 'tras la hora exacta se reprograma');
    assert.strictEqual(ll[1].notifications[0].isExactNotification, true); }

  // Con hora exacta concedida
  { const f = falsos({ avisos: 'si', exacto: 'granted' });
    await f.p.sincronizar(res(), [aviso(601, 6)]);
    assert.strictEqual(f.de('schedule')[0][1].notifications[0].isExactNotification, true); }

  // Permiso negado, activar/apagar
  { const f = falsos({ permiso: 'denied' });
    assert.strictEqual(await f.p.activarAvisos(), 'no');
    assert.strictEqual(f.mem.get('appollo.v2.avisos'), 'no'); }
  { const f = falsos();
    assert.strictEqual(await f.p.activarAvisos(), 'si');
    assert.strictEqual(f.de('createChannel')[0][1].id, 'appollo-tareas');
    assert.strictEqual(f.mem.get('appollo.v2.avisos'), 'si');
    await f.p.sincronizar(res(), [aviso(601, 6)]);
    assert.strictEqual(f.de('schedule').length, 1, 'tras activar se programa');
    await f.p.apagarAvisos();
    assert.strictEqual(f.mem.get('appollo.v2.avisos'), 'no');
    assert.strictEqual(f.de('cancel').length, 2);
    assert.deepStrictEqual(await f.p.estadoAvisos(), { nativo: true, avisos: 'no', exacto: false });
    assert.strictEqual(await f.p.pedirHoraExacta(), false, 'sigue negada en el falso');
    assert.strictEqual(f.de('changeExact').length, 1); }

  // Un fallo nativo no lanza
  { const f = falsos({ falla: true, avisos: 'si' });
    await f.p.sincronizar(res(), [aviso(601, 6)]);
    assert.strictEqual(f.de('schedule').length, 1, 'el fallo del widget no impide los avisos'); }

  // Tocar el aviso lleva siempre a Hoy
  { const f = falsos(); const idas = [];
    f.p.escuchar(r => idas.push(r));
    assert.strictEqual(f.de('addListener')[0][1], 'localNotificationActionPerformed');
    f.oyentes[0]({ actionId: 'tap', notification: { extra: { ruta: '#/lotes' } } });
    f.oyentes[0]({ actionId: 'tap', notification: {} });
    f.oyentes[0]({ actionId: 'tap', notification: { extra: { ruta: '#/hoy' } } });
    assert.deepStrictEqual(idas, ['#/hoy', '#/hoy', '#/hoy']); }
})();
