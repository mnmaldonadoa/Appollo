# Appollo 2 · Gestión de gallinas por genética

Aplicación móvil (PWA) que funciona **sin internet**. Sirve para llevar el día a día de la granja y, además, para planificar un lote antes de comprarlo.

- **Gestión diaria:** crea tus lotes y registra en pocos toques la mortalidad, el alimento, los huevos, el peso, las vacunas y los problemas de sanidad. Appollo calcula el estado de cada lote (aves vivas, % de postura, mortalidad frente al estándar de la genética) y avisa lo que toca hacer.
- **Planificar:** elige la genética, la edad, las aves y la altitud, marca las prácticas de manejo y obtén la proyección de huevos o carne. Con **Crear lote con este plan** pasas directo al alta de un lote con esos datos.
- Todo se guarda en el teléfono (IndexedDB). Nada sale del dispositivo salvo el respaldo que tú compartas.

## Flujo de uso

1. **Bienvenida** (primera vez): nombre de la granja y qué aves crías.
2. **Nuevo lote** en 4 pasos, sin la barra de abajo: genética (con una línea fácil de cada una; «Gallina criolla (o no sé)» primero en postura), aves y edad en días, semanas o meses (o fecha de llegada), **Plan recomendado** (un toque en «Usar este plan»; en traspatio, menos de 50 aves o criollas, un plan corto) y altitud por zona (Costa, Amazonía, Valle, Sierra, Páramo) y galpón. El nombre se propone solo («Cobb 500 · diciembre»). Si el lote ya llegó, Appollo pregunta **¿Ya aplicaste estas vacunas?** y no las marca como vencidas: las que no se sabe quedan «Sin dato».
3. **Inicio «Hoy»:** tres botones grandes para anotar lo de cada día (Muertes, Huevos o Peso, Alimento), **Para hoy** con el estado del lote y hasta 3 avisos, la **Rutina de hoy** (labores diarias y semanales del plan con casilla, no como avisos), un recordatorio «Anota lo de hoy» después de las 18:00 y las cifras de aves vivas, mortalidad y producción. Un botón de parlante lee en voz alta «Para hoy», la rutina y cada aviso (voz del teléfono, sin internet). La primera vez, una guía de 4 globos (driver.js) muestra dónde está cada cosa; se puede volver a ver en Ajustes. Alimento, rendimiento y la gráfica de 14 días quedan en **Ver más números**. El botón central **Registrar** sigue en toda la app.
4. **Registrar** (hoja inferior): mortalidad, alimento, huevos, peso, vacuna, sanidad o **venta** en 3 toques o menos, con **Deshacer**. Los contadores empiezan en 0 y muestran «Lo normal hoy: unos N» con un botón **Usar**. El alimento se anota en kg, libras, quintales o sacos (el peso del saco se cambia en Ajustes) y el peso en gramos, libras o kilos, o pesando varias aves para sacar el promedio. Sanidad ofrece enfermedades y productos de la lista, con su retiro y el último día de tratamiento. La venta (cubetas, huevos sueltos o aves) toma el precio de Ajustes, calcula el total y descuenta las aves vendidas.
5. **Lotes** y **detalle del lote:** gráfica frente al estándar, próxima vacuna (las demás plegadas), historial (para borrar un registro se toca **Corregir**), cerrar o reabrir el lote.
6. **Alertas:** mortalidad alta, atraso de registros, vacunas, retiros, cambio de fase e inventario bajo. El retiro va primero y dice «No vender huevos hasta el DD/MM». A la vista solo lo urgente y lo de hoy; lo informativo queda en **Más adelante**. La insignia de la barra cuenta las urgentes.
7. **Plan del ciclo** (pestaña del detalle del lote): ver abajo.
8. **Más** (cuatro botones grandes con ilustración): Inventario (el alimento registrado descuenta del stock), Reportes (resumen por periodo con ventas y «Ventas − alimento», copiar, compartir o **Guardar PDF**), Planificar (con **Comparar con otra genética** en la proyección) y Ajustes (granja, precios, tema claro/oscuro, respaldo y restauración).

## Uso sencillo

Appollo sigue los patrones de las apps de granja mejor valoradas (Herdwatch, Kukufarm, Flockstar) y de la guía AgriTech UX de GSMA para quienes leen poco: lo diario a un toque en la primera pantalla, pocas opciones por pantalla, una palabra y un color por botón, y lo poco frecuente plegado. Capturas de antes y después en `docs/simplificacion/`.

## Plan del ciclo

Cada lote nuevo puede llevar un plan de labores para todo su ciclo, tomado de un catálogo de referencia (`src/catalogo.js`; fuentes en `docs/fuentes-catalogo.md`). Se elige al crear el lote y se ve en la pestaña **Plan del ciclo** del detalle del lote.

- Las labores se agrupan en **Atrasadas**, **Esta semana**, **Rutina de cada día** (plegada), **Próximas**, **Hechas** y **Quitadas**, con su fecha según la edad del lote. Una labor única sin edad límite que pasa 30 días sin hacerse queda como **omitida** (en Hechas) y deja de avisar.
- **Hecho** guarda la labor (con producto y nota si es un químico) y deja un registro de tipo `plan` en el historial; **Deshacer** lo revierte.
- En un químico, la fecha de **Hecho** es el **último día de tratamiento (última dosis)**: el retiro se cuenta desde el último día que las aves recibieron el producto. Si el tratamiento dura varios días, se puede volver a tocar **Hecho** en la labor ya hecha para anotar el último día real; cuenta la fecha más reciente.
- La hoja **Hecho** de un químico trae un campo opcional **Días de retiro según la etiqueta** (huevo y carne; en lotes de carne solo carne), entero de 0 a 365. Si se anota, manda sobre el retiro del catálogo.
- Si las aves recibieron un químico sin retiro conocido (ni en el catálogo ni anotado de la etiqueta), durante 14 días el plan y las alertas muestran en ámbar «Aplicaste … el DD/MM: revisa en la etiqueta el retiro en huevos (o carne) antes de venderlos».
- **Quitar** saca una labor del plan sin borrarla y **Reactivar** la devuelve. **Agregar** permite sumar labores del catálogo o **propias**.
- Los químicos hechos con retiro mueven las alertas rojas: **No vender huevos hasta…** y **No vender carne hasta…**, contados desde el último día de tratamiento registrado.
- En **Alertas**, las labores atrasadas salen en ámbar y juntas, una por lote («N labores atrasadas · lote», con **Ver plan**); las de hoy y de los próximos 7 días salen una por una. **Hecho** desde Alertas guarda con un toque solo las labores que no son químicos; en un químico abre la hoja para anotar el último día de tratamiento.
- Las labores viajan en el respaldo (exportar e importar) y funcionan sin conexión. Un respaldo hecho con esta versión (con `planTareas`) lo rechaza una versión anterior de la app («datos desconocidos»).
- Un lote sin plan sigue funcionando igual que antes.

## Estructura

```
src/
  data.js        Base técnica: genéticas, vacunas, enfermedades y remedios (editar aquí). También APP_VERSION y la fecha de revisión de los datos
  fuentes.js     Lista única de fuentes (organización, título, año, versión, fecha de consulta, enlace) y de qué dato sale cada una; botón «Fuente»
  model.js       Fases, recomendaciones por edad y modelo de proyección
  calc.js        Cálculos puros del lote: edad, aves vivas, % de postura, mortalidad, validación de registros, reportes
  alertas.js     Reglas de las alertas (puro)
  db.js          IndexedDB (con respaldo en memoria): listar, obtener, guardar, borrar, exportar e importar
  app.js         Rutas (#/inicio, #/lotes, #/lote/ID, #/alertas, #/mas, #/inventario, #/reportes, #/ajustes, #/plan/...), hojas, toasts
  ui/            Componentes, gráficos, animaciones e ilustraciones (ilustraciones.js); voz.js (leer en voz alta), guia.js (guía del primer uso); kit.js/kit.css es el muestrario visual
  vendor/        driver.js 1.3.6 (MIT, Kamran Ahmed) para la guía, incluido en el archivo: no se pide nada a internet
  vistas/        Una pantalla por archivo (inicio, lotes, nuevoLote, detalleLote, registrar, alertas, inventario, reportes, planificar*); Ajustes ya está en web/vistas/Ajustes.jsx
  tema.css       Sistema de diseño: TODOS los tokens (color claro/oscuro, tipos, radios, bordes, sombras, espacio) — ver docs/sistema-de-diseno.md
  styles.css     Estilos de componentes (solo var(--…) del tema)
  body.html      Íconos (sprite SVG) y contenedores de la app
  fonts/         Tipografías incluidas (Roboto 400 y 500): no se pide nada a internet
  sw.js          Service worker: guarda la app para usarla sin conexión
web/             Pantallas nuevas en Preact (JSX). vite build las compila a src/gen/appollo-ui.js (se sube al repo)
vite.config.js   Compila web/ a un solo archivo para navegadores de 2017 en adelante
build.py         Une todo en dist/ y artifact.html y lo compacta con tools/compactar.mjs (--sin-compactar para leerlo)
tests/           Pruebas unitarias (Node) y de extremo a extremo (Python + Playwright)
tools/simular_usuarios.py  Simula 100 personas (traspatio, pequeños, medianos, grandes, curiosos) en la app real y mide avisos, toques y vencidas
dist/            App lista para publicar (index.html, manifest, sw.js, fuentes, íconos)
android/         Proyecto Capacitor para el APK
docs/superpowers/  Especificación y plan de esta versión
```

## Estilo visual

«Bento Grid Técnico» (AgriTech): fondo gris piedra, tarjetas blancas con borde de 1 px y radio de 20 px, verde bosque como color de acción y estados semánticos (verde, ámbar, rojo) siempre con palabra además del color. Sin sombras difusas. Las ilustraciones conservan el estilo «Minimalist Flat Vector» pastel (bienvenida, genéticas, pantallas vacías); las tarjetas de datos usan íconos.

- **Tokens** en `src/tema.css`, en claro y oscuro. Los pasteles puros (`--p-*`, `--ave-*`, `--il-fondo-*`) nunca llevan texto. Donde hay texto se usan los tintes `--t-*` con texto `--texto`. Los acentos profundos (`--alerta`, `--ok`, `--precaucion`) van solo como texto, borde o botón de acción. `tests/paleta.test.js` calcula el contraste de cada par.
- **Tipografías:** Roboto (400 y 500) en todo; cifras tabulares. Íconos: Material Symbols Outlined (se regeneran con `node tools/iconos.mjs`).
- **Íconos:** Material Symbols Outlined (Apache 2.0) en el sprite de `body.html`; la gallina es propia.
- **Paisajes:** `src/ui/escenas.js` dibuja la cabecera según la altitud (costa < 500 m con mar, valle, sierra ≥ 2200 m con páramo), la hora y las genéticas de los lotes (pollitos si el lote tiene menos de 4 semanas). Nubes, olas y aves se mueven; se apagan en Ajustes, solas en teléfonos de 2 núcleos o 2 GB, y con movimiento reducido.
- **Ilustraciones:**
  - Las piezas `p-*` viven una sola vez en el sprite de `src/body.html`. Se generan con `python3 tools/piezas_ilustracion.py src/body.html`.
  - `src/ui/ilustraciones.js` arma las 53 escenas: `Ilustracion(clave, { tamano: 'mini'|'media'|'grande' })`.
  - Todo dato de la app (registro, alerta, labor, recomendación, genética, inventario) se convierte en escena **solo** con `ilustracionDe(contexto, id)`, que siempre devuelve una clave válida.
  - El inventario completo está en `docs/superpowers/specs/2026-11-24-estilo-visual-inventario.md`.
  - Ninguna ilustración muestra dosis ni cantidades.
- **Capturas** para revisar: `python3 tests/e2e/capturas.py <etiqueta>` (en `capturas/<etiqueta>/`, claro y oscuro).

## Construir y probar

Requisitos: Python 3 con Pillow y Playwright (`pip install pillow playwright && playwright install chromium`) y Node 18 o más.

```
python3 build.py              # genera dist/ y artifact.html
python3 build.py --kit        # además dist/_kit.html (muestrario visual)
node tests/run.js             # pruebas unitarias: cálculos, alertas, validación, inventario, reportes, componentes, planVacunas
python3 tests/e2e/todo.py     # recorrido completo, sin conexión, claro y oscuro, objetivos táctiles, contraste 7:1 y texto recortado
```

Las demás pruebas de extremo a extremo (`tests/e2e/lotes.py`, `registro.py`, `nuevas.py` (pantallas nuevas en 360 y 320 px), `alertas.py`, `reportes.py`, `planificar.py`, `plan.py`, `db.py`, `migracion.py`, `visual.py`) se ejecutan igual: `python3 tests/e2e/<nombre>.py`. `planificar_golden.py` no es una prueba: captura los valores de referencia de Appollo 1 (`python3 tests/e2e/planificar_golden.py /ruta/a/appollo-1/dist`) para `planificar.golden.json`. Cada una levanta su propio servidor `http.server` sobre `dist/` (el service worker y IndexedDB necesitan `http`, no `file://`) y usa un teléfono de 360×740. `visual.py` necesita antes `python3 build.py --kit`.

Reglas que las pruebas vigilan: ningún botón o campo de menos de 56 px de alto, sin desborde horizontal ni en claro ni en oscuro, contraste de texto de al menos 7:1, cero errores de consola y la app completa sin conexión. Para esperar un resultado asíncrono (una escritura en la base) usa `esperar()` de `tests/e2e/util.py`; no uses `wait_for_function` con un predicado que devuelva una Promesa.

## PWA y uso sin conexión

- La primera vez la app debe abrirse desde una dirección `https` (o `http://localhost`). El service worker guarda `index.html`, el manifest, los íconos y las cuatro tipografías en el caché `appollo-v8`; desde entonces abre sin internet y los datos se escriben en el teléfono.
- **Sube el número de `CACHE` en `src/sw.js` en cada versión que publiques** (`appollo-v9` → `appollo-v10`…): sin eso los teléfonos que ya instalaron la app siguen con los archivos viejos. La instalación del service worker descarga los archivos con `cache: 'reload'`, así que nunca guarda copias viejas del caché HTTP.
- La barra de estado y la pantalla de arranque usan el color crema de la app (`#F7F3E8`; `#121A14` en modo oscuro).
- Si el navegador no deja guardar datos (modo privado), aparece un aviso y conviene exportar un respaldo desde **Ajustes**.

## Instalar en el teléfono

1. Sube la carpeta `dist/` a un hosting gratuito (GitHub Pages, Netlify o Cloudflare Pages).
2. Abre la dirección en Chrome del teléfono.
3. Menú ⋮ → **Agregar a la pantalla principal** (o **Instalar app**).

Para probar en la computadora: `cd dist && python3 -m http.server 8000` y abre `http://localhost:8000`.

## Generar el APK

El proyecto incluye Capacitor (`android/`) y el flujo `.github/workflows/android.yml`.

1. Reconstruye y sincroniza: `python3 build.py && npx cap sync android`.
2. Sube el repositorio a GitHub. En la pestaña **Actions** corre "Compilar APK de Appollo" (5 a 8 minutos).
3. Descarga **Appollo-apk** de *Artifacts*: dentro está `app-debug.apk`. Cópialo al teléfono e instálalo (permite "instalar apps desconocidas").

Para Play Store se necesita un APK/AAB firmado (*release*) con tu propia llave. Como alternativa rápida, con la app publicada en `https` puedes usar pwabuilder.com y descargar el paquete Android.

## Limitaciones conocidas

- **Respaldo en la app instalada (Android):** el WebView no puede guardar archivos desde la página, así que ahí **Exportar respaldo** muestra el texto para **Copiar respaldo** (pegar en notas o enviártelo) y se recupera con **Pegar respaldo**. En el navegador sí se descarga un `.json`. Un plugin nativo de archivos (p. ej. Filesystem/Share de Capacitor) requeriría cambiar el proyecto Android.
- Las proyecciones guardadas en la versión 1 pasan a **Lotes cerrados** con su edad y un botón **Abrir en Planificador**; no tienen registros ni vacunas.
- Borrar un lote borra también sus registros y vacunas y no se puede deshacer (pide confirmación); no devuelve el alimento descontado del inventario.
- No hay deslizar para borrar (se borra con botón).
- Solo se registra el día de hoy: no hay registro de días pasados.
- No se pueden registrar vacunas no previstas en el calendario.
- El costo de los ítems del inventario se guarda pero aún no se usa en Reportes.
- La alerta de "sin registro" no tiene el atajo **Registrar**.
- Para doble propósito, la elección de huevos o carne es una sola por lote.
- Los precios viven en dos lugares (Ajustes y los del Planificador).
- El margen superior de pantalla usa `:has()` (Chrome 105 o más); en un WebView más viejo aparece un poco de espacio extra arriba.
- Los colores del ícono de Android (`ic_launcher_background.xml`) los ajusta quien genera el APK.
- Un respaldo con una genética desconocida se importa, pero el lote queda sin genética y sin alertas.

### Plan del ciclo

- **Sin dosis:** el plan muestra el ingrediente activo y el retiro, nunca la dosis. Confirma producto, dosis y retiro con la etiqueta y con tu veterinario.
- **Inconsistencia conocida:** el Planificador original sí muestra dosis en sus tratamientos reactivos; el plan del ciclo no.
- El catálogo es una referencia general y no sustituye al veterinario.
- Los tiempos de retiro del catálogo provienen de fuentes de la Unión Europea, el Reino Unido y Estados Unidos; en Ecuador rige la etiqueta del producto registrado en Agrocalidad.
- Ningún químico del catálogo tiene retiro de huevo mayor que 0 (en `src/catalogo.js` es 0 días o no hay dato en la fuente), así que con el catálogo actual el aviso «No vender huevos hasta…» no se genera; el retiro de carne sí (por ejemplo, 7 días para flubendazol).
- **Programa de luz:** el texto de `src/model.js` (`programaLuz`) dice subir 15–30 min por semana; la guía Hy-Line Max da pasos de 30–60 min (la HL 2018 no da minutos). Pendiente de armonizar.
- **Huecos del catálogo:** criolla, campero, doble propósito (Rhode Island, Plymouth Rock) solo tienen la labor general de acceso al alimento, sin cambios de fase de alimento; Hisex Brown solo tiene las dos labores de peso de postura; para Ross 308 solo hay dos cambios (día 11 a Crecimiento, día 25 a Engorde) y no hay un segundo Finalizador.
- Las pestañas del detalle del lote no se recorren con las flechas del teclado.

## Sobre los datos

- Las curvas de postura y peso parten de las guías publicadas por cada casa genética (Hy-Line 2024, Lohmann 2021, Hendrix ISA/Hisex, Aviagen Ross 308 2022, Cobb500 2022). Doble propósito, campero y criolla usan valores medios de referencia.
- El efecto de cada práctica de manejo, de la altitud y de las enfermedades son coeficientes de referencia, no mediciones. Conviene calibrarlos con registros reales de granjas.
- Las dosis de medicamentos son referenciales. Toda medicación requiere diagnóstico y receta de un médico veterinario y respetar el tiempo de retiro.
- El calendario de vacunación es una guía; debe ajustarse con el veterinario y con los programas de Agrocalidad.

## Subir a GitHub y obtener el APK

1. Crea un repositorio vacío en GitHub (sin README) y, desde esta carpeta:
   `git remote add origin https://github.com/TU_USUARIO/appollo.git`
   `git push -u origin appollo-2` (o fusiona antes con `main`).
2. En la pestaña **Actions** se ejecuta «Compilar APK de Appollo» con cada push (también con «Run workflow»).
3. Al terminar, descarga el artefacto **Appollo-apk** (`app-debug.apk`) e instálalo en el teléfono (permite «orígenes desconocidos»).
4. Es un APK de depuración; para publicar en Play Store hay que firmar uno de release.

## Migración a Preact (por etapas)

Las pantallas pasan una por una de JS puro a Preact. Mientras tanto conviven: `web/main.jsx` expone `AppolloUI.montar(raiz, Componente, props)` y una vista vieja monta su pantalla nueva desde `VISTAS.x.montar`. Todo queda dentro de `index.html`, así que la app sigue funcionando sin internet y los datos del teléfono (IndexedDB) no cambian.

- Compilar todo: `npm ci` y luego `npm run build` (Vite + build.py). Solo la parte Preact: `npm run build:ui`.
- `src/gen/appollo-ui.js` se sube al repo; la compilación del APK falla si no está al día.
- Prueba del puente: `python3 tests/e2e/preact.py`.

## Fuentes y referencias

Cada curva, calendario de vacunas, remedio y labor del plan cita su fuente. La lista está en `src/fuentes.js` y se ve sin internet en **Más → Fuentes y referencias**; junto a la curva del lote, las vacunas, cada labor del plan y las recomendaciones de Planificar hay un botón **Fuente: …** que abre la cita completa. `tests/fuentes.test.js` falla si un dato queda sin fuente, si una fuente citada no está en la lista o si un producto químico vuelve a dar dosis (Appollo no da dosis: etiqueta y veterinario). Al revisar los datos, actualiza `DATOS_REVISADOS` en `data.js`.

## PDF y respaldo en la app instalada

- **Guardar PDF** (Reportes y Planificar) arma el PDF dentro de la app, sin internet ni librerías (`web/pdf.js`, Helvetica con tildes y ñ). En el APK se guarda en la caché y se abre el menú Compartir de Android (`@capacitor/filesystem` y `@capacitor/share`, `web/nativo.js`); en el navegador se descarga.
- **Respaldo**: en el APK, «Exportar respaldo» comparte un archivo .json (si falla, la hoja para copiarlo como texto). Antes de reemplazar dice qué trae («Trae 3 lotes y 412 registros, guardado el …»), guarda lo que había y ofrece **Deshacer la última restauración**. Ajustes muestra la fecha del último respaldo y Alertas lo recuerda (informativo) si pasan 7 días.
- Pruebas: `tests/pdf.test.js` y `tests/e2e/pdf_respaldo.py` (necesita `pip install pypdf`).

## Animaciones y microinteracciones

Todo dura menos de un cuarto de segundo, usa lo que trae el navegador (CSS y Web Animations, sin librerías) y se apaga con el interruptor **Animaciones** de Ajustes o con «reducir movimiento» del teléfono.

- Cambio de pantalla con dirección: entrar a un lote, a Inventario o al paso siguiente de Planificar desliza desde la derecha; volver, desde la izquierda; entre pestañas de la barra, un fundido.
- Si una pantalla tarda más de 250 ms en cargar, se ven siluetas grises en lugar de la pantalla anterior.
- Celebraciones discretas, una sola vez cada una y sin puntos (`src/ui/celebrar.js`): primeros huevos del lote, una semana entera sin muertes anotando cada día y lote cerrado. Una tarjeta pequeña arriba que se va sola y no tapa el «Deshacer».
- Vibración corta al guardar, que se apaga en Ajustes → Vibrar al guardar.

## Compilación compacta y APK final

- `python3 build.py` compacta el JavaScript y el CSS de `dist/index.html` (de ~680 KB a ~540 KB; ~150 KB comprimido) con `tools/compactar.mjs` (minificador de oxc y lightningcss, que ya vienen con Vite). No renombra ni quita nombres globales: las vistas los comparten. `--sin-compactar` deja el archivo legible para depurar.
- El CI compila además la **versión final firmada** (`Appollo-apk-final`) cuando el repositorio tiene la clave; sin clave, igual comprueba que compila con una clave temporal que no se publica. Pasos para crear la clave y migrar los teléfonos: `docs/apk-final.md`.

## Accesibilidad y fallas

- `tests/e2e/accesibilidad.py` pasa axe-core (WCAG 2.1 A y AA, solo en las pruebas: no entra en la app) por todas las pantallas y hojas principales en tema claro y oscuro, y falla con cualquier problema serio. El contraste lo mide aparte, con la meta más alta de 7:1, `CONTRASTE_BAJO`.
- `src/ui/fallas.js` anota en el teléfono las últimas 30 fallas de JavaScript (fecha, versión, pantalla, mensaje). Nada se envía solo: si hay fallas, Ajustes muestra **Informe de fallas** con **Copiar informe** y **Borrar el informe**. Prueba: `tests/e2e/fallas.py`.
