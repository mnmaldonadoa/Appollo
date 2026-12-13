/* Appollo · Paisajes de cabecera (estilo plano, sin contornos, dibujo propio).
   Paisaje({ tipo, momento, genetica, geneticas, altitud, edadDias }) -> '<svg …>' ancho (400×220) que llena su caja.
   El paisaje sigue a la granja:
   - altitud (m): costa (< 500, con mar y palmeras), valle (500–2199, lomas y árboles) o sierra (>= 2200, cordillera
     nevada, páramo y pajonal). Sin altitud, valle.
   - aves: las genéticas de los lotes que se ven (hasta 3 distintas), con su color; lote joven (< 4 semanas) = pollitos.
   - tipo: galpón (postura, carne) o casa (traspatio). momento: cielo de mañana, tarde o noche (por omisión, la hora).
   Las piezas que se mueven llevan clases pz-* (nubes, olas, aves, pollitos); styles.css las anima solo si
   <html data-animar> no es "no" y el sistema no pide movimiento reducido. Colores por variables --esc-*. Sin ids. */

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

/* Zona por altitud en metros: 'costa' | 'valle' | 'sierra'. Sin dato válido: 'valle'. */
function zonaPorAltitud(altitud) {
  const a = altitud === null || altitud === undefined || altitud === '' ? NaN : Number(altitud);
  if (!Number.isFinite(a)) return 'valle';
  return a < 500 ? 'costa' : a < 2200 ? 'valle' : 'sierra';
}

/* Animaciones del paisaje: preferencia guardada ('si' | 'no'); sin preferencia, se apagan en teléfonos modestos
   (2 núcleos o menos, o 2 GB de memoria o menos). */
const K_ANIMAR = 'appollo.v2.animar';
function animacionesActivas() {
  try { const v = localStorage.getItem(K_ANIMAR); if (v === 'si' || v === 'no') return v === 'si'; } catch (e) { /* sin almacenamiento */ }
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  return !((nav.hardwareConcurrency && nav.hardwareConcurrency <= 2) || (nav.deviceMemory && nav.deviceMemory <= 2));
}
function fijarAnimaciones(si) {
  try { localStorage.setItem(K_ANIMAR, si ? 'si' : 'no'); } catch (e) { /* queda solo en esta sesión */ }
  if (typeof document !== 'undefined') document.documentElement.setAttribute('data-animar', si ? 'si' : 'no');
}

function Paisaje({ tipo = 'postura', momento, genetica = null, geneticas = null, altitud = null, edadDias = null, clase = '' } = {}) {
  const m = ['manana', 'tarde', 'noche'].includes(momento) ? momento : momentoDelDia();
  const t = ['postura', 'carne', 'traspatio'].includes(tipo) ? tipo : 'postura';
  const zona = zonaPorAltitud(altitud);
  const f = v => `style="fill:var(--esc-${v})"`;
  const mov = (cls, html, retraso) => `<g class="${cls}"${retraso ? ` style="animation-delay:${retraso}s"` : ''}>${html}</g>`;
  const nube = (x, y, s, r) => mov('pz-nube', `<g transform="translate(${x} ${y}) scale(${s})" ${f('nube')}><circle cx="0" cy="8" r="10"/><circle cx="14" cy="2" r="13"/><circle cx="30" cy="8" r="10"/><rect x="0" y="8" width="30" height="10" rx="5"/></g>`, r);
  const arbol = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="0" width="6" height="18" rx="3" ${f('tronco')}/><circle cx="0" cy="-8" r="16" ${f('arbol')}/><circle cx="-10" cy="2" r="10" ${f('arbol')}/><circle cx="10" cy="2" r="10" ${f('arbol')}/></g>`;
  const palma = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-2 24 Q2 2 -4 -22 L2 -22 Q8 2 4 24Z" ${f('tronco')}/>`
    + ['M0 -22 Q-22 -34 -34 -18 Q-18 -26 0 -20Z', 'M0 -22 Q22 -34 34 -18 Q18 -26 0 -20Z', 'M0 -22 Q-10 -42 -26 -40 Q-10 -34 0 -21Z', 'M0 -22 Q10 -42 26 -40 Q10 -34 0 -21Z']
      .map(d => `<path d="${d}" ${f('palma')}/>`).join('') + `</g>`;
  const eucalipto = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-2.5" y="-6" width="5" height="26" rx="2.5" ${f('tronco')}/><ellipse cx="0" cy="-22" rx="9" ry="22" ${f('arbol')}/></g>`;
  const paja = (x, y) => `<path d="M${x - 8} ${y} Q${x - 6} ${y - 10} ${x - 9} ${y - 16} Q${x - 2} ${y - 8} ${x} ${y - 18} Q${x + 2} ${y - 8} ${x + 9} ${y - 16} Q${x + 6} ${y - 10} ${x + 8} ${y}Z" ${f('paja')}/>`;
  const cerca = (x0, x1, y) => {
    let p = '';
    for (let x = x0; x <= x1; x += 18) p += `<rect x="${x}" y="${y - 14}" width="4" height="16" rx="2"/>`;
    return `<g ${f('cerca')}>${p}<rect x="${x0}" y="${y - 10}" width="${x1 - x0 + 4}" height="3" rx="1.5"/><rect x="${x0}" y="${y - 4}" width="${x1 - x0 + 4}" height="3" rx="1.5"/></g>`;
  };
  const estrellas = m === 'noche' ? [[40, 30], [92, 18], [150, 40], [210, 22], [262, 36], [120, 60], [372, 24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" ${f('nube')}/>`).join('') : '';
  const astro = m === 'noche'
    ? `<circle cx="330" cy="46" r="18" ${f('sol')}/><circle cx="338" cy="40" r="15" ${f('cielo')}/>`
    : `<circle cx="${m === 'tarde' ? 350 : 322}" cy="${m === 'tarde' ? 70 : 44}" r="22" ${f('sol')}/>`;
  const olaD = y => 'M-40 ' + y + ' q10 -5 20 0' + ' t20 0'.repeat(23);

  /* Relieve según la zona: fondo (cordillera o mar), lomas y vegetación. */
  let fondo, lomas, plantas;
  if (zona === 'costa') {
    fondo = `<rect x="0" y="118" width="400" height="102" ${f('mar')}/>`
      + mov('pz-ola', `<path d="${olaD(132)}" fill="none" style="stroke:var(--esc-ola)" stroke-width="3" stroke-linecap="round"/>`)
      + mov('pz-ola pz-ola-2', `<path d="${olaD(146)}" fill="none" style="stroke:var(--esc-ola)" stroke-width="3" stroke-linecap="round"/>`);
    lomas = `<path d="M0 158 Q100 146 200 156 T400 150 V220 H0Z" ${f('arena')}/>`;
    plantas = palma(36, 142, 1) + palma(372, 136, 0.9);
  } else if (zona === 'sierra') {
    fondo = `<path d="M0 128 L40 92 L84 116 L150 46 L214 112 L262 40 L326 110 L368 84 L400 104 V220 H0Z" ${f('lejos')}/>`
      + `<path d="M136 62 L150 46 L164 62 L156 68 L150 60 L143 68Z" ${f('nieve')}/><path d="M246 58 L262 40 L278 58 L270 64 L262 56 L254 64Z" ${f('nieve')}/>`;
    lomas = `<path d="M0 148 Q90 120 180 140 T400 132 V220 H0Z" ${f('paramo')}/>`;
    plantas = eucalipto(30, 140, 1) + eucalipto(48, 146, 0.8) + eucalipto(378, 134, 0.9) + paja(210, 160) + paja(360, 158) + paja(120, 154);
  } else {
    fondo = `<path d="M0 132 L52 96 L96 120 L150 84 L196 118 L262 54 L330 118 L366 98 L400 112 V220 H0Z" ${f('lejos')}/>`
      + `<path d="M248 70 L262 54 L276 70 L268 75 L262 68 L255 75Z" ${f('nieve')}/>`;
    lomas = `<path d="M0 150 Q90 118 180 142 T400 134 V220 H0Z" ${f('loma')}/>`;
    plantas = arbol(34, 146, 1) + arbol(372, 138, 0.9);
  }

  /* Aves: las genéticas que se manejan (hasta 3), cada una con su color. Lote joven: pollitos. */
  const EST = typeof ESTILO_GENETICA !== 'undefined' ? ESTILO_GENETICA : {};
  const def = { postura: 'hyline-brown', carne: 'cobb500', traspatio: 'criolla' }[t];
  const lista = (Array.isArray(geneticas) && geneticas.length ? geneticas : [genetica || def]).filter((g, i, a) => g && a.indexOf(g) === i).slice(0, 3);
  const estilo = g => EST[g] || EST[def];
  const ave = (g, x, y, s, r) => (typeof _ave === 'function' ? mov('pz-ave', _ave(estilo(g), x, y, s), r) : '');
  const pieza = (id, x, y, s) => (typeof _pieza === 'function' ? _pieza(id, x, y, s) : '');
  const pollitos = edadDias !== null && edadDias !== undefined && Number(edadDias) < 28;
  const puestos = [[112, 170, 0.3], [162, 178, 0.26], [70, 180, 0.24]];
  let aves;
  if (pollitos) {
    aves = [[96, 184], [124, 188], [150, 182], [176, 190]].map(([x, y], i) => mov('pz-pollito', pieza('p-pollito', x, y, 0.13), i * 0.35)).join('');
  } else {
    const quien = lista.length ? (lista.length === 1 ? [lista[0], lista[0], lista[0]] : lista.concat(lista).slice(0, 3)) : [def, def, def];
    aves = puestos.map(([x, y, s], i) => ave(quien[i], x, y, s, i * 0.6)).join('');
  }

  let granja;
  const ventana = zona === 'costa' ? 'mar' : 'ventana';
  if (t === 'carne') granja = pieza('p-galpon', 300, 132, 0.62) + pieza('p-galpon', 236, 140, 0.44);
  else if (t === 'traspatio') {
    granja = `<g transform="translate(262 112)"><path d="M-6 30 L38 0 L82 30Z" ${f('techo')}/><rect x="4" y="28" width="68" height="44" rx="4" ${f('pared')}/><rect x="30" y="44" width="18" height="28" rx="3" ${f('tronco')}/><rect x="12" y="38" width="12" height="11" rx="2" ${f(ventana)}/><rect x="54" y="38" width="12" height="11" rx="2" ${f(ventana)}/></g>`;
  } else granja = pieza('p-galpon', 292, 128, 0.7);
  const nido = !pollitos && t !== 'carne' ? pieza('p-nido', 212, 186, 0.22) : '';

  return `<svg class="paisaje paisaje-${zona}${clase ? ' ' + esc(clase) : ''}" viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false" data-zona="${zona}">`
    + `<rect width="400" height="220" ${f('cielo')}/>${estrellas}${astro}${nube(40, 40, 1)}${nube(196, 58, 0.8, -6)}`
    + fondo + lomas + plantas
    + `<path d="M0 176 Q120 156 240 170 T400 162 V220 H0Z" ${f(zona === 'costa' ? 'arena' : zona === 'sierra' ? 'paramo-2' : 'pasto')}/>`
    + `<path d="M150 220 Q184 192 234 178 Q252 173 264 170 L276 172 Q252 184 228 198 Q210 210 206 220Z" ${f('camino')}/>`
    + cerca(8, 134, 170) + granja + nido + aves + `</svg>`;
}

/* Cabecera con paisaje para las pantallas principales: título y subtítulo sobre el cielo (el contenedor pinta el
   cielo de fondo: el texto siempre tiene contraste). Altitud y genéticas: las de la granja si no se dan. */
function CabeceraEscena({ titulo, sub = '', geneticas = null, tipo = null, altitud, extra = '' } = {}) {
  const granja = (typeof App !== 'undefined' && App.estado && App.estado.granja) || {};
  const m = momentoDelDia();
  const t = tipo || (granja.tipo === 'carne' ? 'carne' : 'postura');
  const alt = altitud !== undefined ? altitud : granja.altitud;
  return `<header class="cab-escena esc-${m}">${Paisaje({ tipo: t, momento: m, geneticas, altitud: alt })}
  <div class="cab-escena-texto"><h1>${esc(titulo)}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${extra}</header>`;
}
