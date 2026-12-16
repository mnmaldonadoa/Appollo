/* Appollo · Mascota (Preact): Pipa y su elenco con el gesto que pide el estado de la app (ESTADO_MASCOTA, src/ui/personajes.js).
   El dibujo, los colores y el movimiento viven en personajes.js y styles.css; aquí solo se coloca. El personaje nunca va solo:
   junto a él siempre hay un texto (y, si es un estado, su color o ícono). Decorativa por omisión (aria-hidden). */
import { h } from 'preact';
import { Html } from './base.jsx';

export interface MascotaProps {
  estado?: string;          // clave de ESTADO_MASCOTA: normal, exito, meta, aviso, advertencia, critico, mortalidad, hallazgo, buscando, cargando, descanso…
  pj?: string;              // pipa (por omisión), cuco, teodoro, tecla, bruno
  tamano?: number;          // px del lado
  titulo?: string;          // si se da, la ilustración deja de ser decorativa
  clase?: string;
}

export function Mascota({ estado = 'normal', pj, tamano = 96, titulo, clase = '' }: MascotaProps) {
  const html = MascotaSvg({ estado, pj, tamano, decorativa: !titulo, titulo: titulo || '' });
  return <Html tag="span" html={html} />;
}

/* Estado de la mascota para una alerta (null: en esa alerta no va ningún personaje, p. ej. un retiro de medicamento). */
export function estadoParaAlerta(tipo: string, gravedad: string): string | null {
  return estadoDeAlerta(tipo, gravedad);
}
