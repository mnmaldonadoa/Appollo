"""Genera los íconos de la app (src/icons/*.png): Pipa sobre el ámbar de la identidad, a partir de MascotaSvg.
build.py los copia a dist/icons y android_assets.py los reparte por las carpetas mipmap y el splash de Android.
Los colores salen de src/tema.css. Uso: python3 build.py && python3 tools/gen_iconos.py && python3 android_assets.py
(necesita playwright y PLAYWRIGHT_BROWSERS_PATH)"""
import sys
from pathlib import Path
RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ)); sys.path.insert(0, str(RAIZ / "tests" / "e2e"))
from PIL import Image
from playwright.sync_api import sync_playwright
from build import rgb_tema
from util import nuevo_contexto, servidor

SALIDA = RAIZ / "src" / "icons"
FONDO = rgb_tema("rc-ambar")

with servidor() as url, sync_playwright() as pw:
    br = pw.chromium.launch()
    pg = nuevo_contexto(br, viewport={"width": 700, "height": 700}).new_page()
    pg.goto(url); pg.wait_for_selector("#view .pantalla")
    pg.add_style_tag(content="html, body { background: transparent !important; } body > *:not(#pipa-png) { visibility: hidden !important; }")
    pg.evaluate("""() => { const d = document.createElement('div'); d.id = 'pipa-png'; d.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;line-height:0';
      document.body.appendChild(d); d.innerHTML = MascotaSvg({ estado: 'normal', tamano: 600, decorativa: true });
      document.querySelectorAll('#pipa-png svg *').forEach(e => e.style.animation = 'none'); }""")
    pg.wait_for_timeout(200)
    pg.locator("#pipa-png").screenshot(path="/tmp/pipa-icono.png", omit_background=True)
    br.close()

pipa = Image.open("/tmp/pipa-icono.png").convert("RGBA")
pipa = pipa.crop(pipa.getbbox())


def icono(tam, ocupa):
    """Cuadrado de fondo ámbar con Pipa centrada; `ocupa` es la fracción del lado que ocupa Pipa (la zona segura del maskable es ~0.66)."""
    im = Image.new("RGBA", (tam, tam), FONDO + (255,))
    k = ocupa * tam / max(pipa.size)
    q = pipa.resize((round(pipa.width * k), round(pipa.height * k)), Image.LANCZOS)
    im.alpha_composite(q, ((tam - q.width) // 2, (tam - q.height) // 2 + round(tam * .015)))
    return im


SALIDA.mkdir(exist_ok=True)
icono(512, .66).save(SALIDA / "icon-512.png")
icono(512, .66).resize((192, 192), Image.LANCZOS).save(SALIDA / "icon-192.png")
icono(512, .66).resize((180, 180), Image.LANCZOS).save(SALIDA / "apple-touch-icon.png")
icono(512, .5).save(SALIDA / "maskable-512.png")
print("ok", sorted(p.name for p in SALIDA.glob("*.png")))
