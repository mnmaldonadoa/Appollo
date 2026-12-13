"""Etapa 1 de la migración a Preact: el puente AppolloUI viene dentro de index.html, funciona sin internet
y la app de siempre sigue igual. Uso: python3 tests/e2e/preact.py (después de npm run build)."""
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
    html = (Path(__file__).resolve().parents[2] / "dist" / "index.html").read_text(encoding="utf-8")
    check("index.html trae el puente de Preact incrustado", "var AppolloUI=" in html)
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = nuevo_contexto(br, viewport={"width": 360, "height": 760})
        externas, errores = [], []
        ctx.on("request", lambda r: externas.append(r.url) if not r.url.startswith(url) and not r.url.startswith("data:") else None)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(url)
        esperar(pg, "document.querySelector('#view') && document.querySelector('#view').children.length > 0", 5000)
        check("AppolloUI existe con montar y desmontar",
              pg.evaluate("typeof AppolloUI === 'object' && typeof AppolloUI.montar === 'function' && typeof AppolloUI.desmontar === 'function'"))
        texto = pg.evaluate("""() => { const d = document.createElement('div'); document.body.appendChild(d);
            AppolloUI.montar(d, AppolloUI.Prueba, { texto: 'Hola granja' }); const t = d.textContent;
            AppolloUI.desmontar(d); const vacio = d.textContent === ''; d.remove(); return [t, vacio]; }""")
        check("un componente Preact se dibuja y se desmonta", texto == ["Hola granja", True], texto)
        check("la app no pide nada a internet", not externas, externas)
        check("sin errores de JavaScript", not errores, errores)
        # Sin conexión: recarga desde el service worker y el puente sigue ahí.
        esperar(pg, "navigator.serviceWorker.ready.then(r => !!r.active)", 8000)
        pg.reload(); esperar(pg, "!!navigator.serviceWorker.controller", 5000)
        ctx.set_offline(True)
        pg.reload()
        esperar(pg, "typeof AppolloUI === 'object' && document.querySelector('#view').children.length > 0", 5000)
        check("sin internet la app abre y AppolloUI está", pg.evaluate("typeof AppolloUI.montar === 'function'"))
        br.close()
    print("OK" if not fallos else f"{fallos} fallo(s)")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
