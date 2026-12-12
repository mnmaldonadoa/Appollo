const assert = require('node:assert');
const { cargar } = require('./cargar');
const c = cargar();

const lote = { id: 'L1', nombre: 'A', genetica: 'hyline-brown', avesInicio: 100,
  fechaLlegada: '2026-01-01', edadLlegadaDias: 126, galpon: 'G1', estado: 'activo' };
const reg = (tipo, fecha, datos) => ({ id: tipo + fecha, loteId: 'L1', fecha, tipo, datos });

assert.strictEqual(c.hoyLocal(new Date(2026, 10, 3, 23, 30)), '2026-11-03');
assert.strictEqual(c.edadDias(lote, '2026-01-11'), 136);

const mort = [reg('mortalidad', '2026-02-01', { cantidad: 3 }), reg('mortalidad', '2026-02-02', { cantidad: 2 })];
assert.strictEqual(c.avesVivas(lote, mort, '2026-02-10'), 95);
assert.strictEqual(c.avesVivas(lote, mort, '2026-02-01'), 97);
assert.strictEqual(c.mortalidadPct(lote, mort, '2026-02-10'), 5);
assert.strictEqual(c.viabilidad(lote, mort, '2026-02-10'), 95);

const todas = [reg('mortalidad', '2026-02-01', { cantidad: 100 }), reg('huevos', '2026-02-02', { cantidad: 5 }), reg('alimento', '2026-02-02', { kg: 10 })];
assert.strictEqual(c.pctPostura(lote, todas, '2026-02-02'), null);
assert.strictEqual(c.conversion(lote, todas, '2026-02-02'), null);
assert.strictEqual(c.mortalidadPct({ ...lote, avesInicio: 0 }, [], '2026-02-02'), null);

const h = [...mort, reg('huevos', '2026-02-10', { cantidad: 90 })];
assert.ok(Math.abs(c.pctPostura(lote, h, '2026-02-10') - 94.7) < 0.1);

const lote30 = { ...lote, edadLlegadaDias: 210 }; // 30 semanas
const e = c.estandarDia(lote30, lote30.fechaLlegada, 2800);
const p = c.GENETICAS.find(g => g.id === 'hyline-brown').postura;
assert.ok(Math.abs(e.hdPct - c.hdStd(p, 30)) <= 1);
assert.ok(e.alimentoKg > 0 && e.huevos > 0);

const lc = { ...lote, genetica: 'cobb500', edadLlegadaDias: 0 };
const ec = c.estandarDia(lc, '2026-01-21', 2800);
assert.strictEqual(ec.huevos, 0); assert.strictEqual(ec.hdPct, null); assert.ok(ec.pesoG > 0);

const r = c.rendimiento(lote30, [reg('huevos', lote30.fechaLlegada, { cantidad: 80 })], lote30.fechaLlegada);
assert.ok(r > 0 && Number.isFinite(r));

/* ---- Carne: conversión acumulada y rendimiento (peso real / estándar) ---- */
const carne = { id: 'L1', nombre: 'B', genetica: 'cobb500', avesInicio: 100, fechaLlegada: '2026-01-01', edadLlegadaDias: 0, galpon: 'G', estado: 'activo' };
const rc = [reg('alimento', '2026-01-10', { kg: 20 }), reg('alimento', '2026-01-20', { kg: 30 }), reg('peso', '2026-01-20', { gramos: 800 }),
  reg('mortalidad', '2026-01-15', { cantidad: 10 })];
// 90 aves vivas × 0,8 kg = 72 kg vivos; 50 kg de alimento acumulado -> 50/72
assert.ok(Math.abs(c.conversion(carne, rc, '2026-01-20') - 50 / 72) < 1e-9);
// sólo cuenta el alimento hasta la fecha consultada y el último peso hasta esa fecha
assert.strictEqual(c.conversion(carne, rc, '2026-01-10'), null, 'sin peso registrado aún');
assert.strictEqual(c.conversion(carne, [reg('peso', '2026-01-20', { gramos: 800 })], '2026-01-20'), null, 'sin alimento');
const std20 = c.estandarDia(carne, '2026-01-20', 2800).pesoG;
assert.ok(std20 > 0);
assert.ok(Math.abs(c.rendimiento(carne, rc, '2026-01-20') - 100 * 800 / std20) < 1e-9);
assert.strictEqual(c.rendimiento(carne, [reg('alimento', '2026-01-20', { kg: 5 })], '2026-01-20'), null, 'sin peso: null');
// el peso más reciente manda
const rc2 = rc.concat(reg('peso', '2026-01-18', { gramos: 600 }));
assert.ok(Math.abs(c.rendimiento(carne, rc2, '2026-01-20') - 100 * 800 / std20) < 1e-9);
assert.ok(Math.abs(c.rendimiento(carne, rc2, '2026-01-18') - 100 * 600 / c.estandarDia(carne, '2026-01-18', 2800).pesoG) < 1e-9);

// sugerenciaRegistro: el contador empieza en 0 y el estándar va como sugerencia («Lo normal hoy: unos N»)
{
  const L = { id: 'S1', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: '2026-01-01', edadLlegadaDias: 200, estado: 'activo' };
  const C = { id: 'S2', genetica: 'cobb500', avesInicio: 100, fechaLlegada: '2026-01-01', edadLlegadaDias: 1, estado: 'activo' };
  const h = c.sugerenciaRegistro('huevos', L, [], '2026-01-20', 2800);
  assert.strictEqual(h.valor, 0); assert.ok(h.sugerido > 0 && Number.isInteger(h.sugerido), 'huevos: sugerido entero > 0');
  const a = c.sugerenciaRegistro('alimento', L, [], '2026-01-20', 2800);
  assert.strictEqual(a.valor, 0); assert.ok(a.sugerido > 0, 'alimento: sugerido > 0');
  assert.strictEqual(Math.round(a.sugerido * 10) / 10, a.sugerido, 'alimento: una cifra decimal');
  const pc = c.sugerenciaRegistro('peso', C, [], '2026-01-20', 2800);
  assert.strictEqual(pc.valor, 0); assert.ok(pc.sugerido > 0, 'peso en carne: sugerido el estándar');
  assert.strictEqual(c.sugerenciaRegistro('peso', L, [], '2026-01-20', 2800).sugerido, null, 'peso en postura: sin sugerido (pesoG es del huevo)');
  const pu = c.sugerenciaRegistro('peso', C, [{ loteId: 'S2', tipo: 'peso', fecha: '2026-01-18', datos: { gramos: 640 } }], '2026-01-20', 2800);
  assert.strictEqual(pu.valor, 640); assert.strictEqual(pu.ultimo, true, 'peso: el último registrado');
  assert.strictEqual(c.sugerenciaRegistro('mortalidad', L, [], '2026-01-20', 2800).valor, 1);
  assert.strictEqual(c.sugerenciaRegistro('huevos', { ...L, genetica: 'no-existe' }, [], '2026-01-20', 2800).sugerido, null, 'sin estándar: null');
}
console.log('sugerenciaRegistro OK');

// Unidades: alimento en kg, lb, quintales o sacos (tamaño en Ajustes); peso en g, lb o kg; promedio de una muestra
{
  const near = (a, b) => Math.abs(a - b) < 1e-3; // aKg redondea a gramos
  assert.ok(near(c.aKg(1, 'qq'), 45.359237) && near(c.aKg(10, 'lb'), 4.5359237) && c.aKg(3, 'kg') === 3);
  assert.strictEqual(c.aKg(2, 'saco', 40), 80); assert.strictEqual(c.aKg(2, 'saco', 45.36), 90.72);
  assert.ok(Number.isNaN(c.aKg(2, 'saco', 0)) && Number.isNaN(c.aKg(2, 'saco')) && Number.isNaN(c.aKg(2, 'otra')), 'saco sin tamaño o unidad rara: NaN');
  assert.ok(near(c.deKg(45.359237, 'qq'), 1) && c.deKg(80, 'saco', 40) === 2);
  assert.ok(near(c.aGramos(2, 'lb'), 907.18474) && c.aGramos(1.5, 'kg') === 1500 && c.aGramos(800, 'g') === 800);
  assert.ok(near(c.deGramos(907.18474, 'lb'), 2));
  assert.strictEqual(c.promedioPesos(['1,5', '2', '', 'x', -1, 0], 'kg'), 1750, 'coma decimal, ignora vacíos y no positivos');
  assert.ok(near(c.promedioPesos([2, 4], 'lb'), 3 * 453.59237));
  assert.strictEqual(c.promedioPesos([], 'g'), null);
  assert.ok(c.validarRegistro('alimento', { kg: c.aKg(2, 'saco', 40), entrada: { valor: 2, unidad: 'saco' } }, lote, [], '2026-01-20').ok);
}
console.log('unidades OK');
