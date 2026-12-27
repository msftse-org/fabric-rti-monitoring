import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const frontend = fileURLToPath(new URL('.', import.meta.url));
const fontLicenses = ['licenses/ibm-plex-sans.txt', 'licenses/public-sans.txt'];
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
    // Keep the same short allowlist for development and production without
    // exposing the protected advisor's public directory.
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const license = fontLicenses.find(path => req.url === '/' + path);
        if (!license) return next();
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end(readFileSync(`${frontend}public/${license}`));
      });
    },
    generateBundle() {
      for (const fileName of fontLicenses) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(`${frontend}public/${fileName}`, 'utf8') });
      }
    },
  }] : [],
}));
