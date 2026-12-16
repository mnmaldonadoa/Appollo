/* =========================================================================
   APPOLLO · Reglas de alerta (puras: sin DOM, sin almacenamiento)
   Cada regla devuelve Alerta[]; generarAlertas las compone y ordena.
   Alerta{id, tipo, gravedad:'rojo'|'ambar'|'info', loteId?, texto, accion:{etiqueta, ruta}}
   ========================================================================= */

function _sumaDias(fecha, n) {
  const d = fechaADate(fecha);
  d.setDate(d.getDate() + n);
  return hoyLocal(d);
}
/* Número con coma decimal (formatoNumero vive en la interfaz; en pruebas sin DOM se usa un equivalente). */
const _num = (x, d) => (typeof formatoNumero === 'function' ? formatoNumero(x, d) : (d === undefined ? String(x) : Number(x).toFixed(d)).replace('.', ','));
/* 'YYYY-MM-DD' -> 'DD/MM' (puro, sin DOM). */
const _ddmm = f => f.slice(8, 10) + '/' + f.slice(5, 7);
const _rutaLote = l => '#/lote/' + l.id;
const _activos = lotes => lotes.filter(l => l.estado === 'activo');

function alertaVacunas(datos, hoy) {
  const out = [], manana = _sumaDias(hoy, 1);
  const activos = new Map(_activos(datos.lotes).map(l => [l.id, l])), sinDato = new Map();
  for (const v of datos.vacunasPlan || []) {
    const l = activos.get(v.loteId);
    if (!l || v.fechaAplicada) continue;
    // Lote que ya había llegado: las vacunas pasadas que el usuario no marcó no son «vencidas» (no sabemos): un aviso por lote.
    if (v.sinDato && v.fechaPrevista < hoy) { sinDato.set(l.id, (sinDato.get(l.id) || 0) + 1); continue; }
    let gravedad = null, cuando = '';
    if (v.fechaPrevista < hoy) { gravedad = 'rojo'; cuando = 'vencida (' + _ddmm(v.fechaPrevista) + ')'; }
    else if (v.fechaPrevista === hoy) { gravedad = 'ambar'; cuando = 'es hoy'; }
    else if (v.fechaPrevista === manana) { gravedad = 'ambar'; cuando = 'es mañana'; }
    if (!gravedad) continue;
    out.push({ id: 'vacuna-' + v.id, tipo: 'vacuna', gravedad, loteId: l.id,
      texto: 'Vacuna ' + v.nombre + ' · ' + l.nombre + ': ' + cuando,
      accion: { etiqueta: 'Ver lote', ruta: _rutaLote(l) + '/tiempo' } });
  }
  for (const [id, n] of sinDato) {
    const l = activos.get(id);
    out.push({ id: 'vacunas-sin-dato-' + id, tipo: 'vacuna', gravedad: 'ambar', loteId: id,
      texto: n + (n === 1 ? ' vacuna sin dato · ' : ' vacunas sin dato · ') + l.nombre,
      accion: { etiqueta: 'Ver lote', ruta: _rutaLote(l) + '/tiempo' } });
  }
  return out;
}

function alertaMortalidad(datos, hoy) {
  const out = [];
  for (const l of _activos(datos.lotes)) {
    if (!GENETICAS.some(g => g.id === l.genetica)) continue; // genética desconocida (respaldo manipulado, lote migrado): sin estándar, sin alerta
    const muertes = datos.registros.filter(r => r.loteId === l.id && r.tipo === 'mortalidad' && r.fecha === hoy)
      .reduce((s, r) => s + (Number(r.datos && r.datos.cantidad) || 0), 0);
    if (!muertes) continue;
    const base = avesVivas(l, datos.registros, hoy) + muertes; // aves al empezar el día
    if (!(base > 0)) continue;
    const esp = estandarDia(l, hoy, undefined).mortEsperada;
    const pct = 100 * muertes / base;
    if (esp > 0 && pct > 2 * esp) {
      out.push({ id: 'mortalidad-' + l.id + '-' + hoy, tipo: 'mortalidad', gravedad: 'rojo', loteId: l.id, medida: muertes,
        texto: l.nombre + (muertes === 1 ? ': hoy murió 1 ave (' : ': hoy murieron ' + muertes + ' aves (') + _num(pct, 2) + ' %), más del doble de lo esperado',
        accion: { etiqueta: 'Ver lote', ruta: _rutaLote(l) } });
    }
  }
  return out;
}

function alertaPostura(datos, hoy) {
  const out = [];
  for (const l of _activos(datos.lotes)) {
    const prom = desde => {
      const v = [0, 1, 2].map(i => pctPostura(l, datos.registros, _sumaDias(hoy, -(desde + i)))).filter(x => x !== null);
      return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
    };
    const rec = prom(0), prev = prom(3);
    if (rec !== null && prev !== null && prev - rec > 3) {
      out.push({ id: 'postura-' + l.id + '-' + hoy, tipo: 'postura', gravedad: 'ambar', loteId: l.id,
        texto: l.nombre + ': la postura bajó ' + _num(prev - rec, 1) + ' puntos frente a los 3 días previos',
        accion: { etiqueta: 'Ver lote', ruta: _rutaLote(l) } });
    }
  }
  return out;
}

function alertaInventario(datos) {
  return (datos.inventario || [])
    .filter(i => Number(i.cantidad) < Number(i.minimo))
    .map(i => ({ id: 'inventario-' + i.id, tipo: 'inventario', gravedad: 'ambar', categoria: i.categoria,
      texto: i.nombre + ': quedan ' + _num(Number(i.cantidad)) + ' ' + i.unidad + ' (mínimo ' + _num(Number(i.minimo)) + ')',
      accion: { etiqueta: 'Ver inventario', ruta: '#/inventario' } }));
}

/* Qué no se vende durante un retiro: postura -> huevos, carne -> carne, doble/criolla o desconocida -> huevos ni carne. */
function _queNoVender(l) {
  const g = GENETICAS.find(x => x.id === l.genetica);
  return !g ? 'huevos ni carne' : g.tipo === 'postura' ? 'huevos' : g.tipo === 'carne' ? 'carne' : 'huevos ni carne';
}

function alertaRetiro(datos, hoy) {
  const out = [], activos = new Map(_activos(datos.lotes).map(l => [l.id, l]));
  for (const r of datos.registros) {
    const dias = Number(r.datos && r.datos.retiroDias) || 0;
    const l = activos.get(r.loteId);
    if (r.tipo !== 'sanidad' || dias <= 0 || !l) continue;
    const desde = r.datos.ultimoDia && fechaValida(r.datos.ultimoDia) ? r.datos.ultimoDia : r.fecha; // último día de tratamiento
    const fin = _sumaDias(desde, dias);
    if (hoy <= fin) {
      out.push({ id: 'retiro-' + r.id, tipo: 'retiro', gravedad: 'rojo', loteId: l.id,
        texto: 'No vender ' + _queNoVender(l) + ' hasta el ' + _ddmm(fin) + ' · ' + l.nombre,
        accion: { etiqueta: 'Ver lote', ruta: _rutaLote(l) } });
    }
  }
  return out;
}


/* Rutina: labores de cada día o de cada semana. No salen como alertas (serían decenas el primer día): van a la tarjeta
   «Rutina de hoy» del Inicio, con casillas. Los químicos que van en las aves (enAves) siguen avisando porque llevan retiro;
   los de instalaciones (pediluvio, cebos) son rutina. */
function esRutina(t) {
  return !!t && !(t.quimico && t.quimico.enAves) && [1, 7].includes(Number(t.cadaDias));
}

/* -> [{tareaId, loteId, titulo, hecha}] de lotes activos: rutina activa que toca hoy o está atrasada, o que ya se hizo hoy. */
function rutinaDeHoy(datos, hoy) {
  const activos = new Set(_activos(datos.lotes).map(l => l.id)), out = [];
  for (const t of datos.planTareas || []) {
    if (!activos.has(t.loteId) || t.estado !== 'activa' || !esRutina(t)) continue;
    const hecha = (t.hechas || []).some(h => h.fecha === hoy);
    const est = estadoTarea(t, hoy);
    if (hecha || est === 'hoy' || est === 'atrasada') out.push({ tareaId: t.id, loteId: t.loteId, titulo: t.titulo, hecha });
  }
  return out;
}

/* Labores del plan del ciclo. Atrasadas: UNA alerta ámbar por lote («N labores atrasadas · lote», sin Hecho) para no
   tapar las rojas; hoy -> ámbar y próxima en 1-7 días -> info, una por tarea (llevan tareaId para el botón Hecho). */
function alertaPlan(datos, hoy) {
  const out = [], activos = new Map(_activos(datos.lotes).map(l => [l.id, l])), atrasadas = new Map();
  for (const t of datos.planTareas || []) {
    const l = activos.get(t.loteId);
    if (!l || esRutina(t)) continue;
    const est = estadoTarea(t, hoy);
    if (est !== 'atrasada' && est !== 'hoy' && est !== 'proxima') continue;
    const f = proximaFecha(t, hoy);
    if (!f) continue;
    if (est === 'atrasada') { atrasadas.set(l.id, (atrasadas.get(l.id) || 0) + 1); continue; }
    let gravedad, cuando;
    if (est === 'hoy') { gravedad = 'ambar'; cuando = 'hoy'; }
    else if (f <= _sumaDias(hoy, 7)) { gravedad = 'info'; cuando = 'el ' + _ddmm(f); }
    else continue;
    out.push({ id: 'plan-' + t.id, tipo: 'plan', gravedad, loteId: l.id, tareaId: t.id,
      texto: 'Tarea · ' + l.nombre + ': ' + t.titulo + ' (' + cuando + ')',
      accion: { etiqueta: 'Ver plan', ruta: _rutaLote(l) + '/tiempo' } });
  }
  const grupos = [...atrasadas].map(([id, n]) => {
    const l = activos.get(id);
    return { id: 'plan-atrasadas-' + id, tipo: 'plan', gravedad: 'ambar', loteId: id,
      texto: n + (n === 1 ? ' tarea atrasada · ' : ' tareas atrasadas · ') + l.nombre,
      accion: { etiqueta: 'Ver plan', ruta: _rutaLote(l) + '/tiempo' } };
  });
  return grupos.concat(out);
}

/* Químicos que recibieron las aves sin retiro conocido: «revisa en la etiqueta» durante 14 días (ámbar, por tarea). */
function alertaEtiqueta(datos, hoy) {
  const out = [], tareas = datos.planTareas || [];
  for (const l of _activos(datos.lotes)) {
    const g = GENETICAS.find(x => x.id === l.genetica);
    for (const a of avisosEtiqueta(tareas.filter(t => t.loteId === l.id), hoy, g ? modoDe(g) : null)) {
      out.push({ id: 'etiqueta-' + a.tareaId, tipo: 'etiqueta', gravedad: 'ambar', loteId: l.id,
        texto: a.texto + ' · ' + l.nombre, accion: { etiqueta: 'Ver plan', ruta: _rutaLote(l) + '/tiempo' } });
    }
  }
  return out;
}

/* Retiro vigente por aplicaciones químicas del plan (también de tareas quitadas): una alerta por lote y tipo. */
function alertaRetiroPlan(datos, hoy) {
  const out = [], tareas = datos.planTareas || [];
  for (const l of _activos(datos.lotes)) {
    const r = retiroVigente(tareas.filter(t => t.loteId === l.id), [], hoy);
    for (const [campo, nombre] of [['huevo', 'huevos'], ['carne', 'carne']]) {
      if (!r[campo]) continue;
      out.push({ id: 'retiro-plan-' + campo + '-' + l.id, tipo: 'retiro', gravedad: 'rojo', loteId: l.id,
        texto: 'No vender ' + nombre + ' hasta el ' + _ddmm(r[campo]) + ' · ' + l.nombre,
        accion: { etiqueta: 'Ver plan', ruta: _rutaLote(l) + '/tiempo' } });
    }
  }
  return out;
}

/* Recordatorio suave de respaldo: si hay registros de hace 7 días o más y el último respaldo (o ninguno) tiene
   7 días o más. Informativo: no suma en la insignia. datos.ultimoRespaldo: 'AAAA-MM-DD' o null; si no viene,
   se lee de localStorage (lo guarda Ajustes al exportar, compartir o copiar el respaldo). */
const K_ULTIMO_RESPALDO = 'appollo.v2.ultimoRespaldo';
function alertaRespaldo(datos, hoy) {
  let ult = datos.ultimoRespaldo;
  if (ult === undefined) { try { ult = localStorage.getItem(K_ULTIMO_RESPALDO); } catch (e) { ult = null; } }
  const hace7 = _sumaDias(hoy, -7);
  const viejos = (datos.registros || []).some(r => r.fecha && r.fecha <= hace7);
  if (!viejos || (ult && ult > hace7)) return [];
  return [{ id: 'respaldo', tipo: 'respaldo', gravedad: 'info',
    texto: ult ? 'Tu último respaldo es del ' + ult.slice(8, 10) + '/' + ult.slice(5, 7) + '. Guarda uno nuevo por si se pierde el teléfono.'
      : 'Aún no guardas un respaldo. Si se pierde el teléfono, se pierden tus datos.',
    accion: { etiqueta: 'Guardar respaldo', ruta: '#/ajustes' } }];
}

function alertaSinRegistro(datos, hoy, ahora) {
  if (ahora.getHours() < 18) return [];
  return _activos(datos.lotes)
    .filter(l => !datos.registros.some(r => r.loteId === l.id && r.fecha === hoy && r.tipo !== 'plan' && r.tipo !== 'venta'))
    .map(l => ({ id: 'sin-registro-' + l.id + '-' + hoy, tipo: 'sin-registro', gravedad: 'info', loteId: l.id,
      texto: l.nombre + ': aún no hay registros de hoy',
      accion: { etiqueta: 'Registrar', ruta: _rutaLote(l) } }));
}

/* Avisa si la fase de alimento cambia hoy o en los próximos 7 días. */
function alertaCambioAlimento(datos, hoy) {
  const out = [];
  for (const l of _activos(datos.lotes)) {
    const g = GENETICAS.find(x => x.id === l.genetica);
    if (!g) continue;
    const modo = modoDe(g), d = edadDias(l, hoy);
    for (let k = 0; k <= 7; k++) {
      const antes = fase(g, modo, d + k - 1), despues = fase(g, modo, d + k);
      if (antes.id !== despues.id) {
        const cuando = k === 0 ? 'hoy' : k === 1 ? 'mañana' : 'en ' + k + ' días';
        out.push({ id: 'fase-' + l.id + '-' + despues.id, tipo: 'fase', gravedad: 'info', loteId: l.id,
          texto: l.nombre + ': ' + cuando + ' pasa a la fase "' + despues.n + '" de alimento',
          accion: { etiqueta: 'Ver lote', ruta: _rutaLote(l) } });
        break;
      }
    }
  }
  return out;
}

function generarAlertas(datos, ahora) {
  const hoy = hoyLocal(ahora);
  const orden = { rojo: 0, ambar: 1, info: 2 };
  const primero = a => (a.tipo === 'retiro' ? 0 : 1); // «No vender…» es lo que más dinero cuesta si se olvida
  // Lo que el usuario ya decidió en «Ver qué hacer» (lote.decisiones) no se vuelve a mostrar mientras dure y no empeore: src/recomendaciones.js.
  const pendiente = a => !(typeof decisionDeAlerta === 'function' && decisionDeAlerta(datos, a, hoy));
  return [
    ...alertaVacunas(datos, hoy), ...alertaMortalidad(datos, hoy), ...alertaPostura(datos, hoy),
    ...alertaInventario(datos), ...alertaRetiro(datos, hoy), ...alertaRetiroPlan(datos, hoy), ...alertaEtiqueta(datos, hoy), ...alertaPlan(datos, hoy), ...alertaSinRegistro(datos, hoy, ahora),
    ...alertaCambioAlimento(datos, hoy), ...alertaRespaldo(datos, hoy)
  ].filter(pendiente).map((a, i) => [a, i]).sort((x, y) => orden[x[0].gravedad] - orden[y[0].gravedad] || primero(x[0]) - primero(y[0]) || x[1] - y[1]).map(x => x[0]);
}
