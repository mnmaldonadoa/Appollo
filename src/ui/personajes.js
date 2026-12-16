/* Appollo · Personajes del sistema «Modern Retro-Chunky».
   Todos salen del mismo cuerpo que Pipa, el pollito amarillo de la ilustración original: de perfil, cuerpo y cabeza en un
   solo bloque, pico grande de dos piezas, ojo ovalado vertical, patas gruesas en L, ala con arco y una banda de sombra plana.
   Lo que cambia de un personaje a otro es el color, la cresta, las proporciones y los accesorios; la anatomía no.
   Reglas (docs/ilustracion-retro-chunky.md): contorno marrón de grosor parejo (--il-w, en unidades de la escena), solo los
   10 colores de la paleta (variables --rc-*), color plano sin degradados ni brillos, una sola sombra pequeña de apoyo.
   Coordenadas propias: Pipa ocupa x 85–640 e y 85–790. Cada parte lleva una clase rc-* para animarla desde styles.css
   (nada se anima aquí; <html data-animar="no"> y «reducir movimiento» lo apagan todo). */

const _PJ_CX = 362, _PJ_CY = 437, _PJ_K = 0.17;   // centro del ave y factor: escala 1 = 120 unidades de alto en la escena
let _pjAncho = 6;                                  // grosor del contorno, en unidades de la escena (lo fija Ilustracion)

const _pjF = (c, extra = '') => `style="fill:var(--rc-${c});${_PJ_TRAZO}${extra}"`;
const _PJ_TRAZO = 'stroke:var(--rc-contorno);stroke-width:var(--il-w,6);stroke-linejoin:round;stroke-linecap:round;';
const _pjL = (extra = '') => `style="fill:none;${_PJ_TRAZO}${extra}"`;
const _pjT = (d, c) => `<path ${_pjF(c)} d="${d}"/>`;

/* Silueta única (cuerpo, cabeza y cola) y la parte alta de la misma, que deja abajo una banda plana de sombra. */
const _PJ_SIL = 'M345 188 L535 180 Q588 178 588 235 L588 440 Q590 560 560 615 Q535 693 455 696 L262 696 '
  + 'C190 692 130 620 108 530 C96 500 82 468 96 448 C80 430 82 405 100 400 C98 372 125 345 150 350 '
  + 'C175 352 205 385 218 404 L298 402 L300 235 Q300 190 345 188Z';
const _PJ_ALTA = 'M345 188 L535 180 Q588 178 588 235 L588 440 Q590 560 560 615 Q350 640 151 626.2 C131.7 599.1 116.8 566 108 530 '
  + 'C96 500 82 468 96 448 C80 430 82 405 100 400 C98 372 125 345 150 350 C175 352 205 385 218 404 L298 402 L300 235 Q300 190 345 188Z';

/* Cabezas de cresta. */
const _PJ_CRESTA = {
  tres: 'M305 196 C292 160 318 128 352 140 C356 98 400 78 428 102 C458 104 476 140 470 172 L478 192Z',
  grande: 'M300 198 C280 160 300 122 334 132 C330 90 372 66 398 90 C412 56 458 60 470 96 C500 90 524 126 506 160 L520 188Z',
  chica: 'M330 192 C322 160 346 140 372 150 C380 120 420 118 432 146 C452 150 458 176 450 190Z',
};

function _pjOjo(expr) {
  const x = 405, y = 295, tinta = 'fill:var(--rc-contorno)';
  const raya = (d, w) => `<path style="fill:none;stroke:var(--rc-contorno);stroke-width:var(--il-w,6);stroke-linecap:round" d="${d}"/>`;
  const ovalo = (ry = 26, dx = 0) => `<ellipse class="rc-pupila" style="${tinta}" cx="${x + dx}" cy="${y}" rx="14" ry="${ry}"/>`;
  let g;
  if (expr === 'feliz' || expr === 'celebrando') g = raya(`M${x - 26} ${y + 10} Q${x} ${y - 34} ${x + 26} ${y + 10}`);
  else if (expr === 'preocupado') {
    g = ovalo(28) + raya(`M${x - 30} ${y - 48} L${x + 34} ${y - 70}`)
      + `<path style="fill:var(--rc-azul);${_PJ_TRAZO}" d="M335 235 C360 270 352 300 332 304 C312 298 312 268 335 235Z"/>`;
  } else if (expr === 'serio') g = ovalo(24) + raya(`M${x - 30} ${y - 46} L${x + 34} ${y - 46}`);
  else if (expr === 'sorprendido') g = `<ellipse style="fill:var(--rc-blanco);${_PJ_TRAZO}" cx="${x}" cy="${y}" rx="30" ry="36"/><circle style="${tinta}" cx="${x + 6}" cy="${y + 2}" r="10"/>`;
  else if (expr === 'dormido') g = raya(`M${x - 26} ${y - 6} Q${x} ${y + 26} ${x + 26} ${y - 6}`);
  else if (expr === 'buscando') g = ovalo(26, 10) + raya(`M${x - 26} ${y - 56} Q${x + 4} ${y - 86} ${x + 36} ${y - 60}`);
  else if (expr === 'atento') g = ovalo(26) + raya(`M${x - 30} ${y - 48} L${x + 34} ${y - 58}`);
  else g = ovalo(26);
  return `<g class="rc-ojo">${g}</g>`;
}

function _pjPico(sup, inf, abierto) {
  return `<g class="rc-pico"><g class="rc-mandibula"${abierto ? ' transform="rotate(16 500 352)"' : ''}>`
    + `<path ${_pjF(inf)} d="M478 352 L604 358 Q592 400 540 398 Q482 394 478 352Z"/></g>`
    + `<path ${_pjF(sup)} d="M480 302 Q480 264 530 262 Q600 262 640 335 Q642 360 614 360 L506 358 Q480 352 480 302Z"/></g>`;
}

function _pjPatas(col) {
  const pata = (x, n) => `<path class="rc-pata rc-pata-${n}" ${_pjF(col)} d="M${x} 690 L${x + 52} 690 L${x + 52} 742 L${x + 112} 744 Q${x + 126} 790 ${x + 96} 790 L${x - 6} 790 Q${x - 24} 786 ${x - 10} 756 Z"/>`;
  return `<g class="rc-patas">${pata(296, 1)}${pata(430, 2)}</g>`;
}

const _PJ_ALA = 'M240 468 C205 462 178 485 180 510 C168 522 178 540 192 545 C190 565 215 585 245 592 C310 610 375 565 386 492 C345 545 280 535 240 468Z';

/* Accesorios (cada uno es una cosa sencilla y plana; no cambian la anatomía). */
const _PJ_ACC = {
  panuelo: c => `<path ${_pjF(c)} d="M304 398 Q440 444 590 404 L560 462 Q444 500 380 470 L330 458Z"/>`,
  gafas: () => `<circle style="fill:var(--rc-blanco);fill-opacity:.55;${_PJ_TRAZO}" cx="405" cy="295" r="62"/><path ${_pjL()} d="M343 288 L300 270"/>`,
  libreta: () => `<g transform="rotate(-10 520 560)"><rect ${_pjF('beige')} x="440" y="470" width="150" height="190" rx="24"/><rect ${_pjF('coral')} x="484" y="448" width="62" height="40" rx="12"/>`
    + `<path style="fill:none;stroke:var(--rc-azul);stroke-width:var(--il-w,6);stroke-linecap:round" d="M466 536 L566 536 M466 572 L566 572 M466 608 L530 608"/></g>`,
  barbilla: () => `<path ${_pjF('terracota')} d="M508 396 C486 440 500 470 530 466 C560 462 562 430 548 396Z"/>`,
};
const _PJ_COLA_EXTRA = c1 => `<path ${_pjF(c1[0])} d="M120 420 C60 400 30 330 56 290 C100 300 130 350 150 400Z"/><path ${_pjF(c1[1])} d="M118 470 C48 470 8 410 24 372 C70 372 112 410 130 450Z"/>`;
const _PJ_COLA_ALTA = c => `<path ${_pjF(c)} d="M130 410 C80 380 70 300 104 262 C132 292 150 346 156 400Z"/>`;

/* Cada personaje: colores (claves de la paleta), cresta, proporción y accesorios. */
const PERSONAJES = {
  pipa: { cuerpo: 'maiz', sombra: 'ambar', ala: 'maiz', pata: 'coral', cresta: 'terracota', crestaTipo: 'tres', pico: 'coral', pico2: 'terracota' },
  teodoro: { cuerpo: 'ambar', sombra: 'coral', ala: 'ambar', pata: 'coral', cresta: 'terracota', crestaTipo: 'grande', pico: 'maiz', pico2: 'ambar', escala: [1.06, 1.06],
    atras: () => _PJ_COLA_EXTRA(['terracota', 'verde']), acc: () => _PJ_ACC.panuelo('azul') + _PJ_ACC.barbilla() },
  tecla: { cuerpo: 'blanco', sombra: 'beige', ala: 'blanco', pata: 'coral', cresta: 'terracota', crestaTipo: 'chica', pico: 'coral', pico2: 'terracota',
    acc: o => _PJ_ACC.gafas() + (o.libreta === false ? '' : _PJ_ACC.libreta()) },
  bruno: { cuerpo: 'blanco', sombra: 'beige', ala: 'blanco', pata: 'coral', cresta: 'terracota', crestaTipo: 'chica', pico: 'coral', pico2: 'terracota', escala: [1.12, 0.93],
    acc: () => _PJ_ACC.panuelo('verde') },
};

/* Ave de pie (Pipa y sus variantes). def: una entrada de PERSONAJES o un estilo de genética (ESTILO_GENETICA).
   o: { expr, ala (grados, solo para el gesto de celebrar), abierto (pico), suelo (sombra de apoyo) }.
   Devuelve un <g> en coordenadas propias; _pjEn() lo coloca. */
function _pjAve(def, o = {}) {
  const expr = o.expr || 'normal';
  const c = def.cuerpo || 'maiz', s = def.sombra || 'ambar';
  const [ex, ey] = def.escala || [1, 1];
  const t = `translate(360 790) scale(${ex} ${ey}) translate(-360 -790)`;
  const barras = def.barrado ? `<g class="rc-barrado" style="fill:var(--rc-${def.barrado === true ? 'beige' : def.barrado})"><rect x="318" y="430" width="262" height="16" rx="8"/><rect x="300" y="500" width="280" height="16" rx="8"/><rect x="310" y="570" width="270" height="16" rx="8"/></g>` : '';
  const cola = def.colaAlta ? _PJ_COLA_ALTA(s) : '';
  const parte = [
    o.suelo === false ? '' : `<ellipse class="rc-sombra" style="fill:var(--rc-sombra)" cx="392" cy="778" rx="215" ry="30"/>`,
    def.atras ? def.atras() : '', cola,
    _pjPatas(def.pata || 'coral'),
    `<g class="rc-cuerpo">`,
    `<path ${_pjF(s)} d="M586 450 C632 456 640 560 594 596 Z"/>`,
    `<path style="fill:var(--rc-${s})" d="${_PJ_SIL}"/>`,
    `<path style="fill:var(--rc-${c})" d="${_PJ_ALTA}"/>`,
    barras,
    `<path style="fill:none;${_PJ_TRAZO}" d="${_PJ_SIL}"/>`,
    `<g class="rc-ala"><g${o.ala ? ` transform="rotate(${o.ala} 380 500)"` : ''}><path ${_pjF(def.ala || c)} d="${_PJ_ALA}"/></g></g>`,
    def.crestaTipo === 'ninguna' ? '' : `<g class="rc-cresta"><path ${_pjF(def.cresta || 'terracota')} d="${_PJ_CRESTA[def.crestaTipo || 'tres']}"/></g>`,
    _pjOjo(expr),
    _pjPico(def.pico || 'coral', def.pico2 || 'terracota', !!o.abierto),
    def.acc ? def.acc(o) : '',
    `</g>`,
  ].join('');
  return `<g class="rc-pj" data-pj="${def.id || 'pipa'}" transform="${t}">${parte}</g>`;
}

/* Cuco: el pollito curioso. Misma construcción, cuerpo redondo y sin patas visibles. */
function _pjCuco(o = {}) {
  const expr = o.expr || 'normal';
  const cuerpo = 'M120 360 C70 300 90 190 190 160 C250 140 330 160 360 230 C400 250 420 300 400 350 C380 420 300 440 230 440 C170 440 140 410 120 360Z';
  const alta = 'M120 360 C70 300 90 190 190 160 C250 140 330 160 360 230 C400 250 420 300 400 350 C396 366 388 380 376 392 Q250 372 128 380 C125 372 122 366 120 360Z';
  const cola = ['M110 330 C70 310 60 280 76 262 C96 262 112 282 122 306Z', 'M104 372 C60 360 44 330 56 310 C78 312 100 332 112 350Z'].map(d => `<path ${_pjF('maiz')} d="${d}"/>`).join('');
  const ojo = expr === 'feliz' || expr === 'celebrando'
    ? `<path style="fill:none;stroke:var(--rc-contorno);stroke-width:var(--il-w,6);stroke-linecap:round" d="M292 238 Q316 200 340 238"/>`
    : `<ellipse class="rc-pupila" style="fill:var(--rc-contorno)" cx="316" cy="226" rx="11" ry="21"/>`;
  return `<g class="rc-pj" data-pj="cuco" transform="translate(110 340) scale(1.1) translate(-110 -340)">`
    + `<ellipse class="rc-sombra" style="fill:var(--rc-sombra)" cx="260" cy="448" rx="170" ry="24"/>`
    + `<g class="rc-cuerpo">${cola}<path style="fill:var(--rc-ambar)" d="${cuerpo}"/><path style="fill:var(--rc-maiz)" d="${alta}"/><path style="fill:none;${_PJ_TRAZO}" d="${cuerpo}"/>`
    + `<path ${_pjL()} d="M170 332 C182 384 250 398 290 358"/>`
    + `<g class="rc-cresta"><path ${_pjF('terracota')} d="M250 160 C246 130 270 110 292 124 C300 100 336 100 342 126 C356 134 356 158 344 168Z"/></g>`
    + `<g class="rc-ojo">${ojo}</g>`
    + `<g class="rc-pico"><path ${_pjF('coral')} d="M352 236 Q350 214 376 214 Q420 218 424 246 Q410 262 376 258 Q352 256 352 236Z"/></g></g></g>`;
}

/* Coloca un personaje centrado en (x, y) de una escena de 200 × 200. s = 1 es un ave de 120 de alto.
   id: 'pipa' | 'cuco' | 'teodoro' | 'tecla' | 'bruno', o un estilo de genética (objeto). */
function _pjEn(id, x, y, s, o = {}) {
  const def = typeof id === 'object' && id ? id : (PERSONAJES[id] || PERSONAJES.pipa);
  const cuco = id === 'cuco';
  const k = s * _PJ_K * (cuco ? 1.5 : 1);
  const cx = cuco ? 240 : _PJ_CX, cy = cuco ? 300 : _PJ_CY;
  const w = Math.round(_pjAncho / k * 10) / 10;
  const pieza = cuco ? _pjCuco(o) : _pjAve(Object.assign({ id: typeof id === 'string' ? id : 'pipa' }, def), o);
  const r = n => Math.round(n * 100) / 100;
  return `<g style="--il-w:${w}" transform="translate(${r(x - cx * k)} ${r(y - cy * k)}) scale(${r(k)})">${pieza}</g>`;
}

/* Estado de la app -> gesto de la mascota. Cada estado se dice por tres canales (personaje + color o ícono + texto): el personaje
   nunca va solo. Reglas: en sanidad grave (retiro de medicamento) y en lo crítico no hay humor ni festejo; mortalidad es siempre
   serena y sin aves muertas. anim: clase rc-a-<anim> de styles.css. */
const ESTADO_MASCOTA = {
  normal: { pj: 'pipa', expr: 'normal', anim: '' },
  exito: { pj: 'pipa', expr: 'feliz', anim: 'celebrar' },        // registro guardado, tarea completada
  meta: { pj: 'pipa', expr: 'celebrando', anim: 'celebrar' },    // celebraciones discretas (primer huevo, semana sin muertes, lote cerrado)
  aviso: { pj: 'pipa', expr: 'atento', anim: '' },               // aviso suave, tarea atrasada (sin enojo)
  advertencia: { pj: 'pipa', expr: 'preocupado', anim: '' },     // pide atención pronto
  critico: { pj: 'pipa', expr: 'preocupado', anim: 'temblar' },  // alerta roja: sin sonrisa
  mortalidad: { pj: 'pipa', expr: 'serio', anim: 'serena' },     // serena, sin humor
  hallazgo: { pj: 'pipa', expr: 'sorprendido', anim: '' },       // error recuperable, dato nuevo
  buscando: { pj: 'pipa', expr: 'buscando', anim: '' },          // sin datos todavía
  cargando: { pj: 'pipa', expr: 'normal', anim: 'camina' },
  descanso: { pj: 'pipa', expr: 'dormido', anim: 'serena' },     // todo el día hecho
  vacuna: { pj: 'tecla', expr: 'atento', anim: '', libreta: true },
  consejo: { pj: 'teodoro', expr: 'atento', anim: '' },
  llegada: { pj: 'cuco', expr: 'feliz', anim: 'saltar' },
};
/* Alerta (tipo + gravedad de alertas.js) -> estado de la mascota, o null si ahí no va ningún personaje. */
function estadoDeAlerta(tipo, gravedad) {
  if (tipo === 'retiro') return null;                              // retiro de medicamento: solo aviso de texto con ícono
  if (tipo === 'mortalidad') return 'mortalidad';
  if (tipo === 'vacuna') return gravedad === 'rojo' ? 'critico' : 'vacuna';
  if (gravedad === 'rojo') return 'critico';
  if (gravedad === 'ambar') return tipo === 'etiqueta' ? 'aviso' : 'advertencia';
  return 'aviso';
}
function estadoMascota(clave) { return ESTADO_MASCOTA[clave] || ESTADO_MASCOTA.normal; }

/* MascotaSvg(): un personaje suelto, listo para poner en una pantalla (svg propio, cuadrado de 200, sin tarjeta de fondo).
   estado: clave de ESTADO_MASCOTA; o bien pj/expr/anim sueltos. tamano: px del lado. */
function MascotaSvg({ estado = 'normal', pj, expr, anim, tamano = 96, decorativa = true, titulo = '' } = {}) {
  const e = estadoMascota(estado);
  const id = pj || e.pj, gesto = expr || e.expr, mov = anim === undefined ? e.anim : anim;
  const previo = _pjAncho; _pjAncho = tamano >= 140 ? 5 : tamano >= 80 ? 6 : 8;
  const a11y = decorativa ? 'aria-hidden="true" focusable="false"' : `role="img" focusable="false"`;
  const t = decorativa ? '' : `<title>${esc(titulo || 'Pipa')}</title>`;
  const cuerpo = _pjEn(id, 100, 104, id === 'cuco' ? 0.82 : 0.92, { expr: gesto, abierto: gesto === 'sorprendido', libreta: e.libreta === true || id !== 'tecla' });
  _pjAncho = previo;
  return `<svg class="il mascota rc-vivo${mov ? ' rc-a-' + mov : ''}" viewBox="0 0 200 200" width="${tamano}" height="${tamano}" ${a11y}>${t}${cuerpo}</svg>`;
}
