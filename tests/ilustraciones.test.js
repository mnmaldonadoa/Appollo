/* Biblioteca de ilustraciones: piezas del sprite (body.html) y, desde la Tarea 5, composición y mapeo. */
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const body = fs.readFileSync(path.join(__dirname, '..', 'src', 'body.html'), 'utf8');

// ---------- Sprite: piezas p-* (inventario §9) ----------
const PIEZAS_AVE = ['p-cuerpo', 'p-cuerpo-robusto', 'p-cuerpo-esbelto', 'p-pollito', 'p-ala', 'p-cola', 'p-cola-alta', 'p-cresta',
  'p-cresta-grande', 'p-pico', 'p-barba', 'p-ojos', 'p-ojos-cerrados', 'p-patas', 'p-barrado', 'p-sombra'];
const PIEZAS_OBJETO = ['p-bebedero', 'p-comedero', 'p-saco', 'p-termometro', 'p-gota', 'p-ventilador', 'p-foco', 'p-galpon', 'p-botas',
  'p-vacuna', 'p-balanza', 'p-huevo', 'p-nido', 'p-hoja', 'p-taza', 'p-frasco', 'p-calendario', 'p-libreta', 'p-reloj', 'p-escudo',
  'p-flecha', 'p-palomita', 'p-lupa', 'p-raton', 'p-malla', 'p-estante', 'p-criadora', 'p-cama'];
const PIEZAS = [...PIEZAS_AVE, ...PIEZAS_OBJETO];
// Siluetas principales del ave: nunca llevan trazo (lineless).
const SILUETAS = ['p-cuerpo', 'p-cuerpo-robusto', 'p-cuerpo-esbelto', 'p-ala', 'p-cola', 'p-cola-alta', 'p-cresta', 'p-cresta-grande',
  'p-pico', 'p-barba', 'p-barrado', 'p-sombra', 'p-ojos'];

function simbolo(id) {
  const m = body.match(new RegExp(`<symbol id="${id}"([^>]*)>([\\s\\S]*?)</symbol>`));
  return m && { atributos: m[1], contenido: m[2] };
}

const faltan = PIEZAS.filter(id => !simbolo(id));
assert.deepStrictEqual(faltan, [], 'piezas que faltan en body.html');
for (const id of PIEZAS) {
  const s = simbolo(id);
  assert.ok(/viewBox="0 0 200 200"/.test(s.atributos), id + ': viewBox 0 0 200 200');
  assert.ok(!/Gradient|<image|http|filter|<text/.test(s.contenido), id + ': sin degradados, imágenes, URL, filtros ni texto');
  assert.ok(!/#000000|#000\b|black/i.test(s.contenido), id + ': nunca negro puro');
  if (SILUETAS.includes(id)) assert.ok(!/stroke/.test(s.contenido), id + ': silueta sin trazo');
  // Un trazo nunca rodea una forma rellena: todo estilo con stroke declara fill:none.
  for (const m of s.contenido.matchAll(/style="([^"]*)"/g)) {
    if (/stroke\s*:/.test(m[1])) assert.ok(/fill\s*:\s*none/.test(m[1]), `${id}: trazo sin fill:none -> ${m[1]}`);
  }
  // Los colores vienen de variables (tema claro/oscuro), nunca de hex sueltos.
  assert.ok(!/#[0-9a-f]{3,6}\b/i.test(s.contenido), id + ': colores por variables CSS');
}
module.exports = { PIEZAS };

// ---------- Módulo ui/ilustraciones.js: composición y mapeo ----------
const { cargar } = require('./cargar');
const c = cargar();
const { ESCENAS, ESTILO_GENETICA, Ilustracion, ilustracionDe } = c;
const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
const existe = k => Object.prototype.hasOwnProperty.call(ESCENAS, k);

// Mapeo completo: cada dato real de la app da una clave existente
const tiposAlerta = [...new Set([...src('alertas.js').matchAll(/tipo: '([a-z-]+)'/g)].map(m => m[1]))];
assert.strictEqual(tiposAlerta.length, 10, 'alertas.js tiene 10 tipos');
for (const t of tiposAlerta) { const k = ilustracionDe('alerta', t); assert.strictEqual(k, 'al-' + t); assert.ok(existe(k), k); }
const tiposRegistro = [...src('vistas/registrar.js').matchAll(/\{ id: '([a-z]+)', texto:/g)].map(m => m[1]);
assert.strictEqual(tiposRegistro.length, 7, 'seis de la rejilla y venta');
for (const t of tiposRegistro) { const k = ilustracionDe('registro', t); assert.strictEqual(k, 'reg-' + t); assert.ok(existe(k), k); }
const CAT_PLAN = { alimento: 'man-alimento', ambiente: 'man-temperatura', seleccion: 'man-seleccion', limpieza: 'man-bioseguridad', agua: 'man-agua',
  registros: 'man-registros', plagas: 'san-plagas', mortalidad: 'reg-mortalidad', llegada: 'man-llegada', quimico: 'san-quimico', vacuna: 'san-vacuna' };
for (const cat of [...c.CATEGORIAS_PLAN.map(x => x.id), 'vacuna']) {
  assert.strictEqual(ilustracionDe('categoriaPlan', cat), CAT_PLAN[cat], 'categoriaPlan ' + cat); assert.ok(existe(CAT_PLAN[cat]));
}
const REC = { alim: 'man-alimento', temp: 'man-temperatura', hum: 'man-humedad', agua: 'man-agua', vit: 'man-vitaminas', vac: 'san-vacuna',
  san: 'man-bioseguridad', casero: 'san-remedio-casero', quim: 'san-quimico' };
const ITEM = { t_vent: 'man-ventilacion', t_luz: 'man-luz', a_fase: 'man-cambio-fase', s_desp: 'san-desparasitacion', s_peso: 'man-seleccion', s_bio: 'man-bioseguridad' };
const catsVistas = new Set();
for (const g of c.GENETICAS) {
  const modos = g.tipo === 'doble' ? ['huevos', 'carne'] : [c.modoDe(g, 'huevos')];
  for (const modo of modos) for (const dias of [3, 30, 100, 200]) {
    for (const cat of c.construirManejo({ g, modo, dias, dFin: 600, aves: 100, alt: 2800 }).cats) {
      catsVistas.add(cat.id);
      const kc = ilustracionDe('recomendacion', cat.id);
      assert.strictEqual(kc, REC[cat.id], 'recomendacion ' + cat.id); assert.ok(existe(kc));
      for (const it of cat.items || []) {
        const ki = ilustracionDe('itemRecomendacion', it.id, kc);
        assert.strictEqual(ki, ITEM[it.id] || kc, 'item ' + it.id); assert.ok(existe(ki));
      }
    }
  }
}
assert.deepStrictEqual([...catsVistas].sort(), Object.keys(REC).sort(), 'las 9 categorías de construirManejo');
assert.strictEqual(c.GENETICAS.length, 11);
for (const g of c.GENETICAS) {
  assert.strictEqual(ilustracionDe('genetica', g.id), 'gen-' + g.id); assert.ok(existe('gen-' + g.id), g.id);
  assert.ok(ESTILO_GENETICA[g.id], 'ESTILO_GENETICA ' + g.id);
}
for (const e of ['sin-lotes', 'sin-alertas', 'sin-inventario', 'sin-registros', 'bienvenida', 'exito', 'deshacer']) {
  assert.strictEqual(ilustracionDe('estado', e), 'est-' + e); assert.ok(existe('est-' + e));
}
assert.deepStrictEqual(['alimento', 'vacuna', 'medicamento', 'otro'].map(x => ilustracionDe('inventario', x)), ['man-alimento', 'san-vacuna', 'san-quimico', 'man-registros']);
assert.deepStrictEqual(['postura', 'carne', 'ambas'].map(x => ilustracionDe('bienvenida', x)), ['gen-hyline-brown', 'gen-ross308', 'gen-rhode-island']);
assert.strictEqual(Object.keys(ESCENAS).length, 55, '55 escenas del inventario (al-respaldo, entrega C)');

// Respaldos
assert.strictEqual(ilustracionDe('genetica', 'xyz'), 'gen-generica');
assert.strictEqual(ilustracionDe('alerta', 'nuevo'), 'al-plan');
assert.strictEqual(ilustracionDe('raro', 'x'), 'est-exito');
assert.strictEqual(ilustracionDe('itemRecomendacion', 'zzz', 'man-agua'), 'man-agua');
assert.strictEqual(ilustracionDe('itemRecomendacion', 'zzz'), 'man-registros');
assert.strictEqual(ilustracionDe('registro', undefined), 'man-registros');
assert.ok(Ilustracion('no-existe').includes('#p-palomita'), 'clave desconocida -> est-exito');

// Accesibilidad
let h = Ilustracion('man-agua');
assert.ok(h.includes('aria-hidden="true"') && !h.includes('role='), 'decorativa por defecto');
h = Ilustracion('man-agua', { decorativa: false });
assert.ok(h.includes('role="img"') && h.includes('<title>Gallina junto al bebedero</title>'), 'con título accesible');
assert.ok(Ilustracion('man-agua', { decorativa: false, titulo: '<x>' }).includes('<title>&lt;x&gt;</title>'), 'título escapado');

// Reglas de la guía y del sprite
const enSprite = new Set([...body.matchAll(/<symbol id="(p-[^"]+)"/g)].map(m => m[1]));
const salidas = Object.keys(ESCENAS).map(k => [k, Ilustracion(k)]);
for (const [k, s] of salidas) {
  assert.ok(!/Gradient|<image|http|filter/.test(s), k + ': sin degradados, imágenes, URL ni filtros');
  assert.ok(!/\d+\s*(mg|ml|cc|g\/)/i.test(s), k + ': sin dosis');
  assert.ok(!/\p{Extended_Pictographic}/u.test(s), k + ': sin emojis');
  for (const m of s.matchAll(/href="#(p-[^"]+)"/g)) assert.ok(enSprite.has(m[1]), `${k}: #${m[1]} existe en body.html`);
  assert.ok(/^<svg class="il il-media" viewBox="0 0 200 200"/.test(s), k + ': svg 200x200');
}
const gens = c.GENETICAS.map(g => Ilustracion('gen-' + g.id));
assert.strictEqual(new Set(gens).size, 11, 'las 11 genéticas se ven distintas');
assert.ok(Ilustracion('al-mortalidad').includes('#p-ojos-cerrados') && !Ilustracion('al-mortalidad').includes('#p-patas'), 'mortalidad: ave en reposo');
assert.ok(Ilustracion('man-agua', { genetica: 'ross308' }).includes('#p-cuerpo-robusto'), 'genetica aplica su forma a la escena');

// Tamaños
assert.ok(Ilustracion('man-agua', { tamano: 'mini' }).includes('width="48"'));
assert.ok(Ilustracion('man-agua').includes('width="96"'));
assert.ok(Ilustracion('man-agua', { tamano: 'grande' }).includes('width="160"'));
assert.ok(Ilustracion('man-agua', { tamano: 'raro' }).includes('width="96"'));

// Dos ilustraciones seguidas no comparten ids
assert.ok(!/\sid="/.test(Ilustracion('gen-ross308') + Ilustracion('gen-criolla')), 'sin atributos id');

// Estados vacíos: las vistas usan la biblioteca (la ilustracion() vieja ya no existe)
const vistas = fs.readdirSync(path.join(__dirname, '..', 'src', 'vistas')).filter(f => f.endsWith('.js'));
for (const f of vistas) assert.ok(!/\bilustracion\(/.test(src('vistas/' + f)), f + ': usa Ilustracion(), no la ilustracion() vieja');
assert.ok(!/function ilustracion\(/.test(src('ui/componentes.js')), 'componentes.js ya no define ilustracion()');
const VACIOS = { 'registrar.js': 'sin-lotes', '../../web/vistas/Lotes.jsx': 'sin-lotes',
  '../../web/vistas/Lote.tsx': 'sin-registros', 'reportes.js': 'sin-registros', 'inventario.js': 'sin-inventario' };
for (const [f, e] of Object.entries(VACIOS)) assert.ok(src('vistas/' + f).includes(`ilustracionDe('estado', '${e}')`), `${f}: vacío con est-${e}`);

// Paisajes de cabecera (ui/escenas.js): 3 tipos × 3 momentos, decorativos, sin ids, sin NaN, con aves y galpón o casa
for (const tipo of ['postura', 'carne', 'traspatio']) for (const momento of ['manana', 'tarde', 'noche']) {
  const sv = c.Paisaje({ tipo, momento, genetica: 'hyline-brown' });
  assert.ok(sv.startsWith('<svg class="paisaje ') && sv.includes('aria-hidden="true"'), 'paisaje decorativo ' + tipo);
  assert.ok(!/NaN|undefined|\sid=/.test(sv), 'paisaje sin NaN ni ids: ' + tipo + ' ' + momento);
  assert.ok(sv.includes('--il-c1') && sv.includes('var(--esc-cielo)'), 'paisaje con aves y cielo: ' + tipo);
  assert.ok(tipo === 'traspatio' ? sv.includes('var(--esc-techo)') : sv.includes('#p-galpon'), 'galpón o casa: ' + tipo);
}
// El paisaje sigue a la granja: altitud, genéticas que se manejan y edad del lote
assert.deepStrictEqual([null, '', 'x', 0, 499, 500, 2199, 2200, 3400].map(c.zonaPorAltitud), ['valle', 'valle', 'valle', 'costa', 'costa', 'valle', 'valle', 'sierra', 'sierra']);
{
  const costa = c.Paisaje({ altitud: 0 }), sierra = c.Paisaje({ altitud: 3000 }), valle = c.Paisaje({ altitud: 1500 });
  assert.ok(costa.includes('data-zona="costa"') && costa.includes('var(--esc-mar)') && costa.includes('pz-ola') && !costa.includes('var(--esc-nieve)'), 'costa: mar con olas, sin nieve');
  assert.ok(sierra.includes('data-zona="sierra"') && sierra.includes('var(--esc-paramo)') && sierra.includes('var(--esc-nieve)') && !sierra.includes('var(--esc-mar)'), 'sierra: páramo y nieve');
  assert.ok(valle.includes('data-zona="valle"') && valle.includes('var(--esc-loma)'), 'valle: lomas');
  const mezcla = c.Paisaje({ geneticas: ['lohmann-lsl', 'rhode-island'] });
  assert.ok(mezcla.includes('--il-c1:var(--ave-hueso)') && mezcla.includes('--il-c1:var(--ave-caoba)'), 'aves con el color de cada genética que se maneja');
  assert.strictEqual((c.Paisaje({ geneticas: ['a', 'b', 'c', 'd'] }).match(/class="pz-ave"/g) || []).length, 3, 'como mucho 3 aves');
  const joven = c.Paisaje({ genetica: 'cobb500', tipo: 'carne', edadDias: 10 });
  assert.ok(joven.includes('pz-pollito') && !joven.includes('pz-ave'), 'lote de menos de 4 semanas: pollitos');
  assert.ok(c.Paisaje({ edadDias: 40 }).includes('pz-ave'), 'lote mayor: aves adultas');
}
// Animaciones: interruptor en Ajustes, arranque en build.py y CSS que respeta data-animar="no"
{ // Ajustes está en Preact (web/vistas/Ajustes.jsx)
  const aj = fs.readFileSync(path.join(__dirname, '..', 'web', 'vistas', 'Ajustes.jsx'), 'utf8');
  assert.ok(aj.includes('accion="aj-animar"') && aj.includes("fijarAnimaciones(v === 'si')"), 'Ajustes: interruptor de animaciones');
}
{
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8');
  for (const k of ['pz-nube', 'pz-ola', 'pz-ave', 'pz-pollito']) assert.ok(css.includes(':root:not([data-animar="no"]) .' + k + ' {'), 'animación apagable: ' + k);
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'build.py'), 'utf8').includes("setAttribute('data-animar',a)"), 'build.py fija data-animar antes del primer dibujo');
}
assert.strictEqual(c.tipoEscena('cobb500'), 'carne'); assert.strictEqual(c.tipoEscena('criolla'), 'traspatio');
assert.strictEqual(c.tipoEscena('hyline-brown'), 'postura'); assert.strictEqual(c.tipoEscena('no-existe'), 'postura');
assert.strictEqual(c.momentoDelDia(new Date(2026, 0, 1, 7)), 'manana'); assert.strictEqual(c.momentoDelDia(new Date(2026, 0, 1, 15)), 'tarde');
assert.strictEqual(c.momentoDelDia(new Date(2026, 0, 1, 21)), 'noche');
for (const f of ['bienvenida.js']) assert.ok(src('vistas/' + f).includes('Paisaje('), f + ': cabecera con paisaje');
// Hoy (la pantalla que sustituye a Inicio): el paisaje solo sale en el estado vacío, sin lotes
{
  const hoy = src('../web/vistas/Hoy.tsx');
  assert.ok(hoy.includes('Paisaje({') && hoy.includes('Todavía no tienes lotes') && hoy.includes('Agregar lote'), 'Hoy: paisaje y botón en el estado sin lotes');
  assert.strictEqual(hoy.split('Paisaje(').length - 1, 1, 'Hoy: un solo paisaje (solo el estado vacío)');
  assert.ok(!hoy.includes('CabeceraEscena('), 'Hoy: sin cabecera ilustrada');
}
// G5: la cabecera común reemplaza a CabeceraEscena; Paisaje() solo en la bienvenida y en el vacío de Hoy
{
  const carpetas = [['src/vistas', f => f.endsWith('.js')], ['web/vistas', f => /\.(jsx|tsx)$/.test(f)]];
  const archivos = [];
  for (const [d, ok] of carpetas) for (const f of fs.readdirSync(path.join(__dirname, '..', d))) if (ok(f)) archivos.push(d + '/' + f);
  assert.ok(archivos.length >= 15, 'se revisan las vistas');
  for (const f of archivos) {
    const t = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.ok(!t.includes('CabeceraEscena'), f + ': sin CabeceraEscena');
    const n = t.split('Paisaje(').length - 1;
    const esperado = /(bienvenida\.js|Hoy\.tsx)$/.test(f) ? 1 : 0;
    assert.strictEqual(n, esperado, f + ': Paisaje( ' + n + ' veces, esperado ' + esperado);
  }
  assert.strictEqual(typeof c.CabeceraEscena, 'undefined', 'CabeceraEscena ya no existe');
  assert.ok(!src('../web/vistas/Lotes.jsx').includes('lote-item-paisaje') && !src('../web/vistas/Lotes.jsx').includes('lote-item-esc'), 'Lotes: tarjeta activa sin paisaje');
  for (const f of ['../web/vistas/Lotes.jsx', '../web/vistas/Ajustes.jsx', '../web/vistas/Fuentes.jsx', '../web/vistas/Granja.tsx', 'vistas/inventario.js', 'vistas/reportes.js'])
    assert.ok(/cabeceraPantalla\(\{|<Cabecera /.test(src(f)), f + ': usa la cabecera común');
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8');
  for (const k of ['con-escena', 'cab-escena', 'lote-item-esc', 'lote-item-paisaje']) assert.ok(!css.includes(k), 'CSS sin .' + k);
}
// Los colores del paisaje existen para cada momento, y el texto encima del cielo cumple 7:1
{
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8');
  const lum = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  for (const m of ['manana', 'tarde', 'noche']) {
    const b = css.slice(css.indexOf('.esc-' + m + ' {')); const blq = b.slice(0, b.indexOf('}'));
    const tok = k => (blq.match(new RegExp('--esc-' + k + ':\\s*(#[0-9A-Fa-f]{6})')) || [])[1];
    for (const k of ['cielo', 'sol', 'nube', 'lejos', 'nieve', 'loma', 'pasto', 'camino', 'arbol', 'tronco', 'cerca', 'techo', 'pared', 'ventana', 'texto', 'mar', 'ola', 'arena', 'palma', 'paramo', 'paramo-2', 'paja']) assert.ok(tok(k), `.esc-${m} define --esc-${k}`);
    const [x, y] = [lum(tok('texto')), lum(tok('cielo'))];
    assert.ok((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) >= 7, 'texto sobre el cielo >= 7:1 (' + m + ')');
  }
}

// TarjetaGenetica: botón de elección de genética con su ave (Nuevo lote y Planificar)
{
  const g = c.GENETICAS[0];
  let t = c.TarjetaGenetica({ g, elegida: false, accion: 'nl-genetica' });
  assert.ok(/^<button type="button" class="gen-opcion tg"/.test(t), 'botón con clases gen-opcion tg');
  assert.ok(t.includes('data-accion="nl-genetica"') && t.includes(`data-id="${g.id}"`), 'data-accion y data-id');
  assert.ok(t.includes('aria-pressed="false"') && !t.includes('tg-elegida'), 'no elegida');
  assert.ok(t.includes('data-il="gen-hyline-brown"') && t.includes('#p-cuerpo'), 'lleva el ave de su genética');
  assert.ok(t.includes(g.nombre) && t.includes(g.rasgo), 'nombre y rasgo');
  t = c.TarjetaGenetica({ g: { ...g, nombre: '<b>x</b>' }, elegida: true, accion: 'plan-genetica', clase: 'plan-gen', extra: '<span class="plan-datos"></span>' });
  assert.ok(t.includes('aria-pressed="true"') && t.includes('tg-elegida') && t.includes('plan-gen'), 'elegida y clase extra');
  assert.ok(t.includes('&lt;b&gt;x') && !t.includes('<b>x</b>'), 'nombre escapado');
  assert.ok(t.includes('<span class="plan-datos"></span>'), 'contenido extra');
}

// Tarjeta con ilustración mini en lugar del ícono (Inicio)
{
  const t = c.Tarjeta({ titulo: 'Mortalidad', ilustracion: 'reg-mortalidad', cifra: 1 });
  assert.ok(t.includes('class="tarjeta-il"') && t.includes('il-mini') && !t.includes('tarjeta-icono'), 'Tarjeta con ilustracion');
  assert.ok(c.Tarjeta({ titulo: 'x', icono: 'huevo' }).includes('tarjeta-icono'), 'Tarjeta sin ilustracion conserva el ícono');
}
// Pantallas de lote: ave de la genética y mini por tipo de registro
assert.ok(c.Tarjeta({ titulo: 'x', icono: 'huevo', ilustracion: 'reg-huevos' }).includes('tarjeta-icono'), 'Tarjeta con ícono e ilustración: manda el ícono');
assert.ok(src('../web/vistas/Lotes.jsx').includes("ilustracionDe('genetica'"), 'Lotes: ave por lote');
assert.ok(src('../web/vistas/Lote.tsx').includes("ilustracionDe('registro'") && !/Paisaje\(|CabeceraEscena\(/.test(src('../web/vistas/Lote.tsx')), 'Ficha del lote: historial con ilustración por registro y sin paisaje');

// Hoja Registrar y avisos
assert.ok(src('vistas/registrar.js').includes("ilustracionDe('registro', t.id)"), 'Registrar: mini por tipo');
assert.ok(src('app.js').includes("'est-exito'") && src('app.js').includes("'est-deshacer'"), 'aviso: éxito y deshacer ilustrados');

// Plan del ciclo
assert.ok(src('../web/vistas/LineaTiempo.tsx').includes("'san-retiro'") && src('../web/vistas/LineaTiempo.tsx').includes("'al-etiqueta'"), 'Línea de tiempo: avisos de retiro y de etiqueta ilustrados');

// Resto de pantallas
assert.strictEqual(c.tieneIlustracion('itemRecomendacion', 't_vent'), true);
assert.strictEqual(c.tieneIlustracion('itemRecomendacion', 'w_lib'), false);
assert.strictEqual(c.tieneIlustracion('raro', 'x'), false);
assert.ok(!src('vistas/inventario.js').includes("ilustracionDe('inventario'") && /seccion-titulo">\$\{icono\(ic\)\}/.test(src('vistas/inventario.js')) && src('vistas/inventario.js').includes("ilustracionDe('estado', 'sin-inventario')"), 'Inventario: ícono Material por grupo (sin mini) y la ilustración solo en el estado vacío');
assert.ok(src('vistas/planManejo.js').includes("ilustracionDe('recomendacion', c.id)") && src('vistas/planManejo.js').includes("tieneIlustracion('itemRecomendacion'"), 'Planificar: recomendaciones ilustradas');
assert.ok(src('vistas/bienvenida.js').includes("ilustracionDe('bienvenida', t.id)"), 'Bienvenida: ave por tipo de granja');
assert.ok(/\.grafico-real \{ stroke: var\(--ok\)/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8')), 'gráfica: serie real en --ok');

// Revisión final: una etiqueta nunca repite un atributo (el navegador ignora el segundo, p. ej. un style con opacidad)
for (const m of body.matchAll(/<[a-z]+\b[^>]*>/gi)) {
  const nombres = [...m[0].matchAll(/\s([a-z-]+)="/gi)].map(x => x[1]);
  assert.strictEqual(new Set(nombres).size, nombres.length, 'atributo repetido en ' + m[0].slice(0, 80));
}
// Revisión final: en las escenas de balanza el ave se para sobre la pantalla de la balanza, con las patas sobre el
// fondo de la escena (no encima de la pieza clara, donde el trazo crema del tema oscuro desaparece).
for (const k of ['man-seleccion', 'reg-peso']) {
  const e = ESCENAS[k], b = e.piezas.find(p => p[0] === 'p-balanza');
  const pies = e.ave[1] + (183 - 100) * e.ave[2], techo = b[2] + (66 - 100) * b[3];
  assert.ok(pies <= techo + 1, `${k}: patas (y=${pies}) sobre el techo de la balanza (y=${techo})`);
}

// Los huevos quedan dentro del nido: se dibujan antes que él (el borde los tapa) y su base cae bajo el borde.
for (const [k, e] of Object.entries(ESCENAS)) {
  const iNido = e.piezas.findIndex(p => p[0] === 'p-nido');
  if (iNido < 0) continue;
  const [, nx, ny, ns] = e.piezas[iNido];
  const borde = ny + (104 - 100) * ns, fondoNido = ny + (158 - 100) * ns;
  e.piezas.forEach((p, i) => {
    if (p[0] !== 'p-huevo') return;
    const base = p[2] + (154 - 100) * p[3];
    assert.ok(i < iNido, `${k}: el huevo se dibuja antes que el nido`);
    assert.ok(base >= borde + 6 && base <= fondoNido, `${k}: base del huevo (${base}) dentro del nido (${borde}–${fondoNido})`);
    assert.ok(Math.abs(p[1] - nx) <= 60 * ns, `${k}: huevo dentro del ancho del nido`);
  });
}

// TarjetaGenetica: línea en español sencillo y «Gallina criolla (o no sé)»
{ const c3 = require('./cargar').cargar();
  for (const g of c3.GENETICAS) assert.ok(g.facil && g.facil.length > 5, g.id + ': descripción sencilla');
  const h = c3.TarjetaGenetica({ g: Object.assign({}, c3.GENETICAS.find(g => g.id === 'criolla'), { facil: '<b>x</b>' }), accion: 'a' });
  assert.ok(h.includes('Gallina criolla (o no sé)') && h.includes('&lt;b&gt;x') && !h.includes('<b>x'), 'escapada'); }
