# Estructura nueva · Entregas G1 (base) y G2 (Hoy) · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Barra de 3 destinos (Hoy, Lotes, Granja), sistema visual sobrio (Roboto, Material Symbols, tokens nuevos), TypeScript en el build, aviso con Deshacer, y la pantalla Hoy (tareas por momento del día con una protagonista) que sustituye a Inicio y Alertas.

**Architecture:** Se construye sobre la rama `preact-etapa3-mas-lotes` (PR #16). La lógica pura nueva vive como script global en `src/` (igual que `alertas.js`) para probarla con `tests/cargar.js`; las pantallas nuevas son Preact en TypeScript (`web/**/*.tsx`) montadas con `registrarVista`. Los datos de IndexedDB no cambian; solo se lee el campo opcional nuevo `momento` de `planTareas`.

**Tech Stack:** Preact 10, Vite 8, TypeScript 5 (`tsc --noEmit`, sin emitir), JS ES2017 en la salida, Python 3 (build y Playwright 1.63), Node 22.

**Spec:** `docs/superpowers/specs/2026-12-13-estructura-nueva-design.md`

Las entregas G3 a G7 tienen cada una su propio plan, que se escribe al terminar la anterior.

## Global Constraints

- 100 % offline: `tests/e2e/preact.py` «la app no pide nada a internet» sigue en verde; fuentes e íconos dentro del build.
- Ningún texto < 16 px (`tests/e2e/visual.py`); todo par texto/superficie ≥ 7:1 en claro y oscuro (`tests/paleta.test.js`).
- Nada de `:has()` en CSS visible.
- Salida ES2017 (`vite.config.js` target `es2017`).
- Almacenes IndexedDB y versión de la base sin cambios (`src/db.js` `VERSION = 2`).
- `src/gen/appollo-ui.js` se sube al repo al día (`npx vite build` antes de commit).
- Caché del SW: subir `src/sw.js` y `tests/e2e/todo.py` juntos en cada entrega (G1 → `appollo-v20`, G2 → `appollo-v21`).
- No subir `dist/icons/*.png` (`git checkout -- dist/icons`).
- Voz: frases cortas, sin «¡», sin «Bienvenido», tú, vocabulario del campo («galpón», «recoger huevos», «muertes»).
- Toques de 48 px mínimo; teclas de Registrar 64 px.

## Review Focus

1. **Granja con cero lotes**: Hoy muestra un estado vacío útil («Agrega tu primer lote» con botón a `#/nuevo-lote`) y paisaje, nunca una lista vacía. → prueba en Task 6.
2. **Hora fuera de los momentos (noche, 19:00–5:59)**: Hoy muestra el momento «Mañana» del día siguiente como próximo y no marca nada como atrasado por la hora. → prueba en Task 5.
3. **Deshacer después de navegar**: si se cambia de pantalla antes de 5 s, la acción queda hecha y el aviso desaparece sin error. → prueba en Task 3.
4. **Enlaces viejos guardados** (`#/inicio`, `#/alertas`, `#/mas`, `#/lote/X/plan`): abren la pantalla equivalente nueva. → prueba en Task 4.
5. **Lote cerrado con tareas pendientes**: no aparece en Hoy. → prueba en Task 5.

---

### Task 1: TypeScript en el build

**Files:**
- Create: `tsconfig.json`, `web/globales.d.ts`, `web/tipos.ts`
- Modify: `package.json` (devDependency `typescript@^5.3`, script `"tipos": "tsc --noEmit"`), `.github/workflows/android.yml` (paso `npm run tipos` después de `npm ci`), `vite.config.js` (entrada `web/main.tsx`)
- Rename: `web/main.jsx` → `web/main.tsx` (tipar solo lo necesario para que pase `tsc`)

**Interfaces:**
- Produces: tipos `Lote`, `Registro`, `PlanTarea` (con `momento?: Momento`), `Alerta`, `Momento = 'manana' | 'mediodia' | 'tarde'`, `TareaHoy` (ver Task 5) en `web/tipos.ts`. `web/globales.d.ts` declara los globales de `src/` que usa la web (`DB`, `Plan`, `App`, `generarAlertas`, `hoyLocal`, `estadoTarea`, `tareasDeHoy`, `VISTAS`, `ACCIONES`, `Ilustracion`, `Paisaje`).
- `tsconfig.json`: `strict: true`, `noEmit: true`, `jsx: "react-jsx"`, `jsxImportSource: "preact"`, `allowJs: true`, `checkJs: false`, `include: ["web"]`.

- [ ] **Step 1:** `npm i -D typescript@^5.3` y crear `tsconfig.json`.
- [ ] **Step 2:** `npm run tipos` → falla en `web/main.tsx` (aún `.jsx`) o tipos faltantes; ese es el rojo.
- [ ] **Step 3:** Renombrar `main.jsx` a `.tsx`, crear `globales.d.ts` y `tipos.ts`, ajustar `vite.config.js`.
- [ ] **Step 4:** `npm run tipos && npx vite build && python3 build.py && node tests/run.js && python3 tests/e2e/preact.py` → todo OK.
- [ ] **Step 5:** Commit «TypeScript para las pantallas nuevas».

### Task 2: Sistema visual (Roboto, Material Symbols, tokens)

**Files:**
- Create: `tools/iconos.mjs` (genera el sprite), `src/fonts/roboto-latin-400-normal.woff2`, `src/fonts/roboto-latin-500-normal.woff2` (de `@fontsource/roboto`), `tests/iconos.test.js`
- Modify: `build.py` (`FUENTES`: solo Roboto 400 y 500), `src/body.html` (sprite entre `<!-- iconos:inicio -->` y `<!-- iconos:fin -->`), `src/styles.css` (valores de tokens), `package.json` (devDependencies `@material-symbols/svg-400`, `@fontsource/roboto`)
- Test: `tests/iconos.test.js`, `tests/paleta.test.js` (sin cambios: debe seguir pasando)

**Interfaces:**
- Produces: los mismos ids `#i-*` de hoy (mismos nombres, glifo nuevo) más `i-hoy` (event_available), `i-granja` (home_work), `i-deshacer` (undo), `i-cerrar` (close), `i-borrar` (backspace), `i-check` (check), `i-manana` (wb_twilight), `i-sol` (wb_sunny), `i-tarde` (routine). `i-gallina` se conserva propio. Mapa id → símbolo en `tools/iconos.mjs` (`ICONOS`), elegido por el implementador para cada id existente.
- Tokens (claro): `--fondo #F6FBF3`, `--superficie #FFFFFF`, `--superficie-2 #EAEFE7`, `--linea #BFC9BE`, `--texto #171D18`, `--secundario #3F4940`, `--primario #1B5233`, `--primario-suave #D1E8D3`, `--alerta #8C1D18`, `--precaucion #5C4300`, `--ok #1B5233`; `--f-texto` y `--f-titulo`: `"Roboto", system-ui, sans-serif`. Oscuro: el implementador elige valores que pasen 7:1 en el mismo test. Radios: `--r-s 8px`, `--r 12px`, `--r-l 16px`.

- [ ] **Step 1: Prueba que falla** `tests/iconos.test.js`: lee `src/body.html`; afirma que existe cada id de la lista de arriba y los 31 actuales; que todo `<symbol>` salvo `i-gallina` tiene `viewBox="0 -960 960 960"`; que no hay `<symbol>` duplicados.
- [ ] **Step 2:** `node tests/run.js` → FAIL en `iconos.test.js`.
- [ ] **Step 3:** `tools/iconos.mjs` lee `node_modules/@material-symbols/svg-400/outlined/<nombre>.svg` y reescribe el bloque del sprite; correrlo; cambiar fuentes y tokens.
- [ ] **Step 4:** `node tests/run.js` (incluye paleta) y `python3 build.py && python3 tests/e2e/visual.py` → OK.
- [ ] **Step 5:** Commit «Roboto, Material Symbols y tokens sobrios».

### Task 3: Aviso con Deshacer

**Files:**
- Create: `web/ui/Avisito.tsx`, `tests/e2e/estructura.py` (archivo de pruebas e2e de esta entrega; Tasks 3, 4 y 6 le agregan secciones)
- Modify: `web/main.tsx` (exporta `avisar`)

**Interfaces:**
- Produces: `avisar(texto: string, deshacer?: () => Promise<void> | void): void` — un único `<div role="status" class="avisito">` fijo encima de la barra, 5 s, botón «Deshacer» de 48 px si hay función; un aviso nuevo reemplaza al anterior (el anterior queda hecho); al cambiar de ruta se cierra sin llamar a deshacer. Exportado como `AppolloUI.avisar` para las vistas en JS puro.

- [ ] **Step 1: Prueba que falla** en `estructura.py`: `AppolloUI.avisar('Alimento marcado', fn)` muestra el texto y un botón «Deshacer»; tocarlo llama a `fn` una vez y cierra; con otro aviso sin función no hay botón; tras `location.hash='#/lotes'` el aviso ya no está y `fn` no se llamó (Review Focus 3); a los 5,2 s desaparece solo.
- [ ] **Step 2:** `npx vite build && python3 build.py && python3 tests/e2e/estructura.py` → FAIL.
- [ ] **Step 3:** Implementar `Avisito.tsx` y `avisar` (contenedor propio montado una vez en `document.body`).
- [ ] **Step 4:** Misma orden → OK.
- [ ] **Step 5:** Commit «Aviso con Deshacer».

### Task 4: Barra de 3 destinos y rutas

**Files:**
- Modify: `src/body.html` (nav: Hoy `#/hoy` data-nav=hoy, Lotes, Granja `#/granja` data-nav=granja; sin botón Registrar ni insignia), `src/app.js` (`ALIAS`, `NAV`, `CONOCIDAS`, `PESTANAS`, redirecciones), `web/vistas/Mas.jsx` → `web/vistas/Granja.tsx` (registra `granja`; mismos destinos, sin `CabeceraEscena`, como lista de filas con ícono y una línea de ayuda), `src/styles.css` (nav 80 px, píldora activa 64×32 con `--primario-suave`)
- Modify tests: `tests/e2e/estructura.py`; actualizar las pruebas e2e que buscan `[data-nav=inicio]`, `[data-nav=alertas]`, `[data-nav=mas]` o `.nav-registrar`

**Interfaces:**
- Consumes: `registrarVista(nombre, Componente)` de `web/ui/base.jsx`.
- Produces: rutas `#/hoy` (vista `hoy`), `#/granja` (vista `granja`). Alias: `inicio→hoy`, `mas→granja`, `alertas→hoy`. `#/lote/:id/plan` reescribe a `#/lote/:id/tiempo` con `history.replaceState` (la vista de detalle sigue aceptando `plan` hasta G4). `NAV`: `hoy, bienvenida → hoy`; `lotes, nuevoLote, detalleLote → lotes`; `granja, inventario, reportes, ajustes, planificar, fuentes → granja`. `ACCIONES.registrar` sigue existiendo (la usará el botón flotante de Hoy).

- [ ] **Step 1: Prueba que falla** en `estructura.py`: la barra tiene exactamente 3 enlaces con textos «Hoy», «Lotes», «Granja»; `#/inicio`, `#/alertas` y `#/mas` terminan con `aria-current="page"` en Hoy, Hoy y Granja; `#/lote/<id>/plan` cambia el hash a `/tiempo` (Review Focus 4); Granja lista Inventario, Reportes, Planificar, Fuentes y Ajustes.
- [ ] **Step 2:** Correr → FAIL.
- [ ] **Step 3:** Implementar. Mientras `hoy` no exista (Task 6), `VISTAS.hoy = VISTAS.inicio`.
- [ ] **Step 4:** `python3 tests/e2e/estructura.py` y `python3 tests/e2e/todo.py` (actualizado) → OK.
- [ ] **Step 5:** Subir SW a `appollo-v20`, commit «Tres destinos: Hoy, Lotes y Granja». **Abrir PR G1** contra `preact-etapa3-mas-lotes`.

### Task 5: Lógica de las tareas de hoy

**Files:**
- Create: `src/hoy.js`, `tests/hoy.test.js`
- Modify: `build.py` (`SCRIPTS`: `hoy.js` después de `alertas.js`), `tests/cargar.js` (lista de archivos)

**Interfaces:**
- Consumes: `generarAlertas`, `rutinaDeHoy`, `estadoTarea`, `proximaFecha`, `esRutina`, `hoyLocal` (globales existentes).
- Produces:
  - `momentoDeHora(ahora: Date) -> 'manana'|'mediodia'|'tarde'|'noche'` (5:00–10:59, 11:00–13:59, 14:00–18:59, resto).
  - `momentoDeTarea(t) -> 'manana'|'mediodia'|'tarde'`: `t.momento` si es válido; si no, por categoría: `alimento, agua, llegada, ambiente → manana`; `registros, mortalidad → tarde`; resto `manana`.
  - `tareasDeHoy(datos, ahora) -> { protagonista: TareaHoy|null, momentos: [{id, titulo, desde, hasta, tareas: TareaHoy[]}], todoHecho: boolean }`, con `TareaHoy = {id, tipo:'alerta'|'rutina'|'plan'|'registro', loteId, titulo, detalle, hecha, gravedad:'rojo'|'ambar'|'info'|null, accion:{etiqueta, ruta}|null, tareaId?, registro?:'huevos'|'muertes'|'alimento'|'peso'}`. Momentos fijos: `Mañana 6:00 a 11:00`, `Mediodía 11:00 a 14:00`, `Tarde 14:00 a 18:00` (los vacíos se omiten).
  - Protagonista: la primera alerta con gravedad `rojo` o tipo `retiro`; si no hay, la primera tarea no hecha del momento actual (de noche: del momento Mañana); si no hay, `null` y `todoHecho` según queden pendientes.
  - Registros del día por lote activo: postura → «Recoger huevos» (mañana y tarde, `registro:'huevos'`); todos → «Anotar muertes» y «Anotar alimento» (tarde); carne → «Pesar aves» solo el día que su tarea de peso está `hoy`. Se marcan hechas si ya existe el registro de ese tipo hoy (para huevos de tarde: dos o más registros o uno con hora ≥ 14:00).
  - Las alertas `info` no entran a Hoy; las de tipo `plan` atrasadas siguen agrupadas por lote como hoy.

- [ ] **Step 1: Pruebas que fallan** `tests/hoy.test.js` con datos armados a mano (un lote Hy-Line activo, uno cerrado, una vacuna para hoy, una rutina diaria de alimento):
  - `momentoDeHora(new Date('2026-12-13T07:00:00-05:00')) === 'manana'`, `'12:30' → 'mediodia'`, `'15:00' → 'tarde'`, `'20:00' → 'noche'`, `'04:00' → 'noche'`.
  - `momentoDeTarea({categoria:'registros'}) === 'tarde'`, `({categoria:'registros', momento:'manana'}) === 'manana'`, `({momento:'raro', categoria:'agua'}) === 'manana'`.
  - Con vacuna vencida, `protagonista.tipo === 'alerta'` y `gravedad === 'rojo'`.
  - Sin alertas rojas a las 07:00, protagonista es la primera tarea no hecha de Mañana.
  - A las 20:00 sin rojas, protagonista sale del momento Mañana y ninguna tarea cambia a `gravedad:'rojo'` por la hora (Review Focus 2).
  - Ninguna tarea tiene el `loteId` del lote cerrado (Review Focus 5).
  - Con registro de huevos de hoy a las 08:00, «Recoger huevos» de Mañana `hecha === true` y la de Tarde `false`.
  - Sin lotes: `momentos.length === 0`, `protagonista === null`, `todoHecho === false`.
- [ ] **Step 2:** `node tests/run.js` → FAIL en `hoy.test.js`.
- [ ] **Step 3:** Implementar en `src/hoy.js` (puro, sin DOM).
- [ ] **Step 4:** `node tests/run.js` → 22/22 OK.
- [ ] **Step 5:** Commit «Tareas de hoy por momento del día».

### Task 6: Pantalla Hoy

**Files:**
- Create: `web/vistas/Hoy.tsx`, `web/vistas/hoy.css` importado desde `Hoy.tsx` (o reglas en `src/styles.css` bajo `/* Hoy */`, como prefiera el patrón vigente)
- Modify: `web/main.tsx` (import), `src/app.js` (`VISTAS.hoy` real; Inicio y Alertas quedan como alias), `tests/ilustraciones.test.js` (rutas de vistas que leen paisajes), pruebas e2e que esperan el Inicio viejo (`tests/e2e/todo.py`, `nuevas.py`, `alertas.py`, `registro.py`, `visual.py`, `tools/simular_usuarios.py`: actualizar selectores al nuevo Hoy, sin bajar lo que comprueban)
- Test: `tests/e2e/estructura.py`

**Interfaces:**
- Consumes: `tareasDeHoy`, `Plan.marcarHecha(tareaId, fecha)` (devuelve función de deshacer), `avisar`, `ACCIONES.registrar(el)` con `data-lote`/`data-tipo`, `Paisaje`.
- Produces: vista `hoy`. Estructura DOM: `header` con fecha larga y nombre de granja + `h1` «Hoy»; `section.hoy-protagonista` (fondo `--t-coral` si rojo, `--primario-suave` si no) con un botón principal («Ya la puse», «Anotar», «Ver qué hacer» según tipo) y uno de texto; un `h2` por momento con ícono `i-manana`/`i-sol`/`i-tarde` y horas; cada tarea es `<label>` con `<input type="checkbox">` real (estilo con `input:checked + .hoy-caja`) y, si `registro`, botón «Anotar» que abre Registrar con ese lote y tipo; botón flotante «Anotar» (abre Registrar sin preselección). Marcar casilla → `Plan.marcarHecha` → `avisar('<título> hecha', deshacer)`. Sin lotes: `Paisaje` + «Todavía no tienes lotes» + botón «Agregar lote» (`#/nuevo-lote`) (Review Focus 1). `todoHecho`: «Listo por hoy» y la próxima tarea de mañana.

- [ ] **Step 1: Prueba que falla** en `estructura.py` (granja sembrada con `DB` vía `page.evaluate("() => {...}")`, hora fija 07:00 -05:00): `#/hoy` muestra `h1` «Hoy»; hay exactamente una `.hoy-protagonista`; existe el `h2` «Mañana»; marcar «Dar alimento» muestra «Deshacer» y, al tocarlo, la casilla vuelve a desmarcada y `planTareas` no tiene la hecha de hoy; sin lotes aparece «Agregar lote»; ningún elemento visible con `font-size` < 16 px; sin peticiones externas.
- [ ] **Step 2:** Correr → FAIL.
- [ ] **Step 3:** Implementar `Hoy.tsx` y estilos.
- [ ] **Step 4:** `npm run tipos && npx vite build && python3 build.py && node tests/run.js && for t in estructura todo nuevas alertas registro visual accesibilidad preact; do python3 tests/e2e/$t.py || break; done` → todo OK.
- [ ] **Step 5:** Commit «Hoy: tareas por momento del día».

### Task 7: Simulación y cierre de G2

**Files:**
- Modify: `tools/simular_usuarios.py` (selectores nuevos; misma semilla y mismas métricas), `src/sw.js` y `tests/e2e/todo.py` (`appollo-v21`)
- Create: `docs/estructura-nueva/simulacion-g2.md` (antes/después: toques para anotar huevos, avisos el primer día, errores, alto de pantalla)

- [ ] **Step 1:** En la rama base (`preact-etapa3-mas-lotes`) correr `python3 tools/simular_usuarios.py /tmp/sim-antes.json`; en G2 `python3 tools/simular_usuarios.py /tmp/sim-despues.json`.
- [ ] **Step 2:** Comparar: «toques para anotar huevos» de traspatio no sube (anti-meta); errores = 0. Si sube, arreglar antes de seguir.
- [ ] **Step 3:** Escribir el informe y commit «Simulación antes y después de Hoy». **Abrir PR G2** contra la rama de G1.
