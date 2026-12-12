# Mejoras de la simulación de 100 usuarios · Plan de implementación

> **Para agentes:** ejecutar con superpowers:executing-plans (nativo), tarea por tarea, TDD.

**Meta:** aplicar las 20 mejoras del informe (https://claude.ai/artifact/VAemEebHAYskhLNpibT4z7) sin quitar funciones.
**Arquitectura:** PWA en HTML/JS puro; `build.py` une `src/` en `dist/` y `artifact.html`. Todo dato nuevo vive en stores existentes (`registros`, `vacunasPlan`, `granja`, `planTareas`); `DB.validar` solo revisa stores e ids, así que los respaldos siguen valiendo.
**Pila:** JS ES2019 sin framework, IndexedDB, pruebas Node (`node tests/run.js`) y Playwright (`tests/e2e/*.py`), driver.js vendorizado.
**Spec:** el informe anterior más la revisión del arquitecto (agente Plan) resumida abajo.

## Restricciones globales
- Estilo Minimalist Flat Vector: tintes `--t-*`, texto carbón, sin sombras nuevas, objetivos de 56 px, contraste 7:1 en claro y oscuro.
- Sin internet en ningún momento; librerías vendorizadas en `src/vendor/` e incrustadas por `build.py`.
- Sin dosis en la interfaz; los retiros numéricos solo salen del catálogo con fuente.
- Español sencillo; fechas DD/MM; coma decimal.
- Caché del service worker a `appollo-v9` en el último commit.

## Foco de revisión
- Lote de carne con fecha de llegada de hace 3 semanas: 0 vacunas rojas si el usuario dice «Sí, todas».
- Guardar 0 huevos a propósito sigue funcionando (contador en 0 no debe bloquear).
- Alimento en sacos sin tamaño de saco válido: rechazar, no guardar NaN.
- Criolla de 4 años: sin NaN en Inicio, Alertas ni Detalle.
- El tour del primer uso no debe tapar clics en las pruebas e2e (bandera en `util.nuevo_contexto`).

---

### Tarea 1: rutina fuera de los avisos y recordatorio de la tarde (1, 14)
- `alertas.js`: `esRutina(t)` = cadaDias 1 o 7 y sin químico; `alertaPlan` la ignora; `rutinaDeHoy(datos, hoy)` → `[{tareaId, loteId, titulo, hecha}]`; `alertaSinRegistro` ignora registros `tipo:'plan'`.
- `plan.js`: `desmarcarHecha(tareaId, fecha)` con deshacer.
- `inicio.js`: tarjeta `data-t="rutina"` con casillas; fila «Anota lo de hoy» desde las 18:00.
- Pruebas: alertas.test.js (cadaDias 1/7 sin alerta, 14 sí, químico semanal sí, rutinaDeHoy), plan.test.js (desmarcarHecha).

### Tarea 2: contadores desde 0 (2)
- `calc.js`: `sugerenciaRegistro(tipo, lote, regs, hoy, alt)` → `{valor, sugerido}`; registrar muestra «Lo normal hoy: unos N» y botón «Usar N».
- Pruebas: calc.test.js; e2e registro.py usa «Usar».

### Tarea 3: lote que ya llegó (3)
- `Plan.crearInicial`: `sugeribleAlLlegar(t, max(llegada, edad))`; `prepararPlan` pasa la edad actual.
- `planVacunas(g, lote, {previas})`; paso 3 pregunta «¿Ya aplicaste estas vacunas?»; `crear(o.vacunasPrevias)` marca aplicadas (`aplicadaAntes`) o `sinDato`; `alertaVacunas` agrupa `sinDato` en un aviso ámbar.
- Pruebas: plan.test.js, nuevolote.test.js, alertas.test.js.

### Tarea 4: plan corto de traspatio (4)
- Bandera `traspatio: true` en el catálogo; `planSugerido(g, edad, llegada, aves)` la usa con criolla o < 50 aves.
- Pruebas: 5 a 7 tareas, sin pediluvio, cebos, purga ni pesajes de 100.

### Tarea 5: retiro primero, textos y fechas (5, 15)
- Orden: gravedad, luego retiro; «No vender huevos/carne/huevos ni carne hasta el DD/MM»; vacunas con DD/MM; `formatoPeso(g)`.

### Tarea 6: criolla fácil de encontrar (6)
- `facil` y `nombreElegir` en data.js; criolla primero en postura/ambas y en Planificar.

### Tarea 7: unidades de alimento y peso (7, 8)
- `aKg`, `deKg`, `aGramos`, `promedioPesos`; `granja.kgPorSaco` (40 por defecto) en Ajustes; selector kg/lb/qq/saco y g/lb/kg recordado; «Pesar varias aves».

### Tarea 8: edad en meses y edad máxima (9)
- `maxDias` 1825 para criolla y doble; segmento Días/Semanas/Meses.

### Tarea 9: sanidad con opciones (10)
- Chips de `ENFERMEDADES`; producto con texto de retiro; `datos.ultimoDia` cuenta el retiro.

### Tarea 10: escuchar avisos (11)
- `src/ui/voz.js` (`Voz.disponible`, `Voz.decir`), ícono `i-voz`, botón en «Para hoy» y en cada aviso.

### Tarea 11: barra oculta y guía del primer uso (12, 13)
- `body.sin-nav` en nuevoLote y bienvenida; driver.js vendorizado con estilo propio; `src/ui/guia.js` de 4 pasos una sola vez.

### Tarea 12: altitud, nombres y PDF (16, 17, 19)
- `ZONAS_ALTITUD` compartido; `nombrePorDefecto` con mes y sin duplicados; «Guardar PDF» con `window.print()` y `@media print` (oculto en el APK).

### Tarea 13: ventas (18)
- Registro `venta` validado; `avesVivas` descuenta aves vendidas; Reportes con ventas y «ventas − alimento».

### Tarea 14: comparar genéticas (20)
- `compararGeneticas(st, sel, gid2)` en model.js; tabla de dos columnas en la proyección.

### Tarea 15: cierre
- README, caché v9, build, todas las pruebas, simulación de nuevo.
