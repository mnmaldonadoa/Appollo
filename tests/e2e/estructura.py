"""Estructura nueva (G1 y G2): aviso con Deshacer, rutas y Hoy. Uso: python3 tests/e2e/estructura.py (después de npx vite build y python3 build.py)."""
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


def aviso_deshacer(pg):
    """Task 3: un único aviso fijo con Deshacer."""
    pg.evaluate("() => { window.llamadas = 0; AppolloUI.avisar('Alimento marcado', () => { window.llamadas++; }); }")
    esperar(pg, "!!document.querySelector('.avisito')", 2000)
    check("el aviso muestra el texto", pg.inner_text(".avisito") .startswith("Alimento marcado"))
    check("el aviso es role=status", pg.get_attribute(".avisito", "role") == "status")
    check("hay un botón Deshacer", pg.locator(".avisito button", has_text="Deshacer").count() == 1)
    alto = pg.evaluate("() => document.querySelector('.avisito button').getBoundingClientRect().height")
    check("el botón Deshacer mide 48 px o más", alto >= 48, alto)
    pg.wait_for_timeout(350)  # termina la animación de entrada
    arriba = pg.evaluate("""() => { const n = document.querySelector('#nav'), a = document.querySelector('.avisito').getBoundingClientRect();
        // con barra visible el aviso queda encima; sin barra (bienvenida) queda a 16 px del borde
        return getComputedStyle(n).display === 'none' ? Math.abs(innerHeight - a.bottom - 16) <= 1 : a.bottom <= n.getBoundingClientRect().top + 1; }""")
    check("el aviso queda encima de la barra", arriba)
    pg.click(".avisito button")
    esperar(pg, "!!document.querySelector('.avisito') && document.querySelector('.avisito').textContent.includes('Se deshizo el cambio')", 2000)
    check("Deshacer llama a la función una vez y confirma «Se deshizo el cambio» sin otro Deshacer", pg.evaluate("window.llamadas") == 1 and pg.locator(".avisito").count() == 1 and pg.locator(".avisito button").count() == 0)
    # sin función: sin botón
    pg.evaluate("() => AppolloUI.avisar('Listo')")
    esperar(pg, "!!document.querySelector('.avisito')", 2000)
    check("sin función no hay botón", pg.locator(".avisito button").count() == 0)
    # un aviso nuevo reemplaza al anterior
    pg.evaluate("() => AppolloUI.avisar('Segundo', () => {})")
    esperar(pg, "document.querySelector('.avisito').textContent.includes('Segundo')", 2000)
    check("un aviso nuevo reemplaza al anterior", pg.locator(".avisito").count() == 1)
    pg.evaluate("() => AppolloUI.avisar('Cierra el tercero', () => {})"); pg.click(".avisito button"); esperar(pg, "document.querySelector('.avisito') && document.querySelector('.avisito').textContent.includes('Se deshizo')", 2000)
    # navegar cierra sin deshacer
    pg.evaluate("() => { window.llamadas = 0; AppolloUI.avisar('Al navegar', () => { window.llamadas++; }); }")
    esperar(pg, "!!document.querySelector('.avisito')", 2000)
    pg.evaluate("location.hash = '#/lotes'")
    esperar(pg, "!document.querySelector('.avisito')", 2000)
    check("al cambiar de ruta el aviso se cierra sin deshacer", pg.evaluate("window.llamadas") == 0)
    # se cierra solo a los 5 s
    pg.evaluate("() => AppolloUI.avisar('Solo un rato', () => {})")
    esperar(pg, "!!document.querySelector('.avisito')", 2000)
    pg.wait_for_timeout(4000)
    check("a los 4 s sigue visible", pg.locator(".avisito").count() == 1)
    pg.wait_for_timeout(1200)
    check("a los 5,2 s desapareció solo", pg.locator(".avisito").count() == 0)


def barra_y_rutas(pg, url):
    """Task 4: tres destinos, enlaces viejos, Granja y el aviso encima de la barra."""
    pg.evaluate("location.hash = '#/hoy'")
    esperar(pg, "location.hash === '#/hoy' && document.querySelector('#view').children.length > 0", 4000)
    items = pg.locator("#nav .nav-item")
    check("la barra tiene exactamente 3 destinos", items.count() == 3, items.count())
    check("los destinos se llaman Hoy, Lotes y Granja", [t.strip() for t in pg.locator("#nav .nav-texto").all_inner_texts()] == ["Hoy", "Lotes", "Granja"],
          pg.locator("#nav .nav-texto").all_inner_texts())
    check("todos son enlaces a #/hoy, #/lotes y #/granja", pg.evaluate("() => [...document.querySelectorAll('#nav a')].map(a => a.getAttribute('href')).join()") == "#/hoy,#/lotes,#/granja")
    check("no hay botón Registrar ni insignia en la barra", pg.locator("#nav .nav-registrar, #nav-insignia").count() == 0)
    for hash_, esperado, nombre in [("#/inicio", "hoy", "Inicio"), ("#/alertas", "hoy", "Alertas"), ("#/mas", "granja", "Más")]:
        pg.evaluate(f"() => {{ location.hash = '{hash_}'; }}")
        esperar(pg, "document.querySelector('#view .pantalla') !== null", 4000)
        pg.wait_for_timeout(200)
        marcado = pg.evaluate("() => [...document.querySelectorAll('#nav [aria-current=page]')].map(a => a.dataset.nav).join()")
        check(f"enlace viejo {hash_} deja marcado {esperado}", marcado == esperado, marcado)
    pg.evaluate("() => { location.hash = '#/granja'; }")
    esperar(pg, "!!document.querySelector('#view .granja-lista')", 4000)
    alto = pg.evaluate("() => Math.round(document.querySelector('#nav').getBoundingClientRect().height)")
    check("la barra mide 80 px", alto == 80, alto)
    menor = pg.evaluate("() => Math.min(...[...document.querySelectorAll('#nav .nav-item')].map(e => e.getBoundingClientRect().height))")
    check("cada destino mide 48 px o más", menor >= 48, menor)
    pill = pg.evaluate("() => { const r = document.querySelector('#nav [aria-current=page] .nav-icono').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }")
    check("la píldora activa mide 64×32", pill == [64, 32], pill)
    check("Granja tiene el título «Granja»", pg.inner_text("#view h1").strip() == "Granja")
    rutas = pg.evaluate("() => [...document.querySelectorAll('#view .granja-fila')].map(b => b.dataset.ruta)")
    check("Granja lista Inventario, Reportes, Planificar, Fuentes y Ajustes", rutas == ["#/inventario", "#/reportes", "#/plan/genetica", "#/fuentes", "#/ajustes"], rutas)
    textos = pg.evaluate("() => [...document.querySelectorAll('#view .granja-titulo')].map(b => b.textContent)")
    check("los títulos de Granja son los esperados", textos == ["Inventario", "Reportes", "Planificar", "Fuentes y referencias", "Ajustes"], textos)
    check("cada fila de Granja tiene una línea de ayuda y mide 48 px o más",
          pg.evaluate("() => [...document.querySelectorAll('#view .granja-fila')].every(b => b.querySelector('.granja-ayuda').textContent.length > 5 && b.getBoundingClientRect().height >= 48)"))
    check("Granja no lleva paisaje ni ilustraciones", pg.locator("#view .granja-pantalla .paisaje, #view .granja-pantalla .cab-escena, #view .granja-pantalla .ilustracion").count() == 0)
    pg.click("#view [data-ruta='#/inventario']")
    esperar(pg, "location.hash === '#/inventario'", 3000)
    esperar(pg, "document.querySelector('#nav [aria-current=page]') && document.querySelector('#nav [aria-current=page]').dataset.nav === 'granja'", 3000)
    check("Inventario deja marcado Granja en la barra",
          pg.evaluate("() => [...document.querySelectorAll('#nav [aria-current=page]')].map(a => a.dataset.nav).join()") == "granja")
    # Review Focus 4: #/lote/X/plan se reescribe a /tiempo
    pg.evaluate("""async () => { await DB.guardar('lotes', { id: 'L-RUTA', nombre: 'Ruta', estado: 'activo', raza: 'hyline-brown', cantidadInicial: 100, fechaIngreso: new Date().toISOString().slice(0, 10), creado: new Date().toISOString() }); }""")
    pg.evaluate("() => { location.hash = '#/lote/L-RUTA/plan'; }")
    esperar(pg, "location.hash === '#/lote/L-RUTA/tiempo'", 3000)
    check("#/lote/X/plan cambia el hash a /tiempo", pg.evaluate("location.hash") == "#/lote/L-RUTA/tiempo", pg.evaluate("location.hash"))
    esperar(pg, "document.querySelector('#view .pantalla') !== null", 3000)
    check("la pantalla del lote se muestra con /tiempo", pg.evaluate("document.querySelector('#nav [aria-current=page]').dataset.nav") == "lotes")
    # el aviso queda encima de la barra en una pantalla con barra (Lotes)
    pg.evaluate("() => { location.hash = '#/lotes'; }")
    esperar(pg, "location.hash === '#/lotes' && document.querySelector('#view h1')", 3000)
    pg.evaluate("() => AppolloUI.avisar('Prueba en Lotes', () => {})")
    esperar(pg, "!!document.querySelector('.avisito')", 2000)
    pg.wait_for_timeout(350)
    medidas = pg.evaluate("() => ({ nav: document.querySelector('#nav').getBoundingClientRect().top, aviso: document.querySelector('.avisito').getBoundingClientRect().bottom, visible: getComputedStyle(document.querySelector('#nav')).display !== 'none' })")
    check("en Lotes el borde de abajo del aviso queda sobre el borde de arriba de la barra", medidas["visible"] and medidas["aviso"] <= medidas["nav"] - 8, medidas)
    pg.click(".avisito button")
    esperar(pg, "document.querySelector('.avisito') && document.querySelector('.avisito').textContent.includes('Se deshizo')", 2000)


MEDIR_OBJETIVOS = """() => [...document.querySelectorAll('#view button, #view a, #view label.hoy-tarea, #view input:not([type=checkbox]), .hoy-fab')].map(e => {
  const r = e.getBoundingClientRect(), c = getComputedStyle(e);
  return { n: e.tagName.toLowerCase() + '.' + (e.className || '').toString().split(' ')[0] + ' «' + (e.textContent || '').trim().slice(0, 24) + '»', w: Math.round(r.width), h: Math.round(r.height), vis: r.width > 0 && r.height > 0 && c.visibility !== 'hidden' };
}).filter(x => x.vis)"""


def objetivos_hoy(pg, nombre):
    lista = pg.evaluate(MEDIR_OBJETIVOS)
    malos = [x for x in lista if x["w"] < 48 or x["h"] < 48]
    check(nombre + ": cada control de Hoy mide al menos 48 x 48 px (%d medidos)" % len(lista), len(lista) >= 4 and not malos, malos)


def hoy_pantalla(br, url):
    """Task 6: pantalla Hoy con la hora fija a las 07:00 (Ecuador)."""
    ctx = nuevo_contexto(br, viewport={"width": 360, "height": 760})
    ctx.clock.set_fixed_time("2026-12-13T07:00:00-05:00")
    externas = []
    errores = []
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.on("request", lambda r: externas.append(r.url) if not r.url.startswith(url) and not r.url.startswith(("data:", "blob:")) else None)
    pg.goto(url + "#/hoy")
    esperar(pg, "document.querySelector('#view') && document.querySelector('#view').children.length > 0", 5000)
    # Sin lotes: estado vacío con paisaje y botón
    pg.evaluate("""async () => { const g = await DB.obtener('granja', 'granja'); g.nombre = 'Granja Los Pinos'; await DB.guardar('granja', g); App.estado.granja = g; }""")
    pg.evaluate("() => { location.hash = '#/lotes'; }"); pg.wait_for_timeout(200)
    pg.evaluate("() => { location.hash = '#/hoy'; }")
    esperar(pg, "location.hash === '#/hoy' && !!document.querySelector('#view h1')", 4000)
    esperar(pg, "document.querySelector('#view').textContent.includes('Todavía no tienes lotes')", 4000)
    check("sin lotes: «Todavía no tienes lotes» y botón «Agregar lote»", pg.locator("#view button", has_text="Agregar lote").count() == 1)
    check("sin lotes: hay paisaje", pg.locator("#view .paisaje, #view svg.paisaje, #view [class*=paisaje]").count() > 0)
    check("sin lotes: no hay lista de tareas ni botón flotante vacío de lotes", pg.locator("#view .hoy-protagonista").count() == 0)
    pg.click("#view button:has-text('Agregar lote')")
    esperar(pg, "location.hash === '#/nuevo-lote'", 3000)
    check("«Agregar lote» abre #/nuevo-lote", pg.evaluate("location.hash") == "#/nuevo-lote")
    # RF3: solo un lote cerrado, registros de hace 8 días y sin respaldo: estado vacío + fila de respaldo
    pg.evaluate("""async () => {
      localStorage.removeItem('appollo.v2.ultimoRespaldo');
      await DB.guardar('lotes', { id: 'L-CER', nombre: 'Viejo', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: '2026-09-01', edadLlegadaDias: 0, estado: 'cerrado', fechaCierre: '2026-12-06', creado: new Date().toISOString() });
      await DB.guardar('registros', { id: 'R-CER', loteId: 'L-CER', fecha: '2026-12-05', tipo: 'huevos', datos: { cantidad: 10 }, creado: '2026-12-05T08:00:00.000Z' }); }""")
    pg.evaluate("() => { location.hash = '#/lotes'; }"); pg.wait_for_timeout(200)
    pg.evaluate("() => { location.hash = '#/hoy'; }")
    esperar(pg, "document.querySelector('#view').textContent.includes('No tienes lotes activos')", 4000)
    check("solo un lote cerrado: dice «No tienes lotes activos» y no «Todavía no tienes lotes»", "Todavía no tienes lotes" not in pg.inner_text("#view"))
    check("solo un lote cerrado: Hoy vacío muestra «Aún no guardas un respaldo» con enlace a #/ajustes",
          "Aún no guardas un respaldo" in pg.inner_text("#view") and pg.locator("#view .hoy-respaldo button", has_text="Guardar respaldo").count() == 1)
    pg.click("#view .hoy-respaldo button")
    esperar(pg, "location.hash === '#/ajustes'", 3000)
    check("la fila de respaldo lleva a #/ajustes", pg.evaluate("location.hash") == "#/ajustes")
    pg.evaluate("async () => { await DB.borrar('registros', 'R-CER'); await DB.borrar('lotes', 'L-CER'); location.hash = '#/hoy'; }")
    esperar(pg, "document.querySelector('#view').textContent.includes('Todavía no tienes lotes')", 4000)
    check("sin registros viejos no hay fila de respaldo", "respaldo" not in pg.inner_text("#view"))
    # Con un lote y una rutina de Mañana
    pg.evaluate("""async () => {
      await DB.guardar('lotes', { id: 'L-HOY', nombre: 'Galpón 1', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: '2026-10-01', edadLlegadaDias: 0, galpon: 'G1', estado: 'activo', creado: new Date().toISOString() });
      await DB.guardar('planTareas', { id: 'T-ALI', loteId: 'L-HOY', origen: 'propia', categoria: 'alimento', titulo: 'Dar alimento', detalle: '', momento: 'manana',
        cadaDias: 1, desdeDia: 0, fechaBase: '2026-12-13', estado: 'activa', hechas: [], creado: new Date().toISOString() }); }""")
    # Una rutina anterior hace de protagonista: «Dar alimento» queda como fila con casilla (el protagonista no se repite como fila)
    pg.evaluate("""async () => { await DB.guardar('planTareas', { id: 'T-AGUA', loteId: 'L-HOY', origen: 'propia', categoria: 'agua', titulo: 'Revisar el agua', detalle: '', momento: 'manana',
        cadaDias: 1, desdeDia: 0, fechaBase: '2026-12-13', estado: 'activa', hechas: [], creado: '2026-01-01T00:00:00.000Z' }); }""")
    pg.evaluate("() => { location.hash = '#/lotes'; }"); pg.wait_for_timeout(200)
    pg.evaluate("() => { location.hash = '#/hoy'; }")
    esperar(pg, "!!document.querySelector('#view .hoy-protagonista')", 4000)
    check("h1 «Hoy»", pg.inner_text("#view h1").strip() == "Hoy")
    fecha = pg.inner_text("#view .hoy-fecha")
    check("la fecha es «Domingo 13 de diciembre · Granja Los Pinos»", fecha.strip() == "Domingo 13 de diciembre · Granja Los Pinos", fecha)
    check("hay exactamente una .hoy-protagonista", pg.locator(".hoy-protagonista").count() == 1)
    check("existe el h2 «Mañana» con sus horas", pg.locator("#view h2", has_text="Mañana").count() == 1 and "5:00 a 11:00" in pg.inner_text("#view .hoy-momento"))
    caja = pg.locator("#view label.hoy-tarea", has_text="Dar alimento").locator("input[type=checkbox]")
    check("«Dar alimento» tiene una casilla real sin marcar", caja.count() == 1 and not caja.is_checked())
    alto = pg.evaluate("() => Math.round(document.querySelector('#view label.hoy-tarea').getBoundingClientRect().height)")
    check("la fila mide 64 px o más", alto >= 64, alto)
    objetivos_hoy(pg, "a 360 px")
    pg.locator("#view label.hoy-tarea", has_text="Dar alimento").click()
    esperar(pg, "!!document.querySelector('.avisito')", 3000)
    check("marcar muestra «Dar alimento hecha» con Deshacer", "Dar alimento hecha" in pg.inner_text(".avisito") and pg.locator(".avisito button", has_text="Deshacer").count() == 1)
    esperar(pg, "document.querySelector('#view label.hoy-tarea input').checked", 3000)
    hechas = pg.evaluate("async () => (await DB.obtener('planTareas', 'T-ALI')).hechas.map(h => h.fecha).join()")
    check("la hecha de hoy queda en planTareas", hechas == "2026-12-13", hechas)
    pg.click(".avisito button")
    esperar(pg, "!!document.querySelector('.avisito') && document.querySelector('.avisito').textContent.includes('Se deshizo')", 3000)
    esperar(pg, "!document.querySelector('#view label.hoy-tarea input').checked", 3000)
    hechas = pg.evaluate("async () => (await DB.obtener('planTareas', 'T-ALI')).hechas.length")
    check("Deshacer devuelve la casilla y quita la hecha de hoy", hechas == 0 and not pg.locator("#view label.hoy-tarea", has_text="Dar alimento").locator("input").is_checked(), hechas)
    # Revisión final · avisito y FAB: sin superposición, y un solo Deshacer a la vez
    pg.locator("#view label.hoy-tarea", has_text="Dar alimento").click()
    esperar(pg, "!!document.querySelector('.avisito')", 3000)
    solapan = pg.evaluate("""() => { const f = document.querySelector('.hoy-fab').getBoundingClientRect(), a = document.querySelector('.avisito').getBoundingClientRect();
      return !(f.right <= a.left || f.left >= a.right || f.bottom <= a.top || f.top >= a.bottom); }""")
    check("con el avisito abierto el botón flotante no queda tapado", solapan is False, solapan)
    pg.click(".hoy-fab")
    esperar(pg, "!!document.querySelector('#view .reg-asistente')", 3000)
    check("abrir Registrar cierra el avisito", pg.locator(".avisito").count() == 0)
    pg.evaluate("() => App.toast('Guardado', { deshacer: () => {} })")
    pg.evaluate("() => AppolloUI.avisar('Otro aviso', () => {})")
    esperar(pg, "!!document.querySelector('.avisito')", 2000)
    cuantos = pg.evaluate("() => document.querySelectorAll('.avisito button').length + (document.querySelector('#toast') && !document.querySelector('#toast').hidden ? document.querySelectorAll('#toast button').length : 0)")
    check("avisar() oculta el toast: un solo Deshacer", cuantos == 1, cuantos)
    pg.evaluate("() => App.toast('Guardado', { deshacer: () => {} })")
    cuantos = pg.evaluate("() => document.querySelectorAll('.avisito').length + (document.querySelector('#toast') && !document.querySelector('#toast').hidden ? 1 : 0)")
    check("App.toast() cierra el avisito: un solo aviso", cuantos == 1, cuantos)
    pg.evaluate("() => { history.back(); }"); esperar(pg, "location.hash === '#/hoy' && !!document.querySelector('#view .hoy-fab')", 4000)
    pg.evaluate("() => App.ocultarToast()")
    pg.locator("#view label.hoy-tarea", has_text="Dar alimento").click()  # desmarca: la casilla queda como estaba
    esperar(pg, "!!document.querySelector('.avisito')", 3000)
    pg.evaluate("() => AppolloUI.cerrarAvisito()"); esperar(pg, "!document.querySelector('.avisito')", 3000); pg.wait_for_timeout(300)
    # Botón flotante
    fab = pg.evaluate("() => { const f = document.querySelector('.hoy-fab'), n = document.querySelector('#nav'); if (!f) return null; const a = f.getBoundingClientRect(); return [Math.round(a.width), Math.round(a.height), a.bottom <= n.getBoundingClientRect().top + 1]; }")
    check("el botón flotante «Anotar» mide 56 px o más y queda sobre la barra", fab and fab[0] >= 56 and fab[1] >= 56 and fab[2], fab)
    pg.click(".hoy-fab")
    esperar(pg, "!!document.querySelector('#view .reg-asistente')", 3000)
    check("el botón flotante abre la pantalla Registrar (#/registrar)", pg.evaluate("location.hash") == "#/registrar" and pg.locator("#view .reg-tecla").count() >= 12)
    pg.evaluate("() => { history.back(); }"); esperar(pg, "location.hash === '#/hoy' && !!document.querySelector('#view .hoy-fab')", 4000)
    # «Anotar» de una tarea de registro abre Registrar con el lote y el tipo
    pg.locator("#view .hoy-fila .hoy-anotar").first.click()
    esperar(pg, "!!document.querySelector('#view .reg-asistente .reg-tecla')", 4000)
    check("«Anotar» en una tarea de registro abre Registrar en ese lote y tipo", __import__("re").fullmatch(r"#/registrar/L-HOY/(huevos|mortalidad|alimento|peso)", pg.evaluate("location.hash")) is not None, pg.evaluate("location.hash"))
    pg.evaluate("() => { history.back(); }"); esperar(pg, "location.hash === '#/hoy' && !!document.querySelector('#view .hoy-fab')", 4000)
    # Revisión 1 · foco, doble toque, químico, «Ya la puse», «Elegir tareas»
    cajaA = pg.locator("#view label.hoy-tarea", has_text="Dar alimento").locator("input[type=checkbox]")
    cajaA.focus(); pg.keyboard.press("Space")
    esperar(pg, "!!document.querySelector('.avisito')", 3000)
    esperar(pg, "[...document.querySelectorAll('#view label.hoy-tarea')].some(l => l.textContent.includes('Dar alimento') && l.querySelector('input').checked)", 3000)
    pg.wait_for_timeout(300)
    foco = pg.evaluate("() => { const a = document.activeElement; return a && a.tagName === 'INPUT' && a.closest('label.hoy-tarea').textContent.includes('Dar alimento'); }")
    check("tras marcar con el teclado el foco sigue en la casilla de esa fila", foco, pg.evaluate("document.activeElement.tagName + '.' + document.activeElement.className"))
    pg.click(".avisito button"); esperar(pg, "!!document.querySelector('.avisito') && document.querySelector('.avisito').textContent.includes('Se deshizo')", 3000)
    esperar(pg, "!document.querySelector('#view label.hoy-tarea input').checked", 3000)
    pg.wait_for_timeout(400)
    foco = pg.evaluate("() => { const a = document.activeElement; return !!a && a !== document.body && a.tagName === 'INPUT' && !!a.closest('label.hoy-tarea') && a.closest('label.hoy-tarea').textContent.includes('Dar alimento'); }")
    check("tras Deshacer el foco vuelve a la casilla de esa fila (no a <body>)", foco, pg.evaluate("document.activeElement.tagName + '.' + document.activeElement.className"))
    pg.locator("#view label.hoy-tarea", has_text="Dar alimento").dblclick()
    pg.wait_for_timeout(900)
    hechas = pg.evaluate("async () => (await DB.obtener('planTareas', 'T-ALI')).hechas.length")
    check("doble toque en la casilla anota una sola hecha", hechas == 1, hechas)
    pg.evaluate("async () => { const t = await DB.obtener('planTareas', 'T-ALI'); t.hechas = []; await DB.guardar('planTareas', t); }")
    pg.evaluate("async () => { await DB.guardar('planTareas', { id: 'T-QUI', loteId: 'L-HOY', origen: 'catalogo', catalogoId: 'qui-cocci-amprolio', categoria: 'quimico', titulo: 'Amprolio en el agua', detalle: '', momento: 'mediodia', desdeDia: 0, fechaBase: '2026-12-13', estado: 'activa', hechas: [], quimico: { tipo: 'x', ingredienteActivo: 'Amprolio', retiroHuevoDias: null, retiroCarneDias: null, enAves: true, advertencia: 'x' }, creado: new Date().toISOString() }); }")
    pg.evaluate("() => App.refrescar()"); pg.wait_for_timeout(300)
    pg.locator("#view label.hoy-tarea", has_text="Amprolio").click()
    esperar(pg, "!!document.querySelector('.hoja-capa')", 3000)
    quim = pg.evaluate("async () => (await DB.obtener('planTareas', 'T-QUI')).hechas.length")
    check("un químico abre la hoja de tratamiento y no se marca de un toque", quim == 0 and pg.locator(".hoja-capa", has_text="tratamiento").count() >= 1, quim)
    pg.keyboard.press("Escape"); esperar(pg, "!document.querySelector('.hoja-capa')", 3000)
    check("tras cerrar la hoja la casilla del químico sigue sin marcar", not pg.locator("#view label.hoy-tarea", has_text="Amprolio").locator("input").is_checked())
    pg.evaluate("async () => { await DB.borrar('planTareas', 'T-QUI'); await DB.guardar('vacunasPlan', { id: 'vp-h', loteId: 'L-HOY', nombre: 'Newcastle', fechaPrevista: '2026-12-10', via: 'ocular' });"
                " await DB.guardar('lotes', { id: 'L-SIN', nombre: 'Galpón 2', genetica: 'hyline-brown', avesInicio: 50, fechaLlegada: '2026-10-01', edadLlegadaDias: 0, galpon: 'G2', estado: 'activo', creado: new Date().toISOString() }); localStorage.removeItem('appollo.v2.planAvisado:L-SIN'); App.refrescar(); }")
    esperar(pg, "document.querySelector('#view').textContent.includes('Ya la puse')", 4000)
    check("la vacuna vencida (protagonista) tiene «Ya la puse»", pg.locator(".hoy-protagonista button", has_text="Ya la puse").count() == 1)
    objetivos_hoy(pg, "a 360 px con la vacuna vencida («Ya la puse»)")
    pg.locator(".hoy-protagonista button", has_text="Ya la puse").click()
    esperar(pg, "!!document.querySelector('.avisito') && document.querySelector('.avisito').textContent.includes('puesta')", 3000)
    vp = pg.evaluate("async () => (await DB.obtener('vacunasPlan', 'vp-h')).fechaAplicada")
    check("«Ya la puse» marca la vacuna y avisa con Deshacer", vp == "2026-12-13" and "Vacuna marcada como puesta" in pg.inner_text(".avisito") and pg.locator(".avisito button", has_text="Deshacer").count() == 1, vp)
    pg.click(".avisito button"); esperar(pg, "!!document.querySelector('.avisito') && document.querySelector('.avisito').textContent.includes('Se deshizo')", 3000); pg.wait_for_timeout(300)
    vp = pg.evaluate("async () => (await DB.obtener('vacunasPlan', 'vp-h')).fechaAplicada || null")
    check("Deshacer devuelve la vacuna a pendiente", vp is None, vp)
    check("la vacuna sale una sola vez: un solo «Ya la puse» (el protagonista no se repite como fila)", pg.locator("#view button", has_text="Ya la puse").count() == 1 and pg.locator("#view .hoy-fila button", has_text="Ya la puse").count() == 0)
    check("lote sin plan: aviso «Elegir las tareas del ciclo» con su botón", pg.locator("#view .hoy-fila", has_text="Elegir las tareas del ciclo").count() == 1 and pg.locator("#view .hoy-fila button", has_text="Elegir").count() >= 1)
    check("el aviso de elegir no es la protagonista", "Elegir las tareas" not in pg.inner_text(".hoy-protagonista"))
    pg.locator("#view .hoy-fila", has_text="Elegir las tareas del ciclo").locator("button", has_text="Ahora no").click()
    esperar(pg, "!document.querySelector('#view').textContent.includes('Elegir las tareas del ciclo')", 3000)
    check("«Ahora no» descarta el aviso y deja la marca", pg.evaluate("localStorage.getItem('appollo.v2.planAvisado:L-SIN')") == "1")
    pg.evaluate("() => { localStorage.removeItem('appollo.v2.planAvisado:L-SIN'); App.refrescar(); }")
    esperar(pg, "document.querySelector('#view').textContent.includes('Elegir las tareas del ciclo')", 3000)
    pg.locator("#view .hoy-fila", has_text="Elegir las tareas del ciclo").locator("button", has_text="Elegir").first.click()
    esperar(pg, "location.hash === '#/lote/L-SIN/tiempo'", 3000)
    check("«Elegir» abre el tiempo del lote", pg.evaluate("location.hash") == "#/lote/L-SIN/tiempo")
    pg.evaluate("() => { location.hash = '#/hoy'; }"); esperar(pg, "!!document.querySelector('#view .hoy-protagonista')", 4000)
    # Tamaños de letra
    chicos = pg.evaluate("""() => [...document.querySelectorAll('#view *')].filter(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(s.fontSize) < 16; }).map(e => e.textContent.trim().slice(0, 20))""")
    check("ningún texto visible de Hoy mide menos de 16 px", not chicos, chicos)
    check("Hoy no pide nada fuera de la app", not externas, externas)
    check("Hoy sin errores de JavaScript", not errores, errores)
    ctx.close()


def hoy_detalles(br, url):
    """Task 4 (G3): pendientes de G2 en Hoy, a 320 px."""
    ctx = nuevo_contexto(br, viewport={"width": 320, "height": 640})
    ctx.clock.set_fixed_time("2026-12-13T07:00:00-05:00")
    pg = ctx.new_page()
    pg.goto(url + "#/hoy")
    esperar(pg, "document.querySelector('#view') && document.querySelector('#view').children.length > 0", 5000)
    pg.evaluate("""async () => { const g = await DB.obtener('granja', 'granja'); g.nombre = 'Granja Dos'; await DB.guardar('granja', g); App.estado.granja = g; }""")
    pg.evaluate("""async () => { await DB.guardar('lotes', { id: 'L-D', nombre: 'Galpón 1', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: '2026-10-01', edadLlegadaDias: 0, galpon: 'G1', estado: 'activo', creado: new Date().toISOString() }); }""")
    pg.evaluate("""async () => { for (const [t, d] of [['huevos', { cantidad: 80, rotos: 0 }], ['mortalidad', { cantidad: 0 }], ['alimento', { kg: 10 }], ['peso', { gramos: 1500 }]])
      await DB.guardar('registros', { id: 'R-D-' + t, loteId: 'L-D', fecha: '2026-12-13', tipo: t, datos: d, creado: '2026-12-13T15:30:00-05:00' }); }""")
    pg.evaluate("() => { location.hash = '#/lotes'; }"); pg.wait_for_timeout(200)
    pg.evaluate("() => { location.hash = '#/hoy'; }")
    esperar(pg, "document.querySelector('#view').textContent.includes('Elegir las tareas del ciclo')", 4000)
    prota = pg.inner_text(".hoy-protagonista")
    check("solo «Elegir las tareas del ciclo» pendiente: «Nada urgente por ahora»", "Nada urgente por ahora" in prota and "No hay tareas por ahora" not in prota, prota)
    pg.locator("#view .hoy-fila", has_text="Elegir las tareas del ciclo").locator("button", has_text="Ahora no").click()
    esperar(pg, "document.querySelector('.hoy-protagonista') && document.querySelector('.hoy-protagonista').textContent.includes('Listo por hoy')", 4000)
    prota = pg.inner_text(".hoy-protagonista")
    check("con todo registrado y sin tareas pendientes: «Listo por hoy»", "Listo por hoy" in prota and "Nada urgente por ahora" not in prota, prota)
    # Muchas tareas: la última fila queda sobre el botón flotante al bajar del todo
    pg.evaluate("""async () => { for (let i = 0; i < 12; i++) await DB.guardar('planTareas', { id: 'T-' + i, loteId: 'L-D', origen: 'propia', categoria: 'agua', titulo: 'Labor número ' + i, detalle: '', momento: 'tarde',
        cadaDias: 1, desdeDia: 0, fechaBase: '2026-12-13', estado: 'activa', hechas: [], creado: '2026-01-0' + (i % 9 + 1) + 'T00:00:00.000Z' }); App.refrescar(); }""")
    esperar(pg, "document.querySelectorAll('#view .hoy-fila').length >= 10", 4000)
    pg.evaluate("() => window.scrollTo(0, document.documentElement.scrollHeight)"); pg.wait_for_timeout(300)
    r = pg.evaluate("""() => { const f = document.querySelector('.hoy-fab').getBoundingClientRect(), u = [...document.querySelectorAll('#view .hoy-fila')].pop().getBoundingClientRect();
      return [Math.round(u.bottom), Math.round(f.top)]; }""")
    check("a 320 px la última fila queda por encima del botón flotante al bajar del todo", r[0] <= r[1], r)
    pg.evaluate("() => window.scrollTo(0, 0)"); pg.wait_for_timeout(100)
    objetivos_hoy(pg, "a 320 px")
    # Aviso de dos líneas: ni se toca con el botón flotante ni se corta
    pg.evaluate("() => AppolloUI.avisar('Revisar el agua del galpón quedó hecha por hoy', () => {})")
    esperar(pg, "!!document.querySelector('.avisito')", 3000); pg.wait_for_timeout(300)
    d = pg.evaluate("""() => { const f = document.querySelector('.hoy-fab').getBoundingClientRect(), a = document.querySelector('.avisito').getBoundingClientRect();
      return { alto: Math.round(a.height), solapan: !(f.right <= a.left || f.left >= a.right || f.bottom <= a.top || f.top >= a.bottom), vacio: Math.round(a.top - f.bottom),
               v: getComputedStyle(document.documentElement).getPropertyValue('--alto-avisito').trim() }; }""")
    check("el aviso mide más de una línea a 320 px", d["alto"] > 56, d)
    check("con un aviso de dos líneas el botón flotante y el aviso no se tocan", not d["solapan"] and d["vacio"] >= 0, d)
    check("--alto-avisito sigue el alto del aviso", abs(float(d["v"][:-2] or -99) - d["alto"]) <= 1, d)
    pg.evaluate("() => AppolloUI.cerrarAvisito()"); pg.wait_for_timeout(300)
    v = pg.evaluate("() => getComputedStyle(document.documentElement).getPropertyValue('--alto-avisito').trim()")
    check("al cerrar el aviso --alto-avisito vuelve a 0", v in ("", "0", "0px"), v)
    ctx.close()


def main():
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = nuevo_contexto(br, viewport={"width": 360, "height": 760})
        errores = []
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(url)
        esperar(pg, "document.querySelector('#view') && document.querySelector('#view').children.length > 0", 5000)
        aviso_deshacer(pg)
        barra_y_rutas(pg, url)
        check("sin errores de JavaScript", not errores, errores)
        hoy_pantalla(br, url)
        hoy_detalles(br, url)
        br.close()
    print("OK" if not fallos else f"{fallos} fallo(s)")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
