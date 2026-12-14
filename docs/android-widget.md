# Widget y avisos en el teléfono

Esto solo se puede probar en un teléfono Android. Pásalo con el APK `Appollo-apk` del último flujo «Compilar APK de Appollo».

1. Instala el APK encima del anterior. Es la misma firma de depuración, así que los datos siguen. Abre la app y mira que estén tus lotes.
2. Mantén pulsada la pantalla de inicio, elige Widgets y pon «Hoy en Appollo». Debe verse la cifra de tareas y la más importante de Hoy.
3. Marca una tarea en la app y sal. En pocos segundos la cifra del widget baja.
4. Con la app en otra pantalla, toca el widget. Abre en Hoy.
5. Pon el tema oscuro del sistema. El widget cambia a colores oscuros y se lee bien.
6. Cambia la fecha del teléfono a mañana. En 30 minutos como máximo el widget dice «Abre Appollo para ver tus tareas». Nunca la cifra de ayer.
7. Avisos: en Hoy acepta «Avisarme». Pon la hora del teléfono en 5:58 y cierra la app. A las 6:00 llega «Tareas de hoy». Si no diste el permiso de hora exacta, puede atrasarse unos minutos. Tócalo: abre en Hoy.
8. Marca todo antes de las 14:00. No llega el aviso de las 14:00.
9. Reinicia el teléfono. Los avisos siguen programados.
10. En Ajustes pon Avisos en «Apagados». No llega ninguno.
11. En Android 13 o más nuevo, niega el permiso de notificaciones. La app sigue normal y Ajustes lo explica.
12. Mira el widget en 4×2 celdas: la cifra, «Abrir» y la tarea deben verse completas. Si se corta, anota el modelo del teléfono.

## Qué ya verifica el CI

- Kotlin compila y pasan las pruebas JVM del widget (`testDebugUnitTest`).
- Se arman el APK de depuración y el de lanzamiento (R8 apagado).

## Qué cubren las pruebas de este repositorio

- `tests/resumenhoy.test.js`: el resumen del widget y las horas de los avisos.
- `tests/puenteandroid.test.js`: qué se guarda y qué se programa.
- `tests/android.test.js`: colores, tamaños, manifiesto y claves del widget.
- `tests/e2e/android.py`: la oferta de avisos y la sección de Ajustes con Capacitor simulado.
