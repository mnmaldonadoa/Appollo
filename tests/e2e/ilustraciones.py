"""Movimiento de las ilustraciones Retro-Chunky: cada escena media/grande se mueve (1 a 3 animaciones continuas a la vez),
las teselas mini quedan quietas, «reducir movimiento» del sistema lo detiene todo y fuera de pantalla se pausa.
Uso: python3 tests/e2e/ilustraciones.py"""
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


# Cuenta animaciones CSS que no terminan nunca (infinitas) y siguen corriendo dentro de un contenedor.
CONTAR = """(sel) => { const c = document.querySelector(sel);
  return c.getAnimations({subtree: true}).filter(a => a.playState === 'running' && a.effect.getComputedTiming().iterations === Infinity).length; }"""


def main():
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = nuevo_contexto(br, viewport={"width": 360, "height": 760})
        errores = []
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(url); pg.wait_for_selector("#view .pantalla")
        claves = pg.evaluate("() => Object.keys(ESCENAS)")
        check("hay 58 escenas + genéticas", len(claves) >= 58, len(claves))

        # Una escena por celda, apiladas arriba de la vista (dentro de pantalla para que no se pausen).
        pg.evaluate("""(claves) => { const d = document.createElement('div'); d.id = 'banco';
          d.style.cssText = 'position:fixed;top:0;left:0;width:360px;height:760px;overflow:auto;z-index:99999;background:#fff';
          document.body.appendChild(d); window._claves = claves; }""", claves)

        sin_mov, de_mas, mini_mov = [], [], []
        for k in claves:
            pg.evaluate("""(k) => { const d = document.getElementById('banco');
              d.innerHTML = '<div id="c" style="width:240px">' + Ilustracion(k, {tamano: 'grande'}) + '</div>'; }""", k)
            pg.wait_for_timeout(60)
            n = pg.evaluate(CONTAR, "#c")
            esc = pg.evaluate("(k) => !!ESCENAS[k].anim || !!ESCENAS[k].mov", k)
            if k.startswith(("est-", "man-", "san-", "reg-", "al-")) and n < 1: sin_mov.append(k)
            if n > 3: de_mas.append((k, n))
            pg.evaluate("""(k) => { document.getElementById('banco').innerHTML = '<div id="c" style="width:96px">' + Ilustracion(k, {tamano: 'mini'}) + '</div>'; }""", k)
            pg.wait_for_timeout(30)
            if pg.evaluate(CONTAR, "#c") > 0: mini_mov.append(k)
        check("cada escena de actividad/estado se mueve", not sin_mov, sin_mov)
        check("ninguna escena pasa de 3 animaciones continuas", not de_mas, de_mas)
        check("las teselas mini quedan quietas", not mini_mov, mini_mov)

        # Reducir movimiento del sistema: nada corre.
        pg.evaluate("""() => { document.getElementById('banco').innerHTML = '<div id="c" style="width:240px">' + Ilustracion('man-agua', {tamano: 'grande'}) + '</div>'; }""")
        pg.wait_for_timeout(60)
        check("con movimiento normal corre algo", pg.evaluate(CONTAR, "#c") >= 1)
        pg.emulate_media(reduced_motion="reduce"); pg.wait_for_timeout(100)
        check("con «reducir movimiento» no corre nada", pg.evaluate(CONTAR, "#c") == 0)
        pg.emulate_media(reduced_motion="no-preference")

        # Fuera de pantalla se pausa.
        pg.evaluate("""() => { const c = document.getElementById('c'); c.style.marginTop = '2000px'; }""")
        esperar(pg, "document.querySelector('#c .rc-pausa') !== null || document.querySelector('#c.rc-pausa') !== null", 3000)
        check("fuera de pantalla se pausa", True)
        pg.evaluate("""() => { document.getElementById('c').style.marginTop = '0'; }""")
        esperar(pg, "document.querySelector('#c .rc-pausa') === null", 3000)
        check("al volver a verse se reanuda", pg.evaluate(CONTAR, "#c") >= 1)

        # Hoy con un lote y su plan: la protagonista y las filas llevan su escena; las mini de las filas quedan quietas.
        pg.evaluate("""async () => { await DB.guardar('granja', Object.assign(await DB.obtener('granja','granja'), {nombre: 'Granja Sol', tipo: 'postura'}));
          const g = GENETICAS.find(x => x.id === 'hyline-brown');
          const l = {id: 'LA', nombre: 'Rojas', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: hoyLocal(), edadLlegadaDias: 30, galpon: '', estado: 'activo'};
          await DB.guardar('lotes', l); await Plan.crearInicial(l, g, modoDe(g), tareasDelCatalogo(g, modoDe(g)).map(t => t.id)); }""")
        pg.evaluate("document.getElementById('banco').remove()")
        pg.reload(); pg.wait_for_selector("#view .pantalla"); pg.evaluate("location.hash = '#/hoy'")
        esperar(pg, "!!document.querySelector('#view .hoy-protagonista')", 6000)
        check("la protagonista de Hoy lleva su escena (decorativa)", pg.evaluate("() => { const e = document.querySelector('#view .hoy-prota-il'); return !!e && e.getAttribute('aria-hidden') === 'true' && !!e.querySelector('svg'); }"))
        check("las filas de Hoy llevan su mini", pg.evaluate("document.querySelectorAll('#view .hoy-fila .hoy-il svg').length") >= 3)
        check("las mini de las filas quedan quietas", pg.evaluate("() => [...document.querySelectorAll('#view .hoy-il')].every(e => e.getAnimations({subtree: true}).filter(a => a.effect.getComputedTiming().iterations === Infinity).length === 0)"))
        check("la protagonista se mueve", pg.evaluate(CONTAR, "#view .hoy-prota-il") >= 1)

        # Aviso: la mini del toast se mueve; la celebración lleva a Pipa festejando; la espera, a Pipa trotando.
        pg.evaluate("() => App.toast('Guardado', { ilustracion: 'est-exito' })")
        check("la mini del aviso se mueve", pg.evaluate(CONTAR, "#toast") >= 1)
        pg.evaluate("() => Celebrar.mostrar('Primeros huevos del lote.')")
        check("la celebración lleva a Pipa festejando", pg.evaluate("() => !!document.querySelector('.celebra .celebra-marca svg.rc-vivo.rc-a-celebrar')"))
        check("la celebración se mueve", pg.evaluate(CONTAR, ".celebra") >= 1)
        pg.evaluate("() => { document.body.insertAdjacentHTML('beforeend', '<div id=\"espera\">' + Esqueleto(3) + '</div>'); }")
        check("la espera lleva a Pipa trotando", pg.evaluate("() => !!document.querySelector('#espera .esqueleto-pipa svg.rc-a-camina')") and pg.evaluate(CONTAR, "#espera") >= 1)

        check("sin errores de página", not errores, errores)
        br.close()
    print("\n" + ("TODO OK" if not fallos else f"{fallos} fallo(s)"))
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
