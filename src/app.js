/* =========================================================================
   APPOLLO 2 · Shell: enrutador por hash, barra inferior, hojas, toast y arranque.
   Contrato de vistas: VISTAS.nombre = async (params) => '<html>' y, opcional,
   VISTAS.nombre.montar = (raiz, params) => {...}. Acciones de clic: ACCIONES[nombre](el, evento)
   para cualquier elemento con data-accion="nombre" (un solo oyente delegado aquí).
   ========================================================================= */
var VISTAS = window.VISTAS || (window.VISTAS = {});
var ACCIONES = window.ACCIONES || (window.ACCIONES = {});

/* APP_VERSION vive en data.js (la usan también los reportes). */

/* Tema: 'claro' | 'oscuro' fijan data-tema en <html>; cualquier otro valor (automático) lo quita.
   Se lee de localStorage y se aplica en seguida, antes del primer dibujo de una vista. */
const K_TEMA = 'appollo.v2.tema';
function aplicarTema(t) {
  const el = document.documentElement;
  if (t === 'claro' || t === 'oscuro') el.setAttribute('data-tema', t); else el.removeAttribute('data-tema');
}
try { aplicarTema(localStorage.getItem(K_TEMA)); } catch (e) { /* sin almacenamiento: tema automático */ }

const App = (function () {
  'use strict';
  const K_LOTE = 'appollo.v2.loteActivo';
  const $ = s => document.querySelector(s);
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } };
  const estado = { granja: null, loteActivoId: null, modo: null };
  let listo = false, turno = 0;

  /* ------------------------------ Rutas ------------------------------ */
  // Primer segmento del hash -> nombre de vista. Lo demás va en params.
  // Enlaces viejos: #/inicio y #/alertas abren Hoy; #/mas abre Granja.
  const ALIAS = { 'nuevo-lote': 'nuevoLote', lote: 'detalleLote', plan: 'planificar', inicio: 'hoy', alertas: 'hoy', mas: 'granja' };
  const NAV = { hoy: 'hoy', bienvenida: 'hoy', lotes: 'lotes', nuevoLote: 'lotes', detalleLote: 'lotes',
    granja: 'granja', inventario: 'granja', reportes: 'granja', ajustes: 'granja', planificar: 'granja', fuentes: 'granja' };
  const CONOCIDAS = ['hoy', 'lotes', 'nuevoLote', 'detalleLote', 'granja', 'inventario', 'reportes', 'ajustes', 'planificar', 'registrar'];

  function resolver(hash) {
    const partes = String(hash || '').replace(/^#\/?/, '').split('/').filter(Boolean).map(p => {
      try { return decodeURIComponent(p); } catch (e) { return p; }
    });
    const seg = partes[0] || '';
    const nombre = ALIAS[seg] || seg;
    if (!nombre || !(CONOCIDAS.includes(nombre) || typeof VISTAS[nombre] === 'function')) return null;
    if (nombre === 'detalleLote' && !partes[1]) return null;
    const params = { partes: partes.slice(1) };
    if (nombre === 'detalleLote') params.id = partes[1];
    if (nombre === 'planificar') params.paso = partes[1] || 'genetica';
    if (nombre === 'registrar') { params.loteId = partes[1]; params.tipo = partes[2]; } // #/registrar[/:loteId[/:tipo]]
    // #/lote/X/plan se llama «tiempo» (la ficha tiene /resumen, /tiempo y /registros): el enlace viejo se reescribe.
    if (nombre === 'detalleLote' && partes[2] === 'plan' && partes.length === 3) {
      try { history.replaceState(history.state, '', '#/lote/' + encodeURIComponent(partes[1]) + '/tiempo'); } catch (e) { /* sin historial */ }
    }
    return { nombre, params };
  }

  /* ¿Hay una pantalla anterior de la app a la que volver con history.back()? Cada entrada del historial lleva su
     profundidad en history.state ({ap}): 0 = la primera que abrió la app. Atrás y adelante no la cambian (la entrada ya
     la trae); una navegación nueva suma 1; una que reemplaza (App.reemplazar) conserva la de la entrada que sustituye. */
  let profundidad = 0, reemplazando = false;
  const profundidadDe = st => (st && typeof st.ap === 'number' ? st.ap : null);
  function marcarProfundidad(inicial) {
    const propia = profundidadDe(history.state);
    if (propia !== null) { profundidad = propia; reemplazando = false; return; }
    profundidad = inicial || reemplazando ? profundidad : profundidad + 1;
    reemplazando = false;
    try { history.replaceState({ ap: profundidad }, '', location.href); } catch (e) { /* sin historial */ }
  }
  const puedeVolver = () => (profundidadDe(history.state) || 0) > 0;
  /* Cambia de pantalla sin añadir una entrada al historial (salir de una pantalla abierta directo, sin nada atrás). */
  function reemplazar(ruta) {
    cerrarHoja(true);
    const r = String(ruta || '#/hoy');
    if (location.hash === r) { render({ animar: true }); return; }
    reemplazando = true;
    location.replace(r);
  }

  function ir(ruta) {
    cerrarHoja(true);
    const r = String(ruta || '#/hoy');
    if (location.hash === r) render({ animar: true });
    else location.hash = r;
  }

  /* --------------------- Render con captura de errores --------------------- */
  const pendiente = nombre => `<section class="pantalla"><h1>${esc(nombre)}</h1>
  <div class="proximamente">${icono('hoja')}<p>Próximamente: esta pantalla está en camino.</p></div></section>`;
  const fallo = () => `<section class="pantalla vista-error" role="alert">
  <div class="vista-error-icono">${icono('aviso')}</div>
  <h1>Algo salió mal</h1>
  <p>Esta pantalla no se pudo mostrar. Tus datos siguen guardados.</p>
  ${Boton({ texto: 'Volver al inicio', icono: 'inicio', variante: 'primario', accion: 'ir', datos: { ruta: '#/hoy' }, clase: 'btn-ancho' })}
</section>`;

  async function render({ animar } = {}) {
    if (!listo) return;
    const r = resolver(location.hash);
    if (!r) { history.replaceState(history.state, '', '#/hoy'); return render({ animar }); }
    // Primera vez (granja sin nombre): Hoy es la bienvenida.
    if (r.nombre === 'hoy' && estado.granja && !estado.granja.nombre && typeof VISTAS.bienvenida === 'function') r.nombre = 'bienvenida';
    const mio = ++turno, vista = $('#view');
    marcarNav(NAV[r.nombre] || null);
    // Nuevo lote, bienvenida y Registrar van sin barra de abajo: tapaba los botones y distraía a mitad de los pasos.
    document.body.classList.toggle('sin-nav', r.nombre === 'nuevoLote' || r.nombre === 'bienvenida' || r.nombre === 'registrar');
    let html, montar = null;
    // Si la vista tarda (teléfono lento, muchos registros), siluetas grises en lugar de la pantalla anterior.
    const espera = setTimeout(() => { if (mio === turno && typeof Esqueleto === 'function') vista.innerHTML = `<div class="cargando-vista">${Esqueleto(3)}</div>`; }, 250);
    try {
      const fn = VISTAS[r.nombre];
      html = typeof fn === 'function' ? await fn(r.params) : pendiente(r.nombre.charAt(0).toUpperCase() + r.nombre.slice(1));
      if (typeof html !== 'string') throw new Error('La vista ' + r.nombre + ' no devolvió HTML');
      montar = typeof fn === 'function' && typeof fn.montar === 'function' ? fn.montar : null;
    } catch (e) {
      if (mio !== turno) return;
      console.warn('Error de vista', r.nombre, e);
      if (typeof Fallas !== 'undefined') Fallas.anotar('Vista ' + r.nombre + ': ' + (e && e.message || e), 'render');
      html = fallo();
    }
    clearTimeout(espera);
    if (mio !== turno) return; // llegó otra navegación mientras esperábamos
    // Dirección: más adentro (lote, inventario, pasos siguientes) entra desde la derecha; volver, desde la izquierda;
    // entre pestañas de la barra, un fundido. Sin movimiento si el interruptor o el teléfono lo piden.
    const nv = nivel(r), dir = nivelPrevio === null || nv === nivelPrevio ? 'pantalla-funde' : nv > nivelPrevio ? 'pantalla-entra' : 'pantalla-vuelve';
    nivelPrevio = nv;
    vista.innerHTML = `<div class="vista-raiz${animar && !reducirMovimiento() ? ' ' + dir : ''}">${html}</div>`;
    if (montar) {
      try { await montar(vista.firstElementChild, r.params); } catch (e) {
        if (mio !== turno) return;
        console.warn('Error al montar la vista', r.nombre, e);
        if (typeof Fallas !== 'undefined') Fallas.anotar('Montar ' + r.nombre + ': ' + (e && e.message || e), 'montar');
        vista.innerHTML = `<div class="vista-raiz">${fallo()}</div>`;
      }
    }
    if (animar) {
      window.scrollTo(0, 0);
      try { vista.focus({ preventScroll: true }); } catch (e) { /* sin foco */ }
    }
  }

  const PESTANAS = ['hoy', 'bienvenida', 'lotes', 'granja'];
  const PASOS_PLAN = ['genetica', 'lote', 'manejo', 'proyeccion'];
  let nivelPrevio = null;
  function nivel(r) {
    if (PESTANAS.includes(r.nombre)) return 0;
    if (r.nombre === 'planificar') return 1 + Math.max(0, PASOS_PLAN.indexOf(r.params.paso)) / 10;
    return 1;
  }

  function marcarNav(clave) {
    document.querySelectorAll('#nav [data-nav]').forEach(a => {
      if (a.dataset.nav === clave) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  /* Vuelve a dibujar la pantalla actual (sin transición) y recalcula las alertas. */
  function refrescar() {
    actualizarAlertas();
    return render({ animar: false });
  }

  /* Cuenta de alertas en la barra: rojas y ámbar (las informativas no suman). */
  async function actualizarAlertas(ya) {
    const ins = $('#nav-insignia');
    if (typeof generarAlertas !== 'function') return 0;
    let nativo = false;
    try { nativo = typeof AppolloUI !== 'undefined' && !!AppolloUI.android && !!AppolloUI.android.nativo(); } catch (e) { nativo = false; }
    if (!ins && !nativo) return 0; // navegador o PWA sin insignia: nada que leer
    let n = 0;
    try {
      const datos = {};
      for (const s of DB.STORES) datos[s] = await DB.listar(s);
      datos.granja = estado.granja;
      const ahora = new Date();
      if (ins) n = generarAlertas(datos, ahora).filter(a => a.gravedad !== 'info').length;
      try { sincronizarAndroid(datos, ahora, ya === true); } catch (e) { /* Android no es crítico: la insignia ya está */ }
    } catch (e) { n = 0; }
    if (!ins) return n;
    ins.hidden = !n;
    ins.innerHTML = n ? `${n > 99 ? '99+' : n}<span class="solo-lector"> pendientes</span>` : '';
    return n;
  }

  /* Solo en la app instalada: entrega a Android el resumen de Hoy (widget) y los avisos. En el navegador termina en el primer if.
     Espera 800 ms y gana la última llamada, para no escribir en cada cambio seguido. */
  let esperaAndroid = null;
  function sincronizarAndroid(datos, ahora, ya) {
    if (typeof AppolloUI === 'undefined' || !AppolloUI.android || !AppolloUI.android.nativo()) return;
    clearTimeout(esperaAndroid);
    if (ya) { try { AppolloUI.android.sincronizar(resumenHoy(datos, ahora), avisosDeHoy(datos, ahora)); } catch (e) { /* no crítico */ } return; }
    esperaAndroid = setTimeout(() => {
      try { AppolloUI.android.sincronizar(resumenHoy(datos, ahora), avisosDeHoy(datos, ahora)); } catch (e) { /* el widget y los avisos no son críticos */ }
    }, 800);
  }

  /* ------------------------------ Lote activo ------------------------------ */
  function fijarLote(id) {
    estado.loteActivoId = id || null;
    lsSet(K_LOTE, id || null);
  }

  /* ------------------------------ Hojas ------------------------------ */
  let hoja = null; // {capa, previo}
  function abrirHoja({ titulo, contenido }) {
    if (typeof AppolloUI !== 'undefined' && AppolloUI.cerrarAvisito) AppolloUI.cerrarAvisito();
    cerrarHoja(true);
    const caja = $('#capas');
    caja.innerHTML = Hoja({ titulo, contenido });
    const capa = caja.firstElementChild, sec = capa.querySelector('.hoja');
    sec.setAttribute('tabindex', '-1');
    hoja = { capa, previo: document.activeElement };
    ['#view', '#nav', '#franjas'].forEach(s => { const el = $(s); if (el) el.inert = true; });
    try { sec.focus({ preventScroll: true }); } catch (e) { /* sin foco */ }
    return capa;
  }
  function cerrarHoja(inmediato) {
    if (!hoja) return;
    const { capa, previo } = hoja;
    hoja = null;
    ['#view', '#nav', '#franjas'].forEach(s => { const el = $(s); if (el) el.inert = false; });
    const quitar = () => { capa.remove(); };
    if (inmediato || reducirMovimiento()) quitar();
    else { capa.classList.add('cerrando'); setTimeout(quitar, 220); }
    // Si la vista se redibujó con la hoja abierta, el foco vuelve al control equivalente (mismo data-accion y data-id).
    let destino = previo;
    if (destino && !document.contains(destino) && destino.dataset && destino.dataset.accion) {
      const q = v => (window.CSS && CSS.escape ? CSS.escape(v) : String(v).replace(/["\\]/g, '\\$&'));
      destino = document.querySelector(`#view [data-accion="${q(destino.dataset.accion)}"]` + (destino.dataset.id ? `[data-id="${q(destino.dataset.id)}"]` : ''));
    }
    if (destino && document.contains(destino) && typeof destino.focus === 'function') {
      try { destino.focus({ preventScroll: true }); } catch (e) { /* sin foco */ }
    }
  }
  const hojaAbierta = () => (hoja ? hoja.capa : null);

  /* ------------------------------ Toast ------------------------------ */
  let toastT = 0;
  function toast(msg, opciones) {
    const t = $('#toast'), deshacer = opciones && typeof opciones.deshacer === 'function' ? opciones.deshacer : null;
    /* Con Deshacer: un solo componente (AppolloUI.avisar), tras volver a dibujar la pantalla si se deshace. */
    if (deshacer && typeof AppolloUI !== 'undefined' && AppolloUI.avisar) {
      clearTimeout(toastT); ocultarToast();
      AppolloUI.avisar(msg, async () => {
        await deshacer();
        try { await refrescar(); } catch (e) { /* se redibuja al navegar */ }
      });
      return;
    }
    if (typeof AppolloUI !== 'undefined' && AppolloUI.cerrarAvisito) AppolloUI.cerrarAvisito(); // un solo aviso con Deshacer a la vez
    const ms = deshacer ? 5000 : 2600;
    clearTimeout(toastT);
    const il = opciones && opciones.ilustracion || (deshacer ? 'est-exito' : null);
    t.innerHTML = (il ? Ilustracion(il, { tamano: 'mini', decorativa: true, vivo: true }) : '') + `<span class="toast-texto">${esc(msg)}</span>` +
      (deshacer ? Boton({ texto: 'Deshacer', variante: 'secundario', accion: 'deshacer' }) : '') +
      (deshacer && !reducirMovimiento() ? `<span class="toast-tiempo" aria-hidden="true" style="animation-duration:${ms}ms"></span>` : '');
    t.hidden = false;
    t._deshacer = deshacer;
    toastT = setTimeout(ocultarToast, ms);
  }
  function ocultarToast() { const t = $('#toast'); clearTimeout(toastT); t.hidden = true; t.innerHTML = ''; t._deshacer = null; }

  ACCIONES.deshacer = async () => {
    const fn = $('#toast')._deshacer;
    ocultarToast();
    if (!fn) return;
    try { await fn(); toast('Se deshizo el cambio', { ilustracion: 'est-deshacer' }); } catch (e) { toast('No se pudo deshacer'); }
    refrescar();
  };
  ACCIONES.ir = el => ir(el.dataset.ruta || '#/hoy');
  /* Volver de las subpáginas de Granja: atrás si hay una pantalla anterior de la app; si se abrió directo, va a la ruta. */
  ACCIONES.volver = el => { if (puedeVolver()) history.back(); else reemplazar(el.dataset.ruta || '#/granja'); };
  ACCIONES['nuevo-lote'] = () => ir('#/nuevo-lote');
  ACCIONES['cerrar-hoja'] = () => cerrarHoja();
  ACCIONES['contador-mas'] = el => ajustarContador(el.dataset.para, 1);
  ACCIONES['contador-menos'] = el => ajustarContador(el.dataset.para, -1);
  ACCIONES.registrar = () => ir('#/registrar');

  /* ------------------------------ Franjas ------------------------------ */
  function franjaRed() { const f = $('#franja-offline'); if (f) f.hidden = navigator.onLine !== false; }

  /* ------------------------------ Arranque ------------------------------ */
  async function arrancar() {
    // Se mira antes de cualquier espera: solo se migra si ya había datos de la v1.
    const legado = lsGet('appollo.v1.lotes') !== null;
    document.addEventListener('click', e => {
      const el = e.target.closest('[data-accion]');
      if (!el || el.disabled) return;
      const fn = ACCIONES[el.dataset.accion];
      if (typeof fn === 'function') { e.preventDefault(); fn(el, e); }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && hoja) { e.preventDefault(); cerrarHoja(); } });
    window.addEventListener('hashchange', () => { marcarProfundidad(); cerrarHoja(true); render({ animar: true }); });
    window.addEventListener('online', franjaRed);
    window.addEventListener('offline', franjaRed);
    franjaRed();
    if (typeof AppolloUI !== 'undefined' && AppolloUI.android) AppolloUI.android.escuchar(ir);
    document.addEventListener('visibilitychange', () => { actualizarAlertas(document.hidden); });

    try { estado.modo = (await DB.abrir()).modo; } catch (e) { estado.modo = 'memoria'; }
    if (estado.modo === 'memoria') { $('#franja-memoria').hidden = false; toast('No se pudo guardar en este dispositivo: tus datos se perderán al cerrar'); }
    if (legado) { try { await DB.migrarLS(); } catch (e) { /* la app sigue sin migrar */ } }
    try {
      estado.granja = await DB.obtener('granja', 'granja') ||
        await DB.guardar('granja', { id: 'granja', nombre: '', tipo: '', altitud: null, tema: 'auto', creado: new Date().toISOString() });
    } catch (e) { estado.granja = { id: 'granja', nombre: '', tipo: '', altitud: null, tema: 'auto' }; }
    try {
      const activos = await DB.listar('lotes', { estado: 'activo' });
      const rec = lsGet(K_LOTE);
      estado.loteActivoId = activos.some(l => l.id === rec) ? rec : activos.length === 1 ? activos[0].id : null;
    } catch (e) { estado.loteActivoId = null; }

    listo = true;
    marcarProfundidad(true);
    if (!resolver(location.hash)) history.replaceState(history.state, '', '#/hoy');
    await render({ animar: true });
    actualizarAlertas();
  }

  return { ir, reemplazar, puedeVolver, estado, refrescar, toast, ocultarToast, actualizarAlertas, abrirHoja, cerrarHoja, hojaAbierta, fijarLote, arrancar };
})();

App.arrancar();
