"""Genera las imágenes de Pipa del widget de Android (android/app/src/main/res/drawable-nodpi/pipa_*.png) a partir de MascotaSvg.
El widget (RemoteViews) no puede dibujar el SVG de la app, así que se usan cuatro PNG fijos: uno por estado.
Uso: python3 build.py && python3 tools/gen_pipa_widget.py   (necesita playwright y PLAYWRIGHT_BROWSERS_PATH)"""
import sys
from pathlib import Path
RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "tests" / "e2e"))
from PIL import Image
from playwright.sync_api import sync_playwright
from util import nuevo_contexto, servidor

ESTADOS = {"pipa_normal": "normal", "pipa_alerta": "critico", "pipa_descanso": "descanso", "pipa_busca": "buscando"}
SALIDA = RAIZ / "android" / "app" / "src" / "main" / "res" / "drawable-nodpi"
LADO = 192  # lado final del PNG (se dibuja al doble y se reduce)

with servidor() as url, sync_playwright() as pw:
    br = pw.chromium.launch()
    pg = nuevo_contexto(br, viewport={"width": 500, "height": 500}).new_page()
    pg.goto(url); pg.wait_for_selector("#view .pantalla")
    pg.add_style_tag(content="html, body { background: transparent !important; } body > *:not(#pipa-png) { visibility: hidden !important; }")
    for nombre, estado in ESTADOS.items():
        pg.evaluate("""([estado, lado]) => { let d = document.getElementById('pipa-png'); if (!d) { d = document.createElement('div'); d.id = 'pipa-png';
          d.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;line-height:0;background:transparent'; document.body.appendChild(d); }
          d.innerHTML = MascotaSvg({ estado, tamano: lado * 2, decorativa: true }); document.querySelectorAll('#pipa-png svg *').forEach(e => e.style.animation = 'none'); }""", [estado, LADO])
        pg.wait_for_timeout(150)
        pg.locator("#pipa-png").screenshot(path=str(SALIDA / (nombre + ".png")), omit_background=True)
        # Recorta el margen transparente y deja a Pipa grande en un cuadrado (el widget la muestra a 56 dp).
        im = Image.open(SALIDA / (nombre + ".png")).convert("RGBA")
        caja = im.getbbox()
        if caja:
            im = im.crop(caja); lado = max(im.size) + 8
            lienzo = Image.new("RGBA", (lado, lado), (0, 0, 0, 0)); lienzo.alpha_composite(im, ((lado - im.width) // 2, (lado - im.height) // 2))
            lienzo.resize((LADO, LADO), Image.LANCZOS).save(SALIDA / (nombre + ".png"))
        print("ok", nombre)
    br.close()
