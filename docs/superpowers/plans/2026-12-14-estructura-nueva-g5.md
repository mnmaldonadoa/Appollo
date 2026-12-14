# Estructura nueva · Entrega G5 (Granja y resto) · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Granja, Inventario, Reportes, Fuentes, Ajustes, Nuevo lote, Bienvenida y Planificar pasan al lenguaje visual nuevo (cabecera plana, filas de 64 px, secciones sin tarjetas); los paisajes quedan solo en la bienvenida y en las pantallas vacías; los textos visibles siguen la voz del campo («tarea», sin «¡», sin «Bienvenido», Deshacer en vez de confirmar); se cierran los pendientes de G4.

**Architecture:** Sin migrar a Preact las vistas JS que quedan (`inventario`, `reportes`, `nuevoLote`, `bienvenida`, `planificar` + `planManejo/planEstado/planProyeccion`): son asistentes y plantillas con pruebas puras propias (`nuevolote.test.js`, `planificar_golden.py`) y migrarlas no cambia nada que el usuario vea; se les cambia el marcado y el CSS. Una cabecera común (`cabeceraPantalla` en JS, `Cabecera` en Preact, mismo HTML) sustituye a `CabeceraEscena`, que se borra. Una prueba de voz (`tests/vozcampo.test.js`) vigila los textos. Sin cambios en IndexedDB.

**Tech Stack:** Preact 10 + TypeScript, JS ES2017 en salida, Node (`tests/run.js`), Python/Playwright para e2e.

**Spec:** `docs/superpowers/specs/2026-12-13-estructura-nueva-design.md` (Principios 6–8; Metas «Granja», «Sistema visual», «Paisajes»; Decisiones «Deshacer», «Paisajes», «Temas»; Entrega G5). Maqueta de referencia del lenguaje: `estructura-nueva/project/Main.dc.html` (título 28 px peso 400, secciones 16 px/500 en verde con ícono, filas ≥ 64 px con gap 16, botones píldora, sin tarjetas).

## Global Constraints

- 100 % offline; texto ≥ 16 px; contraste ≥ 7:1 claro y oscuro; nada de `:has()`; salida ES2017.
- IndexedDB sin cambios (`src/db.js` `VERSION = 2`); nombres de campos y datos (`tipo: 'plan'`, `planTareas`, `labor` en comentarios) sin cambios; datos de usuario intactos.
- `src/gen/appollo-ui.js` al día (`npx vite build` antes de `python3 build.py`); SW `appollo-v24` (`src/sw.js` y `tests/e2e/todo.py` juntos); no subir `dist/icons` (`git checkout -- dist/icons`).
- Toques ≥ 48 px. Voz del campo ecuatoriano: sin «¡», sin «Bienvenido», frases cortas, «tarea(s)» en vez de «labor(es)» en todo texto visible.
- Deshacer (`AppolloUI.avisar`, `web/ui/Avisito.tsx`) en vez de «¿Estás seguro?» donde se pueda deshacer. Se quedan con confirmación: **Borrar lote** (no se puede deshacer) y **Restaurar respaldo** (reemplaza todos los datos; la hoja muestra qué trae el archivo).
- Paisajes (`Paisaje`) solo en bienvenida y estados vacíos; `CabeceraEscena` desaparece.
- Tokens únicos de `src/styles.css` (Roboto, sprite Material `tools/iconos.mjs`, `--primario` único verde de acento, `--alerta` solo para lo urgente, ámbar `--precaucion`/`--huevo` para retiros); ningún color literal nuevo fuera de los bloques de tokens.
- No se quita ninguna función. Las pruebas existentes siguen en verde; las que miran pantallas que cambian se actualizan en el mismo commit sin bajar lo que comprueban.
- e2e: `export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`; `visual.py` necesita `python3 build.py --kit`.
- Una tarea = un commit + revisión.

**Build y pruebas (abreviado «BUILD»):** `npm run tipos && npx vite build && python3 build.py --kit && git checkout -- dist/icons && node tests/run.js`.

## Review Focus

1. **Borrar un producto del inventario vinculado a un lote** (el alimento que se descuenta al anotar): Deshacer lo devuelve con el mismo `id`, cantidad y vínculo; anotar alimento después sigue descontando de él. → Task 1.
2. **Tema oscuro y 320 px en las pantallas reestilizadas** (Reportes con importes largos «$1.234,56», Inventario con nombres largos, Planificar con cifra grande): nada se desborda, nada < 16 px, 7:1. → Task 3 y Task 4.
3. **Lote cerrado como único lote**: Hoy muestra su estado vacío y además la fila de respaldo; Reportes y la ficha dicen «la última semana», no «esta semana». → Task 5.
4. **Teclado en el menú «Más opciones»**: flechas, Inicio/Fin y Escape funcionan y el foco vuelve al botón; Tab no queda atrapado. → Task 5.
5. **Granja sin nombre (primera vez)**: la bienvenida sigue saliendo en `#/hoy`, con paisaje, y crea la granja sin «Bienvenido». → Task 4.

---

### Task 1: Voz del campo y Deshacer en inventario

**Files:**
- Create: `tests/vozcampo.test.js`
- Modify (solo textos visibles): `src/alertas.js:150,156`, `src/calc.js:185`, `src/ui/ilustraciones.js:121` (alt «Gallina junto a su lista de tareas»), `src/vistas/planCiclo.js` (todos los «labor/labores» de avisos, hojas, catálogo y `aria-label`), `web/vistas/Lote.tsx:23,56,123`, `web/vistas/Fuentes.jsx:26`, `src/vistas/bienvenida.js:20`, `src/vistas/inventario.js`, `src/app.js` (`toast`), y las pruebas que leen esos textos: `tests/alertas.test.js`, `tests/hoy.test.js`, `tests/e2e/plan.py`, `todo.py`, `alertas.py`, `ficha.py`, `estructura.py`, `fuentes.py`

**Interfaces:**
- Produces: textos exactos — «Tarea hecha», «Tarea editada», «Tarea quitada», «Tarea reactivada», «Tarea agregada», «Editar tarea», «Otra tarea», «Origen de la tarea», «N tarea(s) encontrada(s)», «No hay tareas que coincidan con «X».», «Puedes agregar tareas propias.»; alertas `'Tarea · ' + lote + ': ' + titulo + ' (' + cuando + ')'` y `'N tareas atrasadas · ' + lote` (1 → «1 tarea atrasada · »); `calc` «Falta el título de la tarea»; ficha: tipo `plan` → «Tarea», «Tarea del plan», hoja Borrar lote «… y N tareas del plan»; bienvenida `h1` «Tu granja en Appollo»; inventario «Nuevo producto», «Editar producto», «Borrar producto», «Producto guardado», «Producto borrado», «Escribe el nombre del producto».
- Produces: `App.toast(msg, {deshacer})` delega en `AppolloUI.avisar(msg, deshacer)` (un solo componente de Deshacer); sin `deshacer`, `#toast` como hoy.
- Inventario: «Borrar producto» borra sin preguntar (se quitan `.inv-confirmar`, `inv-borrar-no`, `inv-borrar-si`; `inv-borrar` hace el borrado) y avisa «Producto borrado» con Deshacer que repone el objeto previo idéntico. «Entrada guardada» y «Cambios guardados» pasan por `AppolloUI.avisar`.

- [ ] **Step 1: Pruebas que fallan.** `tests/vozcampo.test.js`: lee `src/*.js`, `src/ui/*.js`, `src/vistas/*.js`, `web/**/*.{ts,tsx,jsx}` (sin `src/gen/`), quita comentarios (`/\*[\s\S]*?\*/` y `(^|[^:])\/\/.*$` por línea, para no tocar `https://`) y comprueba en lo que queda: ninguna «¡»; ningún `/Bienvenid[oa]/`; ningún `/\b[Ll]abor(es)?\b/` (deja pasar «laboratorio»); ningún `/¿(Estás|Está) segur/`; ningún `/\b[ÍíIi]tem\b/` dentro de comillas. Mensaje de fallo con archivo:línea. En `alertas.test.js`: `'2 tareas atrasadas · A'`, `'Tarea · A: Desparasitar (hoy)'`. En `alertas.py` (inventario): editar → «Borrar producto» → sin hoja de confirmación, avisito «Producto borrado» → Deshacer → `DB.obtener('inventario', id)` igual al previo (`deepEqual`) y un registro de alimento posterior descuenta de él (RF1).
- [ ] **Step 2:** `node tests/run.js` → FAIL en `vozcampo` y `alertas`.
- [ ] **Step 3:** Cambiar los textos y el borrado de inventario; actualizar las pruebas que buscan los textos viejos (`toast("Labor hecha")` → `"Tarea hecha"`, etc.).
- [ ] **Step 4:** BUILD; `python3 tests/e2e/plan.py`, `alertas.py`, `todo.py`, `ficha.py`, `estructura.py`, `fuentes.py` → OK.
- [ ] **Step 5:** Commit «Voz del campo: tarea, sin Bienvenido, Deshacer en inventario».

### Task 2: Cabecera común y paisajes fuera

**Files:**
- Modify: `src/ui/componentes.js` (`cabeceraPantalla`), `web/ui/base.jsx` (`Cabecera`), `src/ui/escenas.js` (borrar `CabeceraEscena`), `web/vistas/Lotes.jsx`, `Ajustes.jsx`, `Fuentes.jsx`, `Granja.tsx`, `src/vistas/inventario.js`, `reportes.js`, `web/globales.d.ts`, `src/styles.css` (nuevo bloque `.pantalla-cab`; fuera `.con-escena`, `.cab-escena*`, `.lote-item-esc`, `.lote-item-paisaje`), `tests/ilustraciones.test.js`, `tests/ui.test.js`, `tests/e2e/nuevas.py`, `estructura.py`, `lotes.py`
- Create: `tests/e2e/granja.py` (lo usan también Task 3 y 4)

**Interfaces:**
- Produces: `cabeceraPantalla({titulo, sub = '', volver = null}) -> string` → `<header class="pantalla-cab">[botón Volver]<h1>titulo</h1>[<p class="pantalla-sub">sub</p>]</header>` (título y sub escapados). `volver` es una ruta: botón `.pantalla-volver` de 48 px, `aria-label="Volver"`, ícono `atras`, `data-accion="volver" data-ruta=volver`; `ACCIONES.volver` hace `history.back()` si `App.puedeVolver()`, si no `App.reemplazar(ruta)`.
- Produces: `Cabecera({titulo, sub?, volver?})` en `web/ui/base.jsx`, mismo HTML.
- CSS `.pantalla-cab h1`: 28 px / 400 / alto de línea 36 px; `.pantalla-sub` 16 px `--secundario`.
- Uso: Lotes `Cabecera` «Lotes», sub «N activo(s)»; tarjeta de lote activo sin paisaje: fila con `Ilustracion(ilustracionDe('genetica', …), {tamano:'mini'})` como los cerrados. Ajustes «Ajustes» / «Tu granja, precios, tema y respaldo», Fuentes «Fuentes y referencias» / «De dónde sale cada dato», Inventario «Inventario» / «Alimento, vacunas y medicinas», Reportes «Reportes» / «<genética> · dd/mm al dd/mm»: todas con `volver: '#/granja'`. Granja: `Cabecera` «Granja» con sub = nombre de la granja si lo hay.
- `Paisaje` queda en `bienvenida.js` y en el vacío de `Hoy.tsx`.

- [ ] **Step 1: Pruebas que fallan.** `ilustraciones.test.js`: la lista que exigía `CabeceraEscena({` en Lotes/Ajustes/inventario/reportes pasa a exigir lo contrario para todo `src/vistas/*.js` y `web/vistas/*`; `Paisaje(` solo en `bienvenida.js` y `Hoy.tsx` (una vez, en el vacío); `typeof c.CabeceraEscena === 'undefined'`. `ui.test.js`: `cabeceraPantalla({titulo:'A <b>', sub:'x'})` contiene `<h1>A &lt;b&gt;</h1>` y `class="pantalla-sub"`; con `volver:'#/granja'` hay un botón con `data-ruta="#/granja"` y `aria-label="Volver"`. `granja.py` (360×760 y 320×700, claro y oscuro): en `#/lotes` (con lotes), `#/granja`, `#/inventario`, `#/reportes`, `#/fuentes`, `#/ajustes` → `#view .paisaje, #view .cab-escena` = 0; `#/hoy` sin lotes y la bienvenida → `.paisaje` = 1; en las subpáginas «Volver» lleva a `#/granja` (entrando por Granja: `history.back`; abriendo la URL directa: reemplaza). `nuevas.py`: la prueba del interruptor de animaciones mira el paisaje de `#/hoy` sin lotes en vez de `.lote-item-paisaje`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar; mover `fuentes_chicas` de `ficha.py` a `util.py` como `CHICAS_16` (cadena JS, igual que `CHICOS_48`) para usarla en `granja.py`.
- [ ] **Step 4:** BUILD; `python3 tests/e2e/granja.py`, `nuevas.py`, `estructura.py`, `lotes.py`, `ficha.py`, `accesibilidad.py` (añadir `#/fuentes` a sus rutas) → OK.
- [ ] **Step 5:** Commit «Cabecera común; paisajes solo en bienvenida y vacíos».

### Task 3: Granja, Inventario y Reportes con el lenguaje nuevo

**Files:**
- Modify: `web/vistas/Granja.tsx`, `src/vistas/inventario.js`, `src/vistas/reportes.js`, `src/styles.css` (bloques `inv-*`, `rep-*`, `granja-*`; fuera `.ini-rejilla`, `.ini-celda*`, `.bento-*` si ya no hay usuarios), `tests/e2e/reportes.py`, `nuevas.py`, `alertas.py`, `granja.py`

**Interfaces:**
- Inventario: grupos por categoría con título de sección (16 px/500, `--primario`, el ícono Material que ya trae `CATS`; la ilustración mini del título sale) y filas `.inv-fila` planas de 64 px (nombre 16/500; «N unidad» debajo en `--secundario`; chip ámbar «Queda poco» si `cantidad < minimo`; botón «Entrada» píldora de 48 px). Vacío: se conserva (ilustración `sin-inventario`, su texto y «Nuevo producto»).
- Reportes: `tarjetas(s)` → `filasReporte(s) -> string` que dibuja `<table class="rep-tabla rep-cifras">` con `<tr class="rep-fila" data-cifra="viabilidad|mortalidad|produccion|alimento|postura|conversion|costo|ingreso|margen|ventas|ventasMenosAlimento">`: `<th>` indicador, `<td class="rep-valor">` cifra con unidad (null → «—»), `<td class="rep-nota">` la ayuda de hoy (mismas cifras, unidades y textos de pie que `tarjetas`). La primera fila (postura % o peso en pie) va como protagonista `.rep-prota` arriba de la tabla (cifra 45 px), sin repetirse en la tabla.
- Granja: sin cambios de destinos; solo `Cabecera` (Task 2) y filas que ya cumplen.

- [ ] **Step 1: Pruebas que fallan.** `reportes.py`: el helper `tarjeta(t)` pasa a `fila(t) = pg.locator("#view .rep-fila, #view .rep-prota", has_text=t).first.inner_text()`; mismas aserciones de hoy (97,9 %, 2 aves, 255 y 8,5 cubetas, 89,8, conversión con coma, «—» sin precios, $18,25/$33,60/$15,35, 1.254 en ciclo, «usa Ciclo»); y `#view .tarjeta` = 0. `granja.py`: en `#/inventario` con un nombre de 60 caracteres y `#/reportes` con importes de 7 cifras, a 320 px: `scrollWidth <= clientWidth` en `#view`, `CHICAS_16` vacío, `CHICOS_48` vacío, en claro y oscuro (RF2); fila de inventario bajo mínimo muestra «Queda poco» y la fila mide ≥ 64 px.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar; `nuevas.py` sigue leyendo `.rep-cifras` (misma clase).
- [ ] **Step 4:** BUILD; `python3 tests/e2e/reportes.py`, `granja.py`, `alertas.py`, `nuevas.py`, `pdf_respaldo.py`, `visual.py` → OK.
- [ ] **Step 5:** Commit «Granja, Inventario y Reportes con el lenguaje nuevo».

### Task 4: Nuevo lote, Bienvenida y Planificar con los tokens nuevos

**Files:**
- Modify: `src/vistas/nuevoLote.js`, `bienvenida.js`, `planificar.js`, `planManejo.js`, `planProyeccion.js`, `src/ui/componentes.js` (solo CSS de `Tarjeta`; firma igual, la usa el kit), `src/styles.css` (`.tarjeta` plana; `.eyebrow` → `.paso-de`; fuera `.cab-il`, `.tarjeta-il`, `.bento-hero`), `tests/e2e/granja.py`, `planificar.py`, `nuevas.py`, `tests/nuevolote.test.js` (solo si lee clases)

**Interfaces:**
- `.tarjeta` (todas las que quedan: Planificar y kit): sin borde ni sombra, fondo `--fondo`, separadas por una línea `--linea`; `.tarjeta-titulo` como título de sección (16 px/500, `--primario`, ícono). `.tarjeta-verde`/`-ambar`/`-rojo` conservan tinte y palabra (el color nunca va solo).
- Encabezados de paso: `cab-il` (ilustración mini + h1) → `h1` solo, 28 px/400; «Paso N de M» con clase `.paso-de` (16 px, `--secundario`). Las ilustraciones que identifican algo se quedan (opciones de la bienvenida, categorías del plan de Nuevo lote, recomendaciones de `planManejo`).
- Planificar · Proyección: `.plan-heroe-num` es la única cifra grande (45 px, peso 400) y la primera; `.plan-kpis` en filas, no rejilla de tarjetas.
- Bienvenida paso 1: paisaje arriba (se queda), `h1` «Tu granja en Appollo» (Task 1), resto igual.
- Botones: `.btn` píldora (radio 24 px) en estas vistas, alto ≥ 48 px.

- [ ] **Step 1: Pruebas que fallan.** `granja.py` añade, a 320 y 360 px en claro y oscuro: `#/nuevo-lote` (los 4 pasos), `#/plan/genetica` → `/lote` → `/manejo` → `/proyeccion`, bienvenida (granja sin nombre) pasos 1 y 2: `CHICAS_16` y `CHICOS_48` vacíos, sin desborde horizontal, `#view .cab-il, #view .eyebrow` = 0, `h1` con `font-size` 28 px; bienvenida: un `.paisaje`, ningún texto con «Bienvenid», crear la granja guarda `{nombre, tipo}` y lleva a `#/nuevo-lote` (RF5); en Proyección hay exactamente un elemento con `font-size ≥ 40px`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar (marcado + CSS; sin tocar cálculos).
- [ ] **Step 4:** BUILD; `python3 tests/e2e/granja.py`, `planificar.py`, `planificar_golden.py`, `nuevas.py`, `registro.py`, `visual.py`, `accesibilidad.py` → OK; `tests/paleta.test.js` sigue en verde (sin tokens nuevos sin par).
- [ ] **Step 5:** Commit «Nuevo lote, Bienvenida y Planificar con los tokens nuevos».

### Task 5: Pendientes de la ficha y de Hoy

**Files:**
- Modify: `src/ficha.js`, `web/tipos.ts`, `web/globales.d.ts`, `web/vistas/Lote.tsx`, `web/vistas/Hoy.tsx`, `src/styles.css` (`.lt-tab`), `tests/ficha.test.js`, `tests/hoy.test.js`, `tests/e2e/ficha.py`, `estructura.py`

**Interfaces:**
- `cifraProtagonista` añade `etiquetaCerrado: string` a `Cifra` (postura «Postura de la última semana»; carne y traspatio igual que `etiqueta`). `Lote.tsx` usa `activo ? c.etiqueta : c.etiquetaCerrado` y deja de comparar el literal.
- `semanasCiclo(lote) -> number | null` en `src/ficha.js`: carne `round(g.carne.ciclo / 7)`; postura y traspatio `g.postura.fin` si existe; sin genética o sin dato, `null`. Subtítulo de la ficha: «sem. 41 de 80» con dato, «sem. 41» sin él.
- Pestañas: etiqueta «Línea de tiempo» se conserva; `.lt-tab` `flex: 1 1 auto; white-space: nowrap; padding: 0 8px` para que quepa en una línea a 320 px.
- Menú «Más opciones» (`role="menu"`): ↓/↑ mueven el foco entre `menuitem` (circular), Inicio/Fin al primero/último, Escape cierra y devuelve el foco al botón, Tab cierra sin atrapar el foco.
- Hoy sin lotes activos: debajo del estado vacío, la fila de respaldo si `alertaRespaldo(datos, hoy)` trae algo (misma fila `suave` que en la lista).

- [ ] **Step 1: Pruebas que fallan.** `ficha.test.js`: Hy-Line `semanasCiclo === 80`; Cobb con `carne.ciclo 42` → 6; genética desconocida → `null`; `cifraProtagonista` postura → `etiquetaCerrado 'Postura de la última semana'`. `hoy.test.js`: con una alerta roja (vacuna vencida) y una ámbar (inventario) en Mañana, la roja es protagonista y en la lista ninguna ámbar va antes que una roja; inventario bajo mínimo → fila con título `'Maíz: quedan 3 sacos (mínimo 5)'` y `accion.ruta '#/inventario'`. `ficha.py`: a 320 y 360 px cada `.lt-tab` mide < 60 px de alto (una línea) y ≥ 16 px de letra; subtítulo contiene «de 80»; lote cerrado → etiqueta «Postura de la última semana»; menú: ↓ ↓ ↓ vuelve al primero, Fin va a «Borrar lote», Escape devuelve el foco a «Más opciones» (RF4). `estructura.py`: solo un lote cerrado y registros de hace 8 días sin respaldo → Hoy vacío muestra «Aún no guardas un respaldo» con enlace a `#/ajustes` (RF3).
- [ ] **Step 2:** FAIL. **Step 3:** Implementar.
- [ ] **Step 4:** BUILD; `python3 tests/e2e/ficha.py`, `estructura.py`, `lotes.py`, `accesibilidad.py` → OK.
- [ ] **Step 5:** Commit «Ficha y Hoy: semanas del ciclo, pestañas en una línea, menú con flechas, respaldo sin lotes activos».

### Task 6: Flake de animaciones, CSS muerto y cierre

**Files:**
- Modify: `tests/e2e/animaciones.py`, `src/styles.css`, `src/sw.js` + `tests/e2e/todo.py` (`appollo-v24`)

**Interfaces:**
- Sin firmas nuevas.
- Flake «Planificar paso anterior: desde la izquierda» (superpowers:systematic-debugging, sin saltar ni desactivar la prueba). Hipótesis a confirmar primero: tras el clic en `plan-genetica`, la espera de la línea 41 (`hash === '#/plan/lote' && .vista-raiz .pantalla`) se cumple con la vista **vieja** (`#/plan/genetica` sigue en el DOM); `ir("#/plan/genetica")` marca esa vieja, el render de `/plan/lote` se aborta por `turno` y el de `/plan/genetica` sale con `nivel === nivelPrevio` → `pantalla-funde`. Reproducir de forma determinista retrasando `DB.listar` 300 ms antes del clic. Si se confirma: marcar la vista antes del clic (mismo patrón `data-vieja` que `ir()`) y esperar `.vista-raiz:not([data-vieja])`; la comprobación de la línea 42 también mira la vista nueva. Si la causa es otra, se corrige donde esté y se explica en el commit.
- CSS muerto: para cada clase de `src/styles.css` buscar su uso en `src web build.py src/ui/kit.js` (sin `src/gen/`); quitar las que no tienen ninguno, salvo las que se arman por partes (`chip-*`, `tarjeta-*`, `esc-*` de la bienvenida y Hoy vacía, `pz-*`, `pantalla-entra|vuelve|funde`, `lt-dif-*`). Actualizar el comentario de cabecera («Bento Grid Técnico» → sistema actual).

- [ ] **Step 1: Prueba que falla:** `animaciones.py` con el retraso de 300 ms → FAIL en «paso anterior» (confirma la hipótesis); `todo.py` con `appollo-v24` → FAIL.
- [ ] **Step 2:** Corregir la espera; subir `CACHE` a `appollo-v24`; borrar el CSS muerto.
- [ ] **Step 3:** `python3 tests/e2e/animaciones.py` 10 veces seguidas → 10 OK (con y sin el retraso).
- [ ] **Step 4:** BUILD; todos los `tests/e2e/*.py` salvo `capturas.py`; `python3 tools/simular_usuarios.py /tmp/sim.json` → traspatio sigue en 3,0 toques; `grep -rn "CabeceraEscena\|cab-escena\|con-escena\|ini-rejilla\|bento" src web tests` → nada (salvo `src/gen` regenerado sin ellas).
- [ ] **Step 5:** Commit «Animaciones: espera de la vista nueva; CSS muerto fuera; SW v24». **Abrir PR G5** contra `estructura-g4-lote`.
