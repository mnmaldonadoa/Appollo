/* =========================================================================
   APPOLLO · Registro rápido (hoja inferior): ＋ → tipo → Guardar (3 toques).
   Registrar.abrir(tipo?) abre la hoja; con `tipo` salta directo a la pantalla de valor.
   Registro: {id, loteId, fecha (hoyLocal), tipo, datos, creado}.
   ========================================================================= */
var ACCIONES = window.ACCIONES || (window.ACCIONES = {});

const Registrar = (function () {
  'use strict';
  const TIPOS = [
    { id: 'mortalidad', texto: 'Mortalidad', icono: 'cruz' },
    { id: 'alimento', texto: 'Alimento', icono: 'saco' },
    { id: 'huevos', texto: 'Huevos', icono: 'huevo' },
    { id: 'peso', texto: 'Peso', icono: 'balanza' },
    { id: 'vacuna', texto: 'Vacuna', icono: 'jeringa' },
    { id: 'sanidad', texto: 'Sanidad', icono: 'termo' },
    { id: 'venta', texto: 'Venta', icono: 'grafico' }, // fila ancha debajo de la rejilla
  ];
  const CAUSAS = ['Enfermedad', 'Calor', 'Aplastamiento', 'Depredador', 'Desconocida'];
  const DIARIOS = ['alimento', 'huevos', 'mortalidad', 'peso'];
  const SUMABLES = ['alimento', 'huevos', 'mortalidad']; // sumar pesos no tiene sentido
  const UNIDAD = { mortalidad: 'aves', alimento: 'kg', huevos: 'huevos', peso: 'g' };

  let st = null; // {lotes, loteId, tipo, registros, vacunas, vacunaId, guardando, existente}
  const $h = s => { const c = App.hojaAbierta(); return c ? c.querySelector(s) : null; };
  const lote = () => st && st.lotes.find(l => l.id === st.loteId);
  const gen = l => (typeof GENETICAS !== 'undefined' ? GENETICAS.find(g => g.id === l.genetica) : null);
  const esCarne = l => { const g = gen(l); return !!g && modoDe(g) === 'carne'; };
  const masDiasR = (f, n) => { const d = fechaADate(f); d.setDate(d.getDate() + n); return hoyLocal(d); };
  const redondear = (x, d) => { const f = Math.pow(10, d); return Math.round(x * f) / f; };
  const num = id => { const el = $h('#' + id); return el ? (el.value === '' ? NaN : Number(el.value)) : NaN; };
  const txt = id => { const el = $h('#' + id); return el ? el.value.trim() : ''; };
  const vivasHoy = () => Math.max(0, avesVivas(lote(), st.registros, hoyLocal()));

  /* ------------------------------ Pantallas ------------------------------ */
  function poner(titulo, html) {
    const c = App.hojaAbierta();
    if (!c) return;
    c.querySelector('.hoja-titulo').textContent = titulo;
    c.querySelector('.hoja-cuerpo').innerHTML = html;
  }

  const htmlTipos = () => `<div class="hoja-rejilla">${TIPOS.filter(t => t.id !== 'venta').map(t =>
    `<button type="button" class="btn btn-secundario reg-tipo-btn" data-accion="reg-tipo" data-tipo="${t.id}">${Ilustracion(ilustracionDe('registro', t.id), { tamano: 'mini' })}<span class="btn-texto">${esc(t.texto)}</span></button>`).join('')}</div>
${Boton({ texto: 'Venta de huevos o aves', icono: 'grafico', variante: 'secundario', accion: 'reg-tipo', datos: { tipo: 'venta' }, clase: 'btn-ancho reg-venta-btn' })}`;

  const htmlSinLotes = () => `<div class="reg-vacio">
  <div class="vacia-ilustracion" aria-hidden="true">${Ilustracion(ilustracionDe('estado', 'sin-lotes'), { tamano: 'grande' })}</div>
  <p class="reg-vacio-titulo">Primero crea un lote</p>
  <p>Para registrar necesitas al menos un lote de aves activo.</p>
  ${Boton({ texto: 'Crear lote', icono: 'mas', variante: 'primario', accion: 'ir', datos: { ruta: '#/nuevo-lote' }, clase: 'btn-ancho' })}
</div>`;

  function htmlLote() {
    const l = lote(), aves = formatoNumero(vivasHoy());
    const dentro = `${icono('gallina')}<span class="reg-lote-texto"><b>${esc(l.nombre || 'Lote')}</b><span>${aves} aves vivas</span></span>`;
    return st.lotes.length > 1
      ? `<button type="button" class="reg-lote reg-lote-btn" data-accion="reg-cambiar-lote">${dentro}<span class="reg-lote-cambiar">Cambiar</span></button>`
      : `<p class="reg-lote">${dentro}</p>`;
  }

  /* Unidades recordadas en el teléfono. */
  const K_UA = 'appollo.v2.unidadAlimento', K_UP = 'appollo.v2.unidadPeso';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } };
  const unidadAli = () => { const u = lsGet(K_UA); return UNIDADES_ALIMENTO.some(x => x[0] === u) ? u : 'kg'; };
  const unidadPeso = () => { const u = lsGet(K_UP); return UNIDADES_PESO.some(x => x[0] === u) ? u : 'g'; };
  const kgSaco = () => { const k = Number(App.estado.granja && App.estado.granja.kgPorSaco); return k > 0 ? k : 40; };
  const segUnidad = (accion, lista, actual) => `<div class="segmento reg-unidades reg-unidades-${lista.length}" role="group">${lista.map(([id, nombre]) =>
    `<button type="button" class="segmento-btn" data-accion="${accion}" data-unidad="${id}" aria-pressed="${id === actual}">${nombre}</button>`).join('')}</div>`;

  /* Contador en 0 y el estándar como sugerencia (ver sugerenciaRegistro en calc.js). */
  function predeterminado(tipo) {
    return sugerenciaRegistro(tipo, lote(), st.registros, hoyLocal(), App.estado.granja && App.estado.granja.altitud);
  }

  const campo = (etiqueta, html, ayuda) => `<div class="reg-campo"><p class="reg-etiqueta">${etiqueta}</p>${html}${ayuda ? `<p class="reg-ayuda">${ayuda}</p>` : ''}</div>`;
  const pasoPara = v => (v >= 200 ? 5 : v >= 20 ? 1 : 0.5);

  /* «Lo normal hoy: unos N» con un botón «Usar N» que lo pone en el contador. */
  const sugerencia = (p, unidad) => (p.sugerido === null || p.sugerido === undefined ? '' :
    `<div class="reg-sugerencia"><p class="reg-ayuda">Lo normal hoy: unos <b>${formatoNumero(p.sugerido)}${unidad ? ' ' + unidad : ''}</b></p>${Boton({ texto: 'Usar ' + formatoNumero(p.sugerido), variante: 'secundario', accion: 'reg-usar', datos: { valor: p.sugerido } })}</div>`);

  function htmlValor() {
    const t = st.tipo, p = predeterminado(t), vivas = vivasHoy();
    let campos = '', guardar = 'Guardar';
    if (t === 'mortalidad') {
      campos = campo('Aves muertas hoy', Contador({ id: 'reg-valor', valor: p.valor, min: 1, max: vivas >= 1 ? vivas : null, paso: 1, etiqueta: 'Aves muertas' })) +
        `<div class="reg-campo"><label class="reg-etiqueta" for="reg-causa">Causa (opcional)</label>
  <select class="reg-select" id="reg-causa"><option value="">Sin indicar</option>${CAUSAS.map(c => `<option>${c}</option>`).join('')}</select></div>`;
    } else if (t === 'alimento') {
      /* Unidad elegida (kg, libras, quintales o sacos) y recordada; se guarda siempre en kg. */
      const u = unidadAli(), nom = (UNIDADES_ALIMENTO.find(x => x[0] === u) || [])[1] || 'kg';
      const sug = p.sugerido === null ? p : { valor: 0, sugerido: redondear(deKg(p.sugerido, u, kgSaco()), u === 'kg' ? 1 : u === 'lb' ? 0 : 1) };
      if (sug.sugerido === 0) sug.sugerido = null;
      campos = `<div class="reg-campo"><p class="reg-etiqueta">¿En qué lo mides?</p>${segUnidad('reg-unidad-ali', UNIDADES_ALIMENTO, u)}</div>` +
        campo(`Alimento del día (${nom})`, Contador({ id: 'reg-valor', valor: 0, min: 0, paso: u === 'kg' ? pasoPara(p.sugerido || 0) : u === 'lb' ? 1 : 0.5, etiqueta: 'Alimento en ' + nom }),
          u === 'saco' ? `Saco de ${formatoNumero(kgSaco())} kg (cámbialo en Ajustes)` : '') + sugerencia(sug, nom);
    } else if (t === 'huevos') {
      campos = campo('Huevos recogidos hoy', Contador({ id: 'reg-valor', valor: p.valor, min: 0, paso: 1, etiqueta: 'Huevos recogidos' })) + sugerencia(p, 'huevos') +
        campo('Rotos o sucios', Contador({ id: 'reg-rotos', valor: 0, min: 0, paso: 1, etiqueta: 'Huevos rotos' }));
    } else if (t === 'peso') {
      /* Peso en gramos, libras o kilos; «Pesar varias aves» saca el promedio de la muestra. Se guarda en gramos. */
      const u = unidadPeso(), nom = (UNIDADES_PESO.find(x => x[0] === u) || [])[1] || 'gramos', dec = u === 'g' ? 0 : 2;
      const conv = x => (x === null || x === undefined ? x : redondear(deGramos(x, u), dec));
      campos = `<div class="reg-campo"><p class="reg-etiqueta">¿En qué pesas?</p>${segUnidad('reg-unidad-peso', UNIDADES_PESO, u)}</div>` +
        campo(`Peso promedio por ave (${nom})`, Contador({ id: 'reg-valor', valor: conv(p.valor) || 0, min: 0, paso: u === 'g' ? 10 : 0.1, etiqueta: 'Peso promedio en ' + nom }),
          p.ultimo ? 'Último peso registrado' : '') + sugerencia({ sugerido: conv(p.sugerido) }, nom) +
        `<details class="plegable reg-muestra"${st.muestra.length ? ' open' : ''}><summary>Pesar varias aves</summary>
  <p class="reg-ayuda">Pesa una por una y toca «Añadir». Appollo saca el promedio.</p>
  <div class="reg-muestra-fila"><input class="reg-texto" id="reg-ave" type="text" inputmode="decimal" autocomplete="off" aria-label="Peso de un ave en ${nom}" placeholder="Peso en ${nom}">
  ${Boton({ texto: 'Añadir', icono: 'mas', variante: 'secundario', accion: 'reg-ave-anadir' })}</div>
  <p class="reg-muestra-lista" aria-live="polite">${st.muestra.length ? `${formatoNumero(st.muestra.length)} ${st.muestra.length === 1 ? 'ave' : 'aves'}: ${st.muestra.map(x => formatoNumero(x)).join(' · ')}` : 'Aún no hay aves pesadas'}</p>
  ${st.muestra.length ? Boton({ texto: 'Empezar de nuevo', variante: 'secundario', accion: 'reg-ave-limpiar', clase: 'btn-ancho' }) : ''}</details>`;
    } else if (t === 'vacuna') {
      if (st.vacunas.length) {
        if (!st.vacunas.some(v => v.id === st.vacunaId)) st.vacunaId = st.vacunas[0].id;
        guardar = 'Marcar aplicada';
        campos = `<div class="reg-campo"><p class="reg-etiqueta">Vacuna pendiente</p><div class="reg-opciones">${st.vacunas.map(v =>
          `<button type="button" class="reg-opcion" data-accion="reg-vacuna" data-id="${esc(v.id)}" aria-pressed="${v.id === st.vacunaId}">
  <b>${esc(v.nombre)}</b><span>${esc(fechaCorta(v.fechaPrevista || ''))}${v.via ? ' · ' + esc(v.via) : ''}</span></button>`).join('')}</div></div>`;
      } else {
        campos = `<p class="reg-nota">No hay vacunas pendientes en este lote. Puedes anotar una vacuna aplicada fuera del plan.</p>` +
          `<div class="reg-campo"><label class="reg-etiqueta" for="reg-vacuna-nombre">Nombre de la vacuna</label><input class="reg-texto" id="reg-vacuna-nombre" type="text" autocomplete="off"></div>`;
      }
    } else if (t === 'sanidad') {
      /* Elegir de la lista (enfermedades y productos de data.js, sin dosis) o escribir. El retiro se cuenta desde el último día. */
      const g = gen(lote()), modo = g ? modoDe(g) : 'huevos';
      const enfs = typeof ENFERMEDADES !== 'undefined' ? ENFERMEDADES.filter(e => !e.modos || e.modos.includes(modo)) : [];
      const enf = enfs.find(e => e.id === st.enfId), prods = enf ? (enf.quimicos || []).filter(q => !(q.noPostura && modo === 'huevos')) : [];
      const prod = prods.find(q => q.id === st.prodId);
      const que = !g ? 'huevos ni carne' : g.tipo === 'postura' ? 'huevos' : g.tipo === 'carne' ? 'carne' : 'huevos ni carne';
      const chips = (lista, accion, sel) => `<div class="reg-chips">${lista.map(x =>
        `<button type="button" class="segmento-btn reg-chip" data-accion="${accion}" data-id="${esc(x.id)}" aria-pressed="${x.id === sel}">${esc(x.n)}</button>`).join('')}</div>`;
      campos = (enfs.length ? `<div class="reg-campo"><p class="reg-etiqueta">¿Qué tienen? (elige o escribe)</p>${chips(enfs, 'reg-enf', st.enfId)}</div>` : '') +
        `<div class="reg-campo"><label class="reg-etiqueta" for="reg-enfermedad">Enfermedad o síntoma</label><input class="reg-texto" id="reg-enfermedad" type="text" autocomplete="off" value="${esc(enf ? enf.n : st.enfTxt || '')}"></div>` +
        (prods.length ? `<div class="reg-campo"><p class="reg-etiqueta">Producto que usaste (opcional)</p>${chips(prods, 'reg-prod', st.prodId)}
  ${prod ? `<p class="reg-nota">${esc(prod.retiro)} ${esc(CATALOGO_AVISO_QUIMICO)}</p>` : ''}</div>` : '') +
        `<div class="reg-campo"><label class="reg-etiqueta" for="reg-tratamiento">Tratamiento</label><input class="reg-texto" id="reg-tratamiento" type="text" autocomplete="off" value="${esc(prod ? prod.n : st.prodTxt || '')}"></div>` +
        campo(`Días de retiro (sin vender ${que})`, Contador({ id: 'reg-retiro', valor: st.retiro || 0, min: 0, paso: 1, etiqueta: 'Días de retiro' }), 'Míralos en la etiqueta del producto') +
        `<div class="reg-campo"><label class="reg-etiqueta" for="reg-ultimo">Último día de tratamiento</label>
  <input class="reg-texto" id="reg-ultimo" type="date" value="${esc(st.ultimo || hoyLocal())}" min="${esc(lote().fechaLlegada || '')}" max="${esc(masDiasR(hoyLocal(), 30))}">
  <p class="reg-ayuda">El retiro se cuenta desde el último día que las aves reciben el producto.</p></div>`;
    } else if (t === 'venta') {
      /* Qué se vendió, cuánto y a qué precio por unidad; el total se calcula solo. */
      const que = st.ventaQue, u = que === 'aves' ? 'aves' : st.ventaUnidad, nomU = { huevos: 'huevo', cubetas: 'cubeta', aves: 'ave' }[u];
      const segQue = `<div class="segmento reg-unidades reg-unidades-2" role="group">${[['huevos', 'Huevos'], ['aves', 'Aves']].map(([id, n]) =>
        `<button type="button" class="segmento-btn" data-accion="reg-venta-que" data-que="${id}" aria-pressed="${id === que}">${n}</button>`).join('')}</div>`;
      campos = `<div class="reg-campo"><p class="reg-etiqueta">¿Qué vendiste?</p>${segQue}</div>` +
        (que === 'huevos' ? `<div class="reg-campo"><p class="reg-etiqueta">¿Cómo los vendiste?</p>${segUnidad('reg-venta-unidad', [['cubetas', 'Cubetas de 30'], ['huevos', 'Huevos sueltos']], u)}</div>` : '') +
        campo(que === 'aves' ? 'Aves vendidas' : u === 'cubetas' ? 'Cubetas vendidas' : 'Huevos vendidos',
          Contador({ id: 'reg-valor', valor: st.ventaCant || 0, min: 0, max: que === 'aves' && vivas >= 1 ? vivas : null, paso: 1, etiqueta: 'Cantidad vendida' })) +
        `<div class="reg-campo"><label class="reg-etiqueta" for="reg-precio">Precio por ${nomU} ($)</label>
  <input class="reg-texto num" id="reg-precio" type="text" inputmode="decimal" autocomplete="off" value="${esc(st.ventaPrecio)}" placeholder="Ej. 3,50">
  <p class="reg-ayuda reg-venta-total" aria-live="polite">${textoTotal()}</p></div>`;
    }
    return `${htmlLote()}
${campos}
<p class="reg-error" role="alert" hidden></p>
<div class="reg-pregunta" hidden></div>
<div class="reg-acciones">
  ${Boton({ texto: 'Atrás', icono: 'atras', variante: 'secundario', accion: 'reg-atras' })}
  ${Boton({ texto: guardar, variante: 'primario', accion: 'reg-guardar', clase: 'reg-guardar' })}
</div>`;
  }

  /* Precio sugerido desde Ajustes (precio de la cubeta); un huevo suelto vale la cubeta / 30. */
  function precioSugerido(que, unidad) {
    const c = Number(App.estado.granja && App.estado.granja.precios && App.estado.granja.precios.cubeta);
    if (que !== 'huevos' || !(c > 0)) return '';
    return String(unidad === 'huevos' ? redondear(c / 30, 2) : c).replace('.', ',');
  }
  const leerPrecio = s => (String(s || '').trim() === '' ? NaN : Number(String(s).trim().replace(',', '.')));
  function textoTotal() {
    const c = Number(st.ventaCant) || 0, p = leerPrecio(st.ventaPrecio);
    return c > 0 && Number.isFinite(p) ? `Total: <b>$${esc(formatoNumero(redondear(c * p, 2), 2))}</b>` : 'El total se calcula solo';
  }

  function htmlElegirLote() {
    return `<div class="reg-opciones">${st.lotes.map(l =>
      `<button type="button" class="reg-opcion" data-accion="reg-elegir-lote" data-lote="${esc(l.id)}" aria-pressed="${l.id === st.loteId}">
  <b>${esc(l.nombre || 'Lote')}</b><span>${esc((gen(l) || {}).nombre || l.genetica || '')}</span></button>`).join('')}</div>
${Boton({ texto: 'Atrás', icono: 'atras', variante: 'secundario', accion: 'reg-volver-valor', clase: 'btn-ancho' })}`;
  }

  /* ------------------------------ Flujo ------------------------------ */
  async function abrir(tipo) {
    let activos = [];
    try { activos = await DB.listar('lotes', { estado: 'activo' }); } catch (e) { activos = []; }
    if (!activos.length) { st = null; App.abrirHoja({ titulo: 'Registrar', contenido: htmlSinLotes() }); return; }
    const pref = App.estado.loteActivoId;
    st = { lotes: activos, loteId: activos.some(l => l.id === pref) ? pref : activos[0].id, tipo: null,
      registros: [], vacunas: [], vacunaId: null, guardando: false, existente: null, muestra: [] };
    App.abrirHoja({ titulo: '¿Qué registras?', contenido: htmlTipos() });
    if (tipo && TIPOS.some(t => t.id === tipo)) await elegirTipo(tipo);
  }

  async function cargarLote() {
    st.registros = await DB.listar('registros', { loteId: st.loteId });
    st.vacunas = (await DB.listar('vacunasPlan', { loteId: st.loteId }))
      .filter(v => !v.fechaAplicada).sort((a, b) => String(a.fechaPrevista || '').localeCompare(String(b.fechaPrevista || '')));
  }

  async function elegirTipo(tipo) {
    if (!st) return;
    st.tipo = tipo; st.existente = null; st.muestra = []; st.enfId = null; st.prodId = null; st.enfTxt = ''; st.prodTxt = ''; st.retiro = 0; st.ultimo = '';
    if (tipo === 'venta') { st.ventaQue = 'huevos'; st.ventaUnidad = 'cubetas'; st.ventaCant = 0; st.ventaPrecio = precioSugerido('huevos', 'cubetas'); }
    try { await cargarLote(); } catch (e) { st.registros = []; st.vacunas = []; }
    if (!App.hojaAbierta()) return;
    poner(TIPOS.find(t => t.id === tipo).texto, htmlValor());
  }

  function mostrarError(msg) {
    const p = $h('.reg-error');
    if (p) { p.textContent = msg; p.hidden = false; }
  }
  function limpiarMensajes() {
    const p = $h('.reg-error'), q = $h('.reg-pregunta'), a = $h('.reg-acciones');
    if (p) { p.hidden = true; p.textContent = ''; }
    if (q) { q.hidden = true; q.innerHTML = ''; }
    if (a) a.hidden = false;
  }

  function leerDatos() {
    switch (st.tipo) {
      case 'mortalidad': { const d = { cantidad: num('reg-valor') }; const c = txt('reg-causa'); if (c) d.causa = c; return d; }
      case 'alimento': {
        const u = unidadAli(), v = num('reg-valor');
        return u === 'kg' ? { kg: v } : { kg: aKg(v, u, kgSaco()), entrada: { valor: v, unidad: u } };
      }
      case 'huevos': return { cantidad: num('reg-valor'), rotos: Number.isFinite(num('reg-rotos')) ? num('reg-rotos') : 0 };
      case 'peso': {
        const u = unidadPeso(), g = Math.round(aGramos(num('reg-valor'), u));
        const d = { gramos: Number.isFinite(g) ? g : NaN };
        if (st.muestra.length) d.muestra = st.muestra.length;
        return d;
      }
      case 'vacuna': {
        const v = st.vacunas.find(x => x.id === st.vacunaId);
        return v ? { nombre: v.nombre, via: v.via || '', planId: v.id } : { nombre: txt('reg-vacuna-nombre'), via: '' };
      }
      case 'sanidad': {
        const d = { enfermedad: txt('reg-enfermedad'), tratamiento: txt('reg-tratamiento'), retiroDias: num('reg-retiro') };
        const u = txt('reg-ultimo'); if (u && u !== hoyLocal()) d.ultimoDia = u;
        return d;
      }
      case 'venta': {
        const que = st.ventaQue, unidad = que === 'aves' ? 'aves' : st.ventaUnidad, cantidad = num('reg-valor'), precio = leerPrecio(txt('reg-precio'));
        return { que, unidad, cantidad, precio, total: Number.isFinite(cantidad) && Number.isFinite(precio) ? redondear(cantidad * precio, 2) : NaN };
      }
    }
    return {};
  }

  function sumarDatos(a, b) {
    const n = k => Number(a && a[k]) || 0, m = k => Number(b && b[k]) || 0;
    if (st.tipo === 'alimento') return { kg: redondear(n('kg') + m('kg'), 3) }; // la unidad de entrada ya no aplica a la suma
    if (st.tipo === 'huevos') return { cantidad: n('cantidad') + m('cantidad'), rotos: n('rotos') + m('rotos') };
    const d = { cantidad: n('cantidad') + m('cantidad') }, causa = (b && b.causa) || (a && a.causa);
    if (causa) d.causa = causa;
    return d;
  }

  function preguntar(existente) {
    st.existente = existente;
    const q = $h('.reg-pregunta'), a = $h('.reg-acciones');
    const d = existente.datos || {};
    const previo = st.tipo === 'alimento' ? formatoNumero(d.kg) + ' kg' : st.tipo === 'peso' ? formatoNumero(d.gramos) + ' g'
      : formatoNumero(d.cantidad) + ' ' + UNIDAD[st.tipo];
    const nombre = TIPOS.find(t => t.id === st.tipo).texto.toLowerCase();
    const sumable = SUMABLES.includes(st.tipo);
    q.innerHTML = `<p class="reg-pregunta-texto"><b>Hoy ya registraste ${esc(nombre)}: ${esc(previo)}.</b> ${sumable ? '¿Sumar o reemplazar?' : '¿Reemplazar el registro de hoy?'}</p>
<div class="reg-pregunta-botones">
  ${sumable ? Boton({ texto: 'Sumar', icono: 'mas', variante: 'primario', accion: 'reg-sumar' }) : ''}
  ${Boton({ texto: 'Reemplazar', variante: sumable ? 'secundario' : 'primario', accion: 'reg-reemplazar' })}
</div>
${Boton({ texto: 'Cancelar', variante: 'secundario', accion: 'reg-cancelar-dup', clase: 'btn-ancho' })}`;
    q.hidden = false;
    a.hidden = true;
    const b = q.querySelector('button');
    if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* sin foco */ }
  }

  /* Aplica kg al inventario vinculado; devuelve los kg realmente aplicados (0 si no hay ítem o falla). */
  async function inventario(kg) {
    if (!(Number.isFinite(kg) && kg !== 0)) return 0;
    if (typeof Inventario !== 'undefined' && Inventario && typeof Inventario.descontarAlimento === 'function') {
      try { const r = await Inventario.descontarAlimento(kg); return Number(r && r.aplicadoKg) || 0; } catch (e) { /* el registro vale aunque falle el inventario */ }
    }
    return 0;
  }
  const descontado = r => Number(r && r.datos && r.datos.descontadoKg) || 0;
  const conDescontado = (datos, kg) => { const d = Object.assign({}, datos); if (kg) d.descontadoKg = kg; else delete d.descontadoKg; return d; };

  /* Escribe el cambio y devuelve la función que lo revierte exactamente (el inventario se revierte con
     los kg realmente descontados, guardados en datos.descontadoKg). */
  async function escribir(modo, datos) {
    const l = lote(), hoy = hoyLocal(), ahora = new Date().toISOString(), ali = st.tipo === 'alimento';
    if (modo === 'sumar' || modo === 'reemplazar') {
      const previo = JSON.parse(JSON.stringify(st.existente)), prevDesc = descontado(previo);
      const final = modo === 'sumar' ? sumarDatos(previo.datos, datos) : datos;
      const guardarReg = d => DB.guardar('registros', Object.assign({}, previo, { datos: d, editado: ahora }));
      await guardarReg(final);
      let neto = 0;
      if (ali) {
        if (modo === 'sumar') neto = await inventario((Number(final.kg) || 0) - (Number(previo.datos && previo.datos.kg) || 0));
        else { await inventario(-prevDesc); neto = await inventario(Number(final.kg) || 0) - prevDesc; }
        const nuevoDesc = prevDesc + neto;
        if (nuevoDesc !== descontado({ datos: final }) || (nuevoDesc && !final.descontadoKg)) await guardarReg(conDescontado(final, nuevoDesc));
      }
      return async () => { await DB.guardar('registros', previo); if (ali) await inventario(-neto); };
    }
    let planPrevio = null;
    if (st.tipo === 'vacuna' && datos.planId) {
      const plan = st.vacunas.find(v => v.id === datos.planId);
      planPrevio = JSON.parse(JSON.stringify(plan));
      await DB.guardar('vacunasPlan', Object.assign({}, plan, { fechaAplicada: hoy }));
    }
    const nuevo = await DB.guardar('registros', { loteId: l.id, fecha: hoy, tipo: st.tipo, datos, creado: ahora });
    let desc = 0;
    if (ali) {
      desc = await inventario(Number(datos.kg) || 0);
      if (desc) await DB.guardar('registros', Object.assign({}, nuevo, { datos: conDescontado(datos, desc) }));
    }
    return async () => {
      await DB.borrar('registros', nuevo.id);
      if (planPrevio) await DB.guardar('vacunasPlan', planPrevio);
      if (desc) await inventario(-desc);
    };
  }

  async function guardar(modo) {
    if (!st || st.guardando || !st.tipo) return;
    const l = lote(), hoy = hoyLocal(), datos = leerDatos();
    if (!modo) limpiarMensajes();
    let v;
    if (modo) {
      // Se valida el resultado final contra los registros sin el que se va a cambiar.
      const sin = st.registros.filter(r => r.id !== st.existente.id);
      v = validarRegistro(st.tipo, modo === 'sumar' ? sumarDatos(st.existente.datos, datos) : datos, l, sin, hoy);
    } else {
      v = validarRegistro(st.tipo, datos, l, st.registros, hoy);
    }
    if (!v.ok) { if (modo) limpiarMensajes(); mostrarError(v.mensaje); return; }
    if (!modo && v.duplicado && DIARIOS.includes(st.tipo)) {
      const ex = st.registros.filter(r => r.tipo === st.tipo && r.fecha === hoy)
        .sort((a, b) => String(a.creado || '').localeCompare(String(b.creado || '')))[0];
      if (ex) { preguntar(ex); return; }
    }
    App.ocultarToast(); // el Deshacer del guardado anterior ya no vale: borraría datos sumados después
    st.guardando = true;
    const cuerpo = $h('.hoja-cuerpo');
    if (cuerpo) cuerpo.querySelectorAll('button, input, select').forEach(b => { b.disabled = true; });
    let deshacer;
    try { deshacer = await escribir(modo, datos); } catch (e) {
      st.guardando = false;
      if (cuerpo) cuerpo.querySelectorAll('button, input, select').forEach(b => { b.disabled = false; });
      limpiarMensajes();
      mostrarError('No se pudo guardar. Intenta de nuevo.');
      return;
    }
    App.fijarLote(l.id);
    const q = $h('.reg-pregunta'), a = $h('.reg-acciones');
    if (q && !q.hidden) { q.hidden = true; a.hidden = false; }
    const btn = $h('.reg-guardar');
    if (btn) { btn.classList.add('guardado'); btn.setAttribute('aria-label', 'Guardado'); palomita(btn); }
    vibrar(30);
    const capa = App.hojaAbierta(), tipoGuardado = st.tipo;
    const fin = () => {
      if (App.hojaAbierta() === capa) { st = null; App.cerrarHoja(); }
      App.refrescar(); App.toast('Guardado', { deshacer });
      if (typeof Celebrar !== 'undefined') Celebrar.revisar(tipoGuardado, l);
    };
    if (reducirMovimiento()) fin(); else setTimeout(fin, 700);
  }

  /* ------------------------------ Acciones ------------------------------ */
  ACCIONES['reg-tipo'] = el => elegirTipo(el.dataset.tipo);
  ACCIONES['reg-guardar'] = () => guardar();
  /* Cambiar de unidad convierte lo que ya estaba escrito. */
  const cambiarUnidad = (clave, nueva, aBase, deBase) => {
    const i = $h('#reg-valor'), v = i && i.value !== '' ? Number(i.value) : 0, viejo = lsGet(clave);
    lsSet(clave, nueva);
    if (!st || !App.hojaAbierta()) return;
    poner(TIPOS.find(t => t.id === st.tipo).texto, htmlValor());
    const j = $h('#reg-valor');
    if (j && v > 0) j.value = String(redondear(deBase(aBase(v, viejo), nueva), 2));
  };
  ACCIONES['reg-unidad-ali'] = el => cambiarUnidad(K_UA, el.dataset.unidad, (v, u) => aKg(v, u || 'kg', kgSaco()), (k, u) => deKg(k, u, kgSaco()));
  ACCIONES['reg-unidad-peso'] = el => { const prev = st.muestra.length ? unidadPeso() : null;
    if (prev) st.muestra = st.muestra.map(x => redondear(deGramos(aGramos(x, prev), el.dataset.unidad), 2));
    cambiarUnidad(K_UP, el.dataset.unidad, (v, u) => aGramos(v, u || 'g'), deGramos); };
  ACCIONES['reg-ave-anadir'] = () => {
    const i = $h('#reg-ave'), v = i ? Number(String(i.value).trim().replace(',', '.')) : NaN;
    if (!(Number.isFinite(v) && v > 0)) { mostrarError('Escribe el peso del ave con números'); if (i) i.focus(); return; }
    st.muestra.push(v);
    const prom = promedioPesos(st.muestra, unidadPeso());
    poner('Peso', htmlValor());
    const j = $h('#reg-valor'); if (j) j.value = String(redondear(deGramos(prom, unidadPeso()), unidadPeso() === 'g' ? 0 : 2));
    const k = $h('#reg-ave'); if (k) try { k.focus({ preventScroll: true }); } catch (e) { /* sin foco */ }
  };
  /* Sanidad: los chips llenan los campos; lo ya escrito se conserva al volver a pintar. */
  const recordarSanidad = () => { st.enfTxt = txt('reg-enfermedad'); st.prodTxt = txt('reg-tratamiento'); st.retiro = num('reg-retiro') || 0; st.ultimo = txt('reg-ultimo'); };
  ACCIONES['reg-enf'] = el => { recordarSanidad(); const id = el.dataset.id; st.enfId = st.enfId === id ? null : id; st.prodId = null; st.prodTxt = ''; poner('Sanidad', htmlValor()); };
  ACCIONES['reg-prod'] = el => { recordarSanidad(); const id = el.dataset.id; st.prodId = st.prodId === id ? null : id; poner('Sanidad', htmlValor()); };
  /* Venta: cambiar qué o cómo se vendió conserva la cantidad y propone el precio de Ajustes. */
  const recordarVenta = () => { const c = num('reg-valor'); st.ventaCant = Number.isFinite(c) ? c : 0; st.ventaPrecio = txt('reg-precio'); };
  const repintarVenta = (que, unidad) => {
    recordarVenta();
    const antes = precioSugerido(st.ventaQue, st.ventaUnidad);
    if (st.ventaPrecio === antes) st.ventaPrecio = precioSugerido(que, unidad); // solo si no lo cambió a mano
    st.ventaQue = que; st.ventaUnidad = unidad;
    poner('Venta', htmlValor());
  };
  ACCIONES['reg-venta-que'] = el => { if (st) repintarVenta(el.dataset.que, st.ventaUnidad || 'cubetas'); };
  ACCIONES['reg-venta-unidad'] = el => { if (st) repintarVenta(st.ventaQue, el.dataset.unidad); };
  ACCIONES['reg-ave-limpiar'] = () => { st.muestra = []; poner('Peso', htmlValor()); };
  ACCIONES['reg-usar'] = el => {
    const i = $h('#reg-valor');
    if (!i) return;
    i.value = el.dataset.valor; i.dispatchEvent(new Event('input', { bubbles: true }));
    try { i.focus({ preventScroll: true }); } catch (e) { /* sin foco */ }
  };
  ACCIONES['reg-sumar'] = () => guardar('sumar');
  ACCIONES['reg-reemplazar'] = () => guardar('reemplazar');
  ACCIONES['reg-cancelar-dup'] = () => {
    limpiarMensajes(); if (st) st.existente = null;
    const g = $h('.reg-guardar'); if (g) try { g.focus({ preventScroll: true }); } catch (e) { /* sin foco */ }
  };
  ACCIONES['reg-atras'] = () => { if (!st) return; st.tipo = null; poner('¿Qué registras?', htmlTipos()); };
  ACCIONES['reg-cambiar-lote'] = () => { if (st) poner('¿Qué lote?', htmlElegirLote()); };
  ACCIONES['reg-volver-valor'] = () => { if (st && st.tipo) elegirTipo(st.tipo); };
  ACCIONES['reg-elegir-lote'] = el => { if (!st) return; st.loteId = el.dataset.lote; st.vacunaId = null; elegirTipo(st.tipo); };
  ACCIONES['reg-vacuna'] = el => {
    if (!st) return;
    st.vacunaId = el.dataset.id;
    const c = App.hojaAbierta();
    if (c) c.querySelectorAll('[data-accion="reg-vacuna"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === st.vacunaId)));
  };

  /* El total de la venta se actualiza al escribir. */
  document.addEventListener('input', e => {
    if (!st || st.tipo !== 'venta' || !e.target || !['reg-valor', 'reg-precio'].includes(e.target.id)) return;
    recordarVenta();
    const t = $h('.reg-venta-total'); if (t) t.innerHTML = textoTotal();
  });

  return { abrir };
})();
