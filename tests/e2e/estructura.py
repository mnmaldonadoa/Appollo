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


def barra_y_rutas(pg, url):
    """Task 4: tres destinos, enlaces viejos, Granja y el aviso encima de la barra."""
    pg.evaluate("location.hash = '#/hoy'")
    esperar(pg, "location.hash === '#/hoy' && document.querySelector('#view').children.length > 0", 4000)
    items = pg.locator("#nav .nav-item")
    check("la barra tiene exactamente 3 destinos", items.count() == 3, items.count())
    check("los destinos se llaman Hoy, Lotes y Granja", [t.strip() for t in pg.locator("#nav .nav-texto").all_inner_texts()] == ["Hoy", "Lotes", "Granja"],
          pg.locator("#nav .nav-texto").all_inner_texts())
    check("todos son enlaces a #/hoy, #/lotes y #/granja", pg.evaluate("() => [...document.querySelectorAll('#nav a')].map(a => a.getAttribute('href')).join()") == "#/hoy,#/lotes,#/granja")
    check("no hay botón Registrar ni insignia en la barra", pg.locator("#nav .nav-registrar, #nav-insignia").count() == 0)
    for hash_, esperado, nombre in [("#/inicio", "hoy", "Inicio"), ("#/alertas", "hoy", "Alertas"), ("#/mas", "granja", "Más")]:
        pg.evaluate(f"() => {{ location.hash = '{hash_}'; }}")
        esperar(pg, "document.querySelector('#view .pantalla') !== null", 4000)
        pg.wait_for_timeout(200)
        marcado = pg.evaluate("() => [...document.querySelectorAll('#nav [aria-current=page]')].map(a => a.dataset.nav).join()")
        check(f"enlace viejo {hash_} deja marcado {esperado}", marcado == esperado, marcado)
    pg.evaluate("() => { location.hash = '#/granja'; }")
    esperar(pg, "!!document.querySelector('#view .granja-lista')", 4000)
    alto = pg.evaluate("() => Math.round(document.querySelector('#nav').getBoundingClientRect().height)")
    check("la barra mide 80 px", alto == 80, alto)
    menor = pg.evaluate("() => Math.min(...[...document.querySelectorAll('#nav .nav-item')].map(e => e.getBoundingClientRect().height))")
    check("cada destino mide 48 px o más", menor >= 48, menor)
    pill = pg.evaluate("() => { const r = document.querySelector('#nav [aria-current=page] .nav-icono').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }")
    check("la píldora activa mide 64×32", pill == [64, 32], pill)
    check("Granja tiene el título «Granja»", pg.inner_text("#view h1").strip() == "Granja")
    rutas = pg.evaluate("() => [...document.querySelectorAll('#view .granja-fila')].map(b => b.dataset.ruta)")
    check("Granja lista Inventario, Reportes, Planificar, Fuentes y Ajustes", rutas == ["#/inventario", "#/reportes", "#/plan/genetica", "#/fuentes", "#/ajustes"], rutas)
    textos = pg.evaluate("() => [...document.querySelectorAll('#view .granja-titulo')].map(b => b.textContent)")
    check("los títulos de Granja son los esperados", textos == ["Inventario", "Reportes", "Planificar", "Fuentes y referencias", "Ajustes"], textos)
    check("cada fila de Granja tiene una línea de ayuda y mide 48 px o más",
          pg.evaluate("() => [...document.querySelectorAll('#view .granja-fila')].every(b => b.querySelector('.granja-ayuda').textContent.length > 5 && b.getBoundingClientRect().height >= 48)"))
    check("Granja no lleva paisaje ni ilustraciones", pg.locator("#view .granja-pantalla .paisaje, #view .granja-pantalla .cab-escena, #view .granja-pantalla .ilustracion").count() == 0)
    pg.click("#view [data-ruta='#/inventario']")
    esperar(pg, "location.hash === '#/inventario'", 3000)
    esperar(pg, "document.querySelector('#nav [aria-current=page]') && document.querySelector('#nav [aria-current=page]').dataset.nav === 'granja'", 3000)
    check("Inventario deja marcado Granja en la barra", True)
    # Review Focus 4: #/lote/X/plan se reescribe a /tiempo
    pg.evaluate("""async () => { await DB.guardar('lotes', { id: 'L-RUTA', nombre: 'Ruta', estado: 'activo', raza: 'hyline-brown', cantidadInicial: 100, fechaIngreso: new Date().toISOString().slice(0, 10), creado: new Date().toISOString() }); }""")
    pg.evaluate("() => { location.hash = '#/lote/L-RUTA/plan'; }")
    esperar(pg, "location.hash === '#/lote/L-RUTA/tiempo'", 3000)
    check("#/lote/X/plan cambia el hash a /tiempo", pg.evaluate("location.hash") == "#/lote/L-RUTA/tiempo", pg.evaluate("location.hash"))
    esperar(pg, "document.querySelector('#view .pantalla') !== null", 3000)
    check("la pantalla del lote se muestra con /tiempo", pg.evaluate("document.querySelector('#nav [aria-current=page]').dataset.nav") == "lotes")
    # el aviso queda encima de la barra en una pantalla con barra (Lotes)
    pg.evaluate("() => { location.hash = '#/lotes'; }")
    esperar(pg, "location.hash === '#/lotes' && document.querySelector('#view h1')", 3000)
    pg.evaluate("() => AppolloUI.avisar('Prueba en Lotes', () => {})")
    esperar(pg, "!!document.querySelector('.avisito')", 2000)
    pg.wait_for_timeout(350)
    medidas = pg.evaluate("() => ({ nav: document.querySelector('#nav').getBoundingClientRect().top, aviso: document.querySelector('.avisito').getBoundingClientRect().bottom, visible: getComputedStyle(document.querySelector('#nav')).display !== 'none' })")
    check("en Lotes el borde de abajo del aviso queda sobre el borde de arriba de la barra", medidas["visible"] and medidas["aviso"] <= medidas["nav"] - 8, medidas)
    pg.click(".avisito button")
    esperar(pg, "!document.querySelector('.avisito')", 2000)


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
        barra_y_rutas(pg, url)
        check("sin errores de JavaScript", not errores, errores)
        br.close()
    print("OK" if not fallos else f"{fallos} fallo(s)")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
