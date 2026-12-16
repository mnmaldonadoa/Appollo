/* Un solo tema: todo valor de diseño (color, tipo de letra, tamaño de letra, radio, sombra) vive en src/tema.css.
   styles.css, kit.css, los componentes en JS/TSX, build.py y los recursos de Android solo usan tokens, y cada
   var(--…) que se usa está definido. Si esta prueba falla, el estilo dejó de ser coherente: mueve el valor al tema. */
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const leer = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8');
const lista = (dir, ext, omitir = []) => {
  const out = [];
  for (const e of fs.readdirSync(path.join(raiz, dir), { withFileTypes: true })) {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) { if (!omitir.includes(rel)) out.push(...lista(rel, ext, omitir)); } else if (ext.some(x => e.name.endsWith(x))) out.push(rel);
  }
  return out;
};
const sinComentarios = t => t.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
const fallos = [];
const COLOR = /#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}\b(?![0-9A-Za-z-])|\brgba?\(|\bhsla?\(/;

// 1 · CSS de componentes: sin colores sueltos y con tokens de tipografía y forma
for (const f of ['src/styles.css', 'src/ui/kit.css']) {
  sinComentarios(leer(f)).split('\n').forEach((l, i) => {
    const donde = `${f}:${i + 1}`;
    if (COLOR.test(l)) fallos.push(`${donde} color suelto: ${l.trim().slice(0, 90)}`);
    for (const m of l.matchAll(/font-size:\s*([^;}]+)/g)) if (!/^(var\(--fs-[a-z0-9]+\)|inherit)$/.test(m[1].trim())) fallos.push(`${donde} font-size fuera del tema: ${m[1].trim()}`);
    for (const m of l.matchAll(/font-family:\s*([^;}]+)/g)) if (!/^var\(--f-(texto|titulo)(, var\(--f-texto\))?\)$/.test(m[1].trim())) fallos.push(`${donde} font-family fuera del tema: ${m[1].trim()}`);
    for (const m of l.matchAll(/font-weight:\s*([^;}]+)/g)) if (!/^(var\(--fw-[a-z]+\)|inherit)$/.test(m[1].trim())) fallos.push(`${donde} font-weight fuera del tema: ${m[1].trim()}`);
    for (const m of l.matchAll(/(?:^|[\s;{])font:\s*([^;}]+)/g)) if (/(^|\s)\d+(\.\d+)?(px|rem|em)\b/.test(m[1].replace(/var\([^)]*\)/g, ''))) fallos.push(`${donde} font: con tamaño literal: ${m[1].trim()}`);
    for (const m of l.matchAll(/border-radius:\s*([^;}]+)/g)) {
      const v = m[1].replace(/var\(--r[a-z-]*\)/g, '').replace(/inherit|0/g, '').trim();
      if (v) fallos.push(`${donde} border-radius fuera del tema: ${m[1].trim()}`);
    }
    for (const m of l.matchAll(/(?<![a-z-])border(?:-top|-bottom|-left|-right|-block|-inline)?:\s*(\d+(?:\.\d+)?px)\s+(solid|dashed|dotted)/g)) fallos.push(`${donde} grosor de borde literal: ${m[1]}`);
  });
}

// 2 · Componentes JS/TSX y herramientas: ningún color suelto (los valores se leen del tema o se heredan con currentColor/var)
const codigo = [...lista('src', ['.js'], ['src/gen', 'src/vendor']), ...lista('web', ['.js', '.jsx', '.ts', '.tsx']), 'build.py', 'android_assets.py'];
for (const f of codigo) sinComentarios(leer(f)).split('\n').forEach((l, i) => { if (COLOR.test(l)) fallos.push(`${f}:${i + 1} color suelto: ${l.trim().slice(0, 90)}`); });

// 3 · Recursos de Android: los colores solo en los archivos que la prueba de Android compara con el tema
const permitidos = ['values/colores_app.xml', 'values-night/colores_app.xml', 'values/colores_widget.xml', 'values/ic_launcher_background.xml',
  'drawable/ic_stat_appollo.xml'];   // ícono de la notificación: silueta blanca (lo exige Android)
for (const f of lista('android/app/src/main/res', ['.xml'])) {
  const rel = f.replace('android/app/src/main/res/', '');
  if (!permitidos.includes(rel) && COLOR.test(leer(f))) fallos.push(`${f}: color fuera de los archivos de tema`);
}

// 4 · Todo var(--x) que se usa está definido en algún sitio (tema.css o una propiedad local) o lleva valor de respaldo
const css = ['src/tema.css', 'src/styles.css', 'src/ui/kit.css'].map(f => sinComentarios(leer(f))).join('\n');
const definidos = new Set([...css.matchAll(/(--[a-z0-9-]+)\s*:/g)].map(m => m[1]));
const usadosEn = [['src/styles.css', leer('src/styles.css')], ['src/ui/kit.css', leer('src/ui/kit.css')], ...lista('src', ['.js'], ['src/gen', 'src/vendor']).map(f => [f, leer(f)]), ...lista('web', ['.tsx', '.jsx', '.ts', '.js']).map(f => [f, leer(f)])];
for (const [f, t] of usadosEn) for (const m of sinComentarios(t).matchAll(/var\((--[a-z0-9-]+)\s*([,)])/g)) {
  if (m[2] === ',') continue;
  if (!definidos.has(m[1]) && !/\$\{/.test(m[1])) fallos.push(`${f}: usa ${m[1]} y no está definido`);
}

// 5 · Un solo tema: los mismos roles en claro y oscuro
{
  const tokens = sel => { const i = css.indexOf(sel), a = css.indexOf('{', i), b = css.indexOf('\n}', a); return new Set([...css.slice(a, b).matchAll(/(--[a-z0-9-]+)\s*:/g)].map(m => m[1])); };
  const claro = tokens(':root, [data-tema="claro"]'), oscuro = tokens('[data-tema="oscuro"] {');
  for (const t of claro) if (!oscuro.has(t)) fallos.push(`tema oscuro sin ${t}`);
  for (const t of oscuro) if (!claro.has(t)) fallos.push(`tema claro sin ${t}`);
  for (const t of ['--f-texto', '--f-titulo', '--fs-base', '--r', '--r-l', '--r-pildora', '--borde', '--escalon', '--tocar', '--tocar-min', '--e4', '--acento', '--contorno', '--primario', '--rc-ambar']) if (!definidos.has(t)) fallos.push(`tema.css no define ${t}`);
}

// 6 · Las tipografías del tema están empaquetadas
{
  const b = leer('build.py');
  for (const fam of ['Roboto', 'Nunito']) assert.ok(new RegExp('\\("' + fam + '", \\d+, "').test(b), fam + ' está en FUENTES de build.py');
  assert.ok(leer('src/sw.js').includes('nunito-latin-800-normal.woff2'), 'el service worker guarda Nunito sin conexión');
  assert.ok(fs.existsSync(path.join(raiz, 'src', 'fonts', 'NUNITO-OFL.txt')), 'licencia de Nunito (OFL) incluida');
}

assert.deepStrictEqual(fallos, [], 'estilo fuera del tema:\n' + fallos.join('\n'));
console.log('ok   estilo.test.js');
