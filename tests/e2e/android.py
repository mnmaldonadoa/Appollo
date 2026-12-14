"""G6 Task 2: el puente a Android. En navegador no hay llamadas ni errores; con un Capacitor simulado (MOCK_ANDROID)
Hoy escribe el resumen en Preferences, programa los avisos (inexactos si falta el permiso de hora exacta)
y tocar un aviso lleva a Hoy. Uso: python3 build.py && python3 tests/e2e/android.py"""
import json, sys
from datetime import datetime
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from util import nuevo_contexto, servidor, esperar, registrar_dia, MOCK_ANDROID, CHICOS_48, CHICAS_16, DESBORDE, CONTRASTE_BAJO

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
        # permiso de Android retirado: no se programa ni se pide
        pg.evaluate("() => { window.__resp['LocalNotifications.checkPermissions'] = {display: 'denied'}; window.__nativo.length = 0; }")
        pg.evaluate("async () => { await DB.guardar('registros', {id: 'zz', loteId: 'L1', fecha: hoyLocal(), tipo: 'mortalidad', datos: {cantidad: 1}, creado: hoyLocal()}); App.actualizarAlertas(); }")
        pg.wait_for_timeout(1500)
        check("sin permiso de Android: no se programa y no se pide", not pg.evaluate("window.__nativo.some(x => x.m === 'schedule' || x.m === 'requestPermissions')"))
        pg.evaluate("window.__resp['LocalNotifications.checkPermissions'] = {display: 'granted'}")
        # tocar un aviso lleva a Hoy
        pg.evaluate("location.hash = '#/granja'"); pg.wait_for_selector("#view .pantalla")
        pg.evaluate("window.__oyentes.find(o => o.m === 'addListener').cb({actionId: 'tap', notification: {extra: {ruta: '#/lotes'}}})")
        esperar(pg, "location.hash === '#/hoy'", 3000)
        check("tocar un aviso lleva a Hoy", True)
        check("APK simulado: ningún error de página", not errores, errores)
        ctx.close()

        # (c) oferta de avisos en Hoy y sección Avisos en Ajustes (360 y 320, claro y oscuro)
        OFERTA = "document.querySelector('.hoy-oferta-avisos')"
        TEXTOS = ["Avisos de tareas", "Te aviso a las 6:00 y a las 14:00 si quedan tareas.", "Avisarme", "Ahora no"]
        for ancho, alto in ((360, 760), (320, 700)):
            for tema in ("claro", "oscuro"):
                ctx = nuevo_contexto(br, viewport={"width": ancho, "height": alto})
                ctx.add_init_script(MOCK_ANDROID)
                errores = []
                pg = ctx.new_page(); pg.on("pageerror", lambda e: errores.append(str(e)))
                pg.goto(url); pg.wait_for_selector("#view .pantalla")
                pg.evaluate(LOTE); pg.evaluate(f"document.documentElement.setAttribute('data-tema', '{tema}')")
                pg.evaluate("location.hash = '#/hoy'"); pg.reload(); pg.wait_for_selector("#view .hoy-pantalla")
                pg.evaluate(f"document.documentElement.setAttribute('data-tema', '{tema}')")
                d = f"[{ancho}/{tema}] "
                esperar(pg, OFERTA, 4000)
                t = pg.evaluate(OFERTA + ".innerText")
                check(d + "Hoy: la fila de avisos con los textos exactos", all(x in t for x in TEXTOS), t)
                check(d + "Hoy: la oferta va debajo de la protagonista", pg.evaluate("!!document.querySelector('.hoy-protagonista + .hoy-oferta-avisos')"))
                check(d + "Hoy con oferta: texto >= 16 px, toques >= 48 px, sin desborde, contraste 7:1",
                      not pg.evaluate(CHICAS_16) and not pg.evaluate(CHICOS_48) and not pg.evaluate(DESBORDE) and not pg.evaluate(CONTRASTE_BAJO),
                      [pg.evaluate(CHICAS_16), pg.evaluate(CHICOS_48), pg.evaluate(CONTRASTE_BAJO)])
                if (ancho, tema) == (360, "claro"):
                    pg.evaluate("window.__nativo.length = 0; window.__resp['LocalNotifications.requestPermissions'] = {display: 'granted'}")
                    pg.click(".hoy-oferta-avisos [data-accion='avisos-si']")
                    esperar(pg, "!document.querySelector('.hoy-oferta-avisos')", 3000)
                    check(d + "«Avisarme»: guarda 'si'", pg.evaluate("localStorage['appollo.v2.avisos']") == "si")
                    check(d + "«Avisarme»: pide permiso y crea el canal", pg.evaluate("window.__nativo.some(x => x.m === 'requestPermissions') && window.__nativo.some(x => x.m === 'createChannel')"))
                    check(d + "«Avisarme»: avisito «Avisos encendidos»", "Avisos encendidos" in pg.evaluate("document.querySelector('.avisito') ? document.querySelector('.avisito').innerText : ''"))
                    esperar(pg, "window.__nativo.some(x => x.m === 'schedule')", 6000)
                    check(d + "«Avisarme»: a los 800 ms se programan los avisos", True)
                    pg.reload(); pg.wait_for_selector("#view .hoy-pantalla"); pg.wait_for_timeout(600)
                    check(d + "recargar: la fila no vuelve", not pg.evaluate(OFERTA))
                    # permiso negado
                    pg.evaluate("localStorage.removeItem('appollo.v2.avisos'); window.__resp['LocalNotifications.requestPermissions'] = {display: 'denied'}")
                    pg.reload(); pg.wait_for_selector("#view .hoy-pantalla"); esperar(pg, OFERTA, 4000)
                    pg.click(".hoy-oferta-avisos [data-accion='avisos-si']")
                    esperar(pg, "!document.querySelector('.hoy-oferta-avisos')", 3000)
                    check(d + "permiso negado: guarda 'no' y avisa", pg.evaluate("localStorage['appollo.v2.avisos']") == "no"
                          and "Android no dio permiso. Puedes cambiarlo en los ajustes del teléfono." in pg.evaluate("document.querySelector('.avisito').innerText"))
                    # Ahora no
                    pg.evaluate("localStorage.removeItem('appollo.v2.avisos'); window.__nativo.length = 0")
                    pg.reload(); pg.wait_for_selector("#view .hoy-pantalla"); esperar(pg, OFERTA, 4000)
                    pg.click(".hoy-oferta-avisos [data-accion='avisos-no']")
                    esperar(pg, "!document.querySelector('.hoy-oferta-avisos')", 3000)
                    check(d + "«Ahora no»: guarda 'no' y no pide permiso", pg.evaluate("localStorage['appollo.v2.avisos']") == "no"
                          and not pg.evaluate("window.__nativo.some(x => x.m === 'requestPermissions')"))
                    pg.wait_for_timeout(300)
                    check(d + "foco: tras cerrar la oferta el foco sigue en la vista", pg.evaluate("document.activeElement && document.activeElement !== document.body && document.querySelector('#view').contains(document.activeElement)"))
                # Ajustes
                pg.evaluate("localStorage['appollo.v2.avisos'] = 'si'; window.__resp['LocalNotifications.checkExactNotificationSetting'] = {exact_alarm: 'denied'}")
                pg.evaluate("location.hash = '#/ajustes'"); pg.wait_for_selector("#view .ajustes")
                esperar(pg, "document.querySelector('[data-accion=aj-avisos-exacto]')", 4000)
                tj = pg.evaluate("document.querySelector('#view').innerText")
                check(d + "Ajustes: sección Avisos con sus textos", all(x in tj for x in ["Avisos de tareas", "A las 6:00 y a las 14:00, solo si quedan tareas.", "Android puede atrasar los avisos unos minutos.", "Avisar a la hora exacta"]))
                check(d + "Ajustes: «Encendidos» marcado", pg.evaluate("document.querySelector('[data-accion=aj-avisos][data-valor=si]').getAttribute('aria-pressed')") == "true")
                check(d + "Ajustes: texto >= 16 px, toques >= 48 px, sin desborde, contraste 7:1",
                      not pg.evaluate(CHICAS_16) and not [x for x in pg.evaluate(CHICOS_48) if x["t"] != "Archivo de respaldo"] and not pg.evaluate(DESBORDE) and not pg.evaluate(CONTRASTE_BAJO),
                      [pg.evaluate(CHICAS_16), pg.evaluate(CHICOS_48), pg.evaluate(CONTRASTE_BAJO)])
                if (ancho, tema) == (360, "claro"):
                    pg.evaluate("window.__nativo.length = 0")
                    pg.click("[data-accion=aj-avisos-exacto]")
                    esperar(pg, "window.__nativo.some(x => x.m === 'changeExactNotificationSetting')", 3000)
                    check(d + "«Avisar a la hora exacta» abre el ajuste de Android", True)
                    pg.evaluate("window.__nativo.length = 0")
                    pg.click("[data-accion=aj-avisos][data-valor=no]")
                    esperar(pg, "window.__nativo.some(x => x.m === 'cancel')", 3000)
                    ids = pg.evaluate("window.__nativo.filter(x => x.m === 'cancel')[0].o.notifications.map(n => n.id)")
                    check(d + "«Apagados»: cancela los 4 ids y guarda 'no'", sorted(ids) == [601, 602, 1401, 1402] and pg.evaluate("localStorage['appollo.v2.avisos']") == "no", ids)
                    check(d + "«Apagados»: ya no sale el botón de hora exacta", not pg.evaluate("document.querySelector('[data-accion=aj-avisos-exacto]')"))
                    # encender con permiso negado: se queda en Apagados con la explicación
                    pg.evaluate("window.__resp['LocalNotifications.requestPermissions'] = {display: 'denied'}")
                    pg.click("[data-accion=aj-avisos][data-valor=si]")
                    esperar(pg, "document.body.innerText.includes('Ábrelo en los ajustes del teléfono, Apps, Appollo, Notificaciones.')", 3000)
                    check(d + "encender sin permiso: queda «Apagados» y explica", pg.evaluate("document.querySelector('[data-accion=aj-avisos][data-valor=no]').getAttribute('aria-pressed')") == "true"
                          and "Android no dio permiso. Ábrelo en los ajustes del teléfono, Apps, Appollo, Notificaciones." in pg.evaluate("document.querySelector('#view').innerText"))
                check(d + "ningún error de página", not errores, errores)
                ctx.close()

        # (d) la oferta y la sección no existen sin Capacitor; sin lotes activos no hay oferta
        ctx = nuevo_contexto(br, viewport={"width": 360, "height": 740})
        pg = ctx.new_page()
        pg.goto(url); pg.wait_for_selector("#view .pantalla"); pg.evaluate(LOTE); pg.reload(); pg.wait_for_selector("#view .pantalla")
        pg.evaluate("location.hash = '#/hoy'"); pg.wait_for_selector("#view .hoy-pantalla"); pg.wait_for_timeout(500)
        check("navegador: Hoy sin la oferta de avisos", not pg.evaluate(OFERTA) and "Avisos de tareas" not in pg.evaluate("document.querySelector('#view').innerText"))
        pg.evaluate("location.hash = '#/ajustes'"); pg.wait_for_selector("#view .ajustes"); pg.wait_for_timeout(500)
        check("navegador: Ajustes sin la sección Avisos", "Avisos de tareas" not in pg.evaluate("document.querySelector('#view').innerText") and not pg.evaluate("document.querySelector('[data-accion=aj-avisos]')"))
        ctx.close()
        ctx = nuevo_contexto(br, viewport={"width": 360, "height": 740}); ctx.add_init_script(MOCK_ANDROID)
        pg = ctx.new_page()
        pg.goto(url); pg.wait_for_selector("#view .pantalla"); pg.evaluate("location.hash = '#/hoy'"); pg.wait_for_timeout(800)
        check("APK sin lotes: Hoy sin la oferta", not pg.evaluate(OFERTA))
        ctx.close()

        # (e) un fallo síncrono del puente no apaga la insignia de la barra
        ctx = nuevo_contexto(br, viewport={"width": 360, "height": 740}); ctx.add_init_script(MOCK_ANDROID)
        pg = ctx.new_page()
        pg.goto(url); pg.wait_for_selector("#view .pantalla"); pg.evaluate(LOTE); pg.reload(); pg.wait_for_selector("#view .hoy-pantalla")
        pg.evaluate("async () => { await DB.guardar('registros', {id: 'mm', loteId: 'L1', fecha: hoyLocal(), tipo: 'mortalidad', datos: {cantidad: 20}, creado: hoyLocal()}); }")
        pg.evaluate("() => { const i = document.createElement('span'); i.id = 'nav-insignia'; i.hidden = true; document.body.appendChild(i); }")  # la barra ya no lleva insignia: se simula para medir el conteo
        pg.evaluate("App.actualizarAlertas()"); pg.wait_for_timeout(300)
        antes = pg.evaluate("App.actualizarAlertas()")
        pg.evaluate("() => { AppolloUI.android.nativo = () => { throw new Error('falla del puente'); }; }")
        despues = pg.evaluate("App.actualizarAlertas()")
        check("el puente que falla no pone la insignia en cero", antes > 0 and despues == antes, (antes, despues))
        ctx.close()
        br.close()
    print("FALLOS:", fallos); sys.exit(1 if fallos else 0)


main()
