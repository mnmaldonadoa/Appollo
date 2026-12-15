"""Entrega C: «Guardar PDF» crea un PDF real sin internet (reportes y planificador) y el respaldo dice qué trae,
recuerda la fecha del último y permite deshacer una restauración. Necesita pypdf (pip install pypdf).
Uso: python3 tests/e2e/pdf_respaldo.py (después de npm run build)."""
import io, json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from pypdf import PdfReader
sys.path.insert(0, str(Path(__file__).resolve().parent))
from util import nuevo_contexto, servidor, esperar

fallos = 0


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}"))
    if not cond: fallos += 1


def texto_pdf(ruta):
    r = PdfReader(ruta)
    return len(r.pages), "\n".join(p.extract_text() for p in r.pages)


def main():
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = nuevo_contexto(br, viewport={"width": 360, "height": 760}, accept_downloads=True)
        errores = []
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(url); pg.wait_for_selector("#view .pantalla")
        pg.evaluate("""async () => {
          await DB.guardar('granja', Object.assign(await DB.obtener('granja','granja'), {nombre: 'Granja Peña', tipo: 'postura', precios: {cubeta: 3.6, kgAlimento: 0.62}}));
          await DB.guardar('lotes', {id: 'LP', nombre: 'Lote Año Nuevo', genetica: 'hyline-brown', avesInicio: 200, fechaLlegada: '2026-11-01', edadLlegadaDias: 140, galpon: '', estado: 'activo'});
          for (let i = 1; i <= 20; i++) { const f = '2026-11-' + String(i + 5).padStart(2, '0');
            await DB.guardar('registros', {loteId: 'LP', fecha: f, tipo: 'huevos', datos: {cantidad: 150}});
            await DB.guardar('registros', {loteId: 'LP', fecha: f, tipo: 'alimento', datos: {kg: 22}}); } }""")
        pg.reload(); pg.wait_for_selector("#view .pantalla")
        esperar(pg, "navigator.serviceWorker.ready.then(r => !!r.active)", 8000)
        pg.reload(); esperar(pg, "!!navigator.serviceWorker.controller", 5000)
        ctx.set_offline(True)

        # Recordatorio de respaldo en Alertas (registros de hace más de 7 días y nunca un respaldo)
        pg.evaluate("location.hash = '#/alertas-previa'"); esperar(pg, "!!document.querySelector('#view .pantalla')", 5000)
        pg.wait_for_timeout(300)
        check("Alertas recuerda guardar un respaldo", "Aún no guardas un respaldo" in pg.inner_text("#view"))

        # PDF del reporte, sin internet
        pg.evaluate("location.hash = '#/reportes'"); pg.wait_for_selector("#view [data-accion=rep-pdf]")
        with pg.expect_download() as d: pg.click("#view [data-accion=rep-pdf]")
        dl = d.value; ruta = "/tmp/appollo-reporte-prueba.pdf"; dl.save_as(ruta)
        check("el PDF del reporte se llama appollo-reporte-AAAA-MM-DD.pdf", dl.suggested_filename.startswith("appollo-reporte-") and dl.suggested_filename.endswith(".pdf"), dl.suggested_filename)
        cab = open(ruta, "rb").read(8)
        check("es un PDF de verdad", cab.startswith(b"%PDF-1.4"))
        paginas, txt = texto_pdf(ruta)
        for t in ["Granja Peña", "Lote Año Nuevo", "Viabilidad", "Período", "Conversión", "no reemplaza al médico veterinario", "datos técnicos revisados"]:
            check(f"el PDF trae «{t}» (con tildes y ñ)", t in txt, txt[:400])
        check("el PDF tiene 1 página", paginas == 1, paginas)

        # PDF del planificador
        pg.evaluate("location.hash = '#/plan/genetica'"); pg.click("#view [data-accion=plan-genetica][data-id=hyline-brown]")
        for _ in range(4):
            if pg.locator("#view [data-accion=plan-pdf]").count(): break
            sig = pg.locator("#view .plan-final [data-accion=plan-ir], #view [data-accion=plan-ir][data-paso]").last
            btn = pg.locator("#view button.btn-primario").last
            btn.click(); pg.wait_for_timeout(300)
        if pg.locator("#view [data-accion=plan-pdf]").count():
            with pg.expect_download() as d: pg.click("#view [data-accion=plan-pdf]")
            d.value.save_as("/tmp/appollo-plan-prueba.pdf")
            _, txt2 = texto_pdf("/tmp/appollo-plan-prueba.pdf")
            check("el PDF del plan trae la genética y el aviso", "Hy-Line Brown" in txt2 and "veterinario" in txt2, txt2[:300])
        else:
            check("se llega a la proyección del planificador", False, pg.evaluate("location.hash"))

        # Respaldo: descargar marca la fecha; importar dice qué trae; deshacer vuelve atrás
        pg.evaluate("location.hash = '#/ajustes'"); pg.wait_for_selector("#aj-ultimo")
        check("Ajustes dice que aún no hay respaldo", "Aún no guardas" in pg.inner_text("#aj-ultimo"))
        with pg.expect_download() as d: pg.click("#view [data-accion=aj-exportar]")
        respaldo = Path(d.value.path()).read_text(encoding="utf-8")
        esperar(pg, "document.querySelector('#aj-ultimo').textContent.includes('hoy')", 3000)
        check("tras exportar: «Último respaldo: hoy»", "hoy" in pg.inner_text("#aj-ultimo"))
        otro = json.loads(respaldo); otro["datos"]["lotes"] = [l for l in otro["datos"]["lotes"]] + [dict(otro["datos"]["lotes"][0], id="LX", nombre="Otro")]
        otro["datos"]["registros"] = otro["datos"]["registros"][:3]
        Path("/tmp/otro-respaldo.json").write_text(json.dumps(otro), encoding="utf-8")
        pg.set_input_files("#aj-archivo", "/tmp/otro-respaldo.json"); pg.wait_for_selector(".hoja .aj-trae")
        check("antes de reemplazar dice qué trae", "Trae 2 lotes y 3 registros" in pg.inner_text(".hoja .aj-trae"), pg.inner_text(".hoja"))
        pg.click(".hoja [data-accion=aj-reemplazar]"); esperar(pg, "location.hash === '#/hoy'", 4000)
        check("se importó (3 registros)", pg.evaluate("DB.listar('registros').then(r => r.length)") == 3)
        pg.evaluate("location.hash = '#/ajustes'"); pg.wait_for_selector("#view [data-accion=aj-deshacer-restaurar]")
        pg.click("#view [data-accion=aj-deshacer-restaurar]"); pg.wait_for_selector(".hoja [data-accion=aj-deshacer-si]")
        pg.click(".hoja [data-accion=aj-deshacer-si]"); esperar(pg, "location.hash === '#/hoy'", 4000)
        check("deshacer la restauración devuelve los 40 registros", pg.evaluate("DB.listar('registros').then(r => r.length)") == 40)
        pg.evaluate("location.hash = '#/ajustes'"); pg.wait_for_selector("#aj-ultimo")
        check("tras deshacer ya no se ofrece deshacer otra vez", pg.locator("#view [data-accion=aj-deshacer-restaurar]").count() == 0)
        check("sin errores de JavaScript", not errores, errores)
        br.close()
    print("TODO OK" if not fallos else f"{fallos} fallo(s)")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
