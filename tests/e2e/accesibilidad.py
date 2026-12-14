"""Entrega F: revisión automática de accesibilidad (axe-core, WCAG 2.1 A y AA) en todas las pantallas y hojas
principales, en tema claro y oscuro. Falla con cualquier problema «serio» o «crítico».
Necesita `npm ci` (axe-core es solo de desarrollo: no entra en la app). Uso: python3 tests/e2e/accesibilidad.py"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from util import nuevo_contexto, servidor, esperar, RAIZ

fallos = 0
AXE = (RAIZ / "node_modules" / "axe-core" / "axe.min.js").read_text(encoding="utf-8")
# color-contrast: lo mide con más rigor CONTRASTE_BAJO (7:1) en las demás pruebas; axe no ve los paisajes SVG de fondo.
REGLAS_FUERA = {"color-contrast": {"enabled": False}}


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}"))
    if not cond: fallos += 1


def revisar(pg, donde):
    pg.add_script_tag(content=AXE) if not pg.evaluate("typeof axe !== 'undefined'") else None
    for tema in ("claro", "oscuro"):
        pg.evaluate(f"document.documentElement.setAttribute('data-tema', '{tema}')")
        r = pg.evaluate("""async reglas => { const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, rules: reglas });
          return r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')
            .map(v => v.id + ': ' + v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')); }""", REGLAS_FUERA)
        check(f"[{donde}/{tema}] sin problemas serios de accesibilidad", not r, r[:5])
    pg.evaluate("document.documentElement.setAttribute('data-tema', 'claro')")


def main():
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = nuevo_contexto(br, viewport={"width": 360, "height": 760})
        pg = ctx.new_page()
        pg.goto(url); pg.wait_for_selector("#view .pantalla")
        revisar(pg, "bienvenida")
        pg.evaluate("""async () => { await DB.guardar('granja', Object.assign(await DB.obtener('granja','granja'), {nombre: 'Granja Sol', tipo: 'ambas'}));
          await DB.guardar('lotes', {id: 'LA', nombre: 'Rojas', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: '2026-11-01', edadLlegadaDias: 140, galpon: 'G1', estado: 'activo'});
          await DB.guardar('vacunasPlan', {id: 'V1', loteId: 'LA', vacunaId: 'v_ref', nombre: 'Refuerzo de Newcastle', via: 'Agua', fechaPrevista: hoyLocal(), fechaAplicada: null});
          await DB.guardar('registros', {loteId: 'LA', fecha: '2026-11-20', tipo: 'huevos', datos: {cantidad: 80}}); }""")
        pg.reload(); pg.wait_for_selector("#view .pantalla")
        for h in ["#/hoy", "#/inicio", "#/lotes", "#/lote/LA", "#/alertas", "#/alertas-previa", "#/granja", "#/mas", "#/inventario", "#/reportes", "#/ajustes", "#/fuentes",
                  "#/plan/genetica", "#/nuevo-lote"]:
            pg.evaluate(f"location.hash = '{h}'"); esperar(pg, f"location.hash === '{h}' && !!document.querySelector('#view .pantalla')", 5000)
            pg.wait_for_timeout(400)
            revisar(pg, h)
        # Plan del ciclo (pestaña del lote) y hojas
        pg.evaluate("location.hash = '#/lote/LA'"); pg.wait_for_selector("#lt-tab-tiempo")
        pg.click("#lt-tab-tiempo"); pg.wait_for_timeout(400); revisar(pg, "plan del ciclo")
        pg.click("#lt-tab-registros"); pg.wait_for_selector("#view .lt-registros"); pg.wait_for_timeout(300); revisar(pg, "registros del lote")
        pg.click("#view [data-accion=lt-corregir]"); pg.wait_for_selector("#view [data-accion=lt-borrar]"); revisar(pg, "registros del lote en Corregir")
        pg.click("#view [aria-label='Más opciones']"); pg.wait_for_selector("#view .lt-menu"); revisar(pg, "menú del lote"); pg.keyboard.press("Escape")
        # Registrar con teclado: pasos de huevos (con «Rotos»), muertes con causas y alimento con unidades
        for ruta, paso in (("#/registrar/LA/huevos", "huevos"), ("#/registrar/LA/alimento", "alimento"), ("#/registrar/LA/mortalidad", "muertes")):
            pg.evaluate(f"location.hash = '{ruta}'"); pg.wait_for_selector("#view .reg-tecla"); pg.wait_for_timeout(300)
            if paso == "muertes": pg.click("#view [data-tecla='3']"); pg.wait_for_selector("#view [data-causa]")
            revisar(pg, "registrar " + paso)
        # La hoja de «Otros registros» (vacuna, sanidad y venta)
        pg.evaluate("location.hash = '#/registrar'"); pg.wait_for_selector("#view .reg-otros"); pg.click("#view .reg-otros")
        pg.wait_for_selector(".hoja"); pg.wait_for_timeout(300); revisar(pg, "hoja otros registros")
        pg.click(".hoja [data-tipo=vacuna]"); pg.wait_for_selector(".hoja .reg-guardar"); revisar(pg, "hoja vacuna")
        br.close()
    print("TODO OK" if not fallos else f"{fallos} fallo(s)")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
