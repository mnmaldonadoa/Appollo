"""«Ver qué hacer» de las alertas (dist/, 360 y 320 px, claro y oscuro): el botón de la tarea protagonista y de las filas abre una hoja con
qué revisar, qué hacer ahora y cuándo llamar; la ruta original sigue dentro; se cierra con Escape y devuelve el foco.
Uso: python3 build.py && python3 tests/e2e/recomendaciones.py [carpeta-de-capturas]"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
import util as U

fallos = 0
CAPTURAS = Path(sys.argv[1]) if len(sys.argv) > 1 else None


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}")); fallos += 0 if cond else 1


# Desplaza lo que se desplace dentro de la hoja (la hoja o su cuerpo).
DESPLAZAR = "(y) => [...document.querySelectorAll('.hoja, .hoja *')].filter(e => e.scrollHeight > e.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY)).forEach(e => { e.scrollTop = y; })"

# Cantidad de muertes que pasa del doble de lo esperado para el lote sembrado (30 días, 1000 aves).
SEMBRAR = """async (o) => {
  await DB.guardar('granja', {id: 'granja', nombre: 'La Esperanza', tipo: 'postura', altitud: 2800, tema: 'auto'});
  const l = await NuevoLote.crear({genetica: 'hyline-brown', avesInicio: 1000, altitud: 2800, galpon: 'G1', edadDias: 30});
  for (const v of await DB.listar('vacunasPlan')) await DB.borrar('vacunasPlan', v.id);
  for (const t of await DB.listar('planTareas')) await DB.borrar('planTareas', t.id);
  const hoy = hoyLocal(), esp = estandarDia(l, hoy, 2800).mortEsperada;
  if (o.mortalidad) await DB.guardar('registros', {id: 'r-m', loteId: l.id, fecha: hoy, tipo: 'mortalidad', datos: {cantidad: Math.max(3, Math.round(2.6 * esp / 100 * 1000))}});
  if (o.retiro) await DB.guardar('registros', {id: 'r-s', loteId: l.id, fecha: hoy, tipo: 'sanidad', datos: {enfermedad: 'x', tratamiento: 'y', retiroDias: 3}});
  if (o.vacuna) await DB.guardar('vacunasPlan', {id: 'vp1', loteId: l.id, nombre: 'Newcastle', fechaPrevista: (() => { const d = new Date(); d.setDate(d.getDate() - 1); return hoyLocal(d); })(), via: 'ocular'});
  if (o.inventario) await DB.guardar('inventario', {id: 'i1', nombre: 'Maíz', categoria: 'alimento', cantidad: 5, unidad: 'kg', minimo: 10});
  return l.id;
}"""


def main():
    errores = []
    with U.servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        for ancho, esquema in ((360, 'light'), (320, 'light'), (360, 'dark')):
            for escenario in ('mortalidad', 'retiro', 'vacuna', 'inventario'):
                etiqueta = f"{escenario} {ancho}px {esquema}"
                ctx = U.nuevo_contexto(br, viewport={"width": ancho, "height": 760}, color_scheme=esquema)
                pg = ctx.new_page()
                pg.on("pageerror", lambda e: errores.append("pageerror: " + str(e)))
                pg.on("console", lambda m: m.type == "error" and errores.append("console: " + m.text))
                pg.goto(url); pg.wait_for_selector("#view .pantalla")
                pg.evaluate(SEMBRAR, {escenario: True})
                pg.reload(); pg.wait_for_selector("#view .hoy-protagonista")
                pg.add_style_tag(content="*, *::before, *::after { animation: none !important; transition: none !important; }")

                prota = pg.locator(".hoy-protagonista")
                btn = prota.locator("button", has_text="Ver qué hacer")
                check(f"[{etiqueta}] la tarea protagonista tiene «Ver qué hacer»", btn.count() == 1, btn.count())
                if escenario == 'vacuna':
                    check(f"[{etiqueta}] la vacuna conserva «Ya la puse» como botón principal", prota.locator("button", has_text="Ya la puse").count() == 1)
                    check(f"[{etiqueta}] y «Ver lote» ya no sobra fuera de la guía", prota.locator("button", has_text="Ver lote").count() == 0)
                btn.first.click()
                pg.wait_for_selector(".hoja .rec-hoja")
                hoja = pg.locator(".hoja")
                txt = hoja.inner_text()
                for parte in ("Qué revisar", "Qué hacer ahora"):
                    check(f"[{etiqueta}] la hoja tiene «{parte}»", parte in txt, txt[:200])
                if escenario != 'inventario':
                    check(f"[{etiqueta}] la hoja dice cuándo llamar", "Cuándo llamar" in txt)
                check(f"[{etiqueta}] lleva el aviso del veterinario", "no reemplaza al médico veterinario" in txt)
                check(f"[{etiqueta}] sin dosis ni tratamientos", not any(x in txt.lower() for x in ("ml ", " mg", "amprolio", "antibiótico")), txt)
                check(f"[{etiqueta}] mantiene la ruta original (Ver lote / Ver inventario)", hoja.locator("button[data-accion=ir]").count() == 1)
                if escenario == 'mortalidad':
                    check(f"[{etiqueta}] Pipa serena acompaña a la mortalidad", hoja.locator(".rec-mascota svg").count() == 1)
                    check(f"[{etiqueta}] y avisa de Agrocalidad", "Agrocalidad" in txt)
                if escenario == 'retiro':
                    check(f"[{etiqueta}] retiro de medicamento: sin personaje", hoja.locator(".rec-mascota").count() == 0)
                check(f"[{etiqueta}] sin desborde horizontal", not pg.evaluate(U.DESBORDE))
                chicos = pg.evaluate(U.CHICOS.replace("#view *", "#view *"))
                check(f"[{etiqueta}] objetivos táctiles >= 56 px", not chicos, chicos[:4])
                bajo = pg.evaluate(U.CONTRASTE_BAJO)
                check(f"[{etiqueta}] contraste >= 7:1", not bajo, bajo[:4])
                chicas = pg.evaluate("() => [...document.querySelectorAll('.hoja *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && e.getBoundingClientRect().width > 0 && !(e.closest('svg'))).map(e => [e.textContent.trim().slice(0, 20), parseFloat(getComputedStyle(e).fontSize)]).filter(x => x[1] < 16)")
                check(f"[{etiqueta}] ningún texto menor a 16 px", not chicas, chicas[:4])
                if CAPTURAS and esquema == 'light' or (CAPTURAS and ancho == 360):
                    CAPTURAS.mkdir(parents=True, exist_ok=True)
                    pg.screenshot(path=str(CAPTURAS / f"ver-que-hacer-{escenario}-{ancho}-{esquema}.png"))
                    pg.evaluate(DESPLAZAR, 99999)
                    pg.screenshot(path=str(CAPTURAS / f"ver-que-hacer-{escenario}-{ancho}-{esquema}-fin.png"))
                    pg.evaluate(DESPLAZAR, 0)

                # Escape cierra y el foco vuelve al botón.
                pg.keyboard.press("Escape")
                pg.wait_for_selector(".hoja", state="detached")
                check(f"[{etiqueta}] Escape cierra la hoja y el foco vuelve a «Ver qué hacer»", pg.evaluate("document.activeElement && document.activeElement.textContent.includes('Ver qué hacer')"))

                # La ruta de dentro de la hoja lleva a la pantalla original.
                if escenario in ('mortalidad', 'inventario') and ancho == 360 and esquema == 'light':
                    btn.first.click(); pg.wait_for_selector(".hoja .rec-hoja")
                    pg.locator(".hoja button[data-accion=ir]").click()
                    pg.wait_for_selector(".hoja", state="detached")
                    check(f"[{etiqueta}] el botón de la hoja abre la pantalla de siempre", ("#/lote/" in pg.evaluate("location.hash")) if escenario == 'mortalidad' else pg.evaluate("location.hash") == "#/inventario", pg.evaluate("location.hash"))
                ctx.close()

        # Filas (no protagonista): una alerta ámbar con guía muestra «Ver qué hacer» en su fila.
        ctx = U.nuevo_contexto(br, viewport={"width": 360, "height": 760})
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errores.append("pageerror: " + str(e)))
        pg.goto(url); pg.wait_for_selector("#view .pantalla")
        pg.evaluate(SEMBRAR, {"mortalidad": True, "inventario": True})
        pg.reload(); pg.wait_for_selector("#view .hoy-protagonista")
        fila = pg.locator(".hoy-fila", has_text="Maíz")
        check("[filas] la alerta de inventario muestra «Ver qué hacer» en su fila", fila.locator("button", has_text="Ver qué hacer").count() == 1, fila.count())
        if fila.count():
            fila.locator("button", has_text="Ver qué hacer").click(); pg.wait_for_selector(".hoja .rec-hoja")
            check("[filas] la guía de inventario habla de alimento", "alimento" in pg.locator(".hoja").inner_text().lower())
        ctx.close()

        # ---------- Decisión: la alerta roja se oculta, se anota en el lote, vuelve si empeora y se puede deshacer ----------
        ctx = U.nuevo_contexto(br, viewport={"width": 360, "height": 760})
        ctx.add_init_script(U.MOCK_ANDROID)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errores.append("pageerror: " + str(e)))
        pg.on("console", lambda m: m.type == "error" and errores.append("console: " + m.text))
        pg.goto(url); pg.wait_for_selector("#view .pantalla")
        lid = pg.evaluate(SEMBRAR, {"mortalidad": True})
        pg.evaluate("window.__oyentes = []")
        pg.reload(); pg.wait_for_selector("#view .hoy-protagonista")
        pg.add_style_tag(content="*, *::before, *::after { animation: none !important; transition: none !important; }")
        check("[decidir] antes: la protagonista es la alerta roja de mortalidad", "Urgente" in pg.locator(".hoy-protagonista").inner_text() and "murieron" in pg.locator(".hoy-protagonista").inner_text().lower() or "murió" in pg.locator(".hoy-protagonista").inner_text().lower())
        pg.locator(".hoy-protagonista button", has_text="Ver qué hacer").click(); pg.wait_for_selector(".hoja .rec-hoja")
        opciones = pg.locator(".hoja .rec-opcion")
        check("[decidir] la hoja ofrece 4 opciones concretas", opciones.count() == 4, opciones.count())
        check("[decidir] las opciones miden >= 56 px", all(opciones.nth(i).bounding_box()["height"] >= 56 for i in range(opciones.count())))
        pg.evaluate("window.__nativo.length = 0")
        opciones.nth(1).click()
        pg.wait_for_selector(".hoja", state="detached")
        U.esperar(pg, "!document.querySelector('.hoy-protagonista.hoy-prota-rojo')", 4000)
        check("[decidir] la alerta roja desaparece de Hoy", pg.locator(".hoy-prota-rojo").count() == 0 and "Voy a llamar" not in pg.locator("#view").inner_text())
        check("[decidir] avisa lo anotado con Deshacer", pg.locator(".avisito", has_text="Anotado: Voy a llamar a mi veterinario").count() == 1 and pg.locator(".avisito button", has_text="Deshacer").count() == 1)
        dec = pg.evaluate("DB.obtener('lotes', %r).then(l => l.decisiones)" % lid)
        check("[decidir] se guarda en el lote: opción, texto, fecha y hasta", len(dec) == 1 and dec[0]["opcion"] == "vet" and dec[0]["fecha"] == dec[0]["hasta"] and dec[0]["medida"] > 0 and dec[0]["alerta"].startswith("mortalidad-"), dec)
        check("[decidir] sin almacén nuevo (IndexedDB sin migración)", pg.evaluate("DB.STORES.length") == 6)
        U.esperar(pg, "window.__nativo.some(x => x.p === 'Preferences' && x.m === 'set')", 4000)
        resumen = pg.evaluate("window.__nativo.filter(x => x.p === 'Preferences' && x.m === 'set').map(x => JSON.parse(x.o.value)).pop()")
        check("[decidir] el widget deja de tener urgentes", resumen["urgentes"] == 0 and all(t["gravedad"] != "rojo" for t in resumen["tareas"]), resumen)
        # Registro visible en el lote
        pg.evaluate("(h) => { location.hash = h; }", f"#/lote/{lid}/registros"); pg.wait_for_selector(".lt-decisiones")
        txt = pg.locator(".lt-decisiones").inner_text()
        check("[decidir] el lote muestra lo decidido", "Voy a llamar a mi veterinario" in txt and "Mortalidad alta" in txt, txt)
        check("[decidir] sin desborde en el lote", not pg.evaluate(U.DESBORDE))
        if CAPTURAS: pg.screenshot(path=str(CAPTURAS / "lote-decisiones-360.png"))
        # Empeora: otra muerte hoy -> la alerta vuelve
        pg.evaluate("""async (lid) => { const r = await DB.obtener('registros', 'r-m'); r.datos.cantidad += 1; await DB.guardar('registros', r); App.refrescar(); }""", lid)
        pg.evaluate("(h) => { location.hash = h; }", "#/hoy"); pg.wait_for_selector("#view .hoy-protagonista")
        U.esperar(pg, "!!document.querySelector('.hoy-prota-rojo')", 4000)
        check("[decidir] si hay más muertes, la alerta roja vuelve", pg.locator(".hoy-prota-rojo").count() == 1)
        # Deshacer: decide de nuevo y deshace desde el aviso
        pg.locator(".hoy-protagonista button", has_text="Ver qué hacer").click(); pg.wait_for_selector(".hoja .rec-hoja")
        pg.locator(".hoja .rec-opcion").first.click(); pg.wait_for_selector(".hoja", state="detached")
        U.esperar(pg, "!document.querySelector('.hoy-prota-rojo')", 4000)
        pg.locator(".avisito button", has_text="Deshacer").click()
        U.esperar(pg, "!!document.querySelector('.hoy-prota-rojo')", 4000)
        n = pg.evaluate("DB.obtener('lotes', %r).then(l => l.decisiones.length)" % lid)
        check("[decidir] Deshacer devuelve la alerta y quita esa decisión (queda la anterior)", pg.locator(".hoy-prota-rojo").count() == 1 and n == 1, n)
        # La vista Hoy no depende de una decisión: el retiro no ofrece opciones.
        ctx.close()
        ctx = U.nuevo_contexto(br, viewport={"width": 360, "height": 760})
        pg = ctx.new_page(); pg.goto(url); pg.wait_for_selector("#view .pantalla")
        pg.evaluate(SEMBRAR, {"retiro": True}); pg.reload(); pg.wait_for_selector("#view .hoy-protagonista")
        pg.locator(".hoy-protagonista button", has_text="Ver qué hacer").click(); pg.wait_for_selector(".hoja .rec-hoja")
        check("[decidir] el retiro de medicamento no ofrece ocultar la alerta", pg.locator(".hoja .rec-opcion").count() == 0)
        ctx.close()
        br.close()
    check("sin errores de consola ni de página", not errores, errores[:5])
    print("\nTODO OK" if not fallos else f"\n{fallos} FALLO(S)"); sys.exit(1 if fallos else 0)


main()
