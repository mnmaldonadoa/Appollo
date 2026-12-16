"""Prueba e2e de Alertas e Inventario (dist/, 360x740, servidor http propio).
Uso: python3 build.py && python3 tests/e2e/alertas.py"""
import socket, subprocess, sys, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
import util as U

RAIZ = Path(__file__).resolve().parents[2]
SDD = RAIZ / ".superpowers/sdd/2026-11-03-appollo-gestion"
fallos = 0
errores = []

CHICOS = """() => [...document.querySelectorAll('button, a, [role=button], select, input')].filter(e => {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('[hidden]') && !e.closest('[inert]') && !e.classList.contains('pantalla-volver');
  }).map(e => ({t: (e.textContent || e.getAttribute('aria-label') || e.id || '').trim().slice(0, 24), h: Math.round(e.getBoundingClientRect().height)}))
  .filter(x => x.h < 56)"""
DESBORDE = "document.documentElement.scrollWidth > document.documentElement.clientWidth"
SIN_NAN = "!/NaN|Infinity|undefined/.test(document.body.innerText)"
REGS = "t => DB.listar('registros').then(r => r.filter(x => x.tipo === t))"
URGENTES = """async () => { const d = {}; for (const st of DB.STORES) d[st] = await DB.listar(st); d.granja = await DB.obtener('granja', 'granja');
  return generarAlertas(d, new Date()).filter(a => a.gravedad !== 'info').length; }"""
INV = "id => DB.obtener('inventario', id)"
HOY = lambda d=0: f"(() => {{ const d = new Date(); d.setDate(d.getDate() + ({d})); return hoyLocal(d); }})()"


def libre():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}")); fallos += 0 if cond else 1


def main():
    port = libre()
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1",
                            "--directory", str(RAIZ / "dist")], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    url = f"http://localhost:{port}/"
    try:
        for _ in range(50):
            try: urllib.request.urlopen(url, timeout=1); break
            except Exception: time.sleep(0.1)
        else:
            print("FAIL el servidor http no arrancó"); sys.exit(1)
        with sync_playwright() as pw:
            br = pw.chromium.launch()
            ctx = U.nuevo_contexto(br, viewport={"width": 360, "height": 740})
            ctx.clock.set_fixed_time("2026-11-04T10:00:00")   # fecha fija; los temporizadores siguen en tiempo real
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errores.append("pageerror: " + str(e)))
            pg.on("console", lambda m: m.type == "error" and errores.append("console: " + m.text))
            pg.goto(url); pg.wait_for_selector("#view .pantalla, #view .vista-error", timeout=5000)

            def medir(donde):
                chicos = pg.evaluate(CHICOS)
                check(f"[{donde}] objetivos táctiles >= 56 px", not chicos, chicos[:6])
                check(f"[{donde}] sin desborde horizontal", not pg.evaluate(DESBORDE))
                check(f"[{donde}] sin NaN/Infinity/undefined", pg.evaluate(SIN_NAN))

            def quieto():
                pg.wait_for_function("document.getAnimations().every(a => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity)", timeout=4000)

            def esperar(f, ms=3000):
                """Espera de verdad la condición asíncrona `f` (fuente de una función); ver util.esperar."""
                U.esperar(pg, f"({f})()", ms)

            def inv_es(item, cant): esperar(f"() => DB.obtener('inventario', '{item}').then(i => i.cantidad === {cant})")

            def ir(h):
                pg.evaluate(f"location.hash = '{h}'"); pg.wait_for_function(f"location.hash === '{h}'")
                pg.wait_for_selector("#view .pantalla, #view .vista-error"); pg.wait_for_timeout(150)

            def fila(txt):
                """La tarea de Hoy con ese texto: la protagonista o una fila (según lo que toque primero)."""
                return pg.locator(".hoy-protagonista, .hoy-fila", has_text=txt).first

            def hecho_de(txt):
                """Marca la labor `txt` en Hoy: casilla de la fila o «Hecho» de la protagonista."""
                f = fila(txt)
                if f.locator("input[type=checkbox]").count(): f.locator("input[type=checkbox]").click()
                else: f.locator("button", has_text="Hecho").click()

            def deshacer():
                pg.locator(".avisito button", has_text="Deshacer").click()

            try: esperar("() => Promise.resolve(false)", 200); espera_ok = False
            except AssertionError: espera_ok = True
            check("el helper esperar() espera de verdad (no retorna con una Promesa que da false)", espera_ok)

            # ---------- siembra ----------
            pg.evaluate("DB.guardar('granja', {id:'granja', nombre:'La Esperanza', tipo:'postura', altitud:2800, tema:'auto'})")
            lid = pg.evaluate("NuevoLote.crear({genetica:'hyline-brown', avesInicio:100, altitud:2800, galpon:'G1', edadDias:30}).then(l => l.id)")
            pg.evaluate("""async lid => { for (const v of await DB.listar('vacunasPlan')) await DB.borrar('vacunasPlan', v.id);
               await DB.guardar('vacunasPlan', {id:'vp1', loteId: lid, nombre:'Newcastle', fechaPrevista: %s, via:'ocular'}); }""" % HOY(-1), lid)
            pg.reload(); pg.wait_for_selector("#view .pantalla")

            # ---------- 1. Alerta roja y contador ----------
            # La insignia de la barra se fue con la pestaña Alertas: el mismo conteo (rojas y ámbar) se lee de generarAlertas.
            check("hay 1 o más alertas urgentes (rojas o ámbar) y la barra ya no lleva insignia", pg.evaluate(URGENTES) >= 1 and pg.locator("#nav-insignia").count() == 0, pg.evaluate(URGENTES))
            ir("#/hoy"); quieto()
            prota = pg.locator("#view .hoy-protagonista")
            check("la vacuna vencida es la protagonista de Hoy, 'Urgente' y con su nombre",
                  prota.count() == 1 and "Urgente" in prota.inner_text() and "Newcastle" in prota.inner_text(), pg.inner_text("#view"))
            check("la protagonista ofrece «Ya la puse» y «Ver qué hacer»",
                  prota.locator("button", has_text="Ya la puse").count() == 1 and prota.locator(".hoy-texto-btn").inner_text().strip() == "Ver qué hacer")
            check("[hoy] sin desborde horizontal y sin NaN/Infinity/undefined", not pg.evaluate(DESBORDE) and pg.evaluate(SIN_NAN))
            prota.locator(".hoy-texto-btn").click(); pg.wait_for_selector(".hoja .rec-hoja")
            pg.locator(".hoja button[data-accion=ir]").click(); pg.wait_for_function("location.hash === '#/lote/%s/tiempo'" % lid)
            ir("#/hoy")

            # ---------- 2. Ya la puse / Deshacer ----------
            pg.locator("#view .hoy-protagonista button", has_text="Ya la puse").click()
            pg.wait_for_selector(".avisito button")
            pg.wait_for_function("!document.querySelector('#view .hoy-prota-rojo')")
            vp = pg.evaluate("DB.obtener('vacunasPlan', 'vp1')")
            regs = pg.evaluate(REGS, "vacuna")
            check("«Ya la puse» fija fechaAplicada y crea registro de vacuna",
                  vp.get("fechaAplicada") == pg.evaluate(HOY()) and len(regs) == 1 and regs[0]["datos"]["planId"] == "vp1", (vp, regs))
            check("la urgente desaparece de Hoy y el conteo de urgentes baja a cero", pg.locator("#view .hoy-prota-rojo").count() == 0
                  and pg.evaluate(URGENTES) == 0)
            deshacer()
            pg.wait_for_selector("#view .hoy-prota-rojo")
            check("Deshacer restaura la urgente, quita fechaAplicada y borra el registro",
                  "fechaAplicada" not in pg.evaluate("DB.obtener('vacunasPlan', 'vp1')") and len(pg.evaluate(REGS, "vacuna")) == 0)
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)

            # sin alertas
            pg.evaluate("DB.borrar('vacunasPlan', 'vp1')"); pg.evaluate("location.reload()"); pg.wait_for_selector("#view .pantalla")
            ir("#/hoy")
            check("sin alertas: Hoy no muestra nada urgente ni la vacuna", "Urgente" not in pg.inner_text("#view") and "Newcastle" not in pg.inner_text("#view"), pg.inner_text("#view"))
            check("[hoy sin alertas] sin desborde horizontal y sin NaN/Infinity/undefined", not pg.evaluate(DESBORDE) and pg.evaluate(SIN_NAN))

            # ---------- 3. Inventario: crear ----------
            ir("#/inventario"); quieto()
            check("inventario vacío invita a agregar", "Nuevo producto" in pg.inner_text("#view"))
            pg.click("#view [data-accion=inv-nuevo]"); pg.wait_for_selector(".hoja #inv-nombre")
            pg.click(".hoja [data-accion=inv-guardar]")
            check("nombre vacío: mensaje en español", "nombre" in pg.inner_text(".hoja .reg-error").lower() and pg.locator(".hoja").count() == 1)
            pg.fill("#inv-nombre", "Balanceado <i>postura</i>"); pg.fill("#inv-cant", "-5")
            pg.click(".hoja [data-accion=inv-guardar]")
            check("cantidad negativa se rechaza", "cantidad" in pg.inner_text(".hoja .reg-error").lower())
            pg.fill("#inv-cant", "200"); pg.fill("#inv-min", "-1"); pg.click(".hoja [data-accion=inv-guardar]")
            check("mínimo negativo se rechaza", "mínimo" in pg.inner_text(".hoja .reg-error").lower())
            pg.fill("#inv-min", "50"); pg.fill("#inv-costo", "abc"); pg.click(".hoja [data-accion=inv-guardar]")
            check("costo inválido se rechaza", "costo" in pg.inner_text(".hoja .reg-error").lower())
            pg.fill("#inv-costo", "22,50")
            check("alimento muestra el interruptor de descuento", pg.locator(".hoja #inv-vinculo").is_visible()
                  and pg.locator(".hoja .inv-kgpu-c").is_hidden())
            pg.click(".hoja #inv-vinculo")
            medir("form ítem"); pg.screenshot(path=str(SDD / "t7-item-form.png"))
            pg.click(".hoja [data-accion=inv-guardar]"); pg.wait_for_function("!document.querySelector('.hoja-capa')", timeout=3000)
            items = pg.evaluate("DB.listar('inventario')")
            ali = items[0]
            check("ítem creado con valores correctos", len(items) == 1 and ali["cantidad"] == 200 and ali["minimo"] == 50 and ali["costo"] == 22.5
                  and ali["vinculoAlimento"] is True and ali["nombre"] == "Balanceado <i>postura</i>", items)
            check("el nombre se muestra escapado", pg.locator("#view .inv-nombre i").count() == 0)
            aid = ali["id"]

            # ---------- 4. Registrar 50 kg descuenta; Deshacer devuelve ----------
            def registrar_kg(kg, modo=None):
                U.registrar_dia(pg, "alimento", kg, modo=modo)   # pantalla Registrar con teclado; el Deshacer sale en el aviso de abajo
            ir("#/hoy")
            registrar_kg(50)
            inv_es(aid, 150)
            check("registrar 50 kg con 200 kg deja 150 kg", pg.evaluate(INV, aid)["cantidad"] == 150)
            pg.click(".avisito button")
            inv_es(aid, 200)
            check("Deshacer el registro devuelve el stock a 200 kg", pg.evaluate(INV, aid)["cantidad"] == 200 and len(pg.evaluate(REGS, "alimento")) == 0)
            esperar("() => !!document.querySelector('.avisito') && document.querySelector('.avisito').textContent.includes('Se deshizo el cambio')")
            check("Deshacer desde Registrar (avisar directo) confirma «Se deshizo el cambio» una vez y sin otro Deshacer",
                  pg.locator(".avisito").count() == 1 and pg.locator(".avisito .avisito-btn").count() == 0, pg.inner_text(".avisito"))
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)

            # ---------- 5. Ítem en sacos ----------
            ir("#/inventario")
            pg.click("#view [data-accion=inv-editar]"); pg.wait_for_selector(".hoja #inv-unidad")
            pg.select_option("#inv-unidad", "sacos")
            check("sacos pide kilos por saco", pg.locator(".hoja .inv-kgpu-c").is_visible())
            pg.fill("#inv-kgpu", "40"); pg.fill("#inv-cant", "10"); pg.fill("#inv-min", "2")
            pg.click(".hoja [data-accion=inv-guardar]"); pg.wait_for_function("!document.querySelector('.hoja-capa')", timeout=3000)
            it = pg.evaluate(INV, aid)
            check("edición guarda sacos con kgPorUnidad 40", it["unidad"] == "sacos" and it["kgPorUnidad"] == 40 and it["cantidad"] == 10, it)
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)
            ir("#/hoy"); registrar_kg(50)
            inv_es(aid, 8.75)
            check("50 kg bajan 1,25 sacos (de 10 a 8,75)", pg.evaluate(INV, aid)["cantidad"] == 8.75)
            pg.click(".avisito button"); inv_es(aid, 10)
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)

            # ---------- 6. Solo un vínculo + Entrada + Bajo ----------
            ir("#/inventario")
            pg.click("#view [data-accion=inv-nuevo]"); pg.wait_for_selector(".hoja #inv-nombre")
            pg.fill("#inv-nombre", "Maíz"); pg.fill("#inv-cant", "5"); pg.fill("#inv-min", "20")
            pg.click(".hoja #inv-vinculo"); pg.click(".hoja [data-accion=inv-guardar]")
            pg.wait_for_function("!document.querySelector('.hoja-capa')", timeout=3000)
            items = pg.evaluate("DB.listar('inventario')")
            check("solo un ítem tiene vinculoAlimento", sum(1 for i in items if i.get("vinculoAlimento")) == 1
                  and next(i for i in items if i["nombre"] == "Maíz").get("vinculoAlimento") is True, items)
            mid = next(i["id"] for i in items if i["nombre"] == "Maíz")
            check("ítem bajo el mínimo: chip 'Queda poco' y resalte", pg.locator("#view .inv-bajo .chip", has_text="Queda poco").count() == 1)
            n_amb = pg.evaluate("generarAlertas({lotes: [], registros: [], inventario: [%s], vacunasPlan: []}, new Date()).length" % __import__("json").dumps(next(i for i in items if i["id"] == mid)))
            check("genera una alerta ámbar de inventario", n_amb == 1)
            ir("#/hoy")
            check("Hoy muestra el aviso de inventario bajo con el nombre del ítem", "Maíz" in fila("Maíz").inner_text(), pg.inner_text("#view"))
            fila("Maíz").locator("button").first.click(); pg.wait_for_selector(".hoja .rec-hoja"); pg.locator(".hoja button[data-accion=ir]").click(); pg.wait_for_function("location.hash === '#/inventario'")
            pg.wait_for_selector("#view .inv-fila")
            pg.click(f"#view [data-item='{mid}'] [data-accion=inv-entrada]"); pg.wait_for_selector(".hoja #inv-suma")
            pg.fill("#inv-suma", "30"); pg.click(".hoja [data-accion=inv-entrada-ok]")
            pg.wait_for_function("!document.querySelector('.hoja-capa')", timeout=3000)
            check("Entrada suma stock (5 + 30 = 35) y quita el chip Bajo", pg.evaluate(INV, mid)["cantidad"] == 35
                  and pg.locator(f"#view [data-item='{mid}'] .chip").count() == 0)
            pg.evaluate("DB.guardar('inventario', {id:'dec', nombre:'Vitamina', categoria:'medicamento', unidad:'litros', cantidad:1.25, minimo:2.5, costo:3})")
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)
            ir("#/hoy"); ir("#/inventario"); quieto()
            check("decimales con coma en inventario y alertas", "1,25 litros" in pg.inner_text("#view"))
            ir("#/hoy"); tv = fila("Vitamina").inner_text()
            check("aviso de inventario con coma en Hoy", "1,25" in tv and "." not in tv.split("mínimo")[0], tv)
            ir("#/inventario"); quieto(); medir("inventario"); pg.screenshot(path=str(SDD / "t7-inventario.png"))

            # ---------- 7. Borrar producto + Deshacer ----------
            pg.click("#view [data-item=dec] [data-accion=inv-editar]"); pg.wait_for_selector(".hoja .inv-borrar")
            pg.click(".hoja .inv-borrar")
            pg.wait_for_function("!document.querySelector('.hoja-capa')", timeout=3000)
            pg.wait_for_selector(".avisito .avisito-btn")
            check("Borrar producto no pide confirmación y avisa «Producto borrado» con Deshacer",
                  pg.locator(".inv-confirmar, [data-accion=inv-borrar-si]").count() == 0 and "Producto borrado" in pg.inner_text(".avisito") and not pg.is_visible("#toast"))
            check("borrar quita el producto", pg.evaluate("DB.obtener('inventario', 'dec')") is None and pg.locator("#view [data-item=dec]").count() == 0)
            pg.click(".avisito .avisito-btn"); pg.wait_for_selector("#view [data-item=dec]")
            esperar("() => DB.obtener('inventario', 'dec').then(i => !!i)")
            check("Deshacer por el aviso común dice «Se deshizo el cambio» una vez y sin otro Deshacer (no hay ciclo)",
                  "Se deshizo el cambio" in pg.inner_text(".avisito") and pg.locator(".avisito .avisito-btn").count() == 0 and pg.locator(".avisito").count() == 1, pg.inner_text(".avisito"))
            check("Deshacer restaura el producto idéntico (mismo id, cantidad y costo)", pg.evaluate("DB.obtener('inventario', 'dec')") == {"id": "dec", "nombre": "Vitamina", "categoria": "medicamento", "unidad": "litros", "cantidad": 1.25, "minimo": 2.5, "costo": 3})
            # RF1: producto vinculado al alimento, borrado y devuelto con Deshacer, sigue descontando
            pg.click(f"#view [data-item='{mid}'] [data-accion=inv-editar]"); pg.wait_for_selector(".hoja .inv-borrar")
            antes_m = pg.evaluate("DB.obtener('inventario', '%s')" % mid)
            pg.click(".hoja .inv-borrar"); pg.wait_for_selector(".avisito .avisito-btn")
            check("borrado el producto vinculado ya no existe", pg.evaluate("DB.obtener('inventario', '%s')" % mid) is None)
            pg.click(".avisito .avisito-btn"); esperar("() => DB.obtener('inventario', '%s').then(i => !!i)" % mid)
            check("Deshacer devuelve el vinculado con el mismo id, cantidad y vínculo", pg.evaluate("DB.obtener('inventario', '%s')" % mid) == antes_m, antes_m)
            pg.evaluate("async () => { const i = await DB.obtener('inventario', '%s'); i.cantidad = 20; i.unidad = 'kg'; delete i.kgPorUnidad; await DB.guardar('inventario', i); }" % mid)
            ir("#/hoy"); registrar_kg(5)
            esperar("() => DB.obtener('inventario', '%s').then(i => i.cantidad === 15)" % mid)
            check("anotar alimento después sigue descontando del producto devuelto", pg.evaluate(INV, mid)["cantidad"] == 15)
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)

            # ---------- 8. descontarAlimento robusto ----------
            r = pg.evaluate("""async () => { const antes = (await DB.obtener('inventario', '%s')).cantidad;
              for (const k of [NaN, Infinity, undefined, 'x']) await Inventario.descontarAlimento(k);
              const igual = (await DB.obtener('inventario', '%s')).cantidad === antes;
              await Inventario.descontarAlimento(1e9); const cero = (await DB.obtener('inventario', '%s')).cantidad;
              return {igual, cero}; }""" % (mid, mid, mid))
            check("descontarAlimento ignora no finitos y no baja de 0", r["igual"] and r["cero"] == 0, r)
            # ---------- 9. Deshacer exacto con stock recortado ----------
            def poner(cant, vinculo=True):
                pg.evaluate("""async ([id, c, v]) => { const i = await DB.obtener('inventario', id); i.cantidad = c; i.unidad = 'kg'; delete i.kgPorUnidad;
                  if (v) i.vinculoAlimento = true; else delete i.vinculoAlimento; await DB.guardar('inventario', i); }""", [mid, cant, vinculo])
            def stock(): return pg.evaluate(INV, mid)["cantidad"]
            def limpiar():
                pg.evaluate("DB.listar('registros').then(rs => Promise.all(rs.filter(r => r.tipo === 'alimento').map(r => DB.borrar('registros', r.id))))")
                pg.wait_for_selector(".avisito", state="detached", timeout=8000)
            def desc(v): esperar(f"() => DB.listar('registros').then(rs => rs.some(r => r.tipo === 'alimento' && r.datos.descontadoKg === {v}))")
            ir("#/hoy"); limpiar(); poner(20)
            registrar_kg(50)
            esperar(f"() => DB.obtener('inventario', '{mid}').then(i => i.cantidad === 0)")
            desc(20)
            check("stock 20 + registro de 50 kg -> 0 y guarda descontadoKg 20", stock() == 0 and pg.evaluate(REGS, "alimento")[0]["datos"]["descontadoKg"] == 20)
            pg.click(".avisito button")
            esperar(f"() => DB.obtener('inventario', '{mid}').then(i => i.cantidad === 20)")
            check("Deshacer devuelve exactamente 20 (no 50)", stock() == 20 and len(pg.evaluate(REGS, "alimento")) == 0)
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)
            registrar_kg(50)
            esperar(f"() => DB.obtener('inventario', '{mid}').then(i => i.cantidad === 0)")
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)
            ir(f"#/lote/{lid}/registros"); pg.click("#view [data-accion=lt-corregir]"); pg.click("#view .lt-borrar >> nth=0")
            esperar(f"() => DB.obtener('inventario', '{mid}').then(i => i.cantidad === 20)")
            check("borrar ese registro en el detalle deja 20 (no 70)", stock() == 20)
            pg.click(".avisito button")
            esperar(f"() => DB.obtener('inventario', '{mid}').then(i => i.cantidad === 0)")
            desc(20)
            check("Deshacer el borrado vuelve a 0 y conserva descontadoKg 20",
                  stock() == 0 and pg.evaluate(REGS, "alimento")[0]["datos"]["descontadoKg"] == 20)
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)
            # Sumar y deshacer
            ir("#/hoy"); limpiar(); poner(20)
            registrar_kg(10)
            esperar(f"() => DB.obtener('inventario', '{mid}').then(i => i.cantidad === 10)")
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)
            registrar_kg(30, modo="sumar")   # ya hay 10 kg de hoy: «Sumar» en la pantalla de Registrar
            esperar(f"() => DB.obtener('inventario', '{mid}').then(i => i.cantidad === 0)")
            desc(20)
            r = pg.evaluate(REGS, "alimento")[0]["datos"]
            check("Sumar con stock insuficiente: kg 40 y descontadoKg 20", r["kg"] == 40 and r["descontadoKg"] == 20, r)
            pg.click(".avisito button")
            esperar(f"() => DB.obtener('inventario', '{mid}').then(i => i.cantidad === 10)")
            desc(10)
            r = pg.evaluate(REGS, "alimento")[0]["datos"]
            check("Deshacer Sumar vuelve al stock original (10) y a descontadoKg 10", stock() == 10 and r["kg"] == 10 and r["descontadoKg"] == 10, r)
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)
            # registro anterior al vínculo
            ir("#/hoy"); limpiar(); poner(20, vinculo=False)
            registrar_kg(30)
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)
            check("sin vínculo no guarda descontadoKg", "descontadoKg" not in pg.evaluate(REGS, "alimento")[0]["datos"])
            poner(20, vinculo=True)
            ir(f"#/lote/{lid}/registros"); pg.click("#view [data-accion=lt-corregir][aria-pressed=false]") if pg.locator("#view [data-accion=lt-corregir][aria-pressed=false]").count() else None
            pg.click("#view .lt-borrar >> nth=0")
            pg.wait_for_selector(".avisito")
            esperar("() => DB.listar('registros').then(r => r.filter(x => x.tipo === 'alimento').length === 0)")  # el borrado terminó de verdad
            pg.wait_for_timeout(100)  # margen corto: si el borrado tocara el stock, ya lo habría hecho
            check("borrar un registro creado antes del vínculo no cambia el stock", stock() == 20 and len(pg.evaluate(REGS, "alimento")) == 0, stock())
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)

            # ---------- 9b. Plan del ciclo: alertas con Hecho/Deshacer y aviso 'Elegir tareas del ciclo' ----------
            CAP = Path("/tmp/claude-0/-home-claude/b1ccecc4-68b0-5c48-8f90-0cece85f2c0c/scratchpad/t9"); CAP.mkdir(parents=True, exist_ok=True)
            AV = f"appollo.v2.planAvisado:{lid}"
            def hoy_listo():
                if pg.evaluate("location.hash") == "#/hoy": pg.evaluate("App.refrescar()")  # misma ruta: no hay hashchange
                ir("#/hoy"); pg.wait_for_selector("#view .hoy-pantalla"); quieto()
            pg.evaluate("DB.listar('planTareas').then(fs => Promise.all(fs.map(f => DB.borrar('planTareas', f.id))))")
            pg.evaluate("k => localStorage.removeItem(k)", AV)
            pg.evaluate("DB.guardar('lotes', {id:'cerr', nombre:'Viejo', estado:'cerrado', genetica:'hyline-brown', avesInicio:10, fechaLlegada:'2026-01-01', edadLlegadaDias:0, galpon:'G9'})")
            # La tarjeta «Elegir tareas del ciclo» era de Inicio y no existe en Hoy: Hoy con un lote sin plan sigue mostrando su registro del día.
            hoy_listo()
            check("lote sin plan: Hoy muestra solo registros (sin casillas de plan) y sin el lote cerrado",
                  pg.locator("#view .hoy-fila").count() > 0 and pg.locator("#view label.hoy-tarea").count() == 0 and "Viejo" not in pg.inner_text("#view"), pg.inner_text("#view"))
            medir("hoy sin plan"); pg.screenshot(path=str(CAP / "hoy-sin-plan.png"))
            # sin localStorage la página sigue funcionando
            pg.evaluate("() => { Storage.prototype._g = Storage.prototype.getItem; Storage.prototype.getItem = function () { throw new Error('bloqueado'); }; }")
            hoy_listo()
            check("con localStorage bloqueado Hoy sigue mostrando sus tareas sin errores", pg.locator("#view .hoy-fila").count() > 0 and pg.locator("#view .vista-error").count() == 0)
            pg.evaluate("() => { Storage.prototype.getItem = Storage.prototype._g; }")
            pg.evaluate("k => localStorage.setItem(k, '1')", AV)

            # labor de hoy -> alerta ámbar individual -> Hecho / Deshacer (no químico: un toque)
            pg.evaluate("""lid => DB.guardar('planTareas', {id:'pt1', loteId: lid, origen:'propia', categoria:'manejo', titulo:'Desparasitar <b>x</b>',
               desdeDia:0, fechaBase:'2026-11-04', estado:'activa', hechas:[]})""", lid)
            pg.evaluate("location.reload()"); pg.wait_for_selector("#view .pantalla")
            hoy_listo()
            casilla = pg.locator("#view label.hoy-tarea", has_text="Desparasitar <b>x</b>")
            check("Hoy muestra la labor con casilla, con el texto escapado", casilla.count() == 1 and casilla.locator("b").count() == 0 and not casilla.locator("input").is_checked(), pg.inner_text("#view"))
            pg.screenshot(path=str(CAP / "hoy-plan.png"))
            f = fila("Desparasitar <b>x</b>")
            check("la labor de Hoy ofrece «Ver plan» y casilla o «Hecho»",
                  f.locator("button", has_text="Ver plan").count() == 1 and (f.locator("input[type=checkbox]").count() == 1 or f.locator("button", has_text="Hecho").count() == 1), f.inner_text())
            f.locator("button", has_text="Ver plan").click()
            pg.wait_for_function("location.hash === '#/lote/%s/tiempo'" % lid)
            check("«Ver plan» abre la línea de tiempo del lote (enlace profundo /tiempo)", pg.evaluate("location.hash") == "#/lote/%s/tiempo" % lid)
            hoy_listo()
            hecho_de("Desparasitar <b>x</b>")
            pg.wait_for_selector(".avisito button")
            esperar("() => DB.obtener('planTareas', 'pt1').then(t => t.hechas.length === 1)")
            check("Hecho anota la hecha y crea el registro de plan",
                  pg.evaluate("DB.obtener('planTareas', 'pt1')")["hechas"][0]["fecha"] == pg.evaluate(HOY()) and len(pg.evaluate(REGS, "plan")) == 1)
            check("la labor queda tachada en Hoy", pg.locator("#view .hoy-hecha", has_text="Desparasitar <b>x</b>").count() == 1)
            check("tras Hecho el foco no queda en <body>", pg.evaluate("document.activeElement && document.activeElement !== document.body"))
            deshacer()
            esperar("() => DB.obtener('planTareas', 'pt1').then(t => t.hechas.length === 0)")
            check("Deshacer quita la hecha y borra el registro", len(pg.evaluate(REGS, "plan")) == 0)
            pg.wait_for_selector("#view .hoy-pantalla")
            check("tras Deshacer la labor vuelve a estar sin tachar", pg.locator("#view .hoy-hecha", has_text="Desparasitar <b>x</b>").count() == 0)
            # doble toque: un solo registro
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)
            f = fila("Desparasitar <b>x</b>")
            if f.locator("input[type=checkbox]").count(): f.locator("input[type=checkbox]").evaluate("el => { el.click(); el.click(); }")
            else: f.locator("button", has_text="Hecho").evaluate("el => { el.click(); el.click(); }")
            esperar("() => DB.listar('registros').then(r => r.filter(x => x.tipo === 'plan').length >= 1)")
            pg.wait_for_timeout(300)
            check("doble toque en Hecho registra una sola vez", len(pg.evaluate(REGS, "plan")) == 1)
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)

            # atrasadas: UNA fila por lote, sin Hecho
            pg.evaluate("""lid => Promise.all([
               DB.guardar('planTareas', {id:'pa1', loteId: lid, origen:'propia', categoria:'agua', titulo:'Lavar tanque', desdeDia:0, fechaBase:'2026-10-30', estado:'activa', hechas:[]}),
               DB.guardar('planTareas', {id:'pa2', loteId: lid, origen:'propia', categoria:'agua', titulo:'Revisar cortinas', desdeDia:0, fechaBase:'2026-11-01', estado:'activa', hechas:[]}),
               DB.guardar('planTareas', {id:'pa3', loteId: lid, origen:'propia', categoria:'agua', titulo:'Muy vieja', desdeDia:0, fechaBase:'2026-09-20', estado:'activa', hechas:[]})])""", lid)
            hoy_listo()
            g = fila("2 tareas atrasadas")
            check("atrasadas agrupadas: '2 tareas atrasadas' con Ver plan y sin casilla ni Hecho (la de hace 45 días quedó omitida)",
                  g.count() == 1 and g.locator("button", has_text="Ver plan").count() == 1 and g.locator("input[type=checkbox]").count() == 0
                  and g.locator("button", has_text="Hecho").count() == 0
                  and pg.locator("#view", has_text="Lavar tanque").count() == 0 and pg.locator("#view", has_text="Muy vieja").count() == 0, pg.inner_text("#view"))
            g.locator("button", has_text="Ver plan").click()
            pg.wait_for_function("location.hash === '#/lote/%s/tiempo'" % lid)
            check("«Ver plan» de las atrasadas abre la línea de tiempo del lote", pg.evaluate("location.hash") == "#/lote/%s/tiempo" % lid)
            hoy_listo()
            gravs = pg.evaluate("""async () => { const d = {}; for (const st of DB.STORES) d[st] = await DB.listar(st); d.granja = await DB.obtener('granja', 'granja');
               return generarAlertas(d, new Date()).map(a => a.gravedad === 'rojo' ? 0 : a.gravedad === 'ambar' ? 1 : 2); }""")
            check("generarAlertas pone las rojas antes que las ámbar y las informativas", gravs == sorted(gravs), gravs)

            # químico de hoy: Hecho desde Hoy NO guarda en un toque; abre la hoja con «Último día de tratamiento»
            pg.evaluate("""lid => DB.guardar('planTareas', {id:'pq1', loteId: lid, origen:'catalogo', catalogoId:'qui-cocci-amprolio', categoria:'quimico',
               titulo:'Amprolio en el agua', detalle:'', desdeDia:0, fechaBase:'2026-11-04', estado:'activa', hechas:[],
               quimico:{tipo:'Anticoccidial de tratamiento en el agua', ingredienteActivo:'Amprolio', retiroHuevoDias:null, retiroCarneDias:null, enAves:true,
                 advertencia: CATALOGO_AVISO_QUIMICO}})""", lid)
            hoy_listo()
            nreg = len(pg.evaluate(REGS, "plan"))
            hecho_de("Amprolio en el agua")
            pg.wait_for_selector(".hoja-capa:not(.cerrando) .hoja #pc-fecha"); quieto()
            hoja = pg.locator(".hoja")
            check("químico: Hecho abre la hoja (sin guardar) con 'Último día de tratamiento (última dosis)' y su ayuda",
                  "Último día de tratamiento (última dosis)" in hoja.inner_text() and "El retiro se cuenta desde el último día que las aves recibieron el producto" in hoja.inner_text()
                  and len(pg.evaluate(REGS, "plan")) == nreg and pg.evaluate("DB.obtener('planTareas', 'pq1')")["hechas"] == [], hoja.inner_text())
            check("la hoja trae el aviso fijo y los días de retiro de la etiqueta (huevo y carne)",
                  pg.evaluate("CATALOGO_AVISO_QUIMICO") in hoja.inner_text() and "Días de retiro según la etiqueta (opcional)" in hoja.inner_text()
                  and hoja.locator("#pc-etq-huevo").count() == 1 and hoja.locator("#pc-etq-carne").count() == 1)
            medir("hoja Hecho químico"); pg.screenshot(path=str(CAP / "hoja-hecho-quimico.png"))
            pg.fill("#pc-etq-carne", "400"); pg.click(".hoja [data-accion=pc-hecho-guardar]")
            pg.wait_for_selector(".hoja .reg-error:not([hidden])")
            check("días de etiqueta fuera de 0-365: error y no guarda", "entero de 0 a 365" in pg.inner_text(".hoja .reg-error") and len(pg.evaluate(REGS, "plan")) == nreg)
            pg.fill("#pc-etq-carne", "40"); pg.fill("#pc-producto", "Amprolin")
            pg.click(".hoja [data-accion=pc-hecho-guardar]")
            pg.wait_for_selector(".hoja-capa", state="detached", timeout=4000)
            pg.wait_for_selector(".avisito .avisito-btn")
            esperar("() => DB.obtener('planTareas', 'pq1').then(t => t.hechas.length === 1)")
            h = pg.evaluate("DB.obtener('planTareas', 'pq1')")["hechas"][0]
            check("la hecha guarda fecha, producto y días de etiqueta de carne", h.get("fecha") == pg.evaluate(HOY()) and h.get("producto") == "Amprolin" and h.get("etiquetaCarneDias") == 40, h)
            check("el aviso de la hoja ofrece Deshacer (.avisito)", pg.is_visible(".avisito .avisito-btn"))
            pg.wait_for_selector(".avisito", state="detached", timeout=8000); quieto()
            hoy_listo()
            e = fila("Aplicaste Amprolin")
            check("la protagonista de Hoy es el retiro de la carne (40 días)", "No vender carne hasta el" in pg.inner_text("#view .hoy-protagonista"), pg.inner_text("#view .hoy-protagonista"))
            check("tras guardar, Hoy avisa con el producto: «revisa en la etiqueta el retiro en huevos» (la carne ya trae sus 40 días)",
                  "Aplicaste Amprolin el 04/11: revisa en la etiqueta el retiro en huevos antes de venderlos" in e.inner_text(), pg.inner_text("#view"))
            ir("#/lote/%s/tiempo" % lid); pg.wait_for_selector("#view .pc-retiro", timeout=4000)
            check("la línea de tiempo muestra el retiro vigente (.pc-retiro)", pg.locator("#view .pc-retiro").count() >= 1)
            hoy_listo()
            medir("hoy con plan")
            pg.evaluate("DB.listar('registros').then(rs => Promise.all(rs.filter(r => r.tipo === 'plan').map(r => DB.borrar('registros', r.id))))")
            pg.evaluate("DB.listar('planTareas').then(fs => Promise.all(fs.map(f => DB.borrar('planTareas', f.id))))")
            pg.evaluate("DB.borrar('lotes', 'cerr')")
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)

            # ---------- 10. A las 19:00: aviso 'sin registro' no suma al contador ----------
            ctx2 = U.nuevo_contexto(br, viewport={"width": 360, "height": 740}); ctx2.clock.set_fixed_time("2026-11-04T19:00:00-05:00")  # hora de Ecuador (sin zona se lee como UTC: 14:00)
            p2 = ctx2.new_page(); p2.on("pageerror", lambda e: errores.append("pageerror: " + str(e)))
            p2.on("console", lambda m: m.type == "error" and errores.append("console: " + m.text))
            p2.goto(url); p2.wait_for_selector("#view .pantalla")
            p2.evaluate("DB.guardar('granja', {id:'granja', nombre:'La Esperanza', tipo:'postura', altitud:2800, tema:'auto'})")
            p2.evaluate("NuevoLote.crear({genetica:'hyline-brown', avesInicio:100, altitud:2800, galpon:'G1', edadDias:30})")
            p2.evaluate("DB.listar('vacunasPlan').then(vs => Promise.all(vs.map(v => DB.borrar('vacunasPlan', v.id))))")
            p2.reload(); p2.wait_for_selector("#view .pantalla")
            check("a las 19:00 el aviso informativo 'sin registro' no cuenta entre las urgentes", p2.evaluate(URGENTES) == 0)
            p2.evaluate("location.hash = '#/hoy'"); p2.wait_for_selector("#view .hoy-protagonista", timeout=5000)
            check("a las 19:00 Hoy sigue mostrando Tarde con «Anotar muertes» y su botón Anotar",
                  p2.locator("#view .hoy-momento", has_text="Tarde").locator(".hoy-fila", has_text="Anotar muertes").locator(".hoy-anotar").count() == 1, p2.inner_text("#view"))
            p2.locator("#view .hoy-fila", has_text="Anotar muertes").locator(".hoy-anotar").click()
            p2.wait_for_selector("#view .reg-tecla", timeout=3000)
            check("«Anotar» de las muertes abre Registrar en Mortalidad", p2.evaluate("location.hash").endswith("/mortalidad") and "murieron" in p2.locator("#view h1").inner_text(), p2.evaluate("location.hash"))
            ctx2.close()

            # ---------- 11. Enlaces viejos, historial y mortalidad en 0 ----------
            for viejo in ("#/alertas" + "-previa", "#/inicio", "#/alertas"):
                pg.evaluate("h => { location.hash = h; }", viejo)
                pg.wait_for_selector("#view .hoy-pantalla", timeout=5000)
                check(f"{viejo} abre Hoy (la vista vieja ya no existe)", pg.locator("#view .hoy-pantalla").count() == 1 and not errores, errores[:3])
            check("ya no queda VISTAS.alertas ni VISTAS.inicio", pg.evaluate("typeof VISTAS.alertas === 'undefined' && typeof VISTAS.inicio === 'undefined'"))
            ir("#/hoy")
            pg.evaluate("App.ir('#/plan/lote')"); pg.wait_for_function("location.hash === '#/plan/genetica'")
            check("corregir #/plan/lote a #/plan/genetica conserva history.state.ap (número)", pg.evaluate("typeof (history.state || {}).ap === 'number'"), pg.evaluate("JSON.stringify(history.state)"))
            ir("#/hoy")
            pg.evaluate("Registrar.abrir('mortalidad')"); pg.wait_for_selector(".hoja #reg-valor", timeout=4000)
            pg.fill("#reg-valor", "0"); pg.click(".hoja .reg-guardar")
            pg.wait_for_selector(".hoja-capa", state="detached", timeout=4000)
            m0 = pg.evaluate(REGS, "mortalidad")
            check("la hoja vieja de mortalidad acepta 0 muertes y guarda cantidad 0", len(m0) >= 1 and any(r["datos"]["cantidad"] == 0 for r in m0), m0)
            check("sin errores de consola", not errores, errores[:5])
            ctx.close(); br.close()
    finally:
        srv.terminate()
    print("FALLOS:", fallos)
    sys.exit(1 if fallos else 0)

main()
