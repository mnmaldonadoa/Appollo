# Estructura nueva · Entrega G6 (Android: widget y avisos) · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** En el APK, un widget de pantalla de inicio «Hoy en Appollo» (cuántas tareas quedan y la más importante; tocarlo abre `#/hoy`) y avisos a las 6:00 y a las 14:00 solo si quedan tareas; en el navegador/PWA nada cambia.

**Architecture:** Lo que se calcula es JS puro y probado: `src/resumenHoy.js` (script clásico, como `hoy.js`) arma el resumen del widget y la lista de avisos a partir de `tareasDeHoy`. Un puente sin importaciones (`web/puenteAndroid.js`, fábrica con dependencias inyectadas) decide qué escribir y qué programar; `web/android.js` le pasa los plugins oficiales (`@capacitor/preferences`, `@capacitor/local-notifications`) y lo expone como `AppolloUI.android`. `App.actualizarAlertas` (ya corre al arrancar y tras cada cambio de datos) le entrega los datos; también al volver a la app (`visibilitychange`). Kotlin solo para lo que no hay en plugins: el `AppWidgetProvider` que lee `SharedPreferences("CapacitorStorage")["appollo.hoy"]`, y `MainActivity.kt` que refresca el widget cuando cambia esa clave y lleva a `#/hoy` al tocar el widget. Los avisos usan el plugin oficial (alcanza: alarmas exactas con permiso, recupera tras reiniciar), sin Kotlin propio.

**Tech Stack:** JS ES2017 (`src/`), Preact + TS (`web/`), Capacitor 8 (`@capacitor/preferences@^8.0.1`, `@capacitor/local-notifications@^8.3.1`; las 9.x piden core 9, no sirven), Kotlin 2.2.20 (la misma que ya trae `@capacitor/filesystem`), JUnit 4 + `org.json:json` para la prueba JVM, Python/Playwright e2e, GitHub Actions para compilar.

**Spec:** `docs/superpowers/specs/2026-12-13-estructura-nueva-design.md` (Principios 5 y 7; Metas «Android»; tabla de lenguajes: Kotlin solo widget y avisos; Decisiones «Widget Android»; Entrega G6).

## Global Constraints

- 100 % offline (nada de red: ni FCM ni push; todo local). Datos de usuario intactos; IndexedDB sin cambios (`src/db.js` `VERSION = 2`).
- La web sigue igual en navegador/PWA: toda llamada nativa pasa por `esNativo()` (`window.Capacitor.isNativePlatform()`); sin Capacitor no hay llamadas, errores ni secciones nuevas visibles. No se quita ninguna función.
- Texto ≥ 16 px (web) y ≥ 16 sp (widget, aviso); contraste ≥ 7:1 claro y oscuro (los colores del widget son los tokens de `src/styles.css`); toques ≥ 48 px/dp; nada de `:has()`; salida ES2017.
- Voz del campo: sin «¡», sin «Bienvenido», «tarea(s)», frases cortas (`tests/vozcampo.test.js` las vigila; añadir `android/app/src/main/res/values/strings.xml` a lo que lee).
- `src/gen/appollo-ui.js` al día (`npx vite build` antes de `python3 build.py`); SW `appollo-v26` (`src/sw.js` y `tests/e2e/todo.py` juntos, Task 5); no subir `dist/icons` (`git checkout -- dist/icons`).
- El APK solo se compila en GitHub Actions (`.github/workflows/android.yml`); el sandbox no tiene Android SDK (`$ANDROID_HOME` vacío). Lo que no se puede ver aquí lo dice cada tarea y `docs/android-widget.md`.
- Java nuevo no: lo nativo nuevo va en Kotlin (`MainActivity.java` pasa a `MainActivity.kt`).
- e2e: `export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`. Las pruebas existentes siguen en verde.
- Una tarea = un commit + revisión.

**Build y pruebas («BUILD»):** `npm run tipos && npx vite build && python3 build.py && git checkout -- dist/icons && node tests/run.js`.

**Claves fijas:** Preferences `appollo.hoy` (grupo por defecto `CapacitorStorage`); localStorage `appollo.v2.avisos` (`'si'|'no'`, sin valor = nunca se preguntó); canal `appollo-tareas`; ícono `ic_stat_appollo`; ids de aviso `601, 602` (6:00 de los dos días siguientes) y `1401, 1402` (14:00); extra del intent `ec.appollo.app.RUTA`.

## Review Focus

1. **Resumen viejo**: pasa la medianoche o se cambia la fecha del teléfono sin abrir la app → el widget dice «Abre Appollo para ver tus tareas», nunca la cifra de ayer. → Task 4 (`vistaWidget` con `fecha ≠ hoy`).
2. **Navegador o PWA sin Capacitor**: Hoy y Ajustes se ven como en G5, ninguna llamada a plugins, ningún error en consola; sin la oferta ni la sección Avisos. → Task 2 (unidad) y Task 3 (e2e).
3. **Todo hecho antes de las 14:00 / sin lotes activos / avisos apagados** → no queda ningún aviso programado para hoy (se cancelan 601/602/1401/1402 y no se vuelve a programar el de 14:00). → Task 1 y Task 2.
4. **Permiso de hora exacta negado** (Android 14 lo niega por defecto) → programar nunca abre por su cuenta la pantalla «Alarmas y recordatorios» (`isExactNotification: false`); el aviso llega inexacto y Ajustes lo explica con un botón. → Task 2 y Task 3.
5. **Títulos largos, comillas, tildes y ñ, más de 99 tareas** → el JSON se lee bien en Kotlin, el título se corta con «…» y la cifra dice «99+». → Task 1 y Task 4.

---

### Task 1: Resumen de Hoy y avisos (puro)

**Files:**
- Create: `src/resumenHoy.js`, `tests/resumenhoy.test.js`
- Modify: `build.py` (`SCRIPTS`: `"resumenHoy.js"` justo después de `"hoy.js"`), `tests/cargar.js` (misma posición)

**Interfaces:**
- Consumes: `tareasDeHoy(datos, ahora)`, `hoyLocal(ahora)` (globales de `src/hoy.js` / `src/calc.js`).
- Produces: `resumenHoy(datos, ahora) -> ResumenHoy`:
  `{ v: 1, fecha: 'AAAA-MM-DD' (hoyLocal), generado: ISO, sinLotes: bool, pendientes: n, urgentes: n, total: n, protagonista: {titulo, detalle, gravedad: 'rojo'|'ambar'|null} | null, momentos: {manana: n, mediodia: n, tarde: n}, todoHecho: bool }`.
  Pendiente = tarea (de `momentos` o la protagonista) con `!hecha && !suave && !avisoPlan`; `total` cuenta las mismas sin mirar `hecha`; `momentos.*` = pendientes de las listas de ese momento (como `tareasDeHoy` ya saca a la protagonista de su lista, `pendientes = suma(momentos) + (protagonista pendiente ? 1 : 0)`); `urgentes` = pendientes con `gravedad === 'rojo'`. `titulo` y `detalle` cortados a 80 caracteres con «…». Sin lotes activos: `sinLotes: true`, cifras 0, `protagonista: null`, `todoHecho: false`.
- Produces: `avisosDeHoy(datos, ahora) -> Aviso[]`, `Aviso = {id, at: Date, titulo, cuerpo}`. Franjas: las próximas cuatro horas 6:00 y 14:00 locales **estrictamente** posteriores a `ahora` (ids 601/1401 la primera de cada una, 602/1402 la segunda). Para cada franja `r = resumenHoy(datos, franja)`; si `r.pendientes === 0` no hay aviso. Textos exactos:
  6:00 → titulo `'Tareas de hoy'`, cuerpo `(n === 1 ? '1 tarea para hoy' : n + ' tareas para hoy') + (p ? ': ' + p.titulo : '')`;
  14:00 → titulo `'Tareas de la tarde'`, cuerpo `(n === 1 ? 'Queda 1 tarea' : 'Quedan ' + n + ' tareas') + (p ? ': ' + p.titulo : '')`.
  Ordenados por `at`.
- Por qué uno a uno y no `repeats: true`: un aviso repetido no sabe si quedan tareas; calcular cada franja con `tareasDeHoy(datos, franja)` sí (los registros de mañana salen pendientes porque aún no existen). Cuatro franjas = 48 h: si nadie abre la app en dos días, los avisos se callan.

- [ ] **Step 1: Pruebas que fallan** (`tests/resumenhoy.test.js`, con `cargar()`; fechas con `new Date(2026, 11, 14, h, m)` locales). Datos base: un lote Hy-Line activo, `planAvisados: [id]`, sin plan ni vacunas.
  - `resumenHoy(base, 08:00)`: `fecha === '2026-12-14'`, `v === 1`, `sinLotes === false`, `pendientes === ` (cuenta a mano sobre `tareasDeHoy`) y `> 0`, `momentos.manana + momentos.mediodia + momentos.tarde + (protagonista ? 1 : 0) === pendientes`, `todoHecho === false`.
  - Con registros de hoy de huevos (`creado` 15:00), mortalidad y alimento: `pendientes === 0`, `todoHecho === true`.
  - Vacuna vencida (fixture de `hoy.test.js`): `urgentes >= 1`, `protagonista.gravedad === 'rojo'`.
  - Sin lotes activos (un lote cerrado): `sinLotes === true`, `pendientes === 0`, `protagonista === null`.
  - Título de 120 caracteres con comillas y ñ → `protagonista.titulo.length === 80`, termina en `'…'`; `assert.deepStrictEqual(JSON.parse(JSON.stringify(r)), r)` (sin `Date` dentro) (RF5).
  - `avisosDeHoy(base, 05:59)` → ids `[601, 1401, 602, 1402]`, `at` 14/12 6:00, 14/12 14:00, 15/12 6:00, 15/12 14:00 (`getHours()`, `getMinutes() === 0`); `avisosDeHoy(base, 06:00)` empieza en 1401 y termina en 602 de pasado mañana; `(base, 20:00)` → 601 15/12 … 1402 16/12.
  - Todo hecho hoy, `ahora` 13:00 → ningún aviso con `at` del 14/12 (RF3); sin lotes activos → `[]`.
  - Textos: un pendiente → `'1 tarea para hoy: …'`/`'Queda 1 tarea: …'`; varios → `'N tareas para hoy'`/`'Quedan N tareas'`; ninguno con «¡».
- [ ] **Step 2:** `node tests/run.js` → FAIL en `resumenhoy` («resumenHoy is not defined»).
- [ ] **Step 3:** Implementar `resumenHoy` y `avisosDeHoy` en `src/resumenHoy.js` (cabecera de comentario como `hoy.js`); registrarlo en `build.py` y `tests/cargar.js`.
- [ ] **Step 4:** BUILD → todo OK; `python3 tests/e2e/todo.py` OK (precarga igual: el script va dentro de `index.html`).
- [ ] **Step 5:** Commit «Resumen de Hoy y avisos de 6:00 y 14:00 (puro)».

### Task 2: Puente web a Preferences y Local Notifications

**Files:**
- Modify: `package.json`, `package-lock.json` (`npm i @capacitor/preferences@^8.0.1 @capacitor/local-notifications@^8.3.1`), `android/capacitor.settings.gradle` y `android/app/capacitor.build.gradle` (los regenera `npx cap sync android`; se suben), `web/main.tsx`, `web/globales.d.ts`, `src/app.js`
- Create: `web/puenteAndroid.js`, `web/android.js`, `tests/puenteandroid.test.js`, `tests/e2e/android.py`; `tests/e2e/util.py` (`MOCK_ANDROID`)

**Interfaces:**
- Consumes: `resumenHoy`, `avisosDeHoy` (Task 1).
- Produces: `crearPuente({ esNativo: () => bool, Preferences, LocalNotifications, guardado: {get(k), set(k, v)} }) -> Puente` en `web/puenteAndroid.js` (sin `import`; se prueba en Node copiándolo a `.mjs` como `tests/pdf.test.js`):
  - `sincronizar(resumen, avisos) -> Promise<void>`: si `!esNativo()` no hace nada. Escribe `Preferences.set({key: 'appollo.hoy', value: JSON.stringify(resumen)})` solo si cambió algo además de `generado` (o si cambió `fecha`). Si `guardado.get('appollo.v2.avisos') === 'si'` y la firma (`JSON` de `[id, at ISO, cuerpo]`) cambió: `cancel({notifications: [601,602,1401,1402].map(id => ({id}))})` y, si hay avisos, `schedule({notifications})` con cada uno `{id, title: titulo, body: cuerpo, schedule: {at, allowWhileIdle: true}, channelId: 'appollo-tareas', smallIcon: 'ic_stat_appollo', extra: {ruta: '#/hoy'}, isExactNotification: exacto}` donde `exacto = (await checkExactNotificationSetting()).exact_alarm === 'granted'` (si la llamada falla, `false`). Así nunca se abre solo «Alarmas y recordatorios». Avisos `'no'` o sin valor → solo cancela (una vez por cambio de estado).
  - `activarAvisos() -> Promise<'si'|'no'>`: `createChannel({id: 'appollo-tareas', name: 'Tareas del día', importance: 4})`, `requestPermissions()`; `display === 'granted'` → guarda `'si'`, si no `'no'`; borra la firma para que el próximo `sincronizar` programe.
  - `apagarAvisos() -> Promise<void>`: guarda `'no'` y cancela los cuatro ids.
  - `nativo() -> bool` (el `esNativo` inyectado); `estadoAvisos() -> Promise<{nativo, avisos: 'si'|'no'|null, exacto: bool}>`; `pedirHoraExacta() -> Promise<bool>` (`changeExactNotificationSetting()`).
  - `escuchar(ir: (ruta) => void)`: si nativo, `LocalNotifications.addListener('localNotificationActionPerformed', a => ir(rutaPermitida(a.notification.extra && a.notification.extra.ruta)))`; `rutaPermitida(r) = r === '#/hoy' ? r : '#/hoy'`.
  - Cada llamada en `try/catch`: un fallo nativo nunca rompe Hoy.
- Produces: `web/android.js` importa los dos plugins y `esNativo` de `./nativo.js`, exporta `android = crearPuente({...guardado: localStorage})`; `web/main.tsx` lo reexporta (`AppolloUI.android`); tipos en `web/globales.d.ts`.
- `src/app.js`: `actualizarAlertas` carga los datos una sola vez y, además de la insignia, llama `sincronizarAndroid(datos)`: si `AppolloUI.android` y `AppolloUI.android.nativo()`, con espera de 800 ms (la última gana) `android.sincronizar(resumenHoy(datos, ahora), avisosDeHoy(datos, ahora))`. En `arrancar`: `AppolloUI.android.escuchar(App.ir)` y `document.addEventListener('visibilitychange', () => { if (!document.hidden) actualizarAlertas(); })`. En navegador todo esto termina en el primer `if`.
- `MOCK_ANDROID` (cadena JS para `add_init_script`): `window.androidBridge = {postMessage(){}}` (core decide «android» por esto), `window.Capacitor = {PluginHeaders: [Preferences: get/set/remove; LocalNotifications: schedule/cancel/checkPermissions/requestPermissions/createChannel/checkExactNotificationSetting/changeExactNotificationSetting con `rtype: 'promise'`, addListener con `rtype: 'callback'`], nativePromise(p, m, o) {__nativo.push({p, m, o}); return Promise.resolve((window.__resp || {})[p + '.' + m] || {})}, nativeCallback(p, m, o, cb) {__oyentes.push({p, m, o, cb}); return 'x'}}`. Si el core de Capacitor pisa algo, ajustar el mock (no el código de la app) y explicarlo en el commit.

- [ ] **Step 1: Pruebas que fallan.** `tests/puenteandroid.test.js` con falsos que registran llamadas: `esNativo: () => false` → `sincronizar`, `activarAvisos`, `escuchar` hacen 0 llamadas (RF2); nativo, avisos sin valor → un `Preferences.set` con `key 'appollo.hoy'` y `JSON.parse(value).fecha` correcto, ningún `schedule`; segunda `sincronizar` con el mismo resumen (otro `generado`) → sin segundo `set`; avisos `'si'`, exacto negado → `cancel` con los 4 ids y `schedule` con `isExactNotification === false`, `channelId 'appollo-tareas'`, `extra.ruta '#/hoy'`, `schedule.allowWhileIdle === true` (RF4); misma firma → sin nuevo `schedule`; lista vacía → `cancel` y ningún `schedule` (RF3); `requestPermissions` → `{display: 'denied'}` ⇒ `activarAvisos() === 'no'`; `Preferences.set` que lanza → `sincronizar` resuelve sin lanzar. `tests/e2e/android.py`: (a) sin mock, `#/hoy` y `#/ajustes` con un lote → `window.Capacitor.isNativePlatform() === false`, ninguna `pageerror`; (b) con `MOCK_ANDROID` y un lote activo → espera `__nativo` con `Preferences.set` cuyo `value` parseado tiene `pendientes > 0` y `fecha` de hoy; marcar una tarea hecha en Hoy → nuevo `set` con `pendientes` uno menos; `localStorage['appollo.v2.avisos'] = 'si'` y `__resp['LocalNotifications.checkExactNotificationSetting'] = {exact_alarm: 'denied'}` → `schedule` con ids ⊂ {601, 602, 1401, 1402}, horas 6 o 14, `isExactNotification false`; llamar `__oyentes[addListener].cb({actionId: 'tap', notification: {extra: {ruta: '#/lotes'}}})` desde `#/granja` → hash `#/hoy`.
- [ ] **Step 2:** FAIL. **Step 3:** `npm i` de los dos plugins (comprobar `npm view @capacitor/local-notifications@^8 version` → 8.3.x), implementar, `npx vite build && python3 build.py && npx cap sync android` (funciona sin SDK; sube los dos `.gradle` regenerados, que ahora incluyen `:capacitor-preferences` y `:capacitor-local-notifications`).
- [ ] **Step 4:** BUILD; `python3 tests/e2e/android.py`, `todo.py`, `migracion.py`, `pdf_respaldo.py`, `estructura.py` → OK.
- [ ] **Step 5:** Commit «Puente a Preferences y Local Notifications: resumen de Hoy y avisos».

### Task 3: Oferta de avisos en Hoy y sección Avisos en Ajustes

**Files:**
- Modify: `web/vistas/Hoy.tsx`, `web/vistas/Ajustes.jsx`, `src/styles.css` (solo si hace falta una clase; sin colores literales), `tests/e2e/android.py`

**Interfaces:**
- Consumes: `AppolloUI.android.{estadoAvisos, activarAvisos, apagarAvisos, pedirHoraExacta}` (Task 2).
- Hoy (solo con lotes activos, nativo y `appollo.v2.avisos` sin valor): fila `.hoy-oferta-avisos` debajo de la protagonista, estilo de fila suave como la de respaldo: título «Avisos de tareas», texto «Te aviso a las 6:00 y a las 14:00 si quedan tareas.», botones «Avisarme» (primario) y «Ahora no» (texto), ≥ 48 px. «Avisarme» → `activarAvisos()`; `'si'` → `AppolloUI.avisar('Avisos encendidos')`; `'no'` → `AppolloUI.avisar('Android no dio permiso. Puedes cambiarlo en Ajustes.')`. «Ahora no» → guarda `'no'`. En ambos casos la fila desaparece y `App.actualizarAlertas()`.
- Ajustes (solo nativo): sección «Avisos» con `Segmento` (el control de dos opciones que ya usa «Animaciones»; se elige por coherencia en vez de un interruptor nuevo) `[['si', 'Encendidos'], ['no', 'Apagados']]`, etiqueta «Avisos de tareas», `accion="aj-avisos"`, debajo «A las 6:00 y a las 14:00, solo si quedan tareas.». Pasar a «Encendidos» llama `activarAvisos()` (si vuelve `'no'`, el segmento queda en «Apagados» y sale el texto «Android no dio permiso. Ábrelo en Ajustes del teléfono, Apps, Appollo, Notificaciones.»); «Apagados» → `apagarAvisos()`. Con avisos encendidos y `exacto === false`: texto «Android puede atrasar los avisos unos minutos.» y botón «Avisar a la hora exacta» (`data-accion="aj-avisos-exacto"`) → `pedirHoraExacta()` y vuelve a leer el estado.

- [ ] **Step 1: Pruebas que fallan** (`android.py`, 360×760 y 320×700, claro y oscuro): con `MOCK_ANDROID`, un lote, avisos sin valor → la fila sale con los textos exactos, `CHICAS_16` y `CHICOS_48` vacíos; «Avisarme» con `requestPermissions → {display: 'granted'}` → `localStorage` `'si'`, hay `createChannel` y, tras 800 ms, `schedule`; recargar → la fila no sale. «Ahora no» → `'no'` y ningún `requestPermissions`. Ajustes: la sección «Avisos» existe; «Apagados» → `cancel` de los 4 ids y `'no'`; exacto `'denied'` → el botón «Avisar a la hora exacta» llama `changeExactNotificationSetting`. Sin mock: ni la fila en Hoy ni la sección en Ajustes (RF2). Ningún texto con «¡» (lo cubre `vozcampo`).
- [ ] **Step 2:** FAIL. **Step 3:** Implementar.
- [ ] **Step 4:** BUILD; `python3 tests/e2e/android.py`, `estructura.py`, `accesibilidad.py`, `visual.py` (con `python3 build.py --kit`) → OK.
- [ ] **Step 5:** Commit «Avisos: oferta en Hoy y sección en Ajustes».

### Task 4: Widget «Hoy en Appollo» en Kotlin

**Files:**
- Modify: `android/build.gradle` (classpath `org.jetbrains.kotlin:kotlin-gradle-plugin:$kotlin_version`), `android/variables.gradle` (`kotlin_version = '2.2.20'`), `android/app/build.gradle` (`apply plugin: 'kotlin-android'`, `kotlin { compilerOptions { jvmTarget = JvmTarget.JVM_21 } }` para igualar `capacitor.build.gradle`, `testImplementation "org.json:json:20240303"`; `versionName` sin cambios), `android/app/src/main/AndroidManifest.xml`, `android/app/src/main/res/values/strings.xml`, `.github/workflows/android.yml` (paso `./gradlew testDebugUnitTest --no-daemon` antes de `assembleDebug`), `tests/vozcampo.test.js` (lee también `strings.xml`)
- Delete: `android/app/src/main/java/ec/appollo/app/MainActivity.java`
- Create: `android/app/src/main/java/ec/appollo/app/MainActivity.kt`, `WidgetHoy.kt`, `ResumenWidget.kt`; `android/app/src/test/java/ec/appollo/app/ResumenWidgetTest.kt`; `res/layout/widget_hoy.xml`, `res/xml/widget_hoy_info.xml`, `res/values/colores_widget.xml`, `res/values-night/colores_widget.xml`, `res/drawable/widget_fondo.xml`, `res/drawable/widget_boton.xml`, `res/drawable/ic_stat_appollo.xml` (vector blanco, 24 dp); `tests/android.test.js`

**Interfaces:**
- Consumes: el JSON de `resumenHoy` (Task 1) en `SharedPreferences("CapacitorStorage")`, clave `appollo.hoy` (Capacitor Preferences escribe ahí con `putString(key, value)` y `apply()`).
- Produces (`ResumenWidget.kt`, sin `Context`, probado en JVM): `const val GRUPO = "CapacitorStorage"`, `const val CLAVE = "appollo.hoy"`, `const val EXTRA_RUTA = "ec.appollo.app.RUTA"`; `data class VistaWidget(val cifra: String?, val etiqueta: String, val titulo: String?, val urgente: Boolean)`; `fun vistaWidget(json: String?, hoy: String): VistaWidget` con `hoy` `"yyyy-MM-dd"` (minSdk 24: sin `java.time`; quien llama usa `SimpleDateFormat` local):
  - `null`, JSON roto, `v != 1` o `fecha != hoy` → `VistaWidget(null, "Abre Appollo para ver tus tareas", null, false)`;
  - `sinLotes` → `(null, "Sin lotes activos", null, false)`;
  - `pendientes == 0` → `(null, "Listo por hoy", null, false)`;
  - si no → `cifra = if (n > 99) "99+" else "$n"`, `etiqueta = if (n == 1) "tarea pendiente" else "tareas pendientes"`, `titulo = protagonista.titulo` (con prefijo `"Urgente · "` si `gravedad == "rojo"`), `urgente = gravedad == "rojo"`.
  `fun jsParaRuta(ruta: String?): String?` → solo `"#/hoy"` devuelve `"if(location.hash!=='#/hoy')location.hash='#/hoy'"`; todo lo demás `null`.
- `WidgetHoy : AppWidgetProvider` — `onUpdate` pinta cada id; `companion fun actualizarTodos(ctx: Context)` lee la preferencia, arma `RemoteViews(R.layout.widget_hoy)` desde `vistaWidget` y la aplica a `getAppWidgetIds(ComponentName(ctx, WidgetHoy::class.java))`. Toda la vista lleva `PendingIntent.getActivity(ctx, 0, Intent(ctx, MainActivity::class.java).putExtra(EXTRA_RUTA, "#/hoy").addFlags(FLAG_ACTIVITY_SINGLE_TOP), FLAG_IMMUTABLE or FLAG_UPDATE_CURRENT)`.
- `MainActivity : BridgeActivity` (Kotlin): en `onCreate` registra un `OnSharedPreferenceChangeListener` (guardado en un campo) sobre `GRUPO` que llama `WidgetHoy.actualizarTodos(this)` si la clave es `CLAVE`; lo quita en `onDestroy`; `onPause` también actualiza el widget; `onNewIntent` → `jsParaRuta(intent.getStringExtra(EXTRA_RUTA))?.let { js -> bridge.webView.post { bridge.webView.evaluateJavascript(js, null) } }`. En frío no hace falta: la app ya abre en `#/hoy` cuando no hay hash. Se elige este oyente y no un plugin propio ni un broadcast desde JS: el único que escribe la clave es la app abierta, así que basta, y no añade API entre JS y nativo.
- Manifiesto: `<receiver android:name=".WidgetHoy" android:exported="false" android:label="@string/widget_nombre">` con `APPWIDGET_UPDATE` y `meta-data android.appwidget.provider → @xml/widget_hoy_info`. Permisos: los que trae el manifiesto de local-notifications 8.3.1 (`POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`) se fusionan solos; no se añade `USE_EXACT_ALARM` (Google Play lo reserva a apps de alarma o calendario).
- `widget_hoy_info.xml`: `minWidth 250dp`, `minHeight 110dp`, `targetCellWidth 4`, `targetCellHeight 2`, `resizeMode horizontal|vertical`, `updatePeriodMillis 1800000` (30 min: lo mínimo que acepta Android; sirve para pasar a «Abre Appollo…» al cambiar el día), `widgetCategory home_screen`, `previewLayout @layout/widget_hoy`, `description @string/widget_descripcion`, `initialLayout @layout/widget_hoy`.
- `widget_hoy.xml` (solo vistas que acepta `RemoteViews`: `LinearLayout`, `TextView`): fondo `@drawable/widget_fondo` (radio 24 dp, `@color/widget_superficie`), padding 16 dp; `widget_etiqueta_app` «Hoy en Appollo» 16 sp `sans-serif-medium` `@color/widget_primario`; `widget_cifra` 36 sp `sans-serif` `@color/widget_texto` (`GONE` si `cifra == null`); `widget_etiqueta` 16 sp `@color/widget_texto`; `widget_titulo` 18 sp `@color/widget_texto` (o `@color/widget_alerta` si urgente), `maxLines 2`, `ellipsize end` (RF5); `widget_abrir` «Abrir» 16 sp `sans-serif-medium`, alto 48 dp, fondo `@drawable/widget_boton` (`@color/widget_primario`, radio 24 dp), texto `@color/widget_sobre_primario`. Un solo verde de acento; rojo solo si urgente.
- Colores (copiados de `src/styles.css`): claro `widget_superficie #FFFFFF`, `widget_texto #171D18`, `widget_secundario #3F4940`, `widget_primario #1B5233`, `widget_sobre_primario #FFFFFF`, `widget_alerta #8C1D18`; `values-night` `#181D19`, `#E2E8E0`, `#C0C9BF`, `#9DD4A8`, `#0B1F11`, `#FFB4AB`. (El widget sigue el tema del sistema, no el de la app: el launcher no conoce el ajuste de la app.)
- Strings: `widget_nombre` «Hoy en Appollo», `widget_descripcion` «Cuántas tareas quedan hoy y la más importante.», `widget_abrir` «Abrir»; los textos de `vistaWidget` son constantes Kotlin iguales a los de arriba.
- R8/ProGuard: `minifyEnabled false` en release, así que nada cambia; aun con minify, las clases del manifiesto se conservan por las reglas que genera AAPT y `org.json` es del sistema. `proguard-rules.pro` sin cambios.

- [ ] **Step 1: Pruebas que fallan.** `ResumenWidgetTest.kt` (JUnit 4): JSON de `resumenHoy` con `fecha` de hoy y 3 pendientes → `cifra "3"`, `etiqueta "tareas pendientes"`; 1 → `"tarea pendiente"`; 150 → `"99+"`; `fecha` de ayer, `null`, `"{"`, `v: 2` → `"Abre Appollo para ver tus tareas"` y `cifra null` (RF1); `sinLotes` → `"Sin lotes activos"`; `pendientes 0` → `"Listo por hoy"`; protagonista roja con título `"Vacuna «Newcastle» · Galpón ñ"` → `titulo "Urgente · Vacuna «Newcastle» · Galpón ñ"`, `urgente true` (RF5); `jsParaRuta("#/hoy")` no nulo y contiene `#/hoy`; `jsParaRuta("javascript:alert(1)")`, `jsParaRuta("#/lotes")`, `jsParaRuta(null)` → `null`. `tests/android.test.js` (Node, se corre aquí): cada `widget_*` de `colores_widget.xml` (claro y `values-night`) es el token correspondiente de `styles.css` (`--superficie`, `--texto`, `--secundario`, `--primario`, `--sobre-primario`, `--alerta`) y los pares texto/superficie, alerta/superficie, secundario/superficie y sobre_primario/primario dan ≥ 7:1 (misma `ratio` que `paleta.test.js`); todo `textSize` de `widget_hoy.xml` ≥ 16sp; `widget_abrir` con alto ≥ 48dp; el manifiesto declara `.WidgetHoy` con `APPWIDGET_UPDATE` y no declara `USE_EXACT_ALARM`; `updatePeriodMillis >= 1800000`; `MainActivity.java` no existe y `MainActivity.kt` sí; `ResumenWidget.kt` usa `"CapacitorStorage"` y `"appollo.hoy"`, y la clave coincide con la de `web/puenteAndroid.js`; `android.yml` corre `testDebugUnitTest`.
- [ ] **Step 2:** `node tests/run.js` → FAIL en `android`.
- [ ] **Step 3:** Implementar Kotlin, recursos, manifiesto y Gradle.
- [ ] **Step 4:** `node tests/run.js` OK. JVM y compilación: si `$ANDROID_HOME` existe, `cd android && ./gradlew testDebugUnitTest assembleDebug --no-daemon`; si no (lo normal aquí), `git push` de la rama y `gh run watch` del flujo «Compilar APK de Appollo» → verde en `testDebugUnitTest`, `assembleDebug` y `assembleRelease` con clave temporal. No se marca la tarea hecha sin ese verde.
- [ ] **Step 5:** Commit «Widget Hoy en Appollo en Kotlin; MainActivity en Kotlin».

### Task 5: Guía de prueba en el teléfono y cierre

**Files:**
- Create: `docs/android-widget.md`
- Modify: `src/sw.js` + `tests/e2e/todo.py` (`appollo-v26`), `docs/apk-final.md` (un enlace a la guía nueva), `src/gen/appollo-ui.js` (regenerado)

**Interfaces:**
- Sin firmas nuevas.
- `docs/android-widget.md` (voz del campo, pasos numerados): qué se prueba solo en el teléfono, con lo esperado de cada paso: (1) instalar el `Appollo-apk` del CI encima del anterior (misma firma de debug: los datos siguen; abrir y ver que están los lotes); (2) añadir el widget «Hoy en Appollo» (mantener pulsada la pantalla de inicio → Widgets) → muestra la cifra y la tarea de Hoy; (3) marcar una tarea en la app, salir → la cifra baja en segundos; (4) tocar el widget con la app en otra pantalla → abre en Hoy; (5) tema oscuro del sistema → colores oscuros legibles; (6) cambiar la fecha del teléfono a mañana → al rato (≤ 30 min) dice «Abre Appollo para ver tus tareas»; (7) avisos: aceptar la oferta en Hoy; con la hora del teléfono a 5:58 y la app cerrada → aviso «Tareas de hoy» a las 6:00 (con hora exacta concedida; sin ella puede atrasarse unos minutos); tocarlo → Hoy; (8) todo hecho antes de las 14:00 → no llega el de 14:00; (9) reiniciar el teléfono → los avisos siguen; (10) Ajustes → Avisos apagados → no llega ninguno; (11) en Android 13+ negar el permiso → la app sigue normal y Ajustes lo explica. Incluye qué verifica el CI (Kotlin compila, pruebas JVM, release con R8 apagado) y qué cubren las pruebas de aquí (`resumenhoy`, `puenteandroid`, `android.test.js`, `tests/e2e/android.py`).

- [ ] **Step 1: Prueba que falla:** `todo.py` con `appollo-v26` → FAIL.
- [ ] **Step 2:** Subir `CACHE` a `appollo-v26`; escribir la guía.
- [ ] **Step 3:** BUILD; todos los `tests/e2e/*.py` salvo `capturas.py` → OK; `git diff --exit-code -- src/gen` tras `npx vite build` → sin cambios; `grep -rn "Capacitor\|androidBridge" src/*.js` → solo `app.js` a través de `AppolloUI.android` (ninguna llamada directa a plugins fuera de `web/android.js`).
- [ ] **Step 4:** Push y CI verde (mismo criterio que Task 4).
- [ ] **Step 5:** Commit «Guía del widget y los avisos en el teléfono; SW v26». **Abrir PR G6** contra `estructura-g5-granja`, con la lista de la guía como «Prueba en el teléfono» pendiente para una persona.
