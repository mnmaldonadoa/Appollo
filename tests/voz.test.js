/* Voz: lee en español con la mejor voz disponible; sin speechSynthesis no hay botón. */
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { cargar } = require('./cargar');
const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui', 'voz.js'), 'utf8');

function con(win) {
  const ctx = cargar();
  ctx.window = Object.assign(ctx, win || {});
  vm.runInContext(src + '\n;this.Voz = Voz; this.BotonVoz = BotonVoz;', ctx);
  return ctx;
}
// sin API: no hay botón y decir() devuelve false
let c = con();
assert.strictEqual(c.Voz.disponible(), false); assert.strictEqual(c.BotonVoz('hola'), ''); assert.strictEqual(c.Voz.decir('hola'), false);
// con API: elige es-EC antes que es-ES, habla más despacio y limpia el texto
const dichos = [];
c = con({ SpeechSynthesisUtterance: function (t) { this.text = t; }, speechSynthesis: { cancel() {}, speak: u => dichos.push(u),
  getVoices: () => [{ lang: 'en-US' }, { lang: 'es-ES' }, { lang: 'es_EC' }] } });
assert.strictEqual(c.Voz.disponible(), true);
assert.ok(c.BotonVoz('Vacuna «Marek» · Lote 1').includes('data-accion="hablar"'), 'botón con su acción');
assert.strictEqual(c.Voz.decir('Vacuna «Marek» · Lote 1'), true);
assert.strictEqual(dichos[0].text, 'Vacuna Marek. Lote 1'); assert.strictEqual(dichos[0].voice.lang, 'es_EC'); assert.ok(dichos[0].rate < 1);
console.log('ok   voz.test.js');
