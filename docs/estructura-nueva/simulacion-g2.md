# Simulación de 100 personas: antes y después de Hoy

Misma semilla (2026) y mismas 100 personas. «Antes» es la rama `preact-etapa3-mas-lotes` (Inicio); «después» es G2 (Hoy). Herramienta: `tools/simular_usuarios.py`. Para medir los toques de anotar se agregó una métrica nueva, `toques_anotar` (abrir el registro del dato del día, escribir el valor y guardar); las demás no cambian.

| Medida (promedio) | Antes | Después |
|---|---|---|
| Toques para anotar huevos o peso, traspatio | 3,0 | 3,0 |
| Toques para anotar, pequeño | 3,0 | 3,6 |
| Toques para anotar, mediano | 3,0 | 3,4 |
| Toques para anotar, grande | 3,0 | 3,3 |
| Toques para anotar, curioso | 3,0 | 3,1 |
| Filas sin hacer el primer día, traspatio | 0,2 | 6,3 |
| Filas sin hacer el primer día, todos | 0,8 | 10,9 |
| Alto de la pantalla principal (pantallas), traspatio | 3,3 | 1,6 |
| Alto de la pantalla principal (pantallas), todos | 4,2 | 2,4 |
| Alto de Alertas (pantallas), todos | 1,1 | 1,1 |
| Errores de consola o de página | 0 | 0 |

Correspondencia de nombres: `avisos_inicio` antes contaba los avisos del Inicio; ahora cuenta las filas por hacer de Hoy (avisos y tareas juntos). Por eso sube: Hoy muestra las tareas del plan del día, no solo avisos. `inicio_pantallas` mide la pantalla principal (Inicio antes, Hoy ahora).

**Traspatio.** Los 30 de traspatio hacen 3 toques antes y 3 después: la meta «traspatio no necesita más toques» se cumple.

**Dónde sube.** En 27 lotes de carne (pequeño a curioso) el primer día no hay tarea «Pesar aves», así que anotar el peso pasa por el botón «Anotar» y la hoja (4 toques en vez de 3). Antes el Inicio tenía un botón directo de peso. No afecta a traspatio ni a postura.

## G3: Registrar con teclado (las mismas 100 personas)

`toques_anotar` cuenta la cifra como un solo toque (comparable con antes); `toques_teclas` cuenta cada tecla. Se miden dos caminos al dato del día:

- **Por la fila** (`toques_anotar`): «Anotar» de la fila + cifra + «Guardar». Si ese día no hay fila de su dato (carne el primer día no tiene «Pesar aves»), usa la fila «Anotar alimento», que todo lote tiene.
- **Por el botón flotante** (`toques_fab`, el camino de la medición vieja de «peso por el FAB»): botón «Anotar» + cifra del primer paso (carne: peso; postura: huevos) + «Guardar» del paso intermedio (aparece junto a «Siguiente» en cuanto hay una cifra).

| Medida (promedio) | Antes (Inicio) | G3 por la fila | G3 por el FAB |
|---|---|---|---|
| Traspatio (30) | 3,0 | 3,0 | 3,0 |
| Carne (37) | 3,75 | 3,0 | 3,0 |
| Carne el día 1, sin fila de peso (25) | 4,0 | 3,0 (fila de alimento) | 3,0 |
| Todos (100) | 3,27 | 3,0 | 3,0 |
| Con teclas, traspatio | | 4,0 | 4,0 |
| Con teclas, carne el día 1 (25) | | 4,0 (12 kg de alimento) | 6,0 (FAB + 1800 + Guardar) |

Sin fallos ni errores de página. Antes de «Guardar» intermedio, el peso por el FAB eran 5 toques (FAB + cifra + Siguiente + 2 Saltar); con «Guardar» son 3, igual que el Inicio viejo.
