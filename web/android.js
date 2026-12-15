/* Appollo · Puente a Android con los plugins oficiales de Capacitor (ver puenteAndroid.js). */
import { Preferences } from '@capacitor/preferences';
import { LocalNotifications } from '@capacitor/local-notifications';
import { esNativo } from './nativo.js';
import { crearPuente } from './puenteAndroid.js';

const guardado = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ }
  }
};

export const android = crearPuente({ esNativo, Preferences, LocalNotifications, guardado });
