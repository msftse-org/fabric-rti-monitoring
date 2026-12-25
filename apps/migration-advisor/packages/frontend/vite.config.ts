import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const frontend = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig(({ mode }) => ({
  root: mode === 'public' ? `${frontend}public-app` : frontend,
  publicDir: mode === 'public' ? false : `${frontend}public`,
  // Neither protected .env files nor inherited VITE_* process values belong in
  // the public artifact. Keep Fabric's environment handling unchanged.
  envDir: mode === 'public' ? false : frontend,
  envPrefix: mode === 'public' ? [] : 'VITE_',
  base: './',
  resolve: { dedupe: ['react', 'react-dom'] },
  server: { port: 5185, strictPort: true },
  preview: { port: 5185, strictPort: true },
  build: { outDir: mode === 'public' ? `${frontend}dist-public` : `${frontend}dist`, emptyOutDir: true },
  plugins: mode === 'public' ? [{
    name: 'public-font-license',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'licenses/ibm-plex-sans.txt', source: readFileSync(`${frontend}public/licenses/ibm-plex-sans.txt`, 'utf8') });
    },
  }] : [],
}));
