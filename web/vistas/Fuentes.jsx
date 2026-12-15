/* Appollo · Fuentes y referencias (Preact). Lista, sin internet, de dónde sale cada dato técnico,
   agrupada por tema en lenguaje simple. Los enlaces se muestran como texto para copiarlos: abrirlos
   necesita internet. */
import { h } from 'preact';
import { Html, registrarVista } from '../ui/base.jsx';

function Fuente({ clave, f }) {
  const extra = [f.anio, f.version].filter(Boolean).join(' · ');
  return (
    <li class="fr-item" id={'fuente-' + clave}>
      <p class="fr-org">{f.org}</p>
      <p class="fr-titulo">{f.titulo}</p>
      {extra && <p class="fr-meta">{extra}</p>}
      {f.tema !== 'propio' && <p class="fr-meta">Consultada en {mesAnio(f.consultado)}</p>}
      {f.url && <p class="fr-url"><span class="fr-url-et">Enlace (con internet):</span> <span class="fr-url-txt">{f.url}</span></p>}
    </li>
  );
}

function Fuentes() {
  const claves = Object.keys(FUENTES);
  return (
    <section class="pantalla fuentes con-escena">
      <Html html={CabeceraEscena({ titulo: 'Fuentes y referencias', sub: 'De dónde sale cada dato de Appollo' })} />
      <div class="aj-seccion fr-intro">
        <p>Las curvas, vacunas, labores y días de retiro de Appollo salen de las guías de cada genética y de normas técnicas. Toca <b>Fuente</b> junto a un dato para ver de dónde sale.</p>
        <p class="aj-nota">{pieVersion()}.</p>
        <Html html={AvisoVeterinario()} />
      </div>
      {TEMAS_FUENTE.map(t => {
        const ks = claves.filter(k => FUENTES[k].tema === t.id);
        if (!ks.length) return null;
        return (
          <div class="aj-seccion fr-tema" key={t.id} data-tema={t.id}>
            <h2>{t.titulo}</h2>
            <p class="aj-nota">{t.sub}</p>
            <ul class="fr-lista">{ks.map(k => <Fuente key={k} clave={k} f={FUENTES[k]} />)}</ul>
          </div>
        );
      })}
    </section>
  );
}

registrarVista('fuentes', Fuentes);
