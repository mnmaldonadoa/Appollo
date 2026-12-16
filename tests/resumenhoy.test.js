/* Resumen de Hoy y avisos de 6:00 y 14:00 (puros). Horas con new Date(a, m, d, h, min) (locales). */
const assert = require('node:assert');
const { cargar } = require('./cargar');
const c = cargar();

const f = (d, h, m = 0) => new Date(2026, 11, d, h, m);
const HOY = '2026-12-14';
const lote = { id: 'L1', nombre: 'Galpón 1', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: '2026-01-01', edadLlegadaDias: 0, galpon: 'G1', estado: 'activo' };
const cerrado = Object.assign({}, lote, { id: 'L2', nombre: 'Viejo', estado: 'cerrado' });
const base = (o = {}) => ({ lotes: [lote], registros: [], vacunasPlan: [], inventario: [], planTareas: [], planAvisados: ['L1'], ...o });
const vacunaVencida = { id: 'v1', loteId: 'L1', nombre: 'Newcastle', fechaPrevista: '2026-12-10', via: 'ocular' };
const reg = (id, tipo, creado) => ({ id, loteId: 'L1', fecha: HOY, tipo, datos: { cantidad: tipo === 'mortalidad' ? 0 : 50 }, creado: creado.toISOString() });
const todoHecho = () => base({ registros: [reg('h', 'huevos', f(14, 15)), reg('m', 'mortalidad', f(14, 15)), reg('a', 'alimento', f(14, 15))] });

// resumenHoy: con tareas pendientes
let r = c.resumenHoy(base(), f(14, 8));
assert.strictEqual(r.fecha, HOY);
assert.strictEqual(r.v, 1);
assert.strictEqual(r.sinLotes, false);
const th = c.tareasDeHoy(base(), f(14, 8));
const lista = th.momentos.reduce((s, m) => s.concat(m.tareas), []).concat(th.protagonista ? [th.protagonista] : []);
const cuenta = lista.filter(t => !t.hecha && !t.suave && !t.avisoPlan).length;
assert.ok(cuenta > 0);
assert.strictEqual(r.pendientes, cuenta);
assert.strictEqual(r.total, cuenta);
assert.strictEqual(r.momentos.manana + r.momentos.mediodia + r.momentos.tarde + (r.protagonista ? 1 : 0), r.pendientes);
assert.strictEqual(r.todoHecho, false);
assert.ok(!isNaN(new Date(r.generado).getTime()));

// todo hecho
r = c.resumenHoy(todoHecho(), f(14, 16));
assert.strictEqual(r.pendientes, 0);
assert.strictEqual(r.todoHecho, true);
assert.ok(r.total > 0);

// vacuna vencida
r = c.resumenHoy(base({ vacunasPlan: [vacunaVencida] }), f(14, 8));
assert.ok(r.urgentes >= 1);
assert.strictEqual(r.protagonista.gravedad, 'rojo');

// sin lotes activos
r = c.resumenHoy(base({ lotes: [cerrado] }), f(14, 8));
assert.strictEqual(r.sinLotes, true);
assert.strictEqual(r.pendientes, 0);
assert.strictEqual(r.total, 0);
assert.strictEqual(r.protagonista, null);
assert.strictEqual(r.todoHecho, false);

// título largo con comillas y ñ
const largo = 'Revisa el "agua" del galpón número uno con mucho cuidado, niños y niñas, ' + 'x'.repeat(60);
assert.ok(largo.length >= 120);
r = c.resumenHoy(base({ planTareas: [{ id: 'T1', loteId: 'L1', estado: 'activa', categoria: 'agua', titulo: largo, cadaDias: 1, fechaBase: HOY, desdeDia: 0, hechas: [] }] }), f(14, 8));
const rl = r.protagonista;
assert.ok(rl);
assert.strictEqual(rl.titulo.length, 80);
assert.strictEqual(rl.titulo.slice(-1), '…');
// JSON puro: recorrido recursivo, sin Date (ni de otro realm vm) ni otros objetos
function soloJson(v, ruta) {
  assert.notStrictEqual(Object.prototype.toString.call(v), '[object Date]', 'Date en ' + ruta);
  if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) return;
  if (Array.isArray(v)) { v.forEach((x, i) => soloJson(x, ruta + '[' + i + ']')); return; }
  assert.strictEqual(typeof v, 'object', 'tipo no JSON en ' + ruta);
  assert.strictEqual(Object.prototype.toString.call(v), '[object Object]', 'objeto no plano en ' + ruta);
  Object.keys(v).forEach(k => soloJson(v[k], ruta + '.' + k));
}
soloJson(r, 'r');
soloJson(c.resumenHoy(base(), f(14, 8)), 'r8');
assert.strictEqual(JSON.stringify(JSON.parse(JSON.stringify(r))), JSON.stringify(r));

// avisosDeHoy: franjas
const hm = a => [a.at.getDate(), a.at.getHours(), a.at.getMinutes()];
let av = c.avisosDeHoy(base(), f(14, 5, 59));
assert.strictEqual(JSON.stringify(av.map(a => a.id)), JSON.stringify([601, 1401, 602, 1402]));
assert.strictEqual(JSON.stringify(av.map(hm)), JSON.stringify([[14, 6, 0], [14, 14, 0], [15, 6, 0], [15, 14, 0]]));
av = c.avisosDeHoy(base(), f(14, 6, 0));
assert.strictEqual(JSON.stringify(av.map(a => a.id)), JSON.stringify([1401, 601, 1402, 602]));
assert.strictEqual(av[0].id, 1401);
assert.strictEqual(av[av.length - 1].id, 602);
assert.deepStrictEqual(hm(av[av.length - 1]), [16, 6, 0]);
av = c.avisosDeHoy(base(), f(14, 20));
assert.strictEqual(JSON.stringify(av.map(a => a.id)), JSON.stringify([601, 1401, 602, 1402]));
assert.strictEqual(JSON.stringify(av.map(hm)), JSON.stringify([[15, 6, 0], [15, 14, 0], [16, 6, 0], [16, 14, 0]]));

// todo hecho hoy: ningún aviso hoy
av = c.avisosDeHoy(todoHecho(), f(14, 13));
assert.ok(!av.some(a => a.at.getDate() === 14));
// sin lotes
assert.strictEqual(c.avisosDeHoy(base({ lotes: [cerrado] }), f(14, 5)).length, 0);

// textos (exactos, a partir del resumen de cada franja)
const cola = x => x.protagonista ? ': ' + x.protagonista.titulo : '';
const todos = []; // todos los avisos y resúmenes de los escenarios, para la prueba de «¡»
const anota = (lista, res) => { lista.forEach(a => todos.push(a.titulo, a.cuerpo)); (res || []).forEach(x => { if (x.protagonista) todos.push(x.protagonista.titulo, x.protagonista.detalle); }); };
av = c.avisosDeHoy(base(), f(14, 5));
const a6 = av.find(a => a.id === 601), a14 = av.find(a => a.id === 1401);
const r6 = c.resumenHoy(base(), a6.at), r14 = c.resumenHoy(base(), a14.at);
assert.ok(r6.pendientes > 1 && r14.pendientes > 1);
assert.strictEqual(a6.titulo, 'Tareas de hoy');
assert.strictEqual(a14.titulo, 'Tareas de la tarde');
assert.strictEqual(a6.cuerpo, r6.pendientes + ' tareas para hoy' + cola(r6));
assert.strictEqual(a14.cuerpo, 'Quedan ' + r14.pendientes + ' tareas' + cola(r14));
anota(av, [r6, r14]);

// un solo pendiente (alimento): 6:00 singular y 14:00 singular
const casiHecho = base({ registros: [reg('h', 'huevos', f(14, 15)), reg('m', 'mortalidad', f(14, 15))] });
av = c.avisosDeHoy(casiHecho, f(14, 5));
const u6 = av.find(a => a.id === 601), u14 = av.find(a => a.id === 1401);
assert.ok(u6 && u14, 'hay avisos de 6:00 y 14:00');
assert.strictEqual(u6.at.getDate(), 14);
const ru = c.resumenHoy(casiHecho, u6.at);
assert.strictEqual(ru.pendientes, 1);
assert.strictEqual(u6.cuerpo, '1 tarea para hoy: Anotar alimento');
assert.strictEqual(u14.cuerpo, 'Queda 1 tarea: Anotar alimento');
anota(av, [ru]);

// cambio de mes y de año
av = c.avisosDeHoy(base(), new Date(2026, 11, 31, 20, 0));
assert.strictEqual(JSON.stringify(av.map(a => a.id)), JSON.stringify([601, 1401, 602, 1402]));
assert.strictEqual(JSON.stringify(av.map(a => [a.at.getFullYear(), a.at.getMonth(), a.at.getDate(), a.at.getHours()])),
  JSON.stringify([[2027, 0, 1, 6], [2027, 0, 1, 14], [2027, 0, 2, 6], [2027, 0, 2, 14]]));
anota(av);

// otros escenarios para «¡»
anota(c.avisosDeHoy(base({ vacunasPlan: [vacunaVencida] }), f(14, 5)), [c.resumenHoy(base({ vacunasPlan: [vacunaVencida] }), f(14, 8))]);
anota(c.avisosDeHoy(base(), f(14, 20)), [rl ? { protagonista: rl } : {}]);
assert.ok(todos.length > 10);
for (const t of todos) assert.ok(String(t).indexOf('¡') < 0, t);

// tareas (widget): por importancia, lo urgente primero; hasta 12; con frase corta e ícono; JSON puro
{
  const rv = c.resumenHoy(base({ vacunasPlan: [vacunaVencida] }), f(14, 8));
  assert.ok(Array.isArray(rv.tareas) && rv.tareas.length >= 2 && rv.tareas.length <= 12, 'tareas: de 2 a 12');
  assert.strictEqual(rv.tareas[0].gravedad, 'rojo', 'la tarea urgente va primero');
  const orden = rv.tareas.map(t => (t.gravedad === 'rojo' ? 0 : t.gravedad === 'ambar' ? 1 : 2));
  assert.strictEqual(orden.join(), orden.slice().sort((a, b) => a - b).join(), 'urgentes, luego atención, luego el resto');
  assert.ok(rv.tareas.every(t => typeof t.titulo === 'string' && t.titulo.length > 0 && t.titulo.length <= 60), 'títulos cortos');
  assert.strictEqual(rv.tareas.length, Math.min(12, rv.pendientes), 'una entrada por tarea pendiente (hasta 12)');
  assert.ok(rv.tareas.every(t => typeof t.corto === 'string' && t.corto.length > 0 && t.corto.length <= 22), 'frase corta de <= 22 caracteres: ' + rv.tareas.map(t => t.corto).join(' | '));
  assert.ok(rv.tareas.every(t => typeof t.icono === 'string' && Object.prototype.hasOwnProperty.call(c.ESCENAS, t.icono)), 'ícono = clave de escena');
  assert.strictEqual(rv.tareas[0].corto, 'Vacuna Newcastle', 'la vacuna vencida dice «Vacuna Newcastle»');
  assert.strictEqual(rv.tareas[0].icono, 'san-vacuna');
  const reg = rv.tareas.find(t => t.titulo === 'Recoger huevos');
  assert.ok(reg && reg.corto === 'Recoger huevos' && reg.icono === 'reg-huevos', 'registro de huevos: frase e ícono');
  JSON.parse(JSON.stringify(rv));
  assert.strictEqual(c.resumenHoy(base({ lotes: [cerrado] }), f(14, 8)).tareas.length, 0, 'sin lotes: sin tareas');
  assert.strictEqual(c.resumenHoy(todoHecho(), f(14, 16)).tareas.length, 0, 'todo hecho: sin tareas');
}

// frases cortas de las alertas y de las labores propias
{
  const d = { planTareas: [{ id: 'p', catalogoId: 'mor-retirar', categoria: 'mortalidad' }, { id: 'q', catalogoId: 'amb-temperatura', categoria: 'ambiente' }, { id: 'r', catalogoId: '', categoria: 'limpieza' }] };
  const corto = (t) => c.textoCortoWidget(t, d);
  assert.strictEqual(corto({ id: 'rutina-p', tipo: 'rutina', tareaId: 'p', titulo: 'Cada día: retira las aves muertas' }), 'Retirar aves muertas');
  assert.strictEqual(corto({ id: 'rutina-q', tipo: 'rutina', tareaId: 'q', titulo: 'Revisa temperatura y humedad' }), 'Tomar temperatura');
  assert.strictEqual(c.iconoCortoWidget({ id: 'rutina-p', tipo: 'rutina', tareaId: 'p', titulo: 'x' }, d), 'reg-mortalidad');
  assert.strictEqual(corto({ id: 'mortalidad-L1-2026-12-14', tipo: 'alerta', titulo: 'Galpón 1: hoy murieron 3 aves (0,60 %), más del doble de lo esperado' }), 'Mortalidad alta');
  assert.strictEqual(corto({ id: 'retiro-x', tipo: 'alerta', titulo: 'No vender huevos hasta el 20/12 · Galpón 1' }), 'No vender huevos');
  assert.strictEqual(corto({ id: 'inventario-i1', tipo: 'alerta', titulo: 'Alimento: quedan 3 sacos (mínimo 5)' }), 'Poco alimento');
  assert.strictEqual(corto({ id: 'rutina-r', tipo: 'rutina', tareaId: 'r', titulo: 'Cada semana: cambia el agua de los bebederos del galpón dos' }).length <= 22, true, 'labor propia: se corta');
  assert.strictEqual(c.iconoCortoWidget({ id: 'rutina-r', tipo: 'rutina', tareaId: 'r', titulo: 'x' }, d), 'man-bioseguridad', 'labor propia: ícono de su categoría');
  assert.strictEqual(c.iconoCortoWidget({ id: 'elegir-plan-L1', tipo: 'alerta', titulo: 'Elegir las tareas del ciclo' }, d), 'al-plan');
  assert.strictEqual(c.iconoCortoWidget({ id: 'rutina-x', tipo: 'rutina', tareaId: 'zz', titulo: 'x' }, d), 'man-registros', 'sin escena: la libreta neutra');
}
console.log('ok   resumenhoy.test.js (tareas del widget)');
