"""Construye Appollo a partir de src/:
   dist/            -> app instalable (PWA) lista para subir a un hosting
   artifact.html    -> versión de una sola página para vista previa
   dist/_kit.html   -> muestrario del sistema visual (con --kit)
Uso: python3 build.py [--kit] [--sin-compactar]
"""
import base64
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path


RAIZ = Path(__file__).parent
SRC, DIST = RAIZ / "src", RAIZ / "dist"

# Tipografías empaquetadas (subconjunto latino de @fontsource): (familia, peso, archivo)
FUENTES = [
    ("Roboto", 400, "roboto-latin-400-normal.woff2"),
    ("Roboto", 500, "roboto-latin-500-normal.woff2"),
    ("Nunito", 800, "nunito-latin-800-normal.woff2"),   # títulos y cifras (SIL OFL, src/fonts/NUNITO-OFL.txt)
]
SCRIPTS = ("ui/fallas.js", "vendor/driver.js.iife.js", "gen/appollo-ui.js", "data.js", "fuentes.js", "model.js", "calc.js", "catalogo.js", "alertas.js", "hoy.js", "resumenHoy.js", "recomendaciones.js", "db.js", "plan.js", "registroDia.js", "vacunas.js", "loteDatos.js", "pasosRegistro.js", "ficha.js",
           "ui/componentes.js", "ui/personajes.js", "ui/ilustraciones.js", "ui/escenas.js", "ui/grafico.js", "ui/lote-comun.js", "ui/animar.js", "ui/celebrar.js", "ui/voz.js", "ui/guia.js")


def scripts_app():
    """Base + src/vistas/*.js en orden alfabético (sin *.legacy.js) + app.js al final."""
    vistas = sorted(p.relative_to(SRC).as_posix() for p in (SRC / "vistas").glob("*.js")
                    if not p.name.endswith(".legacy.js"))
    return SCRIPTS + tuple(vistas) + ("app.js",)


# Tema guardado, aplicado en <head> antes del primer dibujo (evita el parpadeo claro -> oscuro).
TEMA_BOOT = """<script>try{var t=localStorage.getItem('appollo.v2.tema');if(t==='claro'||t==='oscuro')document.documentElement.setAttribute('data-tema',t)}catch(e){}</script>"""


def fuentes_css(incrustar=False):
    """@font-face con url(fonts/...) relativa, o con data URI base64 (una sola página)."""
    reglas = []
    for familia, peso, archivo in FUENTES:
        if incrustar:
            datos = base64.b64encode((SRC / "fonts" / archivo).read_bytes()).decode("ascii")
            url = f"data:font/woff2;base64,{datos}"
        else:
            url = f"fonts/{archivo}"
        reglas.append(f'@font-face {{ font-family: "{familia}"; font-style: normal; font-weight: {peso}; '
                      f'font-display: swap; src: url({url}) format("woff2"); }}')
    return "<style>\n" + "\n".join(reglas) + "\n</style>"


def leer(nombre):
    return (SRC / nombre).read_text(encoding="utf-8")


def color_tema(token, bloque=":root {"):
    """Color (#RRGGBB) de un token de src/tema.css: el único sitio donde se definen los colores."""
    css = leer("tema.css")
    i = css.index(bloque)
    fin = css.index("\n}", i)
    m = re.search(rf"--{re.escape(token)}:\s*(#[0-9A-Fa-f]{{6}})", css[i:fin])
    if not m:
        raise SystemExit(f"tema.css: no hay --{token} en «{bloque}»")
    return m.group(1).upper()


def rgb_tema(token, bloque=":root {"):
    h = color_tema(token, bloque)
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))




def cuerpo():
    # driver.js (guía del primer uso, MIT) va antes: styles.css le pone el estilo de Appollo encima.
    css, body = leer("vendor/driver.css") + "\n" + leer("tema.css") + "\n" + leer("styles.css"), leer("body.html")
    scripts = "\n".join(f"<script>\n{leer(n)}\n</script>" for n in scripts_app())
    return css, body, scripts


def iconos(destino):
    """Copia los íconos de Pipa (src/icons, los genera tools/gen_iconos.py): mismos bytes en cada compilación."""
    destino.mkdir(parents=True, exist_ok=True)
    for archivo in ("icon-192.png", "icon-512.png", "maskable-512.png", "apple-touch-icon.png"):
        shutil.copy(SRC / "icons" / archivo, destino / archivo)


def construir():
    css, body, scripts = cuerpo()
    META_CLARO = color_tema("fondo", ':root, [data-tema="claro"]')
    META_OSCURO = color_tema("fondo", '[data-tema="oscuro"] {')
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir()

    registro_sw = """<script>
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
</script>"""

    pwa = f"""<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Appollo</title>
<meta name="description" content="Manejo de gallinas por genética y proyección de huevos o carne. Funciona sin internet.">
<meta name="theme-color" content="{META_CLARO}" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="{META_OSCURO}" media="(prefers-color-scheme: dark)">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
{TEMA_BOOT}
{fuentes_css()}
<style>
{css}
</style>
</head>
<body>
{body}
{scripts}
{registro_sw}
</body>
</html>
"""
    (DIST / "index.html").write_text(pwa, encoding="utf-8")

    manifest = {
        "name": "Appollo · Manejo de gallinas",
        "short_name": "Appollo",
        "description": "Manejo de gallinas por genética y proyección de huevos o carne, sin internet.",
        "lang": "es",
        "start_url": "./",
        "scope": "./",
        "display": "standalone",
        "orientation": "portrait",
        "background_color": color_tema("rc-crema"),
        "theme_color": color_tema("rc-crema"),
        "icons": [
            {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
            {"src": "icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
        ],
    }
    (DIST / "manifest.webmanifest").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    shutil.copy(SRC / "sw.js", DIST / "sw.js")
    (DIST / "fonts").mkdir()
    for _, _, archivo in FUENTES:
        shutil.copy(SRC / "fonts" / archivo, DIST / "fonts" / archivo)
    iconos(DIST / "icons")

    # Versión de una sola página (vista previa)
    artefacto = f"""<title>Appollo</title>
<meta name="claude:viewport-fit-sides" content="cover">
{TEMA_BOOT}
{fuentes_css(incrustar=True)}
<style>
{css}
</style>
{body}
{scripts}
"""
    (RAIZ / "artifact.html").write_text(artefacto, encoding="utf-8")
    compactar(DIST / "index.html", RAIZ / "artifact.html")
    print("Listo: dist/ y artifact.html")


def compactar(*archivos):
    """Compacta JS y CSS con tools/compactar.mjs (necesita `npm ci`). Sin node o con --sin-compactar, queda legible."""
    if "--sin-compactar" in sys.argv[1:]:
        return
    if not (RAIZ / "node_modules" / "rolldown").exists() or shutil.which("node") is None:
        print("Aviso: sin node_modules no se compacta (corre npm ci)")
        return
    subprocess.run(["node", str(RAIZ / "tools" / "compactar.mjs"), *map(str, archivos)], check=True)


def construir_kit():
    """dist/_kit.html: cada componente en tema claro y oscuro (sin app.js)."""
    css = leer("tema.css") + "\n" + leer("styles.css")
    sprite = re.match(r"\s*(<svg.*?</svg>)", leer("body.html"), re.S).group(1)
    scripts = "\n".join(f"<script>\n{leer(n)}\n</script>" for n in SCRIPTS + ("ui/kit.js",))
    kit = f"""<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Appollo · Kit visual</title>
{fuentes_css()}
<style>
{css}
{leer("ui/kit.css")}
</style>
</head>
<body>
{sprite}
<header class="kit-portada"><p class="kit-marca">Appollo 2</p><h1>Kit visual</h1>
<p>Componentes del sistema en tema claro y oscuro. Sin atributo, la página sigue el tema del teléfono.</p></header>
<main id="kit"></main>
{scripts}
</body>
</html>
"""
    (DIST / "_kit.html").write_text(kit, encoding="utf-8")
    print("Listo: dist/_kit.html")


if __name__ == "__main__":
    construir()
    if "--kit" in sys.argv[1:]:
        construir_kit()
