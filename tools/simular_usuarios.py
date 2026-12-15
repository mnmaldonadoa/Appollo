"""Simulación de 100 usuarios de Appollo sobre dist/ (Playwright, teléfono simulado, hora de Ecuador).

Cada persona (semilla fija) recorre la app de verdad: bienvenida, nuevo lote con su genética, aves y edad,
«Usar este plan», Hoy, registro del dato del día con la pantalla Registrar (teclado grande) y Alertas. Se mide lo que vive:
toques, posición de su genética en la lista, avisos del primer día, vacunas vencidas, labores atrasadas,
valor con que arranca el contador, altura de las pantallas y errores. Las necesidades que la app aún no
cubre (unidades, edad en meses, ventas...) salen del perfil.

Uso: python3 build.py && python3 tools/simular_usuarios.py [salida.json] [--n 100]
"""
import json, random, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tests" / "e2e"))
from util import servidor, nuevo_contexto, esperar  # noqa: E402

SEGMENTOS = [  # (segmento, cuántos, aves min-max)
    ("traspatio", 30, (4, 40)),
    ("pequeño", 25, (50, 500)),
    ("mediano", 20, (500, 5000)),
    ("grande", 10, (5000, 60000)),
    ("curioso", 15, (10, 1000)),
]
NOMBRES = ["Rosa", "Marco", "Lucía", "Segundo", "Carmen", "Jorge", "Mercedes", "Luis", "Rocío", "Héctor", "Blanca",
           "Wilson", "Gladys", "Fausto", "Narcisa", "Patricio", "Zoila", "Diego", "Mariana", "Byron", "Teresa",
           "Edison", "Fernanda", "Ángel", "Dolores"]
REGIONES = [(0, "Costa"), (500, "Amazonía"), (1500, "Valle"), (2800, "Sierra"), (3500, "Páramo")]
POSTURA = ["hyline-brown", "lohmann-brown", "isa-brown", "hisex-brown", "lohmann-lsl"]
CARNE = ["cobb500", "ross308"]


def personas(n=100, semilla=2026):
    r = random.Random(semilla)
    out = []
    for seg, k, (amin, amax) in SEGMENTOS:
        for _ in range(round(k * n / 100)):
            p = {"id": len(out) + 1, "segmento": seg, "nombre": r.choice(NOMBRES)}
            if seg == "traspatio":
                p["tipo"] = r.choice(["postura", "postura", "ambas"])
                p["genetica"] = r.choice(["criolla", "criolla", "criolla", "rhode-island", "plymouth-rock", "isa-brown"])
                p["lectura"] = r.choice(["baja", "baja", "media"])
                p["unidad"] = r.choice(["libras", "puñados", "sacos", "kg"])
                p["edad_como"] = r.choice(["meses", "meses", "no sabe", "semanas"])
                p["meta"] = r.choice(["huevos para la casa", "vender huevos en la feria", "carne para fiestas"])
                p["celular"] = r.choice([320, 360, 360])
            elif seg == "curioso":
                p["tipo"] = r.choice(["postura", "carne", "ambas"])
                p["genetica"] = r.choice(POSTURA + CARNE + ["campero", "criolla"])
                p["lectura"] = "alta"
                p["unidad"] = "kg"
                p["edad_como"] = r.choice(["semanas", "días"])
                p["meta"] = r.choice(["estudiante que planifica", "quiere empezar un negocio", "técnico que asesora", "compara genéticas"])
                p["celular"] = r.choice([360, 412])
            else:
                carne = r.random() < (0.45 if seg != "grande" else 0.5)
                p["tipo"] = "carne" if carne else "postura"
                p["genetica"] = r.choice(CARNE + (["campero"] if seg == "pequeño" else [])) if carne else r.choice(POSTURA)
                p["lectura"] = r.choice(["baja", "media", "media", "alta"] if seg == "pequeño" else ["media", "alta"])
                p["unidad"] = r.choice(["quintales", "sacos", "kg", "libras"] if seg != "grande" else ["kg", "toneladas", "sacos"])
                p["edad_como"] = r.choice(["días", "semanas", "fecha"])
                p["meta"] = r.choice(["vender a intermediario", "vender en mercado", "contrato con integradora", "controlar costos"])
                p["celular"] = r.choice([320, 360, 412])
            p["aves"] = r.randint(amin, amax)
            carne_g = p["genetica"] in CARNE + ["campero"]
            if carne_g:
                p["edad_dias"] = r.choice([1, 1, 1, 8, 15, 21, 28])
            elif p["genetica"] in ("criolla", "rhode-island", "plymouth-rock"):
                p["edad_dias"] = r.choice([1, 30, 90, 150, 240, 365, 540])
            else:
                p["edad_dias"] = r.choice([1, 1, 112, 126, 175, 280, 420])
            p["altitud"], p["region"] = r.choice(REGIONES)
            p["tema"] = r.choice(["claro", "claro", "claro", "oscuro"])
            p["registra"] = r.choice(["cada día", "cada día", "a veces", "de noche"])
            p["dos_lotes"] = seg in ("mediano", "grande") and r.random() < 0.6
            p["vende"] = seg != "curioso" and r.random() < 0.7
            out.append(p)
    return out[:n]


INGLES = ["Brown", "Classic", "Rhode Island Red", "Plymouth Rock", "Hy-Line", "Ross", "Cobb", "LSL"]


def simular(pg, url, p):
    """Recorre la app como la persona `p` y devuelve sus medidas."""
    m = {"toques": 0, "errores": []}

    def toque(sel):
        pg.locator(sel).first.click(); m["toques"] += 1

    pg.goto(url); pg.wait_for_selector("#view .pantalla", timeout=8000)
    # Bienvenida
    pg.fill("#bv-nombre", f"Granja de {p['nombre']}"); m["toques"] += 2
    toque("[data-accion=bv-siguiente]")
    toque(f"[data-accion=bv-tipo][data-tipo={p['tipo']}]")
    toque("[data-accion=bv-crear]")
    pg.wait_for_selector("#view .nuevo-lote", timeout=5000)
    # Paso 1: dónde está su genética
    ids = pg.eval_on_selector_all("#view [data-accion=nl-genetica]", "els => els.map(e => e.dataset.id)")
    nombres = pg.eval_on_selector_all("#view [data-accion=nl-genetica]", "els => els.map(e => e.innerText.split('\\n')[0])")
    m["generica_pos"] = ids.index(p["genetica"]) + 1 if p["genetica"] in ids else None
    m["geneticas_total"] = len(ids)
    m["geneticas_ingles"] = sum(any(w in n for w in INGLES) for n in nombres)
    m["alto_lista_geneticas"] = round(pg.evaluate("document.documentElement.scrollHeight / innerHeight"), 1)
    toque(f"[data-accion=nl-genetica][data-id='{p['genetica']}']")
    # Paso 2
    pg.fill("#nl-aves", str(p["aves"])); m["toques"] += 1
    max_txt = pg.inner_text("#view .reg-ayuda") if pg.locator("#view .reg-ayuda").count() else ""
    m["edad_max_texto"] = max_txt
    if p["edad_como"] == "fecha" and p["edad_dias"] > 1:  # empieza a usar la app con el lote ya llegado
        toque("[data-accion=nl-modo][data-modo=fecha]")
        pg.fill("#nl-fecha", pg.evaluate(f"(() => {{ const d = new Date(); d.setDate(d.getDate() - {p['edad_dias'] - 1}); return hoyLocal(d); }})()"))
        pg.fill("#nl-edad-llegada", "1"); m["toques"] += 2
    else:
        pg.fill("#nl-edad", str(p["edad_dias"])); m["toques"] += 1
    if p["edad_como"] == "meses": m["toques"] += 2  # convierte meses a días a mano
    toque("[data-accion=nl-siguiente]")
    if pg.locator("#view .nl-error:not([hidden])").count():
        m["error_paso2"] = pg.inner_text("#view .nl-error")
        return m
    pg.wait_for_selector("#view [data-accion=nl-plan-siguiente]", timeout=5000)
    m["tareas_plan"] = int(pg.inner_text("#view .nl-contador b"))
    toque("[data-accion=nl-plan-siguiente]")
    toque(f"[data-accion=nl-altitud][data-valor='{p['altitud']}']")
    toque("[data-accion=nl-crear]")
    pg.wait_for_function("location.hash.startsWith('#/lote/')", timeout=5000)
    m["toques_hasta_lote"] = m["toques"]
    # Hoy
    pg.evaluate("location.hash = '#/hoy'")
    pg.wait_for_selector("#view .hoy-protagonista", timeout=6000)
    m["avisos_inicio"] = pg.locator("#view .hoy-fila:not(.hoy-hecha)").count()
    m["textos_para_hoy"] = pg.eval_on_selector_all("#view .hoy-titulo", "els => els.map(e => e.innerText)")
    m["chip_para_hoy"] = pg.inner_text("#view .hoy-prota-etiqueta") if pg.locator("#view .hoy-prota-etiqueta").count() else pg.inner_text("#view .hoy-protagonista h2")
    m["inicio_pantallas"] = round(pg.evaluate("document.documentElement.scrollHeight / innerHeight"), 1)
    # Registro del día en la pantalla Registrar (teclado): huevos o peso, con el «Anotar» de la tarea; si no está, el botón flotante
    tipo = "peso" if p["genetica"] in CARNE + ["campero"] else "huevos"
    titulo = "Pesar aves" if tipo == "peso" else "Recoger huevos"

    def abrir_anotar():
        """«Anotar» de la fila de su dato (Pesar aves o Recoger huevos); si hoy no toca (p. ej. carne sin día de pesaje),
        el «Anotar alimento» de la tarde, que todo lote tiene; y solo sin ninguna fila, el botón flotante."""
        for t in (titulo, "Anotar alimento"):
            fila = pg.locator("#view .hoy-fila", has_text=t).locator(".hoy-anotar")
            if fila.count():
                fila.first.click(); m["anotar_via"] = "fila" if t == titulo else "fila-alimento"; break
        else:
            pg.locator("#view .hoy-fab").click(); m["anotar_via"] = "fab"
        pg.wait_for_selector("#view .reg-tecla", timeout=5000)
        return 1

    def cifra():
        if pg.locator("#view .reg-cifra-vacia").count(): return 0.0  # sin cifra («—»)
        return float(pg.inner_text("#view .reg-cifra").strip().replace(".", "").replace(",", ".") or 0)

    abrir_anotar()
    m["contador_inicial"] = cifra()
    m["contador_tipo"] = tipo
    pg.click("#view button[aria-label=Cerrar]")
    pg.wait_for_function("location.hash === '#/hoy'", timeout=5000)
    # Alertas
    pg.evaluate("location.hash = '#/alertas-previa'")  # la pantalla de tarjetas de alertas (Hoy las junta con las tareas)
    pg.wait_for_selector("#view h1", timeout=5000)
    esperar(pg, "document.querySelector('#view h1') && document.querySelector('#view h1').textContent.length > 0")
    al = pg.evaluate("""() => [...document.querySelectorAll('#view .al-card')].map(c => ({
        g: [...c.classList].find(x => x.startsWith('al-') && x !== 'al-card'), t: c.querySelector('.al-texto').innerText,
        visible: !c.closest('details') }))""")
    m["alertas"] = al
    m["alertas_visibles"] = sum(1 for a in al if a["visible"])
    m["alertas_rojas"] = sum(1 for a in al if a["g"] == "al-rojo")
    m["vacunas_vencidas"] = sum(1 for a in al if "vencida" in a["t"])
    m["labores_atrasadas"] = sum(int(a["t"].split(" ")[0]) for a in al if "atrasada" in a["t"] and a["t"].split(" ")[0].isdigit())
    m["rutina_como_aviso"] = sum(1 for a in al if a["t"].startswith("Labor") and "(hoy)" in a["t"])
    m["alertas_pantallas"] = round(pg.evaluate("document.documentElement.scrollHeight / innerHeight"), 1)
    # Anotar el dato del día desde la pantalla principal: toques hasta que queda guardado.
    # «toques_anotar» cuenta la cifra como un solo toque (igual que antes con el contador: comparable);
    # «toques_teclas» cuenta cada tecla pulsada.
    pg.evaluate("location.hash = '#/hoy'")
    pg.wait_for_selector("#view .hoy-protagonista", timeout=6000)
    tot = abrir_anotar()
    valor = "1800" if m["anotar_via"] != "fila-alimento" and tipo == "peso" else "12"
    for d in valor: pg.click(f"#view [data-tecla='{d}']")
    etiqueta = pg.inner_text("#view .reg-principal").strip()
    pg.click("#view .reg-principal"); tot += len(valor) + 1
    if etiqueta != "Guardar":  # desde el botón flotante: sigue con «Saltar» hasta el último paso, que guarda
        while True:
            n, de = map(int, __import__("re").search(r"paso (\d+) de (\d+)", pg.inner_text("#view .reg-paso")).groups())
            pg.click("#view .reg-saltar"); tot += 1
            if n >= de: break
            pg.wait_for_function(f"/paso {n + 1} de/.test(document.querySelector('#view .reg-paso').textContent)", timeout=3000)
    pg.wait_for_function("location.hash === '#/hoy'", timeout=5000)
    m["toques_teclas"] = tot
    m["toques_anotar"] = tot - len(valor) + 1
    # Ruta del botón flotante (G3, ruling I): la medición de «peso por el FAB» del Inicio viejo. FAB + cifra + «Guardar» del paso intermedio
    # (el primer paso de carne es el peso; el de postura, los huevos). Cuenta la cifra como un toque, igual que arriba.
    pg.evaluate("location.hash = '#/hoy'")
    pg.wait_for_selector("#view .hoy-protagonista", timeout=6000)
    pg.locator("#view .hoy-fab").click()
    pg.wait_for_selector("#view .reg-tecla", timeout=5000)
    v2 = "1800" if tipo == "peso" else "12"
    for d in v2: pg.click(f"#view [data-tecla='{d}']")
    m["fab_primer_paso"] = tipo
    if pg.locator("#view .reg-guardar-ya").count():
        pg.click("#view .reg-guardar-ya"); fab = 1 + len(v2) + 1
    else:  # un solo paso: el principal ya dice «Guardar»
        pg.click("#view .reg-principal"); fab = 1 + len(v2) + 1
    pg.wait_for_function("location.hash === '#/hoy'", timeout=5000)
    m["toques_fab_teclas"] = fab
    m["toques_fab"] = fab - len(v2) + 1
    m["fechas_iso"] = sum(1 for a in al if any(ch.isdigit() for ch in a["t"]) and "-20" not in a["t"] and "202" in a["t"])
    return m


def main():
    salida = Path(sys.argv[1]) if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else Path("/tmp/simulacion.json")
    n = int(sys.argv[sys.argv.index("--n") + 1]) if "--n" in sys.argv else 100
    gente = personas(n)
    t0 = time.time()
    with servidor() as url, sync_playwright() as pw:
        br = pw.chromium.launch()
        for p in gente:
            ctx = nuevo_contexto(br, viewport={"width": p["celular"], "height": 740}, reduced_motion="reduce",
                                 color_scheme="dark" if p["tema"] == "oscuro" else "light")
            pg = ctx.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            try:
                p["medidas"] = simular(pg, url, p)
            except Exception as e:  # la simulación sigue con las demás personas
                p["medidas"] = {"fallo": str(e)[:300]}
            p["medidas"]["errores"] = errs
            ctx.close()
            print(f"{p['id']:3d} {p['segmento']:9s} {p['genetica']:14s} aves={p['aves']:<6d} "
                  f"avisos={p['medidas'].get('avisos_inicio')} contador={p['medidas'].get('contador_inicial')} "
                  f"{'FALLO ' + p['medidas']['fallo'][:60] if 'fallo' in p['medidas'] else ''}", flush=True)
        br.close()
    salida.write_text(json.dumps(gente, ensure_ascii=False, indent=1))
    print(f"Listo: {len(gente)} personas en {time.time() - t0:.0f} s -> {salida}")


if __name__ == "__main__":
    main()
