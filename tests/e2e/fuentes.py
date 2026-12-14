"""Entrega B: pantalla «Fuentes y referencias» sin internet y botones «Fuente» junto a curvas, vacunas y labores.
Revisa también 16 px / 56 px / contraste 7:1 / sin desborde en 360 y 320 px. Uso: python3 tests/e2e/fuentes.py"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from util import CHICOS, DESBORDE, RECORTE, CONTRASTE_BAJO, SIN_NAN, nuevo_contexto, servidor, esperar, cumple

fallos = 0


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}"))
    if not cond: fallos += 1


CHICA = """() => [...document.querySelectorAll('#view *, #capas *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
  .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && parseFloat(getComputedStyle(e).fontSize) < 16; })
  .map(e => e.textContent.trim().slice(0, 24))"""


def recorrido(br, url, ancho):
    ctx = nuevo_contexto(br, viewport={"width": ancho, "height": 740})
    errores = []
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errores.append(str(e)))

    def medir(donde):
        pg.wait_for_timeout(300)
        for t in ("claro", "oscuro"):
            pg.evaluate(f"document.documentElement.setAttribute('data-tema', '{t}')")
            d = f"[{ancho}px {donde}/{t}]"
            # En la ficha del lote la cabecera y las pestañas miden 48 px (G4); todo lo demás sigue en 56.
            ficha = pg.evaluate("!!document.querySelector('#view .lt-pantalla')")
            chicos = [c for c in pg.evaluate(CHICOS) if "Archivo de respaldo" not in c["t"] and not (ficha and c["h"] >= 48 and c["t"] in ("Volver", "Más opciones", "Resumen", "Línea de tiempo", "Registros"))]
            check(f"{d} controles >= 56 px", not chicos, chicos[:6])
            check(f"{d} sin desborde", not pg.evaluate(DESBORDE))
            bajos = pg.evaluate(CONTRASTE_BAJO); check(f"{d} texto >= 7:1", not bajos, bajos[:6])
            cortados = pg.evaluate(RECORTE); check(f"{d} sin texto recortado", not cortados, cortados[:6])
            chica = pg.evaluate(CHICA); check(f"{d} texto >= 16 px", not chica, chica[:6])
        check(f"[{ancho}px {donde}] sin NaN/undefined", pg.evaluate(SIN_NAN))
        pg.evaluate("document.documentElement.setAttribute('data-tema', 'claro')")

    def ir(h):
        pg.evaluate(f"location.hash = '{h}'"); esperar(pg, f"location.hash === '{h}' && !!document.querySelector('#view .pantalla')", 5000)
        pg.wait_for_timeout(150)

    pg.goto(url); pg.wait_for_selector("#view .pantalla")
    pg.evaluate("""async () => { await DB.guardar('granja', Object.assign(await DB.obtener('granja','granja'), {nombre: 'Granja Sol', tipo: 'ambas'}));
      await DB.guardar('lotes', {id: 'LF', nombre: 'Rojas', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: hoyLocal(), edadLlegadaDias: 140, galpon: '', estado: 'activo'});
      await DB.guardar('vacunasPlan', {id: 'LF-v1', loteId: 'LF', vacunaId: 'v_oleo', nombre: 'Newcastle + Bronquitis + EDS (oleosa)', via: 'Inyectada', fechaPrevista: hoyLocal(), fechaAplicada: null}); }""")
    pg.reload(); pg.wait_for_selector("#view .pantalla")
    esperar(pg, "navigator.serviceWorker.ready.then(r => !!r.active)", 8000)
    pg.reload(); esperar(pg, "!!navigator.serviceWorker.controller", 5000)
    ctx.set_offline(True)

    ir("#/granja")
    check(f"[{ancho}px] Más tiene «Fuentes y referencias»", pg.locator("#view [data-ruta='#/fuentes']").count() == 1)
    medir("más")
    ir("#/fuentes")
    txt = pg.inner_text("#view")
    for t in ["Cuánto ponen y cuánto pesan", "Vacunas", "Remedios y días de retiro", "Normas de Ecuador", "Hy-Line International", "AGROCALIDAD", "Cobb-Vantress", "Aviagen", "no reemplaza al médico veterinario"]:
        check(f"[{ancho}px] Fuentes sin internet muestra «{t}»", t in txt)
    check(f"[{ancho}px] Fuentes muestra versión y fecha de los datos", pg.evaluate("pieVersion()") in txt)
    medir("fuentes")

    ir("#/lote/LF")
    botones = pg.locator("#view .fuente-btn")
    check(f"[{ancho}px] Resumen del lote: botón Fuente de la curva", botones.count() >= 1, botones.count())
    check(f"[{ancho}px] la curva cita Hy-Line 2025 sin tocar", "Hy-Line International, 2025" in botones.first.inner_text())
    medir("detalle con fuentes")
    pg.click("#lt-tab-tiempo"); pg.wait_for_selector("#view .pc-plan")
    check(f"[{ancho}px] Línea de tiempo: botón Fuente del calendario de vacunas", pg.locator("#view .fuente-btn").count() >= 1, pg.locator("#view .fuente-btn").count())
    pg.click("#lt-tab-resumen"); pg.wait_for_selector("#view .lt-cifra"); botones = pg.locator("#view .fuente-btn")
    botones.first.click(); pg.wait_for_selector(".hoja .fuente-hoja")
    check(f"[{ancho}px] la hoja dice de dónde sale la curva", "BRN STD ENG" in pg.inner_text(".hoja"))
    medir("hoja de fuente")
    pg.click(".hoja [data-ruta='#/fuentes']"); esperar(pg, "location.hash === '#/fuentes'", 3000)
    check(f"[{ancho}px] «Ver todas las fuentes» lleva a la pantalla", cumple(lambda: esperar(pg, "!!document.querySelector('#view .fuentes')", 4000)))
    check(f"[{ancho}px] sin errores de JavaScript", not errores, errores)
    ctx.close()


def main():
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        for ancho in (360, 320): recorrido(br, url, ancho)
        br.close()
    print("TODO OK" if not fallos else f"{fallos} fallo(s)")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
