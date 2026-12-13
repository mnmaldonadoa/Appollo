/* Tareas de hoy. Las horas se arman con new Date(a, m, d, h, min) (hora LOCAL) y no con cadenas ISO,
   porque momentoDeHora lee getHours(): así la prueba da lo mismo en cualquier zona horaria. */
const assert = require('node:assert');
const { cargar } = require('./cargar');
const c = cargar();

const a = (h, m = 0) => new Date(2026, 11, 13, h, m);
const HOY = '2026-12-13';
const lote = { id: 'L1', nombre: 'Galpón 1', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: '2026-01-01', edadLlegadaDias: 0, galpon: 'G1', estado: 'activo' };
const cerrado = Object.assign({}, lote, { id: 'L2', nombre: 'Viejo', estado: 'cerrado' });
const rutina = { id: 'T1', loteId: 'L1', estado: 'activa', categoria: 'alimento', titulo: 'Revisa el agua', cadaDias: 1, fechaBase: HOY, desdeDia: 0, hechas: [] };
const base = (o = {}) => ({ lotes: [lote], registros: [], vacunasPlan: [], inventario: [], planTareas: [rutina], ...o });
const vacunaVencida = { id: 'v1', loteId: 'L1', nombre: 'Newcastle', fechaPrevista: '2026-12-10', via: 'ocular' };
const todas = r => r.momentos.reduce((s, m) => s.concat(m.tareas), []);

// momentoDeHora
assert.strictEqual(c.momentoDeHora(a(7)), 'manana');
assert.strictEqual(c.momentoDeHora(a(12, 30)), 'mediodia');
assert.strictEqual(c.momentoDeHora(a(15)), 'tarde');
assert.strictEqual(c.momentoDeHora(a(20)), 'noche');
assert.strictEqual(c.momentoDeHora(a(4)), 'noche');
assert.strictEqual(c.momentoDeHora(a(5)), 'manana');
assert.strictEqual(c.momentoDeHora(a(18, 59)), 'tarde');

// momentoDeTarea
assert.strictEqual(c.momentoDeTarea({ categoria: 'registros' }), 'tarde');
assert.strictEqual(c.momentoDeTarea({ categoria: 'registros', momento: 'manana' }), 'manana');
assert.strictEqual(c.momentoDeTarea({ momento: 'raro', categoria: 'agua' }), 'manana');
assert.strictEqual(c.momentoDeTarea({ categoria: 'mortalidad' }), 'tarde');
assert.strictEqual(c.momentoDeTarea({ categoria: 'sanidad' }), 'manana');

// Vacuna vencida: protagonista roja
let r = c.tareasDeHoy(base({ vacunasPlan: [vacunaVencida] }), a(7));
assert.strictEqual(r.protagonista.tipo, 'alerta');
assert.strictEqual(r.protagonista.gravedad, 'rojo');
assert.ok(r.momentos.some(m => m.id === 'manana' && m.desde === '6:00' && m.hasta === '11:00'));

// Sin rojas a las 07:00: primera tarea no hecha de Mañana
r = c.tareasDeHoy(base(), a(7));
const man = r.momentos.find(m => m.id === 'manana');
assert.strictEqual(r.protagonista.id, man.tareas.find(t => !t.hecha).id);
assert.ok(r.momentos.every(m => ['Mañana', 'Mediodía', 'Tarde'].includes(m.titulo)));
assert.deepStrictEqual(Array.from(r.momentos, m => m.id), ['manana', 'tarde']); // los momentos vacíos se omiten

// Rutina: tipo, tareaId y casilla
const rt = todas(r).find(t => t.tipo === 'rutina');
assert.strictEqual(rt.tareaId, 'T1');
assert.strictEqual(rt.hecha, false);
assert.strictEqual(rt.detalle, 'Galpón 1');
r = c.tareasDeHoy(base({ planTareas: [Object.assign({}, rutina, { hechas: [{ fecha: HOY }] })] }), a(7));
assert.strictEqual(todas(r).find(t => t.tipo === 'rutina').hecha, true);

// De noche sin rojas: protagonista del momento Mañana y nada se vuelve rojo por la hora
r = c.tareasDeHoy(base(), a(20));
assert.strictEqual(r.protagonista.id, r.momentos.find(m => m.id === 'manana').tareas.find(t => !t.hecha).id);
assert.ok(todas(r).every(t => t.gravedad !== 'rojo'));

// Lote cerrado: nada en Hoy
const conCerrado = base({ lotes: [lote, cerrado], planTareas: [rutina, Object.assign({}, rutina, { id: 'T2', loteId: 'L2' })],
  vacunasPlan: [Object.assign({}, vacunaVencida, { id: 'v2', loteId: 'L2' })] });
r = c.tareasDeHoy(conCerrado, a(7));
assert.ok(todas(r).length > 0 && todas(r).every(t => t.loteId !== 'L2'));

// Huevos: registro a las 08:00 cierra la mañana, no la tarde
const hue = (n, h) => ({ id: 'h' + n, loteId: 'L1', fecha: HOY, tipo: 'huevos', datos: { cantidad: 50 }, creado: new Date(2026, 11, 13, h).toISOString() });
const huevos = rr => todas(rr).filter(t => t.registro === 'huevos');
r = c.tareasDeHoy(base({ registros: [hue(1, 8)] }), a(9));
assert.deepStrictEqual([r.momentos.find(m => m.id === 'manana'), r.momentos.find(m => m.id === 'tarde')].map(m => m.tareas.find(t => t.registro === 'huevos').hecha), [true, false]);
// Hora >= 14:00 o dos registros: también la tarde
r = c.tareasDeHoy(base({ registros: [hue(1, 15)] }), a(16));
assert.ok(huevos(r).every(t => t.hecha));
r = c.tareasDeHoy(base({ registros: [hue(1, 8), hue(2, 9)] }), a(16));
assert.ok(huevos(r).every(t => t.hecha));

// Muertes y alimento (tarde), con su registro
r = c.tareasDeHoy(base({ registros: [{ id: 'm1', loteId: 'L1', fecha: HOY, tipo: 'mortalidad', datos: { cantidad: 0 } }] }), a(16));
const tarde = r.momentos.find(m => m.id === 'tarde').tareas;
assert.strictEqual(tarde.find(t => t.registro === 'muertes').hecha, true);
assert.strictEqual(tarde.find(t => t.registro === 'alimento').hecha, false);
assert.strictEqual(tarde.find(t => t.registro === 'alimento').titulo, 'Anotar alimento');

// Carne: sin «Recoger huevos»; «Pesar aves» solo el día de peso
const carne = Object.assign({}, lote, { id: 'C1', nombre: 'Pollos', genetica: 'cobb500' });
const peso = { id: 'P1', loteId: 'C1', estado: 'activa', catalogoId: 'ali-peso-carne', categoria: 'alimento', titulo: 'Cada semana: pesa', cadaDias: 7, fechaBase: HOY, desdeDia: 0, hechas: [] };
r = c.tareasDeHoy({ lotes: [carne], registros: [], vacunasPlan: [], inventario: [], planTareas: [peso] }, a(7));
assert.strictEqual(huevos(r).length, 0);
assert.strictEqual(todas(r).filter(t => t.registro === 'peso').length, 1);
assert.strictEqual(todas(r).filter(t => t.tareaId === 'P1').length, 0); // sin duplicar como rutina
r = c.tareasDeHoy({ lotes: [carne], registros: [], vacunasPlan: [], inventario: [], planTareas: [Object.assign({}, peso, { fechaBase: '2026-12-14' })] }, a(7));
assert.strictEqual(todas(r).filter(t => t.registro === 'peso').length, 0);

// Plan: labor de hoy no repetida y con tareaId (se marca hecha desde Hoy)
const labor = { id: 'T3', loteId: 'L1', estado: 'activa', categoria: 'sanidad', titulo: 'Desparasita', cadaDias: 0, fechaBase: HOY, desdeDia: 0, hechas: [] };
r = c.tareasDeHoy(base({ planTareas: [labor] }), a(7));
const lab = todas(r).filter(t => t.tareaId === 'T3');
assert.strictEqual(lab.length, 1);
assert.strictEqual(lab[0].tipo, 'plan');
assert.strictEqual(lab[0].gravedad, 'ambar');

// Labor del plan (no repetitiva) hecha hoy: sale tachada, nunca protagonista
const hechaHoy = Object.assign({}, labor, { id: 'T4', titulo: 'Desinfecta', hechas: [{ fecha: HOY }] });
r = c.tareasDeHoy(base({ planTareas: [hechaHoy] }), a(7));
const lh = todas(r).filter(t => t.tareaId === 'T4');
assert.strictEqual(lh.length, 1);
assert.strictEqual(lh[0].tipo, 'plan');
assert.strictEqual(lh[0].hecha, true);
assert.strictEqual(lh[0].gravedad, null);
assert.strictEqual(lh[0].titulo, 'Desinfecta');
assert.strictEqual(lh[0].detalle, 'Galpón 1');
assert.strictEqual(lh[0].accion.etiqueta, 'Ver plan');
assert.strictEqual(lh[0].accion.ruta, '#/lote/L1/tiempo');
assert.ok(!r.protagonista || r.protagonista.tareaId !== 'T4');
r = c.tareasDeHoy(base({ lotes: [cerrado], planTareas: [Object.assign({}, hechaHoy, { loteId: 'L2' })] }), a(7));
assert.ok(todas(r).every(t => t.tareaId !== 'T4')); // lote cerrado: nada
// Labor quitada que tiene una hecha de hoy: no sale
r = c.tareasDeHoy(base({ planTareas: [Object.assign({}, hechaHoy, { estado: 'quitada' })] }), a(7));
assert.ok(todas(r).every(t => t.tareaId !== 'T4'));

// Una alerta de retiro es protagonista aun con tareas pendientes antes
const retiroReg = { id: 'rt1', loteId: 'L1', fecha: HOY, tipo: 'sanidad', datos: { retiroDias: 5, tratamiento: 'x' } };
r = c.tareasDeHoy(base({ registros: [retiroReg] }), a(7));
assert.ok(todas(r).some(t => t.id === 'retiro-rt1'));
assert.strictEqual(r.protagonista.id, 'retiro-rt1');

// Las alertas informativas no aparecen
const proxima = Object.assign({}, labor, { id: 'T5', fechaBase: '2026-12-16' });
r = c.tareasDeHoy(base({ planTareas: [proxima] }), a(7));
assert.ok(todas(r).every(t => t.gravedad !== 'info' && t.tareaId !== 'T5'));

// Rutina y alerta con el mismo tareaId: una sola vez
assert.strictEqual(todas(c.tareasDeHoy(base(), a(7))).filter(t => t.tareaId === 'T1').length, 1);

// Sin lotes
r = c.tareasDeHoy({ lotes: [], registros: [], vacunasPlan: [], inventario: [], planTareas: [] }, a(7));
assert.strictEqual(r.momentos.length, 0);
assert.strictEqual(r.protagonista, null);
assert.strictEqual(r.todoHecho, false);

// Todo hecho
const regs = [hue(1, 8), hue(2, 15), { id: 'm', loteId: 'L1', fecha: HOY, tipo: 'mortalidad', datos: { cantidad: 0 } }, { id: 'al', loteId: 'L1', fecha: HOY, tipo: 'alimento', datos: { kg: 1 } }];
r = c.tareasDeHoy(base({ registros: regs, planTareas: [Object.assign({}, rutina, { hechas: [{ fecha: HOY }] })] }), a(16));
assert.strictEqual(r.todoHecho, true);
assert.strictEqual(r.protagonista, null);

// Revisión 1: título de la labor sin repetir el lote; bandera de químico
const quim = Object.assign({}, labor, { id: 'TQ', titulo: 'Amprolio', quimico: { producto: 'x' } });
r = c.tareasDeHoy(base({ planTareas: [quim, labor] }), a(7));
const lq = todas(r).find(t => t.tareaId === 'TQ'), ln = todas(r).find(t => t.tareaId === 'T3');
assert.strictEqual(lq.quimico, true);
assert.ok(!ln.quimico);
assert.strictEqual(ln.titulo, 'Desparasita');
assert.strictEqual(ln.detalle, 'Galpón 1');

// Vacuna: vacunaId solo en la alerta individual, no en «N vacunas sin dato»
r = c.tareasDeHoy(base({ vacunasPlan: [vacunaVencida] }), a(7));
assert.strictEqual(todas(r).find(t => t.id === 'vacuna-v1').vacunaId, 'v1');
r = c.tareasDeHoy(base({ vacunasPlan: [{ id: 'v2', loteId: 'L1', nombre: 'Marek', fechaPrevista: '2026-12-01', sinDato: true }] }), a(7));
const sd = todas(r).filter(t => /sin dato/.test(t.titulo));
assert.ok(sd.length === 1 && sd[0].vacunaId === undefined);

// «Elegir las tareas del ciclo»: lote activo sin filas de plan
const sinPlan = (o = {}) => base(Object.assign({ planTareas: [] }, o));
r = c.tareasDeHoy(sinPlan(), a(7));
const el = todas(r).find(t => t.id === 'elegir-plan-L1');
assert.ok(el, 'falta el aviso de elegir tareas');
assert.strictEqual(el.tipo, 'alerta');
assert.strictEqual(el.gravedad, 'ambar');
assert.strictEqual(el.titulo, 'Elegir las tareas del ciclo');
assert.strictEqual(el.detalle, 'Galpón 1');
assert.strictEqual(el.accion.etiqueta, 'Elegir');
assert.strictEqual(el.accion.ruta, '#/lote/L1/tiempo');
assert.strictEqual(el.avisoPlan, true);
assert.notStrictEqual(r.protagonista && r.protagonista.id, 'elegir-plan-L1'); // ámbar no gana
assert.strictEqual(r.momentos.find(m => m.tareas.includes(el)).id, 'manana');
// descartado: no sale; con filas de plan: no sale; lote cerrado: no sale
assert.ok(!todas(c.tareasDeHoy(sinPlan({ planAvisados: ['L1'] }), a(7))).some(t => t.id === 'elegir-plan-L1'));
assert.ok(!todas(c.tareasDeHoy(base(), a(7))).some(t => t.id === 'elegir-plan-L1'));
assert.ok(!todas(c.tareasDeHoy(sinPlan({ lotes: [cerrado] }), a(7))).some(t => /^elegir-plan/.test(t.id)));
console.log('hoy.test.js OK');
