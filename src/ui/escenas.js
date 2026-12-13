/* Appollo · Paisajes de cabecera (estilo plano, sin contornos, dibujo propio).
   Paisaje({ tipo, momento, genetica }) -> '<svg …>' ancho (400×220) que llena su caja (slice, anclado abajo).
   Capas: cielo, sol o luna, nubes, cordillera con volcán nevado, lomas, potrero, camino, cerca, árboles,
   el galpón o la casa y las aves (piezas del sprite y _ave de ilustraciones.js, con su color por genética).
   Los colores salen de variables --esc-* que pone la clase .esc-<momento> (styles.css): sin ids, sin texto.
   tipo: 'postura' | 'carne' | 'traspatio'. momento: 'manana' | 'tarde' | 'noche' (por omisión, según la hora). */

function momentoDelDia(fecha) {
  const h = (fecha && typeof fecha.getHours === 'function' ? fecha : new Date()).getHours();
  return h >= 5 && h < 12 ? 'manana' : h >= 12 && h < 18 ? 'tarde' : 'noche';
}

/* Tipo de escena de un lote: carne, traspatio (criollas y doble propósito) o postura. */
function tipoEscena(genetica) {
  const g = typeof GENETICAS !== 'undefined' ? GENETICAS.find(x => x.id === genetica) : null;
  if (!g) return 'postura';
  if (g.tipo === 'carne') return 'carne';
  if (g.tipo === 'criolla' || g.tipo === 'doble') return 'traspatio';
  return 'postura';
}

function Paisaje({ tipo = 'postura', momento, genetica = null, clase = '' } = {}) {
  const m = ['manana', 'tarde', 'noche'].includes(momento) ? momento : momentoDelDia();
  const t = ['postura', 'carne', 'traspatio'].includes(tipo) ? tipo : 'postura';
  const f = v => `style="fill:var(--esc-${v})"`;
  const nube = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" ${f('nube')}><circle cx="0" cy="8" r="10"/><circle cx="14" cy="2" r="13"/><circle cx="30" cy="8" r="10"/><rect x="0" y="8" width="30" height="10" rx="5"/></g>`;
  const arbol = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="0" width="6" height="18" rx="3" ${f('tronco')}/><circle cx="0" cy="-8" r="16" ${f('arbol')}/><circle cx="-10" cy="2" r="10" ${f('arbol')}/><circle cx="10" cy="2" r="10" ${f('arbol')}/></g>`;
  const cerca = (x0, x1, y) => {
    let p = '';
    for (let x = x0; x <= x1; x += 18) p += `<rect x="${x}" y="${y - 14}" width="4" height="16" rx="2"/>`;
    return `<g ${f('cerca')}>${p}<rect x="${x0}" y="${y - 10}" width="${x1 - x0 + 4}" height="3" rx="1.5"/><rect x="${x0}" y="${y - 4}" width="${x1 - x0 + 4}" height="3" rx="1.5"/></g>`;
  };
  const estrellas = m === 'noche' ? [[40, 30], [92, 18], [150, 40], [210, 22], [262, 36], [120, 60], [372, 24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" ${f('nube')}/>`).join('') : '';
  const astro = m === 'noche'
    ? `<circle cx="330" cy="46" r="18" ${f('sol')}/><circle cx="338" cy="40" r="15" ${f('cielo')}/>`
    : `<circle cx="${m === 'tarde' ? 350 : 322}" cy="${m === 'tarde' ? 70 : 44}" r="22" ${f('sol')}/>`;

  // Aves: estilo por genética (si se conoce) o el de cada tipo. Usa _ave() de ilustraciones.js.
  const est = typeof ESTILO_GENETICA !== 'undefined' ? (ESTILO_GENETICA[genetica] || null) : null;
  const def = { postura: 'hyline-brown', carne: 'cobb500', traspatio: 'criolla' }[t];
  const ave = (x, y, s, otra) => (typeof _ave === 'function' ? _ave(otra ? ESTILO_GENETICA[otra] : (est || ESTILO_GENETICA[def]), x, y, s) : '');
  const pieza = (id, x, y, s) => (typeof _pieza === 'function' ? _pieza(id, x, y, s) : '');

  let granja;
  if (t === 'carne') {
    granja = pieza('p-galpon', 300, 132, 0.62) + pieza('p-galpon', 236, 140, 0.44)
      + ave(110, 170, 0.3) + ave(152, 178, 0.26) + ave(70, 180, 0.24);
  } else if (t === 'traspatio') {
    granja = `<g transform="translate(262 112)"><path d="M-6 30 L38 0 L82 30Z" ${f('techo')}/><rect x="4" y="28" width="68" height="44" rx="4" ${f('pared')}/><rect x="30" y="44" width="18" height="28" rx="3" ${f('tronco')}/><rect x="12" y="38" width="12" height="11" rx="2" ${f('ventana')}/><rect x="54" y="38" width="12" height="11" rx="2" ${f('ventana')}/></g>`
      + ave(118, 170, 0.3) + ave(176, 178, 0.24, 'rhode-island') + pieza('p-pollito', 150, 186, 0.12) + pieza('p-pollito', 90, 188, 0.11);
  } else {
    granja = pieza('p-galpon', 292, 128, 0.7)
      + ave(112, 170, 0.3) + ave(162, 178, 0.26, 'lohmann-lsl') + pieza('p-nido', 212, 186, 0.22);
  }

  return `<svg class="paisaje${clase ? ' ' + esc(clase) : ''}" viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">`
    + `<rect width="400" height="220" ${f('cielo')}/>${estrellas}${astro}${nube(40, 40, 1)}${nube(196, 58, 0.8)}`
    + `<path d="M0 132 L52 96 L96 120 L150 84 L196 118 L262 54 L330 118 L366 98 L400 112 V220 H0Z" ${f('lejos')}/>`
    + `<path d="M248 70 L262 54 L276 70 L268 75 L262 68 L255 75Z" ${f('nieve')}/>`
    + `<path d="M0 150 Q90 118 180 142 T400 134 V220 H0Z" ${f('loma')}/>`
    + arbol(34, 146, 1) + arbol(372, 138, 0.9)
    + `<path d="M0 176 Q120 156 240 170 T400 162 V220 H0Z" ${f('pasto')}/>`
    + `<path d="M150 220 Q184 192 234 178 Q252 173 264 170 L276 172 Q252 184 228 198 Q210 210 206 220Z" ${f('camino')}/>`
    + cerca(8, 134, 170) + granja + `</svg>`;
}
