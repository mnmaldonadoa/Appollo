"""Cabecera común y paisajes (G5, Task 2): Granja y sus subpáginas sin paisaje, Volver a Granja, paisaje solo en bienvenida y vacíos.
Uso: python3 tests/e2e/granja.py (después de npx vite build y python3 build.py). También lo amplían las Tasks 3 y 4 (asistentes: Nuevo lote, Planificar, Bienvenida)."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from util import nuevo_contexto, servidor, esperar, CHICOS_48, CHICAS_16, CONTRASTE_BAJO, DESBORDE, SIN_NAN

fallos = 0
errores = []

SIN_PAISAJE = "#view .paisaje, #view .cab-escena"
SEMBRAR = """async () => {
  const f = d => { const x = new Date(); x.setDate(x.getDate() + d); return hoyLocal(x); };
  const g = {id: 'granja', nombre: 'Granja Los Pinos', tipo: 'postura', altitud: 2800, tema: 'auto'};
  await DB.guardar('granja', g); App.estado.granja = g;
  await DB.guardar('lotes', {id: 'L1', nombre: 'Lote Rojas', estado: 'activo', genetica: 'hyline-brown', avesInicio: 100, fechaLlegada: f(-30), edadLlegadaDias: 120, galpon: 'G1'});
  await DB.guardar('lotes', {id: 'L2', nombre: 'Lote viejo', estado: 'cerrado', genetica: 'cobb500', avesInicio: 50, fechaLlegada: f(-90), fechaCierre: f(-20), edadLlegadaDias: 1});
  await DB.guardar('registros', {id: 'r1', loteId: 'L1', fecha: f(-1), tipo: 'huevos', datos: {cantidad: 80, rotos: 0}, creado: f(-1) + 'T08:00:00.000Z'});
  await DB.guardar('inventario', {id: 'i1', nombre: 'Balanceado ponedoras de postura inicial extra largo', unidad: 'kg', cantidad: 80, minimo: 20, categoria: 'alimento'});
}"""
# pantalla, selector que indica que cargó, ¿lleva Volver?
RUTAS = [("#/lotes", ".lote-item", False), ("#/granja", ".granja-fila", False), ("#/inventario", ".inv-grupo", True),
         ("#/reportes", ".rep-cifras", True), ("#/fuentes", ".fuentes", True), ("#/ajustes", ".ajustes", True)]


def check(nombre, cond, extra=""):
    global fallos
    print(("ok   " if cond else "FAIL ") + nombre + ("" if cond else f"  {extra}"))
    if not cond: fallos += 1


def ir(pg, ruta, sel):
    pg.evaluate("(r) => { location.hash = r; }", ruta)
    esperar(pg, f"location.hash === '{ruta}' && !!document.querySelector('#view {sel}')", 6000)
    pg.wait_for_function("document.getAnimations().every(a => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity)", timeout=4000)


def contexto(br, url, ancho, alto, sembrar=True):
    ctx = nuevo_contexto(br, viewport={"width": ancho, "height": alto})
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errores.append(f"[{ancho}] pageerror: {e}"))
    pg.on("console", lambda m: m.type == "error" and errores.append(f"[{ancho}] console: {m.text}"))
    pg.goto(url + "#/lotes"); pg.wait_for_selector("#view .pantalla", timeout=6000)
    if sembrar:
        pg.evaluate(SEMBRAR); pg.reload(); pg.wait_for_selector("#view .pantalla", timeout=6000)
    return ctx, pg


def pantallas(br, url, ancho, alto):
    ctx, pg = contexto(br, url, ancho, alto)
    for ruta, sel, con_volver in RUTAS:
        ir(pg, ruta, sel)
        for tema in ("claro", "oscuro"):
            pg.evaluate(f"document.documentElement.setAttribute('data-tema', '{tema}')")
            d = f"[{ancho}px {ruta}/{tema}] "
            check(d + "sin paisaje ni cabecera con escena", pg.locator(SIN_PAISAJE).count() == 0)
            check(d + "una cabecera común con h1", pg.locator("#view header.pantalla-cab").count() == 1 and pg.locator("#view header.pantalla-cab > h1").count() == 1)
            h1 = pg.evaluate("() => { const s = getComputedStyle(document.querySelector('#view .pantalla-cab h1')); return [s.fontSize, s.fontWeight, s.lineHeight]; }")
            check(d + "título de 28 px, peso de título (800, Nunito), línea de 36 px", h1 == ["28px", "800", "36px"], h1)
            check(d + "sin texto menor a 16 px", not pg.evaluate(CHICAS_16), pg.evaluate(CHICAS_16)[:5])
            chicos = [c for c in pg.evaluate(CHICOS_48) if "Archivo de respaldo" not in c["t"]]  # el <input type=file> oculto de Ajustes
            check(d + "toques >= 48 px", not chicos, chicos[:5])
            check(d + "texto >= 7:1", not pg.evaluate(CONTRASTE_BAJO), pg.evaluate(CONTRASTE_BAJO)[:5])
            check(d + "sin desborde horizontal ni NaN", not pg.evaluate(DESBORDE) and pg.evaluate(SIN_NAN))
            if con_volver:
                v = pg.evaluate("() => { const b = document.querySelector('#view .pantalla-cab .pantalla-volver'); if (!b) return null; const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), b.getAttribute('aria-label'), b.dataset.ruta]; }")
                check(d + "Volver de 48 px hacia #/granja", v == [48, 48, "Volver", "#/granja"], v)
            else:
                check(d + "sin botón Volver", pg.locator("#view .pantalla-volver").count() == 0)
        pg.evaluate("document.documentElement.setAttribute('data-tema', 'claro')")
    ir(pg, "#/lotes", ".lote-item")
    check(f"[{ancho}px] Lotes: «Lotes» y «1 activo»; los activos llevan su ave, no paisaje",
          pg.inner_text("#view .pantalla-cab h1") == "Lotes" and pg.inner_text("#view .pantalla-sub") == "1 activo"
          and pg.locator("#view .lotes-activos .lote-item .ilustracion, #view .lotes-activos .lote-item svg.il").count() >= 1)
    ir(pg, "#/granja", ".granja-fila")
    check(f"[{ancho}px] Granja: el subtítulo es el nombre de la granja", pg.inner_text("#view .pantalla-sub") == "Granja Los Pinos", pg.inner_text("#view .pantalla-cab"))
    ir(pg, "#/reportes", ".rep-cifras")
    sub = pg.inner_text("#view .pantalla-sub")
    check(f"[{ancho}px] Reportes: «<genética> · dd/mm al dd/mm»", __import__("re").fullmatch(r"Hy-Line Brown · \d\d/\d\d al \d\d/\d\d", sub) is not None, sub)
    # Volver entrando por Granja: history.back (no suma entradas) y cae en Granja
    for ruta, sel, con_volver in RUTAS:
        if not con_volver: continue
        ir(pg, "#/granja", ".granja-fila")
        pg.click(f"#view .granja-fila[data-ruta='{ruta}']")
        esperar(pg, f"location.hash === '{ruta}' && !!document.querySelector('#view .pantalla-volver')", 6000)
        largo = pg.evaluate("history.length")
        pg.click("#view .pantalla-volver")
        esperar(pg, "location.hash === '#/granja' && !!document.querySelector('#view .granja-fila')", 6000)
        check(f"[{ancho}px] Volver desde {ruta} (entrando por Granja) lleva a #/granja con history.back", pg.evaluate("history.length") == largo)
    ctx.close()


def directa(br, url, ancho, alto):
    """Abriendo la URL directa no hay pantalla anterior: Volver reemplaza por #/granja (sin sumar historial)."""
    for ruta, sel, con_volver in RUTAS:
        if not con_volver: continue
        ctx = nuevo_contexto(br, viewport={"width": ancho, "height": alto}); pg = ctx.new_page()
        pg.on("pageerror", lambda e: errores.append(f"pageerror: {e}"))
        pg.goto(url + "#/lotes"); pg.wait_for_selector("#view .pantalla", timeout=6000)
        pg.evaluate(SEMBRAR)
        pg.close(); pg = ctx.new_page()  # pestaña nueva: sin historial de la app
        pg.on("pageerror", lambda e: errores.append(f"pageerror: {e}"))
        pg.goto(url + ruta); pg.wait_for_selector("#view .pantalla-volver", timeout=6000)
        largo = pg.evaluate("history.length")
        check(f"[{ancho}px] {ruta} abierta directa: no hay pantalla anterior", pg.evaluate("!App.puedeVolver()"))
        pg.click("#view .pantalla-volver")
        esperar(pg, "location.hash === '#/granja' && !!document.querySelector('#view .granja-fila')", 6000)
        check(f"[{ancho}px] Volver desde {ruta} abierta directa reemplaza por #/granja (sin sumar historial)", pg.evaluate("history.length") == largo, pg.evaluate("history.length"))
        ctx.close()


def paisajes_vacios(br, url, ancho, alto):
    # Primera vez: la bienvenida en #/hoy, con su paisaje
    ctx = nuevo_contexto(br, viewport={"width": ancho, "height": alto}); pg = ctx.new_page()
    pg.goto(url + "#/hoy"); pg.wait_for_selector("#view .pantalla", timeout=6000)
    check(f"[{ancho}px] bienvenida: un paisaje y sin «Bienvenido»", pg.locator("#view .paisaje").count() == 1 and "Bienvenido" not in pg.inner_text("#view"), pg.inner_text("#view")[:80])
    pg.evaluate("() => { const g = {id: 'granja', nombre: 'Granja Vacía', tipo: 'postura', altitud: 0, tema: 'auto'}; return DB.guardar('granja', g).then(() => { App.estado.granja = g; }); }")
    pg.evaluate("location.hash = '#/lotes'"); pg.wait_for_selector("#view .pantalla-vacia", timeout=6000)
    check(f"[{ancho}px] Lotes sin lotes: ilustración de vacío, sin paisaje", pg.locator(SIN_PAISAJE).count() == 0)
    pg.evaluate("location.hash = '#/hoy'")
    esperar(pg, "document.querySelector('#view').textContent.includes('Todavía no tienes lotes')", 6000)
    check(f"[{ancho}px] Hoy sin lotes: un paisaje", pg.locator("#view .paisaje").count() == 1)
    ctx.close()
    # Con lotes, Hoy no lleva paisaje
    ctx, pg = contexto(br, url, ancho, alto)
    ir(pg, "#/hoy", ".pantalla")
    check(f"[{ancho}px] Hoy con lotes: sin paisaje", pg.locator("#view .paisaje").count() == 0)
    ctx.close()


def reportes_vacio(br, url, ancho, alto):
    """Reportes sin lotes: misma cabecera (título + Volver a Granja) que el resto de Granja."""
    ctx, pg = contexto(br, url, ancho, alto)
    pg.evaluate("async () => { for (const l of await DB.listar('lotes')) await DB.borrar('lotes', l.id); }")
    pg.evaluate("location.hash = '#/granja'"); pg.wait_for_selector("#view .granja-fila", timeout=6000)
    ir(pg, "#/reportes", ".pantalla-vacia")
    v = pg.evaluate("() => { const b = document.querySelector('#view .pantalla-cab .pantalla-volver'); return b ? [Math.round(b.getBoundingClientRect().width), b.getAttribute('data-ruta'), b.getAttribute('aria-label')] : null; }")
    check(f"[{ancho}px] Reportes sin lotes: cabecera común con título y Volver", pg.locator("#view .pantalla-cab h1").inner_text() == "Reportes" and v is not None and v[0] >= 48 and v[2] == "Volver", v)
    check(f"[{ancho}px] Reportes sin lotes: un solo h1 y el botón «Nuevo lote»", pg.locator("#view h1").count() == 1 and pg.locator("#view button", has_text="Nuevo lote").count() == 1)
    ctx.close()


def inventario_reportes(br, url, ancho, alto):
    """Task 3: Inventario (filas planas de 64 px, nombre de 60 caracteres, «Queda poco») y Reportes (importes largos) sin desborde, claro y oscuro."""
    ctx, pg = contexto(br, url, ancho, alto)
    pg.evaluate("""async () => {
      await DB.guardar('inventario', {id: 'i2', nombre: 'Vitamina para ponedoras de altura con nombre larguísimo 1234567890', unidad: 'litros', cantidad: 1, minimo: 5, categoria: 'medicamento'});
      const g = Object.assign({}, App.estado.granja, {precios: {cubeta: 1234567.89, kgAlimento: 98765.43}}); await DB.guardar('granja', g); App.estado.granja = g;
    }""")
    pg.reload(); pg.wait_for_selector("#view .pantalla", timeout=6000)
    ir(pg, "#/inventario", ".inv-grupo")
    nombre = pg.evaluate("DB.listar('inventario')")
    largo = next(i for i in nombre if i["id"] == "i2")["nombre"]
    check(f"[{ancho}px] inventario: el nombre de prueba tiene 60+ caracteres", len(largo) >= 60, len(largo))
    for tema in ("claro", "oscuro"):
        pg.evaluate(f"document.documentElement.setAttribute('data-tema', '{tema}')")
        d = f"[{ancho}px inventario/{tema}] "
        check(d + "#view sin desborde horizontal", pg.evaluate("() => { const v = document.querySelector('#view'); return v.scrollWidth <= v.clientWidth; }"))
        check(d + "sin texto menor a 16 px", not pg.evaluate(CHICAS_16), pg.evaluate(CHICAS_16)[:5])
        check(d + "toques >= 48 px", not pg.evaluate(CHICOS_48), pg.evaluate(CHICOS_48)[:5])
        check(d + "texto >= 7:1", not pg.evaluate(CONTRASTE_BAJO), pg.evaluate(CONTRASTE_BAJO)[:5])
    filas = pg.evaluate("() => [...document.querySelectorAll('#view .inv-fila')].map(f => [f.textContent, Math.round(f.getBoundingClientRect().height)])")
    check(f"[{ancho}px] inventario: todas las filas miden >= 64 px", filas and all(h >= 64 for _, h in filas), filas)
    bajo = pg.locator("#view .inv-fila[data-item='i2']")
    check(f"[{ancho}px] inventario: la fila bajo el mínimo dice «Queda poco»", "Queda poco" in bajo.inner_text() and bajo.locator(".chip-ambar").count() == 1, bajo.inner_text())
    check(f"[{ancho}px] inventario: la fila con stock suficiente no lo dice", "Queda poco" not in pg.locator("#view .inv-fila[data-item='i1']").inner_text())
    check(f"[{ancho}px] inventario: títulos de sección sin ilustración mini y sin tarjetas",
          pg.locator("#view .inv-grupo .il, #view .inv-grupo .ilustracion").count() == 0 and pg.locator("#view .inv-fila.tarjeta, #view .tarjeta").count() == 0)
    sec = pg.evaluate("() => { const s = getComputedStyle(document.querySelector('#view .inv-grupo .seccion-titulo')); return [s.fontSize, s.fontWeight]; }")
    check(f"[{ancho}px] inventario: título de sección 16 px / 500", sec == ["16px", "500"], sec)
    check(f"[{ancho}px] inventario: la segunda línea trae «· mínimo M»",
          pg.evaluate("() => [...document.querySelectorAll('#view .inv-fila')].every(f => /^\\d.* · mínimo \\d/.test(f.querySelector('.inv-cant').textContent))"))
    nombres = pg.evaluate("() => [...document.querySelectorAll('#view .inv-fila')].map(f => { const b = f.querySelector('[data-accion=inv-editar]'); const cant = f.querySelector('.inv-cant').textContent.trim(); return [b.getAttribute('aria-label'), f.querySelector('.inv-nombre').textContent, cant, !!f.querySelector('.chip-ambar')]; })")
    check(f"[{ancho}px] inventario: el nombre accesible de Editar incluye cantidad, mínimo y «queda poco»",
          nombres and all(n[0] == 'Editar ' + n[1] + ', ' + n[2].replace(' · mínimo', ', mínimo') + (', queda poco' if n[3] else '') for n in nombres) and any(n[3] and n[0].endswith(', queda poco') for n in nombres), nombres)
    flecha = pg.evaluate("() => [...document.querySelectorAll('#view .inv-fila')].map(f => { const ic = f.querySelector('[data-accion=inv-editar] .inv-ir'); if (!ic) return null; const r = ic.getBoundingClientRect(), b = f.querySelector('[data-accion=inv-editar]').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), r.left >= b.left && r.right <= b.right + 1 && r.top >= b.top && r.bottom <= b.bottom + 1]; })")
    check(f"[{ancho}px] inventario: cada fila muestra el indicio de editar (icono 24 px dentro del botón Editar)", flecha and all(x == [24, 24, True] for x in flecha), flecha)
    check(f"[{ancho}px] inventario: cada fila ofrece Entrada y Editar", pg.locator("#view .inv-fila [data-accion=inv-entrada]").count() == len(filas) and pg.locator("#view .inv-fila [data-accion=inv-editar]").count() == len(filas))
    ir(pg, "#/reportes", ".rep-cifras")
    texto = pg.inner_text("#view")
    check(f"[{ancho}px] reportes: hay importes de 7 cifras con puntos de miles", __import__("re").search(r"\$\d{1,3}(\.\d{3}){2,}", texto) is not None, texto[:300])
    for tema in ("claro", "oscuro"):
        pg.evaluate(f"document.documentElement.setAttribute('data-tema', '{tema}')")
        d = f"[{ancho}px reportes/{tema}] "
        check(d + "#view sin desborde horizontal", pg.evaluate("() => { const v = document.querySelector('#view'); return v.scrollWidth <= v.clientWidth; }"))
        check(d + "sin texto menor a 16 px", not pg.evaluate(CHICAS_16), pg.evaluate(CHICAS_16)[:5])
        check(d + "toques >= 48 px", not pg.evaluate(CHICOS_48), pg.evaluate(CHICOS_48)[:5])
        check(d + "texto >= 7:1", not pg.evaluate(CONTRASTE_BAJO), pg.evaluate(CONTRASTE_BAJO)[:5])
        check(d + "sin tarjetas de cifras: tabla + protagonista", pg.locator("#view table.rep-tabla.rep-cifras").count() == 1 and pg.locator("#view .rep-prota").count() == 1)
    ctx.close()


SIN_ENCABEZADO_VIEJO = "#view .cab-il, #view .eyebrow"
H1_28 = "() => { const h = document.querySelector('#view h1'); if (!h) return null; const s = getComputedStyle(h); return [s.fontSize, s.fontWeight]; }"
GRANDES_40 = "() => [...document.querySelectorAll('#view *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && e.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(e).fontSize) >= 40).map(e => e.className + ': ' + e.textContent.trim().slice(0, 20))"


def revisar(pg, ancho, nombre):
    """Task 4: cada pantalla de los asistentes, en claro y oscuro: sin texto chico, toques de 48, sin desborde, h1 plano de 28 px, sin cab-il ni eyebrow."""
    for tema in ("claro", "oscuro"):
        pg.evaluate(f"document.documentElement.setAttribute('data-tema', '{tema}')")
        d = f"[{ancho}px {nombre}/{tema}] "
        check(d + "sin texto menor a 16 px", not pg.evaluate(CHICAS_16), pg.evaluate(CHICAS_16)[:5])
        check(d + "toques >= 48 px", not pg.evaluate(CHICOS_48), pg.evaluate(CHICOS_48)[:5])
        check(d + "texto >= 7:1", not pg.evaluate(CONTRASTE_BAJO), pg.evaluate(CONTRASTE_BAJO)[:5])
        check(d + "sin desborde horizontal ni NaN", not pg.evaluate(DESBORDE) and pg.evaluate(SIN_NAN))
        check(d + "sin .cab-il ni .eyebrow", pg.locator(SIN_ENCABEZADO_VIEJO).count() == 0)
        h1 = pg.evaluate(H1_28)
        check(d + "h1 de 28 px, peso de título (800, Nunito)", h1 == ["28px", "800"], h1)
    pg.evaluate("document.documentElement.setAttribute('data-tema', 'claro')")


def asistentes(br, url, ancho, alto):
    """Task 4: Nuevo lote (4 pasos), Planificar (4 pasos) y Bienvenida (2 pasos) con los tokens nuevos."""
    ctx, pg = contexto(br, url, ancho, alto)
    pg.evaluate("location.hash = '#/nuevo-lote'"); pg.wait_for_selector("#view .nuevo-lote [data-accion=nl-genetica]", timeout=6000)
    revisar(pg, ancho, "nuevo-lote 1")
    check(f"[{ancho}px] nuevo lote: «Paso 1 de 4» con .paso-de", "Paso 1 de 4" in pg.inner_text("#view .paso-de"))
    pg.click("#view [data-accion=nl-genetica][data-id='hyline-brown']")
    pg.fill("#nl-aves", "300"); pg.fill("#nl-edad", "140")
    revisar(pg, ancho, "nuevo-lote 2")
    pg.click("#view [data-accion=nl-siguiente]"); pg.wait_for_selector("#view [data-accion=nl-plan-siguiente]")
    revisar(pg, ancho, "nuevo-lote 3")
    pg.click("#view [data-accion=nl-plan-siguiente]"); pg.wait_for_selector("#view [data-accion=nl-crear]")
    revisar(pg, ancho, "nuevo-lote 4")
    # con vacunas ya pasadas: la tarjeta «¿Ya aplicaste?» también va sin cab-il
    pg.click("#view [data-accion=nl-atras]"); pg.click("#view [data-accion=nl-atras]")
    pg.click("#view [data-accion=nl-modo][data-modo=fecha]")
    pg.fill("#nl-fecha", pg.evaluate("(() => { const d = new Date(); d.setDate(d.getDate() - 60); return hoyLocal(d); })()")); pg.fill("#nl-edad-llegada", "1")
    pg.click("#view [data-accion=nl-siguiente]"); pg.wait_for_selector("#view [data-accion=nl-plan-siguiente]")
    check(f"[{ancho}px] nuevo lote: el lote que ya llegó muestra «¿Ya aplicaste estas vacunas?»", pg.locator("#view .nl-previas").count() == 1)
    revisar(pg, ancho, "nuevo-lote 3 con previas")
    # Planificar
    pg.evaluate("location.hash = '#/plan/genetica'"); pg.wait_for_selector("#view [data-accion=plan-genetica]", timeout=6000)
    revisar(pg, ancho, "plan genetica")
    pg.click("#view [data-accion=plan-genetica][data-id='hyline-brown']"); pg.wait_for_selector("#plan-edad", timeout=6000)
    pg.fill("#plan-edad", "20"); pg.fill("#plan-aves", "500")
    revisar(pg, ancho, "plan lote")
    pg.click("#view [data-accion=plan-siguiente]"); pg.wait_for_selector("#view .plan-cat", timeout=6000)
    revisar(pg, ancho, "plan manejo")
    pg.click("#view [data-accion=plan-ir][data-paso=proyeccion]"); pg.wait_for_selector("#view .plan-heroe-num", timeout=6000)
    revisar(pg, ancho, "plan proyeccion")
    for tema in ("claro", "oscuro"):
        pg.evaluate(f"document.documentElement.setAttribute('data-tema', '{tema}')")
        g = pg.evaluate(GRANDES_40)
        check(f"[{ancho}px proyeccion/{tema}] una sola cifra grande (>= 40 px): la del heroe", len(g) == 1 and "plan-heroe-num" in g[0], g)
    check(f"[{ancho}px] proyeccion: la cifra grande va primero y los KPI son filas, sin tarjetas de cifra",
          pg.evaluate("() => { const h = document.querySelector('#view .plan-heroe-num'); const k = document.querySelector('#view .plan-kpis'); return !!h && !!k && !!(h.compareDocumentPosition(k) & Node.DOCUMENT_POSITION_FOLLOWING) && getComputedStyle(k).display !== 'grid'; }"))
    check(f"[{ancho}px] planificar: las tarjetas son planas (contorno del tema, sin sombra)",
          pg.evaluate("() => [...document.querySelectorAll('#view .tarjeta')].every(t => { const s = getComputedStyle(t); return s.boxShadow === 'none' && [0, 2].includes(parseFloat(s.borderTopWidth)); })"))
    ctx.close()
    # Bienvenida: granja sin nombre
    ctx = nuevo_contexto(br, viewport={"width": ancho, "height": alto}); pg = ctx.new_page()
    pg.on("pageerror", lambda e: errores.append(f"[{ancho}] pageerror: {e}"))
    pg.goto(url + "#/hoy"); pg.wait_for_selector("#view .bienvenida", timeout=6000)
    check(f"[{ancho}px] bienvenida: un paisaje, sin «Bienvenid»", pg.locator("#view .paisaje").count() == 1 and "Bienvenid" not in pg.inner_text("#view"))
    check(f"[{ancho}px] bienvenida: sigue en #/hoy", pg.evaluate("location.hash") == "#/hoy")
    revisar(pg, ancho, "bienvenida 1")
    check(f"[{ancho}px] bienvenida: «Paso 1 de 2» con .paso-de", "Paso 1 de 2" in pg.inner_text("#view .paso-de"))
    pg.fill("#bv-nombre", "Granja Nueva"); pg.click("#view [data-accion=bv-siguiente]"); pg.wait_for_selector("#view [data-accion=bv-tipo]")
    revisar(pg, ancho, "bienvenida 2")
    pg.click("#view [data-accion=bv-tipo][data-tipo=carne]"); pg.click("#view [data-accion=bv-crear]")
    esperar(pg, "location.hash === '#/nuevo-lote'", 6000)
    g = pg.evaluate("DB.listar('granja')")
    check(f"[{ancho}px] bienvenida: crear guarda {{nombre, tipo}} y lleva a #/nuevo-lote", g and g[0]["nombre"] == "Granja Nueva" and g[0]["tipo"] == "carne", g)
    ctx.close()


def main():
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        for ancho, alto in ((360, 760), (320, 700)):
            pantallas(br, url, ancho, alto)
            directa(br, url, ancho, alto)
            paisajes_vacios(br, url, ancho, alto)
            inventario_reportes(br, url, ancho, alto)
            reportes_vacio(br, url, ancho, alto)
            asistentes(br, url, ancho, alto)
        br.close()
    for e in errores: print("FAIL " + e)
    print(f"\n{fallos + len(errores)} fallos")
    sys.exit(1 if fallos or errores else 0)


main()
