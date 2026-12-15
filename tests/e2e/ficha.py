"""Ficha del lote (G4, Task 3): cabecera, Resumen y Registros. Uso: python3 tests/e2e/ficha.py (después de npx vite build y python3 build.py)."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from util import nuevo_contexto, servidor, esperar, cumple, CHICOS_48, CHICAS_16, SIN_NAN

fallos = 0
errores = []


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}"))
    if not cond: fallos += 1


HOY = "(() => hoyLocal())()"
dia = lambda d: f"(() => {{ const x = new Date(); x.setDate(x.getDate() + ({d})); return hoyLocal(x); }})()"

SEMBRAR = """async () => {
  const f = d => { const x = new Date(); x.setDate(x.getDate() + d); return hoyLocal(x); };
  await DB.guardar('granja', {id: 'granja', nombre: 'Granja Prueba', tipo: 'postura', altitud: 2800, tema: 'auto'});
  const L = (id, o) => DB.guardar('lotes', Object.assign({id, nombre: id, estado: 'activo', galpon: '', edadLlegadaDias: 120}, o));
  const R = (id, loteId, fecha, tipo, datos) => DB.guardar('registros', {id, loteId, fecha, tipo, datos, creado: fecha + 'T08:00:00.000Z'});
  // Hy-Line 100 aves, 2 muertes, 14 días de huevos
  await L('LH', {nombre: 'Galpon Hy', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: f(-30), galpon: 'G1', resumen: 'Nota del lote'});
  await R('mH1', 'LH', f(-3), 'mortalidad', {cantidad: 1}); await R('mH2', 'LH', f(-2), 'mortalidad', {cantidad: 1});
  for (let i = 13; i >= 0; i--) await R('hH' + i, 'LH', f(-i), 'huevos', {cantidad: 80 + (i % 3), rotos: 0});
  // Cobb con peso
  await L('LC', {nombre: 'Pollos', genetica: 'cobb500', avesInicio: 500, fechaLlegada: f(-30), edadLlegadaDias: 1});
  await R('pC', 'LC', f(-1), 'peso', {gramos: 1400, muestra: 10});
  // Criolla 12 aves con huevos
  await L('LT', {nombre: 'Patio', genetica: 'criolla', avesInicio: 12, fechaLlegada: f(-60), edadLlegadaDias: 150});
  for (let i = 5; i >= 0; i--) await R('hT' + i, 'LT', f(-i), 'huevos', {cantidad: 5, rotos: 0});
  // Sin registros / genética desconocida y fecha mala
  await L('LV', {nombre: 'Vacio', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: f(-10)});
  await L('LD', {nombre: 'Rara', genetica: 'no-existe', avesInicio: 30, fechaLlegada: 'mala'});
  // Cerrado con un registro de mortalidad y una labor del plan
  await L('LX', {nombre: 'Cerrado', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: f(-50), estado: 'cerrado', fechaCierre: f(-5)});
  await R('mX', 'LX', f(-20), 'mortalidad', {cantidad: 2}); await R('pX', 'LX', f(-19), 'plan', {titulo: 'Revisar cortinas', tareaId: 'tX'});
  // Alimento con inventario descontado, y 25 registros
  await L('LA', {nombre: 'Con alimento', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: f(-30)});
  await DB.guardar('inventario', {id: 'inv1', nombre: 'Balanceado', unidad: 'kg', cantidad: 80, vinculoAlimento: true});
  await R('aA', 'LA', f(-1), 'alimento', {kg: 20, descontadoKg: 20});
  await L('LP', {nombre: 'Muchos', genetica: 'hyline-brown', avesInicio: 1000, fechaLlegada: f(-60)});
  for (let i = 0; i < 25; i++) await R('rP' + i, 'LP', f(-i), 'mortalidad', {cantidad: 1});
}"""


def ir(pg, ruta, sel="#view .lt-pantalla"):
    pg.evaluate("(r) => { location.hash = r; }", ruta)
    pg.wait_for_selector(sel, timeout=6000)
    pg.wait_for_timeout(150)


def fuentes_chicas(pg):
    return pg.evaluate(CHICAS_16)


def pantalla(br, url, ancho, alto):
    ctx = nuevo_contexto(br, viewport={"width": ancho, "height": alto})
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errores.append("pageerror: " + str(e)))
    pg.on("console", lambda m: m.type == "error" and errores.append("console: " + m.text))
    pg.goto(url + "#/lotes"); pg.wait_for_selector("#view .pantalla", timeout=6000)
    pg.evaluate("() => { const g = {id: 'granja', nombre: 'Granja Prueba', tipo: 'postura', altitud: 2800, tema: 'auto'}; return DB.guardar('granja', g).then(() => { App.estado.granja = g; }); }")
    pg.evaluate(SEMBRAR)
    return ctx, pg


def prueba(br, url, ancho, alto):
    t = f"[{ancho}] "
    ctx, pg = pantalla(br, url, ancho, alto)
    # ---------- Hy-Line con datos ----------
    ir(pg, "#/lote/LH")
    check(t + "h1 con el nombre y subtítulo con genética, semana y aves", pg.inner_text("#view h1").strip() == "Galpon Hy"
          and "Hy-Line Brown" in pg.inner_text("#view .lt-sub") and "sem." in pg.inner_text("#view .lt-sub") and "98 aves" in pg.inner_text("#view .lt-sub"), pg.inner_text("#view .lt-sub"))
    check(t + "no hay paisaje ni cabecera con escena", pg.locator("#view .paisaje, #view .cab-escena, #view .cabecera-escena, #view .dl-escena").count() == 0)
    check(t + "tres pestañas con role=tab y un tabpanel", pg.locator("#view [role=tab]").count() == 3 and pg.locator("#view [role=tabpanel]").count() == 1
          and pg.get_attribute("#lt-tab-resumen", "aria-selected") == "true")
    check(t + "subtítulo: «sem. N de 80» (semanas del ciclo)", "de 80" in pg.inner_text("#view .lt-sub"), pg.inner_text("#view .lt-sub"))
    pg.evaluate("""() => { const x = new Date(); x.setDate(x.getDate() - 600); return DB.guardar('lotes', {id: 'LOLD', nombre: 'Vieja', estado: 'activo', galpon: '', genetica: 'hyline-brown', avesInicio: 50, edadLlegadaDias: 0, fechaLlegada: hoyLocal(x)}); }""")
    ir(pg, "#/lote/LOLD")
    sub_v = pg.inner_text("#view .lt-sub")
    check(t + "subtítulo: pasada la semana del ciclo no dice «de N» (sem. 86, no «sem. 86 de 80»)", __import__("re").search(r"sem\. \d+(?! de)", sub_v) is not None and " de 80" not in sub_v, sub_v)
    ir(pg, "#/lote/LH")
    tabs = pg.evaluate("() => [...document.querySelectorAll('#view .lt-tab')].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.height), parseFloat(getComputedStyle(b).fontSize), b.scrollWidth <= b.clientWidth + 1, r.right <= innerWidth + 1]; })")
    check(t + "cada pestaña cabe en una línea (alto < 60 px, letra >= 16 px, sin recorte ni desborde)", len(tabs) == 3 and all(h < 60 and f >= 16 and ok and dentro for h, f, ok, dentro in tabs), tabs)
    check(t + "etiqueta de la cifra: Postura de esta semana", "Postura de esta semana" in pg.inner_text("#view .lt-cifra-etiqueta"))
    cifra = pg.inner_text("#view .lt-cifra")
    check(t + "la cifra es un porcentaje sin NaN", "%" in cifra and "NaN" not in cifra, cifra)
    check(t + "la línea de diferencia dice bajo/sobre lo esperado o Igual", any(x in pg.inner_text("#view .lt-dif") for x in ("bajo lo esperado", "sobre lo esperado", "Igual a lo esperado")), pg.inner_text("#view .lt-dif"))
    check(t + "mortalidad acumulada dice «2 %» y su estándar no es «—»",
          pg.evaluate("""() => { const f = [...document.querySelectorAll('#view .lt-tabla tbody tr')].find(r => r.textContent.includes('Mortalidad acumulada'));
            const c = f.querySelectorAll('td'); return [c[0].textContent.trim(), c[1].textContent.trim()]; }""")[0] == "2 %"
          and pg.evaluate("""() => { const f = [...document.querySelectorAll('#view .lt-tabla tbody tr')].find(r => r.textContent.includes('Mortalidad acumulada'));
            return f.querySelectorAll('td')[1].textContent.trim(); }""") not in ("—", ""))
    check(t + "alimento por ave lleva su unidad g/día", "g/día" in pg.locator("#view .lt-tabla tbody tr", has_text="Alimento por ave").inner_text() or "—" in pg.locator("#view .lt-tabla tbody tr", has_text="Alimento por ave").locator(".lt-tu").inner_text())
    check(t + "la tabla tiene Indicador / Tu lote / Estándar", [x.strip() for x in pg.locator("#view .lt-tabla thead th").all_inner_texts()] == ["Indicador", "Tu lote", "Estándar"])
    check(t + "gráfica: aria-label «Postura semanal» y dos trazos", pg.get_attribute("#view .lt-grafica", "aria-label").startswith("Postura semanal de Galpon Hy contra el estándar de Hy-Line Brown")
          and pg.locator("#view .lt-grafica svg path.grafico-real").count() == 1 and pg.locator("#view .lt-grafica svg path.grafico-estandar").count() == 1,
          pg.get_attribute("#view .lt-grafica", "aria-label"))
    check(t + "Fuente de la curva visible", pg.locator("#view [data-accion=ver-fuente]").count() >= 1)
    check(t + "muestra la nota del lote, el galpón y la fecha de llegada", all(x in pg.inner_text("#view .lt-panel") for x in ("Nota del lote", "G1", "llegó el")))
    check(t + "FAB Anotar visible y lleva a registrar", pg.is_visible("#view .lt-fab") and "Anotar" in pg.inner_text("#view .lt-fab"))
    pg.wait_for_function("document.getAnimations().every(a => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity)")
    pos = pg.evaluate("() => ({fab: document.querySelector('#view .lt-fab').getBoundingClientRect().toJSON(), nav: document.querySelector('#nav').getBoundingClientRect().top, alto: innerHeight})")
    check(t + "el FAB queda dentro de la pantalla, encima de la barra (sin transform que lo arrastre)", pos["fab"]["bottom"] <= pos["nav"] + 0.5 and pos["fab"]["bottom"] <= pos["alto"], pos)
    check(t + "sin texto menor a 16 px", not fuentes_chicas(pg), fuentes_chicas(pg)[:5])
    chicos = pg.evaluate(CHICOS_48)
    check(t + "toques >= 48 px", not chicos, chicos[:5])
    check(t + "sin desborde horizontal", not pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"))

    # ---------- Pestañas sin historial (RF4) ----------
    largo = pg.evaluate("history.length")
    pg.click("#lt-tab-tiempo"); pg.wait_for_selector("#view .pc-plan")
    check(t + "Línea de tiempo: ruta /tiempo, foco en la pestaña, sin historial nuevo",
          pg.evaluate("location.hash") == "#/lote/LH/tiempo" and pg.evaluate("history.length") == largo
          and pg.evaluate("document.activeElement && document.activeElement.id") == "lt-tab-tiempo", pg.evaluate("[location.hash, history.length, document.activeElement && document.activeElement.id]"))
    pg.click("#lt-tab-registros"); pg.wait_for_selector("#view .lt-registros")
    check(t + "Registros: ruta /registros, sin historial nuevo, ap numérico",
          pg.evaluate("location.hash") == "#/lote/LH/registros" and pg.evaluate("history.length") == largo and pg.evaluate("typeof (history.state && history.state.ap)") == "number",
          pg.evaluate("[location.hash, history.length, JSON.stringify(history.state)]"))
    check(t + "Registros lista los registros con su tipo", "Mortalidad" in pg.inner_text("#view .lt-registros") and pg.locator("#view .lt-reg").count() == 10)
    ir(pg, "#/lote/LH/plan", "#view .pc-plan")
    pg.wait_for_function("location.hash === '#/lote/LH/tiempo'")
    check(t + "#/lote/X/plan termina en /tiempo con la pestaña elegida", pg.get_attribute("#lt-tab-tiempo", "aria-selected") == "true")

    # ---------- Atrás tras cambiar de pestaña (RF4) ----------
    pg.evaluate("location.hash = '#/lotes'"); pg.wait_for_selector("#view .lote-item")
    pg.click("#view .lote-item[data-ruta='#/lote/LH']"); pg.wait_for_selector("#view .lt-pantalla")
    ap = pg.evaluate("history.state.ap")
    pg.click("#lt-tab-tiempo"); pg.wait_for_selector("#view .pc-plan"); pg.click("#lt-tab-registros"); pg.wait_for_selector("#view .lt-registros")
    check(t + "dos pestañas conservan history.state.ap", pg.evaluate("history.state.ap") == ap, (ap, pg.evaluate("history.state")))
    pg.go_back(); pg.wait_for_function("location.hash === '#/lotes'", timeout=4000)
    check(t + "un atrás sale de la ficha a Lotes", pg.evaluate("location.hash") == "#/lotes")
    pg.click("#view .lote-item[data-ruta='#/lote/LH']"); pg.wait_for_selector("#view .lt-pantalla")
    pg.click("#view [aria-label=Volver]"); pg.wait_for_function("location.hash === '#/lotes'", timeout=4000)
    check(t + "Volver regresa a Lotes", True)
    pg.goto(url + "#/lote/LH"); pg.wait_for_selector("#view .lt-pantalla")
    pg.click("#view [aria-label=Volver]"); pg.wait_for_function("location.hash === '#/lotes'", timeout=4000)
    check(t + "Volver sin pantalla anterior reemplaza por Lotes", pg.evaluate("location.hash") == "#/lotes")

    # ---------- Cobb, criolla, sin datos ----------
    ir(pg, "#/lote/LC")
    check(t + "Cobb con peso: etiqueta «Peso medio» y cifra en gramos", "Peso medio" in pg.inner_text("#view .lt-cifra-etiqueta") and "g" in pg.inner_text("#view .lt-cifra") and pg.get_attribute("#view .lt-grafica", "aria-label").startswith("Peso semanal de Pollos"), pg.inner_text("#view .lt-cifra"))
    ir(pg, "#/lote/LT")
    check(t + "criolla 12 aves: «Huevos por día»", "Huevos por día" in pg.inner_text("#view .lt-cifra-etiqueta") and pg.get_attribute("#view .lt-grafica", "aria-label").startswith("Huevos semanal de Patio"), pg.get_attribute("#view .lt-grafica", "aria-label"))
    for lid in ("LV", "LD"):
        ir(pg, "#/lote/" + lid)
        check(t + f"{lid}: sin NaN y la cifra es «—» con texto útil", pg.evaluate(SIN_NAN) and pg.inner_text("#view .lt-cifra").strip() == "—" and "Aún no hay datos" in pg.inner_text("#view .lt-dif"), pg.inner_text("#view .lt-panel")[:200])
        check(t + f"{lid}: la gráfica no se rompe", pg.locator("#view .lt-grafica svg.grafico-svg").count() == 1)
    ir(pg, "#/lote/LV/registros", "#view .lt-registros, #view .lt-vacio")
    check(t + "sin registros: ilustración y «Aún no hay registros. Usa Anotar.»", "Aún no hay registros. Usa Anotar." in pg.inner_text("#view") and pg.locator("#view .lt-vacio svg").count() >= 1)
    ir(pg, "#/lote/no-existe", "#view .pantalla-vacia")
    check(t + "lote inexistente: «Este lote no existe» y Ver mis lotes", "Este lote no existe" in pg.inner_text("#view") and pg.locator("#view button", has_text="Ver mis lotes").count() == 1)

    # ---------- Menú: cerrar con Deshacer, doble toque ----------
    ir(pg, "#/lote/LH")
    pg.click("#view [aria-label='Más opciones']")
    check(t + "Más opciones se expande con Cerrar y Borrar lote", pg.get_attribute("#view [aria-label='Más opciones']", "aria-expanded") == "true"
          and pg.locator("#view .lt-menu >> text=Cerrar lote").count() == 1 and pg.locator("#view .lt-menu >> text=Borrar lote").count() == 1 and pg.locator("#view .lt-menu >> text=Abrir en Planificador").count() == 0)
    pg.evaluate("() => { const b = [...document.querySelectorAll('#view .lt-menu button')].find(x => x.textContent.includes('Cerrar lote')); b.click(); b.click(); }")
    pg.wait_for_selector(".avisito button")
    check(t + "Cerrar lote no pregunta y avisa con Deshacer", "Lote cerrado" in pg.inner_text(".avisito") and pg.evaluate("DB.obtener('lotes', 'LH')")["estado"] == "cerrado")
    check(t + "lote cerrado: sin FAB Anotar", pg.locator("#view .lt-fab").count() == 0)
    pg.click(".avisito button")
    esperar(pg, "DB.obtener('lotes', 'LH').then(l => l.estado === 'activo')", 3000)
    check(t + "doble toque en Cerrar + Deshacer: una sola operación, vuelve a activo", pg.evaluate("DB.obtener('lotes', 'LH')").get("fechaCierre") is None)

    # ---------- Menú con teclado (RF4): flechas, Inicio/Fin, Escape, Tab ----------
    pg.evaluate("DB.guardar('lotes', {id: 'LM', nombre: 'Con plan', estado: 'activo', genetica: 'hyline-brown', avesInicio: 50, fechaLlegada: hoyLocal(), edadLlegadaDias: 120, planV1: {}})")
    ir(pg, "#/lote/LM")
    pg.click("#view [aria-label='Más opciones']")
    nombre_foco = "() => document.activeElement && document.activeElement.textContent.trim()"
    n_items = pg.locator("#view .lt-menu [role=menuitem]").count()
    check(t + "menú: abre con el foco en el primer elemento", n_items == 3 and pg.evaluate(nombre_foco) == "Cerrar lote", pg.evaluate(nombre_foco))
    pg.keyboard.press("ArrowDown"); pg.keyboard.press("ArrowDown")
    check(t + "menú: ↓ ↓ llega al último (Borrar lote)", pg.evaluate(nombre_foco) == "Borrar lote", pg.evaluate(nombre_foco))
    pg.keyboard.press("ArrowDown")
    check(t + "menú: ↓ ↓ ↓ vuelve al primero (circular)", pg.evaluate(nombre_foco) == "Cerrar lote", pg.evaluate(nombre_foco))
    pg.keyboard.press("ArrowUp")
    check(t + "menú: ↑ desde el primero va al último", pg.evaluate(nombre_foco) == "Borrar lote", pg.evaluate(nombre_foco))
    pg.keyboard.press("Home")
    check(t + "menú: Inicio va al primero", pg.evaluate(nombre_foco) == "Cerrar lote", pg.evaluate(nombre_foco))
    pg.keyboard.press("End")
    check(t + "menú: Fin va a «Borrar lote»", pg.evaluate(nombre_foco) == "Borrar lote", pg.evaluate(nombre_foco))
    pg.keyboard.press("Escape")
    check(t + "menú: Escape lo cierra y el foco vuelve a «Más opciones»", pg.locator("#view .lt-menu").count() == 0
          and pg.evaluate("document.activeElement && document.activeElement.getAttribute('aria-label')") == "Más opciones")
    pg.click("#view [aria-label='Más opciones']"); pg.keyboard.press("Tab")
    check(t + "menú: Tab lo cierra y el foco no queda atrapado ni se pierde", pg.locator("#view .lt-menu").count() == 0
          and pg.evaluate("document.activeElement && document.activeElement !== document.body && !document.activeElement.closest('.lt-menu')"))

    # ---------- Lote cerrado (RF2) ----------
    ir(pg, "#/lote/LX")
    check(t + "cerrado: sin Anotar", pg.locator("#view .lt-fab").count() == 0)
    check(t + "cerrado: etiqueta «Postura de la última semana»", "Postura de la última semana" in pg.inner_text("#view .lt-cifra-etiqueta"), pg.inner_text("#view .lt-cifra-etiqueta"))
    check(t + "cerrado: la cifra no dice «esta semana»", "esta semana" not in pg.inner_text("#view .lt-cifra-bloque") and "la última semana" in pg.inner_text("#view .lt-cifra-bloque"), pg.inner_text("#view .lt-cifra-bloque"))
    check(t + "cerrado: el Resumen no repite «Semana N del ciclo» en la línea de datos", "Semana" not in pg.inner_text("#view .lt-info"), pg.inner_text("#view .lt-info"))
    pg.click("#view [aria-label='Más opciones']")
    check(t + "cerrado: menú con «Reabrir lote» y sin Cerrar", pg.locator("#view .lt-menu >> text=Reabrir lote").count() == 1 and pg.locator("#view .lt-menu >> text=Cerrar lote").count() == 0)
    pg.keyboard.press("Escape")
    pg.click("#lt-tab-tiempo"); pg.wait_for_selector("#view .pc-plan")
    check(t + "cerrado: la línea de tiempo es de solo lectura", "solo lectura" in pg.inner_text("#view .lt-tiempo") and pg.locator("#view [data-accion=pc-agregar]").count() == 0)
    pg.click("#lt-tab-registros"); pg.wait_for_selector("#view .lt-registros")
    check(t + "cerrado: Borrar siempre visible, salvo en las labores del plan",
          pg.locator("#view .lt-reg", has_text="Mortalidad").locator("[data-accion=lt-borrar]").count() == 1
          and pg.locator("#view .lt-reg", has_text="Tarea").locator("[data-accion=lt-borrar]").count() == 0)
    pg.click("#view [aria-label='Más opciones']"); pg.click("#view .lt-menu >> text=Reabrir lote")
    esperar(pg, "DB.obtener('lotes', 'LX').then(l => l.estado === 'activo')", 3000)
    pg.wait_for_selector(".avisito button")
    check(t + "Reabrir avisa con Deshacer", "Lote reabierto" in pg.inner_text(".avisito"))

    # ---------- Borrar lote con confirmación ----------
    ir(pg, "#/lote/LV")
    pg.click("#view [aria-label='Más opciones']"); pg.click("#view .lt-menu >> text=Borrar lote")
    pg.wait_for_selector("#capas .hoja")
    check(t + "Borrar lote pide confirmación con el conteo", "No se puede deshacer" in pg.inner_text("#capas .hoja") and "registros" in pg.inner_text("#capas .hoja")
          and pg.evaluate("DB.obtener('lotes', 'LV')") is not None)
    pg.click("#capas .hoja >> text=Cancelar") if pg.locator("#capas .hoja >> text=Cancelar").count() else pg.click("#capas .hoja [data-accion=cerrar-hoja] >> nth=-1")
    pg.wait_for_selector("#capas .hoja", state="detached", timeout=3000)
    check(t + "Cancelar no borra y el foco vuelve a Más opciones", pg.evaluate("DB.obtener('lotes', 'LV')") is not None
          and pg.evaluate("document.activeElement && document.activeElement.getAttribute('aria-label')") == "Más opciones")
    pg.click("#view [aria-label='Más opciones']"); pg.click("#view .lt-menu >> text=Borrar lote"); pg.wait_for_selector("#capas .hoja")
    pg.click("#capas .hoja >> text=Sí, borrar lote")
    pg.wait_for_function("location.hash === '#/lotes'", timeout=4000)
    pg.wait_for_selector(".avisito")
    check(t + "Sí, borrar lote borra, vuelve a Lotes y avisa", pg.evaluate("DB.obtener('lotes', 'LV')") is None and "Lote borrado" in pg.inner_text(".avisito"))
    pg.go_back(); pg.wait_for_timeout(300)
    check(t + "Atrás tras borrar no vuelve al lote borrado", "#/lote/LV" not in pg.evaluate("location.hash"), pg.evaluate("location.hash"))

    # ---------- Corregir → Borrar → Deshacer (alimento + inventario) y doble toque (RF5) ----------
    ir(pg, "#/lote/LA/registros", "#view .lt-registros")
    check(t + "Borrar no se ve hasta tocar Corregir", pg.locator("#view [data-accion=lt-borrar]").count() == 0 and pg.get_attribute("#view [data-accion=lt-corregir]", "aria-pressed") == "false")
    pg.click("#view [data-accion=lt-corregir]"); pg.wait_for_selector("#view [data-accion=lt-borrar]")
    check(t + "Corregir pasa a «Listo» y muestra Borrar", pg.get_attribute("#view [data-accion=lt-corregir]", "aria-pressed") == "true" and "Listo" in pg.inner_text("#view [data-accion=lt-corregir]")
          and pg.locator("#view [data-accion=lt-borrar]").count() == 1)
    pg.evaluate("() => { const b = document.querySelector('#view [data-accion=lt-borrar]'); b.click(); b.click(); }")
    pg.wait_for_selector(".avisito button")
    esperar(pg, "DB.listar('registros', {loteId: 'LA'}).then(r => r.length === 0)", 3000)
    inv = pg.evaluate("DB.listar('inventario').then(i => i[0].cantidad)")
    check(t + "Borrar alimento devuelve lo descontado (una sola vez, aun con doble toque)", inv == 100 and "Registro borrado" in pg.inner_text(".avisito"), inv)
    pg.click(".avisito button")
    esperar(pg, "DB.listar('registros', {loteId: 'LA'}).then(r => r.length === 1)", 3000)
    check(t + "Deshacer repone el registro y el inventario", pg.evaluate("DB.listar('inventario').then(i => i[0].cantidad)") == 80)
    pg.wait_for_selector("#view .lt-reg")

    # ---------- Ver más ----------
    ir(pg, "#/lote/LP/registros", "#view .lt-registros")
    check(t + "con 25 registros salen 10 y «Ver más (15)»", pg.locator("#view .lt-reg").count() == 10 and pg.locator("#view [data-accion=lt-mas]").inner_text().strip() == "Ver más (15)")
    pg.click("#view [data-accion=lt-mas]"); esperar(pg, "document.querySelectorAll('#view .lt-reg').length === 20", 3000)
    check(t + "Ver más muestra 20", pg.locator("#view .lt-reg").count() == 20)
    pg.click("#view [data-accion=lt-mas]"); esperar(pg, "document.querySelectorAll('#view .lt-reg').length === 25", 3000)
    check(t + "y luego 25 sin botón", pg.locator("#view .lt-reg").count() == 25 and pg.locator("#view [data-accion=lt-mas]").count() == 0)

    # ---------- FAB y avisito de dos líneas ----------
    ir(pg, "#/lote/LH")
    pg.evaluate("() => AppolloUI.avisar('Registro borrado con un texto largo para que ocupe dos líneas en una pantalla angosta', () => {})")
    pg.wait_for_selector(".avisito"); pg.wait_for_timeout(500)
    sep = pg.evaluate("() => ({fab: document.querySelector('#view .lt-fab').getBoundingClientRect(), av: document.querySelector('.avisito').getBoundingClientRect()})")
    check(t + "el FAB y el avisito no se tocan", sep["fab"]["bottom"] <= sep["av"]["top"] - 8, sep)
    ctx.close()


def main():
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        for ancho, alto in ((360, 760), (320, 700)):
            prueba(br, url, ancho, alto)
        br.close()
    check("sin errores de consola ni de página", not errores, errores[:3])
    print("OK" if not fallos else f"{fallos} fallos")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
