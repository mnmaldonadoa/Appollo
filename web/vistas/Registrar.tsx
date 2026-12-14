/* Appollo · «Registrar» (Preact): una pregunta por pantalla con teclado numérico grande.
   Ruta #/registrar[/:loteId[/:tipo]]. Sin tipo, recorre los pasos del lote (pasosRegistro); con tipo, solo ese.
   Guardar usa RegistroDia.guardarVarios (todo o nada; suma o reemplazo; inventario) y devuelve un solo Deshacer.
   Cerrar o el botón atrás salen sin guardar y sin preguntar. Vacuna, sanidad y venta siguen en la hoja vieja («Otros registros»). */
import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icono, Html, registrarVista } from '../ui/base.jsx';
import { avisar, cerrarAvisito } from '../ui/Avisito';
import type { PasoRegistro } from '../tipos';

type Tipo = PasoRegistro['tipo'];
const TIPOS: Tipo[] = ['huevos', 'mortalidad', 'alimento', 'peso'];
const MAX_ENTEROS = 6; // «1.234.567» ya no es una cuenta de granja
const MAX_DECIMALES = 2;
const K_UA = 'appollo.v2.unidadAlimento', K_UP = 'appollo.v2.unidadPeso', K_LOTE = 'appollo.v2.loteActivo';

/* Nombre corto de cada paso en «Siguiente: …» y en «Guardado: …». */
const NOMBRE: Record<Tipo, string> = { huevos: 'huevos', mortalidad: 'muertes', alimento: 'alimento', peso: 'peso' };
const ETIQUETA_UNIDAD: Record<string, string> = { kg: 'kg', lb: 'libras', saco: 'sacos', g: 'gramos' };
const ETIQUETA_PESO: Record<string, string> = { g: 'gramos', kg: 'kilos', lb: 'libras' };
const UNIDAD_ABREV: Record<string, string> = { kg: 'kg', lb: 'lb', saco: 'sacos', g: 'g' };
const SUMABLES: Tipo[] = ['alimento', 'huevos', 'mortalidad']; // sumar pesos no tiene sentido

interface Valor { txt: string; rotos: string; causa: string; muestra: number[]; modo: 'sumar' | 'reemplazar'; datos: any; listo: boolean }
const vacio = (): Valor => ({ txt: '', rotos: '', causa: '', muestra: [], modo: 'sumar', datos: null, listo: false });

const lsGet = (k: string) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } };
const kgSaco = () => { const k = Number(App.estado.granja && App.estado.granja.kgPorSaco); return k > 0 ? k : 40; };
const unidadAli = () => { const u = lsGet(K_UA); return u === 'lb' || u === 'saco' ? u : 'kg'; }; // el quintal ya no es chip: cae a kg
/* Quien recordaba «quintales» (u otra unidad que ya no existe) ve una sola vez una línea que lo explica. */
const unidadAntigua = () => { const u = lsGet(K_UA); return u && u !== 'kg' && u !== 'lb' && u !== 'saco' ? u : null; };
const NOMBRE_ANTIGUA: Record<string, string> = { qq: 'quintales' };
const unidadPeso = () => { const u = lsGet(K_UP); return u === 'kg' || u === 'lb' ? u : 'g'; };

const redondear = (x: number, d: number) => { const f = Math.pow(10, d); return Math.round(x * f) / f; };
/* 1087 -> «1.087»; 7.5 -> «7,5» (siempre con punto para miles: formatoNumero de es-EC no agrupa los de 4 cifras). */
function numero(x: number, dec = 2): string {
  const s = String(redondear(x, dec)), p = s.split('.');
  return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (p[1] ? ',' + p[1] : '');
}
/* Lo que se tecleó («1087», «7,5», «7,») con separador de miles; vacío es 0. */
function mostrar(txt: string): string {
  if (!txt) return '—'; // sin cifra: nunca se muestra un 0 que no es el valor
  return mostrarN(txt);
}
/* Igual, pero vacío es 0 (los rotos sin tocar valen 0 de verdad). */
function mostrarN(txt: string): string {
  if (!txt) return '0';
  const p = txt.split(',');
  return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (p.length > 1 ? ',' + p[1] : '');
}
const aNumero = (txt: string) => (txt === '' ? NaN : Number(txt.replace(',', '.')));
const deNumero = (x: number, dec = 2) => String(redondear(x, dec)).replace('.', ',');

function unir(lista: string[]): string {
  return lista.length < 2 ? lista.join('') : lista.slice(0, -1).join(', ') + ' y ' + lista[lista.length - 1];
}

/* Sale de Registrar sin guardar: a la pantalla anterior de la app o, si se abrió directo, a Hoy. `luego` corre ya en esa pantalla. */
/* El control de Hoy que abrió Registrar (FAB o «Anotar»): al salir, el foco vuelve ahí. Va en data-foco. */
let abridor: string | null = null;
document.addEventListener('click', (e) => {
  const t = e.target as Element | null;
  if (t && t.closest && t.closest('.reg-asistente')) return; // los toques dentro de Registrar no cambian quién lo abrió
  const el = t && t.closest ? t.closest('[data-foco]') : null;
  abridor = el ? el.getAttribute('data-foco') : null;
}, true);
function devolverFocoAlAbridor() {
  const ids = (abridor ? [abridor] : []).concat(['fab']);
  const poner = () => {
    const a = document.activeElement;
    const vista = document.querySelector('#view')!;
    if (a && a !== document.body && a !== vista && vista.contains(a)) return;
    for (const id of ids) {
      const el = document.querySelector<HTMLElement>('#view [data-foco="' + id.replace(/["\\]/g, '\\$&') + '"]');
      if (el && !(el as HTMLButtonElement).disabled) { try { el.focus({ preventScroll: true }); } catch (e) { continue; } if (document.activeElement === el) return; }
    }
    const h1 = document.querySelector<HTMLElement>('#view h1');
    if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
  };
  poner();
  window.setTimeout(poner, 120);
  window.setTimeout(poner, 400);
}

let saliendo = false; // un segundo toque mientras se sale no debe hacer un segundo history.back()
/* `luego` corre ya en la pantalla nueva. Si no hay pantalla anterior de la app (se abrió directo o se volvió a la primera
   entrada), se reemplaza por Hoy en vez de history.back(), que no haría nada o sacaría de la app. Si aun así la pantalla no
   cambia, `alFallar` la deja usable y `luego` corre igual (el Avisito con Deshacer no se pierde). */
function salir(luego?: () => void, alFallar?: () => void) {
  if (saliendo) return;
  saliendo = true;
  let navego = false;
  const alNavegar = () => { navego = true; saliendo = false; window.setTimeout(() => { devolverFocoAlAbridor(); if (luego) luego(); }, 0); };
  window.addEventListener('hashchange', alNavegar, { once: true });
  const esRegistrar = () => /^#\/registrar/.test(location.hash);
  window.setTimeout(() => {
    if (navego) return;
    saliendo = false;
    if (!esRegistrar()) { window.removeEventListener('hashchange', alNavegar); return; }
    App.reemplazar('#/hoy'); // la primera salida no cambió la pantalla: por la vía que no depende del historial
    window.setTimeout(() => {
      if (navego) return;
      window.removeEventListener('hashchange', alNavegar);
      if (alFallar) alFallar();
      if (luego) luego();
    }, 400);
  }, 800);
  if (App.puedeVolver()) history.back(); else App.reemplazar('#/hoy');
}

function Barra({ texto, resto, saltar, ocupado, onCerrar, onSaltar }: { texto: string; resto?: string; saltar: boolean; ocupado?: boolean; onCerrar: () => void; onSaltar: () => void }) {
  return (
    <header class="reg-barra">
      <button type="button" class="reg-cerrar" aria-label="Cerrar" disabled={ocupado} onClick={onCerrar}><Icono nombre="cerrar" /></button>
      <p class="reg-paso"><span class="reg-paso-lote">{texto}</span>{resto ? <span class="reg-paso-n">{resto}</span> : null}</p>
      {saltar ? <button type="button" class="reg-saltar" disabled={ocupado} onClick={onSaltar}>Saltar</button> : null}
    </header>
  );
}

function SinLotes() {
  return (
    <section class="reg-asistente reg-vacio">
      <Barra texto="Registrar" saltar={false} onCerrar={() => salir()} onSaltar={() => {}} />
      <div class="reg-vacio-cuerpo">
        <div class="vacia-ilustracion" aria-hidden="true"><Html html={Ilustracion(ilustracionDe('estado', 'sin-lotes'), { tamano: 'grande' })} /></div>
        <h1 class="reg-q">Primero agrega un lote</h1>
        <p class="pantalla-texto">Para anotar necesitas al menos un lote de aves activo.</p>
        <button type="button" class="btn btn-primario btn-ancho reg-principal" onClick={() => App.ir('#/nuevo-lote')}><Icono nombre="mas" /><span class="btn-texto">Agregar lote</span></button>
      </div>
    </section>
  );
}

function ElegirLote({ lotes, elegido, onElegir, onSiguiente }: { lotes: any[]; elegido: string; onElegir: (id: string) => void; onSiguiente: () => void }) {
  return (
    <section class="reg-asistente">
      <Barra texto="Elegir lote" saltar={false} onCerrar={() => salir()} onSaltar={() => {}} />
      <main class="reg-cuerpo">
        <h1 class="reg-q" tabIndex={-1}>¿En qué lote anotas?</h1>
        <div class="reg-opciones reg-lotes">
          {lotes.map(l => {
            const g = typeof GENETICAS !== 'undefined' ? GENETICAS.find((x: any) => x.id === l.genetica) : null;
            return (
              <button type="button" class="reg-opcion" data-lote={l.id} aria-pressed={l.id === elegido} onClick={() => onElegir(l.id)}>
                <b>{l.nombre || 'Lote'}</b><span>{(g && g.nombre) || l.genetica || ''}</span>
              </button>
            );
          })}
        </div>
        <button type="button" class="btn btn-primario btn-ancho reg-principal reg-abajo" onClick={onSiguiente}><span class="btn-texto">Siguiente</span><Icono nombre="sig" /></button>
      </main>
    </section>
  );
}

function Asistente({ lotes, registros, params }: { lotes: any[]; registros: any[]; params: any }) {
  const hoy = hoyLocal();
  const tipoRuta: Tipo | undefined = TIPOS.includes(params && params.tipo) ? params.tipo : undefined;
  const loteRuta = params && params.loteId ? lotes.find(l => l.id === params.loteId) : null;
  const [loteId, setLoteId] = useState<string | null>(() => (loteRuta ? loteRuta.id : lotes.length === 1 ? lotes[0].id : null));
  const recordado = lsGet(K_LOTE) || (App.estado && App.estado.loteActivoId);
  const [elegido, setElegido] = useState<string>(() => (lotes.some(l => l.id === recordado) ? recordado : lotes.length ? lotes[lotes.length - 1].id : ''));
  const [idx, setIdx] = useState(0);
  const [vals, setVals] = useState<Record<string, Valor>>({});
  const [campo, setCampo] = useState<'principal' | 'rotos'>('principal');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [uAli, setUAli] = useState(unidadAli);
  const [uPeso, setUPeso] = useState(unidadPeso);
  const [antigua, setAntigua] = useState<string | null>(() => (tipoRuta === undefined || tipoRuta === 'alimento' ? unidadAntigua() : null));
  const ocupado = useRef(false);
  const titulo = useRef<HTMLElement | null>(null);
  useEffect(() => { if (unidadAntigua()) lsSet(K_UA, 'kg'); }, []); // la nota sale esa vez y se olvida

  const lote = lotes.find(l => l.id === loteId) || null;
  const pasos: PasoRegistro[] = lote ? pasosRegistro(lote, tipoRuta) : [];
  const paso: PasoRegistro | undefined = pasos[Math.min(idx, pasos.length - 1)];
  useEffect(() => { if (titulo.current) try { titulo.current.focus({ preventScroll: true }); } catch (e) { /* sin foco */ } }, [idx, loteId]);

  if (!lote || !paso) {
    if (!lotes.length) return <SinLotes />;
    return <ElegirLote lotes={lotes} elegido={elegido} onElegir={setElegido} onSiguiente={() => { setLoteId(elegido); setIdx(0); setVals({}); }} />;
  }

  const tipo = paso.tipo;
  const ultimo = idx >= pasos.length - 1;
  const v: Valor = vals[tipo] || vacio();
  const existente = RegistroDia.existente(registros, lote.id, tipo, hoy);
  const puedeSumar = !!existente && SUMABLES.includes(tipo);
  const modo: 'sumar' | 'reemplazar' = puedeSumar ? v.modo : 'reemplazar';
  const enRotos = tipo === 'huevos' && campo === 'rotos';
  const unidad = tipo === 'alimento' ? uAli : tipo === 'peso' ? uPeso : '';
  const decimal = tipo === 'alimento' || (tipo === 'peso' && uPeso !== 'g');
  const texto = enRotos ? v.rotos : v.txt;

  const poner = (cambio: Partial<Valor>) => setVals(p => Object.assign({}, p, { [tipo]: Object.assign({}, p[tipo] || vacio(), cambio) }));
  const ponerTexto = (t: string) => { setError(''); poner(enRotos ? { rotos: t } : { txt: t }); };

  /* ---- Teclado ---- */
  const digito = (d: string) => {
    const p = texto.split(',');
    if (p.length > 1) { if (p[1].length >= MAX_DECIMALES) return; ponerTexto(texto + d); return; }
    if (p[0].length >= MAX_ENTEROS) return;
    ponerTexto(p[0] === '0' ? d : texto + d);
  };
  const coma = () => { if (decimal && !enRotos && !texto.includes(',')) ponerTexto((texto || '0') + ','); };
  const borrar = () => {
    if (texto) { ponerTexto(texto.slice(0, -1)); return; }
    if (tipo === 'peso' && v.muestra.length) { setError(''); poner({ muestra: v.muestra.slice(0, -1) }); } // sin cifra, «Borrar» quita la última ave pesada
  };

  /* ---- Lo de ayer y lo esperado, en la unidad elegida ---- */
  const enUnidad = (x: number | null): number | null => {
    if (x === null || x === undefined || !Number.isFinite(x)) return null;
    if (tipo === 'alimento') return uAli === 'kg' ? redondear(x, 1) : redondear(deKg(x, uAli, kgSaco()), uAli === 'lb' ? 0 : 1);
    if (tipo === 'peso') return uPeso === 'g' ? Math.round(x) : redondear(deGramos(x, uPeso), 2);
    return x;
  };
  const ayerBase = valorAyer(registros, lote.id, tipo, hoy);
  const ayer = enUnidad(ayerBase);
  let sugerido: number | null = null;
  try {
    const s = sugerenciaRegistro(tipo, lote, registros, hoy, App.estado.granja && App.estado.granja.altitud);
    sugerido = enUnidad(s && s.sugerido !== null && s.sugerido !== undefined ? Number(s.sugerido) : null);
  } catch (e) { sugerido = null; }
  if (sugerido !== null && !(sugerido > 0)) sugerido = null;
  const sufijo = tipo === 'alimento' || tipo === 'peso' ? ' ' + (UNIDAD_ABREV[unidad] || unidad) : '';
  const ref = [ayer !== null ? 'Ayer ' + numero(ayer) + sufijo : '', sugerido !== null ? 'lo esperado ' + numero(sugerido) + sufijo : ''].filter(Boolean).join(' · ');
  const usarAyer = () => { if (ayer !== null && !enRotos) ponerTexto(deNumero(Math.min(ayer, 999999))); };

  /* ---- Unidades: convierte lo que ya estaba escrito ---- */
  const cambiarUnidad = (nueva: string) => {
    const x = aNumero(v.txt);
    let txt = v.txt;
    if (Number.isFinite(x) && x > 0) {
      if (tipo === 'alimento') txt = deNumero(deKg(aKg(x, uAli, kgSaco()), nueva, kgSaco()));
      else txt = deNumero(deGramos(aGramos(x, uPeso), nueva), nueva === 'g' ? 0 : 2);
    }
    if (tipo === 'alimento') { lsSet(K_UA, nueva); setUAli(nueva); setAntigua(null); } else { lsSet(K_UP, nueva); setUPeso(nueva); }
    setError(''); poner({ txt });
  };
  const unidadesPaso: Array<[string, string]> = paso.unidades.map(u => {
    const id = u === 'sacos' ? 'saco' : u;
    return [id, tipo === 'peso' ? ETIQUETA_PESO[id] : ETIQUETA_UNIDAD[id]];
  });

  /* ---- Peso: varias aves ---- */
  const otraAve = () => {
    const g = aGramos(aNumero(v.txt), uPeso);
    if (!(Number.isFinite(g) && g > 0)) { setError('Escribe el peso del ave con números'); return; }
    setError(''); poner({ muestra: v.muestra.concat([g]), txt: '' });
  };
  const promedioMuestra = v.muestra.length ? v.muestra.reduce((a, b) => a + b, 0) / v.muestra.length : null;

  /* ---- Datos del paso, validación y guardado ---- */
  function leerDatos(t: Tipo, w: Valor): any {
    const n = aNumero(w.txt);
    if (t === 'huevos') return { cantidad: n, rotos: w.rotos === '' ? 0 : aNumero(w.rotos) };
    if (t === 'mortalidad') { const d: any = { cantidad: n }; if (w.causa && n > 0) d.causa = w.causa; return d; }
    if (t === 'alimento') return uAli === 'kg' ? { kg: n } : { kg: aKg(n, uAli, kgSaco()), entrada: { valor: n, unidad: uAli } };
    const lista = w.muestra.slice();
    if (w.txt !== '') lista.push(aGramos(n, uPeso));
    const prom = lista.length ? lista.reduce((a, b) => a + b, 0) / lista.length : NaN;
    const d: any = { gramos: Number.isFinite(prom) ? Math.round(prom) : NaN };
    if (w.muestra.length) d.muestra = lista.length;
    return d;
  }
  /* -> {datos} o {mensaje}: el mismo validarRegistro de siempre, contra el resultado final (suma o reemplazo). */
  function validar(t: Tipo, w: Valor): { datos?: any; mensaje?: string } {
    const datos = leerDatos(t, w);
    const ex = RegistroDia.existente(registros, lote.id, t, hoy);
    const sum = !!ex && SUMABLES.includes(t) && w.modo === 'sumar';
    const sin = ex ? registros.filter(r => r.id !== ex.id) : registros;
    const r = validarRegistro(t, sum ? RegistroDia.sumar(t, ex.datos, datos) : datos, lote, sin, hoy);
    return r.ok ? { datos } : { mensaje: r.mensaje };
  }

  async function guardarTodo(lista: Array<{ tipo: Tipo; datos: any; modo: string; existente: any }>) {
    if (ocupado.current || saliendo) return; // un doble toque no guarda dos veces ni sale dos veces; ni se guarda ya saliendo
    const soltarPantalla = () => { ocupado.current = false; setGuardando(false); };
    if (!lista.length) { ocupado.current = true; setGuardando(true); salir(undefined, soltarPantalla); return; }
    ocupado.current = true; setGuardando(true); setError('');
    let deshacer: () => Promise<void>;
    try {
      App.ocultarToast(); cerrarAvisito(); // el Deshacer del guardado anterior ya no vale: borraría datos sumados después
      deshacer = await RegistroDia.guardarVarios(lista.map(i => ({ lote, tipo: i.tipo, datos: i.datos, modo: i.modo, existente: i.existente })));
    } catch (e) {
      ocupado.current = false; setGuardando(false);
      setError('No se pudo guardar. Intenta de nuevo.');
      return;
    }
    App.fijarLote(lote.id);
    if (typeof vibrar === 'function') vibrar(30);
    const nombres = lista.map(i => NOMBRE[i.tipo]);
    salir(() => {
      avisar('Guardado: ' + unir(nombres), async () => { await deshacer(); await App.refrescar(); });
      if (typeof Celebrar !== 'undefined') lista.forEach(i => Celebrar.revisar(i.tipo, lote));
      App.actualizarAlertas();
    }, soltarPantalla);
  }

  /* Junta lo ya validado de los pasos anteriores con el de este (si hay dato) y guarda. */
  function terminar(actual: { datos: any; modo: string } | null) {
    const lista: Array<{ tipo: Tipo; datos: any; modo: string; existente: any }> = [];
    for (const p of pasos) {
      const w = vals[p.tipo];
      const ex = RegistroDia.existente(registros, lote.id, p.tipo, hoy);
      const datos = p.tipo === tipo ? (actual && actual.datos) : (w && w.listo ? w.datos : null);
      if (!datos) continue;
      const m = p.tipo === tipo ? actual!.modo : w.modo;
      lista.push({ tipo: p.tipo, datos, existente: ex, modo: ex ? (SUMABLES.includes(p.tipo) && m === 'sumar' ? 'sumar' : 'reemplazar') : 'nuevo' });
    }
    guardarTodo(lista);
  }

  const sinCifra = v.txt === '' && !(tipo === 'peso' && v.muestra.length);
  const saltar = () => {
    if (guardando || ocupado.current) return;
    poner({ datos: null, listo: false });
    setError(''); setCampo('principal');
    if (ultimo) { terminar(null); return; }
    setIdx(idx + 1);
  };
  const principal = () => {
    if (guardando || ocupado.current) return;
    if (sinCifra) { // sin cifra, «Siguiente» y «Guardar» actúan como «Saltar»: no se anota nada en este paso
      if (tipo === 'huevos' && v.rotos !== '') { setError('Escribe primero cuántos huevos recogiste'); setCampo('principal'); return; }
      saltar(); return;
    }
    const r = validar(tipo, Object.assign({}, v, { modo }));
    if (r.mensaje) { setError(r.mensaje); return; }
    if (ultimo) { terminar({ datos: r.datos, modo }); return; }
    poner({ datos: r.datos, listo: true, modo });
    setError(''); setCampo('principal'); setIdx(idx + 1);
  };
  /* «Guardar» en un paso intermedio: guarda lo reunido hasta aquí (este paso incluido, si tiene cifra) y sale. */
  const guardarYa = () => {
    if (guardando || ocupado.current) return;
    if (sinCifra) { terminar(null); return; }
    const r = validar(tipo, Object.assign({}, v, { modo }));
    if (r.mensaje) { setError(r.mensaje); return; }
    terminar({ datos: r.datos, modo });
  };
  const hayAlgo = !sinCifra || pasos.some(p => p.tipo !== tipo && vals[p.tipo] && vals[p.tipo].listo);

  const siguiente = pasos[idx + 1];
  const textoPrincipal = ultimo ? 'Guardar' : 'Siguiente: ' + NOMBRE[siguiente.tipo];
  const enU = (x: number) => { const y = enUnidad(Number(x)); return y === null ? '' : numero(y); };
  const previo = existente ? (tipo === 'alimento' ? enU(existente.datos.kg) + ' ' + (UNIDAD_ABREV[uAli] || uAli) : tipo === 'peso' ? enU(existente.datos.gramos) + ' ' + (UNIDAD_ABREV[uPeso] || uPeso)
    : numero(Number(existente.datos.cantidad)) + (tipo === 'huevos' ? ' huevos' : ' aves')) : '';
  const pregunta = enRotos ? '¿Cuántos estaban rotos o sucios?' : paso.pregunta;
  const cantidad = aNumero(v.txt);
  const unaTecla = (d: string) => <button type="button" class="reg-tecla" data-tecla={d} onClick={() => digito(d)}>{d}</button>;

  return (
    <section class="reg-asistente">
      <Barra texto={lote.nombre} resto={'\u00a0· paso ' + (idx + 1) + ' de ' + pasos.length} saltar={true} ocupado={guardando} onCerrar={() => salir()} onSaltar={saltar} />
      <div class="reg-progreso" role="progressbar" aria-label={'Paso ' + (idx + 1) + ' de ' + pasos.length} aria-valuenow={idx + 1} aria-valuemin={1} aria-valuemax={pasos.length}>
        <div style={{ width: Math.round(((idx + 1) / pasos.length) * 100) + '%' }} />
      </div>
      <main class="reg-cuerpo">
        <h1 class="reg-q" tabIndex={-1} ref={titulo as any}>{pregunta}</h1>
        {existente ? (
          <div class="reg-hoy">
            <p class="reg-hoy-texto">Hoy ya anotaste <b>{previo}</b>{puedeSumar ? '' : '. Se reemplaza.'}</p>
            {puedeSumar ? (
              <div class="reg-chips" role="group" aria-label="Qué hacer con lo de hoy">
                {(['sumar', 'reemplazar'] as const).map(m => (
                  <button type="button" class="segmento-btn reg-chip" data-modo={m} aria-pressed={modo === m} onClick={() => poner({ modo: m })}>{m === 'sumar' ? 'Sumar' : 'Reemplazar'}</button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        <div class="reg-cifra-fila">
          <p class={'reg-cifra' + (texto ? '' : ' reg-cifra-vacia')} aria-live="polite" aria-atomic="true">{texto ? mostrar(texto) : <span aria-hidden="true">—</span>}{texto ? null : <span class="solo-lector">sin cifra</span>}</p>
          {tipo === 'alimento' || tipo === 'peso' ? <span class="reg-unidad-txt">{UNIDAD_ABREV[unidad] || unidad}</span> : null}
        </div>
        <p class="reg-ref">{ref}</p>
        {antigua && tipo === 'alimento' ? <p class="reg-nota-unidad">Antes usabas {NOMBRE_ANTIGUA[antigua] || antigua}; ahora en kg</p> : null}
        {tipo === 'peso' && v.muestra.length && promedioMuestra !== null ? (
          <p class="reg-muestra" aria-live="polite">{numero(v.muestra.length, 0)} {v.muestra.length === 1 ? 'ave' : 'aves'} · promedio <b>{numero(enUnidad(promedioMuestra) as number)} {UNIDAD_ABREV[uPeso]}</b></p>
        ) : null}
        {unidadesPaso.length || tipo === 'huevos' || tipo === 'peso' || decimal ? (
          <div class="reg-opciones-fila">
            {unidadesPaso.length ? (
              <div class="reg-chips" role="group" aria-label={tipo === 'peso' ? '¿En qué pesas?' : '¿En qué lo mides?'}>
                {unidadesPaso.map(([id, nombre]) => (
                  <button type="button" class="segmento-btn reg-chip" data-unidad={id} aria-pressed={id === unidad} onClick={() => cambiarUnidad(id)}>{nombre}</button>
                ))}
              </div>
            ) : null}
            {tipo === 'huevos' ? (
              <button type="button" class="segmento-btn reg-chip reg-rotos" onClick={() => { setError(''); setCampo(enRotos ? 'principal' : 'rotos'); }}>
                {enRotos ? 'Huevos: ' + mostrar(v.txt) : 'Rotos: ' + mostrarN(v.rotos)}
              </button>
            ) : null}
            {tipo === 'peso' ? <button type="button" class="segmento-btn reg-chip reg-otra" onClick={otraAve}>Otra ave</button> : null}
            {decimal && !enRotos ? <button type="button" class="segmento-btn reg-chip reg-coma" data-tecla="coma" aria-label="Coma decimal" onClick={coma}>,</button> : null}
          </div>
        ) : null}
        {tipo === 'mortalidad' && Number.isFinite(cantidad) && cantidad > 0 ? (
          <div class="reg-causas" role="group" aria-label="Causa (opcional)">
            {Registrar.CAUSAS.map((c: string) => (
              <button type="button" class="segmento-btn reg-chip" data-causa={c} aria-pressed={v.causa === c} onClick={() => poner({ causa: v.causa === c ? '' : c })}>{c}</button>
            ))}
          </div>
        ) : null}
        <p class="reg-error" role="alert" hidden={!error}>{error}</p>
        <div class="reg-teclado reg-abajo">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(unaTecla)}
          <button type="button" class="reg-tecla" data-tecla="borrar" aria-label="Borrar" onClick={borrar}><Icono nombre="borrar" /></button>
          {unaTecla('0')}
          <button type="button" class="reg-tecla reg-tecla-texto" data-tecla="ayer" disabled={ayer === null || enRotos} onClick={usarAyer}>Ayer</button>
        </div>
        <div class={'reg-acciones-fila' + (!ultimo && hayAlgo ? ' reg-dos' : '')}>
          {!ultimo && hayAlgo ? <button type="button" class="btn btn-secundario reg-guardar-ya" disabled={guardando} onClick={guardarYa}><span class="btn-texto">Guardar</span></button> : null}
          <button type="button" class="btn btn-primario btn-ancho reg-principal" disabled={guardando} onClick={principal}>
            <span class="btn-texto">{textoPrincipal}</span>{ultimo ? null : <Icono nombre="sig" />}
          </button>
        </div>
        {idx === 0 && !tipoRuta ? <button type="button" class="reg-otros" onClick={() => Registrar.abrir(undefined, { soloOtros: true })}>Otros registros: vacuna, sanidad o venta</button> : null}
      </main>
    </section>
  );
}

function Registrando({ lotes, registros, params }: { lotes: any[]; registros: any[]; params: any }) {
  // La clave reinicia el asistente si se entra a otra ruta de Registrar sin salir de la pantalla.
  return <Asistente key={(params && params.loteId) + '/' + (params && params.tipo)} lotes={lotes} registros={registros} params={params} />;
}

registrarVista('registrar', Registrando, async () => {
  let lotes: any[] = [], registros: any[] = [];
  try { lotes = await DB.listar('lotes', { estado: 'activo' }); } catch (e) { lotes = []; }
  try { registros = await DB.listar('registros'); } catch (e) { registros = []; }
  return { lotes, registros };
});
