/* Celebraciones discretas: primer huevo, semana sin muertes, lote cerrado; una sola vez cada una. */
const assert = require('assert');
const { cargar } = require('./cargar');
const c = cargar();
const lote = { id: 'L1', nombre: 'Rojas', fechaLlegada: '2026-11-01' };
const hoy = '2026-12-13';
const dia = i => { const d = new Date(hoy + 'T12:00'); d.setDate(d.getDate() - i); return d.toISOString().slice(0, 10); };
const reg = (tipo, f, datos) => ({ loteId: 'L1', tipo, fecha: f, datos });

// Primer huevo
const uno = [reg('huevos', hoy, { cantidad: 12 })];
assert.ok(/Primeros huevos/.test(c.celebracionPara('huevos', lote, uno, hoy, []).texto));
assert.strictEqual(c.celebracionPara('huevos', lote, uno, hoy, ['primer-huevo-L1']), null, 'una sola vez');
assert.strictEqual(c.celebracionPara('huevos', lote, [reg('huevos', dia(1), { cantidad: 5 }), ...uno], hoy, []), null, 'no es el primero');
assert.strictEqual(c.celebracionPara('huevos', lote, [reg('huevos', hoy, { cantidad: 0 })], hoy, []), null, 'cero huevos no cuenta');

// Semana sin muertes (7 días anotados)
const semana = [0, 1, 2, 3, 4, 5, 6].map(i => reg('alimento', dia(i), { kg: 10 }));
const s = c.celebracionPara('alimento', lote, semana, hoy, []);
assert.ok(s && /semana entera sin muertes/.test(s.texto), JSON.stringify(s));
assert.strictEqual(c.celebracionPara('alimento', lote, semana, hoy, [s.id]), null, 'una vez por semana del lote');
assert.strictEqual(c.celebracionPara('alimento', lote, semana.slice(1), hoy, []), null, 'falta un día anotado');
assert.strictEqual(c.celebracionPara('alimento', lote, [...semana, reg('mortalidad', dia(2), { cantidad: 1 })], hoy, []), null, 'hubo una muerte');
assert.strictEqual(c.celebracionPara('alimento', { ...lote, fechaLlegada: dia(3) }, semana, hoy, []), null, 'lote de menos de 7 días');

// Cierre
assert.ok(/Cerraste el lote Rojas/.test(c.celebracionPara('cierre', lote, [], hoy, []).texto));
assert.strictEqual(c.celebracionPara('cierre', lote, [], hoy, ['cierre-L1']), null);
