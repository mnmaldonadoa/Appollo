/* =========================================================================
   APPOLLO · Cálculos puros de lote (sin DOM, sin almacenamiento)
   Fechas: cadenas locales 'YYYY-MM-DD'. Nunca se usa toISOString().
   ========================================================================= */

function fechaADate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function hoyLocal(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

/* Edad en días = edad al llegar + días enteros transcurridos desde la llegada. */
function edadDias(lote, fecha) {
  // Sin fecha de llegada válida (lote migrado de la v1 o respaldo manipulado) no hay días que contar.
  if (!fechaValida(lote.fechaLlegada) || !fechaValida(fecha)) return Number(lote.edadLlegadaDias) || 0;
  const a = fechaADate(lote.fechaLlegada), b = fechaADate(fecha);
  // UTC solo para contar días enteros sin que el cambio de hora afecte el resultado
  const dias = Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
    Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
  return lote.edadLlegadaDias + dias;
}

const _genDe = lote => GENETICAS.find(g => g.id === lote.genetica);
const _esCarne = g => modoDe(g) === 'carne';
const _delLote = (lote, registros, tipo) =>
  registros.filter(r => r.loteId === lote.id && r.tipo === tipo);
const _suma = (rs, campo) => rs.reduce((s, r) => s + (Number(r.datos && r.datos[campo]) || 0), 0);

function mortalidadTotal(lote, registros, fecha) {
  return _suma(_delLote(lote, registros, 'mortalidad').filter(r => r.fecha <= fecha), 'cantidad');
}

/* Aves vendidas hasta `fecha` (registros de venta de aves). */
function avesVendidas(lote, registros, fecha) {
  return _suma(_delLote(lote, registros, 'venta').filter(r => r.fecha <= fecha && r.datos && r.datos.que === 'aves'), 'cantidad');
}

/* Vivas en el galpón: las que llegaron menos las muertas y las vendidas. */
function avesVivas(lote, registros, fecha) {
  return lote.avesInicio - mortalidadTotal(lote, registros, fecha) - avesVendidas(lote, registros, fecha);
}

function mortalidadPct(lote, registros, fecha) {
  if (!(lote.avesInicio > 0)) return null;
  return 100 * mortalidadTotal(lote, registros, fecha) / lote.avesInicio;
}

function viabilidad(lote, registros, fecha) {
  const m = mortalidadPct(lote, registros, fecha);
  return m === null ? null : 100 - m;
}

/* Valores de referencia del día para `aves` aves (por defecto avesInicio).
   `altitud` se acepta por compatibilidad de firma; el estándar de guía no la usa. */
function estandarDia(lote, fecha, altitud, aves) {
  const g = _genDe(lote), d = edadDias(lote, fecha);
  const n = aves == null ? lote.avesInicio : aves;
  if (_esCarne(g)) {
    const c = g.carne;
    return {
      alimentoKg: n * consumoCarne(c, d) / 1000,
      huevos: 0, hdPct: null,
      pesoG: pesoStd(c, d),
      mortEsperada: c.mortBase / c.ciclo // % diario
    };
  }
  const p = g.postura, w = d / 7;
  const hd = hdStd(p, w);
  return {
    alimentoKg: n * consumoPostura(g, w) / 1000,
    huevos: n * hd / 100,
    hdPct: hd,
    pesoG: ewStd(p, w), // peso del huevo (g)
    mortEsperada: p.m / 7 * 100 // % diario
  };
}

function pctPostura(lote, registros, fecha) {
  const vivas = avesVivas(lote, registros, fecha);
  if (!(vivas > 0)) return null;
  const hs = _delLote(lote, registros, 'huevos').filter(r => r.fecha === fecha);
  if (!hs.length) return null;
  return 100 * _suma(hs, 'cantidad') / vivas;
}

/* Postura: kg de alimento del día / kg de huevo del día (peso de huevo de guía).
   Carne: alimento acumulado / kg vivos (último peso registrado × aves vivas). */
function conversion(lote, registros, fecha) {
  const vivas = avesVivas(lote, registros, fecha);
  if (!(vivas > 0)) return null;
  const g = _genDe(lote);
  if (_esCarne(g)) {
    const alim = _suma(_delLote(lote, registros, 'alimento').filter(r => r.fecha <= fecha), 'kg');
    const ps = _delLote(lote, registros, 'peso').filter(r => r.fecha <= fecha).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
    if (!ps.length || !alim) return null;
    const kgVivo = vivas * (Number(ps[ps.length - 1].datos.gramos) || 0) / 1000;
    return kgVivo > 0 ? alim / kgVivo : null;
  }
  const alim = _suma(_delLote(lote, registros, 'alimento').filter(r => r.fecha === fecha), 'kg');
  const huevos = _suma(_delLote(lote, registros, 'huevos').filter(r => r.fecha === fecha), 'cantidad');
  const kgHuevo = huevos * ewStd(g.postura, edadDias(lote, fecha) / 7) / 1000;
  return alim > 0 && kgHuevo > 0 ? alim / kgHuevo : null;
}

/* Real ÷ estándar × 100. Postura: % postura vs HD estándar. Carne: último peso vs peso estándar. */
function rendimiento(lote, registros, fecha) {
  const g = _genDe(lote), e = estandarDia(lote, fecha);
  if (_esCarne(g)) {
    const ps = _delLote(lote, registros, 'peso').filter(r => r.fecha <= fecha).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
    if (!ps.length || !(e.pesoG > 0)) return null;
    return 100 * (Number(ps[ps.length - 1].datos.gramos) || 0) / e.pesoG;
  }
  const real = pctPostura(lote, registros, fecha);
  return real === null || !(e.hdPct > 0) ? null : 100 * real / e.hdPct;
}

/* ---------------------- Validación de un registro ----------------------
   validarRegistro(tipo, datos, lote, registros, fecha) -> {ok, mensaje?, duplicado?}
   `duplicado` (con ok:true) avisa que ya existe un registro del mismo lote, tipo y día. */
const TIPOS_DIARIOS = ['alimento', 'huevos', 'mortalidad', 'peso'];

function fechaValida(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return hoyLocal(fechaADate(s)) === s; // descarta 2026-02-30, mes 13, etc.
}

function validarRegistro(tipo, datos, lote, registros, fecha) {
  const no = mensaje => ({ ok: false, mensaje });
  const d = datos || {}, regs = registros || [];
  const entero = x => x !== '' && x !== null && x !== undefined && Number.isInteger(Number(x));
  const texto = x => typeof x === 'string' && x.trim() !== '';
  if (!lote) return no('Elige un lote');
  if (!fechaValida(fecha)) return no('La fecha no es válida');
  if (fecha > hoyLocal()) return no('La fecha no puede ser futura');
  if (fechaValida(lote.fechaLlegada) && fecha < lote.fechaLlegada)
    return no('La fecha es anterior a la llegada del lote (' + lote.fechaLlegada + ')');

  switch (tipo) {
    case 'mortalidad': {
      if (!entero(d.cantidad) || Number(d.cantidad) < 0) return no('Las aves muertas deben ser un número entero de 0 o más'); // 0 = «hoy no murió ninguna»
      const vivas = Math.max(0, avesVivas(lote, regs, fecha));
      if (Number(d.cantidad) > vivas) return no('Solo quedan ' + vivas + ' aves en el lote');
      break;
    }
    case 'alimento':
      if (!(Number.isFinite(Number(d.kg)) && Number(d.kg) > 0) || d.kg === null || d.kg === '') return no('Los kilos de alimento deben ser mayores que 0');
      break;
    case 'huevos':
      if (!entero(d.cantidad) || Number(d.cantidad) < 0) return no('Los huevos deben ser un número entero de 0 o más');
      if (d.rotos !== undefined && d.rotos !== null && d.rotos !== '') {
        if (!entero(d.rotos) || Number(d.rotos) < 0) return no('Los huevos rotos deben ser un número entero de 0 o más');
        if (Number(d.rotos) > Number(d.cantidad)) return no('Los huevos rotos no pueden ser más que los recogidos');
      }
      break;
    case 'peso':
      if (!(Number.isFinite(Number(d.gramos)) && Number(d.gramos) > 0) || d.gramos === null || d.gramos === '') return no('El peso debe ser mayor que 0 gramos');
      break;
    case 'vacuna':
      if (!texto(d.nombre)) return no('Escribe el nombre de la vacuna');
      break;
    case 'sanidad':
      if (!texto(d.enfermedad) && !texto(d.tratamiento)) return no('Escribe la enfermedad o el tratamiento');
      if (d.retiroDias !== undefined && d.retiroDias !== null && d.retiroDias !== '' &&
        (!entero(d.retiroDias) || Number(d.retiroDias) < 0)) return no('Los días de retiro deben ser un número entero de 0 o más');
      if (d.ultimoDia !== undefined && d.ultimoDia !== null && d.ultimoDia !== '') {
        if (!fechaValida(d.ultimoDia)) return no('El último día de tratamiento no es una fecha válida');
        if (fechaValida(lote.fechaLlegada) && d.ultimoDia < lote.fechaLlegada) return no('El último día de tratamiento es anterior a la llegada del lote');
        if (d.ultimoDia > _masDias(fecha, 30)) return no('El último día de tratamiento puede estar como mucho a 30 días');
      }
      break;
    case 'venta': { // huevos (sueltos o en cubetas de 30) o aves vendidas, con su precio por unidad
      const unidades = { huevos: ['huevos', 'cubetas'], aves: ['aves'] }[d.que];
      if (!unidades) return no('Elige qué vendiste: huevos o aves');
      if (d.unidad !== undefined && d.unidad !== null && !unidades.includes(d.unidad)) return no('La unidad de la venta no es válida');
      if (!entero(d.cantidad) || Number(d.cantidad) < 1) return no('La cantidad vendida debe ser un número entero de 1 o más');
      if (d.que === 'aves' && Number(d.cantidad) > avesVivas(lote, regs, fecha)) return no('No puedes vender más aves de las que tienes vivas');
      if (!(Number.isFinite(Number(d.precio)) && Number(d.precio) >= 0) || d.precio === '' || d.precio === null) return no('El precio debe ser un número de 0 o más');
      break;
    }
    case 'plan': // labor del plan del ciclo (la crea Plan.marcarHecha)
      if (!texto(d.titulo)) return no('Falta el título de la labor');
      break;
    default:
      return no('Tipo de registro desconocido');
  }
  const dup = TIPOS_DIARIOS.includes(tipo) &&
    regs.some(r => r && r.loteId === lote.id && r.tipo === tipo && r.fecha === fecha);
  return dup ? { ok: true, duplicado: true } : { ok: true };
}

/* ---------------------- Estado sanitario del lote ----------------------
   estadoSanitario(lote, registros, vacunasPlan, fecha) -> 'verde' | 'ambar' | 'rojo'
   Rojo: vacuna vencida sin aplicar, retiro de medicamento activo o mortalidad de hoy > 2× la esperada.
   Ámbar: vacuna para hoy o mañana, mortalidad de hoy > 1,5× la esperada, o lote activo con más de
   3 días desde la llegada y sin registros hoy, ayer ni anteayer. Un lote cerrado no exige vacunas ni registros. */
function _masDias(fecha, n) {
  const d = fechaADate(fecha);
  d.setDate(d.getDate() + n);
  return hoyLocal(d);
}

function estadoSanitario(lote, registros, vacunasPlan, fecha) {
  const regs = (registros || []).filter(r => r && r.loteId === lote.id);
  const vacs = (vacunasPlan || []).filter(v => v && v.loteId === lote.id && !v.fechaAplicada && !v.sinDato && v.fechaPrevista);
  const activo = lote.estado === 'activo', manana = _masDias(fecha, 1);
  let ambar = false;

  if (activo) {
    if (vacs.some(v => v.fechaPrevista < fecha)) return 'rojo';
    if (vacs.some(v => v.fechaPrevista === fecha || v.fechaPrevista === manana)) ambar = true;
  }
  for (const r of regs) {
    const dias = Number(r.datos && r.datos.retiroDias) || 0;
    const fin = _masDias(r.datos && fechaValida(r.datos.ultimoDia) ? r.datos.ultimoDia : r.fecha, dias); // desde el último día de tratamiento
    if (r.tipo === 'sanidad' && dias > 0 && r.fecha <= fecha && fecha <= fin) return 'rojo';
  }

  const g = _genDe(lote);
  const muertes = _suma(regs.filter(r => r.tipo === 'mortalidad' && r.fecha === fecha), 'cantidad');
  if (g && muertes > 0 && typeof lote.fechaLlegada === 'string') {
    const base = avesVivas(lote, regs, fecha) + muertes; // aves al empezar el día
    const esp = base > 0 ? estandarDia(lote, fecha).mortEsperada : 0;
    if (esp > 0) {
      const pct = 100 * muertes / base;
      if (pct > 2 * esp) return 'rojo';
      if (pct > 1.5 * esp) ambar = true;
    }
  }

  if (activo && typeof lote.fechaLlegada === 'string' && fechaValida(lote.fechaLlegada)) {
    const desde = edadDias({ fechaLlegada: lote.fechaLlegada, edadLlegadaDias: 0 }, fecha);
    const inicio = _masDias(fecha, -2);
    if (desde > 3 && !regs.some(r => r.fecha >= inicio && r.fecha <= fecha)) ambar = true;
  }
  return ambar ? 'ambar' : 'verde';
}

/* Nueva cantidad de un ítem de inventario tras gastar `kg` de alimento (kg negativo = devolver).
   Convierte a la unidad del ítem con kgPorUnidad; nunca baja de 0. Si no puede convertir, no cambia. */
function calcularDescuento(item, kg) {
  const cant = item ? item.cantidad : undefined;
  if (typeof kg !== 'number' || !Number.isFinite(kg) || !Number.isFinite(Number(cant))) return cant;
  let por = 1;
  if (item.unidad !== 'kg') {
    por = Number(item.kgPorUnidad);
    if (!(por > 0) || !Number.isFinite(por)) return cant;
  }
  const nueva = Number(cant) - kg / por;
  return Math.max(0, Math.round(nueva * 1e6) / 1e6);
}

/* Kg realmente quitados del stock al aplicar `kg` (positivo: salieron; negativo: se devolvieron; 0 si nada cambió). */
function kgDescontados(item, kg) {
  if (!item) return 0;
  const nueva = Number(calcularDescuento(item, kg)), cant = Number(item.cantidad);
  const por = item.unidad === 'kg' ? 1 : Number(item.kgPorUnidad);
  if (!Number.isFinite(nueva) || !Number.isFinite(cant) || !(por > 0)) return 0;
  return Math.round((cant - nueva) * por * 1e6) / 1e6;
}

/* ---------------------- Reportes por período ----------------------
   resumenReporte(lote, registros, desde, hasta, precios) -> cifras del período [desde, hasta] (inclusive, 'YYYY-MM-DD').
   Flujos (mortalidad, huevos, alimento del período) solo cuentan registros dentro del período y del lote.
   Estados acumulados: en carne, el último peso (hasta `hasta`) y el alimento acumulado desde la llegada.
   Todo valor sin datos suficientes es null; nunca NaN ni Infinity. */
const _repR6 = x => Math.round(x * 1e6) / 1e6;
const _repFin = x => (typeof x === 'number' && Number.isFinite(x) ? _repR6(x) : null);
const _repPrecio = p => (typeof p === 'number' && Number.isFinite(p) && p >= 0 ? p : null);
const _repMasDias = (f, n) => { const d = fechaADate(f); d.setDate(d.getDate() + n); return hoyLocal(d); };

function resumenReporte(lote, registros, desde, hasta, precios) {
  if (!fechaValida(hasta)) hasta = fechaValida(desde) ? desde : hoyLocal();
  if (!fechaValida(desde)) desde = hasta;
  if (desde > hasta) desde = hasta;
  const pr = precios || {}, regs = (registros || []).filter(r => r && r.loteId === lote.id);
  const en = tipo => regs.filter(r => r.tipo === tipo && r.fecha >= desde && r.fecha <= hasta);
  const g = _genDe(lote), carne = !!g && _esCarne(g);
  const a = fechaADate(desde), b = fechaADate(hasta);
  const dias = Math.max(1, Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
    Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000) + 1);

  const ini = lote.avesInicio > 0 ? avesVivas(lote, regs, _repMasDias(desde, -1)) : 0, fin = avesVivas(lote, regs, hasta);
  const viab = ini > 0 ? 100 * Math.max(0, fin) / ini : null;
  const mortalidad = _suma(en('mortalidad'), 'cantidad');
  const alim = en('alimento'), alimentoKg = _suma(alim, 'kg');
  const costoAlimento = alim.length && _repPrecio(pr.kgAlimento) !== null ? alimentoKg * pr.kgAlimento : null;

  let produccion = null, cubetas = null, pct = null, conv = null, ingreso = null;
  if (carne) {
    const ps = regs.filter(r => r.tipo === 'peso' && r.fecha <= hasta && Number(r.datos && r.datos.gramos) > 0)
      .sort((x, y) => (x.fecha < y.fecha ? -1 : 1));
    const biomasa = ps.length && fin > 0 ? Number(ps[ps.length - 1].datos.gramos) * fin / 1000 : null;
    const acum = _suma(regs.filter(r => r.tipo === 'alimento' && r.fecha <= hasta), 'kg');
    produccion = biomasa;
    conv = biomasa > 0 && acum > 0 ? acum / biomasa : null;
    ingreso = biomasa !== null && _repPrecio(pr.kgPeso) !== null ? biomasa * pr.kgPeso : null;
  } else {
    const hs = en('huevos');
    if (hs.length) {
      const total = _suma(hs, 'cantidad'), fechas = [...new Set(hs.map(r => r.fecha))];
      const vivasDias = fechas.reduce((s, f) => s + Math.max(0, avesVivas(lote, regs, f)), 0);
      let masaKg = 0;
      for (const f of fechas) {
        let e = null;
        try { e = g ? estandarDia(lote, f).pesoG : null; } catch (x) { e = null; }
        masaKg += _suma(hs.filter(r => r.fecha === f), 'cantidad') * (e > 0 ? e : NaN) / 1000;
      }
      produccion = total; cubetas = total / 30;
      pct = vivasDias > 0 ? 100 * total / vivasDias : null;
      conv = alimentoKg > 0 && masaKg > 0 ? alimentoKg / masaKg : null;
      ingreso = _repPrecio(pr.cubeta) !== null ? Math.max(0, total - _suma(hs, 'rotos')) / 30 * pr.cubeta : null;
    }
  }
  const ing = _repFin(ingreso), cos = _repFin(costoAlimento);
  const vs = en('venta'), ventas = vs.length ? _repR6(_suma(vs, 'total')) : null;
  return { ventas, avesVendidas: _suma(vs.filter(r => r.datos && r.datos.que === 'aves'), 'cantidad'),
    ventasMenosAlimento: ventas !== null && cos !== null ? _repR6(ventas - cos) : null, desde, hasta, dias, carne, viabilidad: _repFin(viab), conversion: _repFin(conv), produccion: _repFin(produccion),
    cubetas: _repFin(cubetas), pctPostura: _repFin(pct), mortalidad, alimentoKg: _repFin(alimentoKg) || 0,
    costoAlimento: cos, ingreso: ing, margen: ing !== null && cos !== null ? _repR6(ing - cos) : null };
}

/* periodoReporte(lote, 'semana'|'mes'|'ciclo', hoy[, registros]) -> {desde, hasta}.
   Semana = últimos 7 días con hoy; mes = últimos 30. Ciclo = llegada → hoy (lote cerrado: su último registro,
   o su fecha de cierre, o la llegada). */
function periodoReporte(lote, periodo, hoy, registros) {
  if (!fechaValida(hoy)) hoy = hoyLocal();
  if (periodo === 'semana') return { desde: _repMasDias(hoy, -6), hasta: hoy };
  if (periodo === 'mes') return { desde: _repMasDias(hoy, -29), hasta: hoy };
  const fs = (registros || []).filter(r => r && r.loteId === lote.id && fechaValida(r.fecha)).map(r => r.fecha).sort();
  // Sin llegada válida: el ciclo arranca en el primer registro, o en hoy si no hay ninguno.
  const desde = fechaValida(lote.fechaLlegada) ? lote.fechaLlegada : fs.length ? fs[0] : hoy;
  let hasta = hoy;
  if (lote.estado !== 'activo') hasta = fs.length ? fs[fs.length - 1] : fechaValida(lote.fechaCierre) ? lote.fechaCierre : desde;
  return { desde, hasta: hasta < desde ? desde : hasta };
}

const _REP_PERIODOS = { semana: 'Última semana', mes: 'Último mes', ciclo: 'Ciclo completo' };

/* Texto plano para WhatsApp. Lo que no se pudo calcular va como "—". */
function textoReporte(resumen, lote, periodo, granja) {
  const g = _genDe(lote), n = x => (x === null || x === undefined ? null : formatoNumero(Math.round(x * 10) / 10));
  const dd = f => (f ? f.slice(8, 10) + '/' + f.slice(5, 7) + '/' + f.slice(0, 4) : '—');
  const con = (x, f) => (x === null || x === undefined ? '—' : f(x));
  const dinero = x => (x === null || x === undefined ? '—' : (x < 0 ? '-$' : '$') + formatoNumero(Math.abs(x), 2));
  const prod = resumen.carne
    ? con(resumen.produccion, x => n(x) + ' kg de pollo en pie (estimado)')
    : resumen.produccion === null ? '—' : `${formatoNumero(resumen.produccion)} huevos (${n(resumen.cubetas)} cubetas de 30)`;
  const nombre = (granja && granja.nombre ? granja.nombre + ' · ' : '') + (lote.nombre || 'Lote');
  return [
    `Reporte Appollo · ${nombre}`,
    `Genética: ${g ? g.nombre : lote.genetica || '—'}`,
    `Período: ${_REP_PERIODOS[periodo] || 'Período'} (${dd(resumen.desde)} al ${dd(resumen.hasta)}, ${formatoNumero(resumen.dias || 0)} ${resumen.dias === 1 ? 'día' : 'días'})`,
    '',
    `Viabilidad: ${con(resumen.viabilidad, x => n(x) + ' %')}`,
    `Mortalidad: ${formatoNumero(resumen.mortalidad || 0)} ${resumen.mortalidad === 1 ? 'ave' : 'aves'}`,
    `Producción: ${prod}`,
    ...(resumen.carne ? [] : [`% de postura: ${con(resumen.pctPostura, x => n(x) + ' %')}`]),
    `Conversión: ${con(resumen.conversion, x => formatoNumero(Math.round(x * 100) / 100) + ' kg de alimento por kg')}`,
    `Alimento: ${formatoNumero(Math.round((resumen.alimentoKg || 0) * 10) / 10)} kg`,
    `Costo de alimento: ${dinero(resumen.costoAlimento)}`,
    `Ingreso: ${dinero(resumen.ingreso)}`,
    `Margen: ${dinero(resumen.margen)}`,
    ...(resumen.ventas === null || resumen.ventas === undefined ? [] : [`Ventas: ${dinero(resumen.ventas)}`, `Ventas menos alimento: ${dinero(resumen.ventasMenosAlimento)}`]),
    ...(typeof pieVersion === 'function' ? ['', pieVersion(), AVISO_VETERINARIO] : [])
  ].join('\n');
}


/* =========================================================================
   Plan del ciclo — lógica pura (sin DOM). Fechas locales 'YYYY-MM-DD'.
   Fila de tarea: { fechaBase, desdeDia, cadaDias?, hastaDia?, proxima?, estado, hechas:[{fecha,...}], quimico? }
   `proxima` (opcional, solo repetitivas): fecha elegida con «Mover fecha»; vale mientras sea posterior a la última hecha.
   ========================================================================= */
const PLAN_GRACIA_DIAS = 3; // una ocurrencia sin hacer sigue "atrasada" hasta 3 días; después se salta a la siguiente
const PLAN_OMITIR_DIAS = 30; // una única sin hastaDia que nadie marcó pasa a 'omitida' 30 días después de su fecha
const PLAN_AVISO_ETIQUETA_DIAS = 14; // días que dura el aviso «revisa en la etiqueta el retiro» tras la última aplicación

function _planDiffDias(a, b) { // días enteros de a a b (b − a), tolerante al cambio de hora
  return Math.round((fechaADate(b) - fechaADate(a)) / 86400000);
}

/* Próxima fecha de la tarea, o null si está quitada o ya pasó hastaDia (contado desde fechaBase).
   - Con hechas y cadaDias: la última hecha + cadaDias.
   - Única (sin cadaDias): fechaBase + desdeDia; sin hastaDia ni hechas, null pasados 30 días de esa fecha (omitida).
   - Repetitiva sin hechas: ocurrencia de la rejilla fechaBase + desdeDia + k·cadaDias; la más reciente <= hoy
     si dista <= 3 días (sale atrasada/hoy, una sola vez), si no la siguiente > hoy. Nunca antes de fechaBase + desdeDia. */
function proximaFecha(t, hoy) {
  if (!t || t.estado === 'quitada' || !fechaValida(t.fechaBase)) return null;
  if (!fechaValida(hoy)) hoy = hoyLocal();
  const inicio = _masDias(t.fechaBase, Number(t.desdeDia) || 0);
  const cada = Number(t.cadaDias) > 0 ? Number(t.cadaDias) : 0;
  const hechas = (t.hechas || []).map(h => h && h.fecha).filter(fechaValida).sort();
  let cand;
  if (!cada) {
    cand = inicio;
    if ((t.hastaDia == null || t.hastaDia === '') && !hechas.length && _planDiffDias(inicio, hoy) > PLAN_OMITIR_DIAS) return null; // omitida
  } else if (fechaValida(t.proxima) && (!hechas.length || t.proxima > hechas[hechas.length - 1])) cand = t.proxima; // «Mover fecha»
  else if (hechas.length) cand = _masDias(hechas[hechas.length - 1], cada);
  else if (hoy <= inicio) cand = inicio;
  else {
    const k = Math.floor(_planDiffDias(inicio, hoy) / cada);
    const previa = _masDias(inicio, k * cada); // <= hoy
    cand = _planDiffDias(previa, hoy) <= PLAN_GRACIA_DIAS ? previa : _masDias(previa, cada);
  }
  if (t.hastaDia != null && t.hastaDia !== '') {
    const limite = _masDias(t.fechaBase, Number(t.hastaDia));
    if (cand > limite) return null;
    if (!hechas.length && hoy > limite) return null; // nadie la hizo y ya pasó su ventana: omitida
  }
  return cand;
}

/* 'hecha' (única ya hecha, o serie con hechas que ya terminó) | 'atrasada' | 'hoy' | 'proxima' | 'quitada'
   | 'omitida' (pasó hastaDia sin ninguna hecha, o única sin hastaDia que lleva más de 30 días sin hacerse). */
function estadoTarea(t, hoy) {
  if (!t) return 'quitada';
  if (t.estado === 'quitada') return 'quitada';
  if (!fechaValida(hoy)) hoy = hoyLocal();
  const conHechas = Array.isArray(t.hechas) && t.hechas.length > 0;
  const repetitiva = Number(t.cadaDias) > 0;
  if (conHechas && !repetitiva) return 'hecha';
  const p = proximaFecha(t, hoy);
  if (p === null) return conHechas ? 'hecha' : 'omitida';
  return p < hoy ? 'atrasada' : p === hoy ? 'hoy' : 'proxima';
}

/* Días de retiro de una aplicación `h` de la tarea (cuyas hechas son `hechas`):
   1) los de la etiqueta anotados en esa hecha (h.etiquetaHuevoDias / etiquetaCarneDias, entero >= 0);
   2) si no, los del catálogo (quimico.retiroHuevoDias / retiroCarneDias);
   3) si el catálogo no trae dato, los de la etiqueta anotados en la hecha anterior más reciente de la MISMA tarea
      (así el último día de un tratamiento no pierde lo que se leyó en la etiqueta el primer día). Huevo y carne aparte. */
const _diasEnt = x => (typeof x === 'number' && Number.isInteger(x) && x >= 0 ? x : null);
const _clave = campo => (campo === 'huevo' ? 'etiquetaHuevoDias' : 'etiquetaCarneDias');
function _diasRetiro(q, h, campo, hechas) {
  const e = _diasEnt(h && h[_clave(campo)]);
  if (e !== null) return e;
  const k = campo === 'huevo' ? 'retiroHuevoDias' : 'retiroCarneDias', d = Number(q[k]);
  if (q[k] != null && Number.isFinite(d)) return d;
  let mejor = null;
  for (const o of hechas || []) {
    if (!o || o === h || !fechaValida(o.fecha) || o.fecha > h.fecha || _diasEnt(o[_clave(campo)]) === null) continue;
    if (mejor === null || o.fecha >= mejor.fecha) mejor = o;
  }
  return mejor ? mejor[_clave(campo)] : null;
}

/* Retiro vigente: máximo de fechaHecha + díasDeRetiro de todas las aplicaciones químicas hechas (también de
   tareas quitadas) cuya fecha de fin sea >= hoy. La fecha de una hecha química es el ÚLTIMO día de tratamiento: en
   tratamientos de varios días se registra otra hecha con la última dosis y el retiro se cuenta desde la más reciente
   (las anteriores nunca lo acortan). La fecha devuelta es el último día bloqueado ('hasta' inclusive: se puede vender
   desde el día siguiente), igual que estadoSanitario/alertaRetiro. Los días salen de _diasRetiro (etiqueta anotada o
   `t.quimico`, copiado del catálogo). `vacunasPlanAplicadas` se acepta solo por compatibilidad de API: las vacunas
   del plan no tienen retiro aquí y se ignoran. */
function retiroVigente(tareas, vacunasPlanAplicadas, hoy) {
  if (!fechaValida(hoy)) hoy = hoyLocal();
  const out = { huevo: null, carne: null };
  for (const t of tareas || []) {
    const q = t && t.quimico;
    if (!q) continue;
    for (const h of t.hechas || []) {
      if (!h || !fechaValida(h.fecha)) continue;
      for (const campo of ['huevo', 'carne']) {
        const dias = _diasRetiro(q, h, campo, t.hechas);
        if (!(dias > 0)) continue;
        const fin = _masDias(h.fecha, dias);
        if (fin >= hoy && (out[campo] === null || fin > out[campo])) out[campo] = fin;
      }
    }
  }
  return out;
}

/* Campo opcional «Días de retiro según la etiqueta»: '' / null -> {valor:null}; entero 0-365 -> {valor}; si no {mensaje}. */
function diasEtiqueta(raw) {
  const MSG = { mensaje: 'Los días de retiro deben ser un número entero de 0 a 365' };
  const v = typeof raw === 'string' ? raw.trim() : raw;
  if (v === '' || v === null || v === undefined) return { valor: null };
  if (typeof v === 'string' ? !/^\d+$/.test(v) : typeof v !== 'number') return MSG;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 365 ? { valor: n } : MSG;
}

/* Avisos «revisa en la etiqueta»: por cada tarea química que reciben las aves (quimico.enAves) cuya última hecha
   (<= hoy) fue hace 14 días o menos y que no tiene retiro conocido (ni en el catálogo ni anotado de la etiqueta en esa
   hecha ni en una hecha anterior de la misma tarea). Nombre: producto anotado, si no el ingrediente activo, si no el título. Huevo solo cuenta si el lote no es de carne (`modo` 'huevos' o desconocido). También tareas quitadas.
   -> [{tareaId, loteId, fecha, huevo, carne, texto}]. */
function avisosEtiqueta(tareas, hoy, modo) {
  if (!fechaValida(hoy)) hoy = hoyLocal();
  const out = [], desde = _masDias(hoy, -PLAN_AVISO_ETIQUETA_DIAS);
  for (const t of tareas || []) {
    const q = t && t.quimico;
    if (!q || q.enAves !== true) continue;
    const hs = (t.hechas || []).filter(h => h && fechaValida(h.fecha) && h.fecha <= hoy);
    if (!hs.length) continue;
    const h = hs.reduce((a, b) => (b.fecha >= a.fecha ? b : a));
    if (h.fecha < desde) continue;
    const huevo = modo !== 'carne' && _diasRetiro(q, h, 'huevo', hs) === null, carne = _diasRetiro(q, h, 'carne', hs) === null;
    if (!huevo && !carne) continue;
    const nombre = (typeof h.producto === 'string' && h.producto.trim()) || (typeof q.ingredienteActivo === 'string' && q.ingredienteActivo.trim()) || t.titulo || 'el producto';
    const que = huevo && carne ? 'huevos y carne antes de venderlos' : huevo ? 'huevos antes de venderlos' : 'carne antes de venderla';
    out.push({ tareaId: t.id, loteId: t.loteId, fecha: h.fecha, huevo, carne,
      texto: 'Aplicaste ' + nombre + ' el ' + h.fecha.slice(8, 10) + '/' + h.fecha.slice(5, 7) + ': revisa en la etiqueta el retiro en ' + que });
  }
  return out;
}

/* Tarea propia: { titulo, categoria, fecha, cadaDias?, detalle? } -> {mensaje} | {tarea}.
   El título se guarda tal cual (el escape es de la vista). CATEGORIAS_PLAN vive en catalogo.js (se carga después):
   se lee en el momento de la llamada. */
function validarTareaPropia(o) {
  const no = mensaje => ({ mensaje });
  if (!o || typeof o !== 'object') return no('Faltan los datos de la tarea');
  const titulo = typeof o.titulo === 'string' ? o.titulo.trim() : '';
  if (!titulo) return no('Escribe un título para la tarea');
  if (titulo.length > 80) return no('El título admite hasta 80 caracteres');
  if (!CATEGORIAS_PLAN.some(x => x.id === o.categoria)) return no('Elige una categoría');
  if (!fechaValida(o.fecha)) return no('La fecha no es válida');
  let cadaDias;
  const raw = typeof o.cadaDias === 'string' ? o.cadaDias.trim() : o.cadaDias;
  if (raw !== '' && raw != null) {
    if (typeof raw !== 'number' && !(typeof raw === 'string' && /^\d+$/.test(raw))) return no('La repetición debe ser un número entero de 1 a 365 días');
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > 365) return no('La repetición debe ser un número entero de 1 a 365 días');
    cadaDias = n;
  }
  const tarea = { origen: 'propia', categoria: o.categoria, titulo,
    detalle: typeof o.detalle === 'string' ? o.detalle.trim() : '', desdeDia: 0, fechaBase: o.fecha };
  if (cadaDias) tarea.cadaDias = cadaDias;
  return { tarea };
}

/* Valor inicial del contador de la hoja Registrar y la cifra sugerida. Los contadores empiezan en 0: quien cuenta con «+»
   no suma encima del estándar. El estándar va aparte como sugerencia («Lo normal hoy: unos N», botón «Usar N»).
   -> {valor, sugerido: número | null, ultimo?: true (peso: el último registrado)} */
function sugerenciaRegistro(tipo, lote, registros, hoy, altitud) {
  const g = typeof GENETICAS !== 'undefined' ? GENETICAS.find(x => x.id === lote.genetica) : null;
  const vivas = g ? Math.max(0, avesVivas(lote, registros || [], hoy)) : 0;
  let e = null;
  if (g) { try { e = estandarDia(lote, hoy, altitud, vivas); } catch (x) { e = null; } }
  const ok = x => Number.isFinite(x) && x >= 0.5; // lo que se redondea a 0 no es una sugerencia
  if (tipo === 'mortalidad') return { valor: 1, sugerido: null };
  if (tipo === 'alimento') return { valor: 0, sugerido: e && e.alimentoKg >= 0.05 ? Math.round(e.alimentoKg * 10) / 10 : null };
  if (tipo === 'huevos') return { valor: 0, sugerido: e && ok(e.huevos) ? Math.round(e.huevos) : null };
  if (tipo === 'peso') {
    const ps = (registros || []).filter(r => r.loteId === lote.id && r.tipo === 'peso' && Number(r.datos && r.datos.gramos) > 0)
      .sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
    if (ps.length) return { valor: Math.round(Number(ps[ps.length - 1].datos.gramos)), sugerido: null, ultimo: true };
    return { valor: 0, sugerido: g && modoDe(g) === 'carne' && e && ok(e.pesoG) ? Math.round(e.pesoG) : null };
  }
  return { valor: 0, sugerido: null };
}

/* 'YYYY-MM-DD' -> 'DD/MM' (fechas cortas, como se dicen). Lo que no es fecha se devuelve tal cual. */
function fechaCorta(f) {
  return typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f) ? f.slice(8, 10) + '/' + f.slice(5, 7) : String(f || '');
}

/* ------------------------------ Unidades ------------------------------
   Todo se guarda en kg (alimento) y en gramos (peso de las aves); la unidad elegida solo cambia lo que se anota.
   Quintal = 100 lb. El saco no tiene tamaño fijo: se pasa kgSaco (Ajustes, 40 kg por defecto). */
const UNIDADES_ALIMENTO = [['kg', 'kg', 1], ['lb', 'libras', 0.45359237], ['qq', 'quintales', 45.359237], ['saco', 'sacos', null]];
const UNIDADES_PESO = [['g', 'gramos', 1], ['lb', 'libras', 453.59237], ['kg', 'kilos', 1000]];
const _factorAlimento = (u, kgSaco) => {
  const x = UNIDADES_ALIMENTO.find(z => z[0] === u);
  if (!x) return NaN;
  if (x[2] !== null) return x[2];
  const s = Number(kgSaco);
  return Number.isFinite(s) && s > 0 ? s : NaN;
};
const _num2 = v => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v.trim().replace(',', '.')) : NaN);
function aKg(valor, unidad, kgSaco) { return Math.round(_num2(valor) * _factorAlimento(unidad, kgSaco) * 1000) / 1000; }
function deKg(kg, unidad, kgSaco) { return Number(kg) / _factorAlimento(unidad, kgSaco); }
function aGramos(valor, unidad) { const x = UNIDADES_PESO.find(z => z[0] === unidad); return x ? _num2(valor) * x[2] : NaN; }
function deGramos(g, unidad) { const x = UNIDADES_PESO.find(z => z[0] === unidad); return x ? Number(g) / x[2] : NaN; }
/* Promedio en gramos de una muestra de pesos anotados en `unidad` (ignora vacíos, texto y no positivos); null si no hay ninguno. */
function promedioPesos(lista, unidad) {
  const gs = (lista || []).map(v => aGramos(v, unidad)).filter(g => Number.isFinite(g) && g > 0);
  return gs.length ? gs.reduce((a, b) => a + b, 0) / gs.length : null;
}
