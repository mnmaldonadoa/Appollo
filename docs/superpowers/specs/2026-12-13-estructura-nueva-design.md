# Estructura nueva de Appollo (sin «molde de app hecha por IA»)

Fecha: 2026-12-13 · Pedido por Nicolás · Maquetas: https://claude.ai/artifact/TBUB4bqb3xGPt23qZerdzD
(generador en la carpeta del proyecto `estructura-nueva/`).

## Intención

Nicolás quiere que Appollo deje de verse y comportarse como una plantilla hecha por IA (panel de cifras
con el mismo peso, saludo, cuadrícula de accesos, 5 pestañas, mismas tarjetas en todas partes) y que tenga
el tono sobrio y profesional de una app de Google. Autorizó rehacer la app entera si hace falta. La
estructura debe seguir el día del productor (traspatio, pequeño, mediano y grande, en Ecuador), no un
panel genérico.

Los 8 principios que guían todo:

1. Partir del flujo de trabajo: la app abre en «lo que toca ahora».
2. Una forma por propósito: registrar es un teclado, el plan es una línea de tiempo, el lote es una ficha.
3. Una sola protagonista por pantalla.
4. Menos secciones, más profundidad: 3 destinos.
5. Interacciones del dominio: marcar tarea hecha de un toque o deslizando, «Ayer» para repetir la cifra,
   widget de Android con lo de hoy.
6. Voz propia: lenguaje corto del campo ecuatoriano, sin frases de relleno ni signos de exclamación.
7. Oficio: estados vacíos útiles, Deshacer en lugar de «¿Estás seguro?», recordar la última cifra,
   botón atrás de Android, avisos a la hora correcta.
8. Quitar con criterio: lo que nadie usa sale de la vista principal (no se borran funciones: se pliegan
   o pasan a Granja).

## Metas

- 3 destinos en la barra de abajo: **Hoy**, **Lotes**, **Granja**.
- **Hoy**: una protagonista (lo más urgente) y debajo las tareas por momento del día (Mañana 6–11,
  Mediodía 11–14, Tarde 14–18). Marcar hecha → aviso abajo con «Deshacer» (5 s). Sin pestaña Alertas:
  cada alerta de `generarAlertas` es una tarea de Hoy (las rojas compiten por la protagonista).
- **Registrar**: una pregunta por pantalla con teclado numérico grande (teclas de 64 px), cifra de ayer y
  lo esperado debajo, tecla «Ayer» que copia la cifra de ayer, pasos según el lote
  (postura: huevos → muertes → alimento; carne: peso (solo el día de pesar) → muertes → alimento;
  traspatio: huevos → muertes). «Saltar» deja el paso sin dato. Guardar al final, con Deshacer.
- **Lote**: ficha con pestañas Resumen / Línea de tiempo / Registros. Resumen: una cifra protagonista
  (postura % en postura, peso medio en carne) con la curva de la genética y una tabla corta
  «Tu lote / Estándar». Línea de tiempo: el plan del ciclo por semanas con «Hoy» marcado y lo hecho
  plegado arriba.
- **Granja**: inventario, reportes, planificar, fuentes y ajustes (lo que hoy está en «Más»).
- Sistema visual sobrio: un verde de acento, rojo solo para lo urgente, ámbar para retiros,
  una familia de íconos (subconjunto SVG de Material Symbols, licencia Apache 2.0, autoalojado),
  una familia tipográfica (Roboto autoalojada, Apache 2.0; ver Decisiones), tokens de diseño únicos.
- Paisajes ilustrados solo en la bienvenida y en las pantallas vacías.
- Android: widget de pantalla de inicio «Hoy en Appollo» y avisos a la hora exacta (Kotlin).

## No metas

- No se quita ninguna función existente (cálculos, plan, vacunas, inventario, reportes, PDF, respaldo).
- No hay servidor, cuentas ni sincronización entre teléfonos.
- No hay versión de iPhone.
- No se cambia el modelo de datos de forma incompatible.

## Anti-metas (sería un fracaso aunque funcione)

- Perder o alterar datos guardados de un usuario al actualizar.
- Que la app necesite internet para algo.
- Volver a un Inicio de panel con 4 cifras iguales o a tarjetas idénticas en todas las pantallas.
- Texto < 16 px, contraste < 7:1, uso de `:has()` en algo visible.
- Que una persona de traspatio necesite más toques que hoy para anotar sus huevos.

## Restricciones

- 100 % offline (PWA de un solo archivo + APK con Capacitor). Fuentes e íconos autoalojados.
- Datos: los almacenes de IndexedDB (`granja`, `lotes`, `registros`, `inventario`, `vacunasPlan`,
  `planTareas`) se conservan. Solo se permiten campos **opcionales nuevos** (p. ej. `momento` en una
  tarea), que el código viejo ignora. Sin subir la versión de la base salvo que sea imprescindible.
- WebView de Android viejo: sintaxis ES2017 en la salida, nada de `:has()`.
- Texto ≥ 16 px (`tests/e2e/visual.py`), contraste 7:1 (`tests/paleta.test.js`).
- Las pruebas existentes siguen en verde; las que miran pantallas que cambian se actualizan en el mismo PR.
- APK por GitHub Actions (`.github/workflows/android.yml`), `src/gen` al día.

## Enfoques considerados

1. **Sobre la pila Preact (#8–#16)** — elegido por Nicolás. Estructura nueva en Preact encima de la pila,
   una pantalla por PR, reusando datos, cálculos (`calc.js`, `alertas.js`, `plan.js`, `model.js`) y pruebas.
   Contra: la pila ya tiene 9 PRs sin fusionar; los nuevos se apilan encima.
2. App nueva desde cero: más limpia pero más lenta, descarta la pila y obliga a reimportar datos.
3. Solo reorganizar las vistas en JS puro: rápido pero conserva el molde.

## Lenguajes (pedido de Nicolás: usar su lista «según la necesidad»)

| Lenguaje | Uso | Por qué |
|---|---|---|
| TypeScript | Pantallas nuevas (`web/**/*.tsx`) y tipos del modelo (`web/tipos.ts`); `tsc --noEmit` en CI | Detecta errores de datos antes de llegar al teléfono |
| JavaScript ES2017+, HTML5, CSS3 | Base existente (`src/`), salida compilada | Ya es la app |
| Kotlin | Widget de Android y avisos exactos (`android/app/src/main/java/.../`) | Solo se hace nativo |
| Python | `build.py`, pruebas e2e, simulación | Ya es la herramienta del repo |

Descartados: SQL/SQLite (IndexedDB ya es offline; cambiar obliga a migrar datos), Dart/Flutter
(otro sistema entero), Swift (sin iPhone), PL/pgSQL, Go, C# (no hay servidor), C, C++, Rust y
WebAssembly (cálculos pequeños; solo engordan la app), Java nuevo (lo nuevo va en Kotlin).

## Decisiones tomadas

- **Tipografía**: Roboto (400/500, autoalojada, subconjunto latino) reemplaza a Atkinson + Plus Jakarta.
  Es la fuente del sistema Android, por eso se ve «de Google». *Decisión del diseño; si las pruebas de
  lectura muestran peor legibilidad al sol, se puede volver a Atkinson sin cambiar la estructura.*
- **Íconos**: subconjunto de Material Symbols Outlined como sprite SVG (reemplaza Lucide y el sprite propio;
  la gallina propia se conserva como único ícono a medida).
- **Rutas**: `#/hoy` (y `#/inicio` como alias), `#/lotes`, `#/lote/:id[/resumen|/tiempo|/registros]`,
  `#/registrar[/:loteId]`, `#/granja` (y `#/mas` como alias), resto de rutas actuales intactas.
  `#/alertas` y `#/lote/:id/plan` redirigen a `#/hoy` y `#/lote/:id/tiempo`.
- **Momento del día de una tarea**: campo opcional `momento` (`manana|mediodia|tarde`); sin él, se deduce
  por categoría (alimento, agua, llegada → mañana; registros, mortalidad → tarde; resto → mañana) y las
  tareas de registro del día salen de los lotes activos (huevos: mañana y tarde; muertes y alimento: tarde).
  Función pura nueva `tareasDeHoy(datos, ahora)` en `web/hoy/tareas.ts` con pruebas.
- **Protagonista**: la primera de `generarAlertas` con gravedad roja o tipo retiro; si no hay, la primera
  tarea pendiente del momento actual; si todo está hecho, «Listo por hoy» con lo próximo.
- **Deshacer**: componente `Avisito` único (role=status, 5 s, botón Deshacer de 48 px) usado por Hoy,
  Registrar y la línea de tiempo; las operaciones de `Plan` ya devuelven funciones para deshacer.
- **Widget Android**: el lado web escribe un resumen JSON («pendientes de hoy», «lo urgente») con
  `@capacitor/preferences` cada vez que cambia Hoy; el widget Kotlin (`AppWidgetProvider`) lo lee y
  lo pinta; tocarlo abre `#/hoy`. Avisos con `@capacitor/local-notifications` (exactos a las 6:00 y
  14:00 si hay pendientes); si un plugin oficial no alcanza, el código propio va en Kotlin.
- **Paisajes**: `Paisaje` solo en bienvenida y estados vacíos; se quita `CabeceraEscena` de las demás.
- **Temas**: se mantienen claro, oscuro y automático; los tokens se definen para los dos y ambos pasan 7:1.
- **Registrar, detalles**: con más de un lote activo, el primer paso es elegir lote (lista; recuerda el
  último). Se conservan las unidades (kg, libras, sacos; g, kg, libras) como chips sobre el teclado, el
  descuento de inventario y `validarRegistro`: la pantalla nueva reusa la lógica de guardado actual, solo
  cambia la forma. Pesar en carne permite anotar varias aves (lista + promedio, como hoy). Si el dato del
  día ya existe, se ofrece «sumar» o «reemplazar» como hoy.
- **Investigación**: no se puede visitar productores; se usa `tools/simular_usuarios.py` antes y después
  (toques para anotar huevos, avisos el primer día, errores, altura de pantallas) como sustituto.

## Entregas (cada una un PR apilado sobre el anterior)

1. **G1 · Base**: TypeScript en el build (Vite + `tsc --noEmit` en CI), tokens nuevos, Roboto y sprite
   Material, barra de 3 destinos con alias de rutas, componente Avisito.
2. **G2 · Hoy**: `tareasDeHoy` + pantalla Hoy (sustituye Inicio y Alertas).
3. **G3 · Registrar**: asistente con teclado.
4. **G4 · Lote**: ficha con Resumen, Línea de tiempo (sustituye Plan del ciclo) y Registros.
5. **G5 · Granja y resto**: Granja (ex Más), inventario, reportes, nuevo lote, bienvenida y planificar
   con los tokens nuevos; voz de los textos revisada.
6. **G6 · Android**: widget y avisos en Kotlin.
7. **G7 · Cierre**: simulación antes/después, pruebas visuales, accesibilidad, informe.

## Lo que queda al constructor

Nombres internos de componentes y archivos, el orden fino de las tareas dentro de cada momento, los textos
exactos (siguiendo la voz definida), el subconjunto exacto de íconos, y cómo dividir cada entrega en
commits.
