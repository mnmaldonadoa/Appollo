/* NuevoLote.planVacunas: regla de omisión, repetición cada 63 días y corte en la edad máxima de la genética. */
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { cargar } = require('./cargar');

const ctx = cargar();
ctx.window = ctx; // nuevoLote.js cuelga VISTAS/ACCIONES de window; el resto (DB, App, DOM) solo se usa dentro de funciones
const p = path.join(__dirname, '..', 'src', 'vistas', 'nuevoLote.js');
const NuevoLote = vm.runInContext(fs.readFileSync(p, 'utf8') + '\n;NuevoLote', ctx, { filename: p });
const plan = (gid, edadLlegadaDias, fechaLlegada = '2026-01-01') =>
  JSON.parse(JSON.stringify(NuevoLote.planVacunas(ctx.GENETICAS.find(g => g.id === gid), { id: 'L1', fechaLlegada, edadLlegadaDias })));
const dias = (a, b) => Math.round((Date.UTC(...b.split('-').map((x, i) => i === 1 ? x - 1 : +x)) - Date.UTC(...a.split('-').map((x, i) => i === 1 ? x - 1 : +x))) / 864e5);
const de = (arr, id) => arr.filter(x => x.vacunaId === id).map(x => x.fechaPrevista);

// 1. Llegada a 0 días: todas las vacunas, a su día de vida, con fecha = llegada + d; ordenadas por fecha
let r = plan('hyline-brown', 0);
assert.strictEqual(de(r, 'v_marek')[0], '2026-01-02', 'Marek (día 1) = llegada + 1');
assert.strictEqual(de(r, 'v_oleo')[0], '2026-04-23', 'oleosa (día 112) = 2026-01-01 + 112');
assert.ok(r.every(x => x.loteId === 'L1' && x.nombre && x.via), 'cada vacuna lleva lote, nombre y vía');
assert.deepStrictEqual(r.map(x => x.fechaPrevista), r.map(x => x.fechaPrevista).slice().sort(), 'ordenado por fecha');

// 2. Regla de omisión: las vacunas de un día de vida anterior a la edad de llegada no se programan; la de ese mismo día sí
r = plan('hyline-brown', 35);
assert.deepStrictEqual(['v_marek', 'v_nb1', 'v_gum1', 'v_gum2'].map(id => de(r, id).length), [0, 0, 0, 0], 'omite las anteriores a los 35 días');
assert.deepStrictEqual(de(r, 'v_nb2'), ['2026-01-01'], 'la del día exacto de llegada (35) se programa ese mismo día');
assert.strictEqual(de(r, 'v_vir')[0], '2026-01-15', 'día 49 = llegada + 14');
r = plan('hyline-brown', 36);
assert.strictEqual(de(r, 'v_nb2').length, 0, 'edad 36 ya pasó el día 35');

// 3. Repetición cada 63 días (Newcastle de refuerzo) desde el día 140 hasta la edad máxima (693)
r = plan('hyline-brown', 0);
const ref = de(r, 'v_ref');
assert.strictEqual(ref.length, 9, '140, 203, ... 644 (9 aplicaciones): la siguiente, 707, pasa de 693');
assert.strictEqual(ref[0], '2026-05-21', 'primera a los 140 días');
for (let i = 1; i < ref.length; i++) assert.strictEqual(dias(ref[i - 1], ref[i]), 63, 'separadas 63 días');
assert.strictEqual(dias('2026-01-01', ref[ref.length - 1]), 644, 'última a los 644 días');
assert.ok(dias('2026-01-01', ref[ref.length - 1]) <= NuevoLote.maxDias(ctx.GENETICAS.find(g => g.id === 'hyline-brown')), 'nunca después de la edad máxima');
assert.strictEqual(r.length, 10 + 9, '10 vacunas de una sola vez + 9 aplicaciones del refuerzo');

// 4. Omisión también en las repeticiones: llegada a 200 días -> solo desde el día 203
r = plan('hyline-brown', 200);
assert.deepStrictEqual(de(r, 'v_ref').map(f => dias('2026-01-01', f)), [3, 66, 129, 192, 255, 318, 381, 444], 'repeticiones 203..644 desde la llegada a 200');
assert.strictEqual(de(r, 'v_cor2').length, 0);
assert.strictEqual(r.length, 8, 'a los 200 días solo quedan las repeticiones');

// 5. Corte exacto: si la repetición cae justo en la edad máxima, entra; un día más, no
assert.strictEqual(NuevoLote.maxDias(ctx.GENETICAS.find(g => g.id === 'hyline-brown')), 693);
r = plan('hyline-brown', 693);
assert.strictEqual(r.length, 0, 'llegar con la edad máxima: no queda nada por programar');

// 6. Carne: sin repeticiones, y solo hasta lo que dura el ciclo
r = plan('cobb500', 0);
assert.deepStrictEqual(r.map(x => x.vacunaId), ['b_inc', 'b_nb', 'b_gum', 'b_nd'], 'Cobb 500: las 4 vacunas, ordenadas');
assert.deepStrictEqual(plan('cobb500', 10).map(x => x.vacunaId), ['b_gum', 'b_nd'], 'llegar a 10 días omite Newcastle del día 8');
r = plan('campero', 30);
assert.deepStrictEqual(r.map(x => x.vacunaId), ['b_vir', 'b_nd2']);

// 7. Criolla repite Newcastle cada 63 días (140 + 63k) como la de postura
r = plan('criolla', 0);
assert.ok(de(r, 'v_ref').length >= 2 && dias(de(r, 'v_ref')[0], de(r, 'v_ref')[1]) === 63);

// 8. planSugerido: valores esperados fijos (catálogo de Hy-Line Brown: 68 tareas; 'qui-cocci-pollitas' es noPostura, hasta el día 112)
// sug(id, edad): lote que llegó con 0 días y tiene hoy `edad` (prueba solo el corte por hastaDia);
// sugL(id, e): lote que llega hoy con `e` días (corte por hastaDia y por la edad de llegada).
const sug = (id, edad) => JSON.parse(JSON.stringify(NuevoLote.planSugerido(ctx.GENETICAS.find(g => g.id === id), edad, 0)));
const sugL = (id, e) => JSON.parse(JSON.stringify(NuevoLote.planSugerido(ctx.GENETICAS.find(g => g.id === id), e)));
let s0 = sug('hyline-brown', 0);
assert.strictEqual(s0.length, 67, 'huevos a edad 0: 68 tareas menos la noPostura');
assert.ok(!s0.includes('qui-cocci-pollitas'), 'noPostura excluida en huevos');
assert.ok(s0.includes('lle-buche-postura') && s0.includes('lle-tetinas'), 'tareas con hastaDia 1 y 3 entran a edad 0');
assert.ok(!sug('hyline-brown', 2).includes('lle-buche-postura'), 'hastaDia 1 < edad 2: se excluye');
assert.ok(sug('hyline-brown', 3).includes('lle-tetinas'), 'hastaDia 3 == edad 3: aún entra');
assert.ok(!sug('hyline-brown', 4).includes('lle-tetinas'), 'hastaDia 3 < edad 4: se excluye');
assert.ok(sug('hyline-brown', 98).includes('amb-no-manipular') && sug('hyline-brown', 98).includes('sel-pico-retoque'), 'hastaDia 98 == edad 98: entran');
assert.ok(!sug('hyline-brown', 99).includes('amb-no-manipular') && !sug('hyline-brown', 99).includes('sel-pico-retoque'), 'hastaDia 98 < edad 99: se excluyen');
assert.deepStrictEqual(sug('hyline-brown', null), s0, 'edad inválida (null): todas las sugeridas');
const c0 = sug('cobb500', 0);
assert.strictEqual(c0.length, 50, 'carne a edad 0: las 50 tareas');
assert.ok(c0.includes('qui-cocci-broiler') && c0.includes('qui-cocci-toltrazuril'), 'en carne las noPostura sí se sugieren');
assert.strictEqual(NuevoLote.tareasVisibles(ctx.GENETICAS.find(g => g.id === 'hyline-brown'), 0).length, 68, 'tareasVisibles(0) incluye la noPostura');
// 9. Edad de llegada: una tarea única con desdeDia < edad de llegada ya pasó antes de que llegaran las aves -> no se sugiere
const cat = id => ctx.CATALOGO.find(t => t.id === id);
for (const [gid, e] of [['hyline-brown', 30], ['isa-brown', 30], ['isa-brown', 120], ['cobb500', 10]]) {
  const ids = sugL(gid, e);
  assert.ok(ids.every(id => Number(cat(id).cadaDias) > 0 || cat(id).desdeDia >= e), gid + ' a ' + e + ': ninguna única anterior a la llegada');
  assert.ok(ids.some(id => Number(cat(id).cadaDias) > 0 && cat(id).desdeDia < e), gid + ' a ' + e + ': las repetitivas siguen');
}
assert.ok(!sugL('isa-brown', 30).includes('lle-precalentar') && !sugL('isa-brown', 30).includes('lle-alimento-papel'), 'llegada a 30 días: sin «antes de que lleguen» ni «al llegar»');
assert.ok(sugL('isa-brown', 30).includes('qui-roedores') && sugL('isa-brown', 30).includes('ali-isa-crecimiento') === false, 'repetitiva sí, única del día 28 no');
assert.ok(sug('isa-brown', 0).includes('lle-precalentar') && sugL('isa-brown', 0).includes('lle-precalentar'), 'llegada a 0 días: las de antes de la llegada se quedan');
assert.ok(sug('isa-brown', 20).includes('amb-perchas'), 'llegó con 0 días y tiene 20: la única del día 21 sigue (corte solo por hastaDia)');
assert.deepStrictEqual([sugL('isa-brown', 0).length, sugL('isa-brown', 30).length, sugL('isa-brown', 120).length], [61, 30, 21], 'cantidades fijas de la sugerencia ISA Brown');

// 8b. Plan corto de traspatio: criolla o menos de 50 aves -> 4 a 11 tareas sencillas para todo el ciclo, sin pediluvio, cebos, purga ni pesajes de 100
const NO_TRASPATIO = ['lim-pediluvio', 'qui-roedores', 'reg-plano-cebos', 'agua-purga-carne-1', 'agua-purga-carne', 'agua-purga-postura', 'reg-peso-huevo', 'ali-peso-carne', 'ali-peso-postura-1'];
for (const [gid, aves, edad] of [['criolla', 15, 150], ['criolla', 200, 0], ['isa-brown', 30, 0], ['cobb500', 30, 0], ['rhode-island', 12, 200]]) {
  const t = JSON.parse(JSON.stringify(NuevoLote.planSugerido(ctx.GENETICAS.find(g => g.id === gid), edad, edad, aves)));
  assert.ok(t.length >= 4 && t.length <= 11, gid + ' ' + aves + ' aves: plan corto (' + t.length + ')');
  assert.ok(!t.some(id => NO_TRASPATIO.includes(id)), gid + ': sin tareas de galpón grande');
  assert.ok(t.includes('mor-retirar'), gid + ': retirar las muertas sí');
}
assert.strictEqual(NuevoLote.planSugerido(ctx.GENETICAS.find(g => g.id === 'hyline-brown'), 0, 0, 100).length, 67, '100 aves de línea: plan completo');
assert.ok(NuevoLote.esTraspatio(ctx.GENETICAS.find(g => g.id === 'criolla'), 500) && NuevoLote.esTraspatio(ctx.GENETICAS.find(g => g.id === 'isa-brown'), 49) && !NuevoLote.esTraspatio(ctx.GENETICAS.find(g => g.id === 'isa-brown'), 50));

// 8c. Criollas y doble propósito viven años: hasta 5 años (1825 días) sin NaN; las de línea siguen en 99 semanas
const G = id => ctx.GENETICAS.find(g => g.id === id);
assert.strictEqual(NuevoLote.maxDias(G('criolla')), 1825); assert.strictEqual(NuevoLote.maxDias(G('rhode-island')), 1825);
assert.strictEqual(NuevoLote.maxDias(G('hyline-brown')), 693);
assert.ok(NuevoLote.validar({ genetica: 'criolla', avesInicio: 10, edadDias: 1500 }).lote, 'criolla de 4 años vale');
assert.ok(NuevoLote.validar({ genetica: 'criolla', avesInicio: 10, edadDias: 1826 }).mensaje, 'más de 5 años no');
for (const gid of ['criolla', 'rhode-island', 'plymouth-rock']) for (let d = 0; d <= 1825; d += 25) {
  const e = ctx.estandarDia({ id: 'x', genetica: gid, avesInicio: 10, fechaLlegada: '2020-01-01', edadLlegadaDias: d, estado: 'activo' }, '2020-01-01', 2800, 10);
  for (const k of ['huevos', 'alimentoKg', 'hdPct', 'mortEsperada']) assert.ok(Number.isFinite(e[k]), gid + ' día ' + d + ': ' + k + ' finito');
}
assert.ok(plan('criolla', 0).every(v => dias('2026-01-01', v.fechaPrevista) <= 1825), 'refuerzos solo hasta los 5 años');

// 8d. Nombre por defecto: genética + mes de llegada (o galpón), sin repetir
const gC = ctx.GENETICAS.find(g => g.id === 'cobb500');
assert.strictEqual(NuevoLote.nombrePorDefecto(gC, '2026-12-03', '', []), 'Cobb 500 · diciembre');
assert.strictEqual(NuevoLote.nombrePorDefecto(gC, '2026-12-03', 'G1', []), 'Cobb 500 · G1');
assert.strictEqual(NuevoLote.nombrePorDefecto(gC, '2026-12-03', '', [{ nombre: 'Cobb 500 · diciembre' }]), 'Cobb 500 · diciembre 2');
assert.strictEqual(NuevoLote.nombrePorDefecto(gC, '2026-12-03', '', [{ nombre: 'Cobb 500 · diciembre' }, { nombre: 'Cobb 500 · diciembre 2' }]), 'Cobb 500 · diciembre 3');

// 9. Lote que ya llegó (hace 40 días con 0 días): el plan no nace con labores atrasadas y las vacunas pasadas se preguntan
module.exports = (async () => {
  const hoy = ctx.hoyLocal(), hace = n => { const d = new Date(); d.setDate(d.getDate() - n); return ctx.hoyLocal(d); };
  ctx.App = { estado: { granja: { id: 'granja' } } };
  const J = x => JSON.parse(JSON.stringify(x));
  for (const gid of ['isa-brown', 'criolla', 'cobb500']) {
    const g = ctx.GENETICAS.find(x => x.id === gid);
    const todo = NuevoLote.planSugerido(g, 30, 30); // lo que marca el paso 3: edad de hoy como corte de las únicas
    const l = await NuevoLote.crear({ genetica: gid, avesInicio: 100, fechaLlegada: hace(30), edadLlegadaDias: 0, altitud: null, plan: todo });
    const fs = J(await ctx.Plan.listar(l.id));
    assert.strictEqual(fs.filter(f => ctx.estadoTarea(f, hoy) === 'atrasada').length, 0, gid + ': 0 labores atrasadas al crear un lote que llegó hace 30 días');
  }
  // vacunas pasadas: las marcadas quedan aplicadas (en su fecha); las no marcadas, «sin dato», nunca rojas
  const g = ctx.GENETICAS.find(x => x.id === 'cobb500');
  const pas = NuevoLote.vacunasPasadas(g, { fechaLlegada: hace(20), edadLlegadaDias: 1 });
  assert.ok(pas.length >= 2 && pas.every(v => v.fechaPrevista < hoy && v.clave), 'vacunas pasadas con clave');
  const l2 = await NuevoLote.crear({ genetica: 'cobb500', avesInicio: 100, fechaLlegada: hace(20), edadLlegadaDias: 1, altitud: null,
    vacunasPrevias: [pas[0].clave] });
  const vs = J(await ctx.DB.listar('vacunasPlan', { loteId: l2.id }));
  const v0 = vs.find(v => v.vacunaId + '|' + v.fechaPrevista === pas[0].clave);
  assert.strictEqual(v0.fechaAplicada, v0.fechaPrevista); assert.strictEqual(v0.aplicadaAntes, true);
  assert.strictEqual(vs.filter(v => v.fechaPrevista < hoy && !v.fechaAplicada).every(v => v.sinDato === true), true, 'no marcadas: sinDato');
  assert.notStrictEqual(ctx.estadoSanitario(J(await ctx.DB.obtener('lotes', l2.id)), [], vs.filter(v => v.fechaPrevista < hoy), hoy), 'rojo', 'sin dato no pone el lote en rojo');
  // sin vacunasPrevias: como antes (vencidas)
  const l3 = await NuevoLote.crear({ genetica: 'cobb500', avesInicio: 100, fechaLlegada: hace(20), edadLlegadaDias: 1, altitud: null });
  assert.ok(J(await ctx.DB.listar('vacunasPlan', { loteId: l3.id })).every(v => !v.sinDato && !v.aplicadaAntes));
  console.log('ok   nuevolote.test.js');
})();
