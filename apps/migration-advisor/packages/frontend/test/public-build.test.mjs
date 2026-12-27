import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import { parsePublicFlowRoute, routeHash } from '../src/flow.ts';
import { calculateAutomatic } from '../src/automaticTarget.ts';
import { defaultScenario } from '../src/model.ts';
import { exportDocument, restoreDocument } from '../src/persistence.ts';
import { initialPlan } from '../src/catalog.ts';
import { defaultOtel, generateOtel } from '../src/otel.ts';

test('public routes open the overview, preserve section links and exclude migration routes', () => {
  assert.equal(parsePublicFlowRoute('').view, 'overview');
  for (const hash of ['#overview', '#tour', '#architecture', '#get-started']) {
    assert.equal(routeHash(parsePublicFlowRoute(hash)), hash);
  }
  for (const hash of ['#map', '#unknown/results', '#cost/invalid', '#otel/results/extra']) {
    assert.equal(routeHash(parsePublicFlowRoute(hash)), '#cost/input', hash);
  }
  for (const view of ['cost', 'otel']) {
    for (const step of ['input', 'results']) {
      assert.deepEqual(parsePublicFlowRoute(`#${view}/${step}`), { view, step });
    }
    assert.deepEqual(parsePublicFlowRoute(`#${view}`), { view, step: 'input' });
  }
  assert.deepEqual(parsePublicFlowRoute('#sources'), { view: 'sources', step: 'input' });
});

test('public planner uses the same strict persistence, cost formula and OTel generation', () => {
  const scenario = { ...defaultScenario(), logsGB: '42', fabricRetentionDays: '60' };
  const otel = { ...defaultOtel(), queryUri: 'https://example.kusto.fabric.microsoft.com', database: 'Telemetry',
    logsExporters: 'datadog', metricsExporters: 'datadog', tracesExporters: 'datadog' };
  const restored = restoreDocument(JSON.stringify(exportDocument('Datadog', initialPlan(), scenario, otel)));
  assert.deepEqual(calculateAutomatic(restored.scenario), calculateAutomatic(scenario));
  assert.deepEqual(generateOtel(restored.otel), generateOtel(otel));
  assert.throws(() => restoreDocument(JSON.stringify({ apiKey: 'not-allowed' })));
});

test('public build contains no protected connector or browser telemetry modules', async () => {
  const poison = {
    VITE_APPLICATIONINSIGHTS_CONNECTION_STRING: 'InstrumentationKey=PRIVATE-POISON;IngestionEndpoint=https://private-poison-intake.invalid',
    VITE_FABRIC_WORKSPACE_ID: 'PRIVATE-POISON-WORKSPACE-ID',
    VITE_FABRIC_DATABASE_ID: 'PRIVATE-POISON-DATABASE-ID',
    VITE_FABRIC_QUERY_URI: 'https://private-poison-eventhouse.invalid',
    VITE_FABRIC_TOKEN: 'PRIVATE-POISON-TOKEN',
    VITE_DEPLOYMENT_TARGETS: 'PRIVATE-POISON-DEMO-DESTINATION',
  };
  const previous = Object.fromEntries(Object.keys(poison).map(key => [key, process.env[key]]));
  let result;
  try {
    Object.assign(process.env, poison);
    result = await build({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      mode: 'public', logLevel: 'silent', build: { write: false },
      plugins: [{
        name: 'assert-public-environment-isolation',
        configResolved(config) {
          assert.equal(config.envDir, false, 'must not read .env or .env.local');
          assert.deepEqual(config.envPrefix, [], 'must not expose inherited VITE_* values');
          assert.ok(!Object.keys(config.env).some(key => key.startsWith('VITE_')));
          assert.equal(config.build.outDir, fileURLToPath(new URL('../dist-public', import.meta.url)));
        },
      }],
    });
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  const output = (Array.isArray(result) ? result : [result]).flatMap(bundle => bundle.output);
  const assets = output.map(asset => asset.type === 'chunk' ? asset.code : String(asset.source)).join('\n');
  assert.doesNotMatch(assets, /PRIVATE-POISON|private-poison/);
  assert.ok(output.some(asset => asset.fileName === 'index.html'));
  assert.equal(output.filter(asset => asset.fileName.endsWith('.webp')).length, 3);
  for (const font of ['public-sans', 'ibm-plex-sans']) {
    const notice = output.find(asset => asset.fileName === `licenses/${font}.txt`);
    assert.match(String(notice?.source), /SIL OPEN FONT LICENSE/i);
  }
  const modules = output.filter(asset => asset.type === 'chunk').flatMap(chunk => Object.keys(chunk.modules));
  assert.ok(modules.some(id => id.endsWith('/automaticTarget.ts')));
  assert.ok(modules.some(id => id.endsWith('/otel.ts')));
  for (const forbidden of [
    '@microsoft/rayfin', '@azure/msal', '@microsoft/applicationinsights',
    'browserTelemetry.ts', 'DatadogMigration.tsx', 'migrationTransport.ts', 'migrationWorkflow.ts',
  ]) assert.ok(!modules.some(id => id.includes(forbidden)), forbidden);
  assert.ok(!output.some(asset => /deployment-targets|application-insights-sdk/.test(asset.fileName)));
  assert.equal(defaultOtel().queryUri, '', 'visitors must supply their own destination');
  assert.equal(defaultOtel().workspaceName, '');
  assert.equal(defaultOtel().eventhouseName, '');
});
