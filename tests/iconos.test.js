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
