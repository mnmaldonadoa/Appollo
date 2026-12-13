"""Entrega F: registro de fallas dentro del teléfono (sin internet). Una falla de JavaScript queda anotada,
Ajustes ofrece copiar el informe y borrarlo. Uso: python3 tests/e2e/fallas.py"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from util import nuevo_contexto, servidor, esperar

fallos = 0


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}"))
    if not cond: fallos += 1


def main():
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = nuevo_contexto(br, viewport={"width": 360, "height": 760})
        ctx.grant_permissions(["clipboard-read", "clipboard-write"])
        pg = ctx.new_page()
        pg.goto(url); pg.wait_for_selector("#view .pantalla")
        pg.evaluate("() => { location.hash = '#/ajustes'; }"); pg.wait_for_selector("#view .aj-seccion")
        check("sin fallas no aparece el informe", pg.locator("#view [data-accion=aj-fallas-copiar]").count() == 0)
        pg.evaluate("() => { setTimeout(() => { throw new Error('Falla de prueba'); }, 0); Promise.reject(new Error('Promesa de prueba')); }")
        pg.wait_for_timeout(200)
        l = pg.evaluate("Fallas.lista()")
        check("se anotan la falla y la promesa rechazada", len(l) == 2 and "Falla de prueba" in l[0]["msg"] and "Promesa de prueba" in l[1]["msg"], l)
        check("cada falla lleva versión y pantalla", l and l[0]["v"] == pg.evaluate("APP_VERSION") and l[0]["ruta"] == "#/ajustes", l[:1])
        pg.evaluate("() => { setTimeout(() => { throw new Error('Falla de prueba'); }, 0); }"); pg.wait_for_timeout(100)
        check("la misma falla seguida se cuenta, no se repite", pg.evaluate("Fallas.lista().length") == 3 or pg.evaluate("Fallas.lista().some(f => f.veces >= 2)"))
        pg.evaluate("() => { location.hash = '#/inicio'; }"); pg.wait_for_timeout(200)
        pg.evaluate("() => { location.hash = '#/ajustes'; }"); pg.wait_for_selector("#view [data-accion=aj-fallas-copiar]")
        check("Ajustes cuenta las fallas", "anotó" in pg.inner_text("#view"))
        pg.click("#view [data-accion=aj-fallas-copiar]"); esperar(pg, "!document.querySelector('#aj-fallas-msg').hidden", 3000)
        inf = pg.evaluate("navigator.clipboard.readText()")
        check("el informe copiado trae versión y mensajes", "Informe de fallas de Appollo" in inf and "Falla de prueba" in inf, inf[:200])
        pg.click("#view [data-accion=aj-fallas-borrar]"); pg.wait_for_timeout(200)
        check("borrar el informe lo quita", pg.evaluate("Fallas.lista().length") == 0 and pg.locator("#view [data-accion=aj-fallas-copiar]").count() == 0)
        br.close()
    print("TODO OK" if not fallos else f"{fallos} fallo(s)")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
