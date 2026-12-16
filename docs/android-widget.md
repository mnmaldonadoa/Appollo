# Widget y avisos en el teléfono

Esto solo se puede probar en un teléfono Android. Pásalo con el APK `Appollo-apk` del último flujo «Compilar APK de Appollo».

1. El APK de prueba se instala como una app aparte, **Appollo prueba**, junto a tu Appollo (no la reemplaza ni toca sus datos). Para ver tus lotes ahí: en tu Appollo de siempre, Ajustes → Exportar respaldo; en Appollo prueba, Ajustes → Importar respaldo. Desde ahora cada APK de prueba se instala encima del anterior (la firma es fija, está en `android/app/debug.keystore`); si Android dice «App no instalada», es porque el que tenías se instaló con otra firma: desinstala solo **Appollo prueba**.
2. Quita de la pantalla de inicio el widget viejo («Hoy en Appollo», el que se ve oscuro con «tareas pendientes» y una sola línea). Mantén pulsada la pantalla, elige Widgets y pon **«Hoy en Appollo (prueba)»**. Debe verse Pipa, la cifra de tareas y la lista de tareas, de la más a la menos importante. Cada fila lleva el **número de prioridad** (insignia dibujada), el **ícono de la actividad** y una **frase corta** («Tomar temperatura», «Retirar aves muertas», «Limpiar bebederos»). Lo urgente va primero, con el número rojo y el texto en rojo (el lector de pantalla dice «Urgente»); luego lo que pide atención (número ámbar). Con una alerta urgente Pipa se ve preocupada; con todo hecho, dormida.
3. Marca una tarea en la app y sal. En pocos segundos la cifra del widget baja.
4. Con la app en otra pantalla, toca el widget. Abre en Hoy.
5. Pon el tema oscuro del sistema. El widget no cambia: es una tarjeta crema con contorno marrón, igual que las ilustraciones de la app, y se lee bien.
6. Cambia la fecha del teléfono a mañana. En 30 minutos como máximo el widget dice «Abre Appollo para ver tus tareas». Nunca la cifra de ayer.
7. Avisos: en Hoy acepta «Avisarme». Pon la hora del teléfono en 5:58 y cierra la app. A las 6:00 llega «Tareas de hoy». Si no diste el permiso de hora exacta, puede atrasarse unos minutos. Tócalo: abre en Hoy.
8. Marca todo antes de las 14:00. No llega el aviso de las 14:00.
9. Reinicia el teléfono. Los avisos siguen programados.
10. En Ajustes pon Avisos en «Apagados». No llega ninguno.
11. En Android 13 o más nuevo, niega el permiso de notificaciones. La app sigue normal y Ajustes lo explica.
12. El widget nace de 4×4 celdas y muestra tantas tareas como quepan (unas 4 a 5 al inicio, unas 9 si lo estiras a 4×6; hasta 12, y se desliza si hay más). Achicado a 4×2 se ve la primera. Si algo se corta, anota el modelo del teléfono.

## Qué ya verifica el CI

- Abre el APK ya compilado y comprueba el paquete (`ec.appollo.app.prueba`), que hay un solo widget registrado, que el layout nuevo (9 textos y la imagen de Pipa) y las imágenes de Pipa están dentro, y publica la firma y el SHA-256 del APK en las anotaciones de la ejecución.
- Kotlin compila y pasan las pruebas JVM del widget (`testDebugUnitTest`).
- Se arman el APK de depuración y el de lanzamiento (R8 apagado).

## Qué cubren las pruebas de este repositorio

- `tests/resumenhoy.test.js`: el resumen del widget y las horas de los avisos.
- `tests/puenteandroid.test.js`: qué se guarda y qué se programa.
- `tests/android.test.js`: colores, tamaños, manifiesto y claves del widget.
- `tests/e2e/android.py`: la oferta de avisos y la sección de Ajustes con Capacitor simulado.

## Las imágenes de Pipa

El widget no puede dibujar el SVG de la app, así que usa cuatro PNG (`pipa_normal`, `pipa_alerta`, `pipa_descanso`, `pipa_busca`) en
`android/app/src/main/res/drawable-nodpi/`. Se generan con `python3 build.py && python3 tools/gen_pipa_widget.py` a partir de `MascotaSvg`.
La lista la arma la app en `resumenHoy` (campo `tareas`, hasta 12, urgentes primero, cada una con `corto`, la frase de hasta 22 letras, e `icono`, la clave de escena). El widget es una colección (`WidgetHoyServicio`) y muestra las que caben. Los íconos de actividad (`ic_widget_*.png`) y las insignias de número (`num_u|a|n_1..12.png`) y `IconosWidget.kt` se generan con `python3 build.py && python3 tools/gen_iconos_widget.py`.
