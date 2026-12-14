/* LoteDatos (cerrar/reabrir/borrar/conteo) y Vacunas.aplicar, con la base en memoria. */
const assert = require('node:assert');
const { cargar } = require('./cargar');
const J = o => JSON.parse(JSON.stringify(o));

module.exports = (async () => {
  const c = cargar(), hoy = c.hoyLocal();
  let activo = 'L1', celebrado = [];
  c.App = { estado: { get loteActivoId() { return activo; } }, fijarLote(id) { activo = id; } };
  c.Celebrar.revisar = t => { celebrado.push(t); };
  assert.ok(c.LoteDatos && c.Vacunas, 'módulos cargados');

  // Vacunas.aplicar
  await c.DB.guardar('lotes', { id: 'L1', estado: 'activo', nombre: 'A' });
  await c.DB.guardar('lotes', { id: 'L2', estado: 'activo', nombre: 'B' });
  const v = await c.DB.guardar('vacunasPlan', { loteId: 'L1', nombre: 'Gumboro', via: 'agua', fechaPrevista: hoy });
  const ant = J({ r: await c.DB.listar('registros'), v: await c.DB.listar('vacunasPlan') });
  const und = await c.Vacunas.aplicar(v);
  const regs = await c.DB.listar('registros');
  assert.strictEqual(regs.length, 1);
  assert.strictEqual(regs[0].tipo, 'vacuna'); assert.strictEqual(regs[0].datos.planId, v.id); assert.strictEqual(regs[0].loteId, 'L1');
  assert.strictEqual((await c.DB.obtener('vacunasPlan', v.id)).fechaAplicada, hoy);
  await und();
  assert.deepStrictEqual(J({ r: await c.DB.listar('registros'), v: await c.DB.listar('vacunasPlan') }), ant);

  // cambiarEstado cerrar / deshacer
  const previo = J(await c.DB.obtener('lotes', 'L1'));
  const u2 = await c.LoteDatos.cambiarEstado('L1', true);
  const cer = await c.DB.obtener('lotes', 'L1');
  assert.strictEqual(cer.estado, 'cerrado'); assert.strictEqual(cer.fechaCierre, hoy);
  assert.strictEqual(activo, null); assert.deepStrictEqual(celebrado, ['cierre']);
  await u2();
  assert.deepStrictEqual(J(await c.DB.obtener('lotes', 'L1')), previo);
  assert.strictEqual(activo, 'L1');
  // reabrir
  const u3 = await c.LoteDatos.cambiarEstado('L1', true);
  const u4 = await c.LoteDatos.cambiarEstado('L1', false);
  const re = await c.DB.obtener('lotes', 'L1');
  assert.strictEqual(re.estado, 'activo'); assert.ok(!('fechaCierre' in re));
  await u4();
  assert.strictEqual((await c.DB.obtener('lotes', 'L1')).estado, 'cerrado');

  // conteo y borrar
  await c.DB.guardar('lotes', Object.assign(J(await c.DB.obtener('lotes', 'L1')), { estado: 'activo' }));
  await c.DB.guardar('registros', { loteId: 'L1', fecha: hoy, tipo: 'huevos', datos: { cantidad: 1 } });
  await c.DB.guardar('registros', { loteId: 'L1', fecha: hoy, tipo: 'mortalidad', datos: { cantidad: 0 } });
  await c.DB.guardar('registros', { loteId: 'L2', fecha: hoy, tipo: 'huevos', datos: { cantidad: 5 } });
  await c.DB.guardar('vacunasPlan', { loteId: 'L2', nombre: 'Z', fechaPrevista: hoy });
  await c.DB.guardar('planTareas', { loteId: 'L1', titulo: 'T', hechas: [] });
  await c.DB.guardar('planTareas', { loteId: 'L2', titulo: 'T2', hechas: [] });
  assert.deepStrictEqual(J(await c.LoteDatos.conteo('L1')), { registros: 2, vacunas: 1, tareas: 1 });
  await c.LoteDatos.borrar('L1');
  assert.ok(!(await c.DB.obtener('lotes', 'L1')));
  assert.deepStrictEqual(J(await c.LoteDatos.conteo('L1')), { registros: 0, vacunas: 0, tareas: 0 });
  assert.deepStrictEqual(J(await c.LoteDatos.conteo('L2')), { registros: 1, vacunas: 1, tareas: 1 });
  assert.ok(await c.DB.obtener('lotes', 'L2'));
  console.log('lotedatos ok');
})();
