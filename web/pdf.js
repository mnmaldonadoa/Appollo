/* Appollo · Generador de PDF mínimo, sin internet y sin librerías (unos 4 KB).
   Páginas A4 con texto en Helvetica (normal y negrita, codificación WinAnsi: tildes, ñ, ¿ y ¡),
   líneas y rectángulos. Suficiente para los reportes; devuelve los bytes del archivo. */

const A4 = [595.28, 841.89];
const MARGEN = 48;

/* Unicode -> WinAnsi (cp1252). Lo que no existe en WinAnsi se aproxima. */
const ESPECIALES = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '™': 0x99 };
const APROX = { '≈': '~', '−': '-', '×': 'x', '÷': '/', '→': '->', '≥': '>=', '≤': '<=', ' ': ' ', ' ': ' ' };
function winAnsi(texto) {
  const out = [];
  for (const ch of String(texto)) {
    const c = APROX[ch] !== undefined ? APROX[ch] : ch;
    for (const d of c) {
      const cp = d.codePointAt(0);
      if (ESPECIALES[d]) out.push(ESPECIALES[d]);
      else if (cp < 256) out.push(cp);
      else out.push(63); // ?
    }
  }
  return out;
}
const escapar = bytes => bytes.map(b => (b === 40 || b === 41 || b === 92 ? '\\' + String.fromCharCode(b)
  : b < 32 || b > 126 ? '\\' + b.toString(8).padStart(3, '0') : String.fromCharCode(b))).join('');

/* Anchos de Helvetica (1/1000 em) para ASCII; el resto se estima con 556. Sirve para partir líneas. */
const ANCHO = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const ANCHO_NEGRITA = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
const ANCHO_EXTRA = { 0x96: 556, 0x97: 1000, 0x95: 350, 0xb7: 278, 0x85: 1000 };
export function anchoTexto(texto, tam, negrita) {
  const t = negrita ? ANCHO_NEGRITA : ANCHO;
  let w = 0;
  for (const b of winAnsi(texto)) w += b >= 32 && b < 127 ? t[b - 32] : ANCHO_EXTRA[b] || (b >= 0xe0 && !negrita ? 556 : negrita ? 611 : 556);
  return w * tam / 1000;
}
export function partir(texto, ancho, tam, negrita) {
  const lineas = [];
  for (const parrafo of String(texto).split('\n')) {
    let actual = '';
    for (const palabra of parrafo.split(' ')) {
      const prueba = actual ? actual + ' ' + palabra : palabra;
      if (actual && anchoTexto(prueba, tam, negrita) > ancho) { lineas.push(actual); actual = palabra; } else actual = prueba;
    }
    lineas.push(actual);
  }
  return lineas;
}

export class Documento {
  constructor() { this.paginas = []; this.nueva(); }
  nueva() { this.ops = []; this.paginas.push(this.ops); this.y = A4[1] - MARGEN; }
  get anchoUtil() { return A4[0] - 2 * MARGEN; }
  espacio(alto) { if (this.y - alto < MARGEN) this.nueva(); }
  /* Texto con salto de línea automático. color: [r,g,b] de 0 a 1. */
  texto(t, { tam = 12, negrita = false, color = [0.06, 0.09, 0.16], sangria = 0, interlinea = 1.35 } = {}) {
    for (const linea of partir(t, this.anchoUtil - sangria, tam, negrita)) {
      this.espacio(tam * interlinea);
      this.y -= tam * interlinea;
      this.ops.push(`BT /${negrita ? 'F2' : 'F1'} ${tam} Tf ${color.join(' ')} rg ${(MARGEN + sangria).toFixed(2)} ${this.y.toFixed(2)} Td (${escapar(winAnsi(linea))}) Tj ET`);
    }
  }
  /* Fila de dos columnas: etiqueta a la izquierda y valor alineado a la derecha. */
  fila(etiqueta, valor, { tam = 12 } = {}) {
    this.espacio(tam * 1.6);
    this.y -= tam * 1.6;
    const x2 = A4[0] - MARGEN - anchoTexto(valor, tam, true);
    this.ops.push(`BT /F1 ${tam} Tf 0.2 0.25 0.33 rg ${MARGEN} ${this.y.toFixed(2)} Td (${escapar(winAnsi(etiqueta))}) Tj ET`);
    this.ops.push(`BT /F2 ${tam} Tf 0.06 0.09 0.16 rg ${x2.toFixed(2)} ${this.y.toFixed(2)} Td (${escapar(winAnsi(valor))}) Tj ET`);
    this.ops.push(`0.89 0.91 0.94 RG 0.6 w ${MARGEN} ${(this.y - 5).toFixed(2)} m ${A4[0] - MARGEN} ${(this.y - 5).toFixed(2)} l S`);
  }
  separador(alto = 10) { this.espacio(alto); this.y -= alto; }
  rect(x, y, w, h, color) { this.ops.push(`${color.join(' ')} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`); }
  /* Franja de color a todo el ancho con un título encima (cabecera del reporte). */
  franja(titulo, sub, color = [0.086, 0.259, 0.235]) {
    const alto = sub ? 70 : 48;
    this.rect(0, A4[1] - alto, A4[0], alto, color);
    this.ops.push(`BT /F2 20 Tf 1 1 1 rg ${MARGEN} ${(A4[1] - 32).toFixed(2)} Td (${escapar(winAnsi(titulo))}) Tj ET`);
    if (sub) this.ops.push(`BT /F1 12 Tf 1 1 1 rg ${MARGEN} ${(A4[1] - 54).toFixed(2)} Td (${escapar(winAnsi(sub))}) Tj ET`);
    this.y = A4[1] - alto - 16;
  }
  bytes() {
    const objs = [];
    const n = this.paginas.length;
    // 1 catálogo, 2 páginas, 3 F1, 4 F2, luego (página, contenido) por cada página
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    const kids = this.paginas.map((_, i) => `${5 + i * 2} 0 R`).join(' ');
    objs[2] = `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`;
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    this.paginas.forEach((ops, i) => {
      const flujo = ops.join('\n');
      objs[5 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4[0]} ${A4[1]}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`;
      objs[6 + i * 2] = `<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`;
    });
    let s = '%PDF-1.4\n%âãÏÓ\n';
    const pos = [];
    for (let i = 1; i < objs.length; i++) { pos[i] = s.length; s += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
    const xref = s.length;
    s += `xref\n0 ${objs.length}\n0000000000 65535 f \n` + pos.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('');
    s += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 255; // todo el contenido ya es de 1 byte
    return out;
  }
}

export function aBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/* Reporte desde texto: la 1.ª línea va en la franja; «Clave: valor» cortos van como filas; lo demás como párrafo.
   Al final: fecha de creación, versión y aviso del veterinario (si el texto no los trae ya). */
export function pdfDesdeTexto({ titulo, texto }) {
  const d = new Documento();
  const lineas = String(texto || '').split('\n');
  const primera = lineas.shift() || titulo || 'Appollo';
  d.franja('Appollo', primera);
  for (const l of lineas) {
    const m = /^([^:]{2,40}): (.+)$/.exec(l);
    if (!l.trim()) d.separador(8);
    else if (m && m[2].length <= 48) d.fila(m[1], m[2]);
    else d.texto(l);
  }
  const ahora = new Date(), dd = n => String(n).padStart(2, '0');
  d.separador(16);
  d.texto(`Creado el ${dd(ahora.getDate())}/${dd(ahora.getMonth() + 1)}/${ahora.getFullYear()} con Appollo, sin internet.`, { tam: 10, color: [0.2, 0.25, 0.33] });
  const pie = typeof pieVersion === 'function' ? pieVersion() : '';
  if (pie && !texto.includes(pie)) d.texto(pie, { tam: 10, color: [0.2, 0.25, 0.33] });
  if (typeof AVISO_VETERINARIO === 'string' && !texto.includes(AVISO_VETERINARIO)) d.texto(AVISO_VETERINARIO, { tam: 10, color: [0.2, 0.25, 0.33] });
  return d.bytes();
}
