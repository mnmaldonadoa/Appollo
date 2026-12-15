/* Appollo · Compila la interfaz nueva en Preact (web/) a un solo archivo src/gen/appollo-ui.js.
   build.py lo incluye dentro de index.html, así que la app sigue siendo un solo archivo y funciona
   sin internet. Mientras dura la migración por etapas, las pantallas viejas (JS puro) y las nuevas
   (Preact) conviven: cada pantalla nueva se monta con AppolloUI.montar(). */
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  plugins: [preact({ devToolsInProd: false, prefreshEnabled: false })],
  build: {
    // WebView de Android viejos: sintaxis de 2017 (sin ?. ni ??).
    target: 'es2017',
    outDir: 'src/gen',
    emptyOutDir: true,
    copyPublicDir: false,
    minify: true,
    lib: {
      entry: 'web/main.tsx',
      name: 'AppolloUI',
      formats: ['iife'],
      fileName: () => 'appollo-ui.js'
    }
  }
});
