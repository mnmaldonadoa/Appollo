/* Appollo · Globales de src/ (scripts sin módulos) que usa la web. Tipos laxos a propósito. */
import type { HoyResultado, PasoRegistro, Registro } from './tipos';

declare global {
  const DB: any;
  const Plan: any;
  const App: any;
  const VISTAS: Record<string, any>;
  const ACCIONES: Record<string, (...args: any[]) => any>;
  const Ilustracion: any;
  const Paisaje: any;
  const Registrar: any;
  function momentoDelDia(...args: any[]): string;
  function proximaFecha(...args: any[]): string | null;
  function tipoEscena(...args: any[]): string;
  function generarAlertas(...args: any[]): any[];
  function pasosRegistro(lote: any, tipo?: PasoRegistro['tipo']): PasoRegistro[];
  function valorAyer(registros: Registro[], loteId: string, tipo: PasoRegistro['tipo'], hoy: string): number | null;
  function hoyLocal(...args: any[]): string;
  function estadoTarea(...args: any[]): any;
  /* Se implementa en src/hoy.js (Task 5). */
  function tareasDeHoy(datos: any, ahora: Date): HoyResultado;
}

export {};
