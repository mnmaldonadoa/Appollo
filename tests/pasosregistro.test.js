/* Pasos del asistente de registro (puros). */
const assert = require('node:assert');
const { cargar } = require('./cargar');
const c = cargar();

const tipos = ps => Array.from(ps, p => p.tipo);
const postura = { id: 'L1', genetica: 'hyline-brown', avesInicio: 1000 };
const carne = { id: 'L2', genetica: 'cobb500', avesInicio: 500 };
const criolla = { id: 'L3', genetica: 'criolla', avesInicio: 12 };
const doble = { id: 'L4', genetica: 'rhode-island', avesInicio: 80 };
const carnePeq = { id: 'L5', genetica: 'cobb500', avesInicio: 20 };
const desconocida = { id: 'L6', genetica: 'no-existe', avesInicio: 100 };

assert.deepStrictEqual(tipos(c.pasosRegistro(postura)), ['huevos', 'mortalidad', 'alimento']);
assert.deepStrictEqual(tipos(c.pasosRegistro(doble)), ['huevos', 'mortalidad', 'alimento']);
assert.deepStrictEqual(tipos(c.pasosRegistro(carne)), ['peso', 'mortalidad', 'alimento']);
assert.deepStrictEqual(tipos(c.pasosRegistro(carnePeq)), ['peso', 'mortalidad', 'alimento']); // carne manda sobre traspatio
assert.deepStrictEqual(tipos(c.pasosRegistro(criolla)), ['huevos', 'mortalidad']);
assert.deepStrictEqual(tipos(c.pasosRegistro(desconocida)), ['huevos', 'mortalidad', 'alimento']);
// Traspatio: postura con menos de 50 aves -> huevos y mortalidad; sin avesInicio (o no numérico) -> secuencia de postura
assert.deepStrictEqual(tipos(c.pasosRegistro({ id: 'L7', genetica: 'hyline-brown', avesInicio: 30 })), ['huevos', 'mortalidad']);
assert.deepStrictEqual(tipos(c.pasosRegistro({ id: 'L8', genetica: 'hyline-brown', avesInicio: 49 })), ['huevos', 'mortalidad']);
assert.deepStrictEqual(tipos(c.pasosRegistro({ id: 'L9', genetica: 'hyline-brown', avesInicio: 50 })), ['huevos', 'mortalidad', 'alimento']);
for (const sin of [undefined, null, NaN, '', 'muchas']) {
  assert.deepStrictEqual(tipos(c.pasosRegistro({ id: 'L10', genetica: 'hyline-brown', avesInicio: sin })), ['huevos', 'mortalidad', 'alimento'], 'avesInicio ' + String(sin));
}
assert.deepStrictEqual(tipos(c.pasosRegistro({ id: 'L11', genetica: 'hyline-brown' })), ['huevos', 'mortalidad', 'alimento']); // sin la propiedad
assert.deepStrictEqual(tipos(c.pasosRegistro({ id: 'L12', genetica: 'cobb500' })), ['peso', 'mortalidad', 'alimento']);

// Con tipo: solo ese paso
const solo = c.pasosRegistro(postura, 'alimento');
assert.deepStrictEqual(tipos(solo), ['alimento']);
assert.strictEqual(solo[0].pregunta, '¿Cuánto alimento diste?');
assert.deepStrictEqual(Array.from(solo[0].unidades), ['kg', 'lb', 'sacos']);
assert.deepStrictEqual(tipos(c.pasosRegistro(criolla, 'alimento')), ['alimento']);

// Preguntas y unidades exactas
const todos = c.pasosRegistro(postura).concat(c.pasosRegistro(carne, 'peso'));
const por = t => todos.find(p => p.tipo === t);
assert.strictEqual(por('huevos').pregunta, '¿Cuántos huevos recogiste?');
assert.strictEqual(por('mortalidad').pregunta, '¿Cuántas aves murieron hoy?');
assert.strictEqual(por('peso').pregunta, '¿Cuánto pesan en promedio?');
assert.deepStrictEqual(Array.from(por('peso').unidades), ['g', 'kg', 'lb']);
assert.deepStrictEqual(Array.from(por('huevos').unidades), []);
assert.deepStrictEqual(Array.from(por('mortalidad').unidades), []);

// valorAyer
const hoy = '2026-12-13';
const regs = [
  { id: 1, loteId: 'L1', fecha: '2026-12-12', tipo: 'huevos', datos: { cantidad: 1092, rotos: 3 }, creado: '2026-12-12T10:00:00.000Z' },
  { id: 2, loteId: 'L1', fecha: '2026-12-11', tipo: 'huevos', datos: { cantidad: 900 }, creado: '2026-12-11T10:00:00.000Z' },
  { id: 3, loteId: 'L2', fecha: '2026-12-12', tipo: 'huevos', datos: { cantidad: 5 }, creado: '2026-12-12T10:00:00.000Z' },
  { id: 4, loteId: 'L1', fecha: '2026-12-12', tipo: 'alimento', datos: { kg: 110 }, creado: '2026-12-12T10:00:00.000Z' },
  { id: 5, loteId: 'L2', fecha: '2026-12-12', tipo: 'peso', datos: { gramos: 450 }, creado: '2026-12-12T10:00:00.000Z' },
  { id: 6, loteId: 'L1', fecha: '2026-12-12', tipo: 'mortalidad', datos: { cantidad: 'x' }, creado: '2026-12-12T10:00:00.000Z' }
];
assert.strictEqual(c.valorAyer(regs, 'L1', 'huevos', hoy), 1092);
assert.strictEqual(c.valorAyer(regs, 'L1', 'alimento', hoy), 110);
assert.strictEqual(c.valorAyer(regs, 'L2', 'peso', hoy), 450);
assert.strictEqual(c.valorAyer(regs, 'L1', 'peso', hoy), null);
assert.strictEqual(c.valorAyer(regs.slice(1), 'L1', 'huevos', hoy), null);
assert.strictEqual(c.valorAyer(regs, 'L1', 'mortalidad', hoy), null); // no finito
assert.strictEqual(c.valorAyer([], 'L1', 'huevos', hoy), null);
assert.strictEqual(c.valorAyer(regs, 'L1', 'huevos', '2026-12-12'), 900); // cruza mes/día
assert.strictEqual(c.valorAyer([{ loteId: 'L1', fecha: '2026-12-31', tipo: 'huevos', datos: { cantidad: 7 } }], 'L1', 'huevos', '2027-01-01'), 7);
// Varios el mismo día: gana el último por editado || creado
const varios = [
  { id: 1, loteId: 'L1', fecha: '2026-12-12', tipo: 'huevos', datos: { cantidad: 10 }, creado: '2026-12-12T08:00:00.000Z', editado: '2026-12-12T20:00:00.000Z' },
  { id: 2, loteId: 'L1', fecha: '2026-12-12', tipo: 'huevos', datos: { cantidad: 20 }, creado: '2026-12-12T12:00:00.000Z' }
];
assert.strictEqual(c.valorAyer(varios, 'L1', 'huevos', hoy), 10);
assert.strictEqual(c.valorAyer(null, 'L1', 'huevos', hoy), null);
console.log('pasosregistro.test.js OK');
