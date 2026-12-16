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

// tareas (widget): por importancia, lo urgente primero; hasta 5; JSON puro
{
  const rv = c.resumenHoy(base({ vacunasPlan: [vacunaVencida] }), f(14, 8));
  assert.ok(Array.isArray(rv.tareas) && rv.tareas.length >= 2 && rv.tareas.length <= 5, 'tareas: de 2 a 5');
  assert.strictEqual(rv.tareas[0].gravedad, 'rojo', 'la tarea urgente va primero');
  const orden = rv.tareas.map(t => (t.gravedad === 'rojo' ? 0 : t.gravedad === 'ambar' ? 1 : 2));
  assert.strictEqual(orden.join(), orden.slice().sort((a, b) => a - b).join(), 'urgentes, luego atención, luego el resto');
  assert.ok(rv.tareas.every(t => typeof t.titulo === 'string' && t.titulo.length > 0 && t.titulo.length <= 60), 'títulos cortos');
  assert.strictEqual(rv.tareas.length, Math.min(5, rv.pendientes), 'una entrada por tarea pendiente (hasta 5)');
  assert.strictEqual(c.resumenHoy(base({ lotes: [cerrado] }), f(14, 8)).tareas.length, 0, 'sin lotes: sin tareas');
  assert.strictEqual(c.resumenHoy(todoHecho(), f(14, 16)).tareas.length, 0, 'todo hecho: sin tareas');
}
console.log('ok   resumenhoy.test.js (tareas del widget)');
