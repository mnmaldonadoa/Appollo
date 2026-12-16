"""Genera las imágenes de las filas del widget de Android a partir de la app (Retro-Chunky):
  - ic_widget_<escena>.png: el ícono de cada actividad (las mismas escenas «mini» de Hoy), con esquinas transparentes.
  - num_<u|a|n>_<1..12>.png: la insignia con el número de prioridad (u urgente, a atención, n normal), con el número YA dibujado:
    así se ve igual en cualquier teléfono, tamaño de letra o modo oscuro forzado.
  - IconosWidget.kt: tablas clave de escena -> recurso (un mapa fijo: no se buscan recursos por nombre en tiempo de ejecución).
Los colores salen de src/tema.css (a través de la página). Uso: python3 build.py && python3 tools/gen_iconos_widget.py   (necesita playwright y PLAYWRIGHT_BROWSERS_PATH)"""
import sys
from pathlib import Path
RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "tests" / "e2e"))
from playwright.sync_api import sync_playwright
from util import nuevo_contexto, servidor

RES = RAIZ / "android" / "app" / "src" / "main" / "res" / "drawable-nodpi"
KT = RAIZ / "android" / "app" / "src" / "main" / "java" / "ec" / "appollo" / "app" / "IconosWidget.kt"
MAX_NUM = 12
ESCALA = 3  # píxeles por dp: el ícono se muestra a 36 dp y el número a 28 dp

with servidor() as url, sync_playwright() as pw:
    br = pw.chromium.launch()
    pg = nuevo_contexto(br, viewport={"width": 400, "height": 400}, device_scale_factor=ESCALA).new_page()
    pg.goto(url); pg.wait_for_selector("#view .pantalla")
    pg.evaluate("document.documentElement.setAttribute('data-tema','claro')")
    pg.add_style_tag(content="html, body { background: transparent !important; } body > *:not(#wg) { visibility: hidden !important; } #wg { position: fixed; left: 0; top: 0; z-index: 99999; line-height: 0; }"
                     " #wg * { animation: none !important; transition: none !important; }"
                     " .wg-num { display: grid; place-items: center; width: 28px; height: 28px; box-sizing: border-box; border: 2px solid var(--rc-contorno); border-radius: 10px;"
                     " font: 800 17px/1 Nunito, sans-serif; }")
    pg.evaluate("() => { const d = document.createElement('div'); d.id = 'wg'; document.body.appendChild(d); }")
    claves = pg.evaluate("Object.keys(ESCENAS).filter(k => !/^(est|gen)-/.test(k))")
    for k in claves:
        pg.evaluate("""k => { document.getElementById('wg').innerHTML = '<div id="wi" style="width:48px;height:48px">' + Ilustracion(k, { tamano: 'mini', decorativa: true }) + '</div>'; }""", k)
        pg.wait_for_timeout(40)
        pg.locator("#wi").screenshot(path=str(RES / ("ic_widget_" + k.replace("-", "_") + ".png")), omit_background=True)
    estilos = {"u": ("var(--rc-terracota)", "var(--rc-crema)"), "a": ("var(--rc-ambar)", "var(--rc-contorno)"), "n": ("var(--rc-beige)", "var(--rc-contorno)")}
    for tipo, (fondo, tinta) in estilos.items():
        for n in range(1, MAX_NUM + 1):
            pg.evaluate("""([n, f, t]) => { document.getElementById('wg').innerHTML = '<div id="wn" class="wg-num" style="background:' + f + ';color:' + t + '">' + n + '</div>'; }""", [n, fondo, tinta])
            pg.wait_for_timeout(30)
            pg.locator("#wn").screenshot(path=str(RES / f"num_{tipo}_{n}.png"), omit_background=True)
    br.close()

iconos = ",\n".join(f'        "{k}" to R.drawable.ic_widget_{k.replace("-", "_")}' for k in claves)
fila = lambda t: ", ".join(f"R.drawable.num_{t}_{n}" for n in range(1, MAX_NUM + 1))
KT.write_text(f'''package ec.appollo.app

/** GENERADO por tools/gen_iconos_widget.py: no se edita a mano. Imágenes de las filas del widget (ícono de la actividad y número de prioridad). */
object IconosWidget {{
    const val MAX_NUMERO = {MAX_NUM}

    private val ICONOS: Map<String, Int> = mapOf(
{iconos}
    )

    private val URGENTES = intArrayOf({fila("u")})
    private val ATENCION = intArrayOf({fila("a")})
    private val NORMALES = intArrayOf({fila("n")})

    /** Ícono de la actividad según la clave de escena de la app; sin clave conocida, la libreta neutra. */
    fun icono(clave: String?): Int = ICONOS[clave] ?: R.drawable.ic_widget_man_registros

    /** Insignia con el número de prioridad (1 es lo más importante); pasado el {MAX_NUM}, la del {MAX_NUM}. */
    fun numero(posicion: Int, urgente: Boolean, atencion: Boolean): Int {{
        val tabla = if (urgente) URGENTES else if (atencion) ATENCION else NORMALES
        return tabla[(posicion.coerceIn(1, MAX_NUMERO)) - 1]
    }}
}}
''', encoding="utf-8")
print("ok", len(claves), "íconos y", MAX_NUM * 3, "insignias")
