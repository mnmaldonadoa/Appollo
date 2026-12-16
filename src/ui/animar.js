/* Appollo · Animaciones pequeñas. Con prefers-reduced-motion todo ocurre al instante. */

/* Appollo no tiene un interruptor propio de animaciones: todo se mueve. La única excepción es el ajuste «reducir movimiento»
   del propio sistema operativo (una necesidad de accesibilidad que el teléfono ya declara, no una opción de la app). */
function reducirMovimiento() {
  try { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; }
  catch (e) { return false; }
}

/* Cuenta desde la cifra que muestra el elemento hasta `hasta`. Devuelve una promesa. */
function contar(el, hasta, ms) {
  const fin = Number(hasta);
  if (!el || !Number.isFinite(fin)) return Promise.resolve();
  const dec = Number.isInteger(fin) ? 0 : Math.min(2, (String(fin).split('.')[1] || '').length);
  const pinta = v => { el.textContent = formatoNumero(v, dec); };
  if (el._contar) cancelAnimationFrame(el._contar);
  const desde = Number(String(el.textContent || '').replace(/[^\d,-]/g, '').replace(',', '.')) || 0;
  if (reducirMovimiento() || desde === fin || typeof requestAnimationFrame !== 'function') { pinta(fin); return Promise.resolve(); }
  const dur = ms || 700;
  return new Promise(res => {
    let t0 = null;
    const paso = t => {
      if (t0 === null) t0 = t;
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      pinta(desde + (fin - desde) * e);
      if (p < 1) el._contar = requestAnimationFrame(paso);
      else { el._contar = 0; pinta(fin); res(); }
    };
    el._contar = requestAnimationFrame(paso);
  });
}

/* Dibuja una palomita verde dentro de `el` (círculo que aparece y trazo que se dibuja). */
function palomita(el) {
  if (!el) return Promise.resolve();
  el.innerHTML = '<svg class="palomita" viewBox="0 0 52 52" aria-hidden="true" focusable="false">' +
    '<circle class="palomita-circulo" cx="26" cy="26" r="23"/>' +
    '<path class="palomita-trazo" d="M15 27.5l7.2 7.2L37.5 19" pathLength="1"/></svg>';
  if (reducirMovimiento() || typeof Element.prototype.animate !== 'function') return Promise.resolve();
  const c = el.querySelector('.palomita-circulo'), p = el.querySelector('.palomita-trazo');
  const a1 = c.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)', opacity: 1 }],
    { duration: 320, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
  const a2 = p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
    { duration: 300, delay: 180, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'backwards' });
  return Promise.all([a1.finished, a2.finished]).then(() => {}, () => {});
}

/* Vibración corta si el teléfono la permite. */
/* Vibración corta al guardar; se apaga en Ajustes (localStorage appollo.v2.vibrar = 'no'). */
const K_VIBRAR = 'appollo.v2.vibrar';
function vibracionActiva() { try { return localStorage.getItem(K_VIBRAR) !== 'no'; } catch (e) { return true; } }
function vibrar(ms) {
  if (!vibracionActiva()) return;
  try { if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(ms || 30); }
  catch (e) { /* sin vibración */ }
}

/* Pausa lo que no se ve: las ilustraciones con movimiento (.rc-vivo) y los paisajes que salen de la pantalla se detienen
   (clase .rc-pausa) y vuelven a moverse al entrar. Así nunca corren a la vez más animaciones de las que se ven. */
function vigilarIlustraciones() {
  if (typeof IntersectionObserver !== 'function' || typeof document === 'undefined' || !document.body) return;
  const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('rc-pausa', !e.isIntersecting)), { rootMargin: '40px' });
  const vistos = typeof WeakSet === 'function' ? new WeakSet() : null;
  const barrer = () => document.querySelectorAll('.rc-vivo, .paisaje').forEach(el => {
    if (vistos && vistos.has(el)) return;
    if (vistos) vistos.add(el);
    io.observe(el);
  });
  if (typeof MutationObserver === 'function') {
    let pendiente = 0;
    new MutationObserver(() => { if (!pendiente) pendiente = requestAnimationFrame(() => { pendiente = 0; barrer(); }); })
      .observe(document.body, { childList: true, subtree: true });
  }
  barrer();
}
vigilarIlustraciones();
