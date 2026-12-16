/* Appollo · Tipos de los datos que usa la interfaz nueva (los almacenes de IndexedDB no cambian). */

export type Momento = 'manana' | 'mediodia' | 'tarde';

export interface Lote {
  id: string;
  nombre: string;
  estado?: string;
  genetica?: string;
  avesInicio?: number;
  fechaLlegada?: string;
}

export interface Registro {
  id?: string | number;
  loteId: string;
  fecha: string;
  tipo?: string;
  datos?: Record<string, any>;
  creado?: string;
  editado?: string;
}

export interface PasoRegistro {
  tipo: 'huevos' | 'mortalidad' | 'alimento' | 'peso';
  pregunta: string;
  unidades: string[];
}

export interface PlanTarea {
  id: string;
  loteId: string;
  titulo?: string;
  fecha?: string;
  hecha?: boolean;
  momento?: Momento;
  [campo: string]: any;
}

export interface Alerta {
  id?: string;
  loteId?: string;
  gravedad?: 'rojo' | 'ambar' | 'info';
  titulo?: string;
  detalle?: string;
  [campo: string]: any;
}

export interface TareaHoy {
  id: string;
  tipo: 'alerta' | 'rutina' | 'plan' | 'registro';
  loteId: string;
  titulo: string;
  detalle: string;
  hecha: boolean;
  gravedad: 'rojo' | 'ambar' | 'info' | null;
  accion: { etiqueta: string; ruta: string } | null;
  tareaId?: string;
  quimico?: boolean;
  vacunaId?: string;
  avisoPlan?: boolean;
  suave?: boolean;
  guia?: string;        // clave de la guía «Ver qué hacer» (src/recomendaciones.js)
  alertaTipo?: string;
  medida?: number;      // lo que mide la alerta al decidir (p. ej. muertes de hoy): si crece, la decisión deja de valer
  registro?: 'huevos' | 'muertes' | 'alimento' | 'peso';
}

export interface MomentoHoy {
  id: Momento;
  titulo: string;
  desde: string;
  hasta: string;
  tareas: TareaHoy[];
}

export interface HoyResultado {
  protagonista: TareaHoy | null;
  momentos: MomentoHoy[];
  todoHecho: boolean;
}

export type ModoFicha = 'postura' | 'carne' | 'traspatio';

export interface Cifra {
  modo: ModoFicha | null;
  etiqueta: string;
  etiquetaCerrado: string;
  valor: number | null;
  unidad: '%' | 'g' | 'huevos';
  esperado: number | null;
  diferencia: number | null;
}

export interface SerieSemanal {
  real: (number | null)[];
  estandar: (number | null)[];
  etiquetas: string[];
}

export interface FilaTabla {
  id: 'mortalidad' | 'alimento' | 'peso' | 'conversion';
  indicador: string;
  tuLote: number | null;
  estandar: number | null;
  unidad: '%' | 'g' | '';
}

export interface ItemLinea {
  tipo: 'tarea' | 'vacuna' | 'fase';
  id: string;
  titulo: string;
  fecha: string | null;
  semana: number | null;
  estado: 'atrasada' | 'hoy' | 'proxima' | 'hecha' | 'omitida' | 'quitada';
  dato: any;
}

export interface LineaTiempo {
  hechas: ItemLinea[];
  filas: ItemLinea[];
  rutina: ItemLinea[];
  quitadas: ItemLinea[];
}
