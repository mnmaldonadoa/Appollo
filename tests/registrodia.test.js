/* RegistroDia: guardado del registro diario (nuevo/sumar/reemplazar), inventario y deshacer exacto.
   Inventario vive en src/vistas/inventario.js (necesita document): aquí se reproduce su descontarAlimento
   con calcularDescuento/kgDescontados reales. */
const assert = require('node:assert');
const { cargar, } = require('./cargar');

const J = o => JSON.parse(JSON.stringify(o));
function nuevo() {
  const c = cargar();
  c.Inventario = {
    async descontarAlimento(kg) {
      if (typeof kg !== 'number' || !Number.isFinite(kg)) return { aplicadoKg: 0 };
      const item = (await c.DB.listar('inventario')).filter(i => i.vinculoAlimento === true)[0];
      if (!item) return { aplicadoKg: 0 };
      const nueva = c.calcularDescuento(item, kg), aplicadoKg = c.kgDescontados(item, kg);
      if (nueva === item.cantidad || !Number.isFinite(Number(nueva))) return { aplicadoKg: 0 };
      await c.DB.guardar('inventario', Object.assign({}, item, { cantidad: nueva }));
      return { aplicadoKg };
    }
  };
  return c;
}
const estado = async c => J({ r: await c.DB.listar('registros'), i: await c.DB.listar('inventario') });
const lote = { id: 'L1' };

module.exports = (async () => {
  let c = nuevo(); const R = c.RegistroDia, hoy = c.hoyLocal();
  assert.ok(R, 'RegistroDia existe');

  // existente
  const regs = [{ id: 1, loteId: 'L1', fecha: hoy, tipo: 'huevos', datos: {} }, { id: 2, loteId: 'L2', fecha: hoy, tipo: 'huevos', datos: {} }];
  assert.strictEqual(R.existente(regs, 'L1', 'huevos', hoy).id, 1);
  assert.strictEqual(R.existente(regs, 'L1', 'peso', hoy), null);
  assert.strictEqual(R.existente(regs, 'L1', 'huevos', '2000-01-01'), null);

  // sumar
  assert.deepStrictEqual(J(R.sumar('huevos', { cantidad: 10, rotos: 1 }, { cantidad: 5, rotos: 2 })), { cantidad: 15, rotos: 3 });
  assert.deepStrictEqual(J(R.sumar('alimento', { kg: 1.1, entrada: 'sacos' }, { kg: 2.2 })), { kg: 3.3 });
  assert.deepStrictEqual(J(R.sumar('mortalidad', { cantidad: 1 }, { cantidad: 2, causa: 'calor' })), { cantidad: 3, causa: 'calor' });

  // nuevo huevos + deshacer
  let antes = await estado(c);
  let und = await R.guardar({ lote, tipo: 'huevos', datos: { cantidad: 10, rotos: 0 }, modo: 'nuevo' });
  let rs = await c.DB.listar('registros');
  assert.strictEqual(rs.length, 1);
  assert.strictEqual(rs[0].loteId, 'L1'); assert.strictEqual(rs[0].fecha, hoy); assert.strictEqual(rs[0].tipo, 'huevos');
  assert.ok(rs[0].creado && !rs[0].editado);
  await und();
  assert.deepStrictEqual(await estado(c), antes);

  // sumar huevos 10+5
  await R.guardar({ lote, tipo: 'huevos', datos: { cantidad: 10, rotos: 0 }, modo: 'nuevo' });
  const ex = (await c.DB.listar('registros'))[0];
  antes = await estado(c);
  und = await R.guardar({ lote, tipo: 'huevos', datos: { cantidad: 5, rotos: 0 }, modo: 'sumar', existente: J(ex) });
  rs = await c.DB.listar('registros');
  assert.strictEqual(rs.length, 1); assert.strictEqual(rs[0].datos.cantidad, 15); assert.ok(rs[0].editado);
  await und();
  assert.deepStrictEqual(await estado(c), antes);

  // reemplazar peso
  c = nuevo(); const P = c.RegistroDia;
  await P.guardar({ lote, tipo: 'peso', datos: { gramos: 900 }, modo: 'nuevo' });
  const pe = (await c.DB.listar('registros'))[0]; antes = await estado(c);
  und = await P.guardar({ lote, tipo: 'peso', datos: { gramos: 1200 }, modo: 'reemplazar', existente: J(pe) });
  rs = await c.DB.listar('registros');
  assert.strictEqual(rs.length, 1); assert.strictEqual(rs[0].datos.gramos, 1200); assert.ok(rs[0].editado);
  await und();
  assert.deepStrictEqual(await estado(c), antes);

  // alimento con inventario
  c = nuevo(); const A = c.RegistroDia;
  await c.DB.guardar('inventario', { nombre: 'Balanceado', unidad: 'kg', cantidad: 100, vinculoAlimento: true });
  antes = await estado(c);
  und = await A.guardar({ lote, tipo: 'alimento', datos: { kg: 20 }, modo: 'nuevo' });
  assert.strictEqual((await c.DB.listar('inventario'))[0].cantidad, 80);
  let ali = (await c.DB.listar('registros'))[0];
  assert.strictEqual(ali.datos.descontadoKg, 20); assert.strictEqual(ali.datos.kg, 20);
  const antesSumar = await estado(c);
  const und2 = await A.guardar({ lote, tipo: 'alimento', datos: { kg: 5 }, modo: 'sumar', existente: J(ali) });
  assert.strictEqual((await c.DB.listar('inventario'))[0].cantidad, 75);
  ali = (await c.DB.listar('registros'))[0];
  assert.strictEqual(ali.datos.kg, 25); assert.strictEqual(ali.datos.descontadoKg, 25);
  await und2();
  assert.deepStrictEqual(await estado(c), antesSumar);
  const und3 = await A.guardar({ lote, tipo: 'alimento', datos: { kg: 10 }, modo: 'reemplazar', existente: J((await c.DB.listar('registros'))[0]) });
  assert.strictEqual((await c.DB.listar('inventario'))[0].cantidad, 90);
  assert.strictEqual((await c.DB.listar('registros'))[0].datos.descontadoKg, 10);
  await und3();
  assert.deepStrictEqual(await estado(c), antesSumar);
  await und();
  assert.deepStrictEqual(await estado(c), antes);
  assert.strictEqual((await c.DB.listar('inventario'))[0].cantidad, 100);

  // descuento recortado por falta de existencias: deshacer devuelve lo descontado (descontadoKg), no lo anotado (kg)
  c = nuevo(); const K = c.RegistroDia;
  await c.DB.guardar('inventario', { nombre: 'Poco', unidad: 'kg', cantidad: 10, vinculoAlimento: true });
  antes = await estado(c);
  und = await K.guardar({ lote, tipo: 'alimento', datos: { kg: 25 }, modo: 'nuevo' });
  const recortado = (await c.DB.listar('registros'))[0];
  assert.strictEqual(recortado.datos.kg, 25); assert.strictEqual(recortado.datos.descontadoKg, 10);
  assert.strictEqual((await c.DB.listar('inventario'))[0].cantidad, 0);
  await und();
  assert.strictEqual((await c.DB.listar('inventario'))[0].cantidad, 10, 'deshacer devuelve descontadoKg (10), no kg (25)');
  assert.deepStrictEqual(await estado(c), antes);

  // guardarVarios: éxito y deshacer en bloque
  c = nuevo(); const V = c.RegistroDia;
  await c.DB.guardar('inventario', { nombre: 'B', unidad: 'kg', cantidad: 50, vinculoAlimento: true });
  antes = await estado(c);
  und = await V.guardarVarios([
    { lote, tipo: 'huevos', datos: { cantidad: 8, rotos: 0 }, modo: 'nuevo' },
    { lote, tipo: 'alimento', datos: { kg: 12 }, modo: 'nuevo' }]);
  assert.strictEqual((await c.DB.listar('registros')).length, 2);
  assert.strictEqual((await c.DB.listar('inventario'))[0].cantidad, 38);
  await und();
  assert.deepStrictEqual(await estado(c), antes);

  // guardarVarios con el 2.º inválido: deja la base como antes
  await assert.rejects(V.guardarVarios([
    { lote, tipo: 'alimento', datos: { kg: 12 }, modo: 'nuevo' },
    { lote, tipo: 'inexistente', datos: {}, modo: 'nuevo' }]));
  assert.deepStrictEqual(await estado(c), antes);
  assert.strictEqual((await c.DB.listar('inventario'))[0].cantidad, 50);

  // borrar: alimento con descontadoKg 20 devuelve +20 y deshacer vuelve exacto
  {
    const c2 = nuevo(), R2 = c2.RegistroDia, hoy2 = c2.hoyLocal();
    await c2.DB.guardar('lotes', { id: 'L1', estado: 'activo' });
    await c2.DB.guardar('inventario', { nombre: 'B', unidad: 'kg', cantidad: 30, vinculoAlimento: true });
    const ra = await c2.DB.guardar('registros', { loteId: 'L1', fecha: hoy2, tipo: 'alimento', datos: { kg: 20, descontadoKg: 20 }, creado: 'x' });
    const ant = await estado(c2);
    const u = await R2.borrar(ra.id);
    assert.strictEqual(typeof u, 'function');
    assert.strictEqual((await c2.DB.listar('registros')).length, 0);
    assert.strictEqual((await c2.DB.listar('inventario'))[0].cantidad, 50);
    await u();
    assert.deepStrictEqual(await estado(c2), ant);
    // registro inexistente: sin cambios
    const nada = await R2.borrar('no-existe');
    assert.deepStrictEqual(J(nada), { mensaje: 'Ese registro ya no está' });
    // mortalidad 0 es un registro valido y se borra
    const rm = await c2.DB.guardar('registros', { loteId: 'L1', fecha: hoy2, tipo: 'mortalidad', datos: { cantidad: 0 }, creado: 'y' });
    const um = await R2.borrar(rm.id);
    assert.strictEqual(typeof um, 'function');
    await um();
    assert.strictEqual((await c2.DB.obtener('registros', rm.id)).datos.cantidad, 0);
  }

  // borrar vacuna con planId: quita fechaAplicada; deshacer la repone
  {
    const c2 = nuevo(), R2 = c2.RegistroDia, hoy2 = c2.hoyLocal();
    await c2.DB.guardar('lotes', { id: 'L1', estado: 'activo' });
    const v = await c2.DB.guardar('vacunasPlan', { loteId: 'L1', nombre: 'Newcastle', fechaPrevista: hoy2, fechaAplicada: hoy2 });
    const rv = await c2.DB.guardar('registros', { loteId: 'L1', fecha: hoy2, tipo: 'vacuna', datos: { nombre: 'Newcastle', planId: v.id }, creado: 'x' });
    const ant = J({ r: await c2.DB.listar('registros'), v: await c2.DB.listar('vacunasPlan') });
    const u = await R2.borrar(rv.id);
    assert.strictEqual((await c2.DB.obtener('vacunasPlan', v.id)).fechaAplicada, undefined);
    assert.strictEqual((await c2.DB.listar('registros')).length, 0);
    await u();
    assert.deepStrictEqual(J({ r: await c2.DB.listar('registros'), v: await c2.DB.listar('vacunasPlan') }), ant);
  }

  // borrar labor del plan: quita la hecha de esa fecha; deshacer la repone; lote cerrado -> mensaje y nada cambia
  {
    const c2 = nuevo(), R2 = c2.RegistroDia, hoy2 = c2.hoyLocal();
    await c2.DB.guardar('lotes', { id: 'L1', estado: 'activo' });
    await c2.DB.guardar('lotes', { id: 'L2', estado: 'cerrado' });
    const t = await c2.DB.guardar('planTareas', { loteId: 'L1', titulo: 'Limpiar', hechas: [{ fecha: hoy2 }, { fecha: '2000-01-01' }] });
    const rp = await c2.DB.guardar('registros', { loteId: 'L1', fecha: hoy2, tipo: 'plan', datos: { titulo: 'Limpiar', tareaId: t.id }, creado: 'x' });
    const ant = J({ r: await c2.DB.listar('registros'), t: await c2.DB.listar('planTareas') });
    const u = await R2.borrar(rp.id);
    assert.deepStrictEqual(J((await c2.DB.obtener('planTareas', t.id)).hechas), [{ fecha: '2000-01-01' }]);
    await u();
    assert.deepStrictEqual(J({ r: await c2.DB.listar('registros'), t: await c2.DB.listar('planTareas') }), ant);
    const t2 = await c2.DB.guardar('planTareas', { loteId: 'L2', titulo: 'X', hechas: [{ fecha: hoy2 }] });
    const rc = await c2.DB.guardar('registros', { loteId: 'L2', fecha: hoy2, tipo: 'plan', datos: { titulo: 'X', tareaId: t2.id }, creado: 'x' });
    const ant2 = J({ r: await c2.DB.listar('registros'), t: await c2.DB.listar('planTareas') });
    const res = await R2.borrar(rc.id);
    assert.deepStrictEqual(J(res), { mensaje: 'El lote está cerrado' });
    assert.deepStrictEqual(J({ r: await c2.DB.listar('registros'), t: await c2.DB.listar('planTareas') }), ant2);
  }
  console.log('registrodia ok');
})();
