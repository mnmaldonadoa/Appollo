/* Appollo · Resumen y textos de un lote, compartidos por Lotes (Preact), Inicio y Detalle del lote. */
/* Resumen compartido por Lotes, Inicio y Detalle. Nunca devuelve NaN: lo que no se puede calcular es null. */
function resumenLote(l, registros, vacunas, fecha) {
  const g = typeof GENETICAS !== 'undefined' ? GENETICAS.find(x => x.id === l.genetica) : null;
  const ok = g && typeof l.fechaLlegada === 'string' && fechaValida(l.fechaLlegada) && Number.isFinite(Number(l.edadLlegadaDias));
  const fin = fecha || hoyLocal();
  const edad = ok ? edadDias(l, fin) : null;
  const vivas = Number.isFinite(Number(l.avesInicio)) ? Math.max(0, avesVivas(l, registros, fin)) : null;
  return { g, ok, edad, vivas, estado: ok ? estadoSanitario(l, registros, vacunas, fin) : null };
}
/* Desde 4 meses se suma la edad en meses (o años), como la piensa quien cría en el patio. */
const textoMeses = d => { const m = Math.floor(d / 30), a = Math.floor(d / 365);
  return d >= 730 ? `${formatoNumero(a)}\u00a0años${m - a * 12 >= 1 ? ' y ' + formatoNumero(m - a * 12) + '\u00a0' + (m - a * 12 === 1 ? 'mes' : 'meses') : ''}` : `${formatoNumero(m)}\u00a0meses`; };
const textoEdad = d => (d === null || d === undefined ? 'Edad —' : `${formatoNumero(d)}\u00a0${d === 1 ? 'día' : 'días'} · ${formatoNumero(Math.floor(d / 7))}\u00a0sem${d >= 120 ? ' · ' + textoMeses(d) : ''}`);
const chipEstado = e => (e ? `<span class="chip chip-${e}"><span class="chip-punto" aria-hidden="true"></span>${{ verde: 'Bien', ambar: 'Revisar', rojo: 'Atención' }[e]}</span>` : '');

