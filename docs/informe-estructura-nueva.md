# Estructura nueva: informe de cierre

Simulación de 100 personas (`python3 tools/simular_usuarios.py /tmp/sim.json`, 148 s) sobre la rama con todo apilado (#17 a #22). Es un sustituto de la investigación con gente real, que no se hizo.

## Resultado
- 0 errores en las 100 personas.
- 0 vacunas vencidas en rojo, 0 tareas atrasadas, 0 alertas rojas el primer día.
- Contadores de huevos y alimento empiezan en 0 (nadie parte de un estándar inventado).
- Anotar desde Hoy: 3 toques. Con el teclado de una cifra: 4,2 toques de media (máximo 6).
- Crear el primer lote: 12,5 toques de media (máximo 14).

## Lo que esta simulación no mide bien
La cifra «avisos_inicio» (9,9 de media; 92 personas con 5 o más) cuenta filas de la pantalla de inicio con el selector de la app vieja. Ahora esas filas son las tareas de Hoy, ordenadas por momento del día y con una sola protagonista, así que ya no son avisos y no es comparable con las 11 de antes. Hay que reescribir esa medida si se quiere seguir comparando.

## Solo se puede verificar en un teléfono
Ver `docs/android-widget.md`: el widget en 4×2, el aviso a las 6:00 y las alarmas a la hora exacta.

## Se queda
`tests/e2e/planificar_golden.py` no es una prueba: es la herramienta que captura los valores de referencia de Appollo 1 para `planificar.golden.json`, que usa `planificar.py`. No se toca.
