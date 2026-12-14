/* Appollo · Globales de src/ (scripts sin módulos) que usa la web. Tipos laxos a propósito. */
import type { Cifra, FilaTabla, HoyResultado, LineaTiempo, ModoFicha, PasoRegistro, Registro, SerieSemanal } from './tipos';

declare global {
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
  function ilustracionDe(...args: any[]): string;
  function validarRegistro(tipo: string, datos: any, lote: any, registros: any[], fecha: string): { ok: boolean; mensaje?: string; duplicado?: boolean };
  function sugerenciaRegistro(tipo: string, lote: any, registros: any[], hoy: string, altitud?: number | null): { valor: number; sugerido: number | null; ultimo?: boolean };
  function aKg(valor: any, unidad: string, kgSaco?: number): number;
  function deKg(kg: number, unidad: string, kgSaco?: number): number;
  function aGramos(valor: any, unidad: string): number;
  function deGramos(g: number, unidad: string): number;
  function vibrar(ms: number): void;
  function momentoDelDia(...args: any[]): string;
  function proximaFecha(...args: any[]): string | null;
  function tipoEscena(...args: any[]): string;
  function generarAlertas(...args: any[]): any[];
  function pasosRegistro(lote: any, tipo?: PasoRegistro['tipo']): PasoRegistro[];
  function valorAyer(registros: Registro[], loteId: string, tipo: PasoRegistro['tipo'], hoy: string): number | null;
  function modoFicha(lote: any): ModoFicha | null;
  function cifraProtagonista(lote: any, registros: Registro[], fecha: string, altitud?: number | null): Cifra;
  function serieSemanal(lote: any, registros: Registro[], hasta: string, altitud?: number | null): SerieSemanal;
  function tablaLote(lote: any, registros: Registro[], hasta: string, altitud?: number | null): FilaTabla[];
  function lineaTiempo(lote: any, tareas: any[], vacunas: any[], hoy: string): LineaTiempo;
  function hoyLocal(...args: any[]): string;
  function estadoTarea(...args: any[]): any;
  /* Se implementa en src/hoy.js (Task 5). */
  function tareasDeHoy(datos: any, ahora: Date): HoyResultado;
}

export {};
