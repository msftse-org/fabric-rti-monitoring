import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { createPlannerServer } from '../server.mjs';

let directory, server, base;
before(async () => {
  directory = await mkdtemp(join(tmpdir(), 'planning-tools-'));
  await mkdir(join(directory, 'public', 'assets'), { recursive: true });
  await mkdir(join(directory, 'public', 'licenses'));
  await writeFile(join(directory, 'public', 'licenses', 'font.txt'), 'Bundled font license');
  await writeFile(join(directory, 'public', 'index.html'), '<h1>Planning tools</h1>');
  await writeFile(join(directory, 'public', 'assets', 'app-123.js'), 'console.log("planner");');
  await writeFile(join(directory, 'public', 'assets', 'preview.webp'), 'sample');
  await writeFile(join(directory, 'private.json'), '{"secret":"test fixture"}');
  await symlink(join(directory, 'private.json'), join(directory, 'public', 'linked.json'));
  server = createPlannerServer(join(directory, 'public'));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise(resolve => server.close(resolve));
  await rm(directory, { recursive: true, force: true });
});

test('serves the anonymous app and health without enabling external telemetry', async () => {
  const response = await fetch(base);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Planning tools/);
  assert.equal(response.headers.get('cache-control'), 'no-cache');
  assert.match(response.headers.get('content-security-policy'), /connect-src 'self'/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  const health = await fetch(base + '/healthz');
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok' });
});

test('supports HEAD and immutable caching for bundled assets', async () => {
  const response = await fetch(base + '/assets/app-123.js', { method: 'HEAD' });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /javascript/);
  assert.match(response.headers.get('cache-control'), /immutable/);
  assert.ok(Number(response.headers.get('content-length')) > 0);
  assert.equal(await response.text(), '');
});

test('serves bundled product screenshots with the correct MIME type', async () => {
  const response = await fetch(base + '/assets/preview.webp');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/webp');
  assert.match(response.headers.get('cache-control'), /immutable/);
});

test('serves the bundled font license as plain text', async () => {
  const response = await fetch(base + '/licenses/font.txt');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(await response.text(), 'Bundled font license');
});

test('does not expose private files, source maps, directories or symlink targets', async () => {
  for (const path of ['/.env', '/../private.json', '/%2e%2e%2fprivate.json', '/linked.json',
    '/assets/app.js.map', '/assets/', '/package.json', '/missing.js']) {
    assert.equal((await fetch(base + path)).status, 404, path);
  }
});

test('rejects malformed URLs and unsupported methods', async () => {
  assert.equal((await fetch(base + '/%ZZ')).status, 400);
  const response = await fetch(base, { method: 'POST', body: 'customer input' });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET, HEAD');
});
