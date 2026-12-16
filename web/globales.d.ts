/* Appollo · Globales de src/ (scripts sin módulos) que usa la web. Tipos laxos a propósito. */
import type { Cifra, FilaTabla, HoyResultado, LineaTiempo, ModoFicha, PasoRegistro, Registro, SerieSemanal } from './tipos';

declare global {
  /* Puente a Android (web/puenteAndroid.js): sin Capacitor no hace nada. */
  interface PuenteAndroid {
    sincronizar(resumen: any, avisos: any[]): Promise<void>;
    activarAvisos(): Promise<'si' | 'no'>;
    apagarAvisos(): Promise<void>;
    nativo(): boolean;
    estadoAvisos(): Promise<{ nativo: boolean; avisos: 'si' | 'no' | null; exacto: boolean; sinPermiso?: boolean }>;
    pedirHoraExacta(): Promise<boolean>;
    escuchar(ir: (ruta: string) => void): void;
  }
  const AppolloUI: { android: PuenteAndroid; [k: string]: any };
  const DB: any;
  const Plan: any;
  const App: any;
  const VISTAS: Record<string, any>;
  const ACCIONES: Record<string, (...args: any[]) => any>;
  const Paisaje: any;
  const Registrar: any;
  const RegistroDia: any;
  const Vacunas: any;
  const LoteDatos: any;
  const Celebrar: any;
  const GENETICAS: any[];
  function Ilustracion(...args: any[]): string;
  function MascotaSvg(opciones?: { estado?: string; pj?: string; expr?: string; anim?: string; tamano?: number; decorativa?: boolean; titulo?: string }): string;
  function estadoDeAlerta(tipo: string, gravedad: string): string | null;
  function ilustracionDe(...args: any[]): string;
  function tieneIlustracion(...args: any[]): boolean;
  function escenaDeTareaHoy(...args: any[]): string | null;
  function validarRegistro(tipo: string, datos: any, lote: any, registros: any[], fecha: string): { ok: boolean; mensaje?: string; duplicado?: boolean };
  function sugerenciaRegistro(tipo: string, lote: any, registros: any[], hoy: string, altitud?: number | null): { valor: number; sugerido: number | null; ultimo?: boolean };
  function aKg(valor: any, unidad: string, kgSaco?: number): number;
  function deKg(kg: number, unidad: string, kgSaco?: number): number;
  function aGramos(valor: any, unidad: string): number;
  function deGramos(g: number, unidad: string): number;
  function vibrar(ms: number): void;
  function cabeceraPantalla(opciones: { titulo: string; sub?: string; volver?: string | null }): string;
  function momentoDelDia(...args: any[]): string;
  function proximaFecha(...args: any[]): string | null;
  function alertaRespaldo(datos: any, hoy: string): any[];
  function generarAlertas(...args: any[]): any[];
  function pasosRegistro(lote: any, tipo?: PasoRegistro['tipo']): PasoRegistro[];
  function valorAyer(registros: Registro[], loteId: string, tipo: PasoRegistro['tipo'], hoy: string): number | null;
  function modoFicha(lote: any): ModoFicha | null;
  function cifraProtagonista(lote: any, registros: Registro[], fecha: string, altitud?: number | null): Cifra;
  function semanasCiclo(lote: any): number | null;
  function serieSemanal(lote: any, registros: Registro[], hasta: string, altitud?: number | null): SerieSemanal;
  function tablaLote(lote: any, registros: Registro[], hasta: string, altitud?: number | null): FilaTabla[];
  function lineaTiempo(lote: any, tareas: any[], vacunas: any[], hoy: string): LineaTiempo;
  function hoyLocal(...args: any[]): string;
  function fechaValida(f: any): boolean;
  function formatoNumero(n: any, decimales?: number): string;
  function formatoPeso(g: any): string;
  function esc(s: any): string;
  function resumenLote(lote: any, registros: any[], vacunas: any[], fecha: string): { g: any; ok: boolean; edad: number | null; vivas: number | null; estado: 'verde' | 'ambar' | 'rojo' | null };
  function textoEdad(d: number | null): string;
  function chipEstado(e: string | null): string;
  function Grafico(opciones?: { serieReal?: (number | null)[]; serieEstandar?: (number | null)[]; etiquetas?: string[]; leyendaReal?: string; leyendaEstandar?: string }): string;
  function BotonFuente(claves: string[], tema?: string): string;
  function modoDe(g: any): string;
  const FUENTES_GENETICA: Record<string, string[]>;
  const UNIDADES_ALIMENTO: any[];
  const PlanCiclo: any;
  const PlanEstado: any;
  function estadoTarea(...args: any[]): any;
  /* Se implementa en src/hoy.js (Task 5). */
  function tareasDeHoy(datos: any, ahora: Date): HoyResultado;
}

export {};
