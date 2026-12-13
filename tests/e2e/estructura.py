"""Estructura nueva (G1 y G2): aviso con Deshacer, rutas y Hoy. Uso: python3 tests/e2e/estructura.py (después de npx vite build y python3 build.py)."""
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


def aviso_deshacer(pg):
    """Task 3: un único aviso fijo con Deshacer."""
    pg.evaluate("() => { window.llamadas = 0; AppolloUI.avisar('Alimento marcado', () => { window.llamadas++; }); }")
    esperar(pg, "!!document.querySelector('.avisito')", 2000)
    check("el aviso muestra el texto", pg.inner_text(".avisito") .startswith("Alimento marcado"))
    check("el aviso es role=status", pg.get_attribute(".avisito", "role") == "status")
    check("hay un botón Deshacer", pg.locator(".avisito button", has_text="Deshacer").count() == 1)
    alto = pg.evaluate("() => document.querySelector('.avisito button').getBoundingClientRect().height")
    check("el botón Deshacer mide 48 px o más", alto >= 48, alto)
    pg.wait_for_timeout(350)  # termina la animación de entrada
    arriba = pg.evaluate("""() => { const n = document.querySelector('#nav'), a = document.querySelector('.avisito').getBoundingClientRect();
        // con barra visible el aviso queda encima; sin barra (bienvenida) queda a 16 px del borde
        return getComputedStyle(n).display === 'none' ? Math.abs(innerHeight - a.bottom - 16) <= 1 : a.bottom <= n.getBoundingClientRect().top + 1; }""")
    check("el aviso queda encima de la barra", arriba)
    pg.click(".avisito button")
    esperar(pg, "!document.querySelector('.avisito')", 2000)
    check("Deshacer llama a la función una vez y cierra", pg.evaluate("window.llamadas") == 1)
    # sin función: sin botón
    pg.evaluate("() => AppolloUI.avisar('Listo')")
    esperar(pg, "!!document.querySelector('.avisito')", 2000)
    check("sin función no hay botón", pg.locator(".avisito button").count() == 0)
    # un aviso nuevo reemplaza al anterior
    pg.evaluate("() => AppolloUI.avisar('Segundo', () => {})")
    esperar(pg, "document.querySelector('.avisito').textContent.includes('Segundo')", 2000)
    check("un aviso nuevo reemplaza al anterior", pg.locator(".avisito").count() == 1)
    pg.evaluate("() => AppolloUI.avisar('Cierra el tercero', () => {})"); pg.click(".avisito button"); esperar(pg, "!document.querySelector('.avisito')", 2000)
    # navegar cierra sin deshacer
    pg.evaluate("() => { window.llamadas = 0; AppolloUI.avisar('Al navegar', () => { window.llamadas++; }); }")
    esperar(pg, "!!document.querySelector('.avisito')", 2000)
    pg.evaluate("location.hash = '#/lotes'")
    esperar(pg, "!document.querySelector('.avisito')", 2000)
    check("al cambiar de ruta el aviso se cierra sin deshacer", pg.evaluate("window.llamadas") == 0)
    # se cierra solo a los 5 s
    pg.evaluate("() => AppolloUI.avisar('Solo un rato', () => {})")
    esperar(pg, "!!document.querySelector('.avisito')", 2000)
    pg.wait_for_timeout(4000)
    check("a los 4 s sigue visible", pg.locator(".avisito").count() == 1)
    pg.wait_for_timeout(1200)
    check("a los 5,2 s desapareció solo", pg.locator(".avisito").count() == 0)


def main():
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = nuevo_contexto(br, viewport={"width": 360, "height": 760})
        errores = []
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(url)
        esperar(pg, "document.querySelector('#view') && document.querySelector('#view').children.length > 0", 5000)
        aviso_deshacer(pg)
        check("sin errores de JavaScript", not errores, errores)
        br.close()
    print("OK" if not fallos else f"{fallos} fallo(s)")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
