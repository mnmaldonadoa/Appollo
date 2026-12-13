/* web/pdf.js: el PDF es válido (cabecera, tabla xref con posiciones exactas, final), parte líneas largas
   y escribe tildes, ñ, ¿ y ¡ en WinAnsi. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

module.exports = (async () => {
  // Copia .mjs para importarlo como módulo sin cambiar package.json.
  const tmp = path.join(os.tmpdir(), 'appollo-pdf-' + process.pid + '.mjs');
  fs.copyFileSync(path.join(__dirname, '..', 'web', 'pdf.js'), tmp);
  const m = await import(pathToFileURL(tmp).href);
  fs.unlinkSync(tmp);
  const d = new m.Documento();
  d.franja('Appollo', 'Reporte · Granja Peña');
  d.fila('Período', 'Última semana');
  d.texto('¿Año? ¡Sí! ' + 'palabra '.repeat(80));
  for (let i = 0; i < 80; i++) d.fila('Fila ' + i, String(i));
  const b = d.bytes();
  const s = Buffer.from(b).toString('latin1');
  assert.ok(s.startsWith('%PDF-1.4'), 'cabecera');
  assert.ok(s.trimEnd().endsWith('%%EOF'), 'final');
  const xref = Number(/startxref\n(\d+)/.exec(s)[1]);
  assert.strictEqual(s.slice(xref, xref + 4), 'xref', 'startxref apunta a la tabla');
  const filas = s.slice(xref).split('\n').slice(2).filter(l => / 00000 n $/.test(l));
  filas.forEach((l, i) => assert.strictEqual(s.slice(Number(l.slice(0, 10)), Number(l.slice(0, 10)) + String(i + 1).length + 6), `${i + 1} 0 obj`, 'posición del objeto ' + (i + 1)));
  assert.ok(/\/Count 3 /.test(s) || /\/Count 2 /.test(s), 'varias páginas cuando no cabe');
  assert.ok(s.includes('Pe\\361a') && s.includes('\\277A\\361o?') && s.includes('\\241S\\355!'), 'ñ, ¿ y ¡ en WinAnsi (octal)');
  for (const l of m.partir('palabra '.repeat(80), 200, 12)) assert.ok(m.anchoTexto(l, 12) <= 200 + 1e-6, 'línea dentro del ancho');
  assert.ok(m.anchoTexto('—', 12, true) > m.anchoTexto('-', 12, true), 'raya más ancha que guion');
  assert.strictEqual(m.aBase64(new Uint8Array([37, 80, 68, 70])), 'JVBERg==');
})();
