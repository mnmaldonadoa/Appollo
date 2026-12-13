/* Appollo · Compacta los <script> y <style> de un HTML ya armado por build.py (dist/index.html y artifact.html).
   JS: minificador de oxc (viene con Vite/rolldown), sin renombrar los nombres globales: las vistas comparten
   funciones y constantes entre scripts clásicos. CSS: lightningcss para navegadores de 2017 en adelante.
   Uso: node tools/compactar.mjs archivo.html [otro.html]. Si algo falla, deja el archivo como estaba. */
import { readFileSync, writeFileSync } from 'node:fs';
import { minifySync } from 'rolldown/experimental';
import { transform } from 'lightningcss';

const objetivosCss = { chrome: 61 << 16, safari: 11 << 16, firefox: 60 << 16 };

function js(codigo, nombre) {
  if (codigo.trim().startsWith('var AppolloUI=')) return codigo; // ya compilado y compacto por Vite
  const r = minifySync(nombre, codigo, { module: false, compress: false, mangle: { toplevel: false }, codegen: true });
  if (r.errors && r.errors.length) throw new Error(nombre + ': ' + r.errors.map(e => e.message).join('; '));
  return r.code;
}
function css(codigo, nombre) {
  return transform({ filename: nombre, code: Buffer.from(codigo), minify: true, targets: objetivosCss }).code.toString();
}

for (const archivo of process.argv.slice(2)) {
  const html = readFileSync(archivo, 'utf8');
  try {
    let n = 0;
    const out = html
      .replace(/<script>([\s\S]*?)<\/script>/g, (m, c) => `<script>${js(c, archivo + '#script' + (n++))}</script>`)
      .replace(/<style>([\s\S]*?)<\/style>/g, (m, c) => `<style>${css(c, archivo + '#style')}</style>`);
    writeFileSync(archivo, out);
    console.log(`Compactado ${archivo}: ${(html.length / 1024).toFixed(0)} KB -> ${(out.length / 1024).toFixed(0)} KB`);
  } catch (e) {
    console.error('No se compactó ' + archivo + ' (queda sin compactar): ' + e.message);
    process.exitCode = 1;
  }
}
