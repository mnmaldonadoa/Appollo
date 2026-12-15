"""Prueba e2e de la pestaña «Línea de tiempo» y la hoja «Agregar tarea» (dist/, 360x740, claro y oscuro,
zona America/Guayaquil, fecha fija 2026-11-10). Uso: python3 build.py && python3 tests/e2e/plan.py [carpeta_capturas]"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
import util as U

fallos = 0
errores = []
dialogos = []
CAPTURAS = Path(sys.argv[1]) if len(sys.argv) > 1 else None
HOY = "2026-11-10"
XSS = "<img src=x onerror=alert(1)>"
FOCO_OK = "document.activeElement && document.activeElement !== document.body && document.contains(document.activeElement)"


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}")); fallos += 0 if cond else 1


def main():
    with U.servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = U.nuevo_contexto(br, viewport={"width": 360, "height": 740})
        ctx.clock.set_fixed_time(HOY + "T10:00:00")  # fecha fija; los temporizadores siguen en tiempo real
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errores.append("pageerror: " + str(e)))
        pg.on("console", lambda m: m.type == "error" and errores.append("console: " + m.text))
        pg.on("dialog", lambda d: (dialogos.append(d.message), d.dismiss()))
        pg.goto(url); pg.wait_for_selector("#view .pantalla, #view .vista-error", timeout=5000)

        def esperar(expr, ms=3000): U.esperar(pg, expr, ms)
        def ok_espera(expr, ms=3000): return U.cumple(lambda: esperar(expr, ms))
        def fila(tid): return pg.evaluate("id => DB.obtener('planTareas', id)", tid)
        def en_linea(tid): return f"!!document.querySelector('#view .pc-plan [data-item=\"{tid}\"]')"
        def en_hechas(tid): return f"!!document.querySelector('#view .lt-hechas [data-item=\"{tid}\"]')"
        def en_quitadas(tid): return f"!!document.querySelector('#view .pc-quitadas [data-item=\"{tid}\"]')"
        def ver_hechas():
            # las hechas van plegadas: «Ver N tareas hechas» las abre arriba de la línea
            if pg.get_attribute("#view .lt-ver-hechas", "aria-expanded") != "true": pg.click("#view .lt-ver-hechas")
            pg.wait_for_selector("#view .lt-hechas")
        def cuando(tid): return pg.inner_text(f"#view [data-item='{tid}'] .lt-cuando")
        def quieto():
            # la barra de tiempo del toast (5 s) no cuenta: solo se espera a la hoja y a la vista
            esperar("document.getAnimations().every(a => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity || (a.effect.target && a.effect.target.closest && a.effect.target.closest('#toast')))", 4000)
        def hoja(): pg.wait_for_selector(".hoja-capa:not(.cerrando) .hoja"); quieto()
        def sin_hoja(): pg.wait_for_selector(".hoja-capa", state="detached")
        def toast(txt): esperar(f"!!document.querySelector('.avisito') && document.querySelector('.avisito').textContent.includes({txt!r})")  # el aviso con Deshacer
        def deshacer(): pg.click(".avisito .avisito-btn"); pg.wait_for_selector(".avisito", state="detached")
        def menu(tid): pg.click(f"#view [data-accion=pc-menu][data-id='{tid}']"); pg.wait_for_selector(f"#pc-menu-{tid}:not([hidden])")

        def medir(donde):
            pg.evaluate("AppolloUI.cerrarAvisito()")  # el aviso con Deshacer (48 px) tiene su propia prueba
            # En la ficha del lote la cabecera y las pestañas miden 48 px (G4); todo lo demás sigue en 56.
            ficha = pg.evaluate("!!document.querySelector('#view .lt-pantalla')")
            chicos = [c for c in pg.evaluate(U.CHICOS) if not (ficha and c["h"] >= 48 and c["t"] in ("Volver", "Más opciones", "Opciones", "Resumen", "Línea de tiempo", "Registros"))]
            check(f"[{donde}] objetivos táctiles >= 56 px", not chicos, chicos[:6])
            check(f"[{donde}] sin desborde horizontal", not pg.evaluate(U.DESBORDE))
            check(f"[{donde}] sin NaN/Infinity/undefined", pg.evaluate(U.SIN_NAN))

        def captura(nombre):
            if CAPTURAS:
                CAPTURAS.mkdir(parents=True, exist_ok=True); quieto(); pg.screenshot(path=str(CAPTURAS / nombre))

        # ---------- siembra: lote ISA Brown de 30 días con el plan sugerido menos 'agua-analisis' ----------
        pg.evaluate("DB.guardar('granja', {id:'granja', nombre:'La Esperanza', tipo:'postura', altitud:2800, tema:'auto'})")
        lid = pg.evaluate("""(() => { const g = GENETICAS.find(x => x.id === 'isa-brown');
          const plan = NuevoLote.planSugerido(g, 30).filter(id => id !== 'agua-analisis');
          return NuevoLote.crear({genetica:'isa-brown', avesInicio:100, altitud:2800, galpon:'G1', edadDias:30, plan}).then(l => l.id); })()""")
        lote = pg.evaluate("id => DB.obtener('lotes', id)", lid)
        atr = pg.evaluate("l => Plan.agregarPropia(l, {titulo:'Revisar cortinas', categoria:'ambiente', fecha:'2026-11-08'}).then(r => r.tarea.id)", lote)
        sem = pg.evaluate("l => Plan.agregarPropia(l, {titulo:'Pesar muestra', categoria:'seleccion', fecha:'2026-11-13'}).then(r => r.tarea.id)", lote)
        # Fila química con retiro en huevo (copia del químico en la fila, como hace Plan con el catálogo)
        qui = pg.evaluate("""l => DB.guardar('planTareas', {loteId: l.id, origen:'catalogo', catalogoId:'prueba-quimica', categoria:'quimico',
          titulo:'Desparasitar (prueba)', detalle:'', desdeDia:0, fechaBase:'2026-11-10', estado:'activa', hechas:[], creado:new Date().toISOString(),
          quimico:{tipo:'Antiparasitario interno', ingredienteActivo:'Flubendazol', retiroHuevoDias:7, retiroCarneDias:14, advertencia: CATALOGO_AVISO_QUIMICO}}).then(f => f.id)""", lote)

        pg.evaluate("l => Plan.agregarPropia(l, {titulo:'Revisar el agua (rutina)', categoria:'agua', fecha:'2026-11-10', cadaDias:1})", lote)
        # Dos tareas ya hechas: «Ver 2 tareas hechas» debe salir plegado
        for i, tt in enumerate(("Lavar bebederos (prueba)", "Cambiar cama (prueba)")):
            pg.evaluate("""([l, t, i]) => DB.guardar('planTareas', {loteId: l.id, origen:'propia', categoria:'limpieza', titulo:t, detalle:'', desdeDia:0,
              fechaBase:'2026-11-0' + (i + 2), estado:'activa', hechas:[{fecha:'2026-11-0' + (i + 2)}], creado:new Date().toISOString()})""", [lote, tt, i])

        # ---------- lote nuevo que llega con 30 días y el plan sugerido completo: sin atrasadas falsas ----------
        l30 = pg.evaluate("""(() => { const g = GENETICAS.find(x => x.id === 'isa-brown');
          return NuevoLote.crear({genetica:'isa-brown', avesInicio:50, altitud:2800, galpon:'G30', edadDias:30, plan: NuevoLote.planSugerido(g, 30)}).then(l => l.id); })()""")
        n30 = len(pg.evaluate("id => DB.listar('planTareas', {loteId: id})", l30))
        pg.evaluate(f"location.hash = '#/lote/{l30}/plan'"); pg.wait_for_selector("#view .pc-plan")
        atrasadas = lambda: pg.evaluate("[...document.querySelectorAll('#view .pc-plan > .pc-item')].filter(e => e.querySelector('.lt-cuando .chip-rojo')).length")
        check("llega con 30 días y el plan sugerido completo (30 labores): 0 Atrasadas",
              n30 == 30 and atrasadas() == 0, (n30, atrasadas()))
        al30 = pg.evaluate("""id => (async () => { const d = {}; for (const s of DB.STORES) d[s] = await DB.listar(s); d.granja = App.estado.granja;
          return generarAlertas(d, new Date()).filter(a => a.loteId === id && a.tipo === 'plan').map(a => a.id.startsWith('plan-atrasadas-') ? 'atrasadas' : a.gravedad); })()""", l30)
        check("y 0 alertas de labores atrasadas en Alertas", al30.count("atrasadas") == 0 and al30.count("rojo") == 0, al30)
        print(f"     (alertas de labores del lote a 30 días: {len(al30)} — de hoy/próximos 7 días: {al30})")
        pg.evaluate("id => DB.obtener('lotes', id).then(l => DB.guardar('lotes', Object.assign({}, l, {estado:'cerrado', fechaCierre:'2026-11-10'})))", l30)

        # ---------- pestañas ----------
        pg.evaluate(f"location.hash = '#/lote/{lid}'"); pg.wait_for_selector("#view .lt-pantalla")
        check("la ficha tiene las pestañas Resumen | Línea de tiempo | Registros, con Resumen elegida",
              pg.locator("#view [role=tab]").count() == 3 and pg.get_attribute("#lt-tab-resumen", "aria-selected") == "true"
              and pg.locator("#view .lt-cifra").count() == 1)
        pg.click("#lt-tab-tiempo"); pg.wait_for_selector("#view .pc-plan")
        check("Plan del ciclo: la ruta pasa a /tiempo sin sumar historial", pg.evaluate("location.hash") == f"#/lote/{lid}/tiempo")
        check("Plan del ciclo: el foco sigue en la pestaña", pg.evaluate("document.activeElement && document.activeElement.id") == "lt-tab-tiempo")
        orden = pg.evaluate("[...document.querySelectorAll('#view .pc-plan > li')].map(e => e.classList.contains('lt-hoy') ? 'HOY' : (e.dataset.item || ''))")
        check("«Hoy» aparece una vez, con aria-current=date", pg.locator("#view .lt-hoy").count() == 1 and pg.get_attribute("#view .lt-hoy", "aria-current") == "date" and orden.count("HOY") == 1, orden[:8])
        check("la propia atrasada va antes de «Hoy» con su chip «Atrasada»; la de 13/11 y las de hoy, después",
              atr in orden and sem in orden and qui in orden and orden.index(atr) < orden.index("HOY") < orden.index(sem) and orden.index("HOY") < orden.index(qui)
              and cuando(atr).strip() == "Atrasada" and pg.locator(f"#view [data-item='{atr}'] .lt-cuando .chip-rojo").count() == 1, (orden[:10], cuando(atr)))
        check("la de 13/11 dice su semana del ciclo", cuando(sem).strip() == "sem. 5", cuando(sem))
        check("las hechas van plegadas: «Ver N tareas hechas» (aria-expanded=false) y sin lista a la vista",
              pg.get_attribute("#view .lt-ver-hechas", "aria-expanded") == "false" and pg.locator("#view .lt-hechas").count() == 0
              and "Ver 2 tareas hechas" in pg.inner_text("#view .lt-ver-hechas"), pg.inner_text("#view .lt-ver-hechas"))
        check("hay rutina diaria plegada en «Hoy»", pg.locator("#view .lt-hoy > .lt-cuerpo > details[data-det=rutina]").count() == 1 and "Rutina de cada día" in pg.inner_text("#view .lt-hoy"))
        check("el calendario de vacunas cita su fuente al pie", pg.locator("#view .fuente-btn").count() >= 1)
        vac = pg.evaluate("id => DB.listar('vacunasPlan', {loteId: id}).then(v => v.filter(x => !x.fechaAplicada).length)", lid)
        check("las vacunas pendientes aparecen con Marcar aplicada", vac > 0 and pg.locator("#view .pc-vacuna [data-accion=dl-aplicar]").count() == vac,
              (vac, pg.locator("#view .pc-vacuna [data-accion=dl-aplicar]").count()))
        check("«Agregar tarea» (FAB) está visible, sin «Anotar» encima", pg.is_visible("#view .lt-fab[data-accion=pc-agregar]") and "Agregar tarea" in pg.inner_text("#view .lt-fab")
              and pg.locator("#view [data-accion=registrar-lote]").count() == 0 and "Agregar labor" not in pg.inner_text("#view"))
        chicos16 = pg.evaluate("""() => [...document.querySelectorAll('#view *')].filter(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(s.fontSize) < 16; }).map(e => e.textContent.trim().slice(0, 20))""")
        check("ningún texto de la línea mide menos de 16 px", not chicos16, chicos16[:5])
        # filas compactas a 360 px: Hecho y Opciones en una línea; solo atrasadas y de hoy llevan Hecho relleno
        filas_hecho = pg.evaluate("""() => [...document.querySelectorAll('#view .pc-plan [data-item]')].map(li => {
          const h = li.querySelector('[data-accion=pc-hecho]'), o = li.querySelector('[data-accion=pc-menu]');
          if (!h || !o) return null;
          const a = h.getBoundingClientRect(), b = o.getBoundingClientRect();
          return {est: [...li.classList].find(c => /^pc-(atrasada|hoy|proxima|hecha)$/.test(c)), dt: Math.abs(a.top - b.top), ow: Math.round(b.width), oh: Math.round(b.height),
                  relleno: h.classList.contains('btn-primario'), etiqueta: o.getAttribute('aria-label'), txt: o.textContent.trim(), wsem: Math.round(li.querySelector('.lt-cuando').getBoundingClientRect().width)}; }).filter(Boolean)""")
        check("hay filas pendientes con Hecho y Opciones", len(filas_hecho) >= 3 and any(f["est"] == "pc-atrasada" for f in filas_hecho) and any(f["est"] == "pc-proxima" for f in filas_hecho), filas_hecho[:4])
        check("360 px: Hecho y Opciones comparten línea (mismo top ±4 px)", all(f["dt"] <= 4 for f in filas_hecho), [f["dt"] for f in filas_hecho])
        check("«Opciones» es solo ícono (aria-label=Opciones, sin texto visible) de 48x48 como mínimo", all(f["etiqueta"] == "Opciones" and f["txt"] == "" and f["ow"] >= 48 and f["oh"] >= 48 for f in filas_hecho), filas_hecho[:3])
        check("Hecho relleno solo en atrasadas y de hoy", all(f["relleno"] == (f["est"] in ("pc-atrasada", "pc-hoy")) for f in filas_hecho), [(f["est"], f["relleno"]) for f in filas_hecho])
        check("columna de semana angosta (<= 64 px)", all(f["wsem"] <= 64 for f in filas_hecho), [f["wsem"] for f in filas_hecho])
        medir("plan claro")
        captura("plan-claro.png")

        # ---------- Hecho (doble toque no duplica) + historial + Deshacer ----------
        pg.click(f"#view [data-accion=pc-hecho][data-id='{atr}']"); hoja()
        check("la hoja Hecho trae la fecha de hoy", pg.input_value("#pc-fecha") == HOY)
        pg.fill("#pc-nota", "todo bien")
        medir("hoja hecho")
        pg.evaluate("(() => { const b = document.querySelector('.hoja [data-accion=pc-hecho-guardar]'); b.click(); b.click(); })()")
        sin_hoja(); toast("Labor hecha")
        esperar("document.querySelector('#view .lt-ver-hechas')")
        check("Hecho: sale de la línea y no se ve hasta tocar «Ver N tareas hechas»", not pg.evaluate(en_linea(atr)) and pg.locator("#view .lt-hechas").count() == 0)
        check("Hecho: «Ver N tareas hechas» sube a 3", "Ver 3 tareas hechas" in pg.inner_text("#view .lt-ver-hechas"), pg.inner_text("#view .lt-ver-hechas"))
        f = fila(atr)
        check("Hecho: la tarea pasa a Hechas con una sola hecha (doble toque no duplica)", len(f["hechas"]) == 1 and f["hechas"][0] == {"fecha": HOY, "nota": "todo bien"}, f["hechas"])
        regs = pg.evaluate("id => DB.listar('registros', {loteId: id, tipo: 'plan'})", lid)
        check("Hecho: un solo registro 'plan'", len(regs) == 1 and regs[0]["datos"]["tareaId"] == atr, regs)
        check("Hecho: el foco no cae en body", pg.evaluate(FOCO_OK), pg.evaluate("document.activeElement && document.activeElement.outerHTML.slice(0, 80)"))
        check("Hecho: el aviso con Deshacer sale en .avisito, no en #toast", pg.is_visible(".avisito .avisito-btn") and not pg.is_visible("#toast"))
        deshacer()
        esperar(en_linea(atr))
        check("Deshacer la devuelve a la línea (Atrasada) y borra el registro", fila(atr)["hechas"] == []
              and len(pg.evaluate("id => DB.listar('registros', {loteId: id, tipo: 'plan'})", lid)) == 0)
        check("Deshacer: el foco vuelve al botón Hecho de la tarea", ok_espera(f"document.activeElement && document.activeElement.dataset.accion === 'pc-hecho' && document.activeElement.dataset.id === '{atr}'"),
              pg.evaluate("document.activeElement && document.activeElement.outerHTML.slice(0, 80)"))
        pg.click(f"#view [data-accion=pc-hecho][data-id='{atr}']"); hoja(); pg.click(".hoja [data-accion=pc-hecho-guardar]"); sin_hoja(); toast("Labor hecha")
        ver_hechas(); esperar(en_hechas(atr))
        check("Ver hechas abre la lista arriba de la línea, con la tarea hecha", pg.get_attribute("#view .lt-ver-hechas", "aria-expanded") == "true"
              and pg.evaluate("document.querySelector('#view .lt-hechas').compareDocumentPosition(document.querySelector('#view .pc-plan')) & Node.DOCUMENT_POSITION_FOLLOWING") > 0)
        check("única ya hecha: sin Hecho ni Mover fecha", pg.locator(f"#view [data-accion=pc-hecho][data-id='{atr}']").count() == 0
              and pg.locator(f"#view [data-accion=pc-mover][data-id='{atr}']").count() == 0)
        pg.click("#lt-tab-registros"); pg.wait_for_selector("#view .lt-registros")
        check("la labor hecha aparece en el historial", "Labor: Revisar cortinas" in pg.inner_text("#view .lt-registros"))
        pg.click("#lt-tab-tiempo"); pg.wait_for_selector("#view .pc-plan")

        # ---------- Quitar + Deshacer, Quitar + Reactivar ----------
        menu(sem)
        check("el menú ofrece Mover fecha, Editar y Quitar", all(pg.is_visible(f"#view [data-accion={a}][data-id='{sem}']") for a in ("pc-mover", "pc-editar", "pc-quitar")))
        pg.click(f"#view [data-accion=pc-quitar][data-id='{sem}']"); toast("Labor quitada")
        esperar(en_quitadas(sem))
        check("Quitar: pasa a Quitadas (plegada) y queda guardada como quitada", fila(sem)["estado"] == "quitada"
              and pg.evaluate("!document.querySelector('#view .pc-quitadas').open"))
        check("Quitar: el foco no cae en body", pg.evaluate(FOCO_OK))
        deshacer(); esperar(en_linea(sem))
        check("Deshacer quitar la devuelve a la línea", fila(sem)["estado"] == "activa")
        menu(sem); pg.click(f"#view [data-accion=pc-quitar][data-id='{sem}']"); toast("Labor quitada"); esperar(en_quitadas(sem))
        pg.click("#view .pc-quitadas > summary")
        pg.click(f"#view [data-accion=pc-reactivar][data-id='{sem}']"); toast("Labor reactivada")
        esperar(en_linea(sem))
        check("Reactivar desde Quitadas la devuelve a la línea", fila(sem)["estado"] == "activa")
        check("Reactivar: el foco va a la tarjeta de la tarea", ok_espera(f"document.activeElement && document.activeElement.dataset.item === '{sem}'"),
              pg.evaluate("document.activeElement && document.activeElement.outerHTML.slice(0, 80)"))

        # ---------- Mover fecha + Deshacer; Editar ----------
        menu(sem); pg.click(f"#view [data-accion=pc-mover][data-id='{sem}']"); hoja()
        check("Mover: la hoja trae la fecha actual", pg.input_value("#pc-mover-fecha") == "2026-11-13")
        pg.fill("#pc-mover-fecha", "2026-11-25"); pg.click(".hoja [data-accion=pc-mover-guardar]"); sin_hoja(); toast("Fecha cambiada")
        esperar(f"document.querySelector('#view [data-item=\"{sem}\"] .lt-cuando').textContent.includes('sem. 7')")
        check("Mover: la tarea pasa a la semana de la nueva fecha (sem. 7)", "25/11" in pg.inner_text(f"#view [data-item='{sem}']") and cuando(sem).strip() == "sem. 7", cuando(sem))
        check("Mover: el aviso ofrece Deshacer", pg.is_visible(".avisito .avisito-btn"))
        deshacer(); esperar(f"document.querySelector('#view [data-item=\"{sem}\"] .lt-cuando').textContent.includes('sem. 5')")
        check("Deshacer mover vuelve a 13/11", "13/11" in pg.inner_text(f"#view [data-item='{sem}']"))
        menu(sem); pg.click(f"#view [data-accion=pc-editar][data-id='{sem}']"); hoja()
        pg.fill("#pc-edit-titulo", "Pesar 50 aves"); pg.click(".hoja [data-accion=pc-editar-guardar]"); sin_hoja(); toast("Labor editada")
        check("Editar cambia el título", fila(sem)["titulo"] == "Pesar 50 aves" and "Pesar 50 aves" in pg.inner_text(f"#view [data-item='{sem}']"))

        # ---------- Agregar labor: del catálogo (buscar) ----------
        pg.click("#view [data-accion=pc-agregar]"); hoja()
        pg.wait_for_selector(".hoja .pc-cat")
        check("la hoja tiene las pestañas Del catálogo y Propia", pg.locator(".hoja [data-accion=pc-hoja-pestana]").count() == 2)
        pg.click(".hoja .pc-cat summary"); medir("hoja catálogo")
        captura("agregar-claro.png")
        pg.fill("#pc-buscar", "ANALIZALA")  # el detalle dice «analízala»
        check("buscar sin tildes encuentra la tarea que no estaba en el plan",
              ok_espera("!!document.querySelector('.hoja [data-cat-item=\"agua-analisis\"] [data-accion=pc-agregar-cat]')"))
        n0 = len(pg.evaluate("id => DB.listar('planTareas', {loteId: id})", lid))
        pg.click(".hoja [data-cat-item='agua-analisis'] [data-accion=pc-agregar-cat]"); toast("Labor agregada")
        esperar("!!document.querySelector('.hoja [data-cat-item=\"agua-analisis\"] .chip')")
        filas = pg.evaluate("id => DB.listar('planTareas', {loteId: id})", lid)
        check("del catálogo agrega una fila nueva y la marca En el plan", len(filas) == n0 + 1 and any(x.get("catalogoId") == "agua-analisis" for x in filas))
        check("la hoja sigue abierta y el foco queda en la tarjeta", pg.is_visible(".hoja") and pg.evaluate(FOCO_OK))
        check("Agregar desde la hoja: el avisito está encima de la hoja (no tapado) y #toast no se usa",
              pg.evaluate("(() => { const a = document.querySelector('.avisito'), r = a.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && !!e.closest('.avisito'); })()")
              and not pg.is_visible("#toast"))
        rid = next(x["id"] for x in filas if x.get("catalogoId") == "agua-analisis")
        pg.evaluate("id => Plan.quitar(id)", rid); pg.fill("#pc-buscar", "analizala")
        esperar("!!document.querySelector('.hoja [data-cat-item=\"agua-analisis\"] [data-accion=pc-reactivar]')")
        pg.click(".hoja [data-cat-item='agua-analisis'] [data-accion=pc-reactivar]"); toast("Labor reactivada")
        check("Reactivar desde el catálogo: avisito con Deshacer (no #toast), visible encima de la hoja, y la fila activa",
              pg.is_visible(".avisito .avisito-btn") and not pg.is_visible("#toast") and fila(rid)["estado"] == "activa"
              and pg.evaluate("(() => { const a = document.querySelector('.avisito'), r = a.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && !!e.closest('.avisito'); })()"))
        check("las pestañas de la hoja usan aria-selected (sin aria-pressed)", pg.locator(".hoja [data-accion=pc-hoja-pestana][aria-pressed]").count() == 0
              and pg.get_attribute(".hoja #pc-tab-catalogo", "aria-selected") == "true")

        # ---------- Propia: título con HTML y título vacío ----------
        pg.click(".hoja [data-accion=pc-hoja-pestana][data-id=propia]")
        check("pestaña Propia visible", pg.is_visible("#pc-titulo") and not pg.is_visible("#pc-buscar"))
        medir("hoja propia")
        pg.click(".hoja [data-accion=pc-propia-guardar]")
        esperar("!document.querySelector('.hoja .pc-panel:not([hidden]) .reg-error').hidden")
        check("título vacío: mensaje claro y la hoja sigue abierta", "Escribe un título" in pg.inner_text(".hoja .pc-panel:not([hidden]) .reg-error") and pg.is_visible(".hoja"))
        pg.fill("#pc-titulo", XSS); pg.select_option("#pc-categoria", "limpieza")
        pg.click(".hoja [data-accion=pc-propia-guardar]"); sin_hoja(); toast("Labor agregada")
        pid = pg.evaluate(f"id => DB.listar('planTareas', {{loteId: id}}).then(f => (f.find(x => x.titulo === {XSS!r}) || {{}}).id)", lid)
        esperar(f"!!document.querySelector('#view [data-item=\"{pid}\"]')")
        check("título con HTML se muestra como texto", XSS in pg.inner_text(f"#view [data-item='{pid}'] b"))
        check("y no crea elementos ni ejecuta código", pg.locator("#view img").count() == 0 and not dialogos, dialogos)
        check("Agregar: el foco vuelve a «Agregar tarea»", ok_espera("document.activeElement && document.activeElement.dataset.accion === 'pc-agregar'"),
              pg.evaluate("document.activeElement && document.activeElement.outerHTML.slice(0, 80)"))

        # ---------- química: producto, retiro y alerta; quitar no apaga el aviso ----------
        # (las aves llegaron el 01/11 para poder registrar un día de tratamiento anterior a hoy; las filas guardan su fechaBase)
        pg.evaluate("id => DB.obtener('lotes', id).then(l => DB.guardar('lotes', Object.assign({}, l, {fechaLlegada:'2026-11-01'})))", lid)
        pg.click(f"#view [data-accion=pc-hecho][data-id='{qui}']"); hoja()
        check("la hoja de una química pide el producto y muestra la advertencia", pg.is_visible("#pc-producto")
              and "Confirma producto, dosis y retiro con la etiqueta y tu veterinario." in pg.inner_text(".hoja"))
        check("química: la fecha es el «Último día de tratamiento (última dosis)» y explica el retiro",
              pg.inner_text(".hoja label[for=pc-fecha]").strip() == "Último día de tratamiento (última dosis)"
              and "El retiro se cuenta desde el último día que las aves recibieron el producto" in pg.inner_text(".hoja"))
        check("química: campos opcionales de días de retiro según la etiqueta (huevo y carne)",
              pg.is_visible("#pc-etq-huevo") and pg.is_visible("#pc-etq-carne") and "Días de retiro según la etiqueta (opcional)" in pg.inner_text(".hoja"))
        medir("hoja hecho química"); captura("hoja-hecho-quimico-claro.png")
        pg.locator("#pc-nota").scroll_into_view_if_needed(); captura("hoja-hecho-quimico-etiqueta-claro.png")
        pg.emulate_media(color_scheme="dark"); pg.wait_for_timeout(100); medir("hoja hecho química oscuro"); captura("hoja-hecho-quimico-etiqueta-oscuro.png")
        pg.locator(".hoja #pc-fecha").scroll_into_view_if_needed(); captura("hoja-hecho-quimico-oscuro.png")
        pg.emulate_media(color_scheme="light")
        # primer día registrado por error (06/11): retiro hasta el 13/11
        pg.fill("#pc-fecha", "2026-11-06"); pg.fill("#pc-producto", "Flubenol"); pg.click(".hoja [data-accion=pc-hecho-guardar]"); sin_hoja(); toast("Labor hecha")
        ver_hechas(); esperar(en_hechas(qui))
        check("retiro contado desde la fecha registrada (06/11 + 7 = 13/11) y el aviso dice desde cuándo",
              "No vender huevos hasta el 13/11" in pg.inner_text("#view .pc-retiro") and "contado desde el último día de tratamiento registrado" in pg.inner_text("#view .pc-retiro"))
        check("química ya hecha: sigue el botón Hecho (último día real) y no hay Mover fecha",
              pg.locator(f"#view [data-accion=pc-hecho][data-id='{qui}']").count() == 1 and pg.locator(f"#view [data-accion=pc-mover][data-id='{qui}']").count() == 0)
        # otra Hecho con el último día real (hoy) y días de la etiqueta en carne
        pg.click(f"#view [data-accion=pc-hecho][data-id='{qui}']"); hoja()
        pg.fill("#pc-etq-carne", "20"); pg.fill("#pc-producto", "Flubenol")
        pg.click(".hoja [data-accion=pc-hecho-guardar]"); sin_hoja(); toast("Labor hecha")
        esperar(f"(async () => (await DB.obtener('planTareas', '{qui}')).hechas.length === 2)()")
        fq = fila(qui)
        check("la segunda hecha guarda el último día y los días de la etiqueta", fq["hechas"][1] == {"fecha": HOY, "etiquetaCarneDias": 20, "producto": "Flubenol"}, fq["hechas"])
        check("el retiro pasa a contarse desde el último día (huevo 17/11; carne con la etiqueta: 30/11)",
              "No vender huevos hasta el 17/11" in pg.inner_text("#view .pc-retiro") and "No vender carne hasta el 30/11" in pg.inner_text("#view .pc-retiro"), pg.inner_text("#view .pc-retiro"))
        pg.click(f"#view [data-item='{qui}'] .pc-info > summary")  # producto y retiro van plegados
        t = pg.inner_text(f"#view [data-item='{qui}']")
        check("la química hecha muestra tipo, ingrediente, retiro y producto",
              all(x in t for x in ("Antiparasitario interno", "Flubendazol", "Retiro huevo: 7 días", "No vender huevos hasta el 17/11", "Flubenol")), t)
        check("aviso de retiro arriba del plan", "No vender huevos hasta el 17/11" in pg.inner_text("#view .pc-retiro"))
        pg.evaluate("App.ocultarToast()"); pg.locator(f"#view [data-item='{qui}']").scroll_into_view_if_needed()
        captura("plan-retiro-claro.png")
        pg.evaluate("location.hash = '#/hoy'"); pg.wait_for_selector("#view .hoy-pantalla")
        check("Hoy muestra «No vender huevos hasta…»", ok_espera("document.querySelector('#view').innerText.includes('No vender huevos hasta el 17/11')"))
        pg.evaluate(f"location.hash = '#/lote/{lid}/plan'"); pg.wait_for_selector("#view .pc-plan")
        menu(qui); pg.click(f"#view [data-accion=pc-quitar][data-id='{qui}']"); toast("Labor quitada"); esperar(en_quitadas(qui))
        check("quitar la química no apaga el aviso del plan", "No vender huevos hasta el 17/11" in pg.inner_text("#view .pc-retiro"))
        pg.evaluate("location.hash = '#/hoy'"); pg.wait_for_selector("#view .hoy-pantalla")
        check("ni el de Hoy", ok_espera("document.querySelector('#view').innerText.includes('No vender huevos hasta el 17/11')"))
        pg.evaluate(f"location.hash = '#/lote/{lid}/plan'"); pg.wait_for_selector("#view .pc-plan")

        # ---------- químico que reciben las aves sin retiro conocido: aviso ámbar «revisa en la etiqueta» ----------
        amp = pg.evaluate("""l => DB.guardar('planTareas', {loteId: l.id, origen:'catalogo', catalogoId:'qui-cocci-amprolio', categoria:'quimico',
          titulo:'Amprolio en el agua', detalle:'', desdeDia:0, fechaBase:'2026-11-08', estado:'activa', hechas:[{fecha:'2026-11-09', producto:'Amprolin'}], creado:new Date().toISOString(),
          quimico:{tipo:'Anticoccidial de tratamiento en el agua', ingredienteActivo:'Amprolio', enAves:true, retiroHuevoDias:null, retiroCarneDias:null, advertencia: CATALOGO_AVISO_QUIMICO}}).then(f => f.id)""", lote)
        pg.evaluate("App.refrescar()"); esperar("!!document.querySelector('#view .pc-etiqueta')")
        ver_hechas()
        TXT = "Aplicaste Amprolin el 09/11: revisa en la etiqueta el retiro en huevos y carne antes de venderlos"
        check("aviso ámbar arriba del plan y en la tarjeta", TXT in pg.inner_text("#view .pc-etiqueta") and TXT in pg.inner_text(f"#view [data-item='{amp}']"))
        pg.evaluate("App.ocultarToast()"); pg.evaluate("document.querySelector('#view .pc-etiqueta').scrollIntoView({block: 'center'})")
        medir("plan con aviso de etiqueta"); captura("plan-etiqueta-claro.png")
        pg.emulate_media(color_scheme="dark"); pg.wait_for_timeout(100); captura("plan-etiqueta-oscuro.png"); pg.emulate_media(color_scheme="light")
        # la etiqueta leída el primer día sigue valiendo para el último día (misma tarea), y la hoja la trae de nuevo
        pg.click(f"#view [data-accion=pc-hecho][data-id='{amp}']"); hoja()
        check("sin etiqueta anotada la hoja trae los días vacíos", pg.input_value("#pc-etq-huevo") == "" and pg.input_value("#pc-etq-carne") == "")
        pg.fill("#pc-fecha", "2026-11-09"); pg.fill("#pc-etq-huevo", "10"); pg.fill("#pc-etq-carne", "10")
        pg.click(".hoja [data-accion=pc-hecho-guardar]"); sin_hoja(); toast("Labor hecha")
        esperar("!document.querySelector('#view .pc-etiqueta')")
        check("con la etiqueta anotada desaparece el aviso «revisa en la etiqueta» y el retiro cuenta 09/11 + 10",
              pg.locator("#view .pc-etiqueta, #view .pc-etiqueta-tarea").count() == 0 and "No vender huevos hasta el 19/11" in pg.inner_text("#view .pc-retiro"), pg.inner_text("#view .pc-retiro"))
        pg.click(f"#view [data-accion=pc-hecho][data-id='{amp}']"); hoja()
        check("la siguiente Hecho trae los días de la etiqueta ya anotados", pg.input_value("#pc-etq-huevo") == "10" and pg.input_value("#pc-etq-carne") == "10")
        pg.fill("#pc-etq-huevo", ""); pg.fill("#pc-etq-carne", "")  # aunque se borren, la etiqueta anterior de la tarea sigue valiendo
        pg.click(".hoja [data-accion=pc-hecho-guardar]"); sin_hoja(); toast("Labor hecha")
        esperar("document.querySelector('#view .pc-retiro').innerText.includes('No vender huevos hasta el 20/11')")
        check("último día 10/11 sin reescribir la etiqueta: retiro hasta el 20/11 y sin aviso de revisar",
              "No vender huevos hasta el 20/11" in pg.inner_text("#view .pc-retiro") and pg.locator("#view .pc-etiqueta").count() == 0, pg.inner_text("#view .pc-retiro"))

        # ---------- omitidas: el texto dice por qué ----------
        pg.evaluate("""l => Promise.all([
          DB.guardar('planTareas', {loteId: l.id, origen:'propia', categoria:'ambiente', titulo:'Omitida sin tope', detalle:'', desdeDia:0, fechaBase:'2026-09-01', estado:'activa', hechas:[], creado:new Date().toISOString()}),
          DB.guardar('planTareas', {loteId: l.id, origen:'propia', categoria:'ambiente', titulo:'Omitida con edad', detalle:'', desdeDia:0, hastaDia:10, fechaBase:'2026-09-01', estado:'activa', hechas:[], creado:new Date().toISOString()})])""", lote)
        pg.evaluate("App.refrescar()"); esperar("!!document.querySelector('#view .lt-ver-hechas')"); ver_hechas()
        om = pg.inner_text("#view .lt-hechas")
        check("omitida sin tope: «pasó un mes sin hacerse»", "Omitida sin tope" in om and "pasó un mes sin hacerse" in om, om[:300])
        check("omitida con edad: «pasó su edad sin hacerse»", "Omitida con edad" in om and "pasó su edad sin hacerse" in om, om[:300])

        # ---------- oscuro ----------
        pg.emulate_media(color_scheme="dark"); pg.wait_for_timeout(100)
        medir("plan oscuro")
        captura("plan-oscuro.png")
        pg.evaluate("App.ocultarToast()"); pg.locator("#view .pc-item").first.scroll_into_view_if_needed()
        captura("plan-oscuro-tarjetas.png")
        pg.click("#view [data-accion=pc-agregar]"); hoja(); pg.wait_for_selector(".hoja .pc-cat")
        pg.click(".hoja .pc-cat summary"); medir("hoja catálogo oscuro")
        captura("agregar-oscuro.png")
        pg.keyboard.press("Escape"); sin_hoja()
        check("Escape cierra la hoja y el foco vuelve a «Agregar tarea»", ok_espera("document.activeElement && document.activeElement.dataset.accion === 'pc-agregar'"))
        pg.emulate_media(color_scheme="light")

        # ---------- lote cerrado: solo lectura ----------
        pg.evaluate("id => DB.obtener('lotes', id).then(l => DB.guardar('lotes', Object.assign({}, l, {estado:'cerrado', fechaCierre:'2026-11-10'})))", lid)
        pg.evaluate("App.refrescar()"); esperar("!!document.querySelector('#view .pc-solo-lectura')")
        edicion = pg.evaluate("[...document.querySelectorAll('#view [data-accion]')].map(e => e.dataset.accion).filter(a => /^pc-|^dl-aplicar$/.test(a))")
        check("lote cerrado: sin botones de edición en el plan (ningún data-accion pc-*)", not edicion, edicion)
        check("lote cerrado: sin «Agregar tarea» ni «Anotar»", pg.locator("#view .lt-fab").count() == 0)
        check("lote cerrado: dice que el plan es de solo lectura", "Lote cerrado: el plan es de solo lectura." in pg.inner_text("#view"))
        check("lote cerrado: el plan sigue a la vista", pg.locator("#view .pc-item").count() > 0)
        medir("plan cerrado")
        pg.click("#lt-tab-registros"); pg.wait_for_selector("#view .lt-registros")
        labores = pg.locator("#view .lt-reg", has_text="Labor:")
        check("lote cerrado: las labores del historial no tienen Borrar", labores.count() >= 1 and labores.locator("[data-accion=lt-borrar]").count() == 0, labores.count())
        ntar = len(pg.evaluate("id => DB.listar('planTareas', {loteId: id})", lid))
        pg.click("#view [aria-label='Más opciones']"); pg.click("#view .lt-menu >> text=Borrar lote"); pg.wait_for_selector("#capas .hoja")
        check("Borrar lote avisa que también se borran las labores del plan (con cuántas)",
              f"{ntar} labores del plan del ciclo" in pg.inner_text("#capas .hoja"), pg.inner_text("#capas .hoja"))
        pg.click("#capas .hoja >> text=Cancelar")

        # ---------- «Marcar aplicada»: doble toque = un solo registro (RF5), aviso con Deshacer ----------
        pg.evaluate("id => DB.obtener('lotes', id).then(l => DB.guardar('lotes', Object.assign({}, l, {estado:'activo', fechaCierre:null})))", lid)
        pg.evaluate(f"location.hash = '#/lote/{lid}/tiempo'"); pg.wait_for_selector("#view .pc-plan")
        pg.evaluate("App.refrescar()"); esperar("!!document.querySelector('#view .pc-vacuna [data-accion=dl-aplicar]')")
        vid = pg.evaluate("document.querySelector('#view .pc-vacuna [data-accion=dl-aplicar]').dataset.id")
        pg.evaluate("(() => { const b = document.querySelector('#view .pc-vacuna [data-accion=dl-aplicar]'); b.click(); b.click(); })()")
        toast("Vacuna marcada como puesta")
        vregs = pg.evaluate("id => DB.listar('registros', {loteId: id, tipo: 'vacuna'})", lid)
        check("Marcar aplicada con doble toque deja un solo registro de vacuna", len(vregs) == 1 and vregs[0]["datos"].get("planId") == vid, vregs)
        check("la vacuna aplicada se pliega con las hechas y ya no ofrece el botón", pg.locator(f"#view .pc-plan [data-item='{vid}']").count() == 0)
        deshacer()
        esperar(en_linea(vid))
        check("Deshacer vuelve la vacuna a la línea, pendiente, sin registro", len(pg.evaluate("id => DB.listar('registros', {loteId: id, tipo: 'vacuna'})", lid)) == 0
              and pg.locator(f"#view [data-item='{vid}'] [data-accion=dl-aplicar]").count() == 1)

        # ---------- vacuna «sin dato» (lote que ya había llegado): ámbar, nunca roja, y con su botón ----------
        orig = pg.evaluate("id => DB.obtener('vacunasPlan', id)", vid)
        pg.evaluate("v => DB.guardar('vacunasPlan', Object.assign({}, v, {fechaPrevista: '2026-11-01', sinDato: true}))", orig)
        pg.evaluate("App.refrescar()"); esperar(f"!!document.querySelector('#view [data-item=\"{vid}\"] .chip-ambar')")
        pg.evaluate("AppolloUI.cerrarAvisito()")
        sd = f"#view [data-item='{vid}']"
        check("vacuna sin dato pasada: chip ámbar «Sin dato», sin chip rojo ni bola de atraso",
              pg.inner_text(sd + " .lt-cuando").strip() == "Sin dato" and pg.locator(sd + " .chip-rojo").count() == 0 and pg.locator(sd + " .lt-bola-atraso").count() == 0,
              pg.inner_text(sd + " .lt-cuando"))
        check("vacuna sin dato pasada: sigue ofreciendo «Marcar aplicada»", pg.locator(sd + " [data-accion=dl-aplicar]").count() == 1)
        pg.evaluate("v => DB.guardar('vacunasPlan', v)", orig)
        pg.evaluate("App.refrescar()"); esperar(f"!!document.querySelector('#view [data-item=\"{vid}\"]')")

        # ---------- fase del alimento: Hy-Line de 15 semanas muestra «Cambiar a alimento de …» ----------
        hl = pg.evaluate("NuevoLote.crear({genetica:'hyline-brown', avesInicio:100, altitud:2800, galpon:'HL', edadDias:105}).then(l => l.id)")
        pg.evaluate(f"location.hash = '#/lote/{hl}/tiempo'"); pg.wait_for_selector("#view .pc-plan")
        fases = pg.locator("#view .lt-fase")
        check("Hy-Line de 15 semanas: ítem de fase «Cambiar a alimento de prepostura» (solo texto, sin botones)",
              fases.count() >= 1 and "Cambiar a alimento de prepostura" in fases.first.inner_text() and fases.first.locator("button").count() == 0, fases.count())
        check("el título con HTML de la línea sigue escapado (sin elementos nuevos)", pg.locator("#view .pc-plan img").count() == 0)
        medir("línea de tiempo Hy-Line")

        br.close()
    check("sin errores de consola ni de página", not errores, errores[:5])
    print("TODO OK" if not fallos else f"{fallos} FALLOS")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
