/* Genera el sprite de íconos de src/body.html desde Material Symbols Outlined (peso 400).
   Uso: node tools/iconos.mjs   (idempotente: solo reescribe lo que hay entre los marcadores).
   i-gallina es un dibujo propio y queda fuera del bloque generado. */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CARPETA = join(RAIZ, 'node_modules', '@material-symbols', 'svg-400', 'outlined');
const CUERPO = join(RAIZ, 'src', 'body.html');
const INICIO = '<!-- iconos:inicio -->';
const FIN = '<!-- iconos:fin -->';

// id del sprite -> nombre del símbolo de Material Symbols
export const ICONOS = {
  huevo: 'egg', saco: 'inventory_2', balanza: 'scale', voz: 'mic', cruz: 'close', inicio: 'home', mas: 'add',
  campana: 'notifications', grano: 'grain', termo: 'thermostat', gota: 'water_drop', vaso: 'local_drink',
  capsula: 'pill', jeringa: 'syringe', escudo: 'shield', hoja: 'eco', matraz: 'science', atras: 'arrow_back',
  sig: 'arrow_forward', lotes: 'stacks', aviso: 'warning', libro: 'menu_book', info: 'info', menu: 'more_horiz',
  grafico: 'show_chart', ajustes: 'settings', copiar: 'content_copy', pulso: 'monitor_heart',
  tendencia: 'trending_up', calendario: 'calendar_month', conversion: 'sync_alt',
  // nuevos
  hoy: 'event_available', granja: 'home_work', deshacer: 'undo', cerrar: 'close', borrar: 'backspace',
  check: 'check', manana: 'wb_twilight', sol: 'wb_sunny', tarde: 'routine',
  // ficha del lote
  opciones: 'more_vert', baja: 'trending_down', plegar: 'keyboard_arrow_down', anotar: 'edit_note',
};

export function simbolo(id, nombre) {
  const svg = readFileSync(join(CARPETA, nombre + '.svg'), 'utf8');
  const d = [...svg.matchAll(/<path d="([^"]+)"/g)].map(m => m[1]);
  if (!d.length) throw new Error('sin trazo: ' + nombre);
  return `    <symbol id="i-${id}" viewBox="0 -960 960 960">${d.map(x => `<path d="${x}"/>`).join('')}</symbol>`;
}

export function bloque() {
  return Object.entries(ICONOS).map(([id, nombre]) => simbolo(id, nombre)).join('\n');
}

export function reescribir(html) {
  const a = html.indexOf(INICIO), b = html.indexOf(FIN);
  if (a < 0 || b < a) throw new Error('faltan los marcadores ' + INICIO + ' / ' + FIN);
  return html.slice(0, a + INICIO.length) + '\n' + bloque() + '\n    ' + html.slice(b);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const antes = readFileSync(CUERPO, 'utf8');
  const despues = reescribir(antes);
  if (despues !== antes) writeFileSync(CUERPO, despues);
  console.log(`${Object.keys(ICONOS).length} íconos Material Symbols en src/body.html`);
}
