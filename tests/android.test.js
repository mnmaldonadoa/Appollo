/* Android: widget «Hoy en Appollo» (colores, tamaños, manifiesto, Kotlin, Gradle y CI). Solo lee archivos:
   la compilación y la prueba JVM corren en GitHub Actions. */
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const leer = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8');
const app = ['android', 'app', 'src', 'main'];

const css = leer('src', 'tema.css');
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

// El widget usa la paleta Modern Retro-Chunky (--rc-* de la app), igual en tema claro y oscuro: una tarjeta crema con contorno marrón.
const rc = bloque(':root');
const TOKENS = { superficie: 'rc-crema', contorno: 'rc-contorno', texto: 'rc-contorno', secundario: 'rc-contorno', primario: 'rc-contorno',
  sobre_primario: 'rc-crema', ambar: 'rc-ambar', beige: 'rc-beige' };
const xml = leer(...app, 'res', 'values', 'colores_widget.xml');
assert.ok(!fs.existsSync(path.join(raiz, ...app, 'res', 'values-night', 'colores_widget.xml')), 'sin variante nocturna: la tarjeta es igual en los dos temas');
const col = {};
for (const m of xml.matchAll(/<color name="widget_([a-z_]+)">(#[0-9A-Fa-f]{6})<\/color>/g)) col[m[1]] = m[2].toUpperCase();
const fallos = [];
for (const [k, t] of Object.entries(TOKENS)) if (col[k] !== rc[t]) fallos.push(`widget_${k} es ${col[k]} y --${t} es ${rc[t]}`);
// La alerta es el rojo de estado de la app (--alerta del tema claro).
if (col.alerta !== bloque(':root, [data-tema="claro"]').alerta) fallos.push(`widget_alerta es ${col.alerta} y --alerta (claro) es ${bloque(':root, [data-tema="claro"]').alerta}`);
for (const [a, b] of [['texto', 'superficie'], ['alerta', 'superficie'], ['secundario', 'superficie'], ['sobre_primario', 'primario'], ['primario', 'superficie'],
  ['texto', 'beige'], ['sobre_ambar', 'ambar'], ['sobre_primario', 'alerta']]) {
  if (!col[a] || !col[b]) { fallos.push(`falta widget_${!col[a] ? a : b}`); continue; }
  const r = ratio(col[a], col[b]);
  if (r < 7) fallos.push(`widget_${a}/widget_${b}: ${r.toFixed(2)} < 7`);
}
assert.deepStrictEqual(fallos, [], 'colores del widget:\n' + fallos.join('\n'));
// Pipa: una imagen por estado, y los recursos que usa el Kotlin existen
for (const n of ['normal', 'alerta', 'descanso', 'busca']) assert.ok(fs.existsSync(path.join(raiz, ...app, 'res', 'drawable-nodpi', `pipa_${n}.png`)), 'falta pipa_' + n + '.png');
const javaDir = path.join(raiz, ...app, 'java', 'ec', 'appollo', 'app');
const wk = leer(...app, 'java', 'ec', 'appollo', 'app', 'WidgetHoy.kt');
const res = (...p) => path.join(raiz, ...app, 'res', ...p);
const existeDrawable = nombre => fs.existsSync(res('drawable', nombre + '.xml')) || fs.existsSync(res('drawable-nodpi', nombre + '.png'));
const lay0 = leer(...app, 'res', 'layout', 'widget_hoy.xml'), layFila = leer(...app, 'res', 'layout', 'widget_fila.xml');
// Todo recurso que citan los tres Kotlin del widget existe (drawable, color, id de layout)
for (const f of ['WidgetHoy.kt', 'WidgetHoyServicio.kt', 'IconosWidget.kt']) {
  const kt = fs.readFileSync(path.join(javaDir, f), 'utf8');
  for (const m of kt.matchAll(/R\.(drawable|color|id|layout)\.([a-z0-9_]+)/g)) {
    const [, tipo, nombre] = m;
    const ok = tipo === 'color' ? col[nombre.replace(/^widget_/, '')] !== undefined
      : tipo === 'drawable' ? existeDrawable(nombre)
      : tipo === 'layout' ? fs.existsSync(res('layout', nombre + '.xml'))
      : (lay0 + layFila).includes('@+id/' + nombre);
    assert.ok(ok, `${f} usa R.${tipo}.${nombre} y no existe`);
  }
}

// Lista del widget: colección (muestra tantas filas como quepan) con una fila por tarea: número, ícono y frase corta
assert.ok(/<ListView[^>]*@\+id\/widget_lista/.test(lay0), 'el widget lleva una lista (ListView widget_lista) que crece con el tamaño');
assert.ok(/<ListView[\s\S]*?layout_height="0dp"[\s\S]*?layout_weight="1"/.test(lay0), 'la lista ocupa todo el alto que sobra');
assert.ok(!/widget_f1|widget_t1|widget_n1/.test(lay0), 'ya no hay filas fijas (eran solo 3)');
for (const id of ['fila_raiz', 'fila_num', 'fila_icono', 'fila_texto']) assert.ok(layFila.includes('@+id/' + id), 'la fila tiene ' + id);
assert.ok(/<ImageView[^>]*@\+id\/fila_num[^>]*/.test(layFila) && /<ImageView[^>]*@\+id\/fila_icono[^>]*/.test(layFila), 'número e ícono son imágenes (el número va dibujado: no depende de la letra del teléfono)');
assert.ok(+layFila.match(/@\+id\/fila_icono[\s\S]*?layout_width="(\d+)dp"/)[1] >= 32 && +layFila.match(/@\+id\/fila_num[\s\S]*?layout_width="(\d+)dp"/)[1] >= 28, 'ícono >= 32dp y número >= 28dp');
assert.ok(+layFila.match(/minHeight="(\d+)dp"/)[1] >= 44, 'la fila mide >= 44dp');
const srvKt = fs.readFileSync(path.join(javaDir, 'WidgetHoyServicio.kt'), 'utf8');
assert.ok(/IconosWidget\.numero\(/.test(srvKt) && /IconosWidget\.icono\(/.test(srvKt) && /setContentDescription/.test(srvKt), 'la fila pone número, ícono y descripción para el lector de pantalla');
assert.ok(/setRemoteAdapter/.test(wk) && /setPendingIntentTemplate/.test(wk), 'el widget enlaza el adaptador y la plantilla de toque');

// Imágenes de las filas: un ícono por escena de la app y 12 insignias de número por nivel, todos listos y enlazados en IconosWidget
{
  const c = require('./cargar').cargar();
  const kt = fs.readFileSync(path.join(javaDir, 'IconosWidget.kt'), 'utf8');
  const claves = Object.keys(c.ESCENAS).filter(k => !/^(est|gen)-/.test(k));
  assert.ok(claves.length >= 30, 'hay escenas de actividad');
  for (const k of claves) {
    assert.ok(fs.existsSync(res('drawable-nodpi', 'ic_widget_' + k.replace(/-/g, '_') + '.png')), 'falta el ícono del widget de ' + k);
    assert.ok(kt.includes(`"${k}" to R.drawable.ic_widget_${k.replace(/-/g, '_')}`), 'IconosWidget no enlaza ' + k);
  }
  assert.strictEqual((kt.match(/" to R\.drawable\.ic_widget_/g) || []).length, claves.length, 'IconosWidget no lleva escenas de más (regenera con tools/gen_iconos_widget.py)');
  for (const t of ['u', 'a', 'n']) for (let n = 1; n <= 12; n++) assert.ok(fs.existsSync(res('drawable-nodpi', `num_${t}_${n}.png`)), `falta num_${t}_${n}.png`);
  assert.ok(kt.includes('const val MAX_NUMERO = 12'), 'IconosWidget llega al 12');
  // El resumen de la app (resumenHoy) solo manda íconos que el widget tiene, y una frase corta por labor del catálogo
  const lab = c.CATALOGO.map(t => ({ x: { id: 'rutina-p', tipo: 'rutina', tareaId: 'p', titulo: t.titulo }, d: { planTareas: [{ id: 'p', catalogoId: t.id, categoria: t.categoria }] }, id: t.id }));
  for (const { x, d, id } of lab) {
    const corto = c.textoCortoWidget(x, d), ic = c.iconoCortoWidget(x, d);
    assert.ok(corto && corto.length <= 22, `frase corta de ${id}: «${corto}»`);
    assert.ok(claves.includes(ic), `ícono de ${id} (${ic}) existe en el widget`);
  }
  for (const k of ['al-mortalidad', 'al-retiro', 'al-etiqueta', 'al-inventario', 'al-postura', 'al-vacuna', 'al-plan', 'man-registros', 'reg-huevos', 'reg-alimento', 'reg-mortalidad', 'reg-peso', 'san-vacuna']) assert.ok(claves.includes(k), 'el widget tiene el ícono ' + k);
}

// Tamaños: texto >= 16sp, botón >= 48dp
const layout = lay0;
const tamanos = [...(layout + layFila).matchAll(/android:textSize="(\d+(?:\.\d+)?)sp"/g)].map(m => parseFloat(m[1]));
assert.ok(tamanos.length >= 4, 'el layout declara textSize en cada texto');
assert.ok(tamanos.every(n => n >= 16), 'todo textSize >= 16sp: ' + tamanos.join(','));
assert.strictEqual(((layout + layFila).match(/<TextView/g) || []).length, tamanos.length, 'todo TextView declara textSize');
const abrir = layout.match(/<TextView[^>]*@\+id\/widget_abrir[^>]*>/);
assert.ok(abrir, 'falta widget_abrir');
const alto = abrir[0].match(/android:layout_height="(\d+)dp"/);
assert.ok(alto && +alto[1] >= 48, 'widget_abrir alto >= 48dp');
const fila = layout.match(/<LinearLayout[^>]*>\s*<LinearLayout([^>]*)>/);
assert.ok(fila && /layout_height="wrap_content"/.test(fila[1]) && /minHeight="48dp"/.test(fila[1]), 'la fila superior crece con fuentes grandes (minHeight 48dp)');
assert.ok(!/<(Button|ImageButton|ConstraintLayout|FrameLayout\s+android:foreground)/.test(layout + layFila), 'solo vistas que acepta RemoteViews');

// Manifiesto
const man = leer(...app, 'AndroidManifest.xml');
assert.ok(/<receiver[^>]*android:name="\.WidgetHoy"/.test(man), 'el manifiesto declara .WidgetHoy');
assert.ok(man.includes('android.appwidget.action.APPWIDGET_UPDATE'), 'APPWIDGET_UPDATE');
assert.ok(man.includes('@xml/widget_hoy_info'), 'meta-data del proveedor');
assert.ok(/<service[^>]*android:name="\.WidgetHoyServicio"[^>]*android:permission="android\.permission\.BIND_REMOTEVIEWS"/.test(man.replace(/\n\s*/g, ' ')) && /exported="false"/.test(man.match(/<service[\s\S]*?\/>/)[0]), 'el servicio de la lista pide BIND_REMOTEVIEWS y no se exporta');
assert.ok(!man.includes('USE_EXACT_ALARM'), 'no se declara USE_EXACT_ALARM');
const info = leer(...app, 'res', 'xml', 'widget_hoy_info.xml');
assert.ok(/targetCellHeight="4"/.test(info) && /resizeMode="horizontal\|vertical"/.test(info), 'el widget nace de 4x4 y se puede agrandar y achicar');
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

// APK de prueba: firma fija (si no, cada ejecución del CI lo firma distinto y Android no lo instala encima), otro paquete y un solo widget
const ag0 = leer('android', 'app', 'build.gradle');
assert.ok(fs.existsSync(path.join(raiz, 'android', 'app', 'debug.keystore')), 'existe android/app/debug.keystore');
assert.ok(/debug \{\s*storeFile file\('debug\.keystore'\)/.test(ag0) && ag0.includes('signingConfig signingConfigs.debug'), 'el APK de prueba se firma con la clave fija');
assert.ok(ag0.includes('applicationIdSuffix ".prueba"'), 'el APK de prueba es otro paquete (.prueba)');
const vc = ag0.match(/versionCode (\d+)/);
assert.ok(vc && +vc[1] >= 3, 'versionCode >= 3');
assert.strictEqual((man.match(/android\.appwidget\.provider/g) || []).length, 1, 'un solo proveedor de widget');
assert.ok(man.includes('android.intent.action.MY_PACKAGE_REPLACED') && wk.includes('ACTION_MY_PACKAGE_REPLACED'), 'el widget se redibuja al actualizar la app');
const dbg = leer('android', 'app', 'src', 'debug', 'res', 'values', 'strings.xml');
assert.ok(dbg.includes('name="widget_nombre"') && dbg.includes('(prueba)'), 'el widget de prueba se distingue en la lista');
assert.ok(leer('.github', 'workflows', 'android.yml').includes('Verificar el APK de prueba'), 'el CI verifica el APK compilado');

// Identidad en todo Android: barras del sistema, ícono, splash y fondo del WebView salen del tema (src/tema.css)
{
  const claro = bloque(':root, [data-tema="claro"]'), oscuro = bloque('[data-tema="oscuro"] {');
  const val = (f, n) => (leer(...app, 'res', ...f).match(new RegExp('name="' + n + '">(#[0-9A-Fa-f]{6})<')) || [])[1].toUpperCase();
  assert.strictEqual(val(['values', 'colores_app.xml'], 'colorPrimary'), rc['rc-ambar'], 'colorPrimary = ámbar de la identidad');
  assert.strictEqual(val(['values', 'colores_app.xml'], 'colorAccent'), rc['rc-contorno'], 'colorAccent = contorno marrón');
  assert.strictEqual(val(['values', 'colores_app.xml'], 'app_barra'), claro.fondo, 'barras del sistema (claro) = --fondo');
  assert.strictEqual(val(['values-night', 'colores_app.xml'], 'app_barra'), oscuro.fondo, 'barras del sistema (oscuro) = --fondo oscuro');
  assert.strictEqual(val(['values', 'ic_launcher_background.xml'], 'ic_launcher_background'), rc['rc-ambar'], 'fondo del ícono = ámbar');
  const cap = JSON.parse(leer('capacitor.config.json'));
  assert.strictEqual(cap.android.backgroundColor.toUpperCase(), rc['rc-crema'], 'fondo del WebView = crema');
  assert.strictEqual(cap.plugins.LocalNotifications.iconColor.toUpperCase(), rc['rc-contorno'], 'color de los avisos = contorno marrón');
  assert.ok(!/(3F51B5|303F9F|FF4081|26A69A)/i.test(leer(...app, 'res', 'values', 'colores_app.xml')), 'sin azules de Capacitor');
  assert.ok(leer(...app, 'res', 'values-v27', 'styles.xml').includes('windowLightStatusBar">true'), 'barras claras con íconos oscuros');
  assert.ok(leer(...app, 'res', 'values-night-v27', 'styles.xml').includes('windowLightStatusBar">false'), 'barras oscuras con íconos claros');
}

// Android no admite «--» dentro de un comentario XML (rompe mergeDebugResources y las pruebas de Node no lo ven)
{
  const malos = [];
  const recorre = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name);
    if (e.isDirectory()) recorre(p); else if (e.name.endsWith('.xml')) for (const m of fs.readFileSync(p, 'utf8').matchAll(/<!--([\s\S]*?)-->/g)) if (m[1].includes('--')) malos.push(path.relative(raiz, p)); } };
  recorre(path.join(raiz, ...app, 'res'));
  assert.deepStrictEqual(malos, [], 'comentarios XML con «--»:\n' + malos.join('\n'));
}

// Gradle y CI
assert.ok(leer('android', 'variables.gradle').includes("kotlin_version = '2.2.20'"), 'kotlin_version');
assert.ok(leer('android', 'build.gradle').includes('kotlin-gradle-plugin:2.2.20'), 'classpath de Kotlin');
const ag = leer('android', 'app', 'build.gradle');
assert.ok(ag.includes("apply plugin: 'kotlin-android'"), 'plugin kotlin-android');
assert.ok(ag.includes('JVM_21'), 'jvmTarget 21');
assert.ok(ag.includes('org.json:json:'), 'org.json para la prueba JVM');
assert.ok(leer('.github', 'workflows', 'android.yml').includes('testDebugUnitTest'), 'android.yml corre testDebugUnitTest');
console.log('ok   android.test.js');
