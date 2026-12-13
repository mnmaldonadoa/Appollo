/* =========================================================================
   APPOLLO · Inicio «Hoy» en Bento Grid: selector Todos / lote; Hero (huevos de hoy o peso) con tendencia de 14 días
   y «sobre/bajo el estándar»; registro rápido (muertes, huevos o peso, alimento); «Para hoy» con el estado y hasta
   3 avisos; 2×2 con aves vivas, mortalidad, alimento y rendimiento (o conversión en carne); plegada, la gráfica.
   "Todos" suma los lotes activos. Lo que no se puede calcular se muestra "—", nunca NaN.
   ========================================================================= */
var VISTAS = window.VISTAS || (window.VISTAS = {});
var ACCIONES = window.ACCIONES || (window.ACCIONES = {});

(function () {
  'use strict';
  let verTodos = false, ultimo = '', previo = {};
  /* Aviso único «Elegir tareas del ciclo»: la marca vive en localStorage (puede fallar: sin ella, el aviso sigue sin romper nada). */
  const kAviso = id => 'appollo.v2.planAvisado:' + id;
  const avisado = id => { try { return localStorage.getItem(kAviso(id)) === '1'; } catch (e) { return false; } };
  const marcarAvisado = id => { try { localStorage.setItem(kAviso(id), '1'); } catch (e) { /* sin almacenamiento */ } };
  /* Primer lote activo sin filas de plan y sin avisar (los cerrados nunca entran: `lotes` ya viene filtrado). */
  const loteSinPlan = (lotes, filas) => lotes.find(l => !filas.some(f => f.loteId === l.id) && !avisado(l.id)) || null;
  const fin = x => (Number.isFinite(x) ? x : null);
  const r1 = x => (x === null ? null : Math.round(x * 10) / 10);
  const suma = xs => xs.reduce((s, x) => s + x, 0);
  const sumaDatos = (rs, campo) => suma(rs.map(r => Number(r.datos && r.datos[campo]) || 0));
  const masDias = (f, n) => { const d = fechaADate(f); d.setDate(d.getDate() + n); return hoyLocal(d); };
  const ddmm = f => f.slice(8, 10) + '/' + f.slice(5, 7);
  const PEOR = ['verde', 'ambar', 'rojo'];

  /* Cifras de un lote para el día `hoy`. */
  function metricas(l, regs, vacs, hoy, alt) {
    const propios = regs.filter(r => r.loteId === l.id), del = t => propios.filter(r => r.tipo === t && r.fecha === hoy);
    const res = resumenLote(l, propios, vacs, hoy), carne = !!res.g && modoDe(res.g) === 'carne';
    let std = null;
    if (res.ok) { try { std = estandarDia(l, hoy, alt, res.vivas); } catch (e) { std = null; } }
    const ps = propios.filter(r => r.tipo === 'peso' && r.fecha <= hoy && Number(r.datos && r.datos.gramos) > 0).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
    const alim = del('alimento'), hue = del('huevos');
    return { l, res, carne, std, propios,
      inicio: Number(l.avesInicio) || 0, muertesTot: mortalidadTotal(l, propios, hoy), muertesHoy: sumaDatos(del('mortalidad'), 'cantidad'),
      kg: alim.length ? sumaDatos(alim, 'kg') : null, huevos: hue.length ? sumaDatos(hue, 'cantidad') : null,
      peso: ps.length ? Number(ps[ps.length - 1].datos.gramos) : null,
      rend: res.ok ? fin(rendimiento(l, propios, hoy)) : null,
      conv: res.ok && carne ? fin(conversion(l, propios, hoy)) : null };
  }

  /* Suma de varios lotes (o de uno solo). */
  function agregado(ms) {
    const vivas = suma(ms.map(m => m.res.vivas || 0)), inicio = suma(ms.map(m => m.inicio));
    const post = ms.filter(m => !m.carne && m.res.ok), conH = post.filter(m => m.huevos !== null && m.res.vivas > 0);
    const vivH = suma(conH.map(m => m.res.vivas)), stdH = suma(conH.map(m => (m.std && m.std.huevos) || 0));
    const conR = ms.filter(m => m.rend !== null && m.res.vivas > 0), vivR = suma(conR.map(m => m.res.vivas));
    const conKg = ms.filter(m => m.kg !== null), stds = ms.filter(m => m.std && m.std.alimentoKg > 0);
    const estados = ms.map(m => m.res.estado).filter(Boolean);
    return {
      vivas, inicio, mortPct: inicio > 0 ? fin(100 * suma(ms.map(m => m.muertesTot)) / inicio) : null, muertesHoy: suma(ms.map(m => m.muertesHoy)),
      kg: conKg.length ? suma(conKg.map(m => m.kg)) : null, kgStd: stds.length ? suma(stds.map(m => m.std.alimentoKg)) : null,
      postura: post.length > 0 || !ms.some(m => m.carne),
      huevos: conH.length ? suma(conH.map(m => m.huevos)) : null,
      pct: vivH > 0 ? fin(100 * suma(conH.map(m => m.huevos)) / vivH) : null, pctStd: vivH > 0 ? fin(100 * stdH / vivH) : null,
      carneUnico: ms.filter(m => m.carne).length === 1 ? ms.find(m => m.carne) : null,
      rend: vivR > 0 ? fin(suma(conR.map(m => m.rend * m.res.vivas)) / vivR) : null,
      estado: estados.length ? estados.reduce((a, b) => (PEOR.indexOf(b) > PEOR.indexOf(a) ? b : a)) : null
    };
  }

  /* 14 días: % postura real vs estándar (postura) o peso real vs estándar (un lote de carne). */
  function serie14(ms, a, hoy, alt) {
    const dias = []; for (let i = 13; i >= 0; i--) dias.push(masDias(hoy, -i));
    const real = [], est = [];
    for (const f of dias) {
      if (a.postura) {
        let h = 0, vh = 0, sh = 0, vs = 0;
        for (const m of ms.filter(x => !x.carne && x.res.ok && f >= x.l.fechaLlegada)) {
          const v = Math.max(0, avesVivas(m.l, m.propios, f)), hs = m.propios.filter(r => r.tipo === 'huevos' && r.fecha === f);
          if (hs.length && v > 0) { h += sumaDatos(hs, 'cantidad'); vh += v; }
          const e = fin(estandarDia(m.l, f, alt, v).hdPct);
          if (e !== null && v > 0) { sh += e * v; vs += v; }
        }
        real.push(vh > 0 ? r1(100 * h / vh) : null); est.push(vs > 0 ? r1(sh / vs) : null);
      } else if (a.carneUnico && a.carneUnico.res.ok && f >= a.carneUnico.l.fechaLlegada) {
        const m = a.carneUnico, p = m.propios.filter(r => r.tipo === 'peso' && r.fecha === f).pop();
        real.push(p ? fin(Number(p.datos.gramos)) : null); est.push(r1(fin(estandarDia(m.l, f, alt).pesoG)));
      } else { real.push(null); est.push(null); }
    }
    return { serieReal: real, serieEstandar: est, etiquetas: dias.map(ddmm) };
  }

  /* «Cada día: retira…» -> «Retira…»: el encabezado «Rutina de hoy» ya dice cuándo. */
  const tituloRutina = t => { const m = String(t).match(/^cada (día|semana)\s*:\s*/i); const r = m ? t.slice(m[0].length) : t; return r.charAt(0).toUpperCase() + r.slice(1); };
  const celda = (t, html, ancho) => `<div class="ini-celda${ancho ? ' ini-ancha' : ''}" data-t="${t}">${html}</div>`;
  const kg = x => (x === null ? '—' : formatoNumero(r1(x)) + ' kg');

  function construir(d) {
    const { activos, sel, ms, a, alertas, hoy, alt, sinPlan, rutina, sinRegistro } = d;
    const g = App.estado.granja || {};
    const uno = sel !== 'todos' ? ms[0] : null;
    const selector = activos.length > 1 ? `<div class="ini-selector" role="group" aria-label="Ver lote">${[{ id: 'todos', nombre: 'Todos' }].concat(activos).map(l =>
      `<button type="button" class="selector-btn" data-accion="ini-lote" data-id="${esc(l.id)}" aria-pressed="${sel === l.id}">${esc(l.nombre || 'Lote')}</button>`).join('')}</div>` : '';
    const sub = uno ? `${esc(uno.l.nombre || 'Lote')} · ${esc(textoEdad(uno.res.edad))}` : `${activos.length} lotes activos`;
    const rojas = alertas.filter(x => x.gravedad === 'rojo').length;
    const s14 = a.postura || a.carneUnico ? serie14(ms, a, hoy, alt) : null;
    const graf = Grafico(s14 && s14.serieReal.some(v => v !== null) ? s14 : {});
    const spark = s14 && typeof Sparkline === 'function' ? Sparkline(s14) : '';
    /* Insignia del Hero: arriba o abajo del estándar, con palabra (el color nunca va solo). Sin datos, sin insignia. */
    const vsStd = (real, std) => (real === null || std === null || !(std > 0) ? null : real >= std ? { texto: 'Sobre el estándar', estado: 'verde' } : { texto: 'Bajo el estándar', estado: 'ambar' });
    let prod;
    if (a.postura) prod = Tarjeta({ titulo: 'Huevos de hoy', icono: 'huevo', clase: 'bento-hero', cifra: a.huevos, unidad: a.huevos === null ? '' : 'huevos',
      insignia: vsStd(a.pct, a.pctStd), extra: spark ? `<div class="hero-spark">${spark}<span class="hero-spark-txt">${a.pct === null ? '' : '% de postura, '}últimos 14 días</span></div>` : '',
      pie: `Postura ${a.pct === null ? '—' : formatoNumero(r1(a.pct)) + ' %'} · estándar ${a.pctStd === null ? '—' : formatoNumero(r1(a.pctStd)) + ' %'}` });
    else {
      const m = a.carneUnico;
      const kgs = m && m.peso !== null && m.peso >= 1000; // 1.116 g se leía como 1 g: desde 1000 g, en kilos
      const pStd = m && m.std ? fin(m.std.pesoG) : null;
      prod = Tarjeta({ titulo: 'Peso promedio', icono: 'balanza', clase: 'bento-hero', cifra: m && m.peso !== null ? (kgs ? Math.round(m.peso / 100) / 10 : m.peso) : null, unidad: m && m.peso !== null ? (kgs ? 'kg' : 'g') : '',
        insignia: m ? vsStd(m.peso, pStd) : null, extra: spark ? `<div class="hero-spark">${spark}<span class="hero-spark-txt">Peso, últimos 14 días</span></div>` : '',
        pie: m ? `Estándar ${pStd !== null ? formatoPeso(pStd) : '—'}` : 'Elige un lote para ver su peso' });
    }
    /* Registro rápido: lo que se anota cada día, a un toque desde el Inicio (huevos en postura, peso en carne). */
    const rapidos = [{ tipo: 'mortalidad', texto: 'Muertes', ayuda: 'Aves que murieron hoy' },
      a.postura ? { tipo: 'huevos', texto: 'Huevos', ayuda: 'Los que recogiste hoy' } : { tipo: 'peso', texto: 'Peso', ayuda: 'Pesa algunas aves' },
      { tipo: 'alimento', texto: 'Alimento', ayuda: 'Kilos o sacos que diste' }];
    const registro = `<div class="ini-celda ini-ancha" data-t="registro"><h2 class="ini-titulo-sec">Anotar hoy</h2><div class="ini-acciones">${rapidos.map(r =>
      `<button type="button" class="ini-accion ini-rapido-${r.tipo}" data-accion="ini-registrar" data-tipo="${r.tipo}"><span class="ini-accion-il">${Ilustracion(ilustracionDe('registro', r.tipo), { tamano: 'mini' })}</span>`
      + `<span class="ini-accion-texto"><b>${r.texto}</b><span>${r.ayuda}</span></span><span class="ini-accion-mas" aria-hidden="true">${icono('mas')}</span></button>`).join('')}</div></div>`;
    /* Rutina de hoy: las labores de cada día y de cada semana, con casillas (no son avisos). */
    const nomLote = id => { const l = activos.find(x => x.id === id); return l ? l.nombre || 'Lote' : 'Lote'; };
    const hechas = rutina.filter(r => r.hecha).length;
    const rutinaHTML = rutina.length ? `<div class="ini-celda ini-ancha" data-t="rutina"><article class="tarjeta ini-rutina">
    <header class="tarjeta-cab"><span class="tarjeta-il">${Ilustracion('man-registros', { tamano: 'mini' })}</span><h2 class="tarjeta-titulo">Rutina de hoy</h2>${BotonVoz('Rutina de hoy. ' + rutina.filter(r => !r.hecha).map(r => tituloRutina(r.titulo)).join('. '), 'Escuchar la rutina')}<span class="chip${hechas === rutina.length ? ' chip-verde' : ''}">${formatoNumero(hechas)} de ${formatoNumero(rutina.length)}</span></header>
    <div class="plan-items">${rutina.map(r => `<label class="plan-item ini-rutina-item"><input type="checkbox" data-accion="ini-rutina" data-id="${esc(r.tareaId)}" ${r.hecha ? 'checked' : ''}>
      <span class="plan-caja" aria-hidden="true"></span><span class="plan-item-texto"><span class="plan-item-t">${esc(tituloRutina(r.titulo))}</span>${sel === 'todos' && activos.length > 1 ? `<span class="plan-item-d">${esc(nomLote(r.loteId))}</span>` : ''}</span></label>`).join('')}</div>
  </article></div>` : '';
    /* Desde las 18:00 sin nada anotado hoy: un recordatorio claro arriba de «Para hoy». */
    const recordatorio = sinRegistro ? `<div class="ini-celda ini-ancha" data-t="recordatorio"><article class="tarjeta tarjeta-ambar ini-recordatorio">
    <header class="tarjeta-cab"><span class="tarjeta-il">${Ilustracion('reg-huevos', { tamano: 'mini' })}</span><h2 class="tarjeta-titulo">Anota lo de hoy</h2></header>
    <p class="ini-aviso-texto">Aún no anotaste nada hoy. Toma un minuto: muertes, ${a.postura ? 'huevos' : 'peso'} y alimento.</p>
    ${Boton({ texto: 'Anotar ahora', icono: 'mas', variante: 'primario', accion: 'ini-anotar', clase: 'btn-ancho' })}</article></div>` : '';
    /* Para hoy: estado del lote y, como mucho, los 3 avisos más urgentes. El resto, en Alertas. */
    const est = a.estado || (alertas.length ? (rojas ? 'rojo' : 'ambar') : 'verde');
    const top = alertas.slice(0, 3);
    /* Sin avisos a la vista el ámbar solo puede venir de días sin anotar (estadoSanitario): se dice eso y no «Todo en orden». */
    const vacio = est === 'verde' ? 'Todo en orden. Solo anota lo de hoy.' : 'No hay datos de los últimos días. Anota lo de hoy.';
    /* Con un solo lote a la vista, el nombre del lote en cada aviso sobra: se quita para leer menos. */
    const corto = (t, x) => {
      const n = uno && uno.l.nombre;
      if (!n || (x && x.loteId && x.loteId !== uno.l.id)) return t;
      for (const pre of ['Labor · ' + n + ': ', n + ': ']) if (t.startsWith(pre)) { t = t.slice(pre.length); break; }
      if (t.endsWith(' · ' + n)) t = t.slice(0, -(' · ' + n).length);
      t = t.split(' · ' + n + ':').join(':'); // «Vacuna Marek · Lote: es hoy» -> «Vacuna Marek: es hoy»
      return t.charAt(0).toUpperCase() + t.slice(1);
    };
    const fila = x => `<li><a class="ini-pend al-${esc(x.gravedad)}" href="${esc((x.accion && x.accion.ruta) || '#/alertas')}"><span class="ini-pend-il">${Ilustracion(ilustracionDe('alerta', x.tipo), { tamano: 'mini' })}</span><span class="ini-pend-texto">${esc(corto(x.texto, x))}</span><span class="ini-pend-ir" aria-hidden="true">›</span></a></li>`;
    const pendientes = `<div class="ini-celda ini-ancha" data-t="sanitario" data-estado="${a.estado || ''}"><article class="tarjeta tarjeta-${est} ini-hoy">
    <header class="tarjeta-cab"><span class="tarjeta-il">${Ilustracion(top.length ? 'reg-sanidad' : ilustracionDe('estado', 'sin-alertas'), { tamano: 'mini' })}</span><h2 class="tarjeta-titulo">Para hoy</h2>${BotonVoz('Para hoy. ' + (top.length ? top.map(x => corto(x.texto, x)).join('. ') : vacio), 'Escuchar lo de hoy')}<span class="chip chip-${est}"><span class="chip-punto" aria-hidden="true"></span>${{ verde: 'Bien', ambar: 'Revisar', rojo: 'Atención' }[est]}</span></header>
    ${top.length ? `<ul class="ini-pend-lista">${top.map(fila).join('')}</ul>` : `<p class="ini-aviso-texto">${esc(vacio)}</p>`}
    ${alertas.length > top.length ? `<a class="btn btn-secundario btn-ancho ini-ver-alertas" data-t="alertas" data-cifra="${alertas.length}" href="#/alertas"><span class="btn-texto">Ver los ${formatoNumero(alertas.length)} avisos</span></a>` : ''}
  </article></div>`;
    /* Cabecera ilustrada: paisaje propio según el tipo de lote y la hora; saludo y campana de avisos encima. */
    const momento = momentoDelDia(), base = uno ? uno.l : activos[0];
    const altDe = l => (l && l.altitud !== null && l.altitud !== undefined && l.altitud !== '' ? l.altitud : alt); // la del lote, o la de la granja
    const escena = `<header class="ini-escena esc-${momento}" data-t="escena">${Paisaje({ tipo: tipoEscena(base && base.genetica), momento, geneticas: (uno ? [uno.l] : activos).map(l => l.genetica), altitud: altDe(base), edadDias: uno ? uno.res.edad : null })}
    <div class="ini-escena-barra"><span class="ini-avatar">${Ilustracion(ilustracionDe('genetica', uno ? uno.l.genetica : null), { tamano: 'mini' })}</span>
      <div class="ini-hola"><p>${{ manana: 'Buenos días', tarde: 'Buenas tardes', noche: 'Buenas noches' }[momento]}</p><h1>${esc(g.nombre || 'Inicio')}</h1></div>
      <a class="ini-campana" href="#/alertas" aria-label="${alertas.length ? formatoNumero(alertas.length) + (alertas.length === 1 ? ' aviso' : ' avisos') : 'Avisos'}">${icono('campana')}${alertas.length ? `<span class="ini-campana-n num" aria-hidden="true">${formatoNumero(alertas.length)}</span>` : ''}</a></div></header>`;
    /* Chips de estado sobre el paisaje: estado, edad y genética (o cuántos lotes). */
    const estChip = a.estado || (alertas.length ? (rojas ? 'rojo' : 'ambar') : 'verde');
    const chip = (cls, il, et, val) => `<div class="ini-chip ${cls}"><span class="ini-chip-il">${Ilustracion(il, { tamano: 'mini' })}</span><span class="ini-chip-texto"><span>${et}</span><b>${val}</b></span></div>`;
    const chips = `<div class="ini-chips" data-t="chips" role="group" aria-label="Estado del lote" tabindex="0">${chip('ini-chip-' + estChip, estChip === 'verde' ? 'est-sin-alertas' : 'reg-sanidad', 'Estado', { verde: 'Bien', ambar: 'Revisar', rojo: 'Atención' }[estChip])}
      ${uno ? chip('ini-chip-cielo', 'man-registros', 'Edad', esc(textoEdad(uno.res.edad).split(' · ').slice(0, 2).join(' · '))) : chip('ini-chip-cielo', 'man-registros', 'Lotes', formatoNumero(activos.length) + ' activos')}
      ${chip('ini-chip-durazno', ilustracionDe('genetica', uno ? uno.l.genetica : null), uno ? 'Genética' : 'Aves vivas', uno ? esc(uno.res.g ? uno.res.g.nombre : 'Lote') : formatoNumero(a.vivas))}</div>`;
    /* Tus lotes: tarjetas ilustradas que se deslizan; cada una lleva a su lote. */
    const carrusel = activos.length ? `<div class="ini-celda ini-ancha" data-t="lotes-carrusel"><h2 class="ini-titulo-sec">Tus lotes</h2><div class="ini-lotes">${activos.map(l => {
      const m = d.todas.find(x => x.l.id === l.id), e = m && m.res.estado;
      return `<a class="ini-lote" href="#/lote/${esc(encodeURIComponent(l.id))}"><span class="ini-lote-esc esc-${momento}">${Paisaje({ tipo: tipoEscena(l.genetica), momento, genetica: l.genetica, altitud: altDe(l), edadDias: m ? m.res.edad : null })}${e ? `<span class="chip chip-${e} ini-lote-chip"><span class="chip-punto" aria-hidden="true"></span>${{ verde: 'Bien', ambar: 'Revisar', rojo: 'Atención' }[e]}</span>` : ''}</span>
        <span class="ini-lote-texto"><b>${esc(l.nombre || 'Lote')}</b><span>${m ? esc(textoEdad(m.res.edad).split(' · ')[0]) + ' · ' + formatoNumero(m.res.vivas || 0) + ' aves' : ''}</span></span></a>`;
    }).join('')}</div></div>` : '';
    return `<section class="pantalla inicio">
  ${escena}
  ${chips}
  ${uno ? '' : `<p class="pantalla-texto ini-sub-lote">${sub}</p>`}
  ${selector}
  <div class="ini-rejilla">
  ${sinPlan ? `<div class="ini-celda ini-ancha" data-t="plan-aviso"><article class="tarjeta ini-aviso-plan">
    <header class="tarjeta-cab"><span class="tarjeta-icono">${icono('hoja')}</span><h3 class="tarjeta-titulo">Elegir tareas del ciclo</h3></header>
    <p class="ini-aviso-texto">${esc(sinPlan.nombre || 'Lote')}: elige las vacunas y labores que quieres que Appollo te recuerde.</p>
    <div class="ini-aviso-botones">${Boton({ texto: 'Elegir tareas', icono: 'sig', variante: 'primario', accion: 'ini-elegir-plan', datos: { id: sinPlan.id }, clase: 'btn-ancho' })}
    ${Boton({ texto: 'Ahora no', variante: 'secundario', accion: 'ini-plan-despues', datos: { id: sinPlan.id }, clase: 'btn-ancho' })}</div></article></div>` : ''}
  ${recordatorio}
  ${registro}
  ${pendientes}
  ${carrusel}
  <h2 class="ini-celda ini-ancha ini-titulo-sec" data-t="numeros">Números de hoy</h2>
  ${celda('produccion', prod, true)}
  ${celda('aves', Tarjeta({ titulo: 'Aves vivas', icono: 'gallina', cifra: a.vivas, pie: `de ${formatoNumero(a.inicio)} al llegar` }))}
  ${celda('mortalidad', Tarjeta({ titulo: 'Mortalidad', icono: 'pulso', cifra: r1(a.mortPct), unidad: a.mortPct === null ? '' : '%', pie: `Hoy: ${formatoNumero(a.muertesHoy)} ${a.muertesHoy === 1 ? 'ave' : 'aves'}` }))}
  ${celda('alimento', Tarjeta({ titulo: 'Alimento hoy', icono: 'saco', cifra: r1(a.kg), unidad: a.kg === null ? '' : 'kg', pie: 'Estándar ' + kg(a.kgStd) }))}
  ${a.carneUnico && !a.postura
    ? celda('conversion', Tarjeta({ titulo: 'Conversión', icono: 'conversion', cifra: a.carneUnico.conv === null ? null : Math.round(a.carneUnico.conv * 100) / 100, pie: 'kg de alimento por kg de ave' }))
    : celda('rendimiento', Tarjeta({ titulo: 'Rendimiento', icono: 'tendencia', cifra: r1(a.rend), unidad: a.rend === null ? '' : '%',
      pie: a.postura ? 'Postura real ÷ estándar' : 'Peso real ÷ estándar' }))}
  ${rutinaHTML}
  <details class="ini-celda ini-ancha plegable ini-mas" data-t="mas-numeros"><summary>Ver la gráfica de 14 días</summary><div class="ini-rejilla">
  ${a.carneUnico && !a.postura ? celda('rendimiento', Tarjeta({ titulo: 'Rendimiento', icono: 'tendencia', cifra: r1(a.rend), unidad: a.rend === null ? '' : '%', pie: 'Peso real ÷ estándar' }), true) : ''}
  ${celda('grafica', `<article class="tarjeta"><header class="tarjeta-cab"><h3 class="tarjeta-titulo">Últimos 14 días · ${a.postura ? '% postura' : 'peso (g)'}</h3></header>${graf}</article>`, true)}
  </div></details>
  </div>
</section>`;
  }

  const vacio = () => `<section class="pantalla pantalla-vacia">
  <div class="vacia-ilustracion" aria-hidden="true">${Ilustracion(ilustracionDe('estado', 'sin-lotes'), { tamano: 'grande' })}</div>
  <h1>${esc((App.estado.granja && App.estado.granja.nombre) || 'Bienvenido a Appollo')}</h1>
  <p class="pantalla-texto">Aún no tienes lotes. Crea el primero para registrar mortalidad, alimento y huevos cada día.</p>
  ${Boton({ texto: 'Nuevo lote', icono: 'mas', variante: 'primario', accion: 'nuevo-lote', clase: 'btn-ancho btn-grande' })}
</section>`;

  VISTAS.inicio = async function () {
    const activos = await DB.listar('lotes', { estado: 'activo' });
    if (!activos.length) { ultimo = ''; return vacio(); }
    return ultimo || `<section class="pantalla inicio">${Esqueleto(5)}</section>`;
  };

  VISTAS.inicio.montar = async function (raiz) {
    if (!raiz.querySelector('.inicio')) return;
    const [lotes, registros, vacunasPlan, inventario, planTareas] = await Promise.all(['lotes', 'registros', 'vacunasPlan', 'inventario', 'planTareas'].map(s => DB.listar(s)));
    const activos = lotes.filter(l => l.estado === 'activo').sort((x, y) => String(x.fechaLlegada || '').localeCompare(String(y.fechaLlegada || '')));
    const hoy = hoyLocal(), alt = App.estado.granja && App.estado.granja.altitud;
    const id = App.estado.loteActivoId;
    const sel = activos.length === 1 ? activos[0].id : !verTodos && activos.some(l => l.id === id) ? id : 'todos';
    const elegidos = sel === 'todos' ? activos : activos.filter(l => l.id === sel);
    const ms = elegidos.map(l => metricas(l, registros, vacunasPlan, hoy, alt));
    let alertas = [];
    try { alertas = generarAlertas({ lotes, registros, vacunasPlan, inventario, planTareas, granja: App.estado.granja }, new Date()); } catch (e) { alertas = []; }
    const delSel = x => sel === 'todos' || !x.loteId || x.loteId === sel;
    const sinRegistro = alertas.some(x => x.tipo === 'sin-registro' && delSel(x));
    alertas = alertas.filter(x => x.gravedad !== 'info' && delSel(x));
    let rutina = [];
    try { rutina = rutinaDeHoy({ lotes, planTareas }, hoy).filter(delSel); } catch (e) { rutina = []; }
    if (!raiz.isConnected) return;
    const todas = sel === 'todos' ? ms : activos.map(l => metricas(l, registros, vacunasPlan, hoy, alt));
    raiz.innerHTML = construir({ activos, sel, ms, todas, a: agregado(ms), alertas, hoy, alt, sinPlan: loteSinPlan(elegidos, planTareas), rutina, sinRegistro });
    ultimo = raiz.innerHTML;
    /* Primera vez con un lote: la guía de 4 globos (una sola vez; no tapa una hoja abierta). */
    if (typeof Guia !== 'undefined' && !Guia.vista()) setTimeout(() => { if (raiz.isConnected && !App.hojaAbierta() && /^#\/(hoy|inicio)/.test(location.hash)) Guia.iniciar(); }, 500);
    raiz.querySelectorAll('[data-t] .tarjeta-cifra[data-cifra]').forEach(el => {
      const t = el.closest('[data-t]').dataset.t, clave = sel + ':' + t, meta = Number(el.dataset.cifra);
      if (previo[clave] !== undefined && previo[clave] !== meta) { const c = el.closest('.tarjeta'); if (c && !reducirMovimiento()) c.classList.add('pop'); }
      el.textContent = formatoNumero(previo[clave] !== undefined ? previo[clave] : 0);
      previo[clave] = meta;
      contar(el, meta);
    });
  };

  ACCIONES['ini-elegir-plan'] = el => { marcarAvisado(el.dataset.id); ultimo = ''; App.ir('#/lote/' + encodeURIComponent(el.dataset.id) + '/plan'); };
  ACCIONES['ini-plan-despues'] = el => { marcarAvisado(el.dataset.id); ultimo = ''; App.refrescar(); };

  ACCIONES['ini-anotar'] = () => { if (typeof Registrar !== 'undefined') Registrar.abrir(); };
  /* Casilla de la rutina: marcar guarda la labor de hoy (con Deshacer); desmarcar la quita. */
  ACCIONES['ini-rutina'] = async el => {
    const id = el.dataset.id, marcar = el.checked;
    el.disabled = true;
    let r;
    try { r = marcar ? await Plan.marcarHecha(id) : await Plan.desmarcarHecha(id, hoyLocal()); } catch (e) { r = { mensaje: 'No se pudo guardar. Intenta de nuevo.' }; }
    if (typeof r !== 'function') { el.checked = !marcar; el.disabled = false; App.toast((r && r.mensaje) || 'No se pudo guardar'); return; }
    vibrar(20);
    ultimo = ''; App.refrescar(); App.actualizarAlertas();
    App.toast(marcar ? 'Hecho' : 'Desmarcada', { deshacer: async () => { await r(); ultimo = ''; App.refrescar(); App.actualizarAlertas(); } });
  };

  ACCIONES['ini-registrar'] = el => { if (typeof Registrar !== 'undefined') Registrar.abrir(el.dataset.tipo); };

  ACCIONES['ini-lote'] = el => {
    const id = el.dataset.id;
    verTodos = id === 'todos';
    if (!verTodos) App.fijarLote(id);
    App.refrescar();
  };
})();
