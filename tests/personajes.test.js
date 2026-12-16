/* Personajes y estados de la mascota (ui/personajes.js): paleta, anatomía común y reglas de seguridad (sin humor en lo grave). */
const assert = require('node:assert');
const { cargar } = require('./cargar');
const c = cargar();
const { ESTADO_MASCOTA, PERSONAJES, MascotaSvg, estadoDeAlerta, _pjEn } = c;

const EXPRESIONES = ['normal', 'feliz', 'atento', 'preocupado', 'serio', 'sorprendido', 'buscando', 'celebrando', 'dormido'];
const PALETA = /^var\(--rc-(maiz|ambar|coral|terracota|contorno|crema|beige|blanco|verde|azul|sombra)\)$/;

// Todo color sale de la paleta por variables; nada de hex, degradados, filtros ni texto
for (const pj of ['pipa', 'cuco', 'teodoro', 'tecla', 'bruno']) for (const expr of EXPRESIONES) {
  const g = _pjEn(pj, 100, 100, 1, { expr });
  assert.ok(!/#[0-9a-f]{3,6}\b|Gradient|filter|<text|<image|\sid="/i.test(g), `${pj}/${expr}: plano, sin hex ni ids`);
  for (const m of g.matchAll(/(?:fill|stroke)\s*:\s*([^;"]+)/g)) {
    const v = m[1].trim();
    assert.ok(v === 'none' || PALETA.test(v), `${pj}/${expr}: color fuera de la paleta -> ${v}`);
  }
  assert.ok(!/NaN|undefined/.test(g), `${pj}/${expr}: sin NaN`);
}

// Mismo cuerpo: todos los pájaros de pie usan la silueta de Pipa; solo cambian color, cresta, proporción y accesorios
const sil = 'M345 188 L535 180 Q588 178 588 235';
for (const pj of ['pipa', 'teodoro', 'tecla', 'bruno']) assert.ok(_pjEn(pj, 100, 100, 1).includes(sil), pj + ': silueta de Pipa');
for (const g of c.GENETICAS) assert.ok(_pjEn(c.ESTILO_GENETICA[g.id], 100, 100, 1).includes(sil), g.id + ': cuerpo de Pipa');
assert.notStrictEqual(_pjEn('pipa', 0, 0, 1), _pjEn('teodoro', 0, 0, 1));

// Cada estado tiene personaje, gesto conocido y movimiento definido en styles.css
const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'styles.css'), 'utf8');
for (const [k, e] of Object.entries(ESTADO_MASCOTA)) {
  assert.ok(PERSONAJES[e.pj] || e.pj === 'cuco', k + ': personaje conocido');
  assert.ok(EXPRESIONES.includes(e.expr), k + ': gesto conocido');
  if (e.anim) assert.ok(css.includes('.rc-a-' + e.anim), k + ': movimiento .rc-a-' + e.anim + ' en styles.css');
  const s = MascotaSvg({ estado: k });
  assert.ok(s.startsWith('<svg class="il mascota rc-vivo') && s.includes('aria-hidden="true"') && !/<text/.test(s), k + ': svg decorativo');
}
assert.ok(MascotaSvg({ estado: 'normal', decorativa: false, titulo: 'Pipa <x>' }).includes('<title>Pipa &lt;x&gt;</title>'), 'título accesible y escapado');
assert.ok(MascotaSvg({ estado: 'no-existe' }).includes('data-pj="pipa"'), 'estado desconocido -> Pipa normal');

// Sin humor en lo grave: mortalidad serena (sin festejo ni sudor) y lo crítico sin sonrisa ni salto
for (const k of ['mortalidad', 'critico', 'advertencia', 'aviso']) {
  const e = ESTADO_MASCOTA[k];
  assert.ok(!['feliz', 'celebrando', 'dormido', 'sorprendido'].includes(e.expr), k + ': sin sonrisa');
  assert.ok(!/celebrar|saltar|saludar/.test(e.anim), k + ': sin festejo');
}
assert.strictEqual(ESTADO_MASCOTA.mortalidad.expr, 'serio');
assert.ok(!MascotaSvg({ estado: 'mortalidad' }).includes('var(--rc-azul)'), 'mortalidad: sin gota de sudor');

// Alertas: retiro de medicamento sin personaje; mortalidad serena; rojo crítico; el resto avisa sin enojo
assert.strictEqual(estadoDeAlerta('retiro', 'rojo'), null);
assert.strictEqual(estadoDeAlerta('mortalidad', 'rojo'), 'mortalidad');
assert.strictEqual(estadoDeAlerta('vacuna', 'rojo'), 'critico');
assert.strictEqual(estadoDeAlerta('vacuna', 'ambar'), 'vacuna');
assert.strictEqual(estadoDeAlerta('plan', 'ambar'), 'advertencia');
assert.strictEqual(estadoDeAlerta('etiqueta', 'ambar'), 'aviso');
assert.strictEqual(estadoDeAlerta('sin-registro', 'info'), 'aviso');
for (const t of ['vacuna', 'mortalidad', 'postura', 'inventario', 'retiro', 'plan', 'etiqueta', 'respaldo', 'sin-registro', 'fase'])
  for (const g of ['rojo', 'ambar', 'info']) {
    const e = estadoDeAlerta(t, g);
    assert.ok(e === null || ESTADO_MASCOTA[e], `${t}/${g}: estado válido`);
    if (g === 'rojo' && t !== 'retiro') assert.ok(!/celebrar|saltar/.test((ESTADO_MASCOTA[e] || {}).anim || ''), `${t}/${g}: sin festejo`);
  }
console.log('personajes ok');
