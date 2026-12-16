#!/usr/bin/env bash
# Actualiza la app con el widget YA puesto: instala la versión anterior, pone el widget, instala encima la versión nueva y comprueba que carga.
# Uso: prueba-actualizacion.sh <apk-anterior> <apk-nuevo> <apk-de-pruebas>
set -u
VIEJO="$1"; NUEVO="$2"; PRUEBAS="$3"
PAQ=ec.appollo.app.prueba
RUNNER="$PAQ.test/androidx.test.runner.AndroidJUnitRunner"
CLASE=ec.appollo.app.WidgetActualizacionTest

fase() {
  local salida
  salida=$(adb shell am instrument -w -e fase "$1" -e class "$CLASE" "$RUNNER" 2>&1)
  echo "$salida"
  echo "$salida" | grep -q "^OK (" || { echo "::error title=Actualización del widget::la fase '$1' falló"; return 1; }
}

adb uninstall "$PAQ" >/dev/null 2>&1 || true
adb uninstall "$PAQ.test" >/dev/null 2>&1 || true
adb logcat -c
adb install -t "$VIEJO" || exit 1
adb install -t "$PRUEBAS" || exit 1
fase colocar || { adb logcat -d -t 3000 | grep -E "System.out|AppWidget|RemoteViews|AndroidRuntime|FATAL" | tail -120; exit 1; }
adb install -r -t "$NUEVO" || exit 1
sleep 5
fase comprobar || { adb logcat -d -t 4000 | grep -E "System.out|AppWidget|RemoteViews|AndroidRuntime|FATAL|WidgetHoy" | tail -200; exit 1; }
adb logcat -d -t 3000 | grep -E "System.out" | tail -60
echo "::notice title=Actualización del widget::el widget ya puesto cargó con su lista tras instalar la app nueva encima"
