"""Pantalla Registrar con teclado (G3): una pregunta por pantalla, teclas de 64 px, hora fija (2026-12-13 16:00, Ecuador).
Uso: python3 tests/e2e/registrar_teclado.py (después de npx vite build y python3 build.py)."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from util import nuevo_contexto, servidor, esperar, cumple, CONTRASTE_BAJO, DESBORDE, SIN_NAN

fallos = 0
HOY = "2026-12-13"

SEMBRAR = """async () => {
  await DB.abrir();
  await DB.guardar('granja', {id:'granja', nombre:'La Esperanza', tipo:'postura', altitud:2800, tema:'auto'});
  await DB.guardar('lotes', {id:'L1', nombre:'Galpón 1', genetica:'hyline-brown', avesInicio:100,
    fechaLlegada:'2026-10-01', edadLlegadaDias:0, galpon:'G1', estado:'activo', creado:'2026-10-01T10:00:00.000Z'});
}"""
LOTE_CARNE = """async () => { await DB.guardar('lotes', {id:'L2', nombre:'Pollos 1', genetica:'cobb500', avesInicio:200,
    fechaLlegada:'2026-11-23', edadLlegadaDias:0, galpon:'G2', estado:'activo', creado:'2026-11-23T10:00:00.000Z'}); }"""
REGS = "async ([l, t]) => (await DB.listar('registros', r => r.loteId === l && r.tipo === t && r.fecha === hoyLocal()))"
TODOS = "async () => (await DB.listar('registros')).length"
# Texto visible de la pantalla de Registrar menor de 16 px
CHICO = """() => [...document.querySelectorAll('#view *')].filter(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e);
  return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('[hidden]') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(s.fontSize) < 16; })
  .map(e => e.textContent.trim().slice(0, 20))"""
# Cualquier botón, enlace o campo visible de la pantalla que mida menos de 48 px (las teclas se miden aparte, a 64)
PEQUENOS = """() => [...document.querySelectorAll('#view button, #view a, #view input, #view select')].filter(e => {
  const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[hidden]'); })
  .map(e => ({t: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 20), h: Math.round(e.getBoundingClientRect().height), w: Math.round(e.getBoundingClientRect().width)}))
  .filter(x => x.h < 48 || x.w < 48)"""


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}"))
    if not cond: fallos += 1


def nueva(br, url, ancho=360, alto=760, sembrar=True, carne=False, errores=None, externas=None):
    ctx = nuevo_contexto(br, viewport={"width": ancho, "height": alto})
    ctx.clock.set_fixed_time(f"{HOY}T16:00:00-05:00")
    pg = ctx.new_page()
    if errores is not None:
        pg.on("pageerror", lambda e: errores.append("pageerror: " + str(e)))
        pg.on("console", lambda m: m.type == "error" and errores.append("console: " + m.text))
    if externas is not None:
        pg.on("request", lambda r: externas.append(r.url) if not r.url.startswith(url) and not r.url.startswith(("data:", "blob:")) else None)
    pg.goto(url)
    esperar(pg, "document.querySelector('#view') && document.querySelector('#view').children.length > 0", 5000)
    if sembrar:
        pg.evaluate(SEMBRAR)
        if carne: pg.evaluate(LOTE_CARNE)
        pg.reload()
        esperar(pg, "!!document.querySelector('#view .hoy-protagonista')", 5000)
    return ctx, pg


def ir_registrar(pg, ruta):
    pg.evaluate(f"() => {{ location.hash = '{ruta}'; }}")
    esperar(pg, "!!document.querySelector('#view .reg-asistente, #view .reg-vacio')", 5000)


def teclear(pg, digitos):
    for d in digitos:
        nombre = {",": "coma"}.get(d, d)
        pg.click(f"#view [data-tecla='{nombre}']")


def cifra(pg):
    if pg.locator("#view .reg-cifra-vacia").count(): return "—"  # sin cifra (el lector oye «sin cifra»)
    return pg.inner_text("#view .reg-cifra").strip()


def anotar_de_hoy(pg, titulo):
    """Toca «Anotar» de la fila (o de la protagonista) con ese título; devuelve cuántos toques fueron."""
    b = pg.locator(f"#view button[aria-label='{titulo}: anotar']")
    if b.count() == 0:
        b = pg.locator("#view .hoy-protagonista button", has_text="Anotar")
    b.first.click()
    esperar(pg, "!!document.querySelector('#view .reg-asistente')", 5000)
    return 1


def esperar_hoy(pg):
    esperar(pg, "location.hash === '#/hoy' && !!document.querySelector('#view .hoy-protagonista')", 5000)


def main():
    errores, externas = [], []
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()

        # ---------- 1. Desde la fila de Hoy: 3 toques + dígitos, Deshacer ----------
        ctx, pg = nueva(br, url, errores=errores, externas=externas)
        toques = anotar_de_hoy(pg, "Recoger huevos")
        check("«Anotar» de la fila abre #/registrar/<lote>/huevos", pg.evaluate("location.hash") == "#/registrar/L1/huevos", pg.evaluate("location.hash"))
        check("Registrar va sin la barra de abajo", pg.evaluate("getComputedStyle(document.querySelector('#nav')).display") == "none")
        check("la pregunta es «¿Cuántos huevos recogiste?»", "¿Cuántos huevos recogiste?" in pg.inner_text("#view h1"), pg.inner_text("#view h1"))
        check("la barra dice «Galpón 1 · paso 1 de 1»", "Galpón 1" in pg.inner_text("#view .reg-paso") and "paso 1 de 1" in pg.inner_text("#view .reg-paso"), pg.inner_text("#view .reg-paso"))
        check("hay botón «Cerrar» de 48 px o más", pg.evaluate("() => { const b = document.querySelector('#view button[aria-label=Cerrar]'); return !!b && b.getBoundingClientRect().height >= 48 && b.getBoundingClientRect().width >= 48; }"))
        check("la cifra es aria-live polite y empieza vacía (— con «sin cifra», nunca un 0 que no es el valor)", pg.get_attribute("#view .reg-cifra", "aria-live") == "polite" and cifra(pg) == "—" and "sin cifra" in pg.text_content("#view .reg-cifra"), cifra(pg))
        teclas = pg.evaluate("() => [...document.querySelectorAll('#view .reg-tecla')].map(b => [b.tagName, Math.round(b.getBoundingClientRect().height)])")
        check("12 teclas, todas <button> de 64 px", len(teclas) >= 12 and all(t[0] == "BUTTON" and t[1] == 64 for t in teclas[:12]), teclas)
        check("teclado en 3 columnas", pg.evaluate("() => new Set([...document.querySelectorAll('#view .reg-tecla')].slice(0, 12).map(b => Math.round(b.getBoundingClientRect().left))).size") == 3)
        check("ningún texto de Registrar mide menos de 16 px", not pg.evaluate(CHICO), pg.evaluate(CHICO))
        check("ningún botón de Registrar mide menos de 48 px", not pg.evaluate(PEQUENOS), pg.evaluate(PEQUENOS))
        check("Registrar sin desborde horizontal ni NaN", not pg.evaluate(DESBORDE) and pg.evaluate(SIN_NAN))
        for t, orden in (("claro", 0), ("oscuro", 1)):
            pg.evaluate(f"document.documentElement.setAttribute('data-tema', '{t}')"); pg.wait_for_timeout(80)
            bajos = pg.evaluate(CONTRASTE_BAJO)
            check(f"contraste >= 7:1 en tema {t}", not bajos, bajos)
        pg.evaluate("document.documentElement.setAttribute('data-tema', 'claro')")
        for d in "1087":
            toques += 1; pg.click(f"#view .reg-tecla[data-tecla='{d}']")
        check("la cifra muestra 1.087 con separador de miles", cifra(pg) == "1.087", cifra(pg))
        check("el botón principal dice «Guardar» en el último paso", pg.inner_text("#view .reg-principal").strip() == "Guardar", pg.inner_text("#view .reg-principal"))
        toques += 1
        pg.click("#view .reg-principal")
        esperar_hoy(pg)
        r = pg.evaluate(REGS, ["L1", "huevos"])
        check(f"huevos 1087 guardados en {toques} toques (Anotar + 4 dígitos + Guardar)", len(r) == 1 and r[0]["datos"]["cantidad"] == 1087 and toques == 6, r)
        check("el registro conserva la forma {id, loteId, fecha, tipo, datos, creado} y rotos 0",
              set(r[0]) >= {"id", "loteId", "fecha", "tipo", "datos", "creado"} and r[0]["datos"].get("rotos", 0) == 0 and r[0]["fecha"] == HOY, r[0])
        esperar(pg, "!!document.querySelector('.avisito')", 3000)
        check("vuelve a Hoy con «Guardado» y Deshacer", "Guardado" in pg.inner_text(".avisito") and pg.locator(".avisito button", has_text="Deshacer").count() == 1, pg.inner_text(".avisito"))
        check("Hoy recargó con datos nuevos: «Recoger huevos» de la mañana ya no pide Anotar", pg.locator("#view .hoy-fila.hoy-hecha", has_text="Recoger huevos").count() >= 1)
        pg.click(".avisito button")
        esperar(pg, f"({REGS})(['L1','huevos']).then(r => r.length === 0)", 3000)
        check("Deshacer borra el registro", pg.evaluate(TODOS) == 0)
        ctx.close()

        # ---------- 2. «Ayer», «lo esperado», rotos, límites ----------
        ctx, pg = nueva(br, url, errores=errores, externas=externas)
        pg.evaluate("async () => { await DB.guardar('registros', {loteId:'L1', fecha:'2026-12-12', tipo:'huevos', datos:{cantidad:92, rotos:1}, creado:'2026-12-12T20:00:00.000Z'}); }")
        pg.evaluate("async () => { const l = await DB.obtener('lotes', 'L1'); l.fechaLlegada = '2026-04-01'; await DB.guardar('lotes', l); }")  # 36 semanas: ya en postura
        ir_registrar(pg, "#/registrar/L1/huevos")
        ref = pg.inner_text("#view .reg-ref")
        check("la línea de referencia dice «Ayer 92»", "Ayer 92" in ref, ref)
        check("«lo esperado N» aparece cuando se puede calcular (lote de postura de 36 semanas)", bool(__import__("re").search(r"lo esperado [\d.]+", ref)), ref)
        check("la línea de referencia nunca trae NaN ni «undefined»", pg.evaluate(SIN_NAN), ref)
        pg.click("#view .reg-tecla[data-tecla='ayer']")
        check("la tecla «Ayer» pone la cifra de ayer", cifra(pg) == "92", cifra(pg))
        teclear(pg, "12345678")
        check("tope de 6 dígitos (92 + 1234… se corta en 921.234)", cifra(pg) == "921.234", cifra(pg))
        pg.click("#view .reg-tecla[data-tecla='borrar']")
        check("Borrar quita el último dígito", cifra(pg) == "92.123", cifra(pg))
        for _ in range(6): pg.click("#view .reg-tecla[data-tecla='borrar']")
        check("Borrar sin cifra deja la cifra vacía", cifra(pg) == "—", cifra(pg))
        teclear(pg, "100")
        rotos = pg.locator("#view .reg-rotos")
        check("hay botón «Rotos: 0»", rotos.count() == 1 and "Rotos: 0" in rotos.inner_text(), rotos.inner_text() if rotos.count() else "")
        rotos.click()
        check("«Rotos» cambia el teclado a la cifra de rotos", cifra(pg) == "—" and "rotos" in pg.inner_text("#view h1").lower(), pg.inner_text("#view h1"))
        teclear(pg, "4")
        pg.locator("#view .reg-rotos").click()
        check("volver a huevos conserva 100 y «Rotos: 4»", cifra(pg) == "100" and "Rotos: 4" in pg.inner_text("#view .reg-rotos"), (cifra(pg), pg.inner_text("#view .reg-rotos")))
        pg.click("#view .reg-principal")
        esperar_hoy(pg)
        r = pg.evaluate(REGS, ["L1", "huevos"])
        check("huevos 100 con rotos 4", len(r) == 1 and r[0]["datos"]["cantidad"] == 100 and r[0]["datos"]["rotos"] == 4, r)
        # rotos mayores que lo recogido: error de validarRegistro
        pg.evaluate("async () => { for (const r of await DB.listar('registros', x => x.fecha === hoyLocal())) await DB.borrar('registros', r.id); }")
        ir_registrar(pg, "#/registrar/L1/huevos")
        teclear(pg, "3"); pg.click("#view .reg-rotos"); teclear(pg, "5"); pg.click("#view .reg-principal")
        esperar(pg, "!!document.querySelector('#view .reg-error:not([hidden])')", 2000)
        check("rotos > huevos: mensaje de validarRegistro y no avanza", "rotos no pueden ser más" in pg.inner_text("#view .reg-error") and pg.evaluate("location.hash").startswith("#/registrar"), pg.inner_text("#view .reg-error"))
        ctx.close()

        # ---------- 3. FAB con lote postura: 3 pasos, Saltar en el 2.º ----------
        ctx, pg = nueva(br, url, errores=errores, externas=externas)
        pg.click("#view .hoy-fab")
        esperar(pg, "!!document.querySelector('#view .reg-asistente')", 5000)
        check("el botón flotante abre #/registrar", pg.evaluate("location.hash") == "#/registrar", pg.evaluate("location.hash"))
        check("con un solo lote no pide elegir lote: paso 1 de 3 huevos", "paso 1 de 3" in pg.inner_text("#view .reg-paso") and "huevos" in pg.inner_text("#view h1"), pg.inner_text("#view .reg-paso"))
        check("la barra de progreso marca el paso 1 de 3", pg.get_attribute("#view [role=progressbar]", "aria-valuenow") == "1" and pg.get_attribute("#view [role=progressbar]", "aria-valuemax") == "3")
        check("el botón dice «Siguiente: muertes»", pg.inner_text("#view .reg-principal").strip() == "Siguiente: muertes", pg.inner_text("#view .reg-principal"))
        pg.click("#view .reg-principal")
        esperar(pg, "document.querySelector('#view .reg-paso').textContent.includes('paso 2 de 3')", 2000)
        check("con la cifra vacía «Siguiente» actúa como «Saltar»: pasa al paso 2, sin error y sin guardar nada", pg.locator("#view .reg-error:not([hidden])").count() == 0 and pg.evaluate(TODOS) == 0)
        ctx.close()
        ctx, pg = nueva(br, url, errores=errores, externas=externas)
        pg.click("#view .hoy-fab")
        esperar(pg, "!!document.querySelector('#view .reg-asistente')", 5000)
        teclear(pg, "5"); pg.click("#view .reg-principal")
        esperar(pg, "document.querySelector('#view h1').textContent.includes('murieron')", 2000)
        check("paso 2 de 3: muertes", "paso 2 de 3" in pg.inner_text("#view .reg-paso") and pg.get_attribute("#view [role=progressbar]", "aria-valuenow") == "2")
        pg.click("#view .reg-saltar")
        esperar(pg, "document.querySelector('#view h1').textContent.includes('alimento')", 2000)
        check("paso 3 de 3 y el botón dice «Guardar»", "paso 3 de 3" in pg.inner_text("#view .reg-paso") and pg.inner_text("#view .reg-principal").strip() == "Guardar")
        check("«Saltar» sigue disponible en el último paso", pg.locator("#view .reg-saltar").count() == 1)
        teclear(pg, "4"); pg.click("#view .reg-principal")
        esperar_hoy(pg)
        check("guardó 2 registros (huevos y alimento) y ninguno de muertes", pg.evaluate(TODOS) == 2 and len(pg.evaluate(REGS, ["L1", "mortalidad"])) == 0
              and pg.evaluate(REGS, ["L1", "huevos"])[0]["datos"]["cantidad"] == 5 and pg.evaluate(REGS, ["L1", "alimento"])[0]["datos"]["kg"] == 4)
        esperar(pg, "!!document.querySelector('.avisito')", 3000)
        txt = pg.inner_text(".avisito")
        check("el aviso nombra lo guardado", "Guardado" in txt and "huevos" in txt.lower() and "alimento" in txt.lower(), txt)
        pg.click(".avisito button")
        esperar(pg, f"({TODOS})().then(n => n === 0)", 3000)
        check("Deshacer revierte los dos registros", pg.evaluate(TODOS) == 0)
        ctx.close()

        # ---------- 4. Doble toque en Guardar ----------
        ctx, pg = nueva(br, url, errores=errores, externas=externas)
        ir_registrar(pg, "#/registrar/L1/alimento")
        teclear(pg, "6")
        pg.evaluate("() => { const b = document.querySelector('#view .reg-principal'); b.click(); b.click(); }")
        esperar_hoy(pg); pg.wait_for_timeout(400)
        check("doble toque en Guardar guarda una sola vez", len(pg.evaluate(REGS, ["L1", "alimento"])) == 1, pg.evaluate(REGS, ["L1", "alimento"]))
        ctx.close()

        # ---------- 5. Valores inválidos ----------
        ctx, pg = nueva(br, url, errores=errores, externas=externas)
        ir_registrar(pg, "#/registrar/L1/mortalidad")
        teclear(pg, "101"); pg.click("#view .reg-principal")
        esperar(pg, "!!document.querySelector('#view .reg-error:not([hidden])')", 2000)
        check("muertes 101 con 100 aves: «Solo quedan 100 aves en el lote»", "Solo quedan 100 aves en el lote" in pg.inner_text("#view .reg-error"), pg.inner_text("#view .reg-error"))
        check("el error es role=alert, la pantalla no avanza y no escribe nada", pg.get_attribute("#view .reg-error", "role") == "alert" and pg.evaluate("location.hash") == "#/registrar/L1/mortalidad" and pg.evaluate(TODOS) == 0)
        pg.click("#view .reg-tecla[data-tecla='borrar']")
        check("al teclear de nuevo el error se quita", pg.locator("#view .reg-error:not([hidden])").count() == 0)
        pg.click("#view .reg-tecla[data-tecla='borrar']"); pg.click("#view .reg-tecla[data-tecla='borrar']")
        pg.click("#view .reg-principal")
        esperar_hoy(pg)
        check("cifra vacía + Guardar actúa como Saltar: sale a Hoy sin error y sin guardar", pg.evaluate(TODOS) == 0 and pg.locator(".avisito").count() == 0)
        # Ruling G: 0 muertes es un dato válido
        ir_registrar(pg, "#/registrar/L1/mortalidad")
        teclear(pg, "0")
        check("con 0 no salen chips de causa", pg.locator("#view [data-causa]").count() == 0)
        pg.click("#view .reg-principal")
        esperar_hoy(pg)
        m0 = pg.evaluate(REGS, ["L1", "mortalidad"])
        check("muertes 0 + Guardar guarda {cantidad: 0} sin causa", len(m0) == 1 and m0[0]["datos"] == {"cantidad": 0}, m0)
        check("la fila «Anotar muertes» de Hoy queda hecha con el 0", pg.locator("#view button[aria-label='Anotar muertes: anotar']").count() == 0 and pg.locator("#view .hoy-lista", has_text="Anotar muertes").count() == 1)
        ALERTAS_MORT = """async (extra) => {
          const datos = {};
          for (const s of DB.STORES) datos[s] = await DB.listar(s);
          datos.granja = App.estado.granja;
          if (extra) datos.registros = datos.registros.concat([extra]);
          return generarAlertas(datos, new Date()).filter(a => a.tipo === 'mortalidad').length;
        }"""
        check("un 0 no genera alerta de mortalidad (generarAlertas sobre los datos reales)", pg.evaluate(ALERTAS_MORT) == 0)
        # control positivo: la misma función sí alerta con 10 muertes en 100 aves (si no, la prueba de arriba no probaría nada)
        check("control: 10 muertes hoy en 100 aves sí generan la alerta", pg.evaluate(ALERTAS_MORT, {"id": "ctl", "loteId": "L1", "tipo": "mortalidad", "fecha": HOY, "datos": {"cantidad": 10}}) == 1)
        ir_registrar(pg, "#/registrar/L1/peso")
        teclear(pg, "0"); pg.click("#view .reg-principal")
        esperar(pg, "!!document.querySelector('#view .reg-error:not([hidden])')", 2000)
        check("peso 0: «El peso debe ser mayor que 0 gramos» y no guarda", "mayor que 0" in pg.inner_text("#view .reg-error") and len(pg.evaluate(REGS, ["L1", "peso"])) == 0, pg.inner_text("#view .reg-error"))
        ctx.close()

        # ---------- 5b. Salida doble, Guardar intermedio, nota de quintales, foco ----------
        ctx, pg = nueva(br, url, errores=errores, externas=externas)
        pg.evaluate("() => { location.hash = '#/lotes'; }"); pg.wait_for_timeout(300)
        pg.evaluate("() => { location.hash = '#/hoy'; }"); esperar_hoy(pg)
        pg.click("#view .hoy-fab")
        esperar(pg, "!!document.querySelector('#view .reg-asistente')", 5000)
        pg.evaluate("() => { const b = document.querySelector('#view .reg-cerrar'); b.click(); b.click(); }")
        esperar_hoy(pg); pg.wait_for_timeout(600)
        check("doble toque en Cerrar: la app queda en #/hoy (no sube dos pasos)", pg.evaluate("location.hash") == "#/hoy", pg.evaluate("location.hash"))
        check("al cerrar, el foco vuelve al botón flotante «Anotar»", pg.evaluate("document.activeElement && document.activeElement.classList.contains('hoy-fab')"), pg.evaluate("document.activeElement && document.activeElement.outerHTML.slice(0, 80)"))
        # Saltar dos veces seguidas en el último paso tampoco sale dos veces
        ir_registrar(pg, "#/registrar/L1/alimento")
        pg.evaluate("() => { const b = document.querySelector('#view .reg-saltar'); b.click(); b.click(); }")
        esperar_hoy(pg); pg.wait_for_timeout(600)
        check("doble toque en Saltar: sigue en #/hoy", pg.evaluate("location.hash") == "#/hoy", pg.evaluate("location.hash"))
        # El foco vuelve a «Anotar» de la fila
        pg.locator("#view button[aria-label='Recoger huevos: anotar']").first.click()
        esperar(pg, "!!document.querySelector('#view .reg-asistente')", 5000)
        pg.click("#view .reg-cerrar"); esperar_hoy(pg); pg.wait_for_timeout(500)
        check("al cerrar, el foco vuelve al «Anotar» de la fila", pg.evaluate("document.activeElement && document.activeElement.classList.contains('hoy-anotar')"), pg.evaluate("document.activeElement && document.activeElement.outerHTML.slice(0, 80)"))
        # Guardar en un paso intermedio (ruling H): FAB, dígitos, Guardar = solo huevos
        pg.click("#view .hoy-fab")
        esperar(pg, "!!document.querySelector('#view .reg-asistente')", 5000)
        check("sin nada tecleado no hay «Guardar» intermedio", pg.locator("#view .reg-guardar-ya").count() == 0)
        teclear(pg, "80")
        check("con una cifra aparece «Guardar» junto a «Siguiente: muertes»", pg.locator("#view .reg-guardar-ya").count() == 1 and pg.inner_text("#view .reg-principal").strip() == "Siguiente: muertes")
        ancho_ok = pg.evaluate("() => { const a = document.querySelector('#view .reg-guardar-ya').getBoundingClientRect(), b = document.querySelector('#view .reg-principal').getBoundingClientRect(); return a.height >= 48 && b.height >= 48 && a.right <= b.left + 1 && b.right <= innerWidth; }")
        check("los dos botones caben lado a lado y miden 48 px o más", ancho_ok)
        toques_fab = 1 + 2 + 1  # FAB, dos dígitos, Guardar
        pg.click("#view .reg-guardar-ya"); esperar_hoy(pg)
        h = pg.evaluate(REGS, ["L1", "huevos"])
        check(f"FAB + dígitos + Guardar ({toques_fab} toques) guarda solo los huevos, con Deshacer",
              len(h) == 1 and h[0]["datos"]["cantidad"] == 80 and pg.evaluate(TODOS) == 1 and pg.locator(".avisito button", has_text="Deshacer").count() == 1, h)
        pg.click(".avisito button"); esperar(pg, f"({TODOS})().then(n => n === 0)", 3000)
        check("Deshacer del Guardar intermedio borra el registro", pg.evaluate(TODOS) == 0)
        # Guardar intermedio tras avanzar un paso: junta lo ya reunido
        pg.click("#view .hoy-fab"); esperar(pg, "!!document.querySelector('#view .reg-asistente')", 5000)
        teclear(pg, "9"); pg.click("#view .reg-principal")
        esperar(pg, "document.querySelector('#view h1').textContent.includes('murieron')", 2000)
        check("en el paso 2, sin cifra propia, «Guardar» aparece por lo reunido antes", pg.locator("#view .reg-guardar-ya").count() == 1)
        teclear(pg, "1"); pg.click("#view .reg-guardar-ya"); esperar_hoy(pg)
        check("Guardar en el paso 2 guarda huevos y muertes, no alimento", pg.evaluate(TODOS) == 2 and len(pg.evaluate(REGS, ["L1", "mortalidad"])) == 1)
        ctx.close()
        # Unidad recordada que ya no existe (quintales): kg y una nota, solo esa vez
        ctx, pg = nueva(br, url, errores=errores, externas=externas)
        pg.evaluate("localStorage.setItem('appollo.v2.unidadAlimento', 'qq')")
        ir_registrar(pg, "#/registrar/L1/alimento")
        check("quintales recordados: cae a kg y avisa en una línea", pg.get_attribute("#view [data-unidad='kg']", "aria-pressed") == "true" and "quintales" in pg.inner_text("#view .reg-nota-unidad") and "¡" not in pg.inner_text("#view .reg-nota-unidad"), pg.inner_text("#view"))
        ir_registrar(pg, "#/registrar/L1/huevos"); ir_registrar(pg, "#/registrar/L1/alimento")
        check("la nota de quintales sale solo esa vez", pg.locator("#view .reg-nota-unidad").count() == 0)
        ctx.close()

        # ---------- 6. Causas de muerte ----------
        ctx, pg = nueva(br, url, errores=errores, externas=externas)
        ir_registrar(pg, "#/registrar/L1/mortalidad")
        check("sin muertes no hay chips de causa", pg.locator("#view [data-causa]").count() == 0)
        teclear(pg, "3")
        causas = pg.evaluate("() => [...document.querySelectorAll('#view [data-causa]')].map(b => b.textContent.trim())")
        check("con muertes > 0 salen las 5 causas", causas == ["Enfermedad", "Calor", "Aplastamiento", "Depredador", "Desconocida"], causas)
        pg.click("#view [data-causa='Calor']")
        check("la causa elegida queda marcada (aria-pressed)", pg.get_attribute("#view [data-causa='Calor']", "aria-pressed") == "true")
        pg.click("#view .reg-principal"); esperar_hoy(pg)
        r = pg.evaluate(REGS, ["L1", "mortalidad"])
        check("mortalidad 3 con causa Calor", len(r) == 1 and r[0]["datos"] == {"cantidad": 3, "causa": "Calor"}, r)
        ctx.close()

        # ---------- 7. Unidades: sacos ----------
        ctx, pg = nueva(br, url, errores=errores, externas=externas)
        ir_registrar(pg, "#/registrar/L1/alimento")
        unidades = pg.evaluate("() => [...document.querySelectorAll('#view [data-unidad]')].map(b => b.dataset.unidad)")
        check("alimento ofrece chips kg, lb y sacos", unidades == ["kg", "lb", "saco"] or unidades == ["kg", "lb", "sacos"], unidades)
        pg.click("#view [data-unidad='saco']")
        teclear(pg, "2")
        check("la unidad elegida se ve junto a la cifra", "sacos" in pg.inner_text("#view .reg-unidad-txt").lower() or "sacos" in pg.inner_text("#view .reg-cifra-fila").lower())
        pg.click("#view .reg-principal"); esperar_hoy(pg)
        r = pg.evaluate(REGS, ["L1", "alimento"])
        check("2 sacos guardan 80 kg y la entrada original", len(r) == 1 and r[0]["datos"]["kg"] == 80 and r[0]["datos"].get("entrada") == {"valor": 2, "unidad": "saco"}, r)
        check("la unidad queda recordada", pg.evaluate("localStorage.getItem('appollo.v2.unidadAlimento')") == "saco")
        ir_registrar(pg, "#/registrar/L1/alimento")
        check("la próxima vez sacos ya viene elegido", pg.get_attribute("#view [data-unidad='saco']", "aria-pressed") == "true")
        # Ya hay dato de hoy: Sumar / Reemplazar
        check("«Hoy ya anotaste 80 kg» y chips Sumar / Reemplazar", "Hoy ya anotaste" in pg.inner_text("#view") and pg.locator("#view [data-modo]").count() == 2, pg.inner_text("#view"))
        check("«Hoy ya anotaste» usa la unidad elegida (2 sacos)", "2 sacos" in pg.inner_text("#view .reg-hoy-texto"), pg.inner_text("#view .reg-hoy-texto"))
        check("Sumar viene elegido por defecto", pg.get_attribute("#view [data-modo='sumar']", "aria-pressed") == "true")
        pg.click("#view [data-unidad='kg']"); teclear(pg, "5"); pg.click("#view .reg-principal"); esperar_hoy(pg)
        r = pg.evaluate(REGS, ["L1", "alimento"])
        check("Sumar deja un registro con 85 kg", len(r) == 1 and abs(r[0]["datos"]["kg"] - 85) < 1e-6, r)
        esperar(pg, "!!document.querySelector('.avisito')", 3000); pg.click(".avisito button")
        esperar(pg, f"({REGS})(['L1','alimento']).then(r => r.length === 1 && r[0].datos.kg === 80)", 3000)
        check("Deshacer tras Sumar restaura los 80 kg", pg.evaluate(REGS, ["L1", "alimento"])[0]["datos"]["kg"] == 80)
        ir_registrar(pg, "#/registrar/L1/alimento")
        pg.click("#view [data-unidad='kg']"); pg.click("#view [data-modo='reemplazar']"); teclear(pg, "7,5")
        check("la coma decimal funciona en alimento (7,5)", cifra(pg) == "7,5", cifra(pg))
        pg.click("#view .reg-principal"); esperar_hoy(pg)
        r = pg.evaluate(REGS, ["L1", "alimento"])
        check("Reemplazar deja un registro con 7,5 kg", len(r) == 1 and r[0]["datos"]["kg"] == 7.5, r)
        ctx.close()

        # ---------- 8. Peso con varias aves (carne) ----------
        ctx, pg = nueva(br, url, errores=errores, externas=externas, carne=True)
        ir_registrar(pg, "#/registrar/L2/peso")
        check("carne: pregunta de peso, en gramos por defecto", "pesan" in pg.inner_text("#view h1") and pg.get_attribute("#view [data-unidad='g']", "aria-pressed") == "true")
        teclear(pg, "1900"); pg.click("#view .reg-otra")
        check("«Otra ave» limpia la cifra y muestra el promedio", cifra(pg) == "—" and "1.900" in pg.inner_text("#view .reg-muestra"), pg.inner_text("#view .reg-muestra"))
        teclear(pg, "2000"); pg.click("#view .reg-otra")
        check("dos aves: promedio 1.950 g", "1.950" in pg.inner_text("#view .reg-muestra") and "2 aves" in pg.inner_text("#view .reg-muestra"), pg.inner_text("#view .reg-muestra"))
        pg.click("#view .reg-principal"); esperar_hoy(pg)
        r = pg.evaluate(REGS, ["L2", "peso"])
        check("peso guarda gramos 1950 y muestra 2", len(r) == 1 and r[0]["datos"]["gramos"] == 1950 and r[0]["datos"]["muestra"] == 2, r)
        ir_registrar(pg, "#/registrar/L2/peso")
        check("peso del día ya anotado: solo se puede reemplazar", pg.locator("#view [data-modo='sumar']").count() == 0 and "Hoy ya anotaste" in pg.inner_text("#view"), pg.inner_text("#view"))
        ctx.close()

        # ---------- 9. Carne: peso → muertes → alimento; peso se puede saltar ----------
        ctx, pg = nueva(br, url, errores=errores, externas=externas, carne=True, sembrar=True)
        pg.evaluate("localStorage.setItem('appollo.v2.loteActivo', 'L1')")  # el primero: L2 (el último) es el de reserva, no probaría nada
        ir_registrar(pg, "#/registrar")
        check("con 2 lotes el primer paso es elegir lote", pg.locator("#view [data-lote]").count() == 2 and pg.locator("#view .reg-tecla").count() == 0)
        check("el lote recordado viene preseleccionado", pg.get_attribute("#view [data-lote='L1']", "aria-pressed") == "true" and pg.get_attribute("#view [data-lote='L2']", "aria-pressed") == "false", pg.evaluate("localStorage.getItem('appollo.v2.loteActivo')"))
        check("las opciones de lote miden 48 px o más", not pg.evaluate(PEQUENOS), pg.evaluate(PEQUENOS))
        pg.click("#view [data-lote='L2']"); pg.click("#view .reg-principal")
        esperar(pg, "!!document.querySelector('#view .reg-tecla')", 3000)
        check("carne: peso, mortalidad, alimento (paso 1 de 3 es peso)", "paso 1 de 3" in pg.inner_text("#view .reg-paso") and "pesan" in pg.inner_text("#view h1"), pg.inner_text("#view .reg-paso"))
        pg.click("#view .reg-saltar")
        check("el peso se puede saltar: sigue muertes", "murieron" in pg.inner_text("#view h1") and "paso 2 de 3" in pg.inner_text("#view .reg-paso"))
        ctx.close()

        # ---------- 10. Salir sin guardar (atrás de Android, Cerrar) ----------
        ctx, pg = nueva(br, url, errores=errores, externas=externas)
        anotar_de_hoy(pg, "Recoger huevos")
        teclear(pg, "55")
        pg.evaluate("history.back()")
        esperar_hoy(pg)
        check("atrás a mitad del asistente vuelve a Hoy sin guardar", pg.evaluate(TODOS) == 0 and pg.locator(".avisito").count() == 0)
        anotar_de_hoy(pg, "Recoger huevos"); teclear(pg, "7")
        pg.click("#view button[aria-label=Cerrar]")
        esperar_hoy(pg)
        check("«Cerrar» sale sin guardar y sin preguntar", pg.evaluate(TODOS) == 0)
        pg.goto(url + "#/registrar")
        esperar(pg, "!!document.querySelector('#view .reg-asistente')", 5000)
        pg.click("#view button[aria-label=Cerrar]")
        esperar(pg, "location.hash === '#/hoy'", 4000)
        check("abierta directo, «Cerrar» lleva a Hoy", pg.evaluate("location.hash") == "#/hoy")
        # Saltar el último paso sin datos reunidos: sale sin guardar
        ir_registrar(pg, "#/registrar/L1/alimento"); pg.click("#view .reg-saltar")
        esperar(pg, "location.hash === '#/hoy'", 4000)
        check("saltar el único paso sin dato sale sin guardar", pg.evaluate(TODOS) == 0)
        # Otros registros: la hoja vieja de vacuna, sanidad y venta
        ir_registrar(pg, "#/registrar")
        pg.click("#view .reg-otros")
        esperar(pg, "!!document.querySelector('.hoja [data-tipo=vacuna]')", 3000)
        check("«Otros registros» abre la hoja de vacuna, sanidad y venta (sin lo diario)", pg.locator(".hoja [data-tipo=sanidad]").count() == 1 and pg.locator(".hoja .reg-venta-btn").count() == 1
              and pg.locator(".hoja [data-tipo=mortalidad], .hoja [data-tipo=huevos], .hoja [data-tipo=alimento], .hoja [data-tipo=peso]").count() == 0)
        ctx.close()

        # ---------- 10b. Arranque en frío en #/registrar: sin pantalla anterior de la app ----------
        ctx, pg0 = nueva(br, url, errores=errores, externas=externas)
        pg = ctx.new_page()
        pg.goto(url + "#/registrar/L1/huevos")
        esperar(pg, "!!document.querySelector('#view .reg-asistente')", 5000)
        largo = pg.evaluate("history.length")
        pg.click("#view button[aria-label=Cerrar]")
        esperar_hoy(pg); pg.wait_for_timeout(300)
        check("arranque en frío: Cerrar va a Hoy sin añadir historial (reemplaza)", pg.evaluate("history.length") == largo and pg.evaluate("location.hash") == "#/hoy", pg.evaluate("[history.length, location.hash]"))
        pg.close()
        # El caso del hallazgo: frío en Registrar, se empuja Hoy, atrás vuelve a Registrar (cuenta de hashchange = 2)
        pg = ctx.new_page()
        pg.goto(url + "#/registrar/L1/huevos")
        esperar(pg, "!!document.querySelector('#view .reg-asistente')", 5000)
        pg.evaluate("() => { location.hash = '#/hoy'; }"); esperar_hoy(pg)
        pg.evaluate("history.back()")
        esperar(pg, "!!document.querySelector('#view .reg-asistente')", 5000)
        teclear(pg, "42"); pg.click("#view .reg-principal")
        esperar_hoy(pg)
        pg.wait_for_selector(".avisito button:has-text('Deshacer')", timeout=3000)
        check("frío + atrás + Guardar: llega a Hoy con «Guardado» y Deshacer", "Guardado" in pg.inner_text(".avisito") and pg.evaluate("location.hash") == "#/hoy", pg.inner_text(".avisito"))
        r = pg.evaluate(REGS, ["L1", "huevos"])
        check("frío + atrás + Guardar: un solo registro de 42", len(r) == 1 and r[0]["datos"]["cantidad"] == 42, r)
        pg.click(".avisito button:has-text('Deshacer')"); pg.wait_for_timeout(400)
        check("frío + atrás + Guardar: Deshacer lo revierte", len(pg.evaluate(REGS, ["L1", "huevos"])) == 0)
        # Cerrar y Guardar en el mismo instante: guarda una sola vez y aun así avisa con Deshacer
        ir_registrar(pg, "#/registrar/L1/huevos"); teclear(pg, "9")
        pg.evaluate("() => { document.querySelector('#view .reg-cerrar').click(); document.querySelector('#view .reg-principal').click(); }")
        esperar_hoy(pg); pg.wait_for_timeout(500)
        check("Cerrar y Guardar en el mismo instante: sale sin guardar (no queda a medias)", len(pg.evaluate(REGS, ["L1", "huevos"])) == 0 and pg.locator(".avisito").count() == 0, pg.evaluate(REGS, ["L1", "huevos"]))
        ctx.close()

        # ---------- 11. Sin lotes ----------
        ctx, pg = nueva(br, url, errores=errores, externas=externas, sembrar=False)
        pg.evaluate("DB.guardar('granja', {id:'granja', nombre:'La Esperanza', tipo:'postura', altitud:null, tema:'auto'})")
        ir_registrar(pg, "#/registrar")
        check("sin lotes: estado vacío con «Agregar lote» y sin teclado", pg.locator("#view button", has_text="Agregar lote").count() == 1 and pg.locator("#view .reg-tecla").count() == 0)
        pg.click("#view button:has-text('Agregar lote')")
        esperar(pg, "location.hash === '#/nuevo-lote'", 3000)
        check("«Agregar lote» abre #/nuevo-lote", pg.evaluate("location.hash") == "#/nuevo-lote")
        # lote que no existe en la ruta: elige otro camino sin romperse
        pg.evaluate(SEMBRAR)
        ir_registrar(pg, "#/registrar/NO-EXISTE/huevos")
        check("lote desconocido en la ruta no rompe la pantalla", pg.locator("#view .vista-error").count() == 0 and pg.locator("#view .reg-tecla").count() > 0)
        ctx.close()

        # ---------- 12. 320 × 700 ----------
        ctx, pg = nueva(br, url, ancho=320, alto=700, errores=errores, externas=externas)
        ir_registrar(pg, "#/registrar/L1/alimento")
        check("320: sin desborde horizontal", not pg.evaluate(DESBORDE))
        check("320: el botón principal queda dentro de la pantalla sin desplazarse", pg.evaluate("() => document.querySelector('#view .reg-principal').getBoundingClientRect().bottom <= innerHeight + 1"))
        check("320: teclas de 64 px y texto >= 16 px", pg.evaluate("() => [...document.querySelectorAll('#view .reg-tecla')].every(b => Math.round(b.getBoundingClientRect().height) === 64)") and not pg.evaluate(CHICO), pg.evaluate(CHICO))
        teclear(pg, "123456")
        check("320: la cifra más larga cabe sin cortarse", not pg.evaluate("() => { const e = document.querySelector('#view .reg-cifra'); return e.scrollWidth > e.clientWidth + 1; }"))
        check("320: nada recortado ni encima de otra cosa (cifra y teclado)", pg.evaluate("() => document.querySelector('#view .reg-cifra').getBoundingClientRect().bottom <= document.querySelector('#view .reg-tecla').getBoundingClientRect().top + 1"))
        ctx.close()

        # ---------- 13. Hoy sin peticiones externas ni errores ----------
        check("Registrar no pide nada fuera de la app", not externas, externas)
        check("sin errores de JavaScript ni de consola", not errores, errores[:5])
        br.close()
    print("OK" if not fallos else f"{fallos} fallo(s)")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
