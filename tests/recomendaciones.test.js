/* «Ver qué hacer» de las alertas (src/recomendaciones.js): cada alerta que pide actuar tiene su guía, cada paso dice de dónde sale,
   sin dosis ni nombres de tratamientos, tono serio, y Hoy marca con `guia` las tareas que la abren. */
const assert = require('node:assert');
const { cargar } = require('./cargar');
const c = cargar();

const lote = { id: 'L1', nombre: 'A', genetica: 'hyline-brown', avesInicio: 100000, fechaLlegada: '2026-01-01', edadLlegadaDias: 210, galpon: 'G1', estado: 'activo' };
const HOY = '2026-11-03';
const dia = (h, m = 0) => new Date(2026, 10, 3, h, m);
const reg = (tipo, fecha, datos, id) => ({ id: id || tipo + fecha, loteId: 'L1', fecha, tipo, datos });
const base = (o = {}) => ({ lotes: [lote], registros: [reg('alimento', HOY, { kg: 1 })], inventario: [], vacunasPlan: [], planTareas: [], ...o });
const gen = (o, h = 10) => c.generarAlertas(base(o), dia(h));
const de = (as, tipo) => as.filter(a => a.tipo === tipo);
const hoyDe = (o, h = 10) => c.tareasDeHoy(base(o), dia(h));
const todas = r => (r.protagonista ? [r.protagonista] : []).concat(r.momentos.reduce((s, m) => s.concat(m.tareas), []));

// ---- 1 · Cada alerta real da su clave, y cada clave tiene guía ----
const esp = c.estandarDia(lote, HOY, 2800).mortEsperada;
const muertes = k => Math.round(k * esp / 100 * lote.avesInicio);
const dd = n => c.hoyLocal(new Date(2026, 10, 3 - n));
const hue = (n, pct) => reg('huevos', dd(n), { cantidad: pct * 1000 });
const amp = { id: 'e1', loteId: 'L1', estado: 'activa', categoria: 'quimico', titulo: 'Amprolio en el agua', cadaDias: 0, fechaBase: '2026-10-20', desdeDia: 0,
  hechas: [{ fecha: '2026-10-21', producto: 'Amprolin' }], quimico: { enAves: true, retiroHuevoDias: null, retiroCarneDias: null } };
const casos = {
  mortalidad: gen({ registros: [reg('mortalidad', HOY, { cantidad: muertes(2.5) }), reg('alimento', HOY, { kg: 1 })] }),
  retiro: gen({ registros: [reg('alimento', HOY, { kg: 1 }), reg('sanidad', '2026-11-01', { enfermedad: 'x', tratamiento: 'y', retiroDias: 3 }, 's1')] }),
  'vacuna-vencida': gen({ vacunasPlan: [{ id: 'v1', loteId: 'L1', nombre: 'Newcastle', fechaPrevista: '2026-11-02', via: 'ocular' }] }),
  'vacuna-proxima': gen({ vacunasPlan: [{ id: 'v2', loteId: 'L1', nombre: 'Newcastle', fechaPrevista: '2026-11-04', via: 'ocular' }] }),
  'vacunas-sin-dato': gen({ vacunasPlan: [{ id: 'v3', loteId: 'L1', nombre: 'Newcastle', fechaPrevista: '2026-10-01', via: 'ocular', sinDato: true }] }),
  postura: gen({ registros: [hue(0, 90), hue(1, 90), hue(2, 90), hue(3, 94), hue(4, 94), hue(5, 94)] }),
  'inventario-alimento': gen({ inventario: [{ id: 'i1', nombre: 'Maíz', categoria: 'alimento', cantidad: 5, unidad: 'kg', minimo: 10 }] }),
  'inventario-medicamento': gen({ inventario: [{ id: 'i2', nombre: 'Algo', categoria: 'medicamento', cantidad: 1, unidad: 'frascos', minimo: 3 }] }),
  'inventario-otro': gen({ inventario: [{ id: 'i3', nombre: 'Guantes', categoria: 'otro', cantidad: 1, unidad: 'unidades', minimo: 3 }] }),
  etiqueta: gen({ planTareas: [amp] })
};
for (const [clave, as] of Object.entries(casos)) {
  const dadas = as.map(a => c.claveRecomendacion(a)).filter(Boolean);
  assert.ok(dadas.includes(clave), `alguna alerta da la clave ${clave} (dio: ${dadas})`);
  assert.ok(c.RECOMENDACIONES[clave], `hay guía para ${clave}`);
}
assert.strictEqual(c.claveRecomendacion(null), null);
assert.strictEqual(c.claveRecomendacion({ tipo: 'respaldo', id: 'respaldo' }), null);

// Todo tipo de alerta de alertas.js está decidido: tiene guía o está en la lista de los que no (y por qué).
const SIN_GUIA = { plan: 'labor del plan: ya tiene «Hecho» y su ruta', respaldo: 'informativa', 'sin-registro': 'informativa', fase: 'informativa' };
const fs = require('fs'), path = require('path');
const tipos = [...new Set([...fs.readFileSync(path.join(__dirname, '..', 'src', 'alertas.js'), 'utf8').matchAll(/tipo: '([a-z-]+)'/g)].map(m => m[1]))];
for (const t of tipos) {
  const tiene = Object.values(casos).some(as => as.some(a => a.tipo === t && c.claveRecomendacion(a)));
  assert.ok(tiene !== (t in SIN_GUIA), `alerta «${t}»: o tiene guía o está en SIN_GUIA (decide y documéntalo)`);
}

// ---- 2 · Cada paso: de dónde sale, sin dosis ni tratamientos, tono serio y corto ----
const PROHIBIDO = /\b\d+([.,]\d+)?\s?(ml|mg|g|kg|cc|gotas|litros?|%)\b|amprolio|toltrazuril|tilosina|doxiciclina|enrofloxacina|antibi[oó]tic|oreg[aá]no|vinagre|ajo\b|ivermectina|vitaminas?\b/i;
const HUMOR = /[!¡]|😀|🐔|jaja|\bpío\b|\bcluc/i;
let pasosTotal = 0;
const vistos = { datos: 0, app: 0, vet: 0 };
for (const clave of Object.keys(c.RECOMENDACIONES)) {
  const rec = c.recomendacionDe(clave, { edadDias: 3 });
  assert.ok(rec.titulo && rec.intro, clave + ': título e introducción');
  assert.deepStrictEqual(Array.from(rec.grupos, g => g.id).filter(id => id !== 'llamar'), ['revisar', 'ahora'], clave + ': qué revisar y qué hacer ahora');
  assert.ok(rec.grupos.length >= 2 && rec.grupos.every(g => g.pasos.length > 0), clave + ': sin grupos vacíos');
  assert.ok(rec.grupos.some(g => g.id === 'llamar') || clave === 'inventario-otro', clave + ': dice cuándo llamar');
  for (const g of rec.grupos) for (const p of g.pasos) {
    pasosTotal++; vistos[p.tipo]++;
    assert.ok(['datos', 'app', 'vet'].includes(p.tipo), `${clave}: tipo de paso «${p.tipo}»`);
    assert.ok(p.texto.length >= 12 && p.texto.length <= 170, `${clave}: paso corto (${p.texto.length}): ${p.texto}`);
    assert.ok(!PROHIBIDO.test(p.texto.replace(/\b2 días antes\b|\b1 hora\b|\b3 días\b|\b7\b/g, '')), `${clave}: sin dosis ni tratamientos: ${p.texto}`);
    assert.ok(!HUMOR.test(p.texto), `${clave}: tono serio: ${p.texto}`);
    if (p.tipo === 'vet') assert.ok(/veterinari|Agrocalidad|quien te vendi/i.test(p.texto), `${clave}: un paso «vet» manda a consultar: ${p.texto}`);
  }
  // Todo paso «datos» se apoya en el catálogo, en las enfermedades o en una fuente que existe.
  for (const p of c.RECOMENDACIONES[clave].revisar.concat(c.RECOMENDACIONES[clave].ahora, c.RECOMENDACIONES[clave].llamar)) {
    if (p.tipo !== 'datos') continue;
    for (const id of p.cat || []) assert.ok(c.CATALOGO.some(t => t.id === id), `${clave}: la labor ${id} existe en el catálogo`);
    for (const id of p.enf || []) assert.ok(c.ENFERMEDADES.some(e => e.id === id), `${clave}: la enfermedad ${id} existe`);
    assert.ok(c.fuentesDePaso(p).length > 0, `${clave}: el paso «${p.texto.slice(0, 40)}…» tiene fuente`);
  }
  for (const k of rec.fuentes) assert.ok(c.FUENTES[k], clave + ': fuente ' + k);
}
assert.ok(pasosTotal > 30 && vistos.datos > 15 && vistos.vet > 5, JSON.stringify(vistos));

// Lo que no tiene respaldo en los datos de la app va como «consulta al veterinario» (no se afirma).
assert.ok(c.recomendacionDe('mortalidad').grupos.find(g => g.id === 'llamar').pasos.some(p => /Agrocalidad/.test(p.texto)), 'mortalidad: cuándo avisar a Agrocalidad');
assert.ok(c.recomendacionDe('mortalidad').grupos.find(g => g.id === 'llamar').pasos.some(p => p.tipo === 'vet' && /veterinario/.test(p.texto)), 'mortalidad: cuándo llamar al veterinario');

// Primera semana: el paso de la incubadora solo sale si el lote tiene 7 días o menos.
const textoDe = (rec) => rec.grupos.reduce((s, g) => s.concat(g.pasos.map(p => p.texto)), []).join('\n');
assert.ok(/incubadora/.test(textoDe(c.recomendacionDe('mortalidad', { edadDias: 5 }))));
assert.ok(!/incubadora/.test(textoDe(c.recomendacionDe('mortalidad', { edadDias: 40 }))));
assert.ok(!/incubadora/.test(textoDe(c.recomendacionDe('mortalidad', {}))), 'sin edad conocida no sale');
assert.strictEqual(c.recomendacionDe('no-existe'), null);

// ---- 3 · Hoy marca con `guia` las tareas que abren la guía ----
let r = hoyDe({ registros: casos.mortalidad.length ? [reg('mortalidad', HOY, { cantidad: muertes(2.5) }), reg('alimento', HOY, { kg: 1 })] : [] });
assert.strictEqual(r.protagonista.tipo, 'alerta');
assert.strictEqual(r.protagonista.guia, 'mortalidad');
assert.strictEqual(r.protagonista.alertaTipo, 'mortalidad');
r = hoyDe({ vacunasPlan: [{ id: 'v1', loteId: 'L1', nombre: 'Newcastle', fechaPrevista: '2026-11-02', via: 'ocular' }] });
assert.strictEqual(r.protagonista.guia, 'vacuna-vencida');
assert.strictEqual(r.protagonista.vacunaId, 'v1', 'la vacuna conserva «Ya la puse»');
r = hoyDe({ registros: [reg('alimento', HOY, { kg: 1 }), reg('sanidad', '2026-11-01', { enfermedad: 'x', tratamiento: 'y', retiroDias: 3 }, 's1')] });
assert.strictEqual(r.protagonista.guia, 'retiro');
// Las labores del plan no llevan guía (ya tienen «Hecho»), ni la rutina ni los registros.
const labor = { id: 'T1', loteId: 'L1', estado: 'activa', categoria: 'alimento', titulo: 'Revisa el agua', cadaDias: 1, fechaBase: HOY, desdeDia: 0, hechas: [] };
r = hoyDe({ planTareas: [labor] });
assert.ok(todas(r).filter(t => t.tipo !== 'alerta').every(t => !t.guia), 'rutina y registros sin guía');
// El resumen del widget no cambia por esto (sigue con sus propios campos).
const widget = c.resumenHoy(base({ registros: [reg('mortalidad', HOY, { cantidad: muertes(2.5) }), reg('alimento', HOY, { kg: 1 })] }), dia(10));
assert.ok(widget.tareas.length > 0 && widget.tareas.every(x => !('guia' in x) && !('alertaTipo' in x)), 'el widget no recibe la guía');

// ---- 4 · La hoja ----
const rec = c.recomendacionDe('mortalidad', { edadDias: 40 });
const t = { titulo: 'Galpón <1>: hoy murieron 9 aves', detalle: 'Galpón <1>', gravedad: 'rojo', alertaTipo: 'mortalidad', accion: { etiqueta: 'Ver lote', ruta: '#/lote/L1' } };
const html = c.HojaRecomendacion(rec, t);
assert.ok(html.includes('Qué revisar') && html.includes('Qué hacer ahora') && html.includes('Cuándo llamar'));
assert.ok(html.includes('Urgente') && html.includes('rec-rojo'));
assert.ok(html.includes('&lt;1&gt;') && !html.includes('<1>'), 'el texto de la alerta se escapa');
assert.ok(html.includes('data-ruta="#/lote/L1"') && html.includes('Ver lote'), 'la ruta original sigue a un toque');
assert.ok(html.includes('data-accion="ver-fuente"'), 'botón de fuentes');
assert.ok(html.includes(c.AVISO_VETERINARIO.slice(0, 40)), 'aviso veterinario al pie');
assert.ok(html.includes('rec-mascota'), 'la mortalidad lleva a Pipa serena');
assert.ok(!/rec-mascota/.test(c.HojaRecomendacion(c.recomendacionDe('retiro'), { ...t, alertaTipo: 'retiro' })), 'retiro de medicamento: solo texto con ícono, sin personaje');
assert.ok(c.HojaRecomendacion(c.recomendacionDe('postura'), { ...t, gravedad: 'ambar', alertaTipo: 'postura' }).includes('Atención'));

// ---- 5 · Decisiones: la alerta roja se oculta al elegir una opción y vuelve si empeora ----
// Las opciones existen solo en las alertas rojas que dependen del usuario; el retiro de medicamento no se oculta nunca.
for (const clave of ['mortalidad', 'vacuna-vencida']) {
  const d = c.RECOMENDACIONES[clave].decide;
  assert.ok(d && d.asunto && d.nota && d.opciones.length >= 2, clave + ': tiene opciones');
  for (const o of d.opciones) { assert.ok(o.id && o.texto.length >= 12 && Number.isInteger(o.dias) && o.dias >= 0 && o.dias <= 7, clave + ' ' + o.id); assert.ok(!PROHIBIDO.test(o.texto) && !HUMOR.test(o.texto)); }
  assert.strictEqual(new Set(d.opciones.map(o => o.id)).size, d.opciones.length);
}
assert.ok(!c.RECOMENDACIONES.retiro.decide, 'el retiro de medicamento no se puede ocultar');
for (const clave of Object.keys(c.RECOMENDACIONES)) if (!['mortalidad', 'vacuna-vencida'].includes(clave)) assert.ok(!c.RECOMENDACIONES[clave].decide, clave + ': sin opciones de ocultar');

const mort = n => ({ registros: [reg('mortalidad', HOY, { cantidad: n }), reg('alimento', HOY, { kg: 1 })] });
const n0 = muertes(2.5);
const alerta = gen(mort(n0)).find(a => a.tipo === 'mortalidad');
assert.strictEqual(alerta.medida, n0, 'la alerta lleva lo que mide');
const dec = (extra = {}) => ({ id: 'd1', clave: 'mortalidad', alerta: alerta.id, asunto: 'Mortalidad alta', opcion: 'vet', texto: 'Voy a llamar a mi veterinario', fecha: HOY, hasta: HOY, medida: n0, ...extra });
const conDec = (o, d) => ({ ...base(o), lotes: [{ ...lote, decisiones: d }] });
let g1 = c.generarAlertas(conDec(mort(n0), [dec()]), dia(11));
assert.ok(!g1.some(a => a.tipo === 'mortalidad'), 'decidida: la alerta roja desaparece');
assert.ok(!todas(c.tareasDeHoy(conDec(mort(n0), [dec()]), dia(11))).some(t => t.guia === 'mortalidad'), 'y desaparece de Hoy');
const w = c.resumenHoy(conDec(mort(n0), [dec()]), dia(11));
assert.strictEqual(w.urgentes, 0, 'y del widget (sin urgentes)');
assert.ok(!w.tareas.some(t => t.gravedad === 'rojo'));
// Empeora: más muertes que cuando se decidió -> vuelve.
g1 = c.generarAlertas(conDec(mort(n0 + 1), [dec()]), dia(11));
assert.ok(g1.some(a => a.tipo === 'mortalidad'), 'más muertes: la alerta vuelve');
// Mismas muertes pero otro día (id distinto) o decisión vencida: vuelve.
assert.ok(c.generarAlertas(conDec(mort(n0), [dec({ hasta: '2026-11-02' })]), dia(11)).some(a => a.tipo === 'mortalidad'), 'vencida: vuelve');
assert.ok(c.generarAlertas(conDec(mort(n0), [dec({ alerta: 'mortalidad-L1-2026-11-02' })]), dia(11)).some(a => a.tipo === 'mortalidad'), 'decisión de otro día: vuelve');
assert.ok(c.generarAlertas(conDec(mort(n0), [dec({ alerta: 'otra' })]), dia(11)).some(a => a.tipo === 'mortalidad'), 'decisión de otra alerta: no la oculta');
// Menos o igual muertes que al decidir: sigue oculta; datos raros no rompen.
assert.ok(!c.generarAlertas(conDec(mort(n0), [dec({ medida: n0 + 5 })]), dia(11)).some(a => a.tipo === 'mortalidad'));
assert.doesNotThrow(() => c.generarAlertas(conDec(mort(n0), [null, 'x', {}, dec({ hasta: 5 })]), dia(11)));
assert.doesNotThrow(() => c.generarAlertas({ ...base(mort(n0)), lotes: [{ ...lote, decisiones: 'roto' }] }, dia(11)));
// El retiro no se oculta aunque exista una «decisión» con su id.
const sanidad = { registros: [reg('alimento', HOY, { kg: 1 }), reg('sanidad', '2026-11-01', { enfermedad: 'x', tratamiento: 'y', retiroDias: 3 }, 's1')] };
assert.ok(c.generarAlertas(conDec(sanidad, [dec({ alerta: 'retiro-s1', hasta: '2026-12-31' })]), dia(11)).some(a => a.tipo === 'retiro'), 'el retiro sigue aunque haya una «decisión» con su id (respaldo manipulado)');
// Vacuna vencida: oculta por días.
const vv = { vacunasPlan: [{ id: 'v1', loteId: 'L1', nombre: 'Newcastle', fechaPrevista: '2026-11-01', via: 'ocular' }] };
const dv = { id: 'd2', clave: 'vacuna-vencida', alerta: 'vacuna-v1', asunto: 'Vacuna vencida', opcion: 'vet', texto: 'x'.repeat(14), fecha: HOY, hasta: '2026-11-10' };
assert.ok(!c.generarAlertas(conDec(vv, [dv]), dia(11)).some(a => a.tipo === 'vacuna'), 'vacuna vencida con decisión: oculta');
assert.ok(c.generarAlertas(conDec(vv, [dv]), new Date(2026, 10, 11, 8)).some(a => a.tipo === 'vacuna'), 'pasados los días: vuelve');

// LoteDatos.decidir: anota en el lote sin tocar lo demás y se puede deshacer (DB real en memoria).
