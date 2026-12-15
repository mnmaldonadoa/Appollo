/* PlanCiclo.catalogo: catálogo de la hoja «Agregar tarea» (búsqueda sin tildes, en el plan / quitada / agregar).
   El reparto de la línea está en tests/ficha.test.js; el dibujo (escape, químico, retiro, solo lectura), en tests/e2e/plan.py. */
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { cargar } = require('./cargar');

const c = cargar();
c.window = c; // planCiclo.js cuelga ACCIONES de window; DB/App/DOM solo se usan dentro de las acciones
const p = path.join(__dirname, '..', 'src', 'vistas', 'planCiclo.js');
const PC = vm.runInContext(fs.readFileSync(p, 'utf8') + '\n;PlanCiclo', c, { filename: p });

const T = o => Object.assign({ loteId: 'L1', origen: 'catalogo', categoria: 'agua', titulo: 'x', detalle: '',
  desdeDia: 0, fechaBase: '2026-11-01', estado: 'activa', hechas: [] }, o);
assert.ok(!('html' in PC) && !('secciones' in PC), 'PlanCiclo ya no dibuja la pestaña (LineaTiempo.tsx)');
for (const f of ['catalogo', 'abrirHecho', 'montar', 'restaurarFoco', 'quimicoHtml', 'textoRetiro']) assert.strictEqual(typeof PC[f], 'function', f);

// catálogo de la hoja: búsqueda sin tildes, en el plan / quitada / agregar
const g = c.GENETICAS.find(x => x.id === 'isa-brown');
const filas = [T({ id: 'r1', catalogoId: 'agua-analisis' }), T({ id: 'r2', catalogoId: 'agua-bebederos', estado: 'quitada' })];
const cat = PC.catalogo(g, 0, filas, '');
const a = cat.find(x => x.t.id === 'agua-analisis'), b = cat.find(x => x.t.id === 'agua-bebederos');
assert.strictEqual(a.estado, 'enplan'); assert.strictEqual(b.estado, 'quitada'); assert.strictEqual(b.filaId, 'r2');
assert.ok(cat.some(x => x.estado === 'nueva'));
const busc = PC.catalogo(g, 0, filas, 'ANALISIS');
assert.ok(busc.length >= 1 && busc.every(x => /an[aá]lisis/i.test(x.t.titulo + ' ' + x.t.detalle)), 'busca sin tildes ni mayúsculas');
assert.ok(PC.catalogo(g, 400, [], '').every(x => x.t.hastaDia == null || x.t.hastaDia >= 400), 'no ofrece las que ya pasaron su edad');
const coc = PC.catalogo(g, 0, [], 'pollitas').find(x => x.t.id === 'qui-cocci-pollitas');
assert.strictEqual(coc.estado, 'nosirve', 'cocci de pollitas bloqueada en postura');
console.log('planCiclo OK');
