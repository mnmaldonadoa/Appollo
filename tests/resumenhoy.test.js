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
assert.strictEqual(JSON.stringify(JSON.parse(JSON.stringify(r))), JSON.stringify(r));
assert.ok(!/Date/.test(Object.prototype.toString.call(r.generado)));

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

// textos
av = c.avisosDeHoy(base(), f(14, 5));
const a6 = av.find(a => a.id === 601), a14 = av.find(a => a.id === 1401);
assert.strictEqual(a6.titulo, 'Tareas de hoy');
assert.strictEqual(a14.titulo, 'Tareas de la tarde');
assert.ok(/^\d+ tareas para hoy: /.test(a6.cuerpo), a6.cuerpo);
assert.ok(/^Quedan \d+ tareas: /.test(a14.cuerpo), a14.cuerpo);
// un solo pendiente
const casiHecho = base({ registros: [reg('h', 'huevos', f(14, 15)), reg('m', 'mortalidad', f(14, 15))] });
av = c.avisosDeHoy(casiHecho, f(14, 13));
const u = av.find(a => a.id === 1401);
assert.ok(u, 'hay aviso de 14:00');
assert.strictEqual(u.cuerpo, 'Queda 1 tarea: Anotar alimento');
av = c.avisosDeHoy(base(), f(15, 5));
for (const a of c.avisosDeHoy(base(), f(14, 5))) assert.ok(a.cuerpo.indexOf('¡') < 0 && a.titulo.indexOf('¡') < 0);
