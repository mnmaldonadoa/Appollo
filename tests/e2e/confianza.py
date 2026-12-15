"""Entrega A (confianza): aviso del veterinario, versión y fecha de los datos a la vista, y el interruptor
de animaciones apaga todo el movimiento. Uso: python3 tests/e2e/confianza.py (después de npm run build)."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from util import nuevo_contexto, servidor, esperar

fallos = 0
VET = "no reemplaza al médico veterinario"


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}"))
    if not cond: fallos += 1


def main():
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = nuevo_contexto(br, viewport={"width": 360, "height": 760})
        errores = []
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(url); pg.wait_for_selector("#bv-nombre")
        pg.fill("#bv-nombre", "Granja Sol"); pg.click("[data-accion=bv-siguiente]")
        pg.wait_for_selector("[data-accion=bv-crear]")
        check("bienvenida: aviso del veterinario", VET in pg.inner_text("#view"))
        version = pg.evaluate("APP_VERSION")
        pg.evaluate("location.hash = '#/ajustes'"); esperar(pg, "!!document.querySelector('#view .aj-acerca-version')", 5000)
        txt = pg.inner_text("#view")
        check("Ajustes: versión y fecha de los datos", f"Versión {version}" in txt and "Datos técnicos revisados en" in txt, txt[-300:])
        check("Ajustes: aviso del veterinario", VET in txt)
        # Interruptor apagado: nada se mueve en ninguna parte (ni transiciones de botones ni entrada de pantalla).
        pg.click("#view [data-accion=aj-animar][data-valor=no]")
        check("reducirMovimiento() obedece al interruptor", pg.evaluate("reducirMovimiento()"))
        pg.evaluate("location.hash = '#/inicio'"); esperar(pg, "document.querySelector('#view').children.length > 0", 5000)
        pg.wait_for_timeout(100)
        check("con animaciones apagadas no corre ninguna animación", pg.evaluate("document.getAnimations().length") == 0,
              pg.evaluate("document.getAnimations().map(a => a.animationName || a.constructor.name)"))
        check("con animaciones apagadas los botones no tienen transición",
              pg.evaluate("[...document.querySelectorAll('.btn, .nav-item')].every(b => getComputedStyle(b).transitionDuration.split(',').every(d => parseFloat(d) === 0))"))
        pg.evaluate("location.hash = '#/ajustes'"); esperar(pg, "!!document.querySelector('#view [data-accion=aj-animar]')", 5000)
        pg.click("#view [data-accion=aj-animar][data-valor=si]")
        check("encendidas otra vez, reducirMovimiento() es falso", not pg.evaluate("reducirMovimiento()"))
        check("sin errores de JavaScript", not errores, errores)
        br.close()
    print("TODO OK" if not fallos else f"{fallos} fallo(s)")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
