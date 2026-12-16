/* Appollo · Biblioteca de ilustraciones, sistema «Modern Retro-Chunky» (docs/ilustracion-retro-chunky.md).
   Los objetos p-* viven una sola vez en el sprite de body.html (los genera tools/gen_piezas.py; lienzo 200x200, centrados en
   100,100) y las aves salen de ui/personajes.js. Las escenas componen un personaje y uno o dos objetos sobre una tarjeta de
   fondo plano. Todo con la paleta de variables --rc-*, contorno marrón parejo (--il-w, que fija cada escena) y color plano.
   Sin ids: dos ilustraciones en la misma pantalla no se pisan. Sin dosis, sin texto, sin humor en lo serio: cada escena
   muestra el concepto de forma literal y serena. ilustracionDe() es el ÚNICO mapeo de datos de la app (registros, alertas,
   labores, recomendaciones…) a escenas. El movimiento (clases rc-*) lo define styles.css y se apaga con «reducir movimiento»
   y con el interruptor de Animaciones. */

const _TAMANOS = { mini: 48, media: 96, grande: 160 };
const _ANCHO_TRAZO = { mini: 8, media: 6, grande: 5 };   // contorno en unidades de la escena (200): se ve parejo en cada tamaño
const _r = n => Math.round(n * 100) / 100;

/* Estilo de cada genética: colores de la paleta, cresta, cola y proporción [ancho, alto]. Las aves comparten el cuerpo de Pipa;
   se distinguen por color y proporción, nunca por anatomía realista ni logos. */
const ESTILO_GENETICA = {
  'hyline-brown': { cuerpo: 'ambar', sombra: 'coral', ala: 'ambar', cresta: 'terracota' },
  'lohmann-brown': { cuerpo: 'ambar', sombra: 'coral', ala: 'ambar', cresta: 'terracota', colaAlta: true },
  'isa-brown': { cuerpo: 'ambar', sombra: 'coral', ala: 'maiz', cresta: 'terracota' },
  'hisex-brown': { cuerpo: 'ambar', sombra: 'coral', ala: 'ambar', cresta: 'coral', escala: [0.92, 0.92] },
  'lohmann-lsl': { cuerpo: 'blanco', sombra: 'beige', ala: 'blanco', cresta: 'coral', crestaTipo: 'grande' },
  'cobb500': { cuerpo: 'blanco', sombra: 'beige', ala: 'blanco', cresta: 'terracota', crestaTipo: 'chica', escala: [1.1, 0.95] },
  'ross308': { cuerpo: 'blanco', sombra: 'beige', ala: 'beige', cresta: 'terracota', crestaTipo: 'chica', escala: [1.16, 0.98], pata: 'ambar' },
  'campero': { cuerpo: 'ambar', sombra: 'coral', ala: 'coral', cresta: 'terracota', crestaTipo: 'grande', escala: [0.92, 1.05] },
  'rhode-island': { cuerpo: 'terracota', sombra: 'coral', ala: 'terracota', cresta: 'coral', pico: 'ambar', pico2: 'ambar' },
  'plymouth-rock': { cuerpo: 'beige', sombra: 'crema', ala: 'beige', cresta: 'coral', barrado: 'blanco' },
  'criolla': { cuerpo: 'maiz', sombra: 'ambar', ala: 'ambar', cresta: 'terracota', colaAlta: true, escala: [0.95, 1.04] },
};
const _AVE_GENERICA = { cuerpo: 'crema', sombra: 'beige', ala: 'crema', cresta: 'terracota' };

/* <use> de un objeto centrado en (x, y) con escala s. o: { sy (escala vertical relativa), giro (espejo), rot (grados),
   mov (partes que se mueven: [[idDeLaParte, clase]]), clase (clase rc-* para animar el objeto entero), w (contorno) }.
   El contorno se corrige por la escala para verse igual de grueso en todas las piezas de la escena. */
let _anchoEscena = 6;
function _pieza(id, x, y, s = 1, o = {}) {
  const sy = s * (o.sy || 1), sx = o.giro ? -s : s;
  const tx = _r(x - 100 * sx), ty = _r(y - 100 * sy);
  const w = _r((o.w || _anchoEscena) / s);
  const rot = o.rot ? ` rotate(${o.rot} 100 100)` : '';
  const uso = ref => `<use href="#${ref}" width="200" height="200" style="--il-w:${w}" transform="translate(${tx} ${ty}) scale(${_r(sx)} ${_r(sy)})${rot}"/>`;
  const partes = uso(id) + (o.mov || []).map(([ref, clase]) => `<g class="rc-mov ${clase}">${uso(ref)}</g>`).join('');
  return o.clase ? `<g class="${o.clase}">${partes}</g>` : partes;
}

/* Ave de pie centrada en (x, y) con escala s (1 = 120 de alto). est: id de personaje ('pipa', 'teodoro', 'tecla', 'bruno',
   'cuco') o un estilo de genética. o: { expr, abierto, ala, w }. */
function _ave(est, x, y, s, o) {
  const op = o && typeof o === 'object' ? o : {};
  const previo = _pjAncho; _pjAncho = op.w || _anchoEscena;
  const g = _pjEn(est || 'pipa', x, y, s, op);
  _pjAncho = previo;
  return g;
}

/* Escenas: fondo sólido, a lo más un personaje y uno o dos objetos en tamaño normal.
   ave: [x, y, s]; pj: personaje (por omisión Pipa); expr: gesto; abierto: pico abierto; anim: movimiento (clase rc-a-<anim>);
   piezas: [id, x, y, s, opciones?]. */
const _IZQ = [62, 104, 0.8], _DER = [146, 122, 0.6];
const _E = (fondo, titulo, ave, piezas = [], extra = {}) => ({ fondo, titulo, ave, piezas, ...extra });
const ESCENAS = {
  /* Manejo */
  'man-agua': _E('cielo', 'Pipa junto al bebedero', _IZQ, [['p-bebedero', ..._DER], ['p-gota', 142, 56, 0.26, { clase: 'rc-cae' }]], { expr: 'feliz', anim: 'beber' }),
  'man-alimento': _E('menta', 'Pipa junto al comedero', _IZQ, [['p-comedero', ..._DER]], { expr: 'feliz', abierto: true, anim: 'comer' }),
  'man-cambio-fase': _E('menta', 'Cambio de alimento según la fase', null, [['p-saco', 58, 120, 0.46], ['p-flecha', 102, 116, 0.3, { clase: 'rc-empuja' }], ['p-saco', 148, 106, 0.66]]),
  'man-temperatura': _E('durazno', 'Pipa junto al termómetro', _IZQ, [['p-termometro', ..._DER, { mov: [['p-termometro-mov', 'rc-sube']] }]], { expr: 'atento', anim: 'quieta' }),
  'man-humedad': _E('cielo', 'Gota de agua sobre la cama de viruta', null, [['p-cama', 100, 104, 1], ['p-gota', 100, 82, 0.6, { clase: 'rc-cae' }]]),
  'man-ventilacion': _E('cielo', 'Pipa junto al ventilador', _IZQ, [['p-ventilador', ..._DER, { mov: [['p-ventilador-mov', 'rc-gira']] }]], { expr: 'feliz', anim: 'quieta' }),
  'man-luz': _E('lila', 'Pipa bajo un foco encendido', [100, 132, 0.66], [['p-foco', 100, 52, 0.62, { mov: [['p-foco-mov', 'rc-pulsa']] }]], { expr: 'atento', anim: 'quieta' }),
  'man-densidad': _E('menta', 'Aves con espacio dentro del galpón', null, [['p-galpon', 100, 96, 0.96]], { grupo: [[62, 148, 0.34], [100, 150, 0.34], [138, 148, 0.34]], anim: 'quieta' }),
  'man-bioseguridad': _E('salvia', 'Pipa junto a las botas del galpón', _IZQ, [['p-botas', 146, 122, 0.6, { clase: 'rc-pop' }]], { expr: 'atento', anim: 'quieta' }),
  'man-cama': _E('durazno', 'Pipa junto al rastrillo y la cama seca', _IZQ, [['p-cama', 146, 130, 0.5], ['p-rastrillo', 146, 100, 0.56, { clase: 'rc-frota' }]], { expr: 'feliz', anim: 'quieta' }),
  'man-recoger-huevos': _E('crema', 'Pipa con la canasta de huevos', _IZQ, [['p-huevo', 138, 104, 0.22], ['p-huevo', 156, 106, 0.22], ['p-canasta', 146, 122, 0.58, { clase: 'rc-pop' }]], { expr: 'feliz', anim: 'quieta' }),
  'man-limpieza': _E('cielo', 'Pipa limpia el bebedero', _IZQ, [['p-bebedero', 144, 128, 0.52], ['p-cepillo', 146, 84, 0.54, { rot: -18, clase: 'rc-frota' }]], { expr: 'atento', anim: 'quieta' }),
  'man-llegada': _E('durazno', 'Pollitos bajo la criadora', null, [['p-criadora', 100, 84, 0.86], ['p-pollito', 74, 144, 0.4, { clase: 'rc-salta' }], ['p-pollito', 126, 144, 0.4, { clase: 'rc-salta rc-salta-2' }]]),
  'man-seleccion': _E('cielo', 'Pipa sobre la balanza', [100, 81, 0.58], [['p-balanza', 100, 138, 0.6, { mov: [['p-balanza-mov', 'rc-aguja']] }]], { expr: 'atento', anim: 'quieta' }),
  'man-registros': _E('crema', 'Libreta de registros', null, [['p-libreta', 100, 100, 0.84, { clase: 'rc-pop' }]]),
  'man-vitaminas': _E('menta', 'Vitaminas en el agua de bebida', null, [['p-bebedero', 96, 110, 0.8], ['p-gota', 150, 58, 0.32, { clase: 'rc-cae' }]]),
  /* Sanidad (sin dosis ni cantidades) */
  'san-vacuna': _E('cielo', 'Tecla con el frasco de vacuna', [62, 104, 0.78], [['p-vacuna', 146, 120, 0.6]], { pj: 'tecla', libreta: false, expr: 'atento', anim: 'quieta' }),
  'san-desparasitacion': _E('salvia', 'Tecla junto a un frasco cerrado', [62, 104, 0.78], [['p-frasco', 146, 120, 0.6]], { pj: 'tecla', libreta: false, expr: 'atento', anim: 'quieta' }),
  'san-remedio-casero': _E('salvia', 'Hierbas en una taza', null, [['p-taza', 94, 112, 0.78], ['p-hoja', 150, 66, 0.36, { clase: 'rc-pop' }]]),
  'san-quimico': _E('lila', 'Frasco con su etiqueta', null, [['p-frasco', 100, 102, 0.84, { clase: 'rc-pop' }]]),
  'san-retiro': _E('coral', 'Huevos en espera junto a un reloj', null, [['p-huevo', 66, 132, 0.2], ['p-huevo', 86, 131, 0.2], ['p-nido', 76, 132, 0.52], ['p-reloj', 146, 78, 0.42, { mov: [['p-reloj-mov', 'rc-gira-lento']] }]]),
  'san-plagas': _E('crema', 'Malla en la ventana', null, [['p-malla', 96, 90, 0.74], ['p-raton', 146, 152, 0.4, { clase: 'rc-empuja' }]]),
  /* Registrar */
  'reg-mortalidad': _E('crema', 'Pipa con su libreta', [62, 104, 0.8], [['p-libreta', 146, 114, 0.6]], { expr: 'serio', anim: 'serena' }),
  'reg-alimento': _E('menta', 'Saco de alimento', null, [['p-saco', 100, 104, 0.82, { clase: 'rc-pop' }]]),
  'reg-huevos': _E('durazno', 'Huevos en el nido', null, [['p-huevo', 76, 132, 0.28], ['p-huevo', 100, 128, 0.3, { clase: 'rc-pop' }], ['p-huevo', 124, 132, 0.28], ['p-nido', 100, 132, 0.76]]),
  'reg-peso': _E('cielo', 'Pipa en la balanza', [100, 81, 0.58], [['p-balanza', 100, 138, 0.6, { mov: [['p-balanza-mov', 'rc-aguja']] }]], { expr: 'atento', anim: 'quieta' }),
  'reg-vacuna': _E('cielo', 'Vacuna aplicada', null, [['p-vacuna', 94, 104, 0.8], ['p-gota', 150, 60, 0.3, { clase: 'rc-cae' }]]),
  'reg-sanidad': _E('salvia', 'Pipa protegida', _IZQ, [['p-escudo', 146, 118, 0.58, { clase: 'rc-pop' }]], { expr: 'feliz', anim: 'quieta' }),
  'reg-venta': _E('menta', 'Huevos y libreta de ventas', null, [['p-libreta', 124, 100, 0.62], ['p-huevo', 62, 134, 0.28, { clase: 'rc-pop' }], ['p-huevo', 86, 138, 0.28]]),
  /* Estados */
  'est-bienvenida': _E('menta', 'Pipa y Cuco frente al galpón', [58, 124, 0.68], [['p-galpon', 122, 80, 0.64], ['p-pollito', 138, 152, 0.34, { clase: 'rc-salta' }]], { expr: 'feliz', anim: 'saludar' }),
  'est-sin-lotes': _E('cielo', 'Galpón esperando a sus aves', null, [['p-galpon', 96, 94, 0.88], ['p-pollito', 156, 152, 0.3, { clase: 'rc-salta' }]]),
  'est-sin-alertas': _E('salvia', 'Pipa tranquila, todo en orden', _IZQ, [['p-escudo', 146, 118, 0.58], ['p-palomita', 146, 114, 0.28]], { expr: 'feliz', anim: 'quieta' }),
  'est-sin-inventario': _E('crema', 'Estante con un saco', null, [['p-estante', 100, 100, 0.9], ['p-saco', 100, 109, 0.35, { clase: 'rc-pop' }]]),
  'est-sin-registros': _E('crema', 'Libreta abierta', null, [['p-libreta', 100, 100, 0.8, { clase: 'rc-pop' }]]),
  'est-exito': _E('crema', 'Listo', [62, 106, 0.8], [['p-palomita', 146, 112, 0.5, { clase: 'rc-pop' }]], { expr: 'celebrando', anim: 'celebrar' }),
  'est-deshacer': _E('crema', 'Se deshizo el cambio', null, [['p-flecha', 100, 100, 0.84, { giro: true, clase: 'rc-empuja' }]]),
  /* Alertas */
  'al-mortalidad': _E('coral', 'Pipa con su libreta', [62, 104, 0.8], [['p-libreta', 146, 114, 0.6]], { expr: 'serio', anim: 'serena' }),
  'al-sin-registro': _E('durazno', 'Pipa junto a la libreta de registros', _IZQ, [['p-libreta', 146, 114, 0.6]], { expr: 'atento', anim: 'quieta' }),
  'al-postura': _E('durazno', 'Pipa junto a un nido con un huevo', _IZQ, [['p-huevo', 146, 148, 0.22], ['p-nido', 146, 150, 0.52]], { expr: 'atento', anim: 'quieta' }),
  'al-vacuna': _E('cielo', 'Vacuna y calendario', null, [['p-vacuna', 74, 110, 0.62, { clase: 'rc-pop' }], ['p-calendario', 142, 94, 0.48]]),
  'al-retiro': _E('coral', 'Huevos en espera junto a un reloj', null, [['p-huevo', 66, 132, 0.2], ['p-huevo', 86, 131, 0.2], ['p-nido', 76, 132, 0.52], ['p-reloj', 146, 78, 0.42, { mov: [['p-reloj-mov', 'rc-gira-lento']] }]]),
  'al-etiqueta': _E('durazno', 'Frasco y lupa para leer la etiqueta', null, [['p-frasco', 84, 106, 0.72], ['p-lupa', 142, 132, 0.44, { clase: 'rc-busca' }]]),
  'al-fase': _E('menta', 'Cambio de alimento según la fase', null, [['p-saco', 58, 120, 0.46], ['p-flecha', 102, 116, 0.3, { clase: 'rc-empuja' }], ['p-saco', 148, 106, 0.66]]),
  'al-inventario': _E('durazno', 'Saco de alimento casi vacío', null, [['p-saco', 100, 124, 0.76, { sy: 0.7, clase: 'rc-pop' }]]),
  'al-respaldo': _E('cielo', 'Libreta de registros guardada a salvo', [62, 104, 0.78], [['p-libreta', 146, 114, 0.6]], { pj: 'tecla', libreta: false, expr: 'atento', anim: 'quieta' }),
  'al-plan': _E('lila', 'Don Teodoro junto a su lista de tareas', [60, 104, 0.74], [['p-libreta', 146, 114, 0.6]], { pj: 'teodoro', expr: 'atento', anim: 'quieta' }),
};
/* Genéticas: el ave grande y, en las que ponen, un huevo a sus pies. Fondo según el tipo. */
const _FONDO_TIPO = { postura: 'menta', carne: 'cielo', doble: 'lila', criolla: 'durazno' };
for (const g of (typeof GENETICAS !== 'undefined' ? GENETICAS : [])) {
  ESCENAS['gen-' + g.id] = _E(_FONDO_TIPO[g.tipo] || 'crema', 'Ave ' + g.nombre, [96, 102, 0.92], g.tipo === 'carne' ? [] : [['p-huevo', 162, 160, 0.2]], { genetica: g.id, expr: 'feliz', anim: 'quieta' });
}
ESCENAS['gen-generica'] = _E('crema', 'Ave', [100, 102, 0.92], [], { genetica: null, generica: true });

function _estiloAve(sc, genetica) {
  if (genetica && ESTILO_GENETICA[genetica]) return ESTILO_GENETICA[genetica];
  if (sc.generica) return _AVE_GENERICA;
  if (sc.genetica && ESTILO_GENETICA[sc.genetica]) return ESTILO_GENETICA[sc.genetica];
  return sc.pj || 'pipa';
}

/* Ilustracion(clave, { tamano: 'mini'|'media'|'grande', genetica, decorativa = true, titulo, animar = true }) -> '<svg …>'.
   Decorativa (junto a un texto que ya dice lo mismo): aria-hidden. Si no: role="img" con <title>.
   Las medianas y grandes llevan rc-vivo (y rc-a-<anim>): styles.css las anima; las mini se quedan quietas salvo con vivo: true (el aviso del toast). */
function Ilustracion(clave, { tamano = 'media', genetica = null, decorativa = true, titulo = null, animar = true, vivo: vivoMini = false } = {}) {
  const k = Object.prototype.hasOwnProperty.call(ESCENAS, clave) ? clave : 'est-exito';
  const sc = ESCENAS[k];
  const t = _TAMANOS[tamano] ? tamano : 'media', px = _TAMANOS[t];
  const est = _estiloAve(sc, genetica);
  _anchoEscena = _ANCHO_TRAZO[t];
  // Orden: fondo, objetos y al final las aves (así el ave queda sobre la balanza o el galpón).
  const objetos = sc.piezas.map(p => _pieza(p[0], p[1], p[2], p[3], p[4])).join('');
  const op = { expr: sc.expr, abierto: sc.abierto, libreta: sc.libreta };
  // En un grupo solo se mueve el ave del centro (a lo más 2 movimientos continuos por escena); las demás se quedan quietas.
  const aves = sc.grupo ? sc.grupo.map(([x, y, s], i) => { const g = _ave(est, x, y, s, op); return i === 1 ? g : `<g class="rc-quieto">${g}</g>`; }).join('')
    : (sc.ave ? _ave(est, sc.ave[0], sc.ave[1], sc.ave[2], op) : '');
  _anchoEscena = 6;
  const a11y = decorativa ? 'aria-hidden="true" focusable="false"' : 'role="img" focusable="false"';
  const tit = decorativa ? '' : `<title>${esc(titulo || sc.titulo)}</title>`;
  const vivo = animar && (t !== 'mini' || vivoMini) ? ` rc-vivo${sc.anim ? ' rc-a-' + sc.anim : ''}` : '';
  return `<svg class="il il-${t}${vivo}" viewBox="0 0 200 200" width="${px}" height="${px}" ${a11y}>${tit}`
    + `<rect width="200" height="200" rx="40" style="fill:var(--il-fondo-${sc.fondo})"/>${objetos}${aves}</svg>`;
}

/* Mapeo de datos de la app a escenas. Devuelve siempre una clave de ESCENAS (con respaldo por contexto). */
const _MAPEO = {
  categoriaPlan: { alimento: 'man-alimento', ambiente: 'man-temperatura', seleccion: 'man-seleccion', limpieza: 'man-bioseguridad', agua: 'man-agua',
    registros: 'man-registros', plagas: 'san-plagas', mortalidad: 'reg-mortalidad', llegada: 'man-llegada', quimico: 'san-quimico', vacuna: 'san-vacuna' },
  recomendacion: { alim: 'man-alimento', temp: 'man-temperatura', hum: 'man-humedad', agua: 'man-agua', vit: 'man-vitaminas', vac: 'san-vacuna',
    san: 'man-bioseguridad', casero: 'san-remedio-casero', quim: 'san-quimico' },
  itemRecomendacion: { t_vent: 'man-ventilacion', t_luz: 'man-luz', a_fase: 'man-cambio-fase', s_desp: 'san-desparasitacion', s_peso: 'man-seleccion', s_bio: 'man-bioseguridad' },
  inventario: { alimento: 'man-alimento', vacuna: 'san-vacuna', medicamento: 'san-quimico', otro: 'man-registros' },
  bienvenida: { postura: 'gen-hyline-brown', carne: 'gen-ross308', ambas: 'gen-rhode-island' },
};
/* Labores del catálogo (src/catalogo.js) -> escena. Orden: la primera regla que calza gana. false = esa labor no se ilustra a propósito
   (el despique es una práctica discutible que un veterinario debe validar antes de dibujarla). */
const _TAREAS = [
  [/^sel-pico/, false],
  [/^(lle-cama|lim-cama)$/, 'man-cama'],
  [/^(lle-temperatura|lle-precalentar|amb-temperatura)/, 'man-temperatura'],
  [/^(lle-lineas-agua|agua-bebederos|agua-purga|lim-vacio|qui-desinfeccion)/, 'man-limpieza'],
  [/^agua-cloro/, 'san-vacuna'],
  [/^(lle-tetinas|lle-buche|agua-analisis)/, 'man-agua'],
  [/^amb-ventilacion/, 'man-ventilacion'],
  [/^amb-luz/, 'man-luz'],
  [/^amb-nidos$/, 'reg-huevos'],
  [/^amb-circulos/, 'man-llegada'],
  [/^amb-(galpon-completo|perchas|no-manipular|traslado|pastoreo)/, 'man-densidad'],
  [/^lle-retiro/, 'san-retiro'],
  [/^lle-mortalidad/, 'reg-mortalidad'],
  [/^ali-peso|^sel-(diaria|clasificar|machos|emplume)|^reg-peso/, 'man-seleccion'],
  [/^ali-(hl|loh|isa|ross|cobb)-/, 'man-cambio-fase'],
  [/^(ali-|lle-alimento)/, 'man-alimento'],
  [/^lim-/, 'man-bioseguridad'],
  [/^qui-(roedores|moscas|larvicida|escarabajos)|^pla-/, 'san-plagas'],
  [/^qui-/, 'san-desparasitacion'],
  [/^reg-recoger-huevos/, 'man-recoger-huevos'],
  [/^reg-/, 'man-registros'],
  [/^mor-/, 'reg-mortalidad'],
];
/* Escena de una labor del catálogo (o null si no la hay propia, false si no debe ilustrarse): primero por su id y, si no calza, por su categoría. */
function _escenaDeTarea(id, categoria) {
  for (const [re, k] of _TAREAS) if (re.test(String(id))) return k;
  return categoria ? _MAPEO.categoriaPlan[categoria] || null : null;
}

const _PREFIJO = { registro: 'reg-', alerta: 'al-', estado: 'est-', genetica: 'gen-' };
const _RESPALDO = { registro: 'man-registros', alerta: 'al-plan', estado: 'est-exito', genetica: 'gen-generica', categoriaPlan: 'man-registros',
  recomendacion: 'man-registros', itemRecomendacion: 'man-registros', inventario: 'man-registros', bienvenida: 'gen-generica', tarea: 'man-registros' };

function ilustracionDe(contexto, id, respaldo) {
  const existe = k => typeof k === 'string' && Object.prototype.hasOwnProperty.call(ESCENAS, k);
  let k = null;
  if (contexto === 'tarea') k = _escenaDeTarea(id, respaldo);
  else if (_PREFIJO[contexto] && id !== undefined && id !== null) k = _PREFIJO[contexto] + id;
  else if (_MAPEO[contexto]) k = _MAPEO[contexto][id];
  if (existe(k)) return k;
  if (existe(respaldo)) return respaldo;
  return _RESPALDO[contexto] || 'est-exito';
}

/* Tarjeta para elegir una genética (Nuevo lote y Planificar): el ave a la izquierda, nombre, tipo y rasgo.
   `extra`: HTML ya armado que se agrega al final (p. ej. los datos del Planificador). */
function TarjetaGenetica({ g, elegida = false, accion, clase = '', extra = '' } = {}) {
  const k = ilustracionDe('genetica', g.id);
  const tipo = typeof TIPOS !== 'undefined' && TIPOS[g.tipo] ? TIPOS[g.tipo].corto : g.tipo;
  return `<button type="button" class="gen-opcion tg${elegida ? ' tg-elegida' : ''}${clase ? ' ' + esc(clase) : ''}" data-accion="${esc(accion)}" data-id="${esc(g.id)}" aria-pressed="${elegida ? 'true' : 'false'}">
  <span class="tg-ave" data-il="${k}">${Ilustracion(k, { tamano: 'media' })}</span>
  <span class="tg-texto"><span class="gen-cab"><b class="gen-nombre">${esc(g.nombreElegir || g.nombre)}</b><span class="gen-tipo gen-tipo-${esc(g.tipo)}">${esc(tipo)}</span></span>
  ${g.facil ? `<span class="gen-facil">${esc(g.facil)}</span>` : ''}<span class="gen-desc">${esc(g.rasgo)}${g.origen ? ' · ' + esc(g.origen) : ''}</span>${extra}</span></button>`;
}

/* Escena que acompaña a una tarea de Hoy (null: ninguna a propósito, p. ej. el despique). Solo mira el dato; la usan Hoy y el resumen del widget. */
const _ALERTA_ESCENA = { mortalidad: 'al-mortalidad', retiro: 'al-retiro', etiqueta: 'al-etiqueta', inventario: 'al-inventario',
  postura: 'al-postura', respaldo: 'al-respaldo', 'sin-registro': 'al-sin-registro', vacuna: 'al-vacuna', fase: 'al-fase' };
function escenaDeTareaHoy(t, datos) {
  if (t.tipo === 'registro' && t.registro) return ilustracionDe('registro', t.registro === 'muertes' ? 'mortalidad' : t.registro);
  if (t.vacunaId) return 'san-vacuna';
  if (t.tareaId) {
    const pt = (datos.planTareas || []).find(x => x.id === t.tareaId);
    if (pt && tieneIlustracion('tarea', pt.catalogoId || '', pt.categoria)) return ilustracionDe('tarea', pt.catalogoId || '', pt.categoria);
    return null;
  }
  if (t.tipo === 'alerta') {
    const clave = Object.keys(_ALERTA_ESCENA).find(k => t.id === k || t.id.indexOf(k + '-') === 0 || (k === 'etiqueta' && t.id.indexOf('etiqueta-') === 0));
    return clave ? _ALERTA_ESCENA[clave] : null;
  }
  return null;
}

/* true si el dato tiene una escena propia en el mapeo (no un respaldo). Sirve para poner la mini solo donde aporta. */
function tieneIlustracion(contexto, id, categoria) {
  if (contexto === 'tarea') return !!_escenaDeTarea(id, categoria);
  return !!(_MAPEO[contexto] && Object.prototype.hasOwnProperty.call(_MAPEO[contexto], id));
}
