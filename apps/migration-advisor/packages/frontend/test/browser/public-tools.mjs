import test from 'node:test';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.ADVISOR_PUBLIC_URL || 'http://127.0.0.1:5187';

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`public tools preserve local drafts, validation and exports at ${viewport.width}px`, async t => {
    const browser = await chromium.launch({ headless: true });
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport });
    const errors = [], failed = [], external = [], inventory = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('requestfailed', request => failed.push(request.url()));
    page.on('request', request => {
      if (!request.url().startsWith(base) && !request.url().startsWith('blob:')) external.push(request.url());
      if (/deployment-targets|migration|applicationinsights|visualstudio/.test(request.url())) inventory.push(request.url());
    });
    await page.route('**/*', async route => {
      if (route.request().isNavigationRequest()) {
        const response = await route.fetch();
        await route.fulfill({ response, headers: { ...response.headers(),
          'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'",
        } });
      } else await route.continue();
    });
    async function nav(id) {
      if (await page.getByRole('button', { name: 'Open navigation', exact: true }).isVisible()) {
        await page.getByRole('button', { name: 'Open navigation', exact: true }).click();
      }
      await page.locator(`#nav-${id}`).click();
    }
    async function fits() {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal page overflow');
    }
    await page.goto(base);
    await page.waitForURL('**/#cost/input');
    assert.equal(await page.locator('#nav-map,.feature-row,[type=password]').count(), 0);
    assert.equal(await page.locator('.print-report').getByText(/Feature scope/).count(), 0);
    await fits();
    await page.screenshot({ path: `/tmp/advisor-public-${viewport.width}-cost.png`, fullPage: false });
    await page.locator('#input-logsGB').fill('42');
    assert.match(await page.locator('.sizing-reference').innerText(), /45 GB\/day/);
    await page.locator('#input-logsGB').fill('');
    assert.equal(await page.locator('#input-logsGB').getAttribute('aria-invalid'), 'true');
    assert.equal(await page.locator('#cost-live-results').count(), 0);
    await page.locator('#input-logsGB').fill('42');
    const fabricAssumptions = page.getByRole('region', { name: 'Fabric & retention assumptions' });
    const hotDays = fabricAssumptions.getByRole('textbox', { name: 'Hot data (days)', exact: true });
    const compression = fabricAssumptions.getByRole('textbox', { name: 'Estimated Data Compression (x times)', exact: true });
    assert.equal(await hotDays.inputValue(), '7');
    assert.equal(await compression.inputValue(), '7');
    await hotDays.focus();
    await page.keyboard.press('Tab');
    assert.equal(await compression.evaluate(input => input === document.activeElement && input.matches(':focus-visible')), true);
    await hotDays.fill('16');
    assert.equal(await hotDays.getAttribute('aria-invalid'), 'true');
    assert.equal(await page.locator('#cost-live-results').count(), 0);
    await hotDays.fill('3');
    await compression.fill('0');
    assert.equal(await compression.getAttribute('aria-invalid'), 'true');
    await compression.fill('5');
    assert.match(await page.locator('#cost-live-results').innerText(), /135 GB total retained .*27 GB hot cache/);
    await fits();
    await compression.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `/tmp/advisor-public-${viewport.width}-retention.png`, fullPage: false });

    await nav('otel');
    await page.waitForURL('**/#otel/input');
    assert.equal(await page.locator('#otel-queryUri').inputValue(), '');
    assert.equal(await page.locator('#otel-load-targets').count(), 0);
    await page.locator('#otel-next').click();
    assert.equal(await page.locator('#otel-queryUri').getAttribute('aria-invalid'), 'true');
    await page.locator('#otel-queryUri').fill('https://visitor.kusto.fabric.microsoft.com');
    await page.locator('#otel-shared-exporters').fill('datadog, otlp/archive');
    await page.locator('#otel-next').click();
    await page.waitForURL('**/#otel/results');
    assert.match(await page.getByRole('region', { name: 'Collector YAML', exact: true }).innerText(), /KUSTO_CLUSTER_URI/);
    await page.getByText('Environment references', { exact: true }).first().click();
    assert.match(await page.getByRole('region', { name: 'Environment references', exact: true }).innerText(), /visitor\.kusto\.fabric\.microsoft\.com/);
    const yamlDownload = page.waitForEvent('download');
    await page.locator('#otel-download-yaml').click();
    assert.equal((await yamlDownload).suggestedFilename(), 'collector-suggestion.yaml');
    await fits();
    await page.screenshot({ path: `/tmp/advisor-public-${viewport.width}-otel.png`, fullPage: false });

    await nav('cost');
    assert.equal(await page.locator('#input-logsGB').inputValue(), '42');
    await page.goto(`${base}/#cost/results`);
    assert.equal(await page.locator('#cost-live-results').isVisible(), true);
    await nav('otel');
    assert.equal(await page.locator('#otel-queryUri').inputValue(), 'https://visitor.kusto.fabric.microsoft.com');
    assert.equal(await page.locator('#otel-shared-exporters').inputValue(), 'datadog, otlp/archive');
    await page.locator('#otel-next').click();
    await page.waitForURL('**/#otel/results');
    await page.goBack();
    await page.waitForURL('**/#otel/input');
    await page.goForward();
    await page.waitForURL('**/#otel/results');

    await nav('sources');
    assert.equal(await page.getByRole('heading', { name: 'Public planning boundaries' }).isVisible(), true);
    assert.equal(await page.getByRole('heading', { name: 'Optional browser telemetry' }).count(), 0);
    await fits();
    await nav('cost');
    const jsonDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export JSON', exact: true }).click();
    const exported = await jsonDownload;
    const { readFile } = await import('node:fs/promises');
    const text = await readFile(await exported.path(), 'utf8');
    assert.equal(JSON.parse(text).scenario.logsGB, '42');
    assert.equal(JSON.parse(text).scenario.fabricHotDays, '3');
    assert.equal(JSON.parse(text).scenario.fabricCompressionRatio, '5');
    assert.equal(JSON.parse(text).calculation.automatic.hotGB, 27);
    assert.equal(JSON.parse(text).otel.queryUri, 'https://visitor.kusto.fabric.microsoft.com');
    await page.getByText('Plan actions · save, restore & import', { exact: true }).click();
    await page.getByRole('button', { name: 'Save in this browser', exact: true }).click();
    await page.locator('#input-logsGB').fill('99');
    await page.getByRole('button', { name: 'Restore saved', exact: true }).click();
    assert.equal(await page.locator('#input-logsGB').inputValue(), '42');
    assert.equal(await hotDays.inputValue(), '3');
    assert.equal(await compression.inputValue(), '5');
    await page.getByLabel('Import planner JSON file').setInputFiles({
      name: 'plan.json', mimeType: 'application/json', buffer: Buffer.from(text),
    });
    assert.match(await page.locator('.message').innerText(), /restored locally/);
    await page.getByLabel('Import planner JSON file').setInputFiles({
      name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('not json'),
    });
    await page.waitForFunction(() => document.querySelector('.message')?.textContent?.includes('Cannot restore'));
    assert.match(await page.locator('.message').innerText(), /Cannot restore/);
    await page.evaluate(() => { window.print = () => { window.__printed = true; }; });
    await page.getByRole('button', { name: 'Print report', exact: true }).click();
    assert.equal(await page.evaluate(() => window.__printed), true);
    await page.goto(`${base}/#map`);
    await page.waitForURL('**/#cost/input');
    assert.equal(await page.locator('#nav-map,.feature-row,[type=password]').count(), 0);
    await page.reload();
    await page.waitForURL('**/#cost/input');
    await page.goto(`${base}/#otel/results`);
    await page.waitForURL('**/#otel/input');
    assert.equal(await page.locator('#otel-queryUri').inputValue(), '');
    assert.deepEqual(external, []);
    assert.deepEqual(inventory, []);
    assert.deepEqual(failed, []);
    assert.deepEqual(errors, []);
  });
}
