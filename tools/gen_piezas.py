#!/usr/bin/env python3
"""Genera las piezas de ilustración (objetos) del sistema «Modern Retro-Chunky» dentro de src/body.html.

Uso: python3 tools/gen_piezas.py        (reescribe el bloque entre <!-- piezas de ilustración --> y <!-- /piezas -->)

Cada pieza es un <symbol id="p-…" viewBox="0 0 200 200"> centrado en (100, 100). Reglas del sistema:
  - contorno marrón (--rc-contorno) de grosor parejo: stroke-width var(--il-w), que Ilustracion() fija por pieza para que
    el contorno se vea igual de grueso sin importar la escala de la pieza;
  - solo colores de la paleta, por variables --rc-* (nunca hex sueltos);
  - color plano: sin degradados, brillos, filtros ni texturas;
  - formas simples y redondeadas, pocos detalles interiores.
Las partes que se mueven (aspas, mercurio, aguja, halo, manecilla) son símbolos aparte, con p-…-mov, para animarlas con CSS.
"""
import re
from pathlib import Path

CUERPO = Path(__file__).resolve().parent.parent / "src" / "body.html"
TRAZO = "stroke:var(--rc-contorno);stroke-width:var(--il-w,6);stroke-linejoin:round;stroke-linecap:round"


def relleno(c): return f"var(--rc-{c})"
def P(d, c): return f'<path style="fill:{relleno(c)};{TRAZO}" d="{d}"/>'
def Pn(d, c): return f'<path style="fill:{relleno(c)}" d="{d}"/>'                      # relleno sin contorno (detalle interior)
def L(d): return f'<path style="fill:none;{TRAZO}" d="{d}"/>'                         # solo contorno
def Lc(d, c, ancho="var(--il-w,6)"): return f'<path style="fill:none;stroke:{relleno(c)};stroke-width:{ancho};stroke-linecap:round;stroke-linejoin:round" d="{d}"/>'
def R(x, y, w, h, r, c): return f'<rect style="fill:{relleno(c)};{TRAZO}" x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}"/>'
def Rn(x, y, w, h, r, c): return f'<rect style="fill:{relleno(c)}" x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}"/>'
def C(x, y, r, c): return f'<circle style="fill:{relleno(c)};{TRAZO}" cx="{x}" cy="{y}" r="{r}"/>'
def Cn(x, y, r, c): return f'<circle style="fill:{relleno(c)}" cx="{x}" cy="{y}" r="{r}"/>'
def E(x, y, rx, ry, c): return f'<ellipse style="fill:{relleno(c)};{TRAZO}" cx="{x}" cy="{y}" rx="{rx}" ry="{ry}"/>'
def pto(x, y, r=3.6): return Cn(x, y, r, "contorno")
def pivote(x, y, r): return f'<circle style="fill:none;stroke:none" cx="{x}" cy="{y}" r="{r}"/>'   # fija el centro de giro del símbolo


PIEZAS = {}
def pieza(id, *partes): PIEZAS[id] = "".join(partes)


# ---------- Agua y alimento ----------
pieza("p-bebedero",
      Rn(84, 30, 32, 22, 8, "ambar"), L("M84 41H116V52H84Z"),
      P("M64 128V84Q64 46 100 46Q136 46 136 84V128Z", "blanco"),
      Pn("M67 100Q83 92 100 100Q117 108 133 100V125H67Z", "azul"),
      L("M64 128V84Q64 46 100 46Q136 46 136 84V128Z"),
      R(48, 122, 104, 30, 15, "terracota"))
pieza("p-comedero",
      P("M52 112C66 84 90 96 104 76C124 92 142 92 148 112Z", "ambar"), pto(82, 104), pto(108, 98), pto(130, 106),
      P("M38 110H162L142 154H58Z", "beige"))
pieza("p-saco",
      P("M62 74Q100 58 138 74L148 150Q100 166 52 150Z", "ambar"),
      P("M78 54Q100 40 122 54L116 74H84Z", "terracota"),
      R(72, 100, 56, 36, 10, "crema"), Lc("M86 124Q100 102 114 124", "verde"))
pieza("p-rastrillo",
      L("M104 36V132"), P("M54 126H154V140H54Z", "terracota"),
      "".join(L(f"M{x} 140V164") for x in (64, 90, 116, 142)))
pieza("p-canasta",
      P("M44 100H156L142 156H58Z", "ambar"), L("M60 126H140M52 112H148"),
      L("M62 100Q100 36 138 100"))
pieza("p-gota", P("M100 36C116 62 142 90 142 118C142 142 124 160 100 160S58 142 58 118C58 90 84 62 100 36Z", "azul"))
pieza("p-cepillo",
      P("M40 88H110L116 130H46Z", "ambar"),
      "".join(Lc(f"M{x} 130V152", "contorno", "var(--il-w,6)") for x in (54, 70, 86, 102)),
      P("M108 96H164Q176 96 176 108Q176 120 164 120H112Z", "terracota"))

# ---------- Ambiente ----------
pieza("p-termometro",
      R(84, 28, 32, 112, 16, "blanco"), C(100, 148, 24, "terracota"),
      Lc("M118 56H130M118 76H130M118 96H130M118 116H130", "contorno", "calc(var(--il-w,6) * .8)"))
pieza("p-termometro-mov", Rn(94, 74, 12, 76, 6, "terracota"))
pieza("p-ventilador",
      C(100, 94, 56, "blanco"), R(88, 148, 24, 14, 6, "beige"), R(66, 158, 68, 14, 7, "beige"))
pieza("p-ventilador-mov",
      "".join(f'<path style="fill:{relleno("azul")};{TRAZO}" transform="rotate({a} 100 94)" d="M100 94C92 72 96 52 110 52C122 62 116 84 100 94Z"/>' for a in (0, 90, 180, 270)),
      C(100, 94, 7, "terracota"), pivote(100, 94, 50))
pieza("p-foco",
      R(90, 16, 20, 22, 6, "beige"), R(84, 36, 32, 20, 7, "beige"), C(100, 98, 36, "maiz"), L("M88 76C84 86 86 96 92 104M112 76C116 86 114 96 108 104"))
pieza("p-foco-mov", "".join(f'<path style="fill:none;stroke:{relleno("ambar")};stroke-width:var(--il-w,6);stroke-linecap:round" transform="rotate({a} 100 98)" d="M100 44V30"/>' for a in range(0, 360, 45)), pivote(100, 98, 70))
pieza("p-criadora",
      L("M100 14V46"), P("M100 44Q134 44 150 84H50Q66 44 100 44Z", "coral"),
      P("M64 92H136L164 160H36Z", "maiz"))
pieza("p-cama",
      P("M30 146H170V164H30Z", "ambar"),
      L("M44 138Q52 124 66 134M84 134Q96 120 110 130M128 138Q138 124 154 134"))
pieza("p-reloj", C(100, 100, 56, "blanco"), pto(100, 100, 5), Lc("M100 56V48M100 152V144M56 100H48M152 100H144", "contorno", "calc(var(--il-w,6) * .8)"))
pieza("p-reloj-mov", Lc("M100 100V66", "contorno"), Lc("M100 100L122 112", "contorno"), pivote(100, 100, 40))

# ---------- Instalaciones ----------
pieza("p-galpon",
      P("M100 38L166 88Q170 94 162 94H38Q30 94 34 88Z", "terracota"),
      R(48, 92, 104, 66, 8, "crema"), R(84, 112, 32, 46, 8, "ambar"),
      R(58, 106, 18, 16, 4, "azul"), R(124, 106, 18, 16, 4, "azul"))
pieza("p-botas",
      P("M60 52H88V124Q88 130 94 132L104 138Q110 144 104 152H54Q50 152 50 146V62Q50 52 60 52Z", "verde"),
      P("M112 52H140V124Q140 130 146 132L156 138Q162 144 156 152H106Q102 152 102 146V62Q102 52 112 52Z", "verde"))
pieza("p-malla",
      R(44, 44, 112, 112, 16, "beige"), Rn(58, 58, 84, 84, 8, "crema"),
      Lc("M79 58V142M100 58V142M121 58V142M58 79H142M58 100H142M58 121H142", "contorno", "calc(var(--il-w,6) * .5)"))
pieza("p-estante",
      R(38, 70, 124, 12, 6, "terracota"), R(38, 128, 124, 12, 6, "terracota"), R(46, 70, 12, 96, 6, "ambar"), R(142, 70, 12, 96, 6, "ambar"))

# ---------- Sanidad ----------
pieza("p-vacuna",
      R(84, 34, 32, 20, 7, "terracota"), R(76, 52, 48, 104, 16, "blanco"), Rn(83, 106, 34, 44, 11, "azul"), R(80, 70, 40, 24, 7, "crema"))
pieza("p-frasco",
      R(84, 34, 32, 20, 7, "terracota"),
      P("M88 52H112V66Q140 76 140 102V146Q140 158 128 158H72Q60 158 60 146V102Q60 76 88 66Z", "azul"), R(72, 102, 56, 34, 8, "crema"))
pieza("p-escudo", P("M100 36L152 54Q154 122 100 162Q46 122 48 54Z", "verde"))
pieza("p-palomita", C(100, 100, 58, "verde"), Lc("M72 102L92 122L130 82", "contorno", "calc(var(--il-w,6) * 3)"), Lc("M72 102L92 122L130 82", "crema", "calc(var(--il-w,6) * 1.5)"))
pieza("p-lupa",
      Lc("M114 114L158 158", "contorno", "calc(var(--il-w,6) * 3.6)"), Lc("M114 114L158 158", "terracota", "calc(var(--il-w,6) * 2)"),
      C(88, 88, 44, "crema"), Cn(88, 88, 28, "azul"))
pieza("p-raton",
      L("M144 128Q172 134 168 108"), E(108, 124, 40, 26, "beige"), C(76, 100, 14, "beige"), C(88, 92, 9, "coral"), pto(78, 118, 3.4), Cn(66, 128, 4, "terracota"))
pieza("p-taza",
      P("M130 90Q162 90 160 112Q158 134 130 132V120Q146 120 146 112Q146 102 130 102Z", "blanco"),
      P("M52 80H136V120Q136 156 94 156Q52 156 52 120Z", "blanco"), Rn(60, 84, 68, 12, 6, "verde"))
pieza("p-hoja", P("M50 152C50 98 86 58 150 50C152 114 116 152 50 152Z", "verde"), L("M62 142C88 116 112 92 138 66"))

# ---------- Papeles y avisos ----------
pieza("p-libreta",
      R(54, 36, 92, 128, 14, "blanco"), R(54, 36, 18, 128, 9, "azul"),
      Lc("M88 74H130M88 102H130M88 130H118", "contorno", "calc(var(--il-w,6) * .8)"))
pieza("p-calendario",
      R(46, 52, 108, 104, 16, "blanco"), P("M46 80V68Q46 52 62 52H138Q154 52 154 68V80Z", "terracota"),
      "".join(pto(x, y, 4.4) for x, y in ((74, 108), (100, 108), (126, 108), (74, 134), (100, 134))), L("M74 40V60M126 40V60"))
pieza("p-flecha", P("M44 90H112V64Q112 58 118 62L156 94Q160 100 156 106L118 138Q112 142 112 136V110H44Q38 110 38 100Q38 90 44 90Z", "ambar"))
pieza("p-balanza",
      R(44, 130, 112, 28, 14, "ambar"), R(66, 64, 68, 70, 16, "crema"), C(100, 100, 22, "blanco"))
pieza("p-balanza-mov", Lc("M100 104L100 84", "contorno"), pivote(100, 104, 22))

# ---------- Huevos, nido y pollito ----------
pieza("p-huevo", P("M100 44C124 44 142 80 142 112C142 138 124 156 100 156S58 138 58 112C58 80 76 44 100 44Z", "blanco"))
pieza("p-nido",
      P("M34 104H166Q162 158 100 160Q38 158 34 104Z", "ambar"), L("M44 126Q100 140 156 126"), L("M52 108H148"))
pieza("p-pollito",
      # Cuco: pollito redondo de la misma construcción que Pipa (cuerpo con banda plana, pico de dos tintas)
      P("M56 126C40 92 52 52 88 44C112 40 136 54 148 78C158 84 164 98 154 114C146 140 114 156 88 156C70 156 60 142 56 126Z", "ambar"),
      Pn("M56 126C40 92 52 52 88 44C112 40 136 54 148 78C158 84 164 98 154 114C152 120 150 124 146 128Q100 120 60 132C58 130 57 128 56 126Z", "maiz"),
      L("M56 126C40 92 52 52 88 44C112 40 136 54 148 78C158 84 164 98 154 114C146 140 114 156 88 156C70 156 60 142 56 126Z"),
      P("M98 44C96 32 106 26 114 32C118 22 132 24 132 34C140 36 140 46 134 50Z", "terracota"),
      P("M146 84Q144 74 154 74Q172 76 174 88Q166 96 154 94Q146 92 146 84Z", "coral"),
      pto(130, 74, 5.2), L("M66 108C70 128 92 134 108 120"))


def bloque():
    simbolos = "\n".join(f'    <symbol id="{id}" viewBox="0 0 200 200">{c}</symbol>' for id, c in PIEZAS.items())
    return f"    <!-- piezas de ilustración -->\n{simbolos}\n    <!-- /piezas -->"


def main():
    html = CUERPO.read_text(encoding="utf-8")
    nuevo, n = re.subn(r"[ \t]*<!-- piezas de ilustración -->.*?<!-- /piezas -->", lambda m: bloque(), html, flags=re.S)
    assert n == 1, "no se encontró el bloque de piezas en body.html"
    CUERPO.write_text(nuevo, encoding="utf-8")
    print(f"{len(PIEZAS)} piezas escritas en {CUERPO}")


if __name__ == "__main__":
    main()
