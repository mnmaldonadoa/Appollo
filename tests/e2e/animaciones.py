"""Entrega D: transiciones con dirección, siluetas mientras carga, celebraciones discretas (una vez) y
vibración apagable. Todo respeta el interruptor de animaciones. Uso: python3 tests/e2e/animaciones.py"""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from util import nuevo_contexto, servidor, esperar, cumple

fallos = 0


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}"))
    if not cond: fallos += 1


def main():
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = nuevo_contexto(br, viewport={"width": 360, "height": 760})
        ctx.add_init_script("try{localStorage.setItem('appollo.v2.animar','si')}catch(e){}")
        errores = []
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(url); pg.wait_for_selector("#view .pantalla")
        pg.evaluate("""async () => { await DB.guardar('granja', Object.assign(await DB.obtener('granja','granja'), {nombre: 'Granja Sol', tipo: 'postura'}));
          await DB.guardar('lotes', {id: 'LA', nombre: 'Rojas', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: '2026-11-01', edadLlegadaDias: 140, galpon: '', estado: 'activo'}); }""")
        pg.reload(); pg.wait_for_selector("#view .pantalla")

        def ir(h):
            # Marca la vista actual para esperar a que llegue la nueva (y no leer la clase de la anterior).
            pg.evaluate("() => { const v = document.querySelector('#view .vista-raiz'); if (v) v.dataset.vieja = '1'; }")
            pg.evaluate(f"location.hash = '{h}'")
            esperar(pg, f"location.hash === '{h}' && !!document.querySelector('#view .vista-raiz:not([data-vieja]) .pantalla')", 5000)
            return pg.get_attribute("#view .vista-raiz", "class")

        check("entre pestañas: fundido", "pantalla-funde" in ir("#/lotes"))
        c_l = ir("#/lote/LA"); check("entrar a un lote: desde la derecha", "pantalla-entra" in c_l, c_l)
        check("volver a Lotes: desde la izquierda", "pantalla-vuelve" in ir("#/lotes"))
        ir("#/plan/genetica")
        # ANIM_RETRASO=300 retrasa el dibujo de Planificar antes del clic: reproduce a propósito la carrera en que la
        # vista vieja sigue en pantalla mientras el hash ya es el nuevo (DB.listar no está en ese camino).
        retraso = int(os.environ.get("ANIM_RETRASO", "0"))
        if retraso: pg.evaluate("""(ms) => { const f = VISTAS.planificar; const w = async p => { await new Promise(r => setTimeout(r, ms)); return f(p); };
          w.montar = f.montar; VISTAS.planificar = w; }""", retraso)
        # Marca la vista vieja antes del clic y espera la nueva (como ir()): con el hash ya cambiado, la vieja aún puede estar en pantalla.
        pg.evaluate("() => { const v = document.querySelector('#view .vista-raiz'); if (v) v.dataset.vieja = '1'; }")
        pg.click("#view [data-accion=plan-genetica][data-id=hyline-brown]")
        esperar(pg, "location.hash === '#/plan/lote' && !!document.querySelector('#view .vista-raiz:not([data-vieja]) .pantalla')", 5000)
        check("Planificar paso siguiente: desde la derecha", "pantalla-entra" in pg.get_attribute("#view .vista-raiz", "class"))
        check("Planificar paso anterior: desde la izquierda", "pantalla-vuelve" in ir("#/plan/genetica"))

        # Siluetas mientras carga: una vista lenta muestra .esqueleto en vez de la pantalla anterior.
        pg.evaluate("() => { window._listar = DB.listar; DB.listar = (...a) => new Promise(r => setTimeout(() => r(window._listar(...a)), 700)); }")
        pg.evaluate("location.hash = '#/lotes'")
        check("vista lenta: siluetas de carga", cumple(lambda: esperar(pg, "!!document.querySelector('#view .esqueleto')", 600)))
        esperar(pg, "!document.querySelector('#view .esqueleto')", 5000)
        pg.evaluate("() => { DB.listar = window._listar; }")

        # Celebración: primer huevo, una sola vez, no tapa el toast y se va sola.
        pg.evaluate("""async () => { await DB.guardar('registros', {loteId: 'LA', fecha: hoyLocal(), tipo: 'huevos', datos: {cantidad: 30}});
          await Celebrar.revisar('huevos', await DB.obtener('lotes', 'LA')); }""")
        check("primer huevo: tarjeta de celebración", "Primeros huevos" in (pg.text_content(".celebra") or ""))
        check("la celebración es un aviso accesible (role=status)", pg.get_attribute(".celebra", "role") == "status")
        check("texto de la celebración >= 16 px", pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.celebra-texto')).fontSize)") >= 16)
        check("se va sola", cumple(lambda: esperar(pg, "!document.querySelector('.celebra')", 6000)))
        pg.evaluate("async () => Celebrar.revisar('huevos', await DB.obtener('lotes', 'LA'))")
        pg.wait_for_timeout(200)
        check("no se repite", pg.locator(".celebra").count() == 0)

        # Vibración apagable desde Ajustes
        ir("#/ajustes"); pg.click("#view [data-accion=aj-vibrar][data-valor=no]")
        check("vibración apagada se recuerda", pg.evaluate("localStorage.getItem('appollo.v2.vibrar')") == "no" and not pg.evaluate("vibracionActiva()"))
        pg.evaluate("() => { window._v = 0; navigator.vibrate = () => { window._v++; return true; }; vibrar(30); }")
        check("apagada, vibrar() no vibra", pg.evaluate("window._v") == 0)
        pg.click("#view [data-accion=aj-vibrar][data-valor=si]")
        check("encendida, vibra", pg.evaluate("window._v") >= 1)

        # Con animaciones apagadas: sin clases de transición y la celebración aparece quieta.
        pg.click("#view [data-accion=aj-animar][data-valor=no]")
        cl = ir("#/lote/LA")
        check("animaciones apagadas: sin transición de pantalla", not any(k in cl for k in ("pantalla-entra", "pantalla-vuelve", "pantalla-funde")), cl)
        pg.evaluate("Celebrar.mostrar('Prueba quieta')")
        check("animaciones apagadas: la celebración no se mueve", pg.evaluate("document.getAnimations().length") == 0)
        check("sin errores de JavaScript", not errores, errores)
        br.close()
    print("TODO OK" if not fallos else f"{fallos} fallo(s)")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
