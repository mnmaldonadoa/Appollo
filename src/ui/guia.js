/* =========================================================================
   APPOLLO · Guía del primer uso: 4 globos que señalan lo importante del Inicio, una sola vez.
   Usa driver.js (vendor/, MIT) con el estilo de Appollo (styles.css, «Guía del primer uso»).
   Guia.iniciar() la muestra si no se vio; Guia.vista() -> bool; Guia.reiniciar() la vuelve a mostrar (Ajustes).
   ========================================================================= */
var ACCIONES = window.ACCIONES || (window.ACCIONES = {});

const Guia = (function () {
  'use strict';
  const K = 'appollo.v2.guiaVista';
  const vista = () => { try { return localStorage.getItem(K) === '1'; } catch (e) { return true; } };
  const marcar = () => { try { localStorage.setItem(K, '1'); } catch (e) { /* sin almacenamiento */ } };
  const PASOS = [
    ['#view [data-t=registro]', 'Anota lo de cada día', 'Toca Muertes, Huevos o Alimento y pon el número. Tres toques y listo.'],
    ['#view [data-t=sanitario]', 'Para hoy', 'Aquí ves lo que toca hacer hoy, lo más urgente primero. Toca el parlante para escucharlo.'],
    ['#nav .nav-registrar', 'Registrar', 'Este botón está en todas las pantallas: vacunas, sanidad, peso y más.'],
    ['#nav [data-nav=alertas]', 'Alertas', 'Si algo necesita tu atención, aquí aparece un número.']
  ];
  let activo = null;

  function iniciar() {
    if (vista() || activo || typeof window.driver === 'undefined' || !window.driver.js) return false;
    const pasos = PASOS.filter(([sel]) => document.querySelector(sel))
      .map(([element, title, description]) => ({ element, popover: { title, description } }));
    if (pasos.length < 2) return false;
    activo = window.driver.js.driver({
      steps: pasos, animate: !reducirMovimiento(), smoothScroll: !reducirMovimiento(), allowClose: true,
      overlayOpacity: 0.55, overlayColor: '#1B1F2A', stagePadding: 6, stageRadius: 24, popoverClass: 'guia', showProgress: true,
      progressText: '{{current}} de {{total}}', nextBtnText: 'Siguiente', prevBtnText: 'Atrás', doneBtnText: 'Listo',
      showButtons: ['next', 'previous', 'close'],
      onPopoverRender: p => { if (p.closeButton) { p.closeButton.setAttribute('aria-label', 'Saltar la guía'); p.closeButton.textContent = 'Saltar'; } },
      onDestroyed: () => { marcar(); activo = null; }
    });
    activo.drive();
    return true;
  }
  const reiniciar = () => { try { localStorage.removeItem(K); } catch (e) { /* sin almacenamiento */ } };
  return { iniciar, vista, reiniciar };
})();
