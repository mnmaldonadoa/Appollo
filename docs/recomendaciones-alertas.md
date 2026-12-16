# «Ver qué hacer»: recomendaciones y decisiones en las alertas

Código: `src/recomendaciones.js` (guías, decisiones y hoja), `src/loteDatos.js` (`decidir`), `src/alertas.js` (filtro y `medida`),
`src/hoy.js` (marca `guia`), `web/vistas/Hoy.tsx` (botón) y `web/vistas/Lote.tsx` (registro visible en Registros).
Pruebas: `tests/recomendaciones.test.js`, `tests/lotedatos.test.js`, `tests/e2e/recomendaciones.py`.

## Auditoría de alertas (src/alertas.js)

| Alerta (tipo, línea) | Gravedad | Antes | Ahora |
|---|---|---|---|
| Mortalidad más del doble de lo esperado (`alertaMortalidad`) | roja | «Ver qué hacer» llevaba al lote | Guía + 4 opciones; al elegir, se oculta |
| Retiro de medicamento (`alertaRetiro`, `alertaRetiroPlan`) | roja | «Ver qué hacer» llevaba al lote o al plan | Guía; **sin opciones**: la alerta dura hasta la fecha |
| Vacuna vencida (`alertaVacunas`) | roja | «Ya la puse» + «Ver lote» | «Ya la puse» + «Ver qué hacer» (la ruta al lote va dentro); 2 opciones |
| Vacuna para hoy o mañana | ámbar | «Ya la puse» + «Ver lote» | Guía (sin opciones) |
| Vacunas sin dato | ámbar | «Ver lote» | Guía (sin opciones) |
| La postura bajó | ámbar | «Ver lote» | Guía (sin opciones) |
| Inventario bajo | ámbar | «Ver inventario» | Guía por categoría: alimento, medicamento/vacuna, otro |
| Retiro sin confirmar en la etiqueta (`alertaEtiqueta`) | ámbar | «Ver plan» | Guía (sin opciones) |
| Labores del plan atrasadas / de hoy | ámbar / info | «Ver plan», «Hecho» | Sin cambios (ya tienen su acción) |
| Respaldo, sin registro hoy, cambio de fase | info | | Sin cambios (informativas) |

No existen alertas de agua, alimento agotado ni temperatura: la app no registra temperatura ni humedad (decisión previa), y el agua solo
sale como labor del plan. `tests/recomendaciones.test.js` obliga a decidir (guía o lista de excepciones) cada vez que alertas.js estrene un tipo.

## Guías

Tres partes: **Qué revisar**, **Qué hacer ahora**, **Cuándo llamar**. Sin dosis ni nombres de tratamientos (lo vigila la prueba).
Cada paso tiene un `tipo`:

- `datos`: sale del catálogo del plan (`cat`), de las enfermedades (`enf`) o de una fuente; sus fuentes salen en «Fuente: …» al pie de la hoja.
- `app`: cómo usar Appollo (marcar, anotar). No es consejo veterinario.
- `vet`: no hay respaldo en los datos de la app; el paso manda a **consultar al veterinario** (o a Agrocalidad).

## Decisiones

- Rojas que dependen del usuario: mortalidad y vacuna vencida. Al elegir una opción se guarda en `lote.decisiones`
  (`{id, clave, alerta, asunto, opcion, texto, fecha, hasta, medida?, creado}`, máx. 50 por lote). No hay almacén nuevo ni cambio de
  versión de IndexedDB; un respaldo viejo sigue valiendo y uno nuevo lleva las decisiones.
- La alerta se oculta (Hoy, widget y cuenta de la barra, porque salen de `generarAlertas`) mientras `hoy <= hasta` y no haya empeorado.
  - Mortalidad: vale ese día; **vuelve si hoy mueren más aves** que cuando se decidió (`medida`), y mañana vuelve a avisar si la mortalidad sigue alta.
  - Vacuna vencida: 7 días («consulté al veterinario») o 3 días («estoy revisando mis apuntes»); vuelve si para entonces no está marcada como puesta.
- Retiro de medicamento: **no se puede ocultar** (es una restricción de venta hasta una fecha, no una tarea). Aunque un respaldo manipulado trajera una decisión, se ignora.
- Deshacer en el aviso quita solo esa decisión.
- El color del lote (chip Atención/Urgente de `estadoSanitario`) no cambia: dice cómo está el lote, no si hay una alerta pendiente.

## Por validar con un experto

Ningún paso lo revisó un veterinario. Piden validación sobre todo:

1. Que «separa a las aves con síntomas» (fuente: lista de remedios, «reduce el contagio») sea el consejo correcto para el primer momento.
2. El umbral de «avisa a Agrocalidad» (catálogo: «mueren muchas aves de golpe y no sabes por qué»): la app lo da por la mortalidad > 2× lo esperado, que puede ser menos que «muchas».
3. «Conozco la causa y ya está controlada» como opción que oculta la alerta del día.
4. Las vigencias de las decisiones de vacuna (7 y 3 días).
5. Que no vender durante el retiro cubra también regalar o consumir en casa (hoy la guía manda a preguntar al veterinario).
