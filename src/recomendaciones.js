/* =========================================================================
   APPOLLO · Recomendaciones de las alertas («Ver qué hacer»)
   Cada alerta que pide actuar (mortalidad, retiro, vacunas, postura, inventario, etiqueta) tiene una guía corta con tres
   partes: qué revisar, qué hacer ahora y cuándo llamar. Sin dosis ni nombres de tratamientos.
   Cada paso dice de dónde sale (`tipo`), y tests/recomendaciones.test.js lo exige:
     datos : lo dice el catálogo del plan (`cat`: ids de CATALOGO), las enfermedades (`enf`: ids de ENFERMEDADES) o una fuente (`fuentes`).
     app   : cómo usar Appollo (marcar, anotar). No es un consejo veterinario.
     vet   : no hay respaldo en los datos de la app: el paso manda a consultar al veterinario.
   Decisiones (solo alertas rojas que dependen de lo que haga el usuario: mortalidad y vacuna vencida): `decide` lista las opciones de
   la hoja. Al elegir una, LoteDatos.decidir la anota en lote.decisiones y decisionDeAlerta oculta la alerta (generarAlertas) hasta
   `hasta` (hoy + dias de la opción) o hasta que empeore (alerta.medida mayor que la de cuando se decidió). El retiro de medicamento
   NO tiene opciones: la alerta sigue hasta que pase la fecha, porque es una restricción de venta y no una tarea.
   Puro (sin DOM) salvo HojaRecomendacion, abrirRecomendacion y la acción rec-decidir, que dibujan la hoja y guardan.
   ========================================================================= */

/* clave de recomendación de una alerta (alertas.js), o null si esa alerta no lleva guía. */
function claveRecomendacion(a) {
  if (!a) return null;
  const id = String(a.id || '');
  switch (a.tipo) {
    case 'mortalidad': return 'mortalidad';
    case 'retiro': return 'retiro';
    case 'vacuna': return id.indexOf('vacunas-sin-dato-') === 0 ? 'vacunas-sin-dato' : a.gravedad === 'rojo' ? 'vacuna-vencida' : 'vacuna-proxima';
    case 'postura': return 'postura';
    case 'inventario': return 'inventario-' + (a.categoria === 'alimento' ? 'alimento' : a.categoria === 'medicamento' || a.categoria === 'vacuna' ? 'medicamento' : 'otro');
    case 'etiqueta': return 'etiqueta';
    default: return null;
  }
}

const _GRUPOS_REC = [
  { id: 'revisar', titulo: 'Qué revisar', icono: 'info' },
  { id: 'ahora', titulo: 'Qué hacer ahora', icono: 'check' },
  { id: 'llamar', titulo: 'Cuándo llamar', icono: 'aviso' }
];

/* Pasos con `si(ctx)` solo salen cuando se cumple (ctx: {edadDias}). */
const RECOMENDACIONES = {
  mortalidad: {
    titulo: 'Qué hacer con las muertes de hoy',
    intro: 'Murieron más aves de lo esperado. Ve paso a paso y con calma.',
    revisar: [
      { tipo: 'datos', enf: ['coccidiosis', 'respiratoria', 'coriza'], texto: 'Mira a las aves vivas: si están decaídas, erizadas, con diarrea, estornudos, cara hinchada o jadeando.' },
      { tipo: 'datos', cat: ['ali-acceso-carne', 'agua-bebederos'], texto: 'Agua y alimento: que haya, que todas lleguen y que el agua esté limpia.' },
      { tipo: 'datos', cat: ['amb-temperatura', 'amb-ventilacion'], texto: 'Calor, frío y aire: amontonadas es frío; alejadas y jadeando es calor; si el olor te pica los ojos, hay exceso de amoníaco.' },
      { tipo: 'datos', cat: ['lim-cama'], texto: 'La cama: que esté seca y suelta. Cambia las partes mojadas.' },
      { tipo: 'datos', cat: ['lle-mortalidad-7'], si: c => Number.isFinite(c.edadDias) && c.edadDias <= 7, texto: 'Es la primera semana: revisa la calidad del pollito, la temperatura y el agua, y anótalo para reclamar a la incubadora.' }
    ],
    ahora: [
      { tipo: 'datos', cat: ['mor-retirar', 'mor-compostera'], texto: 'Retira las aves muertas y guárdalas en un recipiente cerrado. No las botes a ríos, quebradas ni caminos.' },
      { tipo: 'datos', cat: ['mor-retirar'], texto: 'Anota cuántas fueron y la causa, si la sabes.' },
      { tipo: 'datos', enf: ['coriza'], texto: 'Separa a las aves con síntomas del resto: así se reduce el contagio.' },
      { tipo: 'datos', cat: ['mor-alerta'], texto: 'No muevas ni vendas aves ni huevos hasta saber la causa.' }
    ],
    decide: {
      asunto: 'Mortalidad alta',
      nota: 'La alerta se oculta. Vuelve a avisar si hoy mueren más aves, y mañana si la mortalidad sigue alta.',
      opciones: [
        { id: 'atiendo', texto: 'Ya revisé el galpón y lo estoy atendiendo', dias: 0 },
        { id: 'vet', texto: 'Voy a llamar a mi veterinario', dias: 0 },
        { id: 'agrocalidad', texto: 'Ya avisé a Agrocalidad', dias: 0 },
        { id: 'conocida', texto: 'Conozco la causa y ya está controlada', dias: 0 }
      ]
    },
    llamar: [
      { tipo: 'vet', texto: 'Llama a tu veterinario hoy si siguen muriendo aves, si ves aves con síntomas o antes de dar cualquier medicamento.' },
      { tipo: 'datos', cat: ['mor-alerta'], texto: 'Avisa a Agrocalidad antes de enterrar las aves si murieron muchas de golpe y no sabes por qué.' },
      { tipo: 'vet', texto: 'Cuéntale a tu veterinario cuántas aves murieron, desde cuándo y qué síntomas ves.' }
    ]
  },
  retiro: {
    titulo: 'Qué hacer durante el retiro',
    intro: 'Mientras dura el retiro no se vende lo que producen las aves tratadas.',
    revisar: [
      { tipo: 'datos', cat: ['reg-tratamientos'], texto: 'Confirma los días de retiro en la etiqueta del producto y con tu veterinario.' },
      { tipo: 'app', texto: 'En el lote, mira qué aplicaste y cuál fue el último día del tratamiento.' }
    ],
    ahora: [
      { tipo: 'app', texto: 'No vendas lo que dice la alerta hasta la fecha que marca.' },
      { tipo: 'vet', texto: 'Si quieres consumirlo en casa o regalarlo durante el retiro, pregunta antes a tu veterinario.' },
      { tipo: 'datos', cat: ['reg-tratamientos'], texto: 'Anota lo aplicado: fecha, producto y días de retiro. Usa solo productos registrados en Agrocalidad.' }
    ],
    llamar: [
      { tipo: 'vet', texto: 'Si la etiqueta no dice el retiro o tienes dudas con la fecha, consulta a tu veterinario antes de vender.' }
    ]
  },
  'vacuna-vencida': {
    titulo: 'Qué hacer con una vacuna vencida',
    intro: 'La fecha prevista de esta vacuna ya pasó.',
    revisar: [
      { tipo: 'app', texto: 'Mira tus apuntes: puede que ya la hayas puesto y no la marcaste.' },
      { tipo: 'vet', texto: 'Mira si hay aves enfermas. Si las hay, pregunta a tu veterinario antes de vacunar.' }
    ],
    ahora: [
      { tipo: 'app', texto: 'Si ya la pusiste, toca «Ya la puse» para guardar la fecha.' },
      { tipo: 'datos', cat: ['agua-cloro-vacuna-postura'], texto: 'Si va en el agua: 2 días antes apaga el clorador y limpia los filtros, porque el cloro mata la vacuna.' }
    ],
    decide: {
      asunto: 'Vacuna vencida',
      nota: 'La alerta se oculta unos días. Vuelve a avisar si para entonces no marcaste la vacuna como puesta.',
      opciones: [
        { id: 'vet', texto: 'Consulté a mi veterinario y espero su indicación', dias: 7 },
        { id: 'notas', texto: 'Estoy revisando mis apuntes', dias: 3 }
      ]
    },
    llamar: [
      { tipo: 'vet', texto: 'Si no la pusiste, no la apures: llama a tu veterinario para decidir cuándo ponerla. El calendario de Appollo es de referencia.' }
    ]
  },
  'vacuna-proxima': {
    titulo: 'Qué hacer antes de vacunar',
    intro: 'Esta vacuna toca hoy o mañana.',
    revisar: [
      { tipo: 'app', texto: 'En Inventario, confirma que tienes la vacuna.' },
      { tipo: 'vet', texto: 'Mira si hay aves enfermas. Si las hay, pregunta a tu veterinario antes de vacunar.' }
    ],
    ahora: [
      { tipo: 'datos', cat: ['agua-cloro-vacuna-postura'], texto: 'Si va en el agua: 2 días antes apaga el clorador y limpia los filtros. Quita el agua máximo 1 hora antes de vacunar.' },
      { tipo: 'app', texto: 'Al terminar, toca «Ya la puse» para guardar la fecha.' }
    ],
    llamar: [
      { tipo: 'vet', texto: 'Si no sabes cómo ponerla, pide a tu veterinario que te acompañe.' }
    ]
  },
  'vacunas-sin-dato': {
    titulo: 'Qué hacer con vacunas sin dato',
    intro: 'El lote ya había llegado y no sabemos si estas vacunas se pusieron.',
    revisar: [
      { tipo: 'vet', texto: 'Pregunta a quien te vendió las aves o a tu veterinario qué vacunas recibieron.' }
    ],
    ahora: [
      { tipo: 'app', texto: 'Marca como puestas las que sí recibieron, desde el lote.' }
    ],
    llamar: [
      { tipo: 'vet', texto: 'Si no puedes saberlo, no repitas vacunas por duda: consulta a tu veterinario.' }
    ]
  },
  postura: {
    titulo: 'Qué hacer si baja la postura',
    intro: 'Pusieron menos huevos que en los 3 días anteriores.',
    revisar: [
      { tipo: 'datos', cat: ['agua-bebederos', 'ali-acceso-carne'], texto: 'Agua y alimento: que no falten y que todas lleguen.' },
      { tipo: 'datos', cat: ['amb-luz-postura-no-bajar'], texto: 'La luz: durante la postura nunca reduzcas las horas de luz.' },
      { tipo: 'datos', cat: ['amb-temperatura'], texto: 'El calor: aves alejadas y jadeando son señal de calor.' },
      { tipo: 'datos', enf: ['coriza', 'respiratoria'], texto: 'Señales de enfermedad: cara hinchada, secreción nasal, estornudos.' }
    ],
    ahora: [
      { tipo: 'app', texto: 'Anota los huevos cada día para ver si sigue bajando.' },
      { tipo: 'datos', enf: ['coriza'], texto: 'Si ves aves con síntomas, sepáralas del resto.' }
    ],
    llamar: [
      { tipo: 'vet', texto: 'Llama a tu veterinario si la postura sigue bajando o si ves aves con síntomas.' }
    ]
  },
  'inventario-alimento': {
    titulo: 'Qué hacer si queda poco alimento',
    intro: 'Lo que queda está por debajo del mínimo que pusiste.',
    revisar: [
      { tipo: 'app', texto: 'Mira cuánto alimento gastan tus aves cada día y cuántos días te alcanza.' }
    ],
    ahora: [
      { tipo: 'datos', cat: ['ali-acceso-carne'], texto: 'Consigue más a tiempo: las aves deben tener alimento y agua todo el tiempo.' },
      { tipo: 'app', texto: 'Cuando llegue, súmalo en Inventario.' }
    ],
    llamar: [
      { tipo: 'vet', texto: 'Si tienes que cambiar de alimento, pregunta antes a tu veterinario o a tu proveedor.' }
    ]
  },
  'inventario-medicamento': {
    titulo: 'Qué hacer si queda poco',
    intro: 'Lo que queda está por debajo del mínimo que pusiste.',
    revisar: [
      { tipo: 'app', texto: 'Mira en el plan del lote si lo vas a necesitar pronto.' }
    ],
    ahora: [
      { tipo: 'datos', cat: ['reg-tratamientos'], texto: 'Usa solo productos registrados en Agrocalidad.' },
      { tipo: 'app', texto: 'Cuando llegue, súmalo en Inventario.' }
    ],
    llamar: [
      { tipo: 'vet', texto: 'No lo cambies por otro producto sin consultar a tu veterinario.' }
    ]
  },
  'inventario-otro': {
    titulo: 'Qué hacer si queda poco',
    intro: 'Lo que queda está por debajo del mínimo que pusiste.',
    revisar: [
      { tipo: 'app', texto: 'Mira si lo vas a necesitar esta semana.' }
    ],
    ahora: [
      { tipo: 'app', texto: 'Cuando llegue, súmalo en Inventario.' }
    ],
    llamar: []
  },
  etiqueta: {
    titulo: 'Qué hacer con el retiro sin confirmar',
    intro: 'Aplicaste un producto y falta confirmar cuánto tiempo no se vende.',
    revisar: [
      { tipo: 'datos', cat: ['reg-tratamientos'], texto: 'Lee la etiqueta del producto y busca los días de retiro para huevos y carne.' }
    ],
    ahora: [
      { tipo: 'app', texto: 'No vendas lo que dice la alerta hasta confirmar el retiro.' },
      { tipo: 'app', texto: 'Anota los días que diga la etiqueta.' }
    ],
    llamar: [
      { tipo: 'vet', texto: 'Si la etiqueta no lo dice o no la tienes, consulta a tu veterinario.' }
    ]
  }
};

/* Claves de fuentes (src/fuentes.js) de un paso: las suyas, las del catálogo (por enlace) y las de la enfermedad. */
function fuentesDePaso(p) {
  const ks = new Set(p.fuentes || []);
  for (const id of p.cat || []) {
    const t = typeof CATALOGO !== 'undefined' ? CATALOGO.find(x => x.id === id) : null;
    if (t) for (const k of fuentesDeTexto(t.fuente)) ks.add(k);
  }
  for (const id of p.enf || []) for (const k of (typeof FUENTES_ENFERMEDAD !== 'undefined' && FUENTES_ENFERMEDAD[id]) || []) ks.add(k);
  return [...ks].filter(k => typeof FUENTES !== 'undefined' && FUENTES[k]);
}

/* -> {clave, titulo, intro, grupos:[{id, titulo, icono, pasos:[{texto, tipo}]}], fuentes:[claves]} o null. ctx: {edadDias?}. */
function recomendacionDe(clave, ctx) {
  const r = RECOMENDACIONES[clave];
  if (!r) return null;
  const c = ctx || {}, fuentes = new Set();
  const grupos = _GRUPOS_REC.map(g => ({
    id: g.id, titulo: g.titulo, icono: g.icono,
    pasos: (r[g.id] || []).filter(p => !p.si || p.si(c)).map(p => { for (const k of fuentesDePaso(p)) fuentes.add(k); return { texto: p.texto, tipo: p.tipo }; })
  })).filter(g => g.pasos.length);
  return { clave, titulo: r.titulo, intro: r.intro, grupos, fuentes: [...fuentes], decide: r.decide || null };
}

/* HTML de la hoja. t: la tarea de Hoy {titulo, detalle, gravedad, tipoAlerta?, accion}; rec: recomendacionDe(). */
function HojaRecomendacion(rec, t) {
  const rojo = t && t.gravedad === 'rojo';
  const tipo = t && t.alertaTipo;
  const est = tipo && typeof estadoDeAlerta === 'function' ? estadoDeAlerta(tipo, t.gravedad) : null;
  const mascota = est && typeof MascotaSvg === 'function' ? `<span class="rec-mascota">${MascotaSvg({ estado: est, tamano: 72 })}</span>` : '';
  const acc = t && t.accion ? Boton({ texto: t.accion.etiqueta, variante: 'secundario', accion: 'ir', datos: { ruta: t.accion.ruta }, clase: 'btn-ancho' }) : '';
  return `<div class="rec-hoja">
  <header class="rec-cab${mascota ? ' rec-con-mascota' : ''}">${mascota}
    <div class="rec-cab-texto">
      <p class="rec-etiqueta ${rojo ? 'rec-rojo' : 'rec-ambar'}">${rojo ? icono('aviso') : ''}<span>${rojo ? 'Urgente' : 'Atención'}</span></p>
      <p class="rec-alerta">${esc(t ? t.titulo : rec.titulo)}</p>
      ${t && t.detalle && String(t.titulo).indexOf(t.detalle) === -1 ? `<p class="rec-lote">${esc(t.detalle)}</p>` : ''}
    </div>
  </header>
  <p class="rec-intro">${esc(rec.intro)}</p>
  ${rec.grupos.map(g => `<section class="rec-grupo rec-g-${g.id}" aria-labelledby="rec-${g.id}">
    <h3 class="rec-grupo-titulo" id="rec-${g.id}">${icono(g.icono)}<span>${esc(g.titulo)}</span></h3>
    <ul class="rec-lista">${g.pasos.map(p => `<li class="rec-paso">${esc(p.texto)}</li>`).join('')}</ul>
  </section>`).join('')}
  ${rec.decide && t && t.id && t.loteId ? `<section class="rec-grupo rec-decide" aria-labelledby="rec-decide">
    <h3 class="rec-grupo-titulo" id="rec-decide">${icono('check')}<span>Cuando lo decidas</span></h3>
    <p class="rec-nota">Elige lo que vas a hacer. ${esc(rec.decide.nota)}</p>
    <div class="rec-opciones">${rec.decide.opciones.map(o => `<button type="button" class="btn btn-secundario btn-ancho rec-opcion" data-accion="rec-decidir" data-opcion="${esc(o.id)}"><span class="btn-texto">${esc(o.texto)}</span></button>`).join('')}</div>
  </section>` : ''}
  ${typeof BotonFuente === 'function' ? BotonFuente(rec.fuentes, 'esta guía') : ''}
  <p class="fuente-aviso rec-aviso">${esc(AVISO_VETERINARIO)}</p>
  ${acc}
</div>`;
}

/* Abre la hoja «Qué hacer» de una tarea de Hoy con guía (t.guia). datos: los de la pantalla (lotes). Devuelve false si no hay guía. */
function abrirRecomendacion(t, datos) {
  if (!t || !t.guia) return false;
  let edad = NaN;
  try {
    const l = ((datos && datos.lotes) || []).find(x => x.id === t.loteId);
    if (l) edad = edadDias(l, hoyLocal());
  } catch (e) { edad = NaN; }
  const rec = recomendacionDe(t.guia, { edadDias: edad });
  if (!rec) return false;
  _decision = { t, rec };
  App.abrirHoja({ titulo: rec.titulo, contenido: HojaRecomendacion(rec, t) });
  return true;
}

/* ---- Decisiones ---- */
let _decision = null; // {t, rec} de la hoja abierta

/* Decisión vigente que oculta la alerta `a` (o null). Vale mientras hoy <= hasta y la alerta no haya empeorado desde que se decidió. */
function decisionDeAlerta(datos, a, hoy) {
  if (!a || !a.loteId || !a.id) return null;
  const r = RECOMENDACIONES[claveRecomendacion(a)];
  if (!r || !r.decide) return null; // el retiro y lo que no ofrece opciones no se ocultan nunca, ni con datos manipulados
  const l = ((datos && datos.lotes) || []).find(x => x.id === a.loteId);
  const ds = l && Array.isArray(l.decisiones) ? l.decisiones : [];
  for (let i = ds.length - 1; i >= 0; i--) {
    const d = ds[i];
    if (!d || d.alerta !== a.id || typeof d.hasta !== 'string' || hoy > d.hasta) continue;
    if (Number.isFinite(a.medida) && Number.isFinite(d.medida) && a.medida > d.medida) continue; // empeoró: vuelve a avisar
    return d;
  }
  return null;
}

/* Guarda la opción elegida en la hoja, cierra la hoja y vuelve a dibujar Hoy y el widget. Con Deshacer. */
async function decidirOpcion(el) {
  const c = _decision, op = c && c.rec.decide && c.rec.decide.opciones.find(o => o.id === (el.dataset && el.dataset.opcion));
  if (!c || !op || el.disabled) return;
  el.disabled = true;
  let deshacer;
  try {
    deshacer = await LoteDatos.decidir(c.t.loteId, { clave: c.rec.clave, alerta: c.t.id, asunto: c.rec.decide.asunto, opcion: op.id, texto: op.texto,
      hasta: op.dias > 0 ? _masDias(hoyLocal(), op.dias) : hoyLocal(), ...(Number.isFinite(c.t.medida) ? { medida: c.t.medida } : {}) });
  } catch (e) { el.disabled = false; App.toast('No se pudo guardar. Intenta de nuevo.'); return; }
  _decision = null;
  App.cerrarHoja(true);
  try { await App.refrescar(); } catch (e) { /* se vuelve a dibujar al navegar */ }
  try { App.actualizarAlertas(true); } catch (e) { /* el widget se pone al día en la próxima */ }
  App.toast('Anotado: ' + op.texto, { deshacer: async () => {
    try { await deshacer(); App.actualizarAlertas(true); } catch (e) { App.toast('No se pudo deshacer'); }
  } });
}
if (typeof window !== 'undefined') (window.ACCIONES || (window.ACCIONES = {}))['rec-decidir'] = decidirOpcion;
