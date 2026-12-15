/* Appollo · Ajustes (Preact): granja, precios, ayuda, tema, animaciones y respaldo de datos.
   Granja y precios viven en el registro único del almacén 'granja' (precios: {cubeta, kgAlimento, kgPeso}).
   Las hojas (confirmar, copiar y pegar respaldo) siguen siendo HTML de App.abrirHoja con ACCIONES. */
import { h } from 'preact';
import { useState, useRef, useEffect } from 'preact/hooks';
import { Boton, Html, Segmento, Mensaje, registrarVista } from '../ui/base.jsx';

const TIPOS = [['postura', 'Postura'], ['carne', 'Carne'], ['ambas', 'Ambas']];
const TEMAS = [['claro', 'Claro'], ['oscuro', 'Oscuro'], ['auto', 'Automático']];
const PRECIOS = [['cubeta', 'Precio de la cubeta de 30 huevos', 'Ej.: 3,60'], ['kgAlimento', 'Precio del kg de alimento', 'Ej.: 0,62'], ['kgPeso', 'Precio del kg de ave en pie', 'Ej.: 1,90']];

const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } };
const temaActual = () => { const t = lsGet(window.K_TEMA || 'appollo.v2.tema'); return t === 'claro' || t === 'oscuro' ? t : 'auto'; };
const numTxt = x => (typeof x === 'number' && Number.isFinite(x) ? String(x).replace('.', ',') : '');
const ok = texto => ({ texto, ok: true });
const error = texto => ({ texto, ok: false });

/* Estado que comparten la pantalla y las hojas (que viven fuera del árbol de Preact). */
let textoRespaldo = null;
let avisarRespaldo = () => {};

const esNativo = () => { try { return !!(window.Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform()); } catch (e) { return false; } };
const nombreArchivo = () => `appollo-respaldo-${hoyLocal()}.json`;
const granjaGuardada = async () => (await DB.obtener('granja', 'granja')) || App.estado.granja || {};

function puedeCompartirArchivos() {
  if (typeof navigator.canShare !== 'function' || typeof File !== 'function') return false;
  try { return navigator.canShare({ files: [new File(['{}'], 'a.json', { type: 'application/json' })] }); } catch (e) { return false; }
}

function Seccion({ titulo, children }) {
  return <div class="aj-seccion"><h2>{titulo}</h2>{children}</div>;
}

function MiGranja({ granja }) {
  const [tipo, setTipo] = useState(TIPOS.some(t => t[0] === granja.tipo) ? granja.tipo : null);
  const [nombreMal, setNombreMal] = useState(false);
  const [m, setM] = useState(null);
  const nombre = useRef(null), saco = useRef(null);

  async function guardar() {
    const n = (nombre.current.value || '').trim().slice(0, 60);
    setNombreMal(!n);
    if (!n) { setM(error('Escribe el nombre de tu granja')); nombre.current.focus(); return; }
    const sacoTxt = (saco.current.value || '').trim().replace(',', '.');
    const kg = sacoTxt === '' ? null : /^\d+(\.\d+)?$/.test(sacoTxt) ? Number(sacoTxt) : NaN;
    if (kg !== null && !(kg > 0 && kg <= 200)) { setM(error('El saco debe pesar entre 1 y 200 kg')); return; }
    try {
      const g0 = Object.assign({}, await granjaGuardada(), { id: 'granja', nombre: n, tipo: tipo || '' });
      if (kg === null) delete g0.kgPorSaco; else g0.kgPorSaco = Math.round(kg * 100) / 100;
      App.estado.granja = await DB.guardar('granja', g0);
      setM(ok('Granja guardada'));
      App.toast('Granja guardada');
    } catch (e) { setM(error('No se pudo guardar. Intenta otra vez.')); }
  }

  return (
    <Seccion titulo="Mi granja">
      <div class="reg-campo"><label class="reg-etiqueta" for="aj-nombre">Nombre de la granja</label>
        <input ref={nombre} class={'reg-texto' + (nombreMal ? ' aj-campo-error' : '')} id="aj-nombre" type="text" maxLength={60} autocomplete="off"
          defaultValue={granja.nombre || ''} aria-describedby="aj-granja-msg" /></div>
      <div class="reg-campo"><p class="reg-etiqueta" id="aj-tipo-et">¿Qué aves crías?</p>
        <Segmento opciones={TIPOS} valor={tipo} onCambio={setTipo} accion="aj-tipo" atributo="tipo" etiquetaId="aj-tipo-et" /></div>
      <div class="reg-campo"><label class="reg-etiqueta" for="aj-saco">¿Cuántos kilos trae tu saco de alimento?</label>
        <input ref={saco} class="reg-texto" id="aj-saco" type="text" inputMode="decimal" autocomplete="off" placeholder="40" defaultValue={numTxt(granja.kgPorSaco)} />
        <p class="reg-ayuda">Para anotar el alimento en sacos. Si está vacío se usan 40 kg. Un quintal son 100 libras (45,4 kg).</p></div>
      <Mensaje id="aj-granja-msg" m={m} />
      <Boton texto="Guardar granja" icono="escudo" variante="primario" accion="aj-guardar-granja" clase="btn-ancho" onClick={guardar} />
    </Seccion>
  );
}

function MisPrecios({ granja }) {
  const pr = granja.precios || {};
  const [malos, setMalos] = useState({});
  const [m, setM] = useState(null);
  const refs = useRef({});

  async function guardar() {
    const precios = {};
    setMalos({});
    for (const [k] of PRECIOS) {
      const inp = refs.current[k], crudo = inp.value.trim().replace(',', '.');
      if (crudo === '') continue;
      const n = /^\d+(\.\d+)?$/.test(crudo) ? Number(crudo) : NaN;
      if (!Number.isFinite(n) || n > 100000) { setMalos({ [k]: true }); setM(error('Escribe solo números, por ejemplo 3,60')); inp.focus(); return; }
      precios[k] = Math.round(n * 100) / 100;
    }
    try {
      const g = Object.assign({}, await granjaGuardada(), { id: 'granja' });
      if (Object.keys(precios).length) g.precios = precios; else delete g.precios;
      App.estado.granja = await DB.guardar('granja', g);
      setM(ok('Precios guardados'));
      App.toast('Precios guardados');
    } catch (e) { setM(error('No se pudo guardar. Intenta otra vez.')); }
  }

  return (
    <Seccion titulo="Mis precios">
      <p class="aj-nota">En dólares. Sirven para calcular el costo, el ingreso y el margen en Reportes.</p>
      {PRECIOS.map(([k, et, ej]) => (
        <div class="reg-campo" key={k}><label class="reg-etiqueta" for={'aj-p-' + k}>{et}</label>
          <input ref={el => { refs.current[k] = el; }} class={'reg-texto' + (malos[k] ? ' aj-campo-error' : '')} id={'aj-p-' + k} data-precio={k}
            type="text" inputMode="decimal" autocomplete="off" placeholder={ej} defaultValue={numTxt(pr[k])} /></div>
      ))}
      <Mensaje id="aj-precios-msg" m={m} />
      <Boton texto="Guardar precios" icono="saco" variante="primario" accion="aj-guardar-precios" clase="btn-ancho" onClick={guardar} />
    </Seccion>
  );
}

function Apariencia() {
  const [tema, setTema] = useState(temaActual());
  const [animar, setAnimar] = useState(animacionesActivas() ? 'si' : 'no');

  async function cambiarTema(t) {
    if (t === 'claro' || t === 'oscuro') lsSet(K_TEMA, t); else { try { localStorage.removeItem(K_TEMA); } catch (e) { /* sin almacenamiento */ } }
    aplicarTema(t);
    setTema(t);
    try { App.estado.granja = await DB.guardar('granja', Object.assign({}, await granjaGuardada(), { id: 'granja', tema: t })); } catch (e) { /* el tema ya quedó aplicado */ }
  }
  function cambiarAnimar(v) {
    fijarAnimaciones(v === 'si');
    setAnimar(v);
    App.toast(v === 'si' ? 'Animaciones encendidas' : 'Animaciones apagadas');
  }

  return (
    <>
      <Seccion titulo="Tema">
        <Segmento opciones={TEMAS} valor={tema} onCambio={cambiarTema} accion="aj-tema" atributo="tema" etiqueta="Tema" />
      </Seccion>
      <Seccion titulo="Animaciones">
        <p class="aj-nota">Los dibujos que se mueven, el paso de una pantalla a otra y los efectos al tocar. Si tu teléfono va lento, apágalas.</p>
        <Segmento opciones={[['si', 'Encendidas'], ['no', 'Apagadas']]} valor={animar} onCambio={cambiarAnimar} accion="aj-animar" atributo="valor" etiqueta="Animaciones" />
      </Seccion>
    </>
  );
}

function Respaldo() {
  const [m, setM] = useState(null);
  const archivo = useRef(null);
  const compartir = puedeCompartirArchivos();
  useEffect(() => { avisarRespaldo = setM; return () => { avisarRespaldo = () => {}; }; }, []);

  async function exportar() {
    let json;
    try { json = await DB.exportar(); } catch (e) { setM(error('No se pudo crear el respaldo.')); return; }
    // En el WebView de Capacitor `a.download` con un blob no hace nada: ahí el respaldo se muestra para copiarlo.
    if (esNativo()) { setM(null); hojaRespaldo(json); return; }
    try {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = nombreArchivo(); a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setM(ok('Respaldo descargado'));
      App.toast('Respaldo descargado');
    } catch (e) { setM(error('No se pudo crear el respaldo.')); }
  }
  async function compartirRespaldo() {
    try {
      const f = new File([await DB.exportar()], nombreArchivo(), { type: 'application/json' });
      await navigator.share({ files: [f], title: 'Respaldo de Appollo' });
    } catch (e) { if (!e || e.name !== 'AbortError') setM(error('No se pudo compartir. Usa "Exportar respaldo".')); }
  }
  async function elegido() {
    const f = archivo.current, a = f.files && f.files[0];
    if (!a) return;
    try { textoRespaldo = await a.text(); } catch (e) { textoRespaldo = null; setM(error('No se pudo leer el archivo.')); f.value = ''; return; }
    f.value = '';
    setM(null);
    confirmarImportar();
  }
  function pegar() {
    setM(null);
    App.abrirHoja({ titulo: 'Pegar respaldo', contenido: `<div class="aj-confirmar">
  <p>Pega aquí el texto del respaldo que copiaste antes.</p>
  <textarea class="reg-texto rep-texto aj-respaldo-texto" id="aj-pegado" spellcheck="false" aria-label="Texto del respaldo" aria-describedby="aj-pegado-msg"></textarea>
  <p id="aj-pegado-msg" class="reg-error" role="alert" hidden></p>
  <div class="reg-pregunta-botones">${window.Boton({ texto: 'Cancelar', variante: 'secundario', accion: 'aj-cancelar-importar' })}${window.Boton({ texto: 'Revisar', variante: 'primario', accion: 'aj-pegar-revisar' })}</div></div>` });
  }

  return (
    <Seccion titulo="Respaldo de datos">
      <p class="aj-nota">Guarda una copia de todos tus lotes y registros (en un archivo, o copiándola como texto), o recupérala en otro teléfono.</p>
      <Boton texto="Exportar respaldo" icono="sig" variante="primario" accion="aj-exportar" clase="btn-ancho" onClick={exportar} />
      {compartir && <Boton texto="Compartir respaldo" icono="copiar" accion="aj-compartir-respaldo" clase="btn-ancho" onClick={compartirRespaldo} />}
      <Boton texto="Importar respaldo" icono="atras" accion="aj-importar" clase="btn-ancho" onClick={() => archivo.current && archivo.current.click()} />
      <Boton texto="Pegar respaldo" icono="copiar" accion="aj-pegar" clase="btn-ancho" onClick={pegar} />
      <input ref={archivo} class="aj-oculto" id="aj-archivo" type="file" accept=".json,application/json" tabIndex={-1} aria-label="Archivo de respaldo" onChange={elegido} />
      <Mensaje id="aj-respaldo-msg" m={m} />
    </Seccion>
  );
}

function Ajustes({ granja }) {
  return (
    <section class="pantalla ajustes con-escena">
      <Html html={CabeceraEscena({ titulo: 'Ajustes', sub: 'Tu granja, precios, tema y respaldo' })} />
      <MiGranja granja={granja} />
      <MisPrecios granja={granja} />
      <Seccion titulo="Ayuda">
        <p class="aj-nota">Vuelve a ver los globos que explican el Inicio.</p>
        <Boton texto="Ver la guía otra vez" icono="info" accion="aj-guia" clase="btn-ancho"
          onClick={() => { if (typeof Guia !== 'undefined') Guia.reiniciar(); App.ir('#/inicio'); }} />
      </Seccion>
      <Apariencia />
      <Respaldo />
      <Seccion titulo="Acerca de Appollo">
        <p class="aj-acerca-version">Versión {APP_VERSION}</p>
        <p class="aj-nota">Datos técnicos revisados en {DATOS_REVISADOS.texto}.</p>
        <Html html={AvisoVeterinario()} />
        <Boton texto="Fuentes y referencias" icono="libro" accion="ir" datos={{ ruta: '#/fuentes' }} clase="btn-ancho" />
      </Seccion>
    </section>
  );
}

/* ------------------------- Hojas (HTML + ACCIONES) ------------------------- */
function confirmarImportar() {
  App.abrirHoja({ titulo: '¿Importar respaldo?', contenido: `<div class="aj-confirmar">
  <p>Esto reemplaza todos los datos de este teléfono.</p>
  <div class="reg-pregunta-botones">${window.Boton({ texto: 'Cancelar', variante: 'secundario', accion: 'aj-cancelar-importar' })}${window.Boton({ texto: 'Reemplazar', variante: 'peligro', accion: 'aj-reemplazar' })}</div></div>` });
}

function hojaRespaldo(json) {
  App.abrirHoja({ titulo: 'Copiar respaldo', contenido: `<div class="aj-confirmar">
  <p>Esta app no puede guardar archivos en el teléfono. Toca <b>Copiar respaldo</b> y pégalo en tus notas o envíalo a ti mismo (WhatsApp, correo). Para recuperarlo, en Ajustes usa <b>Pegar respaldo</b>.</p>
  <textarea class="reg-texto rep-texto aj-respaldo-texto" id="aj-respaldo-texto" readonly aria-label="Texto del respaldo" spellcheck="false"></textarea>
  <p id="aj-copia-msg" role="status" hidden></p>
  ${window.Boton({ texto: 'Copiar respaldo', icono: 'copiar', variante: 'primario', accion: 'aj-copiar-respaldo', clase: 'btn-ancho btn-grande' })}</div>` });
  const ta = document.getElementById('aj-respaldo-texto');
  if (ta) ta.value = json;
}

async function copiarTexto(ta) {
  try { await navigator.clipboard.writeText(ta.value); return true; } catch (e) { /* respaldo: seleccionar y copiar */ }
  try { ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); return !!document.execCommand('copy'); } catch (e) { return false; }
}

const ACCIONES = window.ACCIONES || (window.ACCIONES = {});

ACCIONES['aj-copiar-respaldo'] = async () => {
  const ta = document.getElementById('aj-respaldo-texto'), m = document.getElementById('aj-copia-msg');
  if (!ta || !m) return;
  const bien = await copiarTexto(ta);
  m.hidden = false;
  m.classList.toggle('aj-ok', bien); m.classList.toggle('reg-error', !bien);
  m.textContent = bien ? 'Respaldo copiado. Pégalo en tus notas o envíatelo: sin esa copia, tus datos solo viven en este teléfono.'
    : 'No se pudo copiar solo. El texto quedó seleccionado: mantén pulsado y elige Copiar.';
  if (!bien) { try { ta.focus(); ta.select(); } catch (e) { /* sin foco */ } }
};

ACCIONES['aj-pegar-revisar'] = () => {
  const ta = document.getElementById('aj-pegado'), m = document.getElementById('aj-pegado-msg');
  const t = ta ? ta.value.trim() : '';
  if (!t) { if (m) { m.hidden = false; m.textContent = 'Pega primero el texto del respaldo.'; } if (ta) ta.focus(); return; }
  textoRespaldo = t;
  confirmarImportar();
};

ACCIONES['aj-cancelar-importar'] = () => { textoRespaldo = null; App.cerrarHoja(); };

ACCIONES['aj-reemplazar'] = async () => {
  const texto = textoRespaldo;
  textoRespaldo = null;
  App.cerrarHoja();
  const r = typeof texto === 'string' ? await DB.importar(texto) : { ok: false, error: 'No se pudo leer el archivo.' };
  if (!r.ok) { avisarRespaldo(error(r.error || 'El archivo no es un respaldo válido.')); return; }
  try {
    App.estado.granja = (await DB.obtener('granja', 'granja')) ||
      await DB.guardar('granja', { id: 'granja', nombre: '', tipo: '', altitud: null, tema: 'auto', creado: new Date().toISOString() });
  } catch (e) { App.estado.granja = { id: 'granja', nombre: '', tipo: '', altitud: null, tema: 'auto' }; }
  App.fijarLote(null);
  App.toast('Respaldo importado');
  App.actualizarAlertas();
  App.ir('#/inicio');
};

registrarVista('ajustes', Ajustes, async () => ({ granja: await granjaGuardada() }));
