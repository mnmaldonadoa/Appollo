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
