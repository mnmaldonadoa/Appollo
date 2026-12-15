/* Android: widget «Hoy en Appollo» (colores, tamaños, manifiesto, Kotlin, Gradle y CI). Solo lee archivos:
   la compilación y la prueba JVM corren en GitHub Actions. */
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const leer = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8');
const app = ['android', 'app', 'src', 'main'];

const css = leer('src', 'styles.css');
function bloque(selector) {
  const i = css.indexOf(selector);
  assert.ok(i >= 0, 'falta el bloque ' + selector);
  const a = css.indexOf('{', i), b = css.indexOf('}', a);
  const tokens = {};
  for (const m of css.slice(a + 1, b).matchAll(/--([a-z0-9-]+)\s*:\s*(#[0-9A-Fa-f]{6})\b/g)) tokens[m[1]] = m[2].toUpperCase();
  return tokens;
}
const lum = h => {
  const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const TOKENS = { superficie: 'superficie', texto: 'texto', secundario: 'secundario', primario: 'primario', sobre_primario: 'sobre-primario', alerta: 'alerta' };
const temas = [
  ['claro', bloque(':root, [data-tema="claro"]'), leer(...app, 'res', 'values', 'colores_widget.xml')],
  ['oscuro', bloque('[data-tema="oscuro"] {'), leer(...app, 'res', 'values-night', 'colores_widget.xml')]
];
const fallos = [];
for (const [nombre, tokens, xml] of temas) {
  const col = {};
  for (const m of xml.matchAll(/<color name="widget_([a-z_]+)">(#[0-9A-Fa-f]{6})<\/color>/g)) col[m[1]] = m[2].toUpperCase();
  for (const [k, t] of Object.entries(TOKENS)) {
    if (col[k] !== tokens[t]) fallos.push(`widget_${k} (${nombre}) es ${col[k]} y --${t} es ${tokens[t]}`);
  }
  for (const [a, b] of [['texto', 'superficie'], ['alerta', 'superficie'], ['secundario', 'superficie'], ['sobre_primario', 'primario'], ['primario', 'superficie']]) {
    if (!col[a] || !col[b]) { fallos.push(`falta widget_${!col[a] ? a : b} (${nombre})`); continue; }
    const r = ratio(col[a], col[b]);
    if (r < 7) fallos.push(`widget_${a}/widget_${b} ${nombre}: ${r.toFixed(2)} < 7`);
  }
}
assert.deepStrictEqual(fallos, [], 'colores del widget:\n' + fallos.join('\n'));

// Tamaños: texto >= 16sp, botón >= 48dp
const layout = leer(...app, 'res', 'layout', 'widget_hoy.xml');
const tamanos = [...layout.matchAll(/android:textSize="(\d+(?:\.\d+)?)sp"/g)].map(m => parseFloat(m[1]));
assert.ok(tamanos.length >= 4, 'el layout declara textSize en cada texto');
assert.ok(tamanos.every(n => n >= 16), 'todo textSize >= 16sp: ' + tamanos.join(','));
assert.strictEqual((layout.match(/<TextView/g) || []).length, tamanos.length, 'todo TextView declara textSize');
const abrir = layout.match(/<TextView[^>]*@\+id\/widget_abrir[^>]*>/);
assert.ok(abrir, 'falta widget_abrir');
const alto = abrir[0].match(/android:layout_height="(\d+)dp"/);
assert.ok(alto && +alto[1] >= 48, 'widget_abrir alto >= 48dp');
const fila = layout.match(/<LinearLayout[^>]*>\s*<LinearLayout([^>]*)>/);
assert.ok(fila && /layout_height="wrap_content"/.test(fila[1]) && /minHeight="48dp"/.test(fila[1]), 'la fila superior crece con fuentes grandes (minHeight 48dp)');
assert.ok(!/<(Button|ImageButton|ConstraintLayout|FrameLayout\s+android:foreground)/.test(layout), 'solo vistas que acepta RemoteViews');

// Manifiesto
const man = leer(...app, 'AndroidManifest.xml');
assert.ok(/<receiver[^>]*android:name="\.WidgetHoy"/.test(man), 'el manifiesto declara .WidgetHoy');
assert.ok(man.includes('android.appwidget.action.APPWIDGET_UPDATE'), 'APPWIDGET_UPDATE');
assert.ok(man.includes('@xml/widget_hoy_info'), 'meta-data del proveedor');
assert.ok(!man.includes('USE_EXACT_ALARM'), 'no se declara USE_EXACT_ALARM');
const info = leer(...app, 'res', 'xml', 'widget_hoy_info.xml');
const per = info.match(/updatePeriodMillis="(\d+)"/);
assert.ok(per && +per[1] >= 1800000, 'updatePeriodMillis >= 1800000');

// Kotlin
const java = path.join(raiz, ...app, 'java', 'ec', 'appollo', 'app');
assert.ok(!fs.existsSync(path.join(java, 'MainActivity.java')), 'MainActivity.java ya no existe');
assert.ok(fs.existsSync(path.join(java, 'MainActivity.kt')), 'existe MainActivity.kt');
for (const f of ['WidgetHoy.kt', 'ResumenWidget.kt']) assert.ok(fs.existsSync(path.join(java, f)), 'existe ' + f);
assert.ok(fs.existsSync(path.join(raiz, 'android', 'app', 'src', 'test', 'java', 'ec', 'appollo', 'app', 'ResumenWidgetTest.kt')), 'existe ResumenWidgetTest.kt');
assert.ok(fs.existsSync(path.join(raiz, ...app, 'res', 'drawable', 'ic_stat_appollo.xml')), 'existe ic_stat_appollo');
const rw = fs.readFileSync(path.join(java, 'ResumenWidget.kt'), 'utf8');
assert.ok(rw.includes('"CapacitorStorage"'), 'grupo CapacitorStorage');
const clave = rw.match(/const val CLAVE = "([^"]+)"/);
assert.ok(clave, 'ResumenWidget.kt declara CLAVE');
const puente = leer('web', 'puenteAndroid.js');
assert.ok(puente.includes("'" + clave[1] + "'"), 'la clave coincide con web/puenteAndroid.js');
assert.strictEqual(clave[1], 'appollo.hoy');

// Gradle y CI
assert.ok(leer('android', 'variables.gradle').includes("kotlin_version = '2.2.20'"), 'kotlin_version');
assert.ok(leer('android', 'build.gradle').includes('kotlin-gradle-plugin:2.2.20'), 'classpath de Kotlin');
const ag = leer('android', 'app', 'build.gradle');
assert.ok(ag.includes("apply plugin: 'kotlin-android'"), 'plugin kotlin-android');
assert.ok(ag.includes('JVM_21'), 'jvmTarget 21');
assert.ok(ag.includes('org.json:json:'), 'org.json para la prueba JVM');
assert.ok(leer('.github', 'workflows', 'android.yml').includes('testDebugUnitTest'), 'android.yml corre testDebugUnitTest');
console.log('ok   android.test.js');
