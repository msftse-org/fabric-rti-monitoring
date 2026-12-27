import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};
const headers = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

export function createPlannerServer(staticRoot) {
  const root = resolve(staticRoot);
  return createServer((request, response) => {
    for (const [name, value] of Object.entries(headers)) response.setHeader(name, value);
    function send(status, body, contentType = 'text/plain; charset=utf-8') {
      response.writeHead(status, {
        'Content-Type': contentType,
        'Content-Length': Buffer.byteLength(body),
      });
      response.end(request.method === 'HEAD' ? undefined : body);
    }
    async function serve() {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        response.setHeader('Allow', 'GET, HEAD');
        send(405, 'Method not allowed');
        return;
      }
      let pathname;
      try {
        pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      } catch {
        send(400, 'Invalid URL');
        return;
      }
      if (pathname === '/healthz') {
        response.setHeader('Cache-Control', 'no-store');
        await readFile(resolve(root, 'index.html'));
        send(200, '{"status":"ok"}', types['.json']);
        return;
      }
      const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
      if (relative.includes('\\') || relative.includes('\0')
          || relative.split('/').some(part => part.startsWith('.'))) {
        send(404, 'Not found');
        return;
      }
      const contentType = types[extname(relative)];
      const candidate = resolve(root, relative);
      if (!contentType || !candidate.startsWith(root + sep)) {
        send(404, 'Not found');
        return;
      }
      let body;
      try {
        const actualRoot = await realpath(root);
        const actual = await realpath(candidate);
        if (!actual.startsWith(actualRoot + sep)) {
          send(404, 'Not found');
          return;
        }
        body = await readFile(actual);
      } catch (error) {
        if (error.code === 'ENOENT' || error.code === 'ENOTDIR' || error.code === 'EISDIR') {
          send(404, 'Not found');
          return;
        }
        throw error;
      }
      response.setHeader('Cache-Control', relative.startsWith('assets/')
        ? 'public, max-age=31536000, immutable' : 'no-cache');
      send(200, body, contentType);
    }
    serve().catch(error => {
      console.error('Static request failed:', error.code ?? error.name);
      send(500, 'Unable to serve the planning tools');
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.env.PORT ?? 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535');
  }
  const server = createPlannerServer(resolve(dirname(fileURLToPath(import.meta.url)), 'public'));
  server.listen(port, '0.0.0.0', () => console.log(`Planning tools listening on port ${port}`));
  server.on('error', error => {
    console.error('Planning tools server failed:', error.code ?? error.name);
    process.exitCode = 1;
  });
}
