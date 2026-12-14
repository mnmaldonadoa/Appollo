"""Prueba e2e de las pantallas nuevas de la simulación de 100 usuarios, en 360 y 320 px, claro y oscuro:
controles >= 56 px, sin desborde, texto >= 7:1, sin texto recortado, sin NaN y sin errores de consola.
Recorre: lote que ya llegó (¿Ya aplicaste estas vacunas?), Rutina de hoy, registros con unidades,
sanidad con opciones, venta, detalle del lote, reportes con ventas, comparar genéticas, ajustes y la guía."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from util import CHICOS, CHICOS_48, DESBORDE, SIN_NAN, RECORTE, CONTRASTE_BAJO, nuevo_contexto, servidor, esperar

fallos = 0
errores = []


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}"))
    fallos += 0 if cond else 1


def recorrido(br, url, ancho):
    ctx = nuevo_contexto(br, viewport={"width": ancho, "height": 740})
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errores.append(f"[{ancho}] pageerror: {e}"))
    pg.on("console", lambda m: m.type in ("error", "warning") and errores.append(f"[{ancho}] console {m.type}: {m.text}"))

    def quieto():
        pg.wait_for_function("document.getAnimations().every(a => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity)", timeout=4000)

    def medir(donde, minimo=56):
        quieto()
        for t in ("claro", "oscuro"):
            pg.evaluate(f"document.documentElement.setAttribute('data-tema', '{t}')")
            d = f"[{ancho}px {donde}/{t}]"
            # En la ficha del lote la cabecera y las pestañas miden 48 px (G4); todo lo demás sigue en 56.
            ficha = pg.evaluate("!!document.querySelector('#view .lt-pantalla')")
            chicos = [c for c in pg.evaluate(CHICOS if minimo == 56 else CHICOS_48) if "Archivo de respaldo" not in c["t"]
                      and not (ficha and c["h"] >= 48 and c["t"] in ("Volver", "Más opciones", "Opciones", "Resumen", "Línea de tiempo", "Registros"))]
            check(f"{d} controles >= {minimo} px", not chicos, chicos[:6])
            check(f"{d} sin desborde horizontal", not pg.evaluate(DESBORDE))
            bajos = pg.evaluate(CONTRASTE_BAJO)
            check(f"{d} texto >= 7:1", not bajos, bajos[:6])
            cortados = pg.evaluate(RECORTE)
            check(f"{d} sin texto recortado", not cortados, cortados[:6])
        check(f"[{ancho}px {donde}] sin NaN/Infinity/undefined", pg.evaluate(SIN_NAN))
        pg.evaluate("document.documentElement.setAttribute('data-tema', 'claro')")

    def ir(h):
        pg.evaluate(f"location.hash = '{h}'"); pg.wait_for_function(f"location.hash === '{h}'")
        pg.wait_for_selector("#view .pantalla, #view .vista-error"); pg.wait_for_timeout(150)

    def hoja(tipo):   # «Otros registros» de la pantalla Registrar: sanidad y venta
        pg.evaluate("() => ACCIONES.registrar(document.body)"); pg.click("#view .reg-otros")
        pg.click(f".hoja [data-tipo={tipo}]" if tipo != "venta" else ".hoja .reg-venta-btn")
        pg.wait_for_selector(".hoja .reg-guardar")

    def teclado(tipo):   # lo diario: la pantalla con teclado
        lote_id = pg.evaluate("DB.listar('lotes').then(l => l[0].id)")
        pg.evaluate("(r) => { location.hash = r; }", f"#/registrar/{lote_id}/{tipo}"); pg.wait_for_selector("#view .reg-tecla")

    def guardar_teclado():
        pg.click("#view .reg-principal")
        pg.wait_for_selector(".avisito button"); pg.wait_for_selector(".avisito", state="detached", timeout=9000)

    def guardar():
        pg.click(".hoja [data-accion=reg-guardar]")
        esperar(pg, "!document.querySelector('.hoja-capa')", 4000)
        pg.wait_for_selector("#toast", state="hidden", timeout=9000)  # la barra del Deshacer es una animación

    # Bienvenida y lote que ya llegó hace 60 días (postura)
    pg.goto(url); pg.wait_for_selector("#view .bienvenida")
    pg.fill("#bv-nombre", "Granja Prueba"); pg.click("#view [data-accion=bv-siguiente]")
    pg.click("#view [data-accion=bv-tipo][data-tipo=postura]"); pg.click("#view [data-accion=bv-crear]")
    pg.wait_for_selector("#view .nuevo-lote")
    medir("nuevo lote: genética")
    pg.click("#view [data-accion=nl-genetica][data-id='hyline-brown']")
    pg.fill("#nl-aves", "300")
    pg.click("#view [data-accion=nl-modo][data-modo=fecha]")
    pg.fill("#nl-fecha", pg.evaluate("(() => { const d = new Date(); d.setDate(d.getDate() - 60); return hoyLocal(d); })()"))
    pg.fill("#nl-edad-llegada", "1")
    medir("nuevo lote: aves y edad")
    pg.click("#view [data-accion=nl-siguiente]"); pg.wait_for_selector("#view [data-accion=nl-plan-siguiente]")
    check(f"[{ancho}px] lote que ya llegó pregunta por las vacunas", pg.locator("#view .nl-previas").count() == 1)
    pg.click("#view [data-accion=nl-previas-todas]")
    medir("nuevo lote: plan y vacunas previas")
    pg.click("#view [data-accion=nl-plan-siguiente]")
    pg.locator("#view [data-accion=nl-altitud]").nth(3).click()
    medir("nuevo lote: altitud")
    pg.click("#view [data-accion=nl-crear]")
    pg.wait_for_function("location.hash.startsWith('#/lote/')", timeout=5000)

    ir("#/hoy"); pg.wait_for_selector("#view .hoy-protagonista", timeout=6000)
    check(f"[{ancho}px] Hoy muestra la rutina del lote nuevo", pg.locator("#view label.hoy-tarea input").count() > 0)
    medir("hoy con rutina")

    # Registros con unidades y opciones
    teclado("alimento"); pg.click("#view [data-unidad=saco]"); medir("alimento en sacos", minimo=48)
    pg.click("#view [data-tecla='1']"); guardar_teclado()
    teclado("peso"); [pg.click(f"#view [data-tecla='{d}']") for d in "1500"]
    pg.click("#view .reg-otra"); medir("peso con muestra", minimo=48); guardar_teclado()
    hoja("sanidad")
    if pg.locator(".hoja [data-accion=reg-enf]").count():
        pg.locator(".hoja [data-accion=reg-enf]").first.click()
        if pg.locator(".hoja [data-accion=reg-prod]").count(): pg.locator(".hoja [data-accion=reg-prod]").first.click()
    medir("sanidad con opciones"); pg.keyboard.press("Escape"); esperar(pg, "!document.querySelector('.hoja-capa')", 4000)
    hoja("venta"); pg.fill("#reg-valor", "3"); pg.fill("#reg-precio", "3,5"); pg.dispatch_event("#reg-precio", "input")
    medir("venta de huevos"); guardar()
    hoja("venta"); pg.click(".hoja [data-accion=reg-venta-que][data-que=aves]"); medir("venta de aves")
    pg.fill("#reg-valor", "2"); pg.fill("#reg-precio", "8"); guardar()

    lote = pg.evaluate("DB.listar('lotes').then(l => l[0].id)")
    ir(f"#/lote/{lote}"); pg.wait_for_selector("#view .lt-pantalla"); medir("detalle del lote con ventas")
    pg.click("#lt-tab-registros"); pg.wait_for_selector("#view .lt-registros")
    check(f"[{ancho}px] Registros del lote muestra la venta", "Venta" in pg.inner_text("#view .lt-registros"))
    medir("registros del lote con ventas")
    ir("#/reportes"); pg.wait_for_selector("#view .rep-cifras")
    check(f"[{ancho}px] reportes muestran Ventas", "ventas" in pg.inner_text("#view .rep-cifras").lower())
    medir("reportes con ventas")
    ir("#/ajustes"); medir("ajustes")
    # Animaciones del paisaje: el interruptor de Ajustes las apaga y enciende (y se recuerda)
    corriendo = "() => document.getAnimations().some(a => a.playState === 'running' && a.effect.getTiming().iterations === Infinity)"
    pg.click("#view [data-accion=aj-animar][data-valor=no]")
    check(f"[{ancho}px] Ajustes: animaciones apagadas", pg.evaluate("document.documentElement.dataset.animar") == "no"
          and pg.evaluate("localStorage.getItem('appollo.v2.animar')") == "no")
    # El paisaje solo sale en la bienvenida y en el vacío de Hoy: se mira en una granja nueva, sin lotes.
    ctx2 = nuevo_contexto(br, viewport={"width": ancho, "height": 740}); p2 = ctx2.new_page()
    p2.goto(url + "#/lotes"); p2.wait_for_selector("#view .pantalla", timeout=6000)
    p2.evaluate("() => { const g = {id: 'granja', nombre: 'Granja Prueba', tipo: 'postura', altitud: 0, tema: 'auto'}; return DB.guardar('granja', g).then(() => { App.estado.granja = g; }); }")
    p2.evaluate("location.hash = '#/ajustes'"); p2.wait_for_selector("#view .ajustes", timeout=6000)
    p2.click("#view [data-accion=aj-animar][data-valor=no]")
    p2.evaluate("location.hash = '#/hoy'"); p2.wait_for_selector("#view .hoy-escena .paisaje", timeout=6000)
    check(f"[{ancho}px] paisaje quieto con animaciones apagadas", not p2.evaluate(corriendo))
    p2.evaluate("location.hash = '#/ajustes'"); p2.wait_for_selector("#view .ajustes"); p2.click("#view [data-accion=aj-animar][data-valor=si]")
    p2.evaluate("location.hash = '#/hoy'"); p2.wait_for_selector("#view .hoy-escena .paisaje", timeout=6000)
    check(f"[{ancho}px] paisaje en movimiento con animaciones encendidas", p2.evaluate(corriendo))
    ctx2.close()
    ir("#/ajustes"); pg.click("#view [data-accion=aj-animar][data-valor=si]")

    # Planificar: proyección y comparar
    ir("#/plan/genetica"); pg.click("#view [data-accion=plan-genetica][data-id=hyline-brown]")
    ir("#/plan/proyeccion")
    if pg.locator("#plan-cmp").count():
        pg.select_option("#plan-cmp", "lohmann-brown"); pg.wait_for_selector("#view .plan-cmp-tabla")
    check(f"[{ancho}px] proyección con comparación", pg.locator("#view .plan-cmp-tabla").count() == 1)
    medir("proyección con comparación")
    ctx.close()

    # Guía del primer uso (globos de driver.js) en Hoy
    ctx = nuevo_contexto(br, guia=True, viewport={"width": ancho, "height": 740})
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errores.append(f"[{ancho}] guía pageerror: {e}"))
    pg.goto(url); pg.wait_for_selector("#view .bienvenida")
    pg.fill("#bv-nombre", "Granja"); pg.click("#view [data-accion=bv-siguiente]")
    pg.click("#view [data-accion=bv-tipo][data-tipo=postura]"); pg.click("#view [data-accion=bv-crear]")
    pg.wait_for_selector("#view .nuevo-lote"); pg.click("#view [data-accion=nl-genetica][data-id='hyline-brown']")
    pg.fill("#nl-aves", "20"); pg.fill("#nl-edad", "140"); pg.click("#view [data-accion=nl-siguiente]")
    pg.click("#view [data-accion=nl-plan-siguiente]"); pg.locator("#view [data-accion=nl-altitud]").first.click()
    pg.click("#view [data-accion=nl-crear]")
    pg.wait_for_function("location.hash.startsWith('#/lote/')", timeout=5000)
    ir("#/hoy")
    try: pg.wait_for_selector(".driver-popover.guia", timeout=4000); hay = True
    except Exception: hay = False
    check(f"[{ancho}px] la guía aparece la primera vez", hay)
    if hay:
        for i in range(5):  # 2 globos de la pantalla + los 3 destinos de la barra
            caja = pg.evaluate("(() => { const r = document.querySelector('.driver-popover').getBoundingClientRect(); return [r.left, r.right, innerWidth]; })()")
            check(f"[{ancho}px] globo {i + 1} dentro de la pantalla", caja[0] >= 0 and caja[1] <= caja[2] + 0.5, caja)
            pg.locator(".driver-popover-next-btn").click(); pg.wait_for_timeout(350)
        check(f"[{ancho}px] la guía termina y no vuelve", pg.locator(".driver-popover").count() == 0
              and pg.evaluate("localStorage.getItem('appollo.v2.guiaVista')") is not None)
    ctx.close()


def main():
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        for ancho in (360, 320):
            recorrido(br, url, ancho)
        br.close()
    check("sin errores de consola ni de página", not errores, errores[:5])
    print("TODO OK" if not fallos else f"{fallos} FALLOS")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
