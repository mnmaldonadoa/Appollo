/* =========================================================================
   APPOLLO · Pasos del asistente de registro (puros: sin DOM, sin almacenamiento)
   PasoRegistro{tipo:'huevos'|'mortalidad'|'alimento'|'peso', pregunta, unidades:[]}
   ========================================================================= */

const _PASOS_REGISTRO = {
  huevos: { tipo: 'huevos', pregunta: '¿Cuántos huevos recogiste?', unidades: [] },
  mortalidad: { tipo: 'mortalidad', pregunta: '¿Cuántas aves murieron hoy?', unidades: [] },
  alimento: { tipo: 'alimento', pregunta: '¿Cuánto alimento diste?', unidades: ['kg', 'lb', 'sacos'] },
  peso: { tipo: 'peso', pregunta: '¿Cuánto pesan en promedio?', unidades: ['g', 'kg', 'lb'] }
};

/* Pasos para un lote. Sin `tipo`: carne → peso, mortalidad, alimento; traspatio (menos de 50 aves) → huevos, mortalidad;
   si no, huevos, mortalidad, alimento (genética desconocida = postura). Con `tipo`: solo ese paso. */
function pasosRegistro(lote, tipo) {
  const copia = t => ({ tipo: t, pregunta: _PASOS_REGISTRO[t].pregunta, unidades: _PASOS_REGISTRO[t].unidades.slice() });
  if (tipo) return _PASOS_REGISTRO[tipo] ? [copia(tipo)] : [];
  const g = GENETICAS.find(x => x.id === (lote && lote.genetica));
  if (g && modoDe(g) === 'carne') return ['peso', 'mortalidad', 'alimento'].map(copia);
  const aves = lote && lote.avesInicio;
  if (typeof aves === 'number' && Number.isFinite(aves) && aves < 50) return ['huevos', 'mortalidad'].map(copia); // sin avesInicio válido no es traspatio
  return ['huevos', 'mortalidad', 'alimento'].map(copia);
}

/* Valor del registro de ayer (el día antes de `hoy`, 'YYYY-MM-DD') para ese lote y tipo: cantidad, kg o gramos.
   Si hay varios ese día gana el último por `editado || creado`. null si no hay o no es un número. */
function valorAyer(registros, loteId, tipo, hoy) {
  const campo = { huevos: 'cantidad', mortalidad: 'cantidad', alimento: 'kg', peso: 'gramos' }[tipo];
  if (!campo || !Array.isArray(registros)) return null;
  const d = fechaADate(hoy);
  d.setDate(d.getDate() - 1);
  const ayer = hoyLocal(d);
  let ultimo = null, sello = '';
  for (const r of registros) {
    if (!r || r.loteId !== loteId || r.tipo !== tipo || r.fecha !== ayer) continue;
    const s = String(r.editado || r.creado || '');
    if (!ultimo || s >= sello) { ultimo = r; sello = s; }
  }
  const v = ultimo && ultimo.datos ? ultimo.datos[campo] : null;
  return typeof v === 'number' && isFinite(v) ? v : null;
}
