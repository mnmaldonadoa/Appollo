"""G6 Task 2: el puente a Android. En navegador no hay llamadas ni errores; con un Capacitor simulado (MOCK_ANDROID)
Hoy escribe el resumen en Preferences, programa los avisos (inexactos si falta el permiso de hora exacta)
y tocar un aviso lleva a Hoy. Uso: python3 build.py && python3 tests/e2e/android.py"""
import json, sys
from datetime import datetime
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from util import nuevo_contexto, servidor, esperar, registrar_dia, MOCK_ANDROID

fallos = 0


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}"))
    if not cond: fallos += 1


LOTE = """async () => { await DB.guardar('granja', Object.assign(await DB.obtener('granja', 'granja'), {nombre: 'Granja Peña', tipo: 'postura'})); await DB.guardar('lotes', {id: 'L1', nombre: 'Lote uno', genetica: 'isa-brown', avesInicio: 50, fechaLlegada: new Date(Date.now() - 20 * 864e5).toISOString().slice(0, 10), edadLlegadaDias: 0, estado: 'activo'}); }"""
SETS = "window.__nativo.filter(x => x.p === 'Preferences' && x.m === 'set').map(x => JSON.parse(x.o.value))"


def main():
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        # (a) navegador: sin Capacitor nativo
        ctx = nuevo_contexto(br, viewport={"width": 360, "height": 740})
        errores = []
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(url); pg.wait_for_selector("#view .pantalla")
        pg.evaluate(LOTE); pg.reload(); pg.wait_for_selector("#view .pantalla")
        for r in ("#/hoy", "#/ajustes"):
            pg.evaluate("(r) => { location.hash = r; }", r); pg.wait_for_timeout(1200)
        check("navegador: Capacitor.isNativePlatform() es false", pg.evaluate("!window.Capacitor || window.Capacitor.isNativePlatform() === false"))
        check("navegador: ningún error de página", not errores, errores)
        ctx.close()

        # (b) APK simulado
        ctx = nuevo_contexto(br, viewport={"width": 360, "height": 740})
        ctx.add_init_script(MOCK_ANDROID)
        errores = []
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(url); pg.wait_for_selector("#view .pantalla")
        check("APK simulado: Capacitor dice nativo", pg.evaluate("window.Capacitor.isNativePlatform() === true"))
        pg.evaluate(LOTE); pg.reload(); pg.wait_for_selector("#view .pantalla")
        hoy = datetime.now().strftime("%Y-%m-%d")
        pg.evaluate("location.hash = '#/hoy'")
        esperar(pg, SETS + ".some(r => r.pendientes > 0)", 6000)
        r0 = pg.evaluate(SETS)[-1]
        check("Preferences.set con el resumen de hoy", r0["pendientes"] > 0 and r0["fecha"] in (hoy, pg.evaluate("hoyLocal(new Date())")), r0)
        pg.evaluate("window.__nativo.length = 0")
        pg.wait_for_selector("#view .hoy-pantalla")
        # anotar los huevos de hoy: la tarea queda hecha y el resumen baja
        registrar_dia(pg, "huevos", 40)
        esperar(pg, SETS + ".some(r => r.pendientes < " + str(r0["pendientes"]) + ")", 6000)
        check("al hacer una tarea, nuevo set con menos pendientes", True)
        # avisos activados, hora exacta negada
        pg.evaluate("""() => { localStorage['appollo.v2.avisos'] = 'si'; window.__resp['LocalNotifications.checkExactNotificationSetting'] = {exact_alarm: 'denied'}; window.__nativo.length = 0; }""")
        pg.evaluate("App.actualizarAlertas()")
        esperar(pg, "window.__nativo.some(x => x.p === 'LocalNotifications' && x.m === 'schedule')", 6000)
        sch = pg.evaluate("window.__nativo.filter(x => x.m === 'schedule')[0].o.notifications")
        check("schedule con ids de aviso", sch and all(n["id"] in (601, 602, 1401, 1402) for n in sch), sch)
        horas = pg.evaluate("window.__nativo.filter(x => x.m === 'schedule')[0].o.notifications.map(n => new Date(n.schedule.at).getHours())")
        check("avisos a las 6 o a las 14 (hora local)", all(h in (6, 14) for h in horas), horas)
        check("hora exacta negada: isExactNotification false y nunca se abre la pantalla de alarmas",
              all(n["isExactNotification"] is False for n in sch) and not pg.evaluate("window.__nativo.some(x => x.m === 'changeExactNotificationSetting')"))
        # tocar un aviso lleva a Hoy
        pg.evaluate("location.hash = '#/granja'"); pg.wait_for_selector("#view .pantalla")
        pg.evaluate("window.__oyentes.find(o => o.m === 'addListener').cb({actionId: 'tap', notification: {extra: {ruta: '#/lotes'}}})")
        esperar(pg, "location.hash === '#/hoy'", 3000)
        check("tocar un aviso lleva a Hoy", True)
        check("APK simulado: ningún error de página", not errores, errores)
        ctx.close()
        br.close()
    print("FALLOS:", fallos); sys.exit(1 if fallos else 0)


main()
