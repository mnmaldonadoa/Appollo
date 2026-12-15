/* Appollo · Registro de fallas dentro del teléfono (no envía nada a internet).
   Guarda las últimas 30 fallas de JavaScript (fecha, versión, pantalla y mensaje) en localStorage.
   En Ajustes → «Informe de fallas» se pueden copiar para mandarlas a quien mantiene la app, o borrar. */
const Fallas = (function () {
  'use strict';
  const K = 'appollo.v2.fallas', MAX = 30;
  function lista() { try { const l = JSON.parse(localStorage.getItem(K) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function anotar(mensaje, donde) {
    try {
      const l = lista();
      const msg = String(mensaje || 'Error').slice(0, 300);
      const ultima = l[l.length - 1];
      if (ultima && ultima.msg === msg && ultima.donde === donde) { ultima.veces = (ultima.veces || 1) + 1; ultima.fecha = new Date().toISOString(); }
      else l.push({ fecha: new Date().toISOString(), v: typeof APP_VERSION === 'string' ? APP_VERSION : '?', ruta: String(location.hash || '').slice(0, 60), msg, donde: String(donde || '').slice(0, 120) });
      localStorage.setItem(K, JSON.stringify(l.slice(-MAX)));
    } catch (e) { /* sin almacenamiento: no se anota */ }
  }
  function borrar() { try { localStorage.removeItem(K); } catch (e) { /* sin almacenamiento */ } }
  function informe() {
    const l = lista();
    return [`Informe de fallas de Appollo ${typeof APP_VERSION === 'string' ? APP_VERSION : ''}`.trim(),
      `Teléfono: ${navigator.userAgent}`, `Fallas: ${l.length}`, '',
      ...l.map(f => `${f.fecha.slice(0, 16).replace('T', ' ')} · v${f.v} · ${f.ruta || '#/'}${f.veces ? ` · ${f.veces} veces` : ''}\n  ${f.msg}${f.donde ? `\n  en ${f.donde}` : ''}`)].join('\n');
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('error', e => anotar(e.message || (e.error && e.error.message), e.filename ? `${(e.filename.split('/').pop() || 'index')}:${e.lineno}:${e.colno}` : ''));
    window.addEventListener('unhandledrejection', e => { const r = e.reason; anotar(r && (r.message || String(r)), 'promesa'); });
  }
  return { lista, anotar, borrar, informe };
})();
