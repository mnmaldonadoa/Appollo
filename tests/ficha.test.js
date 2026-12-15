/* Cálculos de la ficha del lote (puros). */
const assert = require('node:assert');
const { cargar } = require('./cargar');
const c = cargar();

const postura = { id: 'L1', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: '2026-01-01', edadLlegadaDias: 0 };
const carne = { id: 'L2', genetica: 'cobb500', avesInicio: 1000, fechaLlegada: '2026-01-01', edadLlegadaDias: 0 };
const criolla = { id: 'L3', genetica: 'criolla', avesInicio: 12, fechaLlegada: '2026-01-01', edadLlegadaDias: 0 };
const rara = { id: 'L4', genetica: 'no-existe', avesInicio: 100, fechaLlegada: '2026-01-01', edadLlegadaDias: 0 };
const dia = (base, n) => { const d = new Date(base + 'T00:00:00'); d.setDate(d.getDate() + n); return c.hoyLocal(d); };
const reg = (loteId, fecha, tipo, datos) => ({ id: loteId + fecha + tipo, loteId, fecha, tipo, datos });
const J = x => JSON.parse(JSON.stringify(x));
const noNaN = x => { if (typeof x === 'number') assert.ok(Number.isFinite(x), 'NaN o infinito'); };

// modoFicha
assert.strictEqual(c.modoFicha(postura), 'postura');
assert.strictEqual(c.modoFicha(carne), 'carne');
assert.strictEqual(c.modoFicha(criolla), 'traspatio');
assert.strictEqual(c.modoFicha(rara), null);
assert.strictEqual(c.modoFicha({ ...carne, avesInicio: 20 }), 'carne');

// Mortalidad: 2 muertes de 100 -> 2 %; un registro con cantidad 0 no cuenta
const hoy = '2026-03-01';
let rs = [reg('L1', '2026-02-10', 'mortalidad', { cantidad: 1 }), reg('L1', '2026-02-20', 'mortalidad', { cantidad: 1 }), reg('L1', '2026-02-21', 'mortalidad', { cantidad: 0 })];
let t = c.tablaLote(postura, rs, hoy);
assert.deepStrictEqual(J(t.map(f => f.id)), ['mortalidad', 'alimento', 'peso']);
assert.strictEqual(t[0].tuLote, 2);
assert.ok(t[0].estandar > 0);
assert.deepStrictEqual(J(c.tablaLote(carne, [], hoy).map(f => f.id)), ['mortalidad', 'alimento', 'conversion']);

// Postura: 90 huevos/día 7 días
rs = []; for (let i = 0; i < 7; i++) rs.push(reg('L1', dia('2026-05-01', i), 'huevos', { cantidad: 90 }));
const edad = c.edadDias(postura, '2026-05-07');
let cf = c.cifraProtagonista(postura, rs, '2026-05-07');
assert.strictEqual(cf.etiqueta, 'Postura de esta semana');
assert.strictEqual(cf.modo, 'postura'); assert.strictEqual(cf.unidad, '%');
assert.strictEqual(cf.valor, 90);
assert.ok(cf.esperado > 0);
assert.strictEqual(cf.diferencia, 90 - cf.esperado);
assert.ok(edad > 100);

// Carne: peso
cf = c.cifraProtagonista(carne, [reg('L2', '2026-01-30', 'peso', { gramos: 1900 })], '2026-02-01');
assert.strictEqual(cf.etiqueta, 'Peso medio'); assert.strictEqual(cf.valor, 1900); assert.strictEqual(cf.unidad, 'g');
assert.strictEqual(cf.esperado, c.estandarDia(carne, '2026-01-30').pesoG);

// Traspatio
cf = c.cifraProtagonista(criolla, [reg('L3', '2026-06-01', 'huevos', { cantidad: 6 }), reg('L3', '2026-06-02', 'huevos', { cantidad: 4 })], '2026-06-02');
assert.strictEqual(cf.modo, 'traspatio'); assert.strictEqual(cf.etiqueta, 'Huevos por día'); assert.strictEqual(cf.valor, 5); assert.strictEqual(cf.unidad, 'huevos');

// Sin registros / genética desconocida: nada de NaN
for (const l of [postura, carne, criolla]) {
  cf = c.cifraProtagonista(l, [], hoy);
  assert.strictEqual(cf.valor, null); assert.strictEqual(cf.diferencia, null);
  for (const f of c.tablaLote(l, [], hoy)) { noNaN(f.tuLote); noNaN(f.estandar); }
  const s = c.serieSemanal(l, [], hoy);
  s.real.concat(s.estandar).forEach(noNaN);
  assert.ok(s.real.every(x => x === null));
}
assert.ok(c.tablaLote(rara, [], hoy).every(f => f.tuLote === null && f.estandar === null));
assert.strictEqual(c.cifraProtagonista(rara, [], hoy).valor, null);
assert.deepStrictEqual(J(c.serieSemanal(rara, [], hoy).etiquetas), []);
const sinFecha = { ...postura, fechaLlegada: 'xx' };
assert.deepStrictEqual(J(c.serieSemanal(sinFecha, [], hoy).etiquetas), []);
c.tablaLote(sinFecha, [], hoy).forEach(f => { noNaN(f.tuLote); noNaN(f.estandar); });

// Serie semanal: semana 30 -> 20 etiquetas, la última «sem. 30»
const hasta30 = dia('2026-01-01', 29 * 7 + 2);
let s = c.serieSemanal(postura, [], hasta30);
assert.strictEqual(s.etiquetas.length, 20); assert.strictEqual(s.etiquetas[19], 'sem. 30'); assert.strictEqual(s.etiquetas[0], 'sem. 11');
assert.strictEqual(s.real.length, 20); assert.strictEqual(s.estandar.length, 20);
s = c.serieSemanal(postura, [reg('L1', '2026-01-03', 'huevos', { cantidad: 50 })], '2026-01-10');
assert.deepStrictEqual(J(s.etiquetas), ['sem. 1', 'sem. 2']);
assert.strictEqual(s.real[0], 50);

// Alimento por ave
rs = []; for (let i = 0; i < 7; i++) rs.push(reg('L1', dia('2026-05-01', i), 'alimento', { kg: 11 }));
t = c.tablaLote(postura, rs, '2026-05-07');
assert.strictEqual(t[1].tuLote, 110); assert.ok(t[1].estandar > 0);

// Línea de tiempo
const tar = (id, o = {}) => ({ id, loteId: 'L1', titulo: 'Labor ' + id, categoria: 'sanidad', estado: 'activa', fechaBase: '2026-05-10', desdeDia: 0, hechas: [], ...o });
const H = '2026-05-10';
const lin = c.lineaTiempo(postura, [
  tar('prox', { fechaBase: '2026-05-14' }), tar('hoy', { fechaBase: H }), tar('atr', { fechaBase: '2026-05-08' }),
  tar('hecha', { fechaBase: '2026-05-01', hechas: [{ fecha: '2026-05-02' }] }), tar('diaria', { fechaBase: H, cadaDias: 1 }),
  tar('quitada', { estado: 'quitada', quitadaEn: '2026-05-05T10:00:00' })], [], H);
assert.deepStrictEqual(J(lin.filas.filter(i => i.tipo === 'tarea').map(i => i.id)), ['atr', 'hoy', 'prox']);
assert.deepStrictEqual(J(lin.filas.filter(i => i.tipo === 'tarea').map(i => i.estado)), ['atrasada', 'hoy', 'proxima']);
assert.strictEqual(lin.hechas.length, 1); assert.strictEqual(lin.hechas[0].id, 'hecha');
assert.deepStrictEqual(J(lin.rutina.map(i => i.id)), ['diaria']);
assert.ok(!lin.filas.some(i => i.id === 'diaria'));
assert.strictEqual(lin.quitadas.length, 1);
assert.strictEqual(lin.filas[0].semana, Math.floor(c.edadDias(postura, '2026-05-08') / 7) + 1);

// Vacunas y fases
const vac = [{ id: 'v1', loteId: 'L1', nombre: 'Newcastle', fechaPrevista: '2026-05-12' }, { id: 'v2', loteId: 'L1', nombre: 'Gumboro', fechaPrevista: '2026-05-01', fechaAplicada: '2026-05-02' }];
const l2 = c.lineaTiempo(postura, [], vac, H);
assert.deepStrictEqual(J(l2.filas.filter(i => i.tipo === 'vacuna').map(i => i.id)), ['v1']);
assert.strictEqual(l2.hechas[0].id, 'v2');
const joven = { ...postura, fechaLlegada: '2026-01-01' };
const l3 = c.lineaTiempo(joven, [], [], dia('2026-01-01', 15 * 7));
const fases = l3.filas.filter(i => i.tipo === 'fase');
assert.ok(fases.length > 0);
assert.ok(/^Cambiar a alimento de /.test(fases[0].titulo));
assert.ok(fases.every(i => i.fecha > dia('2026-01-01', 15 * 7)));
// Lote cerrado: mismas listas de tareas y vacunas, sin filas de cambio de alimento (el ciclo ya no sigue)
const abierto = c.lineaTiempo(joven, [tar('x')], [], dia('2026-01-01', 15 * 7));
const cerrado = c.lineaTiempo({ ...joven, estado: 'cerrado' }, [tar('x')], [], dia('2026-01-01', 15 * 7));
assert.ok(abierto.filas.some(i => i.tipo === 'fase'), 'el lote activo sí tiene filas de fase');
assert.ok(!cerrado.filas.some(i => i.tipo === 'fase'), 'el lote cerrado no tiene filas de fase');
assert.deepStrictEqual(J(cerrado.filas.map(i => i.id)), J(abierto.filas.filter(i => i.tipo !== 'fase').map(i => i.id)));
assert.ok(!c.lineaTiempo({ ...postura, estado: 'cerrado' }, [tar('x')], [], H).filas.some(i => i.tipo === 'fase'));
// Vacuna «sin dato» pasada: estado propio, nunca atrasada; con dato sigue atrasada
const vsd = [{ id: 'sd', loteId: 'L1', nombre: 'Marek', fechaPrevista: '2026-05-01', sinDato: true }, { id: 'at', loteId: 'L1', nombre: 'Viruela', fechaPrevista: '2026-05-02' },
  { id: 'sdf', loteId: 'L1', nombre: 'Futura', fechaPrevista: '2026-05-20', sinDato: true }];
const l4 = c.lineaTiempo(postura, [], vsd, H);
const est = id => l4.filas.find(i => i.id === id).estado;
assert.strictEqual(est('sd'), 'sindato'); assert.strictEqual(est('at'), 'atrasada'); assert.strictEqual(est('sdf'), 'proxima');
// Traspatio con muertas: lo esperado usa las aves vivas, no las iniciales
{
  const trasp = { ...criolla, avesInicio: 12 };
  const rg = [reg('L3', '2026-06-01', 'mortalidad', { cantidad: 2 }), reg('L3', '2026-06-02', 'huevos', { cantidad: 3 })];
  const vivas = c.estandarDia(trasp, '2026-06-02', undefined, 10).huevos, todas = c.estandarDia(trasp, '2026-06-02').huevos;
  assert.ok(vivas > 0 && vivas < todas, 'precondición: el esperado depende de las aves');
  const cm = c.cifraProtagonista(trasp, rg, '2026-06-02');
  assert.ok(Math.abs(cm.esperado - vivas) < 1e-9, 'cifra: esperado con 10 vivas, no con 12 (' + cm.esperado + ')');
  const n = Math.floor(c.edadDias(trasp, '2026-06-02') / 7) + 1, fin = dia('2026-01-01', n * 7 - 1);
  const sm = c.serieSemanal(trasp, rg, '2026-06-02');
  assert.strictEqual(sm.estandar[sm.estandar.length - 1], Math.round(c.estandarDia(trasp, fin, undefined, 10).huevos * 10) / 10, 'serie: estándar con vivas');
}

// semanasCiclo: semanas del ciclo completo según la genética
assert.strictEqual(c.semanasCiclo(postura), 80);
assert.strictEqual(c.semanasCiclo(criolla), c.GENETICAS.find(g => g.id === 'criolla').postura.fin);
assert.strictEqual(c.semanasCiclo(carne), Math.round(c.GENETICAS.find(g => g.id === 'cobb500').carne.ciclo / 7));
{ const g = c.GENETICAS.find(x => x.id === 'cobb500'); const ciclo = g.carne.ciclo; g.carne.ciclo = 42; assert.strictEqual(c.semanasCiclo(carne), 6); g.carne.ciclo = ciclo; }
assert.strictEqual(c.semanasCiclo(rara), null);
assert.strictEqual(c.semanasCiclo(null), null);
// etiquetaCerrado: el lote cerrado habla de «la última semana»
assert.strictEqual(c.cifraProtagonista(postura, [], '2026-03-01').etiquetaCerrado, 'Postura de la última semana');
assert.strictEqual(c.cifraProtagonista(criolla, [], '2026-03-01').etiquetaCerrado, c.cifraProtagonista(criolla, [], '2026-03-01').etiqueta);
assert.strictEqual(c.cifraProtagonista(carne, [], '2026-03-01').etiquetaCerrado, 'Peso medio');
assert.strictEqual(c.cifraProtagonista(rara, [], '2026-03-01').etiquetaCerrado, 'Postura de la última semana');
