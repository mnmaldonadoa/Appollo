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
