/* =========================================================================
   APPOLLO · Fuentes y referencias (funciona sin internet)
   Lista única de las fuentes de cada dato técnico: curvas de las genéticas, vacunas, remedios y retiros,
   y labores del plan del ciclo. Cada fuente: organización, título, año, versión o código, fecha en que
   se consultó, enlace (se guarda como texto) y tema. tests/fuentes.test.js exige que todo dato tenga
   fuente y que cada fuente citada exista aquí. Las labores de catalogo.js citan sus fuentes por enlace:
   fuentesDeTexto() las traduce a claves de esta lista.
   ========================================================================= */

const TEMAS_FUENTE = [
  { id: 'genetica', titulo: 'Cuánto ponen y cuánto pesan', sub: 'Curvas de cada genética' },
  { id: 'vacunas', titulo: 'Vacunas', sub: 'Calendarios de vacunación' },
  { id: 'remedios', titulo: 'Remedios y días de retiro', sub: 'Enfermedades, productos y etiquetas' },
  { id: 'manejo', titulo: 'Manejo y bioseguridad', sub: 'Llegada, agua, cama, limpieza y bienestar' },
  { id: 'ecuador', titulo: 'Normas de Ecuador', sub: 'AGROCALIDAD' },
  { id: 'propio', titulo: 'Estimaciones de Appollo', sub: 'Promedios cuando no hay una guía de la raza' }
];

const FUENTES = {
  HLSTD: { org: 'Hy-Line International', titulo: 'Hy-Line Brown: estándares de rendimiento, ponedoras comerciales en jaula', anio: 2025, version: 'BRN STD ENG', consultado: '2026-11', tema: 'genetica',
    url: 'https://www.hyline.com/filesimages/Hy-Line-Products/Hy-Line-Product-PDFs/Brown/BRN%20STD%20ENG.pdf' },
  HLMAX: { org: 'Hy-Line International', titulo: 'Guía de manejo Hy-Line Brown Max, ponedoras comerciales', anio: 2023, version: 'BRN MAX COM ENG 101923', consultado: '2026-11', tema: 'manejo',
    url: 'https://hyline.com/filesimages/Hy-Line-Products/Hy-Line-Product-PDFs/Brown/Brown%20Max/HLB%20Max%20Guide%20ENG.pdf' },
  HL2018: { org: 'Hy-Line International', titulo: 'Hy-Line Brown Management Guide, Commercial Layers (copia de la Royal Agricultural Society of Victoria)', anio: 2018, version: '', consultado: '2026-11', tema: 'manejo',
    url: 'https://www.melbourneroyal.com.au/media/8310/hy-line-brown-management-guide-for-commercial-layers.pdf' },
  HLVACC: { org: 'Hy-Line International', titulo: 'Technical Update: Vaccination Recommendations', anio: 2019, version: 'TU VACC ENG, revisada el 15-10-2021', consultado: '2026-12', tema: 'vacunas',
    url: 'https://www.hyline.com/Upload/Resources/TU%20VACC%20ENG.pdf' },
  LOHCAGE: { org: 'Lohmann Breeders', titulo: 'Management Guide: sistemas de alojamiento (Brown-Classic y LSL-Classic)', anio: 2021, version: 'LTZ MG management systems EN', consultado: '2026-12', tema: 'genetica',
    url: 'https://lohmann-breeders.com/media/2021/03/LTZ_MG_management-systems_EN.pdf' },
  LOH: { org: 'Lohmann Breeders', titulo: 'Management Guide Alternative Housing Systems', anio: 2021, version: '06.21 V01-21', consultado: '2026-11', tema: 'manejo',
    url: 'https://lohmann-breeders.com/media/2022/06/LB_eMG_Alternative-Haltung_Printversion_EN_06.21_V01-21_high.pdf' },
  ISAPG: { org: 'Hendrix Genetics', titulo: 'ISA Brown, guía de producto, ponedora comercial en jaula', anio: null, version: 'IB-Cs-c-Pguide L7150 (año no visible en la copia)', consultado: '2026-12', tema: 'genetica',
    url: 'https://layinghens.hendrix-genetics.com/en/resources/' },
  ISA: { org: 'Hendrix Genetics', titulo: 'ISA Management Guide for Alternative Production Systems (copia publicada en cpif.org)', anio: 2014, version: '', consultado: '2026-11', tema: 'manejo',
    url: 'https://cpif.org/wp-content/uploads/2014/04/ISA-Alternative-Productions-Management-Guide-copy.pdf' },
  HISEX: { org: 'Hendrix Genetics', titulo: 'Hisex Brown, guía comercial de manejo', anio: null, version: 'año no visible en la copia', consultado: '2026-12', tema: 'genetica',
    url: 'https://layinghens.hendrix-genetics.com/en/technical-support/management/' },
  COBB500: { org: 'Cobb-Vantress', titulo: 'Cobb500 Broiler Performance & Nutrition Supplement', anio: 2022, version: 'L-054-01-22 EN', consultado: '2026-11', tema: 'genetica',
    url: 'https://cobbgenetics.com/assets/Cobb-Files/2022-Cobb500-Broiler-Performance-Nutrition-Supplement.pdf' },
  COBB: { org: 'Cobb-Vantress', titulo: 'Cobb Broiler Management Guide', anio: 2021, version: '', consultado: '2026-11', tema: 'manejo',
    url: 'https://cobbgenetics.com/assets/Cobb-Files/Broiler-Guide_English-2021-min.pdf' },
  ROSSPO: { org: 'Aviagen', titulo: 'Ross 308: objetivos de rendimiento del pollo de engorde', anio: 2022, version: 'RossxRoss308 BroilerPerformanceObjectives2022 ES', consultado: '2026-12', tema: 'genetica',
    url: 'https://aviagen-na.aviagen.com/assets/Tech_Center/BB_Foreign_Language_Docs/Spanish_TechDocs/RossxRoss308-BroilerPerformanceObjectives2022-ESEU.pdf' },
  ROSSHB: { org: 'Aviagen', titulo: 'Ross Broiler Management Handbook', anio: 2025, version: '', consultado: '2026-12', tema: 'vacunas',
    url: 'https://aviagen.com/assets/Tech_Center/Ross_Broiler/Aviagen-ROSS-Broiler-Handbook-EN.pdf' },
  ROSS: { org: 'Aviagen', titulo: 'Ross Broiler Pocket Guide', anio: 2020, version: '', consultado: '2026-11', tema: 'manejo',
    url: 'https://aa-intl.aviagen.com/assets/Tech_Center/Ross_Broiler/Ross-Broiler-Pocket-Guide-2020-EN.pdf' },
  MSDTRAS: { org: 'Manual de Veterinaria de Merck (MSD)', titulo: 'Vacunación de aves de traspatio (Y. Sato, Iowa State University)', anio: 2024, version: 'revisión de noviembre de 2024', consultado: '2026-12', tema: 'vacunas',
    url: 'https://www.merckvetmanual.com/es-us/animales-exóticos-y-de-laboratorio/aves-de-traspatio/vacunación-de-aves-de-traspatio' },
  WOAHBIO: { org: 'OMSA/WOAH', titulo: 'Código Sanitario para los Animales Terrestres, cap. 6.5 Bioseguridad en la producción avícola', anio: 2021, version: 'edición 2021', consultado: '2026-11', tema: 'manejo',
    url: 'https://www.woah.org/fileadmin/Home/eng/Health_standards/tahc/2021/en_chapitre_biosecu_poul_production.htm' },
  WOAHBR: { org: 'OMSA/WOAH', titulo: 'Código Sanitario para los Animales Terrestres, cap. 7.10 Bienestar de los pollos de engorde', anio: 2024, version: 'edición 2024', consultado: '2026-11', tema: 'manejo',
    url: 'https://www.woah.org/fileadmin/Home/eng/Health_standards/tahc/2024/en_chapitre_aw_broiler_chicken.htm' },
  AGRO17: { org: 'AGROCALIDAD (Ecuador)', titulo: 'Guía de Buenas Prácticas Avícolas, Resolución Técnica 0017', anio: 2013, version: 'Resolución 0017', consultado: '2026-11', tema: 'ecuador',
    url: 'https://faolex.fao.org/docs/pdf/ecu165859.pdf' },
  AGRO47: { org: 'AGROCALIDAD (Ecuador)', titulo: 'Guía general de Buenas Prácticas Avícolas, Resolución 047', anio: null, version: 'Resolución 047 (año no visible en la copia de FAOLEX)', consultado: '2026-11', tema: 'ecuador',
    url: 'https://faolex.fao.org/docs/pdf/ecu96517.pdf' },
  FAO07: { org: 'FAO', titulo: 'Preparándose para la Influenza Aviar Altamente Patógena, Serie Producción y Sanidad Animal n.º 3', anio: 2007, version: '', consultado: '2026-11', tema: 'manejo',
    url: 'https://fao.org/4/a0632s/a0632s.pdf' },
  MSDHEL: { org: 'Manual de Veterinaria de Merck (MSD)', titulo: 'Helminthiasis in Poultry', anio: 2025, version: 'revisión 2025', consultado: '2026-11', tema: 'remedios',
    url: 'https://www.merckvetmanual.com/poultry/helminthiasis/helminthiasis-in-poultry' },
  MSDCOC: { org: 'Manual de Veterinaria de Merck (MSD)', titulo: 'Coccidiosis in Poultry', anio: 2024, version: 'revisión 2024', consultado: '2026-11', tema: 'remedios',
    url: 'https://www.merckvetmanual.com/poultry/coccidiosis/coccidiosis-in-poultry' },
  MSDMIT: { org: 'Manual de Veterinaria de Merck (MSD)', titulo: 'Mites of Poultry', anio: 2026, version: 'revisión 2026', consultado: '2026-11', tema: 'remedios',
    url: 'https://www.merckvetmanual.com/poultry/ectoparasites/mites-of-poultry' },
  FLUB: { org: 'VMD (Reino Unido)', titulo: 'Resumen de las características del producto: flubendazol para aves', anio: null, version: 'SPC 1032750 (vigente al consultar)', consultado: '2026-11', tema: 'remedios',
    url: 'https://www.vmd.defra.gov.uk/productinformationDatabase/files/SPC_Documents/SPC_1032750.PDF' },
  TOLT: { org: 'Unión Europea', titulo: 'Base de datos de medicamentos veterinarios: toltrazuril en solución para agua de bebida, pollos', anio: null, version: 'registro 600000043604', consultado: '2026-11', tema: 'remedios',
    url: 'https://medicines.health.europa.eu/veterinary/en/600000043604' },
  FLUR: { org: 'Unión Europea', titulo: 'Base de datos de medicamentos veterinarios: fluralaner en solución para agua de bebida, pollos', anio: null, version: 'registro 600000000062', consultado: '2026-11', tema: 'remedios',
    url: 'https://medicines.health.europa.eu/veterinary/en/600000000062' },
  AMP: { org: 'EE. UU., Código de Regulaciones Federales', titulo: '21 CFR 520.100 Amprolio (texto del eCFR en Cornell LII)', anio: null, version: 'vigente al consultar', consultado: '2026-11', tema: 'remedios',
    url: 'https://www.law.cornell.edu/cfr/text/21/520.100' },
  MON: { org: 'Unión Europea', titulo: 'Reglamento (CE) n.º 1356/2004, monensina sódica como coccidiostático', anio: 2004, version: '', consultado: '2026-11', tema: 'remedios',
    url: 'https://www.legislation.gov.uk/eur/2004/1356/data.xht' },
  MSU: { org: 'Mississippi State University Extension', titulo: 'P3800 Control External Parasites of Poultry', anio: 2025, version: 'P3800', consultado: '2026-11', tema: 'remedios',
    url: 'https://extension.msstate.edu/publications/control-external-parasites-poultry' },
  UKY: { org: 'University of Kentucky Extension', titulo: 'ENT-28 Insect Control on Poultry', anio: 2007, version: 'ENT-28', consultado: '2026-11', tema: 'remedios',
    url: 'https://www.uky.edu/Ag/PAT/recs/livestk/pdf/ENT-28_Poultry.pdf' },
  UT: { org: 'University of Tennessee Extension', titulo: 'D 166 Rodent Control on Poultry Farms', anio: 2022, version: 'D 166', consultado: '2026-11', tema: 'manejo',
    url: 'https://utia.tennessee.edu/publications/wp-content/uploads/sites/269/2023/10/D166.pdf' },
  UMD: { org: 'University of Maryland Extension', titulo: 'FS 985 Rodent Control on Small Poultry Farms', anio: null, version: 'FS 985 (año no visible)', consultado: '2026-11', tema: 'manejo',
    url: 'https://extension.umd.edu/node/5341' },
  UF: { org: 'UF/IFAS Extension', titulo: 'PI284 Rodenticides', anio: 2019, version: 'PI284', consultado: '2026-11', tema: 'manejo',
    url: 'https://ask.ifas.ufl.edu/publication/PI284/pdf' },
  NMSU: { org: 'New Mexico State University', titulo: 'Guía E-218 Fresh Egg Safety', anio: 2023, version: 'E-218', consultado: '2026-11', tema: 'manejo',
    url: 'https://pubs.nmsu.edu/_e/E218/index.html' },
  TRAD: { org: 'Práctica tradicional', titulo: 'Remedios caseros de uso común en el campo. Ninguna guía técnica los respalda como tratamiento: cada uno dice qué tanta evidencia tiene.', anio: null, version: '', consultado: '2026-12', tema: 'propio', url: '' },
  APPOLLO: { org: 'Appollo', titulo: 'Estimación propia: promedios publicados para razas de patio, camperas y gallina criolla en sistemas semiintensivos. Úsala como referencia, no como meta.', anio: 2026, version: 'referencial', consultado: '2026-12', tema: 'propio', url: '' }
};

/* Fuentes de cada dato de data.js (las labores del catálogo citan las suyas en su campo fuente). */
const FUENTES_GENETICA = {
  'hyline-brown': ['HLSTD'], 'lohmann-brown': ['LOHCAGE'], 'isa-brown': ['ISAPG'], 'hisex-brown': ['HISEX'], 'lohmann-lsl': ['LOHCAGE'],
  cobb500: ['COBB500'], ross308: ['ROSSPO'], campero: ['APPOLLO'], 'rhode-island': ['APPOLLO'], 'plymouth-rock': ['APPOLLO'], criolla: ['APPOLLO']
};
const FUENTES_VACUNAS = {
  postura: ['HLVACC', 'AGRO17'], criolla: ['MSDTRAS', 'AGRO17'], carne: ['ROSSHB', 'COBB', 'AGRO17'], campero: ['ROSSHB', 'MSDTRAS', 'AGRO17']
};
const FUENTES_ENFERMEDAD = {
  coccidiosis: ['MSDCOC', 'AMP', 'TOLT'], respiratoria: ['COBB', 'AGRO17'], coriza: ['HLVACC'], parasitos: ['MSDHEL', 'FLUB'],
  ectoparasitos: ['MSDMIT', 'MSU', 'FLUR'], colibacilosis: ['COBB', 'AGRO17'], calor: ['HLMAX', 'ROSS'], viruela: ['HLVACC'],
  ascitis: ['COBB', 'ROSS'], newcastle: ['AGRO17', 'FAO07', 'WOAHBIO']
};

const FUENTES_CASEROS = ['TRAD'];

/* La cita de cada genética sale de esta lista (una sola versión del dato en toda la app). */
if (typeof GENETICAS !== 'undefined') for (const g of GENETICAS) if (FUENTES_GENETICA[g.id]) g.fuente = FUENTES_GENETICA[g.id].map(citaCorta).join(' · ');

/* Fuentes del calendario de vacunas que Appollo usa para una genética y un modo (igual que vacunasPara). */
function fuentesVacunasPara(g, modo) {
  if (!g || typeof vacunasPara !== 'function') return [];
  const lista = vacunasPara(g, modo);
  const k = Object.keys(VACUNAS).find(x => VACUNAS[x] === lista);
  return (k && FUENTES_VACUNAS[k]) || [];
}

/* Claves de las fuentes citadas en un texto (por su enlace). */
function fuentesDeTexto(texto) {
  const t = String(texto || '');
  return Object.keys(FUENTES).filter(k => FUENTES[k].url && t.includes(FUENTES[k].url));
}

/* Una línea corta para la hoja «¿De dónde sale?»: «Hy-Line International · Hy-Line Brown… (2025, BRN STD ENG)». */
function citaCorta(k) {
  const f = FUENTES[k];
  if (!f) return '';
  const extra = [f.anio, f.version].filter(Boolean).join(', ');
  return `${f.org} · ${f.titulo}${extra ? ` (${extra})` : ''}`;
}

/* Botón «Fuente: Hy-Line International, 2025» (ícono de libro) que abre la hoja con las fuentes de `claves`.
   El nombre se lee sin tocar; al tocar se ve la cita completa. `tema`: lo que se cita («la curva de Hy-Line Brown»). */
function BotonFuente(claves, tema) {
  const ks = (claves || []).filter(k => FUENTES[k]);
  if (!ks.length) return '';
  const f = FUENTES[ks[0]], mas = ks.length - 1;
  const corto = `${f.org}${f.anio ? ', ' + f.anio : ''}${mas ? ` y ${mas} más` : ''}`;
  return `<button type="button" class="fuente-btn" data-accion="ver-fuente" data-claves="${esc(ks.join(','))}" data-tema="${esc(tema || '')}" aria-label="Fuente: ${esc(corto)}${tema ? '. De dónde sale ' + esc(tema) : ''}">${icono('libro')}<span class="fuente-btn-texto">Fuente: ${esc(corto)}</span></button>`;
}

function HojaFuentes(claves, tema) {
  const ks = (claves || []).filter(k => FUENTES[k]);
  return `<div class="fuente-hoja">
  ${tema ? `<p class="fuente-tema">${esc(tema.charAt(0).toUpperCase() + tema.slice(1))} sale de:</p>` : ''}
  <ul class="fuente-lista">${ks.map(k => `<li>${esc(citaCorta(k))}${FUENTES[k].tema === 'propio' ? '' : `<span class="fuente-consulta">Consultada en ${esc(mesAnio(FUENTES[k].consultado))}</span>`}</li>`).join('')}</ul>
  <p class="fuente-aviso">${esc(AVISO_VETERINARIO)}</p>
  ${Boton({ texto: 'Ver todas las fuentes', icono: 'libro', variante: 'secundario', accion: 'ir', datos: { ruta: '#/fuentes' }, clase: 'btn-ancho' })}
</div>`;
}

const _MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function mesAnio(aaaamm) {
  const m = /^(\d{4})-(\d{2})/.exec(String(aaaamm || ''));
  return m ? `${_MESES[Number(m[2]) - 1]} de ${m[1]}` : '';
}

if (typeof window !== 'undefined') {
  (window.ACCIONES || (window.ACCIONES = {}))['ver-fuente'] = el => {
    const ks = String(el.dataset.claves || '').split(',').filter(Boolean);
    App.abrirHoja({ titulo: '¿De dónde sale?', contenido: HojaFuentes(ks, el.dataset.tema) });
  };
}
