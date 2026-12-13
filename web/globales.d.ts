/* Appollo · Globales de src/ (scripts sin módulos) que usa la web. Tipos laxos a propósito. */
import type { HoyResultado } from './tipos';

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
  function hoyLocal(...args: any[]): string;
  function estadoTarea(...args: any[]): any;
  /* Se implementa en src/hoy.js (Task 5). */
  function tareasDeHoy(datos: any, ahora: Date): HoyResultado;
}

export {};
