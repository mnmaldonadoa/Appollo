/* La versión que ve el usuario (APP_VERSION) coincide con package.json y con el APK (versionName),
   y la fecha de revisión de los datos tiene formato AAAA-MM. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { cargar } = require('./cargar');

const c = cargar();
const raiz = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf8'));
const gradle = fs.readFileSync(path.join(raiz, 'android', 'app', 'build.gradle'), 'utf8');
assert.strictEqual(c.APP_VERSION, pkg.version, 'APP_VERSION = package.json');
assert.strictEqual((gradle.match(/versionName "([^"]+)"/) || [])[1], c.APP_VERSION, 'APP_VERSION = versionName del APK');
assert.ok(/^\d{4}-\d{2}$/.test(c.DATOS_REVISADOS.fecha), 'DATOS_REVISADOS.fecha AAAA-MM');
assert.ok(/veterinario/.test(c.AVISO_VETERINARIO));
assert.strictEqual(c.pieVersion(), `Appollo ${c.APP_VERSION} · datos técnicos revisados en ${c.DATOS_REVISADOS.texto}`);
const av = c.AvisoVeterinario({ pie: true });
assert.ok(av.includes('no reemplaza al médico veterinario') && av.includes(c.APP_VERSION), av);
const l = { nombre: 'L1', genetica: 'hyline-brown' };
const t = c.textoReporte({ desde: '2026-12-01', hasta: '2026-12-07', dias: 7, mortalidad: 0, produccion: null, alimentoKg: 0 }, l, 'semana', { nombre: 'G' });
assert.ok(t.includes(c.pieVersion()) && t.includes('veterinario'), t);
