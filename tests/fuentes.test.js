/* Todo dato técnico tiene fuente y toda fuente citada existe en src/fuentes.js. */
const assert = require('assert');
const { cargar } = require('./cargar');
const c = cargar();
const { FUENTES, TEMAS_FUENTE, FUENTES_GENETICA, FUENTES_VACUNAS, FUENTES_ENFERMEDAD, FUENTES_CASEROS, GENETICAS, VACUNAS, ENFERMEDADES, CATALOGO } = c;
const existe = k => Object.prototype.hasOwnProperty.call(FUENTES, k);
const temas = new Set(TEMAS_FUENTE.map(t => t.id));

for (const [k, f] of Object.entries(FUENTES)) {
  assert.ok(f.org && f.titulo, k + ': organización y título');
  assert.ok(temas.has(f.tema), k + ': tema conocido');
  assert.ok(/^\d{4}-\d{2}$/.test(f.consultado), k + ': fecha de consulta AAAA-MM');
  assert.ok(f.anio === null || (Number.isInteger(f.anio) && f.anio > 1990 && f.anio <= 2026), k + ': año válido o null');
  assert.ok(f.tema === 'propio' || /^https:\/\//.test(f.url), k + ': enlace https (salvo estimaciones propias)');
  assert.ok(f.anio !== null || f.version || f.tema === 'propio', k + ': sin año, la versión dice por qué');
}
const todas = lista => { assert.ok(Array.isArray(lista) && lista.length, 'lista de fuentes no vacía'); for (const k of lista) assert.ok(existe(k), 'fuente desconocida: ' + k); };
for (const g of GENETICAS) { todas(FUENTES_GENETICA[g.id]); assert.strictEqual(g.fuente, FUENTES_GENETICA[g.id].map(c.citaCorta).join(' · '), g.id + ': fuente = lista única'); }
for (const k of Object.keys(VACUNAS)) todas(FUENTES_VACUNAS[k]);
for (const e of ENFERMEDADES) todas(FUENTES_ENFERMEDAD[e.id]);
todas(FUENTES_CASEROS);

// Catálogo del plan del ciclo: cada labor cita fuentes registradas (por enlace) y ningún enlace queda fuera de la lista.
const urls = new Set(Object.values(FUENTES).map(f => f.url).filter(Boolean));
for (const t of CATALOGO) {
  assert.ok(t.fuente, t.id + ': tiene fuente');
  assert.ok(c.fuentesDeTexto(t.fuente).length, t.id + ': su fuente está en la lista');
  for (const u of String(t.fuente).match(/https?:\/\/[^\s']+/g) || []) assert.ok(urls.has(u), t.id + ': enlace sin registrar ' + u);
}

// Sin dosis en los productos químicos (decisión del proyecto: dosis según etiqueta y veterinario).
for (const e of ENFERMEDADES) for (const q of e.quimicos) assert.ok(!/\d\s*(mg|ml|g|ppm)\b/i.test(q.det), q.id + ' no da dosis: ' + q.det);

// Vacunas por genética y modo
assert.deepStrictEqual([...c.fuentesVacunasPara(GENETICAS.find(g => g.id === 'cobb500'), 'carne')], ['ROSSHB', 'COBB', 'AGRO17']);
assert.deepStrictEqual([...c.fuentesVacunasPara(GENETICAS.find(g => g.id === 'hyline-brown'), 'huevos')], ['HLVACC', 'AGRO17']);
// Botón y hoja
const b = c.BotonFuente(['HLSTD'], 'la curva');
assert.ok(b.includes('Fuente: Hy-Line International, 2025') && b.includes('data-claves="HLSTD"'), b);
assert.strictEqual(c.BotonFuente([], 'x'), '');
assert.ok(c.BotonFuente(['HLVACC', 'AGRO17']).includes('y 1 más'));
assert.strictEqual(c.mesAnio('2026-12'), 'diciembre de 2026');
