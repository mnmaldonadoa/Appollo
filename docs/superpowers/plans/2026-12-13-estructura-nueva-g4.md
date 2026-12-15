# Estructura nueva · Entrega G4 (Ficha del lote) · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** El lote pasa a ser una ficha con pestañas Resumen / Línea de tiempo / Registros: una cifra protagonista con la curva de la genética y la tabla «Tu lote / Estándar», el plan del ciclo como línea por semanas con «Hoy» marcado, y el historial con Corregir → Borrar + Deshacer. Se retiran la pantalla vieja de Alertas y la de Inicio.

**Architecture:** Los cálculos de la ficha van a un módulo puro `src/ficha.js` (global, probado con `tests/cargar.js`); las escrituras que hoy viven dentro de `src/vistas/detalleLote.js` pasan a módulos de datos (`src/vacunas.js`, `src/loteDatos.js`, `RegistroDia.borrar`). La ficha es una pantalla Preact `web/vistas/Lote.tsx` registrada como `detalleLote` (sustituye a `detalleLote.js`); la pestaña Línea de tiempo es `web/vistas/LineaTiempo.tsx` y reusa las hojas y acciones `pc-*` de `src/vistas/planCiclo.js` (que deja de dibujar la pestaña). Sin cambios en IndexedDB.

**Tech Stack:** Preact 10 + TypeScript, JS ES2017 en salida, Python/Playwright para e2e.

**Spec:** `docs/superpowers/specs/2026-12-13-estructura-nueva-design.md` (Metas «Lote», Decisiones «Rutas», «Deshacer», «Paisajes»; Entrega G4). Maquetas: `estructura-nueva/project/Lote-Resumen.dc.html`, `Lote-Linea.dc.html`.

## Global Constraints

- 100 % offline; texto ≥ 16 px; contraste ≥ 7:1 claro y oscuro; nada de `:has()`; salida ES2017.
- IndexedDB sin cambios (`src/db.js` `VERSION = 2`); forma de registro `{id, loteId, fecha, tipo, datos, creado, editado?}` intacta; datos de usuario intactos.
- `src/gen/appollo-ui.js` al día (`npx vite build` antes de `python3 build.py`); SW `appollo-v23` (`src/sw.js` y `tests/e2e/todo.py` juntos); no subir `dist/icons` (`git checkout -- dist/icons`).
- Toques ≥ 48 px. Voz del campo ecuatoriano, sin «¡» ni «Bienvenido».
- Deshacer (`AppolloUI.avisar`, `web/ui/Avisito.tsx`) en vez de «¿Estás seguro?». Única excepción: **Borrar lote** conserva su confirmación (hoy la tiene y no se puede deshacer).
- No se quita ninguna función del detalle actual: todo lo de la lista de abajo sigue a un toque o dos desde la ficha.
- Paisajes solo en bienvenida y estados vacíos: la ficha no usa `Paisaje` ni `CabeceraEscena`.
- Roboto + sprite Material Symbols (`tools/iconos.mjs`); íconos nuevos se agregan ahí.
- Las pruebas existentes siguen en verde; las que miran pantallas que cambian se actualizan en el mismo PR.
- e2e: `export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`; `visual.py` necesita `python3 build.py --kit`.

**Funciones del detalle actual y su sitio nuevo:** aves vivas, edad, semana del ciclo, genética, galpón, fecha de llegada, chip de estado sanitario → cabecera y Resumen; mortalidad % → tabla del Resumen; gráfica real vs estándar + Fuente de la curva → Resumen; `l.resumen` (nota del lote) → Resumen; próxima vacuna, siguientes, aplicadas, «Marcar aplicada», Fuente del calendario → Línea de tiempo; historial con Corregir → Borrar + Deshacer y «Ver más» → Registros; Cerrar / Reabrir / Borrar lote y «Abrir en Planificador» (`planV1`) → menú «Más opciones» de la cabecera.

## Review Focus

1. **Lote sin datos** (sin registros, genética desconocida, `fechaLlegada` inválida): la ficha muestra «—» y un texto útil, nunca «NaN» ni una gráfica rota. → Task 1 y Task 3.
2. **Lote cerrado**: sin «Anotar» ni «Agregar tarea», línea de solo lectura, menú con «Reabrir lote», Registros sigue permitiendo Borrar (salvo labores del plan, como hoy). → Task 3 y Task 4.
3. **Deshacer tras borrar un registro de alimento, una vacuna o una labor**: vuelve el registro, el inventario descontado y el estado de la vacuna o labor. → Task 2.
4. **Botón atrás de Android después de cambiar de pestaña**: las pestañas no suman historial; un atrás sale de la ficha y `history.state.ap` se conserva. → Task 3.
5. **Doble toque en Borrar / Marcar aplicada / Cerrar lote**: una sola operación. → Task 3 y Task 4.

---

### Task 1: Cálculos de la ficha (módulo puro)

**Files:**
- Create: `src/ficha.js`, `tests/ficha.test.js`
- Modify: `build.py` (`SCRIPTS`: `ficha.js` después de `pasosRegistro.js`), `tests/cargar.js` (misma posición), `web/globales.d.ts`, `web/tipos.ts` (tipos de abajo)

**Interfaces:**
- Produces (globales):
  - `modoFicha(lote) -> 'postura'|'carne'|'traspatio'|null` — carne si la genética es de carne; traspatio si no es carne y `avesInicio < 50` (misma regla que `pasosRegistro`); null sin genética.
  - `cifraProtagonista(lote, registros, fecha, altitud) -> Cifra` con `Cifra = {modo, etiqueta, valor:number|null, unidad:'%'|'g'|'huevos', esperado:number|null, diferencia:number|null}`. Etiquetas exactas: postura «Postura de esta semana» (media de `pctPostura` de los últimos 7 días con dato; esperado: media de `estandarDia(...).hdPct` de esos días); carne «Peso medio» (último registro `peso`; esperado `estandarDia(lote, fechaDelPeso).pesoG`); traspatio «Huevos por día» (media de `cantidad` de los últimos 7 días con dato; esperado: media de `estandarDia(...).huevos`). `diferencia = valor − esperado` (null si falta uno).
  - `serieSemanal(lote, registros, hasta, altitud) -> {real:(number|null)[], estandar:(number|null)[], etiquetas:string[]}` — una entrada por semana de edad, de la semana de llegada a la de `hasta`, como máximo las 20 últimas; etiquetas `'sem. N'`. Real: media semanal (postura/traspatio) o último peso de la semana (carne); estándar: `estandarDia` al último día de la semana. Valores con 1 decimal.
  - `tablaLote(lote, registros, hasta, altitud) -> FilaTabla[]` con `FilaTabla = {id, indicador, tuLote:number|null, estandar:number|null, unidad:'%'|'g'|''}`. Filas en orden: `mortalidad` «Mortalidad acumulada» (`mortalidadPct` vs suma de `estandarDia(...).mortEsperada` de cada día desde la llegada); `alimento` «Alimento por ave» (g/ave/día de los últimos 7 días con registro de alimento vs `alimentoKg·1000/aves` del estándar en esos días); tercera fila: postura y traspatio `peso` «Peso medio» (estándar null: la guía de postura no trae peso corporal en `estandarDia`), carne `conversion` «Conversión» (`conversion()`, estándar null).
  - `lineaTiempo(lote, tareas, vacunas, hoy) -> {hechas:ItemLinea[], filas:ItemLinea[], rutina:ItemLinea[], quitadas:ItemLinea[]}` con `ItemLinea = {tipo:'tarea'|'vacuna'|'fase', id, titulo, fecha:string|null, semana:number|null, estado:'atrasada'|'hoy'|'proxima'|'hecha'|'omitida'|'quitada', dato}`. Reparte como `PlanCiclo.secciones` hoy (mismo `estadoTarea`/`proximaFecha`, mismas vacunas), pero `filas` va en una sola lista ascendente por fecha (atrasadas primero); `rutina` = tareas `cadaDias === 1` no atrasadas; `hechas` descendente. Añade ítems `fase` («Cambiar a alimento de <fase>») en cada día futuro en que `fase(g, modo, d)` cambia, hasta el fin del ciclo. `semana = floor(edadDias(lote, fecha)/7) + 1`.

- [ ] **Step 1: Pruebas que fallan** (`tests/ficha.test.js`, Hy-Line Brown 100 aves llegada `2026-01-01` edad 0, Cobb 500 1.000 aves, criolla 12 aves): mortalidad 2 muertes de 100 → fila `mortalidad.tuLote === 2` y `estandar > 0`; postura con 90 huevos/día 7 días y 0 muertes → `cifraProtagonista` `valor 90`, `unidad '%'`, `diferencia === 90 − esperado`; carne con peso 1.900 g → `etiqueta 'Peso medio'`, `valor 1900`; criolla → `modo 'traspatio'`, `etiqueta 'Huevos por día'`; sin registros → `valor null`, `diferencia null` y ninguna cifra de `tablaLote` ni de `serieSemanal` es `NaN`; genética desconocida → `modoFicha null` y `tablaLote` todo null; `serieSemanal` en la semana 30 → 20 etiquetas, la última `'sem. 30'`; `lineaTiempo`: una tarea atrasada, una de hoy, una próxima y una hecha → `filas` en ese orden, `hechas` con 1; tarea diaria → en `rutina`, no en `filas`; Hy-Line con edad 15 sem. → existe un ítem `fase`; lote cerrado → mismas listas (la vista decide solo lectura).
- [ ] **Step 2:** `node tests/run.js` → FAIL.
- [ ] **Step 3:** Implementar en `src/ficha.js` con `estandarDia`, `pctPostura`, `mortalidadPct`, `avesVivas`, `conversion`, `edadDias`, `fase`, `modoDe`.
- [ ] **Step 4:** `node tests/run.js && npm run tipos` → OK.
- [ ] **Step 5:** Commit «Ficha del lote: cálculos de resumen y línea de tiempo».

### Task 2: Escrituras del lote fuera de la vista

**Files:**
- Create: `src/vacunas.js`, `src/loteDatos.js`, `tests/lotedatos.test.js`
- Modify: `src/registroDia.js` (`borrar`), `tests/registrodia.test.js`, `src/vistas/detalleLote.js` (llama a los módulos; se borra en Task 3), `build.py` y `tests/cargar.js` (cargar `vacunas.js` y `loteDatos.js` después de `registroDia.js`), `web/globales.d.ts`

**Interfaces:**
- Produces:
  - `Vacunas.aplicar(v) -> Promise<() => Promise<void>>` (movido sin cambios desde `detalleLote.js`; lo usan Hoy y la Línea).
  - `RegistroDia.borrar(id) -> Promise<(() => Promise<void>) | {mensaje:string}>` — misma lógica que `ACCIONES['dl-borrar']`: labor del plan de un lote cerrado → `{mensaje:'El lote está cerrado'}`; quita la hecha de la tarea, quita `fechaAplicada` de la vacuna, devuelve al inventario `descontadoKg`; el deshacer lo restaura todo (y vuelve a descontar, guardando el `descontadoKg` realmente aplicado).
  - `LoteDatos.cambiarEstado(id, cerrar:boolean) -> Promise<() => Promise<void>>` (pone/quita `estado` y `fechaCierre`, `App.fijarLote(null)` si era el activo, `Celebrar.revisar('cierre')` al cerrar; el deshacer restaura el lote y el lote activo).
  - `LoteDatos.borrar(id) -> Promise<void>` (registros, vacunas, `Plan.borrarDeLote`, lote; como hoy).
  - `LoteDatos.conteo(id) -> Promise<{registros:number, vacunas:number, tareas:number}>` (para el texto de la confirmación).

- [ ] **Step 1: Pruebas que fallan** (base en memoria de `DB`): borrar alimento con `descontadoKg 20` deja el inventario en +20 y deshacer lo vuelve exacto; borrar registro `vacuna` con `planId` quita `fechaAplicada` y deshacer la repone; borrar registro `plan` quita la hecha de esa fecha y deshacer la repone; borrar `plan` de lote cerrado → `{mensaje}` y nada cambia; `cambiarEstado(id, true)` pone `estado 'cerrado'` y `fechaCierre` de hoy, deshacer deja el lote idéntico al previo; `LoteDatos.borrar` deja 0 registros, vacunas y tareas del lote y no toca otro lote; `Vacunas.aplicar` crea un registro `vacuna` con `datos.planId`.
- [ ] **Step 2:** FAIL. **Step 3:** Mover la lógica; `detalleLote.js` la llama (sin cambio visible).
- [ ] **Step 4:** `node tests/run.js` y `python3 tests/e2e/lotes.py` → OK.
- [ ] **Step 5:** Commit «Escrituras del lote en módulos de datos».

### Task 3: Ficha del lote: cabecera, Resumen y Registros

**Files:**
- Create: `web/vistas/Lote.tsx`, `tests/e2e/ficha.py`
- Delete: `src/vistas/detalleLote.js`
- Modify: `web/main.tsx` (importar `Lote.tsx`), `src/app.js` (quitar el comentario «hasta G4»; `/resumen`, `/tiempo`, `/registros` válidos), `src/vistas/planCiclo.js` (exportar `restaurarFoco(raiz)`), `src/styles.css` (prefijo `lt-`; quitar `.dl-escena`/`.dl-*` que ya no se usen), `tools/iconos.mjs` (`opciones: 'more_vert'`, `baja: 'trending_down'`, `plegar: 'expand_more'`, `anotar: 'edit_note'`), `tests/ilustraciones.test.js` (`VACIOS`: `'../../web/vistas/Lote.tsx': 'sin-registros'` en vez de `detalleLote.js`), `tests/e2e/lotes.py`, `tests/e2e/accesibilidad.py`, `tests/e2e/nuevas.py`, `tests/e2e/visual.py` (rutas `#/lote/X`, `/tiempo`, `/registros`)

**Interfaces:**
- Consumes: `cifraProtagonista`, `serieSemanal`, `tablaLote`, `modoFicha` (Task 1); `RegistroDia.borrar`, `LoteDatos.*` (Task 2); `resumenLote`, `textoEdad`, `chipEstado`, `Grafico`, `BotonFuente`, `FUENTES_GENETICA`, `avisar`, `App.puedeVolver`, `App.reemplazar`, `PlanCiclo.html` (pestaña Tiempo, provisional hasta Task 4).
- Produces: vista `detalleLote` vía `registrarVista('detalleLote', Lote, cargar)`; `cargar(params) -> {lote|null, registros, vacunas, tareas}`; `pestanaDe(partes) -> 'resumen'|'tiempo'|'registros'` (`'plan'` y `'tiempo'` → tiempo; otra cosa → resumen); `cambiarPestana(loteId, p)` hace `history.replaceState(history.state, '', ruta)` + `App.refrescar()` (sin entrada nueva, conserva `{ap}`).
- Pantalla (maqueta Lote-Resumen): cabecera con «Volver» (48 px; `history.back()` si `App.puedeVolver()`, si no `App.reemplazar('#/lotes')`), `h1` nombre, subtítulo «<genética> · sem. N · X aves» y `chipEstado`; botón «Más opciones» (48 px, `aria-expanded`) con menú: «Cerrar lote» (sin confirmar; `avisar('Lote cerrado', deshacer)`) o «Reabrir lote», «Abrir en Planificador» si `planV1`, «Borrar lote» (hoja `App.abrirHoja` con el texto de hoy y `LoteDatos.conteo`; «Sí, borrar lote» → `LoteDatos.borrar`, `App.ir('#/lotes')`, `avisar('Lote borrado')`). Pestañas `role="tab"` ids `lt-tab-resumen|tiempo|registros`, panel `role="tabpanel"`.
- Resumen: etiqueta de la cifra (16 px), cifra 57 px `.lt-cifra`, línea con ícono `baja`/`tendencia` «N puntos bajo/sobre lo esperado (X %)» (carne: «N g …»; traspatio: «N huevos …»; |dif| < 0,5 → «Igual a lo esperado»); sin dato: «—» y «Aún no hay datos de esta semana». `<figure class="lt-grafica">` con `Grafico` de `serieSemanal` y `aria-label` «<Postura|Peso|Huevos> semanal de <lote> contra el estándar de <genética>, semanas A a B» + Fuente de la curva. Tabla `.lt-tabla` «Indicador / Tu lote / Estándar» de `tablaLote` (null → «—», números con `formatoNumero`, coma decimal). Debajo: «Semana N de M del ciclo · llegó el dd/mm/aaaa · <galpón>» y `l.resumen`. FAB «Anotar» (`#/registrar/<loteId>`) solo si activo, encima del avisito (`--alto-avisito`).
- Registros: lista `.lt-registros` con el texto de `valorReg` y la tabla `TIPO` de `detalleLote.js` (se portan a `Lote.tsx` sin cambiar el formato), botón «Corregir/Listo» (`aria-pressed`) que muestra «Borrar» por fila (lote cerrado: siempre visible, sin Borrar en labores del plan); Borrar → `RegistroDia.borrar` + `avisar('Registro borrado', deshacer)`; 10 por página y «Ver más (N)» (página guardada por lote en un `Map` del módulo). Vacío: `Ilustracion(ilustracionDe('estado','sin-registros'))` + «Aún no hay registros. Usa Anotar.». Lote inexistente: estado vacío actual («Este lote no existe», «Ver mis lotes»).

- [ ] **Step 1: Pruebas que fallan** (`tests/e2e/ficha.py`, 360×760 y 320×700): Hy-Line 100 aves con 2 muertes → fila «Mortalidad acumulada» dice «2 %» y su estándar no es «—»; con 7 días de huevos la `.lt-grafica svg` tiene 2 trazos y `aria-label` empieza por «Postura semanal»; la cifra no contiene «NaN» en lote sin registros ni en genética desconocida (RF1); Cobb con peso → etiqueta «Peso medio»; criolla 12 aves → «Huevos por día»; no hay `.paisaje`/`.cabecera-escena` en `#/lote/X`; tocar «Línea de tiempo» y «Registros» no cambia `history.length` y `history.state.ap` sigue siendo número; desde `#/lotes` → ficha → dos pestañas → `history.back()` vuelve a `#/lotes` (RF4); «Cerrar lote» sin pregunta → avisito con Deshacer, Deshacer reabre; lote cerrado sin FAB «Anotar» y menú con «Reabrir lote» (RF2); «Borrar lote» pide confirmación y borra; Corregir → Borrar alimento → Deshacer repone registro e inventario; doble toque en Borrar → un solo borrado (RF5); «Ver más» con 25 registros muestra 20 y luego 25; a 320 px el FAB y un avisito de dos líneas no se tocan; ningún texto < 16 px; toques ≥ 48 px; `#/lote/X/plan` termina en `/tiempo`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar; actualizar `lotes.py`, `accesibilidad.py`, `nuevas.py` a los selectores nuevos sin bajar lo que comprueban.
- [ ] **Step 4:** `npm run tipos && npx vite build && python3 build.py --kit && git checkout -- dist/icons && node tests/run.js`; `python3 tests/e2e/ficha.py lotes.py plan.py accesibilidad.py nuevas.py estructura.py visual.py` (uno por uno) → OK.
- [ ] **Step 5:** Commit «Lote: ficha con Resumen y Registros».

### Task 4: Línea de tiempo

**Files:**
- Create: `web/vistas/LineaTiempo.tsx`
- Modify: `web/vistas/Lote.tsx` (pestaña Tiempo usa `LineaTiempo`), `src/vistas/planCiclo.js` (quitar `html`, `secciones`, `tareaHtml`, `vacunaHtml`; conservar hojas, `catalogo`, `abrirHecho`, `montar`, `restaurarFoco` y acciones `pc-*`; `desdeHoja`/`desdeVista` avisan con `AppolloUI.avisar(msg, deshacer)` en vez de `App.toast`; hoja y FAB «Agregar tarea»), `src/styles.css`, `tests/planciclo.test.js` (lo de `secciones` pasa a `tests/ficha.test.js`; se queda `catalogo`), `tests/e2e/plan.py`

**Interfaces:**
- Consumes: `lineaTiempo` (Task 1), `Vacunas.aplicar` (Task 2), `PlanCiclo.restaurarFoco`, `textoRetiro`, `retiroVigente`, `avisosEtiqueta`, `CATEGORIAS_PLAN`, `fuentesVacunasPara`.
- Produces: `LineaTiempo({lote, tareas, vacunas, hoy})`. Maqueta Lote-Linea: avisos de retiro `.pc-retiro` y de etiqueta `.pc-etiqueta` arriba (texto de hoy); botón `.lt-ver-hechas` «Ver N tareas hechas» (`aria-expanded`, plegado por defecto, abre la lista de `hechas` arriba); `<ol class="lt-linea pc-plan">` con una fila por ítem: columna `.lt-cuando` («sem. N», «Atrasada» con chip rojo), punto, título y detalle (cuándo; químico: «Producto y retiro» plegado con `quimicoHtml`); la fila marcador `li.lt-hoy` «Hoy» (`aria-current="date"`) antes del primer ítem con fecha ≥ hoy, con la rutina diaria plegada «Rutina de cada día (N)»; tras 12 filas futuras, «Ver N más»; «Quitadas (N)» plegado al final. Cada tarea mantiene `data-item` y los botones `data-accion="pc-hecho|pc-menu|pc-mover|pc-editar|pc-quitar|pc-reactivar"` con `data-id` (las hojas de `planCiclo.js` siguen igual); vacuna pendiente: «Marcar aplicada» → `Vacunas.aplicar` + `avisar('Vacuna marcada como puesta', deshacer)`; fase: solo texto. Fuente del calendario de vacunas al pie. Lote cerrado: «Lote cerrado: el plan es de solo lectura.» y sin botones. FAB «Agregar tarea» (`data-accion="pc-agregar"`) solo si activo. Sin labores: «Aún no hay tareas en el plan. Usa «Agregar tarea» para elegir del catálogo o escribir una propia.»

- [ ] **Step 1: Pruebas que fallan** (`plan.py` al formato nuevo, mismas comprobaciones de hoy: Hecho, Mover, Editar, Quitar, Reactivar, Agregar, químico con retiro, foco, solo lectura), más: «Hoy» aparece una vez y antes de las tareas futuras; atrasada antes de «Hoy» con «Atrasada»; las hechas no se ven hasta tocar «Ver N tareas hechas»; Deshacer de «Hecho» sale en `.avisito` (no en `#toast`) y revierte; «Marcar aplicada» doble toque → un registro (RF5); un título con `<b>` se ve como texto (escape); lote cerrado sin `[data-accion^=pc-]` ni FAB (RF2); ítem de fase visible en Hy-Line de 15 semanas; ningún texto < 16 px.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar.
- [ ] **Step 4:** build como en Task 3; `node tests/run.js`; `python3 tests/e2e/plan.py`, `ficha.py`, `accesibilidad.py`, `visual.py` → OK.
- [ ] **Step 5:** Commit «Lote: línea de tiempo del ciclo».

### Task 5: Retirar Alertas vieja e Inicio, pendientes y cierre

**Files:**
- Delete: `src/vistas/alertas.js`, `src/vistas/inicio.js`
- Modify: `src/app.js` (quitar alias `'alertas-previa'` y su comentario), `src/alertas.js` (rutas `_rutaLote(l) + '/plan'` → `'/tiempo'`), `src/hoy.js` (la alerta `respaldo` —única informativa sin otro sitio— entra como fila de Mañana), `src/vistas/planificar.js:120` (`history.replaceState(history.state, …)`), `src/vistas/registrar.js` (contador de mortalidad `min: 0`, como `validarRegistro`), `src/sw.js` + `tests/e2e/todo.py` (`appollo-v23`), `tests/ilustraciones.test.js` (quitar `alertas.js` e `inicio.js` de `VACIOS`), `tests/hoy.test.js`, `tests/alertas.test.js`, `tests/e2e/alertas.py`, `plan.py`, `pdf_respaldo.py`, `accesibilidad.py`, `reportes.py`, `todo.py`, `capturas.py` (las visitas a `#/alertas-previa` pasan a `#/hoy`; las comprobaciones de tarjetas `.al-*` pasan a filas de Hoy o a `generarAlertas`)

**Interfaces:**
- Consumes: Hoy (`tareasDeHoy`, `PlanCiclo.abrirHecho` para químicos, `Vacunas.aplicar`), `LineaTiempo` (Task 4).
- Produces: sin firmas nuevas. Qué ofrecía la Alertas vieja y dónde queda: «Ver» → botón de acción de la fila de Hoy; «Hecho» de labor → casilla de Hoy (químico abre la hoja con retiro); «Marcar hecha» vacuna → «Ya la puse» de Hoy; labores y vacunas de los próximos días → Línea de tiempo; cambio de fase de alimento → ítem `fase` de la Línea; sin registro de hoy → filas de registro de Hoy; respaldo → fila de Hoy (nuevo). Mover/posponer nunca estuvo en Alertas: sigue en la Línea.

- [ ] **Step 1: Pruebas que fallan**: `hoy.test.js` — con registros de hace 8 días y sin respaldo, `tareasDeHoy` tiene una fila «Aún no guardas un respaldo…» con `accion.ruta '#/ajustes'`; `alertas.test.js` — las rutas de labores terminan en `/tiempo`; e2e (`alertas.py`): desde Hoy, marcar una labor química abre «Marcar hecha», llenar `#pc-fecha`, `#pc-producto` y `#pc-etq-carne 400`, «Guardar» → `planTareas` con la hecha (fecha, producto, `etiquetaCarneDias 400`), avisito con Deshacer y la Línea muestra `.pc-retiro`; `#/alertas-previa` → `#/hoy`; `#/inicio` → Hoy sin errores de consola; tras `#/plan/lote` corregido a `#/plan/genetica`, `history.state.ap` es número; la hoja vieja (`Registrar.abrir('mortalidad')`) acepta 0 muertes y guarda `cantidad 0`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar y migrar las pruebas sin bajar lo que comprueban.
- [ ] **Step 4:** `npm run tipos && npx vite build && python3 build.py --kit && git checkout -- dist/icons && node tests/run.js`; todos los `tests/e2e/*.py` salvo `planificar_golden.py` y `capturas.py`; `python3 tools/simular_usuarios.py /tmp/sim.json` → traspatio sigue en 3,0 toques; `grep -rn "alertas-previa\|vistas/inicio\|vistas/alertas\|detalleLote.js" src web tests build.py` → nada.
- [ ] **Step 5:** Commit «Fuera Alertas vieja e Inicio; pendientes de G2 y G3». **Abrir PR G4** contra `estructura-g3-registrar`.
