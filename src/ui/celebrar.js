/* Appollo · Celebraciones discretas (sin puntos ni premios), una sola vez cada una:
   primer huevo del lote, una semana completa sin muertes (anotando todos los días) y lote cerrado.
   Se muestran en una tarjeta pequeña arriba de la pantalla que se va sola; no tapa el «Deshacer».
   celebracionPara() es pura (la prueban los tests); Celebrar.revisar() lee la base y muestra. */
const K_CELEBRADAS = 'appollo.v2.celebradas';

function _diasEntre(a, b) { return Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5); }

/* Devuelve {id, texto} o null. `tipo`: lo que se acaba de guardar ('huevos', 'mortalidad', … o 'cierre'). */
function celebracionPara(tipo, lote, registros, hoy, hechas) {
  const ya = id => (hechas || []).includes(id);
  const regs = (registros || []).filter(r => r.loteId === lote.id);
  if (tipo === 'cierre') {
    const id = 'cierre-' + lote.id;
    return ya(id) ? null : { id, texto: `Cerraste el lote ${lote.nombre || ''}. Su historial queda guardado para comparar con el próximo.`.replace('  ', ' ') };
  }
  if (tipo === 'huevos') {
    const conHuevos = regs.filter(r => r.tipo === 'huevos' && Number(r.datos && r.datos.cantidad) > 0);
    const id = 'primer-huevo-' + lote.id;
    if (conHuevos.length === 1 && !ya(id)) return { id, texto: 'Primeros huevos del lote. Desde ahora Appollo sigue la postura frente a la curva.' };
  }
  if (!lote.fechaLlegada || _diasEntre(lote.fechaLlegada, hoy) < 7) return null;
  // Semana sin muertes: los 7 últimos días con algún registro y ninguna muerte anotada.
  const dias = [];
  for (let i = 0; i < 7; i++) { const d = new Date(hoy + 'T12:00'); d.setDate(d.getDate() - i); dias.push(d.toISOString().slice(0, 10)); }
  const anotados = new Set(regs.filter(r => r.tipo !== 'plan' && r.tipo !== 'venta').map(r => r.fecha));
  const muertes = regs.some(r => r.tipo === 'mortalidad' && dias.includes(r.fecha) && Number(r.datos && r.datos.cantidad) > 0);
  if (dias.every(d => anotados.has(d)) && !muertes) {
    const id = `sin-muertes-${lote.id}-${Math.floor(_diasEntre(lote.fechaLlegada, hoy) / 7)}`;
    if (!ya(id)) return { id, texto: 'Una semana entera sin muertes y anotando cada día. Buen manejo.' };
  }
  return null;
}

const Celebrar = {
  hechas() { try { return JSON.parse(localStorage.getItem(K_CELEBRADAS) || '[]'); } catch (e) { return []; } },
  marcar(id) { try { const h = Celebrar.hechas(); h.push(id); localStorage.setItem(K_CELEBRADAS, JSON.stringify(h.slice(-200))); } catch (e) { /* sin almacenamiento */ } },
  async revisar(tipo, lote) {
    try {
      const regs = await DB.listar('registros', { loteId: lote.id });
      const c = celebracionPara(tipo, lote, regs, hoyLocal(), Celebrar.hechas());
      if (c) { Celebrar.marcar(c.id); Celebrar.mostrar(c.texto); }
    } catch (e) { /* una celebración nunca debe romper nada */ }
  },
  mostrar(texto) {
    const viejo = document.querySelector('.celebra');
    if (viejo) viejo.remove();
    const el = document.createElement('div');
    el.className = 'celebra';
    el.setAttribute('role', 'status');
    // Pipa festeja con un brinco discreto (sin puntos ni premios); el texto dice lo mismo, así que el dibujo es decorativo.
    el.innerHTML = `<span class="celebra-marca">${MascotaSvg({ estado: 'meta', tamano: 56, decorativa: true })}</span><span class="celebra-texto">${esc(texto)}</span>`;
    document.body.appendChild(el);
    setTimeout(() => { el.classList.add('celebra-sale'); setTimeout(() => el.remove(), reducirMovimiento() ? 0 : 260); }, 4200);
  }
};
