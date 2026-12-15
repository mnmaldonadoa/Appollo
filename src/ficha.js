/* =========================================================================
   APPOLLO · Cálculos de la ficha del lote (puros: sin DOM, sin almacenamiento)
   modoFicha, cifraProtagonista, serieSemanal, tablaLote, lineaTiempo.
   Fechas: cadenas locales 'YYYY-MM-DD'. Sin datos o con datos malos devuelven null, nunca NaN.
   ========================================================================= */

const _FICHA_SEMANAS = 20;

const _fMasDias = (f, n) => { const d = fechaADate(f); d.setDate(d.getDate() + n); return hoyLocal(d); };
const _fNum = x => (typeof x === 'number' && isFinite(x) ? x : null);
const _fRedondea = x => (x === null ? null : Math.round(x * 10) / 10);
const _fMedia = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const _fRegs = (lote, registros, tipo) => (Array.isArray(registros) ? registros : []).filter(r => r && r.loteId === lote.id && r.tipo === tipo && fechaValida(r.fecha));
const _fGen = lote => (lote ? GENETICAS.find(g => g.id === lote.genetica) || null : null);
const _fEstandar = (lote, fecha, altitud, aves) => {
  if (!_fGen(lote) || !fechaValida(fecha)) return null;
  try { return estandarDia(lote, fecha, altitud, aves); } catch (e) { return null; }
};
const _fEsPostura = modo => modo === 'postura' || modo === 'traspatio';

/* Postura, carne o traspatio (carne si la genética es de carne; traspatio si no y avesInicio < 50). null sin genética. */
function modoFicha(lote) {
  const g = _fGen(lote);
  if (!g) return null;
  if (modoDe(g) === 'carne') return 'carne';
  const aves = lote.avesInicio;
  return typeof aves === 'number' && isFinite(aves) && aves < 50 ? 'traspatio' : 'postura';
}

/* Los 7 días que terminan en `hasta`, de más viejo a más nuevo. */
function _fSemana(hasta) {
  if (!fechaValida(hasta)) return [];
  const dias = [];
  for (let i = 6; i >= 0; i--) dias.push(_fMasDias(hasta, -i));
  return dias;
}

const _fHuevosDia = (lote, registros, f) => {
  const rs = _fRegs(lote, registros, 'huevos').filter(r => r.fecha === f);
  return rs.length ? rs.reduce((s, r) => s + (Number(r.datos && r.datos.cantidad) || 0), 0) : null;
};

function _fCifra(modo, etiqueta, unidad, valor, esperado, etiquetaCerrado) {
  valor = _fNum(valor); esperado = _fNum(esperado);
  return { modo, etiqueta, etiquetaCerrado: etiquetaCerrado || etiqueta, valor, unidad, esperado, diferencia: valor !== null && esperado !== null ? valor - esperado : null };
}

/* La cifra grande de la ficha: postura de la semana, peso medio o huevos por día, contra lo esperado. */
function cifraProtagonista(lote, registros, fecha, altitud) {
  const modo = modoFicha(lote);
  if (modo === 'carne') {
    const ps = _fRegs(lote, registros, 'peso').filter(r => r.fecha <= fecha)
      .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : String(a.editado || a.creado || '').localeCompare(String(b.editado || b.creado || ''))));
    const u = ps[ps.length - 1];
    const v = u ? _fNum(Number(u.datos && u.datos.gramos)) : null;
    const e = u ? _fEstandar(lote, u.fecha, altitud) : null;
    return _fCifra(modo, 'Peso medio', 'g', v, e ? e.pesoG : null);
  }
  const post = modo === 'postura';
  if (modo === null) return _fCifra(null, 'Postura de esta semana', '%', null, null, 'Postura de la última semana');
  const reales = [], esp = [];
  for (const f of _fSemana(fecha)) {
    const r = post ? pctPostura(lote, registros, f) : _fHuevosDia(lote, registros, f);
    if (_fNum(r) === null) continue;
    reales.push(r);
    // Traspatio: los huevos esperados son de las aves vivas ese día, no de las que llegaron.
    const e = _fEstandar(lote, f, altitud, modo === 'traspatio' ? avesVivas(lote, registros, f) : undefined);
    const x = e ? (post ? e.hdPct : e.huevos) : null;
    if (_fNum(x) !== null) esp.push(x);
  }
  return _fCifra(modo, post ? 'Postura de esta semana' : 'Huevos por día', post ? '%' : 'huevos', _fMedia(reales), esp.length ? _fMedia(esp) : null, post ? 'Postura de la última semana' : 'Huevos por día');
}

/* Semanas del ciclo completo: carne = días del ciclo / 7; postura y traspatio = semana final de la curva. null sin genética o sin dato. */
function semanasCiclo(lote) {
  const g = _fGen(lote);
  if (!g) return null;
  const v = modoFicha(lote) === 'carne' ? (g.carne && _fNum(g.carne.ciclo) !== null ? Math.round(g.carne.ciclo / 7) : null) : (g.postura ? _fNum(g.postura.fin) : null);
  return v !== null && v > 0 ? v : null;
}

/* Una entrada por semana de edad (las 20 últimas como máximo): real y estándar con 1 decimal. */
function serieSemanal(lote, registros, hasta, altitud) {
  const vacia = { real: [], estandar: [], etiquetas: [] };
  const modo = modoFicha(lote);
  if (modo === null || !fechaValida(hasta) || !fechaValida(lote.fechaLlegada)) return vacia;
  const llegada = Number(lote.edadLlegadaDias) || 0;
  const ultima = Math.floor(edadDias(lote, hasta) / 7) + 1;
  const primera = Math.max(Math.floor(llegada / 7) + 1, ultima - _FICHA_SEMANAS + 1);
  const out = { real: [], estandar: [], etiquetas: [] };
  const pesos = modo === 'carne' ? _fRegs(lote, registros, 'peso') : [];
  for (let n = primera; n <= ultima; n++) {
    const ini = _fMasDias(lote.fechaLlegada, (n - 1) * 7 - llegada), fin = _fMasDias(ini, 6);
    let real = null;
    if (modo === 'carne') {
      const ps = pesos.filter(r => r.fecha >= ini && r.fecha <= fin && r.fecha <= hasta).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
      if (ps.length) real = _fNum(Number(ps[ps.length - 1].datos && ps[ps.length - 1].datos.gramos));
    } else {
      const xs = [];
      for (let i = 0; i < 7; i++) {
        const f = _fMasDias(ini, i);
        if (f > hasta) break;
        const r = modo === 'postura' ? pctPostura(lote, registros, f) : _fHuevosDia(lote, registros, f);
        if (_fNum(r) !== null) xs.push(r);
      }
      real = _fMedia(xs);
    }
    const e = _fEstandar(lote, fin, altitud, modo === 'traspatio' ? avesVivas(lote, registros, fin > hasta ? hasta : fin) : undefined);
    const std = e ? (modo === 'carne' ? e.pesoG : modo === 'postura' ? e.hdPct : e.huevos) : null;
    out.real.push(_fRedondea(_fNum(real)));
    out.estandar.push(_fRedondea(_fNum(std)));
    out.etiquetas.push('sem. ' + n);
  }
  return out;
}

/* Tabla «Tu lote / Estándar»: mortalidad, alimento por ave y peso medio (postura) o conversión (carne). */
function tablaLote(lote, registros, hasta, altitud) {
  const modo = modoFicha(lote);
  const fila = (id, indicador, tuLote, estandar, unidad) => ({ id, indicador, tuLote: _fNum(tuLote), estandar: _fNum(estandar), unidad });
  const filas3 = modo === 'carne' ? ['conversion', 'Conversión', ''] : ['peso', 'Peso medio', 'g'];
  if (modo === null || !fechaValida(hasta)) {
    return [fila('mortalidad', 'Mortalidad acumulada', null, null, '%'), fila('alimento', 'Alimento por ave', null, null, 'g'), fila(filas3[0], filas3[1], null, null, filas3[2])];
  }
  const hayRegistros = (Array.isArray(registros) ? registros : []).some(r => r && r.loteId === lote.id);
  // Mortalidad acumulada vs lo esperado desde la llegada.
  let mort = null, mortStd = null;
  if (hayRegistros) {
    mort = mortalidadPct(lote, registros, hasta);
    if (fechaValida(lote.fechaLlegada) && lote.fechaLlegada <= hasta) {
      let suma = 0, ok = true;
      for (let f = lote.fechaLlegada, n = 0; f <= hasta && n < 1500; f = _fMasDias(f, 1), n++) {
        const e = _fEstandar(lote, f, altitud);
        if (!e || _fNum(e.mortEsperada) === null) { ok = false; break; }
        suma += e.mortEsperada;
      }
      mortStd = ok ? suma : null;
    }
  }
  // Alimento por ave (g/día) en los últimos 7 días con registro de alimento.
  const reales = [], esperados = [];
  const alim = _fRegs(lote, registros, 'alimento');
  for (const f of _fSemana(hasta)) {
    const rs = alim.filter(r => r.fecha === f);
    if (!rs.length) continue;
    const vivas = avesVivas(lote, registros, f);
    const e = _fEstandar(lote, f, altitud);
    if (!(vivas > 0) || !e || !(lote.avesInicio > 0)) continue;
    reales.push(rs.reduce((s, r) => s + (Number(r.datos && r.datos.kg) || 0), 0) * 1000 / vivas);
    esperados.push(e.alimentoKg * 1000 / lote.avesInicio);
  }
  let tercero;
  if (modo === 'carne') {
    tercero = fila('conversion', 'Conversión', conversion(lote, registros, hasta), null, '');
  } else {
    const ps = _fRegs(lote, registros, 'peso').filter(r => r.fecha <= hasta).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
    const u = ps[ps.length - 1];
    tercero = fila('peso', 'Peso medio', u ? Number(u.datos && u.datos.gramos) : null, null, 'g');
  }
  return [
    fila('mortalidad', 'Mortalidad acumulada', mort, mortStd, '%'),
    fila('alimento', 'Alimento por ave', _fMedia(reales), reales.length ? _fMedia(esperados) : null, 'g'),
    tercero
  ];
}

/* Línea del ciclo: {hechas, filas, rutina, quitadas}. Reparte como PlanCiclo.secciones, pero lo pendiente va en una lista
   ascendente por fecha, las labores de todos los días en `rutina` y los cambios de alimento como ítems `fase`. */
function lineaTiempo(lote, tareas, vacunas, hoy) {
  const out = { hechas: [], filas: [], rutina: [], quitadas: [] };
  if (!fechaValida(hoy)) hoy = hoyLocal();
  const semana = f => (fechaValida(f) && fechaValida(lote && lote.fechaLlegada) ? Math.floor(edadDias(lote, f) / 7) + 1 : null);
  const item = (tipo, id, titulo, fecha, estado, dato) => ({ tipo, id, titulo: String(titulo == null ? '' : titulo), fecha: fechaValida(fecha) ? fecha : null, semana: semana(fecha), estado, dato });
  const ultimaHecha = t => ((t.hechas || []).map(h => h && h.fecha).filter(fechaValida).sort().pop() || null);
  for (const t of tareas || []) {
    if (!t) continue;
    const estado = estadoTarea(t, hoy);
    if (estado === 'quitada') out.quitadas.push(item('tarea', t.id, t.titulo, String(t.quitadaEn || '').slice(0, 10), estado, t));
    else if (estado === 'hecha' || estado === 'omitida') out.hechas.push(item('tarea', t.id, t.titulo, ultimaHecha(t), estado, t));
    else {
      const it = item('tarea', t.id, t.titulo, proximaFecha(t, hoy), estado, t);
      (Number(t.cadaDias) === 1 && estado !== 'atrasada' ? out.rutina : out.filas).push(it);
    }
  }
  for (const v of vacunas || []) {
    if (!v) continue;
    if (v.fechaAplicada) { out.hechas.push(item('vacuna', v.id, v.nombre, v.fechaAplicada, 'hecha', v)); continue; }
    if (!fechaValida(v.fechaPrevista)) continue;
    out.filas.push(item('vacuna', v.id, v.nombre, v.fechaPrevista, v.fechaPrevista < hoy ? (v.sinDato ? 'sindato' : 'atrasada') : v.fechaPrevista === hoy ? 'hoy' : 'proxima', v));
  }
  // Cambios de alimento por venir, hasta el fin del ciclo.
  const g = _fGen(lote);
  if (g && fechaValida(lote.fechaLlegada) && lote.estado !== 'cerrado') {
    const modo = modoDe(g);
    const fin = modo === 'carne' ? Number(g.carne && g.carne.ciclo) : Number(g.postura && g.postura.fin) * 7;
    if (isFinite(fin)) {
      let prev = fase(g, modo, edadDias(lote, hoy));
      for (let d = edadDias(lote, hoy) + 1, f = _fMasDias(hoy, 1); d <= fin; d++, f = _fMasDias(f, 1)) {
        const nueva = fase(g, modo, d);
        if (nueva.id !== prev.id) {
          out.filas.push(item('fase', 'fase-' + nueva.id, 'Cambiar a alimento de ' + nueva.n.charAt(0).toLowerCase() + nueva.n.slice(1), f, 'proxima', nueva));
          prev = nueva;
        }
      }
    }
  }
  const orden = { tarea: 0, vacuna: 1, fase: 2 };
  out.filas.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || orden[a.tipo] - orden[b.tipo] || a.titulo.localeCompare(b.titulo));
  out.rutina.sort((a, b) => a.titulo.localeCompare(b.titulo));
  const desc = (a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')) || a.titulo.localeCompare(b.titulo);
  out.hechas.sort(desc); out.quitadas.sort(desc);
  return out;
}
