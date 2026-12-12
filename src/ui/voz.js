/* =========================================================================
   APPOLLO · Voz: lee en voz alta avisos y tareas para quien lee poco. Usa la voz del teléfono (speechSynthesis),
   que funciona sin internet cuando el teléfono trae una voz en español. Sin API, los botones no se muestran.
   Voz.disponible() -> bool · Voz.decir(texto) -> bool (false si no hay voz) · BotonVoz(texto) -> HTML ('' sin API)
   ========================================================================= */
var ACCIONES = window.ACCIONES || (window.ACCIONES = {});

const Voz = (function () {
  'use strict';
  const api = () => (typeof window !== 'undefined' && window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function' ? window.speechSynthesis : null);
  const disponible = () => !!api();
  /* La mejor voz en español: primero la de Ecuador o Latinoamérica, luego cualquier «es». */
  function vozEs() {
    const s = api(); if (!s) return null;
    const vs = (s.getVoices && s.getVoices()) || [];
    const de = re => vs.find(v => re.test(String(v.lang || '').replace('_', '-')));
    return de(/^es-EC/i) || de(/^es-(419|MX|CO|PE|US|AR|CL)/i) || de(/^es/i) || null;
  }
  /* Quita lo que suena mal leído: el nombre del lote tras « · », signos y comillas. */
  const limpiar = t => String(t || '').replace(/[«»"()]/g, '').replace(/\s·\s/g, '. ').replace(/\s+/g, ' ').trim();
  function decir(texto) {
    const s = api(); if (!s) return false;
    const u = new window.SpeechSynthesisUtterance(limpiar(texto));
    const v = vozEs();
    u.lang = v ? v.lang : 'es-EC';
    if (v) u.voice = v;
    u.rate = 0.9; // un poco más despacio que lo normal
    try { s.cancel(); s.speak(u); } catch (e) { return false; }
    return true;
  }
  return { disponible, decir, limpiar };
})();

/* Botón de parlante de 56 px con el texto a leer en data-texto. */
function BotonVoz(texto, etiqueta) {
  if (!Voz.disponible()) return '';
  return `<button type="button" class="btn btn-secundario btn-voz" data-accion="hablar" data-texto="${esc(texto)}" aria-label="${esc(etiqueta || 'Escuchar')}">${icono('voz')}</button>`;
}

ACCIONES.hablar = el => { if (!Voz.decir(el.dataset.texto)) App.toast('Tu teléfono no tiene voz para leer en voz alta'); };
