/* Comparar dos genéticas con el mismo lote y el mismo manejo (Planificar · Proyección). */
const assert = require('node:assert');
const { cargar } = require('./cargar');
const c = cargar();
const G = id => c.GENETICAS.find(g => g.id === id);
const st = (gid, modo, dias, dFin) => ({ g: G(gid), modo, dias, dFin, aves: 100, alt: 2800, enf: null, real: null });

// Solo genéticas del mismo tipo de producción, sin la elegida
let ids = c.geneticasComparables(st('hyline-brown', 'huevos', 140, 560)).map(g => g.id).join();
assert.ok(ids.includes('lohmann-brown') && ids.includes('criolla'), ids);
assert.ok(!ids.includes('hyline-brown') && !ids.includes('cobb500'), ids);
ids = c.geneticasComparables(st('cobb500', 'carne', 10, 42)).map(g => g.id).join();
assert.ok(ids.includes('ross308') && ids.includes('campero'), ids);
assert.ok(!ids.includes('hyline-brown'), ids);
// un pollo de 60 días ya pasó la edad de venta del Cobb y del Ross
ids = c.geneticasComparables(st('campero', 'carne', 60, 70)).map(g => g.id).join();
assert.ok(!ids.includes('cobb500') && !ids.includes('ross308'), ids);

// Huevos: mismas filas para las dos y el mismo manejo
const s1 = st('hyline-brown', 'huevos', 140, 560);
const sel = new Set(c.construirManejo(s1).cats.flatMap(k => (k.items || []).map(i => i.id)));
let cmp = c.compararGeneticas(s1, sel, 'lohmann-brown');
assert.strictEqual(cmp.a.nombre, G('hyline-brown').nombre);
assert.strictEqual(cmp.b.nombre, G('lohmann-brown').nombre);
assert.strictEqual(cmp.filas.map(f => f.id).join(), 'huevos,cubetas,pico,conversion,viab');
for (const f of cmp.filas) assert.ok(Number.isFinite(f.a) && Number.isFinite(f.b), f.id);
assert.strictEqual(cmp.filas[0].a, c.proyectar(s1, c.construirManejo(s1), sel).huevos, 'A es la proyección de siempre');
assert.ok(['a', 'b', null].includes(cmp.filas[0].mejor));
// menos conversión es mejor
const conv = cmp.filas.find(f => f.id === 'conversion');
assert.strictEqual(conv.mejor, conv.a < conv.b ? 'a' : conv.b < conv.a ? 'b' : null);

// Carne: la edad de venta se ajusta al rango de la otra genética
cmp = c.compararGeneticas(st('campero', 'carne', 20, 91), new Set(), 'cobb500');
assert.strictEqual(cmp.filas.map(f => f.id).join(), 'peso,kgVivo,conversion,viab');
assert.strictEqual(cmp.dFinB, 56, 'Cobb hasta 56 días como mucho');
assert.ok(cmp.filas.every(f => Number.isFinite(f.a) && Number.isFinite(f.b)));

// Genética de otro tipo o inexistente: sin comparación
assert.strictEqual(c.compararGeneticas(s1, sel, 'cobb500'), null);
assert.strictEqual(c.compararGeneticas(s1, sel, 'no-existe'), null);
console.log('comparar.test.js OK');
