/* Appollo · Guardar y compartir archivos (PDF y respaldo) en la app instalada y en el navegador.
   En el APK (Capacitor) se escribe el archivo en la caché de la app y se abre el menú Compartir de Android
   (WhatsApp, correo, Drive…). En el navegador se comparte si se puede; si no, se descarga. */
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { aBase64 } from './pdf.js';

export function esNativo() {
  try { return !!(window.Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform()); } catch (e) { return false; }
}

/* contenido: string (texto) o Uint8Array (binario). Devuelve 'compartido' | 'descargado' | 'cancelado'.
   Lanza un error si no se pudo ni guardar ni compartir. */
export async function guardarArchivo({ nombre, contenido, tipo, titulo }) {
  const binario = contenido instanceof Uint8Array;
  if (esNativo()) {
    const r = await Filesystem.writeFile({
      path: nombre, directory: Directory.Cache, recursive: true,
      data: binario ? aBase64(contenido) : contenido, ...(binario ? {} : { encoding: Encoding.UTF8 })
    });
    try { await Share.share({ title: titulo || nombre, files: [r.uri], dialogTitle: titulo || 'Compartir' }); }
    catch (e) { if (/cancel/i.test(String(e && (e.message || e)))) return 'cancelado'; throw e; }
    return 'compartido';
  }
  const blob = new Blob([contenido], { type: tipo });
  try {
    const f = new File([blob], nombre, { type: tipo });
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [f] }) && window.matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ files: [f], title: titulo || nombre });
      return 'compartido';
    }
  } catch (e) { if (e && e.name === 'AbortError') return 'cancelado'; /* si falla, se descarga */ }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nombre; a.style.display = 'none';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'descargado';
}
