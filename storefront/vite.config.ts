import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

/* GitHub Pages serves this repo as a *project* page, so the site lives under
   /Rivaayat/ rather than at a domain root. `base` only applies to the build —
   dev stays at http://localhost:5180/ so local browsing is unchanged.

   A site on its own domain sits at the domain root: build it with BASE_PATH=/.
   Built with /Rivaayat/ there, every bundle request falls through to
   index.html and the page is blank. Nothing else references the base: the router basename derives
   from BASE_URL and every public path goes through asset() in src/lib/image.ts. */
export default defineConfig(({ command, mode, isPreview }) => {
  const BASE = loadEnv(mode, process.cwd(), '').BASE_PATH || '/Rivaayat/';
  return {
    /* `isPreview` matters: preview serves the built output, so it needs the same
       base as the build. Without it the server mounts at / and answers requests
       for /Rivaayat/assets/*.js with the SPA fallback HTML, so the bundle never
       evaluates and the page renders blank — which looks exactly like a broken
       build rather than a mis-served one. */
    base: command === 'build' || isPreview ? BASE : '/',
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': path.resolve(__dirname, './src') } },
    server: { port: 5180, open: false },
    build: { outDir: 'dist', assetsDir: 'assets' },
  };
});
