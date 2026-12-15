/* Voz del campo: los textos visibles no usan «¡», «Bienvenido», «labor», «¿Estás seguro?» ni «ítem».
   Lee el código fuente (sin comentarios ni src/gen) y falla con archivo:línea. */
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');

function archivos(dir, exts, salida) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'gen') archivos(p, exts, salida); }
    else if (exts.some(x => e.name.endsWith(x))) salida.push(p);
  }
  return salida;
}
const lista = [];
for (const d of ['src', 'web']) archivos(path.join(raiz, d), ['.js', '.ts', '.tsx', '.jsx'], lista);

const reglas = [
  [/¡/, 'sin «¡»'],
  [/Bienvenid[oa]/, 'sin «Bienvenido»'],
  [/\b[Ll]abor(es)?\b/, 'di «tarea(s)», no «labor(es)»'],
  [/¿(Estás|Está) segur/, 'sin «¿Estás seguro?»: usa Deshacer'],
  [/(?<![\p{L}])[Íí]tem/u, 'di «producto», no «ítem»']
];

// Textos de Android: strings.xml.
lista.push(path.join(raiz, 'android', 'app', 'src', 'main', 'res', 'values', 'strings.xml'));

const malas = [];
for (const f of lista) {
  // Comentarios fuera: bloques y // de línea (sin tocar https://).
  const txt = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  txt.split('\n').forEach((linea, i) => {
    const sin = linea.replace(/(^|[^:])\/\/.*$/, '$1');
    for (const [re, porque] of reglas) if (re.test(sin)) malas.push(path.relative(raiz, f) + ':' + (i + 1) + '  ' + porque + '  → ' + sin.trim().slice(0, 100));
  });
}
assert.deepStrictEqual(malas, [], 'Textos fuera de la voz del campo:\n' + malas.join('\n'));
console.log('ok   vozcampo.test.js');
