# Estructura nueva · Entrega G3 (Registrar con teclado) · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Registrar el dato del día como un asistente de pantalla completa, una pregunta por pantalla con teclado numérico grande, reusando exactamente la lógica de guardado actual (suma/reemplazo, inventario, deshacer).

**Architecture:** La escritura de registros diarios se extrae de `src/vistas/registrar.js` a un módulo puro de datos `src/registroDia.js` (global, probado con `tests/cargar.js`), que usan tanto la hoja vieja (vacuna, sanidad, venta siguen ahí) como la pantalla nueva `web/vistas/Registrar.tsx` en la ruta `#/registrar[/:loteId[/:tipo]]`. Sin cambios en IndexedDB.

**Tech Stack:** Preact 10 + TypeScript, JS ES2017 en salida, Python/Playwright para e2e.

**Spec:** `docs/superpowers/specs/2026-12-13-estructura-nueva-design.md` (secciones Metas «Registrar» y «Registrar, detalles»).

## Global Constraints

- 100 % offline; texto ≥ 16 px; contraste ≥ 7:1 claro y oscuro; nada de `:has()`; salida ES2017.
- IndexedDB sin cambios (`src/db.js` `VERSION = 2`); forma de registro `{id, loteId, fecha, tipo, datos, creado, editado?}` intacta; `datos` por tipo igual que hoy (`huevos {cantidad, rotos}`, `mortalidad {cantidad, causa?}`, `alimento {kg, entrada?, descontadoKg?}`, `peso {gramos, muestra?}`).
- `src/gen/appollo-ui.js` al día; SW `appollo-v22` (src/sw.js y tests/e2e/todo.py juntos); no subir `dist/icons`.
- Teclas del teclado 64 px; demás toques ≥ 48 px. Voz del campo, sin «¡».
- Traspatio no necesita más toques que hoy (simulación: 3,0).

## Review Focus

1. **Doble toque en Guardar**: se guarda una sola vez. → prueba en Task 3.
2. **Sin lotes activos**: la ruta muestra un estado vacío con «Agregar lote», no un teclado. → Task 3.
3. **Valor inválido** (vacío, mayor que las aves vivas en muertes, peso 0): mensaje en la misma pantalla y no avanza; usa `validarRegistro`. → Task 3.
4. **Deshacer después de guardar varios pasos**: revierte todos los registros y el inventario. → Task 1 y Task 3.
5. **Botón atrás de Android a mitad del asistente**: sale sin guardar y sin error. → Task 3.

---

### Task 1: Módulo de guardado del registro diario

**Files:**
- Create: `src/registroDia.js`, `tests/registrodia.test.js`
- Modify: `src/vistas/registrar.js` (usa el módulo en vez de su `escribir`/`sumarDatos`/`inventario` para los 4 tipos diarios), `build.py` y `tests/cargar.js` (cargar `registroDia.js` antes de `ui/componentes.js`)

**Interfaces:**
- Produces (global `RegistroDia`):
  - `RegistroDia.existente(registros, loteId, tipo, fecha) -> Registro|null`
  - `RegistroDia.sumar(tipo, datosA, datosB) -> datos` (misma regla que `sumarDatos` actual)
  - `RegistroDia.guardar({lote, tipo, datos, modo:'nuevo'|'sumar'|'reemplazar', existente?}) -> Promise<() => Promise<void>>` (devuelve deshacer; alimento descuenta/devuelve inventario y guarda `descontadoKg` igual que hoy)
  - `RegistroDia.guardarVarios(lista) -> Promise<() => Promise<void>>` (en orden; si uno falla, deshace los anteriores y relanza)

- [ ] **Step 1: Pruebas que fallan** (`tests/registrodia.test.js`, con la base en memoria de `DB`): nuevo huevos crea un registro con `creado`; sumar huevos 10+5 da `cantidad 15` y pone `editado`; reemplazar peso deja el nuevo valor; alimento con un ítem de inventario de 100 kg y registro de 20 kg deja el inventario en 80 y `datos.descontadoKg === 20`; deshacer de cada caso vuelve al estado exacto previo (registro y inventario); `guardarVarios` con el 2.º inválido (lanza) deja la base como antes.
- [ ] **Step 2:** `node tests/run.js` → FAIL.
- [ ] **Step 3:** Extraer la lógica de `registrar.js` (`escribir`, `sumarDatos`, `inventario`, `conDescontado`) a `src/registroDia.js` sin cambiar su comportamiento; `registrar.js` la llama.
- [ ] **Step 4:** `node tests/run.js` y `python3 tests/e2e/registro.py` → OK (la hoja vieja sigue igual).
- [ ] **Step 5:** Commit «Guardado del registro diario en un solo módulo».

### Task 2: Pasos del asistente (lógica pura)

**Files:**
- Create: `src/pasosRegistro.js`, `tests/pasosregistro.test.js`
- Modify: `build.py`, `tests/cargar.js`, `web/globales.d.ts`, `web/tipos.ts` (tipo `PasoRegistro`; quitar las firmas `[campo: string]: any` de `Registro` y `Lote` si el código nuevo ya no las necesita)

**Interfaces:**
- Produces:
  - `pasosRegistro(lote, tipo?) -> PasoRegistro[]` con `PasoRegistro = {tipo:'huevos'|'mortalidad'|'alimento'|'peso', pregunta: string, unidades: string[]}`. Sin `tipo`: postura o doble → huevos, mortalidad, alimento; carne → peso, mortalidad, alimento; menos de 50 aves de inicio (traspatio) y no carne → huevos, mortalidad. Con `tipo`: solo ese paso.
  - Preguntas exactas: huevos «¿Cuántos huevos recogiste?»; mortalidad «¿Cuántas aves murieron hoy?»; alimento «¿Cuánto alimento diste?»; peso «¿Cuánto pesan en promedio?».
  - Unidades: alimento `['kg','lb','sacos']`; peso `['g','kg','lb']`; huevos y mortalidad `[]`.
  - `valorAyer(registros, loteId, tipo, hoy) -> number|null` (cantidad, kg o gramos del registro de ayer).

- [ ] **Step 1: Pruebas que fallan** con lotes de Hy-Line (postura, 1.000 aves), Cobb 500 (carne), criolla de 12 aves: secuencias exactas de arriba; con `tipo='alimento'` un solo paso; `valorAyer` devuelve 1092 con un registro de ayer y `null` sin él.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** `node tests/run.js && npm run tipos` → OK. **Step 5:** Commit «Pasos del asistente de registro».

### Task 3: Pantalla Registrar con teclado

**Files:**
- Create: `web/vistas/Registrar.tsx`, `tests/e2e/registrar_teclado.py`
- Modify: `web/main.tsx`, `src/app.js` (ruta `registrar` con params `loteId`, `tipo`; `sin-nav` como en `nuevoLote`; `ACCIONES.registrar` navega a `#/registrar`), `web/vistas/Hoy.tsx` (FAB → `#/registrar`; «Anotar» de una fila → `#/registrar/<loteId>/<tipo>`), `src/styles.css`, `tests/e2e/registro.py`, `tests/e2e/estructura.py`, `tools/simular_usuarios.py`, `src/sw.js` + `tests/e2e/todo.py` (`appollo-v22`)

**Interfaces:**
- Consumes: `RegistroDia.*` (Task 1), `pasosRegistro`, `valorAyer` (Task 2), `validarRegistro(tipo, datos, lote, registros, fecha)`, `estandarDia`/`sugerenciaRegistro` para «lo esperado», `aKg`, `aGramos`, `promedioPesos`, `AppolloUI.avisar`, `Registrar.abrir(tipo)` (hoja vieja para vacuna/sanidad/venta).
- Produces: vista `registrar`. Pantalla (maqueta «Registrar» del lienzo): barra con «Cerrar» (X, 48 px), «<lote> · paso N de M», «Saltar»; barra de progreso; pregunta (22 px); cifra grande (64 px) con `aria-live="polite"`; línea «Ayer N · lo esperado N» (lo que no se pueda calcular se omite, nunca «NaN»); chips de unidad cuando `unidades.length`; teclado 3×4 (1–9, borrar, 0, «Ayer») con teclas de 64 px; botón principal «Siguiente: <próximo paso>» o «Guardar» en el último. Muertes > 0 muestra chips de causa (las 5 `CAUSAS` actuales). Huevos tiene un botón «Rotos: N» que cambia el teclado a esa cifra. Peso tiene «Otra ave» que agrega la cifra a la muestra y muestra el promedio. Si ya hay dato hoy: línea «Hoy ya anotaste N» y chips «Sumar» / «Reemplazar» (por defecto Sumar; en peso solo Reemplazar). Con más de un lote activo y sin `loteId`: primera pantalla elige lote (lista, preselecciona el último). Enlace «Otros registros» (vacuna, sanidad, venta) abre la hoja vieja. Al guardar: `RegistroDia.guardarVarios`, `history.back()` (o `#/hoy` si no hay historia) y `avisar('Guardado: <tipos>', deshacer)`. «Saltar» deja el paso sin dato. Cerrar o atrás: sale sin guardar y sin preguntar.

- [ ] **Step 1: Pruebas que fallan** (`registrar_teclado.py`, 360×760 y 320×700, hora fija): desde la fila «Recoger huevos» de Hoy, tocar «Anotar», teclear 1 0 8 7, «Guardar» → registro `huevos` con `cantidad 1087` y vuelve a Hoy con «Deshacer» (3 toques + dígitos, Review Focus anti-meta); «Deshacer» borra el registro; FAB con lote postura recorre 3 pasos con «Saltar» en el 2.º y guarda 2 registros; doble toque en «Guardar» → un solo registro (RF1); muertes mayores que las aves vivas muestra el error de `validarRegistro` y no avanza (RF3); sin lotes muestra «Agregar lote» (RF2); `history.back()` a mitad → `#/hoy`, sin registros nuevos, sin errores (RF5); teclas miden ≥ 64 px; ningún texto < 16 px; tecla «Ayer» pone la cifra de ayer; alimento en «sacos» guarda `kg` convertidos y `entrada`; peso con dos aves de 1.900 y 2.000 g guarda `gramos 1950` y `muestra 2`; sin peticiones externas.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. Actualizar `registro.py` y la simulación al flujo nuevo sin bajar lo que comprueban (la hoja vieja de vacuna/sanidad/venta sigue probada en `registro.py`).
- [ ] **Step 4:** `npm run tipos && npx vite build && python3 build.py --kit && git checkout -- dist/icons && node tests/run.js`; todos los `tests/e2e/*.py` salvo `planificar_golden.py` y `capturas.py`; `python3 tools/simular_usuarios.py /tmp/sim.json` (100) → traspatio 3,0 y carne el día 1 ≤ 3,0.
- [ ] **Step 5:** Commit «Registrar: una pregunta por pantalla con teclado».

### Task 4: Pendientes de G2 en Hoy

**Files:** Modify `web/vistas/Hoy.tsx`, `web/ui/Avisito.tsx`, `src/styles.css`, `tests/iconos.test.js`, `tests/e2e/estructura.py`

**Interfaces:** sin cambios de firma.

- [ ] **Step 1: Pruebas que fallan**: con solo «Elegir las tareas del ciclo» pendiente, Hoy dice «Nada urgente por ahora» (no «No hay tareas por ahora»); con un aviso de dos líneas a 320 px el FAB y el aviso no se tocan (rects); a 320 px la última fila de la lista queda por encima del FAB al bajar del todo; `iconos.test.js` comprueba que `i-gallina` lleva `fill="none"` y que el bloque entre marcadores es igual a lo que genera `tools/iconos.mjs` (importar la función que arma el bloque).
- [ ] **Step 2:** FAIL. **Step 3:** Texto; alto del aviso medido en `pintar()` como variable CSS `--alto-avisito` que usa el FAB; `padding-bottom` de la lista; quitar `declare const App` de `Avisito.tsx` usando `web/globales.d.ts`.
- [ ] **Step 4:** pruebas → OK. **Step 5:** Commit «Hoy: detalles pendientes de G2». **Abrir PR G3** contra `estructura-g2-hoy`.
