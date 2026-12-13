/* Sprite de íconos (src/body.html): Material Symbols Outlined, mismos ids de siempre más los nuevos. */
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'body.html'), 'utf8');
const simbolos = [...html.matchAll(/<symbol id="(i-[a-z0-9-]+)"([^>]*)>/g)].map(m => ({ id: m[1], attrs: m[2] }));
const ids = simbolos.map(s => s.id);

const ACTUALES = ['gallina', 'huevo', 'saco', 'balanza', 'voz', 'cruz', 'inicio', 'mas', 'campana', 'grano', 'termo', 'gota', 'vaso', 'capsula',
  'jeringa', 'escudo', 'hoja', 'matraz', 'atras', 'sig', 'lotes', 'aviso', 'info', 'menu', 'grafico', 'ajustes', 'copiar', 'pulso', 'tendencia',
  'calendario', 'conversion', 'libro'];
const NUEVOS = ['hoy', 'granja', 'deshacer', 'cerrar', 'borrar', 'check', 'manana', 'sol', 'tarde'];

for (const n of [...ACTUALES, ...NUEVOS]) assert.ok(ids.includes('i-' + n), 'falta el ícono i-' + n);
assert.strictEqual(new Set(ids).size, ids.length, 'hay <symbol> con id repetido');
for (const s of simbolos) {
  if (s.id === 'i-gallina') continue;
  assert.ok(/viewBox="0 -960 960 960"/.test(s.attrs), s.id + ' debe usar viewBox="0 -960 960 960" (Material Symbols)');
}
assert.ok(html.includes('<!-- iconos:inicio -->') && html.includes('<!-- iconos:fin -->'), 'faltan los marcadores del sprite generado');

/* i-gallina es un dibujo de trazo (no de relleno): lleva fill="none" y su trazo propio. */
const gallina = simbolos.find(s => s.id === 'i-gallina');
assert.ok(/fill="none"/.test(gallina.attrs), 'i-gallina debe llevar fill="none"');

/* El bloque entre marcadores es exactamente lo que genera tools/iconos.mjs (node tools/iconos.mjs sin cambios). */
module.exports = (async () => {
  const { bloque } = await import('../tools/iconos.mjs');
  const a = html.indexOf('<!-- iconos:inicio -->') + '<!-- iconos:inicio -->'.length, b = html.indexOf('<!-- iconos:fin -->');
  assert.strictEqual(html.slice(a, b).trim(), bloque().trim(), 'el sprite de src/body.html no coincide con tools/iconos.mjs: corre node tools/iconos.mjs');
})();
