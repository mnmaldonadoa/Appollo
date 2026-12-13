"""Prueba e2e del shell, la navegación y el registro rápido (dist/, 360x740, servidor http propio)."""
import socket, subprocess, sys, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from util import esperar, cumple, nuevo_contexto

RAIZ = Path(__file__).resolve().parents[2]
fallos = 0
errores = []

SEMBRAR = """async () => {
  await DB.abrir();
  const d = new Date(); d.setDate(d.getDate() - 30);
  await DB.guardar('granja', {id:'granja', nombre:'La Esperanza', tipo:'postura', altitud:2800, tema:'auto'});
  await DB.guardar('lotes', {id:'L1', nombre:'Galpón 1', genetica:'hyline-brown', avesInicio:100,
    fechaLlegada: hoyLocal(d), edadLlegadaDias:0, galpon:'G1', estado:'activo'});
}"""

REGS = """async (tipo) => (await DB.listar('registros', r => r.loteId === 'L1' && r.tipo === tipo && r.fecha === hoyLocal()))"""

# Todo button/a/[role=button] visible mide >= 56 px de alto
CHICOS = """() => [...document.querySelectorAll('button, a, [role=button], select, input')].filter(e => {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('[hidden]') && !e.closest('[inert]');
  }).map(e => ({t: (e.textContent || e.getAttribute('aria-label') || e.id || '').trim().slice(0, 24), h: Math.round(e.getBoundingClientRect().height)}))
  .filter(x => x.h < 56)"""
DESBORDE = "document.documentElement.scrollWidth > document.documentElement.clientWidth"


def libre():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}"))
    if not cond:
        fallos += 1


def abrir_registrar(pg):
    """Abre la pantalla Registrar con el botón flotante «Anotar» real de Hoy (si no se está en Hoy, va primero)."""
    if pg.locator("#view .hoy-fab").count() == 0:
        pg.evaluate("location.hash = '#/hoy'"); pg.wait_for_selector("#view .hoy-fab", timeout=4000)
    pg.click("#view .hoy-fab")
    pg.wait_for_selector("#view .reg-asistente", timeout=4000)


def abrir_otros(pg):
    """Hoja de «Otros registros» (vacuna, sanidad y venta) desde la pantalla Registrar: así se ejercen la delegación de clics
    y el retorno del foco al cerrar la hoja con el control de verdad."""
    abrir_registrar(pg)
    pg.click("#view .reg-otros")
    pg.wait_for_selector(".hoja [data-tipo=vacuna]", timeout=4000)


def anotar_fila(pg, titulo):
    """Toca «Anotar» de la fila de Hoy (o de la protagonista) con ese título y espera el teclado."""
    if pg.locator("#view .hoy-fab").count() == 0:
        pg.evaluate("location.hash = '#/hoy'"); pg.wait_for_selector("#view .hoy-fab", timeout=4000)
    b = pg.locator(f"#view button[aria-label='{titulo}: anotar']")
    if b.count() == 0: b = pg.locator("#view .hoy-protagonista button", has_text="Anotar")
    b.first.click()
    pg.wait_for_selector("#view .reg-asistente .reg-tecla", timeout=4000)


def abrir_tipo(pg, tipo):
    """Va directo a #/registrar/L1/<tipo> (una fila de Hoy ya hecha no ofrece «Anotar», pero la ruta sigue abierta para sumar o reemplazar)."""
    pg.evaluate("(r) => { location.hash = r; }", f"#/registrar/L1/{tipo}")
    pg.wait_for_selector("#view .reg-asistente .reg-tecla", timeout=4000)


def teclear(pg, texto):
    for d in texto: pg.click(f"#view [data-tecla='{'coma' if d == ',' else d}']")


def en_hoy(pg):
    esperar(pg, "location.hash === '#/hoy' && !!document.querySelector('#view .hoy-protagonista')", 4000)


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

            def nueva(init=None, **opc):
                ctx = nuevo_contexto(br, viewport={"width": 360, "height": 740}, **opc)
                if init: ctx.add_init_script(init)
                pg = ctx.new_page()
                pg.on("pageerror", lambda e: errores.append("pageerror: " + str(e)))
                pg.on("console", lambda m: m.type == "error" and errores.append("console: " + m.text))
                pg.goto(url)
                pg.wait_for_selector("#view .pantalla, #view .vista-error", timeout=5000)
                return ctx, pg

            def medir(pg, donde):
                chicos = pg.evaluate(CHICOS)
                check(f"[{donde}] objetivos táctiles >= 56 px", not chicos, chicos[:5])
                check(f"[{donde}] sin desborde horizontal", not pg.evaluate(DESBORDE))

            # ---------- 1. Sin lotes (granja ya nombrada: sin nombre se ve la bienvenida, ver lotes.py) ----------
            ctx, pg = nueva()
            pg.evaluate("DB.guardar('granja', {id:'granja', nombre:'La Esperanza', tipo:'postura', altitud:null, tema:'auto'})")
            pg.reload(); pg.wait_for_selector("#view .hoy-vacia")
            check("arranque sin hash va a #/hoy", pg.evaluate("location.hash") == "#/hoy", pg.evaluate("location.hash"))
            check("barra inferior con 3 destinos", pg.locator("#nav .nav-item").count() == 3)
            for t in ("Hoy", "Lotes", "Granja"):
                check(f"barra muestra texto '{t}'", pg.locator("#nav").get_by_text(t, exact=True).count() == 1)
            check("Hoy marcado en la barra", pg.get_attribute("#nav [data-nav=hoy]", "aria-current") == "page")
            boton = pg.locator("#view .hoy-vacia button:has-text('Agregar lote')")
            check("Hoy sin lotes muestra botón para agregar lote", boton.count() == 1 and boton.is_visible())
            check("Hoy sin lotes no muestra el botón flotante", pg.locator("#view .hoy-fab").count() == 0)
            medir(pg, "hoy vacío")
            pg.screenshot(path=str(RAIZ / ".superpowers/sdd/2026-11-03-appollo-gestion/t5-hoy.png"))
            boton.click()
            check("botón de Hoy lleva a #/nuevo-lote", cumple(lambda: pg.wait_for_function("location.hash === '#/nuevo-lote'")))
            check("Nuevo lote va sin barra de abajo", cumple(lambda: pg.wait_for_selector("#nav", state="hidden", timeout=3000)))
            pg.evaluate("location.hash = '#/hoy'"); pg.wait_for_selector("#nav", state="visible", timeout=3000)
            pg.click("#nav [data-nav=lotes]")
            pg.wait_for_selector("#view h1:has-text('Lotes')")
            check("barra navega a Lotes y lo resalta", pg.get_attribute("#nav [data-nav=lotes]", "aria-current") == "page"
                  and pg.get_attribute("#nav [data-nav=hoy]", "aria-current") is None)
            pg.click("#nav [data-nav=granja]")
            pg.wait_for_selector("#view h1:has-text('Granja')")
            check("Granja ofrece Inventario, Reportes, Planificar, Fuentes y Ajustes",
                  all(pg.locator("#view").get_by_text(t).count() >= 1 for t in ("Inventario", "Reportes", "Planificar", "Fuentes y referencias", "Ajustes")))
            pg.evaluate("ACCIONES.registrar(document.body)")  # sin lotes no hay botón flotante: se llama a la acción directo
            pg.wait_for_selector("#view .reg-vacio")
            check("＋ sin lotes abre #/registrar y dice 'Primero agrega un lote'", pg.evaluate("location.hash") == "#/registrar" and pg.locator("#view").get_by_text("Primero agrega un lote").count() == 1)
            check("＋ sin lotes no muestra teclado", pg.locator("#view .reg-tecla").count() == 0)
            pg.click("#view button:has-text('Agregar lote')")
            check("botón de Registrar sin lotes lleva a #/nuevo-lote", cumple(lambda: pg.wait_for_function("location.hash === '#/nuevo-lote'")))
            # la hoja vieja (Otros registros) también avisa si no hay lotes
            pg.evaluate("location.hash = '#/hoy'"); pg.wait_for_selector("#view .hoy-vacia")
            pg.evaluate("Registrar.abrir()")
            pg.wait_for_selector(".hoja")
            check("la hoja vieja sin lotes dice 'Primero crea un lote'", pg.locator(".hoja").get_by_text("Primero crea un lote").count() == 1)
            pg.click(".hoja [data-ruta='#/nuevo-lote']")
            check("botón de la hoja lleva a #/nuevo-lote y la cierra", cumple(lambda: pg.wait_for_function("location.hash === '#/nuevo-lote' && !document.querySelector('.hoja-capa')")))
            pg.goto(url + "#/no-existe")
            check("ruta desconocida va a #/hoy", cumple(lambda: pg.wait_for_function("location.hash === '#/hoy'")))
            ctx.close()

            # ---------- 2. Con un lote: registro del día con el teclado ----------
            ctx, pg = nueva()
            pg.evaluate(SEMBRAR)
            pg.reload()
            pg.wait_for_selector("#view .pantalla")
            toques = 0

            def toque(sel):
                nonlocal toques
                toques += 1
                pg.click(sel)

            # Desde Hoy: «Anotar» de la fila (1) + la cifra (1) + Guardar (1) = 3 toques.
            toques += 1
            anotar_fila(pg, "Anotar muertes")
            check("«Anotar muertes» abre #/registrar/L1/mortalidad", pg.evaluate("location.hash") == "#/registrar/L1/mortalidad", pg.evaluate("location.hash"))
            check("el foco entra a la pantalla al abrir", pg.evaluate("!!document.activeElement.closest('#view')"))
            check("la cifra de mortalidad empieza vacía (—), no en 0", pg.locator("#view .reg-cifra-vacia").count() == 1)
            check("lote visible en la barra", "Galpón 1" in pg.inner_text("#view .reg-paso"))
            pg.screenshot(path=str(RAIZ / ".superpowers/sdd/2026-11-03-appollo-gestion/t5-valor.png"))
            toque("#view [data-tecla='1']")
            toque("#view .reg-principal")
            esperar(pg, f"({REGS})('mortalidad').then(r => r.length === 1)", 3000)
            r = pg.evaluate(REGS, "mortalidad")
            check(f"mortalidad guardada en {toques} toques (<= 3)", toques <= 3 and len(r) == 1 and r[0]["datos"]["cantidad"] == 1, r)
            check("registro con forma {id, loteId, fecha, tipo, datos, creado}",
                  set(r[0]) >= {"id", "loteId", "fecha", "tipo", "datos", "creado"}, r[0])
            en_hoy(pg)
            pg.wait_for_selector(".avisito button")
            check("aviso 'Guardado' con Deshacer", "Guardado" in pg.inner_text(".avisito"))
            check("el botón Deshacer del aviso mide 48 px o más", pg.evaluate("document.querySelector('.avisito button').getBoundingClientRect().height") >= 48)
            pg.click(".avisito button")
            check("Deshacer borra el registro", cumple(lambda: esperar(pg, f"({REGS})('mortalidad').then(r => r.length === 0)", 3000)))

            # El aviso desaparece a los 5 s
            anotar_fila(pg, "Recoger huevos")
            check("«lo esperado» solo sale si se puede calcular (sin NaN)", pg.evaluate("!/NaN|undefined|Infinity/.test(document.querySelector('#view .reg-ref').textContent)"))
            teclear(pg, "12")
            toque("#view .reg-principal")
            pg.wait_for_selector(".avisito")
            t0 = time.time()
            pg.wait_for_selector(".avisito", state="detached", timeout=8000)
            dur = time.time() - t0
            check(f"el aviso Deshacer dura ~5 s ({dur:.1f} s)", 4.0 <= dur <= 6.5, dur)
            check("huevos guardados con la cifra tecleada", pg.evaluate(REGS, "huevos")[0]["datos"]["cantidad"] == 12)

            # Alimento dos veces: Sumar
            anotar_fila(pg, "Anotar alimento")
            check("el alimento empieza vacío (—), no en 0", pg.locator("#view .reg-cifra-vacia").count() == 1)
            teclear(pg, "12"); pg.click("#view .reg-principal")
            en_hoy(pg)
            check("la fila de alimento ya hecha no ofrece «Anotar»", pg.locator("#view button[aria-label='Anotar alimento: anotar']").count() == 0)
            abrir_tipo(pg, "alimento")
            check("segundo alimento ofrece Sumar / Reemplazar (Sumar por defecto)",
                  pg.locator("#view [data-modo=sumar][aria-pressed=true]").count() == 1 and pg.locator("#view [data-modo=reemplazar]").count() == 1 and "Hoy ya anotaste" in pg.inner_text("#view"))
            check("la pregunta no escribe nada todavía", len(pg.evaluate(REGS, "alimento")) == 1)
            teclear(pg, "5")
            pg.click("#view button[aria-label=Cerrar]")
            en_hoy(pg)
            check("Cerrar no pierde datos ni guarda lo tecleado", len(pg.evaluate(REGS, "alimento")) == 1 and pg.evaluate(REGS, "alimento")[0]["datos"]["kg"] == 12)
            abrir_tipo(pg, "alimento"); teclear(pg, "12"); pg.click("#view .reg-principal")
            en_hoy(pg)
            r = pg.evaluate(REGS, "alimento")
            check("Sumar deja un solo registro con los kg sumados", len(r) == 1 and abs(r[0]["datos"]["kg"] - 24) < 1e-6, r)
            pg.click(".avisito button")
            check("Deshacer tras Sumar restaura el registro previo", cumple(lambda: esperar(pg, f"({REGS})('alimento').then(r => r.length === 1 && Math.abs(r[0].datos.kg - 12) < 1e-6)", 3000)))

            # Reemplazar
            abrir_tipo(pg, "alimento")
            pg.click("#view [data-modo=reemplazar]"); teclear(pg, "7,5")
            pg.click("#view .reg-principal")
            en_hoy(pg)
            r = pg.evaluate(REGS, "alimento")
            check("Reemplazar sobrescribe el registro del día", len(r) == 1 and r[0]["datos"]["kg"] == 7.5, r)

            # Mortalidad mayor que las aves vivas
            anotar_fila(pg, "Anotar muertes")
            teclear(pg, "101")
            pg.click("#view .reg-principal")
            check("mortalidad 101 muestra 'Solo quedan 100 aves en el lote'", cumple(lambda: pg.wait_for_selector("#view .reg-error:has-text('Solo quedan 100 aves en el lote')")))
            check("mortalidad inválida no escribe nada y no sale de la pantalla", len(pg.evaluate(REGS, "mortalidad")) == 0
                  and pg.locator("#view .reg-asistente").count() == 1)
            pg.click("#view button[aria-label=Cerrar]"); en_hoy(pg)

            # «Otros registros»: Escape cierra y devuelve el foco
            abrir_otros(pg)
            check("la hoja ofrece vacuna, sanidad y venta", all(pg.locator(f".hoja [data-tipo={t}]").count() == 1 for t in ("vacuna", "sanidad"))
                  and pg.locator(".hoja .reg-venta-btn").count() == 1)
            check("la hoja de otros registros no repite lo diario", pg.locator(".hoja [data-tipo=mortalidad], .hoja [data-tipo=huevos], .hoja [data-tipo=alimento], .hoja [data-tipo=peso]").count() == 0)
            check("foco entra en la hoja al abrir", pg.evaluate("!!document.activeElement.closest('.hoja')"))
            medir(pg, "hoja otros registros")
            # Las animaciones infinitas del paisaje (nubes, olas, aves) no cuentan: solo las de entrada y salida.
            pg.wait_for_function("document.getAnimations().every(a => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity)", timeout=3000)
            pg.screenshot(path=str(RAIZ / ".superpowers/sdd/2026-11-03-appollo-gestion/t5-hoja.png"))
            pg.keyboard.press("Escape")
            check("Escape cierra la hoja", cumple(lambda: pg.wait_for_function("!document.querySelector('.hoja-capa')", timeout=3000)))
            check("foco vuelve al enlace «Otros registros»", pg.evaluate("document.activeElement && document.activeElement.classList.contains('reg-otros')"))
            # Fondo cierra
            pg.click("#view .reg-otros")
            pg.wait_for_selector(".hoja")
            pg.mouse.click(180, 30)
            check("tocar el fondo cierra la hoja", cumple(lambda: pg.wait_for_function("!document.querySelector('.hoja-capa')", timeout=3000)))
            pg.click("#view button[aria-label=Cerrar]"); en_hoy(pg)

            # Sanidad y vacuna libre
            abrir_otros(pg); pg.click(".hoja [data-tipo=sanidad]")
            pg.wait_for_selector("#reg-enfermedad")
            pg.fill("#reg-enfermedad", "Coriza"); pg.fill("#reg-tratamiento", "Enrofloxacina")
            pg.click(".hoja [data-accion=reg-guardar]")
            esperar(pg, f"({REGS})('sanidad').then(r => r.length === 1)", 3000)
            pg.wait_for_function("!document.querySelector('.hoja-capa')", timeout=3000)
            r = pg.evaluate(REGS, "sanidad")[0]["datos"]
            check("sanidad guarda enfermedad, tratamiento y retiroDias", r.get("enfermedad") == "Coriza" and r.get("retiroDias") == 0, r)

            # Vacuna desde el plan
            pg.evaluate("""async () => { await DB.guardar('vacunasPlan', {id:'V1', loteId:'L1', nombre:'Newcastle', fechaPrevista:hoyLocal(), via:'Agua'});
                                         await DB.guardar('vacunasPlan', {id:'V0', loteId:'L1', nombre:'Marek', fechaPrevista:'2026-01-01', via:'SC', fechaAplicada:'2026-01-01'}); }""")
            abrir_otros(pg); pg.click(".hoja [data-tipo=vacuna]")
            pg.wait_for_selector(".hoja [data-accion=reg-vacuna]")
            check("vacuna lista solo las pendientes", pg.locator(".hoja [data-accion=reg-vacuna]").count() == 1)
            pg.click(".hoja [data-accion=reg-guardar]")
            esperar(pg, "DB.obtener('vacunasPlan', 'V1').then(v => !!v.fechaAplicada)", 3000)
            r = pg.evaluate(REGS, "vacuna")
            check("Marcar aplicada escribe registro de vacuna", len(r) == 1 and r[0]["datos"]["nombre"] == "Newcastle", r)
            pg.wait_for_function("!document.querySelector('.hoja-capa')", timeout=3000)
            pg.wait_for_selector("#toast:not([hidden]) [data-accion=deshacer]")
            pg.click("#toast [data-accion=deshacer]")
            esperar(pg, "DB.obtener('vacunasPlan', 'V1').then(v => !v.fechaAplicada)", 3000)
            check("Deshacer vacuna desmarca el plan y borra el registro", len(pg.evaluate(REGS, "vacuna")) == 0)

            # Error de vista
            pg.evaluate("VISTAS.test = async () => { throw new Error('vista rota'); }; location.hash = '#/test';")
            pg.wait_for_selector("#view .vista-error")
            check("vista que falla muestra 'Algo salió mal'", "Algo salió mal" in pg.inner_text("#view"))
            check("error de vista no borra datos", len(pg.evaluate("async () => DB.listar('lotes')")) == 1)
            pg.click("#nav [data-nav=lotes]")
            check("la barra sigue funcionando tras el error", cumple(lambda: pg.wait_for_selector("#view h1:has-text('Lotes')")))
            pg.evaluate("location.hash = '#/test'")
            pg.wait_for_selector("#view .vista-error")
            pg.click("#view [data-ruta='#/hoy']")
            check("'Volver al inicio' funciona", cumple(lambda: pg.wait_for_function("location.hash === '#/hoy'")))
            ctx.close()

            # ---------- 3. Dos lotes: cambiar de lote ----------
            ctx, pg = nueva()
            pg.evaluate(SEMBRAR)
            pg.evaluate("""async () => { const d = new Date(); d.setDate(d.getDate() - 10);
              await DB.guardar('lotes', {id:'L2', nombre:'Galpón 2', genetica:'cobb500', avesInicio:50, fechaLlegada:hoyLocal(d), edadLlegadaDias:0, galpon:'G2', estado:'activo'}); }""")
            pg.reload(); pg.wait_for_selector("#view .pantalla")
            abrir_registrar(pg)
            check("con 2 lotes la primera pantalla elige lote", pg.locator("#view [data-lote]").count() == 2 and pg.locator("#view .reg-tecla").count() == 0)
            pg.click("#view [data-lote=L2]"); pg.click("#view .reg-principal")
            pg.wait_for_selector("#view .reg-tecla")
            check("el lote elegido es el del registro (Galpón 2, carne: peso primero)", "Galpón 2" in pg.inner_text("#view .reg-paso") and "pesan" in pg.inner_text("#view h1"), pg.inner_text("#view .reg-paso"))
            pg.click("#view .reg-saltar")           # peso: sin dato
            teclear(pg, "1"); pg.click("#view .reg-principal")   # muertes 1 -> alimento
            pg.click("#view .reg-saltar")           # alimento: sin dato; guarda lo reunido
            check("con 2 lotes se puede elegir el lote del registro", cumple(lambda: esperar(pg, "DB.listar('registros', {loteId:'L2'}).then(r => r.length === 1 && r[0].tipo === 'mortalidad')", 3000)))
            check("lote usado se recuerda", pg.evaluate("localStorage.getItem('appollo.v2.loteActivo')") == "L2")
            ctx.close()

            # ---------- 3b. Venta: cubetas con el precio de Ajustes, aves que bajan las vivas ----------
            ctx, pg = nueva()
            pg.evaluate(SEMBRAR)
            pg.evaluate("async () => { const g = await DB.obtener('granja','granja'); g.precios = {cubeta: 3.5}; await DB.guardar('granja', g); }")
            pg.reload(); pg.wait_for_selector("#view .pantalla")
            abrir_otros(pg)
            pg.click(".hoja .reg-venta-btn")
            pg.wait_for_selector(".hoja #reg-precio")
            check("venta: precio de la cubeta viene de Ajustes", pg.input_value(".hoja #reg-precio") == "3,5", pg.input_value(".hoja #reg-precio"))
            pg.click(".hoja [data-accion=reg-guardar]")
            check("venta: cantidad 0 muestra error", "1 o más" in pg.inner_text(".hoja .reg-error"))
            pg.fill(".hoja #reg-valor", "4")
            pg.dispatch_event(".hoja #reg-valor", "input")
            check("venta: total se calcula solo", "$14,00" in pg.inner_text(".hoja .reg-venta-total"), pg.inner_text(".hoja .reg-venta-total"))
            pg.click(".hoja [data-accion=reg-venta-unidad][data-unidad=huevos]")
            check("venta: huevo suelto = cubeta / 30", pg.input_value(".hoja #reg-precio") == "0,12", pg.input_value(".hoja #reg-precio"))
            pg.click(".hoja [data-accion=reg-venta-unidad][data-unidad=cubetas]")
            pg.click(".hoja [data-accion=reg-guardar]")
            v = []
            cumple(lambda: esperar(pg, "DB.listar('registros', {loteId:'L1'}).then(r => r.some(x => x.tipo === 'venta'))", 3000))
            v = pg.evaluate(REGS, "venta")
            check("venta de cubetas guardada", len(v) == 1 and v[0]["datos"] == {"que": "huevos", "unidad": "cubetas", "cantidad": 4, "precio": 3.5, "total": 14}, v)
            pg.wait_for_function("!document.querySelector('.hoja-capa')", timeout=3000)
            abrir_otros(pg); pg.click(".hoja .reg-venta-btn")
            pg.click(".hoja [data-accion=reg-venta-que][data-que=aves]")
            check("venta de aves: precio vacío", pg.input_value(".hoja #reg-precio") == "")
            pg.fill(".hoja #reg-valor", "10"); pg.fill(".hoja #reg-precio", "6")
            pg.click(".hoja [data-accion=reg-guardar]")
            pg.wait_for_function("!document.querySelector('.hoja-capa')", timeout=3000)
            pg.evaluate("location.hash = '#/registrar/L1/mortalidad'"); pg.wait_for_selector("#view .reg-tecla")
            teclear(pg, "91"); pg.click("#view .reg-principal")
            check("venta de aves baja las aves vivas (solo quedan 90)", cumple(lambda: pg.wait_for_selector("#view .reg-error:has-text('Solo quedan 90 aves en el lote')")))
            ctx.close()

            # ---------- 4. Franjas: sin conexión y modo memoria; movimiento reducido ----------
            ctx, pg = nueva()
            ctx.set_offline(True)
            pg.wait_for_selector("#franja-offline:not([hidden])", timeout=3000)
            check("franja 'Sin conexión' aparece", "Sin conexión, tus datos se guardan en el teléfono" in pg.inner_text("#franja-offline"))
            ctx.set_offline(False)
            check("franja 'Sin conexión' se oculta al volver la red", cumple(lambda: pg.wait_for_selector("#franja-offline", state="hidden", timeout=3000)))
            ctx.close()
            ctx, pg = nueva("Object.defineProperty(window, 'indexedDB', {value: undefined, configurable: true});")
            pg.wait_for_selector("#franja-memoria:not([hidden])", timeout=3000)
            check("modo memoria muestra aviso de respaldo",
                  "Tu navegador no permite guardar datos: exporta un respaldo" in pg.inner_text("#franja-memoria"))
            ctx.close()
            ctx, pg = nueva(reduced_motion="reduce")
            pg.evaluate(SEMBRAR); pg.reload(); pg.wait_for_selector("#view .pantalla")
            anotar_fila(pg, "Anotar muertes"); teclear(pg, "1"); pg.click("#view .reg-principal")
            check("movimiento reducido: guardar vuelve a Hoy al instante", cumple(lambda: pg.wait_for_function("location.hash === '#/hoy'", timeout=400)))
            pg.click("#nav [data-nav=lotes]")
            anim = pg.evaluate("document.getAnimations().filter(a => a.playState === 'running').length")
            check("movimiento reducido: sin transición de pantalla", anim == 0, anim)
            ctx.close()
            br.close()
        check("sin errores de consola ni de página", not errores, errores[:5])
    finally:
        srv.terminate(); srv.wait()
    print("TODO OK" if not fallos else f"{fallos} FALLOS")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
