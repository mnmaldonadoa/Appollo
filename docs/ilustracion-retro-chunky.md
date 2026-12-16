# Sistema de ilustración «Modern Retro-Chunky»

Appollo se ilustra con un solo lenguaje gráfico, el de la ilustración original del pollito amarillo (Pipa): ilustración vectorial
plana, formas gruesas y compactas, contorno marrón parejo y color sin degradados. Regla de oro: **no reinterpretar el estilo; reproducir
su lenguaje y extenderlo con consistencia**. Las láminas que se generaron antes son solo referencia funcional (personajes, actividades,
estados); si contradicen al pollito original, manda el original.

## Qué lo define

- **Anatomía de Pipa** (la misma en todos los personajes): de perfil, cuerpo y cabeza en un solo bloque, cola en lóbulos, pico grande de
  dos piezas (arriba naranja coral, abajo terracota), cresta de tres lóbulos, ojo ovalado vertical, patas gruesas en L, ala con arco y
  una banda plana de sombra abajo. Cambia el gesto, la postura, el color, la proporción y los accesorios; la anatomía no.
- **Contorno**: marrón `--rc-contorno` (#68412F), grosor parejo (≈ 3 % del lado de la escena; 8, 6 y 5 unidades de 200 en mini, mediana
  y grande), puntas y uniones redondeadas. Nunca negro, gris ni líneas finas. Lo fija cada escena con `--il-w`.
- **Paleta** (tokens `--rc-*` en `src/tema.css`, iguales en tema claro y oscuro): maíz #F4D36A, ámbar #EFB04E, coral #E77D4B,
  terracota #BD5945, contorno #68412F, crema #FFF8E9, beige #F2E5CC, blanco #FFFFFF, verde #5BA165, azul #5D8EB8, más una sombra de
  apoyo #EADFCB. `tests/paleta.test.js` fija estos valores.
- **Plano**: sin degradados, brillos, texturas, filtros ni 3D. Solo una sombra pequeña de apoyo bajo el personaje.
- **Ilustración y interfaz van separadas**: las ilustraciones viven en tarjetas planas de fondo claro (`--il-fondo-*`) y nunca llevan
  texto; la interfaz sigue siendo ligera y funcional.

## El elenco (`src/ui/personajes.js`)

| Personaje | Papel | Rasgos |
| --- | --- | --- |
| Pipa | mascota, manejo diario | amarilla, cresta de tres lóbulos |
| Cuco | pollitos, llegada de lotes | redondo, más pequeño |
| Don Teodoro | experiencia, planes | ámbar, cresta grande, barbilla, pañuelo azul, cola extra |
| Tecla | sanidad, vacunas, respaldo | blanca, gafas, libreta |
| Bruno | engorde | blanco, más ancho y bajo, pañuelo verde |

Las genéticas usan el cuerpo de Pipa con color, cresta y proporción propios (`ESTILO_GENETICA`).

## Piezas y escenas

- Los objetos (`p-*`) están en el sprite de `src/body.html`, **generados** por `python3 tools/gen_piezas.py`: editar el generador, no el
  HTML. Lienzo 200 × 200, contorno por `--il-w`, colores solo `--rc-*`. Las partes que se mueven son símbolos aparte (`p-…-mov`).
- Las escenas (`ESCENAS` en `src/ui/ilustraciones.js`) componen un personaje y uno o dos objetos sobre un fondo plano.
  `Ilustracion(clave, { tamano })` es la única forma de dibujarlas y `ilustracionDe(contexto, id)` el único mapeo de datos a escenas.
- Mortalidad: Pipa serena con su libreta, sin humor, sin gotas de sudor, sin festejo y **sin aves muertas**. Retiro de medicamento:
  sin personaje.

### De la labor a la escena (Fase 2)

Hay 58 escenas. `ilustracionDe('tarea', id, categoria)` lleva cada labor del catálogo a su escena con la tabla `_TAREAS` (por prefijo del
id) y, si ninguna aplica, a la de su categoría. Ejemplos: `lle-cama` y `lim-cama` → `man-cama`; `amb-temperatura` → `man-temperatura`;
`lle-retiro` → `san-retiro` (sin personaje); `lle-mortalidad` y `mor-*` → `reg-mortalidad`; `reg-recoger-huevos` → `man-recoger-huevos`.
**Despique (`sel-pico*`) no tiene ilustración a propósito**: es una práctica discutible que debe validar un veterinario. Hay una prueba
(`tests/ilustraciones.test.js`) que exige que todo id del catálogo caiga en una escena válida, salvo esa excepción.
Escenas sin ave: un solo objeto o dos, con un movimiento suave (`rc-pop`, `rc-empuja`…). En grupos de aves solo se mueve la del centro.

### Dónde se usan (Fase 3)

- **Hoy**: la tarea protagonista lleva su escena (96 px, decorativa) y cada fila su mini (48 px, quieta). `escenaDe()` en `web/vistas/Hoy.tsx`
  solo lee el dato: registro → su escena, vacuna → `san-vacuna`, labor del plan → `ilustracionDe('tarea', catalogoId, categoria)`,
  alerta → `al-*` por el prefijo de su id. «Listo por hoy» muestra a Pipa descansando.
- **Aviso (toast)**: su mini se mueve (`Ilustracion(k, { tamano: 'mini', vivo: true })`).
- **Celebración**: Pipa festejando (`estado: 'meta'`) en lugar de la palomita; sin puntos ni premios.
- **Espera**: Pipa trotando (`estado: 'cargando'`) sobre las siluetas del esqueleto.
- **Paisajes**: los `--esc-*` de mañana, tarde y noche salen de la paleta (mezclas con crema o sombras del azul y del verde).

## Estados de la mascota

`ESTADO_MASCOTA` traduce el estado de la app a un gesto; `MascotaSvg()` (y el componente Preact `web/ui/Mascota.tsx`) lo dibujan.
Un estado se dice siempre por tres canales: personaje + color o ícono + texto. `estadoDeAlerta(tipo, gravedad)` decide qué personaje
(si alguno) acompaña a una alerta: nunca humor en sanidad grave.

## Movimiento

- Todo se mueve; Appollo **no tiene interruptor propio** de animaciones. Lo único que detiene el movimiento es el ajuste «reducir
  movimiento» del sistema operativo, que el teléfono ya declara por accesibilidad.
- Solo se anima `transform` y `opacity` (CSS, sin librería). Las ilustraciones medianas y grandes llevan `rc-vivo`; las mini no.
- A lo más dos movimientos continuos por escena (el del personaje y el de un objeto) más el parpadeo ocasional.
- Lo que sale de pantalla se pausa (`vigilarIlustraciones()` en `src/ui/animar.js`, clase `rc-pausa`).
- Clases: personaje (`rc-cuerpo`, `rc-pupila`, `rc-ala`, `rc-pata`), objeto (`rc-gira`, `rc-sube`, `rc-aguja`, `rc-pulsa`, `rc-cae`, …) y
  gesto de la escena (`rc-a-beber`, `rc-a-comer`, `rc-a-celebrar`, `rc-a-serena`, …). Ver el bloque «Movimiento» de `styles.css`.

## Cómo añadir algo

1. Objeto nuevo: dibujarlo en `tools/gen_piezas.py` con los ayudantes (`P`, `L`, `R`, `C`…), correr el generador y añadir su id a
   `tests/ilustraciones.test.js`.
2. Escena nueva: una entrada en `ESCENAS` (+ mapeo en `ilustracionDe` si un dato de la app la usa). Va al kit: `python3 build.py --kit`.
3. Revisar el kit en claro y oscuro y las 10 preguntas de control: misma anatomía de Pipa, contorno parejo, color plano, siluetas
   compactas, sin 3D ni degradados ni texturas, un solo ilustrador, objetos con el mismo lenguaje, legible pequeño y parecido al original.
