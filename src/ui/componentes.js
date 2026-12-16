/* Appollo · Componentes de interfaz. Cada función devuelve una cadena HTML.
   Todo texto dinámico pasa por esc(); `contenido` de Hoja es HTML ya armado por otros componentes. */

function esc(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* Número con formato local (1.234,5). Lo usa también contar() para que la cifra final coincida. */
/* Peso de un ave en gramos: hasta 999 «950 g»; desde 1000 en kilos con una cifra, «1,1 kg» (1.116 g se leía como 1 g). */
function formatoPeso(g) {
  const n = Number(g);
  if (g === null || g === undefined || g === '' || !Number.isFinite(n)) return '—';
  return n >= 1000 ? formatoNumero(Math.round(n / 100) / 10) + ' kg' : formatoNumero(Math.round(n)) + ' g';
}

function formatoNumero(n, decimales) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '';
  const d = decimales === undefined ? (Number.isInteger(v) ? 0 : Math.min(2, (String(v).split('.')[1] || '').length)) : decimales;
  return v.toLocaleString('es-EC', { minimumFractionDigits: d, maximumFractionDigits: d });
}

/* Ícono del sprite (body.html). Siempre decorativo: el componente lo acompaña con texto. */
function icono(nombre, clase) {
  if (!nombre) return '';
  return `<svg class="ic${clase ? ' ' + esc(clase) : ''}" aria-hidden="true" focusable="false"><use href="#i-${esc(nombre)}"></use></svg>`;
}

/* `datos` opcional: {ruta:'#/x', id:'L1'} -> data-ruta="#/x" data-id="L1" (claves en minúsculas y guiones).
   `clase` opcional: clases extra (p. ej. 'btn-ancho'). */
function Boton({ texto, icono: ic, variante, accion, datos, clase } = {}) {
  const v = ['primario', 'secundario', 'peligro'].includes(variante) ? variante : 'secundario';
  const da = accion !== undefined && accion !== null ? ` data-accion="${esc(accion)}"` : '';
  const dd = datos && typeof datos === 'object' ? Object.keys(datos)
    .filter(k => /^[a-z][a-z0-9-]*$/.test(k) && k !== 'accion' && datos[k] !== undefined && datos[k] !== null)
    .map(k => ` data-${k}="${esc(datos[k])}"`).join('') : '';
  const cl = clase ? ' ' + esc(clase) : '';
  return `<button type="button" class="btn btn-${v}${cl}"${da}${dd}>${icono(ic)}<span class="btn-texto">${esc(texto)}</span></button>`;
}

/* Cabecera común de pantalla (reemplaza a las cabeceras con paisaje): título, subtítulo y, en las subpáginas de Granja,
   Volver (48 px) a la ruta dada. Título, subtítulo y ruta se escapan. */
function cabeceraPantalla({ titulo, sub = '', volver = null } = {}) {
  const v = volver ? `<button type="button" class="pantalla-volver" aria-label="Volver" data-accion="volver" data-ruta="${esc(volver)}">${icono('atras')}</button>` : '';
  return `<header class="pantalla-cab">${v}<h1>${esc(titulo)}</h1>${sub ? `<p class="pantalla-sub">${esc(sub)}</p>` : ''}</header>`;
}

const _ESTADOS = { verde: 'Bien', ambar: 'Revisar', rojo: 'Atención' };

/* Tarjeta de dato. `insignia` opcional: {texto, estado} reemplaza la palabra del chip de estado
   (p. ej. «Sobre el estándar»). `extra` es HTML ya armado (p. ej. una Sparkline) que va bajo la cifra.
   `clase`: clases extra del <article>. Con ícono e ilustración a la vez, manda el ícono (las tarjetas de datos usan íconos). */
function Tarjeta({ titulo, cifra, unidad, estado, icono: ic, ilustracion: il, pie, insignia, extra, clase } = {}) {
  const ins = insignia && Object.prototype.hasOwnProperty.call(_ESTADOS, insignia.estado) ? insignia : null;
  const est = ins ? ins.estado : Object.prototype.hasOwnProperty.call(_ESTADOS, estado) ? estado : '';
  const num = typeof cifra === 'number' && Number.isFinite(cifra);
  const valor = num ? formatoNumero(cifra) : esc(cifra === undefined || cifra === null ? '—' : cifra);
  const cab = ic ? `<span class="tarjeta-icono">${icono(ic)}</span>` : il && typeof Ilustracion === 'function' ? `<span class="tarjeta-il">${Ilustracion(il, { tamano: 'mini' })}</span>` : '';
  return `<article class="tarjeta${est && !ins ? ' tarjeta-' + est : ''}${clase ? ' ' + esc(clase) : ''}">
  <header class="tarjeta-cab">${cab}<h3 class="tarjeta-titulo">${esc(titulo)}</h3>${est ? `<span class="chip chip-${est}"><span class="chip-punto" aria-hidden="true"></span>${esc(ins ? ins.texto : _ESTADOS[est])}</span>` : ''}</header>
  <p class="tarjeta-valor"><span class="tarjeta-cifra num"${num ? ` data-cifra="${cifra}"` : ''}>${valor}</span>${unidad ? ` <span class="tarjeta-unidad">${esc(unidad)}</span>` : ''}</p>${extra || ''}${pie ? `
  <p class="tarjeta-pie">${esc(pie)}</p>` : ''}
</article>`;
}

function Contador({ id, valor, min, max, paso, etiqueta } = {}) {
  const p = Number(paso) > 0 ? Number(paso) : 1;
  const attr = (n, v) => (v === undefined || v === null || !Number.isFinite(Number(v)) ? '' : ` ${n}="${esc(Number(v))}"`);
  const v = Number.isFinite(Number(valor)) ? Number(valor) : 0;
  const de = esc(id);
  const pt = formatoNumero(p);
  return `<div class="contador" data-contador="${de}">
  <button type="button" class="contador-btn contador-menos" data-accion="contador-menos" data-para="${de}" aria-label="Restar ${pt}"><span aria-hidden="true">−</span></button>
  <input class="contador-valor num" id="${de}" type="number" inputmode="${Number.isInteger(p) ? 'numeric' : 'decimal'}" value="${esc(v)}"${attr('min', min)}${attr('max', max)} step="${esc(p)}" aria-label="${esc(etiqueta || 'Cantidad')}">
  <button type="button" class="contador-btn contador-mas" data-accion="contador-mas" data-para="${de}" aria-label="Sumar ${pt}"><span aria-hidden="true">+</span></button>
</div>`;
}

/* Suma o resta un paso al Contador `id` respetando min/max; devuelve el nuevo valor. */
function ajustarContador(id, signo) {
  const el = document.getElementById(id);
  if (!el) return null;
  const p = Number(el.step) > 0 ? Number(el.step) : 1;
  const dec = (String(p).split('.')[1] || '').length;
  let v = (Number(el.value) || 0) + (signo < 0 ? -p : p);
  if (el.min !== '' && v < Number(el.min)) v = Number(el.min);
  if (el.max !== '' && v > Number(el.max)) v = Number(el.max);
  el.value = v.toFixed(dec);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return Number(el.value);
}

let _hojaN = 0;
function Hoja({ titulo, contenido } = {}) {
  const tid = 'hoja-t-' + (++_hojaN);
  return `<div class="hoja-capa" data-hoja>
  <div class="hoja-fondo" data-accion="cerrar-hoja" aria-hidden="true"></div>
  <section class="hoja" role="dialog" aria-modal="true" aria-labelledby="${tid}">
    <div class="hoja-asa" aria-hidden="true"></div>
    <header class="hoja-cab"><h2 class="hoja-titulo" id="${tid}">${esc(titulo)}</h2>${Boton({ texto: 'Cerrar', variante: 'secundario', accion: 'cerrar-hoja' })}</header>
    <div class="hoja-cuerpo">${contenido || ''}</div>
  </section>
</div>`;
}

function Esqueleto(n) {
  const k = n === undefined ? 1 : Math.max(0, Math.floor(Number(n) || 0));
  let b = '';
  for (let i = 0; i < k; i++) b += `<div class="esqueleto-bloque" aria-hidden="true"></div>`;
  // Pipa trota en su sitio mientras llega la pantalla (decorativa: el texto «Cargando…» es para el lector de pantalla).
  const pipa = k > 0 && typeof MascotaSvg === 'function' ? `<span class="esqueleto-pipa" aria-hidden="true">${MascotaSvg({ estado: 'cargando', tamano: 72, decorativa: true })}</span>` : '';
  return `<div class="esqueleto" role="status"><span class="solo-lector">Cargando…</span>${pipa}${b}</div>`;
}

/* Aviso fijo «no reemplaza al veterinario» (texto en data.js). `pie`: añade la versión y la fecha de los datos. */
function AvisoVeterinario({ pie } = {}) {
  return `<div class="plan-aviso plan-aviso-suave aviso-vet" role="note">${icono('info')}<span>${esc(AVISO_VETERINARIO)}${pie ? `<br><span class="aviso-vet-pie">${esc(pieVersion())}</span>` : ''}</span></div>`;
}

/* «Guardar PDF»: también en la app instalada. `accion` es la de la vista, que arma el texto y llama a guardarPDF(). */
function BotonPDF(accion) {
  return Boton({ texto: 'Guardar PDF', icono: 'libro', variante: 'secundario', accion, clase: 'btn-ancho' });
}
/* Crea el PDF sin internet (web/pdf.js) y lo comparte (APK) o lo descarga (navegador). Avisa el resultado. */
async function guardarPDF({ titulo, texto, nombre }) {
  try {
    const r = await AppolloUI.pdfDeTexto({ titulo, texto, nombre });
    if (r === 'descargado') App.toast('PDF guardado en Descargas');
    else if (r === 'compartido') App.toast('PDF listo');
  } catch (e) { App.toast('No se pudo crear el PDF. Usa «Copiar».'); }
}
